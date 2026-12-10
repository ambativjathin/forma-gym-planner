import type {
  DailyMealPlan,
  LiftLog,
  PlannerEntry,
  SplitId,
  UserProfile,
  WeeklyMealPlan,
  WeeklySchedule,
  WeightLog,
  WorkoutSession,
} from "@/types/fitness";
import { defaultStorageAdapter, type StorageAdapter } from "./adapter";

const KEYS = {
  PROFILE: "profile",
  SESSIONS: "sessions",
  SCHEDULES: "schedules",
  SELECTED_SPLIT: "selected_split",
  PLANNER: "planner_entries",
  WEIGHT_LOGS: "weight_logs",
  LIFT_LOGS: "lift_logs",
  MEAL_PLAN: "meal_plan",
  WEEKLY_MEAL_PLAN: "weekly_meal_plan",
  WORKOUT_HISTORY: "workout_history",
} as const;

export interface WorkoutHistoryRecord {
  id: string;
  date: string;
  sessionId: string;
  sessionName: string;
  durationMinutes: number;
}

export class FitnessRepository {
  constructor(private readonly adapter: StorageAdapter = defaultStorageAdapter) {}

  getProfile(userScope: string): UserProfile | null {
    return this.adapter.getItem<UserProfile>(userScope, KEYS.PROFILE);
  }

  saveProfile(userScope: string, profile: UserProfile): void {
    this.adapter.setItem(userScope, KEYS.PROFILE, {
      ...profile,
      updatedAt: new Date().toISOString(),
    });
  }

  getSessions(userScope: string): WorkoutSession[] {
    return this.adapter.getItem<WorkoutSession[]>(userScope, KEYS.SESSIONS) ?? [];
  }

  saveSessions(userScope: string, sessions: WorkoutSession[]): void {
    this.adapter.setItem(userScope, KEYS.SESSIONS, sessions);
  }

  getSchedules(userScope: string): WeeklySchedule[] {
    return this.adapter.getItem<WeeklySchedule[]>(userScope, KEYS.SCHEDULES) ?? [];
  }

  saveSchedules(userScope: string, schedules: WeeklySchedule[]): void {
    this.adapter.setItem(userScope, KEYS.SCHEDULES, schedules);
  }

  getSelectedSplit(userScope: string): SplitId | null {
    return this.adapter.getItem<SplitId>(userScope, KEYS.SELECTED_SPLIT);
  }

  saveSelectedSplit(userScope: string, splitId: SplitId): void {
    this.adapter.setItem(userScope, KEYS.SELECTED_SPLIT, splitId);
  }

  getPlannerEntries(userScope: string): PlannerEntry[] {
    return this.adapter.getItem<PlannerEntry[]>(userScope, KEYS.PLANNER) ?? [];
  }

  savePlannerEntries(userScope: string, entries: PlannerEntry[]): void {
    this.adapter.setItem(userScope, KEYS.PLANNER, entries);
  }

  getWeightLogs(userScope: string): WeightLog[] {
    return this.adapter.getItem<WeightLog[]>(userScope, KEYS.WEIGHT_LOGS) ?? [];
  }

  saveWeightLogs(userScope: string, logs: WeightLog[]): void {
    this.adapter.setItem(userScope, KEYS.WEIGHT_LOGS, logs);
  }

  getLiftLogs(userScope: string): LiftLog[] {
    return this.adapter.getItem<LiftLog[]>(userScope, KEYS.LIFT_LOGS) ?? [];
  }

  saveLiftLogs(userScope: string, logs: LiftLog[]): void {
    this.adapter.setItem(userScope, KEYS.LIFT_LOGS, logs);
  }

  getMealPlan(userScope: string): DailyMealPlan | null {
    return this.adapter.getItem<DailyMealPlan>(userScope, KEYS.MEAL_PLAN);
  }

  saveMealPlan(userScope: string, plan: DailyMealPlan): void {
    this.adapter.setItem(userScope, KEYS.MEAL_PLAN, plan);
  }

  getWeeklyMealPlan(userScope: string): WeeklyMealPlan | null {
    return this.adapter.getItem<WeeklyMealPlan>(
      userScope,
      KEYS.WEEKLY_MEAL_PLAN
    );
  }

  saveWeeklyMealPlan(userScope: string, plan: WeeklyMealPlan): void {
    this.adapter.setItem(userScope, KEYS.WEEKLY_MEAL_PLAN, plan);
  }

  getWorkoutHistory(userScope: string): WorkoutHistoryRecord[] {
    return (
      this.adapter.getItem<WorkoutHistoryRecord[]>(
        userScope,
        KEYS.WORKOUT_HISTORY
      ) ?? []
    );
  }

  saveWorkoutHistory(userScope: string, history: WorkoutHistoryRecord[]): void {
    this.adapter.setItem(userScope, KEYS.WORKOUT_HISTORY, history);
  }

  clearAll(userScope: string): void {
    this.adapter.clearScope(userScope);
  }
}

export const fitnessRepo = new FitnessRepository();
