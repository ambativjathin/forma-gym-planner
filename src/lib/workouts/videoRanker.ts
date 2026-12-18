export const REPUTABLE_CHANNELS = [
  "jeff nippard",
  "renaissance periodization",
  "squat university",
  "jeremy ethier",
  "alan thrall",
  "athlean-x",
  "megsquats",
  "rp strength",
];

const STOP_WORDS = new Set([
  "the",
  "with",
  "and",
  "for",
  "your",
  "from",
  "this",
  "that",
  "how",
  "form",
  "cue",
  "tutorial",
  "exercise",
  "proper",
  "on",
  "in",
  "to",
  "of",
  "a",
  "v",
  "2",
  "3",
  "male",
  "female",
]);

const CLICKBAIT_PENALTY_REGEX =
  /\b(stop doing|top \d+|mistakes?|secret|99%|crazy hard|worst|best \d+|do this instead)\b/i;

export interface VideoCandidate {
  id?: { videoId?: string };
  snippet?: { title?: string; channelTitle?: string };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

export function scoreVideoMatch(
  exerciseName: string,
  candidate: VideoCandidate
): { overlap: number; score: number; reputable: boolean } {
  const titleRaw = (candidate.snippet?.title ?? "").toLowerCase();
  const channelRaw = (candidate.snippet?.channelTitle ?? "").toLowerCase();
  const exTokens = tokenize(exerciseName);
  const titleTokens = new Set(tokenize(titleRaw));

  if (exTokens.length === 0) {
    return { overlap: 0, score: 0, reputable: false };
  }

  let matched = 0;
  for (const tok of exTokens) {
    // Allow simple singular/plural match (e.g. "pullup" / "pullups", "curl" / "curls")
    if (
      titleTokens.has(tok) ||
      titleTokens.has(`${tok}s`) ||
      (tok.endsWith("s") && titleTokens.has(tok.slice(0, -1))) ||
      titleRaw.includes(tok)
    ) {
      matched += 1;
    }
  }

  const overlap = matched / exTokens.length;
  const reputable = REPUTABLE_CHANNELS.some((ch) => channelRaw.includes(ch));
  let score = overlap * 100;

  // Reject clear exercise-category contradictions (e.g. stretch vs extension)
  if (
    exTokens.includes("stretch") &&
    !titleRaw.includes("stretch") &&
    titleRaw.includes("extension")
  ) {
    score -= 60;
  }

  if (CLICKBAIT_PENALTY_REGEX.test(titleRaw)) {
    score -= 35;
  }

  // Reputable channels only break ties between similarly matched titles
  if (reputable) {
    score += 4;
  }

  return { overlap, score, reputable };
}

export function selectBestVideoCandidate(
  exerciseName: string,
  candidates: VideoCandidate[],
  minOverlap = 0.5,
  minScore = 45
): VideoCandidate | null {
  const valid = candidates.filter((c) => Boolean(c.id?.videoId));
  if (valid.length === 0) return null;

  const scored = valid
    .map((candidate) => ({
      candidate,
      ...scoreVideoMatch(exerciseName, candidate),
    }))
    .sort((a, b) => b.score - a.score || b.overlap - a.overlap);

  const best = scored[0];
  if (!best || best.overlap < minOverlap || best.score < minScore) {
    return null;
  }
  return best.candidate;
}
