import type {
  DailyMealPlan,
  DayOfWeek,
  DietType,
  MealOption,
  UserProfile,
  WeeklyMealPlan,
} from "@/types/fitness";
import { MEAL_CATALOG } from "./mealCatalog";

const JAIN_FORBIDDEN_INGREDIENTS = [
  "onion",
  "garlic",
  "potato",
  "potatoes",
  "carrot",
  "radish",
  "beet",
  "sweet potato",
  "ginger",
  "turnip",
  "yam",
];

const VEGAN_FORBIDDEN_ALLERGENS = ["dairy", "eggs", "fish", "shellfish"];

export function isMealAllowedForProfile(
  meal: MealOption,
  profile: Pick<UserProfile, "dietType" | "allergies" | "dislikedFoods">
): boolean {
  // 1. Strict diet tag check
  if (!meal.dietTags.includes(profile.dietType)) {
    return false;
  }

  const lowerIngredients = meal.ingredients.map((i) => i.toLowerCase());
  const lowerName = meal.name.toLowerCase();
  const lowerAllergens = meal.allergens.map((a) => a.toLowerCase());

  // 2. Extra Jain root-vegetable / allium guard
  if (profile.dietType === "jain") {
    const hasRootOrAllium = JAIN_FORBIDDEN_INGREDIENTS.some((bad) =>
      lowerIngredients.some((ing) => ing.includes(bad))
    );
    if (hasRootOrAllium) return false;
  }

  // 3. Extra Vegan animal-product guard
  if (profile.dietType === "vegan") {
    const hasAnimalAllergen = VEGAN_FORBIDDEN_ALLERGENS.some((a) =>
      lowerAllergens.includes(a)
    );
    if (hasAnimalAllergen) return false;
  }

  // 4. Strict allergy check (matches allergen tags, ingredient names, and common synonyms)
  const ALLERGEN_SYNONYMS: Record<string, string[]> = {
    peanuts: ["peanut", "groundnut"],
    dairy: ["milk", "curd", "yogurt", "paneer", "ghee", "whey", "cheese", "butter"],
    "tree nuts": ["almond", "cashew", "walnut", "pistachio", "hazelnut"],
    soy: ["tofu", "edamame", "soy", "tamari"],
    gluten: ["wheat", "atta", "bread", "roti", "phulka", "barley"],
    eggs: ["egg", "eggs"],
    fish: ["fish", "rohu", "salmon", "tuna"],
    sesame: ["sesame", "til"],
  };

  for (const allergy of profile.allergies) {
    const norm = allergy.trim().toLowerCase();
    if (!norm) continue;
    const terms = [norm, ...(ALLERGEN_SYNONYMS[norm] ?? [])];
    const matched = terms.some(
      (term) =>
        lowerAllergens.some((a) => a.includes(term) || term.includes(a)) ||
        lowerIngredients.some((ing) => ing.includes(term)) ||
        lowerName.includes(term)
    );
    if (matched) {
      return false;
    }
  }

  // 5. Disliked foods check
  for (const disliked of profile.dislikedFoods) {
    const norm = disliked.trim().toLowerCase();
    if (!norm) continue;
    if (
      lowerIngredients.some((ing) => ing.includes(norm)) ||
      lowerName.includes(norm)
    ) {
      return false;
    }
  }

  return true;
}

export function getFilteredMealsForSlot(
  slot: MealOption["slot"],
  profile: Pick<
    UserProfile,
    "dietType" | "allergies" | "dislikedFoods" | "cuisines" | "budget"
  >
): MealOption[] {
  const allowed = MEAL_CATALOG.filter(
    (m) => m.slot === slot && isMealAllowedForProfile(m, profile)
  );

  // Sort by cuisine & budget match without ever relaxing diet/allergy rules
  return allowed.sort((a, b) => {
    const aCuisine = profile.cuisines.includes(a.cuisine) ? 0 : 1;
    const bCuisine = profile.cuisines.includes(b.cuisine) ? 0 : 1;
    if (aCuisine !== bCuisine) return aCuisine - bCuisine;

    const aBudget = a.budget === profile.budget ? 0 : 1;
    const bBudget = b.budget === profile.budget ? 0 : 1;
    return aBudget - bBudget;
  });
}

export function generateDailyMealPlan(
  profile: Pick<
    UserProfile,
    "dietType" | "allergies" | "dislikedFoods" | "cuisines" | "budget"
  >
): DailyMealPlan | null {
  const slots: MealOption["slot"][] = ["breakfast", "lunch", "snack", "dinner"];
  const picked = {} as Record<MealOption["slot"], MealOption>;

  for (const slot of slots) {
    const options = getFilteredMealsForSlot(slot, profile);
    if (options.length === 0) {
      return null;
    }
    picked[slot] = options[0];
  }

  const allMeals = Object.values(picked);
  return {
    id: `mp_${Date.now().toString(36)}`,
    date: new Date().toISOString().slice(0, 10),
    meals: picked,
    totalCalories: allMeals.reduce((s, m) => s + m.nutrition.calories, 0),
    totalProteinG: allMeals.reduce((s, m) => s + m.nutrition.proteinG, 0),
    totalCarbsG: allMeals.reduce((s, m) => s + m.nutrition.carbsG, 0),
    totalFatG: allMeals.reduce((s, m) => s + m.nutrition.fatG, 0),
  };
}

export function buildGroceryList(plan: DailyMealPlan): string[] {
  const set = new Set<string>();
  for (const meal of Object.values(plan.meals)) {
    for (const ing of meal.ingredients) {
      set.add(ing);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

const ORDERED_DAYS: DayOfWeek[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

export function generateWeeklyMealPlan(
  profile: Pick<
    UserProfile,
    "dietType" | "allergies" | "dislikedFoods" | "cuisines" | "budget"
  >,
  weekNumber = 1
): WeeklyMealPlan | null {
  const slots: MealOption["slot"][] = ["breakfast", "lunch", "snack", "dinner"];
  const poolBySlot = {} as Record<MealOption["slot"], MealOption[]>;

  for (const slot of slots) {
    const options = getFilteredMealsForSlot(slot, profile);
    if (options.length === 0) return null;
    poolBySlot[slot] = options;
  }

  const days = {} as Record<DayOfWeek, DailyMealPlan>;
  const safeWeek = Math.max(1, Math.round(weekNumber));

  ORDERED_DAYS.forEach((day, dayIdx) => {
    const picked = {} as Record<MealOption["slot"], MealOption>;
    slots.forEach((slot, slotIdx) => {
      const options = poolBySlot[slot];
      // Rotate by day and shift starting offset each week so every week & day varies
      const index =
        (dayIdx + (safeWeek - 1) * 2 + slotIdx) % options.length;
      picked[slot] = options[index];
    });

    const allMeals = Object.values(picked);
    days[day] = {
      id: `mp_w${safeWeek}_${day}_${Date.now().toString(36)}`,
      date: new Date().toISOString().slice(0, 10),
      meals: picked,
      totalCalories: allMeals.reduce((s, m) => s + m.nutrition.calories, 0),
      totalProteinG: allMeals.reduce((s, m) => s + m.nutrition.proteinG, 0),
      totalCarbsG: allMeals.reduce((s, m) => s + m.nutrition.carbsG, 0),
      totalFatG: allMeals.reduce((s, m) => s + m.nutrition.fatG, 0),
    };
  });

  return {
    id: `wmp_${safeWeek}_${Date.now().toString(36)}`,
    weekNumber: safeWeek,
    days,
    updatedAt: new Date().toISOString(),
  };
}

export function buildWeeklyGroceryList(plan: WeeklyMealPlan): string[] {
  const set = new Set<string>();
  for (const dayPlan of Object.values(plan.days)) {
    for (const meal of Object.values(dayPlan.meals)) {
      for (const ing of meal.ingredients) {
        set.add(ing);
      }
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
