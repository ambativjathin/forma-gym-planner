"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckSquare,
  Clock,
  Database,
  RefreshCw,
  Repeat,
  Search,
  ShoppingBasket,
  Square,
  Utensils,
} from "lucide-react";
import { MEAL_RECIPES } from "@/lib/nutrition/recipes";
import type {
  DailyMealPlan,
  DayOfWeek,
  FoodLogEntry,
  MealOption,
  MealSlot,
  TrackerPreferences,
  UserProfile,
  WeeklyMealPlan,
} from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { loadFoodIndex } from "@/lib/nutrition/foodSearch";
import { calculateNutritionTargets } from "@/lib/nutrition/calculator";
import {
  buildGroceryList,
  buildWeeklyGroceryList,
  generateWeeklyMealPlan,
  getFilteredMealsForSlot,
} from "@/lib/nutrition/dietFilter";
import {
  buildBatchCookingPlan,
  groupGroceryListBySection,
} from "@/lib/nutrition/mealPrep";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useAuthScope } from "./AuthProvider";
import { DailyIntakeMeter, getTodayLocalIso } from "./DailyIntakeMeter";
import { FoodLoggerModal } from "./FoodLoggerModal";

const FALLBACK_PROFILE: UserProfile = {
  id: "guest",
  age: 26,
  sex: "male",
  heightCm: 175,
  weightKg: 72,
  activityLevel: "moderately_active",
  isPregnantOrNursing: false,
  goal: "muscle_gain",
  experience: "intermediate",
  equipment: "full_gym",
  trainingDaysPerWeek: 4,
  preferredDays: ["mon", "tue", "thu", "fri"],
  minutesPerSession: 60,
  priorityMuscles: ["chest", "back"],
  injuries: [],
  medicalConditions: [],
  dietType: "vegetarian",
  allergies: [],
  dislikedFoods: [],
  cuisines: ["north_indian", "south_indian"],
  budget: "moderate",
  onboardingCompleted: false,
  updatedAt: new Date().toISOString(),
};

interface CrossRefResponse {
  query: string;
  flag: "verified" | "conflicting" | "missing";
  flagReason: string;
  results: {
    source: string;
    matchedName: string | null;
    caloriesPer100g: number | null;
    proteinPer100g: number | null;
    carbsPer100g: number | null;
    fatPer100g: number | null;
    status: "verified" | "missing";
  }[];
}

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "mon", label: "Mon" },
  { value: "tue", label: "Tue" },
  { value: "wed", label: "Wed" },
  { value: "thu", label: "Thu" },
  { value: "fri", label: "Fri" },
  { value: "sat", label: "Sat" },
  { value: "sun", label: "Sun" },
];

function getTodayDayOfWeek(): DayOfWeek {
  const map: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  return map[new Date().getDay()] ?? "mon";
}

export function DietWorkspace() {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
  const { userScope } = useAuthScope();
  const rootRef = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<UserProfile>(FALLBACK_PROFILE);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyMealPlan | null>(null);
  const [weekNumber, setWeekNumber] = useState(1);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() =>
    getTodayDayOfWeek()
  );
  const [dietViewMode, setDietViewMode] = useState<"day" | "week">("day");
  const [groceryScope, setGroceryScope] = useState<"day" | "week">("week");
  const [scalePortions, setScalePortions] = useState(true);
  const [swapSlot, setSwapSlot] = useState<MealOption["slot"] | null>(null);
  const [openRecipeSlot, setOpenRecipeSlot] = useState<MealOption["slot"] | null>(
    null
  );
  const [checkedGroceries, setCheckedGroceries] = useState<string[]>([]);
  const hydrated = useHydrated();

  // Cross-reference lookup
  const [foodQuery, setFoodQuery] = useState("paneer");
  const [crossRef, setCrossRef] = useState<CrossRefResponse | null>(null);
  const [crossRefLoading, setCrossRefLoading] = useState(false);

  // Daily intake meter & food logger
  const searchParams = useSearchParams();
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayLocalIso());
  const [foodLogs, setFoodLogs] = useState<FoodLogEntry[]>([]);
  const [trackerPrefs, setTrackerPrefs] = useState<TrackerPreferences>({
    hideCalories: false,
    keepScannedPhotos: false,
  });
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [loggerTab, setLoggerTab] = useState<"photo" | "barcode" | "search">("photo");
  const [loggerMeal, setLoggerMeal] = useState<MealSlot>("lunch");
  const [editingLogEntry, setEditingLogEntry] = useState<FoodLogEntry | null>(null);

  useEffect(() => {
    const syncFoodState = () => {
      setFoodLogs(fitnessRepo.getFoodLogs(userScope));
      setTrackerPrefs(fitnessRepo.getTrackerPreferences(userScope));
    };
    const initTimer = setTimeout(syncFoodState, 0);

    // Warm the lazy food search index in memory + Cache API during idle time
    const w = typeof window !== "undefined" ? window : null;
    let idleId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;
    if (w && "requestIdleCallback" in w) {
      idleId = w.requestIdleCallback(() => void loadFoodIndex());
    } else {
      timerId = setTimeout(() => void loadFoodIndex(), 200);
    }

    const openListener = () => {
      setEditingLogEntry(null);
      setLoggerTab("photo");
      setLoggerOpen(true);
    };
    window.addEventListener("forma-open-food-logger", openListener);
    window.addEventListener("forma-cloud-synced", syncFoodState);
    window.addEventListener("forma-storage-updated", syncFoodState);
    return () => {
      clearTimeout(initTimer);
      if (idleId !== undefined && w && "cancelIdleCallback" in w) {
        w.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) clearTimeout(timerId);
      window.removeEventListener("forma-open-food-logger", openListener);
      window.removeEventListener("forma-cloud-synced", syncFoodState);
      window.removeEventListener("forma-storage-updated", syncFoodState);
    };
  }, [userScope]);

  useEffect(() => {
    if (searchParams.get("log") !== "1") return;
    const t = setTimeout(() => {
      setEditingLogEntry(null);
      setLoggerTab("photo");
      setLoggerOpen(true);
    }, 0);
    return () => clearTimeout(t);
  }, [searchParams]);

  const hasWorkoutToday = useMemo(() => {
    if (!hydrated) return false;
    const [y, m, d] = selectedDate.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const dayMap: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const dow = dayMap[dt.getDay()] ?? "mon";
    const activeSchedule = fitnessRepo
      .getSchedules(userScope)
      .find((s) => s.isActive);
    const plannerEntries = fitnessRepo.getPlannerEntries(userScope);
    const scheduledWorkout = activeSchedule?.days[dow]?.type === "workout";
    const plannerWorkout = plannerEntries.some(
      (e) => e.day === dow && e.kind === "workout"
    );
    return Boolean(scheduledWorkout || plannerWorkout);
  }, [hydrated, selectedDate, userScope]);

  useEffect(() => {
    const t = setTimeout(() => {
      const savedProfile = fitnessRepo.getProfile(userScope);
      if (!savedProfile?.onboardingCompleted) {
        setHasSavedProfile(false);
        return;
      }
      const activeProf = savedProfile;
      setProfile(activeProf);
      setHasSavedProfile(true);

      const savedWeekly = fitnessRepo.getWeeklyMealPlan(userScope);
      if (savedWeekly) {
        setWeeklyPlan(savedWeekly);
        setWeekNumber(savedWeekly.weekNumber);
      } else {
        const generated = generateWeeklyMealPlan(activeProf, 1);
        if (generated) {
          fitnessRepo.saveWeeklyMealPlan(userScope, generated);
        }
        setWeeklyPlan(generated);
        setWeekNumber(1);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [userScope]);

  const mealPlan = useMemo(
    () => (weeklyPlan ? weeklyPlan.days[selectedDay] : null),
    [weeklyPlan, selectedDay]
  );

  const targets = useMemo(() => calculateNutritionTargets(profile), [profile]);

  const portionMultiplier = useMemo(() => {
    if (!scalePortions || !mealPlan || mealPlan.totalCalories <= 0) return 1;
    return Number((targets.targetCalories / mealPlan.totalCalories).toFixed(2));
  }, [scalePortions, mealPlan, targets.targetCalories]);

  const groceries = useMemo(() => {
    if (!weeklyPlan) return [];
    if (groceryScope === "week") return buildWeeklyGroceryList(weeklyPlan);
    return mealPlan ? buildGroceryList(mealPlan) : [];
  }, [weeklyPlan, mealPlan, groceryScope]);

  const sectionedGroceries = useMemo(
    () => groupGroceryListBySection(groceries.map((item) => ({ item, count: 1 }))),
    [groceries]
  );

  const batchCookingSteps = useMemo(
    () => (weeklyPlan ? buildBatchCookingPlan(weeklyPlan) : []),
    [weeklyPlan]
  );

  useGSAP(
    () => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduced || !rootRef.current) return;

      rootRef.current.querySelectorAll<HTMLElement>("[data-animate-num]").forEach((el) => {
        const endVal = Number(el.dataset.animateNum || 0);
        const proxy = { val: 0 };
        gsap.to(proxy, {
          val: endVal,
          duration: 0.55,
          ease: "power2.out",
          onUpdate: () => {
            el.textContent = String(Math.round(proxy.val));
          },
        });
      });

      rootRef.current.querySelectorAll(".scroll-reveal").forEach((el) => {
        gsap.from(el, {
          y: 12,
          duration: 0.35,
          ease: "power2.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
        });
      });
    },
    { scope: rootRef, dependencies: [hydrated, targets.targetCalories] }
  );

  const handleSwitchWeek = (nextWeek: number) => {
    const clamped = Math.max(1, nextWeek);
    setWeekNumber(clamped);
    const generated = generateWeeklyMealPlan(profile, clamped);
    if (generated) {
      fitnessRepo.saveWeeklyMealPlan(userScope, generated);
    }
    setWeeklyPlan(generated);
  };

  const handleRegeneratePlan = () => {
    const generated = generateWeeklyMealPlan(profile, weekNumber);
    if (generated) {
      fitnessRepo.saveWeeklyMealPlan(userScope, generated);
    }
    setWeeklyPlan(generated);
  };

  const handleSwapMeal = (slot: MealOption["slot"], replacement: MealOption) => {
    if (!weeklyPlan || !mealPlan) return;
    const nextMeals = { ...mealPlan.meals, [slot]: replacement };
    const all = Object.values(nextMeals);
    const updatedDay: DailyMealPlan = {
      ...mealPlan,
      meals: nextMeals,
      totalCalories: all.reduce((s, m) => s + m.nutrition.calories, 0),
      totalProteinG: all.reduce((s, m) => s + m.nutrition.proteinG, 0),
      totalCarbsG: all.reduce((s, m) => s + m.nutrition.carbsG, 0),
      totalFatG: all.reduce((s, m) => s + m.nutrition.fatG, 0),
    };
    const updatedWeekly: WeeklyMealPlan = {
      ...weeklyPlan,
      days: { ...weeklyPlan.days, [selectedDay]: updatedDay },
      updatedAt: new Date().toISOString(),
    };
    setWeeklyPlan(updatedWeekly);
    fitnessRepo.saveWeeklyMealPlan(userScope, updatedWeekly);
    setSwapSlot(null);
  };

  const handleLookupFood = async () => {
    if (!foodQuery.trim()) return;
    setCrossRefLoading(true);
    try {
      const res = await fetch(
        `/api/nutrition?q=${encodeURIComponent(foodQuery.trim())}`
      );
      const data = (await res.json()) as CrossRefResponse;
      setCrossRef(data);
    } catch {
      setCrossRef(null);
    } finally {
      setCrossRefLoading(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="space-y-6">
        <header className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
            Diet &amp; Food Intake Tracker
          </h1>
          <p className="text-sm text-[#9296A1]">
            Search sourced Indian and global foods, scan barcodes, and track daily
            calories, macros and micronutrients.
          </p>
        </header>
        <div className="rounded-lg border border-[#252830] bg-[#15171B] p-4">
          <input
            type="search"
            readOnly
            aria-label="Search foods"
            placeholder="Search Indian dishes, USDA ingredients or packaged foods..."
            className="w-full rounded-md border border-[#252830] bg-[#0B0C0E] px-3.5 py-2.5 text-sm text-[#EDEDEF] placeholder:text-[#8A8E9B]"
          />
        </div>
        <div className="rounded-lg border border-[#252830] bg-[#15171B] p-6 space-y-3 max-w-xl">
          <h2 className="text-base font-semibold text-[#EDEDEF]">
            Enter your details to calculate nutrition targets
          </h2>
          <p className="text-sm text-[#9296A1]">
            Forma never estimates calories or meals from default age, height or
            weight. Complete your profile to see targets, recipes and
            diet-filtered meals.
          </p>
        </div>
      </div>
    );
  }

  if (!hasSavedProfile) {
    return (
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4 max-w-xl mx-auto my-8">
        <h1 className="font-display text-2xl font-semibold">
          Enter your details to calculate nutrition targets
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Forma never estimates calories or meals from default age, height, or
          weight. Complete your profile to see safe calorie targets, recipes,
          and diet-filtered meals.
        </p>
        <Link
          href="/start"
          className="inline-flex items-center rounded-md bg-[var(--terracotta)] hover:bg-[var(--terracotta-hover)] text-[#0B0C0E] px-5 py-2.5 text-sm font-semibold transition-colors"
        >
          Build my plan
        </Link>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-10">
      {/* Header */}
      <section className="border-b-[3px] border-[var(--border)] pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider bg-[var(--olive)] text-[#141414] rounded-[2px]">
            Nutrition &amp; Cultural Filtering
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Diet &amp; Macro Planner
          </h1>
          <p className="text-sm text-[var(--muted)]">
            <strong className="text-[var(--ink)] capitalize">
              {profile.dietType.replace("_", "-")}
            </strong>{" "}
            meal plan
            {profile.allergies.length > 0
              ? ` · Excluding allergens: ${profile.allergies.join(", ")}`
              : ""}
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingLogEntry(null);
              setLoggerTab("photo");
              setLoggerOpen(true);
            }}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            Scan / Log Food
          </button>
          <button
            type="button"
            onClick={handleRegeneratePlan}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--mustard)] text-[#141414] px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Meals from Profile
          </button>
        </div>
      </section>

      <DailyIntakeMeter
        userScope={userScope}
        profile={profile}
        baseTargets={{
          calories: targets.targetCalories,
          proteinG: targets.proteinG,
          carbsG: targets.carbsG,
          fatG: targets.fatG,
        }}
        hasWorkoutToday={hasWorkoutToday}
        selectedDate={selectedDate}
        onChangeDate={setSelectedDate}
        foodLogs={foodLogs}
        trackerPrefs={trackerPrefs}
        onUpdatePrefs={(next) => {
          setTrackerPrefs(next);
          fitnessRepo.saveTrackerPreferences(userScope, next);
        }}
        onDeleteEntry={(entryId) => {
          const next = foodLogs.filter((l) => l.id !== entryId);
          setFoodLogs(next);
          fitnessRepo.saveFoodLogs(userScope, next);
        }}
        onEditEntry={(entry) => {
          setEditingLogEntry(entry);
          setLoggerOpen(true);
        }}
        onOpenLogger={(t = "search", meal = "lunch") => {
          setEditingLogEntry(null);
          setLoggerTab(t);
          setLoggerMeal(meal);
          setLoggerOpen(true);
        }}
        onQuickLogFood={(entry) => {
          setFoodLogs((prev) => [entry, ...prev]);
        }}
        onClearAllData={() => {
          fitnessRepo.clearAll(userScope);
          setFoodLogs([]);
          setTrackerPrefs({ hideCalories: false, keepScannedPhotos: false });
          setHasSavedProfile(false);
        }}
      />

      {/* Safety Guardrail Notice */}
      {targets.deficitBlocked && (
        <div className="nb-card bg-[var(--terracotta)] text-[#141414] p-4 flex items-start gap-3 text-xs">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-sm">
              Safety Guardrail Active — Calorie Deficit Disabled
            </p>
            <p>{targets.professionalAdviceNotice}</p>
            <p className="font-mono font-bold">
              Trigger(s): {targets.safetyReasons.join(" · ")}
            </p>
          </div>
        </div>
      )}

      {/* Mifflin-St Jeor Targets */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold">
              Daily Energy & Macro Targets
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Resting Burn (BMR = calories burned at complete rest):{" "}
              <strong className="font-mono text-[var(--ink)]">
                {targets.bmr} kcal
              </strong>{" "}
              · Daily Burn (TDEE = resting burn + daily activity):{" "}
              <strong className="font-mono text-[var(--ink)]">
                {targets.tdee} kcal
              </strong>{" "}
              · BMI: <strong className="font-mono text-[var(--ink)]">{targets.bmi}</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="nb-card bg-[var(--terracotta)] text-[#141414] p-4">
            <p className="text-xs font-mono font-bold uppercase">Target Calories</p>
            <p className="font-mono text-2xl font-bold mt-1">
              <span data-animate-num={targets.targetCalories}>
                {targets.targetCalories}
              </span>{" "}
              <span className="text-xs font-normal">kcal</span>
            </p>
          </div>
          <div className="nb-card bg-[var(--mustard)] text-[#141414] p-4">
            <p className="text-xs font-mono font-bold uppercase">Protein</p>
            <p className="font-mono text-2xl font-bold mt-1">
              <span data-animate-num={targets.proteinG}>
                {targets.proteinG}
              </span>{" "}
              <span className="text-xs font-normal">g</span>
            </p>
          </div>
          <div className="nb-card bg-[var(--dusty-blue)] text-[#141414] p-4">
            <p className="text-xs font-mono font-bold uppercase">Carbohydrates</p>
            <p className="font-mono text-2xl font-bold mt-1">
              <span data-animate-num={targets.carbsG}>{targets.carbsG}</span>{" "}
              <span className="text-xs font-normal">g</span>
            </p>
          </div>
          <div className="nb-card bg-[var(--olive)] text-[#141414] p-4">
            <p className="text-xs font-mono font-bold uppercase">Fats</p>
            <p className="font-mono text-2xl font-bold mt-1">
              <span data-animate-num={targets.fatG}>{targets.fatG}</span>{" "}
              <span className="text-xs font-normal">g</span>
            </p>
          </div>
        </div>

        <div className="text-[11px] text-[var(--muted)] flex flex-wrap gap-x-4 gap-y-1 pt-1">
          {targets.sources.map((s) => (
            <span key={s.label}>
              <strong>{s.label}:</strong> {s.citation}
            </span>
          ))}
        </div>
      </section>

      {/* Weekly Diet Rotation & Daily Meal Plan */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <Utensils className="h-5 w-5 text-[var(--olive)]" />
              Weekly Meal Rotation (Week {weekNumber})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-[4px] border-[3px] border-[var(--border)] overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setDietViewMode("day")}
                  className={`px-3 py-1 font-bold cursor-pointer ${
                    dietViewMode === "day"
                      ? "bg-[var(--terracotta)] text-[#141414]"
                      : "bg-[var(--surface)]"
                  }`}
                >
                  Day View
                </button>
                <button
                  type="button"
                  onClick={() => setDietViewMode("week")}
                  className={`px-3 py-1 font-bold border-l-[3px] border-[var(--border)] cursor-pointer ${
                    dietViewMode === "week"
                      ? "bg-[var(--terracotta)] text-[#141414]"
                      : "bg-[var(--surface)]"
                  }`}
                >
                  7-Day Overview
                </button>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={scalePortions}
                  onChange={(e) => setScalePortions(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--terracotta)]"
                />
                <span>Scale ({portionMultiplier}×)</span>
              </label>
            </div>
          </div>

          {/* Week Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--surface-alt)] rounded-[4px] p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-[var(--muted)] mr-1">
                Weekly Menu:
              </span>
              {[1, 2, 3, 4].map((wk) => (
                <button
                  key={wk}
                  type="button"
                  onClick={() => handleSwitchWeek(wk)}
                  className={`nb-btn px-2.5 py-1 font-mono text-xs font-bold cursor-pointer ${
                    weekNumber === wk
                      ? "bg-[var(--mustard)] text-[#141414]"
                      : "bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  Week {wk}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleSwitchWeek(weekNumber + 1)}
              className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-3 py-1 text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Next Week Diet
            </button>
          </div>

          {/* Day Selector Pills */}
          {dietViewMode === "day" && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setSelectedDay(d.value)}
                    className={`nb-btn px-3 py-1.5 font-mono text-xs font-bold cursor-pointer ${
                      selectedDay === d.value
                        ? "bg-[var(--terracotta)] text-[#141414]"
                        : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--mustard)] hover:text-[#141414]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              {mealPlan && (
                <span className="font-mono text-xs text-[var(--muted)]">
                  Day Total:{" "}
                  {Math.round(mealPlan.totalCalories * portionMultiplier)} kcal
                  · P {Math.round(mealPlan.totalProteinG * portionMultiplier)}g ·
                  C {Math.round(mealPlan.totalCarbsG * portionMultiplier)}g · F{" "}
                  {Math.round(mealPlan.totalFatG * portionMultiplier)}g
                </span>
              )}
            </div>
          )}

          {!weeklyPlan || !mealPlan ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">
              No meal combination matched all of your strict diet, allergy, and
              disliked-food filters simultaneously. Try relaxing disliked foods
              in your profile.
            </div>
          ) : dietViewMode === "week" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DAYS.map((d) => {
                const dayPlan = weeklyPlan.days[d.value];
                return (
                  <div
                    key={d.value}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border)] pb-1.5">
                      <span className="font-mono text-xs uppercase font-semibold text-[var(--terracotta)]">
                        {d.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDay(d.value);
                          setDietViewMode("day");
                        }}
                        className="text-[11px] underline text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        Edit / Swap
                      </button>
                    </div>
                    {(["breakfast", "lunch", "snack", "dinner"] as const).map(
                      (slot) => (
                        <div key={slot} className="text-xs">
                          <span className="font-mono uppercase text-[10px] text-[var(--muted)] mr-1.5">
                            {slot}:
                          </span>
                          <span className="font-medium">
                            {dayPlan.meals[slot].name}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {(["breakfast", "lunch", "snack", "dinner"] as const).map(
                (slot) => {
                  const meal = mealPlan.meals[slot];
                  return (
                    <div
                      key={slot}
                      className="nb-card p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="inline-block px-1.5 py-0.5 rounded-[2px] bg-[var(--mustard)] text-[#141414] text-[10px] font-mono font-bold uppercase tracking-wider mb-1">
                            {slot} · {meal.cuisine.replace(/_/g, " ")} ·{" "}
                            {meal.budget}
                          </span>
                          <h3 className="font-display text-lg font-bold">
                            {meal.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenRecipeSlot((prev) =>
                                prev === slot ? null : slot
                              )
                            }
                            className={`nb-btn inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold cursor-pointer ${
                              openRecipeSlot === slot
                                ? "bg-[var(--olive)] text-[#141414]"
                                : "bg-[var(--surface)] text-[var(--ink)]"
                            }`}
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Recipe
                          </button>
                          <button
                            type="button"
                            onClick={() => setSwapSlot(slot)}
                            className="nb-btn inline-flex items-center gap-1 bg-[var(--surface)] px-2.5 py-1 text-xs font-bold cursor-pointer"
                          >
                            <Repeat className="h-3.5 w-3.5" />
                            Swap Meal
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 font-mono text-xs bg-[var(--surface-alt)] rounded-[4px] px-3 py-2">
                        <span>
                          {Math.round(
                            meal.nutrition.calories * portionMultiplier
                          )}{" "}
                          kcal
                        </span>
                        <span>
                          P:{" "}
                          {Math.round(
                            meal.nutrition.proteinG * portionMultiplier
                          )}
                          g
                        </span>
                        <span>
                          C:{" "}
                          {Math.round(
                            meal.nutrition.carbsG * portionMultiplier
                          )}
                          g
                        </span>
                        <span>
                          F:{" "}
                          {Math.round(meal.nutrition.fatG * portionMultiplier)}g
                        </span>
                        <span className="text-[var(--muted)] ml-auto">
                          Source: {meal.nutrition.source}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--muted)]">
                        Ingredients: {meal.ingredients.join(", ")}
                      </p>

                      {openRecipeSlot === slot && MEAL_RECIPES[meal.id] && (
                        <div className="border-t-2 border-[var(--border)] pt-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-block px-1.5 py-0.5 rounded-[2px] bg-[var(--olive)] text-[#141414] font-mono uppercase font-bold">
                              Preparation Steps
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[var(--muted)]">
                              <Clock className="h-3.5 w-3.5" />~
                              {MEAL_RECIPES[meal.id].prepMinutes} min
                            </span>
                          </div>
                          <ol className="list-decimal list-inside space-y-1 text-xs text-[var(--ink)]">
                            {MEAL_RECIPES[meal.id].steps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  );
                }
              )}
            </div>
          )}
        </div>

        {/* Grocery List */}
        <div className="nb-card p-5 space-y-4 h-fit">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--border)] pb-3">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <ShoppingBasket className="h-4 w-4 text-[var(--terracotta)]" />
              Grocery List
            </h2>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded border border-[var(--border)] overflow-hidden text-[10px]">
                <button
                  type="button"
                  onClick={() => setGroceryScope("day")}
                  className={`px-2 py-0.5 cursor-pointer ${
                    groceryScope === "day"
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "bg-[var(--bg)]"
                  }`}
                >
                  Day
                </button>
                <button
                  type="button"
                  onClick={() => setGroceryScope("week")}
                  className={`px-2 py-0.5 cursor-pointer ${
                    groceryScope === "week"
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "bg-[var(--bg)]"
                  }`}
                >
                  Week
                </button>
              </div>
              <span className="font-mono text-xs text-[var(--muted)]">
                {groceries.length} items
              </span>
            </div>
          </div>

          {groceries.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              Generate a meal plan to build your grocery list.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                {sectionedGroceries.map((group) => (
                  <div key={group.section} className="space-y-1">
                    <p className="text-[11px] font-mono font-bold uppercase text-[var(--muted)] border-b border-[var(--border)] pb-0.5">
                      {group.section}
                    </p>
                    <ul className="space-y-1">
                      {group.items.map(({ item }) => {
                        const checked = checkedGroceries.includes(item);
                        return (
                          <li key={item}>
                            <button
                              type="button"
                              aria-pressed={checked}
                              onClick={() =>
                                setCheckedGroceries((prev) =>
                                  prev.includes(item)
                                    ? prev.filter((x) => x !== item)
                                    : [...prev, item]
                                )
                              }
                              className="w-full flex items-center gap-2 text-left text-xs py-1 hover:text-[var(--terracotta)] cursor-pointer"
                            >
                              {checked ? (
                                <CheckSquare className="h-4 w-4 text-[var(--olive)] shrink-0" />
                              ) : (
                                <Square className="h-4 w-4 text-[var(--muted)] shrink-0" />
                              )}
                              <span
                                className={
                                  checked
                                    ? "line-through text-[var(--muted)]"
                                    : "text-[var(--ink)]"
                                }
                              >
                                {item}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>

              {batchCookingSteps.length > 0 && (
                <div className="border-t-2 border-[var(--border)] pt-3 space-y-2">
                  <p className="text-[11px] font-mono font-bold uppercase text-[var(--terracotta)]">
                    Batch-Cooking Meal Prep Plan
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-[var(--ink)]">
                    {batchCookingSteps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Nutrition Data Cross-Referencing */}
      <section className="border-t border-[var(--border)] pt-8 space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold flex items-center gap-2">
            <Database className="h-4 w-4 text-[var(--olive)]" />
            Nutrition Data Cross-Referencer
          </h2>
          <p className="text-xs text-[var(--muted)] mt-0.5">
            Compare per-100g figures across the local food index (Anuvaad INDB,
            USDA FoodData Central, Open Food Facts India, Forma Recipes) and
            live USDA/Open Food Facts lookups.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 max-w-lg">
          <input
            type="text"
            value={foodQuery}
            onChange={(e) => setFoodQuery(e.target.value)}
            placeholder="Search food (e.g. paneer, moong dal, oats)..."
            className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={handleLookupFood}
            disabled={crossRefLoading}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--ink)] text-[var(--bg)] px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            {crossRefLoading ? "Checking..." : "Cross-Reference"}
          </button>
        </div>

        {crossRef && (
          <div className="space-y-3">
            <div
              className={`rounded-md border px-3.5 py-2 text-xs ${
                crossRef.flag === "conflicting"
                  ? "border-[var(--terracotta)] bg-[var(--surface-alt)]"
                  : crossRef.flag === "missing"
                  ? "border-[var(--border)] bg-[var(--surface-alt)]"
                  : "border-[var(--olive)] bg-[var(--bg)]"
              }`}
            >
              <strong className="uppercase font-mono">{crossRef.flag}:</strong>{" "}
              {crossRef.flagReason}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {crossRef.results.map((r) => (
                <div
                  key={r.source}
                  className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs space-y-1.5"
                >
                  <div className="font-mono font-semibold">{r.source}</div>
                  {r.status === "missing" ? (
                    <p className="text-[var(--muted)]">
                      No matching entry returned.
                    </p>
                  ) : (
                    <>
                      <p className="text-[var(--muted)] truncate">
                        {r.matchedName}
                      </p>
                      <p className="font-mono">
                        {r.caloriesPer100g ?? "—"} kcal · P{" "}
                        {r.proteinPer100g ?? "—"}g · C {r.carbsPer100g ?? "—"}g
                        · F {r.fatPer100g ?? "—"}g
                      </p>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Meal Swap Modal */}
      {swapSlot && mealPlan && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold capitalize">
                Swap {swapSlot}
              </h3>
              <button
                type="button"
                onClick={() => setSwapSlot(null)}
                className="text-xs text-[var(--muted)] underline cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {getFilteredMealsForSlot(swapSlot, profile).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSwapMeal(swapSlot, opt)}
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-left hover:border-[var(--terracotta)] cursor-pointer space-y-1"
                >
                  <div className="text-sm font-medium">{opt.name}</div>
                  <div className="text-[11px] font-mono text-[var(--muted)]">
                    {opt.nutrition.calories} kcal · P {opt.nutrition.proteinG}g ·{" "}
                    {opt.cuisine.replace(/_/g, " ")}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <FoodLoggerModal
        open={loggerOpen}
        onClose={() => {
          setLoggerOpen(false);
          setEditingLogEntry(null);
        }}
        userScope={userScope}
        profile={profile}
        selectedDate={selectedDate}
        defaultMeal={loggerMeal}
        initialTab={loggerTab}
        editingEntry={editingLogEntry}
        trackerPrefs={trackerPrefs}
        onSaved={() => {
          setFoodLogs(fitnessRepo.getFoodLogs(userScope));
        }}
      />
    </div>
  );
}
