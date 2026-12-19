import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import XLSX from "xlsx";
import {
  classifyAllergens,
  classifyDietTags,
  cleanNutrientValue,
  detectUnitBasis,
  validateAndNormalizeNutrients,
} from "../src/lib/nutrition/foodRules.mjs";
import {
  buildStandardRecipeFoods,
  SOURCED_INGREDIENTS,
} from "../src/lib/nutrition/standardRecipes.mjs";

const IMPORT_DATE = new Date().toISOString().slice(0, 10);
const INDB_URL =
  "https://raw.githubusercontent.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-/main/INDB.xlsx";
const INDB_RECIPES_URL =
  "https://raw.githubusercontent.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-/main/recipes.xlsx";

const PUBLIC_DATA_DIR = path.resolve(process.cwd(), "public/data");
const SRC_DATA_DIR = path.resolve(process.cwd(), "src/data");
const OUTPUT_INDEX_PATH = path.join(PUBLIC_DATA_DIR, "foods-index.json");
const OUTPUT_RECIPES_PATH = path.join(PUBLIC_DATA_DIR, "foods-recipes.json");
const OUTPUT_OFF_ADAPTED_PATH = path.join(PUBLIC_DATA_DIR, "open-food-facts-adapted.json");
const OUTPUT_REPORT_PATH = path.join(SRC_DATA_DIR, "foodImportReport.json");

const HOUSEHOLD_PORTION_DEFAULTS = [
  { pattern: /\b(roti|chapati|chapatti|phulka)\b/i, label: "1 roti (40g)", grams: 40, source: "Standard medium whole-wheat roti (~40g cooked)" },
  { pattern: /\b(paratha|parantha|thepla)\b/i, label: "1 paratha (75g)", grams: 75, source: "Standard stuffed/plain paratha (~75g cooked)" },
  { pattern: /\b(naan|kulcha|bhatura)\b/i, label: "1 piece (90g)", grams: 90, source: "Standard tandoori naan/kulcha (~90g)" },
  { pattern: /\b(puri|poori)\b/i, label: "1 piece (25g)", grams: 25, source: "Standard fried poori (~25g)" },
  { pattern: /\b(idli)\b/i, label: "1 idli (40g)", grams: 40, source: "Standard steamed idli (~40g)" },
  { pattern: /\b(dosa|uttapam|cheela|chilla|pesarattu|appam)\b/i, label: "1 piece (100g)", grams: 100, source: "Standard medium dosa/cheela (~100g)" },
  { pattern: /\b(vada|medu vada|samosa|kachori|pakora|bhajiya|ladoo|gulab jamun|rasgulla|jalebi|barfi)\b/i, label: "1 piece (50g)", grams: 50, source: "Standard 1-piece snack/sweet (~50g)" },
  { pattern: /\b(dal|daal|sambar|kadhi|curry|sabzi|subzi|paneer|korma|masala|rajma|chole|chana|raita|poha|upma|khichdi|biryani|pulao|rice)\b/i, label: "1 katori (180g)", grams: 180, source: "Standard Indian medium katori (~180g)" },
  { pattern: /\b(chutney|pickle|achaar|jam|ghee|butter|oil|honey|sugar|jaggery)\b/i, label: "1 tbsp (15g)", grams: 15, source: "Standard 1 tablespoon (~15g)" },
  { pattern: /\b(tea|chai|coffee|lassi|chaas|buttermilk|milk|juice|rasam|soup|sharbat)\b/i, label: "1 cup (200ml)", grams: 200, source: "Standard Indian tea/beverage cup (~200ml)" },
];

function buildPortionsForFood(name, defaultServingGrams, unitBasis, indbUnitLabel) {
  const portions = [];
  const seenLabels = new Set();
  const addPortion = (label, grams, source) => {
    if (!grams || grams <= 0 || seenLabels.has(label.toLowerCase())) return;
    seenLabels.add(label.toLowerCase());
    portions.push({ label, grams: Math.round(grams), source });
  };

  if (indbUnitLabel && defaultServingGrams > 0) {
    addPortion(
      `${indbUnitLabel} (${Math.round(defaultServingGrams)}${unitBasis === "100ml" ? "ml" : "g"})`,
      defaultServingGrams,
      "Anuvaad INDB serving unit"
    );
  }

  for (const def of HOUSEHOLD_PORTION_DEFAULTS) {
    if (def.pattern.test(name)) {
      addPortion(def.label, def.grams, def.source);
    }
  }

  // Always offer standard household anchors for Indian meal logging
  if (unitBasis === "100ml") {
    addPortion("1 cup (240ml)", 240, "Standard metric cup (240ml)");
    addPortion("1 tbsp (15ml)", 15, "Standard tablespoon (15ml)");
  } else {
    if (!portions.some((p) => p.label.includes("katori")) && /\b(cooked|boiled|curry|dal|rice|salad|curd|yogurt)\b/i.test(name)) {
      addPortion("1 katori (180g)", 180, "Standard Indian medium katori (~180g)");
    }
    if (!portions.some((p) => p.label.includes("ladle")) && /\b(dal|sambar|rasam|curry|kadhi|soup)\b/i.test(name)) {
      addPortion("1 ladle (120g)", 120, "Standard serving ladle (~120g)");
    }
    addPortion("100g", 100, "Standard 100g reference");
  }

  if (portions.length === 0) {
    addPortion(`1 serving (${Math.round(defaultServingGrams || 100)}g)`, defaultServingGrams || 100, "Source serving default");
  }

  return portions;
}

function normalizeNameKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function importIndb(report) {
  console.log("Fetching Anuvaad INDB (CC BY 4.0)...");
  const [indbRes, recipesRes] = await Promise.all([
    fetch(INDB_URL),
    fetch(INDB_RECIPES_URL),
  ]);
  if (!indbRes.ok) throw new Error(`Failed to fetch INDB.xlsx: ${indbRes.status}`);
  const indbBuf = Buffer.from(await indbRes.arrayBuffer());
  const indbWb = XLSX.read(indbBuf);
  const rows = XLSX.utils.sheet_to_json(indbWb.Sheets[indbWb.SheetNames[0]]);

  // Map recipe ingredients by recipe_code
  const recipeMap = new Map();
  if (recipesRes.ok) {
    const recBuf = Buffer.from(await recipesRes.arrayBuffer());
    const recWb = XLSX.read(recBuf);
    const recRows = XLSX.utils.sheet_to_json(recWb.Sheets[recWb.SheetNames[0]]);
    for (const r of recRows) {
      const code = String(r.recipe_code || "").trim();
      if (!code) continue;
      if (!recipeMap.has(code)) recipeMap.set(code, []);
      const ingName = String(r.food_name || r.ingredient_name_org || "").trim();
      const amount = Number(r.amount);
      if (ingName) {
        recipeMap.get(code).push({
          name: ingName,
          grams: Number.isFinite(amount) && amount > 0 ? Math.round(amount * 10) / 10 : 0,
          source: "Anuvaad INDB recipe",
        });
      }
    }
  }

  const items = [];
  for (const row of rows) {
    const name = String(row.food_name || "").trim();
    const code = String(row.food_code || "").trim();
    if (!name || !code) continue;

    // Combine vitd2 + vitd3 if either is present; keep null if both missing
    const d2 = cleanNutrientValue(row.vitd2_ug);
    const d3 = cleanNutrientValue(row.vitd3_ug);
    const vitD = d2 !== null || d3 !== null ? (d2 ?? 0) + (d3 ?? 0) : null;

    const raw = {
      calories: row.energy_kcal,
      proteinG: row.protein_g,
      carbsG: row.carb_g,
      fatG: row.fat_g,
      fibreG: row.fibre_g,
      sugarG: row.freesugar_g,
      sodiumMg: row.sodium_mg,
      ironMg: row.iron_mg,
      calciumMg: row.calcium_mg,
      vitaminAMcg: row.vita_ug,
      vitaminCMg: row.vitc_mg,
      vitaminDMcg: vitD,
      vitaminB12Mcg: null, // Not measured in INDB; must remain null ("not available")
      folateMcg: row.folate_ug ?? row.vitb9_ug,
      potassiumMg: row.potassium_mg,
      magnesiumMg: row.magnesium_mg,
      zincMg: row.zinc_mg,
    };

    const { nutrients, warnings, checkValues, rejectedReason } = validateAndNormalizeNutrients(raw, name, {
      source: "Anuvaad INDB",
    });
    if (rejectedReason) {
      report.rejected.push({ source: "Anuvaad INDB", sourceId: code, name, reason: rejectedReason });
      continue;
    }
    if (warnings.length > 0) {
      report.suspicious.push({ source: "Anuvaad INDB", sourceId: code, name, warnings });
    }

    const ingredients = recipeMap.get(code) ?? [];
    const ingredientNames = ingredients.map((i) => i.name);
    const unitBasis = detectUnitBasis(name, row.servings_unit || "");

    // Derive serving grams from unit_serving_energy_kcal / energy_kcal * 100
    let servingGrams = 100;
    const per100Kcal = Number(row.energy_kcal);
    const unitKcal = Number(row.unit_serving_energy_kcal);
    if (Number.isFinite(per100Kcal) && per100Kcal > 0 && Number.isFinite(unitKcal) && unitKcal > 0) {
      const derived = Math.round((unitKcal / per100Kcal) * 100);
      if (derived >= 5 && derived <= 1000) servingGrams = derived;
    }

    const portions = buildPortionsForFood(name, servingGrams, unitBasis, row.servings_unit);
    const dietTags = classifyDietTags(name, ingredientNames);
    const allergens = classifyAllergens(name, ingredientNames);

    items.push({
      id: `indb-${code.toLowerCase()}`,
      name,
      source: "Anuvaad INDB",
      sourceId: code,
      licence: "CC BY 4.0",
      importDate: IMPORT_DATE,
      confidence: "computed from recipe",
      sourceDetail: `Anuvaad INDB (${code})`,
      unitBasis,
      per100g: nutrients,
      defaultServingGrams: portions[0]?.grams ?? servingGrams,
      householdUnit: portions[0]?.label ?? `${servingGrams}g`,
      portions,
      dietTags,
      allergens,
      isIndianDish: true,
      isDish: true,
      ...(checkValues ? { checkValues: true, warnings } : {}),
      recipe:
        ingredients.length > 0
          ? {
              yieldGrams: 100,
              oilAndWaterNote:
                "Nutrient values from Anuvaad INDB incorporate recipe cooking oil and moisture/nutrient retention factors per 100g edible portion.",
              ingredients: ingredients.slice(0, 20),
            }
          : undefined,
    });
  }

  return items;
}

const USDA_FOUNDATION_ZIP_URL =
  "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_json_2026-10-29.zip";

/**
 * Minimal pure-Node ZIP extractor for the first .json entry using End-of-Central-Directory.
 */
function extractFirstJsonFromZip(buf) {
  // Find End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error("Invalid ZIP: EOCD not found");
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);

  let pos = cdOffset;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const fileName = buf.toString("utf8", pos + 46, pos + 46 + nameLen);

    if (fileName.endsWith(".json")) {
      const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const compressed = buf.subarray(dataStart, dataStart + compSize);
      const raw = method === 8 ? zlib.inflateRawSync(compressed) : compressed;
      return JSON.parse(raw.toString("utf8"));
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error("No .json file found inside USDA ZIP");
}

function extractUsdaNutrientsMap(foodNutrients = []) {
  const findByIdOrNum = (ids, nums, preferredUnit) => {
    const match = foodNutrients.find((n) => {
      const id = n.nutrient?.id ?? n.nutrientId;
      const num = String(n.nutrient?.number ?? n.nutrientNumber ?? "");
      const unit = String(n.nutrient?.unitName || n.unitName || "").toLowerCase();
      const unitOk = preferredUnit ? unit === preferredUnit.toLowerCase() : true;
      return unitOk && (ids.includes(id) || nums.includes(num));
    });
    const val = match?.amount ?? match?.value;
    return typeof val === "number" ? val : null;
  };

  const find = (patterns, preferredUnit) => {
    const match = foodNutrients.find((n) => {
      const name = String(n.nutrient?.name || n.nutrientName || "").toLowerCase();
      const unit = String(n.nutrient?.unitName || n.unitName || "").toLowerCase();
      const unitOk = preferredUnit ? unit === preferredUnit.toLowerCase() : true;
      return unitOk && patterns.some((p) => name.includes(p));
    });
    const val = match?.amount ?? match?.value;
    return typeof val === "number" ? val : null;
  };

  const energyKj =
    findByIdOrNum([1062], ["268"], "kj") ?? find(["energy"], "kj");
  const calories =
    findByIdOrNum([1008, 2047, 2048], ["208", "957", "958"], "kcal") ??
    find(["energy"], "kcal") ??
    find(["energy (atwater general factors)", "energy (atwater specific factors)"], "kcal") ??
    (energyKj !== null ? Math.round((energyKj / 4.184) * 10) / 10 : null);

  return {
    calories,
    proteinG: findByIdOrNum([1003], ["203"]) ?? find(["protein"]),
    carbsG:
      findByIdOrNum([1005], ["205"]) ??
      find(["carbohydrate, by difference", "carbohydrate"]),
    fatG:
      findByIdOrNum([1004], ["204"]) ??
      find(["total lipid (fat)", "total lipid"]) ??
      findByIdOrNum([1085], ["298"]) ??
      find(["total fat (nlea)"]),
    fibreG:
      findByIdOrNum([1079], ["291"]) ?? find(["fiber, total dietary", "fiber"]),
    sugarG:
      findByIdOrNum([2000, 1063], ["269"]) ??
      find(["sugars, total", "total sugars"]),
    sodiumMg: findByIdOrNum([1093], ["307"], "mg") ?? find(["sodium, na", "sodium"], "mg"),
    ironMg: findByIdOrNum([1089], ["303"], "mg") ?? find(["iron, fe", "iron"], "mg"),
    calciumMg: findByIdOrNum([1087], ["301"], "mg") ?? find(["calcium, ca", "calcium"], "mg"),
    vitaminAMcg:
      findByIdOrNum([1106], ["320"]) ??
      find(["vitamin a, rae"], "µg") ??
      find(["vitamin a, rae"], "ug"),
    vitaminCMg:
      findByIdOrNum([1162], ["401"], "mg") ??
      find(["vitamin c, total ascorbic acid", "vitamin c"], "mg"),
    vitaminDMcg:
      findByIdOrNum([1114], ["328"]) ??
      find(["vitamin d (d2 + d3)", "vitamin d"], "µg") ??
      find(["vitamin d"], "ug"),
    vitaminB12Mcg:
      findByIdOrNum([1178], ["418"]) ??
      find(["vitamin b-12", "vitamin b12"], "µg") ??
      find(["vitamin b-12"], "ug"),
    folateMcg:
      findByIdOrNum([1177], ["417"]) ??
      find(["folate, total", "folate"], "µg") ??
      find(["folate"], "ug"),
    potassiumMg:
      findByIdOrNum([1092], ["306"], "mg") ?? find(["potassium, k", "potassium"], "mg"),
    magnesiumMg:
      findByIdOrNum([1090], ["304"], "mg") ?? find(["magnesium, mg", "magnesium"], "mg"),
    zincMg: findByIdOrNum([1095], ["309"], "mg") ?? find(["zinc, zn", "zinc"], "mg"),
  };
}

function readUsdaApiKey() {
  if (process.env.USDA_API_KEY?.trim()) return process.env.USDA_API_KEY.trim();
  try {
    const envPath = path.resolve(process.cwd(), ".env.local");
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf8");
      const m = content.match(/^USDA_API_KEY=(.+)$/m);
      if (m?.[1]) return m[1].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    // Ignore
  }
  return "DEMO_KEY";
}

const USDA_FRUIT_FALLBACK_QUERIES = [
  { foundationId: "2758975", query: "Rhubarb, raw", mustInclude: "rhubarb" },
  { foundationId: "2758976", query: "Cranberries, dried, sweetened", mustInclude: "cranberr" },
  { foundationId: "2758977", query: "Grapefruit, raw, pink and red", mustInclude: "grapefruit" },
  { foundationId: "2758978", query: "Plums, dried (prunes), uncooked", mustInclude: "prune" },
  { foundationId: "2758979", query: "Raisins, golden seedless", mustInclude: "golden" },
  { foundationId: "2758980", query: "Raisins, dark, seedless", mustInclude: "dark" },
];

async function fetchUsdaSrLegacyFallback(query, mustInclude, apiKey) {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey)}&dataType=SR%20Legacy&pageSize=10&query=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const foods = json.foods ?? [];
  const hasEnergy = (f) =>
    (f.foodNutrients ?? []).some((n) => n.nutrientId === 1008 || n.nutrientId === 2047);
  return (
    foods.find(
      (f) =>
        hasEnergy(f) &&
        String(f.description || "").toLowerCase().includes(mustInclude.toLowerCase())
    ) ?? null
  );
}

async function importUsda(report) {
  console.log("Fetching USDA FoodData Central Foundation Foods bulk JSON (CC0 1.0)...");
  const items = [];
  const seenFdcIds = new Set();
  const apiKey = readUsdaApiKey();

  try {
    const res = await fetch(USDA_FOUNDATION_ZIP_URL);
    if (!res.ok) throw new Error(`USDA bulk ZIP HTTP ${res.status}`);
    const zipBuf = Buffer.from(await res.arrayBuffer());
    const parsed = extractFirstJsonFromZip(zipBuf);
    const foundationFoods = parsed.FoundationFoods ?? [];

    for (const food of foundationFoods) {
      const fdcId = String(food.fdcId || "");
      const name = String(food.description || "").trim();
      if (!fdcId || !name || seenFdcIds.has(fdcId)) continue;
      seenFdcIds.add(fdcId);

      const raw = extractUsdaNutrientsMap(food.foodNutrients);
      const { nutrients, warnings, checkValues, rejectedReason } = validateAndNormalizeNutrients(raw, name, {
        source: "USDA FoodData Central",
      });
      if (rejectedReason) {
        const isReplacedTarget = USDA_FRUIT_FALLBACK_QUERIES.some(
          (t) => t.foundationId === fdcId
        );
        if (!isReplacedTarget) {
          report.rejected.push({ source: "USDA FoodData Central", sourceId: fdcId, name, reason: rejectedReason });
        }
        continue;
      }
      if (warnings.length > 0) {
        report.suspicious.push({ source: "USDA FoodData Central", sourceId: fdcId, name, warnings });
      }

      const unitBasis = detectUnitBasis(name);
      const portions = buildPortionsForFood(name, 100, unitBasis);

      items.push({
        id: `usda-${fdcId}`,
        name,
        source: "USDA FoodData Central",
        sourceId: fdcId,
        licence: "CC0 1.0 (Public Domain)",
        importDate: IMPORT_DATE,
        confidence: "measured",
        sourceDetail: `FDC ${fdcId} (Foundation Foods)`,
        unitBasis,
        per100g: nutrients,
        defaultServingGrams: portions[0]?.grams ?? 100,
        householdUnit: portions[0]?.label ?? "100g",
        portions,
        dietTags: classifyDietTags(name),
        allergens: classifyAllergens(name),
        isIndianDish: false,
        isDish: false,
        ...(checkValues ? { checkValues: true, warnings } : {}),
      });
    }
  } catch (err) {
    console.warn("USDA bulk download failed, using SOURCED_INGREDIENTS fallback:", err.message);
  }

  // Re-import the 6 fruits whose Foundation Foods records omit macro IDs using live USDA SR Legacy API
  for (const target of USDA_FRUIT_FALLBACK_QUERIES) {
    try {
      const sr = await fetchUsdaSrLegacyFallback(target.query, target.mustInclude, apiKey);
      if (!sr) {
        report.rejected.push({
          source: "USDA FoodData Central",
          sourceId: target.foundationId,
          name: target.query,
          reason: "Missing all energy and macronutrient values (SR Legacy fallback not found)",
        });
        continue;
      }
      const fdcId = String(sr.fdcId);
      if (seenFdcIds.has(fdcId)) continue;
      const name = String(sr.description || target.query).trim();
      const raw = extractUsdaNutrientsMap(sr.foodNutrients);
      const { nutrients, warnings, checkValues, rejectedReason } = validateAndNormalizeNutrients(raw, name, {
        source: "USDA FoodData Central",
      });
      if (rejectedReason) {
        report.rejected.push({
          source: "USDA FoodData Central",
          sourceId: target.foundationId,
          name: target.query,
          reason: `Foundation missing macros and SR Legacy ${fdcId} rejected: ${rejectedReason}`,
        });
        continue;
      }
      seenFdcIds.add(fdcId);
      report.replacedBySrLegacy.push({
        foundationId: target.foundationId,
        srLegacyId: fdcId,
        name,
        reason: "Foundation Foods record omitted macro IDs; replaced by verified SR Legacy entry",
      });
      if (warnings.length > 0) {
        report.suspicious.push({ source: "USDA FoodData Central", sourceId: fdcId, name, warnings });
      }
      const unitBasis = detectUnitBasis(name);
      const portions = buildPortionsForFood(name, 100, unitBasis);
      items.push({
        id: `usda-${fdcId}`,
        name,
        source: "USDA FoodData Central",
        sourceId: fdcId,
        licence: "CC0 1.0 (Public Domain)",
        importDate: IMPORT_DATE,
        confidence: "measured",
        sourceDetail: `FDC ${fdcId} (SR Legacy; Foundation ${target.foundationId} omitted macro IDs)`,
        unitBasis,
        per100g: nutrients,
        defaultServingGrams: portions[0]?.grams ?? 100,
        householdUnit: portions[0]?.label ?? "100g",
        portions,
        dietTags: classifyDietTags(name),
        allergens: classifyAllergens(name),
        isIndianDish: false,
        isDish: false,
        ...(checkValues ? { checkValues: true, warnings } : {}),
      });
    } catch (err) {
      console.warn(`USDA SR Legacy fallback failed for ${target.query}:`, err.message);
    }
  }

  // Always include verified CC0 USDA base ingredients from SOURCED_INGREDIENTS
  for (const [key, ing] of Object.entries(SOURCED_INGREDIENTS)) {
    if (key === "water") continue;
    const fdcMatch = ing.source.match(/FDC\s+(\d+)/);
    if (!fdcMatch) continue;
    const fdcId = fdcMatch[1];
    if (seenFdcIds.has(fdcId)) continue;
    seenFdcIds.add(fdcId);
    const unitBasis = detectUnitBasis(ing.name);
    const portions = buildPortionsForFood(ing.name, 100, unitBasis);
    items.push({
      id: `usda-${fdcId}`,
      name: ing.name,
      source: "USDA FoodData Central",
      sourceId: fdcId,
      licence: "CC0 1.0 (Public Domain)",
      importDate: IMPORT_DATE,
      confidence: "measured",
      sourceDetail: ing.source,
      unitBasis,
      per100g: ing.per100g,
      defaultServingGrams: portions[0]?.grams ?? 100,
      householdUnit: portions[0]?.label ?? "100g",
      portions,
      dietTags: classifyDietTags(ing.name),
      allergens: classifyAllergens(ing.name),
      isIndianDish: false,
      isDish: false,
    });
  }

  return items;
}

async function fetchOffPageWithRetry(url, attempts = 3) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, {
        headers: { "User-Agent": "FormaApp/1.0 (nutrition-importer)" },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) return await res.json();
      if (attempt < attempts && (res.status === 429 || res.status >= 500)) {
        await new Promise((r) => setTimeout(r, 1200 * attempt));
        continue;
      }
      return null;
    } catch (err) {
      if (attempt < attempts) {
        await new Promise((r) => setTimeout(r, 1200 * attempt));
        continue;
      }
      console.warn(`OFF request failed after ${attempts} attempts:`, err.message);
      return null;
    }
  }
  return null;
}

function parseOffNutrients(nutr = {}, servingQty = null) {
  const validServing =
    typeof servingQty === "number" && Number.isFinite(servingQty) && servingQty >= 1 && servingQty <= 500
      ? servingQty
      : null;

  const num = (k, mult = 1) => {
    const v = nutr[k];
    return typeof v === "number" && Number.isFinite(v) ? v * mult : null;
  };

  // Prefer *_100g, then *_prepared_100g (e.g. Maggi noodles), then scaled *_serving when valid serving_quantity exists
  const val100 = (baseKey, mult = 1) => {
    const direct = num(`${baseKey}_100g`, mult);
    if (direct !== null) return direct;
    const prepared = num(`${baseKey}_prepared_100g`, mult);
    if (prepared !== null) return prepared;
    const perServing = num(`${baseKey}_serving`, mult);
    if (perServing !== null && validServing !== null) {
      return (perServing / validServing) * 100;
    }
    const perPreparedServing = num(`${baseKey}_prepared_serving`, mult);
    if (perPreparedServing !== null && validServing !== null) {
      return (perPreparedServing / validServing) * 100;
    }
    return null;
  };

  const proteinG = val100("proteins");
  const carbsG = val100("carbohydrates");
  const fatG = val100("fat");
  const estKcal =
    proteinG !== null && carbsG !== null && fatG !== null
      ? proteinG * 4 + carbsG * 4 + fatG * 9
      : null;

  // Energy: prefer kcal, then kJ / 4.184, then energy_100g respecting energy_unit.
  // Also recover contributor kcal-in-kJ / corrupt energy-kcal mistakes (e.g. Parle-G, Chyawanprash)
  // ONLY when another explicit source field agrees with Atwater energy within 20%.
  let calories = val100("energy-kcal");
  const kj = val100("energy-kj");
  const generic = val100("energy");
  const genericUnit = String(nutr.energy_unit || "").toLowerCase();
  const candidates = [];
  if (calories !== null) candidates.push({ val: calories, note: null });
  if (kj !== null) {
    candidates.push({ val: kj / 4.184, note: "Derived kcal from energy-kj / 4.184" });
    candidates.push({ val: kj, note: "Recovered kcal mistakenly stored in energy-kj field" });
  }
  if (generic !== null) {
    if (genericUnit === "kj") {
      candidates.push({ val: generic / 4.184, note: "Derived kcal from energy (kJ) / 4.184" });
    } else if (genericUnit === "kcal") {
      candidates.push({ val: generic, note: "Used energy (kcal)" });
    }
  }

  let parserNote = null;
  if (calories === null && kj !== null) {
    calories = kj / 4.184;
    parserNote = "Derived kcal from energy-kj / 4.184";
  } else if (calories === null && generic !== null && genericUnit === "kj") {
    calories = generic / 4.184;
    parserNote = "Derived kcal from energy (kJ) / 4.184";
  } else if (calories === null && generic !== null && genericUnit === "kcal") {
    calories = generic;
  } else if (estKcal !== null && estKcal > 30 && calories !== null) {
    const primaryDiff = Math.abs(calories - estKcal) / Math.max(calories, estKcal, 1);
    if (primaryDiff > 0.45) {
      const bestAlt = candidates
        .slice(1)
        .map((c) => ({
          ...c,
          diff: Math.abs(c.val - estKcal) / Math.max(c.val, estKcal, 1),
        }))
        .sort((a, b) => a.diff - b.diff)[0];
      if (bestAlt && bestAlt.diff <= 0.2) {
        calories = Math.round(bestAlt.val * 10) / 10;
        parserNote = bestAlt.note;
      }
    }
  }

  // Sodium: OFF stores sodium_100g in grams/100g; guard against mg entered into g field
  const rawSodiumG = val100("sodium");
  const rawSaltG = val100("salt");
  let sodiumMg = null;
  if (rawSodiumG !== null && rawSodiumG >= 0 && rawSodiumG <= 40) {
    sodiumMg = rawSodiumG * 1000;
  } else if (rawSaltG !== null && rawSaltG >= 0 && rawSaltG <= 100) {
    sodiumMg = rawSaltG * 400;
  } else if (rawSodiumG !== null && rawSodiumG > 40) {
    // Leave suspicious unit-mismatched value for quarantine validator
    sodiumMg = rawSodiumG * 1000;
  }

  return {
    raw: {
      calories,
      proteinG,
      carbsG,
      fatG,
      fibreG: val100("fiber"),
      sugarG: val100("sugars"),
      sodiumMg,
      ironMg: val100("iron", 1000),
      calciumMg: val100("calcium", 1000),
      vitaminAMcg: val100("vitamin-a", 1_000_000),
      vitaminCMg: val100("vitamin-c", 1000),
      vitaminDMcg: val100("vitamin-d", 1_000_000),
      vitaminB12Mcg: val100("vitamin-b12", 1_000_000),
      folateMcg: val100("vitamin-b9", 1_000_000),
      potassiumMg: val100("potassium", 1000),
      magnesiumMg: val100("magnesium", 1000),
      zincMg: val100("zinc", 1000),
    },
    parserNote,
  };
}

export function isTestOrPlaceholderProduct(code, name) {
  const cleanCode = String(code || "").trim();
  const cleanName = String(name || "").trim();
  const dummyBarcodePatterns = [
    /^(1234567890|0123456789|00000000|11111111|99999999)/,
    /^(\d)\1{6,}$/,
  ];
  if (dummyBarcodePatterns.some((re) => re.test(cleanCode))) {
    return "dummy/sequential barcode";
  }
  const placeholderNamePatterns = [
    /\b(test|testing|dummy|sample product|placeholder|asdf|qwerty|lorem ipsum|delete me|do not use|fake product)\b/i,
    /^test\b/i,
    /\btest$/i,
  ];
  if (placeholderNamePatterns.some((re) => re.test(cleanName))) {
    return "test/placeholder product name";
  }
  return null;
}

async function importOpenFoodFactsIndia(report) {
  console.log("Fetching Open Food Facts India (ODbL 1.0)...");
  const items = [];
  const seenBarcodes = new Set();
  const cacheDir = path.resolve(process.cwd(), "scripts/cache/off", IMPORT_DATE);
  fs.mkdirSync(cacheDir, { recursive: true });
  report.offPagesFetched = 0;
  report.offPagesRequired = 4;
  report.offCacheDir = `scripts/cache/off/${IMPORT_DATE}`;

  for (let page = 1; page <= report.offPagesRequired; page++) {
    const url = `https://world.openfoodfacts.org/api/v2/search?countries_tags_en=en:india&sort_by=unique_scans_n&page=${page}&page_size=100&fields=code,product_name,brands,nutriments,allergens_tags,serving_size,serving_quantity,ingredients_text`;
    const cacheFile = path.join(cacheDir, `page-${page}.json`);
    let json = await fetchOffPageWithRetry(url, 3);
    if (json && Array.isArray(json.products) && json.products.length > 0) {
      fs.writeFileSync(cacheFile, JSON.stringify(json));
    } else if (fs.existsSync(cacheFile)) {
      console.warn(`OFF page ${page} live fetch failed — loading today's cached snapshot ${cacheFile}`);
      json = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
    }
    if (!json || !Array.isArray(json.products) || json.products.length === 0) {
      throw new Error(
        `Open Food Facts page ${page}/${report.offPagesRequired} incomplete after retries — aborting import so existing exports are NOT overwritten.`
      );
    }
    report.offPagesFetched += 1;

    for (const p of json.products) {
      const code = String(p.code || "").trim();
      const name = String(p.product_name || "").trim();
      if (!code || !name || seenBarcodes.has(code)) continue;
      seenBarcodes.add(code);

      const testReason = isTestOrPlaceholderProduct(code, name);
      if (testReason) {
        report.rejected.push({
          source: "Open Food Facts",
          sourceId: code,
          name,
          reason: `Excluded test/placeholder product (${testReason})`,
        });
        continue;
      }

      const servingQty = Number(p.serving_quantity);
      const validServingQty =
        Number.isFinite(servingQty) && servingQty > 0 && servingQty <= 1000 ? servingQty : null;

      const { raw, parserNote } = parseOffNutrients(p.nutriments || {}, validServingQty);

      const { nutrients, warnings, checkValues, rejectedReason } = validateAndNormalizeNutrients(raw, name, {
        source: "Open Food Facts",
        strictAtwater: true,
      });
      if (rejectedReason) {
        report.rejected.push({ source: "Open Food Facts", sourceId: code, name, reason: rejectedReason });
        continue;
      }
      const allWarnings = parserNote ? [parserNote, ...warnings] : warnings;
      const flagged = checkValues || Boolean(parserNote);
      if (allWarnings.length > 0) {
        report.suspicious.push({ source: "Open Food Facts", sourceId: code, name, warnings: allWarnings });
      }

      const defaultServing = validServingQty ?? 100;
      const unitBasis = detectUnitBasis(name, p.serving_size || "");
      const portions = buildPortionsForFood(name, defaultServing, unitBasis, p.serving_size);
      const ingList = p.ingredients_text ? [p.ingredients_text] : [];

      items.push({
        id: `off-${code}`,
        name: p.brands ? `${name} (${p.brands.split(",")[0].trim()})` : name,
        brand: p.brands?.trim() || undefined,
        barcode: code,
        source: "Open Food Facts",
        sourceId: code,
        licence: "ODbL 1.0",
        importDate: IMPORT_DATE,
        confidence: "measured",
        sourceDetail: `Open Food Facts India (${code})`,
        unitBasis,
        per100g: nutrients,
        defaultServingGrams: portions[0]?.grams ?? defaultServing,
        householdUnit: portions[0]?.label ?? `${defaultServing}g`,
        portions,
        dietTags: classifyDietTags(name, ingList),
        allergens: classifyAllergens(name, ingList, p.allergens_tags || []),
        isIndianDish: false,
        isDish: false,
        ...(flagged ? { checkValues: true, warnings: allWarnings } : {}),
      });
    }
  }

  return items;
}

async function main() {
  fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
  fs.mkdirSync(SRC_DATA_DIR, { recursive: true });

  const report = {
    importDate: IMPORT_DATE,
    countsBySource: {},
    totalBeforeDedup: 0,
    duplicatesRemoved: 0,
    totalExported: 0,
    rejectedCount: 0,
    suspiciousCount: 0,
    replacedBySrLegacy: [],
    rejected: [],
    suspicious: [],
  };

  const standardRecipes = buildStandardRecipeFoods(IMPORT_DATE);
  const [indbItems, usdaItems, offItems] = await Promise.all([
    importIndb(report),
    importUsda(report),
    importOpenFoodFactsIndia(report),
  ]);

  const allItems = [...standardRecipes, ...indbItems, ...usdaItems, ...offItems];
  report.totalBeforeDedup = allItems.length;

  // Deduplicate by normalised name + source priority (Standard Recipe > INDB > USDA > OFF)
  const seenNames = new Set();
  const deduped = [];
  const recipesById = {};
  for (const item of allItems) {
    const key = normalizeNameKey(item.name);
    if (!key) continue;
    if (seenNames.has(key)) {
      report.duplicatesRemoved += 1;
      continue;
    }
    seenNames.add(key);
    if (item.recipe) {
      recipesById[item.id] = item.recipe;
    }
    const compactItem = { ...item };
    delete compactItem.recipe;
    deduped.push(compactItem);
    report.countsBySource[item.source] = (report.countsBySource[item.source] || 0) + 1;
  }

  report.totalExported = deduped.length;
  report.rejectedCount = report.rejected.length;
  report.suspiciousCount = report.suspicious.length;

  fs.writeFileSync(OUTPUT_INDEX_PATH, JSON.stringify({ importDate: IMPORT_DATE, foods: deduped }));
  fs.writeFileSync(OUTPUT_RECIPES_PATH, JSON.stringify(recipesById));
  const offAdapted = deduped.filter((f) => f.source === "Open Food Facts");
  fs.writeFileSync(
    OUTPUT_OFF_ADAPTED_PATH,
    JSON.stringify(
      {
        source: "Open Food Facts (India)",
        licence: "Open Database License (ODbL 1.0) & DbCL 1.0",
        attribution:
          "Contains data from Open Food Facts, available under the Open Database License (ODbL).",
        importDate: IMPORT_DATE,
        count: offAdapted.length,
        products: offAdapted,
      },
      null,
      2
    )
  );
  fs.writeFileSync(OUTPUT_REPORT_PATH, JSON.stringify(report, null, 2));

  console.log("Import complete:");
  console.log("  Counts by source:", report.countsBySource);
  console.log("  Total exported:", report.totalExported);
  console.log("  Duplicates removed:", report.duplicatesRemoved);
  console.log("  Rejected:", report.rejectedCount);
  console.log("  Suspicious:", report.suspiciousCount);
  console.log("  Index size (KB):", Math.round(fs.statSync(OUTPUT_INDEX_PATH).size / 1024));
  console.log("  Recipes size (KB):", Math.round(fs.statSync(OUTPUT_RECIPES_PATH).size / 1024));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
