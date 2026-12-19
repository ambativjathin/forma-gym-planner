/**
 * Shared food classification, allergen detection, unit normalisation,
 * and outlier validation rules used by both the Phase 2 import pipeline
 * (`scripts/import-foods.mjs`) and runtime helpers.
 */

export const ALL_NUTRIENT_KEYS = [
  "calories",
  "proteinG",
  "carbsG",
  "fatG",
  "fibreG",
  "sugarG",
  "sodiumMg",
  "ironMg",
  "calciumMg",
  "vitaminAMcg",
  "vitaminCMg",
  "vitaminDMcg",
  "vitaminB12Mcg",
  "folateMcg",
  "potassiumMg",
  "magnesiumMg",
  "zincMg",
];

/**
 * Jain-friendly dietary rule:
 * 1. Must be strictly vegetarian (no meat, poultry, fish, shellfish, or eggs).
 * 2. Must NOT contain alliums (onion, garlic, shallot, leek, spring onion, scallion, chive).
 * 3. Must NOT contain underground root/tuber vegetables (potato, sweet potato, carrot,
 *    radish, beetroot, turnip, yam/suran, taro/arbi, lotus root, cassava/tapioca,
 *    fresh ginger, fresh turmeric root).
 * 4. Must NOT contain honey or alcohol.
 */
export const JAIN_FORBIDDEN_TERMS = [
  "onion",
  "pyaz",
  "pyaaz",
  "kanda",
  "garlic",
  "lahsun",
  "lehsun",
  "shallot",
  "leek",
  "scallion",
  "spring onion",
  "chive",
  "potato",
  "potatoes",
  "aloo",
  "alu",
  "batata",
  "sweet potato",
  "shakarkandi",
  "carrot",
  "gajar",
  "radish",
  "mooli",
  "muli",
  "beet",
  "beetroot",
  "chukandar",
  "turnip",
  "shalgam",
  "yam",
  "suran",
  "jimikand",
  "taro",
  "arbi",
  "colocasia",
  "lotus root",
  "kamal kakdi",
  "cassava",
  "tapioca",
  "sabudana",
  "ginger",
  "adrak",
  "turmeric root",
  "kachi haldi",
  "honey",
  "shahad",
];

const MEAT_FISH_TERMS = [
  "chicken",
  "mutton",
  "lamb",
  "goat",
  "beef",
  "pork",
  "bacon",
  "ham",
  "sausage",
  "salami",
  "pepperoni",
  "turkey",
  "duck",
  "fish",
  "rohu",
  "katla",
  "hilsa",
  "ilish",
  "pomfret",
  "surmai",
  "salmon",
  "tuna",
  "sardine",
  "mackerel",
  "anchovy",
  "cod",
  "tilapia",
  "prawn",
  "prawns",
  "shrimp",
  "crab",
  "lobster",
  "squid",
  "calamari",
  "mussel",
  "oyster",
  "keema",
  "kheema",
  "meat",
  "seafood",
  "gelatin",
  "lard",
  "tallow",
  "bone broth",
  "murgh",
  "gosht",
  "machli",
  "machi",
  "chingri",
];

const EGG_TERMS = [
  "egg",
  "eggs",
  "omelette",
  "omelet",
  "anda",
  "ande",
  "bhurji",
  "frittata",
  "mayonnaise",
  "mayo",
  "meringue",
];

const DAIRY_TERMS = [
  "milk",
  "doodh",
  "curd",
  "dahi",
  "yogurt",
  "yoghurt",
  "paneer",
  "chhena",
  "chhenna",
  "chenna",
  "ghee",
  "butter",
  "makhan",
  "makhani",
  "cheese",
  "cream",
  "malai",
  "lassi",
  "chaas",
  "buttermilk",
  "whey",
  "casein",
  "lactose",
  "khoya",
  "mawa",
  "khoa",
  "rabri",
  "kheer",
  "rasmalai",
  "rasgulla",
  "gulab jamun",
  "kulfi",
  "ice cream",
  "raita",
  "shrikhand",
  "kadhi",
];

const GLUTEN_TERMS = [
  "wheat",
  "atta",
  "maida",
  "sooji",
  "suji",
  "rava",
  "semolina",
  "dalia",
  "daliya",
  "roti",
  "chapati",
  "chapatti",
  "phulka",
  "paratha",
  "parantha",
  "naan",
  "kulcha",
  "bhatura",
  "poori",
  "puri",
  "bread",
  "pav",
  "buns",
  "bun",
  "pasta",
  "noodle",
  "noodles",
  "vermicelli",
  "seviyan",
  "barley",
  "jau",
  "rye",
  "malt",
  "biscuit",
  "cookie",
  "cake",
  "rusk",
  "samosa",
  "kachori",
  "mathri",
  "kulhad",
  "upma",
  "halwa",
];

const NUT_TERMS = [
  "peanut",
  "peanuts",
  "groundnut",
  "moongphali",
  "mungfali",
  "almond",
  "badam",
  "cashew",
  "kaju",
  "walnut",
  "akhrot",
  "pistachio",
  "pista",
  "hazelnut",
  "pecan",
  "macadamia",
  "pine nut",
  "chilgoza",
  "chironji",
];

const SOY_TERMS = [
  "soy",
  "soya",
  "soybean",
  "tofu",
  "tempeh",
  "edamame",
  "tamari",
  "miso",
  "soy milk",
];

const FISH_TERMS = [
  "fish",
  "rohu",
  "katla",
  "hilsa",
  "ilish",
  "pomfret",
  "surmai",
  "salmon",
  "tuna",
  "sardine",
  "mackerel",
  "anchovy",
  "cod",
  "tilapia",
  "machli",
  "machi",
];

const SHELLFISH_TERMS = [
  "prawn",
  "prawns",
  "shrimp",
  "crab",
  "lobster",
  "squid",
  "calamari",
  "mussel",
  "oyster",
  "clam",
  "scallop",
  "chingri",
  "shellfish",
];

const SESAME_TERMS = ["sesame", "til", "tahini", "gingelly"];

function containsWordOrTerm(haystack, terms) {
  return terms.some((term) => {
    // Word-boundary check for short terms to avoid false positives (e.g., "eggplant" vs "egg", "ham" vs "chana")
    if (term.length <= 4 || term === "egg" || term === "eggs" || term === "yam" || term === "til" || term === "nut") {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`\\b${escaped}\\b`, "i").test(haystack);
    }
    return haystack.includes(term);
  });
}

/**
 * Classifies compatible diet tags for a food item based on its name and ingredients.
 */
export function classifyDietTags(name, ingredients = [], rawTags = []) {
  const haystack = `${name} ${ingredients.join(" ")} ${rawTags.join(" ")}`.toLowerCase();

  // Special case: eggplant/brinjal is not an egg!
  const cleanedHaystack = haystack
    .replace(/\beggplant\b/g, "brinjal")
    .replace(/\baloo\b/g, "potato")
    .replace(/\balu\b/g, "potato");

  const hasMeatOrFish = containsWordOrTerm(cleanedHaystack, MEAT_FISH_TERMS);
  if (hasMeatOrFish) {
    return ["non_vegetarian"];
  }

  const hasEgg = containsWordOrTerm(cleanedHaystack, EGG_TERMS);
  if (hasEgg) {
    return ["eggetarian", "non_vegetarian"];
  }

  const tags = ["vegetarian", "eggetarian", "non_vegetarian"];
  const hasDairy = containsWordOrTerm(cleanedHaystack, DAIRY_TERMS);
  const hasHoney = containsWordOrTerm(cleanedHaystack, ["honey", "shahad"]);

  if (!hasDairy && !hasHoney) {
    tags.push("vegan");
  }

  const hasJainForbidden = containsWordOrTerm(cleanedHaystack, JAIN_FORBIDDEN_TERMS);
  if (!hasJainForbidden) {
    tags.push("jain");
  }

  return tags;
}

/**
 * Detects standard allergens: dairy, gluten, nuts, soy, eggs, fish, shellfish, sesame.
 */
export function classifyAllergens(name, ingredients = [], rawAllergenTags = []) {
  const haystack = `${name} ${ingredients.join(" ")} ${rawAllergenTags.join(" ")}`
    .toLowerCase()
    .replace(/\beggplant\b/g, "brinjal");

  const allergens = new Set();
  if (containsWordOrTerm(haystack, DAIRY_TERMS) || haystack.includes("en:milk")) {
    allergens.add("dairy");
  }
  if (containsWordOrTerm(haystack, GLUTEN_TERMS) || haystack.includes("en:gluten")) {
    allergens.add("gluten");
  }
  if (
    containsWordOrTerm(haystack, NUT_TERMS) ||
    haystack.includes("en:nuts") ||
    haystack.includes("en:peanuts")
  ) {
    allergens.add("nuts");
  }
  if (containsWordOrTerm(haystack, SOY_TERMS) || haystack.includes("en:soybeans")) {
    allergens.add("soy");
  }
  if (containsWordOrTerm(haystack, EGG_TERMS) || haystack.includes("en:eggs")) {
    allergens.add("eggs");
  }
  if (containsWordOrTerm(haystack, FISH_TERMS) || haystack.includes("en:fish")) {
    allergens.add("fish");
  }
  if (
    containsWordOrTerm(haystack, SHELLFISH_TERMS) ||
    haystack.includes("en:crustaceans") ||
    haystack.includes("en:molluscs")
  ) {
    allergens.add("shellfish");
  }
  if (containsWordOrTerm(haystack, SESAME_TERMS) || haystack.includes("en:sesame-seeds")) {
    allergens.add("sesame");
  }

  return Array.from(allergens);
}

/**
 * Rounds a number to 1 decimal place, preserving null/undefined/NaN as null.
 */
export function cleanNutrientValue(val) {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 10) / 10;
}

/**
 * Validates and normalises a per-100g/100ml nutrient object.
 * Missing values remain null (never 0), while genuine zeros (such as table salt's 0 kcal) are preserved.
 * Uses category-aware sodium bounds and tighter Atwater checks for Open Food Facts.
 */
export function validateAndNormalizeNutrients(raw, foodName = "", options = {}) {
  const source = options.source || "";
  const strictAtwater = Boolean(options.strictAtwater || source === "Open Food Facts");
  const isIndb = source === "Anuvaad INDB";

  const out = {};
  for (const key of ALL_NUTRIENT_KEYS) {
    out[key] = cleanNutrientValue(raw?.[key]);
  }

  const warnings = [];
  let rejectedReason = null;

  const nameLower = String(foodName || "").toLowerCase();
  const isPureSalt =
    /\b(salt|namak)\b/i.test(nameLower) &&
    !/\b(soup|biscuit|chips|wafer|namkeen|ketchup|sauce|mix|lassi|salted|pickle|achaar|masala|seasoning|cracker|butter|cheese|nut|peanut|cashew|almond)\b/i.test(
      nameLower
    );
  const isSpiceBlend =
    /\b(masala|seasoning|spice|spices|chaat|chat masala|garam masala|magic masala|dry rub|bouillon|stock cube|papad)\b/i.test(
      nameLower
    ) && !/\b(curry|paneer|chicken|mutton|dal|chana|rajma|aloo|bhindi|rice|dosa|khichdi|soup)\b/i.test(nameLower);
  const isPickleOrSauce =
    /\b(pickle|achaar|achar|soy sauce|tamari|fish sauce|brown sauce|worcestershire|sauce|chutney|miso|paste)\b/i.test(
      nameLower
    );
  const isSoup = /\b(soup|consomme|broth|ramen)\b/i.test(nameLower);

  // Genuine zero handling: pure table/rock/sea salt legitimately has 0 kcal and 0 macros.
  // If sodium is present and macros are missing/zero, treat them as genuine 0 rather than rejecting as missing.
  if (isPureSalt && out.sodiumMg !== null && out.sodiumMg > 0) {
    if (out.calories === null) out.calories = 0;
    if (out.proteinG === null) out.proteinG = 0;
    if (out.carbsG === null) out.carbsG = 0;
    if (out.fatG === null) out.fatG = 0;
  }

  const hasAnyMacro =
    out.calories !== null ||
    out.proteinG !== null ||
    out.carbsG !== null ||
    out.fatG !== null;

  if (!hasAnyMacro) {
    rejectedReason = "Missing all energy and macronutrient values";
    return { nutrients: out, warnings, checkValues: false, rejectedReason };
  }

  if (out.calories !== null && out.calories > 920) {
    rejectedReason = `Outlier calories (${out.calories} kcal/100g > 920)`;
    return { nutrients: out, warnings, checkValues: false, rejectedReason };
  }

  const macroSum =
    (out.proteinG ?? 0) + (out.carbsG ?? 0) + (out.fatG ?? 0);
  if (macroSum > 105) {
    rejectedReason = `Outlier macro sum (${macroSum.toFixed(1)}g/100g > 105g)`;
    return { nutrients: out, warnings, checkValues: false, rejectedReason };
  }

  // Category-aware sodium limits (mg/100g)
  let maxAllowedSodiumMg = 10000;
  let warnSodiumMg = 5000;
  let categoryLabel = "general";

  if (isPureSalt) {
    maxAllowedSodiumMg = 40000;
    warnSodiumMg = 39500;
    categoryLabel = "salt";
  } else if (isSpiceBlend) {
    maxAllowedSodiumMg = 20000;
    warnSodiumMg = 8000;
    categoryLabel = "spice/seasoning";
  } else if (isPickleOrSauce) {
    maxAllowedSodiumMg = 15000;
    warnSodiumMg = 5000;
    categoryLabel = "pickle/sauce";
  } else if (isSoup) {
    maxAllowedSodiumMg = isIndb ? 1500 : 2500;
    warnSodiumMg = 1000;
    categoryLabel = "soup";
  }

  if (out.sodiumMg !== null && out.sodiumMg > maxAllowedSodiumMg) {
    rejectedReason =
      isSoup && isIndb
        ? `Quarantined INDB soup sodium (${out.sodiumMg}mg/100g > 1500mg — verify against raw INDB source)`
        : `Outlier sodium for ${categoryLabel} (${out.sodiumMg}mg/100g > ${maxAllowedSodiumMg}mg)`;
    return { nutrients: out, warnings, checkValues: false, rejectedReason };
  }

  if (out.sodiumMg !== null && out.sodiumMg > warnSodiumMg && !isPureSalt) {
    warnings.push(`High sodium (${out.sodiumMg}mg/100g, ${categoryLabel})`);
  }

  if (
    out.calories !== null &&
    out.proteinG !== null &&
    out.carbsG !== null &&
    out.fatG !== null
  ) {
    const estKcal = out.proteinG * 4 + out.carbsG * 4 + out.fatG * 9;
    const denom = Math.max(out.calories, estKcal, 1);
    const relDiff = Math.abs(estKcal - out.calories) / denom;
    const rejectDiff = strictAtwater ? 0.45 : 0.6;
    const warnDiff = strictAtwater ? 0.25 : 0.45;

    if (Math.max(out.calories, estKcal) > 60 && relDiff > rejectDiff) {
      rejectedReason = `Atwater energy mismatch (${out.calories} kcal vs Atwater ${Math.round(estKcal)} kcal, ${(relDiff * 100).toFixed(0)}% diff)`;
      return { nutrients: out, warnings, checkValues: false, rejectedReason };
    }
    if (out.calories > 30 && relDiff > warnDiff) {
      warnings.push(
        `Calorie-macro mismatch for "${foodName}": reported ${out.calories} kcal vs Atwater ${Math.round(estKcal)} kcal (${(relDiff * 100).toFixed(0)}% diff)`
      );
    }
  }

  return { nutrients: out, warnings, checkValues: warnings.length > 0, rejectedReason };
}

/**
 * Determines whether a food is measured per 100ml (liquid) or per 100g (solid).
 */
export function detectUnitBasis(name, servingUnit = "") {
  const text = `${name} ${servingUnit}`.toLowerCase();
  const liquidPatterns = [
    "tea",
    "chai",
    "coffee",
    "lassi",
    "buttermilk",
    "chaas",
    "milk",
    "juice",
    "rasam",
    "soup",
    "kanji",
    "sharbat",
    "nimbu pani",
    "coconut water",
    "smoothie",
    "shake",
    "drink",
    "beverage",
    "cola",
    "soda",
    "ml",
  ];
  // Avoid marking "milk powder" or "rasam powder" or "tea biscuit" as liquid
  if (/\b(powder|biscuit|cake|barfi|peda|mix|dry|leaf|leaves)\b/i.test(text)) {
    return "100g";
  }
  return containsWordOrTerm(text, liquidPatterns) ? "100ml" : "100g";
}
