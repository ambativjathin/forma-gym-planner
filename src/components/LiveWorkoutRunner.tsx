"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Minus,
  MoreHorizontal,
  Pause,
  Play,
  PlayCircle,
  Plus,
  RefreshCw,
  SkipForward,
  Sparkles,
  X,
} from "lucide-react";
import type {
  EquipmentType,
  ExerciseItem,
  LiftLog,
  LiveSetLog,
  LiveWorkoutState,
  WorkoutSession,
} from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { EXERCISE_CATALOG } from "@/lib/workouts/exerciseCatalog";
import { DATASET_EXERCISES } from "@/lib/workouts/exerciseLibrary";
import { formatLocalIsoDate } from "@/lib/planner/weekDates";
import { createId } from "@/lib/utils/id";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { useAuthScope } from "./AuthProvider";
import { ExerciseVideoPanel } from "./ExerciseVideoPanel";
import { WarmUpBlock } from "./WarmUpBlock";
import { generateSessionWarmUp } from "@/lib/workouts/warmUpGenerator";
import { formatGymWeight, type GymProfile } from "@/lib/equipment/types";
import type { WarmUpItemState } from "@/types/fitness";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function LiveWorkoutRunner() {
  const { userScope } = useAuthScope();
  const searchParams = useSearchParams();
  const requestedSessionId = searchParams.get("sessionId");
  const hydrated = useHydrated();

  const [liveState, setLiveState] = useState<LiveWorkoutState | null>(null);
  const [previousLifts, setPreviousLifts] = useState<LiftLog[]>([]);
  const [userEquipment, setUserEquipment] = useState<EquipmentType>("full_gym");
  const [activeGym, setActiveGym] = useState<GymProfile | null>(null);
  const [userInjuries, setUserInjuries] = useState<string[]>([]);
  const [userExperience, setUserExperience] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [skipWarmUpDefault, setSkipWarmUpDefault] = useState(false);

  // Weight & Reps with smooth string editing + numeric clamping
  const [weightKg, setWeightKg] = useState(20);
  const [weightDraft, setWeightDraft] = useState("20");
  const [reps, setReps] = useState(10);
  const [repsDraft, setRepsDraft] = useState("10");

  // Timestamp-based Rest Timer (immune to tab-switch / background throttling)
  const [restDurationSec, setRestDurationSec] = useState(90);
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [restPausedMs, setRestPausedMs] = useState<number | null>(null);
  const [restRemainingSec, setRestRemainingSec] = useState(0);

  // Elapsed workout duration
  const [elapsedSec, setElapsedSec] = useState(0);

  // Contextual Drawer (Swap / Add / Form Cues / Video Demo)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"cues" | "swap" | "add">("cues");
  const [machineBusyOnly, setMachineBusyOnly] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [summary, setSummary] = useState<{
    sessionName: string;
    durationMinutes: number;
    totalSets: number;
    totalVolumeKg: number;
    exercisesCompleted: number;
  } | null>(null);

  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Hydrate or initialize live session
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      const profile = fitnessRepo.getProfile(userScope);
      if (profile?.equipment) setUserEquipment(profile.equipment);
      if (profile?.injuries) setUserInjuries(profile.injuries);
      if (profile?.experience) setUserExperience(profile.experience);
      const gStore = fitnessRepo.getGymStore(userScope);
      setSkipWarmUpDefault(Boolean(gStore.skipWarmUpByDefault));
      setActiveGym(
        gStore.gyms.find((g) => g.id === gStore.activeGymId) ?? gStore.gyms[0] ?? null
      );
      const lifts = fitnessRepo.getLiftLogs(userScope);
      setPreviousLifts(lifts);

      const existingLive = fitnessRepo.getLiveWorkout(userScope);
      if (
        existingLive &&
        (!requestedSessionId || existingLive.sessionId === requestedSessionId)
      ) {
        setLiveState(existingLive);
        return;
      }

      const sessions = fitnessRepo.getSessions(userScope);
      let target: WorkoutSession | undefined;
      if (requestedSessionId) {
        target = sessions.find((s) => s.id === requestedSessionId);
      }
      if (!target) {
        target = sessions[0];
      }

      if (target) {
        const initial: LiveWorkoutState = {
          sessionId: target.id,
          sessionName: target.name,
          startedAt: new Date().toISOString(),
          currentExerciseIndex: 0,
          exercises: target.exercises,
          completedSets: {},
          skippedExerciseIds: [],
          updatedAt: new Date().toISOString(),
        };
        fitnessRepo.saveLiveWorkout(userScope, initial);
        setLiveState(initial);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [hydrated, userScope, requestedSessionId]);

  // Keep screen awake via Screen Wake Lock API when supported
  const liveSessionId = liveState?.sessionId ?? null;
  useEffect(() => {
    let mounted = true;
    async function requestWakeLock() {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const wl = (navigator as any).wakeLock;
        if (wl && typeof wl.request === "function") {
          const sentinel = await wl.request("screen");
          if (mounted) {
            wakeLockRef.current = sentinel;
          }
        }
      } catch {
        // Ignore unsupported / blocked wake lock
      }
    }
    if (liveSessionId && !summary) {
      void requestWakeLock();
    }
    return () => {
      mounted = false;
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [liveSessionId, summary]);

  // Live elapsed workout timer (timestamp-based, synced on visibilitychange)
  const startedAtIso = liveState?.startedAt ?? null;
  useEffect(() => {
    if (!startedAtIso || summary) return;
    const startMs = Date.parse(startedAtIso);
    if (!Number.isFinite(startMs)) return;

    const updateElapsed = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    const initTimer = setTimeout(updateElapsed, 0);
    const interval = setInterval(updateElapsed, 1000);
    document.addEventListener("visibilitychange", updateElapsed);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", updateElapsed);
    };
  }, [startedAtIso, summary]);

  // Timestamp-based Rest Timer (never drifts when tab is backgrounded)
  useEffect(() => {
    if (restEndAt === null || restPausedMs !== null) return;

    const syncRemaining = () => {
      const diffMs = restEndAt - Date.now();
      if (diffMs <= 0) {
        setRestRemainingSec(0);
        setRestEndAt(null);
      } else {
        setRestRemainingSec(Math.ceil(diffMs / 1000));
      }
    };

    const initTimer = setTimeout(syncRemaining, 0);
    const interval = setInterval(syncRemaining, 250);
    document.addEventListener("visibilitychange", syncRemaining);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", syncRemaining);
    };
  }, [restEndAt, restPausedMs]);

  const currentExercise: ExerciseItem | null = useMemo(() => {
    if (!liveState || liveState.exercises.length === 0) return null;
    const idx = Math.max(
      0,
      Math.min(liveState.currentExerciseIndex, liveState.exercises.length - 1)
    );
    return liveState.exercises[idx] ?? null;
  }, [liveState]);

  const currentExerciseId = currentExercise?.id ?? null;
  const currentExerciseName = currentExercise?.name ?? "";
  const currentExerciseWeight = currentExercise?.weightKg;
  const currentExerciseReps = currentExercise?.reps ?? "10";

  // Pre-fill weight & reps when switching exercises
  useEffect(() => {
    if (!currentExerciseId) return;
    const t = setTimeout(() => {
      const lastLift = [...previousLifts]
        .reverse()
        .find(
          (l) => l.exerciseName.toLowerCase() === currentExerciseName.toLowerCase()
        );
      const nextWeight = lastLift
        ? Math.max(0, lastLift.weightKg)
        : Math.max(0, currentExerciseWeight ?? 20);
      const parsedRep = parseInt(currentExerciseReps, 10);
      const nextReps = lastLift
        ? Math.max(1, lastLift.reps)
        : Number.isFinite(parsedRep) && parsedRep > 0
        ? parsedRep
        : 10;

      setWeightKg(nextWeight);
      setWeightDraft(String(nextWeight));
      setReps(nextReps);
      setRepsDraft(String(nextReps));
    }, 0);
    return () => clearTimeout(t);
  }, [
    currentExerciseId,
    currentExerciseName,
    currentExerciseWeight,
    currentExerciseReps,
    previousLifts,
  ]);

  const persistLive = (next: LiveWorkoutState) => {
    const updated = { ...next, updatedAt: new Date().toISOString() };
    setLiveState(updated);
    fitnessRepo.saveLiveWorkout(userScope, updated);
  };

  const applyWeightValue = (val: number) => {
    const safe = Number.isFinite(val) ? Math.max(0, Math.round(val * 2) / 2) : 0;
    setWeightKg(safe);
    setWeightDraft(String(safe));
  };

  const applyRepsValue = (val: number) => {
    const safe = Number.isFinite(val) ? Math.max(1, Math.round(val)) : 1;
    setReps(safe);
    setRepsDraft(String(safe));
  };

  const startRestTimer = (seconds: number) => {
    const safeSec = Math.max(15, Math.round(seconds));
    setRestDurationSec(safeSec);
    setRestPausedMs(null);
    setRestRemainingSec(safeSec);
    setRestEndAt(Date.now() + safeSec * 1000);
  };

  const adjustRestSeconds = (delta: number) => {
    if (restPausedMs !== null) {
      const nextMs = Math.max(0, restPausedMs + delta * 1000);
      if (nextMs === 0) {
        setRestPausedMs(null);
        setRestEndAt(null);
        setRestRemainingSec(0);
      } else {
        setRestPausedMs(nextMs);
        setRestRemainingSec(Math.ceil(nextMs / 1000));
        setRestDurationSec((d) => Math.max(d, Math.ceil(nextMs / 1000)));
      }
      return;
    }
    if (restEndAt === null) return;
    const nextEnd = restEndAt + delta * 1000;
    const nextRemMs = nextEnd - Date.now();
    if (nextRemMs <= 0) {
      setRestEndAt(null);
      setRestRemainingSec(0);
    } else {
      setRestEndAt(nextEnd);
      const nextSec = Math.ceil(nextRemMs / 1000);
      setRestRemainingSec(nextSec);
      setRestDurationSec((d) => Math.max(d, nextSec));
    }
  };

  const toggleRestPause = () => {
    if (restPausedMs !== null) {
      setRestEndAt(Date.now() + restPausedMs);
      setRestPausedMs(null);
    } else if (restEndAt !== null) {
      const rem = Math.max(0, restEndAt - Date.now());
      setRestPausedMs(rem);
      setRestEndAt(null);
    }
  };

  const skipRestTimer = () => {
    setRestEndAt(null);
    setRestPausedMs(null);
    setRestRemainingSec(0);
  };

  const handleLogSet = () => {
    if (!liveState || !currentExercise) return;
    const finalWeight = Number.isFinite(Number(weightDraft))
      ? Math.max(0, Number(weightDraft))
      : weightKg;
    const finalReps = Number.isFinite(Number(repsDraft))
      ? Math.max(1, Math.round(Number(repsDraft)))
      : reps;

    applyWeightValue(finalWeight);
    applyRepsValue(finalReps);

    const existing = liveState.completedSets[currentExercise.id] ?? [];
    const newSet: LiveSetLog = {
      setNumber: existing.length + 1,
      weightKg: finalWeight,
      reps: finalReps,
      completedAt: new Date().toISOString(),
    };
    const nextState: LiveWorkoutState = {
      ...liveState,
      completedSets: {
        ...liveState.completedSets,
        [currentExercise.id]: [...existing, newSet],
      },
    };
    persistLive(nextState);
    startRestTimer(currentExercise.restSeconds || 90);
  };

  const handleSkipExercise = () => {
    if (!liveState || !currentExercise) return;
    const nextIdx = Math.min(
      liveState.exercises.length - 1,
      liveState.currentExerciseIndex + 1
    );
    persistLive({
      ...liveState,
      skippedExerciseIds: Array.from(
        new Set([...liveState.skippedExerciseIds, currentExercise.id])
      ),
      currentExerciseIndex: nextIdx,
    });
    setDrawerOpen(false);
  };

  const warmUpPlan = useMemo(() => {
    if (!liveState) return null;
    const focusMuscles = Array.from(
      new Set(liveState.exercises.map((e) => e.primaryMuscle))
    );
    return generateSessionWarmUp({
      session: {
        name: liveState.sessionName,
        focusMuscles,
        exercises: liveState.exercises,
      },
      gym: activeGym,
      experience: userExperience,
      injuries: userInjuries,
      liftLogs: previousLifts,
    });
  }, [liveState, activeGym, userExperience, userInjuries, previousLifts]);

  const handleWarmUpStatus = (
    drillId: string,
    name: string,
    status: "done" | "skipped"
  ) => {
    if (!liveState) return;
    const existing = liveState.warmUpItems ?? [];
    const entry: WarmUpItemState = {
      drillId,
      name,
      status,
      completedAt: new Date().toISOString(),
    };
    const nextItems = existing.some((w) => w.drillId === drillId)
      ? existing.map((w) => (w.drillId === drillId ? entry : w))
      : [...existing, entry];
    const nextState: LiveWorkoutState = {
      ...liveState,
      warmUpItems: nextItems,
      updatedAt: new Date().toISOString(),
    };
    setLiveState(nextState);
    fitnessRepo.saveLiveWorkout(userScope, nextState);
  };

  const handleSkipWholeWarmUp = (skip: boolean) => {
    setSkipWarmUpDefault(skip);
    try {
      const store = fitnessRepo.getGymStore(userScope);
      fitnessRepo.saveGymStore(userScope, {
        ...store,
        skipWarmUpByDefault: skip,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Ignore storage errors
    }
    if (!liveState) return;
    const nextState: LiveWorkoutState = {
      ...liveState,
      warmUpSkippedAll: skip,
      updatedAt: new Date().toISOString(),
    };
    setLiveState(nextState);
    fitnessRepo.saveLiveWorkout(userScope, nextState);
  };

  const swapCandidates = useMemo(() => {
    if (!currentExercise) return [];
    return EXERCISE_CATALOG.filter(
      (c) =>
        c.primaryMuscle === currentExercise.primaryMuscle &&
        c.name.toLowerCase() !== currentExercise.name.toLowerCase() &&
        (machineBusyOnly
          ? c.equipment.includes("bodyweight") ||
            c.equipment.includes("dumbbells_only")
          : c.equipment.includes(userEquipment) || userEquipment === "full_gym")
    );
  }, [currentExercise, userEquipment, machineBusyOnly]);

  const handleSwapExercise = (candidateId: string) => {
    if (!liveState || !currentExercise) return;
    const cat = EXERCISE_CATALOG.find((c) => c.id === candidateId);
    if (!cat) return;
    const replacement: ExerciseItem = {
      ...currentExercise,
      id: createId(cat.id),
      name: cat.name,
      primaryMuscle: cat.primaryMuscle,
      secondaryMuscles: cat.secondaryMuscles,
      equipment: cat.equipment,
      formCues: cat.formCues,
      commonMistakes: cat.commonMistakes,
      contraindicatedInjuries: cat.contraindicatedInjuries,
      source: cat.source,
      videoId: undefined,
    };
    const nextExercises = [...liveState.exercises];
    nextExercises[liveState.currentExerciseIndex] = replacement;
    persistLive({ ...liveState, exercises: nextExercises });
    setDrawerOpen(false);
  };

  const addSearchCandidates = useMemo(() => {
    const q = addQuery.toLowerCase().trim();
    const mapCat = (c: (typeof EXERCISE_CATALOG)[number]) => ({
      id: c.id,
      name: c.name,
      muscle: c.primaryMuscle,
      equipment: c.equipment[0] ?? ("full_gym" as EquipmentType),
      cues: c.formCues,
      mistakes: c.commonMistakes,
      source: c.source,
    });
    if (!q) return EXERCISE_CATALOG.slice(0, 8).map(mapCat);
    const catHits = EXERCISE_CATALOG.filter((c) =>
      c.name.toLowerCase().includes(q)
    );
    const dsHits = DATASET_EXERCISES.filter((d) =>
      d.name.toLowerCase().includes(q)
    ).slice(0, 6);
    return [
      ...catHits.map(mapCat),
      ...dsHits.map((d) => ({
        id: d.id,
        name: d.name,
        muscle: d.primaryMuscle ?? ("core" as const),
        equipment: d.formaEquipment,
        cues: d.instructions.slice(0, 3),
        mistakes: ["Avoid rushing through the movement."],
        source: d.source,
      })),
    ].slice(0, 10);
  }, [addQuery]);

  const handleAddExercise = (cand: (typeof addSearchCandidates)[number]) => {
    if (!liveState) return;
    const newItem: ExerciseItem = {
      id: createId(cand.id),
      name: cand.name,
      primaryMuscle: cand.muscle,
      secondaryMuscles: [],
      equipment: [cand.equipment],
      sets: 3,
      reps: "8-12",
      restSeconds: 90,
      formCues: cand.cues,
      commonMistakes: cand.mistakes,
      contraindicatedInjuries: [],
      source: cand.source,
    };
    const nextExercises = [...liveState.exercises, newItem];
    persistLive({
      ...liveState,
      exercises: nextExercises,
      currentExerciseIndex: nextExercises.length - 1,
    });
    setDrawerOpen(false);
    setAddQuery("");
  };

  const handleFinishWorkout = () => {
    if (!liveState) return;
    const todayIso = formatLocalIsoDate(new Date());
    const startMs = Date.parse(liveState.startedAt);
    const durationMinutes = Number.isFinite(startMs)
      ? Math.max(1, Math.round((Date.now() - startMs) / 60000))
      : 1;

    let totalSets = 0;
    let totalVolumeKg = 0;
    let exercisesCompleted = 0;
    const newLiftLogs: LiftLog[] = [];

    for (const ex of liveState.exercises) {
      const sets = liveState.completedSets[ex.id] ?? [];
      if (sets.length === 0) continue;
      exercisesCompleted++;
      totalSets += sets.length;
      for (const s of sets) {
        const w = Number.isFinite(s.weightKg) && s.weightKg >= 0 ? s.weightKg : 0;
        const r = Number.isFinite(s.reps) && s.reps >= 1 ? s.reps : 1;
        totalVolumeKg += w * r;
      }
      const bestSet = [...sets].sort(
        (a, b) => b.weightKg * b.reps - a.weightKg * a.reps
      )[0];
      if (bestSet) {
        newLiftLogs.push({
          id: createId("lift"),
          date: todayIso,
          exerciseName: ex.name,
          weightKg: bestSet.weightKg,
          reps: bestSet.reps,
          sets: sets.length,
        });
      }
    }

    if (newLiftLogs.length > 0) {
      fitnessRepo.saveLiftLogs(userScope, [...newLiftLogs, ...previousLifts]);
    }

    const warmUpItemsDone = (liveState.warmUpItems ?? []).filter((w) => w.status === "done").length;
    const warmUpTotal = warmUpPlan ? warmUpPlan.general.length + warmUpPlan.mobility.length : 0;
    const history = fitnessRepo.getWorkoutHistory(userScope);
    fitnessRepo.saveWorkoutHistory(userScope, [
      {
        id: createId("wh"),
        date: todayIso,
        sessionId: liveState.sessionId,
        sessionName: liveState.sessionName,
        durationMinutes,
        warmUpCompletedCount: warmUpItemsDone,
        warmUpTotalCount: warmUpTotal,
        warmUpSkippedAll: Boolean(liveState.warmUpSkippedAll ?? skipWarmUpDefault),
      },
      ...history,
    ]);

    fitnessRepo.clearLiveWorkout(userScope);
    skipRestTimer();
    setSummary({
      sessionName: liveState.sessionName,
      durationMinutes,
      totalSets,
      totalVolumeKg: Math.round(totalVolumeKg),
      exercisesCompleted,
    });
  };

  if (!hydrated) {
    return (
      <div className="max-w-2xl mx-auto p-6 space-y-4 animate-pulse">
        <div className="h-10 rounded-lg bg-[#15171B]" />
        <div className="h-72 rounded-lg bg-[#15171B]" />
      </div>
    );
  }

  if (summary) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-lg border border-[#252830] bg-[#15171B] p-6 space-y-6">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#22C55E]">
              <Check className="h-3.5 w-3.5" />
              Session Complete
            </span>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
              {summary.sessionName}
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-md bg-[#1C1F26] p-3.5">
              <p className="text-xs text-[#9296A1]">Duration</p>
              <p className="font-mono text-xl font-semibold text-[#EDEDEF] tabular-nums mt-0.5">
                {summary.durationMinutes} min
              </p>
            </div>
            <div className="rounded-md bg-[#1C1F26] p-3.5">
              <p className="text-xs text-[#9296A1]">Total Sets</p>
              <p className="font-mono text-xl font-semibold text-[#EDEDEF] tabular-nums mt-0.5">
                {summary.totalSets}
              </p>
            </div>
            <div className="rounded-md bg-[#1C1F26] p-3.5">
              <p className="text-xs text-[#9296A1]">Volume Lifted</p>
              <p className="font-mono text-xl font-semibold text-[#EDEDEF] tabular-nums mt-0.5">
                {summary.totalVolumeKg.toLocaleString()} kg
              </p>
            </div>
            <div className="rounded-md bg-[#1C1F26] p-3.5">
              <p className="text-xs text-[#9296A1]">Exercises</p>
              <p className="font-mono text-xl font-semibold text-[#EDEDEF] tabular-nums mt-0.5">
                {summary.exercisesCompleted}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Link
              href="/"
              className="flex-1 text-center rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0B0C0E] py-2.5 px-4 text-sm font-semibold"
            >
              Done
            </Link>
            <Link
              href="/planner"
              className="flex-1 text-center rounded-md border border-[#252830] bg-[#1C1F26] text-[#EDEDEF] py-2.5 px-4 text-sm font-medium"
            >
              View Progress
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!liveState) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-lg border border-[#252830] bg-[#15171B] p-6 text-center space-y-4">
          <h1 className="text-xl font-semibold text-[#EDEDEF]">
            No Workout Session Found
          </h1>
          <p className="text-sm text-[#9296A1]">
            Create or select a program first, then start a live workout.
          </p>
          <Link
            href="/workouts"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#F59E0B] text-[#0B0C0E] px-5 py-2.5 text-sm font-semibold"
          >
            <Dumbbell className="h-4 w-4" />
            Go to Programs
          </Link>
        </div>
      </div>
    );
  }

  const loggedSets = currentExercise
    ? liveState.completedSets[currentExercise.id] ?? []
    : [];
  const lastMatchingLift = currentExercise
    ? [...previousLifts]
        .reverse()
        .find(
          (l) => l.exerciseName.toLowerCase() === currentExercise.name.toLowerCase()
        )
    : undefined;
  const restActive = restRemainingSec > 0 || restPausedMs !== null;
  const restProgressPct =
    restDurationSec > 0
      ? Math.min(100, Math.max(0, (restRemainingSec / restDurationSec) * 100))
      : 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0C0E] text-[#EDEDEF]">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B0C0E]/95 border-b border-[#252830] px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            aria-label="Exit live workout"
            className="p-2 -ml-2 rounded-md text-[#9296A1] hover:text-[#EDEDEF] hover:bg-[#1C1F26]"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-sm sm:text-base font-semibold tracking-[-0.02em] truncate">
            {liveState.sessionName}
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-sm font-medium text-[#9296A1] tabular-nums">
            {formatClock(elapsedSec)}
          </span>
          <button
            type="button"
            onClick={handleFinishWorkout}
            className="px-3.5 py-1.5 rounded-md bg-[#1C1F26] border border-[#252830] hover:border-[#323640] text-xs font-semibold text-[#EDEDEF] cursor-pointer"
          >
            Finish
          </button>
        </div>
      </header>

      {/* Main Focused Area */}
      <div className="flex-1 w-full max-w-xl mx-auto px-4 py-6 pb-36 space-y-5">
        {warmUpPlan && (
          <WarmUpBlock
            plan={warmUpPlan}
            itemStates={liveState.warmUpItems ?? []}
            skippedAll={Boolean(liveState.warmUpSkippedAll ?? skipWarmUpDefault)}
            onMarkStatus={handleWarmUpStatus}
            onSkipAll={handleSkipWholeWarmUp}
          />
        )}

        {!currentExercise ? (
          <div className="rounded-lg border border-[#252830] bg-[#15171B] p-6 text-center space-y-4">
            <h2 className="text-lg font-semibold">Empty Workout</h2>
            <p className="text-xs text-[#9296A1]">
              Add your first exercise to begin logging sets.
            </p>
            <button
              type="button"
              onClick={() => {
                setDrawerTab("add");
                setDrawerOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-md bg-[#F59E0B] text-[#0B0C0E] px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Exercise
            </button>
          </div>
        ) : (
          <>
            {/* Active Exercise Card */}
            <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 sm:p-6 space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="font-mono text-xs text-[#9296A1] tabular-nums">
                    Exercise {liveState.currentExerciseIndex + 1} of{" "}
                    {liveState.exercises.length} ·{" "}
                    <span className="capitalize">{currentExercise.primaryMuscle}</span>
                  </p>
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
                    {currentExercise.name}
                  </h2>
                  <p className="text-xs font-mono text-[#9296A1] tabular-nums">
                    Target {currentExercise.sets} × {currentExercise.reps}
                    {lastMatchingLift
                      ? ` · Prev: ${formatGymWeight(
                          lastMatchingLift.weightKg,
                          activeGym?.constraints.weightUnit ?? "kg"
                        )} × ${lastMatchingLift.reps}`
                      : " · Prev: —"}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowVideoModal(true)}
                    aria-label="Watch form demo"
                    className="p-2 rounded-md border border-[#252830] bg-[#1C1F26] text-[#9296A1] hover:text-[#F59E0B] cursor-pointer"
                  >
                    <PlayCircle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerTab("cues");
                      setDrawerOpen(true);
                    }}
                    aria-label="Exercise options, notes, and swap"
                    className="p-2 rounded-md border border-[#252830] bg-[#1C1F26] text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Large Thumb-Friendly Steppers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-md bg-[#1C1F26] p-3.5 space-y-2">
                  <span className="text-xs text-[#9296A1] block">Weight (kg)</span>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => applyWeightValue(weightKg - 2.5)}
                      aria-label="Decrease weight"
                      className="h-11 w-11 rounded-md border border-[#252830] bg-[#15171B] flex items-center justify-center text-[#EDEDEF] hover:border-[#323640] cursor-pointer shrink-0"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      inputMode="decimal"
                      value={weightDraft}
                      onChange={(e) => {
                        setWeightDraft(e.target.value);
                        const n = Number(e.target.value);
                        if (Number.isFinite(n) && n >= 0) setWeightKg(n);
                      }}
                      onBlur={() => applyWeightValue(Number(weightDraft))}
                      aria-label="Set weight in kg"
                      className="w-20 h-11 text-center rounded-md border border-[#252830] bg-[#0B0C0E] font-mono text-lg font-semibold text-[#EDEDEF] tabular-nums focus:outline-none focus:border-[#F59E0B]"
                    />
                    <button
                      type="button"
                      onClick={() => applyWeightValue(weightKg + 2.5)}
                      aria-label="Increase weight"
                      className="h-11 w-11 rounded-md border border-[#252830] bg-[#15171B] flex items-center justify-center text-[#EDEDEF] hover:border-[#323640] cursor-pointer shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="rounded-md bg-[#1C1F26] p-3.5 space-y-2">
                  <span className="text-xs text-[#9296A1] block">Reps</span>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => applyRepsValue(reps - 1)}
                      aria-label="Decrease reps"
                      className="h-11 w-11 rounded-md border border-[#252830] bg-[#15171B] flex items-center justify-center text-[#EDEDEF] hover:border-[#323640] cursor-pointer shrink-0"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={repsDraft}
                      onChange={(e) => {
                        setRepsDraft(e.target.value);
                        const n = Number(e.target.value);
                        if (Number.isFinite(n) && n >= 1) setReps(Math.round(n));
                      }}
                      onBlur={() => applyRepsValue(Number(repsDraft))}
                      aria-label="Set reps"
                      className="w-20 h-11 text-center rounded-md border border-[#252830] bg-[#0B0C0E] font-mono text-lg font-semibold text-[#EDEDEF] tabular-nums focus:outline-none focus:border-[#F59E0B]"
                    />
                    <button
                      type="button"
                      onClick={() => applyRepsValue(reps + 1)}
                      aria-label="Increase reps"
                      className="h-11 w-11 rounded-md border border-[#252830] bg-[#15171B] flex items-center justify-center text-[#EDEDEF] hover:border-[#323640] cursor-pointer shrink-0"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Primary CTA + Prev/Next Exercise */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={liveState.currentExerciseIndex <= 0}
                  onClick={() =>
                    persistLive({
                      ...liveState,
                      currentExerciseIndex: Math.max(
                        0,
                        liveState.currentExerciseIndex - 1
                      ),
                    })
                  }
                  aria-label="Previous exercise"
                  className="h-12 w-12 rounded-md border border-[#252830] bg-[#1C1F26] flex items-center justify-center text-[#EDEDEF] disabled:opacity-30 cursor-pointer shrink-0"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={handleLogSet}
                  className="flex-1 h-12 rounded-md bg-[#F59E0B] hover:bg-[#D97706] text-[#0B0C0E] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="h-4 w-4 stroke-[2.5]" />
                  Log Set {loggedSets.length + 1}
                </button>

                <button
                  type="button"
                  disabled={
                    liveState.currentExerciseIndex >= liveState.exercises.length - 1
                  }
                  onClick={() =>
                    persistLive({
                      ...liveState,
                      currentExerciseIndex: Math.min(
                        liveState.exercises.length - 1,
                        liveState.currentExerciseIndex + 1
                      ),
                    })
                  }
                  aria-label="Next exercise"
                  className="h-12 w-12 rounded-md border border-[#252830] bg-[#1C1F26] flex items-center justify-center text-[#EDEDEF] disabled:opacity-30 cursor-pointer shrink-0"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Logged Sets */}
              {loggedSets.length > 0 && (
                <div className="pt-4 border-t border-[#252830] space-y-2">
                  <p className="text-xs font-mono text-[#9296A1] tabular-nums">
                    Logged ({loggedSets.length}/{currentExercise.sets})
                  </p>
                  <div className="space-y-1.5">
                    {loggedSets.map((s) => (
                      <div
                        key={s.setNumber}
                        className="flex items-center justify-between rounded-md bg-[#1C1F26] px-3 py-2 text-xs font-mono tabular-nums"
                      >
                        <span className="text-[#9296A1]">Set {s.setNumber}</span>
                        <span className="text-[#EDEDEF] font-medium">
                          {s.weightKg} kg × {s.reps}
                        </span>
                        <span className="h-5 w-5 rounded bg-[#F59E0B] text-[#0B0C0E] flex items-center justify-center">
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Unobtrusive Docked Rest Timer */}
      {restActive && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-[#15171B] border-t border-[#252830] pb-[env(safe-area-inset-bottom,0px)]">
          {/* Hairline Volt Lime Progress Bar */}
          <div className="h-0.5 w-full bg-[#252830]">
            <div
              className="h-full bg-[#F59E0B] transition-all duration-200"
              style={{ width: `${restProgressPct}%` }}
            />
          </div>
          <div className="max-w-xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9296A1]">Rest</span>
              <span className="font-mono text-base sm:text-lg font-semibold text-[#EDEDEF] tabular-nums">
                {formatClock(restRemainingSec)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => adjustRestSeconds(-15)}
                className="min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-mono text-[#EDEDEF] cursor-pointer"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => adjustRestSeconds(15)}
                className="min-h-[36px] px-2 sm:px-2.5 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-mono text-[#EDEDEF] cursor-pointer"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={toggleRestPause}
                aria-label={restPausedMs !== null ? "Resume timer" : "Pause timer"}
                className="min-h-[36px] min-w-[36px] p-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-[#EDEDEF] flex items-center justify-center cursor-pointer"
              >
                {restPausedMs !== null ? (
                  <Play className="h-3.5 w-3.5" />
                ) : (
                  <Pause className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={skipRestTimer}
                className="px-2.5 py-1.5 rounded-md bg-[#1C1F26] border border-[#252830] text-xs font-medium text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contextual Slide-Over Drawer for Notes, Swap, Add */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Exercise tools"
        >
          <div className="w-full max-w-md bg-[#15171B] border-l border-[#252830] h-full flex flex-col">
            <div className="px-5 py-4 border-b border-[#252830] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#EDEDEF]">
                Session Tools
              </h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close drawer"
                className="p-1.5 rounded-md text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 pt-3 flex gap-1.5 border-b border-[#252830] pb-3 text-xs">
              {currentExercise && (
                <>
                  <button
                    type="button"
                    onClick={() => setDrawerTab("cues")}
                    className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                      drawerTab === "cues"
                        ? "bg-[#1C1F26] text-[#EDEDEF] border border-[#252830]"
                        : "text-[#9296A1]"
                    }`}
                  >
                    Form Cues
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab("swap")}
                    className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                      drawerTab === "swap"
                        ? "bg-[#1C1F26] text-[#EDEDEF] border border-[#252830]"
                        : "text-[#9296A1]"
                    }`}
                  >
                    Swap
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setDrawerTab("add")}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                  drawerTab === "add"
                    ? "bg-[#1C1F26] text-[#EDEDEF] border border-[#252830]"
                    : "text-[#9296A1]"
                }`}
              >
                Add Exercise
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {drawerTab === "cues" && currentExercise && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="font-mono uppercase text-[#9296A1] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                      Form Cues
                    </p>
                    <ul className="list-disc pl-4 space-y-1.5 text-[#EDEDEF]">
                      {currentExercise.formCues.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[#252830] flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        setShowVideoModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#252830] bg-[#1C1F26] text-[#EDEDEF] font-medium cursor-pointer"
                    >
                      <PlayCircle className="h-3.5 w-3.5 text-[#F59E0B]" />
                      Watch Form Demo
                    </button>
                    <button
                      type="button"
                      onClick={handleSkipExercise}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#252830] bg-[#1C1F26] text-[#9296A1] hover:text-[#EDEDEF] font-medium cursor-pointer"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Skip Exercise
                    </button>
                  </div>
                </div>
              )}

              {drawerTab === "swap" && currentExercise && (
                <div className="space-y-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-[#9296A1]">
                    <input
                      type="checkbox"
                      checked={machineBusyOnly}
                      onChange={(e) => setMachineBusyOnly(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#F59E0B]"
                    />
                    <span>Equipment unavailable today (dumbbell &amp; bodyweight swap)</span>
                  </label>

                  {swapCandidates.length === 0 ? (
                    <p className="text-[#9296A1]">
                      No same-muscle alternatives found for this equipment filter.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {swapCandidates.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => handleSwapExercise(cand.id)}
                          className="w-full text-left rounded-md border border-[#252830] bg-[#1C1F26] hover:border-[#323640] px-3 py-2.5 font-medium text-[#EDEDEF] flex items-center justify-between cursor-pointer"
                        >
                          <span>{cand.name}</span>
                          <RefreshCw className="h-3.5 w-3.5 text-[#9296A1]" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {drawerTab === "add" && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={addQuery}
                    onChange={(e) => setAddQuery(e.target.value)}
                    placeholder="Search exercise to add..."
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-3 py-2 text-xs text-[#EDEDEF] focus:outline-none focus:border-[#F59E0B]"
                  />
                  <div className="space-y-1.5">
                    {addSearchCandidates.map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => handleAddExercise(cand)}
                        className="w-full text-left rounded-md border border-[#252830] bg-[#1C1F26] hover:border-[#323640] px-3 py-2.5 font-medium text-[#EDEDEF] flex items-center justify-between cursor-pointer"
                      >
                        <span>{cand.name}</span>
                        <span className="font-mono text-[11px] text-[#9296A1] capitalize">
                          {cand.muscle}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showVideoModal && currentExercise && (
        <ExerciseVideoPanel
          exercise={currentExercise}
          onClose={() => setShowVideoModal(false)}
        />
      )}
    </div>
  );
}
