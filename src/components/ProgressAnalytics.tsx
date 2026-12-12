"use client";

import React, { useMemo, useState } from "react";
import { Award, TrendingUp, AlertTriangle } from "lucide-react";
import type {
  LiftLog,
  MuscleGroup,
  WeeklySchedule,
  WeightLog,
  WorkoutSession,
} from "@/types/fitness";
import {
  calculateWeeklyMuscleVolume,
  computePersonalRecords,
  estimateOneRepMax,
  suggestNextProgression,
} from "@/lib/workouts/progressionEngine";
import { BodyDiagram } from "./BodyDiagram";

interface ProgressAnalyticsProps {
  liftLogs: LiftLog[];
  weightLogs: WeightLog[];
  sessions: WorkoutSession[];
  activeSchedule: WeeklySchedule | null;
  readinessScore?: number | null;
}

export function ProgressAnalytics({
  liftLogs,
  weightLogs,
  sessions,
  activeSchedule,
  readinessScore,
}: ProgressAnalyticsProps) {
  const prs = useMemo(() => computePersonalRecords(liftLogs), [liftLogs]);
  const [selectedExercise, setSelectedExercise] = useState<string>(
    () => prs[0]?.exerciseName ?? ""
  );
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);

  const activeExName =
    selectedExercise || prs[0]?.exerciseName || "";

  const exerciseHistory = useMemo(
    () =>
      liftLogs
        .filter(
          (l) =>
            l.exerciseName.trim().toLowerCase() ===
            activeExName.trim().toLowerCase()
        )
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-8),
    [liftLogs, activeExName]
  );

  const suggestion = useMemo(
    () =>
      activeExName
        ? suggestNextProgression(activeExName, liftLogs, 10, readinessScore)
        : null,
    [activeExName, liftLogs, readinessScore]
  );

  const muscleVolumes = useMemo(
    () => calculateWeeklyMuscleVolume(sessions, activeSchedule),
    [sessions, activeSchedule]
  );

  const heatmap = useMemo(() => {
    const map: Partial<
      Record<
        MuscleGroup,
        { weeklySets: number; status: "neglected" | "optimal" | "overworked" }
      >
    > = {};
    for (const v of muscleVolumes) {
      map[v.muscle] = { weeklySets: v.weeklySets, status: v.status };
    }
    return map;
  }, [muscleVolumes]);

  const neglected = muscleVolumes.filter((v) => v.status === "neglected");
  const overworked = muscleVolumes.filter((v) => v.status === "overworked");

  const sortedWeights = useMemo(
    () => [...weightLogs].sort((a, b) => a.date.localeCompare(b.date)).slice(-8),
    [weightLogs]
  );

  const max1Rm = Math.max(
    1,
    ...exerciseHistory.map((e) => estimateOneRepMax(e.weightKg, e.reps))
  );
  const minW = sortedWeights.length
    ? Math.min(...sortedWeights.map((w) => w.weightKg)) - 2
    : 0;
  const maxW = sortedWeights.length
    ? Math.max(...sortedWeights.map((w) => w.weightKg)) + 2
    : 100;

  return (
    <section
      id="progress-analytics"
      className="nb-card bg-[var(--surface)] p-5 sm:p-6 space-y-6"
    >
      <div className="border-b-[3px] border-[var(--border)] pb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
            Analytics &amp; Auto-Progression
          </p>
          <h2 className="font-display text-2xl font-bold">
            Progress, 1RM &amp; Muscle Heatmap
          </h2>
        </div>
        {prs.length > 0 && (
          <span className="inline-flex items-center gap-1.5 border-[2px] border-[var(--border)] bg-[var(--mustard)] text-[#141414] px-3 py-1 text-xs font-mono font-bold">
            <Award className="h-3.5 w-3.5" />
            {prs.length} Tracked PRs
          </span>
        )}
      </div>

      {/* Auto-progression & Deload card */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-[var(--terracotta)]" />
              Lift &amp; Estimated 1RM Trend
            </h3>
            {prs.length > 0 && (
              <select
                value={activeExName}
                onChange={(e) => setSelectedExercise(e.target.value)}
                aria-label="Select exercise for 1RM chart"
                className="nb-input px-2.5 py-1 text-xs font-bold"
              >
                {prs.map((p) => (
                  <option key={p.exerciseName} value={p.exerciseName}>
                    {p.exerciseName}
                  </option>
                ))}
              </select>
            )}
          </div>

          {exerciseHistory.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              Log lifts in Live Workout Mode or below to view estimated 1RM charts and next-session progression targets.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 items-end pt-2">
                {exerciseHistory.map((log) => {
                  const est = estimateOneRepMax(log.weightKg, log.reps);
                  const pct = Math.max(12, Math.round((est / max1Rm) * 100));
                  return (
                    <div key={log.id} className="text-center space-y-1">
                      <div className="h-20 w-full border-[2px] border-[var(--border)] bg-[var(--surface)] flex items-end">
                        <div
                          className="w-full bg-[var(--terracotta)]"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[10px] font-mono font-bold">
                        {est}kg
                      </p>
                      <p className="text-[9px] font-mono text-[var(--muted)]">
                        {log.date.slice(5)}
                      </p>
                    </div>
                  );
                })}
              </div>

              {suggestion && (
                <div
                  className={`border-[2px] border-[var(--border)] p-3 text-xs space-y-1 ${
                    suggestion.deloadRecommended
                      ? "bg-[var(--mustard)]/30"
                      : "bg-[var(--olive)]/20"
                  }`}
                >
                  <p className="font-mono font-bold uppercase flex items-center gap-1.5">
                    {suggestion.deloadRecommended && (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    Next Session Target: {suggestion.suggestedWeightKg} kg ×{" "}
                    {suggestion.suggestedReps} reps
                  </p>
                  <p>{suggestion.reason}</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Body Weight Trend + Personal Records */}
        <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
          <h3 className="font-display text-base font-bold">
            Body Weight Trend &amp; Personal Records
          </h3>
          {sortedWeights.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">
              Log your body weight below to see your trend chart.
            </p>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 items-end pt-2">
              {sortedWeights.map((w) => {
                const span = Math.max(1, maxW - minW);
                const pct = Math.max(
                  15,
                  Math.round(((w.weightKg - minW) / span) * 100)
                );
                return (
                  <div key={w.id} className="text-center space-y-1">
                    <div className="h-16 w-full border-[2px] border-[var(--border)] bg-[var(--surface)] flex items-end">
                      <div
                        className="w-full bg-[var(--dusty-blue)]"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-mono font-bold">
                      {w.weightKg}kg
                    </p>
                    <p className="text-[9px] font-mono text-[var(--muted)]">
                      {w.date.slice(5)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {prs.length > 0 && (
            <div className="border-t border-[var(--border)] pt-2 space-y-1 text-xs">
              <p className="font-mono font-bold uppercase text-[var(--muted)]">
                Top Personal Records (Est. 1RM)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {prs.slice(0, 4).map((pr) => (
                  <div
                    key={pr.exerciseName}
                    className="border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 flex justify-between"
                  >
                    <span className="font-bold truncate pr-2">
                      {pr.exerciseName}
                    </span>
                    <span className="font-mono shrink-0">
                      {pr.bestEst1Rm} kg
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Weekly Muscle Volume Heatmap */}
      <div className="border-t-[2px] border-[var(--border)] pt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold">
              Weekly Volume per Muscle Heatmap
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Based on your active weekly schedule. Tap any muscle to inspect its weekly set count.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-mono font-bold">
            <span className="border border-[var(--border)] bg-[var(--mustard)] text-[#141414] px-2 py-0.5">
              &lt;6 sets: Neglected
            </span>
            <span className="border border-[var(--border)] bg-[var(--olive)] text-[#141414] px-2 py-0.5">
              6–20 sets: Optimal
            </span>
            <span className="border border-[var(--border)] bg-[var(--terracotta)] text-[#141414] px-2 py-0.5">
              &gt;20 sets: Overworked
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6">
            <BodyDiagram
              selectedMuscles={selectedMuscle ? [selectedMuscle] : []}
              onToggleMuscle={(m) =>
                setSelectedMuscle((prev) => (prev === m ? null : m))
              }
              heatmap={heatmap}
            />
          </div>

          <div className="lg:col-span-6 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              {muscleVolumes.map((v) => (
                <button
                  key={v.muscle}
                  type="button"
                  onClick={() => setSelectedMuscle(v.muscle)}
                  className={`border-[2px] border-[var(--border)] p-2 text-left ${
                    selectedMuscle === v.muscle
                      ? "ring-2 ring-[var(--ink)]"
                      : ""
                  } bg-[var(--bg)]`}
                >
                  <p className="font-bold capitalize">{v.muscle}</p>
                  <p className="font-mono text-[11px]">
                    {v.weeklySets} sets ·{" "}
                    <span className="capitalize">{v.status}</span>
                  </p>
                </button>
              ))}
            </div>

            {(neglected.length > 0 || overworked.length > 0) && (
              <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 text-xs space-y-1">
                {neglected.length > 0 && (
                  <p>
                    <strong>Neglected (&lt;6 sets/wk):</strong>{" "}
                    {neglected.map((n) => n.muscle).join(", ")}
                  </p>
                )}
                {overworked.length > 0 && (
                  <p>
                    <strong>Overworked (&gt;20 sets/wk):</strong>{" "}
                    {overworked.map((o) => o.muscle).join(", ")}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
