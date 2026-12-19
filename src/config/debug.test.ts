import test from "node:test";
import assert from "node:assert/strict";

import { isDebugUiEnabled } from "./debug.ts";

test("isDebugUiEnabled defaults to false when env is missing or empty", () => {
  assert.equal(isDebugUiEnabled(), false);
  assert.equal(isDebugUiEnabled(null), false);
  assert.equal(isDebugUiEnabled({}), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: undefined }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "" }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "   " }), false);
});

test("isDebugUiEnabled returns true only for true / 'true' / '1'", () => {
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: true }), true);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "true" }), true);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "TRUE" }), true);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "  True  " }), true);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "1" }), true);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: " 1 " }), true);
});

test("isDebugUiEnabled returns false for all other values", () => {
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: false }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "false" }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "FALSE" }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "0" }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "yes" }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "on" }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "2" }), false);
  assert.equal(isDebugUiEnabled({ VITE_DEBUG_UI: "debug" }), false);
});
