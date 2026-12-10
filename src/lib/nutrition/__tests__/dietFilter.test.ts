import { describe, expect, it } from "vitest";
import {
  buildGroceryList,
  buildWeeklyGroceryList,
  generateDailyMealPlan,
  generateWeeklyMealPlan,
  getFilteredMealsForSlot,
} from "../dietFilter";

describe("dietFilter", () => {
  it("strictly enforces Jain diet (no eggs, meat, or root/allium ingredients)", () => {
    const slots = ["breakfast", "lunch", "snack", "dinner"] as const;
    for (const slot of slots) {
      const meals = getFilteredMealsForSlot(slot, {
        dietType: "jain",
        allergies: [],
        dislikedFoods: [],
        cuisines: ["north_indian"],
        budget: "moderate",
      });
      expect(meals.length).toBeGreaterThan(0);
      for (const m of meals) {
        expect(m.dietTags).toContain("jain");
        const ings = m.ingredients.join(" ").toLowerCase();
        expect(ings).not.toContain("onion");
        expect(ings).not.toContain("garlic");
        expect(ings).not.toContain("potato");
      }
    }
  });

  it("strictly excludes allergens like Peanuts (including groundnut) and Dairy", () => {
    const snacks = getFilteredMealsForSlot("snack", {
      dietType: "vegetarian",
      allergies: ["Peanuts", "Dairy"],
      dislikedFoods: [],
      cuisines: ["south_indian"],
      budget: "budget",
    });
    for (const m of snacks) {
      expect(m.allergens).not.toContain("Peanuts");
      expect(m.allergens).not.toContain("Dairy");
      expect(m.ingredients.join(" ").toLowerCase()).not.toContain("groundnut");
    }
  });

  it("strictly enforces Vegan diet (no dairy, eggs, or fish)", () => {
    const plan = generateDailyMealPlan({
      dietType: "vegan",
      allergies: [],
      dislikedFoods: [],
      cuisines: ["north_indian", "mediterranean"],
      budget: "moderate",
    });
    expect(plan).not.toBeNull();
    if (plan) {
      for (const meal of Object.values(plan.meals)) {
        expect(meal.dietTags).toContain("vegan");
        expect(meal.allergens).not.toContain("Dairy");
        expect(meal.allergens).not.toContain("Eggs");
      }
      const groceries = buildGroceryList(plan);
      expect(groceries.length).toBeGreaterThan(0);
    }
  });

  it("excludes disliked foods", () => {
    const lunches = getFilteredMealsForSlot("lunch", {
      dietType: "vegetarian",
      allergies: [],
      dislikedFoods: ["paneer"],
      cuisines: ["north_indian"],
      budget: "moderate",
    });
    for (const m of lunches) {
      expect(m.name.toLowerCase()).not.toContain("paneer");
      expect(m.ingredients.join(" ").toLowerCase()).not.toContain("paneer");
    }
  });

  it("generates different daily meals across Mon-Sun and shifts across weeks", () => {
    const profile = {
      dietType: "jain" as const,
      allergies: ["Peanuts"],
      dislikedFoods: [],
      cuisines: ["north_indian" as const, "south_indian" as const],
      budget: "moderate" as const,
    };
    const week1 = generateWeeklyMealPlan(profile, 1);
    const week2 = generateWeeklyMealPlan(profile, 2);

    expect(week1).not.toBeNull();
    expect(week2).not.toBeNull();
    if (week1 && week2) {
      // Different foods on Monday vs Tuesday
      expect(week1.days.mon.meals.breakfast.id).not.toBe(
        week1.days.tue.meals.breakfast.id
      );
      expect(week1.days.mon.meals.lunch.id).not.toBe(
        week1.days.tue.meals.lunch.id
      );
      // Week 2 rotates to a different Monday menu than Week 1
      expect(week1.days.mon.meals.breakfast.id).not.toBe(
        week2.days.mon.meals.breakfast.id
      );
      const weeklyGroceries = buildWeeklyGroceryList(week1);
      expect(weeklyGroceries.length).toBeGreaterThan(10);
    }
  });
});
