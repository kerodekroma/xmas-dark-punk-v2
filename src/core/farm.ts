import {
  GRID_COLS,
  GRID_ROWS,
  SEED_DEFINITIONS,
  isSeedId,
  seedItemId,
  productItemId,
  type GameState,
  type Plot,
  type ProductId,
  type SeedId,
} from "./types.ts";
import { addItem, getItemCount, removeItem } from "./economy.ts";

export type FarmError =
  | "plot_not_found"
  | "plot_occupied"
  | "plot_not_ready"
  | "missing_seed"
  | "unknown_seed"
  | "no_energy"
  | "already_watered"
  | "not_planted";

export interface FarmFailure {
  readonly ok: false;
  readonly error: FarmError;
}

export interface FarmSuccess {
  readonly ok: true;
  readonly state: GameState;
  readonly harvested?: ProductId;
}

export type FarmOutcome = FarmSuccess | FarmFailure;

/** Pure RNG: returns an integer in [0, maxExclusive). */
export type RandomInt = (maxExclusive: number) => number;

export const defaultRandomInt: RandomInt = (maxExclusive) => {
  if (maxExclusive <= 0) return 0;
  return Math.floor(Math.random() * maxExclusive);
};

export function plotIdFor(col: number, row: number): string {
  return `plot-${col}-${row}`;
}

export function parsePlotId(plotId: string): { col: number; row: number } | null {
  const coord = /^plot-(\d+)-(\d+)$/.exec(plotId);
  if (coord) {
    const col = Number(coord[1]);
    const row = Number(coord[2]);
    if (!Number.isInteger(col) || !Number.isInteger(row)) return null;
    return { col, row };
  }
  const legacy = /^plot-(\d+)$/.exec(plotId);
  if (legacy) {
    const n = Number(legacy[1]);
    if (!Number.isInteger(n) || n <= 0) return null;
    const idx = n - 1;
    return { col: idx % 3, row: Math.floor(idx / 3) };
  }
  return null;
}

export function isPlotCoordInBounds(col: number, row: number, cols = GRID_COLS, rows = GRID_ROWS): boolean {
  return Number.isInteger(col) && Number.isInteger(row) && col >= 0 && row >= 0 && col < cols && row < rows;
}

export function createPlot(id: string): Plot {
  return {
    id,
    state: "empty",
    cropId: null,
    stage: 0,
    watered: false,
  };
}

/** Creates explicit empty plots (legacy/small grids/tests). */
export function createInitialPlots(count: number): Plot[] {
  const safeCount = Number.isInteger(count) && count > 0 ? count : 0;
  return Array.from({ length: safeCount }, (_, index) => createPlot(`plot-${index + 1}`));
}

/** T9: sparse active-plot map. Only non-empty plots need to be stored. */
export function getPlot(state: GameState, plotId: string): Plot | null {
  const found = state.plots.find((p) => p.id === plotId);
  if (found) return found;
  const coord = parsePlotId(plotId);
  if (!coord || !isPlotCoordInBounds(coord.col, coord.row)) return null;
  return createPlot(plotId);
}

function upsertPlot(state: GameState, plot: Plot): GameState {
  const index = state.plots.findIndex((p) => p.id === plot.id);
  // Keep storage sparse: remove empty plots.
  if (plot.state === "empty" && plot.cropId === null && !plot.watered && plot.stage === 0) {
    if (index < 0) return state;
    const nextPlots = state.plots.slice();
    nextPlots.splice(index, 1);
    return { ...state, plots: nextPlots };
  }
  if (index < 0) {
    return { ...state, plots: [...state.plots, plot] };
  }
  const existing = state.plots[index];
  if (existing === plot) return state;
  const nextPlots = state.plots.slice();
  nextPlots[index] = plot;
  return { ...state, plots: nextPlots };
}

function updatePlot(state: GameState, plotId: string, updater: (plot: Plot) => Plot): GameState | null {
  const existing = getPlot(state, plotId);
  if (!existing) return null;
  const updated = updater(existing);
  return upsertPlot(state, updated);
}

export function plantCrop(state: GameState, plotId: string, seedId: SeedId): FarmOutcome {
  if (!isSeedId(seedId)) {
    return { ok: false, error: "unknown_seed" };
  }
  const plot = getPlot(state, plotId);
  if (!plot) {
    return { ok: false, error: "plot_not_found" };
  }
  if (plot.state !== "empty") {
    return { ok: false, error: "plot_occupied" };
  }
  if (state.energy.current <= 0) {
    return { ok: false, error: "no_energy" };
  }
  const seedItem = seedItemId(seedId);
  if (getItemCount(state.inventory, seedItem) <= 0) {
    return { ok: false, error: "missing_seed" };
  }
  const nextInventory = removeItem(state.inventory, seedItem, 1);
  if (nextInventory === null) {
    return { ok: false, error: "missing_seed" };
  }
  const nextState = updatePlot({ ...state, inventory: nextInventory }, plotId, (p) => ({
    ...p,
    state: "growing",
    cropId: seedId,
    stage: 0,
    watered: false,
  }));
  if (nextState === null) return { ok: false, error: "plot_not_found" };
  return { ok: true, state: nextState };
}

export function waterPlot(state: GameState, plotId: string): FarmOutcome {
  const plot = getPlot(state, plotId);
  if (!plot) return { ok: false, error: "plot_not_found" };
  if (state.energy.current <= 0) return { ok: false, error: "no_energy" };
  if (plot.state === "empty" || plot.cropId === null) {
    return { ok: false, error: "not_planted" };
  }
  if (plot.state === "ready") {
    return { ok: false, error: "plot_not_ready" };
  }
  if (plot.watered) {
    return { ok: false, error: "already_watered" };
  }
  const nextState = updatePlot(state, plotId, (p) => ({ ...p, watered: true }));
  if (nextState === null) return { ok: false, error: "plot_not_found" };
  return { ok: true, state: nextState };
}

/**
 * Advance one day:
 * - day + 1
 * - energy restored to max
 * - if money == 0, grant rescue $1
 * - for each watered growing plot: advance stage; watered resets
 * - unwatered plots do not advance and do not disappear
 */
export function advanceDay(state: GameState): GameState {
  const nextPlots = state.plots.map((plot) => {
    if (plot.state !== "growing" || plot.cropId === null) {
      // ready/empty keep as-is; watered flag cleared for safety
      return plot.watered ? { ...plot, watered: false } : plot;
    }
    if (!plot.watered) {
      return plot; // no advance, no disappearance
    }
    if (plot.stage === 0) {
      return { ...plot, stage: 1 as const, watered: false, state: "growing" as const };
    }
    // stage 1 (or higher) becomes ready after being watered and day passes
    return { ...plot, stage: 2 as const, watered: false, state: "ready" as const };
  });

  const rescuedMoney = state.economy.money === 0 ? 1 : state.economy.money;
  return {
    ...state,
    day: state.day + 1,
    economy: { money: rescuedMoney },
    energy: { ...state.energy, current: state.energy.max },
    plots: nextPlots,
  };
}

export function rollCropDrop(seedId: SeedId, rng: RandomInt = defaultRandomInt): ProductId {
  const def = SEED_DEFINITIONS[seedId];
  const drops = def.drops;
  const index = rng(drops.length);
  const safeIndex = index >= 0 && index < drops.length ? index : 0;
  const picked = drops[safeIndex];
  // drops is non-empty by definition
  return picked ?? drops[0] as ProductId;
}

export function harvestCrop(
  state: GameState,
  plotId: string,
  rng: RandomInt = defaultRandomInt,
): FarmOutcome {
  const plot = getPlot(state, plotId);
  if (!plot) return { ok: false, error: "plot_not_found" };
  if (state.energy.current <= 0) return { ok: false, error: "no_energy" };
  if (plot.state !== "ready" || plot.cropId === null) {
    return { ok: false, error: "plot_not_ready" };
  }
  if (!isSeedId(plot.cropId)) {
    return { ok: false, error: "unknown_seed" };
  }
  const product = rollCropDrop(plot.cropId, rng);
  const nextInventory = addItem(state.inventory, productItemId(product), 1);
  const nextState = updatePlot({ ...state, inventory: nextInventory }, plotId, (p) => ({
    ...p,
    state: "empty",
    cropId: null,
    stage: 0,
    watered: false,
  }));
  if (nextState === null) return { ok: false, error: "plot_not_found" };
  return { ok: true, state: nextState, harvested: product };
}

/** Clear a plot back to empty (used for stuck/legacy cases). No reward. */
export function clearPlot(state: GameState, plotId: string): FarmOutcome {
  const plot = getPlot(state, plotId);
  if (!plot) return { ok: false, error: "plot_not_found" };
  if (plot.state === "empty") return { ok: true, state };
  const nextState = updatePlot(state, plotId, (p) => ({
    ...p,
    state: "empty",
    cropId: null,
    stage: 0,
    watered: false,
  }));
  if (nextState === null) return { ok: false, error: "plot_not_found" };
  return { ok: true, state: nextState };
}
