"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ExternalLink, Play, Plus, ShieldAlert } from "lucide-react";
import type { DatasetExercise } from "@/lib/workouts/datasetMapper";
import type { CatalogExercise } from "@/lib/workouts/exerciseCatalog";
import type { ExerciseItem, WorkoutSession } from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { createId } from "@/lib/utils/id";
import { useAuthScope } from "./AuthProvider";

interface ExerciseDetailViewProps {
  exercise: DatasetExercise;
  matchedCatalog: CatalogExercise | null;
}

export function ExerciseDetailView({
  exercise,
  matchedCatalog,
}: ExerciseDetailViewProps) {
  const { userScope } = useAuthScope();
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoTitle, setVideoTitle] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoChecked, setVideoChecked] = useState(false);

  // Add to workout state
  const [sessions, setSessions] = useState<WorkoutSession[]>(() =>
    typeof window !== "undefined" ? fitnessRepo.getSessions(userScope) : []
  );
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [addedToName, setAddedToName] = useState<string | null>(null);

  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exercise.name} exercise proper form`
  )}`;

  async function loadYoutubeDemo() {
    setVideoLoading(true);
    try {
      const res = await fetch(
        `/api/videos?exercise=${encodeURIComponent(exercise.name)}`
      );
      if (res.ok) {
        const json = (await res.json()) as {
          videoId?: string | null;
          title?: string | null;
        };
        setVideoId(json.videoId ?? null);
        setVideoTitle(json.title ?? null);
      } else {
        setVideoId(null);
      }
    } catch {
      setVideoId(null);
    } finally {
      setVideoChecked(true);
      setVideoLoading(false);
    }
  }

  function handleAddToSession(sessionId: string) {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;

    const newItem: ExerciseItem = {
      id: createId(exercise.id),
      name: exercise.name,
      primaryMuscle: exercise.primaryMuscle ?? "core",
      secondaryMuscles: exercise.secondaryFormaMuscles,
      equipment: [exercise.formaEquipment],
      sets: 3,
      reps: "8-12",
      restSeconds: 90,
      formCues: formCues,
      commonMistakes: commonMistakes,
      contraindicatedInjuries: matchedCatalog?.contraindicatedInjuries ?? [],
      source: exercise.source,
    };

    const updated = sessions.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            exercises: [...s.exercises, newItem],
            updatedAt: new Date().toISOString(),
          }
        : s
    );
    fitnessRepo.saveSessions(userScope, updated);
    setSessions(updated);
    setAddedToName(target.name);
    setShowAddPicker(false);
    setTimeout(() => setAddedToName(null), 3500);
  }

  const formCues = matchedCatalog?.formCues ?? [
    `Maintain controlled tempo throughout the full range of motion for ${exercise.targetMuscle}.`,
    "Brace your core and keep joints aligned before initiating each rep.",
    "Exhale through the exertion phase and control the lowering phase.",
  ];

  const commonMistakes = matchedCatalog?.commonMistakes ?? [
    "Using momentum or swinging weight instead of isolating the target muscle.",
    "Rushing through the eccentric (lowering) portion of the movement.",
  ];

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/exercises"
          className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-3 py-1.5 text-xs font-bold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Exercise Library
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddPicker((v) => !v)}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--olive)] text-[#141414] px-3 py-1.5 text-xs font-bold"
          >
            <Plus className="h-3.5 w-3.5" />
            Add to workout
          </button>
          <span className="text-xs font-mono text-[var(--muted)]">
            ID: {exercise.datasetId}
          </span>
        </div>
      </div>

      {addedToName && (
        <div className="nb-card bg-[var(--olive)]/25 p-3 text-xs font-bold flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" />
          Added {exercise.name} to &ldquo;{addedToName}&rdquo;.
        </div>
      )}

      {showAddPicker && (
        <section className="nb-card bg-[var(--surface)] p-4 space-y-2 text-xs">
          <p className="font-mono font-bold uppercase">
            Select a Workout Session
          </p>
          {sessions.length === 0 ? (
            <p className="text-[var(--muted)]">
              No saved workout sessions yet. Create a plan on{" "}
              <Link href="/workouts" className="underline font-bold">
                Workouts
              </Link>{" "}
              first.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleAddToSession(s.id)}
                  className="nb-btn bg-[var(--bg)] px-3 py-1.5 font-bold hover:bg-[var(--mustard)] hover:text-[#141414]"
                >
                  + {s.name} ({s.exercises.length} exercises)
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="nb-card bg-[var(--surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap gap-2 text-xs font-mono font-bold uppercase">
          <span className="border-[2px] border-[var(--border)] bg-[var(--mustard)] text-[#141414] px-2.5 py-0.5">
            {exercise.exerciseType}
          </span>
          <span className="border-[2px] border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5">
            {exercise.equipmentGroup}
          </span>
          <span className="border-[2px] border-[var(--border)] bg-[var(--olive)] text-[#141414] px-2.5 py-0.5">
            {exercise.difficulty === "unrated" ? "Unrated" : exercise.difficulty}
          </span>
        </div>

        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
          {exercise.name}
        </h1>

        <p className="text-xs text-[var(--muted)]">
          Difficulty is an estimate based on movement complexity and equipment — adjust load and range of motion to your experience.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border-t-[2px] border-[var(--border)] pt-4">
          <div>
            <p className="font-mono font-bold uppercase text-[var(--muted)]">
              Target Muscle
            </p>
            <p className="text-sm font-bold capitalize mt-0.5">
              {exercise.primaryMuscle ?? exercise.targetMuscle}
            </p>
          </div>
          <div>
            <p className="font-mono font-bold uppercase text-[var(--muted)]">
              Secondary Muscles
            </p>
            <p className="text-sm font-medium capitalize mt-0.5">
              {exercise.secondaryFormaMuscles.length > 0
                ? exercise.secondaryFormaMuscles.join(", ")
                : "None listed"}
            </p>
          </div>
          <div>
            <p className="font-mono font-bold uppercase text-[var(--muted)]">
              Equipment
            </p>
            <p className="text-sm font-medium capitalize mt-0.5">
              {exercise.equipmentGroup} ({exercise.equipmentRaw})
            </p>
          </div>
        </div>
      </section>

      {/* Demo Video (YouTube API + Search fallback; Option A: no Gym visual media) */}
      <section className="nb-card bg-[var(--surface)] p-5 sm:p-6 space-y-3">
        <h2 className="font-display text-lg font-bold">Form Demo Video</h2>
        {videoId ? (
          <div className="space-y-2">
            <div className="aspect-video w-full border-[3px] border-[var(--border)] bg-black overflow-hidden">
              <iframe
                src={`https://www.youtube.com/embed/${videoId}`}
                title={videoTitle || `${exercise.name} demo`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            {videoTitle && (
              <p className="text-xs text-[var(--muted)]">{videoTitle}</p>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={videoLoading}
              onClick={loadYoutubeDemo}
              className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-4 py-2 text-xs font-bold disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              {videoLoading ? "Finding Demo..." : "Load YouTube Demo"}
            </button>
            <a
              href={youtubeSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="nb-btn inline-flex items-center gap-1.5 bg-[var(--bg)] px-4 py-2 text-xs font-bold"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Search on YouTube
            </a>
            {videoChecked && !videoId && (
              <p className="w-full text-xs text-[var(--muted)]">
                No embedded demo is available right now. Follow the written steps below or use &ldquo;Search on YouTube&rdquo; for coaching videos.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Step-by-step instructions */}
      <section className="nb-card bg-[var(--surface)] p-5 sm:p-6 space-y-3">
        <h2 className="font-display text-lg font-bold">Step-by-Step Instructions</h2>
        {exercise.instructions.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No step-by-step instructions recorded for this entry.
          </p>
        ) : (
          <ol className="list-decimal pl-5 space-y-2 text-sm leading-relaxed">
            {exercise.instructions.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        )}
      </section>

      {/* Form Cues & Common Mistakes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="nb-card bg-[var(--surface)] p-5 space-y-2.5">
          <h2 className="font-display text-base font-bold">Form Cues</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            {formCues.map((cue, idx) => (
              <li key={idx}>{cue}</li>
            ))}
          </ul>
        </section>

        <section className="nb-card bg-[var(--surface)] p-5 space-y-2.5">
          <h2 className="font-display text-base font-bold">Common Mistakes</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            {commonMistakes.map((mistake, idx) => (
              <li key={idx}>{mistake}</li>
            ))}
          </ul>
        </section>
      </div>

      {matchedCatalog && matchedCatalog.contraindicatedInjuries.length > 0 && (
        <div className="nb-card bg-[var(--mustard)]/25 p-4 flex items-start gap-2.5 text-xs">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Injury Note:</strong> Use caution or swap this exercise if you have listed{" "}
            {matchedCatalog.contraindicatedInjuries.join(", ")} concerns.
          </span>
        </div>
      )}

      <p className="text-xs text-[var(--muted)] text-center">
        Metadata &amp; instructions (MIT): hasaneyldrm/exercises-dataset. Educational guidance only — not medical advice.
      </p>
    </div>
  );
}
