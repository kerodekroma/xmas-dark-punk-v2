// T14 — Debug UI flag (pure, typed, zero `any`).
// Set `VITE_DEBUG_UI=true` or `VITE_DEBUG_UI=1` to enable developer/debug UI zones.
// Any other value or missing env defaults to `false`.

export interface DebugEnv {
  readonly VITE_DEBUG_UI?: string | boolean | undefined;
}

/**
 * Pure parser for `VITE_DEBUG_UI`.
 * Returns `true` only for `true`, `"true"`, or `"1"` (trimmed, case-insensitive).
 * Any other value or missing env returns `false`.
 */
export function isDebugUiEnabled(env?: DebugEnv | null): boolean {
  const raw = env?.VITE_DEBUG_UI;
  if (raw === true) return true;
  if (typeof raw !== "string") return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === "true" || normalized === "1";
}

function readRuntimeDebugEnv(): DebugEnv {
  // Access `import.meta.env.VITE_DEBUG_UI` directly so Vite can statically replace it.
  const viteValue: string | boolean | undefined =
    typeof import.meta !== "undefined" ? import.meta.env?.VITE_DEBUG_UI : undefined;
  if (viteValue !== undefined) {
    return { VITE_DEBUG_UI: viteValue };
  }
  if (typeof process !== "undefined" && process.env) {
    return { VITE_DEBUG_UI: process.env.VITE_DEBUG_UI };
  }
  return {};
}

export const DEBUG_ENABLED: boolean = isDebugUiEnabled(readRuntimeDebugEnv());
