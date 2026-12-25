import { describe, expect, it } from "vitest";
import { WARM_UP_DRILLS, type WarmUpSplitType } from "../warmUpDrills";
import {
  extractInjuryTags,
  generateRampUpSets,
  generateSessionWarmUp,
  isDrillSafeForInjuries,
  selectFirstLoadedCompound,
} from "../warmUpGenerator";
import { GYM_PRESETS, createGymFromPreset } from "@/lib/equipment/presets";
import { DEFAULT_LB_CONSTRAINTS } from "@/lib/equipment/types";
import type { ExerciseItem } from "@/types/fitness";

const makeEx = (overrides: Partial<ExerciseItem>): ExerciseItem => ({
  id: "e_" + Math.random().toString(36).slice(2, 6),
  name: "Barbell Back Squat",
  primaryMuscle: "quads",
  secondaryMuscles: ["glutes"],
  equipment: ["full_gym"],
  equipmentRaw: "barbell",
  sets: 3,
  reps: "5-6",
  restSeconds: 120,
  formCues: [],
  commonMistakes: [],
  contraindicatedInjuries: [],
  source: "test",
  ...overrides,
});

describe("Warm-up drills library", () => {
  it("has at least 40 curated drills with unique IDs, tags, and own-wording steps", () => {
    expect(WARM_UP_DRILLS.length).toBeGreaterThanOrEqual(40);
    const ids = new Set<string>();
    for (const d of WARM_UP_DRILLS) {
      expect(ids.has(d.id)).toBe(false);
      ids.add(d.id);
      expect(d.joints.length).toBeGreaterThan(0);
      expect(d.muscles.length).toBeGreaterThan(0);
      expect(d.steps.length).toBeGreaterThan(0);
      expect(d.splitTags.length).toBeGreaterThan(0);
    }
  });
});

describe("Warm-up coverage across all splits, cardio availability & presets", () => {
  const splits: WarmUpSplitType[] = [
    "push",
    "pull",
    "legs",
    "upper",
    "lower",
    "full_body",
    "custom",
  ];

  it("produces a valid 5–10 min warm-up for every split × preset", () => {
    for (const preset of GYM_PRESETS) {
      const gym = createGymFromPreset(preset.id);
      for (const split of splits) {
        const plan = generateSessionWarmUp({
          session: {
            name: split,
            focusMuscles:
              split === "legs" || split === "lower"
                ? ["quads", "hamstrings", "glutes"]
                : split === "pull"
                ? ["back", "biceps"]
                : ["chest", "shoulders", "triceps"],
            exercises: [makeEx({ name: "Barbell Bench Press", primaryMuscle: "chest" })],
          },
          gym,
          experience: "intermediate",
          forceSplitType: split,
        });
        expect(plan.estimatedMinutes).toBeGreaterThanOrEqual(5);
        expect(plan.estimatedMinutes).toBeLessThanOrEqual(10);
        expect(plan.general.length).toBeGreaterThanOrEqual(1);
        expect(plan.mobility.length).toBeGreaterThanOrEqual(2);
        expect(plan.safetyNote.toLowerCase()).toContain("pain? stop and skip");
      }
    }
  });

  it("falls back to bodyweight general warm-up when no cardio equipment exists", () => {
    const bwGym = createGymFromPreset("home_bodyweight");
    const plan = generateSessionWarmUp({
      session: { name: "Push", focusMuscles: ["chest"], exercises: [] },
      gym: bwGym,
      experience: "beginner",
    });
    expect(plan.general.every((d) => d.equipmentNeeded.length === 0)).toBe(true);
  });
});

describe("Injury exclusions", () => {
  const injuryCases = [
    "shoulder",
    "knee",
    "lower back",
    "wrist",
    "elbow",
    "ankle",
    "hip",
    "neck",
    "sharp wrist pain from typing",
  ];

  it("removes contraindicated drills for each injury selection and free-text injury", () => {
    const gym = createGymFromPreset("full_commercial");
    for (const inj of injuryCases) {
      const tags = extractInjuryTags([inj]);
      const plan = generateSessionWarmUp({
        session: { name: "Full Body", focusMuscles: ["chest", "back", "quads"], exercises: [] },
        gym,
        experience: "intermediate",
        injuries: [inj],
      });
      for (const d of [...plan.general, ...plan.mobility]) {
        expect(isDrillSafeForInjuries(d, tags)).toBe(true);
      }
      expect(plan.safetyNote.toLowerCase()).toContain("pain? stop and skip");
    }
  });
});

describe("Ramp-up set rules & edge cases", () => {
  it("skips bodyweight and isolation starters to pick first loaded compound", () => {
    const exercises = [
      makeEx({ name: "Push-Up", equipment: ["bodyweight"], equipmentRaw: "body weight" }),
      makeEx({ name: "Dumbbell Lateral Raise", equipment: ["dumbbells_only"], equipmentRaw: "dumbbell" }),
      makeEx({ name: "Barbell Bench Press", equipment: ["full_gym"], equipmentRaw: "barbell" }),
    ];
    const picked = selectFirstLoadedCompound(exercises);
    expect(picked?.name).toBe("Barbell Bench Press");
  });

  it("never exceeds working weight and never drops below empty bar", () => {
    const ex = makeEx({ name: "Barbell Back Squat", equipmentRaw: "barbell" });
    const res = generateRampUpSets({
      exercise: ex,
      experience: "intermediate",
      lastLiftLog: { id: "l1", date: "2026-12-01", exerciseName: ex.name, weightKg: 80, reps: 5, sets: 3 },
    });
    expect(res.hasEstimate).toBe(false);
    expect(res.sets.length).toBeGreaterThanOrEqual(2);
    for (const s of res.sets) {
      expect(s.targetWeightKg).toBeGreaterThanOrEqual(20);
      expect(s.targetWeightKg).toBeLessThanOrEqual(80);
    }
  });

  it("gives beginner with no history empty bar + light set marked as estimate", () => {
    const ex = makeEx({ name: "Barbell Bench Press", equipmentRaw: "barbell", weightKg: 40 });
    const res = generateRampUpSets({
      exercise: ex,
      experience: "beginner",
      lastLiftLog: null,
    });
    expect(res.hasEstimate).toBe(true);
    expect(res.sets[0].isBarOnly).toBe(true);
    expect(res.sets[0].isEstimate).toBe(true);
  });

  it("drops duplicate sets that collide after rounding", () => {
    const ex = makeEx({ name: "Barbell Overhead Press", equipmentRaw: "barbell" });
    const res = generateRampUpSets({
      exercise: ex,
      experience: "intermediate",
      lastLiftLog: { id: "l2", date: "2026-12-01", exerciseName: ex.name, weightKg: 25, reps: 5, sets: 3 },
    });
    const weights = res.sets.map((s) => s.displayWeight);
    expect(new Set(weights).size).toBe(weights.length);
  });

  it("gives machines 1–2 light sets and respects lb gym constraints", () => {
    const ex = makeEx({
      name: "Leg Press Machine",
      equipment: ["full_gym"],
      equipmentRaw: "sled machine",
    });
    const res = generateRampUpSets({
      exercise: ex,
      experience: "intermediate",
      lastLiftLog: { id: "l3", date: "2026-12-01", exerciseName: ex.name, weightKg: 100, reps: 10, sets: 3 },
      constraints: DEFAULT_LB_CONSTRAINTS,
    });
    expect(res.isMachine).toBe(true);
    expect(res.sets.length).toBeLessThanOrEqual(2);
    expect(res.sets.every((s) => s.displayWeight.endsWith("lb"))).toBe(true);
  });
});
