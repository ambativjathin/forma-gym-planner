import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { FoodDatabaseMatch } from "@/types/fitness";
import { scoreAndFilterFoods } from "../foodSearch";

const indexPath = path.resolve(process.cwd(), "public/data/foods-index.json");
const foods = (
  JSON.parse(fs.readFileSync(indexPath, "utf8")) as {
    foods: FoodDatabaseMatch[];
  }
).foods;

describe("foodSearch ranking regression (D-04)", () => {
  it("returns non-derived base staples instead of soups, powders, dips, or sweets", () => {
    const topName = (q: string) =>
      scoreAndFilterFoods(foods, q, {}, null, 3)[0]?.food.name.toLowerCase() ?? "";

    expect(topName("paneer")).not.toContain("soup");
    expect(topName("roti")).not.toContain("soya");
    expect(topName("curd")).not.toContain("dip");
    expect(topName("dahi")).not.toContain("vada");
    expect(topName("rasam")).not.toContain("powder");
    expect(topName("oats")).not.toContain("burfi");
    expect(topName("banana")).not.toContain("appam");
    expect(topName("chiken")).not.toContain("chikki");
    expect(topName("chpati")).not.toContain("chat masala");
    // Only "Whey soup" exists in the current local index for "whey"
    expect(topName("whey")).toContain("whey");
  });

  it("finds matches across all 40 Indian, regional, typo, and non-Indian queries", () => {
    const queries = [
      "idli", "dosa", "roti", "dal tadka", "paneer", "poha", "upma", "sambar",
      "rasam", "biryani", "chole", "rajma", "khichdi", "paratha", "curd", "chaas",
      "lassi", "samosa", "vada pav", "pani puri", "perugu", "pappu", "bendakaya",
      "atukulu", "chawal", "dahi", "phulka", "golgappa", "puchka", "annam",
      "paner", "chiken", "biriyni", "chpati", "sambhr", "oats", "banana", "whey",
      "avocado", "salmon",
    ];
    for (const q of queries) {
      const hits = scoreAndFilterFoods(foods, q, {}, null, 3);
      expect(hits.length, `No hits for "${q}"`).toBeGreaterThan(0);
    }
  });
});
