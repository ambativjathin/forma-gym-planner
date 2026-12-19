import { test, expect } from "@playwright/test";

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

test.describe("Forma Landing Page (Part 2)", () => {
  test("empty storage: shows landing page, slim header, single sign-in, and routes Build my plan to /start", async ({
    page,
  }) => {
    await page.goto(BASE);
    await expect(
      page.getByRole("heading", { level: 1, name: "Training and meals that fit your week." })
    ).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    // Single sign-in control in the DOM
    await expect(page.getByRole("button", { name: /sign in/i })).toHaveCount(1);
    // Full app nav and mobile bottom nav must not be rendered for new visitors
    await expect(page.getByRole("navigation", { name: "Primary navigation" })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toHaveCount(0);

    // Build my plan goes to /start without sign-in
    await page.getByRole("link", { name: "Build my plan" }).first().click();
    await expect(page).toHaveURL(/\/start$/);
  });

  test("back button from /start returns to landing page", async ({ page }) => {
    await page.goto(BASE);
    await page.getByRole("link", { name: "Build my plan" }).first().click();
    await expect(page).toHaveURL(/\/start$/);
    await page.goBack();
    await expect(page).toHaveURL(`${BASE}/`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Training and meals that fit your week." })
    ).toBeVisible();
  });

  test("half-finished onboarding: shows Continue your plan", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "forma_gym_v1:guest:onboarding_draft",
        JSON.stringify({ step: 2, updatedAt: new Date().toISOString() })
      );
    });
    await page.goto(BASE);
    await expect(page.getByRole("link", { name: "Continue your plan" }).first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary navigation" })).toHaveCount(0);
  });

  test("saved profile: hides landing page and renders Today dashboard with full nav", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "forma_gym_v1:guest:profile",
        JSON.stringify({
          id: "guest",
          name: "Test User",
          age: 28,
          heightCm: 175,
          weightKg: 72,
          activityLevel: "moderately_active",
          goal: "general_fitness",
          experience: "beginner",
          trainingDaysPerWeek: 3,
          preferredDays: ["mon", "wed", "fri"],
          minutesPerSession: 45,
          equipment: ["dumbbell"],
          priorityMuscles: [],
          injuries: [],
          medicalConditions: [],
          dietType: "vegetarian",
          allergies: [],
          dislikedFoods: [],
          cuisines: ["north_indian"],
          budget: "moderate",
          onboardingCompleted: true,
          updatedAt: new Date().toISOString(),
        })
      );
    });
    await page.goto(BASE);
    await expect(page.locator(".forma-landing-shell")).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeAttached();
  });

  test.describe("JavaScript disabled", () => {
    test.use({ javaScriptEnabled: false });

    test("renders full landing content, hero, and noscript notice", async ({ page }) => {
      await page.goto(BASE);
      await expect(
        page.getByRole("heading", { level: 1, name: "Training and meals that fit your week." })
      ).toBeVisible();
      await expect(page.getByText(/Enable JavaScript to build your plan/i)).toBeVisible();
      await expect(page.getByRole("link", { name: "View a sample plan" })).toBeVisible();
    });
  });
});
