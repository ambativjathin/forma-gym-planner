import { NextRequest, NextResponse } from "next/server";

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
  const exercise = req.nextUrl.searchParams.get("exercise")?.trim();
  if (!exercise) {
    return NextResponse.json(
      { error: "Missing exercise query parameter" },
      { status: 400 }
    );
  }

  const cacheKey = exercise.toLowerCase();
  const cached = videoCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ ...cached, cached: true });
  }

  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exercise} proper form tutorial`
  )}`;

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    const fallback: VideoLookupResult = {
      videoId: null,
      title: null,
      channelTitle: null,
      searchUrl,
      source: "YouTube Search Fallback (YOUTUBE_API_KEY not configured)",
      timestamp: Date.now(),
    };
    return NextResponse.json({ ...fallback, cached: false });
  }

  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.searchParams.set("part", "snippet");
    url.searchParams.set("type", "video");
    url.searchParams.set("maxResults", "6");
    url.searchParams.set("videoEmbeddable", "true");
    url.searchParams.set("q", `${exercise} exercise form cue`);
    url.searchParams.set("key", apiKey);

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error(`YouTube API HTTP ${res.status}`);
    }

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

    const result: VideoLookupResult = {
      videoId: preferred?.id?.videoId ?? null,
      title: preferred?.snippet?.title ?? null,
      channelTitle: preferred?.snippet?.channelTitle ?? null,
      searchUrl,
      source: preferred?.id?.videoId
        ? "YouTube Data API v3"
        : "YouTube Search Fallback (no embeddable match)",
      timestamp: Date.now(),
    };

    videoCache.set(cacheKey, result);
    return NextResponse.json({ ...result, cached: false });
  } catch {
    const fallback: VideoLookupResult = {
      videoId: null,
      title: null,
      channelTitle: null,
      searchUrl,
      source: "YouTube Search Fallback (API error)",
      timestamp: Date.now(),
    };
    return NextResponse.json({ ...fallback, cached: false });
  }
}
