"use client";

import React, { useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Dumbbell,
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type {
  FoodDatabaseMatch,
  FoodLogEntry,
  MealSlot,
  TrackerPreferences,
  UserProfile,
} from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { createId } from "@/lib/utils/id";
import {
  aggregateDailyIntake,
  buildFoodLogItem,
  buildWeeklyTrend,
  findMainNutrientGaps,
  getMicronutrientTargets,
  getTrainingDayAdjustedTargets,
  MICRONUTRIENT_KEYS,
  NUTRIENT_META,
  suggestFoodsForGaps,
} from "@/lib/nutrition/intakeTracker";

interface DailyIntakeMeterProps {
  userScope: string;
  profile: UserProfile | null;
  baseTargets: { calories: number; proteinG: number; carbsG: number; fatG: number };
  hasWorkoutToday: boolean;
  selectedDate: string;
  onChangeDate: (nextDate: string) => void;
  foodLogs: FoodLogEntry[];
  trackerPrefs: TrackerPreferences;
  onUpdatePrefs: (next: TrackerPreferences) => void;
  onDeleteEntry: (entryId: string) => void;
  onEditEntry: (entry: FoodLogEntry) => void;
  onOpenLogger: (tab?: "photo" | "barcode" | "search", meal?: MealSlot) => void;
  onQuickLogFood: (entry: FoodLogEntry) => void;
  onClearAllData: () => void;
}

function shiftLocalDate(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getTodayLocalIso(): string {
  const dt = new Date();
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function DailyIntakeMeter({
  userScope,
  profile,
  baseTargets,
  hasWorkoutToday,
  selectedDate,
  onChangeDate,
  foodLogs,
  trackerPrefs,
  onUpdatePrefs,
  onDeleteEntry,
  onEditEntry,
  onOpenLogger,
  onQuickLogFood,
  onClearAllData,
}: DailyIntakeMeterProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [showMicros, setShowMicros] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const adjustedTargets = useMemo(
    () => getTrainingDayAdjustedTargets(baseTargets, hasWorkoutToday, profile),
    [baseTargets, hasWorkoutToday, profile]
  );

  const { targets: microTargets, sourceSummary: microSource } = useMemo(
    () => getMicronutrientTargets(profile),
    [profile]
  );

  const daily = useMemo(
    () => aggregateDailyIntake(foodLogs, selectedDate),
    [foodLogs, selectedDate]
  );

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => shiftLocalDate(selectedDate, i - 6)),
    [selectedDate]
  );

  const weeklyTrend = useMemo(
    () => buildWeeklyTrend(foodLogs, weekDates),
    [foodLogs, weekDates]
  );

  const allTargets = useMemo(
    () => ({
      ...microTargets,
      calories: adjustedTargets.calories,
      proteinG: adjustedTargets.proteinG,
      carbsG: adjustedTargets.carbsG,
      fatG: adjustedTargets.fatG,
    }),
    [microTargets, adjustedTargets]
  );

  const gaps = useMemo(
    () => findMainNutrientGaps(daily.totals, allTargets, 3),
    [daily.totals, allTargets]
  );

  const gapSuggestions = useMemo(
    () => suggestFoodsForGaps(gaps, profile),
    [gaps, profile]
  );

  const caloriesAreNull = daily.entries.length > 0 && daily.totals.calories === null;
  const caloriesConsumed = daily.totals.calories;
  const calorieRatio =
    caloriesConsumed !== null && adjustedTargets.calories > 0
      ? Math.min(1, caloriesConsumed / adjustedTargets.calories)
      : 0;
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringTargetOffset = ringCircumference * (1 - calorieRatio);

  useGSAP(
    () => {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const dur = reduced ? 0 : 0.45;

      const ring = containerRef.current?.querySelector(".intake-ring-progress");
      if (ring) {
        gsap.fromTo(
          ring,
          { strokeDashoffset: ringCircumference },
          { strokeDashoffset: ringTargetOffset, duration: dur, ease: "power2.out" }
        );
      }

      const bars = containerRef.current?.querySelectorAll<HTMLElement>(".intake-bar-fill");
      if (bars && bars.length > 0) {
        bars.forEach((bar) => {
          const pct = bar.dataset.pct ?? "0";
          gsap.fromTo(
            bar,
            { scaleX: 0 },
            { scaleX: Number(pct) / 100, duration: dur, ease: "power2.out", transformOrigin: "left center" }
          );
        });
      }
    },
    { scope: containerRef, dependencies: [selectedDate, caloriesConsumed, daily.entries.length, trackerPrefs.hideCalories] }
  );

  function handleQuickSuggestion(food: FoodDatabaseMatch) {
    const item = buildFoodLogItem(food, food.defaultServingGrams, profile);
    const entry: FoodLogEntry = {
      id: createId("foodlog"),
      date: selectedDate,
      meal: "snack",
      loggedAt: new Date().toISOString(),
      inputMethod: "search",
      items: [item],
      totals: item.nutrients,
      missingNutrients: item.missingNutrients,
      hasEstimatedItems: false,
    };
    const next = [entry, ...foodLogs];
    fitnessRepo.saveFoodLogs(userScope, next);
    onQuickLogFood(entry);
  }

  function handleExportAllData() {
    const bundle = fitnessRepo.exportBundle(userScope);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forma-data-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const macroRows = [
    {
      label: "Protein",
      current: daily.entries.length > 0 ? daily.totals.proteinG : 0,
      target: adjustedTargets.proteinG,
      unit: "g",
      color: "bg-[var(--terracotta)]",
    },
    {
      label: "Carbs",
      current: daily.entries.length > 0 ? daily.totals.carbsG : 0,
      target: adjustedTargets.carbsG,
      unit: "g",
      color: "bg-[var(--accent)]",
    },
    {
      label: "Fat",
      current: daily.entries.length > 0 ? daily.totals.fatG : 0,
      target: adjustedTargets.fatG,
      unit: "g",
      color: "bg-[var(--dusty-blue)]",
    },
    {
      label: "Fibre",
      current: daily.entries.length > 0 ? daily.totals.fibreG : 0,
      target: microTargets.fibreG,
      unit: "g",
      color: "bg-[var(--olive)]",
    },
  ];

  const remainingKcal =
    caloriesConsumed !== null
      ? Math.round(adjustedTargets.calories - caloriesConsumed)
      : null;

  return (
    <section
      id="intake-meter"
      ref={containerRef}
      className="nb-card bg-[var(--surface)] p-5 sm:p-6 space-y-5"
    >
      {/* Header + Day Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-[var(--border)] pb-4">
        <div>
          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--muted)]">
            Daily Intake Meter
          </p>
          <h2 className="text-2xl font-bold font-[family-name:var(--font-archivo)]">
            Food Log & Nutrient Tracker
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border-[3px] border-[var(--border)] bg-[var(--bg)]">
            <button
              type="button"
              onClick={() => onChangeDate(shiftLocalDate(selectedDate, -1))}
              aria-label="Previous day"
              className="p-2 hover:bg-[var(--mustard)] hover:text-[#141414]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-mono font-bold">{selectedDate}</span>
            <button
              type="button"
              onClick={() => onChangeDate(shiftLocalDate(selectedDate, 1))}
              aria-label="Next day"
              className="p-2 hover:bg-[var(--mustard)] hover:text-[#141414]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenLogger("photo")}
            className="nb-btn flex items-center gap-1.5 bg-[var(--terracotta)] px-3 py-2 text-xs font-bold text-[#141414]"
          >
            <Camera className="h-4 w-4" />
            Scan / Log Food
          </button>
        </div>
      </div>

      {adjustedTargets.isTrainingDay && adjustedTargets.note && (
        <div className="flex items-center gap-2 border-[2px] border-[var(--border)] bg-[var(--olive)]/20 p-3 text-xs font-medium">
          <Dumbbell className="h-4 w-4 shrink-0" />
          <span>{adjustedTargets.note}</span>
        </div>
      )}

      {/* Ring + Macro Bars */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {!trackerPrefs.hideCalories ? (
          <div className="md:col-span-5 flex flex-wrap sm:flex-nowrap items-center gap-4 border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 min-w-0">
            <svg
              viewBox="0 0 112 112"
              className="h-28 w-28 shrink-0"
              role="img"
              aria-label={
                caloriesConsumed === null
                  ? `Calories consumed: not available of ${adjustedTargets.calories} kcal`
                  : `Calories consumed: ${Math.round(caloriesConsumed)} of ${adjustedTargets.calories} kcal`
              }
            >
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="var(--border)"
                strokeOpacity="0.2"
                strokeWidth="10"
              />
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="var(--terracotta)"
                strokeWidth="10"
                strokeLinecap="butt"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringTargetOffset}
                transform="rotate(-90 56 56)"
                className="intake-ring-progress"
              />
              <text
                x="56"
                y="53"
                textAnchor="middle"
                className="fill-[var(--ink)] text-base font-bold font-mono"
              >
                {caloriesAreNull
                  ? "N/A"
                  : Math.round(caloriesConsumed ?? 0)}
              </text>
              <text
                x="56"
                y="69"
                textAnchor="middle"
                className="fill-[var(--muted)] text-[10px] font-mono"
              >
                / {adjustedTargets.calories} kcal
              </text>
            </svg>
            <div className="space-y-1 text-xs min-w-0">
              <p className="font-mono font-bold uppercase text-[var(--muted)]">
                Energy Balance
              </p>
              <p className="text-sm font-bold break-words">
                {caloriesAreNull
                  ? "Not available (missing energy data)"
                  : remainingKcal !== null && remainingKcal >= 0
                  ? `${remainingKcal} kcal remaining`
                  : remainingKcal !== null
                  ? `${Math.abs(remainingKcal)} kcal above target`
                  : `${adjustedTargets.calories} kcal target`}
              </p>
              <p className="text-[var(--muted)]">
                {daily.entries.length} {daily.entries.length === 1 ? "entry" : "entries"} logged
                {daily.missingNutrients.length > 0 && " · partial data"}
              </p>
            </div>
          </div>
        ) : (
          <div className="md:col-span-5 border-[2px] border-[var(--border)] bg-[var(--bg)] p-4 text-xs space-y-1">
            <p className="font-mono font-bold uppercase text-[var(--muted)]">
              Macros & Food Groups Mode
            </p>
            <p className="text-sm font-bold">
              {daily.entries.length} {daily.entries.length === 1 ? "meal entry" : "meal entries"} logged today
            </p>
            <p className="text-[var(--muted)]">
              Calorie numbers are hidden per your tracker preference.
            </p>
          </div>
        )}

        <div className="md:col-span-7 space-y-3">
          {macroRows.map((row) => {
            const currentVal = row.current;
            const isMissing = currentVal === null;
            const pct =
              currentVal !== null && row.target > 0
                ? Math.min(100, Math.round((currentVal / row.target) * 100))
                : 0;
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold uppercase">{row.label}</span>
                  <span>
                    {currentVal === null
                      ? `not available / ${row.target} ${row.unit}`
                      : `${Math.round(currentVal * 10) / 10} / ${row.target} ${row.unit} (${pct}%)`}
                  </span>
                </div>
                <div className="h-3 w-full rounded bg-[var(--bg)] border border-[var(--border)] overflow-hidden">
                  <div
                    data-pct={pct}
                    className={`intake-bar-fill h-full ${isMissing ? "bg-[var(--border)]" : row.color}`}
                    style={{ transform: `scaleX(${pct / 100})`, transformOrigin: "left center" }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Micronutrient Section */}
      <div className="border-t-[2px] border-[var(--border)] pt-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowMicros((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
              Key Micronutrients (Age & Sex Adjusted)
            </p>
            <p className="text-xs text-[var(--muted)]">
              Reference: {microSource}
            </p>
          </div>
          <span className="nb-btn bg-[var(--bg)] px-2.5 py-1 text-xs font-bold flex items-center gap-1">
            {showMicros ? "Hide" : "Show 10 Micronutrients"}
            {showMicros ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </span>
        </button>

        {showMicros && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {MICRONUTRIENT_KEYS.map((key) => {
              const meta = NUTRIENT_META[key];
              const target = microTargets[key];
              const current = daily.totals[key];
              const pct =
                current !== null && target > 0
                  ? Math.min(100, Math.round((current / target) * 100))
                  : 0;
              return (
                <div
                  key={key}
                  className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs space-y-1"
                >
                  <p className="font-bold">{meta.label}</p>
                  <p className="font-mono text-[11px]">
                    {current !== null
                      ? `${current} / ${target} ${meta.unit}`
                      : `not available / ${target} ${meta.unit}`}
                  </p>
                  <div className="h-2 w-full border border-[var(--border)] bg-[var(--surface)]">
                    <div
                      className="h-full bg-[var(--olive)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Gaps & Allergen-Safe Suggestions */}
      {gaps.length > 0 && (
        <div className="border-t-[2px] border-[var(--border)] pt-4 space-y-2.5">
          <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
            Main Nutrient Gaps Today
          </p>
          <div className="flex flex-wrap gap-2">
            {gaps.map((g) => (
              <span
                key={g.key}
                className="border-[2px] border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-mono"
              >
                {g.label}: {g.current}/{g.target} {g.unit} ({g.percent}%)
              </span>
            ))}
          </div>

          {gapSuggestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs text-[var(--muted)]">
                Diet- and allergy-compatible foods to help cover these gaps:
              </p>
              <div className="flex flex-wrap gap-2">
                {gapSuggestions.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => handleQuickSuggestion(food)}
                    className="nb-btn bg-[var(--olive)]/25 px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
                  >
                    + {food.name} ({food.householdUnit || `${food.defaultServingGrams}g`})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Meal Timeline */}
      <div className="border-t-[2px] border-[var(--border)] pt-4 space-y-3">
        <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
          Meal Timeline ({selectedDate})
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(["breakfast", "lunch", "snack", "dinner"] as MealSlot[]).map((slot) => {
            const items = daily.byMeal[slot];
            return (
              <div
                key={slot}
                className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-mono font-bold uppercase">{slot}</h3>
                  <button
                    type="button"
                    onClick={() => onOpenLogger("search", slot)}
                    className="nb-btn flex items-center gap-1 bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">Nothing logged yet.</p>
                ) : (
                  <div className="space-y-2">
                    {items.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-start justify-between gap-2 border border-[var(--border)] bg-[var(--surface)] p-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold truncate">
                            {entry.items.map((i) => i.matchedFood.name).join(", ")}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--muted)]">
                            {!trackerPrefs.hideCalories &&
                              `${entry.totals.calories ?? "not available"} kcal · `}
                            P {entry.totals.proteinG ?? "—"}g · C {entry.totals.carbsG ?? "—"}g · F{" "}
                            {entry.totals.fatG ?? "—"}g
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditEntry(entry)}
                            aria-label="Edit meal entry"
                            className="p-1 hover:bg-[var(--mustard)]/30"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry.id)}
                            aria-label="Delete meal entry"
                            className="p-1 hover:bg-[var(--terracotta)]/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 7-Day Trend */}
      <div className="border-t-[2px] border-[var(--border)] pt-4 space-y-2">
        <p className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
          7-Day Intake Trend
        </p>
        <div className="grid grid-cols-7 gap-1.5 items-end">
          {weeklyTrend.map((day) => {
            const value = trackerPrefs.hideCalories ? day.proteinG : day.calories;
            const target = trackerPrefs.hideCalories
              ? adjustedTargets.proteinG
              : adjustedTargets.calories;
            const isMissing = value === null;
            const pct =
              !isMissing && target > 0
                ? Math.min(100, Math.round((value / Math.max(1, target)) * 100))
                : 0;
            return (
              <div key={day.date} className="text-center space-y-1">
                <div className="h-16 w-full rounded border border-[var(--border)] bg-[var(--bg)] flex items-end overflow-hidden">
                  <div
                    className={`w-full ${isMissing ? "bg-[var(--border)]" : "bg-[var(--terracotta)]"}`}
                    style={{ height: `${Math.max(day.entriesCount > 0 ? 8 : 0, pct)}%` }}
                  />
                </div>
                <p className="text-[10px] font-mono">
                  {day.date.slice(5)}
                </p>
                <p className="text-[10px] font-mono text-[var(--muted)]">
                  {isMissing
                    ? "N/A"
                    : trackerPrefs.hideCalories
                    ? `${Math.round(value)}g P`
                    : `${Math.round(value)}`}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tracker Settings, Export & Safety */}
      <div className="border-t-[2px] border-[var(--border)] pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Nutritional estimates are informational only and not medical advice.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="nb-btn bg-[var(--bg)] px-3 py-1 text-xs font-bold"
          >
            {showSettings ? "Hide Tracker Settings" : "Tracker Settings & Data"}
          </button>
        </div>

        {showSettings && (
          <div className="border-[2px] border-[var(--border)] bg-[var(--bg)] p-3 space-y-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={trackerPrefs.hideCalories}
                onChange={(e) =>
                  onUpdatePrefs({ ...trackerPrefs, hideCalories: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--terracotta)]"
              />
              <span>Hide calorie numbers (show macros and food groups only)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={trackerPrefs.keepScannedPhotos}
                onChange={(e) =>
                  onUpdatePrefs({
                    ...trackerPrefs,
                    keepScannedPhotos: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[var(--terracotta)]"
              />
              <span>Keep scanned meal photos locally on this device (off by default)</span>
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleExportAllData}
                className="nb-btn flex items-center gap-1.5 bg-[var(--surface)] px-3 py-1.5 font-bold"
              >
                <Download className="h-3.5 w-3.5" />
                Export All Data (JSON)
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="nb-btn flex items-center gap-1.5 bg-[var(--terracotta)]/30 px-3 py-1.5 font-bold"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete All Data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setConfirmClear(false);
                    }}
                    className="nb-btn bg-[var(--terracotta)] px-3 py-1.5 font-bold text-[#141414]"
                  >
                    Confirm Delete Everything
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="nb-btn bg-[var(--surface)] px-3 py-1.5 font-bold"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
