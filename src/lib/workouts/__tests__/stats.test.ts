import { describe, expect, it } from "vitest";
import type { LiftLog } from "@/types/fitness";
import type { WorkoutHistoryRecord } from "@/lib/storage/repository";
import {
  computeConsistencyPercent,
  computeWeeklySessionsCount,
  computeWeeklyVolumeKg,
  computeWorkoutStreak,
} from "../stats";
import { estimateOneRepMax } from "../progressionEngine";

describe("workout stats & edge-case guards", () => {
  const refDate = new Date(2026, 11, 17, 10, 0, 0); // Thu 2026-12-17

  it("counts weekly sessions and computes streak safely", () => {
    const history: WorkoutHistoryRecord[] = [
      { id: "1", date: "2026-12-14", sessionId: "s1", sessionName: "Upper A", durationMinutes: 50 },
      { id: "2", date: "2026-12-15", sessionId: "s2", sessionName: "Lower A", durationMinutes: 55 },
      { id: "3", date: "2026-12-16", sessionId: "s1", sessionName: "Upper A", durationMinutes: 48 },
      { id: "4", date: "2026-12-17", sessionId: "s2", sessionName: "Lower A", durationMinutes: 52 },
      // Previous week
      { id: "5", date: "2026-12-10", sessionId: "s1", sessionName: "Upper A", durationMinutes: 45 },
    ];

    expect(computeWeeklySessionsCount(history, refDate)).toBe(4);
    expect(computeWorkoutStreak(history, refDate)).toBe(4);
  });

  it("returns 0 for empty or broken history without throwing", () => {
    expect(computeWeeklySessionsCount([], refDate)).toBe(0);
    expect(computeWorkoutStreak([], refDate)).toBe(0);
    expect(computeConsistencyPercent(3, 0)).toBe(0);
    expect(computeConsistencyPercent(NaN, 4)).toBe(0);
    expect(computeConsistencyPercent(2, 4)).toBe(50);
  });

  it("guards against NaN and negative numbers in volume and 1RM", () => {
    const logs: LiftLog[] = [
      { id: "1", date: "2026-12-17", exerciseName: "Bench", weightKg: 60, reps: 10, sets: 3 },
      { id: "2", date: "2026-12-17", exerciseName: "Bad", weightKg: Number.NaN, reps: -5, sets: 2 },
    ];
    expect(computeWeeklyVolumeKg(logs, refDate)).toBe(1800);
    expect(estimateOneRepMax(Number.NaN, 10)).toBe(0);
    expect(estimateOneRepMax(-40, 8)).toBe(0);
    expect(estimateOneRepMax(60, 0)).toBe(0);
  });
});
