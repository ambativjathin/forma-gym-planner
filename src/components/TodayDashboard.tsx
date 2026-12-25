"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Clock,
  Dumbbell,
  MoreHorizontal,
  Play,
  PlayCircle,
  Plus,
  Utensils,
} from "lucide-react";
import type { DayOfWeek, ExerciseItem, UserProfile, WeeklySchedule, WorkoutSession } from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { recommendSplits } from "@/lib/rules/splitRecommender";
import { generateSplitSessions } from "@/lib/workouts/planGenerator";
import {
  buildScheduleFromSessions,
  formatSplitScheduleName,
  getCanonicalDaysForSplit,
} from "@/lib/workouts/scheduleManager";
import {
  computeWeeklySessionsCount,
  computeWeeklyVolumeKg,
  computeWorkoutStreak,
} from "@/lib/workouts/stats";
import { aggregateDailyIntake } from "@/lib/nutrition/intakeTracker";
import { formatLocalIsoDate } from "@/lib/planner/weekDates";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useAuthScope } from "./AuthProvider";
import { ExerciseVideoPanel } from "./ExerciseVideoPanel";
import { OnboardingWizard } from "./OnboardingWizard";

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "mon", label: "M" },
  { value: "tue", label: "T" },
  { value: "wed", label: "W" },
  { value: "thu", label: "T" },
  { value: "fri", label: "F" },
  { value: "sat", label: "S" },
  { value: "sun", label: "S" },
];

function getTodayDayOfWeek(): DayOfWeek {
  const map: DayOfWeek[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  return map[new Date().getDay()] ?? "mon";
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function ensureInitialPlan(userScope: string, profile: UserProfile): {
  sessions: WorkoutSession[];
  schedules: WeeklySchedule[];
} {
  let sessions = fitnessRepo.getSessions(userScope);
  let schedules = fitnessRepo.getSchedules(userScope);

  if (sessions.length === 0) {
    const rec = recommendSplits({
      trainingDaysPerWeek: profile.trainingDaysPerWeek,
      experience: profile.experience,
      goal: profile.goal,
      minutesPerSession: profile.minutesPerSession,
      priorityMuscles: profile.priorityMuscles,
      age: profile.age,
      injuries: profile.injuries,
      medicalConditions: profile.medicalConditions,
    });
    const splitId = fitnessRepo.getSelectedSplit(userScope) ?? rec.recommendedSplitId;
    fitnessRepo.saveSelectedSplit(userScope, splitId);
    sessions = generateSplitSessions(splitId, profile);
    fitnessRepo.saveSessions(userScope, sessions);

    if (schedules.length === 0) {
      const canonical = getCanonicalDaysForSplit(splitId, profile.trainingDaysPerWeek);
      const initialSched = buildScheduleFromSessions(
        formatSplitScheduleName(splitId, canonical),
        splitId,
        canonical,
        profile.preferredDays,
        sessions,
        true
      );
      schedules = [initialSched];
      fitnessRepo.saveSchedules(userScope, schedules);
    }
  }
  return { sessions, schedules };
}

export function TodayDashboard({ forceEdit = false }: { forceEdit?: boolean }) {
  const router = useRouter();
  const { userScope, user } = useAuthScope();
  const hydrated = useHydrated();
  const [refreshTick, setRefreshTick] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeVideoExercise, setActiveVideoExercise] = useState<ExerciseItem | null>(null);

  useEffect(() => {
    const onUpdate = () => setRefreshTick((t) => t + 1);
    window.addEventListener("forma-profile-updated", onUpdate);
    window.addEventListener("forma-cloud-synced", onUpdate);
    window.addEventListener("forma-storage-updated", onUpdate);
    return () => {
      window.removeEventListener("forma-profile-updated", onUpdate);
      window.removeEventListener("forma-cloud-synced", onUpdate);
      window.removeEventListener("forma-storage-updated", onUpdate);
    };
  }, []);

  const data = useMemo(() => {
    if (!hydrated) return null;
    void refreshTick;
    const profile = fitnessRepo.getProfile(userScope);
    if (!profile?.onboardingCompleted) {
      return { profile: null };
    }
    const { sessions, schedules } = ensureInitialPlan(userScope, profile);
    const activeSchedule = schedules.find((s) => s.isActive) ?? schedules[0] ?? null;
    const history = fitnessRepo.getWorkoutHistory(userScope);
    const liftLogs = fitnessRepo.getLiftLogs(userScope);
    const foodLogs = fitnessRepo.getFoodLogs(userScope);
    const prefs = fitnessRepo.getTrackerPreferences(userScope);
    const todayIso = formatLocalIsoDate(new Date());
    const intake = aggregateDailyIntake(foodLogs, todayIso);
    const liveWorkout = fitnessRepo.getLiveWorkout(userScope);

    return {
      profile,
      sessions,
      activeSchedule,
      history,
      liftLogs,
      intake,
      prefs,
      liveWorkout,
    };
  }, [hydrated, userScope, refreshTick]);

  if (!hydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 w-72 rounded-lg bg-[#15171B]" />
        <div className="h-64 w-full rounded-lg bg-[#15171B]" />
      </div>
    );
  }

  if (!data?.profile || forceEdit) {
    return <OnboardingWizard />;
  }

  const {
    profile,
    sessions = [],
    activeSchedule,
    history = [],
    liftLogs = [],
    intake,
    prefs,
    liveWorkout,
  } = data;

  const todayDow = getTodayDayOfWeek();
  const todaySlot = activeSchedule?.days[todayDow];
  const todaySession =
    todaySlot?.type === "workout" && todaySlot.sessionId
      ? sessions.find((s) => s.id === todaySlot.sessionId) ?? sessions[0] ?? null
      : todaySlot?.type === "workout"
      ? sessions[0] ?? null
      : null;

  const weeklySessions = computeWeeklySessionsCount(history);
  const streak = computeWorkoutStreak(history);
  const weeklyVolumeKg = computeWeeklyVolumeKg(liftLogs);

  const firstName =
    profile.name?.trim() || user?.name?.split(" ")[0] || "Athlete";
  const formattedDate = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const handleStartEmptyWorkout = () => {
    const emptySession: WorkoutSession = {
      id: `empty_${Date.now().toString(36)}`,
      name: "Quick Freestyle Session",
      focusMuscles: ["chest", "back"],
      warmUp: ["5 min light mobility warm-up"],
      exercises: [],
      coolDown: ["3 min easy walk"],
      progressiveOverloadNote: "Log sets as you go.",
      estimatedMinutes: 45,
      isCustom: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    fitnessRepo.saveLiveWorkout(userScope, {
      sessionId: emptySession.id,
      sessionName: emptySession.name,
      startedAt: new Date().toISOString(),
      currentExerciseIndex: 0,
      exercises: [],
      completedSets: {},
      skippedExerciseIds: [],
      updatedAt: new Date().toISOString(),
    });
    router.push(`/workouts/live?sessionId=${encodeURIComponent(emptySession.id)}`);
  };

  return (
    <div className="space-y-6">
      {/* Top Strip: Greeting + 3-Stat Strip */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#9296A1]">{formattedDate}</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#EDEDEF] mt-0.5">
            {getGreeting()}, {firstName}
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-lg border border-[#252830] bg-[#15171B] px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#9296A1] block truncate">
              Weekly Sessions
            </span>
            <span className="font-mono text-sm sm:text-lg font-semibold text-[#EDEDEF] tabular-nums">
              {weeklySessions}/{profile.trainingDaysPerWeek}
            </span>
          </div>
          <div className="rounded-lg border border-[#252830] bg-[#15171B] px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#9296A1] block truncate">
              Current Streak
            </span>
            <span className="font-mono text-sm sm:text-lg font-semibold text-[#EDEDEF] tabular-nums">
              {streak}d
            </span>
          </div>
          <div className="rounded-lg border border-[#252830] bg-[#15171B] px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
            <span className="text-[10px] sm:text-[11px] text-[#9296A1] block truncate">
              Weekly Volume
            </span>
            <span className="font-mono text-sm sm:text-lg font-semibold text-[#EDEDEF] tabular-nums truncate block">
              {weeklyVolumeKg.toLocaleString()} kg
            </span>
          </div>
        </div>
      </header>

      {/* Active Live Session Banner (if one is in progress) */}
      {liveWorkout && (
        <div className="rounded-lg border border-[#F59E0B]/40 bg-[#15171B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
            <span className="font-medium text-[#EDEDEF]">
              Session in progress: {liveWorkout.sessionName}
            </span>
          </div>
          <Link
            href={`/workouts/live?sessionId=${encodeURIComponent(liveWorkout.sessionId)}`}
            className="text-xs font-semibold text-[#F59E0B] hover:underline inline-flex items-center gap-1"
          >
            Resume <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Hero Card (Single Focus): Today's Scheduled Workout */}
      <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-mono uppercase tracking-wider text-[#9296A1]">
              Today&apos;s Scheduled Workout
            </span>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
              {todaySession
                ? todaySession.name
                : todaySlot?.type === "recovery"
                ? "Light Recovery Day"
                : "Rest Day"}
            </h2>
            {todaySession ? (
              <p className="text-xs text-[#9296A1] capitalize flex flex-wrap items-center gap-2">
                <span>{todaySession.focusMuscles.join(" · ")}</span>
                <span className="text-[#5A5E6B]">•</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="h-3 w-3" /> ~{todaySession.estimatedMinutes + 7} min (incl. 7m warm-up)
                </span>
              </p>
            ) : (
              <p className="text-xs text-[#9296A1]">
                Scheduled recovery — prioritize sleep, hydration, and light mobility.
              </p>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Workout options"
              className="p-2 rounded-md border border-[#252830] bg-[#1C1F26] text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-lg border border-[#252830] bg-[#1C1F26] py-1 z-20 text-xs">
                <Link
                  href="/workouts"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 text-[#EDEDEF] hover:bg-[#252830]"
                >
                  Edit or Swap Split
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleStartEmptyWorkout();
                  }}
                  className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] cursor-pointer"
                >
                  Start Empty Workout
                </button>
                <Link
                  href="/planner"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3 py-2 text-[#EDEDEF] hover:bg-[#252830]"
                >
                  View Weekly Planner
                </Link>
              </div>
            )}
          </div>
        </div>

        {todaySession && todaySession.exercises.length > 0 && (
          <div className="divide-y divide-[#252830] border-t border-b border-[#252830]">
            {todaySession.exercises.map((ex, idx) => (
              <div
                key={ex.id}
                className="py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-xs text-[#5A5E6B] w-4 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="font-medium text-[#EDEDEF] truncate">
                    {ex.name}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono text-xs text-[#9296A1] tabular-nums">
                    {ex.sets} × {ex.reps}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveVideoExercise(ex)}
                    aria-label={`Watch demo for ${ex.name}`}
                    title="Watch form demo"
                    className="p-1.5 rounded bg-[#1C1F26] text-[#9296A1] hover:text-[#F59E0B] cursor-pointer"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {todaySession ? (
            <Link
              href={`/workouts/live?sessionId=${encodeURIComponent(todaySession.id)}`}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0B0C0E] px-5 py-3 text-sm font-semibold transition-colors w-full sm:w-auto"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Workout
            </Link>
          ) : (
            <Link
              href={sessions[0] ? `/workouts/live?sessionId=${encodeURIComponent(sessions[0].id)}` : "/workouts"}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0B0C0E] px-5 py-3 text-sm font-semibold transition-colors w-full sm:w-auto"
            >
              <Play className="h-4 w-4 fill-current" />
              {sessions[0] ? `Start ${sessions[0].name}` : "Choose a Program"}
            </Link>
          )}
        </div>
      </section>

      {/* Below the Fold: Secondary Single-Row Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Weekly Schedule Strip */}
        <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#EDEDEF]">
              This Week
            </h3>
            <Link
              href="/workouts"
              className="text-xs text-[#9296A1] hover:text-[#EDEDEF]"
            >
              Manage
            </Link>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {DAYS.map((d) => {
              const slot = activeSchedule?.days[d.value];
              const isToday = d.value === todayDow;
              const isWorkout = slot?.type === "workout";
              return (
                <div
                  key={d.value}
                  className={`rounded-md py-2 text-center border text-xs ${
                    isToday
                      ? "border-[#F59E0B] bg-[#1C1F26] text-[#EDEDEF]"
                      : isWorkout
                      ? "border-[#252830] bg-[#1C1F26] text-[#EDEDEF]"
                      : "border-[#252830] bg-[#0B0C0E] text-[#5A5E6B]"
                  }`}
                >
                  <span className="font-mono text-[11px] block">{d.label}</span>
                  <span
                    className={`mt-1 mx-auto block h-1.5 w-1.5 rounded-full ${
                      isWorkout ? "bg-[#F59E0B]" : "bg-[#252830]"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* Quick-Start & Daily Fuel Row */}
        <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Utensils className="h-4 w-4 text-[#9296A1]" />
              <div>
                <h3 className="text-sm font-semibold text-[#EDEDEF]">
                  Today&apos;s Intake
                </h3>
                <p className="text-xs font-mono text-[#9296A1] tabular-nums">
                  {intake && intake.entries.length > 0
                    ? `${
                        !prefs?.hideCalories
                          ? intake.totals.calories !== null
                            ? `${Math.round(intake.totals.calories)} kcal · `
                            : "kcal not available · "
                          : ""
                      }${
                        intake.totals.proteinG !== null
                          ? `${Math.round(intake.totals.proteinG)}g protein`
                          : "protein not available"
                      }`
                    : "No meals logged yet"}
                </p>
              </div>
            </div>
            <Link
              href="/diet"
              className="px-3 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] hover:border-[#323640]"
            >
              Log Food
            </Link>
          </div>

          <div className="pt-3 border-t border-[#252830] flex items-center justify-between">
            <span className="text-xs text-[#9296A1]">
              Freestyle training without a template
            </span>
            <button
              type="button"
              onClick={handleStartEmptyWorkout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] hover:border-[#323640] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Empty Workout
            </button>
          </div>
        </section>
      </div>

      {/* Recent Workout History */}
      <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#EDEDEF]">
            Recent Sessions
          </h3>
          <Link
            href="/planner"
            className="text-xs text-[#9296A1] hover:text-[#EDEDEF]"
          >
            All Progress
          </Link>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-[#9296A1]">
            Complete your first workout to start tracking consistency and volume.
          </p>
        ) : (
          <div className="divide-y divide-[#252830]">
            {history.slice(0, 3).map((rec) => (
              <div
                key={rec.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Dumbbell className="h-3.5 w-3.5 text-[#9296A1] shrink-0" />
                  <span className="font-medium text-[#EDEDEF] truncate">
                    {rec.sessionName}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[#9296A1] shrink-0 tabular-nums">
                  <span>{rec.durationMinutes} min</span>
                  <span>{rec.date}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {activeVideoExercise && (
        <ExerciseVideoPanel
          exercise={activeVideoExercise}
          onClose={() => setActiveVideoExercise(null)}
        />
      )}
    </div>
  );
}
