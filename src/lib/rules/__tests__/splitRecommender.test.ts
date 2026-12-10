import { describe, expect, it } from "vitest";
import { recommendSplits } from "../splitRecommender";

describe("recommendSplits", () => {
  it("recommends Full Body for 1-2 training days", () => {
    const res1 = recommendSplits({
      trainingDaysPerWeek: 1,
      experience: "beginner",
      goal: "general_fitness",
      minutesPerSession: 45,
      priorityMuscles: [],
    });
    expect(res1.recommendedSplitId).toBe("full_body");

    const res2 = recommendSplits({
      trainingDaysPerWeek: 2,
      experience: "intermediate",
      goal: "strength",
      minutesPerSession: 60,
      priorityMuscles: ["chest"],
    });
    expect(res2.recommendedSplitId).toBe("full_body");
  });

  it("recommends Full Body for 3-day beginners and allows PPL for non-beginners", () => {
    const beg = recommendSplits({
      trainingDaysPerWeek: 3,
      experience: "beginner",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: [],
    });
    expect(beg.recommendedSplitId).toBe("full_body");
    const pplBeg = beg.comparisons.find((c) => c.id === "push_pull_legs");
    expect(pplBeg?.suitable).toBe(false);

    const inter = recommendSplits({
      trainingDaysPerWeek: 3,
      experience: "intermediate",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: [],
    });
    const pplInter = inter.comparisons.find((c) => c.id === "push_pull_legs");
    expect(pplInter?.suitable).toBe(true);
  });

  it("recommends Upper/Lower for 4 days", () => {
    const res = recommendSplits({
      trainingDaysPerWeek: 4,
      experience: "intermediate",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: ["back"],
    });
    expect(res.recommendedSplitId).toBe("upper_lower");
  });

  it("recommends Upper/Lower + PPL for 5 days", () => {
    const res = recommendSplits({
      trainingDaysPerWeek: 5,
      experience: "intermediate",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: ["shoulders"],
    });
    expect(res.recommendedSplitId).toBe("upper_lower_ppl");
  });

  it("recommends PPL twice for 6 days and flags beginner recovery caution", () => {
    const adv = recommendSplits({
      trainingDaysPerWeek: 6,
      experience: "advanced",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: [],
    });
    expect(adv.recommendedSplitId).toBe("ppl_twice");

    const beg = recommendSplits({
      trainingDaysPerWeek: 6,
      experience: "beginner",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: [],
    });
    expect(beg.recommendedSplitId).toBe("ppl_twice");
    expect(beg.summaryReason).toContain("Beginner");
    expect(beg.comparisons.find((c) => c.id === "ppl_twice")?.suitable).toBe(
      false
    );
  });

  it("warns on 7 training days and caps effectiveDays at 6", () => {
    const res = recommendSplits({
      trainingDaysPerWeek: 7,
      experience: "advanced",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: [],
    });
    expect(res.sevenDayWarning).toBeTruthy();
    expect(res.effectiveDays).toBe(6);
  });

  it("increases weekly sets for priority muscles", () => {
    const withoutPriority = recommendSplits({
      trainingDaysPerWeek: 4,
      experience: "intermediate",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: [],
    });
    const withPriority = recommendSplits({
      trainingDaysPerWeek: 4,
      experience: "intermediate",
      goal: "muscle_gain",
      minutesPerSession: 60,
      priorityMuscles: ["chest"],
    });

    const baseChest =
      withoutPriority.comparisons.find((c) => c.id === "upper_lower")!
        .weeklySetsPerMuscle.chest;
    const boostedChest =
      withPriority.comparisons.find((c) => c.id === "upper_lower")!
        .weeklySetsPerMuscle.chest;

    expect(boostedChest).toBeGreaterThan(baseChest);
  });
});
