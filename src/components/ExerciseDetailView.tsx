"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Play, ShieldAlert } from "lucide-react";
import type { DatasetExercise } from "@/lib/workouts/datasetMapper";
import type { CatalogExercise } from "@/lib/workouts/exerciseCatalog";

interface ExerciseDetailViewProps {
  exercise: DatasetExercise;
  matchedCatalog: CatalogExercise | null;
}

export function ExerciseDetailView({
  exercise,
  matchedCatalog,
}: ExerciseDetailViewProps) {
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoTitle, setVideoTitle] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoChecked, setVideoChecked] = useState(false);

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
      }
    } catch {
      setVideoId(null);
    } finally {
      setVideoChecked(true);
      setVideoLoading(false);
    }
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
        <span className="text-xs font-mono text-[var(--muted)]">
          Dataset ID: {exercise.datasetId}
        </span>
      </div>

      <section className="nb-card bg-[var(--surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap gap-2 text-xs font-mono font-bold uppercase">
          <span className="border-[2px] border-[var(--border)] bg-[var(--mustard)] text-[#141414] px-2.5 py-0.5">
            {exercise.bodyPart}
          </span>
          <span className="border-[2px] border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5">
            {exercise.equipmentRaw}
          </span>
          <span className="border-[2px] border-[var(--border)] bg-[var(--olive)] text-[#141414] px-2.5 py-0.5">
            {exercise.difficulty}
          </span>
        </div>

        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight">
          {exercise.name}
        </h1>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border-t-[2px] border-[var(--border)] pt-4">
          <div>
            <p className="font-mono font-bold uppercase text-[var(--muted)]">
              Target Muscle
            </p>
            <p className="text-sm font-bold capitalize mt-0.5">
              {exercise.targetMuscle}
            </p>
          </div>
          <div>
            <p className="font-mono font-bold uppercase text-[var(--muted)]">
              Secondary Muscles
            </p>
            <p className="text-sm font-medium capitalize mt-0.5">
              {exercise.secondaryMuscles.length > 0
                ? exercise.secondaryMuscles.join(", ")
                : "None listed"}
            </p>
          </div>
          <div>
            <p className="font-mono font-bold uppercase text-[var(--muted)]">
              Equipment
            </p>
            <p className="text-sm font-medium capitalize mt-0.5">
              {exercise.equipmentRaw}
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
                No embedded demo returned right now. Use &ldquo;Search on YouTube&rdquo; to view verified coaching videos.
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
        Source: {exercise.source}. Educational guidance only — not medical advice.
      </p>
    </div>
  );
}
