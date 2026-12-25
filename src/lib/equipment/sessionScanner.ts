import type { EquipmentType, ExerciseItem, WorkoutSession } from "@/types/fitness";
import { EXERCISE_CATALOG } from "@/lib/workouts/exerciseCatalog";
import { toExerciseItem } from "@/lib/workouts/planGenerator";
import type { EquipmentCatalogItem, GymProfile } from "./types";
import { resolveGymDatasetEquipment } from "./presets";

export interface FlaggedExerciseIssue {
  sessionId: string;
  sessionName: string;
  exerciseId: string;
  exerciseName: string;
  primaryMuscle: ExerciseItem["primaryMuscle"];
  reason: string;
  suggestedSwap: ExerciseItem | null;
}

export function isExerciseCompatibleWithGym(
  ex: Pick<ExerciseItem, "equipment" | "equipmentRaw" | "customEquipmentId">,
  gym: GymProfile | null | undefined,
  catalog: EquipmentCatalogItem[]
): boolean {
  if (!gym) return true;
  if (ex.customEquipmentId) {
    return gym.customEquipment.some((c) => c.id === ex.customEquipmentId);
  }
  const resolved = resolveGymDatasetEquipment(gym, catalog);
  if (ex.equipmentRaw) {
    const raw = ex.equipmentRaw.toLowerCase();
    if (raw === "body weight") return true;
    return resolved.raws.has(raw);
  }
  // Fallback to legacy equipment tags
  if (ex.equipment.includes("bodyweight")) return true;
  if (resolved.legacyType === "full_gym") return true;
  return ex.equipment.includes(resolved.legacyType);
}

/**
 * Scan scheduled workout sessions after switching gyms or editing equipment.
 * Flags exercises that the new gym cannot perform and proposes a one-tap swap.
 * Does NOT touch workout history.
 */
export function scanSessionsForGymCompatibility(
  sessions: WorkoutSession[],
  gym: GymProfile,
  catalog: EquipmentCatalogItem[],
  injuries: string[] = []
): FlaggedExerciseIssue[] {
  const resolved = resolveGymDatasetEquipment(gym, catalog);
  const issues: FlaggedExerciseIssue[] = [];
  const lowerInjuries = injuries.map((i) => i.toLowerCase());

  for (const session of sessions) {
    for (const ex of session.exercises) {
      if (isExerciseCompatibleWithGym(ex, gym, catalog)) continue;

      const swapCandidate = EXERCISE_CATALOG.find((cat) => {
        if (cat.primaryMuscle !== ex.primaryMuscle) return false;
        if (cat.name === ex.name) return false;
        const equipOk =
          cat.equipment.includes("bodyweight") ||
          resolved.legacyType === "full_gym" ||
          cat.equipment.includes(resolved.legacyType);
        if (!equipOk) return false;
        const injSafe = !cat.contraindicatedInjuries.some((c) =>
          lowerInjuries.some((inj) => inj.includes(c.toLowerCase()) || c.toLowerCase().includes(inj))
        );
        return injSafe;
      });

      const suggestedSwap = swapCandidate
        ? toExerciseItem(swapCandidate, { goal: "muscle_gain", experience: "intermediate", weightKg: 70 })
        : null;

      issues.push({
        sessionId: session.id,
        sessionName: session.name,
        exerciseId: ex.id,
        exerciseName: ex.name,
        primaryMuscle: ex.primaryMuscle,
        reason: `Requires equipment not in ${gym.name}`,
        suggestedSwap,
      });
    }
  }

  return issues;
}

/** Helper to match a custom equipment item to existing exercises using ONLY confirmed movement tags. */
export function matchExercisesForCustomEquipment(
  movementTags: string[],
  movementConfirmed: boolean
): { matchedByMovement: boolean; exercises: typeof EXERCISE_CATALOG } {
  if (!movementConfirmed || movementTags.length === 0) {
    return { matchedByMovement: false, exercises: [] };
  }
  const tagSet = new Set(movementTags.map((t) => t.toLowerCase()));
  const muscleByTag: Record<string, string[]> = {
    push: ["chest", "shoulders", "triceps"],
    pull: ["back", "biceps", "forearms"],
    squat: ["quads", "glutes"],
    hinge: ["hamstrings", "glutes", "back"],
    core: ["core"],
    rotation: ["core", "shoulders"],
    carry: ["forearms", "core", "shoulders"],
    isolation: ["biceps", "triceps", "calves", "shoulders"],
    mobility: ["core", "shoulders", "hamstrings"],
    cardio: ["quads", "calves"],
    conditioning: ["quads", "glutes", "shoulders", "core"],
  };
  const targetMuscles = new Set<string>();
  for (const tag of tagSet) {
    for (const m of muscleByTag[tag] ?? []) targetMuscles.add(m);
  }
  const matches = EXERCISE_CATALOG.filter((ex) => targetMuscles.has(ex.primaryMuscle)).slice(0, 6);
  return { matchedByMovement: matches.length > 0, exercises: matches };
}

export function getEquipmentSwapAlternativesForGym(
  currentExercise: ExerciseItem,
  gym: GymProfile | null | undefined,
  catalog: EquipmentCatalogItem[],
  injuries: string[],
  unavailableEquipmentIds: string[] = []
): ExerciseItem[] {
  const effectiveGym: GymProfile | null | undefined = gym
    ? {
        ...gym,
        selectedEquipmentIds: gym.selectedEquipmentIds.filter(
          (id) => !unavailableEquipmentIds.includes(id)
        ),
        customEquipment: gym.customEquipment.filter(
          (c) => !unavailableEquipmentIds.includes(c.id)
        ),
      }
    : null;

  const resolved = resolveGymDatasetEquipment(effectiveGym, catalog);
  const lowerInj = injuries.map((i) => i.toLowerCase());
  const allowedLegacy: EquipmentType = resolved.legacyType;

  return EXERCISE_CATALOG.filter((ex) => {
    if (ex.primaryMuscle !== currentExercise.primaryMuscle) return false;
    if (ex.name === currentExercise.name) return false;
    const eqOk =
      ex.equipment.includes("bodyweight") ||
      (allowedLegacy === "full_gym" && effectiveGym?.selectedEquipmentIds.length !== 0) ||
      ex.equipment.includes(allowedLegacy);
    if (!eqOk) return false;
    const injSafe = !ex.contraindicatedInjuries.some((c) =>
      lowerInj.some((inj) => inj.includes(c.toLowerCase()) || c.toLowerCase().includes(inj))
    );
    return injSafe;
  })
    .slice(0, 8)
    .map((m) => toExerciseItem(m, { goal: "muscle_gain", experience: "intermediate", weightKg: 70 }));
}
