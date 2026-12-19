import { describe, expect, it } from "vitest";
import {
  classifyAllergens,
  classifyDietTags,
  validateAndNormalizeNutrients,
} from "../foodRules.mjs";
import {
  computeRecipePer100g,
  SOURCED_INGREDIENTS,
} from "../standardRecipes.mjs";
import { scoreAndFilterFoods } from "../foodSearch";
import { scaleNutrientsPer100g, emptyNutrients } from "../intakeTracker";
import type { FoodDatabaseMatch } from "@/types/fitness";

describe("Phase 7: Food database, recipes, tags, alias search & null handling", () => {
  it("preserves null for missing nutrients during unit conversion and never coerces to 0", () => {
    const base = emptyNutrients();
    base.calories = 200;
    base.proteinG = 10;
    base.vitaminB12Mcg = null;

    const scaled = scaleNutrientsPer100g(base, 40);
    expect(scaled.calories).toBe(80);
    expect(scaled.proteinG).toBe(4);
    expect(scaled.vitaminB12Mcg).toBeNull();
    expect(scaled.ironMg).toBeNull();
  });

  it("computes recipe per-100g values from sourced ingredients and yield weight", () => {
    const per100 = computeRecipePer100g(
      [
        { grams: 100, per100g: SOURCED_INGREDIENTS.rice_white_raw.per100g },
        { grams: 200, per100g: SOURCED_INGREDIENTS.water.per100g },
      ],
      280
    ) as Record<string, number | null>;
    // 100g raw rice (365 kcal) in 280g cooked yield => ~130.4 kcal/100g
    expect(per100.calories).toBeCloseTo(130.4, 1);
    expect(per100.proteinG).toBeCloseTo(2.5, 1);
  });

  it("enforces Jain-friendly, diet, and allergen rules accurately", () => {
    expect(classifyDietTags("Aloo Matar", ["potato", "peas"])).not.toContain("jain");
    expect(classifyDietTags("Dal Tadka", ["toor dal", "onion", "garlic"])).not.toContain("jain");
    expect(classifyDietTags("Jain Toor Dal", ["toor dal", "tomato", "ghee"])).toContain("jain");
    expect(classifyDietTags("Jain Toor Dal", ["toor dal", "tomato", "ghee"])).not.toContain("vegan");
    expect(classifyDietTags("Plain Steamed Rice", ["rice", "water"])).toContain("vegan");
    expect(classifyDietTags("Egg Bhurji", ["egg", "onion"])).toEqual(["eggetarian", "non_vegetarian"]);
    expect(classifyDietTags("Chicken Curry", ["chicken", "onion"])).toEqual(["non_vegetarian"]);

    expect(classifyAllergens("Paneer Butter Masala", ["paneer", "butter", "cashew"])).toEqual(
      expect.arrayContaining(["dairy", "nuts"])
    );
    expect(classifyAllergens("Whole Wheat Roti", ["wheat flour"])).toContain("gluten");
    expect(classifyAllergens("Til Ladoo", ["sesame", "jaggery"])).toContain("sesame");
  });

  it("supports regional aliases and typo tolerance in food search", () => {
    const sampleFoods: FoodDatabaseMatch[] = [
      {
        id: "f1",
        name: "Steamed White Rice",
        source: "Anuvaad INDB",
        per100g: { ...emptyNutrients(), calories: 130 },
        defaultServingGrams: 150,
        dietTags: ["vegetarian", "eggetarian", "non_vegetarian", "vegan", "jain"],
        allergens: [],
        isIndianDish: true,
      },
      {
        id: "f2",
        name: "Plain Curd",
        source: "USDA FoodData Central",
        per100g: { ...emptyNutrients(), calories: 61 },
        defaultServingGrams: 150,
        dietTags: ["vegetarian", "eggetarian", "non_vegetarian", "jain"],
        allergens: ["dairy"],
      },
      {
        id: "f3",
        name: "Bhindi Masala (Okra)",
        source: "Anuvaad INDB",
        per100g: { ...emptyNutrients(), calories: 95 },
        defaultServingGrams: 150,
        dietTags: ["vegetarian", "eggetarian", "non_vegetarian", "vegan"],
        allergens: [],
        isIndianDish: true,
      },
      {
        id: "f4",
        name: "Palak Paneer",
        source: "Anuvaad INDB",
        per100g: { ...emptyNutrients(), calories: 145 },
        defaultServingGrams: 180,
        dietTags: ["vegetarian", "eggetarian", "non_vegetarian"],
        allergens: ["dairy"],
        isIndianDish: true,
      },
    ];

    expect(scoreAndFilterFoods(sampleFoods, "chawal")[0]?.food.id).toBe("f1");
    expect(scoreAndFilterFoods(sampleFoods, "annam")[0]?.food.id).toBe("f1");
    expect(scoreAndFilterFoods(sampleFoods, "dahi")[0]?.food.id).toBe("f2");
    expect(scoreAndFilterFoods(sampleFoods, "bendakaya")[0]?.food.id).toBe("f3");
    // Typo tolerance: "paner" -> "Palak Paneer"
    expect(scoreAndFilterFoods(sampleFoods, "paner")[0]?.food.id).toBe("f4");
    // Jain filter excludes Bhindi Masala (onion) and Palak Paneer
    expect(
      scoreAndFilterFoods(sampleFoods, "", { jainOnly: true }).map((r) => r.food.id)
    ).toEqual(["f1", "f2"]);
  });

  it("rejects impossible calorie/macro outliers and keeps missing values null", () => {
    const valid = validateAndNormalizeNutrients({ calories: 120, proteinG: 5 }, "Test");
    expect(valid.rejectedReason).toBeNull();
    expect((valid.nutrients as unknown as Record<string, number | null>).vitaminB12Mcg).toBeNull();

    const outlier = validateAndNormalizeNutrients({ calories: 1500, fatG: 120 }, "Bad");
    expect(outlier.rejectedReason).not.toBeNull();
  });
});
