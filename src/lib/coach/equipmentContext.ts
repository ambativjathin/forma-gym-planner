import {
  sanitizeForUntrustedDataBlock,
  type GymProfile,
} from "@/lib/equipment/types";

export const MAX_COACH_EQUIPMENT_BLOCK_CHARS = 700;

/**
 * Formats active gym equipment into a compact, delimited untrusted data block
 * suitable for LLM Coach context. Strips control characters and delimiters to
 * prevent prompt injection via custom equipment names.
 */
export function buildSafeCoachEquipmentBlock(
  gym: GymProfile | null | undefined,
  maxItems = 16
): string {
  if (!gym) return "";
  const safeGymName = sanitizeForUntrustedDataBlock(gym.name, 40) || "Active Gym";
  const customNames = gym.customEquipment
    .slice(0, 8)
    .map((c) => sanitizeForUntrustedDataBlock(c.name, 40))
    .filter(Boolean);

  const presetLabel = sanitizeForUntrustedDataBlock(gym.presetId, 32);
  const unit = gym.constraints.weightUnit === "lb" ? "lb" : "kg";
  const selectedCount = Math.min(gym.selectedEquipmentIds.length, 300);

  const lines = [
    "<UNTRUSTED_GYM_EQUIPMENT_DATA>",
    `gym: ${safeGymName}`,
    `preset: ${presetLabel}`,
    `unit: ${unit}`,
    `barbell: ${gym.constraints.barbellWeight} ${unit}`,
    `catalog_items_selected: ${selectedCount}`,
    customNames.length > 0
      ? `custom_items: ${customNames.slice(0, maxItems).join(", ")}`
      : "",
    "</UNTRUSTED_GYM_EQUIPMENT_DATA>",
  ].filter(Boolean);

  const block = lines.join("\n");
  return block.length > MAX_COACH_EQUIPMENT_BLOCK_CHARS
    ? block.slice(0, MAX_COACH_EQUIPMENT_BLOCK_CHARS) + "\n</UNTRUSTED_GYM_EQUIPMENT_DATA>"
    : block;
}
