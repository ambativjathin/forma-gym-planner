import { describe, expect, it } from "vitest";
import type { SplitId, UserProfile } from "@/types/fitness";
import { generateSplitSessions } from "../planGenerator";
import {
  applySplitToSchedules,
  deduplicateSchedules,
  formatSplitScheduleName,
  getCanonicalDaysForSplit,
} from "../scheduleManager";

const BASE_PROFILE: UserProfile = {
  id: "test",
  age: 26,
  sex: "male",
  heightCm: 175,
  weightKg: 72,
  activityLevel: "moderately_active",
  isPregnantOrNursing: false,
  goal: "muscle_gain",
  experience: "intermediate",
  equipment: "full_gym",
  trainingDaysPerWeek: 4,
  preferredDays: ["mon", "tue", "thu", "fri"],
  minutesPerSession: 60,
  priorityMuscles: ["chest", "back"],
  injuries: [],
  medicalConditions: [],
  dietType: "vegetarian",
  allergies: [],
  dislikedFoods: [],
  cuisines: ["north_indian"],
  budget: "moderate",
  onboardingCompleted: true,
  updatedAt: "2026-12-10T00:00:00Z",
};

describe("scheduleManager — splits 1 to 6 days & deduplication", () => {
  it("generates matching session counts and schedule workout counts for 1 to 6 days", () => {
    const cases: { splitId: SplitId; days: number }[] = [
      { splitId: "full_body", days: 1 },
      { splitId: "full_body", days: 2 },
      { splitId: "full_body", days: 3 },
      { splitId: "push_pull_legs", days: 3 },
      { splitId: "upper_lower", days: 4 },
      { splitId: "upper_lower_ppl", days: 5 },
      { splitId: "ppl_twice", days: 6 },
    ];

    for (const c of cases) {
      const prof = { ...BASE_PROFILE, trainingDaysPerWeek: c.days };
      const sessions = generateSplitSessions(c.splitId, prof);
      expect(sessions.length).toBe(c.days);

      const canonical = getCanonicalDaysForSplit(c.splitId, c.days);
      expect(canonical).toBe(c.days);

      const schedules = applySplitToSchedules(
        [],
        c.splitId,
        c.days,
        prof.preferredDays,
        sessions
      );
      expect(schedules.length).toBe(1);
      expect(schedules[0].name).toBe(formatSplitScheduleName(c.splitId, c.days));
      expect(schedules[0].name).toContain(`(${c.days}d)`);

      const workoutDays = Object.values(schedules[0].days).filter(
        (d) => d.type === "workout"
      );
      expect(workoutDays.length).toBe(c.days);
    }
  });

  it("alternates Upper/Lower for 4 days and Upper, Lower, Push, Pull, Legs for 5 days", () => {
    const ulSessions = generateSplitSessions("upper_lower", BASE_PROFILE);
    const ulSched = applySplitToSchedules(
      [],
      "upper_lower",
      4,
      ["mon", "tue", "thu", "fri"],
      ulSessions
    )[0];
    const ulNames = (["mon", "tue", "thu", "fri"] as const).map(
      (d) => ulSessions.find((s) => s.id === ulSched.days[d].sessionId)?.name
    );
    expect(ulNames).toEqual([
      "Upper A (Strength & Press)",
      "Lower A (Quad Focus)",
      "Upper B (Back & Pull Focus)",
      "Lower B (Hinge Focus)",
    ]);

    const ulPplSessions = generateSplitSessions("upper_lower_ppl", {
      ...BASE_PROFILE,
      trainingDaysPerWeek: 5,
    });
    const ulPplSched = applySplitToSchedules(
      [],
      "upper_lower_ppl",
      4, // even if profile had 4d, upper_lower_ppl enforces 5d
      ["mon", "tue", "thu", "fri"],
      ulPplSessions
    )[0];
    expect(ulPplSched.name).toContain("(5d)");
    const assignedIds = (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const)
      .filter((d) => ulPplSched.days[d].type === "workout")
      .map(
        (d) =>
          ulPplSessions.find((s) => s.id === ulPplSched.days[d].sessionId)?.name
      );
    expect(assignedIds).toEqual(["Upper", "Lower", "Push", "Pull", "Legs"]);
  });

  it("reuses existing schedule when re-selecting a split and removes exact duplicates", () => {
    const sessions = generateSplitSessions("upper_lower", BASE_PROFILE);
    const first = applySplitToSchedules([], "upper_lower", 4, ["mon", "tue", "thu", "fri"], sessions);
    const second = applySplitToSchedules(first, "upper_lower", 4, ["mon", "tue", "thu", "fri"], sessions);
    expect(second.length).toBe(1);
    expect(second[0].id).toBe(first[0].id);

    // Simulate exact duplicate schedules in saved storage
    const dupes = [first[0], { ...first[0], isActive: false }, { ...first[0], isActive: false }];
    const { schedules: deduped, changed } = deduplicateSchedules(dupes, sessions);
    expect(changed).toBe(true);
    expect(deduped.length).toBe(1);
  });
});
