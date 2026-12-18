import type {
  DietType,
  FoodDatabaseMatch,
  FoodLogEntry,
  FoodLogItem,
  MealSlot,
  NutrientKey,
  NutrientValues,
  UserProfile,
} from "@/types/fitness";
import { INDIAN_FOOD_CATALOG } from "./indianFoodCatalog";

export const ALL_NUTRIENT_KEYS: NutrientKey[] = [
  "calories",
  "proteinG",
  "carbsG",
  "fatG",
  "fibreG",
  "sugarG",
  "sodiumMg",
  "ironMg",
  "calciumMg",
  "vitaminAMcg",
  "vitaminCMg",
  "vitaminDMcg",
  "vitaminB12Mcg",
  "folateMcg",
  "potassiumMg",
  "magnesiumMg",
  "zincMg",
];

export const MICRONUTRIENT_KEYS: NutrientKey[] = [
  "ironMg",
  "calciumMg",
  "vitaminAMcg",
  "vitaminCMg",
  "vitaminDMcg",
  "vitaminB12Mcg",
  "folateMcg",
  "potassiumMg",
  "magnesiumMg",
  "zincMg",
];

export const NUTRIENT_META: Record<
  NutrientKey,
  { label: string; unit: string; category: "macro" | "general" | "micro" }
> = {
  calories: { label: "Calories", unit: "kcal", category: "macro" },
  proteinG: { label: "Protein", unit: "g", category: "macro" },
  carbsG: { label: "Carbs", unit: "g", category: "macro" },
  fatG: { label: "Fat", unit: "g", category: "macro" },
  fibreG: { label: "Fibre", unit: "g", category: "general" },
  sugarG: { label: "Sugar", unit: "g", category: "general" },
  sodiumMg: { label: "Sodium", unit: "mg", category: "general" },
  ironMg: { label: "Iron", unit: "mg", category: "micro" },
  calciumMg: { label: "Calcium", unit: "mg", category: "micro" },
  vitaminAMcg: { label: "Vitamin A", unit: "mcg", category: "micro" },
  vitaminCMg: { label: "Vitamin C", unit: "mg", category: "micro" },
  vitaminDMcg: { label: "Vitamin D", unit: "mcg", category: "micro" },
  vitaminB12Mcg: { label: "Vitamin B12", unit: "mcg", category: "micro" },
  folateMcg: { label: "Folate", unit: "mcg", category: "micro" },
  potassiumMg: { label: "Potassium", unit: "mg", category: "micro" },
  magnesiumMg: { label: "Magnesium", unit: "mg", category: "micro" },
  zincMg: { label: "Zinc", unit: "mg", category: "micro" },
};

export function emptyNutrients(): NutrientValues {
  return {
    calories: null,
    proteinG: null,
    carbsG: null,
    fatG: null,
    fibreG: null,
    sugarG: null,
    sodiumMg: null,
    ironMg: null,
    calciumMg: null,
    vitaminAMcg: null,
    vitaminCMg: null,
    vitaminDMcg: null,
    vitaminB12Mcg: null,
    folateMcg: null,
    potassiumMg: null,
    magnesiumMg: null,
    zincMg: null,
  };
}

function roundNutrient(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Scales per-100g nutrition values by portionGrams.
 * Missing (null) values remain null and are never coerced to 0.
 */
export function scaleNutrientsPer100g(
  per100g: NutrientValues,
  portionGrams: number
): NutrientValues {
  const factor = Math.max(0, portionGrams) / 100;
  const out = emptyNutrients();
  for (const key of ALL_NUTRIENT_KEYS) {
    const raw = per100g[key];
    out[key] = raw === null || raw === undefined ? null : roundNutrient(raw * factor);
  }
  return out;
}

export function getMissingNutrients(values: NutrientValues): NutrientKey[] {
  return ALL_NUTRIENT_KEYS.filter(
    (k) => values[k] === null || values[k] === undefined
  );
}

/**
 * Sums nutrients across items or log entries.
 * If a nutrient is null across all entries, the total stays null.
 * Also reports which nutrients had missing values in one or more entries.
 */
export function sumNutrientValues(list: NutrientValues[]): {
  totals: NutrientValues;
  missingNutrients: NutrientKey[];
} {
  const totals = emptyNutrients();
  const missingSet = new Set<NutrientKey>();

  if (list.length === 0) {
    return { totals, missingNutrients: [] };
  }

  for (const key of ALL_NUTRIENT_KEYS) {
    let hasValue = false;
    let acc = 0;
    for (const item of list) {
      const val = item[key];
      if (val === null || val === undefined) {
        missingSet.add(key);
      } else {
        hasValue = true;
        acc += val;
      }
    }
    totals[key] = hasValue ? roundNutrient(acc) : null;
  }

  return { totals, missingNutrients: Array.from(missingSet) };
}

const MEAT_KEYWORDS = [
  "chicken",
  "beef",
  "pork",
  "mutton",
  "lamb",
  "fish",
  "salmon",
  "tuna",
  "prawn",
  "shrimp",
  "meat",
  "bacon",
  "turkey",
  "steak",
];

const EGG_KEYWORDS = ["egg", "omelette", "omelet", "bhurji", "mayo"];
const DAIRY_KEYWORDS = [
  "milk",
  "paneer",
  "curd",
  "dahi",
  "yogurt",
  "cheese",
  "butter",
  "ghee",
  "whey",
  "cream",
];
const JAIN_RESTRICTED_KEYWORDS = [
  "onion",
  "garlic",
  "potato",
  "aloo",
  "carrot",
  "beetroot",
  "radish",
];

export function checkFoodConflicts(
  food: Pick<FoodDatabaseMatch, "name" | "dietTags" | "allergens">,
  profile: Pick<UserProfile, "dietType" | "allergies"> | null
): { dietConflicts: string[]; allergyConflicts: string[] } {
  if (!profile) return { dietConflicts: [], allergyConflicts: [] };

  const text = food.name.toLowerCase();
  const dietConflicts: string[] = [];
  const allergyConflicts: string[] = [];

  const hasMeat = MEAT_KEYWORDS.some((kw) => text.includes(kw));
  const hasEgg = EGG_KEYWORDS.some((kw) => text.includes(kw));
  const hasDairy = DAIRY_KEYWORDS.some((kw) => text.includes(kw));
  const hasJainRestricted = JAIN_RESTRICTED_KEYWORDS.some((kw) =>
    text.includes(kw)
  );

  const checkDiet = (diet: DietType) => {
    if (food.dietTags && food.dietTags.length > 0 && !food.dietTags.includes(diet)) {
      dietConflicts.push(`May not fit your ${diet.replace("_", " ")} preference.`);
      return;
    }
    if (diet === "vegetarian" && (hasMeat || hasEgg)) {
      dietConflicts.push("Contains meat/fish/egg (conflicts with vegetarian diet).");
    } else if (diet === "eggetarian" && hasMeat) {
      dietConflicts.push("Contains meat/fish (conflicts with eggetarian diet).");
    } else if (diet === "vegan" && (hasMeat || hasEgg || hasDairy)) {
      dietConflicts.push("Contains animal/dairy/egg ingredients (conflicts with vegan diet).");
    } else if (diet === "jain" && (hasMeat || hasEgg || hasJainRestricted)) {
      dietConflicts.push("May contain root vegetables, meat, or egg (conflicts with Jain diet).");
    }
  };

  checkDiet(profile.dietType);

  const declaredAllergens = (food.allergens ?? []).map((a) => a.toLowerCase());
  for (const allergy of profile.allergies) {
    const clean = allergy.trim().toLowerCase();
    if (!clean) continue;
    const matchInAllergens = declaredAllergens.some(
      (a) => a.includes(clean) || clean.includes(a)
    );
    const matchInName = text.includes(clean);
    const dairyAlias =
      (clean.includes("dairy") || clean.includes("lactose") || clean.includes("milk")) &&
      hasDairy;
    const eggAlias = clean.includes("egg") && hasEgg;

    if (matchInAllergens || matchInName || dairyAlias || eggAlias) {
      allergyConflicts.push(`Matches listed allergen: ${allergy}.`);
    }
  }

  return { dietConflicts, allergyConflicts };
}

export interface MicronutrientTarget {
  key: NutrientKey;
  label: string;
  unit: string;
  target: number;
  source: string;
}

/**
 * Age- and sex-adjusted micronutrient RDA/AI values.
 * Sources: NIH Office of Dietary Supplements (ODS) & ICMR-NIN 2020 Nutrient Requirements.
 */
export function getMicronutrientTargets(
  profile: Pick<UserProfile, "age" | "sex" | "isPregnantOrNursing"> | null
): { targets: Record<NutrientKey, number>; sourceSummary: string } {
  const age = profile?.age ?? 25;
  const sex = profile?.sex ?? "male";
  const pregnant = profile?.isPregnantOrNursing ?? false;

  const isFemale = sex === "female";
  const iron = pregnant ? 27 : isFemale && age >= 14 && age <= 50 ? 18 : age < 19 ? 11 : 8;
  const calcium = age >= 14 && age <= 18 ? 1300 : age > 70 || (isFemale && age > 50) ? 1200 : 1000;
  const vitaminA = pregnant ? 770 : isFemale ? 700 : 900;
  const vitaminC = pregnant ? 85 : isFemale ? 75 : 90;
  const vitaminD = age > 70 ? 20 : 15;
  const vitaminB12 = pregnant ? 2.6 : 2.4;
  const folate = pregnant ? 600 : 400;
  const potassium = pregnant ? 2900 : isFemale ? 2600 : 3400;
  const magnesium = pregnant ? 350 : isFemale ? (age >= 31 ? 320 : 310) : age >= 31 ? 420 : 400;
  const zinc = pregnant ? 11 : isFemale ? 8 : 11;

  return {
    targets: {
      calories: 2000,
      proteinG: 120,
      carbsG: 225,
      fatG: 65,
      fibreG: isFemale ? 25 : 38,
      sugarG: 36,
      sodiumMg: 2300,
      ironMg: iron,
      calciumMg: calcium,
      vitaminAMcg: vitaminA,
      vitaminCMg: vitaminC,
      vitaminDMcg: vitaminD,
      vitaminB12Mcg: vitaminB12,
      folateMcg: folate,
      potassiumMg: potassium,
      magnesiumMg: magnesium,
      zincMg: zinc,
    },
    sourceSummary: "NIH Office of Dietary Supplements (ODS) & ICMR-NIN 2020 RDA",
  };
}

export function getTrainingDayAdjustedTargets(
  baseTargets: { calories: number; proteinG: number; carbsG: number; fatG: number },
  hasWorkoutToday: boolean,
  profile: Pick<UserProfile, "goal" | "sex" | "age" | "isPregnantOrNursing"> | null
): {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  isTrainingDay: boolean;
  note: string | null;
} {
  if (!hasWorkoutToday) {
    return { ...baseTargets, isTrainingDay: false, note: null };
  }

  const calorieBoost = profile?.goal === "fat_loss" ? 120 : 200;
  const proteinBoost = 15;
  const carbsBoost = Math.round((calorieBoost - proteinBoost * 4) / 4);

  return {
    calories: baseTargets.calories + calorieBoost,
    proteinG: baseTargets.proteinG + proteinBoost,
    carbsG: Math.max(baseTargets.carbsG, baseTargets.carbsG + carbsBoost),
    fatG: baseTargets.fatG,
    isTrainingDay: true,
    note: `Training-day target (+${calorieBoost} kcal, +${proteinBoost}g protein) synced with your planned workout.`,
  };
}

export function buildFoodLogItem(
  match: FoodDatabaseMatch,
  portionGrams: number,
  profile: Pick<UserProfile, "dietType" | "allergies"> | null,
  options?: {
    id?: string;
    householdLabel?: string;
    confidence?: number;
    isEstimated?: boolean;
  }
): FoodLogItem {
  const nutrients = scaleNutrientsPer100g(match.per100g, portionGrams);
  const missingNutrients = getMissingNutrients(nutrients);
  const { dietConflicts, allergyConflicts } = checkFoodConflicts(match, profile);

  return {
    id: options?.id ?? `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: match.name,
    matchedFood: match,
    portionGrams,
    householdLabel: options?.householdLabel ?? match.householdUnit,
    confidence: options?.confidence,
    nutrients,
    missingNutrients,
    isEstimated: options?.isEstimated ?? false,
    dietConflicts,
    allergyConflicts,
  };
}

export function aggregateDailyIntake(
  logs: FoodLogEntry[],
  date: string
): {
  date: string;
  entries: FoodLogEntry[];
  totals: NutrientValues;
  missingNutrients: NutrientKey[];
  byMeal: Record<MealSlot, FoodLogEntry[]>;
} {
  const entries = logs.filter((l) => l.date === date);
  const { totals, missingNutrients } = sumNutrientValues(
    entries.map((e) => e.totals)
  );
  const byMeal: Record<MealSlot, FoodLogEntry[]> = {
    breakfast: [],
    lunch: [],
    snack: [],
    dinner: [],
  };
  for (const entry of entries) {
    byMeal[entry.meal].push(entry);
  }
  return { date, entries, totals, missingNutrients, byMeal };
}

export function buildWeeklyTrend(
  logs: FoodLogEntry[],
  dates: string[]
): {
  date: string;
  calories: number | null;
  proteinG: number | null;
  entriesCount: number;
}[] {
  return dates.map((d) => {
    const agg = aggregateDailyIntake(logs, d);
    return {
      date: d,
      calories: agg.entries.length > 0 ? agg.totals.calories : 0,
      proteinG: agg.entries.length > 0 ? agg.totals.proteinG : 0,
      entriesCount: agg.entries.length,
    };
  });
}

export interface NutrientGap {
  key: NutrientKey;
  label: string;
  unit: string;
  current: number;
  target: number;
  percent: number;
}

export function findMainNutrientGaps(
  totals: NutrientValues,
  targets: Record<NutrientKey, number>,
  limit = 3
): NutrientGap[] {
  const keys: NutrientKey[] = ["proteinG", "fibreG", ...MICRONUTRIENT_KEYS];
  const gaps: NutrientGap[] = [];

  for (const key of keys) {
    const target = targets[key];
    if (!target || target <= 0) continue;
    const rawCurrent = totals[key];
    // Never coerce missing/null totals to 0% gaps
    if (rawCurrent === null || rawCurrent === undefined) continue;
    const percent = Math.round((rawCurrent / target) * 100);
    if (percent < 75) {
      gaps.push({
        key,
        label: NUTRIENT_META[key].label,
        unit: NUTRIENT_META[key].unit,
        current: roundNutrient(rawCurrent),
        target,
        percent,
      });
    }
  }

  return gaps.sort((a, b) => a.percent - b.percent).slice(0, limit);
}

export function suggestFoodsForGaps(
  gaps: NutrientGap[],
  profile: Pick<UserProfile, "dietType" | "allergies"> | null
): FoodDatabaseMatch[] {
  if (gaps.length === 0) return [];
  const safeCatalog = INDIAN_FOOD_CATALOG.filter((food) => {
    const { dietConflicts, allergyConflicts } = checkFoodConflicts(food, profile);
    return dietConflicts.length === 0 && allergyConflicts.length === 0;
  });

  const scored = safeCatalog.map((food) => {
    let score = 0;
    for (const gap of gaps) {
      const val = food.per100g[gap.key];
      if (val && val > 0) {
        score += val / Math.max(1, gap.target);
      }
    }
    return { food, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((s) => s.food);
}
