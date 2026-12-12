import type { EquipmentType, MuscleGroup } from "@/types/fitness";
import {
  deriveExerciseDifficulty,
  type ExerciseDifficulty,
} from "./difficultyRules";
import {
  inferExerciseType,
  mapEquipmentGroupToForma,
  normalizeEquipmentGroup,
  normalizeMuscleTerm,
  normalizeSecondaryMuscles,
  stripGenderVariant,
  type EquipmentGroup,
  type ExerciseType,
} from "./exerciseNormalization";

export interface RawDatasetExercise {
  id: string;
  name: string;
  category: string;
  body_part: string;
  equipment: string;
  instructions: Record<string, string>;
  instruction_steps: Record<string, string[]>;
  muscle_group: string;
  secondary_muscles: string[];
  target: string;
  media_id?: string;
  image?: string;
  gif_url?: string;
  attribution?: string;
  created_at?: string;
}

export interface DatasetExercise {
  id: string;
  datasetId: string;
  name: string;
  bodyPart: string;
  targetMuscle: string;
  primaryMuscle: MuscleGroup | null;
  secondaryMuscles: string[];
  secondaryFormaMuscles: MuscleGroup[];
  equipmentRaw: string;
  equipmentGroup: EquipmentGroup;
  formaEquipment: EquipmentType;
  exerciseType: ExerciseType;
  difficulty: ExerciseDifficulty;
  instructions: string[];
  source: string;
}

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

export function validateDatasetRecord(rec: unknown): rec is RawDatasetExercise {
  if (!rec || typeof rec !== "object") return false;
  const r = rec as Record<string, unknown>;
  if (typeof r.id !== "string" || !/^[0-9]{4}$/.test(r.id)) return false;
  if (typeof r.name !== "string" || r.name.trim().length === 0) return false;
  if (typeof r.body_part !== "string" || !VALID_BODY_PARTS.has(r.body_part)) return false;
  if (typeof r.equipment !== "string" || r.equipment.trim().length === 0) return false;
  if (typeof r.target !== "string" || r.target.trim().length === 0) return false;
  if (!Array.isArray(r.secondary_muscles)) return false;
  const instr = r.instructions as Record<string, unknown> | undefined;
  const steps = r.instruction_steps as Record<string, unknown> | undefined;
  if (!instr || typeof instr.en !== "string") return false;
  if (!steps || !Array.isArray(steps.en)) return false;
  return true;
}

export function mapTargetToFormaMuscle(
  target: string,
  bodyPart: string
): MuscleGroup | null {
  const t = target.toLowerCase().trim();
  const bp = bodyPart.toLowerCase().trim();

  if (t.includes("pectoral") || bp === "chest") return "chest";
  if (
    t.includes("lat") ||
    t.includes("upper back") ||
    t.includes("trap") ||
    t.includes("spine") ||
    bp === "back"
  ) {
    return "back";
  }
  if (t.includes("delt") || bp === "shoulders") return "shoulders";
  if (t.includes("bicep")) return "biceps";
  if (t.includes("tricep")) return "triceps";
  if (t.includes("forearm") || bp === "lower arms") return "forearms";
  if (t.includes("abs") || t.includes("serratus") || bp === "waist") return "core";
  if (t.includes("glute")) return "glutes";
  if (t.includes("quad") || t.includes("adductor") || t.includes("abductor")) return "quads";
  if (t.includes("hamstring")) return "hamstrings";
  if (t.includes("calv") || bp === "lower legs") return "calves";
  if (bp === "upper legs") return "quads";
  return null;
}

export function mapEquipmentToForma(equipment: string): EquipmentType {
  const eq = equipment.toLowerCase().trim();
  if (eq === "body weight" || eq === "assisted" || eq === "band" || eq === "resistance band") {
    return "bodyweight";
  }
  if (eq === "dumbbell") {
    return "dumbbells_only";
  }
  return "full_gym";
}

export function inferDifficulty(
  name: string,
  equipment: string
): "beginner" | "intermediate" | "advanced" {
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

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/**
 * Maps a validated raw dataset exercise to Forma's exercise model.
 * Intentionally excludes Gym visual media fields (Option A: MIT text/metadata only).
 */
export function mapDatasetToForma(rec: RawDatasetExercise): DatasetExercise {
  const steps = rec.instruction_steps.en?.filter((s) => s.trim().length > 0) ?? [];
  const fallbackSteps =
    steps.length > 0
      ? steps
      : rec.instructions.en
          .split(/\.\s+/)
          .map((s) => s.trim())
          .filter(Boolean);

  const cleanName = titleCase(stripGenderVariant(rec.name));
  const equipmentGroup = normalizeEquipmentGroup(rec.equipment);
  const primaryMuscle = normalizeMuscleTerm(rec.target, rec.body_part);
  const secondaryFormaMuscles = normalizeSecondaryMuscles(
    rec.secondary_muscles
  ).filter((m) => m !== primaryMuscle);

  return {
    id: `ds_${rec.id}`,
    datasetId: rec.id,
    name: cleanName,
    bodyPart: rec.body_part,
    targetMuscle: primaryMuscle ?? rec.target,
    primaryMuscle,
    secondaryMuscles: rec.secondary_muscles,
    secondaryFormaMuscles,
    equipmentRaw: rec.equipment,
    equipmentGroup,
    formaEquipment: mapEquipmentGroupToForma(equipmentGroup),
    exerciseType: inferExerciseType(cleanName, rec.body_part),
    difficulty: deriveExerciseDifficulty(cleanName, rec.equipment),
    instructions: fallbackSteps,
    source: "hasaneyldrm/exercises-dataset (MIT)",
  };
}

export function normalizeExerciseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function matchCatalogToDataset(
  catalog: { id: string; name: string }[],
  dataset: DatasetExercise[]
): {
  matched: {
    formaId: string;
    formaName: string;
    datasetId: string;
    datasetName: string;
  }[];
  unmatched: { formaId: string; formaName: string }[];
} {
  const byNorm = new Map<string, DatasetExercise>();
  for (const d of dataset) {
    const norm = normalizeExerciseName(d.name);
    if (!byNorm.has(norm)) {
      byNorm.set(norm, d);
    }
  }

  const matched: {
    formaId: string;
    formaName: string;
    datasetId: string;
    datasetName: string;
  }[] = [];
  const unmatched: { formaId: string; formaName: string }[] = [];

  for (const ex of catalog) {
    const norm = normalizeExerciseName(ex.name);
    const hit = byNorm.get(norm);
    if (hit) {
      matched.push({
        formaId: ex.id,
        formaName: ex.name,
        datasetId: hit.id,
        datasetName: hit.name,
      });
    } else {
      unmatched.push({ formaId: ex.id, formaName: ex.name });
    }
  }

  return { matched, unmatched };
}
