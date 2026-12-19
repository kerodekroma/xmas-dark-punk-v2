// T13 — Debug flag (simple env-based, no `any`).
// Set `VITE_DEBUG_UI=true` in the environment or add `?debug=true` to the URL
// (Vite dev server) to enable developer-only UI overlays.
// Default is `false` (production/normal play).
// This module is imported by core/index.ts and scenes.
export const DEBUG_ENABLED = (() => {
  if (typeof process !== "undefined" && process?.env?.VITE_DEBUG_UI) return true;
  if (typeof window !== "undefined" && window.location?.search?.includes("debug")) return true;
  return false;
})();