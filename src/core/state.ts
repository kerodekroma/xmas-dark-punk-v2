import { addItem, createInitialEconomy, createInitialInventory } from "./economy.ts";
import { createInitialPlots } from "./farm.ts";
import { createInitialEnergy } from "./energy.ts";
import {
  DEFAULT_PLOT_COUNT,
  GAME_STATE_VERSION,
  MAX_ENERGY,
  STARTING_ENERGY,
  STARTING_MONEY,
  STARTING_SEEDS,
  ZERO_MONEY_RESCUE_AMOUNT,
  isProductId,
  isSeedId,
  seedItemId,
  type EconomyState,
  type EnergyState,
  type GameState,
  type Inventory,
  type ItemId,
  type Plot,
  type PlotState,
  type SeedId,
} from "./types.ts";

const PLOT_STATES: readonly PlotState[] = ["empty", "growing", "ready"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toNonNegativeInt(value: unknown, fallback: number): number {
  const n = toFiniteNumber(value);
  if (n === null) return fallback;
  if (!Number.isInteger(n) || n < 0) return fallback;
  return n;
}

function isPlotState(value: unknown): value is PlotState {
  return typeof value === "string" && (PLOT_STATES as readonly string[]).includes(value);
}

function isItemId(value: string): value is ItemId {
  if (value.startsWith("seed:")) return isSeedId(value.slice("seed:".length));
  if (value.startsWith("product:")) return isProductId(value.slice("product:".length));
  // legacy T1/T2
  if (value.startsWith("crop:")) {
    const legacy = value.slice("crop:".length);
    return legacy === "pumpkin" || legacy === "moonberry";
  }
  return false;
}

function mapLegacyItemId(key: string): ItemId | null {
  if (key === "seed:pumpkin") return "seed:neon";
  if (key === "seed:moonberry") return "seed:cyber";
  if (key === "crop:pumpkin") return "product:apple";
  if (key === "crop:moonberry") return "product:tree";
  if (isItemId(key)) return key;
  return null;
}

function sanitizeInventory(value: unknown): Inventory {
  if (!isRecord(value) || !isRecord(value.items)) {
    return createInitialInventory();
  }
  const items: Partial<Record<ItemId, number>> = {};
  for (const [key, rawCount] of Object.entries(value.items)) {
    const mapped = mapLegacyItemId(key);
    if (!mapped) continue;
    const count = toNonNegativeInt(rawCount, 0);
    if (count > 0) {
      items[mapped] = (items[mapped] ?? 0) + count;
    }
  }
  return { items };
}

function sanitizeEconomy(value: unknown): EconomyState {
  if (!isRecord(value)) return createInitialEconomy();
  const n = toFiniteNumber(value.money);
  if (n === null) return createInitialEconomy();
  if (!Number.isInteger(n) || n < 0) return { money: 0 };
  return { money: n };
}

function sanitizeEnergy(value: unknown): EnergyState {
  if (!isRecord(value)) return createInitialEnergy();
  const maxRaw = toFiniteNumber(value.max);
  const curRaw = toFiniteNumber(value.current);
  const max = maxRaw !== null && maxRaw > 0 ? Math.min(MAX_ENERGY, maxRaw) : MAX_ENERGY;
  if (curRaw === null) return { current: Math.min(STARTING_ENERGY, max), max };
  const current = Math.round(Math.min(max, Math.max(0, curRaw)) * 100) / 100;
  return { current, max };
}

function mapLegacyCropId(value: unknown): SeedId | null {
  if (value === "pumpkin" || value === "neon") return "neon";
  if (value === "moonberry" || value === "cyber") return "cyber";
  return null;
}

function sanitizePlot(value: unknown, index: number): Plot {
  const fallbackId = `plot-${index + 1}`;
  if (!isRecord(value)) {
    return { id: fallbackId, state: "empty", cropId: null, stage: 0, watered: false };
  }
  const id = typeof value.id === "string" && value.id.trim().length > 0 ? value.id : fallbackId;
  const cropId = mapLegacyCropId(value.cropId);
  const rawState = isPlotState(value.state) ? value.state : "empty";
  const watered = value.watered === true;
  const stageRaw = toNonNegativeInt(value.stage, 0);
  const stage = (stageRaw >= 2 ? 2 : stageRaw === 1 ? 1 : 0) as 0 | 1 | 2;

  // Legacy migration: old ready/withered/growing with plantedAtMs becomes a sensible V2 state.
  const legacyState = typeof value.state === "string" ? value.state : "";
  if (legacyState === "withered") {
    return { id, state: "empty", cropId: null, stage: 0, watered: false };
  }
  if (rawState === "empty" || cropId === null) {
    return { id, state: "empty", cropId: null, stage: 0, watered: false };
  }
  if (rawState === "ready" || legacyState === "ready" || stage === 2) {
    return { id, state: "ready", cropId, stage: 2, watered: false };
  }
  // growing (includes legacy "growing")
  const safeStage: 0 | 1 = legacyState === "growing" && !isRecordStage(value.stage) ? 1 : (stage === 1 ? 1 : 0);
  return { id, state: "growing", cropId, stage: safeStage, watered };
}

function isRecordStage(value: unknown): boolean {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2;
}

function sanitizePlots(value: unknown): Plot[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const plots: Plot[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const plot = sanitizePlot(value[index], index);
    // Sparse model: keep only active plots.
    if (plot.state === "empty" && plot.cropId === null && !plot.watered && plot.stage === 0) {
      continue;
    }
    if (seen.has(plot.id)) continue;
    seen.add(plot.id);
    plots.push(plot);
  }
  return plots;
}

export function createInitialState(nowMs: number): GameState {
  const safeNow = typeof nowMs === "number" && Number.isFinite(nowMs) && nowMs >= 0 ? nowMs : 0;
  let inventory = createInitialInventory();
  for (const [seedId, count] of Object.entries(STARTING_SEEDS)) {
    if (isSeedId(seedId) && count > 0) {
      inventory = addItem(inventory, `seed:${seedId}`, count);
    }
  }
  return {
    version: GAME_STATE_VERSION,
    day: 1,
    economy: createInitialEconomy(),
    energy: createInitialEnergy(),
    inventory,
    plots: [], // T9: sparse 180x180 field (empty cells are implicit)
    lastTickMs: safeNow,
  };
}

/**
 * Validate and sanitize unknown input into a safe GameState.
 * Handles V2 and migrates legacy V1/T2-ish states safely.
 */
export function sanitizeGameState(value: unknown, nowMs: number): GameState {
  const base = createInitialState(nowMs);
  if (!isRecord(value)) {
    return base;
  }
  const version = toNonNegativeInt(value.version, GAME_STATE_VERSION);
  // Accept v1/v2/unknown by sanitizing into V2 shape (safe migration/fallback).
  void version;

  const day = Math.max(1, toNonNegativeInt(value.day, base.day));
  const economy = sanitizeEconomy(value.economy);
  const energy = sanitizeEnergy(value.energy);
  const inventory = sanitizeInventory(value.inventory);
  const plots = sanitizePlots(value.plots);

  const lastTickRaw = toFiniteNumber(value.lastTickMs);
  const lastTickMs =
    lastTickRaw !== null && Number.isInteger(lastTickRaw) && lastTickRaw >= 0
      ? lastTickRaw
      : base.lastTickMs;

  // Preserve V2 rule: rescue is applied on day advance, not on load.
  const safeEconomy = economy.money < 0 ? { money: 0 } : economy;

  return {
    version: GAME_STATE_VERSION,
    day,
    economy: safeEconomy,
    energy,
    inventory,
    plots,
    lastTickMs,
  };
}

export function hasNoSeeds(state: GameState): boolean {
  return (Object.keys(STARTING_SEEDS) as SeedId[]).every((seedId) => {
    const count = state.inventory.items[seedItemId(seedId as SeedId)];
    return (typeof count === "number" ? count : 0) <= 0;
  });
}

export function applyZeroMoneyRescue(money: number): number {
  return money === 0 ? ZERO_MONEY_RESCUE_AMOUNT : money;
}
