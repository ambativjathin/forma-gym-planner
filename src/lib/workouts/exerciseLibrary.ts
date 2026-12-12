import rawDataset from "@/data/exercisesDataset.json";
import rawMatchReport from "@/data/exerciseMatchReport.json";
import type { DatasetExercise } from "./datasetMapper";
import { EXERCISE_CATALOG } from "./exerciseCatalog";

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

export interface ExerciseFilterOptions {
  query?: string;
  muscle?: string;
  equipment?: string;
  bodyPart?: string;
  difficulty?: string;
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
  return list.filter((ex) => {
    if (filters.muscle && filters.muscle !== "all") {
      const m = filters.muscle.toLowerCase();
      const matchesPrimary = ex.primaryMuscle?.toLowerCase() === m;
      const matchesTarget = ex.targetMuscle.toLowerCase().includes(m);
      if (!matchesPrimary && !matchesTarget) return false;
    }
    if (filters.equipment && filters.equipment !== "all") {
      if (
        ex.formaEquipment !== filters.equipment &&
        ex.equipmentRaw.toLowerCase() !== filters.equipment.toLowerCase()
      ) {
        return false;
      }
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
      const hay = `${ex.name} ${ex.targetMuscle} ${ex.bodyPart} ${ex.equipmentRaw} ${ex.secondaryMuscles.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const UNIQUE_BODY_PARTS = Array.from(
  new Set(DATASET_EXERCISES.map((e) => e.bodyPart))
).sort();

export const UNIQUE_RAW_EQUIPMENT = Array.from(
  new Set(DATASET_EXERCISES.map((e) => e.equipmentRaw))
).sort();
