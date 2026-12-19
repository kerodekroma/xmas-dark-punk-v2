import { ENERGY_DRAIN_PER_TICK, ENERGY_DRAIN_INTERVAL_MS, ENERGY_PER_STEP, MAX_ENERGY, STARTING_ENERGY, type EnergyState, type GameState } from "./types.ts";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundEnergy(value: number): number {
  // Keep numeric precision clean (0.10 / 0.15 steps).
  return Math.round(value * 100) / 100;
}

export function createInitialEnergy(): EnergyState {
  return { current: STARTING_ENERGY, max: MAX_ENERGY };
}

export function canPerformFieldAction(state: GameState): boolean {
  return state.energy.current > 0;
}

/** Legacy movement drain (kept for compatibility/tests). */
export function consumeMovementEnergy(state: GameState, steps = 1): GameState {
  if (!Number.isFinite(steps) || steps <= 0) return state;
  if (state.energy.current <= 0) return state;
  const cost = ENERGY_PER_STEP * steps;
  const next = roundEnergy(clamp(state.energy.current - cost, 0, state.energy.max));
  if (next === state.energy.current) return state;
  return {
    ...state,
    energy: { ...state.energy, current: next },
  };
}

/**
 * T9: drain energy by elapsed real time.
 * - drains ENERGY_DRAIN_PER_TICK (0.10) per ENERGY_DRAIN_INTERVAL_MS (1000ms)
 * - returns unchanged state when no whole interval elapsed or energy already 0
 * - caller should advance lastTickMs by consumed intervals
 */
export function drainEnergyByTime(state: GameState, nowMs: number): GameState {
  if (!Number.isFinite(nowMs)) return state;
  const elapsed = nowMs - state.lastTickMs;
  if (elapsed < ENERGY_DRAIN_INTERVAL_MS) return state;
  const ticks = Math.floor(elapsed / ENERGY_DRAIN_INTERVAL_MS);
  if (ticks <= 0) return state;
  const consumedMs = ticks * ENERGY_DRAIN_INTERVAL_MS;
  const nextTickMs = state.lastTickMs + consumedMs;
  if (state.energy.current <= 0) {
    if (nextTickMs === state.lastTickMs) return state;
    return { ...state, lastTickMs: nextTickMs };
  }
  const drain = ENERGY_DRAIN_PER_TICK * ticks;
  const nextCurrent = roundEnergy(clamp(state.energy.current - drain, 0, state.energy.max));
  if (nextCurrent === state.energy.current && nextTickMs === state.lastTickMs) return state;
  return {
    ...state,
    lastTickMs: nextTickMs,
    energy: { ...state.energy, current: nextCurrent },
  };
}

export function restoreEnergy(state: GameState): GameState {
  if (state.energy.current === state.energy.max) return state;
  return { ...state, energy: { ...state.energy, current: state.energy.max } };
}
