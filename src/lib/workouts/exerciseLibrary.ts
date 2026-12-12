import rawDataset from "@/data/exercisesDataset.json";
import rawMatchReport from "@/data/exerciseMatchReport.json";
import type { DatasetExercise } from "./datasetMapper";
import { EXERCISE_CATALOG } from "./exerciseCatalog";
import { normalizeExerciseName } from "./datasetMapper";

export const DATASET_EXERCISES = rawDataset as DatasetExercise[];
export const EXERCISE_MATCH_REPORT = rawMatchReport as {
  importedAt: string;
  totalRaw: number;
  validImported: number;
  invalidSkipped: number;
  formaCatalogCount: number;
  matchedCount: number;
  unmatchedCount: number;
  matched: {
    formaId: string;
    formaName: string;
    datasetId: string;
    datasetName: string;
  }[];
  unmatched: { formaId: string; formaName: string }[];
  licenseNote: string;
};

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

/**
 * Default popularity + beginner-friendly ranking rule:
 * 1. Matches Forma's curated staple catalog (+100)
 * 2. Beginner (+40) > Intermediate (+25) > Advanced (+10) > Unrated (0)
 * 3. Common gear Bodyweight / Dumbbell / Barbell (+15)
 */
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

export function getDatasetExerciseById(id: string): DatasetExercise | undefined {
  return DATASET_EXERCISES.find((e) => e.id === id || e.datasetId === id);
}

export function getMatchedFormaCatalogExercise(datasetId: string) {
  const match = EXERCISE_MATCH_REPORT.matched.find(
    (m) => m.datasetId === datasetId
  );
  if (!match) return null;
  return EXERCISE_CATALOG.find((c) => c.id === match.formaId) ?? null;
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

export const UNIQUE_BODY_PARTS = Array.from(
  new Set(DATASET_EXERCISES.map((e) => e.bodyPart))
).sort();

export const OTHER_RAW_EQUIPMENT = Array.from(
  new Set(
    DATASET_EXERCISES.filter((e) => e.equipmentGroup === "Other").map(
      (e) => e.equipmentRaw
    )
  )
).sort();
