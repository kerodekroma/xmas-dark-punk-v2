import test from "node:test";
import assert from "node:assert/strict";

import { createInitialState, buySeed, getItemCount } from "../core/index.ts";
import { createStorageAdapter, DEFAULT_SAVE_KEY, type StorageLike } from "./storage.ts";

class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  public removeItem(key: string): void {
    this.map.delete(key);
  }
}

class ThrowingStorage implements StorageLike {
  public getItem(_key: string): string | null { throw new Error("boom"); }
  public setItem(_key: string, _value: string): void { throw new Error("boom"); }
  public removeItem(_key: string): void { throw new Error("boom"); }
}

test("storage adapter saves and loads a valid V2 state", () => {
  const storage = new MemoryStorage();
  const adapter = createStorageAdapter({ storage, key: DEFAULT_SAVE_KEY });
  const base = createInitialState(100);
  const bought = buySeed(base, "neon");
  assert.equal(bought.ok, true);
  if (!bought.ok) return;

  const saved = adapter.save(bought.state);
  assert.equal(saved, true);
  assert.equal(adapter.available, true);

  const loaded = adapter.load(200);
  assert.equal(loaded.version, 2);
  assert.equal(loaded.day, 1);
  assert.equal(loaded.economy.money, bought.state.economy.money); // 9
  assert.equal(getItemCount(loaded.inventory, "seed:neon"), 11);
  assert.equal(getItemCount(loaded.inventory, "seed:cyber"), 0);
});

test("storage adapter returns safe V2 default when empty", () => {
  const adapter = createStorageAdapter({ storage: new MemoryStorage() });
  const loaded = adapter.load(1234);
  assert.equal(loaded.version, 2);
  assert.equal(loaded.day, 1);
  assert.equal(loaded.economy.money, 10);
  assert.equal(loaded.energy.current, 100);
  assert.equal(getItemCount(loaded.inventory, "seed:neon"), 10);
  assert.equal(getItemCount(loaded.inventory, "seed:cyber"), 0);
  // T9: sparse field - empty plots are implicit
  assert.equal(loaded.plots.length, 0);
});

test("storage adapter recovers from corrupt JSON", () => {
  const storage = new MemoryStorage();
  storage.setItem(DEFAULT_SAVE_KEY, "{not json");
  const adapter = createStorageAdapter({ storage });
  const loaded = adapter.load(777);
  assert.equal(loaded.version, 2);
  assert.equal(loaded.economy.money, 10);
  assert.equal(loaded.lastTickMs, 777);
});

test("storage adapter sanitizes invalid/mixed legacy payload on load", () => {
  const storage = new MemoryStorage();
  storage.setItem(
    DEFAULT_SAVE_KEY,
    JSON.stringify({
      version: 1,
      economy: { money: -10 },
      inventory: { items: { "seed:unknown": 2, "seed:pumpkin": -4, "seed:moonberry": 1, "crop:pumpkin": 2 } },
      plots: [{ id: "plot-1", state: "withered", cropId: "pumpkin", plantedAtMs: 10 }],
      lastTickMs: -1,
    }),
  );
  const adapter = createStorageAdapter({ storage });
  const loaded = adapter.load(50);
  assert.equal(loaded.version, 2);
  assert.equal(loaded.economy.money, 0);
  assert.equal(getItemCount(loaded.inventory, "seed:neon"), 0);
  assert.equal(getItemCount(loaded.inventory, "seed:cyber"), 1);
  assert.equal(getItemCount(loaded.inventory, "product:apple"), 2);
  // T9: sparse field - withered/empty legacy plots are not stored
  assert.equal(loaded.plots.length, 0);
  assert.equal(loaded.lastTickMs, 50);
});

test("storage adapter is safe when storage is unavailable", () => {
  const adapter = createStorageAdapter({ storage: null });
  assert.equal(adapter.available, false);
  const loaded = adapter.load(99);
  assert.equal(loaded.economy.money, 10);
  assert.equal(adapter.save(loaded), false);
  assert.equal(adapter.clear(), false);
});

test("storage adapter does not throw when storage throws", () => {
  const adapter = createStorageAdapter({ storage: new ThrowingStorage() });
  const loaded = adapter.load(10);
  assert.equal(loaded.economy.money, 10);
  assert.equal(adapter.save(createInitialState(10)), false);
  assert.equal(adapter.clear(), false);
});
