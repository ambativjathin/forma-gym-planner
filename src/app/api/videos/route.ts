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

async function lookupViaPublicSearch(
  exercise: string,
  searchUrl: string
): Promise<VideoLookupResult | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    if (!match?.[1]) return null;
    return {
      videoId: match[1],
      title: `${exercise} — Form Demo`,
      channelTitle: "YouTube",
      searchUrl,
      source: "YouTube Form Demo",
      timestamp: Date.now(),
    };
  } catch {
    return null;
  }
}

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
  if (apiKey) {
    try {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      url.searchParams.set("part", "snippet");
      url.searchParams.set("type", "video");
      url.searchParams.set("maxResults", "6");
      url.searchParams.set("videoEmbeddable", "true");
      url.searchParams.set("q", `${exercise} exercise form cue`);
      url.searchParams.set("key", apiKey);

      const res = await fetch(url.toString());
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
      // Fall through to public search lookup
    }
  }

  const publicHit = await lookupViaPublicSearch(exercise, searchUrl);
  if (publicHit) {
    videoCache.set(cacheKey, publicHit);
    return NextResponse.json({ ...publicHit, cached: false });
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
