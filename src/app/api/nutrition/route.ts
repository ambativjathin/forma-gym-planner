import { NextRequest, NextResponse } from "next/server";

interface SourceNutritionResult {
  source: string;
  matchedName: string | null;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  status: "verified" | "missing";
}

const IFCT_2017_REFERENCE: Record<
  string,
  { name: string; calories: number; protein: number; carbs: number; fat: number }
> = {
  "moong dal": { name: "Green gram dal (IFCT 2017)", calories: 325, protein: 24.5, carbs: 52.6, fat: 1.2 },
  "toor dal": { name: "Red gram dal / Toor (IFCT 2017)", calories: 330, protein: 22.3, carbs: 55.2, fat: 1.4 },
  "paneer": { name: "Paneer, cow milk (IFCT 2017)", calories: 265, protein: 18.3, carbs: 1.2, fat: 20.8 },
  "rajma": { name: "Kidney beans, red (IFCT 2017)", calories: 299, protein: 22.9, carbs: 48.6, fat: 1.3 },
  "chana": { name: "Bengal gram / Chickpea (IFCT 2017)", calories: 328, protein: 18.8, carbs: 51.8, fat: 5.1 },
  "rice": { name: "Rice, raw milled (IFCT 2017)", calories: 356, protein: 7.9, carbs: 78.2, fat: 0.5 },
  "roti": { name: "Whole wheat flour / Atta (IFCT 2017)", calories: 320, protein: 10.6, carbs: 64.2, fat: 1.5 },
};

const nutritionCache = new Map<string, { timestamp: number; payload: unknown }>();
const CACHE_TTL_MS = 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q")?.trim();
  if (!query) {
    return NextResponse.json(
      { error: "Missing q query parameter" },
      { status: 400 }
    );
  }

  const key = query.toLowerCase();
  const cached = nutritionCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ ...(cached.payload as object), cached: true });
  }

  const results: SourceNutritionResult[] = [];

  // 1. IFCT 2017 (ICMR-NIN) Indian food lookup
  const ifctKey = Object.keys(IFCT_2017_REFERENCE).find((k) =>
    key.includes(k)
  );
  if (ifctKey) {
    const ref = IFCT_2017_REFERENCE[ifctKey];
    results.push({
      source: "IFCT 2017 (ICMR-NIN)",
      matchedName: ref.name,
      caloriesPer100g: ref.calories,
      proteinPer100g: ref.protein,
      carbsPer100g: ref.carbs,
      fatPer100g: ref.fat,
      status: "verified",
    });
  } else {
    results.push({
      source: "IFCT 2017 (ICMR-NIN)",
      matchedName: null,
      caloriesPer100g: null,
      proteinPer100g: null,
      carbsPer100g: null,
      fatPer100g: null,
      status: "missing",
    });
  }

  // 2. USDA FoodData Central
  try {
    const usdaKey = process.env.USDA_API_KEY?.trim() || "DEMO_KEY";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const usdaRes = await fetch(
      `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(
        query
      )}&pageSize=1&api_key=${encodeURIComponent(usdaKey)}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (usdaRes.ok) {
      const usdaJson = (await usdaRes.json()) as {
        foods?: {
          description?: string;
          foodNutrients?: { nutrientName?: string; value?: number }[];
        }[];
      };
      const food = usdaJson.foods?.[0];
      if (food) {
        const findNut = (name: string) =>
          food.foodNutrients?.find((n) =>
            (n.nutrientName || "").toLowerCase().includes(name)
          )?.value ?? null;
        results.push({
          source: "USDA FoodData Central",
          matchedName: food.description ?? query,
          caloriesPer100g: findNut("energy"),
          proteinPer100g: findNut("protein"),
          carbsPer100g: findNut("carbohydrate"),
          fatPer100g: findNut("total lipid"),
          status: "verified",
        });
      } else {
        results.push({
          source: "USDA FoodData Central",
          matchedName: null,
          caloriesPer100g: null,
          proteinPer100g: null,
          carbsPer100g: null,
          fatPer100g: null,
          status: "missing",
        });
      }
    } else {
      throw new Error(`USDA HTTP ${usdaRes.status}`);
    }
  } catch {
    results.push({
      source: "USDA FoodData Central",
      matchedName: null,
      caloriesPer100g: null,
      proteinPer100g: null,
      carbsPer100g: null,
      fatPer100g: null,
      status: "missing",
    });
  }

  // 3. Open Food Facts
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const offRes = await fetch(
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
        query
      )}&search_simple=1&action=process&json=1&page_size=1`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (offRes.ok) {
      const offJson = (await offRes.json()) as {
        products?: {
          product_name?: string;
          nutriments?: Record<string, number | undefined>;
        }[];
      };
      const prod = offJson.products?.[0];
      const nutr = prod?.nutriments;
      if (prod && nutr) {
        results.push({
          source: "Open Food Facts",
          matchedName: prod.product_name || query,
          caloriesPer100g: nutr["energy-kcal_100g"] ?? null,
          proteinPer100g: nutr["proteins_100g"] ?? null,
          carbsPer100g: nutr["carbohydrates_100g"] ?? null,
          fatPer100g: nutr["fat_100g"] ?? null,
          status:
            nutr["energy-kcal_100g"] != null ? "verified" : "missing",
        });
      } else {
        results.push({
          source: "Open Food Facts",
          matchedName: null,
          caloriesPer100g: null,
          proteinPer100g: null,
          carbsPer100g: null,
          fatPer100g: null,
          status: "missing",
        });
      }
    } else {
      throw new Error(`OFF HTTP ${offRes.status}`);
    }
  } catch {
    results.push({
      source: "Open Food Facts",
      matchedName: null,
      caloriesPer100g: null,
      proteinPer100g: null,
      carbsPer100g: null,
      fatPer100g: null,
      status: "missing",
    });
  }

  // Detect conflicting calorie figures (>20% variance across verified sources)
  const validCals = results
    .map((r) => r.caloriesPer100g)
    .filter((c): c is number => typeof c === "number" && c > 0);
  let flag: "verified" | "conflicting" | "missing" = "verified";
  let flagReason = "Cross-referenced figures align within expected range.";

  if (validCals.length === 0) {
    flag = "missing";
    flagReason =
      "No nutrition figures returned across IFCT 2017, USDA, or Open Food Facts.";
  } else if (validCals.length >= 2) {
    const min = Math.min(...validCals);
    const max = Math.max(...validCals);
    if ((max - min) / min > 0.2) {
      flag = "conflicting";
      flagReason = `Calorie variance >20% across sources (${min}–${max} kcal/100g). Inspect individual source labels before logging.`;
    }
  }

  const payload = { query, flag, flagReason, results };
  nutritionCache.set(key, { timestamp: Date.now(), payload });
  return NextResponse.json({ ...payload, cached: false });
}
