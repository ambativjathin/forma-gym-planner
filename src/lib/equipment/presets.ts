import type { EquipmentType } from "@/types/fitness";
import {
  DEFAULT_KG_CONSTRAINTS,
  GYM_SCHEMA_VERSION,
  type EquipmentCatalogItem,
  type GymPresetId,
  type GymProfile,
  type GymStore,
} from "./types";

export interface GymPresetDefinition {
  id: GymPresetId;
  label: string;
  description: string;
  legacyEquipment: EquipmentType;
  equipmentIds: string[];
}

export const GYM_PRESETS: GymPresetDefinition[] = [
  {
    id: "full_commercial",
    label: "Full commercial gym",
    description: "Free weights, racks, machines, cables, cardio & functional gear.",
    legacyEquipment: "full_gym",
    equipmentIds: [
      "dumbbells-hex",
      "barbell-olympic-20",
      "barbell-womens-15",
      "ez-curl-bar",
      "trap-bar",
      "kettlebell-cast-iron",
      "weight-plates-bumper",
      "weight-plates-iron",
      "weight-plates-fractional",
      "bench-flat",
      "bench-adjustable",
      "bench-incline-olympic",
      "bench-decline-olympic",
      "bench-flat-olympic",
      "bench-preacher-curl",
      "bench-hyperextension",
      "bench-decline-ab",
      "rack-power-cage",
      "rack-squat-stands",
      "smith-machine",
      "pull-up-bar-station",
      "dip-station",
      "captains-chair",
      "landmine-attachment",
      "sel-chest-press",
      "sel-incline-chest-press",
      "sel-pec-deck",
      "sel-rear-delt",
      "sel-shoulder-press",
      "sel-lateral-raise",
      "sel-lat-pulldown",
      "sel-seated-row",
      "sel-assisted-pullup-dip",
      "sel-bicep-curl",
      "sel-tricep-extension",
      "sel-leg-press-horizontal",
      "sel-leg-extension",
      "sel-leg-curl-seated",
      "sel-leg-curl-lying",
      "sel-hip-abduction",
      "sel-hip-adduction",
      "sel-standing-calf-raise",
      "sel-ab-crunch",
      "sel-back-extension",
      "pl-leg-press-45",
      "pl-hack-squat",
      "pl-t-bar-row",
      "pl-seated-calf-raise",
      "cable-functional-trainer",
      "cable-crossover",
      "cable-att-rope",
      "cable-att-lat-bar",
      "cable-att-v-bar",
      "cable-att-straight-bar",
      "cable-att-d-handle",
      "cardio-treadmill",
      "cardio-upright-bike",
      "cardio-spin-bike",
      "cardio-rower",
      "cardio-elliptical",
      "cardio-stair-climber",
      "cardio-air-bike",
      "cardio-jump-rope-speed",
      "bw-floor-mat",
      "bw-bodyweight-only",
      "band-pullup-assist",
      "band-mini-loop",
      "gear-ab-wheel",
      "gear-medicine-ball",
      "gear-stability-ball",
      "gear-bosu",
      "func-push-sled",
      "func-battle-ropes",
      "func-plyo-box-wood",
      "mob-foam-roller",
      "mob-dowel-pvc",
    ],
  },
  {
    id: "basic_gym",
    label: "Basic gym",
    description: "Dumbbells, barbell, rack, benches, pull-up bar, cables & core cardio.",
    legacyEquipment: "full_gym",
    equipmentIds: [
      "dumbbells-hex",
      "barbell-olympic-20",
      "ez-curl-bar",
      "weight-plates-iron",
      "bench-flat",
      "bench-adjustable",
      "rack-power-cage",
      "pull-up-bar-station",
      "dip-station",
      "sel-lat-pulldown",
      "sel-seated-row",
      "sel-leg-extension",
      "sel-leg-curl-lying",
      "cable-high-low-pulley",
      "cable-att-rope",
      "cable-att-lat-bar",
      "cardio-treadmill",
      "cardio-upright-bike",
      "bw-floor-mat",
      "bw-bodyweight-only",
      "band-pullup-assist",
      "mob-foam-roller",
    ],
  },
  {
    id: "home_dumbbells",
    label: "Home with dumbbells",
    description: "Adjustable or hex dumbbells, bench, bands, mat & floor space.",
    legacyEquipment: "dumbbells_only",
    equipmentIds: [
      "dumbbells-adjustable",
      "bench-adjustable",
      "band-pullup-assist",
      "band-mini-loop",
      "bw-floor-mat",
      "bw-bodyweight-only",
      "cardio-jump-rope-speed",
      "mob-foam-roller",
    ],
  },
  {
    id: "home_bodyweight",
    label: "Home bodyweight only",
    description: "Open floor space, mat, and optional doorway bar or light band.",
    legacyEquipment: "bodyweight",
    equipmentIds: [
      "bw-bodyweight-only",
      "bw-floor-mat",
      "bw-wall-box-anchor",
    ],
  },
  {
    id: "calisthenics_park",
    label: "Calisthenics park",
    description: "Outdoor pull-up rig, parallel bars, monkey bars, bench & floor.",
    legacyEquipment: "bodyweight",
    equipmentIds: [
      "bw-outdoor-pullup-rig",
      "bw-outdoor-p-bars",
      "bw-monkey-bars",
      "bw-park-bench",
      "bw-bodyweight-only",
      "bw-rings",
      "band-pullup-assist",
    ],
  },
  {
    id: "hotel_gym",
    label: "Hotel gym",
    description: "Light-to-medium dumbbells, adjustable bench, treadmill, bike & mat.",
    legacyEquipment: "dumbbells_only",
    equipmentIds: [
      "dumbbells-hex",
      "bench-adjustable",
      "cardio-treadmill",
      "cardio-upright-bike",
      "cardio-elliptical",
      "gear-stability-ball",
      "bw-floor-mat",
      "bw-bodyweight-only",
    ],
  },
];

export function getPresetById(id: GymPresetId): GymPresetDefinition {
  return GYM_PRESETS.find((p) => p.id === id) ?? GYM_PRESETS[0];
}

export function mapLegacyEquipmentToPresetId(legacy: EquipmentType): GymPresetId {
  switch (legacy) {
    case "dumbbells_only":
      return "home_dumbbells";
    case "bodyweight":
      return "home_bodyweight";
    case "full_gym":
    default:
      return "full_commercial";
  }
}

export function createGymFromPreset(
  presetId: GymPresetId,
  name?: string,
  overrides?: Partial<Pick<GymProfile, "constraints" | "id">>
): GymProfile {
  const preset = getPresetById(presetId);
  return {
    id: overrides?.id ?? `gym_${presetId}_${Math.random().toString(36).slice(2, 7)}`,
    name: name ?? preset.label,
    presetId,
    selectedEquipmentIds: [...preset.equipmentIds],
    customEquipment: [],
    constraints: overrides?.constraints ?? {
      ...DEFAULT_KG_CONSTRAINTS,
      dumbbellMax: presetId === "hotel_gym" ? 20 : presetId === "home_dumbbells" ? 24 : 40,
      availablePlates: [...DEFAULT_KG_CONSTRAINTS.availablePlates],
    },
    legacyEquipmentFallback: preset.legacyEquipment,
    schemaVersion: GYM_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
}

/** Migrate an old profile's equipment field (full_gym | dumbbells_only | bodyweight) without losing data. */
export function migrateLegacyProfileToGymStore(
  legacyEquipment: EquipmentType | undefined
): GymStore {
  const presetId = mapLegacyEquipmentToPresetId(legacyEquipment ?? "full_gym");
  const defaultGym = createGymFromPreset(presetId, "My Gym", { id: "gym_default_migrated" });
  return {
    schemaVersion: GYM_SCHEMA_VERSION,
    activeGymId: defaultGym.id,
    gyms: [defaultGym],
    skipWarmUpByDefault: false,
    updatedAt: new Date().toISOString(),
  };
}

/** Resolve dataset equipmentGroups and equipmentRaw strings available in a gym. */
export function resolveGymDatasetEquipment(
  gym: GymProfile | null | undefined,
  catalog: EquipmentCatalogItem[]
): {
  groups: Set<string>;
  raws: Set<string>;
  legacyType: EquipmentType;
  confirmedCustomMovementTags: Set<string>;
} {
  if (!gym) {
    return {
      groups: new Set(["Bodyweight", "Dumbbell", "Barbell", "Cable", "Machine", "Bands", "Kettlebell", "Other"]),
      raws: new Set(["body weight", "dumbbell", "barbell", "cable", "leverage machine", "smith machine"]),
      legacyType: "full_gym",
      confirmedCustomMovementTags: new Set(),
    };
  }

  const byId = new Map(catalog.map((it) => [it.id, it]));
  const groups = new Set<string>(["Bodyweight"]);
  const raws = new Set<string>(["body weight"]);

  for (const eqId of gym.selectedEquipmentIds) {
    const found = byId.get(eqId);
    if (!found) continue;
    for (const g of found.datasetEquipmentGroups) groups.add(g);
    for (const r of found.datasetEquipmentRaw) raws.add(r.toLowerCase());
  }

  // Only CONFIRMED custom equipment movement tags may influence matching.
  const confirmedCustomMovementTags = new Set<string>();
  for (const custom of gym.customEquipment) {
    if (custom.movementConfirmed && custom.movementTags.length > 0) {
      for (const tag of custom.movementTags) confirmedCustomMovementTags.add(tag);
    }
  }

  let legacyType: EquipmentType = "bodyweight";
  if (groups.has("Barbell") || groups.has("Machine") || groups.has("Cable")) {
    legacyType = "full_gym";
  } else if (groups.has("Dumbbell") || groups.has("Kettlebell")) {
    legacyType = "dumbbells_only";
  }

  return { groups, raws, legacyType, confirmedCustomMovementTags };
}
