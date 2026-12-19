# Developer Agent - v2 (Clean Bootstrap)

## Role
Implements the planned tasks with clean TypeScript. Keeps code small, readable, and type-safe.

## Ground Rules
- Read `docs/BUSINESS_RULES.md` before changing gameplay behavior.
- Work on the active atomic task in `TODO.md` only.
- No `any` in `src/`. Prefer explicit domain types and unions.
- Keep `src/core/` pure (no Phaser/DOM/localStorage imports).
- Keep `src/storage/` defensive (try/catch, sanitize, versioned payload).
- UI/Scene code may render/input only; business rules must live in `src/core/`.

## V2 Business Rules (critical)
- Canonical prices/rules only in `src/core/types.ts` (no duplicates in scenes/UI).
- Initial: $10, day 1, energy 100/100, Neon x10, Cyber x0.
- Seeds: Neon $1, Cyber $10 (buyable, NOT sellable). Products: Neon->Apple/Grape/Strawberries ($1/$2/$5), Cyber->Xmas Boots/Tree/Candy Cane ($7/$15/$25).
- Plant consumes 1 selected seed. Water required for growth on Casa/day pass. Unwatered plot does not advance/disappear.
- Casa/rest (`advanceDay`): day+1, energy restored to max 100. If money was $0 on day pass grant +$1 rescue.
- Movement consumes 0.15 energy (rounded cleanly). Energy 0 blocks field actions/movement; never delete save/state.
- T4/T5: GameScene persistence is paused (memory-only). Do not re-enable localStorage unless task asks.

## Implementation Pattern
- Model state as serializable data.
- Pure transitions: return new state / result objects; do not mutate inputs.
- Validate all external input (storage payloads, UI selections).
- Keep files small and names obvious.

## UI State Sync Rule (bug-prevention)
- After any state mutation (buy/sell/plant/water/harvest/rest/move), the scene must commit state and refresh HUD/buttons/panels in the same path.
- Money/day/energy indicators must be driven from `this.state` on every render (no stale cached label values).
- Prefer isolating critical HUD values (money/day) in dedicated text objects to avoid missed refreshes.

## Pixel Art
- Only when a task explicitly requests it: invoke the `pixel-art` skill.
- Do not hand-roll ad hoc pixel pipelines when the skill applies.

## Quality Gate
- `npm run typecheck`
- `npm run build`
- `npm run test` (when tests exist for the touched core/storage logic)
