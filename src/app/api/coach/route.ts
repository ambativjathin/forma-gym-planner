import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { evaluateCoachGuardrails } from "@/lib/coach/coachGuardrails";

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_PER_MIN = 15;
const DAILY_LIMIT_MAX = 30;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const keyHits = new Map<string, number[]>();
const dailyHits = new Map<string, number[]>();

function checkRateAndDailyLimit(rateKey: string): string | null {
  const now = Date.now();
  const minuteHits = (keyHits.get(rateKey) ?? []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (minuteHits.length >= RATE_LIMIT_MAX_PER_MIN) {
    keyHits.set(rateKey, minuteHits);
    return "Too many messages in a short time. Please wait a minute and try again.";
  }

  const dayHits = (dailyHits.get(rateKey) ?? []).filter(
    (t) => now - t < DAILY_WINDOW_MS
  );
  if (dayHits.length >= DAILY_LIMIT_MAX) {
    dailyHits.set(rateKey, dayHits);
    return `Daily coach limit (${DAILY_LIMIT_MAX} messages/day) reached. Please try again tomorrow.`;
  }

  minuteHits.push(now);
  dayHits.push(now);
  keyHits.set(rateKey, minuteHits);
  dailyHits.set(rateKey, dayHits);
  return null;
}

const SYSTEM_PROMPT = `You are Forma Coach, an evidence-based fitness and nutrition assistant.
You can see the user's profile, workout plan, recent lifts, readiness score, and today's food intake.
STRICT RULES:
1. NEVER diagnose or treat injuries or medical conditions. For any pain, dizziness, or medical concern, advise stopping the exercise and consulting a qualified healthcare professional.
2. NEVER recommend calorie targets below safe minimums (1200 kcal/day for females, 1500 kcal/day for males) or any calorie deficit if under 18, pregnant/nursing, or managing a medical condition.
3. Keep tone neutral, supportive, and non-shaming.
4. Return ONLY valid JSON matching:
{
  "reply": string,
  "proposedAction": null | {
    "type": "lighten_next_session" | "update_training_days",
    "summary": string,
    "payload": { "trainingDaysPerWeek"?: number, "deloadPercent"?: number }
  }
}`;

function parseCoachJson(raw: string): {
  reply: string;
  proposedAction?: {
    type: "lighten_next_session" | "update_training_days";
    summary: string;
    payload: { trainingDaysPerWeek?: number; deloadPercent?: number };
  } | null;
} | null {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e === -1) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(s, e + 1)) as {
      reply?: unknown;
      proposedAction?: {
        type?: string;
        summary?: string;
        payload?: { trainingDaysPerWeek?: number; deloadPercent?: number };
      } | null;
    };
    if (typeof parsed.reply !== "string" || !parsed.reply.trim()) return null;
    return {
      reply: parsed.reply.trim(),
      proposedAction:
        parsed.proposedAction &&
        (parsed.proposedAction.type === "lighten_next_session" ||
          parsed.proposedAction.type === "update_training_days") &&
        typeof parsed.proposedAction.summary === "string"
          ? {
              type: parsed.proposedAction.type,
              summary: parsed.proposedAction.summary,
              payload: parsed.proposedAction.payload ?? {},
            }
          : null,
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const session = await getServerSession(authOptions).catch(() => null);
  const sessionKey = session?.user?.email
    ? `user:${session.user.email.toLowerCase()}`
    : `ip:${ip}`;
  const limitErr =
    checkRateAndDailyLimit(sessionKey) ?? checkRateAndDailyLimit(`ip:${ip}`);
  if (limitErr) {
    return NextResponse.json({ error: limitErr }, { status: 429 });
  }

  let body: { message?: unknown; context?: Record<string, unknown> };
  try {
    body = (await req.json()) as {
      message?: unknown;
      context?: Record<string, unknown>;
    };
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const guardrail = evaluateCoachGuardrails(message);
  if (guardrail.blocked) {
    return NextResponse.json(
      {
        reply: guardrail.reply,
        proposedAction: null,
        safetyTriggered: true,
      },
      { status: guardrail.reason === "too_long" ? 400 : 200 }
    );
  }

  const contextJson = JSON.stringify(body.context ?? {});
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!geminiKey && !openaiKey) {
    const readiness = (body.context?.readiness as number | null | undefined) ?? null;
    const reply =
      readiness !== null && readiness < 50
        ? `Your readiness is currently ${readiness}/100. I recommend lightening your next session by ~15% or focusing on mobility and hydration today.`
        : "Your current plan and intake logs are synced. Ask about adjusting your training days, lightening a session, or hitting protein targets—changes always require your confirmation.";
    return NextResponse.json({
      reply,
      proposedAction:
        readiness !== null && readiness < 50
          ? {
              type: "lighten_next_session",
              summary: "Reduce working weights by 15% on your next session.",
              payload: { deloadPercent: 15 },
            }
          : null,
    });
  }

  try {
    let rawOutput = "";
    const prompt = `${SYSTEM_PROMPT}\n\nUSER CONTEXT:\n${contextJson}\n\nUSER QUESTION:\n${message}`;

    if (geminiKey) {
      for (const model of ["gemini-flash-latest", "gemini-3.5-flash-lite"]) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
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
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  temperature: 0.3,
                  responseMimeType: "application/json",
                },
              }),
            }
          );
          clearTimeout(timeout);
          if (!res.ok) {
            if (res.status === 404 || res.status === 429) continue;
            throw new Error(`HTTP ${res.status}`);
          }
          const json = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          rawOutput = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          if (rawOutput) break;
        } catch {
          clearTimeout(timeout);
        }
      }
    } else if (openaiKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: `CONTEXT: ${contextJson}\n\nQUESTION: ${message}` },
          ],
        }),
      });
      clearTimeout(timeout);
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        rawOutput = json.choices?.[0]?.message?.content ?? "";
      }
    }

    const parsed = parseCoachJson(rawOutput);
    if (!parsed) {
      return NextResponse.json({
        reply:
          "I reviewed your plan and logs. Could you rephrase your question around training volume, recovery, or meal targets?",
        proposedAction: null,
      });
    }

    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json(
      { error: "Coach service is temporarily unavailable. Please try again." },
      { status: 502 }
    );
  }
}
