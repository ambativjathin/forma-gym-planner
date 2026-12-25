import { test, expect } from "@playwright/test";

test.describe("Equipment setup & Warm-ups", () => {
  test("legal sources page displays equipment catalogue count and credits", async ({ page }) => {
    await page.goto("/legal/sources");
    await expect(page.getByText("Equipment Catalogue Sources")).toBeVisible();
    await expect(page.getByText(/212 items/)).toBeVisible();
  });

  test("onboarding shows Your gym presets, lazy picker, pec deck search, and custom item form", async ({
    page,
  }) => {
    await page.goto("/start");
    await expect(page.getByText("Full commercial gym")).toBeVisible();
    await expect(page.getByText("Home with dumbbells")).toBeVisible();

    // Select a preset
    await page.getByRole("button", { name: /Home with dumbbells/i }).click();

    // Open Customize my gym expander (lazy-loads /data/equipment.json)
    await page.getByRole("button", { name: /Customize my gym/i }).click();
    const searchInput = page.getByLabel("Search equipment");
    await expect(searchInput).toBeVisible();
    await searchInput.fill("pec deck");
    await expect(page.getByText("Pec Deck / Butterfly Machine")).toBeVisible();

    // Add custom equipment
    await page.getByRole("button", { name: /Add custom equipment/i }).click();
    await page.getByPlaceholder(/Vertical Leg Press/i).fill("Test Hip Machine");
    await page.getByRole("button", { name: "Add equipment" }).click();
    await expect(page.getByText("Test Hip Machine")).toBeVisible();
    await expect(page.getByText("no exercises matched")).toBeVisible();
  });

  test("settings lets user add a gym and switch between gyms", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("My Gyms & Equipment")).toBeVisible();

    await page.getByRole("button", { name: /Add gym/i }).click();
    await page.getByPlaceholder(/College gym/i).fill("College gym");
    await page.getByRole("button", { name: "Save gym" }).click();

    await expect(page.getByRole("button", { name: /College gym/i })).toBeVisible();
  });

  test("live workout displays warm-up block with Done, Skip, and Skip whole warm-up", async ({
    page,
  }) => {
    // Seed a minimal local profile & session so /workouts/live renders active workout immediately
    await page.goto("/");
    await page.evaluate(() => {
      const scope = "guest";
      const prefix = "forma_v1";
      const now = new Date().toISOString();
      localStorage.setItem(
        `${prefix}:${scope}:profile`,
        JSON.stringify({
          id: scope,
          age: 25,
          sex: "male",
          heightCm: 175,
          weightKg: 72,
          activityLevel: "moderately_active",
          isPregnantOrNursing: false,
          goal: "muscle_gain",
          experience: "intermediate",
          equipment: "full_gym",
          trainingDaysPerWeek: 3,
          preferredDays: ["mon", "wed", "fri"],
          minutesPerSession: 45,
          priorityMuscles: ["chest"],
          injuries: [],
          medicalConditions: [],
          dietType: "vegetarian",
          allergies: [],
          dislikedFoods: [],
          cuisines: ["north_indian"],
          budget: "moderate",
          onboardingCompleted: true,
          updatedAt: now,
        })
      );
      localStorage.setItem(
        `${prefix}:${scope}:sessions`,
        JSON.stringify([
          {
            id: "sess_test_push",
            name: "Push Day",
            focusMuscles: ["chest", "shoulders", "triceps"],
            warmUp: [],
            exercises: [
              {
                id: "ex_bp",
                name: "Barbell Bench Press",
                primaryMuscle: "chest",
                secondaryMuscles: ["triceps", "shoulders"],
                equipment: ["full_gym"],
                equipmentRaw: "barbell",
                sets: 3,
                reps: "8-10",
                restSeconds: 90,
                weightKg: 60,
                formCues: ["Pinch shoulder blades back."],
                commonMistakes: [],
                contraindicatedInjuries: [],
                source: "test",
              },
            ],
            coolDown: [],
            progressiveOverloadNote: "",
            estimatedMinutes: 45,
            isCustom: false,
            createdAt: now,
            updatedAt: now,
          },
        ])
      );
    });

    await page.goto("/workouts/live?sessionId=sess_test_push");
    await expect(page.getByText(/Warm-up · ~\d+ min/)).toBeVisible();
    await expect(page.getByText(/Pain\? Stop and skip/i)).toBeVisible();
    await expect(page.getByText(/Ramp-up sets · Barbell Bench Press/i)).toBeVisible();

    // Mark first warm-up drill done
    await page.getByRole("button", { name: "Done" }).first().click();
    await expect(page.getByText(/1\/\d+ done/)).toBeVisible();

    // Skip whole warm-up and restore
    await page.getByRole("button", { name: /Skip whole warm-up/i }).click();
    await expect(page.getByText("Skipped", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Restore warm-up/i }).click();
    await expect(page.getByText(/Pain\? Stop and skip/i)).toBeVisible();
  });
});
