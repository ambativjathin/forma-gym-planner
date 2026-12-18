import { beforeEach, describe, expect, it } from "vitest";
import {
  buildRateLimitIdentity,
  checkRateLimit,
  getTrustedClientIp,
  resetMemoryRateLimitsForTest,
} from "../rateLimit";
import { coachRequestSchema, MAX_COACH_CONTEXT_BYTES } from "../validation";

describe("rateLimit security helpers", () => {
  beforeEach(() => {
    resetMemoryRateLimitsForTest();
  });

  it("prefers x-vercel-forwarded-for over spoofed leftmost x-forwarded-for", () => {
    const headers = new Headers({
      "x-vercel-forwarded-for": "203.0.113.10",
      "x-forwarded-for": "1.2.3.4, 203.0.113.10",
    });
    expect(getTrustedClientIp(headers)).toBe("203.0.113.10");
  });

  it("falls back to rightmost valid IP in x-forwarded-for", () => {
    const headers = new Headers({
      "x-forwarded-for": "9.9.9.9, not-an-ip, 198.51.100.7",
    });
    expect(getTrustedClientIp(headers)).toBe("198.51.100.7");
  });

  it("keys rate limits by user email when signed in", () => {
    const headers = new Headers({ "x-vercel-forwarded-for": "203.0.113.10" });
    expect(buildRateLimitIdentity(headers, "User@Example.com")).toBe(
      "user:user@example.com"
    );
    expect(buildRateLimitIdentity(headers, null)).toBe("ip:203.0.113.10");
  });

  it("enforces limit and returns retryAfterSeconds", async () => {
    const rule = { namespace: "test_ns", limit: 2, windowSeconds: 60 };
    expect((await checkRateLimit("ip:127.0.0.1", rule)).allowed).toBe(true);
    expect((await checkRateLimit("ip:127.0.0.1", rule)).allowed).toBe(true);
    const blocked = await checkRateLimit("ip:127.0.0.1", rule);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});

describe("coachRequestSchema", () => {
  it("rejects oversized context payloads", () => {
    const huge = { pad: "x".repeat(MAX_COACH_CONTEXT_BYTES + 100) };
    const result = coachRequestSchema.safeParse({
      message: "Suggest a workout",
      context: huge,
    });
    expect(result.success).toBe(false);
  });

  it("accepts valid messages and compact context", () => {
    const result = coachRequestSchema.safeParse({
      message: "How should I adjust volume?",
      context: { goal: "muscle_gain", readiness: 70 },
    });
    expect(result.success).toBe(true);
  });
});
