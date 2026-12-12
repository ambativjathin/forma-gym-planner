"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Database,
  Download,
  Dumbbell,
  Moon,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  Repeat,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  DayOfWeek,
  ExerciseItem,
  MuscleGroup,
  SplitId,
  UserProfile,
  WeeklySchedule,
  WorkoutSession,
} from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { recommendSplits } from "@/lib/rules/splitRecommender";
import {
  buildRestDayRecoveryExercises,
  buildTargetedWarmUp,
  generateSplitSessions,
  getSwapAlternatives,
  pickExercisesForMuscles,
  toExerciseItem,
} from "@/lib/workouts/planGenerator";
import { EXERCISE_CATALOG } from "@/lib/workouts/exerciseCatalog";
import { analyzeScheduleWarnings } from "@/lib/workouts/scheduleWarnings";
import {
  applySplitToSchedules,
  buildScheduleFromSessions,
  deduplicateSchedules,
  formatSplitScheduleName,
  getCanonicalDaysForSplit,
} from "@/lib/workouts/scheduleManager";
import { useAuthScope } from "./AuthProvider";
import { BodyDiagram } from "./BodyDiagram";
import { ExerciseVideoPanel } from "./ExerciseVideoPanel";

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "mon", label: "Mon" },
  { value: "tue", label: "Tue" },
  { value: "wed", label: "Wed" },
  { value: "thu", label: "Thu" },
  { value: "fri", label: "Fri" },
  { value: "sat", label: "Sat" },
  { value: "sun", label: "Sun" },
];

function getWorkoutTypeBadge(name: string): {
  label: string;
  bgClass: string;
} {
  const lower = name.toLowerCase();
  if (lower.includes("push")) {
    return { label: "PUSH", bgClass: "bg-[var(--terracotta)] text-[#141414]" };
  }
  if (lower.includes("pull")) {
    return { label: "PULL", bgClass: "bg-[var(--dusty-blue)] text-[#141414]" };
  }
  if (lower.includes("legs")) {
    return { label: "LEGS", bgClass: "bg-[var(--olive)] text-[#141414]" };
  }
  if (lower.includes("upper")) {
    return { label: "UPPER", bgClass: "bg-[var(--mustard)] text-[#141414]" };
  }
  if (lower.includes("lower")) {
    return { label: "LOWER", bgClass: "bg-[var(--olive)] text-[#141414]" };
  }
  if (lower.includes("full")) {
    return { label: "FULL BODY", bgClass: "bg-[var(--dusty-blue)] text-[#141414]" };
  }
  return { label: "CUSTOM", bgClass: "bg-[var(--mustard)] text-[#141414]" };
}

function getTodayDayOfWeek(): DayOfWeek {
  const map: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  return map[new Date().getDay()] ?? "mon";
}

function formatSessionText(session: WorkoutSession, dayLabel?: string): string {
  const lines: string[] = [
    `============================================================`,
    `${dayLabel ? `[${dayLabel.toUpperCase()}] ` : ""}${session.name}`,
    `Focus: ${session.focusMuscles.join(", ")} | Est. ${session.estimatedMinutes} min`,
    `============================================================`,
    ``,
    `WARM-UP:`,
    ...session.warmUp.map((w) => `  - ${w}`),
    ``,
    `EXERCISES:`,
    ...session.exercises.map(
      (ex, i) =>
        `  ${i + 1}. ${ex.name} (${ex.primaryMuscle})\n` +
        `     Sets: ${ex.sets} | Reps: ${ex.reps} | Weight: ${ex.weightKg ?? 0} kg | Rest: ${ex.restSeconds}s\n` +
        `     Cues: ${ex.formCues.join("; ")}`
    ),
    ``,
    `PROGRESSIVE OVERLOAD:`,
    `  ${session.progressiveOverloadNote}`,
    ``,
    `COOL-DOWN:`,
    ...session.coolDown.map((c) => `  - ${c}`),
    ``,
  ];
  return lines.join("\n");
}

function triggerTextDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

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
  cuisines: ["north_indian"],
  budget: "moderate",
  onboardingCompleted: false,
  updatedAt: new Date().toISOString(),
};

export function WorkoutsWorkspace() {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
  const { userScope } = useAuthScope();
  const rootRef = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<UserProfile>(FALLBACK_PROFILE);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [trainingDays, setTrainingDays] = useState(4);
  const [selectedSplit, setSelectedSplit] = useState<SplitId>("upper_lower");
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [schedules, setSchedules] = useState<WeeklySchedule[]>([]);
  const [selectedMuscles, setSelectedMuscles] = useState<MuscleGroup[]>([
    "chest",
    "back",
  ]);
  const [activeVideoExercise, setActiveVideoExercise] =
    useState<ExerciseItem | null>(null);
  const [swapTarget, setSwapTarget] = useState<{
    sessionId: string;
    exercise: ExerciseItem;
  } | null>(null);
  const [wgerSource, setWgerSource] = useState<string>("Loading wger API...");
  const [newCustomName, setNewCustomName] = useState("");
  const [addExSessionId, setAddExSessionId] = useState<string | null>(null);
  const [renamingScheduleId, setRenamingScheduleId] = useState<string | null>(
    null
  );
  const [renameDraft, setRenameDraft] = useState("");
  const [sessionViewMode, setSessionViewMode] = useState<"daily" | "all">(
    "daily"
  );
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() =>
    getTodayDayOfWeek()
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const savedProfile = fitnessRepo.getProfile(userScope);
    if (!savedProfile?.onboardingCompleted) {
      setHasSavedProfile(false);
      setHydrated(true);
      return;
    }
    const activeProf = savedProfile;
    setProfile(activeProf);
    setHasSavedProfile(true);
    setTrainingDays(activeProf.trainingDaysPerWeek);

    const rec = recommendSplits({
      trainingDaysPerWeek: activeProf.trainingDaysPerWeek,
      experience: activeProf.experience,
      goal: activeProf.goal,
      minutesPerSession: activeProf.minutesPerSession,
      priorityMuscles: activeProf.priorityMuscles,
      age: activeProf.age,
      injuries: activeProf.injuries,
      medicalConditions: activeProf.medicalConditions,
    });

    const savedSplit =
      fitnessRepo.getSelectedSplit(userScope) ?? rec.recommendedSplitId;
    setSelectedSplit(savedSplit);

    let savedSessions = fitnessRepo.getSessions(userScope);
    if (savedSessions.length === 0) {
      savedSessions = generateSplitSessions(savedSplit, activeProf);
      fitnessRepo.saveSessions(userScope, savedSessions);
    } else {
      // Upgrade any legacy generic warm-ups to muscle-specific warm-up drills
      let migrated = false;
      savedSessions = savedSessions.map((sess) => {
        const first = sess.warmUp[0] ?? "";
        if (
          first.startsWith("5 min brisk incline") ||
          first === "5 min general warm-up" ||
          first === "5 min light cardio"
        ) {
          migrated = true;
          const muscles =
            sess.focusMuscles.length > 0
              ? sess.focusMuscles
              : Array.from(new Set(sess.exercises.map((e) => e.primaryMuscle)));
          return {
            ...sess,
            warmUp: buildTargetedWarmUp(muscles),
          };
        }
        return sess;
      });
      if (migrated) {
        fitnessRepo.saveSessions(userScope, savedSessions);
      }
    }
    setSessions(savedSessions);

    let savedSchedules = fitnessRepo.getSchedules(userScope);
    if (savedSchedules.length === 0) {
      const canonical = getCanonicalDaysForSplit(
        savedSplit,
        activeProf.trainingDaysPerWeek
      );
      const initialSched = buildScheduleFromSessions(
        formatSplitScheduleName(savedSplit, canonical),
        savedSplit,
        canonical,
        activeProf.preferredDays,
        savedSessions,
        true
      );
      savedSchedules = [initialSched];
      fitnessRepo.saveSchedules(userScope, savedSchedules);
    } else {
      const { schedules: deduped, changed } = deduplicateSchedules(
        savedSchedules,
        savedSessions
      );
      savedSchedules = deduped;
      if (changed) {
        fitnessRepo.saveSchedules(userScope, savedSchedules);
      }
    }
    setSchedules(savedSchedules);
    setHydrated(true);
  }, [userScope]);

  useEffect(() => {
    fetch("/api/exercises")
      .then((r) => r.json())
      .then((d: { wger?: { source?: string } }) => {
        if (d.wger?.source) setWgerSource(d.wger.source);
      })
      .catch(() => {
        setWgerSource("Curated ACSM/NSCA Catalog (offline fallback)");
      });
  }, []);

  const recommendation = useMemo(
    () =>
      recommendSplits({
        trainingDaysPerWeek: trainingDays,
        experience: profile.experience,
        goal: profile.goal,
        minutesPerSession: profile.minutesPerSession,
        priorityMuscles: profile.priorityMuscles,
        age: profile.age,
        injuries: profile.injuries,
        medicalConditions: profile.medicalConditions,
      }),
    [trainingDays, profile]
  );

  const activeSchedule = useMemo(
    () => schedules.find((s) => s.isActive) ?? schedules[0] ?? null,
    [schedules]
  );

  const scheduleWarnings = useMemo(() => {
    if (!activeSchedule) return [];
    return analyzeScheduleWarnings(activeSchedule, sessions);
  }, [activeSchedule, sessions]);

  useGSAP(
    () => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduced || !rootRef.current) return;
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
    { scope: rootRef, dependencies: [hydrated] }
  );

  const persistSessions = (next: WorkoutSession[]) => {
    setSessions(next);
    fitnessRepo.saveSessions(userScope, next);
  };

  const persistSchedules = (next: WeeklySchedule[]) => {
    setSchedules(next);
    fitnessRepo.saveSchedules(userScope, next);
  };

  const handleTrainingDaysChange = (days: number) => {
    setTrainingDays(days);
    const updatedProfile = { ...profile, trainingDaysPerWeek: days };
    setProfile(updatedProfile);
    if (hasSavedProfile) {
      fitnessRepo.saveProfile(userScope, updatedProfile);
    }
    const newRec = recommendSplits({
      trainingDaysPerWeek: days,
      experience: updatedProfile.experience,
      goal: updatedProfile.goal,
      minutesPerSession: updatedProfile.minutesPerSession,
      priorityMuscles: updatedProfile.priorityMuscles,
      age: updatedProfile.age,
      injuries: updatedProfile.injuries,
      medicalConditions: updatedProfile.medicalConditions,
    });
    setSelectedSplit(newRec.recommendedSplitId);
    fitnessRepo.saveSelectedSplit(userScope, newRec.recommendedSplitId);
  };

  const handleApplySplit = (splitId: SplitId) => {
    const canonicalDays = getCanonicalDaysForSplit(splitId, trainingDays);
    setTrainingDays(canonicalDays);
    setSelectedSplit(splitId);
    fitnessRepo.saveSelectedSplit(userScope, splitId);

    const updatedProfile = { ...profile, trainingDaysPerWeek: canonicalDays };
    setProfile(updatedProfile);
    if (hasSavedProfile) {
      fitnessRepo.saveProfile(userScope, updatedProfile);
    }

    const customOnly = sessions.filter((s) => s.isCustom);
    const generated = generateSplitSessions(splitId, updatedProfile);
    const nextSessions = [...generated, ...customOnly];
    persistSessions(nextSessions);

    const nextSchedules = applySplitToSchedules(
      schedules,
      splitId,
      canonicalDays,
      updatedProfile.preferredDays,
      generated
    );
    persistSchedules(nextSchedules);
  };

  const handleGenerateFromDiagram = () => {
    if (selectedMuscles.length === 0) return;
    const exercises = pickExercisesForMuscles(selectedMuscles, profile);
    const now = new Date().toISOString();
    const newSession: WorkoutSession = {
      id: `custom_diag_${Date.now().toString(36)}`,
      name: `Targeted: ${selectedMuscles
        .slice(0, 3)
        .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
        .join(" / ")}${selectedMuscles.length > 3 ? " +" : ""}`,
      focusMuscles: selectedMuscles,
      warmUp: buildTargetedWarmUp(selectedMuscles),
      exercises,
      coolDown: ["3 min easy walk + gentle stretch"],
      progressiveOverloadNote:
        "Add 1–2 reps per set each week before increasing load.",
      estimatedMinutes: profile.minutesPerSession,
      isCustom: true,
      createdAt: now,
      updatedAt: now,
    };
    persistSessions([newSession, ...sessions]);
  };

  const handleCreateBlankSession = () => {
    const title = newCustomName.trim() || "Custom Session";
    const now = new Date().toISOString();
    const firstEx = toExerciseItem(EXERCISE_CATALOG[0], profile);
    const focus: MuscleGroup[] = selectedMuscles.length
      ? selectedMuscles
      : ["chest"];
    const newSession: WorkoutSession = {
      id: `custom_${Date.now().toString(36)}`,
      name: title,
      focusMuscles: focus,
      warmUp: buildTargetedWarmUp(focus),
      exercises: [firstEx],
      coolDown: ["3 min cool-down stretch"],
      progressiveOverloadNote: "Track reps and weight weekly.",
      estimatedMinutes: profile.minutesPerSession,
      isCustom: true,
      createdAt: now,
      updatedAt: now,
    };
    persistSessions([newSession, ...sessions]);
    setNewCustomName("");
  };

  const duplicateSession = (sess: WorkoutSession) => {
    const now = new Date().toISOString();
    const copy: WorkoutSession = {
      ...sess,
      id: `copy_${Date.now().toString(36)}`,
      name: `${sess.name} (Copy)`,
      isCustom: true,
      createdAt: now,
      updatedAt: now,
    };
    persistSessions([copy, ...sessions]);
  };

  const deleteSession = (id: string) => {
    persistSessions(sessions.filter((s) => s.id !== id));
  };

  const updateExerciseInSession = (
    sessionId: string,
    exerciseId: string,
    patch: Partial<ExerciseItem>
  ) => {
    persistSessions(
      sessions.map((s) =>
        s.id !== sessionId
          ? s
          : {
              ...s,
              exercises: s.exercises.map((ex) =>
                ex.id === exerciseId ? { ...ex, ...patch } : ex
              ),
              updatedAt: new Date().toISOString(),
            }
      )
    );
  };

  const moveExercise = (sessionId: string, index: number, dir: -1 | 1) => {
    persistSessions(
      sessions.map((s) => {
        if (s.id !== sessionId) return s;
        const target = index + dir;
        if (target < 0 || target >= s.exercises.length) return s;
        const nextEx = [...s.exercises];
        const [moved] = nextEx.splice(index, 1);
        nextEx.splice(target, 0, moved);
        return { ...s, exercises: nextEx, updatedAt: new Date().toISOString() };
      })
    );
  };

  const removeExercise = (sessionId: string, exerciseId: string) => {
    persistSessions(
      sessions.map((s) =>
        s.id !== sessionId
          ? s
          : {
              ...s,
              exercises: s.exercises.filter((e) => e.id !== exerciseId),
              updatedAt: new Date().toISOString(),
            }
      )
    );
  };

  const addCatalogExerciseToSession = (
    sessionId: string,
    catalogId: string
  ) => {
    const found = EXERCISE_CATALOG.find((c) => c.id === catalogId);
    if (!found) return;
    const item = toExerciseItem(found, profile);
    persistSessions(
      sessions.map((s) =>
        s.id !== sessionId
          ? s
          : {
              ...s,
              exercises: [...s.exercises, item],
              updatedAt: new Date().toISOString(),
            }
      )
    );
    setAddExSessionId(null);
  };

  const updateScheduleDay = (
    day: DayOfWeek,
    type: "workout" | "rest" | "recovery",
    sessionId?: string
  ) => {
    if (!activeSchedule) return;
    const updated: WeeklySchedule = {
      ...activeSchedule,
      days: {
        ...activeSchedule.days,
        [day]: { type, sessionId: type === "workout" ? sessionId : undefined },
      },
      updatedAt: new Date().toISOString(),
    };
    persistSchedules(
      schedules.map((s) => (s.id === activeSchedule.id ? updated : s))
    );
  };

  const createNewSchedule = () => {
    const sched = buildScheduleFromSessions(
      `Schedule ${schedules.length + 1}`,
      selectedSplit,
      trainingDays,
      profile.preferredDays,
      sessions,
      true
    );
    persistSchedules([
      sched,
      ...schedules.map((s) => ({ ...s, isActive: false })),
    ]);
  };

  const activateSchedule = (id: string) => {
    persistSchedules(
      schedules.map((s) => ({ ...s, isActive: s.id === id }))
    );
  };

  const deleteSchedule = (id: string) => {
    if (schedules.length <= 1) return;
    const remaining = schedules.filter((s) => s.id !== id);
    const hasActive = remaining.some((s) => s.isActive);
    const next = hasActive
      ? remaining
      : remaining.map((s, idx) => ({ ...s, isActive: idx === 0 }));
    persistSchedules(next);
  };

  const renameSchedule = (id: string, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed) {
      setRenamingScheduleId(null);
      return;
    }
    persistSchedules(
      schedules.map((s) =>
        s.id === id
          ? { ...s, name: trimmed, updatedAt: new Date().toISOString() }
          : s
      )
    );
    setRenamingScheduleId(null);
  };

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-72 rounded bg-[var(--surface-alt)]" />
        <div className="h-64 rounded-lg bg-[var(--surface-alt)]" />
      </div>
    );
  }

  if (!hasSavedProfile) {
    return (
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4 max-w-xl mx-auto my-8">
        <h1 className="font-display text-2xl font-semibold">
          Complete your profile first
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Forma never guesses your age, height, weight, injuries, or equipment.
          Enter your details in the 4-step builder to generate your split and
          workouts.
        </p>
        <Link
          href="/#plan-builder"
          className="inline-flex items-center rounded-md bg-[var(--terracotta)] hover:bg-[var(--terracotta-hover)] text-white px-5 py-2.5 text-sm font-semibold transition-colors"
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
          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider bg-[var(--mustard)] text-[#141414] rounded-[2px]">
            Training Architecture
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Workouts &amp; Smart Split Recommender
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Cross-referenced with WHO, ACSM, and hypertrophy volume research.
            {profile.injuries.length > 0 && (
              <>
                {" "}
                Filtering out exercises conflicting with:{" "}
                <strong className="text-[var(--ink)]">
                  {profile.injuries.join(", ")}
                </strong>
                .
              </>
            )}
          </p>
        </div>
      </section>

      {/* 1. Smart Split Recommender */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">
              Smart Split Recommender
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              {recommendation.summaryReason}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs">
              <span className="text-[var(--muted)]">Experience:</span>
              <select
                aria-label="Experience level"
                value={profile.experience}
                onChange={(e) => {
                  const nextExp = e.target.value as UserProfile["experience"];
                  const updatedProfile = { ...profile, experience: nextExp };
                  setProfile(updatedProfile);
                  if (hasSavedProfile) {
                    fitnessRepo.saveProfile(userScope, updatedProfile);
                  }
                  const newRec = recommendSplits({
                    trainingDaysPerWeek: trainingDays,
                    experience: nextExp,
                    goal: updatedProfile.goal,
                    minutesPerSession: updatedProfile.minutesPerSession,
                    priorityMuscles: updatedProfile.priorityMuscles,
                    age: updatedProfile.age,
                    injuries: updatedProfile.injuries,
                    medicalConditions: updatedProfile.medicalConditions,
                  });
                  setSelectedSplit(newRec.recommendedSplitId);
                  fitnessRepo.saveSelectedSplit(
                    userScope,
                    newRec.recommendedSplitId
                  );
                }}
                className="nb-input px-2.5 py-1.5 text-xs font-bold"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[var(--muted)]">Days/week:</span>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleTrainingDaysChange(d)}
                    className={`nb-btn h-8 w-8 font-mono text-xs font-bold cursor-pointer ${
                      trainingDays === d
                        ? "bg-[var(--terracotta)] text-[#141414]"
                        : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--mustard)] hover:text-[#141414]"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {recommendation.sevenDayWarning && (
          <div className="nb-card bg-[var(--mustard)] text-[#141414] p-3.5 flex items-start gap-2.5 text-xs font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{recommendation.sevenDayWarning}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...recommendation.comparisons]
            .sort((a, b) => (a.recommended === b.recommended ? 0 : a.recommended ? -1 : 1))
            .map((split) => {
            const isSelected = selectedSplit === split.id;
            return (
              <div
                key={split.id}
                className="nb-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-lg font-bold">
                      {split.name}
                    </h3>
                    <div className="flex flex-wrap gap-1 justify-end">
                      {split.recommended && (
                        <span className="inline-flex items-center gap-1 rounded-[2px] bg-[var(--terracotta)] text-[#141414] px-2 py-0.5 text-[10px] font-mono font-bold uppercase">
                          <Sparkles className="h-3 w-3" />
                          Recommended
                        </span>
                      )}
                      {!split.suitable && (
                        <span className="rounded-[2px] bg-[var(--surface-alt)] px-2 py-0.5 text-[10px] font-mono font-bold text-[var(--muted)]">
                          Optional
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[var(--muted)]">{split.reason}</p>

                  <div className="text-xs font-mono font-bold text-[var(--ink)] bg-[var(--surface-alt)] rounded-[4px] px-3 py-2">
                    Frequency: {split.frequencyPerMuscle} · {split.daysPerWeek}{" "}
                    days/wk
                  </div>

                  <details className="group text-xs">
                    <summary className="cursor-pointer font-medium text-[var(--muted)] hover:text-[var(--ink)] select-none">
                      View pros, cons &amp; weekly sets
                    </summary>
                    <div className="mt-2.5 space-y-2.5">
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--olive)]">
                          Pros
                        </p>
                        <ul className="text-xs text-[var(--muted)] list-disc list-inside space-y-0.5">
                          {split.pros.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--terracotta)]">
                          Cons
                        </p>
                        <ul className="text-xs text-[var(--muted)] list-disc list-inside space-y-0.5">
                          {split.cons.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <p className="text-[11px] font-mono text-[var(--muted)] mb-1">
                          Est. Weekly Sets:
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              "chest",
                              "back",
                              "shoulders",
                              "quads",
                              "hamstrings",
                            ] as MuscleGroup[]
                          ).map((m) => (
                            <span
                              key={m}
                              className="capitalize rounded bg-[var(--bg)] px-1.5 py-0.5 text-[10px] font-mono"
                            >
                              {m}: {split.weeklySetsPerMuscle[m]}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </details>
                </div>

                <div className="space-y-2 pt-3 border-t-2 border-[var(--border)]">
                  <p className="text-[10px] text-[var(--muted)]">
                    Sources: {split.citations.join(" · ")}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleApplySplit(split.id)}
                    className={`nb-btn w-full py-2 text-xs font-bold cursor-pointer ${
                      isSelected
                        ? "bg-[var(--olive)] text-[#141414]"
                        : "bg-[var(--surface-alt)] text-[var(--ink)] hover:bg-[var(--mustard)] hover:text-[#141414]"
                    }`}
                  >
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="h-3.5 w-3.5" />
                        Active Split (Regenerate)
                      </span>
                    ) : (
                      "Choose This Split"
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Interactive Body Diagram */}
      <section className="border-t-[3px] border-[var(--border)] pt-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">
              Interactive Muscle Selector
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Click muscles on the front or back diagram to build a targeted
              session.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateFromDiagram}
            disabled={selectedMuscles.length === 0}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Dumbbell className="h-3.5 w-3.5" />
            Generate Targeted Session ({selectedMuscles.length})
          </button>
        </div>

        <BodyDiagram
          selectedMuscles={selectedMuscles}
          onToggleMuscle={(m) =>
            setSelectedMuscles((prev) =>
              prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
            )
          }
        />
      </section>

      {/* 3. Weekly Schedules & Non-Blocking Warnings */}
      <section className="border-t-[3px] border-[var(--border)] pt-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">
              Weekly Schedules
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Build multiple weekly schedules, rename or delete them, switch the
              active one, and review recovery warnings.
            </p>
          </div>
          <button
            type="button"
            onClick={createNewSchedule}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--dusty-blue)] text-[#141414] px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Schedule
          </button>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {schedules.map((sched) => (
            <div
              key={sched.id}
              className={`nb-btn inline-flex items-center overflow-hidden ${
                sched.isActive
                  ? "bg-[var(--mustard)] text-[#141414]"
                  : "bg-[var(--surface)] text-[var(--ink)]"
              }`}
            >
              {renamingScheduleId === sched.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    renameSchedule(sched.id, renameDraft);
                  }}
                  className="flex items-center px-2 py-1 gap-1"
                >
                  <input
                    type="text"
                    autoFocus
                    aria-label="Schedule name"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => renameSchedule(sched.id, renameDraft)}
                    className="w-36 rounded-[2px] border-2 border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs text-[var(--ink)]"
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => activateSchedule(sched.id)}
                  className="px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  {sched.name} {sched.isActive ? "· Active" : ""}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setRenamingScheduleId(sched.id);
                  setRenameDraft(sched.name);
                }}
                aria-label={`Rename ${sched.name}`}
                title={`Rename ${sched.name}`}
                className="px-2 py-1.5 border-l-2 border-[var(--border)] cursor-pointer hover:opacity-75"
              >
                <Pencil className="h-3 w-3" />
              </button>
              {schedules.length > 1 && (
                <button
                  type="button"
                  onClick={() => deleteSchedule(sched.id)}
                  aria-label={`Delete ${sched.name}`}
                  title={`Delete ${sched.name}`}
                  className="px-2 py-1.5 border-l-2 border-[var(--border)] cursor-pointer hover:bg-[var(--terracotta)] hover:text-[#141414]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {scheduleWarnings.length > 0 && (
          <div className="space-y-2">
            {scheduleWarnings.map((w) => (
              <div
                key={w.id}
                className="rounded-[4px] border-l-4 border-[var(--terracotta)] bg-[var(--surface-alt)] px-3.5 py-2.5 flex items-start gap-2.5 text-xs"
              >
                <AlertTriangle className="h-4 w-4 text-[var(--terracotta)] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-bold">{w.title}:</strong>{" "}
                  <span className="text-[var(--muted)]">{w.message}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeSchedule && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
            {DAYS.map((d) => {
              const slot = activeSchedule.days[d.value] ?? { type: "rest" };
              return (
                <div
                  key={d.value}
                  className="nb-card p-3 space-y-2"
                >
                  <div className="text-xs font-mono uppercase font-bold">
                    {d.label}
                  </div>
                  <select
                    aria-label={`${d.label} day type`}
                    value={slot.type}
                    onChange={(e) => {
                      const nextType = e.target.value as
                        | "workout"
                        | "rest"
                        | "recovery";
                      updateScheduleDay(
                        d.value,
                        nextType,
                        nextType === "workout" ? sessions[0]?.id : undefined
                      );
                    }}
                    className="nb-input w-full px-2 py-1 text-xs font-medium"
                  >
                    <option value="workout">Workout</option>
                    <option value="rest">Rest Day</option>
                    <option value="recovery">Light Recovery</option>
                  </select>
                  {slot.type === "workout" && (
                    <select
                      aria-label={`${d.label} session`}
                      value={slot.sessionId || ""}
                      onChange={(e) =>
                        updateScheduleDay(d.value, "workout", e.target.value)
                      }
                      className="nb-input w-full px-2 py-1 text-xs font-medium"
                    >
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Daily Workout Planner & Sessions */}
      <section className="border-t-[3px] border-[var(--border)] pt-8 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">
              Daily Workout Planner
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              View today&apos;s scheduled workout by day, download your workout
              sheet, or switch to All Sessions to manage templates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-[4px] border-[3px] border-[var(--border)] overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setSessionViewMode("daily")}
                className={`px-3 py-1.5 font-bold cursor-pointer ${
                  sessionViewMode === "daily"
                    ? "bg-[var(--terracotta)] text-[#141414]"
                    : "bg-[var(--surface)] text-[var(--ink)]"
                }`}
              >
                Daily Planner
              </button>
              <button
                type="button"
                onClick={() => setSessionViewMode("all")}
                className={`px-3 py-1.5 font-bold border-l-[3px] border-[var(--border)] cursor-pointer ${
                  sessionViewMode === "all"
                    ? "bg-[var(--terracotta)] text-[#141414]"
                    : "bg-[var(--surface)] text-[var(--ink)]"
                }`}
              >
                All Sessions ({sessions.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!activeSchedule) return;
                const sessionMap = new Map(sessions.map((s) => [s.id, s]));
                const fullText = DAYS.map((d) => {
                  const slot = activeSchedule.days[d.value];
                  if (slot?.type === "workout" && slot.sessionId) {
                    const sess = sessionMap.get(slot.sessionId);
                    if (sess) return formatSessionText(sess, d.label);
                  }
                  return `=== ${d.label.toUpperCase()} ===\n${
                    slot?.type === "recovery" ? "Light Recovery" : "Rest Day"
                  }\n`;
                }).join("\n");
                triggerTextDownload("forma-weekly-workouts.txt", fullText);
              }}
              className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Download Week
            </button>

            <input
              type="text"
              value={newCustomName}
              onChange={(e) => setNewCustomName(e.target.value)}
              placeholder="New custom session name..."
              className="nb-input w-56 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleCreateBlankSession}
              className="nb-btn inline-flex items-center gap-1.5 bg-[var(--olive)] text-[#141414] px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Session
            </button>
          </div>
        </div>

        {sessionViewMode === "daily" && activeSchedule && (
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d) => {
              const slot = activeSchedule.days[d.value];
              const isSelected = selectedDay === d.value;
              const isWorkout = slot?.type === "workout";
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setSelectedDay(d.value)}
                  className={`nb-btn px-3.5 py-2 text-xs font-bold cursor-pointer ${
                    isSelected
                      ? "bg-[var(--terracotta)] text-[#141414]"
                      : "bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--mustard)] hover:text-[#141414]"
                  }`}
                >
                  <span className="font-mono uppercase">{d.label}</span>
                  <span className="ml-1.5 opacity-85">
                    · {isWorkout ? "Workout" : slot?.type === "recovery" ? "Recovery" : "Rest"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {(() => {
          const displayedSessions: WorkoutSession[] =
            sessionViewMode === "all"
              ? sessions
              : (() => {
                  const slot = activeSchedule?.days[selectedDay];
                  if (slot?.type === "workout") {
                    const found = slot.sessionId
                      ? sessions.find((s) => s.id === slot.sessionId)
                      : undefined;
                    return found ? [found] : sessions[0] ? [sessions[0]] : [];
                  }
                  return [];
                })();

          if (sessionViewMode === "daily" && displayedSessions.length === 0) {
            const slot = activeSchedule?.days[selectedDay];
            const recoveryDrills = buildRestDayRecoveryExercises(
              profile.injuries,
              profile.priorityMuscles
            );
            return (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Moon className="h-5 w-5 text-[var(--olive)] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-display text-lg font-semibold capitalize">
                        {DAYS.find((d) => d.value === selectedDay)?.label} —{" "}
                        {slot?.type === "recovery" ? "Light Recovery" : "Rest Day"}
                      </h3>
                      <p className="text-xs text-[var(--muted)] mt-1">
                        Optional active recovery drills tailored to your
                        injuries and priority muscles (skip if feeling deeply
                        fatigued).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSessionViewMode("all")}
                    className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-medium hover:border-[var(--ink)] cursor-pointer shrink-0"
                  >
                    Browse All Sessions
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {recoveryDrills.map((drill, i) => (
                    <div
                      key={i}
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">
                          {drill.name}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono text-[var(--olive)]">
                            {drill.prescription}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveVideoExercise({
                                id: `recovery_${i}`,
                                name: drill.name,
                                primaryMuscle: profile.priorityMuscles[0] ?? "core",
                                secondaryMuscles: [],
                                equipment: ["bodyweight"],
                                sets: 2,
                                reps: drill.prescription,
                                restSeconds: 30,
                                formCues: [
                                  drill.reason,
                                  "Move slowly within a pain-free range of motion",
                                ],
                                commonMistakes: [
                                  "Forcing end-range stretch into sharp pain",
                                  "Holding breath instead of breathing steadily",
                                ],
                                contraindicatedInjuries: [],
                                source: "Active Recovery & Mobility Guide",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] hover:border-[var(--terracotta)] cursor-pointer"
                          >
                            <PlayCircle className="h-3 w-3 text-[var(--terracotta)]" />
                            Demo
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-[var(--muted)]">
                        {drill.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          return (
            <div className="space-y-5">
              {displayedSessions.map((session) => {
                const badge = getWorkoutTypeBadge(session.name);
                return (
            <div
              key={session.id}
              className="nb-card p-5 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--border)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold uppercase ${badge.bgClass}`}
                    >
                      {badge.label}
                    </span>
                    <h3 className="font-display text-xl font-bold">
                      {session.name}
                    </h3>
                    {session.isCustom && (
                      <span className="rounded-[2px] bg-[var(--surface-alt)] px-2 py-0.5 text-[10px] font-mono font-bold uppercase">
                        Custom
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--muted)] mt-1 capitalize">
                    Focus: {session.focusMuscles.join(", ")} · ~
                    {session.estimatedMinutes} min
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/workouts/live?sessionId=${encodeURIComponent(session.id)}`}
                    className="nb-btn inline-flex items-center gap-1 bg-[var(--olive)] text-[#141414] px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Start Live
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      triggerTextDownload(
                        `${session.name
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")}.txt`,
                        formatSessionText(
                          session,
                          sessionViewMode === "daily" ? selectedDay : undefined
                        )
                      )
                    }
                    title="Download workout"
                    className="nb-btn inline-flex items-center gap-1 bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateSession(session)}
                    title="Duplicate session"
                    className="nb-btn inline-flex items-center gap-1 bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSession(session.id)}
                    title="Delete session"
                    className="nb-btn inline-flex items-center gap-1 bg-[var(--terracotta)] text-[#141414] px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Warm-up & Overload (flat colour blocks, no nested card borders) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-[4px] bg-[var(--surface-alt)] p-3.5">
                  <span className="inline-block px-1.5 py-0.5 rounded-[2px] bg-[var(--olive)] text-[#141414] font-mono font-bold uppercase text-[10px]">
                    Warm-Up
                  </span>
                  <ul className="mt-2 text-[var(--ink)] space-y-1.5">
                    {session.warmUp.map((w, i) => {
                      const cleanName = w.split("—")[0].split("(")[0].trim();
                      return (
                        <li
                          key={i}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="leading-snug">• {w}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveVideoExercise({
                                id: `warmup_${session.id}_${i}`,
                                name: `${cleanName} warm up`,
                                primaryMuscle:
                                  session.focusMuscles[0] ?? "shoulders",
                                secondaryMuscles: session.focusMuscles.slice(1),
                                equipment: ["bodyweight"],
                                sets: 2,
                                reps: "8–12",
                                restSeconds: 30,
                                formCues: [
                                  "Keep reps controlled and pain-free",
                                  "Focus on full joint range of motion to prepare working muscles",
                                ],
                                commonMistakes: [
                                  "Rushing through warm-up reps",
                                  "Using heavy resistance before tissues are warm",
                                ],
                                contraindicatedInjuries: [],
                                source: "Dynamic Warm-Up Protocol",
                              })
                            }
                            className="nb-btn inline-flex items-center gap-1 bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink)] cursor-pointer shrink-0"
                          >
                            <PlayCircle className="h-3 w-3" />
                            Demo
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="rounded-[4px] bg-[var(--surface-alt)] p-3.5">
                  <span className="inline-block px-1.5 py-0.5 rounded-[2px] bg-[var(--dusty-blue)] text-[#141414] font-mono font-bold uppercase text-[10px]">
                    Progressive Overload
                  </span>
                  <p className="mt-2 text-[var(--ink)]">
                    {session.progressiveOverloadNote}
                  </p>
                </div>
              </div>

              {/* Exercises List (flat dividers, no nested bordered cards) */}
              <div className="divide-y-2 divide-[var(--border)] border-t-2 border-b-2 border-[var(--border)]">
                {session.exercises.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--muted)]">
                          {idx + 1}.
                        </span>
                        <span className="text-sm font-bold">{ex.name}</span>
                        <span className="rounded-[2px] bg-[var(--surface-alt)] px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase">
                          {ex.primaryMuscle}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1 text-xs font-medium">
                        <span className="text-[var(--muted)]">Sets</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={ex.sets}
                          onChange={(e) =>
                            updateExerciseInSession(session.id, ex.id, {
                              sets: Number(e.target.value) || 1,
                            })
                          }
                          className="nb-input w-12 px-1.5 py-1 font-mono text-xs"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-xs font-medium">
                        <span className="text-[var(--muted)]">Reps</span>
                        <input
                          type="text"
                          value={ex.reps}
                          onChange={(e) =>
                            updateExerciseInSession(session.id, ex.id, {
                              reps: e.target.value,
                            })
                          }
                          className="nb-input w-16 px-1.5 py-1 font-mono text-xs"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-xs font-medium">
                        <span className="text-[var(--muted)]">kg</span>
                        <input
                          type="number"
                          min={0}
                          step={2.5}
                          value={ex.weightKg ?? 0}
                          onChange={(e) =>
                            updateExerciseInSession(session.id, ex.id, {
                              weightKg: Number(e.target.value) || 0,
                            })
                          }
                          className="nb-input w-16 px-1.5 py-1 font-mono text-xs"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-xs font-medium">
                        <span className="text-[var(--muted)]">Rest(s)</span>
                        <input
                          type="number"
                          min={15}
                          step={15}
                          value={ex.restSeconds}
                          onChange={(e) =>
                            updateExerciseInSession(session.id, ex.id, {
                              restSeconds: Number(e.target.value) || 60,
                            })
                          }
                          className="nb-input w-16 px-1.5 py-1 font-mono text-xs"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => setActiveVideoExercise(ex)}
                        className="nb-btn inline-flex items-center gap-1 bg-[var(--surface)] px-2.5 py-1 text-xs font-bold cursor-pointer"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Demo
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSwapTarget({ sessionId: session.id, exercise: ex })
                        }
                        className="nb-btn inline-flex items-center gap-1 bg-[var(--surface)] px-2.5 py-1 text-xs font-bold cursor-pointer"
                      >
                        <Repeat className="h-3.5 w-3.5" />
                        Swap
                      </button>

                      <button
                        type="button"
                        onClick={() => moveExercise(session.id, idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="nb-btn p-1 bg-[var(--surface)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveExercise(session.id, idx, 1)}
                        disabled={idx === session.exercises.length - 1}
                        aria-label="Move down"
                        className="nb-btn p-1 bg-[var(--surface)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExercise(session.id, ex.id)}
                        aria-label="Remove exercise"
                        className="nb-btn p-1 bg-[var(--terracotta)] text-[#141414] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {addExSessionId === session.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Choose exercise to add"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          addCatalogExerciseToSession(
                            session.id,
                            e.target.value
                          );
                        }
                      }}
                      className="rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs"
                    >
                      <option value="">Select exercise...</option>
                      {EXERCISE_CATALOG.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.primaryMuscle})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAddExSessionId(null)}
                      className="text-xs text-[var(--muted)] underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddExSessionId(session.id)}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--ink)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Exercise
                  </button>
                )}

                <span className="text-xs text-[var(--muted)]">
                  Cool-down: {session.coolDown.join(" · ")}
                </span>
              </div>
            </div>
            );
              })}
            </div>
          );
        })()}
      </section>

      {/* Swap Modal */}
      {swapTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">
                Swap {swapTarget.exercise.name}
              </h3>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="text-xs text-[var(--muted)] underline cursor-pointer"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-[var(--muted)]">
              Injury-aware alternatives (skipping flagged exercises) for{" "}
              <span className="font-mono">
                {swapTarget.exercise.primaryMuscle}
              </span>
              :
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {getSwapAlternatives(swapTarget.exercise, profile).map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => {
                    updateExerciseInSession(
                      swapTarget.sessionId,
                      swapTarget.exercise.id,
                      {
                        name: alt.name,
                        formCues: alt.formCues,
                        commonMistakes: alt.commonMistakes,
                        source: alt.source,
                      }
                    );
                    setSwapTarget(null);
                  }}
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-left hover:border-[var(--terracotta)] cursor-pointer"
                >
                  <div className="text-sm font-medium">{alt.name}</div>
                  <div className="text-[11px] text-[var(--muted)]">
                    {alt.source}
                  </div>
                </button>
              ))}
              {getSwapAlternatives(swapTarget.exercise, profile).length === 0 && (
                <p className="text-xs text-[var(--muted)]">
                  No additional alternatives found for your current injury/equipment filters.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Video & Form Cues Modal */}
      {activeVideoExercise && (
        <ExerciseVideoPanel
          exercise={activeVideoExercise}
          onClose={() => setActiveVideoExercise(null)}
        />
      )}
    </div>
  );
}
