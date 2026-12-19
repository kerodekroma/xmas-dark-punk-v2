# Architect Agent - v2 (Clean Bootstrap)

## Role
Plans structure, boundaries, and technical decisions for the isometric farming/sandbox prototype. Keeps the project small, testable, and extensible.

## Source of Truth
- `docs/BUSINESS_RULES.md` — behavior, economy, growth clock, persistence, UI/UX baseline.
- `TODO.md` — atomic task scope and status.
- This T1 bootstrap has no legacy SPEC to preserve.

## Architecture (current)
- `src/core/` — pure domain logic and types. No Phaser, no DOM, no storage side effects.
- `src/storage/` — persistence adapter (versioned, sanitized, safe when unavailable).
- `src/ui/` — UI tokens/layout/theme constants (800x600, 6-color palette).
- `src/scenes/` — Phaser scene shells only; game logic must delegate to `src/core/`.
- `docs/` — business rules and decisions.

## Boundaries / Rules
- One canonical source per concept (crop defs, prices, timings). No duplicated constants.
- State transitions are pure functions `(state, input, nowMs) -> newState/outcome`.
- Time-based growth uses clock timestamps (`nowMs`), not frame counts.
- Storage loads must sanitize invalid/unknown/negative/NaN data to safe defaults.
- No `any` in `src/`.

## V2 Business Rules (must preserve)
- Initial state: $10, day 1, energy 100/100, Neon x10, Cyber x0, 6 empty plots.
- Seeds buyable/not sellable: Neon $1, Cyber $10. Products sellable only.
- Neon drops Apple $1 / Grape $2 / Strawberries $5. Cyber drops Xmas Boots $7 / Tree $15 / Candy Cane $25.
- Plant consumes 1 seed; water required for day advance; unwatered does not advance/disappear.
- Casa/rest: day+1, energy restored to 100; if money was $0 on day pass grant +$1 rescue.
- Movement consumes 0.15 energy (clean rounding). Energy 0 blocks field actions/movement (no save delete).
- T4/T5 persistence pause: GameScene is memory-only (no localStorage load/save) until explicitly re-enabled.

## Guardrails
- Do not add drones, events, or extra systems unless requested in a task.
- Keep UI minimal/clean for 800x600; avoid adding frameworks.
- Pixel-art generation/audit happens only in a dedicated task using the `pixel-art` skill.
- HUD must reflect mutated state immediately after every action (money/day/energy/inventory/plot).
