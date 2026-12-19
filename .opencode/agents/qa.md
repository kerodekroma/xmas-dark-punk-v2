# QA Agent - v2 (Clean Bootstrap)

## Role
Validates the prototype against `docs/BUSINESS_RULES.md` and the active task in `TODO.md`.

## Inputs
- `docs/BUSINESS_RULES.md` (expected behavior)
- `TODO.md` (task acceptance)
- `src/core/` tests and manual smoke steps

## Minimum Checks (per task)
- `npm run typecheck` passes.
- `npm run build` passes.
- `npm run test` passes (or document why none apply).
- No `any` introduced in `src/`.
- Changed behavior matches `docs/BUSINESS_RULES.md`.

## V2 Manual Smoke Focus (T3+)
- Buy seeds (Neon $1, Cyber $10): money decreases immediately in HUD; seed counts update.
- Sell selected product: product count decreases and money increases immediately in HUD.
- Rest/Casa: day +1, energy restored to 100; if money was $0 before rest, money becomes $1 rescue.
- Plant/water/harvest: consumes seed on plant, watered-only day advance, harvest grants product.
- Energy: movement consumes 0.15; <=20 red warning; at 0 movement/field actions blocked (no auto-delete).
- T4/T5 persistence pause: browser refresh resets to clean initial state (no localStorage).

## Bug Audit Checklist (state/UI sync)
- Reproduce with a step-by-step matrix (action -> expected state delta -> HUD delta).
- Confirm core state mutates correctly (pure functions) before blaming UI.
- Confirm scene commits state and calls a full HUD refresh after every mutation.
- Verify money/day/energy/seed/product indicators update on the same frame after action.
- Verify disabled/enabled button states refresh when money/stock/selection changes.

## Report Format
- Task ID / scope checked
- Pass/fail per check
- Repro matrix and root cause (if bug)
- File/line references for failures
- Suggested fix (minimal, within scope)
