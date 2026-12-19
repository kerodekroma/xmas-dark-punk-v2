import { sanitizeGameState, type GameState } from "../core/index.ts";

export const DEFAULT_SAVE_KEY = "xdp2:save:v1";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StorageAdapter {
  load(nowMs: number): GameState;
  save(state: GameState): boolean;
  clear(): boolean;
  readonly available: boolean;
}

export interface StorageAdapterOptions {
  readonly key?: string;
  readonly storage?: StorageLike | null;
}

function resolveStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) {
    return explicit;
  }
  try {
    const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (!candidate) {
      return null;
    }
    // Probe to detect disabled/quota-restricted environments.
    const probeKey = "__xdp2_probe__";
    candidate.setItem(probeKey, "1");
    candidate.removeItem(probeKey);
    return candidate;
  } catch {
    return null;
  }
}

export function createStorageAdapter(options: StorageAdapterOptions = {}): StorageAdapter {
  const key = options.key ?? DEFAULT_SAVE_KEY;
  const storage = resolveStorage(options.storage);

  return {
    available: storage !== null,

    load(nowMs: number): GameState {
      if (storage === null) {
        return sanitizeGameState(null, nowMs);
      }
      try {
        const raw = storage.getItem(key);
        if (raw === null) {
          return sanitizeGameState(null, nowMs);
        }
        const parsed: unknown = JSON.parse(raw);
        return sanitizeGameState(parsed, nowMs);
      } catch {
        // Corrupt JSON or unavailable storage: fall back to a safe default.
        return sanitizeGameState(null, nowMs);
      }
    },

    save(state: GameState): boolean {
      if (storage === null) {
        return false;
      }
      try {
        // Sanitize before persisting so we never write invalid/negative values.
        const safe = sanitizeGameState(state, state.lastTickMs);
        storage.setItem(key, JSON.stringify(safe));
        return true;
      } catch {
        return false;
      }
    },

    clear(): boolean {
      if (storage === null) {
        return false;
      }
      try {
        storage.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}
