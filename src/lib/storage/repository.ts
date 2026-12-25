import type {
  BodyMeasurement,
  DailyCheckIn,
  DailyMealPlan,
  FoodDatabaseMatch,
  FoodLogEntry,
  LiftLog,
  LiveWorkoutState,
  MealCombo,
  PlannerEntry,
  ProgressPhotoRecord,
  SplitId,
  TrackerPreferences,
  UserProfile,
  WeeklyMealPlan,
  WeeklySchedule,
  WeightLog,
  WorkoutSession,
} from "@/types/fitness";
import { defaultStorageAdapter, type StorageAdapter } from "./adapter";
import { migrateFoodLogEntry } from "@/lib/nutrition/foodLogMigration";
import {
  GYM_SCHEMA_VERSION,
  shouldMergeIncomingGymStore,
  type CustomExerciseItem,
  type GymProfile,
  type GymStore,
} from "@/lib/equipment/types";
import { migrateLegacyProfileToGymStore } from "@/lib/equipment/presets";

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
  FOOD_LOGS: "food_logs",
  FAVORITE_FOODS: "favorite_foods",
  RECENT_FOODS: "recent_foods",
  CUSTOM_FOODS: "custom_foods",
  MEAL_COMBOS: "meal_combos",
  TRACKER_PREFS: "tracker_prefs",
  LIVE_WORKOUT: "live_workout_state",
  CHECK_INS: "daily_check_ins",
  MEASUREMENTS: "body_measurements",
  PROGRESS_PHOTOS: "progress_photos",
  GYM_STORE: "gym_store",
  CUSTOM_EXERCISES: "custom_exercises",
} as const;

export interface WorkoutHistoryRecord {
  id: string;
  date: string;
  sessionId: string;
  sessionName: string;
  durationMinutes: number;
  warmUpCompletedCount?: number;
  warmUpTotalCount?: number;
  warmUpSkippedAll?: boolean;
}

export interface AccountBundle {
  profile: UserProfile | null;
  sessions: WorkoutSession[];
  schedules: WeeklySchedule[];
  selectedSplit: SplitId | null;
  plannerEntries: PlannerEntry[];
  weightLogs: WeightLog[];
  liftLogs: LiftLog[];
  mealPlan: DailyMealPlan | null;
  weeklyMealPlan: WeeklyMealPlan | null;
  workoutHistory: WorkoutHistoryRecord[];
  foodLogs?: FoodLogEntry[];
  favoriteFoods?: FoodDatabaseMatch[];
  recentFoods?: FoodDatabaseMatch[];
  customFoods?: FoodDatabaseMatch[];
  mealCombos?: MealCombo[];
  trackerPrefs?: TrackerPreferences;
  checkIns?: DailyCheckIn[];
  measurements?: BodyMeasurement[];
  progressPhotos?: ProgressPhotoRecord[];
  gymStore?: GymStore;
  customExercises?: CustomExerciseItem[];
  schemaVersion?: number;
  updatedAt: string;
}

export class FitnessRepository {
  constructor(private readonly adapter: StorageAdapter = defaultStorageAdapter) {}

  private getArrayItem<T>(userScope: string, key: string): T[] {
    const val = this.adapter.getItem<T[]>(userScope, key);
    return Array.isArray(val) ? val : [];
  }

  private notifyUpdated(userScope: string): void {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("forma-storage-updated", { detail: { userScope } })
      );
    }
  }

  getProfile(userScope: string): UserProfile | null {
    return this.adapter.getItem<UserProfile>(userScope, KEYS.PROFILE);
  }

  saveProfile(userScope: string, profile: UserProfile): void {
    this.adapter.setItem(userScope, KEYS.PROFILE, {
      ...profile,
      updatedAt: new Date().toISOString(),
    });
    this.notifyUpdated(userScope);
  }

  getSessions(userScope: string): WorkoutSession[] {
    return this.getArrayItem<WorkoutSession>(userScope, KEYS.SESSIONS);
  }

  saveSessions(userScope: string, sessions: WorkoutSession[]): void {
    this.adapter.setItem(userScope, KEYS.SESSIONS, sessions);
    this.notifyUpdated(userScope);
  }

  getSchedules(userScope: string): WeeklySchedule[] {
    return this.getArrayItem<WeeklySchedule>(userScope, KEYS.SCHEDULES);
  }

  saveSchedules(userScope: string, schedules: WeeklySchedule[]): void {
    this.adapter.setItem(userScope, KEYS.SCHEDULES, schedules);
    this.notifyUpdated(userScope);
  }

  getSelectedSplit(userScope: string): SplitId | null {
    return this.adapter.getItem<SplitId>(userScope, KEYS.SELECTED_SPLIT);
  }

  saveSelectedSplit(userScope: string, splitId: SplitId): void {
    this.adapter.setItem(userScope, KEYS.SELECTED_SPLIT, splitId);
  }

  getPlannerEntries(userScope: string): PlannerEntry[] {
    return this.getArrayItem<PlannerEntry>(userScope, KEYS.PLANNER);
  }

  savePlannerEntries(userScope: string, entries: PlannerEntry[]): void {
    this.adapter.setItem(userScope, KEYS.PLANNER, entries);
    this.notifyUpdated(userScope);
  }

  getWeightLogs(userScope: string): WeightLog[] {
    return this.getArrayItem<WeightLog>(userScope, KEYS.WEIGHT_LOGS);
  }

  saveWeightLogs(userScope: string, logs: WeightLog[]): void {
    this.adapter.setItem(userScope, KEYS.WEIGHT_LOGS, logs);
    this.notifyUpdated(userScope);
  }

  getLiftLogs(userScope: string): LiftLog[] {
    return this.getArrayItem<LiftLog>(userScope, KEYS.LIFT_LOGS);
  }

  saveLiftLogs(userScope: string, logs: LiftLog[]): void {
    this.adapter.setItem(userScope, KEYS.LIFT_LOGS, logs);
    this.notifyUpdated(userScope);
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
    this.notifyUpdated(userScope);
  }

  getWorkoutHistory(userScope: string): WorkoutHistoryRecord[] {
    return this.getArrayItem<WorkoutHistoryRecord>(
      userScope,
      KEYS.WORKOUT_HISTORY
    );
  }

  saveWorkoutHistory(userScope: string, history: WorkoutHistoryRecord[]): void {
    this.adapter.setItem(userScope, KEYS.WORKOUT_HISTORY, history);
    this.notifyUpdated(userScope);
  }

  getFoodLogs(userScope: string): FoodLogEntry[] {
    return this.getArrayItem<FoodLogEntry>(userScope, KEYS.FOOD_LOGS).map(
      (entry) => migrateFoodLogEntry(entry)
    );
  }

  saveFoodLogs(userScope: string, logs: FoodLogEntry[]): void {
    this.adapter.setItem(userScope, KEYS.FOOD_LOGS, logs);
    this.notifyUpdated(userScope);
  }

  getFavoriteFoods(userScope: string): FoodDatabaseMatch[] {
    return (
      this.adapter.getItem<FoodDatabaseMatch[]>(userScope, KEYS.FAVORITE_FOODS) ??
      []
    );
  }

  saveFavoriteFoods(userScope: string, foods: FoodDatabaseMatch[]): void {
    this.adapter.setItem(userScope, KEYS.FAVORITE_FOODS, foods);
    this.notifyUpdated(userScope);
  }

  getRecentFoods(userScope: string): FoodDatabaseMatch[] {
    return (
      this.adapter.getItem<FoodDatabaseMatch[]>(userScope, KEYS.RECENT_FOODS) ??
      []
    );
  }

  saveRecentFoods(userScope: string, foods: FoodDatabaseMatch[]): void {
    this.adapter.setItem(userScope, KEYS.RECENT_FOODS, foods.slice(0, 20));
    this.notifyUpdated(userScope);
  }

  getCustomFoods(userScope: string): FoodDatabaseMatch[] {
    return (
      this.adapter.getItem<FoodDatabaseMatch[]>(userScope, KEYS.CUSTOM_FOODS) ??
      []
    );
  }

  saveCustomFoods(userScope: string, foods: FoodDatabaseMatch[]): void {
    this.adapter.setItem(userScope, KEYS.CUSTOM_FOODS, foods);
    this.notifyUpdated(userScope);
  }

  getMealCombos(userScope: string): MealCombo[] {
    return (
      this.adapter.getItem<MealCombo[]>(userScope, KEYS.MEAL_COMBOS) ?? []
    );
  }

  saveMealCombos(userScope: string, combos: MealCombo[]): void {
    this.adapter.setItem(userScope, KEYS.MEAL_COMBOS, combos);
    this.notifyUpdated(userScope);
  }

  getTrackerPreferences(userScope: string): TrackerPreferences {
    return (
      this.adapter.getItem<TrackerPreferences>(userScope, KEYS.TRACKER_PREFS) ?? {
        hideCalories: false,
        keepScannedPhotos: false,
      }
    );
  }

  saveTrackerPreferences(userScope: string, prefs: TrackerPreferences): void {
    this.adapter.setItem(userScope, KEYS.TRACKER_PREFS, prefs);
    this.notifyUpdated(userScope);
  }

  getLiveWorkout(userScope: string): LiveWorkoutState | null {
    return this.adapter.getItem<LiveWorkoutState>(userScope, KEYS.LIVE_WORKOUT);
  }

  saveLiveWorkout(userScope: string, state: LiveWorkoutState): void {
    this.adapter.setItem(userScope, KEYS.LIVE_WORKOUT, state);
  }

  clearLiveWorkout(userScope: string): void {
    this.adapter.removeItem(userScope, KEYS.LIVE_WORKOUT);
  }

  getCheckIns(userScope: string): DailyCheckIn[] {
    return this.adapter.getItem<DailyCheckIn[]>(userScope, KEYS.CHECK_INS) ?? [];
  }

  saveCheckIns(userScope: string, items: DailyCheckIn[]): void {
    this.adapter.setItem(userScope, KEYS.CHECK_INS, items);
    this.notifyUpdated(userScope);
  }

  getMeasurements(userScope: string): BodyMeasurement[] {
    return (
      this.adapter.getItem<BodyMeasurement[]>(userScope, KEYS.MEASUREMENTS) ?? []
    );
  }

  saveMeasurements(userScope: string, items: BodyMeasurement[]): void {
    this.adapter.setItem(userScope, KEYS.MEASUREMENTS, items);
    this.notifyUpdated(userScope);
  }

  getProgressPhotos(userScope: string): ProgressPhotoRecord[] {
    return (
      this.adapter.getItem<ProgressPhotoRecord[]>(
        userScope,
        KEYS.PROGRESS_PHOTOS
      ) ?? []
    );
  }

  saveProgressPhotos(userScope: string, items: ProgressPhotoRecord[]): void {
    this.adapter.setItem(userScope, KEYS.PROGRESS_PHOTOS, items);
  }

  getGymStore(userScope: string): GymStore {
    const existing = this.adapter.getItem<GymStore>(userScope, KEYS.GYM_STORE);
    if (existing && Array.isArray(existing.gyms) && existing.gyms.length > 0) {
      return existing;
    }
    const profile = this.getProfile(userScope);
    const migrated = migrateLegacyProfileToGymStore(profile?.equipment);
    this.adapter.setItem(userScope, KEYS.GYM_STORE, migrated);
    return migrated;
  }

  getActiveGym(userScope: string): GymProfile | null {
    const store = this.getGymStore(userScope);
    return (
      store.gyms.find((g) => g.id === store.activeGymId) ??
      store.gyms[0] ??
      null
    );
  }

  saveGymStore(userScope: string, store: GymStore): void {
    this.adapter.setItem(userScope, KEYS.GYM_STORE, {
      ...store,
      schemaVersion: Math.max(store.schemaVersion ?? GYM_SCHEMA_VERSION, GYM_SCHEMA_VERSION),
      updatedAt: new Date().toISOString(),
    });
    this.notifyUpdated(userScope);
  }

  getCustomExercises(userScope: string): CustomExerciseItem[] {
    return this.getArrayItem<CustomExerciseItem>(userScope, KEYS.CUSTOM_EXERCISES);
  }

  saveCustomExercises(userScope: string, items: CustomExerciseItem[]): void {
    this.adapter.setItem(userScope, KEYS.CUSTOM_EXERCISES, items);
    this.notifyUpdated(userScope);
  }

  exportBundle(userScope: string): AccountBundle {
    return {
      schemaVersion: GYM_SCHEMA_VERSION,
      profile: this.getProfile(userScope),
      sessions: this.getSessions(userScope),
      schedules: this.getSchedules(userScope),
      selectedSplit: this.getSelectedSplit(userScope),
      plannerEntries: this.getPlannerEntries(userScope),
      weightLogs: this.getWeightLogs(userScope),
      liftLogs: this.getLiftLogs(userScope),
      mealPlan: this.getMealPlan(userScope),
      weeklyMealPlan: this.getWeeklyMealPlan(userScope),
      workoutHistory: this.getWorkoutHistory(userScope),
      foodLogs: this.getFoodLogs(userScope),
      favoriteFoods: this.getFavoriteFoods(userScope),
      recentFoods: this.getRecentFoods(userScope),
      customFoods: this.getCustomFoods(userScope),
      mealCombos: this.getMealCombos(userScope),
      trackerPrefs: this.getTrackerPreferences(userScope),
      checkIns: this.getCheckIns(userScope),
      measurements: this.getMeasurements(userScope),
      progressPhotos: this.getProgressPhotos(userScope),
      gymStore: this.getGymStore(userScope),
      customExercises: this.getCustomExercises(userScope),
      updatedAt: new Date().toISOString(),
    };
  }

  importBundle(userScope: string, bundle: Partial<AccountBundle>): void {
    if (bundle.profile) this.adapter.setItem(userScope, KEYS.PROFILE, bundle.profile);
    if (bundle.sessions) this.adapter.setItem(userScope, KEYS.SESSIONS, bundle.sessions);
    if (bundle.schedules) this.adapter.setItem(userScope, KEYS.SCHEDULES, bundle.schedules);
    if (bundle.selectedSplit) this.adapter.setItem(userScope, KEYS.SELECTED_SPLIT, bundle.selectedSplit);
    if (bundle.plannerEntries) this.adapter.setItem(userScope, KEYS.PLANNER, bundle.plannerEntries);
    if (bundle.weightLogs) this.adapter.setItem(userScope, KEYS.WEIGHT_LOGS, bundle.weightLogs);
    if (bundle.liftLogs) this.adapter.setItem(userScope, KEYS.LIFT_LOGS, bundle.liftLogs);
    if (bundle.mealPlan) this.adapter.setItem(userScope, KEYS.MEAL_PLAN, bundle.mealPlan);
    if (bundle.weeklyMealPlan) this.adapter.setItem(userScope, KEYS.WEEKLY_MEAL_PLAN, bundle.weeklyMealPlan);
    if (bundle.workoutHistory) this.adapter.setItem(userScope, KEYS.WORKOUT_HISTORY, bundle.workoutHistory);
    if (bundle.foodLogs) this.adapter.setItem(userScope, KEYS.FOOD_LOGS, bundle.foodLogs);
    if (bundle.favoriteFoods) this.adapter.setItem(userScope, KEYS.FAVORITE_FOODS, bundle.favoriteFoods);
    if (bundle.recentFoods) this.adapter.setItem(userScope, KEYS.RECENT_FOODS, bundle.recentFoods);
    if (bundle.customFoods) this.adapter.setItem(userScope, KEYS.CUSTOM_FOODS, bundle.customFoods);
    if (bundle.mealCombos) this.adapter.setItem(userScope, KEYS.MEAL_COMBOS, bundle.mealCombos);
    if (bundle.trackerPrefs) this.adapter.setItem(userScope, KEYS.TRACKER_PREFS, bundle.trackerPrefs);
    if (bundle.checkIns) this.adapter.setItem(userScope, KEYS.CHECK_INS, bundle.checkIns);
    if (bundle.measurements) this.adapter.setItem(userScope, KEYS.MEASUREMENTS, bundle.measurements);
    if (bundle.progressPhotos) this.adapter.setItem(userScope, KEYS.PROGRESS_PHOTOS, bundle.progressPhotos);
    if (bundle.customExercises) this.adapter.setItem(userScope, KEYS.CUSTOM_EXERCISES, bundle.customExercises);
    if (bundle.gymStore) {
      const localStore = this.adapter.getItem<GymStore>(userScope, KEYS.GYM_STORE);
      if (shouldMergeIncomingGymStore(localStore, bundle.gymStore)) {
        this.adapter.setItem(userScope, KEYS.GYM_STORE, bundle.gymStore);
      }
    }
  }

  clearAll(userScope: string): void {
    this.adapter.clearScope(userScope);
  }
}

export const fitnessRepo = new FitnessRepository();
