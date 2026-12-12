"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  ExternalLink,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SkipForward,
  Sparkles,
  Sun,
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
import { useAuthScope } from "./AuthProvider";

export function LiveWorkoutRunner() {
  const { userScope } = useAuthScope();
  const searchParams = useSearchParams();
  const requestedSessionId = searchParams.get("sessionId");

  const [hydrated, setHydrated] = useState(false);
  const [liveState, setLiveState] = useState<LiveWorkoutState | null>(null);
  const [previousLifts, setPreviousLifts] = useState<LiftLog[]>([]);
  const [userEquipment, setUserEquipment] = useState<EquipmentType>("full_gym");

  // Set input state
  const [weightKg, setWeightKg] = useState(20);
  const [reps, setReps] = useState(10);

  // Automatic rest timer
  const [restRemaining, setRestRemaining] = useState(0);
  const [restPaused, setRestPaused] = useState(false);

  // Swap / Add / Demo / Summary
  const [showSwap, setShowSwap] = useState(false);
  const [machineBusyOnly, setMachineBusyOnly] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [showCues, setShowCues] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);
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
    const profile = fitnessRepo.getProfile(userScope);
    if (profile?.equipment) setUserEquipment(profile.equipment);
    const lifts = fitnessRepo.getLiftLogs(userScope);
    setPreviousLifts(lifts);

    const existingLive = fitnessRepo.getLiveWorkout(userScope);
    if (
      existingLive &&
      (!requestedSessionId || existingLive.sessionId === requestedSessionId)
    ) {
      setLiveState(existingLive);
      setHydrated(true);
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
    setHydrated(true);
  }, [userScope, requestedSessionId]);

  // Keep screen awake via Screen Wake Lock API when supported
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
            setWakeLockActive(true);
          }
        }
      } catch {
        setWakeLockActive(false);
      }
    }
    if (liveState && !summary) {
      void requestWakeLock();
    }
    return () => {
      mounted = false;
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [liveState?.sessionId, summary]);

  // Rest timer countdown
  useEffect(() => {
    if (restRemaining <= 0 || restPaused) return;
    const timer = setInterval(() => {
      setRestRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [restRemaining, restPaused]);

  const currentExercise: ExerciseItem | null = useMemo(() => {
    if (!liveState || liveState.exercises.length === 0) return null;
    const idx = Math.max(
      0,
      Math.min(liveState.currentExerciseIndex, liveState.exercises.length - 1)
    );
    return liveState.exercises[idx] ?? null;
  }, [liveState]);

  // Pre-fill weight & reps from last log or exercise default when exercise changes
  useEffect(() => {
    if (!currentExercise) return;
    setVideoId(currentExercise.videoId ?? null);
    setShowSwap(false);
    setShowAdd(false);

    const lastLift = [...previousLifts]
      .reverse()
      .find(
        (l) =>
          l.exerciseName.toLowerCase() === currentExercise.name.toLowerCase()
      );
    if (lastLift) {
      setWeightKg(lastLift.weightKg);
      setReps(lastLift.reps);
    } else {
      setWeightKg(currentExercise.weightKg ?? 20);
      const parsedRep = parseInt(currentExercise.reps, 10);
      setReps(Number.isFinite(parsedRep) && parsedRep > 0 ? parsedRep : 10);
    }
  }, [currentExercise?.id, previousLifts]);

  const persistLive = (next: LiveWorkoutState) => {
    const updated = { ...next, updatedAt: new Date().toISOString() };
    setLiveState(updated);
    fitnessRepo.saveLiveWorkout(userScope, updated);
  };

  const handleLogSet = () => {
    if (!liveState || !currentExercise) return;
    const existing = liveState.completedSets[currentExercise.id] ?? [];
    const newSet: LiveSetLog = {
      setNumber: existing.length + 1,
      weightKg: Math.max(0, weightKg),
      reps: Math.max(1, reps),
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
    setRestRemaining(currentExercise.restSeconds || 90);
    setRestPaused(false);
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
      id: `${cat.id}_${Date.now()}`,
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
    setShowSwap(false);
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
    if (!q) return EXERCISE_CATALOG.slice(0, 6).map(mapCat);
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
    ].slice(0, 8);
  }, [addQuery]);

  const handleAddExercise = (cand: (typeof addSearchCandidates)[number]) => {
    if (!liveState) return;
    const newItem: ExerciseItem = {
      id: `${cand.id}_${Date.now()}`,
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
    setShowAdd(false);
    setAddQuery("");
  };

  const handleFinishWorkout = () => {
    if (!liveState) return;
    const todayIso = formatLocalIsoDate(new Date());
    const startMs = new Date(liveState.startedAt).getTime();
    const durationMinutes = Math.max(
      1,
      Math.round((Date.now() - startMs) / 60000)
    );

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
        totalVolumeKg += s.weightKg * s.reps;
      }
      const bestSet = [...sets].sort(
        (a, b) => b.weightKg * b.reps - a.weightKg * a.reps
      )[0];
      if (bestSet) {
        newLiftLogs.push({
          id: `lift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          date: todayIso,
          exerciseName: ex.name,
          weightKg: bestSet.weightKg,
          reps: bestSet.reps,
          sets: sets.length,
        });
      }
    }

    if (newLiftLogs.length > 0) {
      fitnessRepo.saveLiftLogs(userScope, [...previousLifts, ...newLiftLogs]);
    }

    const history = fitnessRepo.getWorkoutHistory(userScope);
    fitnessRepo.saveWorkoutHistory(userScope, [
      ...history,
      {
        id: `wh_${Date.now()}`,
        date: todayIso,
        sessionId: liveState.sessionId,
        sessionName: liveState.sessionName,
        durationMinutes,
      },
    ]);

    fitnessRepo.clearLiveWorkout(userScope);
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
      <div className="nb-card bg-[var(--surface)] p-6 animate-pulse">
        Loading live workout session...
      </div>
    );
  }

  if (summary) {
    return (
      <div className="nb-card bg-[var(--surface)] p-6 sm:p-8 max-w-xl mx-auto space-y-5">
        <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase bg-[var(--olive)] text-[#141414]">
          Workout Complete
        </span>
        <h1 className="font-display text-3xl font-bold">{summary.sessionName}</h1>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="text-xs font-mono text-[var(--muted)]">Duration</p>
            <p className="text-xl font-bold">{summary.durationMinutes} min</p>
          </div>
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="text-xs font-mono text-[var(--muted)]">Total Sets</p>
            <p className="text-xl font-bold">{summary.totalSets}</p>
          </div>
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="text-xs font-mono text-[var(--muted)]">Volume Lifted</p>
            <p className="text-xl font-bold">{summary.totalVolumeKg} kg</p>
          </div>
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3">
            <p className="text-xs font-mono text-[var(--muted)]">Exercises</p>
            <p className="text-xl font-bold">{summary.exercisesCompleted}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/workouts"
            className="nb-btn bg-[var(--terracotta)] text-[#141414] px-4 py-2 text-sm font-bold"
          >
            Back to Workouts
          </Link>
          <Link
            href="/planner"
            className="nb-btn bg-[var(--bg)] px-4 py-2 text-sm font-bold"
          >
            View Progress &amp; Planner
          </Link>
        </div>
      </div>
    );
  }

  if (!liveState || !currentExercise) {
    return (
      <div className="nb-card bg-[var(--surface)] p-8 max-w-lg mx-auto text-center space-y-4">
        <h1 className="font-display text-2xl font-bold">
          No Workout Session Found
        </h1>
        <p className="text-sm text-[var(--muted)]">
          Generate or build a workout session first on the Workouts page, then tap Start Live Workout.
        </p>
        <Link
          href="/workouts"
          className="nb-btn inline-flex items-center gap-2 bg-[var(--terracotta)] text-[#141414] px-4 py-2 text-sm font-bold"
        >
          <Dumbbell className="h-4 w-4" />
          Go to Workouts
        </Link>
      </div>
    );
  }

  const loggedSets = liveState.completedSets[currentExercise.id] ?? [];
  const lastMatchingLift = [...previousLifts]
    .reverse()
    .find(
      (l) => l.exerciseName.toLowerCase() === currentExercise.name.toLowerCase()
    );
  const ytSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${currentExercise.name} proper form`
  )}`;

  return (
    <div className="space-y-5 pb-32 max-w-3xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-[var(--border)] pb-3">
        <div className="flex items-center gap-2">
          <Link
            href="/workouts"
            className="nb-btn bg-[var(--surface)] p-2"
            aria-label="Exit live workout"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="text-[11px] font-mono font-bold uppercase text-[var(--muted)]">
              Live Session · Autosaved
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold">
              {liveState.sessionName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {wakeLockActive && (
            <span className="inline-flex items-center gap-1 border border-[var(--border)] bg-[var(--olive)]/25 px-2 py-1 text-[11px] font-mono">
              <Sun className="h-3 w-3" /> Screen Awake
            </span>
          )}
          <button
            type="button"
            onClick={handleFinishWorkout}
            className="nb-btn bg-[var(--olive)] text-[#141414] px-3 py-1.5 text-xs font-bold"
          >
            Finish Workout
          </button>
        </div>
      </div>

      {/* Rest Timer Banner */}
      {restRemaining > 0 && (
        <div className="nb-card bg-[var(--mustard)] text-[#141414] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            <div>
              <p className="text-[11px] font-mono font-bold uppercase">
                Rest Timer
              </p>
              <p className="text-2xl font-mono font-bold">
                {Math.floor(restRemaining / 60)}:
                {String(restRemaining % 60).padStart(2, "0")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRestRemaining((r) => Math.max(0, r - 15))}
              className="nb-btn bg-[var(--surface)] text-[var(--ink)] px-2.5 py-1 text-xs font-bold"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() => setRestRemaining((r) => r + 15)}
              className="nb-btn bg-[var(--surface)] text-[var(--ink)] px-2.5 py-1 text-xs font-bold"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => setRestPaused((p) => !p)}
              className="nb-btn bg-[var(--surface)] text-[var(--ink)] px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1"
            >
              {restPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {restPaused ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() => setRestRemaining(0)}
              className="nb-btn bg-[var(--terracotta)] text-[#141414] px-2.5 py-1 text-xs font-bold"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Current Exercise Card */}
      <section className="nb-card bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
              Exercise {liveState.currentExerciseIndex + 1} of{" "}
              {liveState.exercises.length} ·{" "}
              <span className="capitalize">{currentExercise.primaryMuscle}</span>
            </p>
            <h2 className="font-display text-2xl font-bold mt-0.5">
              {currentExercise.name}
            </h2>
            <p className="text-xs font-mono text-[var(--muted)] mt-1">
              Target: {currentExercise.sets} sets × {currentExercise.reps} reps · Rest{" "}
              {currentExercise.restSeconds}s
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setShowSwap((v) => !v);
                setShowAdd(false);
              }}
              className="nb-btn bg-[var(--bg)] px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Swap
            </button>
            <button
              type="button"
              onClick={handleSkipExercise}
              className="nb-btn bg-[var(--bg)] px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1"
            >
              <SkipForward className="h-3.5 w-3.5" /> Skip
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAdd((v) => !v);
                setShowSwap(false);
              }}
              className="nb-btn bg-[var(--bg)] px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>

        {/* Previous Performance */}
        <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs flex items-center justify-between">
          <span className="font-mono font-bold uppercase text-[var(--muted)]">
            Previous Performance
          </span>
          <span className="font-mono font-bold">
            {lastMatchingLift
              ? `${lastMatchingLift.weightKg} kg × ${lastMatchingLift.reps} reps (${lastMatchingLift.date})`
              : "First recorded session"}
          </span>
        </div>

        {/* Demo & Cues Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCues((v) => !v)}
            className="nb-btn bg-[var(--bg)] px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {showCues ? "Hide Form Cues" : "Show Form Cues & Demo"}
          </button>
          <a
            href={ytSearch}
            target="_blank"
            rel="noopener noreferrer"
            className="nb-btn bg-[var(--bg)] px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Video Demo
          </a>
        </div>

        {showCues && (
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-xs space-y-2">
            {videoId && (
              <div className="aspect-video w-full border border-[var(--border)] overflow-hidden">
                <iframe
                  src={`https://www.youtube.com/embed/${videoId}`}
                  title={currentExercise.name}
                  className="h-full w-full"
                  allowFullScreen
                />
              </div>
            )}
            <p className="font-mono font-bold uppercase">Form Cues</p>
            <ul className="list-disc pl-4 space-y-1">
              {currentExercise.formCues.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Swap Panel */}
        {showSwap && (
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono font-bold uppercase">
                Swap (Same Muscle: {currentExercise.primaryMuscle})
              </p>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={machineBusyOnly}
                  onChange={(e) => setMachineBusyOnly(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--terracotta)]"
                />
                <span>Machine busy / missing (DB &amp; Bodyweight)</span>
              </label>
            </div>
            {swapCandidates.length === 0 ? (
              <p className="text-[var(--muted)]">
                No matching same-muscle alternatives for your equipment. Use Add to pick any exercise.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {swapCandidates.map((cand) => (
                  <button
                    key={cand.id}
                    type="button"
                    onClick={() => handleSwapExercise(cand.id)}
                    className="w-full text-left border border-[var(--border)] bg-[var(--surface)] px-3 py-2 hover:bg-[var(--mustard)]/25 font-bold"
                  >
                    {cand.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add Exercise Panel */}
        {showAdd && (
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-2 text-xs">
            <input
              type="text"
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
              placeholder="Search exercise to add..."
              className="nb-input w-full px-2.5 py-1.5 text-xs"
            />
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {addSearchCandidates.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => handleAddExercise(cand)}
                  className="w-full text-left border border-[var(--border)] bg-[var(--surface)] px-3 py-2 hover:bg-[var(--olive)]/25 font-bold"
                >
                  + {cand.name} ({cand.muscle})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* One-Handed Set Logger */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-2 min-w-0">
            <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
              Weight (kg)
            </p>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setWeightKg((w) => Math.max(0, w - 2.5))}
                aria-label="Decrease weight"
                className="nb-btn bg-[var(--surface)] p-2"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={0}
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value) || 0)}
                aria-label="Set weight in kg"
                className="nb-input w-20 text-center py-1.5 text-base font-bold font-mono"
              />
              <button
                type="button"
                onClick={() => setWeightKg((w) => w + 2.5)}
                aria-label="Increase weight"
                className="nb-btn bg-[var(--surface)] p-2"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-2">
            <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
              Reps
            </p>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setReps((r) => Math.max(1, r - 1))}
                aria-label="Decrease reps"
                className="nb-btn bg-[var(--surface)] p-2"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={1}
                value={reps}
                onChange={(e) => setReps(Math.max(1, Number(e.target.value) || 1))}
                aria-label="Set reps"
                className="nb-input w-20 text-center py-1.5 text-base font-bold font-mono"
              />
              <button
                type="button"
                onClick={() => setReps((r) => r + 1)}
                aria-label="Increase reps"
                className="nb-btn bg-[var(--surface)] p-2"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Logged Sets List */}
        {loggedSets.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
              Completed Sets ({loggedSets.length}/{currentExercise.sets})
            </p>
            <div className="flex flex-wrap gap-2">
              {loggedSets.map((s) => (
                <span
                  key={s.setNumber}
                  className="inline-flex items-center gap-1 border-[2px] border-[var(--border)] bg-[var(--olive)]/25 px-2.5 py-1 text-xs font-mono font-bold"
                >
                  <Check className="h-3 w-3" /> Set {s.setNumber}: {s.weightKg}kg × {s.reps}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* One-Handed Bottom Action Bar */}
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
          className="nb-btn bg-[var(--surface)] px-3 py-3 text-xs font-bold disabled:opacity-40"
          aria-label="Previous exercise"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={handleLogSet}
          className="nb-btn flex-1 bg-[var(--terracotta)] text-[#141414] py-3.5 text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2"
        >
          <Flame className="h-5 w-5" />
          Log Set {loggedSets.length + 1} &amp; Start Rest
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
          className="nb-btn bg-[var(--surface)] px-3 py-3 text-xs font-bold disabled:opacity-40"
          aria-label="Next exercise"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
