import type {
  EquipmentType,
  ExerciseItem,
  ExperienceLevel,
  FitnessGoal,
  MuscleGroup,
  SplitId,
  UserProfile,
  WorkoutSession,
} from "@/types/fitness";
import { EXERCISE_CATALOG, type CatalogExercise } from "./exerciseCatalog";
import {
  deriveExerciseDifficulty,
  isAllowedForExperience,
} from "./difficultyRules";

function isInjurySafe(exercise: CatalogExercise, injuries: string[]): boolean {
  if (!injuries.length) return true;
  const normalized = injuries.map((i) => i.toLowerCase());
  return !exercise.contraindicatedInjuries.some((contra) =>
    normalized.some((inj) => inj.includes(contra.toLowerCase()) || contra.toLowerCase().includes(inj))
  );
}

function isEquipmentCompatible(
  exercise: CatalogExercise,
  equipment: EquipmentType
): boolean {
  if (equipment === "full_gym") return true;
  return exercise.equipment.includes(equipment);
}

function getRepAndRestScheme(
  goal: FitnessGoal,
  experience: ExperienceLevel
): { sets: number; reps: string; restSeconds: number } {
  const baseSets = experience === "beginner" ? 3 : experience === "intermediate" ? 3 : 4;
  switch (goal) {
    case "strength":
      return { sets: baseSets, reps: "5–6", restSeconds: 150 };
    case "muscle_gain":
      return { sets: baseSets, reps: "8–12", restSeconds: 90 };
    case "fat_loss":
      return { sets: Math.max(2, baseSets - 0), reps: "10–15", restSeconds: 60 };
    case "general_fitness":
    default:
      return { sets: baseSets, reps: "8–12", restSeconds: 75 };
  }
}

export function toExerciseItem(
  cat: CatalogExercise,
  profile: Pick<UserProfile, "goal" | "experience" | "weightKg">
): ExerciseItem {
  const scheme = getRepAndRestScheme(profile.goal, profile.experience);
  const suggestedWeight =
    cat.bodyweightFactor && profile.weightKg
      ? Math.max(2, Math.round((profile.weightKg * cat.bodyweightFactor) / 2.5) * 2.5)
      : undefined;

  return {
    id: `${cat.id}_${Math.random().toString(36).slice(2, 7)}`,
    name: cat.name,
    primaryMuscle: cat.primaryMuscle,
    secondaryMuscles: cat.secondaryMuscles,
    equipment: cat.equipment,
    sets: scheme.sets,
    reps: scheme.reps,
    restSeconds: scheme.restSeconds,
    weightKg: suggestedWeight,
    formCues: cat.formCues,
    commonMistakes: cat.commonMistakes,
    contraindicatedInjuries: cat.contraindicatedInjuries,
    source: cat.source,
  };
}

export function pickExercisesForMuscles(
  muscles: MuscleGroup[],
  profile: Pick<
    UserProfile,
    "equipment" | "injuries" | "goal" | "experience" | "weightKg" | "minutesPerSession"
  >,
  maxExercises?: number
): ExerciseItem[] {
  const expBonus = profile.experience === "advanced" ? 1 : 0;
  const limit =
    maxExercises ??
    (profile.minutesPerSession <= 35
      ? 4 + expBonus
      : profile.minutesPerSession <= 50
      ? 5 + expBonus
      : profile.minutesPerSession <= 70
      ? 6 + expBonus
      : 7 + expBonus);

  const selected: ExerciseItem[] = [];
  const usedNames = new Set<string>();

  // Multi-pass selection so priority/focus muscles get 2 exercises when time allows
  for (let pass = 0; pass < 3 && selected.length < limit; pass++) {
    for (const muscle of muscles) {
      if (selected.length >= limit) break;
      const candidates = EXERCISE_CATALOG.filter(
        (ex) =>
          ex.primaryMuscle === muscle &&
          isEquipmentCompatible(ex, profile.equipment) &&
          isInjurySafe(ex, profile.injuries) &&
          isAllowedForExperience(
            deriveExerciseDifficulty(ex.name, ex.equipment[0] ?? "full_gym"),
            profile.experience
          ) &&
          !usedNames.has(ex.name)
      );

      const fallbackCandidates =
        candidates.length > 0
          ? candidates
          : EXERCISE_CATALOG.filter(
              (ex) =>
                ex.primaryMuscle === muscle &&
                isInjurySafe(ex, profile.injuries) &&
                isAllowedForExperience(
                  deriveExerciseDifficulty(ex.name, ex.equipment[0] ?? "full_gym"),
                  profile.experience
                ) &&
                !usedNames.has(ex.name)
            );

      if (fallbackCandidates.length > 0) {
        usedNames.add(fallbackCandidates[0].name);
        selected.push(toExerciseItem(fallbackCandidates[0], profile));
      }
    }
  }

  return selected;
}

export function buildTargetedWarmUp(muscles: MuscleGroup[]): string[] {
  const drills: string[] = ["4 min light incline walk or easy cycling (raise core temp)"];
  const hasUpperPush = muscles.some((m) => m === "chest" || m === "shoulders" || m === "triceps");
  const hasUpperPull = muscles.some((m) => m === "back" || m === "biceps" || m === "forearms");
  const hasLower = muscles.some(
    (m) => m === "quads" || m === "hamstrings" || m === "glutes" || m === "calves"
  );
  const hasCore = muscles.includes("core");

  if (hasUpperPush) {
    drills.push("Band Pull-Aparts or Scapular Wall Slides — 2×12 (shoulder capsule prep)");
    drills.push("Arm Circles & Thoracic Openers — 2×10 each direction");
  }
  if (hasUpperPull) {
    drills.push("Thoracic Cat-Cow & Open-Book Rotations — 2×8/side");
    drills.push("Scapular Hang / Band Face Pulls (light) — 2×12");
  }
  if (hasLower) {
    drills.push("World's Greatest Stretch (hip flexor + thoracic) — 2×5/side");
    drills.push("90/90 Hip Switches & Ankle Dorsiflexion Rocks — 2×8/side");
    drills.push("Bodyweight Glute Bridges — 2×12 (posterior chain activation)");
  }
  if (hasCore && !hasLower) {
    drills.push("Dead Bug (slow tempo) — 2×6/side (brace & rib-pelvis stack)");
  }

  drills.push("1–2 light ramp-up sets (~50% working weight) on your first compound lift");
  return drills;
}

export interface RestDayDrill {
  name: string;
  prescription: string;
  reason: string;
}

export function buildRestDayRecoveryExercises(
  injuries: string[],
  priorityMuscles: MuscleGroup[]
): RestDayDrill[] {
  const drills: RestDayDrill[] = [
    {
      name: "Zone 2 Brisk Walk or Easy Cycling",
      prescription: "20–30 min @ conversational pace (RPE 3–4)",
      reason: "Boosts circulation and clears soreness without adding joint fatigue.",
    },
  ];

  const lowerInj = injuries.map((i) => i.toLowerCase());
  if (lowerInj.some((i) => i.includes("back"))) {
    drills.push({
      name: "McGill Cat-Camel & Bird-Dog",
      prescription: "2×8 slow reps each",
      reason: "Recommended for Lower Back care: gentle spinal motion & core stability.",
    });
  }
  if (lowerInj.some((i) => i.includes("shoulder"))) {
    drills.push({
      name: "Pendulum Swings & Thoracic Extension",
      prescription: "2×30s/arm + 2×8 thoracic extensions",
      reason: "Recommended for Shoulder care: decompresses subacromial space.",
    });
  }
  if (lowerInj.some((i) => i.includes("knee") || i.includes("ankle"))) {
    drills.push({
      name: "Ankle Dorsiflexion Rocks & Gentle Quad/Hamstring Floss",
      prescription: "2×10/side",
      reason: "Recommended for Knee/Ankle care: maintains joint range without load.",
    });
  }
  if (lowerInj.some((i) => i.includes("wrist"))) {
    drills.push({
      name: "Wrist Flexor/Extensor Tendon Glides",
      prescription: "2×12 gentle reps",
      reason: "Recommended for Wrist care: relieves forearm/carpal tension.",
    });
  }

  if (
    priorityMuscles.some((m) => m === "quads" || m === "hamstrings" || m === "glutes")
  ) {
    drills.push({
      name: "90/90 Hip Mobility & Couch Stretch",
      prescription: "2×30s/side",
      reason: "Supports lower-body recovery for your priority leg muscles.",
    });
  }

  drills.push({
    name: "Diaphragmatic Nasal Breathing",
    prescription: "5 min (4s inhale / 6s exhale)",
    reason: "Down-regulates sympathetic nervous system tone for recovery.",
  });

  return drills;
}

export function getSwapAlternatives(
  currentExercise: ExerciseItem,
  profile: Pick<UserProfile, "equipment" | "injuries" | "goal" | "experience" | "weightKg">
): ExerciseItem[] {
  const matches = EXERCISE_CATALOG.filter(
    (ex) =>
      ex.primaryMuscle === currentExercise.primaryMuscle &&
      ex.name !== currentExercise.name &&
      isEquipmentCompatible(ex, profile.equipment) &&
      isInjurySafe(ex, profile.injuries)
  );

  if (matches.length > 0) {
    return matches.map((m) => toExerciseItem(m, profile));
  }

  return EXERCISE_CATALOG.filter(
    (ex) =>
      ex.primaryMuscle === currentExercise.primaryMuscle &&
      ex.name !== currentExercise.name &&
      isInjurySafe(ex, profile.injuries)
  ).map((m) => toExerciseItem(m, profile));
}

const SPLIT_TEMPLATES: Record<
  SplitId,
  { name: string; muscles: MuscleGroup[] }[]
> = {
  full_body: [
    {
      name: "Full Body A",
      muscles: ["quads", "chest", "back", "shoulders", "core"],
    },
    {
      name: "Full Body B",
      muscles: ["hamstrings", "back", "chest", "biceps", "calves"],
    },
    {
      name: "Full Body C",
      muscles: ["glutes", "shoulders", "triceps", "quads", "core"],
    },
  ],
  upper_lower: [
    {
      name: "Upper A (Strength & Press)",
      muscles: ["chest", "back", "shoulders", "biceps", "triceps"],
    },
    {
      name: "Lower A (Quad Focus)",
      muscles: ["quads", "hamstrings", "glutes", "calves", "core"],
    },
    {
      name: "Upper B (Back & Pull Focus)",
      muscles: ["back", "chest", "shoulders", "triceps", "forearms"],
    },
    {
      name: "Lower B (Hinge Focus)",
      muscles: ["hamstrings", "glutes", "quads", "calves", "core"],
    },
  ],
  push_pull_legs: [
    {
      name: "Push",
      muscles: ["chest", "shoulders", "triceps", "core"],
    },
    {
      name: "Pull",
      muscles: ["back", "biceps", "forearms", "shoulders"],
    },
    {
      name: "Legs",
      muscles: ["quads", "hamstrings", "glutes", "calves", "core"],
    },
  ],
  upper_lower_ppl: [
    {
      name: "Upper",
      muscles: ["chest", "back", "shoulders", "biceps", "triceps"],
    },
    {
      name: "Lower",
      muscles: ["quads", "hamstrings", "glutes", "calves", "core"],
    },
    {
      name: "Push",
      muscles: ["chest", "shoulders", "triceps", "core"],
    },
    {
      name: "Pull",
      muscles: ["back", "biceps", "forearms", "shoulders"],
    },
    {
      name: "Legs",
      muscles: ["quads", "hamstrings", "glutes", "calves"],
    },
  ],
  ppl_twice: [
    { name: "Push A", muscles: ["chest", "shoulders", "triceps", "core"] },
    { name: "Pull A", muscles: ["back", "biceps", "forearms"] },
    { name: "Legs A", muscles: ["quads", "hamstrings", "glutes", "calves"] },
    { name: "Push B", muscles: ["shoulders", "chest", "triceps", "core"] },
    { name: "Pull B", muscles: ["back", "biceps", "forearms"] },
    { name: "Legs B", muscles: ["hamstrings", "quads", "glutes", "calves"] },
  ],
};

export function generateSplitSessions(
  splitId: SplitId,
  profile: UserProfile
): WorkoutSession[] {
  const rawTemplates = SPLIT_TEMPLATES[splitId] ?? SPLIT_TEMPLATES.full_body;
  const templates =
    splitId === "full_body"
      ? rawTemplates.slice(
          0,
          Math.max(1, Math.min(3, Math.round(profile.trainingDaysPerWeek)))
        )
      : rawTemplates;
  const now = new Date().toISOString();

  return templates.map((tpl, idx) => {
    const prioritized = [...tpl.muscles].sort((a, b) => {
      const aPrio = profile.priorityMuscles.includes(a) ? -1 : 0;
      const bPrio = profile.priorityMuscles.includes(b) ? -1 : 0;
      return aPrio - bPrio;
    });

    const exercises = pickExercisesForMuscles(prioritized, profile);

    return {
      id: `session_${splitId}_${idx}_${Date.now().toString(36)}`,
      name: tpl.name,
      focusMuscles: prioritized,
      warmUp: buildTargetedWarmUp(prioritized),
      exercises,
      coolDown: [
        "3–5 min slow nasal breathing walk",
        "2x30s gentle static stretch for primary muscles trained",
      ],
      progressiveOverloadNote:
        profile.goal === "strength"
          ? "Add 2.5 kg when you complete all prescribed sets at the top of the rep range with 1–2 reps in reserve."
          : "Progress by adding 1–2 reps per set until you hit the top of the target range, then increase load by 2.5–5%.",
      estimatedMinutes: profile.minutesPerSession,
      isCustom: false,
      createdAt: now,
      updatedAt: now,
    };
  });
}
