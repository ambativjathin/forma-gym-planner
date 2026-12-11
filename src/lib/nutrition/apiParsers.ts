import type { NutrientValues } from "@/types/fitness";
import { emptyNutrients } from "./intakeTracker";

export function extractUsdaNutrients(
  nutrients: { nutrientName?: string; unitName?: string; value?: number }[] | undefined
): NutrientValues {
  const out = emptyNutrients();
  if (!nutrients) return out;

  const find = (patterns: string[], preferredUnit?: string): number | null => {
    const match = nutrients.find((n) => {
      const name = (n.nutrientName || "").toLowerCase();
      const unitOk = preferredUnit
        ? (n.unitName || "").toLowerCase() === preferredUnit.toLowerCase()
        : true;
      return unitOk && patterns.some((p) => name.includes(p));
    });
    return typeof match?.value === "number" ? Math.round(match.value * 10) / 10 : null;
  };

  out.calories = find(["energy"], "kcal") ?? find(["energy"]);
  out.proteinG = find(["protein"]);
  out.carbsG = find(["carbohydrate, by difference", "carbohydrate"]);
  out.fatG = find(["total lipid (fat)", "total lipid"]);
  out.fibreG = find(["fiber, total dietary", "fiber"]);
  out.sugarG = find(["sugars, total", "total sugars"]);
  out.sodiumMg = find(["sodium, na", "sodium"], "mg");
  out.ironMg = find(["iron, fe", "iron"], "mg");
  out.calciumMg = find(["calcium, ca", "calcium"], "mg");
  out.vitaminAMcg = find(["vitamin a, rae", "vitamin a"], "µg") ?? find(["vitamin a, rae"], "ug");
  out.vitaminCMg = find(["vitamin c, total ascorbic acid", "vitamin c"], "mg");
  out.vitaminDMcg = find(["vitamin d (d2 + d3)", "vitamin d"], "µg") ?? find(["vitamin d"], "ug");
  out.vitaminB12Mcg = find(["vitamin b-12", "vitamin b12"], "µg") ?? find(["vitamin b-12"], "ug");
  out.folateMcg = find(["folate, total", "folate"], "µg") ?? find(["folate"], "ug");
  out.potassiumMg = find(["potassium, k", "potassium"], "mg");
  out.magnesiumMg = find(["magnesium, mg", "magnesium"], "mg");
  out.zincMg = find(["zinc, zn", "zinc"], "mg");
  return out;
}

export function extractOffNutrients(
  nutr: Record<string, number | undefined> | undefined
): NutrientValues {
  const out = emptyNutrients();
  if (!nutr) return out;

  const num = (key: string, multiplier = 1): number | null => {
    const v = nutr[key];
    return typeof v === "number" && Number.isFinite(v)
      ? Math.round(v * multiplier * 10) / 10
      : null;
  };

  out.calories = num("energy-kcal_100g");
  out.proteinG = num("proteins_100g");
  out.carbsG = num("carbohydrates_100g");
  out.fatG = num("fat_100g");
  out.fibreG = num("fiber_100g");
  out.sugarG = num("sugars_100g");
  out.sodiumMg = num("sodium_100g", 1000) ?? num("salt_100g", 400);
  out.ironMg = num("iron_100g", 1000);
  out.calciumMg = num("calcium_100g", 1000);
  out.vitaminAMcg = num("vitamin-a_100g", 1_000_000);
  out.vitaminCMg = num("vitamin-c_100g", 1000);
  out.vitaminDMcg = num("vitamin-d_100g", 1_000_000);
  out.vitaminB12Mcg = num("vitamin-b12_100g", 1_000_000);
  out.folateMcg = num("vitamin-b9_100g", 1_000_000);
  out.potassiumMg = num("potassium_100g", 1000);
  out.magnesiumMg = num("magnesium_100g", 1000);
  out.zincMg = num("zinc_100g", 1000);
  return out;
}
