export interface MealRecipe {
  prepMinutes: number;
  steps: string[];
}

export const MEAL_RECIPES: Record<string, MealRecipe> = {
  bf_moong_chilla: {
    prepMinutes: 20,
    steps: [
      "Soak split yellow moong dal for 2 hours, drain, and blend with green chili and cumin into a smooth batter.",
      "Fold in finely chopped fresh coriander.",
      "Spread a ladle of batter onto a hot lightly oiled tawa and cook 2 minutes per side until golden.",
      "Blend mint leaves, coriander, lemon juice, and salt for the chutney and serve warm.",
    ],
  },
  bf_idli_sambar_jain: {
    prepMinutes: 25,
    steps: [
      "Steam fermented rice-urad batter in greased idli molds for 10–12 minutes.",
      "Pressure-cook toor dal until soft and mash lightly.",
      "Simmer chopped tomatoes and drumsticks with turmeric, sambar powder, and tamarind water for 10 minutes, then stir into the dal.",
      "Temper mustard seeds and curry leaves in 1 tsp oil and pour over the sambar.",
    ],
  },
  bf_besan_dhokla: {
    prepMinutes: 20,
    steps: [
      "Whisk besan with water, lemon juice, turmeric, and salt into a smooth batter; add fruit salt right before steaming.",
      "Steam in a greased tray for 12–15 minutes until a toothpick comes out clean.",
      "Temper mustard seeds, curry leaves, and slit green chilies in 1 tsp oil with 2 tbsp water and pour over cut squares.",
      "Serve with chilled low-fat curd.",
    ],
  },
  bf_egg_bhurji_toast: {
    prepMinutes: 12,
    steps: [
      "Heat olive oil in a skillet; sauté chopped onion and tomatoes with turmeric for 3 minutes.",
      "Pour in whisked eggs and scramble gently over medium-low heat until soft-set.",
      "Toast whole-wheat bread slices and serve alongside the bhurji.",
    ],
  },
  bf_greek_yogurt_oats: {
    prepMinutes: 5,
    steps: [
      "Soak rolled oats in a splash of water or milk alternative for 2–3 minutes (or overnight).",
      "Top with plain Greek yogurt, chia seeds, cinnamon, and blueberries.",
    ],
  },
  bf_tofu_scramble_quinoa: {
    prepMinutes: 15,
    steps: [
      "Crumble firm tofu into a non-stick pan with olive oil, turmeric, and black pepper.",
      "Cook for 4–5 minutes, then fold in fresh spinach until wilted.",
      "Serve warm over pre-cooked quinoa.",
    ],
  },
  bf_poha_peas_jain: {
    prepMinutes: 15,
    steps: [
      "Rinse thick poha in a colander and let drain for 5 minutes until softened.",
      "Temper mustard seeds and curry leaves in 1 tsp oil, then sauté green peas with turmeric for 3 minutes.",
      "Fold in the soaked poha and salt, cover for 2 minutes on low heat, and finish with fresh lemon juice.",
    ],
  },
  bf_pesarattu_upma: {
    prepMinutes: 20,
    steps: [
      "Blend soaked whole green moong, raw rice, cumin, and green chili into a dosa batter.",
      "Spread thinly on a hot skillet, drizzle a few drops of oil, and cook until crisp.",
      "Serve folded with fresh coconut chutney.",
    ],
  },
  ln_paneer_dal_roti_jain: {
    prepMinutes: 25,
    steps: [
      "Cook toor dal with turmeric and salt, then temper with cumin seeds in 1 tsp ghee.",
      "Sauté chopped tomatoes and capsicum in a pan, add crumbled paneer and mild spices, and cook for 4 minutes.",
      "Roll whole-wheat atta into thin phulkas and cook on a hot tawa until puffed.",
    ],
  },
  ln_rajma_rice_vegan: {
    prepMinutes: 25,
    steps: [
      "Use pressure-cooked or canned red kidney beans (rajma).",
      "Simmer crushed tomatoes with cumin and coriander powder for 6 minutes, then add rajma and simmer 10 minutes.",
      "Serve over steamed brown rice with diced cucumber salad.",
    ],
  },
  ln_chicken_tikka_rice: {
    prepMinutes: 25,
    steps: [
      "Marinate chicken breast cubes in curd, garam masala, and salt for 15 minutes.",
      "Grill or pan-sear for 4–5 minutes per side until cooked through.",
      "Serve with cumin-tempered basmati rice and cucumber-tomato kachumber.",
    ],
  },
  ln_mediterranean_chickpea: {
    prepMinutes: 12,
    steps: [
      "Combine cooked quinoa, drained boiled chickpeas, diced cucumber, halved cherry tomatoes, and olives.",
      "Whisk lemon juice, extra-virgin olive oil, and salt, and toss just before serving.",
    ],
  },
  ln_fish_curry_rice: {
    prepMinutes: 25,
    steps: [
      "Rub rohu fillets with turmeric and salt and lightly sear in mustard oil; set aside.",
      "Simmer ground mustard paste with water, turmeric, and slit green chili for 5 minutes.",
      "Return fish to the gravy for 4 minutes and serve with steamed rice.",
    ],
  },
  ln_dal_khichdi_curd: {
    prepMinutes: 20,
    steps: [
      "Wash moong dal and basmati rice together and pressure-cook with 3× water, turmeric, and salt for 3 whistles.",
      "Temper cumin seeds in 1 tsp ghee and pour over the khichdi.",
      "Serve warm with low-fat curd and roasted papad.",
    ],
  },
  ln_south_curd_rice_sambar: {
    prepMinutes: 25,
    steps: [
      "Cook foxtail millet and toor dal together until soft.",
      "Simmer tamarind water with sambar spices and temper with mustard seeds, then fold into the millet-dal mix.",
      "Serve with chilled cucumber raita.",
    ],
  },
  sn_roasted_makhana_chana: {
    prepMinutes: 8,
    steps: [
      "Dry-roast makhana in a pan on low heat for 5–6 minutes until crisp.",
      "Toss with roasted black chana, rock salt, and black pepper.",
    ],
  },
  sn_sprouts_chaat_jain: {
    prepMinutes: 8,
    steps: [
      "Steam green moong sprouts for 4 minutes until tender-crisp.",
      "Toss with chopped tomatoes, pomegranate seeds, lemon juice, and chaat masala.",
    ],
  },
  sn_whey_banana_almond: {
    prepMinutes: 3,
    steps: [
      "Shake whey protein isolate with cold water until smooth.",
      "Enjoy alongside a banana and 10 raw or roasted almonds.",
    ],
  },
  sn_peanut_sundal: {
    prepMinutes: 12,
    steps: [
      "Temper mustard seeds and curry leaves in 1/2 tsp oil.",
      "Toss in boiled peanuts and kabuli chana for 2 minutes, then finish with grated fresh coconut.",
    ],
  },
  sn_roasted_chana_fruit: {
    prepMinutes: 4,
    steps: [
      "Slice an apple and toss roasted chickpeas with a pinch of cumin powder.",
      "Top with pumpkin seeds for crunch.",
    ],
  },
  sn_paneer_tikka_skewers: {
    prepMinutes: 15,
    steps: [
      "Toss low-fat paneer cubes and bell pepper squares with lemon juice, cumin, and black pepper.",
      "Thread onto skewers and grill or air-fry for 8–10 minutes until lightly charred.",
    ],
  },
  dn_palak_tofu_millet: {
    prepMinutes: 25,
    steps: [
      "Blanch spinach and blend with chopped tomatoes into a smooth puree.",
      "Simmer the puree with cumin and 1 tsp sesame oil, then fold in cubed firm tofu for 5 minutes.",
      "Knead jowar flour with warm water, pat into bhakris, and roast on a hot tawa.",
    ],
  },
  dn_chana_masala_rice_jain: {
    prepMinutes: 22,
    steps: [
      "Simmer boiled chickpeas in a spiced tomato-cumin gravy for 10 minutes.",
      "Grate steamed bottle gourd (lauki) into whisked curd with roasted cumin for the raita.",
      "Serve together with steamed jeera rice.",
    ],
  },
  dn_tofu_edamame_stirfry: {
    prepMinutes: 15,
    steps: [
      "Boil buckwheat soba noodles for 5–6 minutes and rinse under cool water.",
      "Stir-fry sliced bell peppers, bok choy, and shelled edamame in sesame oil for 4 minutes.",
      "Toss with noodles and gluten-free tamari.",
    ],
  },
  dn_grilled_salmon_quinoa: {
    prepMinutes: 18,
    steps: [
      "Season salmon fillet with lemon, olive oil, and salt; sear skin-side down for 4 minutes, flip for 3 minutes.",
      "Serve with cooked quinoa and steamed green beans.",
    ],
  },
  dn_egg_curry_rice: {
    prepMinutes: 20,
    steps: [
      "Hard-boil eggs, peel, and lightly sear in 1 tsp mustard oil with turmeric.",
      "Sauté onion and tomatoes into a thick masala, simmer with water for 6 minutes, and add eggs.",
      "Serve hot with steamed rice.",
    ],
  },
  dn_quinoa_lentil_pulao: {
    prepMinutes: 22,
    steps: [
      "Rinse quinoa and whole masoor dal.",
      "Temper cumin in olive oil, sauté chopped green beans and capsicum for 2 minutes, then add quinoa, dal, and 2× water.",
      "Simmer covered for 15 minutes until fluffy.",
    ],
  },
  dn_med_white_bean_bowl: {
    prepMinutes: 18,
    steps: [
      "Cook little millet in water for 10–12 minutes until tender.",
      "Warm cannellini beans with halved cherry tomatoes, spinach, oregano, and olive oil for 5 minutes.",
      "Spoon over the millet bowl and serve.",
    ],
  },
};
