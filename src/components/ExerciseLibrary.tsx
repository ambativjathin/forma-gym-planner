"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Dumbbell, FileText, Search } from "lucide-react";
import {
  DATASET_EXERCISES,
  EXERCISE_MATCH_REPORT,
  filterDatasetExercises,
  UNIQUE_BODY_PARTS,
  UNIQUE_RAW_EQUIPMENT,
} from "@/lib/workouts/exerciseLibrary";

const PAGE_SIZE = 24;

const MUSCLE_OPTIONS = [
  "all",
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "core",
  "glutes",
  "quads",
  "hamstrings",
  "calves",
];

export function ExerciseLibrary() {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("all");
  const [equipment, setEquipment] = useState("all");
  const [bodyPart, setBodyPart] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [page, setPage] = useState(1);
  const [showReport, setShowReport] = useState(false);

  const filtered = useMemo(
    () =>
      filterDatasetExercises(DATASET_EXERCISES, {
        query,
        muscle,
        equipment,
        bodyPart,
        difficulty,
      }),
    [query, muscle, equipment, bodyPart, difficulty]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const resetAndSet = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-8">
      <section className="border-b-[3px] border-[var(--border)] pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider bg-[var(--olive)] text-[#141414] rounded-[2px]">
            1,324 Exercises · MIT Metadata &amp; Instructions
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Exercise Library
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Search and filter by muscle, equipment, body part, and difficulty. Open any exercise for step-by-step instructions, form cues, and demo videos.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowReport((v) => !v)}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-3 py-2 text-xs font-bold"
          >
            <FileText className="h-3.5 w-3.5" />
            {showReport ? "Hide Match Report" : "Catalog Match Report"}
          </button>
          <Link
            href="/workouts"
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-3 py-2 text-xs font-bold"
          >
            <Dumbbell className="h-3.5 w-3.5" />
            Back to Workouts
          </Link>
        </div>
      </section>

      {showReport && (
        <section className="nb-card bg-[var(--surface)] p-4 sm:p-5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">
              Forma Catalog Match Report (Exact Name Matching)
            </h2>
            <span className="font-mono text-[var(--muted)]">
              {EXERCISE_MATCH_REPORT.matchedCount} matched ·{" "}
              {EXERCISE_MATCH_REPORT.unmatchedCount} unmatched
            </span>
          </div>
          <p className="text-[var(--muted)]">{EXERCISE_MATCH_REPORT.licenseNote}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <p className="font-mono font-bold uppercase mb-1">
                Matched ({EXERCISE_MATCH_REPORT.matchedCount})
              </p>
              <ul className="space-y-1 max-h-40 overflow-y-auto border border-[var(--border)] bg-[var(--bg)] p-2">
                {EXERCISE_MATCH_REPORT.matched.map((m) => (
                  <li key={m.formaId}>
                    {m.formaName} → <span className="font-mono">{m.datasetId}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-mono font-bold uppercase mb-1">
                Unmatched in Dataset ({EXERCISE_MATCH_REPORT.unmatchedCount})
              </p>
              <ul className="space-y-1 max-h-40 overflow-y-auto border border-[var(--border)] bg-[var(--bg)] p-2">
                {EXERCISE_MATCH_REPORT.unmatched.map((u) => (
                  <li key={u.formaId}>{u.formaName}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Search & Filters */}
      <section className="nb-card bg-[var(--surface)] p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => resetAndSet(() => setQuery(e.target.value))}
            placeholder="Search exercises (e.g. bench press, squat, pull-up, biceps)..."
            aria-label="Search exercise library"
            className="nb-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1 block">
            <span className="font-mono font-bold uppercase text-[var(--muted)]">
              Muscle
            </span>
            <select
              value={muscle}
              onChange={(e) => resetAndSet(() => setMuscle(e.target.value))}
              className="nb-input w-full px-2.5 py-2 text-sm capitalize"
            >
              {MUSCLE_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m === "all" ? "All Muscles" : m}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono font-bold uppercase text-[var(--muted)]">
              Equipment
            </span>
            <select
              value={equipment}
              onChange={(e) => resetAndSet(() => setEquipment(e.target.value))}
              className="nb-input w-full px-2.5 py-2 text-sm capitalize"
            >
              <option value="all">All Equipment</option>
              <option value="bodyweight">Bodyweight</option>
              <option value="dumbbells_only">Dumbbells</option>
              <option value="full_gym">Full Gym</option>
              {UNIQUE_RAW_EQUIPMENT.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono font-bold uppercase text-[var(--muted)]">
              Body Part
            </span>
            <select
              value={bodyPart}
              onChange={(e) => resetAndSet(() => setBodyPart(e.target.value))}
              className="nb-input w-full px-2.5 py-2 text-sm capitalize"
            >
              <option value="all">All Body Parts</option>
              {UNIQUE_BODY_PARTS.map((bp) => (
                <option key={bp} value={bp}>
                  {bp}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono font-bold uppercase text-[var(--muted)]">
              Difficulty
            </span>
            <select
              value={difficulty}
              onChange={(e) => resetAndSet(() => setDifficulty(e.target.value))}
              className="nb-input w-full px-2.5 py-2 text-sm capitalize"
            >
              <option value="all">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--muted)] pt-1">
          <span>
            Showing {pageItems.length} of {filtered.length} exercises
          </span>
          {(query ||
            muscle !== "all" ||
            equipment !== "all" ||
            bodyPart !== "all" ||
            difficulty !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setMuscle("all");
                setEquipment("all");
                setBodyPart("all");
                setDifficulty("all");
                setPage(1);
              }}
              className="underline text-[var(--terracotta)] font-bold"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Grid */}
      {pageItems.length === 0 ? (
        <div className="nb-card bg-[var(--surface)] p-8 text-center text-sm">
          No exercises match these filters. Try broadening your search or clearing filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pageItems.map((ex) => (
            <Link
              key={ex.id}
              href={`/exercises/${ex.id}`}
              className="nb-card bg-[var(--surface)] p-4 flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition-transform"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono font-bold uppercase">
                  <span className="border border-[var(--border)] bg-[var(--mustard)]/30 px-2 py-0.5">
                    {ex.bodyPart}
                  </span>
                  <span className="border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5">
                    {ex.equipmentRaw}
                  </span>
                  <span className="border border-[var(--border)] bg-[var(--olive)]/25 px-2 py-0.5">
                    {ex.difficulty}
                  </span>
                </div>
                <h2 className="font-display text-base font-bold leading-snug">
                  {ex.name}
                </h2>
                <p className="text-xs text-[var(--muted)] capitalize">
                  Target: {ex.targetMuscle}
                  {ex.secondaryMuscles.length > 0 &&
                    ` · Secondary: ${ex.secondaryMuscles.slice(0, 2).join(", ")}`}
                </p>
              </div>
              <p className="text-xs font-mono font-bold text-[var(--terracotta)]">
                View Steps &amp; Demo →
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="nb-btn bg-[var(--surface)] px-3 py-1.5 text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-xs font-mono font-bold">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="nb-btn bg-[var(--surface)] px-3 py-1.5 text-xs font-bold disabled:opacity-40 inline-flex items-center gap-1"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <p className="text-xs text-[var(--muted)] text-center">
        Exercise JSON metadata &amp; instructions (MIT License) sourced from{" "}
        <a
          href="https://github.com/hasaneyldrm/exercises-dataset"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          hasaneyldrm/exercises-dataset
        </a>
        . Gym visual images/GIFs are excluded per their media licence exception; video demos use YouTube Data API v3 or YouTube Search.
      </p>
    </div>
  );
}
