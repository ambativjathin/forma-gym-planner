"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  PlayCircle,
  SkipForward,
  Timer,
} from "lucide-react";
import type { ExerciseItem, WarmUpItemState } from "@/types/fitness";
import type { WarmUpDrill } from "@/lib/workouts/warmUpDrills";
import type { GeneratedWarmUpPlan } from "@/lib/workouts/warmUpGenerator";
import { ExerciseVideoPanel } from "./ExerciseVideoPanel";

interface WarmUpBlockProps {
  plan: GeneratedWarmUpPlan;
  itemStates: WarmUpItemState[];
  skippedAll: boolean;
  onMarkStatus: (drillId: string, name: string, status: "done" | "skipped") => void;
  onSkipAll: (skip: boolean) => void;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export function WarmUpBlock({
  plan,
  itemStates,
  skippedAll,
  onMarkStatus,
  onSkipAll,
}: WarmUpBlockProps) {
  const [expanded, setExpanded] = useState(!skippedAll);
  const [openStepsId, setOpenStepsId] = useState<string | null>(null);
  const [videoDrill, setVideoDrill] = useState<WarmUpDrill | null>(null);
  const [activeTimerId, setActiveTimerId] = useState<string | null>(null);
  const [timerRemaining, setTimerRemaining] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const allDrills = [...plan.general, ...plan.mobility];
  const stateMap = new Map(itemStates.map((s) => [s.drillId, s.status]));
  const doneCount = allDrills.filter((d) => stateMap.get(d.id) === "done").length;

  useEffect(() => {
    if (!timerRunning || !activeTimerId) return;
    const id = setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setAnnouncement("Warm-up timer complete.");
          return 0;
        }
        if (prev === 11) {
          setAnnouncement("10 seconds remaining.");
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, activeTimerId]);

  const startOrToggleTimer = (drillId: string, seconds: number, name: string) => {
    if (activeTimerId === drillId) {
      setTimerRunning((r) => {
        setAnnouncement(!r ? `${name} timer resumed` : `${name} timer paused`);
        return !r;
      });
      return;
    }
    setActiveTimerId(drillId);
    setTimerRemaining(seconds);
    setTimerRunning(true);
    setAnnouncement(`${name} timer started for ${formatTimer(seconds)}`);
  };

  return (
    <section
      aria-label="Warm-up block"
      className="rounded-lg border border-[#252830] bg-[#15171B] overflow-hidden"
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#252830]">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-left"
        >
          <span className="text-sm font-semibold text-[#EDEDEF]">
            Warm-up · ~{plan.estimatedMinutes} min
          </span>
          <span className="rounded bg-[#1C1F26] border border-[#252830] px-1.5 py-0.5 text-[10px] font-mono text-[#9296A1]">
            {skippedAll ? "Skipped" : `${doneCount}/${allDrills.length} done`}
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-[#9296A1]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#9296A1]" aria-hidden="true" />
          )}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const nextSkip = !skippedAll;
              onSkipAll(nextSkip);
              setExpanded(!nextSkip);
            }}
            className="text-xs font-medium text-[#9296A1] hover:text-[#F59E0B] underline"
          >
            {skippedAll ? "Restore warm-up" : "Skip whole warm-up"}
          </button>
        </div>
      </div>

      {expanded && !skippedAll && (
        <div className="p-4 space-y-4">
          <div className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3 text-xs space-y-1">
            <p className="text-[#EDEDEF] font-medium">
              Pain? Stop and skip any drill that feels sharp or uncomfortable.
            </p>
            <p className="text-[#9296A1]">
              {plan.educationalNote}
            </p>
          </div>

          {/* General & Dynamic Mobility Drills */}
          <div className="space-y-2">
            {allDrills.map((drill) => {
              const status = stateMap.get(drill.id) ?? "pending";
              const isTimed = typeof drill.timedSeconds === "number" && drill.timedSeconds > 0;
              const isActiveTimer = activeTimerId === drill.id;
              const showSteps = openStepsId === drill.id;

              return (
                <div
                  key={drill.id}
                  className={`rounded-md border p-3 space-y-2 transition-colors ${
                    status === "done"
                      ? "border-emerald-500/40 bg-emerald-500/5"
                      : status === "skipped"
                      ? "border-[#252830] bg-[#0B0C0E] opacity-60"
                      : "border-[#252830] bg-[#0B0C0E]"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#F59E0B]">
                          {drill.phase === "general" ? "General" : "Mobility"}
                        </span>
                        <h3 className="text-xs font-semibold text-[#EDEDEF]">
                          {drill.name}
                        </h3>
                      </div>
                      <p className="text-[11px] font-mono text-[#9296A1]">
                        {drill.sets}×{isTimed ? `${formatTimer(drill.timedSeconds!)}` : drill.reps} · {drill.cue}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {isTimed && (
                        <button
                          type="button"
                          onClick={() =>
                            startOrToggleTimer(drill.id, drill.timedSeconds!, drill.name)
                          }
                          className="inline-flex items-center gap-1 rounded border border-[#252830] bg-[#15171B] px-2 py-1 text-[11px] font-mono text-[#EDEDEF] hover:border-[#F59E0B]"
                        >
                          {isActiveTimer && timerRunning ? (
                            <Pause className="h-3 w-3" aria-hidden="true" />
                          ) : isActiveTimer ? (
                            <Play className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Timer className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>
                            {isActiveTimer
                              ? formatTimer(timerRemaining)
                              : formatTimer(drill.timedSeconds!)}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onMarkStatus(drill.id, drill.name, status === "done" ? "skipped" : "done")
                        }
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold ${
                          status === "done"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-[#F59E0B] text-[#0B0C0E]"
                        }`}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        {status === "done" ? "Done" : "Done"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onMarkStatus(drill.id, drill.name, "skipped")}
                        className="inline-flex items-center gap-1 rounded border border-[#252830] px-2 py-1 text-[11px] text-[#9296A1] hover:text-[#EDEDEF]"
                      >
                        <SkipForward className="h-3 w-3" aria-hidden="true" />
                        Skip
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setOpenStepsId(showSteps ? null : drill.id)}
                      className="text-[#9296A1] hover:text-[#EDEDEF] underline"
                    >
                      {showSteps ? "Hide steps" : "Written steps"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoDrill(drill)}
                      className="inline-flex items-center gap-1 text-[#F59E0B] hover:underline"
                    >
                      <PlayCircle className="h-3 w-3" aria-hidden="true" />
                      Demo video
                    </button>
                  </div>

                  {showSteps && (
                    <ol className="list-decimal list-inside space-y-1 text-[11px] text-[#C8CBD3] border-t border-[#252830] pt-2">
                      {drill.steps.map((st, idx) => (
                        <li key={idx}>{st}</li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>

          {/* Ramp-up Sets */}
          {plan.rampUpExerciseName && plan.rampUpSets.length > 0 && (
            <div className="rounded-md border border-[#252830] bg-[#0B0C0E] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#EDEDEF]">
                  Ramp-up sets · {plan.rampUpExerciseName}
                </h3>
                {plan.hasEstimate && (
                  <span className="rounded bg-[#F59E0B]/15 px-1.5 py-0.5 text-[10px] font-mono text-[#F59E0B]">
                    estimate
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {plan.rampUpSets.map((set) => (
                  <div
                    key={set.setNumber}
                    className="rounded border border-[#252830] bg-[#15171B] px-2.5 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#9296A1]">
                        Set {set.setNumber} ({set.percentOfWorking}%)
                      </span>
                      <span className="font-mono font-semibold text-[#EDEDEF]">
                        {set.displayWeight}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9296A1] mt-0.5">
                      {set.reps} reps · {set.note}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Lazy Video Demo Modal */}
      {videoDrill && (
        <ExerciseVideoPanel
          exercise={{
            id: videoDrill.id,
            name: videoDrill.name,
            primaryMuscle: videoDrill.muscles[0] ?? "core",
            secondaryMuscles: videoDrill.muscles.slice(1),
            equipment: ["bodyweight"],
            sets: videoDrill.sets,
            reps: videoDrill.reps ?? `${videoDrill.timedSeconds ?? 30}s`,
            restSeconds: 0,
            formCues: videoDrill.steps,
            commonMistakes: [],
            contraindicatedInjuries: videoDrill.contraindications,
            source: videoDrill.sourceLabel,
          } satisfies ExerciseItem}
          onClose={() => setVideoDrill(null)}
        />
      )}
    </section>
  );
}
