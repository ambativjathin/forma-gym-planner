import type {
  ActivityLevel,
  FitnessGoal,
  SexOption,
  UserProfile,
} from "@/types/fitness";

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  bmi: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  deficitBlocked: boolean;
  safetyReasons: string[];
  professionalAdviceNotice: string | null;
  sources: { label: string; citation: string }[];
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extra_active: 1.9,
};

export function calculateNutritionTargets(
  profile: Pick<
    UserProfile,
    | "age"
    | "sex"
    | "heightCm"
    | "weightKg"
    | "activityLevel"
    | "goal"
    | "isPregnantOrNursing"
    | "medicalConditions"
  >
): NutritionTargets {
  const heightM = Math.max(1, profile.heightCm) / 100;
  const bmi = Number((profile.weightKg / (heightM * heightM)).toFixed(1));

  // Mifflin-St Jeor (1990)
  const sexConstant =
    profile.sex === "male" ? 5 : profile.sex === "female" ? -161 : -78;
  const bmr = Math.round(
    10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + sexConstant
  );

  const multiplier = ACTIVITY_MULTIPLIERS[profile.activityLevel] ?? 1.55;
  const tdee = Math.round(bmr * multiplier);

  const safetyReasons: string[] = [];
  if (profile.age < 18) {
    safetyReasons.push("User is under 18 years old");
  }
  if (profile.isPregnantOrNursing) {
    safetyReasons.push("User is pregnant or nursing");
  }
  if (profile.medicalConditions.length > 0) {
    safetyReasons.push(
      `Medical condition(s) reported: ${profile.medicalConditions.join(", ")}`
    );
  }
  if (bmi < 18.5) {
    safetyReasons.push(`Low BMI (${bmi} kg/m²)`);
  }

  const deficitBlocked = safetyReasons.length > 0;
  const safeMinCalories = profile.sex === "male" ? 1500 : 1200;

  let targetCalories = tdee;
  if (profile.goal === "fat_loss") {
    if (deficitBlocked) {
      // Safety rule: no calorie deficit for restricted groups
      targetCalories = tdee;
    } else {
      // Moderate non-aggressive deficit: max 20% or 450 kcal
      const maxDeficit = Math.min(450, Math.round(tdee * 0.2));
      targetCalories = Math.max(safeMinCalories, tdee - maxDeficit);
    }
  } else if (profile.goal === "muscle_gain") {
    targetCalories = tdee + 250;
  } else if (profile.goal === "strength") {
    targetCalories = tdee + 200;
  } else {
    targetCalories = tdee;
  }

  // Ensure floor is never violated
  targetCalories = Math.max(safeMinCalories, targetCalories);

  // Macro distribution (ISSN / AMDR)
  const proteinPerKg =
    profile.goal === "muscle_gain" || profile.goal === "fat_loss" ? 1.8 : 1.6;
  const proteinG = Math.round(profile.weightKg * proteinPerKg);
  const fatG = Math.round((targetCalories * 0.28) / 9);
  const remainingKcal = Math.max(
    200,
    targetCalories - proteinG * 4 - fatG * 9
  );
  const carbsG = Math.round(remainingKcal / 4);

  const professionalAdviceNotice = deficitBlocked
    ? "Calorie deficits are disabled for your profile. Please consult a qualified physician or registered dietitian before making weight-loss or dietary changes."
    : null;

  return {
    bmr,
    tdee,
    bmi,
    targetCalories,
    proteinG,
    carbsG,
    fatG,
    deficitBlocked,
    safetyReasons,
    professionalAdviceNotice,
    sources: [
      {
        label: "BMR Formula",
        citation: "Mifflin MD et al., Am J Clin Nutr 1990 (Mifflin-St Jeor)",
      },
      {
        label: "Activity & Safe Minimums",
        citation: "WHO / IOM Dietary Reference Intakes & ACSM Energy Guidelines",
      },
      {
        label: "Protein Targets",
        citation: "Jäger R et al., J Int Soc Sports Nutr 2017 (1.4–2.0 g/kg)",
      },
    ],
  };
}
