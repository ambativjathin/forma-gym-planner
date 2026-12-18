import { describe, expect, it } from "vitest";
import type { FoodDatabaseMatch, FoodLogEntry } from "@/types/fitness";
import {
  aggregateDailyIntake,
  buildFoodLogItem,
  checkFoodConflicts,
  emptyNutrients,
  findMainNutrientGaps,
  getMicronutrientTargets,
  getTrainingDayAdjustedTargets,
  scaleNutrientsPer100g,
  suggestFoodsForGaps,
  sumNutrientValues,
} from "../intakeTracker";

describe("intakeTracker", () => {
  it("scales per-100g nutrients by portion and preserves missing null values", () => {
    const per100g = {
      ...emptyNutrients(),
      calories: 108,
      proteinG: 6.4,
      carbsG: 15.8,
      fatG: 2.1,
      vitaminDMcg: null,
    };

    const scaled = scaleNutrientsPer100g(per100g, 180);
    expect(scaled.calories).toBe(194.4);
    expect(scaled.proteinG).toBe(11.5);
    expect(scaled.carbsG).toBe(28.4);
    expect(scaled.fatG).toBe(3.8);
    expect(scaled.vitaminDMcg).toBeNull();
  });

  it("sums nutrients across items and flags missing fields without turning null into 0", () => {
    const a = { ...emptyNutrients(), calories: 200, proteinG: 10, vitaminDMcg: null };
    const b = { ...emptyNutrients(), calories: 150, proteinG: 5, vitaminDMcg: null };

    const { totals, missingNutrients } = sumNutrientValues([a, b]);
    expect(totals.calories).toBe(350);
    expect(totals.proteinG).toBe(15);
    expect(totals.vitaminDMcg).toBeNull();
    expect(missingNutrients).toContain("vitaminDMcg");
  });

  it("detects diet and allergy conflicts accurately", () => {
    const paneer: FoodDatabaseMatch = {
      id: "paneer-test",
      name: "Palak Paneer",
      source: "IFCT 2017 (ICMR-NIN)",
      per100g: emptyNutrients(),
      defaultServingGrams: 150,
      dietTags: ["vegetarian", "eggetarian"],
      allergens: ["dairy", "milk"],
    };

    const veganConflict = checkFoodConflicts(paneer, {
      dietType: "vegan",
      allergies: ["dairy"],
    });
    expect(veganConflict.dietConflicts.length).toBeGreaterThan(0);
    expect(veganConflict.allergyConflicts.length).toBeGreaterThan(0);

    const chicken: FoodDatabaseMatch = {
      id: "chicken-test",
      name: "Grilled Chicken Breast",
      source: "IFCT 2017 (ICMR-NIN)",
      per100g: emptyNutrients(),
      defaultServingGrams: 150,
      dietTags: ["non_vegetarian"],
      allergens: [],
    };
    const vegConflict = checkFoodConflicts(chicken, {
      dietType: "vegetarian",
      allergies: [],
    });
    expect(vegConflict.dietConflicts.length).toBeGreaterThan(0);
  });

  it("aggregates daily logs by date and meal slot", () => {
    const dal: FoodDatabaseMatch = {
      id: "dal",
      name: "Cooked Moong Dal",
      source: "IFCT 2017 (ICMR-NIN)",
      per100g: { ...emptyNutrients(), calories: 100, proteinG: 6 },
      defaultServingGrams: 180,
      dietTags: ["vegetarian", "vegan"],
      allergens: [],
    };
    const item = buildFoodLogItem(dal, 200, null);
    const logs: FoodLogEntry[] = [
      {
        id: "log-1",
        date: "2026-12-12",
        meal: "lunch",
        loggedAt: "2026-12-12T13:00:00Z",
        inputMethod: "search",
        items: [item],
        totals: item.nutrients,
        missingNutrients: item.missingNutrients,
        hasEstimatedItems: false,
      },
      {
        id: "log-2",
        date: "2026-12-11",
        meal: "dinner",
        loggedAt: "2026-12-11T20:00:00Z",
        inputMethod: "manual",
        items: [item],
        totals: item.nutrients,
        missingNutrients: item.missingNutrients,
        hasEstimatedItems: false,
      },
    ];

    const today = aggregateDailyIntake(logs, "2026-12-12");
    expect(today.entries).toHaveLength(1);
    expect(today.totals.calories).toBe(200);
    expect(today.totals.proteinG).toBe(12);
    expect(today.byMeal.lunch).toHaveLength(1);
    expect(today.byMeal.dinner).toHaveLength(0);
  });

  it("adjusts micronutrient targets for age/sex and adds training-day boost", () => {
    const female = getMicronutrientTargets({
      age: 28,
      sex: "female",
      isPregnantOrNursing: false,
    });
    const male = getMicronutrientTargets({
      age: 28,
      sex: "male",
      isPregnantOrNursing: false,
    });
    expect(female.targets.ironMg).toBe(18);
    expect(male.targets.ironMg).toBe(8);

    const training = getTrainingDayAdjustedTargets(
      { calories: 2200, proteinG: 140, carbsG: 240, fatG: 70 },
      true,
      { goal: "muscle_gain", sex: "male", age: 28, isPregnantOrNursing: false }
    );
    expect(training.isTrainingDay).toBe(true);
    expect(training.calories).toBe(2400);
    expect(training.proteinG).toBe(155);

    // All-null totals must NOT be coerced to 0% gaps
    expect(findMainNutrientGaps(emptyNutrients(), female.targets, 3)).toEqual([]);

    // Measured low totals DO surface ranked nutrient gaps
    const measuredLow = {
      ...emptyNutrients(),
      proteinG: 20,
      fibreG: 4,
      ironMg: 2,
      calciumMg: 150,
    };
    const gaps = findMainNutrientGaps(measuredLow, female.targets, 3);
    const suggestions = suggestFoodsForGaps(gaps, {
      dietType: "vegan",
      allergies: ["peanuts"],
    });
    expect(gaps.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(
      suggestions.every((s) => !(s.allergens ?? []).includes("peanuts"))
    ).toBe(true);
  });
});
