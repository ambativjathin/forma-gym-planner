import {
  ALL_NUTRIENT_KEYS,
  classifyAllergens,
  classifyDietTags,
  cleanNutrientValue,
} from "./foodRules.mjs";

/**
 * Sourced base ingredients per 100g (or 100ml) from USDA FoodData Central (CC0 1.0)
 * and Anuvaad INDB (CC BY 4.0). Missing micronutrients are strictly null.
 */
export const SOURCED_INGREDIENTS = {
  wheat_flour_whole: {
    name: "Whole wheat flour (Atta)",
    source: "USDA FoodData Central (FDC 168893)",
    per100g: {
      calories: 340, proteinG: 13.2, carbsG: 72.0, fatG: 2.5, fibreG: 10.7, sugarG: 0.4,
      sodiumMg: 2, ironMg: 3.6, calciumMg: 34, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 44, potassiumMg: 363, magnesiumMg: 137, zincMg: 2.6,
    },
  },
  refined_flour_maida: {
    name: "Refined wheat flour (Maida)",
    source: "USDA FoodData Central (FDC 169761)",
    per100g: {
      calories: 364, proteinG: 10.3, carbsG: 76.3, fatG: 1.0, fibreG: 2.7, sugarG: 0.3,
      sodiumMg: 2, ironMg: 1.2, calciumMg: 15, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 26, potassiumMg: 107, magnesiumMg: 22, zincMg: 0.7,
    },
  },
  rice_white_raw: {
    name: "White rice, raw",
    source: "USDA FoodData Central (FDC 168878)",
    per100g: {
      calories: 365, proteinG: 7.1, carbsG: 80.0, fatG: 0.7, fibreG: 1.3, sugarG: 0.1,
      sodiumMg: 5, ironMg: 0.8, calciumMg: 28, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 8, potassiumMg: 115, magnesiumMg: 25, zincMg: 1.1,
    },
  },
  poha_flattened_rice: {
    name: "Flattened rice (Poha)",
    source: "Anuvaad INDB / USDA rice equivalent",
    per100g: {
      calories: 346, proteinG: 6.6, carbsG: 77.3, fatG: 1.2, fibreG: 0.7, sugarG: null,
      sodiumMg: 10, ironMg: 2.0, calciumMg: 20, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: null, vitaminB12Mcg: null, folateMcg: null, potassiumMg: 140, magnesiumMg: 38, zincMg: 1.1,
    },
  },
  chickpeas_raw: {
    name: "Chickpeas (Kabuli chana), raw",
    source: "USDA FoodData Central (FDC 173756)",
    per100g: {
      calories: 378, proteinG: 20.5, carbsG: 63.0, fatG: 6.0, fibreG: 12.2, sugarG: 10.7,
      sodiumMg: 24, ironMg: 4.3, calciumMg: 57, vitaminAMcg: 3, vitaminCMg: 4.0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 557, potassiumMg: 718, magnesiumMg: 79, zincMg: 2.8,
    },
  },
  toor_dal_raw: {
    name: "Pigeon peas (Toor dal), raw",
    source: "USDA FoodData Central (FDC 172436)",
    per100g: {
      calories: 343, proteinG: 21.7, carbsG: 62.8, fatG: 1.5, fibreG: 15.0, sugarG: null,
      sodiumMg: 17, ironMg: 5.2, calciumMg: 130, vitaminAMcg: 1, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 456, potassiumMg: 1392, magnesiumMg: 183, zincMg: 2.8,
    },
  },
  chicken_boneless_raw: {
    name: "Chicken breast/thigh, boneless, raw",
    source: "USDA FoodData Central (FDC 171477)",
    per100g: {
      calories: 120, proteinG: 22.5, carbsG: 0, fatG: 2.6, fibreG: 0, sugarG: 0,
      sodiumMg: 45, ironMg: 0.4, calciumMg: 5, vitaminAMcg: 9, vitaminCMg: 0,
      vitaminDMcg: 0.1, vitaminB12Mcg: 0.2, folateMcg: 9, potassiumMg: 334, magnesiumMg: 28, zincMg: 0.7,
    },
  },
  paneer_milk: {
    name: "Whole cow milk",
    source: "USDA FoodData Central (FDC 171265)",
    per100g: {
      calories: 61, proteinG: 3.2, carbsG: 4.8, fatG: 3.3, fibreG: 0, sugarG: 5.1,
      sodiumMg: 43, ironMg: 0, calciumMg: 113, vitaminAMcg: 46, vitaminCMg: 0,
      vitaminDMcg: 1.3, vitaminB12Mcg: 0.5, folateMcg: 5, potassiumMg: 132, magnesiumMg: 10, zincMg: 0.4,
    },
  },
  curd_yogurt: {
    name: "Plain whole milk curd (Dahi)",
    source: "USDA FoodData Central (FDC 171284)",
    per100g: {
      calories: 61, proteinG: 3.5, carbsG: 4.7, fatG: 3.3, fibreG: 0, sugarG: 4.7,
      sodiumMg: 46, ironMg: 0.1, calciumMg: 121, vitaminAMcg: 27, vitaminCMg: 0.5,
      vitaminDMcg: 0.1, vitaminB12Mcg: 0.4, folateMcg: 7, potassiumMg: 155, magnesiumMg: 12, zincMg: 0.6,
    },
  },
  ghee_oil: {
    name: "Vegetable cooking oil / Ghee",
    source: "USDA FoodData Central (FDC 171413)",
    per100g: {
      calories: 884, proteinG: 0, carbsG: 0, fatG: 100.0, fibreG: 0, sugarG: 0,
      sodiumMg: 0, ironMg: 0, calciumMg: 0, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 0, potassiumMg: 0, magnesiumMg: 0, zincMg: 0,
    },
  },
  sugar_white: {
    name: "White sugar",
    source: "USDA FoodData Central (FDC 169655)",
    per100g: {
      calories: 387, proteinG: 0, carbsG: 100.0, fatG: 0, fibreG: 0, sugarG: 100.0,
      sodiumMg: 1, ironMg: 0.1, calciumMg: 1, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 0, potassiumMg: 2, magnesiumMg: 0, zincMg: 0,
    },
  },
  potato_raw: {
    name: "Potato, raw",
    source: "USDA FoodData Central (FDC 170026)",
    per100g: {
      calories: 77, proteinG: 2.0, carbsG: 17.5, fatG: 0.1, fibreG: 2.2, sugarG: 0.8,
      sodiumMg: 6, ironMg: 0.8, calciumMg: 12, vitaminAMcg: 0, vitaminCMg: 19.7,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 16, potassiumMg: 421, magnesiumMg: 23, zincMg: 0.3,
    },
  },
  onion_raw: {
    name: "Onion, raw",
    source: "USDA FoodData Central (FDC 170000)",
    per100g: {
      calories: 40, proteinG: 1.1, carbsG: 9.3, fatG: 0.1, fibreG: 1.7, sugarG: 4.2,
      sodiumMg: 4, ironMg: 0.2, calciumMg: 23, vitaminAMcg: 0, vitaminCMg: 7.4,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 19, potassiumMg: 146, magnesiumMg: 10, zincMg: 0.2,
    },
  },
  tomato_raw: {
    name: "Tomato, raw",
    source: "USDA FoodData Central (FDC 170457)",
    per100g: {
      calories: 18, proteinG: 0.9, carbsG: 3.9, fatG: 0.2, fibreG: 1.2, sugarG: 2.6,
      sodiumMg: 5, ironMg: 0.3, calciumMg: 10, vitaminAMcg: 42, vitaminCMg: 13.7,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 15, potassiumMg: 237, magnesiumMg: 11, zincMg: 0.2,
    },
  },
  peanuts_raw: {
    name: "Peanuts (Moongphali)",
    source: "USDA FoodData Central (FDC 172430)",
    per100g: {
      calories: 567, proteinG: 25.8, carbsG: 16.1, fatG: 49.2, fibreG: 8.5, sugarG: 4.7,
      sodiumMg: 18, ironMg: 4.6, calciumMg: 92, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 240, potassiumMg: 705, magnesiumMg: 168, zincMg: 3.3,
    },
  },
  lemon_juice: {
    name: "Lemon juice, fresh",
    source: "USDA FoodData Central (FDC 167747)",
    per100g: {
      calories: 22, proteinG: 0.4, carbsG: 6.9, fatG: 0.2, fibreG: 0.3, sugarG: 2.5,
      sodiumMg: 1, ironMg: 0.1, calciumMg: 6, vitaminAMcg: 0, vitaminCMg: 38.7,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 20, potassiumMg: 103, magnesiumMg: 6, zincMg: 0.1,
    },
  },
  water: {
    name: "Water",
    source: "USDA FoodData Central (FDC 173647)",
    per100g: {
      calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fibreG: 0, sugarG: 0,
      sodiumMg: 4, ironMg: 0, calciumMg: 3, vitaminAMcg: 0, vitaminCMg: 0,
      vitaminDMcg: 0, vitaminB12Mcg: 0, folateMcg: 0, potassiumMg: 0, magnesiumMg: 1, zincMg: 0,
    },
  },
};

/**
 * Computes per-100g/100ml nutrient values mathematically from sourced ingredient quantities
 * and the final cooked yield weight. Preserves null if no ingredient provides a nutrient.
 */
export function computeRecipePer100g(ingredients, yieldGrams) {
  if (!Array.isArray(ingredients) || ingredients.length === 0 || !yieldGrams || yieldGrams <= 0) {
    throw new Error("Recipe must have ingredients and positive yieldGrams");
  }

  const out = {};
  for (const key of ALL_NUTRIENT_KEYS) {
    let total = 0;
    let hasAnyValue = false;
    for (const ing of ingredients) {
      const val = ing.per100g?.[key];
      if (val !== null && val !== undefined && Number.isFinite(val)) {
        total += (val * ing.grams) / 100;
        hasAnyValue = true;
      }
    }
    out[key] = hasAnyValue ? cleanNutrientValue((total * 100) / yieldGrams) : null;
  }
  return out;
}

const STANDARD_RECIPE_SPECS = [
  {
    id: "recipe-chicken-biryani",
    name: "Chicken Biryani (Hyderabadi Style)",
    aliases: ["murgh biryani", "chicken dum biryani", "biryani chicken"],
    unitBasis: "100g",
    yieldGrams: 520,
    oilAndWaterNote: "Basmati rice absorbs ~1.8x water during dum cooking; includes 18g cooking oil/ghee for marination and birista.",
    portions: [
      { label: "1 plate (300g)", grams: 300, source: "Standard restaurant/home biryani plate (~300g)" },
      { label: "1 katori (180g)", grams: 180, source: "Standard Indian medium katori (~180g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "rice_white_raw", grams: 150 },
      { key: "chicken_boneless_raw", grams: 160 },
      { key: "curd_yogurt", grams: 60 },
      { key: "onion_raw", grams: 70 },
      { key: "tomato_raw", grams: 40 },
      { key: "ghee_oil", grams: 18 },
      { key: "water", grams: 220 },
    ],
  },
  {
    id: "recipe-chole-bhature",
    name: "Chole Bhature",
    aliases: ["chana bhatura", "chole bhatura", "chhole bhature"],
    unitBasis: "100g",
    yieldGrams: 340,
    oilAndWaterNote: "Includes chickpeas simmered in onion-tomato masala + deep-fried maida bhatura (~14g absorbed frying oil).",
    portions: [
      { label: "1 plate (2 bhature + chole, 340g)", grams: 340, source: "Standard 1-plate serving (2 bhature + 1 katori chole)" },
      { label: "1 katori chole + 1 bhatura (170g)", grams: 170, source: "Half-plate serving (~170g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "chickpeas_raw", grams: 60 },
      { key: "refined_flour_maida", grams: 90 },
      { key: "curd_yogurt", grams: 20 },
      { key: "onion_raw", grams: 40 },
      { key: "tomato_raw", grams: 50 },
      { key: "ghee_oil", grams: 18 },
      { key: "water", grams: 130 },
    ],
  },
  {
    id: "recipe-jalebi",
    name: "Jalebi (Crispy Sugar-Syrup Sweet)",
    aliases: ["jilapi", "imarti", "jalebi sweet"],
    unitBasis: "100g",
    yieldGrams: 180,
    oilAndWaterNote: "Fermented maida batter deep-fried (~16g oil absorbed) and soaked in sugar syrup.",
    portions: [
      { label: "1 piece (35g)", grams: 35, source: "Standard medium jalebi coil (~35g)" },
      { label: "1 serving (2 pieces, 70g)", grams: 70, source: "Standard 2-piece dessert serving" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "refined_flour_maida", grams: 65 },
      { key: "curd_yogurt", grams: 15 },
      { key: "sugar_white", grams: 70 },
      { key: "ghee_oil", grams: 16 },
      { key: "water", grams: 55 },
    ],
  },
  {
    id: "recipe-pani-puri",
    name: "Pani Puri / Golgappa",
    aliases: ["golgappa", "gol gappa", "puchka", "phuchka", "gupchup"],
    unitBasis: "100g",
    yieldGrams: 220,
    oilAndWaterNote: "Crispy fried puris stuffed with boiled potato-chickpea mix and spiced tamarind-mint water.",
    portions: [
      { label: "1 plate (6 pieces, 180g)", grams: 180, source: "Standard street-food plate of 6 puris with pani" },
      { label: "1 piece (30g)", grams: 30, source: "Single filled puri (~30g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "refined_flour_maida", grams: 36 },
      { key: "potato_raw", grams: 70 },
      { key: "chickpeas_raw", grams: 15 },
      { key: "ghee_oil", grams: 9 },
      { key: "water", grams: 110 },
    ],
  },
  {
    id: "recipe-vada-pav",
    name: "Vada Pav (Mumbai Style)",
    aliases: ["wada pav", "batata vada pav"],
    unitBasis: "100g",
    yieldGrams: 145,
    oilAndWaterNote: "Spiced potato vada dipped in gram-flour/maida batter and deep-fried (~10g oil absorbed), served in ladi pav.",
    portions: [
      { label: "1 piece (145g)", grams: 145, source: "Standard 1 vada pav (~145g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "refined_flour_maida", grams: 55 },
      { key: "potato_raw", grams: 70 },
      { key: "ghee_oil", grams: 12 },
      { key: "water", grams: 25 },
    ],
  },
  {
    id: "recipe-kanda-poha",
    name: "Kanda Poha (Flattened Rice with Onion & Peanuts)",
    aliases: ["poha", "kanda pohe", "avalakki", "chivda", "chiwda"],
    unitBasis: "100g",
    yieldGrams: 220,
    oilAndWaterNote: "Rinsed poha absorbs ~80g water; sautéed with 8g oil, onions, and roasted peanuts.",
    portions: [
      { label: "1 katori (160g)", grams: 160, source: "Standard breakfast katori (~160g)" },
      { label: "1 plate (220g)", grams: 220, source: "Standard breakfast plate (~220g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "poha_flattened_rice", grams: 80 },
      { key: "onion_raw", grams: 40 },
      { key: "peanuts_raw", grams: 18 },
      { key: "ghee_oil", grams: 8 },
      { key: "lemon_juice", grams: 5 },
      { key: "water", grams: 80 },
    ],
  },
  {
    id: "recipe-chaas-buttermilk",
    name: "Masala Chaas / Spiced Buttermilk (Home-style)",
    aliases: ["chaas", "chhaas", "buttermilk", "mattha", "majjige", "neer mor"],
    unitBasis: "100ml",
    yieldGrams: 250,
    oilAndWaterNote: "1 part curd blended with 1.5 parts chilled water and roasted cumin/salt (no added oil).",
    portions: [
      { label: "1 glass (250ml)", grams: 250, source: "Standard tall glass (~250ml)" },
      { label: "1 cup (200ml)", grams: 200, source: "Standard cup (~200ml)" },
      { label: "100ml", grams: 100, source: "Standard 100ml reference" },
    ],
    ingredients: [
      { key: "curd_yogurt", grams: 100 },
      { key: "water", grams: 150 },
    ],
  },
  {
    id: "recipe-nimbu-pani",
    name: "Nimbu Pani / Shikanji (Sweet Lime Water)",
    aliases: ["shikanji", "lemonade", "lime juice", "nimbu sharbat"],
    unitBasis: "100ml",
    yieldGrams: 250,
    oilAndWaterNote: "Fresh lemon juice diluted in water with 12g sugar per 250ml glass.",
    portions: [
      { label: "1 glass (250ml)", grams: 250, source: "Standard glass (~250ml)" },
      { label: "1 cup (200ml)", grams: 200, source: "Standard cup (~200ml)" },
      { label: "100ml", grams: 100, source: "Standard 100ml reference" },
    ],
    ingredients: [
      { key: "lemon_juice", grams: 20 },
      { key: "sugar_white", grams: 12 },
      { key: "water", grams: 218 },
    ],
  },
  {
    id: "recipe-filter-coffee",
    name: "South Indian Filter Coffee (with Milk & Sugar)",
    aliases: ["kaapi", "filter kaapi", "coffee with milk"],
    unitBasis: "100ml",
    yieldGrams: 150,
    oilAndWaterNote: "Coffee decoction blended with hot whole milk (110ml) and 6g sugar.",
    portions: [
      { label: "1 cup / davara-tumbler (150ml)", grams: 150, source: "Standard South Indian filter coffee tumbler (~150ml)" },
      { label: "1 mug (240ml)", grams: 240, source: "Standard coffee mug (~240ml)" },
      { label: "100ml", grams: 100, source: "Standard 100ml reference" },
    ],
    ingredients: [
      { key: "paneer_milk", grams: 110 },
      { key: "sugar_white", grams: 6 },
      { key: "water", grams: 34 },
    ],
  },
  {
    id: "recipe-toor-dal-tadka",
    name: "Home-style Toor Dal Tadka (Jain-optional)",
    aliases: ["arhar dal", "tuvar dal", "dal fry", "yellow dal"],
    unitBasis: "100g",
    yieldGrams: 360,
    oilAndWaterNote: "Dry toor dal pressure-cooked with 3x water and tempered with 6g ghee/oil and tomatoes.",
    portions: [
      { label: "1 katori (180g)", grams: 180, source: "Standard Indian medium katori (~180g)" },
      { label: "1 ladle (120g)", grams: 120, source: "Standard serving ladle (~120g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "toor_dal_raw", grams: 80 },
      { key: "tomato_raw", grams: 40 },
      { key: "ghee_oil", grams: 6 },
      { key: "water", grams: 240 },
    ],
  },
  {
    id: "recipe-potato-samosa",
    name: "Potato samosa (Aloo ka samosa)",
    aliases: ["samosa", "aloo samosa", "punjabi samosa"],
    unitBasis: "100g",
    yieldGrams: 160,
    oilAndWaterNote: "Drained-oil deep-fried maida pastry with spiced potato-pea filling (~18g absorbed frying oil per 160g yield, excluding leftover fryer oil).",
    portions: [
      { label: "1 piece (80g)", grams: 80, source: "Standard medium potato samosa (~80g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "refined_flour_maida", grams: 50 },
      { key: "potato_raw", grams: 95 },
      { key: "ghee_oil", grams: 18 },
      { key: "water", grams: 15 },
    ],
  },
  {
    id: "recipe-dahi-vada",
    name: "Dahi vadas/Dahi bhalla",
    aliases: ["dahi vada", "dahi bhalla", "thayir vadai", "perugu vada"],
    unitBasis: "100g",
    yieldGrams: 260,
    oilAndWaterNote: "Drained-oil lentil vadas (~12g absorbed frying oil) soaked in water and topped with chilled curd (dahi).",
    portions: [
      { label: "1 plate (2 pieces + curd, 220g)", grams: 220, source: "Standard 2-piece dahi vada serving with curd" },
      { label: "1 piece (110g)", grams: 110, source: "Single vada with curd (~110g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "toor_dal_raw", grams: 55 },
      { key: "curd_yogurt", grams: 150 },
      { key: "ghee_oil", grams: 12 },
      { key: "water", grams: 50 },
    ],
  },
  {
    id: "recipe-gulab-jamun",
    name: "Gulab Jamun with khoya",
    aliases: ["gulab jamun", "jamun sweet"],
    unitBasis: "100g",
    yieldGrams: 180,
    oilAndWaterNote: "Drained-oil milk-solid/flour dumplings (~14g absorbed frying oil) soaked in light sugar syrup.",
    portions: [
      { label: "1 piece (50g)", grams: 50, source: "Standard medium gulab jamun with syrup (~50g)" },
      { label: "100g", grams: 100, source: "Standard 100g reference" },
    ],
    ingredients: [
      { key: "paneer_milk", grams: 120 },
      { key: "refined_flour_maida", grams: 35 },
      { key: "sugar_white", grams: 65 },
      { key: "ghee_oil", grams: 14 },
      { key: "water", grams: 40 },
    ],
  },
];

export function buildStandardRecipeFoods(importDate) {
  return STANDARD_RECIPE_SPECS.map((spec) => {
    const resolvedIngredients = spec.ingredients.map((item) => {
      const src = SOURCED_INGREDIENTS[item.key];
      if (!src) throw new Error(`Unknown ingredient key: ${item.key}`);
      return {
        name: src.name,
        grams: item.grams,
        source: src.source,
        per100g: src.per100g,
      };
    });

    const per100g = computeRecipePer100g(resolvedIngredients, spec.yieldGrams);
    const ingredientNames = resolvedIngredients.map((i) => i.name);

    return {
      id: spec.id,
      name: spec.name,
      source: "Forma Standard Recipe",
      sourceId: spec.id,
      licence: "Computed from USDA CC0 / INDB CC BY 4.0",
      importDate,
      confidence: "computed from recipe",
      sourceDetail: `Standard recipe (yield ${spec.yieldGrams}${spec.unitBasis === "100ml" ? "ml" : "g"})`,
      unitBasis: spec.unitBasis,
      per100g,
      defaultServingGrams: spec.portions[0].grams,
      householdUnit: spec.portions[0].label,
      portions: spec.portions,
      aliases: spec.aliases,
      dietTags: classifyDietTags(spec.name, ingredientNames),
      allergens: classifyAllergens(spec.name, ingredientNames),
      isIndianDish: true,
      isDish: true,
      recipe: {
        yieldGrams: spec.yieldGrams,
        oilAndWaterNote: spec.oilAndWaterNote,
        ingredients: resolvedIngredients.map(({ name, grams, source }) => ({
          name,
          grams,
          source,
        })),
      },
    };
  });
}
