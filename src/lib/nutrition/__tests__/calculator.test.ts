import { describe, expect, it } from "vitest";
import { calculateNutritionTargets } from "../calculator";

describe("calculateNutritionTargets", () => {
  it("computes Mifflin-St Jeor BMR and moderate fat-loss deficit above safe minimum", () => {
    const res = calculateNutritionTargets({
      age: 28,
      sex: "male",
      heightCm: 175,
      weightKg: 75,
      activityLevel: "moderately_active",
      goal: "fat_loss",
      isPregnantOrNursing: false,
      medicalConditions: [],
    });

    // BMR = 10*75 + 6.25*175 - 5*28 + 5 = 750 + 1093.75 - 140 + 5 = 1708.75 -> 1709
    expect(res.bmr).toBe(1709);
    expect(res.tdee).toBe(Math.round(1709 * 1.55));
    expect(res.deficitBlocked).toBe(false);
    expect(res.targetCalories).toBeLessThan(res.tdee);
    expect(res.targetCalories).toBeGreaterThanOrEqual(1500);
  });

  it("blocks calorie deficit for under-18 users", () => {
    const res = calculateNutritionTargets({
      age: 16,
      sex: "female",
      heightCm: 165,
      weightKg: 60,
      activityLevel: "moderately_active",
      goal: "fat_loss",
      isPregnantOrNursing: false,
      medicalConditions: [],
    });
    expect(res.deficitBlocked).toBe(true);
    expect(res.targetCalories).toBe(res.tdee);
    expect(res.professionalAdviceNotice).toBeTruthy();
  });

  it("blocks calorie deficit for pregnant/nursing users, medical conditions, or very low BMI", () => {
    const preg = calculateNutritionTargets({
      age: 30,
      sex: "female",
      heightCm: 165,
      weightKg: 65,
      activityLevel: "lightly_active",
      goal: "fat_loss",
      isPregnantOrNursing: true,
      medicalConditions: [],
    });
    expect(preg.deficitBlocked).toBe(true);
    expect(preg.targetCalories).toBe(preg.tdee);

    const med = calculateNutritionTargets({
      age: 35,
      sex: "male",
      heightCm: 175,
      weightKg: 80,
      activityLevel: "lightly_active",
      goal: "fat_loss",
      isPregnantOrNursing: false,
      medicalConditions: ["Type 2 Diabetes"],
    });
    expect(med.deficitBlocked).toBe(true);
    expect(med.targetCalories).toBe(med.tdee);

    const lowBmi = calculateNutritionTargets({
      age: 24,
      sex: "female",
      heightCm: 170,
      weightKg: 48, // BMI ~16.6
      activityLevel: "moderately_active",
      goal: "fat_loss",
      isPregnantOrNursing: false,
      medicalConditions: [],
    });
    expect(lowBmi.deficitBlocked).toBe(true);
    expect(lowBmi.targetCalories).toBe(lowBmi.tdee);
  });

  it("never drops below accepted safe calorie minimums", () => {
    const res = calculateNutritionTargets({
      age: 60,
      sex: "female",
      heightCm: 150,
      weightKg: 48,
      activityLevel: "sedentary",
      goal: "fat_loss",
      isPregnantOrNursing: false,
      medicalConditions: [],
    });
    expect(res.targetCalories).toBeGreaterThanOrEqual(1200);
  });
});
