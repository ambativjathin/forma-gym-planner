"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  Search,
  X,
} from "lucide-react";
import type { DatasetExercise } from "@/lib/workouts/datasetMapper";
import {
  filterDatasetExercises,
  type SortOption,
} from "@/lib/workouts/exerciseFilter";
import { EQUIPMENT_GROUPS } from "@/lib/workouts/exerciseNormalization";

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

const TYPE_OPTIONS = ["all", "Strength", "Stretch", "Mobility", "Cardio"] as const;
const PAGE_SIZES = [24, 48, 96] as const;

export function ExerciseLibrary() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [exercises, setExercises] = useState<DatasetExercise[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/data/exercises-dataset.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<DatasetExercise[]>;
      })
      .then((data) => {
        if (active) {
          setExercises(Array.isArray(data) ? data : []);
          setLoadingData(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
          setLoadingData(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const uniqueBodyParts = useMemo(
    () => Array.from(new Set(exercises.map((e) => e.bodyPart))).sort(),
    [exercises]
  );
  const otherRawEquipment = useMemo(
    () =>
      Array.from(
        new Set(
          exercises
            .filter((e) => e.equipmentGroup === "Other")
            .map((e) => e.equipmentRaw)
        )
      ).sort(),
    [exercises]
  );

  const [queryInput, setQueryInput] = useState(
    () => searchParams.get("q") ?? ""
  );
  const [debouncedQuery, setDebouncedQuery] = useState(
    () => searchParams.get("q") ?? ""
  );
  const [muscle, setMuscle] = useState(
    () => searchParams.get("muscle") ?? "all"
  );
  const [equipment, setEquipment] = useState(
    () => searchParams.get("equipment") ?? "all"
  );
  const [otherRaw, setOtherRaw] = useState(
    () => searchParams.get("other") ?? "all"
  );
  const [showOtherList, setShowOtherList] = useState(false);
  const [typeFilter, setTypeFilter] = useState(
    () => searchParams.get("type") ?? "all"
  );
  const [bodyPart, setBodyPart] = useState(
    () => searchParams.get("bodyPart") ?? "all"
  );
  const [difficulty, setDifficulty] = useState(
    () => searchParams.get("difficulty") ?? "all"
  );
  const [sort, setSort] = useState<SortOption>(
    () => (searchParams.get("sort") as SortOption) || "recommended"
  );
  const [pageSize, setPageSize] = useState<number>(() => {
    const n = Number(searchParams.get("size"));
    return PAGE_SIZES.includes(n as 24 | 48 | 96) ? n : 24;
  });
  const [page, setPage] = useState<number>(() => {
    const p = Number(searchParams.get("page"));
    return Number.isFinite(p) && p >= 1 ? p : 1;
  });
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Debounce search query (250ms)
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(queryInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [queryInput]);

  // Sync filters & page to URL for shareable links
  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    if (muscle !== "all") params.set("muscle", muscle);
    if (equipment !== "all") params.set("equipment", equipment);
    if (equipment === "Other" && otherRaw !== "all") params.set("other", otherRaw);
    if (typeFilter !== "all") params.set("type", typeFilter);
    if (bodyPart !== "all") params.set("bodyPart", bodyPart);
    if (difficulty !== "all") params.set("difficulty", difficulty);
    if (sort !== "recommended") params.set("sort", sort);
    if (pageSize !== 24) params.set("size", String(pageSize));
    if (page > 1) params.set("page", String(page));

    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [
    debouncedQuery,
    muscle,
    equipment,
    otherRaw,
    typeFilter,
    bodyPart,
    difficulty,
    sort,
    pageSize,
    page,
    pathname,
    router,
  ]);

  const filtered = useMemo(
    () =>
      filterDatasetExercises(exercises, {
        query: debouncedQuery,
        muscle,
        equipment,
        otherEquipmentRaw: otherRaw,
        type: typeFilter,
        bodyPart,
        difficulty,
        sort,
      }),
    [
      exercises,
      debouncedQuery,
      muscle,
      equipment,
      otherRaw,
      typeFilter,
      bodyPart,
      difficulty,
      sort,
    ]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const resetPageAnd = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const clearAllFilters = () => {
    setQueryInput("");
    setDebouncedQuery("");
    setMuscle("all");
    setEquipment("all");
    setOtherRaw("all");
    setTypeFilter("all");
    setBodyPart("all");
    setDifficulty("all");
    setSort("recommended");
    setPage(1);
  };

  const activeChips: { label: string; onRemove: () => void }[] = [];
  if (debouncedQuery.trim()) {
    activeChips.push({
      label: `Search: "${debouncedQuery.trim()}"`,
      onRemove: () => {
        setQueryInput("");
        setDebouncedQuery("");
        setPage(1);
      },
    });
  }
  if (muscle !== "all") {
    activeChips.push({
      label: `Muscle: ${muscle}`,
      onRemove: () => resetPageAnd(() => setMuscle("all")),
    });
  }
  if (equipment !== "all") {
    activeChips.push({
      label: `Equipment: ${equipment}`,
      onRemove: () =>
        resetPageAnd(() => {
          setEquipment("all");
          setOtherRaw("all");
        }),
    });
  }
  if (equipment === "Other" && otherRaw !== "all") {
    activeChips.push({
      label: `Other: ${otherRaw}`,
      onRemove: () => resetPageAnd(() => setOtherRaw("all")),
    });
  }
  if (typeFilter !== "all") {
    activeChips.push({
      label: `Type: ${typeFilter}`,
      onRemove: () => resetPageAnd(() => setTypeFilter("all")),
    });
  }
  if (difficulty !== "all") {
    activeChips.push({
      label: `Difficulty: ${difficulty}`,
      onRemove: () => resetPageAnd(() => setDifficulty("all")),
    });
  }
  if (bodyPart !== "all") {
    activeChips.push({
      label: `Body part: ${bodyPart}`,
      onRemove: () => resetPageAnd(() => setBodyPart("all")),
    });
  }

  return (
    <div className="space-y-8">
      <section className="border-b-[3px] border-[var(--border)] pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider bg-[var(--olive)] text-[#141414] rounded-[2px]">
            {loadingData
              ? "Loading exercise library..."
              : loadError
              ? "Could not load exercise library"
              : `${exercises.length.toLocaleString()} Exercises · Normalized Library`}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Exercise Library
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Search by name or muscle, filter by normalized equipment, type, and estimated difficulty, and add any exercise to your workout.
          </p>
        </div>

        <Link
          href="/workouts"
          className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-3 py-2 text-xs font-bold self-start md:self-auto"
        >
          <Dumbbell className="h-3.5 w-3.5" />
          Back to Workouts
        </Link>
      </section>

      {/* Search & Filters */}
      <section
        aria-label="Exercise search and filters"
        className="nb-card bg-[var(--surface)] p-4 space-y-4"
      >
        <div className="space-y-1">
          <label
            htmlFor="exercise-search-input"
            className="text-xs font-mono font-bold uppercase text-[var(--muted)] block"
          >
            Search exercises by name or muscle
          </label>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              id="exercise-search-input"
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="e.g. bench press, squat, chest, core, dumbbell..."
              className="nb-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1 block">
            <span className="font-mono font-bold uppercase text-[var(--muted)]">
              Primary Muscle
            </span>
            <select
              value={muscle}
              onChange={(e) => resetPageAnd(() => setMuscle(e.target.value))}
              className="nb-input w-full px-2.5 py-2 text-sm capitalize"
            >
              {MUSCLE_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m === "all" ? "All 11 Muscles" : m}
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
              onChange={(e) =>
                resetPageAnd(() => {
                  setEquipment(e.target.value);
                  if (e.target.value !== "Other") setOtherRaw("all");
                })
              }
              className="nb-input w-full px-2.5 py-2 text-sm"
            >
              <option value="all">All Equipment</option>
              {EQUIPMENT_GROUPS.map((eq) => (
                <option key={eq} value={eq}>
                  {eq}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono font-bold uppercase text-[var(--muted)]">
              Type
            </span>
            <select
              value={typeFilter}
              onChange={(e) => resetPageAnd(() => setTypeFilter(e.target.value))}
              className="nb-input w-full px-2.5 py-2 text-sm"
            >
              {TYPE_OPTIONS.map((tp) => (
                <option key={tp} value={tp}>
                  {tp === "all" ? "All Types" : tp}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="font-mono font-bold uppercase text-[var(--muted)]">
              Difficulty (Estimate)
            </span>
            <select
              value={difficulty}
              onChange={(e) => resetPageAnd(() => setDifficulty(e.target.value))}
              className="nb-input w-full px-2.5 py-2 text-sm capitalize"
            >
              <option value="all">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="unrated">Unrated</option>
            </select>
          </label>
        </div>

        {/* Expandable "Other" equipment rare items */}
        {equipment === "Other" && (
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold uppercase">
                Rare Equipment Items ({otherRawEquipment.length})
              </span>
              <button
                type="button"
                onClick={() => setShowOtherList((v) => !v)}
                className="underline font-bold"
              >
                {showOtherList ? "Hide items" : "Expand Other items"}
              </button>
            </div>
            {showOtherList && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => resetPageAnd(() => setOtherRaw("all"))}
                  className={`nb-btn px-2 py-1 text-[11px] font-bold ${
                    otherRaw === "all"
                      ? "bg-[var(--mustard)] text-[#141414]"
                      : "bg-[var(--surface)]"
                  }`}
                >
                  All Other
                </button>
                {otherRawEquipment.map((rawEq) => (
                  <button
                    key={rawEq}
                    type="button"
                    onClick={() => resetPageAnd(() => setOtherRaw(rawEq))}
                    className={`nb-btn px-2 py-1 text-[11px] font-bold capitalize ${
                      otherRaw === rawEq
                        ? "bg-[var(--mustard)] text-[#141414]"
                        : "bg-[var(--surface)]"
                    }`}
                  >
                    {rawEq}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* More Filters (Body Part) + Sort + Page Size */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setShowMoreFilters((v) => !v)}
            className="nb-btn inline-flex items-center gap-1 bg-[var(--bg)] px-3 py-1.5 text-xs font-bold"
          >
            More filters
            {showMoreFilters ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold uppercase text-[var(--muted)]">
                Sort
              </span>
              <select
                value={sort}
                onChange={(e) =>
                  resetPageAnd(() => setSort(e.target.value as SortOption))
                }
                aria-label="Sort exercises"
                className="nb-input px-2 py-1 text-xs font-bold"
              >
                <option value="recommended">Beginner-Friendly &amp; Popular</option>
                <option value="az">A–Z</option>
                <option value="muscle">By Muscle</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5">
              <span className="font-mono font-bold uppercase text-[var(--muted)]">
                Per page
              </span>
              <select
                value={pageSize}
                onChange={(e) =>
                  resetPageAnd(() => setPageSize(Number(e.target.value)))
                }
                aria-label="Exercises per page"
                className="nb-input px-2 py-1 text-xs font-bold"
              >
                {PAGE_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {showMoreFilters && (
          <div className="border-t border-[var(--border)] pt-3">
            <label className="space-y-1 block max-w-xs text-xs">
              <span className="font-mono font-bold uppercase text-[var(--muted)]">
                Body Part (Dataset Category)
              </span>
              <select
                value={bodyPart}
                onChange={(e) => resetPageAnd(() => setBodyPart(e.target.value))}
                className="nb-input w-full px-2.5 py-2 text-sm capitalize"
              >
                <option value="all">All Body Parts</option>
                {uniqueBodyParts.map((bp) => (
                  <option key={bp} value={bp}>
                    {bp}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Active filter chips + live result count */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove filter ${chip.label}`}
                className="nb-btn inline-flex items-center gap-1 bg-[var(--mustard)] text-[#141414] px-2.5 py-1 text-[11px] font-bold capitalize"
              >
                {chip.label}
                <X className="h-3 w-3" />
              </button>
            ))}
            {activeChips.length > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="underline text-[var(--terracotta)] font-mono font-bold px-2"
              >
                Clear all
              </button>
            )}
          </div>

          <span className="font-mono font-bold text-[var(--muted)]">
            Showing {pageItems.length} of {filtered.length} exercises
          </span>
        </div>
      </section>

      {/* Grid */}
      {pageItems.length === 0 ? (
        <div className="nb-card bg-[var(--surface)] p-8 text-center space-y-3 text-sm">
          <p className="font-bold">
            No exercises match your current search or filters.
          </p>
          <p className="text-xs text-[var(--muted)]">
            Try clearing a filter chip or searching a broader muscle or movement name.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="nb-btn bg-[var(--terracotta)] text-[#141414] px-4 py-2 text-xs font-bold"
          >
            Clear all filters
          </button>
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
                    {ex.primaryMuscle ?? ex.bodyPart}
                  </span>
                  <span className="border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5">
                    {ex.equipmentGroup}
                  </span>
                  <span className="border border-[var(--border)] bg-[var(--olive)]/25 px-2 py-0.5">
                    {ex.difficulty === "unrated" ? "Unrated" : ex.difficulty}
                  </span>
                  <span className="border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5">
                    {ex.exerciseType}
                  </span>
                </div>
                <h2 className="font-display text-base font-bold leading-snug">
                  {ex.name}
                </h2>
                <p className="text-xs text-[var(--muted)] capitalize">
                  Primary: {ex.primaryMuscle ?? ex.targetMuscle}
                  {ex.secondaryFormaMuscles.length > 0 &&
                    ` · Secondary: ${ex.secondaryFormaMuscles.join(", ")}`}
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
        . Gym visual GIFs/images are excluded per their media licence exception; video demos use YouTube Data API v3 or YouTube Search.
      </p>
    </div>
  );
}
