import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { FoodDatabaseMatch } from "@/types/fitness";
import { authOptions } from "@/lib/auth";
import { INDIAN_FOOD_CATALOG, searchIndianCatalog } from "@/lib/nutrition/indianFoodCatalog";
import { scoreAndFilterFoods } from "@/lib/nutrition/foodSearch";
import {
  extractOffNutrients,
  extractUsdaNutrients,
} from "@/lib/nutrition/apiParsers";
import {
  buildRateLimitIdentity,
  checkRateLimit,
} from "@/lib/security/rateLimit";
import { nutritionQuerySchema } from "@/lib/security/validation";

let serverFoodIndex: FoodDatabaseMatch[] | null = null;
function getServerFoodIndex(): FoodDatabaseMatch[] {
  if (serverFoodIndex) return serverFoodIndex;
  try {
    const filePath = path.resolve(process.cwd(), "public/data/foods-index.json");
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as { foods?: FoodDatabaseMatch[] };
      if (Array.isArray(parsed.foods) && parsed.foods.length > 0) {
        serverFoodIndex = parsed.foods;
        return serverFoodIndex;
      }
    }
  } catch {
    // Fallback to built-in catalog
  }
  serverFoodIndex = INDIAN_FOOD_CATALOG;
  return serverFoodIndex;
}

interface SourceNutritionResult {
  source: string;
  matchedName: string | null;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  status: "verified" | "missing";
}

const nutritionCache = new Map<string, { timestamp: number; payload: unknown }>();
const CACHE_TTL_MS = 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions).catch(() => null);
  const identity = buildRateLimitIdentity(req.headers, session?.user?.email);
  const rate = await checkRateLimit(identity, {
    namespace: "nutrition",
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many nutrition lookup requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const parsedQuery = nutritionQuerySchema.safeParse({
    q: req.nextUrl.searchParams.get("q") ?? "",
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: parsedQuery.error.issues[0]?.message || "Missing q query parameter" },
      { status: 400 }
    );
  }
  const query = parsedQuery.data.q;

  const key = query.toLowerCase();
  const cached = nutritionCache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ ...(cached.payload as object), cached: true });
  }

  const results: SourceNutritionResult[] = [];
  const matches: FoodDatabaseMatch[] = [];

  // 1. Local Indian & Sourced Food Index (Anuvaad INDB, USDA, OFF India, Standard Recipes)
  const localCatalog = getServerFoodIndex();
  const indbMatches = localCatalog.length > 20
    ? scoreAndFilterFoods(localCatalog, query, {}, null, 6).map((r) => r.food)
    : searchIndianCatalog(query);
  if (indbMatches.length > 0) {
    const primary = indbMatches[0];
    matches.push(...indbMatches.slice(0, 4));
    results.push({
      source: primary.source,
      matchedName: primary.name,
      caloriesPer100g: primary.per100g.calories,
      proteinPer100g: primary.per100g.proteinG,
      carbsPer100g: primary.per100g.carbsG,
      fatPer100g: primary.per100g.fatG,
      status: "verified",
    });
  } else {
    results.push({
      source: "Anuvaad INDB",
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
      )}&pageSize=3&api_key=${encodeURIComponent(usdaKey)}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (usdaRes.ok) {
      const usdaJson = (await usdaRes.json()) as {
        foods?: {
          fdcId?: number;
          description?: string;
          foodNutrients?: { nutrientName?: string; unitName?: string; value?: number }[];
        }[];
      };
      const foods = usdaJson.foods ?? [];
      if (foods.length > 0) {
        for (const food of foods.slice(0, 2)) {
          const per100g = extractUsdaNutrients(food.foodNutrients);
          matches.push({
            id: `usda-${food.fdcId ?? Math.random().toString(36).slice(2, 7)}`,
            name: food.description ?? query,
            source: "USDA FoodData Central",
            sourceDetail: food.fdcId ? `FDC ID ${food.fdcId}` : undefined,
            per100g,
            defaultServingGrams: 100,
            householdUnit: "100g",
          });
        }
        const first = extractUsdaNutrients(foods[0].foodNutrients);
        results.push({
          source: "USDA FoodData Central",
          matchedName: foods[0].description ?? query,
          caloriesPer100g: first.calories,
          proteinPer100g: first.proteinG,
          carbsPer100g: first.carbsG,
          fatPer100g: first.fatG,
          status: first.calories !== null ? "verified" : "missing",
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
      )}&search_simple=1&action=process&json=1&page_size=2`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (offRes.ok) {
      const offJson = (await offRes.json()) as {
        products?: {
          code?: string;
          product_name?: string;
          brands?: string;
          nutriments?: Record<string, number | undefined>;
        }[];
      };
      const products = offJson.products ?? [];
      if (products.length > 0 && products[0].nutriments) {
        const prod = products[0];
        const per100g = extractOffNutrients(prod.nutriments);
        matches.push({
          id: `off-${prod.code ?? Math.random().toString(36).slice(2, 7)}`,
          name: prod.product_name || query,
          brand: prod.brands,
          barcode: prod.code,
          source: "Open Food Facts",
          sourceDetail: prod.brands || undefined,
          per100g,
          defaultServingGrams: 100,
          householdUnit: "100g",
        });
        results.push({
          source: "Open Food Facts",
          matchedName: prod.product_name || query,
          caloriesPer100g: per100g.calories,
          proteinPer100g: per100g.proteinG,
          carbsPer100g: per100g.carbsG,
          fatPer100g: per100g.fatG,
          status: per100g.calories !== null ? "verified" : "missing",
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

  const validCals = results
    .map((r) => r.caloriesPer100g)
    .filter((c): c is number => typeof c === "number" && c > 0);
  let flag: "verified" | "conflicting" | "missing" = "verified";
  let flagReason = "Cross-referenced figures align within expected range.";

  if (validCals.length === 0) {
    flag = "missing";
    flagReason =
      "No nutrition figures returned across the local food index (Anuvaad INDB, USDA, Open Food Facts, Forma Recipes), live USDA, or Open Food Facts.";
  } else if (validCals.length >= 2) {
    const min = Math.min(...validCals);
    const max = Math.max(...validCals);
    if ((max - min) / min > 0.2) {
      flag = "conflicting";
      flagReason = `Calorie variance >20% across sources (${min}–${max} kcal/100g). Inspect individual source labels before logging.`;
    }
  }

  const payload = { query, flag, flagReason, results, matches };
  nutritionCache.set(key, { timestamp: Date.now(), payload });
  return NextResponse.json({ ...payload, cached: false });
}
