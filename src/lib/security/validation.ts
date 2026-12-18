import { z } from "zod";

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

export const syncPayloadSchema = z
  .object({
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
