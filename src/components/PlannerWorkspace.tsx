"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Download,
  Dumbbell,
  GripVertical,
  Moon,
  MoreHorizontal,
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
import { fitnessRepo, type WorkoutHistoryRecord } from "@/lib/storage/repository";
import { generateWeeklyIcs } from "@/lib/planner/icsExport";
import { formatLocalIsoDate, getLocalMondayIso } from "@/lib/planner/weekDates";
import { estimateOneRepMax } from "@/lib/workouts/progressionEngine";
import { createId } from "@/lib/utils/id";
import { useHydrated } from "@/lib/hooks/useHydrated";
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

type ProgressTab = "analytics" | "planner" | "logs";

function encodeSharePayload(payload: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let bin = "";
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

export function PlannerWorkspace() {
  const { userScope } = useAuthScope();
  const hydrated = useHydrated();
  const [activeTab, setActiveTab] = useState<ProgressTab>("analytics");
  const [weekOffset, setWeekOffset] = useState(0);
  const weekStartIso = useMemo(() => getLocalMondayIso(weekOffset), [weekOffset]);

  const [entries, setEntries] = useState<PlannerEntry[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [activeSchedule, setActiveSchedule] = useState<WeeklySchedule | null>(null);
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>([]);
  const [liftLogs, setLiftLogs] = useState<LiftLog[]>([]);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutHistoryRecord[]>([]);
  const [targetDays, setTargetDays] = useState(4);
  const [readinessScore, setReadinessScore] = useState<number | null>(null);
  const [foodLogsCount, setFoodLogsCount] = useState(0);
  const [checkInsCount, setCheckInsCount] = useState(0);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);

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
    if (!hydrated) return;
    const t = setTimeout(() => {
      const profile = fitnessRepo.getProfile(userScope);
      if (profile?.trainingDaysPerWeek) setTargetDays(profile.trainingDaysPerWeek);

      const savedSessions = fitnessRepo.getSessions(userScope);
      setSessions(savedSessions);
      const schedulesList = fitnessRepo.getSchedules(userScope);
      setActiveSchedule(schedulesList.find((s) => s.isActive) ?? schedulesList[0] ?? null);
      setWeightLogs(fitnessRepo.getWeightLogs(userScope));
      setLiftLogs(fitnessRepo.getLiftLogs(userScope));
      setWorkoutHistory(fitnessRepo.getWorkoutHistory(userScope));
      setFoodLogsCount(fitnessRepo.getFoodLogs(userScope).length);
      setCheckInsCount(fitnessRepo.getCheckIns(userScope).length);

      let savedEntries = fitnessRepo.getPlannerEntries(userScope);
      const currentMon = getLocalMondayIso(0);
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
        const active = schedulesList.find((s) => s.isActive) ?? schedulesList[0];
        if (active) {
          const sessionMap = new Map(savedSessions.map((s) => [s.id, s]));
          savedEntries = DAYS.map((d) => {
            const slot = active.days[d.value];
            if (slot?.type === "workout" && slot.sessionId) {
              const sess = sessionMap.get(slot.sessionId);
              return {
                id: createId(`pe_${d.value}`),
                weekStartIso: currentMon,
                day: d.value,
                kind: "workout" as const,
                title: sess?.name || "Workout Session",
                referenceId: sess?.id,
                completed: false,
              };
            }
            return {
              id: createId(`pe_${d.value}`),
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
    }, 0);
    return () => clearTimeout(t);
  }, [hydrated, userScope]);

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
      setStatusMsg("No active schedule found in Programs.");
      return;
    }
    const sessionMap = new Map(sessions.map((s) => [s.id, s]));
    const generated: PlannerEntry[] = DAYS.map((d) => {
      const slot = active.days[d.value];
      if (slot?.type === "workout" && slot.sessionId) {
        const sess = sessionMap.get(slot.sessionId);
        return {
          id: createId(`pe_${d.value}`),
          weekStartIso,
          day: d.value,
          kind: "workout",
          title: sess?.name || "Workout Session",
          referenceId: sess?.id,
          completed: false,
        };
      }
      return {
        id: createId(`pe_${d.value}`),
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
      id: createId("pe_rep"),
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
      id: createId("pe"),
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
      const nextHistory = [
        {
          id: createId("wh"),
          date: formatLocalIsoDate(new Date()),
          sessionId: target.referenceId || target.id,
          sessionName: target.title,
          durationMinutes: 60,
        },
        ...history,
      ];
      fitnessRepo.saveWorkoutHistory(userScope, nextHistory);
      setWorkoutHistory(nextHistory);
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
    if (!Number.isFinite(w) || w < 20 || w > 300) {
      setStatusMsg("Enter a valid weight between 20 and 300 kg.");
      return;
    }
    const next: WeightLog[] = [
      {
        id: createId("wl"),
        date: weightDate || formatLocalIsoDate(new Date()),
        weightKg: Math.round(w * 10) / 10,
        note: weightNote.trim() || undefined,
      },
      ...weightLogs,
    ].sort((a, b) => b.date.localeCompare(a.date));
    setWeightLogs(next);
    fitnessRepo.saveWeightLogs(userScope, next);
    setWeightNote("");
    setStatusMsg(null);
  };

  const handleAddLift = () => {
    const w = Number(liftWeight);
    const s = Number(liftSets);
    const r = Number(liftReps);
    if (
      !liftExercise.trim() ||
      !Number.isFinite(w) ||
      w < 0 ||
      !Number.isFinite(s) ||
      s < 1 ||
      !Number.isFinite(r) ||
      r < 1
    ) {
      setStatusMsg("Enter a valid exercise name, non-negative weight, and positive sets/reps.");
      return;
    }
    const next: LiftLog[] = [
      {
        id: createId("ll"),
        date: liftDate || formatLocalIsoDate(new Date()),
        exerciseName: liftExercise.trim(),
        weightKg: Math.round(w * 2) / 2,
        sets: Math.round(s),
        reps: Math.round(r),
      },
      ...liftLogs,
    ].sort((a, b) => b.date.localeCompare(a.date));
    setLiftLogs(next);
    fitnessRepo.saveLiftLogs(userScope, next);
    setStatusMsg(null);
  };

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-64 rounded bg-[#15171B]" />
        <div className="h-72 rounded-lg bg-[#15171B]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Segmented View Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#EDEDEF]">
            Progress
          </h1>
          <p className="text-sm text-[#9296A1]">
            Analytics, weekly schedule execution, and strength logs.
          </p>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <div
            role="tablist"
            aria-label="Progress sections"
            className="inline-flex rounded-md border border-[#252830] bg-[#15171B] p-1 text-xs overflow-x-auto max-w-full"
          >
            {(
              [
                { id: "analytics", label: "Analytics" },
                { id: "planner", label: "Weekly Grid" },
                { id: "logs", label: "Logs & Recovery" },
              ] as { id: ProgressTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                  activeTab === t.id
                    ? "bg-[#1C1F26] text-[#EDEDEF]"
                    : "text-[#9296A1] hover:text-[#EDEDEF]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative no-print">
            <button
              type="button"
              onClick={() => setActionsMenuOpen((v) => !v)}
              aria-label="Export and sync actions"
              className="p-2 rounded-md border border-[#252830] bg-[#15171B] text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {actionsMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-lg border border-[#252830] bg-[#1C1F26] py-1 z-20 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    handleSyncFromSchedule();
                  }}
                  className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#9296A1]" />
                  Sync from Schedule
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    handleRepeatWeekly();
                  }}
                  className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                >
                  <Repeat className="h-3.5 w-3.5 text-[#9296A1]" />
                  Repeat to Next Week
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    handleExportIcs();
                  }}
                  className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#9296A1]" />
                  Export .ics Calendar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    window.print();
                  }}
                  className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[#9296A1]" />
                  Print / PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    const payload = {
                      title: "Forma Weekly Plan",
                      weekStartIso,
                      days: weekEntries.map((e) => ({
                        day: e.day.toUpperCase(),
                        kind: e.kind,
                        title: e.title,
                      })),
                    };
                    const encoded = encodeSharePayload(payload);
                    const url = `${window.location.origin}/share?plan=${encodeURIComponent(encoded)}`;
                    void navigator.clipboard?.writeText(url);
                    setStatusMsg("Share link copied to clipboard.");
                  }}
                  className="w-full text-left px-3 py-2 text-[#EDEDEF] hover:bg-[#252830] flex items-center gap-2 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#9296A1]" />
                  Copy Share Link
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {statusMsg && (
        <div className="no-print rounded-lg border border-[#252830] bg-[#15171B] px-4 py-2.5 text-xs text-[#EDEDEF] flex items-center justify-between">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: ANALYTICS */}
      {activeTab === "analytics" && (
        <div className="space-y-6">
          <ProgressAnalytics
            liftLogs={liftLogs}
            weightLogs={weightLogs}
            sessions={sessions}
            activeSchedule={activeSchedule}
            workoutHistory={workoutHistory}
            targetDaysPerWeek={targetDays}
            readinessScore={readinessScore}
          />

          <AchievementsBanner
            workoutsCompleted={workoutHistory.length}
            foodLogsCount={foodLogsCount}
            checkInsCount={checkInsCount}
          />
        </div>
      )}

      {/* TAB 2: WEEKLY PLANNER GRID */}
      {activeTab === "planner" && (
        <section className="space-y-4">
          <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                className="px-3 py-1.5 rounded-md border border-[#252830] bg-[#15171B] text-xs font-medium text-[#EDEDEF] cursor-pointer"
              >
                Prev
              </button>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1.5 rounded-md border border-[#252830] bg-[#15171B] text-[#EDEDEF] tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-[#9296A1]" />
                {weekStartIso}
              </span>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                className="px-3 py-1.5 rounded-md border border-[#252830] bg-[#15171B] text-xs font-medium text-[#EDEDEF] cursor-pointer"
              >
                Next
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Target day"
                value={newDay}
                onChange={(e) => setNewDay(e.target.value as DayOfWeek)}
                className="rounded-md border border-[#252830] bg-[#1C1F26] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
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
                className="rounded-md border border-[#252830] bg-[#1C1F26] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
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
                className="rounded-md border border-[#252830] bg-[#1C1F26] px-3 py-1.5 text-xs text-[#EDEDEF] w-40"
              />
              <button
                type="button"
                onClick={handleAddEntry}
                className="inline-flex items-center gap-1 rounded-md bg-[#F59E0B] text-[#0B0C0E] px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-3">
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
                  className="rounded-lg border border-[#252830] bg-[#15171B] p-3 min-h-[180px] flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between border-b border-[#252830] pb-1.5">
                    <span className="text-xs font-mono font-medium text-[#9296A1] uppercase">
                      {d.label.slice(0, 3)}
                    </span>
                    <span className="text-[10px] font-mono text-[#5A5E6B] tabular-nums">
                      {dayItems.length}
                    </span>
                  </div>

                  {dayItems.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-[11px] text-[#5A5E6B] rounded bg-[#1C1F26] p-2 text-center">
                      Drop here
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {dayItems.map((item) => (
                        <div
                          key={item.id}
                          draggable
                          onDragStart={() => setDraggedId(item.id)}
                          className={`rounded-md p-2.5 text-xs space-y-2 cursor-grab active:cursor-grabbing bg-[#1C1F26] ${
                            item.completed ? "opacity-65" : ""
                          }`}
                        >
                          <div className="flex items-start gap-1.5">
                            <GripVertical className="h-3.5 w-3.5 text-[#5A5E6B] shrink-0 mt-0.5 no-print" />
                            {item.kind === "workout" ? (
                              <Dumbbell className="h-3.5 w-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                            ) : item.kind === "meal" ? (
                              <Utensils className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
                            ) : (
                              <Moon className="h-3.5 w-3.5 text-[#9296A1] shrink-0 mt-0.5" />
                            )}
                            <span
                              className={`font-medium leading-tight text-[#EDEDEF] ${
                                item.completed ? "line-through" : ""
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>

                          <div className="no-print flex items-center justify-between gap-1 pt-1.5 border-t border-[#252830]">
                            <button
                              type="button"
                              onClick={() => toggleCompleted(item.id)}
                              className="inline-flex items-center gap-1 text-[11px] text-[#9296A1] hover:text-[#EDEDEF] cursor-pointer"
                            >
                              {item.completed ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
                                  Done
                                </>
                              ) : (
                                <>
                                  <Circle className="h-3.5 w-3.5 text-[#5A5E6B]" />
                                  Done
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
                                className="rounded border border-[#252830] bg-[#15171B] px-1 py-0.5 text-[10px] text-[#9296A1]"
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
                                className="text-[#5A5E6B] hover:text-[#EF4444] cursor-pointer"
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
      )}

      {/* TAB 3: LOGS & RECOVERY */}
      {activeTab === "logs" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Body Weight Log */}
            <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#252830] pb-3">
                <h2 className="text-sm font-semibold text-[#EDEDEF] flex items-center gap-2">
                  <Scale className="h-4 w-4 text-[#9296A1]" />
                  Body Weight Log
                </h2>
                <span className="text-xs font-mono text-[#9296A1] tabular-nums">
                  {weightLogs.length} entries
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                <label className="space-y-1 text-[11px] text-[#9296A1]">
                  <span>Date</span>
                  <input
                    type="date"
                    aria-label="Weight date"
                    value={weightDate}
                    onChange={(e) => setWeightDate(e.target.value)}
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 text-xs font-mono text-[#EDEDEF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#9296A1]">
                  <span>Weight (kg)</span>
                  <input
                    type="number"
                    step="0.1"
                    min={20}
                    max={300}
                    aria-label="Weight kg"
                    value={weightVal}
                    onChange={(e) => setWeightVal(e.target.value)}
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2.5 py-1.5 text-xs font-mono text-[#EDEDEF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#9296A1]">
                  <span>Note</span>
                  <input
                    type="text"
                    value={weightNote}
                    onChange={(e) => setWeightNote(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleAddWeight}
                  className="rounded-md bg-[#F59E0B] text-[#0B0C0E] px-3 py-1.5 text-xs font-semibold cursor-pointer h-[32px]"
                >
                  Log
                </button>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {weightLogs.length === 0 ? (
                  <p className="text-xs text-[#5A5E6B]">
                    No weight logs yet.
                  </p>
                ) : (
                  weightLogs.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-md bg-[#1C1F26] px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-[#9296A1] tabular-nums">
                        {w.date}
                      </span>
                      <span className="font-mono font-medium text-[#EDEDEF] tabular-nums">
                        {w.weightKg} kg
                      </span>
                      <span className="text-[#9296A1] truncate max-w-[100px]">
                        {w.note || "—"}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteWeightLog(w.id)}
                        aria-label={`Delete weight log ${w.date}`}
                        className="p-1 text-[#5A5E6B] hover:text-[#EF4444] cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Lift Log */}
            <section className="rounded-lg border border-[#252830] bg-[#15171B] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#252830] pb-3">
                <h2 className="text-sm font-semibold text-[#EDEDEF] flex items-center gap-2">
                  <Dumbbell className="h-4 w-4 text-[#9296A1]" />
                  Lift Performance Log
                </h2>
                <span className="text-xs font-mono text-[#9296A1] tabular-nums">
                  {liftLogs.length} entries
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                <label className="space-y-1 text-[11px] text-[#9296A1] col-span-2 sm:col-span-2">
                  <span>Date</span>
                  <input
                    type="date"
                    aria-label="Lift date"
                    value={liftDate}
                    onChange={(e) => setLiftDate(e.target.value)}
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 text-xs font-mono text-[#EDEDEF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#9296A1] col-span-2 sm:col-span-4">
                  <span>Exercise</span>
                  <input
                    type="text"
                    aria-label="Exercise name"
                    value={liftExercise}
                    onChange={(e) => setLiftExercise(e.target.value)}
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2.5 py-1.5 text-xs text-[#EDEDEF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#9296A1] col-span-1">
                  <span>kg</span>
                  <input
                    type="number"
                    min={0}
                    step="2.5"
                    aria-label="Lift weight kg"
                    value={liftWeight}
                    onChange={(e) => setLiftWeight(e.target.value)}
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 text-xs font-mono text-[#EDEDEF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#9296A1] col-span-1">
                  <span>Sets</span>
                  <input
                    type="number"
                    min={1}
                    aria-label="Lift sets"
                    value={liftSets}
                    onChange={(e) => setLiftSets(e.target.value)}
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 text-xs font-mono text-[#EDEDEF]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#9296A1] col-span-1">
                  <span>Reps</span>
                  <input
                    type="number"
                    min={1}
                    aria-label="Lift reps"
                    value={liftReps}
                    onChange={(e) => setLiftReps(e.target.value)}
                    className="w-full rounded-md border border-[#252830] bg-[#1C1F26] px-2 py-1.5 text-xs font-mono text-[#EDEDEF]"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleAddLift}
                  className="col-span-1 sm:col-span-3 rounded-md bg-[#F59E0B] text-[#0B0C0E] px-3 py-1.5 text-xs font-semibold cursor-pointer h-[32px]"
                >
                  Log Lift
                </button>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {liftLogs.length === 0 ? (
                  <p className="text-xs text-[#5A5E6B]">
                    No lift logs yet.
                  </p>
                ) : (
                  liftLogs.map((l) => {
                    const est1RM = estimateOneRepMax(l.weightKg, l.reps);
                    return (
                      <div
                        key={l.id}
                        className="flex items-center justify-between rounded-md bg-[#1C1F26] px-3 py-2 text-xs gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-[#EDEDEF] block truncate">
                            {l.exerciseName}
                          </span>
                          <span className="block font-mono text-[10px] text-[#5A5E6B]">
                            {l.date}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right font-mono tabular-nums">
                            <span className="text-[#EDEDEF]">
                              {l.weightKg} kg × {l.sets}×{l.reps}
                            </span>
                            <span className="block text-[10px] text-[#9296A1]">
                              1RM: {est1RM} kg
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteLiftLog(l.id)}
                            aria-label={`Delete lift log ${l.exerciseName} ${l.date}`}
                            className="p-1 text-[#5A5E6B] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          <RecoveryAndBodyPanel
            userScope={userScope}
            onReadinessChange={(s) => setReadinessScore(s)}
          />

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
        </div>
      )}
    </div>
  );
}
