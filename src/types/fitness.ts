export type SexOption = "male" | "female" | "other";

export type ActivityLevel =
  | "sedentary"
  | "lightly_active"
  | "moderately_active"
  | "very_active"
  | "extra_active";

export type FitnessGoal =
  | "fat_loss"
  | "muscle_gain"
  | "strength"
  | "general_fitness";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";

export type EquipmentType = "full_gym" | "dumbbells_only" | "bodyweight";

export type MuscleGroup =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "core"
  | "glutes"
  | "quads"
  | "hamstrings"
  | "calves";

export type DayOfWeek =
  | "mon"
  | "tue"
  | "wed"
  | "thu"
  | "fri"
  | "sat"
  | "sun";

export type DietType =
  | "vegetarian"
  | "non_vegetarian"
  | "eggetarian"
  | "vegan"
  | "jain";

export type BudgetTier = "budget" | "moderate" | "flexible";

export type CuisineOption =
  | "north_indian"
  | "south_indian"
  | "gujarati_west_indian"
  | "east_indian"
  | "mediterranean"
  | "east_asian"
  | "continental"
  | "quick_home_style";

export interface UserProfile {
  id: string;
  name?: string;
  email?: string;
  age: number;
  sex: SexOption;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  isPregnantOrNursing: boolean;
  goal: FitnessGoal;
  experience: ExperienceLevel;
  equipment: EquipmentType;
  trainingDaysPerWeek: number;
  preferredDays: DayOfWeek[];
  minutesPerSession: number;
  priorityMuscles: MuscleGroup[];
  injuries: string[];
  medicalConditions: string[];
  dietType: DietType;
  allergies: string[];
  dislikedFoods: string[];
  cuisines: CuisineOption[];
  budget: BudgetTier;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export type SplitId =
  | "full_body"
  | "upper_lower"
  | "push_pull_legs"
  | "upper_lower_ppl"
  | "ppl_twice";

export interface SplitComparisonItem {
  id: SplitId;
  name: string;
  daysPerWeek: number;
  recommended: boolean;
  suitable: boolean;
  reason: string;
  pros: string[];
  cons: string[];
  weeklySetsPerMuscle: Record<MuscleGroup, number>;
  frequencyPerMuscle: string;
  citations: string[];
}

export interface ExerciseItem {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentType[];
  equipmentRaw?: string;
  customEquipmentId?: string;
  matchedByMovement?: boolean;
  sets: number;
  reps: string;
  restSeconds: number;
  weightKg?: number;
  formCues: string[];
  commonMistakes: string[];
  contraindicatedInjuries: string[];
  source: string;
  videoId?: string;
  videoTitle?: string;
  videoChannel?: string;
}

export interface WorkoutSession {
  id: string;
  name: string;
  dayLabel?: string;
  focusMuscles: MuscleGroup[];
  warmUp: string[];
  exercises: ExerciseItem[];
  coolDown: string[];
  progressiveOverloadNote: string;
  estimatedMinutes: number;
  isCustom: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklySchedule {
  id: string;
  name: string;
  splitId: SplitId;
  trainingDaysPerWeek: number;
  days: Record<DayOfWeek, { type: "workout" | "rest" | "recovery"; sessionId?: string }>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleWarning {
  id: string;
  severity: "info" | "warning";
  title: string;
  message: string;
}

export interface PlannerEntry {
  id: string;
  weekStartIso: string; // YYYY-MM-DD (Monday)
  day: DayOfWeek;
  kind: "workout" | "meal" | "rest";
  title: string;
  referenceId?: string;
  completed: boolean;
  rescheduledFrom?: DayOfWeek;
}

export interface WeightLog {
  id: string;
  date: string;
  weightKg: number;
  note?: string;
}

export interface LiftLog {
  id: string;
  date: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  sets: number;
}

export interface NutritionItem {
  name: string;
  serving: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: string;
  sourceDetail?: string;
  dataFlag?: "verified" | "missing" | "conflicting";
}

export interface MealOption {
  id: string;
  slot: "breakfast" | "lunch" | "snack" | "dinner";
  name: string;
  cuisine: CuisineOption;
  dietTags: DietType[];
  allergens: string[];
  ingredients: string[];
  budget: BudgetTier;
  nutrition: NutritionItem;
}

export interface DailyMealPlan {
  id: string;
  date: string;
  meals: Record<"breakfast" | "lunch" | "snack" | "dinner", MealOption>;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
}

export interface WeeklyMealPlan {
  id: string;
  weekNumber: number;
  days: Record<DayOfWeek, DailyMealPlan>;
  updatedAt: string;
}

export type MealSlot = "breakfast" | "lunch" | "snack" | "dinner";

export type NutrientKey =
  | "calories"
  | "proteinG"
  | "carbsG"
  | "fatG"
  | "fibreG"
  | "sugarG"
  | "sodiumMg"
  | "ironMg"
  | "calciumMg"
  | "vitaminAMcg"
  | "vitaminCMg"
  | "vitaminDMcg"
  | "vitaminB12Mcg"
  | "folateMcg"
  | "potassiumMg"
  | "magnesiumMg"
  | "zincMg";

export type NutrientValues = Record<NutrientKey, number | null>;

export type NutritionSourceName =
  | "Anuvaad INDB"
  | "USDA FoodData Central"
  | "Open Food Facts"
  | "Forma Standard Recipe"
  | "User Custom"
  | "Manual"
  | "IFCT 2017 (ICMR-NIN)";

export type NutritionConfidence =
  | "measured"
  | "computed from recipe"
  | "estimated";

export interface FoodPortionOption {
  label: string;
  grams: number;
  source: string;
}

export interface FoodRecipeIngredient {
  name: string;
  grams: number;
  source?: string;
}

export interface FoodRecipeInfo {
  yieldGrams: number;
  oilAndWaterNote: string;
  ingredients: FoodRecipeIngredient[];
}

export interface FoodDatabaseMatch {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  source: NutritionSourceName;
  sourceId?: string;
  licence?: string;
  importDate?: string;
  confidence?: NutritionConfidence;
  sourceDetail?: string;
  unitBasis?: "100g" | "100ml";
  per100g: NutrientValues;
  defaultServingGrams: number;
  householdUnit?: string;
  portions?: FoodPortionOption[];
  aliases?: string[];
  dietTags?: DietType[];
  allergens?: string[];
  isIndianDish?: boolean;
  isDish?: boolean;
  recipe?: FoodRecipeInfo;
  checkValues?: boolean;
  warnings?: string[];
  suggestForDatabase?: boolean;
}

export interface MealComboItem {
  foodId: string;
  name: string;
  grams: number;
  portionLabel?: string;
}

export interface MealCombo {
  id: string;
  name: string;
  description?: string;
  items: MealComboItem[];
  isCustom?: boolean;
}

export interface FoodLogItem {
  id: string;
  name: string;
  matchedFood: FoodDatabaseMatch;
  portionGrams: number;
  householdLabel?: string;
  confidence?: number;
  nutrients: NutrientValues;
  missingNutrients: NutrientKey[];
  isEstimated: boolean;
  dietConflicts: string[];
  allergyConflicts: string[];
}

export interface FoodLogEntry {
  id: string;
  date: string; // YYYY-MM-DD local date
  meal: MealSlot;
  loggedAt: string;
  inputMethod: "photo" | "barcode" | "search" | "manual";
  items: FoodLogItem[];
  totals: NutrientValues;
  missingNutrients: NutrientKey[];
  hasEstimatedItems: boolean;
  photoDataUrl?: string;
  note?: string;
}

export interface TrackerPreferences {
  hideCalories: boolean;
  keepScannedPhotos: boolean;
}

export interface LiveSetLog {
  setNumber: number;
  weightKg: number;
  reps: number;
  completedAt: string;
}

export interface WarmUpItemState {
  drillId: string;
  name: string;
  status: "pending" | "done" | "skipped";
  completedAt?: string;
}

export interface LiveWorkoutState {
  sessionId: string;
  sessionName: string;
  startedAt: string;
  currentExerciseIndex: number;
  exercises: ExerciseItem[];
  completedSets: Record<string, LiveSetLog[]>;
  skippedExerciseIds: string[];
  unavailableEquipmentIds?: string[];
  warmUpItems?: WarmUpItemState[];
  warmUpSkippedAll?: boolean;
  updatedAt: string;
}

export interface DailyCheckIn {
  date: string; // YYYY-MM-DD
  sleepHours: number;
  soreness: number; // 1 (none) - 5 (very sore)
  energy: number; // 1 (low) - 5 (high)
  waterLiters: number;
  readinessScore: number;
  updatedAt: string;
}

export interface BodyMeasurement {
  id: string;
  date: string;
  waistCm?: number;
  chestCm?: number;
  hipsCm?: number;
  armsCm?: number;
  thighsCm?: number;
}

export interface ProgressPhotoRecord {
  id: string;
  date: string;
  label: string;
  dataUrl: string;
}
