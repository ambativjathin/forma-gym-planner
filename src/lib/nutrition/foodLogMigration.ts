import type {
  FoodDatabaseMatch,
  FoodLogEntry,
  FoodLogItem,
  NutrientKey,
  NutrientValues,
} from "@/types/fitness";
import {
  ALL_NUTRIENT_KEYS,
  emptyNutrients,
  scaleNutrientsPer100g,
} from "./intakeTracker";

function normalizeNutrientsSnapshot(raw?: Partial<NutrientValues> | null): NutrientValues {
  const out = emptyNutrients();
  if (!raw || typeof raw !== "object") return out;
  for (const key of ALL_NUTRIENT_KEYS) {
    const val = raw[key];
    out[key] = typeof val === "number" && Number.isFinite(val) ? val : null;
  }
  return out;
}

function deriveMissingKeys(nutrients: NutrientValues): NutrientKey[] {
  return ALL_NUTRIENT_KEYS.filter((k) => nutrients[k] === null);
}

/**
 * Safely migrates old or partial food log entries so every item carries a self-contained
 * snapshot of its name and nutrient values. Never re-queries the current food database,
 * ensuring removed, quarantined, or re-ID'd foods (e.g. Foundation fruit IDs, quarantined
 * INDB soups, excluded test products) never break or alter past logs.
 */
export function migrateFoodLogEntry(raw: Partial<FoodLogEntry>): FoodLogEntry {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: FoodLogItem[] = rawItems.map((rawItem, idx) => {
    const item = rawItem as Partial<FoodLogItem>;
    const portionGrams =
      typeof item.portionGrams === "number" && Number.isFinite(item.portionGrams) && item.portionGrams > 0
        ? item.portionGrams
        : 100;

    const fallbackName =
      (typeof item.name === "string" && item.name.trim()) ||
      (typeof item.matchedFood?.name === "string" && item.matchedFood.name.trim()) ||
      "Logged food";

    // Prefer already-captured item.nutrients snapshot; fall back to scaling matchedFood.per100g
    const hasCapturedNutrients =
      item.nutrients && typeof item.nutrients === "object" && Object.keys(item.nutrients).length > 0;
    const nutrients = hasCapturedNutrients
      ? normalizeNutrientsSnapshot(item.nutrients)
      : item.matchedFood?.per100g
      ? scaleNutrientsPer100g(normalizeNutrientsSnapshot(item.matchedFood.per100g), portionGrams)
      : emptyNutrients();

    const missingNutrients = Array.isArray(item.missingNutrients)
      ? item.missingNutrients
      : deriveMissingKeys(nutrients);

    // Ensure matchedFood snapshot always exists so UI never crashes on removed IDs
    const matchedFood: FoodDatabaseMatch =
      item.matchedFood && typeof item.matchedFood === "object" && item.matchedFood.per100g
        ? {
            ...item.matchedFood,
            id: item.matchedFood.id || `snapshot-${item.id || idx}`,
            name: item.matchedFood.name || fallbackName,
            source: item.matchedFood.source || "Manual",
            per100g: normalizeNutrientsSnapshot(item.matchedFood.per100g),
            defaultServingGrams: item.matchedFood.defaultServingGrams || portionGrams,
          }
        : {
            id: `snapshot-${item.id || idx}`,
            name: fallbackName,
            source: "Manual",
            confidence: "estimated",
            sourceDetail: "Historical logged snapshot",
            per100g: scaleNutrientsPer100g(nutrients, 100 / portionGrams * 100),
            defaultServingGrams: portionGrams,
          };

    return {
      id: item.id || `item-${idx}`,
      name: fallbackName,
      matchedFood,
      portionGrams,
      householdLabel: item.householdLabel,
      confidence: item.confidence,
      nutrients,
      missingNutrients,
      isEstimated: Boolean(item.isEstimated),
      dietConflicts: Array.isArray(item.dietConflicts) ? item.dietConflicts : [],
      allergyConflicts: Array.isArray(item.allergyConflicts) ? item.allergyConflicts : [],
    };
  });

  // Preserve captured totals snapshot; only recompute if missing
  let totals: NutrientValues;
  if (raw.totals && typeof raw.totals === "object" && Object.keys(raw.totals).length > 0) {
    totals = normalizeNutrientsSnapshot(raw.totals);
  } else {
    totals = emptyNutrients();
    for (const key of ALL_NUTRIENT_KEYS) {
      let sum = 0;
      let anyPresent = false;
      for (const it of items) {
        const v = it.nutrients[key];
        if (typeof v === "number" && Number.isFinite(v)) {
          sum += v;
          anyPresent = true;
        }
      }
      totals[key] = anyPresent ? Math.round(sum * 10) / 10 : null;
    }
  }

  return {
    id: raw.id || `log-migrated-${Date.now().toString(36)}`,
    date: raw.date || new Date().toISOString().slice(0, 10),
    meal: raw.meal || "lunch",
    loggedAt: raw.loggedAt || new Date().toISOString(),
    inputMethod: raw.inputMethod || "manual",
    items,
    totals,
    missingNutrients: Array.isArray(raw.missingNutrients)
      ? raw.missingNutrients
      : deriveMissingKeys(totals),
    hasEstimatedItems: Boolean(raw.hasEstimatedItems || items.some((i) => i.isEstimated)),
    photoDataUrl: raw.photoDataUrl,
    note: raw.note,
  };
}
