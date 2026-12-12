"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Download,
  Dumbbell,
  GripVertical,
  Moon,
  Plus,
  Printer,
  RefreshCw,
  Repeat,
  Scale,
  Share2,
  Trash2,
  Utensils,
} from "lucide-react";
import type {
  DayOfWeek,
  LiftLog,
  PlannerEntry,
  WeeklySchedule,
  WeightLog,
  WorkoutSession,
} from "@/types/fitness";
import { fitnessRepo } from "@/lib/storage/repository";
import { generateWeeklyIcs } from "@/lib/planner/icsExport";
import { formatLocalIsoDate, getLocalMondayIso } from "@/lib/planner/weekDates";
import { aggregateDailyIntake } from "@/lib/nutrition/intakeTracker";
import { getTodayLocalIso } from "./DailyIntakeMeter";
import { ProgressAnalytics } from "./ProgressAnalytics";
import { AchievementsBanner } from "./AchievementsBanner";
import { RecoveryAndBodyPanel } from "./RecoveryAndBodyPanel";
import { RemindersPanel } from "./RemindersPanel";
import { useAuthScope } from "./AuthProvider";

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "mon", label: "Monday" },
  { value: "tue", label: "Tuesday" },
  { value: "wed", label: "Wednesday" },
  { value: "thu", label: "Thursday" },
  { value: "fri", label: "Friday" },
  { value: "sat", label: "Saturday" },
  { value: "sun", label: "Sunday" },
];

export function PlannerWorkspace() {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
  const { userScope } = useAuthScope();
  const rootRef = useRef<HTMLDivElement>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStartIso = useMemo(() => getLocalMondayIso(weekOffset), [weekOffset]);

  const [entries, setEntries] = useState<PlannerEntry[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [activeSchedule, setActiveSchedule] = useState<WeeklySchedule | null>(null);
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [liftLogs, setLiftLogs] = useState<LiftLog[]>([]);
  const [readinessScore, setReadinessScore] = useState<number | null>(null);
  const [workoutsHistoryCount, setWorkoutsHistoryCount] = useState(0);
  const [foodLogsCount, setFoodLogsCount] = useState(0);
  const [checkInsCount, setCheckInsCount] = useState(0);
  const [todayCalories, setTodayCalories] = useState<number | null>(null);
  const [todayProtein, setTodayProtein] = useState<number | null>(null);
  const [todayEntriesCount, setTodayEntriesCount] = useState(0);
  const [hideCaloriesPref, setHideCaloriesPref] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Add entry form
  const [newDay, setNewDay] = useState<DayOfWeek>("mon");
  const [newKind, setNewKind] = useState<"workout" | "meal" | "rest">("workout");
  const [newTitle, setNewTitle] = useState("");

  // Weight & Lift log inputs
  const [weightDate, setWeightDate] = useState(() =>
    formatLocalIsoDate(new Date())
  );
  const [weightVal, setWeightVal] = useState("72");
  const [weightNote, setWeightNote] = useState("");

  const [liftDate, setLiftDate] = useState(() =>
    formatLocalIsoDate(new Date())
  );
  const [liftExercise, setLiftExercise] = useState("Barbell Bench Press");
  const [liftWeight, setLiftWeight] = useState("60");
  const [liftSets, setLiftSets] = useState("3");
  const [liftReps, setLiftReps] = useState("8");

  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const savedSessions = fitnessRepo.getSessions(userScope);
    setSessions(savedSessions);
    const schedulesList = fitnessRepo.getSchedules(userScope);
    setActiveSchedule(schedulesList.find((s) => s.isActive) ?? schedulesList[0] ?? null);
    setWeightLogs(fitnessRepo.getWeightLogs(userScope));
    setLiftLogs(fitnessRepo.getLiftLogs(userScope));
    const foodLogs = fitnessRepo.getFoodLogs(userScope);
    const prefs = fitnessRepo.getTrackerPreferences(userScope);
    const agg = aggregateDailyIntake(foodLogs, getTodayLocalIso());
    setTodayCalories(agg.totals.calories);
    setTodayProtein(agg.totals.proteinG);
    setTodayEntriesCount(agg.entries.length);
    setHideCaloriesPref(prefs.hideCalories);
    setWorkoutsHistoryCount(fitnessRepo.getWorkoutHistory(userScope).length);
    setFoodLogsCount(foodLogs.length);
    setCheckInsCount(fitnessRepo.getCheckIns(userScope).length);

    let savedEntries = fitnessRepo.getPlannerEntries(userScope);
    const currentMon = getLocalMondayIso(0);
    // Migrate any legacy Sunday-shifted weekStartIso (e.g. 2026-12-06 -> 2026-12-07)
    let migrated = false;
    savedEntries = savedEntries.map((entry) => {
      const [y, m, d] = entry.weekStartIso.split("-").map(Number);
      if (y && m && d) {
        const dt = new Date(y, m - 1, d);
        if (dt.getDay() === 0) {
          migrated = true;
          return { ...entry, weekStartIso: getLocalMondayIso(0, dt) };
        }
      }
      return entry;
    });
    if (migrated) {
      fitnessRepo.savePlannerEntries(userScope, savedEntries);
    }
    if (savedEntries.length === 0) {
      const schedules = fitnessRepo.getSchedules(userScope);
      const active = schedules.find((s) => s.isActive) ?? schedules[0];
      if (active) {
        const sessionMap = new Map(savedSessions.map((s) => [s.id, s]));
        savedEntries = DAYS.map((d) => {
          const slot = active.days[d.value];
          if (slot?.type === "workout" && slot.sessionId) {
            const sess = sessionMap.get(slot.sessionId);
            return {
              id: `pe_${d.value}_${Date.now().toString(36)}_${Math.random()
                .toString(36)
                .slice(2, 5)}`,
              weekStartIso: currentMon,
              day: d.value,
              kind: "workout" as const,
              title: sess?.name || "Workout Session",
              referenceId: sess?.id,
              completed: false,
            };
          }
          return {
            id: `pe_${d.value}_${Date.now().toString(36)}_${Math.random()
              .toString(36)
              .slice(2, 5)}`,
            weekStartIso: currentMon,
            day: d.value,
            kind: "rest" as const,
            title: slot?.type === "recovery" ? "Light Recovery" : "Rest Day",
            completed: false,
          };
        });
        fitnessRepo.savePlannerEntries(userScope, savedEntries);
      }
    }
    setEntries(savedEntries);
    setHydrated(true);
  }, [userScope]);

  const weekEntries = useMemo(
    () => entries.filter((e) => e.weekStartIso === weekStartIso),
    [entries, weekStartIso]
  );

  const persistEntries = (next: PlannerEntry[]) => {
    setEntries(next);
    fitnessRepo.savePlannerEntries(userScope, next);
  };

  const handleSyncFromSchedule = () => {
    const schedules = fitnessRepo.getSchedules(userScope);
    const active = schedules.find((s) => s.isActive) ?? schedules[0];
    if (!active) {
      setStatusMsg("No active schedule found in Workouts. Create one first.");
      return;
    }
    const sessionMap = new Map(sessions.map((s) => [s.id, s]));
    const generated: PlannerEntry[] = DAYS.map((d) => {
      const slot = active.days[d.value];
      if (slot?.type === "workout" && slot.sessionId) {
        const sess = sessionMap.get(slot.sessionId);
        return {
          id: `pe_${d.value}_${Date.now().toString(36)}_${Math.random()
            .toString(36)
            .slice(2, 5)}`,
          weekStartIso,
          day: d.value,
          kind: "workout",
          title: sess?.name || "Workout Session",
          referenceId: sess?.id,
          completed: false,
        };
      }
      return {
        id: `pe_${d.value}_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 5)}`,
        weekStartIso,
        day: d.value,
        kind: "rest",
        title: slot?.type === "recovery" ? "Light Recovery" : "Rest Day",
        completed: false,
      };
    });

    const otherWeeks = entries.filter((e) => e.weekStartIso !== weekStartIso);
    persistEntries([...otherWeeks, ...generated]);
    setStatusMsg("Synced this week from your active schedule.");
  };

  const handleRepeatWeekly = () => {
    const nextMon = getLocalMondayIso(weekOffset + 1);
    const cloned = weekEntries.map((e) => ({
      ...e,
      id: `pe_rep_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      weekStartIso: nextMon,
      completed: false,
      rescheduledFrom: undefined,
    }));
    const withoutNext = entries.filter((e) => e.weekStartIso !== nextMon);
    persistEntries([...withoutNext, ...cloned]);
    setStatusMsg(`Copied ${cloned.length} items to week of ${nextMon}.`);
  };

  const handleAddEntry = () => {
    const fallbackTitle =
      newKind === "rest"
        ? "Rest Day"
        : newKind === "meal"
        ? "Balanced Meal Prep"
        : sessions[0]?.name || "Workout Session";
    const entry: PlannerEntry = {
      id: `pe_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 5)}`,
      weekStartIso,
      day: newDay,
      kind: newKind,
      title: newTitle.trim() || fallbackTitle,
      completed: false,
    };
    persistEntries([...entries, entry]);
    setNewTitle("");
  };

  const moveEntryToDay = (entryId: string, targetDay: DayOfWeek, isReschedule = false) => {
    persistEntries(
      entries.map((e) =>
        e.id === entryId
          ? {
              ...e,
              rescheduledFrom:
                isReschedule && e.day !== targetDay ? e.day : e.rescheduledFrom,
              day: targetDay,
            }
          : e
      )
    );
  };

  const toggleCompleted = (entryId: string) => {
    const target = entries.find((e) => e.id === entryId);
    const nextCompleted = target ? !target.completed : true;
    persistEntries(
      entries.map((e) =>
        e.id === entryId ? { ...e, completed: nextCompleted } : e
      )
    );
    if (target && nextCompleted && target.kind === "workout") {
      const history = fitnessRepo.getWorkoutHistory(userScope);
      fitnessRepo.saveWorkoutHistory(userScope, [
        {
          id: `wh_${Date.now().toString(36)}`,
          date: formatLocalIsoDate(new Date()),
          sessionId: target.referenceId || target.id,
          sessionName: target.title,
          durationMinutes: 60,
        },
        ...history,
      ]);
    }
  };

  const deleteEntry = (entryId: string) => {
    persistEntries(entries.filter((e) => e.id !== entryId));
  };

  const deleteWeightLog = (id: string) => {
    const next = weightLogs.filter((w) => w.id !== id);
    setWeightLogs(next);
    fitnessRepo.saveWeightLogs(userScope, next);
  };

  const deleteLiftLog = (id: string) => {
    const next = liftLogs.filter((l) => l.id !== id);
    setLiftLogs(next);
    fitnessRepo.saveLiftLogs(userScope, next);
  };

  const handleExportIcs = () => {
    const ics = generateWeeklyIcs(weekEntries, weekStartIso);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forma-plan-${weekStartIso}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Downloaded .ics calendar file.");
  };

  const handleAddWeight = () => {
    const w = Number(weightVal);
    if (!w || w < 20 || w > 300) return;
    const next: WeightLog[] = [
      {
        id: `wl_${Date.now().toString(36)}`,
        date: weightDate,
        weightKg: w,
        note: weightNote.trim() || undefined,
      },
      ...weightLogs,
    ].sort((a, b) => b.date.localeCompare(a.date));
    setWeightLogs(next);
    fitnessRepo.saveWeightLogs(userScope, next);
    setWeightNote("");
  };

  const handleAddLift = () => {
    const w = Number(liftWeight);
    const s = Number(liftSets);
    const r = Number(liftReps);
    if (!liftExercise.trim() || w < 0 || s < 1 || r < 1) return;
    const next: LiftLog[] = [
      {
        id: `ll_${Date.now().toString(36)}`,
        date: liftDate,
        exerciseName: liftExercise.trim(),
        weightKg: w,
        sets: s,
        reps: r,
      },
      ...liftLogs,
    ].sort((a, b) => b.date.localeCompare(a.date));
    setLiftLogs(next);
    fitnessRepo.saveLiftLogs(userScope, next);
  };

  const sortedWeightsAsc = useMemo(
    () => [...weightLogs].sort((a, b) => a.date.localeCompare(b.date)),
    [weightLogs]
  );

  useGSAP(
    () => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      if (reduced || !rootRef.current) return;
      rootRef.current.querySelectorAll(".scroll-reveal").forEach((el) => {
        gsap.from(el, {
          y: 12,
          duration: 0.35,
          ease: "power2.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
        });
      });
    },
    { scope: rootRef, dependencies: [hydrated] }
  );

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-64 rounded bg-[var(--surface-alt)]" />
        <div className="h-72 rounded-lg bg-[var(--surface-alt)]" />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="space-y-10">
      {/* Header */}
      <section className="border-b-[3px] border-[var(--border)] pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-block px-2 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider bg-[var(--dusty-blue)] text-[#141414] rounded-[2px]">
            Weekly Execution &amp; Tracking
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Weekly Planner &amp; Progress
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Drag and drop workouts, meals, and rest days. Reschedule missed
            sessions without altering your base split.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncFromSchedule}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Schedule
          </button>
          <button
            type="button"
            onClick={handleRepeatWeekly}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Repeat className="h-3.5 w-3.5" />
            Repeat Weekly
          </button>
          <button
            type="button"
            onClick={handleExportIcs}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--mustard)] text-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export .ics
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--terracotta)] text-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => {
              const payload = {
                title: "Forma Weekly Plan",
                weekStartIso,
                days: weekEntries.map((e) => ({
                  day: e.day.toUpperCase(),
                  kind: e.kind,
                  title: e.title,
                })),
              };
              const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
              const url = `${window.location.origin}/share?plan=${encodeURIComponent(encoded)}`;
              void navigator.clipboard?.writeText(url);
              setStatusMsg(`Share link copied! Open /share?plan=... to view or print.`);
            }}
            className="nb-btn inline-flex items-center gap-1.5 bg-[var(--surface)] px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            Copy Share Link
          </button>
        </div>
      </section>

      {statusMsg && (
        <div className="no-print rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2 text-xs flex items-center justify-between">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="underline text-[var(--muted)] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Connected Daily Intake & Training-Day Fuel Summary */}
      <section className="no-print nb-card bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 text-xs">
          <p className="font-mono font-bold uppercase text-[var(--muted)]">
            Today&apos;s Intake &amp; Training-Day Fuel
          </p>
          <p className="text-sm font-bold">
            {todayEntriesCount === 0
              ? "No meals logged today yet."
              : `${todayEntriesCount} ${
                  todayEntriesCount === 1 ? "entry" : "entries"
                } logged · ${
                  !hideCaloriesPref && todayCalories !== null
                    ? `${todayCalories} kcal · `
                    : ""
                }${todayProtein !== null ? `${todayProtein}g protein` : "Protein —"}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/diet#intake-meter"
            className="nb-btn bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink)]"
          >
            Open Intake Meter
          </Link>
          <Link
            href="/diet?log=1#intake-meter"
            className="nb-btn bg-[var(--terracotta)] px-3 py-1.5 text-xs font-bold text-[#141414]"
          >
            Scan / Log Food
          </Link>
        </div>
      </section>

      {/* Week Navigation + Add Item */}
      <section className="space-y-4">
        <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="nb-btn whitespace-nowrap bg-[var(--surface)] px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              Prev Week
            </button>
            <span className="whitespace-nowrap inline-flex items-center gap-1.5 font-mono text-xs font-bold px-3 py-1.5 rounded-[4px] border-[3px] border-[var(--border)] bg-[var(--surface)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--terracotta)] shrink-0" />
              Week of {weekStartIso}
            </span>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="nb-btn whitespace-nowrap bg-[var(--surface)] px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              Next Week
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Target day"
              value={newDay}
              onChange={(e) => setNewDay(e.target.value as DayOfWeek)}
              className="nb-input px-2.5 py-1.5 text-xs font-medium"
            >
              {DAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Entry kind"
              value={newKind}
              onChange={(e) =>
                setNewKind(e.target.value as "workout" | "meal" | "rest")
              }
              className="nb-input px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="workout">Workout</option>
              <option value="meal">Meal</option>
              <option value="rest">Rest Day</option>
            </select>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Title (optional)..."
              className="nb-input px-3 py-1.5 text-xs w-44"
            />
            <button
              type="button"
              onClick={handleAddEntry}
              className="nb-btn inline-flex items-center gap-1 bg-[var(--olive)] text-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        {/* 7-Day Drag-and-Drop Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {DAYS.map((d) => {
            const dayItems = weekEntries.filter((e) => e.day === d.value);
            return (
              <div
                key={d.value}
                data-drop-day={d.value}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedId) {
                    moveEntryToDay(draggedId, d.value, true);
                    setDraggedId(null);
                  }
                }}
                className="nb-card p-3 min-h-[190px] flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between border-b-2 border-[var(--border)] pb-1.5">
                  <span className="text-xs font-mono uppercase font-bold">
                    {d.label.slice(0, 3)}
                  </span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-[2px] bg-[var(--surface-alt)]">
                    {dayItems.length}
                  </span>
                </div>

                {dayItems.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-[11px] text-[var(--muted)] bg-[var(--surface-alt)] rounded-[4px] p-2 text-center">
                    Drop item here
                  </div>
                ) : (
                  <div className="space-y-2">
                    {dayItems.map((item) => (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={() => setDraggedId(item.id)}
                        onTouchStart={() => setDraggedId(item.id)}
                        onTouchEnd={(e) => {
                          const touch = e.changedTouches[0];
                          if (touch && draggedId) {
                            const target = document.elementFromPoint(
                              touch.clientX,
                              touch.clientY
                            );
                            const dayCol = target?.closest("[data-drop-day]");
                            const dropDay = dayCol?.getAttribute(
                              "data-drop-day"
                            ) as DayOfWeek | null;
                            if (dropDay && dropDay !== item.day) {
                              moveEntryToDay(draggedId, dropDay, true);
                            }
                          }
                          setDraggedId(null);
                        }}
                        className={`rounded-[4px] p-2.5 text-xs space-y-2 cursor-grab active:cursor-grabbing ${
                          item.completed
                            ? "bg-[var(--olive)] text-[#141414]"
                            : item.kind === "workout"
                            ? "bg-[var(--surface-alt)] text-[var(--ink)] border-l-4 border-[var(--terracotta)]"
                            : item.kind === "meal"
                            ? "bg-[var(--surface-alt)] text-[var(--ink)] border-l-4 border-[var(--mustard)]"
                            : "bg-[var(--surface-alt)] text-[var(--ink)] border-l-4 border-[var(--dusty-blue)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <GripVertical className="h-3.5 w-3.5 text-[var(--muted)] shrink-0 no-print" />
                            {item.kind === "workout" ? (
                              <Dumbbell className="h-3.5 w-3.5 text-[var(--terracotta)] shrink-0" />
                            ) : item.kind === "meal" ? (
                              <Utensils className="h-3.5 w-3.5 text-[var(--olive)] shrink-0" />
                            ) : (
                              <Moon className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />
                            )}
                            <span
                              className={`font-medium leading-tight ${
                                item.completed ? "line-through" : ""
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>
                        </div>

                        {item.rescheduledFrom && (
                          <p className="text-[10px] font-mono text-[var(--terracotta)]">
                            Moved from {item.rescheduledFrom.toUpperCase()}
                          </p>
                        )}

                        <div className="no-print flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-[var(--border)]">
                          <button
                            type="button"
                            onClick={() => toggleCompleted(item.id)}
                            className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium cursor-pointer"
                          >
                            {item.completed ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--olive)]" />
                                Done
                              </>
                            ) : (
                              <>
                                <Circle className="h-3.5 w-3.5 text-[var(--muted)]" />
                                Mark done
                              </>
                            )}
                          </button>

                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Reschedule ${item.title}`}
                              value={item.day}
                              onChange={(e) =>
                                moveEntryToDay(
                                  item.id,
                                  e.target.value as DayOfWeek,
                                  true
                                )
                              }
                              className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5 text-[10px]"
                            >
                              {DAYS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label.slice(0, 3)}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => deleteEntry(item.id)}
                              aria-label={`Delete ${item.title}`}
                              className="text-[var(--muted)] hover:text-[var(--terracotta)] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Body Weight & Lift Tracking */}
      <section className="scroll-reveal grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Body Weight Tracker */}
        <div className="nb-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b-2 border-[var(--border)] pb-3">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Scale className="h-4 w-4 text-[var(--terracotta)]" />
              Body Weight Log
            </h2>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-[2px] bg-[var(--surface-alt)]">
              {weightLogs.length} {weightLogs.length === 1 ? "entry" : "entries"}
            </span>
          </div>

          <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
            <label className="space-y-1 text-[11px] text-[var(--muted)]">
              <span>Date</span>
              <input
                type="date"
                aria-label="Weight date"
                value={weightDate}
                onChange={(e) => setWeightDate(e.target.value)}
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-mono text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--muted)]">
              <span>Weight (kg)</span>
              <input
                type="number"
                step="0.1"
                aria-label="Weight kg"
                value={weightVal}
                onChange={(e) => setWeightVal(e.target.value)}
                placeholder="kg"
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-mono text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--muted)]">
              <span>Note</span>
              <input
                type="text"
                value={weightNote}
                onChange={(e) => setWeightNote(e.target.value)}
                placeholder="Optional note"
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
              />
            </label>
            <button
              type="button"
              onClick={handleAddWeight}
              className="nb-btn bg-[var(--terracotta)] text-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer h-[34px]"
            >
              Log Weight
            </button>
          </div>

          {sortedWeightsAsc.length >= 2 && (
            <div className="rounded border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="text-[11px] font-mono text-[var(--muted)] mb-2">
                Trend (kg)
              </p>
              <svg viewBox="0 0 300 60" className="w-full h-14 overflow-visible">
                {(() => {
                  const vals = sortedWeightsAsc.map((w) => w.weightKg);
                  const min = Math.min(...vals) - 1;
                  const max = Math.max(...vals) + 1;
                  const pts = sortedWeightsAsc
                    .map((w, i) => {
                      const x =
                        (i / Math.max(1, sortedWeightsAsc.length - 1)) * 280 +
                        10;
                      const y =
                        50 - ((w.weightKg - min) / Math.max(1, max - min)) * 40;
                      return `${x},${y}`;
                    })
                    .join(" ");
                  return (
                    <polyline
                      fill="none"
                      stroke="var(--terracotta)"
                      strokeWidth="2"
                      points={pts}
                    />
                  );
                })()}
              </svg>
            </div>
          )}

          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {weightLogs.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No weight logs yet. Log your morning weight to track trends.
              </p>
            ) : (
              weightLogs.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  <span className="font-mono">{w.date}</span>
                  <span className="font-mono font-semibold">
                    {w.weightKg} kg
                  </span>
                  <span className="text-[var(--muted)] truncate max-w-[100px]">
                    {w.note || "—"}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteWeightLog(w.id)}
                    aria-label={`Delete weight log ${w.date}`}
                    className="p-1 text-[var(--muted)] hover:text-[var(--terracotta)] cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Lift Tracker */}
        <div className="nb-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b-2 border-[var(--border)] pb-3">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-[var(--olive)]" />
              Lift Performance Log
            </h2>
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-[2px] bg-[var(--surface-alt)]">
              {liftLogs.length} {liftLogs.length === 1 ? "entry" : "entries"}
            </span>
          </div>

          <div className="no-print grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
            <label className="space-y-1 text-[11px] text-[var(--muted)] col-span-2 sm:col-span-2">
              <span>Date</span>
              <input
                type="date"
                aria-label="Lift date"
                value={liftDate}
                onChange={(e) => setLiftDate(e.target.value)}
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-mono text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--muted)] col-span-2 sm:col-span-4">
              <span>Exercise</span>
              <input
                type="text"
                aria-label="Exercise name"
                value={liftExercise}
                onChange={(e) => setLiftExercise(e.target.value)}
                placeholder="Exercise"
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--muted)] col-span-1 sm:col-span-1">
              <span>Weight (kg)</span>
              <input
                type="number"
                step="2.5"
                aria-label="Lift weight kg"
                value={liftWeight}
                onChange={(e) => setLiftWeight(e.target.value)}
                placeholder="kg"
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-mono text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--muted)] col-span-1 sm:col-span-1">
              <span>Sets</span>
              <input
                type="number"
                min={1}
                aria-label="Lift sets"
                value={liftSets}
                onChange={(e) => setLiftSets(e.target.value)}
                placeholder="Sets"
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-mono text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--muted)] col-span-1 sm:col-span-1">
              <span>Reps</span>
              <input
                type="number"
                min={1}
                aria-label="Lift reps"
                value={liftReps}
                onChange={(e) => setLiftReps(e.target.value)}
                placeholder="Reps"
                className="w-full rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs font-mono text-[var(--ink)]"
              />
            </label>
            <button
              type="button"
              onClick={handleAddLift}
              className="nb-btn col-span-1 sm:col-span-3 bg-[var(--olive)] text-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer h-[34px]"
            >
              Log Lift
            </button>
          </div>

          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {liftLogs.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">
                No lift logs yet. Track key compounds to monitor progressive
                overload.
              </p>
            ) : (
              liftLogs.map((l) => {
                const est1RM = Math.round(l.weightKg * (1 + l.reps / 30));
                return (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-medium block truncate">
                        {l.exerciseName}
                      </span>
                      <span className="block font-mono text-[10px] text-[var(--muted)]">
                        {l.date}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono">
                        <span>
                          {l.weightKg} kg × {l.sets}×{l.reps}
                        </span>
                        <span className="block text-[10px] text-[var(--olive)]">
                          Est. Max (1RM): {est1RM} kg
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteLiftLog(l.id)}
                        aria-label={`Delete lift log ${l.exerciseName} ${l.date}`}
                        className="p-1 text-[var(--muted)] hover:text-[var(--terracotta)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      <RemindersPanel
        missedCount={
          weekEntries.filter((e) => e.kind === "workout" && !e.completed).length
        }
        onRescheduleMissed={() => {
          const dayOrder: DayOfWeek[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
          const todayIdx = (new Date().getDay() + 6) % 7;
          const nextOpenDay = dayOrder[Math.min(6, todayIdx + 1)];
          const updated = entries.map((e) =>
            e.weekStartIso === weekStartIso && e.kind === "workout" && !e.completed
              ? { ...e, day: nextOpenDay, rescheduledFrom: e.rescheduledFrom ?? e.day }
              : e
          );
          persistEntries(updated);
          setStatusMsg(`Rescheduled unfinished workouts to ${nextOpenDay.toUpperCase()}.`);
        }}
      />

      <AchievementsBanner
        workoutsCompleted={workoutsHistoryCount}
        foodLogsCount={foodLogsCount}
        checkInsCount={checkInsCount}
      />

      <RecoveryAndBodyPanel
        userScope={userScope}
        onReadinessChange={(s) => setReadinessScore(s)}
      />

      <ProgressAnalytics
        liftLogs={liftLogs}
        weightLogs={weightLogs}
        sessions={sessions}
        activeSchedule={activeSchedule}
        readinessScore={readinessScore}
      />
    </div>
  );
}
