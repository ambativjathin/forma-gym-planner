import { describe, expect, it } from "vitest";
import { validateAndNormalizeNutrients } from "../foodRules.mjs";

describe("Food import category-aware rules & genuine zeros", () => {
  it("allows pure table salt with genuine 0 kcal and 38,700 mg sodium", () => {
    const res = validateAndNormalizeNutrients(
      { calories: null, proteinG: null, carbsG: null, fatG: null, sodiumMg: 38700 },
      "Salt, table, iodized",
      { source: "USDA FoodData Central" }
    );
    expect(res.rejectedReason).toBeNull();
    expect((res.nutrients as unknown as Record<string, number | null>).calories).toBe(0);
    expect((res.nutrients as unknown as Record<string, number | null>).sodiumMg).toBe(38700);
  });

  it("allows dry spice blends like Chat masala with high sodium but flags checkValues", () => {
    const res = validateAndNormalizeNutrients(
      { calories: 190, proteinG: 5, carbsG: 35, fatG: 3, sodiumMg: 11873.6 },
      "Chat masala",
      { source: "Anuvaad INDB" }
    );
    expect(res.rejectedReason).toBeNull();
    expect(res.checkValues).toBe(true);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it("allows pickles with high sodium up to 15,000 mg/100g and flags checkValues", () => {
    const res = validateAndNormalizeNutrients(
      { calories: 140, proteinG: 2, carbsG: 18, fatG: 7, sodiumMg: 7559.4 },
      "Lemon green chilli pickle (Nimboo aur hari mirch ka achaar)",
      { source: "Anuvaad INDB" }
    );
    expect(res.rejectedReason).toBeNull();
    expect(res.checkValues).toBe(true);
  });

  it("quarantines INDB soups with sodium above 1,500 mg/100g", () => {
    const res = validateAndNormalizeNutrients(
      { calories: 80, proteinG: 3, carbsG: 12, fatG: 2, sodiumMg: 5135.7 },
      "Clear tomato soup (Tamatar ka soup)",
      { source: "Anuvaad INDB" }
    );
    expect(res.rejectedReason).toMatch(/Quarantined INDB soup sodium/);
  });

  it("rejects implausible sodium in general snacks/foods", () => {
    const res = validateAndNormalizeNutrients(
      { calories: 500, proteinG: 6, carbsG: 55, fatG: 28, sodiumMg: 385000 },
      "POTATO WAFERS",
      { source: "Open Food Facts", strictAtwater: true }
    );
    expect(res.rejectedReason).not.toBeNull();
  });

  it("enforces tighter Atwater tolerance for Open Food Facts", () => {
    // Reported 200 kcal vs Atwater 310 kcal => ~35% diff: warn under strict (25-45%)
    const warned = validateAndNormalizeNutrients(
      { calories: 200, proteinG: 10, carbsG: 45, fatG: 10 },
      "Packaged Biscuit",
      { source: "Open Food Facts", strictAtwater: true }
    );
    expect(warned.rejectedReason).toBeNull();
    expect(warned.checkValues).toBe(true);

    // Reported 100 kcal vs Atwater 310 kcal => ~68% diff: reject under strict (>45%)
    const rejected = validateAndNormalizeNutrients(
      { calories: 100, proteinG: 10, carbsG: 45, fatG: 10 },
      "Packaged Snack",
      { source: "Open Food Facts", strictAtwater: true }
    );
    expect(rejected.rejectedReason).toMatch(/Atwater energy mismatch/);
  });
});
