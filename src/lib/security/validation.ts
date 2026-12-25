import { z } from "zod";
import {
  ALLOWED_MUSCLES,
  EQUIPMENT_CATEGORIES,
  MOVEMENT_TAGS,
} from "@/lib/equipment/types";

export const MAX_COACH_CONTEXT_BYTES = 4096;
export const MAX_SYNC_PAYLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_FOOD_SCAN_BASE64_BYTES = 4 * 1024 * 1024; // 4 MB

export const coachRequestSchema = z.object({
  message: z.string().trim().min(1, "Message is required.").max(600),
  context: z
    .record(z.string(), z.unknown())
    .optional()
    .default({})
    .refine(
      (ctx) => Buffer.byteLength(JSON.stringify(ctx), "utf8") <= MAX_COACH_CONTEXT_BYTES,
      `Context payload exceeds ${MAX_COACH_CONTEXT_BYTES} bytes.`
    ),
});

export const foodScanRequestSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  imageBase64: z.string().trim().min(1, "Image is required."),
});

export const gymConstraintsSchema = z.object({
  weightUnit: z.enum(["kg", "lb"]),
  barbellWeight: z.number().min(0).max(100),
  dumbbellMin: z.number().min(0).max(200),
  dumbbellMax: z.number().min(0).max(500),
  dumbbellIncrement: z.number().positive().max(50),
  availablePlates: z.array(z.number().positive().max(100)).max(24),
});

export const customEquipmentSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(60),
  category: z.enum(EQUIPMENT_CATEGORIES),
  notes: z.string().max(200).optional(),
  minWeight: z.number().min(0).max(1000).optional(),
  maxWeight: z.number().min(0).max(2000).optional(),
  increment: z.number().positive().max(100).optional(),
  movementTags: z.array(z.enum(MOVEMENT_TAGS)).max(6),
  mainMuscles: z
    .array(z.enum(ALLOWED_MUSCLES as [string, ...string[]]))
    .max(6),
  movementConfirmed: z.boolean(),
  aiSuggested: z.boolean().optional(),
  createdAt: z.string().max(64),
});

export const gymProfileSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(1).max(60),
  presetId: z.string().min(1).max(64),
  selectedEquipmentIds: z.array(z.string().max(80)).max(300),
  customEquipment: z.array(customEquipmentSchema).max(100),
  constraints: gymConstraintsSchema,
  legacyEquipmentFallback: z.enum(["full_gym", "dumbbells_only", "bodyweight"]),
  schemaVersion: z.number().int().min(1).max(100),
  updatedAt: z.string().max(64),
});

export const gymStoreSchema = z.object({
  schemaVersion: z.number().int().min(1).max(100),
  activeGymId: z.string().max(80).nullable(),
  gyms: z.array(gymProfileSchema).max(20),
  skipWarmUpByDefault: z.boolean().optional(),
  updatedAt: z.string().max(64),
});

export const equipmentSuggestRequestSchema = z.object({
  name: z.string().trim().min(2, "Equipment name must be at least 2 characters.").max(60),
  notes: z.string().max(200).optional().default(""),
});

export const equipmentSuggestResponseSchema = z.object({
  category: z.enum(EQUIPMENT_CATEGORIES).nullable(),
  movementTags: z.array(z.enum(MOVEMENT_TAGS)).max(5),
  mainMuscles: z
    .array(z.enum(ALLOWED_MUSCLES as [string, ...string[]]))
    .max(5),
  suggested: z.literal(true),
});

export const syncPayloadSchema = z
  .object({
    schemaVersion: z.number().int().min(1).max(100).optional(),
    profile: z.record(z.string(), z.unknown()).nullable().optional(),
    sessions: z.array(z.unknown()).max(100).optional(),
    schedules: z.array(z.unknown()).max(50).optional(),
    selectedSplit: z.string().max(64).nullable().optional(),
    plannerEntries: z.array(z.unknown()).max(1000).optional(),
    weightLogs: z.array(z.unknown()).max(2000).optional(),
    liftLogs: z.array(z.unknown()).max(5000).optional(),
    mealPlan: z.record(z.string(), z.unknown()).nullable().optional(),
    weeklyMealPlan: z.record(z.string(), z.unknown()).nullable().optional(),
    workoutHistory: z.array(z.unknown()).max(5000).optional(),
    foodLogs: z.array(z.unknown()).max(10000).optional(),
    favoriteFoods: z.array(z.unknown()).max(500).optional(),
    recentFoods: z.array(z.unknown()).max(100).optional(),
    customFoods: z.array(z.unknown()).max(500).optional(),
    mealCombos: z.array(z.unknown()).max(200).optional(),
    trackerPrefs: z.record(z.string(), z.unknown()).optional(),
    checkIns: z.array(z.unknown()).max(2000).optional(),
    measurements: z.array(z.unknown()).max(2000).optional(),
    progressPhotos: z.array(z.unknown()).max(200).optional(),
    gymStore: gymStoreSchema.optional(),
    customExercises: z.array(z.unknown()).max(200).optional(),
    updatedAt: z.string().max(64).optional(),
  })
  .strict();

export const nutritionQuerySchema = z.object({
  q: z.string().trim().min(1, "Missing q query parameter").max(120),
});

export const barcodeQuerySchema = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/[^0-9A-Za-z]/g, "").trim())
    .refine(
      (v) => v.length >= 4 && v.length <= 32,
      "Please enter a valid barcode (4–32 characters)."
    ),
});

export const videoQuerySchema = z.object({
  exercise: z
    .string()
    .trim()
    .min(1, "Missing exercise query parameter")
    .max(120),
});
