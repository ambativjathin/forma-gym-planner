import type {
  ExperienceLevel,
  FitnessGoal,
  MuscleGroup,
  SplitComparisonItem,
  SplitId,
} from "@/types/fitness";

export interface SplitRecommenderInput {
  trainingDaysPerWeek: number;
  experience: ExperienceLevel;
  goal: FitnessGoal;
  minutesPerSession: number;
  priorityMuscles: MuscleGroup[];
  age?: number;
  injuries?: string[];
  medicalConditions?: string[];
}

export interface SplitRecommendationResult {
  requestedDays: number;
  effectiveDays: number;
  sevenDayWarning: string | null;
  recommendedSplitId: SplitId;
  summaryReason: string;
  comparisons: SplitComparisonItem[];
  guidelines: {
    source: string;
    detail: string;
  }[];
}

const ALL_MUSCLES: MuscleGroup[] = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "core",
  "glutes",
  "quads",
  "hamstrings",
  "calves",
];

export const RESEARCH_GUIDELINES = [
  {
    source: "WHO (2020) Guidelines on Physical Activity",
    detail:
      "Adults should perform muscle-strengthening activities involving all major muscle groups on 2 or more days per week.",
  },
  {
    source: "ACSM Progression Models (2009 / 2021)",
    detail:
      "Novice lifters respond well to 2–3 full-body sessions/week; intermediate/advanced lifters benefit from 3–6 days using split routines and 48–72h muscle recovery.",
  },
  {
    source: "Schoenfeld et al. (2016, 2017) Meta-Analyses",
    detail:
      "Training each muscle group ~2x/week with 10–20 weekly sets (scaled to experience and recovery) outperforms 1x/week for hypertrophy.",
  },
];

function buildWeeklySets(
  baseSets: Record<MuscleGroup, number>,
  priorityMuscles: MuscleGroup[],
  experience: ExperienceLevel,
  goal: FitnessGoal,
  recoveryFactor: number
): Record<MuscleGroup, number> {
  const expMultiplier =
    experience === "beginner" ? 0.75 : experience === "intermediate" ? 1 : 1.15;
  const goalMultiplier = goal === "strength" ? 0.9 : 1;

  const result = {} as Record<MuscleGroup, number>;
  for (const muscle of ALL_MUSCLES) {
    const priorityBonus = priorityMuscles.includes(muscle) ? 2 : 0;
    const raw =
      baseSets[muscle] * expMultiplier * goalMultiplier * recoveryFactor +
      priorityBonus;
    result[muscle] = Math.max(2, Math.round(raw));
  }
  return result;
}

export function recommendSplits(
  input: SplitRecommenderInput
): SplitRecommendationResult {
  const requestedDays = Math.max(1, Math.min(7, Math.round(input.trainingDaysPerWeek)));
  const sevenDayWarning =
    requestedDays === 7
      ? "Training hard 7 days per week is not recommended due to cumulative fatigue and injury risk. We recommend 6 or fewer lifting days with at least 1 dedicated rest or light recovery day."
      : null;

  const effectiveDays = requestedDays === 7 ? 6 : requestedDays;

  // Recovery factor accounts for age, short sessions, injuries, or medical conditions
  let recoveryFactor = 1;
  if ((input.age ?? 30) >= 50) recoveryFactor *= 0.9;
  if ((input.injuries?.length ?? 0) > 1) recoveryFactor *= 0.9;
  if ((input.medicalConditions?.length ?? 0) > 0) recoveryFactor *= 0.9;
  if (input.minutesPerSession <= 35) recoveryFactor *= 0.85;

  let recommendedSplitId: SplitId = "full_body";
  let summaryReason = "";

  if (effectiveDays <= 2) {
    recommendedSplitId = "full_body";
    summaryReason =
      "With 1–2 training days per week, Full Body hits every major muscle group each session to meet WHO/ACSM frequency targets.";
  } else if (effectiveDays === 3) {
    recommendedSplitId = "full_body";
    if (input.experience === "beginner") {
      recommendedSplitId = "full_body";
      summaryReason =
        "For beginners training 3 days/week, Full Body maximizes skill practice and stimulates each muscle 3x/week with manageable per-session volume.";
    } else if (input.minutesPerSession <= 45) {
      recommendedSplitId = "push_pull_legs";
      summaryReason =
        "At 3 days/week with shorter sessions (≤45 min), Push/Pull/Legs keeps workouts focused while still hitting all movement patterns.";
    } else {
      recommendedSplitId = "full_body";
      summaryReason =
        "At 3 days/week, Full Body (3x/week muscle frequency) or Push/Pull/Legs (higher per-session focus) both work well; Full Body is marked as primary for higher weekly frequency.";
    }
  } else if (effectiveDays === 4) {
    recommendedSplitId = "upper_lower";
    summaryReason =
      "At 4 days/week, Upper/Lower twice each trains every muscle 2x/week with built-in 48–72h recovery between sessions.";
  } else if (effectiveDays === 5) {
    recommendedSplitId = "upper_lower_ppl";
    summaryReason =
      "At 5 days/week, Upper/Lower + Push/Pull/Legs hits every muscle ~2x/week while giving extra room for your priority muscles.";
  } else {
    if (input.experience === "beginner") {
      recommendedSplitId = "upper_lower";
      summaryReason =
        "6-day Push/Pull/Legs (2x) is reserved for Intermediate or Advanced lifters. Since your experience is set to Beginner, Upper/Lower (4 days) is recommended for recovery—switch Experience to Intermediate or Advanced to unlock 6-day PPL.";
    } else {
      recommendedSplitId = "ppl_twice";
      summaryReason =
        "At 6 days/week for intermediate/advanced lifters, Push/Pull/Legs twice/week delivers high weekly volume with focused sessions.";
    }
  }

  if (input.minutesPerSession <= 40 && effectiveDays >= 4 && recommendedSplitId === "full_body") {
    summaryReason += " Shorter sessions also pair well with split routines.";
  }

  const fullBodyBase: Record<MuscleGroup, number> = {
    chest: 9,
    back: 10,
    shoulders: 8,
    biceps: 6,
    triceps: 6,
    forearms: 4,
    core: 6,
    glutes: 8,
    quads: 9,
    hamstrings: 8,
    calves: 6,
  };

  const upperLowerBase: Record<MuscleGroup, number> = {
    chest: 12,
    back: 13,
    shoulders: 10,
    biceps: 8,
    triceps: 8,
    forearms: 4,
    core: 8,
    glutes: 10,
    quads: 12,
    hamstrings: 10,
    calves: 8,
  };

  const pplSingleBase: Record<MuscleGroup, number> = {
    chest: 10,
    back: 11,
    shoulders: 9,
    biceps: 7,
    triceps: 7,
    forearms: 4,
    core: 6,
    glutes: 8,
    quads: 10,
    hamstrings: 9,
    calves: 6,
  };

  const ulPplBase: Record<MuscleGroup, number> = {
    chest: 14,
    back: 15,
    shoulders: 12,
    biceps: 9,
    triceps: 9,
    forearms: 5,
    core: 8,
    glutes: 11,
    quads: 13,
    hamstrings: 11,
    calves: 8,
  };

  const pplTwiceBase: Record<MuscleGroup, number> = {
    chest: 16,
    back: 16,
    shoulders: 14,
    biceps: 10,
    triceps: 10,
    forearms: 6,
    core: 8,
    glutes: 12,
    quads: 14,
    hamstrings: 12,
    calves: 10,
  };

  const allComparisons: SplitComparisonItem[] = [
    {
      id: "full_body",
      name: "Full Body",
      daysPerWeek: effectiveDays <= 3 ? effectiveDays : 3,
      recommended: recommendedSplitId === "full_body",
      suitable: effectiveDays <= 4,
      reason:
        effectiveDays <= 2
          ? "Best fit for 1–2 days/week."
          : effectiveDays === 3
          ? "Ideal for beginners and high-frequency strength/hypertrophy."
          : "Viable 3-day alternative if you prefer more rest days.",
      pros: [
        "Hits every muscle 2–3x/week for strong motor learning",
        "Flexible if you miss a day—no muscle falls behind",
        "Lower soreness per session",
      ],
      cons: [
        "Sessions can run long if trying to isolate every small muscle",
        "Less total volume per muscle in a single workout",
      ],
      weeklySetsPerMuscle: buildWeeklySets(
        fullBodyBase,
        input.priorityMuscles,
        input.experience,
        input.goal,
        recoveryFactor
      ),
      frequencyPerMuscle: `${effectiveDays <= 2 ? effectiveDays : 3}x / week`,
      citations: [RESEARCH_GUIDELINES[0].source, RESEARCH_GUIDELINES[1].source],
    },
    {
      id: "push_pull_legs",
      name: "Push / Pull / Legs (3-Day)",
      daysPerWeek: 3,
      recommended: recommendedSplitId === "push_pull_legs",
      suitable: effectiveDays === 3 && input.experience !== "beginner",
      reason:
        input.experience === "beginner"
          ? "Available as an option, though Full Body is preferred for beginners at 3 days."
          : "Clean 3-day alternative for intermediate/advanced lifters who prefer focused muscle days.",
      pros: [
        "Clear separation of pushing, pulling, and lower-body patterns",
        "Shorter, focused sessions (45–60 min)",
      ],
      cons: [
        "Each muscle is trained only 1x/week at 3 days",
        "Missing a session leaves a 14-day gap for that group",
      ],
      weeklySetsPerMuscle: buildWeeklySets(
        pplSingleBase,
        input.priorityMuscles,
        input.experience,
        input.goal,
        recoveryFactor
      ),
      frequencyPerMuscle: "1x / week",
      citations: [RESEARCH_GUIDELINES[2].source],
    },
    {
      id: "upper_lower",
      name: "Upper / Lower (2x each)",
      daysPerWeek: 4,
      recommended: recommendedSplitId === "upper_lower",
      suitable: effectiveDays >= 4,
      reason:
        effectiveDays === 4
          ? "Optimal 4-day balance of 2x/week frequency and 3 recovery days."
          : "Great recovery-friendly option even if you initially picked more days.",
      pros: [
        "Trains every muscle 2x/week (optimal hypertrophy frequency)",
        "Leaves 3 full rest/cardio days per week",
        "Works well for both strength and hypertrophy",
      ],
      cons: [
        "Upper days include chest, back, shoulders, and arms together",
      ],
      weeklySetsPerMuscle: buildWeeklySets(
        upperLowerBase,
        input.priorityMuscles,
        input.experience,
        input.goal,
        recoveryFactor
      ),
      frequencyPerMuscle: "2x / week",
      citations: [RESEARCH_GUIDELINES[1].source, RESEARCH_GUIDELINES[2].source],
    },
    {
      id: "upper_lower_ppl",
      name: "Upper / Lower + Push / Pull / Legs",
      daysPerWeek: 5,
      recommended: recommendedSplitId === "upper_lower_ppl",
      suitable: effectiveDays >= 5,
      reason:
        "Ideal 5-day hybrid combining 2x/week frequency with dedicated focus.",
      pros: [
        "Hits every muscle ~2x/week without needing 6 gym days",
        "Extra room for priority muscle isolation",
        "Includes 2 rest days per week",
      ],
      cons: [
        "Requires 5 consistent days/week for balanced rotation",
      ],
      weeklySetsPerMuscle: buildWeeklySets(
        ulPplBase,
        input.priorityMuscles,
        input.experience,
        input.goal,
        recoveryFactor
      ),
      frequencyPerMuscle: "2x / week",
      citations: [RESEARCH_GUIDELINES[2].source],
    },
    {
      id: "ppl_twice",
      name: "Push / Pull / Legs (2x each)",
      daysPerWeek: 6,
      recommended: recommendedSplitId === "ppl_twice",
      suitable: effectiveDays >= 6 && input.experience !== "beginner",
      reason:
        input.experience === "beginner"
          ? "Not recommended for beginners due to high weekly volume and recovery demand."
          : "High-volume 6-day split for intermediate and advanced lifters.",
      pros: [
        "Trains every muscle 2x/week with dedicated movement days",
        "Shorter individual sessions if time-constrained",
      ],
      cons: [
        "Demands high sleep, nutrition, and recovery consistency",
        "Only 1 rest day per week",
      ],
      weeklySetsPerMuscle: buildWeeklySets(
        pplTwiceBase,
        input.priorityMuscles,
        input.experience,
        input.goal,
        recoveryFactor
      ),
      frequencyPerMuscle: "2x / week",
      citations: [RESEARCH_GUIDELINES[1].source, RESEARCH_GUIDELINES[2].source],
    },
  ];

  return {
    requestedDays,
    effectiveDays,
    sevenDayWarning,
    recommendedSplitId,
    summaryReason,
    comparisons: allComparisons,
    guidelines: RESEARCH_GUIDELINES,
  };
}
