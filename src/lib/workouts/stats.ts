import type { LiftLog } from "@/types/fitness";
import type { WorkoutHistoryRecord } from "@/lib/storage/repository";
import { formatLocalIsoDate, getLocalMondayIso } from "@/lib/planner/weekDates";

/**
 * Counts how many completed workout sessions occurred in the current local week (Mon–Sun).
 */
export function computeWeeklySessionsCount(
  history: WorkoutHistoryRecord[],
  referenceDate: Date = new Date()
): number {
  if (!Array.isArray(history) || history.length === 0) return 0;
  const mondayIso = getLocalMondayIso(0, referenceDate);
  const todayIso = formatLocalIsoDate(referenceDate);
  return history.filter((h) => h.date >= mondayIso && h.date <= todayIso).length;
}

/**
 * Computes consecutive-day (or consecutive-scheduled-day) workout streak in days
 * ending today or yesterday, guarding against duplicate dates or invalid strings.
 */
export function computeWorkoutStreak(
  history: WorkoutHistoryRecord[],
  referenceDate: Date = new Date()
): number {
  if (!Array.isArray(history) || history.length === 0) return 0;
  const uniqueDates = new Set(
    history.map((h) => h.date).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  if (uniqueDates.size === 0) return 0;

  const todayIso = formatLocalIsoDate(referenceDate);
  const yesterday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 1
  );
  const yesterdayIso = formatLocalIsoDate(yesterday);

  // Streak is active if user worked out today or yesterday
  let cursor: Date | null = uniqueDates.has(todayIso)
    ? new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate())
    : uniqueDates.has(yesterdayIso)
    ? yesterday
    : null;

  if (!cursor) return 0;

  let streak = 0;
  while (cursor) {
    const iso = formatLocalIsoDate(cursor);
    if (!uniqueDates.has(iso)) break;
    streak += 1;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  return streak;
}

/**
 * Sums total training volume (weightKg * reps * sets) in kg for the current local week.
 * Guards against NaN, negative numbers, or missing fields.
 */
export function computeWeeklyVolumeKg(
  liftLogs: LiftLog[],
  referenceDate: Date = new Date()
): number {
  if (!Array.isArray(liftLogs) || liftLogs.length === 0) return 0;
  const mondayIso = getLocalMondayIso(0, referenceDate);
  const todayIso = formatLocalIsoDate(referenceDate);

  let total = 0;
  for (const log of liftLogs) {
    if (!log || typeof log.date !== "string") continue;
    if (log.date < mondayIso || log.date > todayIso) continue;
    const w = Number.isFinite(log.weightKg) && log.weightKg > 0 ? log.weightKg : 0;
    const r = Number.isFinite(log.reps) && log.reps > 0 ? log.reps : 0;
    const s = Number.isFinite(log.sets) && log.sets > 0 ? log.sets : 1;
    total += w * r * s;
  }
  return Math.round(total);
}

/**
 * Computes weekly consistency percentage safely (never divides by zero).
 */
export function computeConsistencyPercent(
  completedThisWeek: number,
  targetDaysPerWeek: number
): number {
  if (!Number.isFinite(targetDaysPerWeek) || targetDaysPerWeek <= 0) return 0;
  if (!Number.isFinite(completedThisWeek) || completedThisWeek <= 0) return 0;
  return Math.min(100, Math.round((completedThisWeek / targetDaysPerWeek) * 100));
}
