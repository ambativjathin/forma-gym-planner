import type {
  LiftLog,
  MuscleGroup,
  WeeklySchedule,
  WorkoutSession,
} from "@/types/fitness";
import { EXERCISE_CATALOG } from "./exerciseCatalog";

export const ALL_MUSCLE_GROUPS: MuscleGroup[] = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "core",
  "glutes",
  "quads",
  "hamstrings",
  "calves",
];

export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps)) return 0;
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  // Epley formula
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export interface ExercisePR {
  exerciseName: string;
  maxWeightKg: number;
  bestEst1Rm: number;
  bestReps: number;
  date: string;
}

export function computePersonalRecords(liftLogs: LiftLog[]): ExercisePR[] {
  const byEx = new Map<string, ExercisePR>();
  for (const log of liftLogs) {
    const key = log.exerciseName.trim().toLowerCase();
    const est1Rm = estimateOneRepMax(log.weightKg, log.reps);
    const existing = byEx.get(key);
    if (!existing) {
      byEx.set(key, {
        exerciseName: log.exerciseName,
        maxWeightKg: log.weightKg,
        bestEst1Rm: est1Rm,
        bestReps: log.reps,
        date: log.date,
      });
    } else {
      if (est1Rm > existing.bestEst1Rm) {
        existing.bestEst1Rm = est1Rm;
        existing.date = log.date;
      }
      if (log.weightKg > existing.maxWeightKg) {
        existing.maxWeightKg = log.weightKg;
      }
      if (log.reps > existing.bestReps) {
        existing.bestReps = log.reps;
      }
    }
  }
  return Array.from(byEx.values()).sort((a, b) => b.bestEst1Rm - a.bestEst1Rm);
}

export interface ProgressionSuggestion {
  exerciseName: string;
  suggestedWeightKg: number;
  suggestedReps: number;
  deloadRecommended: boolean;
  reason: string;
}

export function suggestNextProgression(
  exerciseName: string,
  liftLogs: LiftLog[],
  targetRepUpper = 10,
  readinessScore?: number | null
): ProgressionSuggestion | null {
  const matching = liftLogs
    .filter(
      (l) => l.exerciseName.trim().toLowerCase() === exerciseName.trim().toLowerCase()
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  if (matching.length === 0) return null;
  const latest = matching[matching.length - 1];

  // Check for fatigue or 3-session plateau/regression
  if (typeof readinessScore === "number" && readinessScore < 45) {
    const deloadWeight = Math.max(2.5, Math.round((latest.weightKg * 0.85) / 2.5) * 2.5);
    return {
      exerciseName: latest.exerciseName,
      suggestedWeightKg: deloadWeight,
      suggestedReps: Math.max(6, latest.reps - 2),
      deloadRecommended: true,
      reason: `Low readiness (${readinessScore}/100) — reduce load ~15% to recover cleanly.`,
    };
  }

  if (matching.length >= 3) {
    const last3 = matching.slice(-3).map((l) => estimateOneRepMax(l.weightKg, l.reps));
    if (last3[2] <= last3[0] && last3[1] <= last3[0]) {
      const deloadWeight = Math.max(2.5, Math.round((latest.weightKg * 0.85) / 2.5) * 2.5);
      return {
        exerciseName: latest.exerciseName,
        suggestedWeightKg: deloadWeight,
        suggestedReps: latest.reps,
        deloadRecommended: true,
        reason: `Estimated 1RM stalled across 3 sessions (${last3[0]} → ${last3[2]} kg). Take a 1-week deload at ~85% load.`,
      };
    }
  }

  if (latest.reps >= targetRepUpper) {
    return {
      exerciseName: latest.exerciseName,
      suggestedWeightKg: Math.round((latest.weightKg + 2.5) * 10) / 10,
      suggestedReps: Math.max(6, targetRepUpper - 2),
      deloadRecommended: false,
      reason: `Hit ${latest.reps} reps at ${latest.weightKg} kg last session — increase weight by +2.5 kg.`,
    };
  }

  return {
    exerciseName: latest.exerciseName,
    suggestedWeightKg: latest.weightKg,
    suggestedReps: latest.reps + 1,
    deloadRecommended: false,
    reason: `Keep ${latest.weightKg} kg and aim for ${latest.reps + 1} reps (+1 rep progression).`,
  };
}

export type VolumeStatus = "neglected" | "optimal" | "overworked";

export interface MuscleVolumeEntry {
  muscle: MuscleGroup;
  weeklySets: number;
  status: VolumeStatus;
}

export function calculateWeeklyMuscleVolume(
  sessions: WorkoutSession[],
  activeSchedule: WeeklySchedule | null
): MuscleVolumeEntry[] {
  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    biceps: 0,
    triceps: 0,
    forearms: 0,
    core: 0,
    glutes: 0,
    quads: 0,
    hamstrings: 0,
    calves: 0,
  };

  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const scheduledSessions: WorkoutSession[] = [];

  if (activeSchedule) {
    for (const daySlot of Object.values(activeSchedule.days)) {
      if (daySlot?.type === "workout" && daySlot.sessionId) {
        const found = sessionMap.get(daySlot.sessionId);
        if (found) scheduledSessions.push(found);
      }
    }
  } else {
    scheduledSessions.push(...sessions);
  }

  for (const session of scheduledSessions) {
    for (const ex of session.exercises ?? []) {
      const sets = Number.isFinite(ex.sets) && ex.sets > 0 ? ex.sets : 0;
      counts[ex.primaryMuscle] = (counts[ex.primaryMuscle] ?? 0) + sets;
      for (const sec of ex.secondaryMuscles ?? []) {
        counts[sec] = (counts[sec] ?? 0) + Math.round(sets * 0.5);
      }
    }
  }

  return ALL_MUSCLE_GROUPS.map((muscle) => {
    const weeklySets = counts[muscle];
    const status: VolumeStatus =
      weeklySets < 6 ? "neglected" : weeklySets > 20 ? "overworked" : "optimal";
    return { muscle, weeklySets, status };
  });
}

export function findCatalogMuscle(exerciseName: string): MuscleGroup | null {
  const hit = EXERCISE_CATALOG.find(
    (c) => c.name.toLowerCase() === exerciseName.trim().toLowerCase()
  );
  return hit?.primaryMuscle ?? null;
}
