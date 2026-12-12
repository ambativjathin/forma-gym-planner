import { describe, expect, it } from "vitest";
import type { LiftLog, WeeklySchedule, WorkoutSession } from "@/types/fitness";
import {
  calculateWeeklyMuscleVolume,
  computePersonalRecords,
  estimateOneRepMax,
  suggestNextProgression,
} from "../progressionEngine";

describe("progressionEngine", () => {
  it("calculates Epley 1RM and personal records accurately", () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(80, 10)).toBe(106.7);

    const logs: LiftLog[] = [
      { id: "1", date: "2026-12-01", exerciseName: "Barbell Bench Press", weightKg: 70, reps: 8, sets: 3 },
      { id: "2", date: "2026-12-08", exerciseName: "Barbell Bench Press", weightKg: 75, reps: 10, sets: 3 },
    ];
    const prs = computePersonalRecords(logs);
    expect(prs).toHaveLength(1);
    expect(prs[0].maxWeightKg).toBe(75);
    expect(prs[0].bestEst1Rm).toBe(100);
  });

  it("suggests weight increase, rep progression, and deload on stall or low readiness", () => {
    const hitTop: LiftLog[] = [
      { id: "1", date: "2026-12-10", exerciseName: "Bench Press", weightKg: 60, reps: 10, sets: 3 },
    ];
    const addWeight = suggestNextProgression("Bench Press", hitTop, 10);
    expect(addWeight?.suggestedWeightKg).toBe(62.5);
    expect(addWeight?.deloadRecommended).toBe(false);

    const addRep = suggestNextProgression(
      "Bench Press",
      [{ id: "1", date: "2026-12-10", exerciseName: "Bench Press", weightKg: 60, reps: 7, sets: 3 }],
      10
    );
    expect(addRep?.suggestedWeightKg).toBe(60);
    expect(addRep?.suggestedReps).toBe(8);

    const stalled: LiftLog[] = [
      { id: "1", date: "2026-12-01", exerciseName: "Squat", weightKg: 100, reps: 8, sets: 3 },
      { id: "2", date: "2026-12-05", exerciseName: "Squat", weightKg: 100, reps: 7, sets: 3 },
      { id: "3", date: "2026-12-09", exerciseName: "Squat", weightKg: 100, reps: 7, sets: 3 },
    ];
    const deload = suggestNextProgression("Squat", stalled, 10);
    expect(deload?.deloadRecommended).toBe(true);
    expect(deload?.suggestedWeightKg).toBe(85);
  });

  it("computes weekly volume per muscle and flags neglected/optimal/overworked", () => {
    const session: WorkoutSession = {
      id: "s1",
      name: "Upper",
      focusMuscles: ["chest"],
      warmUp: [],
      coolDown: [],
      progressiveOverloadNote: "",
      estimatedMinutes: 45,
      isCustom: false,
      createdAt: "",
      updatedAt: "",
      exercises: [
        {
          id: "e1",
          name: "Barbell Bench Press",
          primaryMuscle: "chest",
          secondaryMuscles: ["triceps"],
          equipment: ["full_gym"],
          sets: 4,
          reps: "8-10",
          restSeconds: 90,
          formCues: [],
          commonMistakes: [],
          contraindicatedInjuries: [],
          source: "test",
        },
      ],
    };

    const schedule: WeeklySchedule = {
      id: "sch1",
      name: "Test",
      splitId: "upper_lower",
      trainingDaysPerWeek: 2,
      isActive: true,
      createdAt: "",
      updatedAt: "",
      days: {
        mon: { type: "workout", sessionId: "s1" },
        tue: { type: "rest" },
        wed: { type: "rest" },
        thu: { type: "workout", sessionId: "s1" },
        fri: { type: "rest" },
        sat: { type: "rest" },
        sun: { type: "rest" },
      },
    };

    const vol = calculateWeeklyMuscleVolume([session], schedule);
    const chest = vol.find((v) => v.muscle === "chest");
    const calves = vol.find((v) => v.muscle === "calves");
    expect(chest?.weeklySets).toBe(8);
    expect(chest?.status).toBe("optimal");
    expect(calves?.weeklySets).toBe(0);
    expect(calves?.status).toBe("neglected");
  });
});
