import type { DatasetExercise } from "./datasetMapper";
import { normalizeExerciseName } from "./datasetMapper";
import { EXERCISE_CATALOG } from "./exerciseCatalog";

export type SortOption = "recommended" | "az" | "muscle";

export interface ExerciseFilterOptions {
  query?: string;
  muscle?: string;
  equipment?: string;
  otherEquipmentRaw?: string;
  type?: string;
  bodyPart?: string;
  difficulty?: string;
  sort?: SortOption;
}

const CATALOG_NAME_SET = new Set(
  EXERCISE_CATALOG.map((c) => normalizeExerciseName(c.name))
);

export function scoreExerciseRecommended(ex: DatasetExercise): number {
  let score = 0;
  if (CATALOG_NAME_SET.has(normalizeExerciseName(ex.name))) score += 100;
  if (ex.difficulty === "beginner") score += 40;
  else if (ex.difficulty === "intermediate") score += 25;
  else if (ex.difficulty === "advanced") score += 10;

  if (
    ex.equipmentGroup === "Bodyweight" ||
    ex.equipmentGroup === "Dumbbell" ||
    ex.equipmentGroup === "Barbell"
  ) {
    score += 15;
  }
  return score;
}

export function filterDatasetExercises(
  list: DatasetExercise[],
  filters: ExerciseFilterOptions
): DatasetExercise[] {
  const q = filters.query?.toLowerCase().trim() ?? "";
  const filtered = list.filter((ex) => {
    if (filters.muscle && filters.muscle !== "all") {
      const m = filters.muscle.toLowerCase();
      if (ex.primaryMuscle?.toLowerCase() !== m) return false;
    }
    if (filters.equipment && filters.equipment !== "all") {
      if (ex.equipmentGroup !== filters.equipment) return false;
      if (
        filters.equipment === "Other" &&
        filters.otherEquipmentRaw &&
        filters.otherEquipmentRaw !== "all"
      ) {
        if (
          ex.equipmentRaw.toLowerCase() !==
          filters.otherEquipmentRaw.toLowerCase()
        ) {
          return false;
        }
      }
    }
    if (filters.type && filters.type !== "all") {
      if (ex.exerciseType !== filters.type) return false;
    }
    if (filters.bodyPart && filters.bodyPart !== "all") {
      if (ex.bodyPart.toLowerCase() !== filters.bodyPart.toLowerCase()) {
        return false;
      }
    }
    if (filters.difficulty && filters.difficulty !== "all") {
      if (ex.difficulty !== filters.difficulty) return false;
    }
    if (q) {
      const hay = `${ex.name} ${ex.primaryMuscle ?? ""} ${ex.targetMuscle} ${ex.secondaryFormaMuscles.join(" ")} ${ex.equipmentGroup} ${ex.equipmentRaw}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sortMode = filters.sort ?? "recommended";
  return [...filtered].sort((a, b) => {
    if (sortMode === "az") {
      return a.name.localeCompare(b.name);
    }
    if (sortMode === "muscle") {
      const mA = a.primaryMuscle ?? "zzz";
      const mB = b.primaryMuscle ?? "zzz";
      const cmp = mA.localeCompare(mB);
      return cmp !== 0 ? cmp : a.name.localeCompare(b.name);
    }
    const diff = scoreExerciseRecommended(b) - scoreExerciseRecommended(a);
    return diff !== 0 ? diff : a.name.length - b.name.length;
  });
}
