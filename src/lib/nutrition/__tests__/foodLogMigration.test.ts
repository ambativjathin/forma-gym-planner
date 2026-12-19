import { describe, expect, it } from "vitest";
import { migrateFoodLogEntry } from "../foodLogMigration";
import { emptyNutrients } from "../intakeTracker";

describe("Food log snapshot preservation & legacy migration", () => {
  it("preserves snapshot name and nutrients when the food ID was removed or quarantined", () => {
    const entry = migrateFoodLogEntry({
      id: "log-1",
      date: "2026-12-10",
      meal: "lunch",
      loggedAt: "2026-12-10T12:30:00.000Z",
      inputMethod: "search",
      items: [
        {
          id: "item-1",
          name: "Clear tomato soup (Tamatar ka soup)",
          matchedFood: {
            id: "indb-asc079",
            name: "Clear tomato soup (Tamatar ka soup)",
            source: "Anuvaad INDB",
            per100g: { ...emptyNutrients(), calories: 80.1, sodiumMg: 5135.7 },
            defaultServingGrams: 200,
          },
          portionGrams: 200,
          nutrients: { ...emptyNutrients(), calories: 160.2, sodiumMg: 10271.4 },
          missingNutrients: [],
          isEstimated: false,
          dietConflicts: [],
          allergyConflicts: [],
        },
      ],
      totals: { ...emptyNutrients(), calories: 160.2, sodiumMg: 10271.4 },
      missingNutrients: [],
      hasEstimatedItems: false,
    });

    expect(entry.items[0].name).toBe("Clear tomato soup (Tamatar ka soup)");
    expect(entry.items[0].nutrients.calories).toBe(160.2);
    expect(entry.totals.calories).toBe(160.2);
  });

  it("migrates an old-format log missing item.nutrients and entry.totals by scaling matchedFood", () => {
    const legacy = {
      id: "legacy-1",
      date: "2026-12-01",
      meal: "breakfast" as const,
      items: [
        {
          id: "li-1",
          name: "Raisins, golden, seedless",
          portionGrams: 50,
          matchedFood: {
            id: "usda-2758979",
            name: "Raisins, golden, seedless",
            source: "USDA FoodData Central" as const,
            per100g: { ...emptyNutrients(), calories: 300, carbsG: 80 },
            defaultServingGrams: 40,
          },
        },
      ],
    };

    const migrated = migrateFoodLogEntry(legacy as unknown as Record<string, unknown>);
    expect(migrated.items[0].name).toBe("Raisins, golden, seedless");
    expect(migrated.items[0].nutrients.calories).toBe(150);
    expect(migrated.items[0].nutrients.carbsG).toBe(40);
    expect(migrated.items[0].nutrients.vitaminB12Mcg).toBeNull();
    expect(migrated.totals.calories).toBe(150);
  });

  it("handles an old-format log item missing matchedFood without throwing", () => {
    const legacyNoMatch = {
      id: "legacy-2",
      date: "2026-12-02",
      meal: "snack" as const,
      items: [
        {
          id: "li-2",
          name: "Old Excluded Product",
          portionGrams: 100,
          nutrients: { ...emptyNutrients(), calories: 210, proteinG: 6 },
        },
      ],
    };

    const migrated = migrateFoodLogEntry(legacyNoMatch as unknown as Record<string, unknown>);
    expect(migrated.items[0].name).toBe("Old Excluded Product");
    expect(migrated.items[0].matchedFood.id).toBe("snapshot-li-2");
    expect(migrated.items[0].nutrients.calories).toBe(210);
    expect(migrated.totals.calories).toBe(210);
  });
});
