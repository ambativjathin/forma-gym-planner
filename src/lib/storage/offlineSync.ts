import type { AccountBundle } from "./repository";

export interface OfflineSyncQueueItem {
  userScope: string;
  queuedAt: string;
}

const QUEUE_KEY = "forma_offline_sync_queue";

export function enqueueOfflineSync(
  userScope: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): OfflineSyncQueueItem[] {
  if (!storage) return [];
  const current = getOfflineSyncQueue(storage);
  const filtered = current.filter((i) => i.userScope !== userScope);
  const next = [...filtered, { userScope, queuedAt: new Date().toISOString() }];
  storage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export function getOfflineSyncQueue(
  storage: Pick<Storage, "getItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): OfflineSyncQueueItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearOfflineSyncForScope(
  userScope: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): void {
  if (!storage) return;
  const remaining = getOfflineSyncQueue(storage).filter(
    (i) => i.userScope !== userScope
  );
  storage.setItem(QUEUE_KEY, JSON.stringify(remaining));
}

export async function flushOfflineSync(
  userScope: string,
  exportFn: (scope: string) => AccountBundle,
  fetchFn: typeof fetch = fetch,
  storage: Pick<Storage, "getItem" | "setItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): Promise<{ synced: boolean; skipped?: boolean }> {
  const queue = getOfflineSyncQueue(storage);
  if (!queue.some((i) => i.userScope === userScope)) {
    return { synced: false, skipped: true };
  }

  try {
    const bundle = exportFn(userScope);
    const res = await fetchFn("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bundle),
    });
    if (res.ok) {
      clearOfflineSyncForScope(userScope, storage);
      return { synced: true };
    }
    return { synced: false };
  } catch {
    return { synced: false };
  }
}
