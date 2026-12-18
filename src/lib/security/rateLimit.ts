import { getRedisConfig, redisPipeline } from "./redis";

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

const IPV4_REGEX =
  /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6_REGEX = /^[0-9a-fA-F:]{2,45}$/;

function isValidIp(value: string): boolean {
  const trimmed = value.trim();
  return IPV4_REGEX.test(trimmed) || IPV6_REGEX.test(trimmed);
}

/**
 * Extracts a client IP without blindly trusting a spoofable leftmost
 * `x-forwarded-for` entry. Prefers Vercel's overwritten edge headers, then
 * falls back to the rightmost valid `x-forwarded-for` hop.
 */
export function getTrustedClientIp(headers: Headers): string {
  const vercelIp = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp && isValidIp(vercelIp)) return vercelIp;

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && isValidIp(realIp)) return realIp;

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      if (isValidIp(parts[i])) return parts[i];
    }
  }

  return "unknown";
}

export function buildRateLimitIdentity(
  headers: Headers,
  userEmail?: string | null
): string {
  if (userEmail && userEmail.trim()) {
    return `user:${userEmail.trim().toLowerCase()}`;
  }
  return `ip:${getTrustedClientIp(headers)}`;
}

export interface RateLimitRule {
  namespace: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitOutcome {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend: "redis" | "memory";
}

function checkMemoryLimit(
  key: string,
  limit: number,
  windowSeconds: number
): RateLimitOutcome {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = memoryBuckets.get(key);

  if (!existing || now >= existing.resetAt) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: 0,
      backend: "memory",
    };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      backend: "memory",
    };
  }

  existing.count += 1;
  memoryBuckets.set(key, existing);
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: 0,
    backend: "memory",
  };
}

export async function checkRateLimit(
  identity: string,
  rule: RateLimitRule
): Promise<RateLimitOutcome> {
  const key = `forma:rl:${rule.namespace}:${identity}`;
  const redis = getRedisConfig();

  if (redis) {
    try {
      const { results } = await redisPipeline<number>(
        [
          ["INCR", key],
          ["EXPIRE", key, rule.windowSeconds, "NX"],
          ["TTL", key],
        ],
        redis
      );
      const count = Number(results[0]?.result ?? 1);
      const ttlRaw = Number(results[2]?.result ?? rule.windowSeconds);
      const ttl = ttlRaw > 0 ? ttlRaw : rule.windowSeconds;

      // Ensure expiry is always set even on older Redis versions without NX
      if (ttlRaw < 0) {
        void redisPipeline([["EXPIRE", key, rule.windowSeconds]], redis).catch(
          () => {}
        );
      }

      if (count > rule.limit) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: ttl,
          backend: "redis",
        };
      }

      return {
        allowed: true,
        remaining: Math.max(0, rule.limit - count),
        retryAfterSeconds: 0,
        backend: "redis",
      };
    } catch {
      // Fall back to bounded local memory if Redis is transiently unreachable
    }
  }

  return checkMemoryLimit(key, rule.limit, rule.windowSeconds);
}

export function resetMemoryRateLimitsForTest(): void {
  memoryBuckets.clear();
}
