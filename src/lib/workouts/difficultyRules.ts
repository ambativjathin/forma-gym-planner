import type { ExperienceLevel } from "@/types/fitness";

export type ExerciseDifficulty =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "unrated";

const ADVANCED_PATTERNS = [
  "archer",
  "planche",
  "front lever",
  "back lever",
  "human flag",
  "muscle-up",
  "muscle up",
  "handstand",
  "pistol",
  "dragon flag",
  "sissy squat",
  "nordic",
  "glute ham",
  "snatch",
  "clean",
  "jerk",
  "arm slinger",
  "hanging",
  "windshield wiper",
  "l-sit",
  "v-sit",
  "one arm",
  "one-arm",
  "single arm",
  "single-arm",
  "weighted",
  "plyo",
  "clap",
  "explosive",
  "ring ",
  "rings",
  "iron cross",
  "turkish get-up",
  "ab wheel",
  "rollout",
  "zercher",
  "jefferson",
  "overhead squat",
];

const INTERMEDIATE_PATTERNS = [
  "barbell",
  "kettlebell",
  "ez bar",
  "ez barbell",
  "olympic",
  "trap bar",
  "pull-up",
  "pull up",
  "chin-up",
  "chin up",
  "dip",
  "deadlift",
  "squat",
  "lunge",
  "bulgarian",
  "romanian",
  "overhead press",
  "military press",
  "cable",
  "smith machine",
  "leverage",
  "sled",
  "assisted",
  "decline",
  "incline",
  "push-up",
  "push up",
  "inverted row",
  "hip thrust",
  "bench press",
];

const BEGINNER_BODYWEIGHT_PATTERNS = [
  "wall ",
  "knee ",
  "kneeling",
  "incline push",
  "glute bridge",
  "bird dog",
  "dead bug",
  "plank",
  "crunch",
  "march",
  "step-up",
  "step up",
  "calf raise",
  "jumping jack",
  "stretch",
  "cat cow",
  "child",
  "seated ",
  "lying ",
];

const BEGINNER_ISOLATION_PATTERNS = [
  "curl",
  "pushdown",
  "extension",
  "raise",
  "fly",
  "pulldown",
  "row",
  "chest press",
  "shoulder press",
  "shrug",
  "kickback",
];

/**
 * Derives exercise difficulty using explicit, documented rules.
 * Never defaults unknown exercises to "beginner" — unknowns are labeled "unrated".
 */
export function deriveExerciseDifficulty(
  name: string,
  equipment: string
): ExerciseDifficulty {
  const n = name.toLowerCase().trim();
  const eq = equipment.toLowerCase().trim();

  if (ADVANCED_PATTERNS.some((p) => n.includes(p))) {
    return "advanced";
  }

  if (
    eq.includes("barbell") ||
    eq.includes("kettlebell") ||
    eq.includes("olympic") ||
    INTERMEDIATE_PATTERNS.some((p) => n.includes(p))
  ) {
    // Allow wall/knee/incline push-up or basic machine isolation to still be beginner if explicitly matched
    if (
      (n.includes("wall ") || n.includes("knee ") || n.includes("incline push")) &&
      !eq.includes("barbell")
    ) {
      return "beginner";
    }
    return "intermediate";
  }

  if (BEGINNER_BODYWEIGHT_PATTERNS.some((p) => n.includes(p))) {
    return "beginner";
  }

  const isBeginnerGear =
    eq === "body weight" ||
    eq === "bodyweight" ||
    eq === "dumbbell" ||
    eq === "band" ||
    eq === "resistance band" ||
    eq.includes("machine");

  if (isBeginnerGear && BEGINNER_ISOLATION_PATTERNS.some((p) => n.includes(p))) {
    return "beginner";
  }

  return "unrated";
}

export function isAllowedForExperience(
  difficulty: ExerciseDifficulty,
  experience: ExperienceLevel
): boolean {
  if (experience === "beginner") {
    return difficulty !== "advanced" && difficulty !== "unrated";
  }
  if (experience === "intermediate") {
    return difficulty !== "unrated";
  }
  return true;
}
