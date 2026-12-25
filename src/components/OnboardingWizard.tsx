"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Dumbbell,
  Edit3,
  Plus,
  Utensils,
  X,
} from "lucide-react";
import type {
  ActivityLevel,
  BudgetTier,
  CuisineOption,
  DayOfWeek,
  DietType,
  EquipmentType,
  ExperienceLevel,
  FitnessGoal,
  MuscleGroup,
  SexOption,
  UserProfile,
} from "@/types/fitness";
import { calculateNutritionTargets } from "@/lib/nutrition/calculator";
import { fitnessRepo } from "@/lib/storage/repository";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { ONBOARDING_DRAFT_KEY, STORAGE_PREFIX } from "@/lib/visitorState";
import { useAuthScope } from "./AuthProvider";
import { GymEquipmentPicker } from "./GymEquipmentPicker";
import { createGymFromPreset, mapLegacyEquipmentToPresetId } from "@/lib/equipment/presets";
import type { GymProfile } from "@/lib/equipment/types";

gsap.registerPlugin(useGSAP);

const ACTIVITY_OPTIONS: {
  value: ActivityLevel;
  label: string;
  desc: string;
}[] = [
  {
    value: "sedentary",
    label: "Sedentary",
    desc: "Desk job, minimal daily movement outside planned workouts",
  },
  {
    value: "lightly_active",
    label: "Lightly Active",
    desc: "Light walking or standing ~1–3 days/week",
  },
  {
    value: "moderately_active",
    label: "Moderately Active",
    desc: "Active daily routine or regular moderate exercise 3–5 days/week",
  },
  {
    value: "very_active",
    label: "Very Active",
    desc: "Physically demanding job or hard training 6–7 days/week",
  },
  {
    value: "extra_active",
    label: "Extra Active",
    desc: "Athlete / twice-daily training or heavy manual labor",
  },
];

const GOAL_OPTIONS: { value: FitnessGoal; label: string; desc: string }[] = [
  {
    value: "fat_loss",
    label: "Fat Loss",
    desc: "Preserve lean mass while running a sustainable calorie deficit",
  },
  {
    value: "muscle_gain",
    label: "Muscle Gain",
    desc: "Hypertrophy-focused volume with a modest calorie surplus",
  },
  {
    value: "strength",
    label: "Strength",
    desc: "Lower-rep compound progression and longer rest intervals",
  },
  {
    value: "general_fitness",
    label: "General Fitness",
    desc: "Balanced strength, conditioning, mobility, and maintenance",
  },
];

const EXPERIENCE_OPTIONS: {
  value: ExperienceLevel;
  label: string;
  desc: string;
}[] = [
  {
    value: "beginner",
    label: "Beginner",
    desc: "Less than 1 year of consistent structured lifting",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    desc: "1–3 years of consistent training and familiar with core lifts",
  },
  {
    value: "advanced",
    label: "Advanced",
    desc: "3+ years of structured programming and high recovery awareness",
  },
];

const EQUIPMENT_OPTIONS: {
  value: EquipmentType;
  label: string;
  desc: string;
}[] = [
  {
    value: "full_gym",
    label: "Full Gym",
    desc: "Barbells, racks, cables, machines, and dumbbells",
  },
  {
    value: "dumbbells_only",
    label: "Dumbbells Only",
    desc: "Adjustable or fixed dumbbells + bench / floor",
  },
  {
    value: "bodyweight",
    label: "Bodyweight",
    desc: "Minimal or no equipment — push, pull, squat, core progressions",
  },
];

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "mon", label: "Mon" },
  { value: "tue", label: "Tue" },
  { value: "wed", label: "Wed" },
  { value: "thu", label: "Thu" },
  { value: "fri", label: "Fri" },
  { value: "sat", label: "Sat" },
  { value: "sun", label: "Sun" },
];

const MUSCLES: { value: MuscleGroup; label: string }[] = [
  { value: "chest", label: "Chest" },
  { value: "back", label: "Back" },
  { value: "shoulders", label: "Shoulders" },
  { value: "biceps", label: "Biceps" },
  { value: "triceps", label: "Triceps" },
  { value: "forearms", label: "Forearms" },
  { value: "core", label: "Core" },
  { value: "glutes", label: "Glutes" },
  { value: "quads", label: "Quads" },
  { value: "hamstrings", label: "Hamstrings" },
  { value: "calves", label: "Calves" },
];

const INJURY_PRESETS = [
  "Lower Back",
  "Shoulder",
  "Knee",
  "Wrist",
  "Neck",
  "Hip",
  "Ankle",
];

const MEDICAL_PRESETS = [
  "Hypertension",
  "Type 2 Diabetes",
  "PCOS",
  "Thyroid",
  "Joint / Arthritis",
  "Asthma",
];

const DIET_OPTIONS: { value: DietType; label: string; desc: string }[] = [
  {
    value: "vegetarian",
    label: "Vegetarian",
    desc: "Dairy & plant foods; no meat, poultry, fish, or eggs",
  },
  {
    value: "non_vegetarian",
    label: "Non-Vegetarian",
    desc: "Includes poultry, fish, eggs, dairy, and plant foods",
  },
  {
    value: "eggetarian",
    label: "Eggetarian",
    desc: "Vegetarian plus eggs; no meat, poultry, or fish",
  },
  {
    value: "vegan",
    label: "Vegan",
    desc: "100% plant-based; excludes all animal products & dairy",
  },
  {
    value: "jain",
    label: "Jain",
    desc: "Strict vegetarian excluding onion, garlic, potato, and root vegetables",
  },
];

const ALLERGY_PRESETS = [
  "Dairy",
  "Peanuts",
  "Tree Nuts",
  "Soy",
  "Gluten",
  "Eggs",
  "Shellfish",
  "Sesame",
];

const CUISINE_OPTIONS: { value: CuisineOption; label: string }[] = [
  { value: "north_indian", label: "North Indian" },
  { value: "south_indian", label: "South Indian" },
  { value: "gujarati_west_indian", label: "Gujarati / West Indian" },
  { value: "east_indian", label: "East Indian" },
  { value: "mediterranean", label: "Mediterranean" },
  { value: "east_asian", label: "East Asian" },
  { value: "continental", label: "Continental" },
  { value: "quick_home_style", label: "Quick Home-Style" },
];

const BUDGET_OPTIONS: { value: BudgetTier; label: string; desc: string }[] = [
  {
    value: "budget",
    label: "Budget-Friendly",
    desc: "Staple grains, lentils, seasonal produce, affordable proteins",
  },
  {
    value: "moderate",
    label: "Moderate",
    desc: "Balanced mix of everyday staples and specialty ingredients",
  },
  {
    value: "flexible",
    label: "Flexible",
    desc: "Wider variety including premium proteins, nuts, and berries",
  },
];

const AGE_PRESETS = [
  { label: "18–25", value: 22 },
  { label: "26–35", value: 30 },
  { label: "36–45", value: 40 },
  { label: "46–55", value: 50 },
  { label: "56+", value: 60 },
];

function createDefaultProfile(userScope: string): UserProfile {
  return {
    id: userScope,
    age: 0,
    sex: "male",
    heightCm: 0,
    weightKg: 0,
    activityLevel: "moderately_active",
    isPregnantOrNursing: false,
    goal: "muscle_gain",
    experience: "beginner",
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
}

export function OnboardingWizard() {
  const router = useRouter();
  const { userScope, isGoogleSignedIn, user } = useAuthScope();
  const hydrated = useHydrated();
  const [gymDraft, setGymDraft] = useState<GymProfile | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() =>
    createDefaultProfile(userScope)
  );
  const [step, setStep] = useState(1);
  const [quickMode, setQuickMode] = useState(true);
  const [healthAcknowledged, setHealthAcknowledged] = useState(false);
  const [isEditing, setIsEditing] = useState(true);
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">("kg");
  const [customInjury, setCustomInjury] = useState("");
  const [customMedical, setCustomMedical] = useState("");
  const [customAllergy, setCustomAllergy] = useState("");
  const [dislikedInput, setDislikedInput] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const heroRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadProfile = () => {
      const saved = fitnessRepo.getProfile(userScope);
      if (saved) {
        setProfile(saved);
        setIsEditing(!saved.onboardingCompleted);
        if (saved.onboardingCompleted) setHealthAcknowledged(true);
      } else {
        setProfile(createDefaultProfile(userScope));
        setIsEditing(true);
        setHealthAcknowledged(false);
      }
    };
    const timer = setTimeout(loadProfile, 0);
    window.addEventListener("forma-cloud-synced", loadProfile);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("forma-cloud-synced", loadProfile);
    };
  }, [userScope]);

  useGSAP(
    () => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduced || !heroRef.current) return;
      gsap.from(heroRef.current.querySelectorAll(".hero-stagger"), {
        y: 6,
        duration: 0.2,
        stagger: 0.04,
        ease: "power2.out",
        clearProps: "transform",
      });
    },
    { scope: heroRef, dependencies: [hydrated] }
  );

  useGSAP(
    () => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduced || !stepRef.current) return;
      gsap.fromTo(
        stepRef.current,
        { opacity: 0, y: 8 },
        {
          opacity: 1,
          y: 0,
          duration: 0.2,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    },
    { scope: stepRef, dependencies: [step, isEditing] }
  );

  const totalInches = Math.round(profile.heightCm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  const weightLbs = Math.round(profile.weightKg * 2.20462);

  const toggleArrayItem = <T extends string>(arr: T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const validateStep = (currentStep: number): boolean => {
    setErrorMsg(null);
    if (quickMode) {
      if (currentStep === 2) {
        if (profile.age < 13 || profile.age > 100) {
          setErrorMsg("Please enter your real age (13–100 years).");
          return false;
        }
        if (profile.heightCm < 100 || profile.heightCm > 250) {
          setErrorMsg("Please enter your height (100–250 cm).");
          return false;
        }
        if (profile.weightKg < 30 || profile.weightKg > 250) {
          setErrorMsg("Please enter your weight (30–250 kg).");
          return false;
        }
        if (!healthAcknowledged) {
          setErrorMsg(
            "Please acknowledge the not-medical-advice notice before generating your plan."
          );
          return false;
        }
      }
      return true;
    }

    if (currentStep === 1) {
      if (profile.age < 13 || profile.age > 100) {
        setErrorMsg("Please enter a valid age between 13 and 100.");
        return false;
      }
      if (profile.heightCm < 100 || profile.heightCm > 250) {
        setErrorMsg("Please enter a valid height (100–250 cm).");
        return false;
      }
      if (profile.weightKg < 30 || profile.weightKg > 250) {
        setErrorMsg("Please enter a valid weight (30–250 kg).");
        return false;
      }
    }
    if (currentStep === 3) {
      if (profile.preferredDays.length === 0) {
        setErrorMsg("Select at least one preferred training day.");
        return false;
      }
    }
    if (currentStep === 4) {
      if (profile.cuisines.length === 0) {
        setErrorMsg("Select at least one cuisine preference.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    const totalSteps = quickMode ? 2 : 4;
    if (step < totalSteps) {
      const nextStep = step + 1;
      setStep(nextStep);
      try {
        window.localStorage.setItem(
          `${STORAGE_PREFIX}:${userScope}:${ONBOARDING_DRAFT_KEY}`,
          JSON.stringify({ step: nextStep, profile, updatedAt: new Date().toISOString() })
        );
        window.dispatchEvent(new Event("forma-storage-updated"));
      } catch {
        // Ignore storage errors
      }
    } else {
      const completed: UserProfile = {
        ...profile,
        id: userScope,
        name: profile.name?.trim() || user?.name || undefined,
        email: user?.email ?? profile.email,
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      };
      fitnessRepo.saveProfile(userScope, completed);
      try {
        const currentStore = fitnessRepo.getGymStore(userScope);
        const targetGym = gymDraft ?? createGymFromPreset(mapLegacyEquipmentToPresetId(completed.equipment), "My Gym");
        const nextGyms = currentStore.gyms.some((g) => g.id === targetGym.id)
          ? currentStore.gyms.map((g) => (g.id === targetGym.id ? targetGym : g))
          : [targetGym, ...currentStore.gyms];
        fitnessRepo.saveGymStore(userScope, {
          ...currentStore,
          activeGymId: targetGym.id,
          gyms: nextGyms,
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Ignore gym storage errors
      }
      try {
        window.localStorage.removeItem(
          `${STORAGE_PREFIX}:${userScope}:${ONBOARDING_DRAFT_KEY}`
        );
      } catch {
        // Ignore
      }
      setProfile(completed);
      setIsEditing(false);
      window.dispatchEvent(new Event("forma-profile-updated"));
      router.replace("/");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const addTag = (
    raw: string,
    field: "injuries" | "medicalConditions" | "allergies" | "dislikedFoods",
    clear: () => void
  ) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (!profile[field].includes(trimmed)) {
      setProfile((p) => ({ ...p, [field]: [...p[field], trimmed] }));
    }
    clear();
  };

  if (!hydrated) {
    return (
      <div className="min-h-[120vh] space-y-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-[var(--surface-alt)]" />
        <div className="h-24 w-full rounded-lg bg-[var(--surface-alt)]" />
        <div className="h-[680px] w-full rounded-lg bg-[var(--surface-alt)]" />
      </div>
    );
  }

  return (
    <div ref={heroRef} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="hero-stagger font-display text-2xl font-semibold tracking-tight">
          {isEditing
            ? "Step-by-step Plan Builder"
            : `Welcome back${
                profile.name?.trim()
                  ? `, ${profile.name.trim()}`
                  : user?.name
                  ? `, ${user.name.split(" ")[0]}`
                  : ""
              }`}
        </h2>
        <span className="text-xs text-[var(--muted)]">
          {isGoogleSignedIn
            ? `Signed in as ${profile.name?.trim() || user?.email}`
            : "Local guest profile"}
        </span>
      </div>

      {!isEditing && profile.onboardingCompleted ? (
        <div ref={stepRef} className="space-y-6">
          <div className="nb-card p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[var(--border)] pb-4">
              <div>
                <h3 className="font-display text-xl font-bold">
                  Your Active Profile
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  {isGoogleSignedIn
                    ? `Synced account: ${user?.email}`
                    : "Saved locally on this device"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setIsEditing(true);
                }}
                className="nb-btn inline-flex items-center gap-1.5 bg-[var(--mustard)] text-[#141414] px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Profile
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-[4px] bg-[var(--surface-alt)] p-3.5">
                <p className="text-[11px] font-mono font-bold uppercase text-[var(--muted)]">
                  Biometrics
                </p>
                <div className="font-mono text-sm font-bold mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
                  <span>{profile.age}y</span>
                  <span>{profile.heightCm} cm</span>
                  <span>{profile.weightKg} kg</span>
                </div>
              </div>
              <div className="rounded-[4px] bg-[var(--surface-alt)] p-3.5">
                <p className="text-[11px] font-mono font-bold uppercase text-[var(--muted)]">
                  Goal &amp; Level
                </p>
                <p className="text-sm font-bold mt-1 capitalize">
                  {profile.goal.replace("_", " ")} · {profile.experience}
                </p>
              </div>
              <div className="rounded-[4px] bg-[var(--surface-alt)] p-3.5">
                <p className="text-[11px] font-mono font-bold uppercase text-[var(--muted)]">
                  Schedule
                </p>
                <p className="font-mono text-sm font-bold mt-1">
                  {profile.trainingDaysPerWeek}d/wk · {profile.minutesPerSession}m
                </p>
              </div>
              <div className="rounded-[4px] bg-[var(--surface-alt)] p-3.5">
                <p className="text-[11px] font-mono font-bold uppercase text-[var(--muted)]">
                  Diet &amp; Budget
                </p>
                <p className="text-sm font-bold mt-1 capitalize">
                  {profile.dietType.replace("_", "-")} · {profile.budget}
                </p>
              </div>
            </div>

            {calculateNutritionTargets(profile).deficitBlocked && (
              <div className="rounded-md bg-[var(--terracotta)] text-[#0B0C0E] p-3.5 flex items-start gap-2.5 text-xs font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Safety mode active:{" "}
                  {calculateNutritionTargets(profile).safetyReasons.join(", ")}.
                  Calorie deficits are disabled for your profile. We recommend
                  reviewing your plan with a healthcare professional.
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Link
              href="/workouts"
              className="nb-card p-5 hover:translate-x-[-2px] hover:translate-y-[-2px] transition-transform block"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] bg-[var(--terracotta)] text-[#141414] mb-3">
                <Dumbbell className="h-5 w-5" />
              </span>
              <h3 className="font-display text-lg font-bold">
                Workouts &amp; Splits
              </h3>
              <p className="text-xs text-[var(--muted)] mt-1">
                Compare recommended splits, select muscles on the body diagram,
                and generate sessions.
              </p>
            </Link>
            <Link
              href="/planner"
              className="nb-card p-5 hover:translate-x-[-2px] hover:translate-y-[-2px] transition-transform block"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] bg-[var(--dusty-blue)] text-[#141414] mb-3">
                <CalendarDays className="h-5 w-5" />
              </span>
              <h3 className="font-display text-lg font-bold">
                Weekly Planner
              </h3>
              <p className="text-xs text-[var(--muted)] mt-1">
                Drag-and-drop workouts, meals, and rest days, log lifts, and
                export to .ics or PDF.
              </p>
            </Link>
            <Link
              href="/diet"
              className="nb-card p-5 hover:translate-x-[-2px] hover:translate-y-[-2px] transition-transform block"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-[4px] bg-[var(--olive)] text-[#141414] mb-3">
                <Utensils className="h-5 w-5" />
              </span>
              <h3 className="font-display text-lg font-bold">
                Diet &amp; Nutrition
              </h3>
              <p className="text-xs text-[var(--muted)] mt-1">
                Personalized targets, strict allergy &amp; Jain filtering,
                recipes, meal swaps, and grocery list.
              </p>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Mode toggle + Stepper */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
              {quickMode ? "Quick Plan Setup (< 1 min)" : "Full Preferences"}
            </span>
            <button
              type="button"
              onClick={() => {
                setQuickMode((q) => !q);
                setStep(1);
                setErrorMsg(null);
              }}
              className="nb-btn bg-[var(--surface)] px-3 py-1 text-xs font-bold"
            >
              {quickMode
                ? "Switch to Full 4-Step Preferences"
                : "Switch to Quick 2-Step Setup"}
            </button>
          </div>

          <div
            className={`grid gap-3 ${
              quickMode ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"
            }`}
          >
            {(quickMode
              ? [
                  { n: 1, label: "1. Goal, Days, Gear & Diet" },
                  { n: 2, label: "2. Health Check & Metrics" },
                ]
              : [
                  { n: 1, label: "1. Biometrics" },
                  { n: 2, label: "2. Goals & Gear" },
                  { n: 3, label: "3. Schedule & Focus" },
                  { n: 4, label: "4. Diet & Budget" },
                ]
            ).map((item) => (
              <button
                key={item.n}
                type="button"
                onClick={() => {
                  if (item.n < step || validateStep(step)) setStep(item.n);
                }}
                className={`nb-btn px-3 py-2.5 text-left text-xs font-bold cursor-pointer ${
                  step === item.n
                    ? "bg-[var(--terracotta)] text-[#141414]"
                    : step > item.n
                    ? "bg-[var(--olive)] text-[#141414]"
                    : "bg-[var(--surface)] text-[var(--muted)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            ref={stepRef}
            className="nb-card p-5 sm:p-7 space-y-6"
          >
            {quickMode && step === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Quick Setup: Goal, Days, Equipment &amp; Diet
                  </h2>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    Get your plan in under a minute. You can fine-tune muscles, cuisines, and allergies later.
                  </p>
                </div>

                {/* Goal */}
                <div className="space-y-2">
                  <span className="text-sm font-medium block">Primary Goal</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {GOAL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setProfile((p) => ({ ...p, goal: opt.value }))}
                        className={`nb-btn p-3 text-left ${
                          profile.goal === opt.value
                            ? "bg-[var(--terracotta)] text-[#141414]"
                            : "bg-[var(--bg)] text-[var(--ink)]"
                        }`}
                      >
                        <div className="text-sm font-bold">{opt.label}</div>
                        <div className="text-xs opacity-80">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Training Days */}
                <div className="space-y-2">
                  <span className="text-sm font-medium block">
                    Training Days per Week
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({
                            ...p,
                            trainingDaysPerWeek: d,
                            preferredDays: DAYS.slice(0, d).map((x) => x.value),
                          }))
                        }
                        className={`nb-btn py-2 text-xs font-mono font-bold ${
                          profile.trainingDaysPerWeek === d
                            ? "bg-[var(--mustard)] text-[#141414]"
                            : "bg-[var(--bg)] text-[var(--ink)]"
                        }`}
                      >
                        {d} {d === 1 ? "day" : "days"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Equipment / Your gym (optional customization) */}
                <div className="space-y-3">
                  <span className="text-sm font-medium block">
                    Your gym <span className="text-xs font-normal text-[#9296A1]">(optional)</span>
                  </span>
                  <GymEquipmentPicker
                    gym={
                      gymDraft ??
                      createGymFromPreset(
                        mapLegacyEquipmentToPresetId(profile.equipment),
                        "My Gym",
                        { id: "gym_onboarding_default" }
                      )
                    }
                    onChange={(updated) => {
                      setGymDraft(updated);
                      setProfile((p) => ({
                        ...p,
                        equipment: updated.legacyEquipmentFallback,
                      }));
                    }}
                    compact={true}
                  />
                </div>

                {/* Diet */}
                <div className="space-y-2">
                  <span className="text-sm font-medium block">
                    Diet Preference (veg, non-veg, eggetarian, vegan or Jain)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {DIET_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, dietType: opt.value }))
                        }
                        className={`nb-btn px-2.5 py-2 text-xs font-bold ${
                          profile.dietType === opt.value
                            ? "bg-[var(--terracotta)] text-[#141414]"
                            : "bg-[var(--bg)] text-[var(--ink)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {quickMode && step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Quick Health Check &amp; Body Metrics
                  </h2>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    Enter your real age, height, and weight—Forma never generates plans from hidden defaults.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-mono font-bold">Age (years)</span>
                    <input
                      type="number"
                      min={13}
                      max={100}
                      value={profile.age || ""}
                      placeholder="e.g. 26"
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          age: Number(e.target.value) || 0,
                        }))
                      }
                      className="nb-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-mono font-bold">Sex</span>
                    <select
                      value={profile.sex}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          sex: e.target.value as SexOption,
                        }))
                      }
                      className="nb-input w-full px-3 py-2 text-sm"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-mono font-bold">Height (cm)</span>
                    <input
                      type="number"
                      min={100}
                      max={250}
                      value={profile.heightCm || ""}
                      placeholder="e.g. 175"
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          heightCm: Number(e.target.value) || 0,
                        }))
                      }
                      className="nb-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-mono font-bold">Weight (kg)</span>
                    <input
                      type="number"
                      min={30}
                      max={250}
                      value={profile.weightKg || ""}
                      placeholder="e.g. 72"
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          weightKg: Number(e.target.value) || 0,
                        }))
                      }
                      className="nb-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.isPregnantOrNursing}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        isPregnantOrNursing: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[var(--terracotta)]"
                  />
                  <span>Currently pregnant or nursing</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-mono font-bold">
                      Injuries to skip (optional, comma-separated)
                    </span>
                    <input
                      type="text"
                      value={profile.injuries.join(", ")}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          injuries: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        }))
                      }
                      placeholder="e.g. Shoulder, Lower Back, Knee"
                      className="nb-input w-full px-3 py-2 text-sm"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="font-mono font-bold">
                      Medical Conditions (optional, comma-separated)
                    </span>
                    <input
                      type="text"
                      value={profile.medicalConditions.join(", ")}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          medicalConditions: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        }))
                      }
                      placeholder="e.g. Diabetes, Hypertension"
                      className="nb-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                {profile.age > 0 &&
                  profile.heightCm > 0 &&
                  profile.weightKg > 0 &&
                  calculateNutritionTargets(profile).deficitBlocked && (
                    <div className="rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#EDEDEF]">
                      <strong>Safety Guardrail:</strong> No calorie deficit will be applied (
                      {calculateNutritionTargets(profile).safetyReasons.join(", ")}). Please speak
                      to a qualified healthcare professional before starting.
                    </div>
                  )}

                <label className="flex items-start gap-2.5 border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={healthAcknowledged}
                    onChange={(e) => setHealthAcknowledged(e.target.checked)}
                    className="h-4 w-4 mt-0.5 accent-[var(--terracotta)]"
                  />
                  <span>
                    <strong>Not medical advice:</strong> I understand Forma provides educational workout and nutrition planning tools only, and I will consult a qualified clinician for any medical or injury concerns.
                  </span>
                </label>
              </div>
            )}

            {!quickMode && step === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Biometrics & Daily Activity
                  </h2>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    Used for Mifflin-St Jeor energy estimates and safe training
                    recommendations.
                  </p>
                </div>

                {/* Display Name */}
                <div className="space-y-2">
                  <label
                    htmlFor="display-name-input"
                    className="block text-sm font-medium"
                  >
                    Display Name
                  </label>
                  <input
                    id="display-name-input"
                    type="text"
                    value={profile.name ?? ""}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="Your preferred name (replaces email/Google name)"
                    className="w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
                  />
                </div>

                {/* Age */}
                <div className="space-y-2">
                  <label
                    htmlFor="age-input"
                    className="block text-sm font-medium"
                  >
                    Age (years)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="age-input"
                      type="number"
                      min={13}
                      max={100}
                      value={profile.age}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          age: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-28 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {AGE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({ ...p, age: preset.value }))
                          }
                          className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs hover:border-[var(--ink)] cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {profile.age > 0 && profile.age < 18 && (
                    <p className="text-xs text-[var(--terracotta)] flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Under 18 detected: calorie deficits will be disabled and
                      adult supervision is advised.
                    </p>
                  )}
                </div>

                {/* Sex */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium">Sex</span>
                  <div className="grid grid-cols-3 gap-2 max-w-md">
                    {(
                      [
                        { value: "male", label: "Male" },
                        { value: "female", label: "Female" },
                        { value: "other", label: "Other" },
                      ] as { value: SexOption; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, sex: opt.value }))
                        }
                        className={`rounded-md border px-3 py-2 text-sm font-medium cursor-pointer transition-colors ${
                          profile.sex === opt.value
                            ? "border-[var(--terracotta)] bg-[var(--ink)] text-[var(--bg)]"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Height & Weight */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium">Height</label>
                      <div className="inline-flex rounded-md border border-[var(--border)] overflow-hidden text-xs">
                        <button
                          type="button"
                          onClick={() => setHeightUnit("cm")}
                          className={`px-2 py-1 cursor-pointer ${
                            heightUnit === "cm"
                              ? "bg-[var(--ink)] text-[var(--bg)]"
                              : "bg-[var(--bg)]"
                          }`}
                        >
                          cm
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeightUnit("ft")}
                          className={`px-2 py-1 cursor-pointer ${
                            heightUnit === "ft"
                              ? "bg-[var(--ink)] text-[var(--bg)]"
                              : "bg-[var(--bg)]"
                          }`}
                        >
                          ft / in
                        </button>
                      </div>
                    </div>
                    {heightUnit === "cm" ? (
                      <input
                        type="number"
                        min={100}
                        max={250}
                        aria-label="Height in cm"
                        value={profile.heightCm}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            heightCm: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm"
                      />
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={3}
                          max={8}
                          aria-label="Height feet"
                          value={feet}
                          onChange={(e) => {
                            const f = Number(e.target.value) || 0;
                            setProfile((p) => ({
                              ...p,
                              heightCm: Math.round((f * 12 + inches) * 2.54),
                            }));
                          }}
                          className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm"
                          placeholder="ft"
                        />
                        <input
                          type="number"
                          min={0}
                          max={11}
                          aria-label="Height inches"
                          value={inches}
                          onChange={(e) => {
                            const inc = Number(e.target.value) || 0;
                            setProfile((p) => ({
                              ...p,
                              heightCm: Math.round((feet * 12 + inc) * 2.54),
                            }));
                          }}
                          className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm"
                          placeholder="in"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium">Weight</label>
                      <div className="inline-flex rounded-md border border-[var(--border)] overflow-hidden text-xs">
                        <button
                          type="button"
                          onClick={() => setWeightUnit("kg")}
                          className={`px-2 py-1 cursor-pointer ${
                            weightUnit === "kg"
                              ? "bg-[var(--ink)] text-[var(--bg)]"
                              : "bg-[var(--bg)]"
                          }`}
                        >
                          kg
                        </button>
                        <button
                          type="button"
                          onClick={() => setWeightUnit("lbs")}
                          className={`px-2 py-1 cursor-pointer ${
                            weightUnit === "lbs"
                              ? "bg-[var(--ink)] text-[var(--bg)]"
                              : "bg-[var(--bg)]"
                          }`}
                        >
                          lbs
                        </button>
                      </div>
                    </div>
                    {weightUnit === "kg" ? (
                      <input
                        type="number"
                        min={30}
                        max={250}
                        aria-label="Weight in kg"
                        value={profile.weightKg}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            weightKg: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm"
                      />
                    ) : (
                      <input
                        type="number"
                        min={66}
                        max={550}
                        aria-label="Weight in lbs"
                        value={weightLbs}
                        onChange={(e) => {
                          const lbs = Number(e.target.value) || 0;
                          setProfile((p) => ({
                            ...p,
                            weightKg: Math.round(lbs / 2.20462),
                          }));
                        }}
                        className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm"
                      />
                    )}
                  </div>
                </div>

                {/* Activity Level */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium flex items-center gap-1.5">
                    <Activity className="h-4 w-4 text-[var(--olive)]" />
                    Activity Level
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {ACTIVITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, activityLevel: opt.value }))
                        }
                        className={`rounded-md border p-3 text-left transition-colors cursor-pointer ${
                          profile.activityLevel === opt.value
                            ? "border-[var(--terracotta)] bg-[var(--surface-alt)]"
                            : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--ink)]"
                        }`}
                      >
                        <div className="text-sm font-semibold">{opt.label}</div>
                        <div className="text-xs text-[var(--muted)] mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pregnancy / nursing */}
                <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.isPregnantOrNursing}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        isPregnantOrNursing: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[var(--terracotta)]"
                  />
                  <span>
                    Currently pregnant or nursing (disables calorie deficits)
                  </span>
                </label>
              </div>
            )}

            {!quickMode && step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Goal, Experience & Equipment
                  </h2>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    Shapes your split recommendation, rep ranges, and exercise
                    selection.
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">Primary Goal</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {GOAL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, goal: opt.value }))
                        }
                        className={`rounded-md border p-3.5 text-left cursor-pointer transition-colors ${
                          profile.goal === opt.value
                            ? "border-[var(--terracotta)] bg-[var(--surface-alt)]"
                            : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--ink)]"
                        }`}
                      >
                        <div className="text-sm font-semibold">{opt.label}</div>
                        <div className="text-xs text-[var(--muted)] mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Training Experience
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {EXPERIENCE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, experience: opt.value }))
                        }
                        className={`rounded-md border p-3.5 text-left cursor-pointer transition-colors ${
                          profile.experience === opt.value
                            ? "border-[var(--terracotta)] bg-[var(--surface-alt)]"
                            : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--ink)]"
                        }`}
                      >
                        <div className="text-sm font-semibold">{opt.label}</div>
                        <div className="text-xs text-[var(--muted)] mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Available Equipment
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {EQUIPMENT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, equipment: opt.value }))
                        }
                        className={`rounded-md border p-3.5 text-left cursor-pointer transition-colors ${
                          profile.equipment === opt.value
                            ? "border-[var(--terracotta)] bg-[var(--surface-alt)]"
                            : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--ink)]"
                        }`}
                      >
                        <div className="text-sm font-semibold">{opt.label}</div>
                        <div className="text-xs text-[var(--muted)] mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {!quickMode && step === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Schedule, Priority Muscles & Injuries
                  </h2>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    Used to recommend your weekly split and filter out
                    conflicting exercises.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <span className="block text-sm font-medium">
                      Training Days per Week
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              trainingDaysPerWeek: d,
                            }))
                          }
                          className={`h-10 w-10 rounded-md border font-mono text-sm font-medium cursor-pointer ${
                            profile.trainingDaysPerWeek === d
                              ? "border-[var(--terracotta)] bg-[var(--ink)] text-[var(--bg)]"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                    {profile.trainingDaysPerWeek === 7 && (
                      <p className="text-xs text-[var(--terracotta)]">
                        Note: 7 hard days/week is not recommended; we will
                        suggest 6 or fewer days with active recovery.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="block text-sm font-medium">
                      Minutes per Session
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {[30, 45, 60, 75, 90].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({ ...p, minutesPerSession: m }))
                          }
                          className={`rounded-md border px-3 py-2 font-mono text-xs font-medium cursor-pointer ${
                            profile.minutesPerSession === m
                              ? "border-[var(--terracotta)] bg-[var(--ink)] text-[var(--bg)]"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {m} min
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Preferred Training Days
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((d) => {
                      const active = profile.preferredDays.includes(d.value);
                      return (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              preferredDays: toggleArrayItem(
                                p.preferredDays,
                                d.value
                              ),
                            }))
                          }
                          className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            active
                              ? "border-[var(--olive)] bg-[var(--olive)] text-white"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Priority Muscles
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {MUSCLES.map((m) => {
                      const active = profile.priorityMuscles.includes(m.value);
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              priorityMuscles: toggleArrayItem(
                                p.priorityMuscles,
                                m.value
                              ),
                            }))
                          }
                          className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            active
                              ? "border-[var(--terracotta)] bg-[var(--terracotta)] text-white"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Injuries */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Injuries / Sensitive Joints
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {INJURY_PRESETS.map((inj) => {
                      const active = profile.injuries.includes(inj);
                      return (
                        <button
                          key={inj}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              injuries: toggleArrayItem(p.injuries, inj),
                            }))
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer ${
                            active
                              ? "border-[var(--terracotta)] bg-[var(--terracotta)] text-white"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {inj}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 max-w-sm">
                    <input
                      type="text"
                      value={customInjury}
                      onChange={(e) => setCustomInjury(e.target.value)}
                      placeholder="Add custom injury..."
                      className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addTag(customInjury, "injuries", () =>
                          setCustomInjury("")
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                {/* Medical conditions */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Medical Conditions (optional)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {MEDICAL_PRESETS.map((cond) => {
                      const active = profile.medicalConditions.includes(cond);
                      return (
                        <button
                          key={cond}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              medicalConditions: toggleArrayItem(
                                p.medicalConditions,
                                cond
                              ),
                            }))
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer ${
                            active
                              ? "border-[var(--terracotta)] bg-[var(--terracotta)] text-white"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {cond}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 max-w-sm">
                    <input
                      type="text"
                      value={customMedical}
                      onChange={(e) => setCustomMedical(e.target.value)}
                      placeholder="Add medical condition..."
                      className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addTag(customMedical, "medicalConditions", () =>
                          setCustomMedical("")
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!quickMode && step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Diet, Allergies, Cuisines & Budget
                  </h2>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    Strictly enforced across all meal plans, swaps, and grocery
                    lists.
                  </p>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">Diet Type</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {DIET_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, dietType: opt.value }))
                        }
                        className={`rounded-md border p-3 text-left cursor-pointer transition-colors ${
                          profile.dietType === opt.value
                            ? "border-[var(--terracotta)] bg-[var(--surface-alt)]"
                            : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--ink)]"
                        }`}
                      >
                        <div className="text-sm font-semibold">{opt.label}</div>
                        <div className="text-xs text-[var(--muted)] mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">Allergies</span>
                  <div className="flex flex-wrap gap-2">
                    {ALLERGY_PRESETS.map((allergy) => {
                      const active = profile.allergies.includes(allergy);
                      return (
                        <button
                          key={allergy}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              allergies: toggleArrayItem(p.allergies, allergy),
                            }))
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer ${
                            active
                              ? "border-[var(--terracotta)] bg-[var(--terracotta)] text-white"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {allergy}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2 max-w-sm">
                    <input
                      type="text"
                      value={customAllergy}
                      onChange={(e) => setCustomAllergy(e.target.value)}
                      placeholder="Add allergy..."
                      className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addTag(customAllergy, "allergies", () =>
                          setCustomAllergy("")
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Disliked Foods
                  </span>
                  <div className="flex gap-2 max-w-sm">
                    <input
                      type="text"
                      value={dislikedInput}
                      onChange={(e) => setDislikedInput(e.target.value)}
                      placeholder="e.g. mushrooms, broccoli..."
                      className="flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addTag(dislikedInput, "dislikedFoods", () =>
                          setDislikedInput("")
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                  {profile.dislikedFoods.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {profile.dislikedFoods.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-xs"
                        >
                          {item}
                          <button
                            type="button"
                            onClick={() =>
                              setProfile((p) => ({
                                ...p,
                                dislikedFoods: p.dislikedFoods.filter(
                                  (x) => x !== item
                                ),
                              }))
                            }
                            aria-label={`Remove ${item}`}
                            className="text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">
                    Cuisine Preferences (includes Indian options)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {CUISINE_OPTIONS.map((c) => {
                      const active = profile.cuisines.includes(c.value);
                      return (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() =>
                            setProfile((p) => ({
                              ...p,
                              cuisines: toggleArrayItem(p.cuisines, c.value),
                            }))
                          }
                          className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            active
                              ? "border-[var(--olive)] bg-[var(--olive)] text-white"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-sm font-medium">Budget</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {BUDGET_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setProfile((p) => ({ ...p, budget: opt.value }))
                        }
                        className={`rounded-md border p-3 text-left cursor-pointer ${
                          profile.budget === opt.value
                            ? "border-[var(--terracotta)] bg-[var(--surface-alt)]"
                            : "border-[var(--border)] bg-[var(--bg)]"
                        }`}
                      >
                        <div className="text-sm font-semibold">{opt.label}</div>
                        <div className="text-xs text-[var(--muted)] mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs font-medium text-[var(--terracotta)]">
                {errorMsg}
              </p>
            )}

            <div className="pt-4 border-t-2 border-[var(--border)] flex items-center justify-between">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-5 py-2 text-xs font-bold cursor-pointer"
              >
                {step < (quickMode ? 2 : 4) ? (
                  <>
                    Continue
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Generate My Plan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
