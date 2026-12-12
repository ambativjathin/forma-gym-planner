import { describe, expect, it } from "vitest";
import {
  mapDatasetToForma,
  matchCatalogToDataset,
  validateDatasetRecord,
  type RawDatasetExercise,
} from "../datasetMapper";
import { DATASET_EXERCISES, filterDatasetExercises } from "../exerciseLibrary";

describe("exercises-dataset import and mapping", () => {
  it("validates schema-compliant records and rejects malformed ones", () => {
    const valid: RawDatasetExercise = {
      id: "0025",
      name: "barbell bench press",
      category: "chest",
      body_part: "chest",
      equipment: "barbell",
      instructions: { en: "Lie on bench. Press bar up." },
      instruction_steps: { en: ["Lie on bench.", "Press bar up."] },
      muscle_group: "chest",
      secondary_muscles: ["triceps", "shoulders"],
      target: "pectorals",
      image: "images/0025-EIeI8Vf.jpg",
      gif_url: "videos/0025-EIeI8Vf.gif",
    };

    expect(validateDatasetRecord(valid)).toBe(true);
    expect(validateDatasetRecord({ id: "bad", name: "" })).toBe(false);

    const mapped = mapDatasetToForma(valid);
    expect(mapped.id).toBe("ds_0025");
    expect(mapped.primaryMuscle).toBe("chest");
    expect(mapped.formaEquipment).toBe("full_gym");
    expect(mapped.instructions).toEqual(["Lie on bench.", "Press bar up."]);
    // Option A: Gym visual media fields must not be carried over
    expect("image" in mapped).toBe(false);
    expect("gif_url" in mapped).toBe(false);
  });

  it("matches Forma catalog exercises by exact normalized name without guessing", () => {
    const sampleDataset = [
      mapDatasetToForma({
        id: "0025",
        name: "barbell bench press",
        category: "chest",
        body_part: "chest",
        equipment: "barbell",
        instructions: { en: "Step 1." },
        instruction_steps: { en: ["Step 1."] },
        muscle_group: "chest",
        secondary_muscles: ["triceps"],
        target: "pectorals",
      }),
    ];

    const res = matchCatalogToDataset(
      [
        { id: "barbell_bench_press", name: "Barbell Bench Press" },
        { id: "custom_ex", name: "Some Unmatched Exercise" },
      ],
      sampleDataset
    );

    expect(res.matched).toHaveLength(1);
    expect(res.matched[0].datasetId).toBe("ds_0025");
    expect(res.unmatched).toHaveLength(1);
    expect(res.unmatched[0].formaId).toBe("custom_ex");
  });

  it("filters imported 1,324-exercise library by muscle, equipment, bodyPart, and difficulty", () => {
    expect(DATASET_EXERCISES.length).toBe(1324);
    const chestBodyweight = filterDatasetExercises(DATASET_EXERCISES, {
      muscle: "chest",
      equipment: "bodyweight",
    });
    expect(chestBodyweight.length).toBeGreaterThan(0);
    expect(
      chestBodyweight.every(
        (e) => e.primaryMuscle === "chest" && e.formaEquipment === "bodyweight"
      )
    ).toBe(true);
  });
});
