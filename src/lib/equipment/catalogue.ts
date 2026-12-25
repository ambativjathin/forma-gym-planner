import type { EquipmentCatalogFile, EquipmentCatalogItem } from "./types";

let cachedCatalog: EquipmentCatalogFile | null = null;
let inflightPromise: Promise<EquipmentCatalogFile> | null = null;

/** Lazy-loads public/data/equipment.json on the client and caches it in memory. */
export async function loadEquipmentCatalog(): Promise<EquipmentCatalogFile> {
  if (cachedCatalog) return cachedCatalog;
  if (inflightPromise) return inflightPromise;

  inflightPromise = fetch("/data/equipment.json")
    .then(async (res) => {
      if (!res.ok) throw new Error(`Failed to load equipment catalogue (${res.status})`);
      const data = (await res.json()) as EquipmentCatalogFile;
      cachedCatalog = data;
      return data;
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

/** Bounded Damerau-Levenshtein distance for lightweight typo tolerance on short tokens. */
export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 3) return Math.abs(m - n);

  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function tokenMatchesFuzzy(queryToken: string, targetText: string): boolean {
  if (!queryToken) return true;
  if (targetText.includes(queryToken)) return true;
  if (queryToken.length < 3) return false;
  const maxDist = queryToken.length <= 5 ? 1 : 2;
  const words = targetText.split(/\s+/);
  return words.some((w) => w.length >= 3 && editDistance(queryToken, w) <= maxDist);
}

/**
 * Search equipment catalogue by name, aliases, category and movement tags
 * with simple typo tolerance (e.g. "pec dek" -> "Pec Deck / Butterfly Machine").
 */
export function searchEquipmentCatalog(
  items: EquipmentCatalogItem[],
  query: string
): EquipmentCatalogItem[] {
  const normalized = query.toLowerCase().trim();
  if (!normalized) return items;

  const queryTokens = normalized.split(/\s+/).filter(Boolean);
  const scored: { item: EquipmentCatalogItem; score: number }[] = [];

  for (const item of items) {
    const nameLower = item.name.toLowerCase();
    const aliasesLower = item.aliases.map((a) => a.toLowerCase());
    const haystack = [
      nameLower,
      ...aliasesLower,
      item.category.replace(/_/g, " "),
      ...item.movementTags,
      ...item.mainMuscles,
    ].join(" ");

    let score = 0;
    if (nameLower === normalized) score += 100;
    else if (aliasesLower.includes(normalized)) score += 95;
    else if (nameLower.includes(normalized)) score += 70;
    else if (aliasesLower.some((a) => a.includes(normalized))) score += 65;

    const allTokensMatch = queryTokens.every((tok) => tokenMatchesFuzzy(tok, haystack));
    if (!allTokensMatch && score === 0) continue;

    if (allTokensMatch) {
      score += 30;
      if (queryTokens.every((tok) => nameLower.includes(tok))) score += 15;
    }

    scored.push({ item, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .map((s) => s.item);
}
