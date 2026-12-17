"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Dumbbell,
  MoreHorizontal,
  Pencil,
  Play,
  PlayCircle,
  Plus,
  Repeat,
  Trash2,
  X,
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
import { createId } from "@/lib/utils/id";
import { useHydrated } from "@/lib/hooks/useHydrated";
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

type ProgramsTab = "routines" | "splits" | "schedule" | "builder";

function formatSessionText(session: WorkoutSession, dayLabel?: string): string {
  const lines: string[] = [
    `${dayLabel ? `[${dayLabel.toUpperCase()}] ` : ""}${session.name}`,
    `Focus: ${session.focusMuscles.join(", ")} | Est. ${session.estimatedMinutes} min`,
    ``,
    `WARM-UP:`,
    ...session.warmUp.map((w) => `  - ${w}`),
    ``,
    `EXERCISES:`,
    ...session.exercises.map(
      (ex, i) =>
        `  ${i + 1}. ${ex.name} (${ex.primaryMuscle})\n` +
        `     Sets: ${ex.sets} | Reps: ${ex.reps} | Weight: ${ex.weightKg ?? 0} kg | Rest: ${ex.restSeconds}s`
    ),
    ``,
    `PROGRESSIVE OVERLOAD: ${session.progressiveOverloadNote}`,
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
  const { userScope } = useAuthScope();
  const hydrated = useHydrated();

  const [activeTab, setActiveTab] = useState<ProgramsTab>("routines");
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

  // Drawers & Modals
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [activeVideoExercise, setActiveVideoExercise] =
    useState<ExerciseItem | null>(null);
  const [swapTarget, setSwapTarget] = useState<{
    sessionId: string;
    exercise: ExerciseItem;
  } | null>(null);
  const [addExSessionId, setAddExSessionId] = useState<string | null>(null);
  const [newCustomName, setNewCustomName] = useState("");
  const [renamingScheduleId, setRenamingScheduleId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      const savedProfile = fitnessRepo.getProfile(userScope);
      if (!savedProfile?.onboardingCompleted) {
        setHasSavedProfile(false);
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
            return { ...sess, warmUp: buildTargetedWarmUp(muscles) };
          }
          return sess;
        });
        if (migrated) fitnessRepo.saveSessions(userScope, savedSessions);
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
        if (changed) fitnessRepo.saveSchedules(userScope, savedSchedules);
      }
      setSchedules(savedSchedules);
    }, 0);
    return () => clearTimeout(t);
  }, [hydrated, userScope]);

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

  const editingSession = useMemo(
    () => sessions.find((s) => s.id === editingSessionId) ?? null,
    [sessions, editingSessionId]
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
    setActiveTab("routines");
  };

  const handleGenerateFromDiagram = () => {
    if (selectedMuscles.length === 0) return;
    const exercises = pickExercisesForMuscles(selectedMuscles, profile);
    const now = new Date().toISOString();
    const newSession: WorkoutSession = {
      id: createId("custom_diag"),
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
    setActiveTab("routines");
    setEditingSessionId(newSession.id);
  };

  const handleCreateBlankSession = () => {
    const title = newCustomName.trim() || "Custom Routine";
    const now = new Date().toISOString();
    const firstEx = toExerciseItem(EXERCISE_CATALOG[0], profile);
    const focus: MuscleGroup[] = selectedMuscles.length
      ? selectedMuscles
      : ["chest"];
    const newSession: WorkoutSession = {
      id: createId("custom"),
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
    setEditingSessionId(newSession.id);
  };

  const duplicateSession = (sess: WorkoutSession) => {
    const now = new Date().toISOString();
    const copy: WorkoutSession = {
      ...sess,
      id: createId("copy"),
      name: `${sess.name} (Copy)`,
      isCustom: true,
      createdAt: now,
      updatedAt: now,
    };
    persistSessions([copy, ...sessions]);
  };

  const deleteSession = (id: string) => {
    const nextSessions = sessions.filter((s) => s.id !== id);
    persistSessions(nextSessions);
    if (editingSessionId === id) setEditingSessionId(null);

    // Clean up any dangling sessionId references in schedules
    const fallbackId = nextSessions[0]?.id;
    const cleanedSchedules = schedules.map((sched) => {
      let changed = false;
      const nextDays = { ...sched.days };
      for (const d of DAYS) {
        const slot = nextDays[d.value];
        if (slot?.type === "workout" && slot.sessionId === id) {
          changed = true;
          nextDays[d.value] = fallbackId
            ? { type: "workout", sessionId: fallbackId }
            : { type: "rest" };
        }
      }
      return changed
        ? { ...sched, days: nextDays, updatedAt: new Date().toISOString() }
        : sched;
    });
    persistSchedules(cleanedSchedules);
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
        <div className="h-8 w-72 rounded bg-[#15171B]" />
        <div className="h-64 rounded-lg bg-[#15171B]" />
      </div>
    );
  }

  if (!hasSavedProfile) {
    return (
      <div className="rounded-lg border border-[#252830] bg-[#15171B] p-8 text-center space-y-4 max-w-xl mx-auto my-8">
        <h1 className="text-xl font-semibold text-[#EDEDEF]">
          Complete your profile first
        </h1>
        <p className="text-sm text-[#9296A1]">
          Enter your details in the setup builder to generate injury-aware splits and routines.
        </p>
        <Link
          href="/"
          className="inline-flex items-center rounded-md bg-[#F59E0B] text-[#0B0C0E] px-5 py-2.5 text-sm font-semibold"
        >
          Build my plan
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Segmented Navigation */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
            Programs
          </h1>
          <p className="text-sm text-[#9296A1]">
            {activeSchedule?.name || "Active split"}
            {profile.injuries.length > 0 &&
              ` · Filtering out: ${profile.injuries.join(", ")}`}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Programs view"
          className="grid grid-cols-2 sm:inline-flex rounded-md border border-[#252830] bg-[#15171B] p-1 text-xs gap-1 sm:gap-0"
        >
          {(
            [
              { id: "routines", label: `Routines (${sessions.length})` },
              { id: "splits", label: "Splits" },
              { id: "schedule", label: "Schedule" },
              { id: "builder", label: "Muscle Builder" },
            ] as { id: ProgramsTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                activeTab === t.id
                  ? "bg-[#1C1F26] text-[#EDEDEF]"
                  : "text-[#9296A1] hover:text-[#EDEDEF]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* TAB 1: ROUTINES CARD GRID */}
      {activeTab === "routines" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCustomName}
                onChange={(e) => setNewCustomName(e.target.value)}
                placeholder="New routine name..."
                className="w-48 sm:w-56 rounded-md border border-[#252830] bg-[#15171B] px-3 py-2 text-xs text-[#EDEDEF] focus:outline-none focus:border-[#F59E0B]"
              />
              <button
                type="button"
                onClick={handleCreateBlankSession}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#252830] bg-[#1C1F26] hover:border-[#323640] px-3 py-2 text-xs font-medium text-[#EDEDEF] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                New Routine
              </button>
            </div>

            {activeSchedule && (
              <button
                type="button"
                onClick={() => {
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
                className="inline-flex items-center gap-1.5 rounded-md border border-[#252830] bg-[#15171B] px-3 py-2 text-xs font-medium text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export Week
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sessions.map((session) => (
              <article
                key={session.id}
                className="rounded-lg border border-[#252830] bg-[#15171B] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-mono text-[#9296A1] tabular-nums">
                        {session.exercises.length} exercises · ~{session.estimatedMinutes} min
                      </span>
                      <h2 className="text-base font-semibold text-[#EDEDEF] truncate mt-0.5">
                        {session.name}
                      </h2>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuId((prev) =>
                            prev === session.id ? null : session.id
                          )
                        }
                        aria-label={`Actions for ${session.name}`}
                        className="p-1.5 rounded-md text-[#9296A1] hover:text-[#EDEDEF] hover:bg-[#1C1F26] cursor-pointer"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {openMenuId === session.id && (
                        <div className="absolute right-0 mt-1 w-40 rounded-lg border border-[#252830] bg-[#1C1F26] py-1 z-20 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              duplicateSession(session);
                            }}
                            className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5 text-[#9296A1]" />
                            Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              triggerTextDownload(
                                `${session.name
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, "-")}.txt`,
                                formatSessionText(session)
                              );
                            }}
                            className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5 text-[#9296A1]" />
                            Download .txt
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              deleteSession(session.id);
                            }}
                            className="w-full text-left px-3 py-2 text-[#EF4444] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#9296A1] capitalize">
                    {session.focusMuscles.join(" · ")}
                  </p>

                  <div className="pt-2 divide-y divide-[#252830] border-t border-[#252830] text-xs">
                    {session.exercises.map((ex, idx) => (
                      <div
                        key={ex.id}
                        className="py-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] text-[#5A5E6B] w-4 tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <span className="truncate text-[#EDEDEF]">
                            {ex.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[#9296A1] tabular-nums">
                            {ex.sets}×{ex.reps}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveVideoExercise(ex)}
                            aria-label={`Watch demo for ${ex.name}`}
                            title="Watch form demo"
                            className="p-1 rounded bg-[#1C1F26] text-[#9296A1] hover:text-[#F59E0B] cursor-pointer"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-[#252830]">
                  <Link
                    href={`/workouts/live?sessionId=${encodeURIComponent(session.id)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0B0C0E] py-2 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEditingSessionId(session.id)}
                    className="px-3.5 py-2 rounded-md border border-[#252830] bg-[#1C1F26] hover:border-[#323640] text-xs font-medium text-[#EDEDEF] cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: SMART SPLIT RECOMMENDER */}
      {activeTab === "splits" && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#252830] bg-[#15171B] p-4">
            <p className="text-xs text-[#9296A1]">
              {recommendation.summaryReason}
            </p>
            <div className="flex flex-wrap items-center gap-3">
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
                }}
                className="rounded-md border border-[#252830] bg-[#1C1F26] px-2.5 py-1.5 text-xs font-medium text-[#EDEDEF]"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>

              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleTrainingDaysChange(d)}
                    className={`h-8 w-8 rounded-md font-mono text-xs font-medium cursor-pointer border ${
                      trainingDays === d
                        ? "border-[#F59E0B] bg-[#1C1F26] text-[#F59E0B]"
                        : "border-[#252830] bg-[#0B0C0E] text-[#9296A1]"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {recommendation.sevenDayWarning && (
            <div className="rounded-lg border border-[#F59E0B]/40 bg-[#15171B] p-4 flex items-start gap-2.5 text-xs text-[#F59E0B]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{recommendation.sevenDayWarning}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...recommendation.comparisons]
              .sort((a, b) =>
                a.recommended === b.recommended ? 0 : a.recommended ? -1 : 1
              )
              .map((split) => {
                const isSelected = selectedSplit === split.id;
                return (
                  <div
                    key={split.id}
                    className="rounded-lg border border-[#252830] bg-[#15171B] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#EDEDEF]">
                          {split.name}
                        </h3>
                        {split.recommended && (
                          <span className="text-[11px] font-mono text-[#F59E0B]">
                            Recommended
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#9296A1]">{split.reason}</p>
                      <p className="text-xs font-mono text-[#EDEDEF] bg-[#1C1F26] rounded px-2.5 py-1.5 tabular-nums">
                        {split.frequencyPerMuscle} · {split.daysPerWeek} days/wk
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplySplit(split.id)}
                      className={`w-full py-2 rounded-md text-xs font-semibold cursor-pointer ${
                        isSelected
                          ? "bg-[#1C1F26] border border-[#F59E0B] text-[#F59E0B]"
                          : "bg-[#F59E0B] text-[#0B0C0E]"
                      }`}
                    >
                      {isSelected ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Check className="h-3.5 w-3.5" />
                          Active Split (Regenerate)
                        </span>
                      ) : (
                        "Apply Split"
                      )}
                    </button>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* TAB 3: WEEKLY SCHEDULE */}
      {activeTab === "schedule" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {schedules.map((sched) => (
                <div
                  key={sched.id}
                  className={`inline-flex items-center rounded-md border overflow-hidden text-xs ${
                    sched.isActive
                      ? "border-[#F59E0B] bg-[#1C1F26] text-[#EDEDEF]"
                      : "border-[#252830] bg-[#15171B] text-[#9296A1]"
                  }`}
                >
                  {renamingScheduleId === sched.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        renameSchedule(sched.id, renameDraft);
                      }}
                      className="px-2 py-1"
                    >
                      <input
                        type="text"
                        autoFocus
                        aria-label="Schedule name"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onBlur={() => renameSchedule(sched.id, renameDraft)}
                        className="w-32 bg-[#0B0C0E] px-2 py-0.5 text-xs text-[#EDEDEF] rounded"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => activateSchedule(sched.id)}
                      className="px-3 py-1.5 font-medium cursor-pointer"
                    >
                      {sched.name}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingScheduleId(sched.id);
                      setRenameDraft(sched.name);
                    }}
                    aria-label={`Rename ${sched.name}`}
                    className="px-2 py-1.5 border-l border-[#252830] hover:text-[#EDEDEF] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  {schedules.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteSchedule(sched.id)}
                      aria-label={`Delete ${sched.name}`}
                      className="px-2 py-1.5 border-l border-[#252830] hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={createNewSchedule}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#252830] bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-[#EDEDEF] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Schedule
            </button>
          </div>

          {scheduleWarnings.length > 0 && (
            <div className="space-y-2">
              {scheduleWarnings.map((w) => (
                <div
                  key={w.id}
                  className="rounded-lg border border-[#F59E0B]/40 bg-[#15171B] px-4 py-2.5 flex items-start gap-2.5 text-xs"
                >
                  <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-[#EDEDEF]">{w.title}:</strong>{" "}
                    <span className="text-[#9296A1]">{w.message}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSchedule && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-3">
              {DAYS.map((d) => {
                const slot = activeSchedule.days[d.value] ?? { type: "rest" };
                return (
                  <div
                    key={d.value}
                    className="rounded-lg border border-[#252830] bg-[#15171B] p-3 space-y-2"
                  >
                    <div className="text-xs font-mono uppercase text-[#9296A1]">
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
                      className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 text-xs text-[#EDEDEF]"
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
                        className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 text-xs text-[#EDEDEF]"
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
      )}

      {/* TAB 4: MUSCLE BUILDER */}
      {activeTab === "builder" && (
        <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#EDEDEF]">
                Targeted Muscle Builder
              </h2>
              <p className="text-xs text-[#9296A1]">
                Select target muscles on the diagram to generate a custom routine.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateFromDiagram}
              disabled={selectedMuscles.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#F59E0B] text-[#0B0C0E] px-4 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Dumbbell className="h-3.5 w-3.5" />
              Generate Routine ({selectedMuscles.length})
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
      )}

      {/* SLIDE-OVER ROUTINE EDIT DRAWER */}
      {editingSession && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingSession.name}`}
        >
          <div className="w-full max-w-xl bg-[#15171B] border-l border-[#252830] h-full flex flex-col">
            <div className="px-5 py-4 border-b border-[#252830] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[#EDEDEF] truncate">
                  {editingSession.name}
                </h2>
                <p className="text-xs text-[#9296A1] capitalize">
                  {editingSession.focusMuscles.join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSessionId(null)}
                aria-label="Close editor"
                className="p-1.5 rounded-md text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="divide-y divide-[#252830] border-t border-b border-[#252830]">
                {editingSession.exercises.map((ex, idx) => (
                  <div key={ex.id} className="py-3.5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-sm font-medium text-[#EDEDEF]">
                          {idx + 1}. {ex.name}
                        </span>
                        <span className="block text-[11px] text-[#9296A1] capitalize">
                          {ex.primaryMuscle}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setActiveVideoExercise(ex)}
                          aria-label="Form demo"
                          className="p-1.5 rounded bg-[#1C1F26] text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSwapTarget({
                              sessionId: editingSession.id,
                              exercise: ex,
                            })
                          }
                          aria-label="Swap exercise"
                          className="p-1.5 rounded bg-[#1C1F26] text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
                        >
                          <Repeat className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveExercise(editingSession.id, idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="p-1.5 rounded bg-[#1C1F26] text-[#9296A1] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveExercise(editingSession.id, idx, 1)}
                          disabled={idx === editingSession.exercises.length - 1}
                          aria-label="Move down"
                          className="p-1.5 rounded bg-[#1C1F26] text-[#9296A1] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeExercise(editingSession.id, ex.id)}
                          aria-label="Remove exercise"
                          className="p-1.5 rounded bg-[#1C1F26] text-[#9296A1] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-xs">
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9296A1]">Sets</span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={ex.sets}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            updateExerciseInSession(editingSession.id, ex.id, {
                              sets: Number.isFinite(n)
                                ? Math.max(1, Math.min(20, Math.round(n)))
                                : 1,
                            });
                          }}
                          className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 font-mono text-[#EDEDEF]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9296A1]">Reps</span>
                        <input
                          type="text"
                          value={ex.reps}
                          onChange={(e) =>
                            updateExerciseInSession(editingSession.id, ex.id, {
                              reps: e.target.value,
                            })
                          }
                          className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 font-mono text-[#EDEDEF]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9296A1]">kg</span>
                        <input
                          type="number"
                          min={0}
                          step={2.5}
                          value={ex.weightKg ?? 0}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            updateExerciseInSession(editingSession.id, ex.id, {
                              weightKg: Number.isFinite(n) ? Math.max(0, n) : 0,
                            });
                          }}
                          className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 font-mono text-[#EDEDEF]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#9296A1]">Rest (s)</span>
                        <input
                          type="number"
                          min={15}
                          max={600}
                          step={15}
                          value={ex.restSeconds}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            updateExerciseInSession(editingSession.id, ex.id, {
                              restSeconds: Number.isFinite(n)
                                ? Math.max(15, Math.min(600, Math.round(n)))
                                : 60,
                            });
                          }}
                          className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 font-mono text-[#EDEDEF]"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              {addExSessionId === editingSession.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Choose exercise to add"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        addCatalogExerciseToSession(
                          editingSession.id,
                          e.target.value
                        );
                      }
                    }}
                    className="flex-1 rounded-md border border-[#252830] bg-[#1C1F26] px-3 py-2 text-xs text-[#EDEDEF]"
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
                    className="text-xs text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddExSessionId(editingSession.id)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#252830] bg-[#1C1F26] px-3 py-2 text-xs font-medium text-[#EDEDEF] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Exercise
                </button>
              )}
            </div>

            <div className="px-5 py-4 border-t border-[#252830] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditingSessionId(null)}
                className="px-4 py-2 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] cursor-pointer"
              >
                Done
              </button>
              <Link
                href={`/workouts/live?sessionId=${encodeURIComponent(editingSession.id)}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#F59E0B] text-[#0B0C0E] px-4 py-2 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Start Workout
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Swap Modal */}
      {swapTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#EDEDEF]">
                Swap {swapTarget.exercise.name}
              </h3>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="text-xs text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                Close
              </button>
            </div>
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
                  className="w-full rounded-md border border-[#252830] bg-[#1C1F26] p-3 text-left hover:border-[#323640] cursor-pointer"
                >
                  <div className="text-sm font-medium text-[#EDEDEF]">
                    {alt.name}
                  </div>
                  <div className="text-[11px] text-[#9296A1]">{alt.source}</div>
                </button>
              ))}
              {getSwapAlternatives(swapTarget.exercise, profile).length === 0 && (
                <p className="text-xs text-[#9296A1]">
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
