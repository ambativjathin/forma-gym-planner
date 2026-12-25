import fs from "node:fs";
import path from "node:path";

export interface RoundedDatasetCounts {
  foodsRaw: number;
  exercisesRaw: number;
  equipmentRaw: number;
  foodsLabel: string;
  exercisesLabel: string;
  equipmentLabel: string;
}

export function roundDownToHundredLabel(count: number): string {
  if (!Number.isFinite(count) || count < 100) {
    return `${Math.max(0, Math.floor(count))}`;
  }
  const rounded = Math.floor(count / 100) * 100;
  return `${rounded.toLocaleString("en-US")}+`;
}

/**
 * Build-time server helper reading actual dataset counts from public/data/.
 * Never hardcodes food or exercise totals.
 */
export function getDatasetCounts(): RoundedDatasetCounts {
  const root = process.cwd();
  let foodsRaw = 0;
  let exercisesRaw = 0;
  let equipmentRaw = 0;

  try {
    const foodsPath = path.join(root, "public", "data", "foods-index.json");
    const parsed = JSON.parse(fs.readFileSync(foodsPath, "utf8")) as {
      foods?: unknown[];
    };
    if (Array.isArray(parsed.foods)) {
      foodsRaw = parsed.foods.length;
    }
  } catch {
    foodsRaw = 0;
  }

  try {
    const exPath = path.join(root, "public", "data", "exercises-dataset.json");
    const parsed = JSON.parse(fs.readFileSync(exPath, "utf8")) as unknown[];
    if (Array.isArray(parsed)) {
      exercisesRaw = parsed.length;
    }
  } catch {
    exercisesRaw = 0;
  }

  try {
    const eqPath = path.join(root, "public", "data", "equipment.json");
    const parsed = JSON.parse(fs.readFileSync(eqPath, "utf8")) as {
      items?: unknown[];
    };
    if (Array.isArray(parsed.items)) {
      equipmentRaw = parsed.items.length;
    }
  } catch {
    equipmentRaw = 0;
  }

  return {
    foodsRaw,
    exercisesRaw,
    equipmentRaw,
    foodsLabel: roundDownToHundredLabel(foodsRaw),
    exercisesLabel: roundDownToHundredLabel(exercisesRaw),
    equipmentLabel: roundDownToHundredLabel(equipmentRaw),
  };
}
