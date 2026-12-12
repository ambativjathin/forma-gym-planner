import { describe, expect, it } from "vitest";
import {
  deriveExerciseDifficulty,
  isAllowedForExperience,
} from "../difficultyRules";
import {
  normalizeEquipmentGroup,
  normalizeMuscleTerm,
  stripGenderVariant,
} from "../exerciseNormalization";
import {
  DATASET_EXERCISES,
  filterDatasetExercises,
} from "../exerciseLibrary";
import { pickExercisesForMuscles } from "../planGenerator";

describe("difficultyRules, normalization, and beginner safety", () => {
  it("classifies hard movements as advanced and never defaults unknowns to beginner", () => {
    expect(deriveExerciseDifficulty("Archer Pull Up", "body weight")).toBe("advanced");
    expect(deriveExerciseDifficulty("Archer Push Up", "body weight")).toBe("advanced");
    expect(deriveExerciseDifficulty("Hanging Arm Slingers", "body weight")).toBe("advanced");
    expect(deriveExerciseDifficulty("Mystery Unusual Move", "medicine ball")).toBe("unrated");
  });

  it("never gives beginners advanced or unrated exercises in planGenerator", () => {
    const picked = pickExercisesForMuscles(
      ["chest", "back", "quads", "core"],
      {
        equipment: "full_gym",
        injuries: [],
        goal: "general_fitness",
        experience: "beginner",
        weightKg: 70,
        minutesPerSession: 60,
      },
      8
    );
    expect(picked.length).toBeGreaterThan(0);
    for (const ex of picked) {
      const diff = deriveExerciseDifficulty(ex.name, ex.equipment[0] ?? "full_gym");
      expect(isAllowedForExperience(diff, "beginner")).toBe(true);
      expect(diff).not.toBe("advanced");
      expect(diff).not.toBe("unrated");
    }
  });

  it("normalizes equipment groups, muscle vocabulary, and male/female variants", () => {
    expect(normalizeEquipmentGroup("body weight")).toBe("Bodyweight");
    expect(normalizeEquipmentGroup("dumbbell")).toBe("Dumbbell");
    expect(normalizeEquipmentGroup("smith machine")).toBe("Machine");
    expect(normalizeEquipmentGroup("medicine ball")).toBe("Other");

    expect(normalizeMuscleTerm("abs")).toBe("core");
    expect(normalizeMuscleTerm("lats")).toBe("back");
    expect(normalizeMuscleTerm("pectorals")).toBe("chest");
    expect(normalizeMuscleTerm("quadriceps")).toBe("quads");

    expect(stripGenderVariant("Pull-up (male)")).toBe("Pull-up");
  });

  it("filters and sorts the 1,316 deduplicated exercises cleanly", () => {
    expect(DATASET_EXERCISES.length).toBe(1316);
    const chestBodyweight = filterDatasetExercises(DATASET_EXERCISES, {
      muscle: "chest",
      equipment: "Bodyweight",
      sort: "az",
    });
    expect(chestBodyweight.length).toBeGreaterThan(0);
    expect(
      chestBodyweight.every(
        (e) => e.primaryMuscle === "chest" && e.equipmentGroup === "Bodyweight"
      )
    ).toBe(true);
  });
});
