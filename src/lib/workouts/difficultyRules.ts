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
  "muscle up",
  "handstand",
  "pistol",
  "dragon flag",
  "sissy squat",
  "nordic",
  "glute ham",
  "inverse leg curl",
  "snatch",
  "clean",
  "jerk",
  "arm slinger",
  "hanging",
  "windshield wiper",
  "l sit",
  "v sit",
  "one arm",
  "single arm",
  "one leg",
  "single leg",
  "weighted",
  "plyo",
  "clap",
  "explosive",
  "depth jump",
  "ring ",
  "rings",
  "iron cross",
  "turkish get up",
  "ab wheel",
  "rollout",
  "zercher",
  "jefferson",
  "overhead squat",
  "suspended",
  "bosu",
  "stork stance",
  "side plank",
  "captains chair",
  "vertical leg raise",
];

const INTERMEDIATE_PATTERNS = [
  "barbell",
  "kettlebell",
  "ez bar",
  "ez barbell",
  "olympic",
  "trap bar",
  "pull up",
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
  "push up",
  "inverted row",
  "hip thrust",
  "bench press",
  "exercise ball",
  "stability ball",
  "upright row",
  "good morning",
];

const BEGINNER_ALLOWLIST_PATTERNS = [
  "wall push up",
  "knee push up",
  "incline push up",
  "glute bridge",
  "bird dog",
  "dead bug",
  "plank",
  "crunch",
  "march",
  "step up",
  "calf raise",
  "jumping jack",
  "stretch",
  "cat cow",
  "child",
  "seated biceps curl",
  "seated bicep curl",
  "standing biceps curl",
  "standing bicep curl",
  "hammer curl",
  "concentration curl",
  "wrist curl",
  "biceps curl",
  "bicep curl",
  "triceps kickback",
  "tricep kickback",
  "lateral raise",
  "front raise",
  "rear fly",
  "reverse fly",
  "chest press",
  "shoulder press",
  "lat pulldown",
  "seated row",
  "leg extension",
  "leg curl",
  "hip abduction",
  "hip adduction",
  "shrug",
  "bent over row",
];

/**
 * Derives exercise difficulty using explicit, documented rules with hyphen
 * normalisation and an inverted allowlist for beginner:
 * 1. Check ADVANCED_PATTERNS unconditionally before any exception.
 * 2. Only simple allowlisted patterns on basic gear earn "beginner".
 * 3. Compound/loaded movements default to "intermediate"; unknowns stay "unrated".
 */
export function deriveExerciseDifficulty(
  name: string,
  equipment: string
): ExerciseDifficulty {
  const n = name.toLowerCase().replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();
  const eq = equipment
    .toLowerCase()
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 1. Advanced ALWAYS wins before any exception
  if (ADVANCED_PATTERNS.some((p) => n.includes(p))) {
    return "advanced";
  }

  // 2. Simple bodyweight/wall/knee regressions that explicitly earn beginner
  const isBasicBeginnerGear =
    eq === "body weight" ||
    eq === "bodyweight" ||
    eq === "dumbbell" ||
    eq === "band" ||
    eq === "resistance band" ||
    eq === "leverage machine" ||
    eq === "machine";

  if (
    (n.includes("wall push up") ||
      n.includes("knee push up") ||
      n === "incline push up") &&
    !eq.includes("barbell")
  ) {
    return "beginner";
  }

  if (
    eq.includes("barbell") ||
    eq.includes("kettlebell") ||
    eq.includes("olympic") ||
    eq.includes("smith machine") ||
    INTERMEDIATE_PATTERNS.some((p) => n.includes(p))
  ) {
    return "intermediate";
  }

  // 3. Inverted allowlist: beginner must be explicitly earned
  if (
    isBasicBeginnerGear &&
    BEGINNER_ALLOWLIST_PATTERNS.some((p) => n.includes(p))
  ) {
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
