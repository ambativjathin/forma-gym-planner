import { describe, expect, it } from "vitest";
import { calculateReadinessScore } from "../readiness";

describe("calculateReadinessScore", () => {
  it("returns high readiness when sleep, energy, soreness, and hydration are optimal", () => {
    const res = calculateReadinessScore({
      sleepHours: 8,
      soreness: 1,
      energy: 5,
      waterLiters: 3,
    });
    expect(res.score).toBe(100);
    expect(res.level).toBe("high");
    expect(res.recommendLighterSession).toBe(false);
  });

  it("recommends a lighter session when readiness is low", () => {
    const res = calculateReadinessScore({
      sleepHours: 4.5,
      soreness: 5,
      energy: 1,
      waterLiters: 0.8,
    });
    expect(res.score).toBeLessThan(50);
    expect(res.level).toBe("low");
    expect(res.recommendLighterSession).toBe(true);
  });
});
