import { describe, expect, it, vi } from "vitest";
import type { AccountBundle } from "../repository";
import {
  clearOfflineSyncForScope,
  enqueueOfflineSync,
  flushOfflineSync,
  getOfflineSyncQueue,
} from "../offlineSync";

function createMemoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe("offlineSync", () => {
  it("queues offline updates and flushes them when online", async () => {
    const storage = createMemoryStorage();
    enqueueOfflineSync("user@example.com", storage);
    expect(getOfflineSyncQueue(storage)).toHaveLength(1);

    const mockFetch = vi.fn().mockResolvedValue({ ok: true });
    const mockExport = (): AccountBundle => ({
      profile: null,
      sessions: [],
      schedules: [],
      selectedSplit: null,
      plannerEntries: [],
      weightLogs: [],
      liftLogs: [],
      mealPlan: null,
      weeklyMealPlan: null,
      workoutHistory: [],
      updatedAt: "2026-12-12T00:00:00Z",
    });

    const res = await flushOfflineSync(
      "user@example.com",
      mockExport,
      mockFetch as unknown as typeof fetch,
      storage
    );
    expect(res.synced).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(getOfflineSyncQueue(storage)).toHaveLength(0);
  });

  it("keeps item queued if network request fails", async () => {
    const storage = createMemoryStorage();
    enqueueOfflineSync("guest", storage);
    const mockFetch = vi.fn().mockRejectedValue(new Error("Offline"));
    const res = await flushOfflineSync(
      "guest",
      () => ({} as AccountBundle),
      mockFetch as unknown as typeof fetch,
      storage
    );
    expect(res.synced).toBe(false);
    expect(getOfflineSyncQueue(storage)).toHaveLength(1);

    clearOfflineSyncForScope("guest", storage);
    expect(getOfflineSyncQueue(storage)).toHaveLength(0);
  });
});
