import type { EquipmentType, MuscleGroup } from "@/types/fitness";

export type EquipmentGroup =
  | "Bodyweight"
  | "Dumbbell"
  | "Barbell"
  | "Machine"
  | "Cable"
  | "Bands"
  | "Kettlebell"
  | "Other";

export type ExerciseType = "Strength" | "Stretch" | "Mobility" | "Cardio";

export const EQUIPMENT_GROUPS: EquipmentGroup[] = [
  "Bodyweight",
  "Dumbbell",
  "Barbell",
  "Machine",
  "Cable",
  "Bands",
  "Kettlebell",
  "Other",
];

export function normalizeEquipmentGroup(raw: string): EquipmentGroup {
  const eq = raw.toLowerCase().trim();
  if (eq === "body weight" || eq === "bodyweight") return "Bodyweight";
  if (eq === "dumbbell" || eq === "dumbbells") return "Dumbbell";
  if (
    eq === "barbell" ||
    eq === "olympic barbell" ||
    eq === "ez barbell" ||
    eq === "trap bar"
  ) {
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
  if (eq === "band" || eq === "resistance band" || eq.includes("band")) {
    return "Bands";
  }
  if (eq === "kettlebell") return "Kettlebell";
  return "Other";
}

export function mapEquipmentGroupToForma(group: EquipmentGroup): EquipmentType {
  if (group === "Bodyweight" || group === "Bands") return "bodyweight";
  if (group === "Dumbbell") return "dumbbells_only";
  return "full_gym";
}

export function normalizeMuscleTerm(
  term: string,
  bodyPart?: string
): MuscleGroup | null {
  const t = term.toLowerCase().trim();
  const bp = (bodyPart ?? "").toLowerCase().trim();

  if (t.includes("pectoral") || t.includes("chest") || bp === "chest") {
    return "chest";
  }
  if (
    t.includes("lat") ||
    t.includes("upper back") ||
    t.includes("trap") ||
    t.includes("spine") ||
    t.includes("rhomboid") ||
    t.includes("levator") ||
    t.includes("back") ||
    bp === "back"
  ) {
    return "back";
  }
  if (t.includes("delt") || t.includes("shoulder") || bp === "shoulders") {
    return "shoulders";
  }
  if (t.includes("bicep")) return "biceps";
  if (t.includes("tricep")) return "triceps";
  if (t.includes("forearm") || t.includes("wrist") || bp === "lower arms") {
    return "forearms";
  }
  if (
    t.includes("abs") ||
    t.includes("oblique") ||
    t.includes("serratus") ||
    t.includes("core") ||
    bp === "waist"
  ) {
    return "core";
  }
  if (t.includes("glute")) return "glutes";
  if (
    t.includes("quad") ||
    t.includes("adductor") ||
    t.includes("abductor") ||
    t.includes("hip flexor")
  ) {
    return "quads";
  }
  if (t.includes("hamstring")) return "hamstrings";
  if (t.includes("calv") || t.includes("calf") || t.includes("soleus") || bp === "lower legs") {
    return "calves";
  }
  if (bp === "upper legs") return "quads";
  return null;
}

export function normalizeSecondaryMuscles(terms: string[]): MuscleGroup[] {
  const set = new Set<MuscleGroup>();
  for (const t of terms) {
    const mapped = normalizeMuscleTerm(t);
    if (mapped) set.add(mapped);
  }
  return Array.from(set);
}

export function inferExerciseType(name: string, bodyPart: string): ExerciseType {
  const n = name.toLowerCase();
  const bp = bodyPart.toLowerCase();
  if (
    bp === "cardio" ||
    /\b(run|sprint|jump|burpee|jack|skipping|mountain climber|cycling|row machine|skierg)\b/.test(
      n
    )
  ) {
    return "Cardio";
  }
  if (/\b(stretch|pose|cobra|child|flexor stretch)\b/.test(n)) {
    return "Stretch";
  }
  if (/\b(mobility|rotation|circle|cat cow|roll|dislocate|windmill|swing)\b/.test(n)) {
    return "Mobility";
  }
  return "Strength";
}

export function stripGenderVariant(name: string): string {
  return name.replace(/\s*\((male|female)\)\s*/gi, " ").replace(/\s+/g, " ").trim();
}
