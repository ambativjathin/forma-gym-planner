import { describe, expect, it } from "vitest";
import { SAMPLE_PLAN, resolveSharedPlan } from "../samplePlan";
import { getDatasetCounts, roundDownToHundredLabel } from "../dataCounts";

describe("SAMPLE_PLAN & /share?sample=1 isolation", () => {
  it("always returns the fixed sample fixture when isSample is true even if a plan param is passed", () => {
    const fakeUserPlan = btoa(
      JSON.stringify({
        title: "Private User Plan",
        weekStartIso: "2026-12-14",
        days: [{ day: "MON", kind: "workout", title: "Secret User Workout" }],
      })
    );

    const resolved = resolveSharedPlan(true, fakeUserPlan);
    expect(resolved).toEqual(SAMPLE_PLAN);
    expect(resolved?.title).not.toContain("Private User Plan");
    expect(resolved?.days.some((d) => d.title.includes("Secret"))).toBe(false);
  });

  it("returns a fresh copy so callers cannot mutate the module fixture", () => {
    const resolved = resolveSharedPlan(true, null);
    expect(resolved).not.toBeNull();
    resolved!.days[0].title = "Mutated";
    expect(SAMPLE_PLAN.days[0].title).not.toBe("Mutated");
  });

  it("decodes a real shared plan param when isSample is false", () => {
    const encoded = btoa(
      JSON.stringify({
        title: "Shared Push/Pull",
        weekStartIso: "2026-12-21",
        days: [{ day: "MON", kind: "workout", title: "Push Day" }],
      })
    );
    const resolved = resolveSharedPlan(false, encoded);
    expect(resolved?.title).toBe("Shared Push/Pull");
    expect(resolved?.days).toHaveLength(1);
  });
});

describe("dataCounts dynamic rounding", () => {
  it("rounds down to the nearest hundred with a plus suffix", () => {
    expect(roundDownToHundredLabel(1499)).toBe("1,400+");
    expect(roundDownToHundredLabel(1316)).toBe("1,300+");
    expect(roundDownToHundredLabel(200)).toBe("200+");
    expect(roundDownToHundredLabel(85)).toBe("85");
  });

  it("reads real dataset counts from public/data", () => {
    const counts = getDatasetCounts();
    expect(counts.foodsRaw).toBeGreaterThan(1000);
    expect(counts.exercisesRaw).toBeGreaterThan(1000);
    expect(counts.foodsLabel).toMatch(/^\d{1,3}(,\d{3})*\+$/);
    expect(counts.exercisesLabel).toMatch(/^\d{1,3}(,\d{3})*\+$/);
  });
});
