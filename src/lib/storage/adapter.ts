export interface StorageAdapter {
  getItem<T>(scope: string, key: string): T | null;
  setItem<T>(scope: string, key: string, value: T): void;
  removeItem(scope: string, key: string): void;
  clearScope(scope: string): void;
}

const PREFIX = "forma_gym_v1";

export class LocalStorageAdapter implements StorageAdapter {
  private buildKey(scope: string, key: string): string {
    return `${PREFIX}:${scope}:${key}`;
  }

  getItem<T>(scope: string, key: string): T | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(this.buildKey(scope, key));
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  setItem<T>(scope: string, key: string, value: T): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        this.buildKey(scope, key),
        JSON.stringify(value)
      );
    } catch {
      // Ignore quota errors gracefully
    }
  }

  removeItem(scope: string, key: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(this.buildKey(scope, key));
    } catch {
      // Ignore
    }
  }

  clearScope(scope: string): void {
    if (typeof window === "undefined") return;
    try {
      const scopePrefix = `${PREFIX}:${scope}:`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(scopePrefix)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  }
}

export const defaultStorageAdapter: StorageAdapter = new LocalStorageAdapter();
