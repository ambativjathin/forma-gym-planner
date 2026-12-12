export interface ReadinessInput {
  sleepHours: number;
  soreness: number; // 1 (fresh) to 5 (very sore)
  energy: number; // 1 (exhausted) to 5 (energized)
  waterLiters: number;
}

export interface ReadinessResult {
  score: number;
  level: "high" | "moderate" | "low";
  recommendLighterSession: boolean;
  suggestion: string;
}

export function calculateReadinessScore(input: ReadinessInput): ReadinessResult {
  const sleep = Math.max(0, Math.min(12, input.sleepHours));
  const soreness = Math.max(1, Math.min(5, input.soreness));
  const energy = Math.max(1, Math.min(5, input.energy));
  const water = Math.max(0, Math.min(6, input.waterLiters));

  // Sleep (0-35): 8h = 35, 6h = 22, 4h = 10
  const sleepPts = Math.round(Math.min(1, sleep / 8) * 35);
  // Soreness (0-25): 1 = 25, 5 = 5
  const sorenessPts = Math.round(((5 - soreness) / 4) * 20 + 5);
  // Energy (0-25): 5 = 25, 1 = 5
  const energyPts = Math.round(((energy - 1) / 4) * 20 + 5);
  // Water (0-15): >= 2.5L = 15
  const waterPts = Math.round(Math.min(1, water / 2.5) * 15);

  const score = Math.max(0, Math.min(100, sleepPts + sorenessPts + energyPts + waterPts));

  if (score >= 75) {
    return {
      score,
      level: "high",
      recommendLighterSession: false,
      suggestion: "Readiness is high — train as planned and aim for progressive overload.",
    };
  }
  if (score >= 50) {
    return {
      score,
      level: "moderate",
      recommendLighterSession: false,
      suggestion: "Moderate readiness — keep planned weights, prioritize warm-up and hydration.",
    };
  }
  return {
    score,
    level: "low",
    recommendLighterSession: true,
    suggestion:
      "Low readiness — consider a lighter session (reduce load ~15% or drop 1 set per exercise) or active recovery.",
  };
}
