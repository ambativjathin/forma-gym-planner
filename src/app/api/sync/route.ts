import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

function getRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

function getAccountKey(email: string): string {
  return `forma:account:${email.toLowerCase().trim()}`;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const redis = getRedisConfig();
  if (!redis) {
    return NextResponse.json({ cloudSyncEnabled: false, data: null });
  }

  try {
    const key = getAccountKey(email);
    const res = await fetch(redis.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redis.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["GET", key]),
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Redis GET HTTP ${res.status}`);
    }
    const json = (await res.json()) as { result?: string | null };
    let parsed: unknown = json.result ? JSON.parse(json.result) : null;
    if (typeof parsed === "string") {
      parsed = JSON.parse(parsed);
    }
    return NextResponse.json({ cloudSyncEnabled: true, data: parsed });
  } catch {
    return NextResponse.json({ cloudSyncEnabled: false, data: null });
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const redis = getRedisConfig();
  if (!redis) {
    return NextResponse.json({ cloudSyncEnabled: false, saved: false });
  }

  try {
    const body = await req.json();
    const key = getAccountKey(email);
    const res = await fetch(redis.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redis.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["SET", key, JSON.stringify(body)]),
    });
    if (!res.ok) {
      throw new Error(`Redis SET HTTP ${res.status}`);
    }
    return NextResponse.json({ cloudSyncEnabled: true, saved: true });
  } catch {
    return NextResponse.json({ cloudSyncEnabled: false, saved: false });
  }
}
