import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { FoodDatabaseMatch } from "@/types/fitness";
import { authOptions } from "@/lib/auth";
import { extractOffNutrients } from "@/lib/nutrition/apiParsers";
import {
  buildRateLimitIdentity,
  checkRateLimit,
} from "@/lib/security/rateLimit";
import { barcodeQuerySchema } from "@/lib/security/validation";

const barcodeCache = new Map<string, { timestamp: number; payload: unknown }>();
const CACHE_TTL_MS = 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions).catch(() => null);
  const identity = buildRateLimitIdentity(req.headers, session?.user?.email);
  const rate = await checkRateLimit(identity, {
    namespace: "barcode",
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many barcode lookups. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const parsedCode = barcodeQuerySchema.safeParse({
    code: req.nextUrl.searchParams.get("code") ?? "",
  });
  if (!parsedCode.success) {
    return NextResponse.json(
      { error: parsedCode.error.issues[0]?.message || "Please enter a valid barcode." },
      { status: 400 }
    );
  }
  const code = parsedCode.data.code;

  const cached = barcodeCache.get(code);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ ...(cached.payload as object), cached: true });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({ found: false, barcode: code, match: null });
    }

    const json = (await res.json()) as {
      status?: number;
      product?: {
        product_name?: string;
        brands?: string;
        serving_quantity?: number | string;
        serving_size?: string;
        allergens_tags?: string[];
        nutriments?: Record<string, number | undefined>;
      };
    };

    if (json.status !== 1 || !json.product) {
      const payload = { found: false, barcode: code, match: null };
      barcodeCache.set(code, { timestamp: Date.now(), payload });
      return NextResponse.json(payload);
    }

    const p = json.product;
    const per100g = extractOffNutrients(p.nutriments);
    const parsedServing = Number(p.serving_quantity);
    const defaultServingGrams =
      Number.isFinite(parsedServing) && parsedServing > 0 ? parsedServing : 100;

    const allergens = (p.allergens_tags ?? []).map((t) =>
      t.replace(/^en:/, "").replace(/-/g, " ")
    );

    const match: FoodDatabaseMatch = {
      id: `off-barcode-${code}`,
      name: p.product_name?.trim() || `Product ${code}`,
      brand: p.brands?.trim() || undefined,
      barcode: code,
      source: "Open Food Facts",
      sourceDetail: p.brands?.trim()
        ? `${p.brands.trim()} (Barcode ${code})`
        : `Barcode ${code}`,
      per100g,
      defaultServingGrams,
      householdUnit: p.serving_size || `${defaultServingGrams}g serving`,
      allergens,
    };

    const payload = { found: true, barcode: code, match };
    barcodeCache.set(code, { timestamp: Date.now(), payload });
    return NextResponse.json({ ...payload, cached: false });
  } catch {
    return NextResponse.json(
      { error: "Open Food Facts lookup timed out. Try searching by name or manual entry." },
      { status: 502 }
    );
  }
}
