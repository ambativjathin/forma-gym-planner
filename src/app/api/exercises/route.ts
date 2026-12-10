import { NextResponse } from "next/server";
import { EXERCISE_CATALOG } from "@/lib/workouts/exerciseCatalog";

interface CachedExercises {
  timestamp: number;
  wgerCount: number;
  source: string;
  dataFlag: "verified" | "missing";
  wgerSamples: { id: number; name: string; category?: string }[];
}

let cache: CachedExercises | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000;

export async function GET() {
  const now = Date.now();
  if (cache && now - cache.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({
      catalog: EXERCISE_CATALOG,
      wger: {
        source: cache.source,
        count: cache.wgerCount,
        dataFlag: cache.dataFlag,
        samples: cache.wgerSamples,
      },
      cached: true,
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      "https://wger.de/api/v2/exerciseinfo/?language=2&limit=30",
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`wger HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      results?: {
        id: number;
        category?: { name?: string };
        translations?: { language: number; name: string }[];
      }[];
    };

    const samples = (json.results ?? [])
      .map((item) => {
        const en = item.translations?.find((t) => t.language === 2);
        return {
          id: item.id,
          name: en?.name || `wger #${item.id}`,
          category: item.category?.name,
        };
      })
      .filter((x) => x.name && !x.name.startsWith("wger #"))
      .slice(0, 12);

    cache = {
      timestamp: now,
      wgerCount: samples.length,
      source: "wger.de REST API v2 + Curated NSCA/ACSM Injury Tags",
      dataFlag: samples.length > 0 ? "verified" : "missing",
      wgerSamples: samples,
    };

    return NextResponse.json({
      catalog: EXERCISE_CATALOG,
      wger: {
        source: cache.source,
        count: cache.wgerCount,
        dataFlag: cache.dataFlag,
        samples: cache.wgerSamples,
      },
      cached: false,
    });
  } catch {
    return NextResponse.json({
      catalog: EXERCISE_CATALOG,
      wger: {
        source: "Curated ACSM/NSCA Catalog (wger.de API unavailable)",
        count: 0,
        dataFlag: "missing",
        samples: [],
      },
      cached: false,
    });
  }
}
