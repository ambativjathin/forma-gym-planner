import fs from "node:fs";
import path from "node:path";

const DATASET_URL =
  "https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/data/exercises.json";
const SCHEMA_URL =
  "https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/data/exercises.schema.json";

const VALID_BODY_PARTS = new Set([
  "back",
  "cardio",
  "chest",
  "lower arms",
  "lower legs",
  "neck",
  "shoulders",
  "upper arms",
  "upper legs",
  "waist",
]);

function validateAgainstSchema(record, schema) {
  const required = schema?.$defs?.exercise?.required ?? [];
  for (const field of required) {
    if (!(field in record)) {
      return `Missing required field: ${field}`;
    }
  }
  if (!/^[0-9]{4}$/.test(record.id)) return `Invalid id: ${record.id}`;
  if (!VALID_BODY_PARTS.has(record.body_part)) {
    return `Invalid body_part: ${record.body_part}`;
  }
  if (typeof record.instructions?.en !== "string") {
    return `Missing English instructions for ${record.id}`;
  }
  if (!Array.isArray(record.instruction_steps?.en)) {
    return `Missing English instruction_steps for ${record.id}`;
  }
  return null;
}

function mapTargetToFormaMuscle(target, bodyPart) {
  const t = String(target).toLowerCase().trim();
  const bp = String(bodyPart).toLowerCase().trim();
  if (t.includes("pectoral") || bp === "chest") return "chest";
  if (
    t.includes("lat") ||
    t.includes("upper back") ||
    t.includes("trap") ||
    t.includes("spine") ||
    bp === "back"
  )
    return "back";
  if (t.includes("delt") || bp === "shoulders") return "shoulders";
  if (t.includes("bicep")) return "biceps";
  if (t.includes("tricep")) return "triceps";
  if (t.includes("forearm") || bp === "lower arms") return "forearms";
  if (t.includes("abs") || t.includes("serratus") || bp === "waist") return "core";
  if (t.includes("glute")) return "glutes";
  if (t.includes("quad") || t.includes("adductor") || t.includes("abductor"))
    return "quads";
  if (t.includes("hamstring")) return "hamstrings";
  if (t.includes("calv") || bp === "lower legs") return "calves";
  if (bp === "upper legs") return "quads";
  return null;
}

function mapEquipmentToForma(equipment) {
  const eq = String(equipment).toLowerCase().trim();
  if (
    eq === "body weight" ||
    eq === "assisted" ||
    eq === "band" ||
    eq === "resistance band"
  ) {
    return "bodyweight";
  }
  if (eq === "dumbbell") return "dumbbells_only";
  return "full_gym";
}

function inferDifficulty(name, equipment) {
  const n = name.toLowerCase();
  const eq = equipment.toLowerCase();
  if (
    n.includes("olympic") ||
    n.includes("snatch") ||
    n.includes("clean") ||
    n.includes("muscle up") ||
    n.includes("pistol") ||
    n.includes("handstand") ||
    n.includes("one arm") ||
    n.includes("single arm") ||
    n.includes("dragon flag")
  ) {
    return "advanced";
  }
  if (
    eq === "barbell" ||
    eq === "kettlebell" ||
    n.includes("deadlift") ||
    n.includes("squat") ||
    n.includes("pull-up") ||
    n.includes("chin-up") ||
    n.includes("dip")
  ) {
    return "intermediate";
  }
  return "beginner";
}

function titleCase(str) {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function normalizeName(name) {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function main() {
  console.log("Fetching schema and exercises dataset...");
  const [schemaRes, dataRes] = await Promise.all([
    fetch(SCHEMA_URL),
    fetch(DATASET_URL),
  ]);
  if (!schemaRes.ok) throw new Error(`Schema HTTP ${schemaRes.status}`);
  if (!dataRes.ok) throw new Error(`Dataset HTTP ${dataRes.status}`);

  const schema = await schemaRes.json();
  const rawList = await dataRes.json();
  if (!Array.isArray(rawList)) {
    throw new Error("Expected exercises.json to be an array");
  }

  let invalidCount = 0;
  const mapped = [];
  for (const rec of rawList) {
    const err = validateAgainstSchema(rec, schema);
    if (err) {
      invalidCount++;
      continue;
    }
    const steps =
      rec.instruction_steps.en?.filter((s) => s.trim().length > 0) ?? [];
    mapped.push({
      id: `ds_${rec.id}`,
      datasetId: rec.id,
      name: titleCase(rec.name),
      bodyPart: rec.body_part,
      targetMuscle: rec.target,
      primaryMuscle: mapTargetToFormaMuscle(rec.target, rec.body_part),
      secondaryMuscles: rec.secondary_muscles,
      equipmentRaw: rec.equipment,
      formaEquipment: mapEquipmentToForma(rec.equipment),
      difficulty: inferDifficulty(rec.name, rec.equipment),
      instructions: steps,
      source: "hasaneyldrm/exercises-dataset (MIT)",
    });
  }

  // Parse existing Forma EXERCISE_CATALOG ids & names without guessing matches
  const catalogSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/workouts/exerciseCatalog.ts"),
    "utf8"
  );
  const catalogEntries = [];
  const entryRegex = /id:\s*"([^"]+)"\s*,\s*\n\s*name:\s*"([^"]+)"/g;
  let m;
  while ((m = entryRegex.exec(catalogSrc)) !== null) {
    catalogEntries.push({ id: m[1], name: m[2] });
  }

  const byNorm = new Map();
  for (const ex of mapped) {
    const norm = normalizeName(ex.name);
    if (!byNorm.has(norm)) byNorm.set(norm, ex);
  }

  const matched = [];
  const unmatched = [];
  for (const cat of catalogEntries) {
    const hit = byNorm.get(normalizeName(cat.name));
    if (hit) {
      matched.push({
        formaId: cat.id,
        formaName: cat.name,
        datasetId: hit.id,
        datasetName: hit.name,
      });
    } else {
      unmatched.push({ formaId: cat.id, formaName: cat.name });
    }
  }

  const outDir = path.join(process.cwd(), "src/data");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "exercisesDataset.json"),
    JSON.stringify(mapped, null, 2)
  );
  const report = {
    importedAt: new Date().toISOString(),
    totalRaw: rawList.length,
    validImported: mapped.length,
    invalidSkipped: invalidCount,
    formaCatalogCount: catalogEntries.length,
    matchedCount: matched.length,
    unmatchedCount: unmatched.length,
    matched,
    unmatched,
    licenseNote:
      "Option A: MIT-licensed metadata and English instructions imported only; Gym visual media excluded.",
  };
  fs.writeFileSync(
    path.join(outDir, "exerciseMatchReport.json"),
    JSON.stringify(report, null, 2)
  );

  console.log(
    `Imported ${mapped.length}/${rawList.length} exercises (${invalidCount} invalid).`
  );
  console.log(
    `Forma catalog match: ${matched.length} matched, ${unmatched.length} unmatched.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
