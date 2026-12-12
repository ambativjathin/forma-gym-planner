import type { WeeklyMealPlan } from "@/types/fitness";

export type StoreSection =
  | "Produce"
  | "Proteins & Dairy"
  | "Grains & Pulses"
  | "Spices & Pantry";

export interface SectionedGroceryGroup {
  section: StoreSection;
  items: { item: string; count: number }[];
}

const PRODUCE_KW = [
  "spinach",
  "palak",
  "tomato",
  "onion",
  "garlic",
  "ginger",
  "carrot",
  "broccoli",
  "peas",
  "banana",
  "apple",
  "berry",
  "berries",
  "lemon",
  "coriander",
  "cilantro",
  "cucumber",
  "pepper",
  "potato",
  "aloo",
  "veggie",
  "vegetable",
  "cabbage",
  "cauliflower",
  "gobi",
  "bhindi",
  "salad",
];

const PROTEIN_DAIRY_KW = [
  "paneer",
  "tofu",
  "egg",
  "chicken",
  "fish",
  "salmon",
  "curd",
  "dahi",
  "yogurt",
  "milk",
  "cheese",
  "whey",
  "soy",
  "tempeh",
  "buttermilk",
];

const GRAINS_PULSES_KW = [
  "dal",
  "lentil",
  "rajma",
  "chana",
  "chickpea",
  "rice",
  "roti",
  "atta",
  "wheat",
  "oats",
  "quinoa",
  "poha",
  "idli",
  "suji",
  "rava",
  "besan",
  "bread",
  "millets",
  "jowar",
  "bajra",
];

export function categorizeIngredientSection(itemName: string): StoreSection {
  const low = itemName.toLowerCase();
  if (PRODUCE_KW.some((k) => low.includes(k))) return "Produce";
  if (PROTEIN_DAIRY_KW.some((k) => low.includes(k))) return "Proteins & Dairy";
  if (GRAINS_PULSES_KW.some((k) => low.includes(k))) return "Grains & Pulses";
  return "Spices & Pantry";
}

export function groupGroceryListBySection(
  groceries: { item: string; count: number }[]
): SectionedGroceryGroup[] {
  const buckets: Record<StoreSection, { item: string; count: number }[]> = {
    Produce: [],
    "Proteins & Dairy": [],
    "Grains & Pulses": [],
    "Spices & Pantry": [],
  };

  for (const g of groceries) {
    const sec = categorizeIngredientSection(g.item);
    buckets[sec].push(g);
  }

  return (Object.keys(buckets) as StoreSection[])
    .filter((s) => buckets[s].length > 0)
    .map((section) => ({ section, items: buckets[section] }));
}

export function buildBatchCookingPlan(weeklyPlan: WeeklyMealPlan): string[] {
  const allMeals = Object.values(weeklyPlan.days).flatMap((d) => [
    d.meals.breakfast,
    d.meals.lunch,
    d.meals.snack,
    d.meals.dinner,
  ]);
  const names = Array.from(new Set(allMeals.map((m) => m.name)));
  const hasDal = names.some((n) => /dal|rajma|chana|lentil/i.test(n));
  const hasRiceOrRoti = names.some((n) => /rice|pulao|khichdi|roti/i.test(n));
  const hasPaneerOrTofu = names.some((n) => /paneer|tofu/i.test(n));

  const steps: string[] = [
    "Wash, chop, and store 3–4 days of mixed vegetables in airtight containers for quick stir-fries and sabzis.",
  ];
  if (hasDal) {
    steps.push(
      "Batch-boil your lentil/pulse base (dal, rajma, or chana) in 2 portions; refrigerate half and freeze half for mid-week."
    );
  }
  if (hasRiceOrRoti) {
    steps.push(
      "Pre-portion cooked rice or knead whole-wheat atta dough for 2–3 days to cut weeknight cooking time under 15 minutes."
    );
  }
  if (hasPaneerOrTofu) {
    steps.push(
      "Cube and marinate paneer or tofu ahead of time with your preferred spices so protein mains cook in 8–10 minutes."
    );
  }
  steps.push(
    "Portion snacks (roasted chana, nuts, seeds, or fruit) into grab-and-go containers aligned with your daily macro targets."
  );
  return steps;
}
