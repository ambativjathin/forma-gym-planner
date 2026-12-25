import type { EquipmentType, MuscleGroup } from "@/types/fitness";

export const GYM_SCHEMA_VERSION = 2;

export const EQUIPMENT_CATEGORIES = [
  "free_weights",
  "benches_racks",
  "selectorized_machines",
  "plate_loaded_machines",
  "cables_attachments",
  "cardio",
  "bodyweight_calisthenics",
  "bands_small_gear",
  "functional_strongman",
  "mobility_recovery",
] as const;

export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];

export const EQUIPMENT_CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  free_weights: "Free Weights",
  benches_racks: "Benches & Racks",
  selectorized_machines: "Selectorized Machines",
  plate_loaded_machines: "Plate-Loaded Machines",
  cables_attachments: "Cables & Attachments",
  cardio: "Cardio",
  bodyweight_calisthenics: "Bodyweight & Calisthenics",
  bands_small_gear: "Bands & Small Gear",
  functional_strongman: "Functional & Strongman",
  mobility_recovery: "Mobility & Recovery",
};

export const MOVEMENT_TAGS = [
  "push",
  "pull",
  "squat",
  "hinge",
  "carry",
  "core",
  "rotation",
  "isolation",
  "mobility",
  "cardio",
  "conditioning",
] as const;

export type MovementTag = (typeof MOVEMENT_TAGS)[number];

export const ALLOWED_MUSCLES: MuscleGroup[] = [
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

export type WeightUnit = "kg" | "lb";

export type GymPresetId =
  | "full_commercial"
  | "basic_gym"
  | "home_dumbbells"
  | "home_bodyweight"
  | "calisthenics_park"
  | "hotel_gym";

export interface EquipmentCatalogItem {
  id: string;
  name: string;
  category: EquipmentCategory;
  aliases: string[];
  movementTags: MovementTag[];
  mainMuscles: MuscleGroup[];
  datasetEquipmentGroups: string[];
  datasetEquipmentRaw: string[];
  source: string;
  licence: string;
}

export interface EquipmentCatalogFile {
  schemaVersion: number;
  generatedAt: string;
  totalItems: number;
  sources: {
    name: string;
    licence: string;
    url: string;
    count: number;
  }[];
  countsByCategory: Record<string, number>;
  items: EquipmentCatalogItem[];
}

export interface CustomEquipmentItem {
  id: string;
  name: string; // sanitized, max 60 chars
  category: EquipmentCategory;
  notes?: string; // sanitized, max 200 chars
  minWeight?: number;
  maxWeight?: number;
  increment?: number;
  /** Movement tags only take effect for exercise matching once confirmed === true */
  movementTags: MovementTag[];
  mainMuscles: MuscleGroup[];
  movementConfirmed: boolean;
  aiSuggested?: boolean;
  createdAt: string;
}

export interface GymConstraints {
  weightUnit: WeightUnit;
  barbellWeight: number; // e.g., 20 or 15 kg, or 45 or 35 lb
  dumbbellMin: number;
  dumbbellMax: number;
  dumbbellIncrement: number;
  availablePlates: number[]; // per side, in gym's weightUnit
}

export interface GymProfile {
  id: string;
  name: string; // sanitized, max 60 chars
  presetId: GymPresetId | "custom";
  selectedEquipmentIds: string[];
  customEquipment: CustomEquipmentItem[];
  constraints: GymConstraints;
  legacyEquipmentFallback: EquipmentType;
  schemaVersion: number;
  updatedAt: string;
}

export interface GymStore {
  schemaVersion: number;
  activeGymId: string | null;
  gyms: GymProfile[];
  skipWarmUpByDefault?: boolean;
  updatedAt: string;
}

export interface CustomExerciseItem {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  customEquipmentId: string;
  equipmentName: string;
  createdAt: string;
}

export const DEFAULT_KG_CONSTRAINTS: GymConstraints = {
  weightUnit: "kg",
  barbellWeight: 20,
  dumbbellMin: 2,
  dumbbellMax: 40,
  dumbbellIncrement: 2,
  availablePlates: [1.25, 2.5, 5, 10, 15, 20, 25],
};

export const DEFAULT_LB_CONSTRAINTS: GymConstraints = {
  weightUnit: "lb",
  barbellWeight: 45,
  dumbbellMin: 5,
  dumbbellMax: 90,
  dumbbellIncrement: 5,
  availablePlates: [2.5, 5, 10, 25, 35, 45],
};

export const KG_TO_LB = 2.2046226218;

/** Strip ASCII/C0/DEL control characters and trim to maxLen. Never allows raw HTML control payloads. */
export function sanitizeEquipmentText(raw: string, maxLen: number): string {
  const withoutControls = raw
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return withoutControls.slice(0, maxLen);
}

/** Strict delimiter-safe sanitizer for putting untrusted equipment names into LLM context blocks. */
export function sanitizeForUntrustedDataBlock(raw: string, maxLen = 60): string {
  return sanitizeEquipmentText(raw, maxLen)
    .replace(/[<>\[\]`{}"]/g, "")
    .trim();
}

export function convertWeightFromKg(weightKg: number, unit: WeightUnit): number {
  if (unit === "lb") return Math.round(weightKg * KG_TO_LB * 10) / 10;
  return Math.round(weightKg * 10) / 10;
}

export function convertWeightToKg(weight: number, unit: WeightUnit): number {
  if (unit === "lb") return Math.round((weight / KG_TO_LB) * 10) / 10;
  return Math.round(weight * 10) / 10;
}

export function formatGymWeight(weightKg: number, unit: WeightUnit): string {
  const val = convertWeightFromKg(weightKg, unit);
  const clean = Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, "");
  return `${clean} ${unit}`;
}

export function roundToIncrement(value: number, increment: number): number {
  const step = increment > 0 ? increment : 2.5;
  return Math.round(value / step) * step;
}

export function getSmallestPlateStep(plates: number[]): number {
  if (!plates.length) return 2.5;
  const positive = plates.filter((p) => p > 0);
  if (!positive.length) return 2.5;
  const smallest = Math.min(...positive);
  return smallest * 2; // pair of plates (one per side)
}

export function shouldMergeIncomingGymStore(
  localStore: GymStore | null | undefined,
  incomingStore: GymStore | null | undefined
): boolean {
  if (!incomingStore) return false;
  if (!localStore) return true;
  const localVer = localStore.schemaVersion ?? 1;
  const incomingVer = incomingStore.schemaVersion ?? 1;
  // Never allow an older schemaVersion client payload to overwrite a newer local store.
  if (incomingVer < localVer) return false;
  if (incomingVer > localVer) return true;
  return new Date(incomingStore.updatedAt).getTime() >= new Date(localStore.updatedAt).getTime();
}
