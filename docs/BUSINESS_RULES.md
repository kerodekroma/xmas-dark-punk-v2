# XMAS Dark Punk v2 — Business Rules (Canonical)

This document is the source of truth for gameplay/business rules implemented in `src/core/` and exposed by the UI.

## 1) Core constraints
- `src/core/` and `src/storage/` are pure/defensive (no Phaser/DOM coupling in core).
- No duplicate price/rule constants outside canonical core config (`src/core/types.ts`).
- Domain time uses real timestamps (`Date.now()`) for persistence metadata (`lastTickMs`), not Phaser `time.now`.
- Save only on state mutations (plant/water/harvest/clear/buy/sell/rest/movement-energy change). Never save every frame.
- No `pixel-art` skill / sprite generation in T3/T4.
- **App language (canonical):** English is the default/required language for all player-facing UI text (labels, buttons, menus, HUD, panels, feedback, warnings, prompts, **and audio-related controls/labels**). Do not add new Spanish UI strings.
- **Audio layer decoupling (T12):** all sound playback lives in `src/audio/`. Scenes and core must NOT import `chirp`, reference `AudioContext`, or know asset paths; they only emit semantic sound events through the `soundManager` facade. `src/core/` stays free of audio logic entirely.

## 2) V2 initial state (T3/T9)
- Money: `$10`
- Day: `1`
- Energy: `100/100` (max `100`)
- Inventory seeds: `Neon x10`, `Cyber x0`
- Plots: 6 empty plots (isometric 3x2 layout in scene)
- Products: none

## 3) Economy / items (canonical)
### Seeds (buyable, not sellable)
- `Neon Seed` (`seed:neon`): cost `$1`
- `Cyber Seed` (`seed:cyber`): cost `$10`

### Harvest products (sellable)
Neon Seed drops one random product on harvest:
- `Apple` (`product:apple`): `$1`
- `Grape` (`product:grape`): `$2`
- `Strawberries` (`product:strawberries`): `$5`

Cyber Seed drops one random product on harvest:
- `Xmas Boots` (`product:xmas_boots`): `$7`
- `Tree` (`product:tree`): `$15`
- `Candy Cane` (`product:candy_cane`): `$25`

Rules:
- Seeds are consumable inventory items.
- Planting consumes exactly 1 selected seed.
- **Seed type independence (T7):** planting Neon depends only on `Neon` stock > 0 (plus empty plot + energy). Planting Cyber depends only on `Cyber` stock > 0. Having 0 of one seed type must NOT block planting the other type.
- When selected seed stock is 0, UI must show a precise message naming that seed type; if the other seed type has stock, suggest switching (key 1/2) or buying in TERMINAL.
- Harvest adds exactly 1 rolled product to inventory.
- Buy/sell mutate money+inventory through pure core functions.
- Insufficient funds / missing seed / missing product are rejected (no negative balances).

## 4) Farming / day / water cycle (T3)
- Plot states: `empty -> growing -> ready -> (harvest) -> empty`.
- Planting requires: plot empty, selected seed available (of the selected type), energy > 0. Seed availability is checked per type (Neon and Cyber are independent).
- New planted plot starts at `stage 0`, `watered=false`.
- Watering (`waterPlot`) requires: planted growing plot, not already watered, energy > 0. It marks `watered=true`.
- Day passes only via **Casa/rest** action (`advanceDay`): `day + 1`, energy restored to max (`100`).
- If money is `$0` on day pass, grant rescue `$1` (during `advanceDay`).
- Day advancement effect on plots:
  - watered growing plot at stage 0 -> stage 1 (still growing), watered resets false
  - watered growing plot at stage 1 -> stage 2 / `ready`, watered resets false
  - unwatered plots do **not** advance and do **not** disappear
  - ready/empty plots remain (water flag cleared)
- Harvest requires ready plot and energy > 0; rolls product by seed drop table (RNG injectable for tests).

## 5) Energy
- Max energy: `100`.
- Movement consumes `0.15` energy per step (numeric rounding kept clean in core).
- Energy thresholds:
  - `> 60`: green
  - `> 20 && <= 60`: yellow
  - `<= 20`: red (warning to go home)
- At `0` energy: block field movement/actions (plant/water/harvest) until Casa/rest. No auto-delete save.

## 6) UI/Scene behavior (T4/T5/T6)
- `BootScene` = pantalla de bienvenida/menú (título, objetivo corto, controles básicos) con botón `INICIAR` (ENTER/SPACE/click). Al iniciar pasa a `GameScene` con estado inicial en memoria.
- `GameScene` = granja isométrica jugable (800x600). **T6 navegación acordada:** compra/venta/estado son paneles/overlays dentro de `GameScene` (no escenas Phaser separadas) para conservar estado en memoria y evitar listeners duplicados.
- **T9 campo/cámara:** campo abierto `180x180` con cámara isométrica; solo se renderizan celdas visibles (viewport con máscara) para rendimiento. El mundo/cámara queda por debajo del HUD/paneles y no recibe input cuando el puntero está sobre UI o hay panel abierto.
- **T9 movimiento/siembra:** WASD/flechas mueven la cámara/exploración (sin costo por paso; energía drena por tiempo). Click en celda vacía siembra; arrastrar (drag) con mouse siembra sobre celdas vacías recorridas. Click en celda ocupada riega/cosecha según estado.
- **T10 representación visual (pixel-art):** assets pixel deterministas (script `scripts/gen_pixel_art.py`, paleta 6 colores + alpha binario) para granjero (idle/walk), tiles/cultivos/íconos. El granjero representa la posición actual en el campo 180x180, anima caminata con WASD/flechas y vuelve a idle al detenerse; micro-reacción visual al plantar/regar/cosechar. Esto es visual/UI (sin reglas de negocio nuevas en escenas).
- **T11 selección/navegación/zoom/minimapa:** click izquierdo sobre el granjero lo selecciona (resaltado visual) y habilita acciones de granjero (sembrar/modo, ir a casa, ir a terminal). Si no está seleccionado, no se mueve ni ejecuta acciones de campo. Click limpio en celda vacía deselecciona. Drag sobre campo = navegación/cámara (sin resaltar parcelas). Zoom gradual con `Ctrl + rueda` o `Ctrl + +/-` (rango seguro), cámara bajo HUD/paneles. Minimap optimizado en esquina inferior derecha muestra jugador, parcelas activas y viewport de cámara.
- **T4/T5/T6 persistence pause:** localStorage load/save deshabilitado en gameplay; refrescar navegador reinicia estado inicial V2 limpio. `src/storage/` adapter + tests intactos.
- HUD fijo siempre visible: `Dinero`, `Dia`, `Energia` (valor + barra + % + umbral verde/amarillo/rojo + aviso al bajar/0), `Semillas disponibles` y semilla seleccionada.
- **Compact top HUD & battery-style Energy indicator (T17):** in `800x600`, the top HUD bar displays a single horizontal row in English: isolated `$<money>` (`moneyText`, golden glow), `Last harvest:` (icon + product label when harvested), real `Day <n>` (`this.state.day`), `Energy <percent>%` + compact battery indicator (body + right terminal + proportional fill + subtle cell ticks), and clickable `Music: ON/OFF`. Both the fill ratio, percentage label, and threshold color (`> 60` green, `21..60` yellow, `<= 20` red) derive from the single pure view-model helper `buildEnergyBatteryView()` in `src/ui/energyBattery.ts` so text and graphic stay synchronized. Low/zero energy warnings render on the dedicated sub-row below the primary row with no overlap in normal or `VITE_DEBUG_UI=true` modes.
- **Animated Home screen & decorative snowy/Xmas field ambiance (T18):** `BootScene` presents a clean English-only `800x600` welcome screen with a large `XMAS DARK PUNK` title + `v2` badge, twinkling stars and top fairy lights, falling pixel snow, `HOME`/`TERMINAL`/trees framing the real walking farmer sprite (`farmer_side_walk_0..3` with `flipX`), and a clear `START` button (`ENTER or click to start`). Verbose technical hints are gated behind `VITE_DEBUG_UI`. In `GameScene`, the `180x180` field uses a frosted winter slate backdrop with deterministic snowdrifts, sparse non-interactive Xmas lights/mini pines/gifts (viewport-culled, skipping active plots), and lightweight falling snow rendered beneath HUD/panels. None of these visuals add hitboxes, modify core rules, or intercept clicks/planting/drag/zoom.
- Panel `Estado` (`I` o botón): resumen de dinero, día, energía %, semillas, productos y progreso de parcelas.
- Panel `Vender` (T7): filas de productos también son navegables por foco teclado (`TAB`/`Shift+TAB`/flechas) y seleccionables con `ENTER`; click directo sigue funcionando.
- Selector visible de semilla para sembrar (T8): HUD + botones cerca de parcelas muestran `Neon/Cyber`, stock actual (`xN`) y semilla activa `[x]`; se puede cambiar por click o teclas `1/2`; semilla sin stock se muestra atenuada pero seleccionable (aviso claro al intentar sembrar).
- **Riego diferenciado (T13):** primer riego (etapa 0) usa `overlay_watered_1.png` (gotas cian + ripple) y color de parcela cian; segundo riego (etapa 1) usa `overlay_watered_2.png` (salpicadura magenta/cian + chispas) y color magenta. El sprite `growing1` es una planta alta con frutos visibles frente al brote `growing0`. Todo generado por `scripts/gen_pixel_art.py` (paleta 6 colores, alpha binario).
- **Anclaje unificado de parcela (T13.1):** todos los sprites `24x24` de parcela (`crop_*`, `overlay_watered_1/2`, `overlay_planted`) comparten el mismo helper de anclaje (`getCellAnchor` + `applyPlotSpriteAnchor` en `GameScene`) que fija el borde inferior de la tierra (`y=22/24`) al vértice inferior del tile (`centerY + TILE_H/2`), y el brillo `ready`/cursor/riego usan el mismo centro de celda en todos los días y niveles de zoom (`2x–4x`).
- **Debug UI flag (`VITE_DEBUG_UI`, T14):** controlled by the pure typed helper `isDebugUiEnabled(env?)` in `src/config/debug.ts`. Only `"true"`, `"1"` (trimmed, case-insensitive), or boolean `true` enables debug mode; missing or any other value defaults to `false` (no `?debug` URL bypass). When `false`, `GameScene` hides and disables interactivity/focus for the header task title (`XMAS DARK PUNK - T11 ...`), duplicate header buttons (`Buy`, `Sell`, `Status`, `HOME (day+)`), secondary HUD text lines (`Day | Energy | plots`, `Seeds | SFX`), the `Zoom xN [PLANT MODE]` badge, the `FARMER` helper panel (`FARMER`, `actionHintText`, `infoText`, `Plant (mode)` / `Exit Plant Mode`, `Go HOME`, `Go to TERMINAL`), the bottom shortcuts footer (`footerBg` + `footerText`), and the developer `debugText` overlay, compacting the remaining `Music: ON/OFF`, `HOME`, `TERMINAL`, `1 Neon` / `2 Cyber` selector, and minimap layout cleanly within `800x600`. When `VITE_DEBUG_UI=true`, all of those zones and controls are visible and interactive.
- **Productos pixel-art (T13 / corrección 6322ff7):** al sembrar, la parcela muestra solo motas sutiles de píxeles (`overlay_planted.png`: semilla enterrada + chispas de tierra) como primer paso del ciclo; **no se muestran iconos de producto al sembrar**. Al cosechar, aparece el icono del producto real obtenido (`outcome.harvested`) con animación flotante y queda registrado en el HUD como `Last harvest:` con icono + nombre. Es feedback visual/UI; no añade reglas de negocio.
- **Navegación/controles acordados (T6):**
  - Botones HUD: `Comprar`, `Vender`, `Estado`, `CASA (dia+)`.
  - Zonas mapa clickeables: `TERMINAL` abre panel comprar/vender; `CASA` descansa/pasa día.
  - Teclas: `B` comprar, `V` vender, `I` estado, `C` casa, `1/2` semilla, WASD/flechas mover en granja.
  - Paneles: `ESC` cierra; `ENTER` (o numpad ENTER) / click activa botón; foco visible en botones.
  - Focus: `TAB` / `Shift+TAB` y flechas `↑↓←→` mueven foco dentro de panel/HUD.
- Compra: Neon `$1` / Cyber `$10`, muestra dinero y stock, deshabilita compra si no alcanza. Venta: solo productos poseídos, selección explícita y vender; semillas NO vendibles.
- **Money/day HUD must update immediately** after buy, sell, harvest reward context, and Casa/day-pass (including $0->$1 rescue). Money/day indicator is rendered from current state on every committed mutation.
- Plot labels clearly show: VACIA, growing stage (`1/2` or `2/2`) + `REGADA` or `FALTA RIEGO`, or `LISTA` to harvest.
- Clear warnings shown for: no energy, missing seeds, no products to sell, invalid actions.
- `BootScene` remains clean (no business rules).

## 6b) Audio / SFX (T12 / T12.1)
- **Decoupled layer:** `src/audio/` owns everything audio. `soundEvents.ts` (pure: event ids, cooldown rules, mute labels, energy-warning mapping), `soundManager.ts` (facade with in-memory mute + throttle), `chirpAdapter.ts` (the ONLY file touching `AudioContext`/asset URLs). Scenes import only the facade from `src/audio/index.ts`.
- **`chirp` is build-time only:** SFX WAVs are synthesized from `src/audio/sounds.cx.js` (chirp DSL) into `public/assets/audio/sfx/` via `npm run audio:build`. The chirp CLI runs in Node, never in the browser bundle; no network/runtime dependency.
- **Unlock:** WebAudio is unlocked on the first user gesture (boot click/keypress, any game pointerdown). Never on load. No autoplay-policy errors.
- **Mute toggle:** in-memory only (no localStorage while persistence is paused). HUD button `SFX: ON` / `SFX: OFF` + keyboard shortcut `M`. English-only labels.
- **Cooldowns:** every event has a per-bucket minimum interval (e.g. plant `90ms`, focus move `40ms`, energy warnings `2000ms`; day advance and its rescue variant share one `day` bucket) to prevent drag/hold saturation or clipping.
- **Event mapping (V2 semantic events):**
  - UI/navigation: `ui_start`, `ui_panel_open`, `ui_panel_close`, `ui_focus_move`, `ui_button`, `ui_home`, `ui_terminal`
  - Farmer: `farmer_select`, `farmer_deselect`
  - Farming: `plant_neon`, `plant_cyber`, `water`, `day_advance`, `day_advance_rescue` (subtle sparkle variant when the `$1` rescue triggers), `harvest`
  - Economy/feedback: `buy_seed`, `sell_product`, `blocked`, `energy_low` (`<= 20%`), `energy_depleted` (`0%`)
  - Energy warnings fire once per transition into the warn state (not on every drain tick) and reset after resting at HOME.
- **Silent fallback:** if `AudioContext` is missing/blocked, or an asset fails to load/decode, the game keeps running with no errors and no sound. A failed `play()` never throws into gameplay code.

## 6c) Music playback (T12.1 fix)
- **Diagnosis:** la causa raíz de que no sonara la música de fondo was que `load()` en `chirpAdapter.ts` buscaba los WAV en `assets/audio/sfx/` en lugar de `assets/audio/music/`. Se añadió `loadMusic()` con la ruta correcta y se configuró el loop continuo mediante `source.onended` en el `playMusic` handler.
- **Music toggle:** `Music: ON` / `Shift+M` en el HUD del `GameScene`. El loop de `theme.wav` se inicia/reanuda tras el primer gesto de usuario (desbloqueo WebAudio) y se detiene limpiamente al pasar a `Music: OFF`. El estado visual del botón refleja fallos de carga/decodificación con etiquetas en inglés (`Music: ON` / `Music: OFF`).
- **Ganancia independiente:** música con ganancia `0.3`, SFX con ganancia `0.5`, ambas configurables en `chirpAdapter.ts`.
- **Toggle independiente (T12.2 / T13):** el mute de música (`Shift+M`, `Music: ON` / `Music: OFF`) es independiente del mute de SFX (`M`, `SFX: ON` / `SFX: OFF`). `soundManager` mantiene ambos estados separados: alternar uno no apaga el otro. El HUD de `GameScene` muestra `Music: ON/OFF` en su propio botón clickeable (borde/relleno indican el estado); al encenderse reanuda el loop de `theme.wav`.
- **Silent fallback:** si el `AudioContext` falta/bloquea o un archivo falla al cargarse/decodificarse, el juego sigue sin errores y sin sonido. Un `play()` fallido nunca lanza en el código de gameplay.

## 7) Persistence / migration safety (paused in T4 UI)
- Storage adapter/key `xdp2:save:v1` remains implemented and tested in `src/storage/`.
- Legacy T1/T2 migration/sanitization logic remains in core/storage for safe future reload.
- **T4 exception:** `GameScene` does not read/write localStorage; refresh = fresh initial state for manual validation.

## 8) Extensibility notes (no implementation yet)
- Models keep room for future systems (drones, more items/plots/buildings) without adding them now.
- Add new seeds/products by extending canonical definitions and drop tables in core only.
