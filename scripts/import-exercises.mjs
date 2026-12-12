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

const ADVANCED_PATTERNS = [
  "archer", "planche", "front lever", "back lever", "human flag", "muscle-up",
  "muscle up", "handstand", "pistol", "dragon flag", "sissy squat", "nordic",
  "glute ham", "snatch", "clean", "jerk", "arm slinger", "hanging",
  "windshield wiper", "l-sit", "v-sit", "one arm", "one-arm", "single arm",
  "single-arm", "weighted", "plyo", "clap", "explosive", "ring ", "rings",
  "iron cross", "turkish get-up", "ab wheel", "rollout", "zercher",
  "jefferson", "overhead squat",
];

const INTERMEDIATE_PATTERNS = [
  "barbell", "kettlebell", "ez bar", "ez barbell", "olympic", "trap bar",
  "pull-up", "pull up", "chin-up", "chin up", "dip", "deadlift", "squat",
  "lunge", "bulgarian", "romanian", "overhead press", "military press",
  "cable", "smith machine", "leverage", "sled", "assisted", "decline",
  "incline", "push-up", "push up", "inverted row", "hip thrust", "bench press",
];

const BEGINNER_BODYWEIGHT_PATTERNS = [
  "wall ", "knee ", "kneeling", "incline push", "glute bridge", "bird dog",
  "dead bug", "plank", "crunch", "march", "step-up", "step up", "calf raise",
  "jumping jack", "stretch", "cat cow", "child", "seated ", "lying ",
];

const BEGINNER_ISOLATION_PATTERNS = [
  "curl", "pushdown", "extension", "raise", "fly", "pulldown", "row",
  "chest press", "shoulder press", "shrug", "kickback",
];

function deriveDifficulty(name, equipment) {
  const n = name.toLowerCase().trim();
  const eq = equipment.toLowerCase().trim();
  if (ADVANCED_PATTERNS.some((p) => n.includes(p))) return "advanced";
  if (
    eq.includes("barbell") ||
    eq.includes("kettlebell") ||
    eq.includes("olympic") ||
    INTERMEDIATE_PATTERNS.some((p) => n.includes(p))
  ) {
    if (
      (n.includes("wall ") || n.includes("knee ") || n.includes("incline push")) &&
      !eq.includes("barbell")
    ) {
      return "beginner";
    }
    return "intermediate";
  }
  if (BEGINNER_BODYWEIGHT_PATTERNS.some((p) => n.includes(p))) return "beginner";
  const isBeginnerGear =
    eq === "body weight" ||
    eq === "bodyweight" ||
    eq === "dumbbell" ||
    eq === "band" ||
    eq === "resistance band" ||
    eq.includes("machine");
  if (isBeginnerGear && BEGINNER_ISOLATION_PATTERNS.some((p) => n.includes(p))) {
    return "beginner";
  }
  return "unrated";
}

function normalizeEquipmentGroup(raw) {
  const eq = String(raw).toLowerCase().trim();
  if (eq === "body weight" || eq === "bodyweight") return "Bodyweight";
  if (eq === "dumbbell" || eq === "dumbbells") return "Dumbbell";
  if (eq === "barbell" || eq === "olympic barbell" || eq === "ez barbell" || eq === "trap bar") {
    return "Barbell";
  }
  if (
    eq === "leverage machine" ||
    eq === "smith machine" ||
    eq === "sled machine" ||
    eq === "assisted" ||
    eq.includes("machine")
  ) {
    return "Machine";
  }
  if (eq === "cable") return "Cable";
  if (eq === "band" || eq === "resistance band" || eq.includes("band")) return "Bands";
  if (eq === "kettlebell") return "Kettlebell";
  return "Other";
}

function mapEquipmentGroupToForma(group) {
  if (group === "Bodyweight" || group === "Bands") return "bodyweight";
  if (group === "Dumbbell") return "dumbbells_only";
  return "full_gym";
}

function normalizeMuscleTerm(term, bodyPart) {
  const t = String(term).toLowerCase().trim();
  const bp = String(bodyPart || "").toLowerCase().trim();
  if (t.includes("pectoral") || t.includes("chest") || bp === "chest") return "chest";
  if (
    t.includes("lat") || t.includes("upper back") || t.includes("trap") ||
    t.includes("spine") || t.includes("rhomboid") || t.includes("levator") ||
    t.includes("back") || bp === "back"
  ) return "back";
  if (t.includes("delt") || t.includes("shoulder") || bp === "shoulders") return "shoulders";
  if (t.includes("bicep")) return "biceps";
  if (t.includes("tricep")) return "triceps";
  if (t.includes("forearm") || t.includes("wrist") || bp === "lower arms") return "forearms";
  if (t.includes("abs") || t.includes("oblique") || t.includes("serratus") || t.includes("core") || bp === "waist") {
    return "core";
  }
  if (t.includes("glute")) return "glutes";
  if (t.includes("quad") || t.includes("adductor") || t.includes("abductor") || t.includes("hip flexor")) {
    return "quads";
  }
  if (t.includes("hamstring")) return "hamstrings";
  if (t.includes("calv") || t.includes("calf") || t.includes("soleus") || bp === "lower legs") return "calves";
  if (bp === "upper legs") return "quads";
  return null;
}

function inferExerciseType(name, bodyPart) {
  const n = name.toLowerCase();
  const bp = bodyPart.toLowerCase();
  if (
    bp === "cardio" ||
    /\b(run|sprint|jump|burpee|jack|skipping|mountain climber|cycling|row machine|skierg)\b/.test(n)
  ) {
    return "Cardio";
  }
  if (/\b(stretch|pose|cobra|child|flexor stretch)\b/.test(n)) return "Stretch";
  if (/\b(mobility|rotation|circle|cat cow|roll|dislocate|windmill|swing)\b/.test(n)) return "Mobility";
  return "Strength";
}

function stripGenderVariant(name) {
  return name.replace(/\s*\((male|female)\)\s*/gi, " ").replace(/\s+/g, " ").trim();
}

function titleCase(str) {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function validateAgainstSchema(record, schema) {
  const required = schema?.$defs?.exercise?.required ?? [];
  for (const field of required) {
    if (!(field in record)) return `Missing required field: ${field}`;
  }
  if (!/^[0-9]{4}$/.test(record.id)) return `Invalid id: ${record.id}`;
  if (!VALID_BODY_PARTS.has(record.body_part)) return `Invalid body_part: ${record.body_part}`;
  if (typeof record.instructions?.en !== "string") return `Missing EN instructions`;
  if (!Array.isArray(record.instruction_steps?.en)) return `Missing EN steps`;
  return null;
}

async function main() {
  const outDir = path.join(process.cwd(), "src/data");
  const prevPath = path.join(outDir, "exercisesDataset.json");
  const prevDiffMap = new Map();
  if (fs.existsSync(prevPath)) {
    const prevList = JSON.parse(fs.readFileSync(prevPath, "utf8"));
    for (const p of prevList) prevDiffMap.set(p.id, p.difficulty);
  }

  console.log("Fetching schema and exercises dataset...");
  const [schemaRes, dataRes] = await Promise.all([
    fetch(SCHEMA_URL),
    fetch(DATASET_URL),
  ]);
  if (!schemaRes.ok) throw new Error(`Schema HTTP ${schemaRes.status}`);
  if (!dataRes.ok) throw new Error(`Dataset HTTP ${dataRes.status}`);

  const schema = await schemaRes.json();
  const rawList = await dataRes.json();

  const seenNames = new Set();
  const mapped = [];
  const changedDiffs = [];
  let duplicatesMerged = 0;

  for (const rec of rawList) {
    if (validateAgainstSchema(rec, schema)) continue;
    const cleanName = titleCase(stripGenderVariant(rec.name));
    const dedupKey = `${cleanName.toLowerCase()}::${rec.equipment.toLowerCase()}`;
    if (seenNames.has(dedupKey)) {
      duplicatesMerged++;
      continue;
    }
    seenNames.add(dedupKey);

    const equipmentGroup = normalizeEquipmentGroup(rec.equipment);
    const primaryMuscle = normalizeMuscleTerm(rec.target, rec.body_part);
    const secForma = Array.from(
      new Set(
        rec.secondary_muscles
          .map((s) => normalizeMuscleTerm(s))
          .filter((m) => m && m !== primaryMuscle)
      )
    );
    const difficulty = deriveDifficulty(cleanName, rec.equipment);
    const id = `ds_${rec.id}`;
    const prevDiff = prevDiffMap.get(id);
    if (prevDiff && prevDiff !== difficulty) {
      changedDiffs.push({ id, name: cleanName, from: prevDiff, to: difficulty });
    }

    mapped.push({
      id,
      datasetId: rec.id,
      name: cleanName,
      bodyPart: rec.body_part,
      targetMuscle: primaryMuscle ?? rec.target,
      primaryMuscle,
      secondaryMuscles: rec.secondary_muscles,
      secondaryFormaMuscles: secForma,
      equipmentRaw: rec.equipment,
      equipmentGroup,
      formaEquipment: mapEquipmentGroupToForma(equipmentGroup),
      exerciseType: inferExerciseType(cleanName, rec.body_part),
      difficulty,
      instructions: rec.instruction_steps.en?.filter((s) => s.trim().length > 0) ?? [],
      source: "hasaneyldrm/exercises-dataset (MIT)",
    });
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(prevPath, JSON.stringify(mapped, null, 2));
  fs.writeFileSync(
    path.join(outDir, "difficultyChanges50.json"),
    JSON.stringify(changedDiffs.slice(0, 50), null, 2)
  );

  console.log(`Imported ${mapped.length} exercises (merged ${duplicatesMerged} male/female duplicates).`);
  console.log(`Difficulty changed on ${changedDiffs.length} exercises (saved first 50 to src/data/difficultyChanges50.json).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
