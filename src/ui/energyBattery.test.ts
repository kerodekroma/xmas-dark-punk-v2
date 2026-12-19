import test from "node:test";
import assert from "node:assert/strict";

import { ENERGY_STATUS_COLORS, buildEnergyBatteryView } from "./energyBattery.ts";

test("buildEnergyBatteryView maps full, threshold, and empty energy consistently", () => {
  const full = buildEnergyBatteryView({ current: 100, max: 100 });
  assert.equal(full.ratio, 1);
  assert.equal(full.percent, 100);
  assert.equal(full.status, "green");
  assert.equal(full.colorInt, ENERGY_STATUS_COLORS.green.int);
  assert.equal(full.label, "Energy 100%");

  const high = buildEnergyBatteryView({ current: 61, max: 100 });
  assert.equal(high.status, "green");
  assert.equal(high.percent, 61);

  const midTop = buildEnergyBatteryView({ current: 60, max: 100 });
  assert.equal(midTop.status, "yellow");
  assert.equal(midTop.colorInt, ENERGY_STATUS_COLORS.yellow.int);
  assert.equal(midTop.percent, 60);

  const midLow = buildEnergyBatteryView({ current: 21, max: 100 });
  assert.equal(midLow.status, "yellow");
  assert.equal(midLow.percent, 21);

  const low = buildEnergyBatteryView({ current: 20, max: 100 });
  assert.equal(low.status, "red");
  assert.equal(low.colorInt, ENERGY_STATUS_COLORS.red.int);
  assert.equal(low.percent, 20);

  const empty = buildEnergyBatteryView({ current: 0, max: 100 });
  assert.equal(empty.ratio, 0);
  assert.equal(empty.percent, 0);
  assert.equal(empty.status, "red");
  assert.equal(empty.label, "Energy 0%");
});

test("buildEnergyBatteryView clamps out-of-range and non-finite inputs safely", () => {
  const over = buildEnergyBatteryView({ current: 150, max: 100 });
  assert.equal(over.ratio, 1);
  assert.equal(over.percent, 100);
  assert.equal(over.status, "green");

  const neg = buildEnergyBatteryView({ current: -10, max: 100 });
  assert.equal(neg.ratio, 0);
  assert.equal(neg.percent, 0);
  assert.equal(neg.status, "red");

  const zeroMax = buildEnergyBatteryView({ current: 50, max: 0 });
  assert.equal(zeroMax.ratio, 0);
  assert.equal(zeroMax.percent, 0);
  assert.equal(zeroMax.status, "red");

  const nan = buildEnergyBatteryView({ current: Number.NaN, max: 100 });
  assert.equal(nan.ratio, 0);
  assert.equal(nan.percent, 0);
  assert.equal(nan.status, "red");
});
