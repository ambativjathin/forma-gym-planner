import type {
  DietType,
  FoodDatabaseMatch,
  FoodRecipeInfo,
  UserProfile,
} from "@/types/fitness";

/**
 * Multilingual / regional Indian food alias groups (Hindi, Telugu, Tamil,
 * Kannada, Malayalam, Bengali, Marathi, Gujarati, and English).
 * Any token in a group expands the query to match all synonyms in that group.
 */
export const REGIONAL_ALIAS_GROUPS: string[][] = [
  ["rice", "chawal", "chaval", "bhat", "bhaat", "annam", "sadam", "choru", "akki"],
  ["curd", "dahi", "yogurt", "yoghurt", "perugu", "thayir", "mosaru", "doi"],
  ["potato", "potatoes", "aloo", "alu", "batata", "bangaladumpa", "urulaikizhangu", "aloo gobi"],
  ["okra", "bhindi", "ladyfinger", "ladies finger", "bendakaya", "vendakkai", "bendekai", "bhendi"],
  ["paneer", "cottage cheese", "chhena", "chenna"],
  ["ghee", "clarified butter", "tuppa", "neyyi"],
  ["atta", "whole wheat flour", "wheat flour", "gehun", "godhumai", "gahu"],
  ["roti", "chapati", "chapatti", "phulka", "pulka", "rotli"],
  ["paratha", "parantha", "thepla"],
  ["dal", "daal", "lentil", "lentils", "pappu", "paruppu", "bele", "parippu", "toor", "tuvar", "arhar", "moong", "mung", "masoor", "urad"],
  ["onion", "pyaz", "pyaaz", "kanda", "ullipaya", "vengayam", "eerulli"],
  ["garlic", "lahsun", "lehsun", "vellulli", "poondu", "bellulli"],
  ["tomato", "tamatar", "thakkali"],
  ["spinach", "palak", "keerai", "soppu", "cheera"],
  ["eggplant", "brinjal", "baingan", "vankaya", "kathirikai", "badanekayi", "begun"],
  ["cauliflower", "gobi", "gobhi", "phool gobi"],
  ["peas", "matar", "mutter", "batani", "pattani"],
  ["chickpea", "chickpeas", "chana", "chole", "chhole", "kabuli", "senagalu", "kadalai"],
  ["besan", "gram flour", "chickpea flour", "senaga pindi", "kadalai maavu"],
  ["poha", "flattened rice", "pohe", "atukulu", "aval", "avalakki", "chira", "chivda", "chiwda"],
  ["upma", "uppittu", "sooji", "suji", "rava", "semolina", "bombay rava"],
  ["ragi", "finger millet", "nachni", "kelvaragu"],
  ["jowar", "sorghum", "jonna", "cholam"],
  ["bajra", "pearl millet", "sajja", "kambu"],
  ["dosa", "dose", "dosai", "attu"],
  ["sambar", "sambhar", "saaru"],
  ["rasam", "charu", "saaru"],
  ["buttermilk", "chaas", "chhaas", "mattha", "majjige", "mor", "neer mor"],
  ["chai", "tea", "garam chai", "masala chai"],
  ["coffee", "kaapi", "filter coffee"],
  ["chicken", "murgh", "kodi", "kozhi"],
  ["egg", "eggs", "anda", "ande", "guddu", "muttai", "dim"],
  ["fish", "machli", "machi", "chepa", "meen"],
  ["peanut", "peanuts", "groundnut", "moongphali", "mungfali", "shengdana", "verkadalai", "palli"],
  ["almond", "almonds", "badam"],
  ["cashew", "cashews", "kaju"],
  ["sesame", "til", "nuvvulu", "ellu"],
  ["jaggery", "gur", "gud", "bellam", "vellam"],
  ["sugar", "chini", "shakkar", "sakkare"],
  ["coconut", "nariyal", "kobbari", "thengai", "tenginakai"],
  ["pani puri", "golgappa", "gol gappa", "puchka", "phuchka", "gupchup"],
  ["nimbu pani", "shikanji", "lemonade", "lime water"],
];

const TOKEN_TO_ALIASES = new Map<string, string[]>();
for (const group of REGIONAL_ALIAS_GROUPS) {
  for (const term of group) {
    const tokens = term.toLowerCase().split(/\s+/);
    for (const tok of tokens) {
      if (tok.length < 2) continue;
      const existing = TOKEN_TO_ALIASES.get(tok) ?? [];
      for (const alias of group) {
        if (!existing.includes(alias)) existing.push(alias);
      }
      TOKEN_TO_ALIASES.set(tok, existing);
    }
  }
}

export interface FoodSearchFilters {
  dietType?: DietType | "all";
  jainOnly?: boolean;
  excludeAllergens?: string[];
  sourceFilter?: string;
}

export interface FoodSearchResult {
  food: FoodDatabaseMatch;
  score: number;
  dietConflicts: string[];
  allergyConflicts: string[];
}

const FOOD_CACHE_NAME = "forma-food-db-v1";
let cachedIndex: FoodDatabaseMatch[] | null = null;
let indexLoadPromise: Promise<FoodDatabaseMatch[]> | null = null;
let cachedRecipes: Record<string, FoodRecipeInfo> | null = null;
let recipesLoadPromise: Promise<Record<string, FoodRecipeInfo>> | null = null;

/**
 * Lazily loads the compact food database index and caches it in-memory + Cache API
 * for offline PWA resilience.
 */
export async function loadFoodIndex(): Promise<FoodDatabaseMatch[]> {
  if (cachedIndex) return cachedIndex;
  if (indexLoadPromise) return indexLoadPromise;

  indexLoadPromise = (async () => {
    const url = "/data/foods-index.json";
    try {
      if (typeof caches !== "undefined") {
        const cache = await caches.open(FOOD_CACHE_NAME);
        const cachedResp = await cache.match(url);
        if (cachedResp && !navigator.onLine) {
          const data = (await cachedResp.json()) as { foods: FoodDatabaseMatch[] };
          cachedIndex = data.foods ?? [];
          return cachedIndex;
        }
        const networkResp = await fetch(url);
        if (networkResp.ok) {
          await cache.put(url, networkResp.clone());
          const data = (await networkResp.json()) as { foods: FoodDatabaseMatch[] };
          cachedIndex = data.foods ?? [];
          return cachedIndex;
        }
        if (cachedResp) {
          const data = (await cachedResp.json()) as { foods: FoodDatabaseMatch[] };
          cachedIndex = data.foods ?? [];
          return cachedIndex;
        }
      } else {
        const resp = await fetch(url);
        if (resp.ok) {
          const data = (await resp.json()) as { foods: FoodDatabaseMatch[] };
          cachedIndex = data.foods ?? [];
          return cachedIndex;
        }
      }
    } catch {
      // Fallback to empty if offline and never cached
    }
    return [];
  })();

  const result = await indexLoadPromise;
  indexLoadPromise = null;
  return result;
}

export async function loadFoodRecipe(foodId: string): Promise<FoodRecipeInfo | null> {
  if (!cachedRecipes) {
    if (!recipesLoadPromise) {
      recipesLoadPromise = fetch("/data/foods-recipes.json")
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}));
    }
    cachedRecipes = await recipesLoadPromise;
    recipesLoadPromise = null;
  }
  return cachedRecipes?.[foodId] ?? null;
}

/**
 * Bounded edit distance (returns true if <= maxDist) for typo tolerance.
 */
export function isFuzzyTokenMatch(a: string, b: string, maxDist = 1): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > maxDist) return false;
  if (a.length < 4 || b.length < 4) return false;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
      if (dp[j] < rowMin) rowMin = dp[j];
    }
    if (rowMin > maxDist) return false;
  }
  return dp[b.length] <= maxDist;
}

export function expandQueryTerms(query: string): string[] {
  const norm = query.trim().toLowerCase();
  if (!norm) return [];
  const terms = new Set<string>([norm]);
  const tokens = norm.split(/\s+/).filter(Boolean);

  for (const tok of tokens) {
    terms.add(tok);
    const aliases = TOKEN_TO_ALIASES.get(tok);
    if (aliases) {
      for (const a of aliases) terms.add(a);
    }
  }
  return Array.from(terms);
}

export function getProfileConflicts(
  food: FoodDatabaseMatch,
  profile: Pick<UserProfile, "dietType" | "allergies"> | null | undefined
): { dietConflicts: string[]; allergyConflicts: string[] } {
  const dietConflicts: string[] = [];
  const allergyConflicts: string[] = [];
  if (!profile) return { dietConflicts, allergyConflicts };

  if (food.dietTags && !food.dietTags.includes(profile.dietType)) {
    dietConflicts.push(`Not ${profile.dietType.replace("_", "-")}`);
  }

  const foodAllergens = (food.allergens ?? []).map((a) => a.toLowerCase());
  const haystack = `${food.name} ${foodAllergens.join(" ")}`.toLowerCase();
  for (const allergy of profile.allergies ?? []) {
    const norm = allergy.trim().toLowerCase();
    if (!norm) continue;
    if (foodAllergens.some((a) => a.includes(norm) || norm.includes(a)) || haystack.includes(norm)) {
      allergyConflicts.push(allergy);
    }
  }
  return { dietConflicts, allergyConflicts };
}

const DERIVED_FORM_TERMS = [
  "soup",
  "powder",
  "masala",
  "dip",
  "sauce",
  "chutney",
  "pickle",
  "achaar",
  "burfi",
  "barfi",
  "halwa",
  "chikki",
  "appam",
  "vada",
  "bhalla",
  "cookie",
  "cookies",
  "cake",
  "biscuit",
  "mix",
  "syrup",
  "jam",
  "jelly",
  "chips",
  "namkeen",
  "soya",
  "soy",
];

function computeDerivedPenalty(nameTokens: string[], queryLower: string): number {
  let penalty = 0;
  for (const term of DERIVED_FORM_TERMS) {
    if (nameTokens.includes(term) && !queryLower.includes(term)) {
      penalty += 18;
    }
  }
  return Math.min(36, penalty);
}

export function scoreAndFilterFoods(
  foods: FoodDatabaseMatch[],
  query: string,
  filters: FoodSearchFilters = {},
  profile: Pick<UserProfile, "dietType" | "allergies"> | null = null,
  limit = 40
): FoodSearchResult[] {
  const cleanQuery = query.trim().toLowerCase();
  const queryTokens = cleanQuery.split(/\s+/).filter(Boolean);
  const expandedTerms = expandQueryTerms(cleanQuery);

  const results: FoodSearchResult[] = [];

  for (const food of foods) {
    // 1. Apply explicit search filters
    if (filters.dietType && filters.dietType !== "all") {
      if (!food.dietTags?.includes(filters.dietType)) continue;
    }
    if (filters.jainOnly) {
      if (!food.dietTags?.includes("jain")) continue;
    }
    if (filters.excludeAllergens && filters.excludeAllergens.length > 0) {
      const foodAllergens = (food.allergens ?? []).map((a) => a.toLowerCase());
      const hasExcluded = filters.excludeAllergens.some((ex) =>
        foodAllergens.includes(ex.toLowerCase())
      );
      if (hasExcluded) continue;
    }
    if (filters.sourceFilter && filters.sourceFilter !== "all") {
      if (food.source !== filters.sourceFilter) continue;
    }

    let score = 0;
    const nameLower = food.name.toLowerCase();
    const baseName = nameLower.split(/[,(]/)[0].trim();
    const aliasText = (food.aliases ?? []).join(" ").toLowerCase();
    const searchable = `${nameLower} ${aliasText} ${(food.brand ?? "").toLowerCase()}`;
    const nameTokens = nameLower.split(/[^a-z0-9]+/).filter(Boolean);
    const baseTokens = baseName.split(/[^a-z0-9]+/).filter(Boolean);

    if (!cleanQuery) {
      score = food.isIndianDish ? 20 : 10;
    } else {
      const hasExactWord = queryTokens.every((qt) => nameTokens.includes(qt));
      const baseHasQuery =
        baseName === cleanQuery ||
        (queryTokens.length === 1 && baseTokens.includes(queryTokens[0]));

      if (nameLower === cleanQuery || baseName === cleanQuery) {
        score += 140;
      } else if (baseName.startsWith(`${cleanQuery} `) || baseName.endsWith(` ${cleanQuery}`)) {
        score += 105;
      } else if (nameLower.startsWith(cleanQuery) && hasExactWord) {
        score += 95;
      } else if (baseHasQuery || hasExactWord) {
        score += 88;
      } else if (nameLower.includes(cleanQuery)) {
        score += 70;
      } else if (aliasText.includes(cleanQuery)) {
        score += 65;
      } else {
        // Token-by-token + alias + stricter typo matching
        let matchedTokens = 0;
        for (const qTok of queryTokens) {
          const tokAliases = TOKEN_TO_ALIASES.get(qTok) ?? [qTok];
          const directHit = nameTokens.includes(qTok) || searchable.includes(qTok);
          const aliasHit = tokAliases.some(
            (a) => a !== qTok && (searchable.includes(` ${a}`) || searchable.includes(`${a} `) || searchable.includes(a))
          );
          const maxDist = qTok.length >= 7 ? 2 : 1;
          const fuzzyHit =
            !directHit &&
            !aliasHit &&
            qTok.length >= 5 &&
            nameTokens.some((nTok) => isFuzzyTokenMatch(qTok, nTok, maxDist));

          if (directHit) {
            matchedTokens += 1;
            score += nameTokens.includes(qTok) ? 34 : 26;
          } else if (aliasHit) {
            matchedTokens += 1;
            score += 24;
          } else if (fuzzyHit) {
            matchedTokens += 1;
            score += 12;
          }
        }
        // Require at least one token match, or expanded term match
        if (matchedTokens === 0) {
          const anyExpanded = expandedTerms.some((t) => searchable.includes(t));
          if (!anyExpanded) continue;
          score += 10;
        } else if (matchedTokens === queryTokens.length) {
          score += 28;
        }
      }

      // Strongly reward base single-ingredient / staple matches over derived dishes
      if (baseTokens.length <= 2 && hasExactWord) score += 16;
      if (nameLower.includes("plain") || nameLower.includes("raw")) score += 6;
      if (food.isIndianDish) score += 5;
      if (food.source === "Forma Standard Recipe") score += 4;
      if (food.source === "Anuvaad INDB") score += 2;

      score -= computeDerivedPenalty(nameTokens, cleanQuery);
      score -= Math.min(8, Math.floor(food.name.length / 18));
    }

    const { dietConflicts, allergyConflicts } = getProfileConflicts(food, profile);
    results.push({ food, score, dietConflicts, allergyConflicts });
  }

  results.sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length);
  return results.slice(0, limit);
}
