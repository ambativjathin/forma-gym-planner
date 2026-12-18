import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  buildRateLimitIdentity,
  checkRateLimit,
} from "@/lib/security/rateLimit";
import {
  foodScanRequestSchema,
  MAX_FOOD_SCAN_BASE64_BYTES,
} from "@/lib/security/validation";

export interface ScannedFoodDetection {
  name: string;
  grams: number;
  householdUnit: string;
  confidence: number;
}

const RATE_LIMIT_MAX_PER_MIN = 12;

const SYSTEM_PROMPT = `You are a food recognition parser. Inspect the image and return ONLY valid JSON with no markdown or extra text:
{
  "isFood": boolean,
  "reason": string,
  "items": [
    {
      "name": string,
      "grams": number,
      "householdUnit": string,
      "confidence": number
    }
  ]
}
Rules:
- If the image does not show food/drink or is too blurry to identify, set "isFood": false and "items": [].
- Identify Indian dishes accurately (e.g., "moong dal", "white rice", "whole wheat roti", "palak paneer", "mixed vegetable sabzi", "poha", "idli").
- Do NOT include calories or macros. Only item name, estimated grams, household unit (e.g. "1 katori", "2 rotis"), and confidence between 0 and 1.`;

function parseStructuredOutput(rawText: string): {
  isFood: boolean;
  reason?: string;
  items: ScannedFoodDetection[];
} | null {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const jsonStart = cleaned.indexOf("{");
  const jsonEnd = cleaned.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd === -1) return null;

  try {
    const parsed = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1)) as {
      isFood?: boolean;
      reason?: string;
      items?: {
        name?: unknown;
        grams?: unknown;
        householdUnit?: unknown;
        confidence?: unknown;
      }[];
    };
    const items: ScannedFoodDetection[] = (parsed.items ?? [])
      .filter((i) => typeof i.name === "string" && i.name.trim().length > 0)
      .map((i) => ({
        name: String(i.name).trim(),
        grams:
          typeof i.grams === "number" && Number.isFinite(i.grams) && i.grams > 0
            ? Math.min(2000, Math.round(i.grams))
            : 100,
        householdUnit:
          typeof i.householdUnit === "string" && i.householdUnit.trim()
            ? i.householdUnit.trim()
            : "1 serving",
        confidence:
          typeof i.confidence === "number" && Number.isFinite(i.confidence)
            ? Math.max(0, Math.min(1, Number(i.confidence.toFixed(2))))
            : 0.5,
      }));
    return {
      isFood: Boolean(parsed.isFood) && items.length > 0,
      reason: typeof parsed.reason === "string" ? parsed.reason : undefined,
      items,
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions).catch(() => null);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json(
      {
        error: "Please sign in with Google to use meal photo scanning.",
        requiresAuth: true,
        fallbackToManual: true,
      },
      { status: 401 }
    );
  }

  const identity = buildRateLimitIdentity(req.headers, email);
  const rate = await checkRateLimit(identity, {
    namespace: "food_scan",
    limit: RATE_LIMIT_MAX_PER_MIN,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Too many photo scans in a short time. Please wait a minute or enter food manually.",
        fallbackToManual: true,
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsedBody = foodScanRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error: "Unsupported file type or empty image. Please upload a JPEG, PNG, or WebP photo.",
      },
      { status: 400 }
    );
  }

  const mimeType = parsedBody.data.mimeType;
  const rawBase64 = parsedBody.data.imageBase64
    .replace(/^data:[^;]+;base64,/, "")
    .trim();

  if (!rawBase64 || rawBase64.length > MAX_FOOD_SCAN_BASE64_BYTES) {
    return NextResponse.json(
      { error: "Image is empty or exceeds the 4 MB upload limit." },
      { status: 400 }
    );
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!geminiKey && !openaiKey) {
    return NextResponse.json(
      {
        configured: false,
        fallbackToManual: true,
        isFood: false,
        items: [],
        message:
          "Photo recognition is unavailable right now. Please search or enter your food manually.",
      },
      { status: 200 }
    );
  }

  try {
    let rawOutput = "";

    if (geminiKey) {
      const models = ["gemini-flash-latest", "gemini-3.5-flash-lite"];
      let lastError = "";
      for (const model of models) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 25000);
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
              geminiKey
            )}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      { text: SYSTEM_PROMPT },
                      {
                        inline_data: {
                          mime_type: mimeType,
                          data: rawBase64,
                        },
                      },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: "application/json",
                },
              }),
            }
          );
          clearTimeout(timeout);
          if (!res.ok) {
            lastError = `Vision API HTTP ${res.status}`;
            if (res.status === 404 || res.status === 429) continue;
            throw new Error(lastError);
          }
          const json = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          rawOutput = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          if (rawOutput) break;
        } catch (err) {
          clearTimeout(timeout);
          lastError = err instanceof Error ? err.message : "Vision API error";
        }
      }
      if (!rawOutput) {
        throw new Error(lastError || "Vision API failed");
      }
    } else if (openaiKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
              role: "user",
              content: [
                { type: "text", text: "Identify all food items and approximate portions." },
                {
                  type: "image_url",
                  image_url: { url: `data:${mimeType};base64,${rawBase64}` },
                },
              ],
            },
          ],
        }),
      });
      clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`Vision API HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      rawOutput = json.choices?.[0]?.message?.content ?? "";
    }

    const parsed = parseStructuredOutput(rawOutput);
    if (!parsed || !parsed.isFood || parsed.items.length === 0) {
      return NextResponse.json({
        configured: true,
        isFood: false,
        lowConfidence: true,
        fallbackToManual: true,
        items: [],
        message:
          parsed?.reason ||
          "Could not clearly detect food in this image. Please search or enter items manually.",
      });
    }

    const maxConf = Math.max(...parsed.items.map((i) => i.confidence));
    return NextResponse.json({
      configured: true,
      isFood: true,
      lowConfidence: maxConf < 0.45,
      fallbackToManual: maxConf < 0.45,
      items: parsed.items,
    });
  } catch {
    return NextResponse.json(
      {
        configured: true,
        fallbackToManual: true,
        isFood: false,
        items: [],
        message:
          "Photo analysis timed out or failed. Please enter or search your food manually.",
      },
      { status: 502 }
    );
  }
}
