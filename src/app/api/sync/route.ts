import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getRedisConfig, redisCommand } from "@/lib/security/redis";
import {
  buildRateLimitIdentity,
  checkRateLimit,
} from "@/lib/security/rateLimit";
import {
  MAX_SYNC_PAYLOAD_BYTES,
  syncPayloadSchema,
} from "@/lib/security/validation";

function getAccountKey(email: string): string {
  return `forma:account:${email.toLowerCase().trim()}`;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const identity = buildRateLimitIdentity(req.headers, email);
  const rate = await checkRateLimit(identity, {
    namespace: "sync_get",
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many sync requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const redis = getRedisConfig();
  if (!redis) {
    return NextResponse.json({ cloudSyncEnabled: false, data: null });
  }

  try {
    const key = getAccountKey(email);
    const { result } = await redisCommand<string>(["GET", key], redis);
    let parsed: unknown = result ? JSON.parse(result) : null;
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

  const identity = buildRateLimitIdentity(req.headers, email);
  const rate = await checkRateLimit(identity, {
    namespace: "sync_post",
    limit: 20,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many sync updates. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const redis = getRedisConfig();
  if (!redis) {
    return NextResponse.json({ cloudSyncEnabled: false, saved: false });
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_SYNC_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: "Sync payload exceeds the 2 MB limit." },
      { status: 413 }
    );
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = syncPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sync payload format." },
      { status: 400 }
    );
  }

  try {
    const key = getAccountKey(email);
    const { result: existingRaw } = await redisCommand<string>(["GET", key], redis);
    let existingObj: Record<string, unknown> | null = null;
    if (existingRaw) {
      try {
        const p1 = JSON.parse(existingRaw);
        existingObj = typeof p1 === "string" ? JSON.parse(p1) : p1;
      } catch {
        existingObj = null;
      }
    }

    const incomingToSave: Record<string, unknown> = { ...parsed.data };
    const existingGymStore = existingObj?.gymStore as
      | { schemaVersion?: number; updatedAt?: string }
      | undefined;
    const incomingGymStore = parsed.data.gymStore;
    if (existingGymStore && incomingGymStore) {
      const existingVer = existingGymStore.schemaVersion ?? 1;
      const incomingVer = incomingGymStore.schemaVersion ?? 1;
      // Never allow an older client schemaVersion to overwrite a newer gymStore.
      if (incomingVer < existingVer) {
        incomingToSave.gymStore = existingGymStore;
      }
    } else if (existingGymStore && !incomingGymStore) {
      // Preserve newer gymStore when an older client omits it.
      incomingToSave.gymStore = existingGymStore;
    }

    await redisCommand(["SET", key, JSON.stringify(incomingToSave)], redis);
    return NextResponse.json({ cloudSyncEnabled: true, saved: true });
  } catch {
    return NextResponse.json({ cloudSyncEnabled: false, saved: false });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const identity = buildRateLimitIdentity(req.headers, email);
  const rate = await checkRateLimit(identity, {
    namespace: "sync_delete",
    limit: 5,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const redis = getRedisConfig();
  if (!redis) {
    return NextResponse.json({ cloudSyncEnabled: false, deleted: false });
  }

  try {
    const key = getAccountKey(email);
    await redisCommand(["DEL", key], redis);
    return NextResponse.json({ cloudSyncEnabled: true, deleted: true });
  } catch {
    return NextResponse.json(
      { error: "Could not delete cloud backup. Please try again." },
      { status: 502 }
    );
  }
}
