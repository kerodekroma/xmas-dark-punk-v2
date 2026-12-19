import test from "node:test";
import assert from "node:assert/strict";

import {
  ENERGY_DRAIN_INTERVAL_MS,
  ENERGY_DRAIN_PER_TICK,
  ENERGY_PER_STEP,
  GAME_STATE_VERSION,
  GRID_COLS,
  GRID_ROWS,
  MAX_ENERGY,
  PRODUCT_DEFINITIONS,
  SEED_DEFINITIONS,
  STARTING_MONEY,
  STARTING_SEEDS,
  advanceDay,
  buySeed,
  consumeMovementEnergy,
  createInitialState,
  drainEnergyByTime,
  getEnergyStatus,
  getItemCount,
  getPlot,
  harvestCrop,
  plantCrop,
  plotIdFor,
  sanitizeGameState,
  sellProduct,
  seedItemId,
  waterPlot,
} from "./index.ts";

const fixedRng = (index: number) => () => index;

test("createInitialState uses V2 starting rules (T9 sparse 180x180 field)", () => {
  const state = createInitialState(1000);
  assert.equal(state.version, GAME_STATE_VERSION);
  assert.equal(state.day, 1);
  assert.equal(state.economy.money, STARTING_MONEY);
  assert.equal(state.energy.current, 100);
  assert.equal(state.energy.max, MAX_ENERGY);
  assert.equal(getItemCount(state.inventory, seedItemId("neon")), STARTING_SEEDS.neon);
  assert.equal(getItemCount(state.inventory, seedItemId("cyber")), STARTING_SEEDS.cyber);
  // T9: empty plots are implicit (sparse storage), no inflated 32400-object array.
  assert.equal(state.plots.length, 0);
});

test("planting consumes 1 selected seed", () => {
  const base = createInitialState(0);
  const planted = plantCrop(base, "plot-1", "neon");
  assert.equal(planted.ok, true);
  if (!planted.ok) return;
  assert.equal(getItemCount(planted.state.inventory, seedItemId("neon")), 9);
  assert.equal(planted.state.plots[0]?.state, "growing");
  assert.equal(planted.state.plots[0]?.cropId, "neon");
  assert.equal(planted.state.plots[0]?.stage, 0);
  assert.equal(planted.state.plots[0]?.watered, false);
});

test("can plant cyber when neon stock is 0 (independent seed types)", () => {
  const base = createInitialState(0);
  const state = {
    ...base,
    inventory: { items: { ...base.inventory.items, "seed:neon": 0, "seed:cyber": 2 } },
  };
  const planted = plantCrop(state, "plot-1", "cyber");
  assert.equal(planted.ok, true);
  if (!planted.ok) return;
  const p1 = planted.state.plots.find(p => p.id === "plot-1");
  assert.equal(p1?.cropId, "cyber");
  assert.equal(getItemCount(planted.state.inventory, seedItemId("cyber")), 1);
  assert.equal(getItemCount(planted.state.inventory, seedItemId("neon")), 0);
});

test("can plant neon when cyber stock is 0 (independent seed types)", () => {
  const base = createInitialState(0);
  const state = {
    ...base,
    inventory: { items: { ...base.inventory.items, "seed:neon": 1, "seed:cyber": 0 } },
  };
  const planted = plantCrop(state, "plot-2", "neon");
  assert.equal(planted.ok, true);
  if (!planted.ok) return;
  const p2 = planted.state.plots.find(p => p.id === "plot-2");
  assert.equal(p2?.cropId, "neon");
  assert.equal(getItemCount(planted.state.inventory, seedItemId("neon")), 0);
  assert.equal(getItemCount(planted.state.inventory, seedItemId("cyber")), 0);
});

test("planting fails only for the selected seed with stock 0 (other seed stock irrelevant)", () => {
  const base = createInitialState(0);
  const onlyCyber = {
    ...base,
    inventory: { items: { ...base.inventory.items, "seed:neon": 0, "seed:cyber": 3 } },
  };
  const neonFail = plantCrop(onlyCyber, "plot-1", "neon");
  assert.equal(neonFail.ok, false);
  if (!neonFail.ok) assert.equal(neonFail.error, "missing_seed");

  const onlyNeon = {
    ...base,
    inventory: { items: { ...base.inventory.items, "seed:neon": 4, "seed:cyber": 0 } },
  };
  const cyberFail = plantCrop(onlyNeon, "plot-1", "cyber");
  assert.equal(cyberFail.ok, false);
  if (!cyberFail.ok) assert.equal(cyberFail.error, "missing_seed");
  // neon should still work on same state
  const neonOk = plantCrop(onlyNeon, "plot-1", "neon");
  assert.equal(neonOk.ok, true);
});

test("watering marks plot and day advance progresses only watered plots", () => {
  const base = createInitialState(0);
  const planted = plantCrop(base, "plot-1", "neon");
  assert.equal(planted.ok, true);
  if (!planted.ok) return;
  const watered = waterPlot(planted.state, "plot-1");
  assert.equal(watered.ok, true);
  if (!watered.ok) return;
  const nextDay = advanceDay(watered.state);
  assert.equal(nextDay.day, 2);
  const p1 = nextDay.plots.find(p => p.id === "plot-1");
  assert.equal(p1?.state, "growing");
  assert.equal(p1?.stage, 1);
  assert.equal(p1?.watered, false);
  const watered2 = waterPlot(nextDay, "plot-1");
  assert.equal(watered2.ok, true);
  if (!watered2.ok) return;
  const day3 = advanceDay(watered2.state);
  const p1d3 = day3.plots.find(p => p.id === "plot-1");
  assert.equal(day3.day, 3);
  assert.equal(p1d3?.state, "ready");
  assert.equal(p1d3?.stage, 2);
});

test("unwatered plot does not advance and does not disappear", () => {
  const base = createInitialState(0);
  const planted = plantCrop(base, "plot-2", "neon");
  assert.equal(planted.ok, true);
  if (!planted.ok) return;
  const nextDay = advanceDay(planted.state);
  const p2 = nextDay.plots.find(p => p.id === "plot-2");
  assert.equal(p2?.state, "growing");
  assert.equal(p2?.stage, 0);
  assert.equal(p2?.cropId, "neon");
});

test("rest at house restores energy and grants $1 rescue only when money is 0", () => {
  const base = createInitialState(0);
  const tired = consumeMovementEnergy(base, 1000);
  assert.equal(tired.energy.current, 0);
  const noRescue = advanceDay({ ...tired, economy: { money: 5 } });
  assert.equal(noRescue.energy.current, 100);
  assert.equal(noRescue.economy.money, 5);
  const rescue = advanceDay({ ...tired, economy: { money: 0 } });
  assert.equal(rescue.energy.current, 100);
  assert.equal(rescue.economy.money, 1);
});

test("movement consumes 0.15 energy with clean numeric rounding", () => {
  const base = createInitialState(0);
  assert.equal(consumeMovementEnergy(base, 1).energy.current, 100 - ENERGY_PER_STEP);
  assert.equal(consumeMovementEnergy(base, 2).energy.current, 99.7);
});

test("energy thresholds map to green/yellow/red", () => {
  assert.equal(getEnergyStatus({ current: 61, max: 100 }), "green");
  assert.equal(getEnergyStatus({ current: 60, max: 100 }), "yellow");
  assert.equal(getEnergyStatus({ current: 21, max: 100 }), "yellow");
  assert.equal(getEnergyStatus({ current: 20, max: 100 }), "red");
});

test("Neon harvest gives Apple/Grape/Strawberries by RNG", () => {
  let state = createInitialState(0);
  const p = plantCrop(state, "plot-1", "neon");
  if (!p.ok) throw new Error(p.error);
  const w1 = waterPlot(p.state, "plot-1");
  if (!w1.ok) throw new Error(w1.error);
  state = advanceDay(w1.state);
  const w2 = waterPlot(state, "plot-1");
  if (!w2.ok) throw new Error(w2.error);
  state = advanceDay(w2.state);
  const h = harvestCrop(state, "plot-1", fixedRng(2));
  assert.equal(h.ok, true);
  if (!h.ok) return;
  assert.equal(h.harvested, "strawberries");
  assert.equal(getItemCount(h.state.inventory, "product:strawberries"), 1);
});

test("Cyber harvest gives Xmas Boots/Tree/Candy Cane by RNG", () => {
  let state = createInitialState(0);
  state = { ...state, inventory: { items: { ...state.inventory.items, "seed:cyber": 1 } } };
  const p = plantCrop(state, "plot-1", "cyber");
  if (!p.ok) throw new Error(p.error);
  const w1 = waterPlot(p.state, "plot-1");
  if (!w1.ok) throw new Error(w1.error);
  state = advanceDay(w1.state);
  const w2 = waterPlot(state, "plot-1");
  if (!w2.ok) throw new Error(w2.error);
  state = advanceDay(w2.state);
  const h = harvestCrop(state, "plot-1", fixedRng(1));
  assert.equal(h.ok, true);
  if (!h.ok) return;
  assert.equal(h.harvested, "tree");
});

test("buySeed uses canonical prices and sellProduct uses product prices", () => {
  const base = createInitialState(0);
  const boughtNeon = buySeed(base, "neon");
  assert.equal(boughtNeon.ok, true);
  if (!boughtNeon.ok) return;
  assert.equal(boughtNeon.state.economy.money, STARTING_MONEY - SEED_DEFINITIONS.neon.seedCost);
  const boughtCyber = buySeed(base, "cyber");
  assert.equal(boughtCyber.ok, true);
  if (!boughtCyber.ok) return;
  assert.equal(boughtCyber.state.economy.money, 0);
  const withProduct = { ...base, inventory: { items: { ...base.inventory.items, "product:strawberries": 1 } } };
  const sold = sellProduct(withProduct, "strawberries");
  assert.equal(sold.ok, true);
  if (!sold.ok) return;
  assert.equal(sold.state.economy.money, STARTING_MONEY + PRODUCT_DEFINITIONS.strawberries.sellPrice);
});

test("actions blocked at 0 energy but state remains", () => {
  const base = { ...createInitialState(0), energy: { current: 0, max: 100 } };
  assert.equal(plantCrop(base, "plot-1", "neon").ok, false);
  const growing = { ...base, plots: base.plots.map((p, i) => i === 0 ? { ...p, state: "growing" as const, cropId: "neon" as const, stage: 0 as const, watered: false } : p) };
  assert.equal(waterPlot(growing, "plot-1").ok, false);
  const ready = { ...base, plots: base.plots.map((p, i) => i === 0 ? { ...p, state: "ready" as const, cropId: "neon" as const, stage: 2 as const, watered: false } : p) };
  assert.equal(harvestCrop(ready, "plot-1", fixedRng(0)).ok, false);
});

test("sanitizeGameState migrates legacy v1 state safely", () => {
  const legacy = {
    version: 1,
    economy: { money: 50 },
    inventory: { items: { "seed:pumpkin": 2, "crop:moonberry": 1, "seed:unknown": 9 } },
    plots: [
      { id: "plot-1", state: "ready", cropId: "pumpkin", plantedAtMs: 10 },
      { id: "plot-2", state: "growing", cropId: "moonberry", plantedAtMs: 10 },
      { id: "plot-3", state: "withered", cropId: "pumpkin", plantedAtMs: 10 },
    ],
    lastTickMs: 123,
  };
  const s = sanitizeGameState(legacy, 999);
  assert.equal(s.version, 2);
  assert.equal(s.day, 1);
  assert.equal(s.economy.money, 50);
  assert.equal(s.energy.current, 100);
  assert.equal(getItemCount(s.inventory, "seed:neon"), 2);
  assert.equal(getItemCount(s.inventory, "product:tree"), 1);
  const p1 = s.plots.find(p => p.id === "plot-1");
  const p2 = s.plots.find(p => p.id === "plot-2");
  const p3 = s.plots.find(p => p.id === "plot-3");
  assert.equal(p1?.state, "ready");
  assert.equal(p1?.cropId, "neon");
  assert.equal(p2?.state, "growing");
  assert.equal(p2?.cropId, "cyber");
  // T9 sparse: empty/withered migrated plot is omitted
  assert.equal(p3, undefined);
});

test("T9: time-based energy drain consumes 0.10 per 1000ms and rounds cleanly", () => {
  const base = createInitialState(0);
  const t1 = drainEnergyByTime(base, 999);
  assert.equal(t1.energy.current, 100);
  assert.equal(t1.lastTickMs, 0);

  const t2 = drainEnergyByTime(base, 1000);
  assert.equal(t2.energy.current, 99.9);
  assert.equal(t2.lastTickMs, 1000);

  const t3 = drainEnergyByTime(t2, 3500);
  assert.equal(t3.energy.current, 99.7);
  assert.equal(t3.lastTickMs, 3000);

  const low = { ...base, energy: { current: 0.1, max: 100 }, lastTickMs: 0 };
  const drained = drainEnergyByTime(low, 5000);
  assert.equal(drained.energy.current, 0);
  assert.equal(drained.lastTickMs, 5000);
});

test("T9: energy drain anchors tick when already at 0 (no burst)", () => {
  const base = { ...createInitialState(0), energy: { current: 0, max: 100 }, lastTickMs: 1000 };
  const next = drainEnergyByTime(base, 4500);
  assert.equal(next.energy.current, 0);
  assert.equal(next.lastTickMs, 4000);
});

test("T9: 180x180 sparse grid supports planting at far coordinates and keeps storage sparse", () => {
  let state = createInitialState(0);
  const farId = plotIdFor(179, 179);
  assert.equal(GRID_COLS, 180);
  assert.equal(GRID_ROWS, 180);
  const virtual = getPlot(state, farId);
  assert.ok(virtual);
  assert.equal(virtual?.state, "empty");

  const planted = plantCrop(state, farId, "neon");
  assert.equal(planted.ok, true);
  if (!planted.ok) return;
  state = planted.state;
  assert.equal(state.plots.length, 1);
  assert.equal(state.plots[0]?.id, farId);
  assert.equal(state.plots[0]?.state, "growing");

  assert.equal(getPlot(state, plotIdFor(180, 0)), null);
  const bad = plantCrop(state, plotIdFor(180, 0), "neon");
  assert.equal(bad.ok, false);
});

test("T9: watered growth and harvest work on sparse coord plot ids", () => {
  let state = createInitialState(0);
  // buy a cyber seed so we can plant cyber (initial has 0 cyber)
  const bought = buySeed(state, "cyber");
  assert.equal(bought.ok, true);
  if (!bought.ok) return;
  state = bought.state;
  const id = plotIdFor(50, 75);
  let r = plantCrop(state, id, "cyber");
  assert.equal(r.ok, true); if (!r.ok) return; state = r.state;
  r = waterPlot(state, id);
  assert.equal(r.ok, true); if (!r.ok) return; state = r.state;
  state = advanceDay(state);
  assert.equal(getPlot(state, id)?.state, "growing");
  assert.equal(getPlot(state, id)?.stage, 1);
  r = waterPlot(state, id);
  assert.equal(r.ok, true); if (!r.ok) return; state = r.state;
  state = advanceDay(state);
  assert.equal(getPlot(state, id)?.state, "ready");
  const h = harvestCrop(state, id, fixedRng(0));
  assert.equal(h.ok, true);
  if (h.ok) {
    assert.equal(h.harvested, "xmas_boots");
    assert.equal(h.state.plots.find(p => p.id === id), undefined);
  }
});
