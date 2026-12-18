import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  buildRateLimitIdentity,
  checkRateLimit,
} from "@/lib/security/rateLimit";
import { videoQuerySchema } from "@/lib/security/validation";

const REPUTABLE_CHANNELS = [
  "jeff nippard",
  "renaissance periodization",
  "squat university",
  "jeremy ethier",
  "alan thrall",
  "athlean-x",
  "megsquats",
  "rp strength",
];

interface VideoLookupResult {
  videoId: string | null;
  title: string | null;
  channelTitle: string | null;
  searchUrl: string;
  source: string;
  timestamp: number;
}

const videoCache = new Map<string, VideoLookupResult>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions).catch(() => null);
  const identity = buildRateLimitIdentity(req.headers, session?.user?.email);
  const rate = await checkRateLimit(identity, {
    namespace: "videos",
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many video lookup requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const parsedQuery = videoQuerySchema.safeParse({
    exercise: req.nextUrl.searchParams.get("exercise") ?? "",
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: parsedQuery.error.issues[0]?.message || "Invalid exercise query" },
      { status: 400 }
    );
  }
  const exercise = parsedQuery.data.exercise;

  const cacheKey = exercise.toLowerCase();
  const cached = videoCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ ...cached, cached: true });
  }

  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exercise} proper form tutorial`
  )}`;

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey) {
    try {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      url.searchParams.set("part", "snippet");
      url.searchParams.set("type", "video");
      url.searchParams.set("maxResults", "6");
      url.searchParams.set("videoEmbeddable", "true");
      url.searchParams.set("q", `${exercise} exercise form cue`);
      url.searchParams.set("key", apiKey);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url.toString(), { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as {
          items?: {
            id?: { videoId?: string };
            snippet?: { title?: string; channelTitle?: string };
          }[];
        };

        const items = (data.items ?? []).filter((it) => it.id?.videoId);
        const preferred =
          items.find((it) =>
            REPUTABLE_CHANNELS.some((ch) =>
              (it.snippet?.channelTitle || "").toLowerCase().includes(ch)
            )
          ) ?? items[0];

        if (preferred?.id?.videoId) {
          const result: VideoLookupResult = {
            videoId: preferred.id.videoId,
            title: preferred.snippet?.title ?? null,
            channelTitle: preferred.snippet?.channelTitle ?? null,
            searchUrl,
            source: "YouTube Data API v3",
            timestamp: Date.now(),
          };
          videoCache.set(cacheKey, result);
          return NextResponse.json({ ...result, cached: false });
        }
      }
    } catch {
      // Fall through to direct YouTube search link only (no scraping)
    }
  }

  const fallback: VideoLookupResult = {
    videoId: null,
    title: null,
    channelTitle: null,
    searchUrl,
    source: "Direct YouTube search link",
    timestamp: Date.now(),
  };
  return NextResponse.json({ ...fallback, cached: false });
}
