let counter = 0;

/**
 * Generates a collision-resistant client ID without calling Date.now() directly
 * inside React render/hook bodies.
 */
export function createId(prefix: string): string {
  counter = (counter + 1) % 1_000_000;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`;
}
