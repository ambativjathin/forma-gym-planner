"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Award, TrendingUp } from "lucide-react";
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
import {
  computeConsistencyPercent,
  computeWeeklySessionsCount,
  computeWorkoutStreak,
} from "@/lib/workouts/stats";
import type { WorkoutHistoryRecord } from "@/lib/storage/repository";
import { BodyDiagram } from "./BodyDiagram";

interface ProgressAnalyticsProps {
  liftLogs: LiftLog[];
  weightLogs: WeightLog[];
  sessions: WorkoutSession[];
  activeSchedule: WeeklySchedule | null;
  workoutHistory?: WorkoutHistoryRecord[];
  targetDaysPerWeek?: number;
  readinessScore?: number | null;
}

type ChartTab = "volume" | "strength" | "consistency";

export function ProgressAnalytics({
  liftLogs,
  weightLogs,
  sessions,
  activeSchedule,
  workoutHistory = [],
  targetDaysPerWeek = 4,
  readinessScore,
}: ProgressAnalyticsProps) {
  const [activeTab, setActiveTab] = useState<ChartTab>("strength");
  const prs = useMemo(() => computePersonalRecords(liftLogs), [liftLogs]);
  const [selectedExercise, setSelectedExercise] = useState<string>(
    () => prs[0]?.exerciseName ?? ""
  );
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);

  const activeExName = selectedExercise || prs[0]?.exerciseName || "";

  const exerciseHistory = useMemo(
    () =>
      liftLogs
        .filter(
          (l) =>
            l.exerciseName.trim().toLowerCase() ===
              activeExName.trim().toLowerCase() &&
            Number.isFinite(l.weightKg) &&
            Number.isFinite(l.reps)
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

  const sortedWeights = useMemo(
    () =>
      [...weightLogs]
        .filter((w) => Number.isFinite(w.weightKg) && w.weightKg > 0)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-8),
    [weightLogs]
  );

  const max1Rm = Math.max(
    1,
    ...exerciseHistory.map((e) => estimateOneRepMax(e.weightKg, e.reps))
  );
  const maxMuscleSets = Math.max(1, ...muscleVolumes.map((m) => m.weeklySets));
  const minW = sortedWeights.length
    ? Math.min(...sortedWeights.map((w) => w.weightKg)) - 2
    : 0;
  const maxW = sortedWeights.length
    ? Math.max(...sortedWeights.map((w) => w.weightKg)) + 2
    : 100;

  const weeklySessions = computeWeeklySessionsCount(workoutHistory);
  const streak = computeWorkoutStreak(workoutHistory);
  const consistencyPct = computeConsistencyPercent(
    weeklySessions,
    targetDaysPerWeek
  );

  return (
    <section
      id="progress-analytics"
      className="rounded-lg border border-[#252830] bg-[#15171B] p-5 sm:p-6 space-y-6"
    >
      {/* Header + Segmented Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#252830] pb-4">
        <div className="space-y-0.5">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#EDEDEF]">
            Performance Analytics
          </h2>
          <p className="text-xs text-[#9296A1]">
            {prs.length > 0
              ? `${prs.length} tracked personal records`
              : "Log lifts or sessions to populate trends"}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Analytics view"
          className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto rounded-md border border-[#252830] bg-[#0B0C0E] p-1 text-xs"
        >
          {(
            [
              { id: "volume", label: "Volume" },
              { id: "strength", label: "Strength / 1RM" },
              { id: "consistency", label: "Consistency" },
            ] as { id: ChartTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#1C1F26] text-[#EDEDEF]"
                  : "text-[#9296A1] hover:text-[#EDEDEF]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. STRENGTH / 1RM VIEW */}
      {activeTab === "strength" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#EDEDEF]">
              <TrendingUp className="h-4 w-4 text-[#F59E0B]" />
              <span>Estimated 1RM Trend</span>
            </div>

            {prs.length > 0 && (
              <select
                value={activeExName}
                onChange={(e) => setSelectedExercise(e.target.value)}
                aria-label="Select exercise for 1RM chart"
                className="rounded-md border border-[#252830] bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-[#EDEDEF] focus:outline-none focus:border-[#F59E0B]"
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
            <div className="rounded-md bg-[#1C1F26] p-6 text-center text-xs text-[#9296A1]">
              Log lifts in a live workout or in the Lift Log below to track estimated 1RM progression.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 items-end pt-2">
                {exerciseHistory.map((log) => {
                  const est = estimateOneRepMax(log.weightKg, log.reps);
                  const pct = Math.max(10, Math.round((est / max1Rm) * 100));
                  return (
                    <div key={log.id} className="text-center space-y-1.5">
                      <div className="h-28 w-full rounded bg-[#1C1F26] flex items-end p-1">
                        <div
                          className="w-full rounded-sm bg-[#F59E0B]"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono font-medium text-[#EDEDEF] tabular-nums">
                        {est} kg
                      </p>
                      <p className="text-[10px] font-mono text-[#5A5E6B] tabular-nums">
                        {log.date.slice(5)}
                      </p>
                    </div>
                  );
                })}
              </div>

              {suggestion && (
                <div className="rounded-md bg-[#1C1F26] p-3.5 text-xs space-y-1">
                  <p className="font-mono font-medium text-[#EDEDEF] flex items-center gap-1.5 tabular-nums">
                    {suggestion.deloadRecommended && (
                      <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B]" />
                    )}
                    Next Target: {suggestion.suggestedWeightKg} kg ×{" "}
                    {suggestion.suggestedReps} reps
                  </p>
                  <p className="text-[#9296A1]">{suggestion.reason}</p>
                </div>
              )}
            </div>
          )}

          {prs.length > 0 && (
            <div className="pt-4 border-t border-[#252830] space-y-2.5">
              <p className="text-xs font-medium text-[#9296A1] flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5" />
                Top Personal Records
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {prs.slice(0, 4).map((pr) => (
                  <div
                    key={pr.exerciseName}
                    className="rounded-md bg-[#1C1F26] px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-[#EDEDEF] truncate">
                      {pr.exerciseName}
                    </span>
                    <span className="font-mono text-[#F59E0B] shrink-0 tabular-nums">
                      {pr.bestEst1Rm} kg
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. VOLUME VIEW */}
      {activeTab === "volume" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#9296A1]">
              Weekly direct + 0.5× secondary sets from your active schedule.
            </p>
            <button
              type="button"
              onClick={() => setShowHeatmap((v) => !v)}
              className="px-3 py-1.5 rounded-md border border-[#252830] bg-[#1C1F26] text-xs font-medium text-[#EDEDEF] cursor-pointer"
            >
              {showHeatmap ? "Hide Body Heatmap" : "Show Body Heatmap"}
            </button>
          </div>

          <div className="space-y-2">
            {muscleVolumes.map((v) => {
              const pct = Math.min(100, Math.round((v.weeklySets / maxMuscleSets) * 100));
              return (
                <div key={v.muscle} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="capitalize font-medium text-[#EDEDEF]">
                      {v.muscle}
                    </span>
                    <span className="font-mono text-[#9296A1] tabular-nums">
                      {v.weeklySets} sets ·{" "}
                      <span
                        className={
                          v.status === "optimal"
                            ? "text-[#22C55E]"
                            : v.status === "overworked"
                            ? "text-[#EF4444]"
                            : "text-[#9296A1]"
                        }
                      >
                        {v.status}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded bg-[#1C1F26] overflow-hidden">
                    <div
                      className={`h-full rounded ${
                        v.status === "optimal"
                          ? "bg-[#22C55E]"
                          : v.status === "overworked"
                          ? "bg-[#F59E0B]"
                          : "bg-[#5A5E6B]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {showHeatmap && (
            <div className="pt-4 border-t border-[#252830]">
              <BodyDiagram
                selectedMuscles={selectedMuscle ? [selectedMuscle] : []}
                onToggleMuscle={(m) =>
                  setSelectedMuscle((prev) => (prev === m ? null : m))
                }
                heatmap={heatmap}
              />
            </div>
          )}
        </div>
      )}

      {/* 3. CONSISTENCY VIEW */}
      {activeTab === "consistency" && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-md bg-[#1C1F26] p-3.5">
              <span className="text-xs text-[#9296A1] block">This Week</span>
              <span className="font-mono text-xl font-semibold text-[#EDEDEF] tabular-nums">
                {weeklySessions}/{targetDaysPerWeek}
              </span>
            </div>
            <div className="rounded-md bg-[#1C1F26] p-3.5">
              <span className="text-xs text-[#9296A1] block">Adherence</span>
              <span className="font-mono text-xl font-semibold text-[#F59E0B] tabular-nums">
                {consistencyPct}%
              </span>
            </div>
            <div className="rounded-md bg-[#1C1F26] p-3.5">
              <span className="text-xs text-[#9296A1] block">Streak</span>
              <span className="font-mono text-xl font-semibold text-[#EDEDEF] tabular-nums">
                {streak}d
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#9296A1]">
              Body Weight Trend (kg)
            </p>
            {sortedWeights.length === 0 ? (
              <p className="text-xs text-[#5A5E6B]">
                No body weight logs recorded yet.
              </p>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 items-end pt-2">
                {sortedWeights.map((w) => {
                  const span = Math.max(1, maxW - minW);
                  const pct = Math.max(
                    15,
                    Math.round(((w.weightKg - minW) / span) * 100)
                  );
                  return (
                    <div key={w.id} className="text-center space-y-1.5">
                      <div className="h-24 w-full rounded bg-[#1C1F26] flex items-end p-1">
                        <div
                          className="w-full rounded-sm bg-[#9296A1]"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono font-medium text-[#EDEDEF] tabular-nums">
                        {w.weightKg}
                      </p>
                      <p className="text-[10px] font-mono text-[#5A5E6B] tabular-nums">
                        {w.date.slice(5)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
