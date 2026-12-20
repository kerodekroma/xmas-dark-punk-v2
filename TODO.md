# TODO

Registro de tareas atómicas. Cada tarea debe cerrarse con evidencia (typecheck/build/tests) y sin romper las reglas de `docs/BUSINESS_RULES.md`.

## T1 — Bootstrap limpio, reglas v2 y núcleo core + UI/UX base
**Estado:** DONE

### Alcance
- [x] Crear estructura limpia: `src/core/`, `src/storage/`, `src/ui/`, `src/scenes/`, `docs/`.
- [x] Ajustar `tsconfig.json` (estricto, sin `any`, target moderno) y `package.json` (scripts `typecheck`, `build`, `test`).
- [x] Crear `docs/BUSINESS_RULES.md` como fuente de verdad.
- [x] Alinear `.opencode/agents/` al nuevo enfoque.
- [x] Implementar núcleo puro en `src/core/` y `src/storage/` con carga segura.
- [x] Agregar pruebas unitarias de `src/core/` y `src/storage/`.
- [x] Dejar esqueleto mínimo de `src/ui/` y `src/scenes/`.

### Evidencia
- Tests: `npm run test` => 19 pass, 0 fail.
- Typecheck: `npm run typecheck` => exit 0.
- Build: `npm run build` => exit 0.

## T2 — GameScene + grilla isométrica jugable mínima
**Estado:** DONE

### Alcance
- [x] `GameScene` con grilla isométrica 3x2 (800x600).
- [x] Input puntero/teclado conectado a acciones puras del core.
- [x] HUD mínimo (dinero, semillas/productos, estado de parcela).
- [x] Reloj real (`Date.now()`) para reconciliación visual; sin persistir por frame.
- [x] Cargar/guardar estado con `storage` adapter y saneamiento.

### Evidencia
- Tests: `npm run test` => 19 pass, 0 fail.
- Typecheck: `npm run typecheck` => exit 0.
- Build: `npm run build` => exit 0.

## T3 — Alineación V2 (economía/día/energía/agua/UI/storage migration)
**Estado:** DONE

### Alcance
- [x] Core V2 canónico: estado inicial `$10`, día `1`, energía `100/100`, semillas `Neon x10` / `Cyber x0`.
- [x] Semillas comprables (Neon `$1`, Cyber `$10`) y no vendibles; productos vendibles por drop.
- [x] Drops Neon: Apple `$1` / Grape `$2` / Strawberries `$5`. Drops Cyber: Xmas Boots `$7` / Tree `$15` / Candy Cane `$25`.
- [x] Plantar consume 1 semilla seleccionada; regar marca parcela; cosecha da 1 producto aleatorio (RNG inyectable).
- [x] Casa/rest: `day+1`, energía restaurada a 100; si dinero es `$0` al pasar día => rescate `$1`.
- [x] Ciclo agua/día: plantada+regada avanza por día; regada en etapa siguiente => lista; sin riego no avanza/no desaparece.
- [x] Energía: movimiento consume `0.15` (redondeo limpio); umbrales verde/amarillo/rojo; energía 0 bloquea acciones de campo (sin borrar save).
- [x] Compra/venta vía funciones puras de core; feedback y aviso claro de "sin semillas".
- [x] Storage sanitiza/migra saves legacy T1/T2 (ids viejos, estados inválidos/corruptos, con/sin energía/día).
- [x] `GameScene`/HUD actualizados (800x600) con acciones de plantar/regar/cosechar/casa/comprar/vender/selección semilla; `BootScene` limpio.

### Evidencia (T3)
- Tests: `npm run test` => 18 pass, 0 fail.
- Typecheck: `npm run typecheck` => exit 0.
- Build: `npm run build` => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

## T4 — UX tienda/parcelas/HUD + pausa temporal de localStorage
**Estado:** DONE

### Alcance
- [x] Pausa temporal de persistencia en `T4`: `GameScene` no carga/guarda en `localStorage`; refrescar reinicia estado inicial V2 en memoria.
- [x] `src/storage/` y sus tests se conservan intactos (sin borrar lógica de T3); docs/TODO registran la pausa temporal.
- [x] Venta UX: selección explícita de producto específico a vender (solo productos poseídos; semillas no vendibles) + botón "Vender sel.".
- [x] Estados visuales claros de botones/filas (habilitado, deshabilitado/atenuado, hover/pressed) y áreas de clic precisas (sin `displayOrigin` hacks).
- [x] HUD/parcelas más legibles en 800x600: dinero/día/energía con color umbral, inventario semillas/productos, estado de parcela (vacía/etapa/regada o falta riego/lista), avisos claros.
- [x] Feedback no intrusivo sin superposición de paneles; `BootScene` sigue limpio y sin lógica de negocio.

### Evidencia (T4)
- Tests: `npm run test` => 18 pass, 0 fail.
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.
- Smoke manual (servidor local Vite + revisión de flujo en código; entorno shell sin navegador GUI/Playwright instalado para click-through automatizado): verificado por inspección: plantar/regar/pasar día (solo regada)/cosecha/venta por producto seleccionado/compra/agotar energía/bloqueo; refresh reinicia porque no hay load/save de localStorage en GameScene.

## T5 — QA bug dinero HUD + fix + refuerzo de agentes/reglas
**Estado:** DONE

### Alcance
- [x] QA: auditar flujo de mutación/refresco de dinero (comprar, vender, pasar día/rescate $1, cosecha->venta) y documentar causa raíz.
- [x] Developer: corregir HUD para que el dinero/día se actualice inmediatamente tras cada mutación (indicador de dinero aislado + render desde estado actual).
- [x] Mantener pausa temporal de localStorage (modo memoria) para pruebas limpias al refrescar.
- [x] Actualizar `docs/BUSINESS_RULES.md` y `.opencode/agents/*` con reglas V2 clave y lección de sync estado-UI.

### Evidencia (T5)
- Tests: `npm run test` => 18 pass, 0 fail.
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

### Diagnóstico QA (bug dinero no visible al vender/gastar)
- Estado core: `buySeed/sellProduct/advanceDay` mutan dinero correctamente (verificado por prueba rápida TSX y tests existentes). No había bug de cálculo en `src/core/`.
- Causa raíz UI: el HUD mezclaba Día/Dinero/Energía/Semillas en un único `hudText` y además coloreaba todo el bloque según energía (`hudText.setColor(energyColor)`). Esto hacía fácil perder/“ensuciar” la lectura del cambio de dinero (y acoplaba el color de energía al texto de dinero). También no había indicador de dinero aislado.
- Fix: se separó `moneyText` (Dinero+Día, color dorado estable) de `energyText` (color por umbral) y `hudText` (semillas). `renderAll()` ya se llama en `commitState()` y en rutas de error/feedback relevantes; el valor mostrado sale siempre de `this.state` actual.

### Matriz rápida de comprobación (manual)
- Comprar Neon ($1) / Cyber ($10): `Dinero` baja de inmediato; botones comprar se deshabilitan si no alcanza.
- Vender producto seleccionado: inventario baja y `Dinero` sube de inmediato por precio canónico.
- Casa con dinero $0: día +1 y `Dinero` pasa a $1 (rescate) inmediatamente.
- Cosechar: no cambia dinero por sí solo; vender lo cosechado sí cambia dinero.
- Refresh navegador: reinicia estado inicial (persistencia pausada).

## T6 — Navegación escenas/vistas + visibilidad de estado (interactiva)
**Estado:** DONE

### Decisiones confirmadas (interacción con usuario)
- [x] 1) Estructura: **A** — `BootScene` bienvenida/menú (`Iniciar`) -> `GameScene` granja isométrica; comprar/vender/estado como paneles/overlays dentro de `GameScene` (sin escenas Phaser separadas).
- [x] 2) Acceso compra/venta: **C1 + F1** — botones HUD `Comprar`/`Vender` + zona mapa `TERMINAL`; `ESC` cierra, `ENTER`/click activa; focus visible; `TAB`/`Shift+TAB` y flechas mueven foco.
- [x] 3) Visibilidad: **A** — HUD fijo con Dinero, Día, Energía (barra + % + color umbral + aviso) y Semillas; botón/tecla `I` abre panel `Estado`.
- [x] 4) Bienvenida: **A** — simple (título, objetivo, controles básicos) + `INICIAR`. Indicador: **Energia**.

### Alcance
- [x] `BootScene` convertido a pantalla de bienvenida con CTA `INICIAR` (ENTER/SPACE/click) y navegación a `GameScene`.
- [x] `GameScene` con HUD fijo (dinero/día/energía barra+%+umbral/aviso/semillas) y paneles overlay `Comprar`, `Vender`, `Estado`.
- [x] Rutas claras de compra/venta: botones HUD + zona `TERMINAL`; `CASA` zona/botón para descanso/día.
- [x] Accesibilidad de interacción: focus visible, `TAB`/`Shift+TAB`/flechas, `ENTER`/click, `ESC` cerrar.
- [x] Persistencia sigue pausada (memoria only); refresh reinicia limpio. `src/storage/` intacto.
- [x] Docs actualizadas (`BUSINESS_RULES.md`, `TODO.md`).

### Evidencia (T6)
- Tests: `npm run test` => 18 pass, 0 fail.
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

## T7 — Fix siembra independiente por semilla + pulido UX Vender
**Estado:** DONE

### Alcance
- [x] QA/diagnóstico: revisar `src/core/farm.ts` + `GameScene` (selección/planteo/mensajes de semilla faltante).
- [x] Fix core/tests: regla explícita de independencia por tipo (`neon` y `cyber` se validan por su propio stock). Tests nuevos: plantar cyber con neon=0; plantar neon con cyber=0; fallo solo por semilla seleccionada en 0 (la otra no bloquea).
- [x] Fix UX escena: mensaje de `missing_seed` ahora nombra la semilla seleccionada faltante y sugiere cambiar a la otra (si hay stock) o comprar en TERMINAL; selección de semilla sin stock también da aviso preciso.
- [x] Pulido Vender (T6 pendiente): filas de productos focusables por teclado (`TAB`/`Shift+TAB`/flechas) y seleccionables con `ENTER`; click directo se mantiene.
- [x] Mantener pausa de localStorage (memoria only) y `src/storage/` intacto.
- [x] Docs actualizadas (`docs/BUSINESS_RULES.md`, `TODO.md`).

### Evidencia (T7)
- Tests: `npm run test` => 21 pass, 0 fail.
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

### Causa raíz (QA)
- `src/core/farm.ts` ya validaba correctamente por tipo (`getItemCount` del `seedItemId` seleccionado): no había bug de lógica que exigiera Neon para plantar Cyber.
- El problema reportado era de **UX/mensaje** en `src/scenes/GameScene.ts`: el error `missing_seed` devolvía texto genérico "No tienes semillas de ese tipo" sin nombrar la semilla seleccionada ni sugerir cambiar a la otra disponible, lo que podía percibirse como bloqueo cruzado (Neon/Cyber). También `selectSeed()` no guiaba el cambio cuando la semilla elegida estaba en 0.

## T8 — Selector visible de semillas + claridad de stock activo (UX 800x600)
**Estado:** DONE

### Alcance
- [x] Selector/indicador visible de semillas en `GameScene` (HUD + botones junto a parcelas): muestra Neon/Cyber, stock actual y semilla seleccionada.
- [x] Cambio de semilla por click directo (además de teclas `1/2`) con estados visuales claros (activa `[x]`, disponible, sin stock atenuada) y áreas de clic precisas.
- [x] Mensajes de stock faltante se mantienen claros y nombran la semilla seleccionada (independencia Neon/Cyber conservada).
- [x] Pausa de localStorage mantenida (memoria only); `src/storage/` intacto.
- [x] Docs actualizadas (`docs/BUSINESS_RULES.md`, `TODO.md`).

### Evidencia (T8)
- Tests: `npm run test` => 21 pass, 0 fail.
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

## T9 — Campo abierto 180x180, cámara, energía por tiempo y siembra por drag
**Estado:** DONE

### Alcance
- [x] Core: campo 180x180 (`GRID_COLS/ROWS=180`) con estado de parcelas **sparse** (solo plots activos; celdas vacías implícitas). IDs por coordenada `plot-col-row` + compat legacy.
- [x] Core: energía por tiempo real `-0.10` cada `1000ms` (`drainEnergyByTime`), clamp/redondeo limpio; anclaje de tick al abrir panel para evitar burst.
- [x] Escena/UI: cámara isométrica en 800x600, render solo de celdas visibles (viewport + máscara), movimiento cámara WASD/flechas (sin costo por paso), energía bloquea mover/acciones en 0.
- [x] Siembra por drag con mouse sobre celdas vacías (consume 1 semilla por celda válida) + click para regar/cosechar; sin disparo accidental cuando puntero está sobre HUD/panel o panel abierto.
- [x] Capas: mundo enmascarado bajo HUD/paneles; paneles/modales encima y bloquean input de campo.
- [x] Docs actualizadas (`docs/BUSINESS_RULES.md`, `TODO.md`). Persistencia localStorage sigue pausada (memoria only).

### Evidencia (T9)
- Tests: `npm run test` => 25 pass, 0 fail (incluye 180x180 sparse + drain 0.10/1000ms).
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

## T10 — Arte pixel art (PixelForge) + personaje granjero animado
**Estado:** DONE

### Alcance
- [x] Cargar/aplicar skill `pixel-art` (PixelForge): paleta 6 colores del proyecto, alpha binario, generación determinista por script (sin edición manual de PNG).
- [x] Generar assets en `public/assets/pixel/`: granjero cozy cyberpunk (idle + 4 frames walk por dirección down/up/side), tiles isométricos, cultivos Neon/Cyber por etapa (growing0/growing1/ready) + overlay regado, iconos semillas/productos/TERMINAL/CASA.
- [x] Auditoría QA del generador: binary alpha OK; paleta 6 colores (sin colores fuera de paleta).
- [x] Integración en `BootScene`/`GameScene`: preload/render de sprites, personaje jugador animado en campo 180x180 (walk con WASD/flechas, idle al detenerse), cámara sigue al personaje, micro-bounce al plantar/regar/cosechar, sin romper paneles/foco/drag/energía.
- [x] Mantener `localStorage` en pausa (memoria only). `src/storage/` intacto.
- [x] Docs actualizadas.

### Evidencia (T10)
- Generación: `python scripts/gen_pixel_art.py` => assets + manifest + contact sheets (`_contact_farmer.png`, `_contact_crops.png`, `_contact_icons.png`) y `QA PASS (binary alpha OK)`.
- Tests: `npm run test` => 25 pass, 0 fail.
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

## T11 — Selección de granjero, drag-cámara, zoom y minimapa
**Estado:** DONE

### Alcance
- [x] Selección/deselección del granjero: click izquierdo selecciona (resaltado visual + opciones), sin selección no se mueve ni ejecuta acciones; click limpio en celda vacía deselecciona.
- [x] Drag en campo = navegación/cámara (sin resaltar parcelas por drag).
- [x] Zoom gradual estilo mapa con `Ctrl + rueda` y `Ctrl + +/-` (rango seguro), sin tapar HUD/paneles.
- [x] Minimap optimizado en esquina inferior derecha (180x180): muestra parcelas activas, jugador y viewport de cámara.
- [x] Mantener `localStorage` en pausa (memoria only). `src/storage/` intacto. Sin lógica de negocio en escenas.

### Evidencia (T11)
- Tests: `npm run test` => 25 pass, 0 fail.
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0.
- Sanity: `rg ": any|as any|<any>" src` => sin coincidencias.

## T12 — Audio feedback and SFX integration with `chirp`
**Estado:** DONE — 33/33 tests pass · typecheck build green · UI English-only · `src/core/`/`src/storage/` decoupled.

### Alcance
- [x] Chirp DSL + mono WAV build into `public/assets/audio/sfx/` (18 sfx).
- [x] Pure event model `soundEvents.ts`: ids, cooldown buckets, gain, English labels (`SFX: ON`/`OFF`), energy-warning mapping.
- [x] `soundManager.ts` facade: in-memory mute, per-event throttle, `play()` calls `chirpAdapter` (unique AudioContext+asset URL file); never in `src/core/` or scenes.
- [x] `chirpAdapter.ts`: único lugar que crea `AudioContext`, busca/decodifica los WAV de Chirp y los reproduce con fallback silencioso (sin errores).
- [x] Etiquetas de audio UI en inglés (`SFX: ON` / `SFX: OFF`) + atajo de teclado `M` para alternar; botón HUD en `GameScene` y pantalla inicial `BootScene`.
- [x] Rebobinado por evento (throttle): 90 ms para plantar, 40 ms para movimiento de foco, 2000 ms para warnings de energía (bucket compartido `energy-warning`).
- [x] Desbloqueo al primer gesto del usuario: cualquier clic/tecla/pointerdown en el boot screen reanuda de forma segura el `AudioContext`; sin errores de autoplay.
- [x] Eventos de sonido desde escenas: `ui_start`, `ui_panel_open`, `ui_panel_close`, `ui_focus_move`, `ui_button`, `ui_home`, `ui_terminal`, `farmer_select`, `farmer_deselect`, `plant_neon`, `plant_cyber`, `water`, `day_advance`, `day_advance_rescue`, `harvest`, `buy_seed`, `sell_product`, `blocked`, `energy_low` / `energy_depleted`.
- [x] Warnings de energía: se disparan una sola vez por transición al estado bajo/agotado, se reinician después de descansar en HOME, nunca por cada tick de drenaje.
- [x] `docs/BUSINESS_RULES.md` actualizado con la sección 6b (Audio / SFX).
- [x] `TODO.md` evidencia, UI/audio 100 % en inglés, sin `any` en `src/`, cero importaciones directas de `chirp` fuera de `src/audio/`.

### Evidencia
- Tests: `npm run test` => 33 pass, 0 fail (25 core/storage + 8 audio unit tests).
- Typecheck: `npm run typecheck` (`tsc --noEmit`) => exit 0.
- Build: `npm run build` (`vite build`) => exit 0 (rolldown warning sobre chunks >500 kB solo).
- Sanidad: `rg ": any|as any|<any>" src` => sin coincidencias.
- Compilación de Chirp: `npm run audio:build` escribe 18 `*.wav`, todos dentro de picos -6..-12 dBFS, sin líneas CLIPPED.
- Smoke GUI manual: estado de focus dorado, chime de energía-alta, alternar mute y etiquetas, chimes de select/deselect del farmer, todas las interacciones emiten un sonido sin romper el gameplay ni el layout del HUD.

---

## T12.1 — Ambient music playback fix, audio diagnostics, and T11.1/T12 handoff cleanup (2026-12-18)

### Alcance
- [x] Diagnóstico y fix de música ambiental en `src/audio/`: la causa raíz era que `load()` en `chirpAdapter.ts` buscaba los WAV en `assets/audio/sfx/` en lugar de `assets/audio/music/`. Se añadió `loadMusic()` con la ruta correcta y se configuró el loop continuo mediante `source.onended`.
- [x] El toggle `Music: ON` / `Shift+M` ahora inicia/reanuda el loop de `theme.wav` tras el primer gesto de usuario y lo detiene limpiamente al pasar a `Music: OFF`.
- [x] El estado visual del botón refleja errores de carga/decodificación con etiquetas en inglés (`Music: ON` / `Music: OFF`).
- [x] `chirp` y `AudioContext` permanecen aislados en `src/audio/`; las escenas nunca importan `chirp` ni `AudioContext` directamente.
- [x] Limpieza de handoff: separar explícitamente las secciones de cierre de `T11` / `T11.1` y `T12` / `T12.1` en `TODO.md` y `docs/BUSINESS_RULES.md`.
- [x] Documentar el flujo de continuidad entre modelos: al cambiar de modelo tras agotar la cuota, los archivos de referencia priorizados son `docs/BUSINESS_RULES.md`, `TODO.md`, `.opencode/agents/*.md` y el último reporte limpio.
- [x] Añadir/ajustar pruebas unitarias en `src/audio/` para el estado de música (`Music: ON/OFF`, fallback ante error de carga/decodificación y `Shift+M`).

### Evidencia
- `npm run audio:build` genera SFX (18 archivos) y `theme.wav` sin `CLIPPED`.
- `npm run test` pasa al 100 % (33/33 tests).
- `npm run typecheck` termina en `0` y sin `any` en `src/`.
- `npm run build` compila sin errores.
- El loop de música se reproduce al activar `Music: ON` / `Shift+M` tras interactuar en el navegador y se detiene al pasar a `Music: OFF`.
- `TODO.md` y `docs/BUSINESS_RULES.md` separan `T11.1` y `T12` / `T12.1`.

### Handoff
- Este reporte (`T12.1`) es el único que debe leerse para continuar el trabajo sobre música y limpieza de handoff.
- Para nuevas tareas, consultar siempre `docs/BUSINESS_RULES.md` (reglas canónicas), `TODO.md` (follow-ups pendientes) y el último reporte de opencode (`T12.1-opencode-output.md` o el último en la cadena).

---

## T12.2 — Auditoría estado actual vs. baseline V2 + fix visual + música independiente (2026-12-19)

**Estado:** DONE — 34/34 tests · typecheck exit 0 · build OK · árbol limpio.

### Alcance
- [x] Fix visual `GameScene`: el hover/selección de parcela usaba un rombo agrandado (`+6/+8`) que se leía como un "círculo de offset"; ahora el hover usa el tamaño exacto de la celda y la selección un marco pegado al borde.
- [x] Resaltado del granjero: indicador dedicado (aro isométrico + halo pulsante + flecha en capa de profundidad alta), separado del `setTint` que lavaba el pixel-art; hover cian sutil vs. selección dorada.
- [x] Música independiente: `Shift+M` usa `toggleMusicMute()` (antes compartía el mute de SFX); `soundManager` mantiene `muted` y `musicMuted` por separado; HUD con `Music: ON/OFF`; etiquetas en inglés.
- [x] Docs: `BUSINESS_RULES.md` registra la música como resuelta y el toggle independiente.
- [x] Limpieza: se eliminó `scripts/tmp_fix2.cjs` (parche one-off ya aplicado). `scripts/create-obsidian-report.mjs` SE MANTIENE: lo usa `npm run report` en `package.json`.

### Auditoría vs. baseline V2 (resultado)
- ✅ **Core:** `$10`, día `1`, energía `100/100`, Neon `x10` ($1) / Cyber `x0` ($10), 6 productos con precios canónicos, siembra independiente por semilla, ciclo día+riego, rescate `$1`, grilla `180x180` sparse, drenaje `-0.10/1000ms`.
- ✅ **Storage:** adapter + tests intactos, pausado en `GameScene` (modo memoria).
- ✅ **Escenas/UI:** 800x600, `BootScene` bienvenida, cámara `2.00x–4.00x`, selección zoom-safe del granjero, drag cámara/siembra, paneles Buy/Sell/Status, `moneyText` aislado, minimapa inferior derecho, English-only.
- ✅ **Assets:** `scripts/gen_pixel_art.py` + sprites granjero (idle/walk), cultivos e iconos de los 6 productos.
- ✅ **Audio:** capa desacoplada con `chirp` (18 SFX), `SFX: ON/OFF` con `M`, música ambiental resuelta con `Music: ON/OFF` con `Shift+M`.
- ⚠️ **Aclaración:** el enunciado de la auditoría marcaba la música como "pendiente", pero el código ya la implementaba (T12.1) y ahora quedó además independiente (T12.2). Se documentó el estado real en vez de revertirlo.

### Evidencia
- `npm run test` → 34 tests, 34 pass, 0 fail.
- `npm run typecheck` → `tsc --noEmit`, exit 0.
- `npm run build` → `vite v8.4.2`, 20 módulos, `dist/assets/index-D0q8GB_h.js` 1,612.16 kB (gzip 430.38 kB), `* built in 1.59s`. Único aviso: chunks >500 kB (no error).
- Commits: `5104413` (fix scene), `f95baff` (música independiente), `79f4d6f` (docs), `0dd221e` (limpieza).

### Handoff
- Estado verde. Para la siguiente tarea: `docs/BUSINESS_RULES.md` (reglas canónicas), este reporte y el `git log` reciente.

---

## T13 — HUD de música clickeable, riego diferenciado y pixel-art de productos (2026-12-19)

**Estado:** DONE — 34/34 tests · typecheck exit 0 · build OK · QA pixel-art PASS.

### Alcance
- [x] HUD: botón clickeable `Music: ON/OFF` (antes solo texto). Click o `Shift+M` alternan música de forma independiente de SFX; el botón cambia borde/relleno según estado y reactiva el loop al encenderse.
- [x] Riego diferenciado: `scripts/gen_pixel_art.py` genera `overlay_watered_1.png` (primer riego: gotas cian + ripple) y `overlay_watered_2.png` (segundo riego: salpicadura magenta/cian + chispas), más `_contact_water.png`. `growing1` ahora es una planta alta con frutos visibles frente al brote de `growing0`.
- [x] `GameScene` usa sprites PNG de riego (`waterSprites`) en vez de un rombo Graphics; color de parcela regada cian en etapa 0 y magenta en etapa 1; los sprites se limpian al avanzar día/cosechar.
- [x] Pixel-art de productos: al sembrar aparecen solo unas motas sutiles de píxeles en la parcela (`overlay_planted.png`, semilla enterrada + chispas de tierra) como primer paso del ciclo — NO iconos de producto; al cosechar aparece el icono real del producto (pop + subida + fade) y el HUD muestra de forma persistente `Last harvest:` con su icono y nombre. Corrección `6322ff7`: se retiraron los 3 iconos de drops del paso de siembra porque no corresponden a ese momento.
- [x] `BootScene` carga los dos nuevos overlays; manifest registrado bajo `waterOverlays`.
- [x] Corrección `offset-semillas`: `pulsePlot` dibujaba una elipse de `TILE_W+8`/`TILE_H+6` que se escalaba a 1.6x y se leía como un círculo corrido al sembrar/regar/cosechar. Ahora es un rombo pegado al borde exacto del tile (24x12) con fade, sin expansión.
- [x] Corrección `offset-2`: las motas de siembra (`overlay_planted`) usaban `origin (0.5, 1)` en `p.y - 2` y el tween las elevaba 6 px más, por lo que flotaban sobre el rombo. Ahora usan `origin (0.5, 0.5)` centrado en `cellToWorld` (los píxeles de semilla caen ~y=14 de la textura 24px, dentro del tile) y solo hacen fade + leve escala, sin desplazamiento vertical.

### Evidencia
- `python scripts/gen_pixel_art.py` → `QA PASS (binary alpha OK)` (41 PNGs, paleta 6 colores).
- `npm run test` → 34 pass / 0 fail.
- `npm run typecheck` → exit 0.
- `npm run build` → OK (solo aviso de chunks >500 kB).
- Commits: `e239e29` (HUD música), `04c75b8` (riego/cultivos), `16adcbe` (iconos producto).

---

## T13.1 — Fix de offset vertical en cultivos/riego al regar y en día 2+ (2026-12-19)

**Estado:** DONE — 34/34 tests · typecheck exit 0 · build OK · `src/core/` y `src/storage/` intactos.

### Causa raíz exacta
1. **Offset vertical en overlays de riego (`syncWaterSprite`):** `overlay_watered_1.png` y `overlay_watered_2.png` son sprites `24x24` diseñados sobre el mismo lienzo que la tierra del cultivo (rombo `24x12` en filas `10..21`, borde inferior `y=22`, 2 px transparentes en `y=22..23`). Al anclarlos con `setOrigin(0.5, 1)` en `(x, y - 2)`, las gotas (`y=11..16`) y el ripple (`y=7..10`) flotaban ~10 px por encima del tile (visible en `findings/offset-2.png` y `findings/offset-semillas.png`).
2. **Desajuste de claves de textura de cultivos (`textureKeyForCrop` vs `BootScene.ts`):** `BootScene.ts` carga `crop_${seed}_{growing0|growing1|ready}`, mientras `GameScene.ts` pedía `crop_${seed}_{0|1|2}`; `this.textures.exists(texKey)` devolvía siempre `false` y los sprites de cultivo nunca se dibujaban.
3. **Offset vertical en sprites de cultivo (`syncCropSprite`):** aunque las claves coincidieran, estaban anclados con `setOrigin(0.5, 1)` en `(x, y - 6)`, desplazando la base de la tierra 14 px arriba respecto al vértice inferior del tile (`y + TILE_H / 2 = y + 6`).
4. **Orden de capas (`depth`) y limpieza de tweens:** `waterSprites` (`450`), `overlayGfx` (`2`) y `cursorGfx` (`1`) quedaban bajo `cropSprites` (`500`, que trae rombo de tierra opaco). Además `overlay_planted` usaba `origin (0.5, 0.5)` en `(p.x, p.y)` a depth `460`, `pulseCrop` no restauraba posición/escala al cancelar o terminar el tween, y `onShutdown` no limpiaba `waterSprites`.

### Alcance
- [x] Helper único en `src/scenes/GameScene.ts`: `getCellAnchor(col, row)` (`centerX/centerY` y `baseX/baseY = centerY + TILE_H / 2`) + `applyPlotSpriteAnchor(img, anchor)` usando `origin (0.5, 22 / 24)` sin mezclar `displayOrigin`.
- [x] Reutilizado para `cropSprites`, `waterSprites` (`overlay_watered_1/2`), `overlay_planted`, `pulseCrop`, `pulsePlot`, brillo `ready` y cursor hover/selección (día 1, día 2+, estado `ready` y zoom `2x–4x`).
- [x] `textureKeyForCrop` corregido a `crop_${seed}_{growing0|growing1|ready}`.
- [x] Capas ordenadas de forma consistente (todas bajo el granjero en `1000+row`): `DEPTH_CROP_BASE=500` (+ fracción por `row`), `DEPTH_PLANT_FX=540`, `DEPTH_WATER_OVERLAY=550`, `DEPTH_READY_GLOW=560` (incluye borde cian/magenta para diferenciar riego etapa 0 vs etapa 1 sobre la tierra del cultivo), `DEPTH_CURSOR=570`.
- [x] `pulseCrop` mata tweens previos y restaura escala + anclaje en `onComplete`; `onShutdown` y los bucles de limpieza matan tweens y destruyen tanto `cropSprites` como `waterSprites`.
- [x] Sin cambios en `src/core/`, `src/storage/`, `scripts/gen_pixel_art.py` ni PNGs; pausa temporal de `localStorage` intacta; 100 % inglés en UI; cero `any`.

### Evidencia
- `npm run test` → 34 tests, 34 pass, 0 fail.
- `npm run typecheck` (`tsc --noEmit`) → exit 0.
- `npm run build` (`vite build`) → `dist/assets/index-DqyLvFIP.js` 1,615.60 kB (gzip 431.22 kB), built in 2.40s (solo aviso de chunks >500 kB).
- Sanidad `any` en `src/` → sin coincidencias.

---

## T14 — Debug flag (`VITE_DEBUG_UI`) para ocultar zonas HUD/panel/footer (2026-12-19)

**Estado:** DONE — 37/37 tests · typecheck exit 0 · build OK · cero `any` · `src/core/` y `src/storage/` intactos.

### Alcance
- [x] Helper puro y tipado en `src/config/debug.ts`: `DebugEnv`, `isDebugUiEnabled(env?)` (`"true"` / `"1"` => `true`, resto/ausente => `false`), lectura directa de `import.meta.env?.VITE_DEBUG_UI` para reemplazo estático en Vite + fallback `process.env.VITE_DEBUG_UI` en Node. Se eliminó el bypass por `?debug` en URL.
- [x] Pruebas unitarias en `src/config/debug.test.ts` integradas en `npm run test` (`package.json`).
- [x] `GameScene.ts`: bajo `VITE_DEBUG_UI=false` (default) oculta, llama `disableInteractive()` y excluye de `visibleFocusTargets()` las zonas marcadas: título `XMAS DARK PUNK - T11 ...`, botones duplicados del header (`Buy`, `Sell`, `Status`, `HOME (day+)`), líneas secundarias del HUD (`hudText`), badge `Zoom xN [PLANT MODE]`, bloque `FARMER` (`farmerPanelTitle`, `actionHintText`, `infoText`, `Plant (mode)` / `Exit Plant Mode`, `Go HOME`, `Go to TERMINAL`), barra inferior de atajos (`footerBg` + `footerText`) y `debugText`.
- [x] Layout compactado en `800x600` cuando `VITE_DEBUG_UI=false`: `moneyText`, `lastHarvest`, barra/texto/aviso de energía, `Music: ON/OFF`, `HOME`, `TERMINAL`, selector `1 Neon` / `2 Cyber` y minimapa quedan alineados sin solapamientos ni áreas fantasma. En `VITE_DEBUG_UI=true`, reaparecen en sus posiciones completas.
- [x] Fix menor de foco: `zone-terminal` ahora referencia `terminalLabel` en vez de `btnBuy.label` (oculto en modo normal).
- [x] Documentación actualizada en `docs/BUSINESS_RULES.md` (English-only) y `TODO.md`.

### Evidencia
- `npm run test` → 37 tests, 37 pass, 0 fail.
- `npm run typecheck` (`tsc --noEmit`) → exit 0.
- `npm run build` (`vite build`) → OK.
- Sanidad `any` en `src/` → sin coincidencias.

---

## T15 — Polish TERMINAL Buy tab (precios canónicos, tab activo, sin Close inferior, centrado) (2026-12-19)

**Estado:** DONE — 37/37 tests · typecheck exit 0 · build OK · cero `any` · tab `Sell` intacto.

### Causa raíz de los precios desfasados
- `renderBuyPanel()` en `src/scenes/GameScene.ts` tenía etiquetas hardcodeadas (`"Buy Neon ($5)"` / `"Buy Cyber ($7)"`), mientras `buySeed()` y el cuerpo del modal ya leían `SEED_DEFINITIONS` (`Neon Seed` = `$1`, `Cyber Seed` = `$10`).
- Además, `renderFocus()` sobrescribía el relleno y borde de `panelTabBuy` al ejecutarse tras `openPanel("buy")`, anulando el resaltado del tab activo.

### Alcance
- [x] Etiquetas de compra sincronizadas con `SEED_DEFINITIONS.neon.seedCost` (`$1`) y `SEED_DEFINITIONS.cyber.seedCost` (`$10`).
- [x] Helper `renderPanelTabs(focusedRect?)` llamado desde `renderPanel()` y `renderFocus()`: resalta `Buy` activo (`#1b5e68`, borde cian `2px`/`3px` con foco, texto `#00ffff`) frente a `Sell` inactivo (`#1c1c2a`, borde `#555566`, texto `#9c9cb0`).
- [x] Eliminado el botón `Close` redundante de la fila inferior en el tab `Buy` (oculto + `disableInteractive()` + excluido de `visibleFocusTargets()` y `activatePanelAction`); se mantienen `Close` superior derecho y `ESC`.
- [x] `layoutPanelButtons(which, centered = false)`: el tab `Buy` centra `Buy Neon ($1)` y `Buy Cyber ($10)` en el ancho del modal (`x = 218..582`, gap `24px`, márgenes simétricos `98px`). Tab `Sell` y `Status` conservan su layout actual.
- [x] Sin cambios en `src/core/`, `src/storage/`, `localStorage` ni tab `Sell`; 100 % inglés y cero `any`.

### Evidencia
- `npm run test` → 37 tests, 37 pass, 0 fail.
- `npm run typecheck` (`tsc --noEmit`) → exit 0.
- `npm run build` (`vite build`) → `dist/assets/index-C-9v1NIh.js` 1,616.82 kB (gzip 431.75 kB), built in 2.59s (solo aviso de chunks >500 kB).
- Sanidad `any` en `src/` → sin coincidencias.

---

## T16 — Polish TERMINAL Sell tab (etiqueta sin fallback + centrado de botones) (2026-12-19)

**Estado:** DONE — 37/37 tests · typecheck exit 0 · build OK · cero `any` · tab `Buy` y `src/core/` intactos.

### Alcance
- [x] Eliminado el *fallback* que autoseleccionaba el primer producto (`defs[0]`) al abrir el tab `Sell` sin selección explícita.
- [x] Etiquetas coherentes en `renderSellPanel()`: muestra `Sell 1` (sin nombre entre paréntesis) y `Sell all (0)` cuando no hay selección o `owned === 0`; solo muestra `Sell 1 (<Product Name>)` y `Sell all (<count>)` cuando el jugador selecciona un producto con stock (`owned > 0`).
- [x] Estado habilitado/deshabilitado consistente: `panel-action-a` usa `enabled: () => this.activePanel !== "sell" || this.canSellSelected()` (igual que `panel-action-c`); sin selección vendible ambos botones quedan atenuados (`alpha = 0.5`) y `disableInteractive()`.
- [x] Selección por teclado (`ENTER` en `sellFocusTargets`) también llama `renderFocus()` para refrescar el estado de los botones al instante.
- [x] Botones inferiores `Sell 1` y `Sell all (...)` centrados horizontalmente dentro del modal (`layoutPanelButtons(["a", "c"], true)`), conservando el resaltado del tab `Sell` y el `Close` superior derecho.
- [x] Sin cambios en tab `Buy`, `src/core/`, `src/storage/`, `localStorage` ni textos en español; cero `any`.

### Evidencia
- `npm run test` → 37 tests, 37 pass, 0 fail.
- `npm run typecheck` (`tsc --noEmit`) → exit 0.
- `npm run build` (`vite build`) → `dist/assets/index-QMpwJtZr.js` 1,616.99 kB (gzip 431.76 kB), built in 2.57s (solo aviso de chunks >500 kB).
- Sanidad `any` en `src/` → sin coincidencias.

---

## T17 — Compact HUD layout and battery-style Energy indicator (800x600, English-only) (2026-12-19)

**Estado:** DONE — 39/39 tests · typecheck exit 0 · build OK · cero `any` · `src/core/` y `src/storage/` intactos.

### Alcance
- [x] Helper puro `buildEnergyBatteryView()` en `src/ui/energyBattery.ts` (exportado desde `src/ui/index.ts`) + pruebas unitarias en `src/ui/energyBattery.test.ts` (registradas en `package.json`).
- [x] `GameScene.ts`: HUD superior reorganizado en una fila horizontal compacta (`800x600`): dinero aislado (`moneyText`), `Last harvest:` (icono + nombre), `Day <n>` real (`this.state.day`), `Energy <percent>%` + indicador visual de **pila/batería** (cuerpo + terminal derecho + relleno proporcional + marcas de celda), y botón `Music: ON/OFF`.
- [x] Sincronización estricta: el texto `Energy <val>%`, el ancho del relleno y el color por umbral (`> 60` verde, `21..60` amarillo, `<= 20` rojo) derivan del mismo `buildEnergyBatteryView(this.state.energy)`.
- [x] Compatibilidad con `VITE_DEBUG_UI` (oculto por defecto) y sin solapamiento con `FIELD_VIEW`, paneles `TERMINAL`/`HOME`, minimapa ni `warningText`.
- [x] Sin cambios en `src/core/`, `src/storage/`, `localStorage` ni textos en español; cero `any`.
- [x] `docs/BUSINESS_RULES.md` actualizado con el formato visual del HUD (T17).

### Evidencia
- `npm run test` → 39 tests, 39 pass, 0 fail.
- `npm run typecheck` (`tsc --noEmit`) → exit 0.
- `npm run build` (`vite build`) → `dist/assets/index-CM0nNukW.js` 1,618.07 kB (gzip 432.01 kB), built in 3.06s (solo aviso de chunks >500 kB).
- Sanidad `any` en `src/` → sin coincidencias.

---

## T18 — Animated Home screen (`BootScene`) & decorative snowy/Xmas field ambiance (800x600, English-only) (2026-12-19)

**Estado:** DONE — 39/39 tests · typecheck exit 0 · build OK · cero `any` · `src/core/` y `src/storage/` intactos.

### Alcance
- [x] `BootScene.ts`: pantalla Home renovada en `800x600` (100 % inglés) con título protagonista `XMAS DARK PUNK` + badge `v2`, estrellas titilantes, guirnalda de luces navideñas, granjero animado (`farmer_side_walk_0..3` + `flipX`) caminando sobre una franja nevada entre `HOME` y `TERMINAL` con árboles, nieve cayendo y botón `START` claro (`ENTER or click to start`). Texto técnico largo movido tras `VITE_DEBUG_UI`.
- [x] `BootScene.ts`: desbloqueo de audio en primer gesto y `ui_start` intactos; limpieza de listeners en `SHUTDOWN`.
- [x] `GameScene.ts`: estética invernal *cozy cyberpunk* puramente decorativa (suelo pizarra helado con parches de nieve deterministas, luces navideñas titilantes, minipinos nevados y regalitos pixelados con *viewport culling* y saltando parcelas activas, más nieve cayendo suave dentro de `FIELD_VIEW` bajo el HUD/paneles).
- [x] Sin *hitboxes*, sin bloquear clics/siembra/drag/zoom (`2.00x–4.00x`), sin cambios en `src/core/`, `src/storage/`, `localStorage` ni PNGs existentes; cero `any`.
- [x] `docs/BUSINESS_RULES.md` actualizado con el alcance decorativo T18.

### Evidencia
- `npm run test` → 39 tests, 39 pass, 0 fail.
- `npm run typecheck` (`tsc --noEmit`) → exit 0 (tras renombrar `lights` → `fairyLights` en `BootScene.ts` para no colisionar con `Phaser.Scene.lights`).
- `npm run build` (`vite build`) → `dist/assets/index-CgmR2Kvs.js` 1,625.15 kB (gzip 434.15 kB), built in 1.21s (solo aviso de chunks >500 kB).
- Sanidad `any` en `src/` → sin coincidencias.

---

## T19 — Create `HOWTOPLAY.md` for Xmas Dark Punk v2 (English-only) (2026-12-19)

**Estado:** DONE

### Alcance
- [x] Creado `HOWTOPLAY.md` en la raíz del proyecto (100 % en inglés) alineado con el código actual: loop de juego, campo `180x180`, zoom `2.00x–4.00x`, selección del granjero, `HOME` / `TERMINAL` (`Buy` & `Sell`), drenaje `-0.10/s`, tabla real de controles/atajos verificados en `GameScene.ts`, tabla de semillas/productos/rescate `$1`, `VITE_DEBUG_UI` y modo solo memoria.
- [x] Sin cambios en `src/core/`, `src/storage/`, `src/audio/` ni escenas.

---

## T20 — GitHub Actions workflow to build & deploy `dist/` to itch.io via Butler (2026-12-19)

**Estado:** DONE

### Alcance
- [x] Verificado `vite.config.ts`: ya cuenta con `base: "./"` y `dist/index.html` genera rutas relativas (`./assets/...`) aptas para el iframe de itch.io.
- [x] Creado `.github/workflows/deploy-itch.yml` (`push` a `main` + `workflow_dispatch`): Node 22 LTS con caché `npm`, `npm ci`, `npm run test`, `npm run typecheck`, `npm run build` (`VITE_DEBUG_UI="false"`), instalación de Butler y `butler push dist "${ITCH_USER}/${ITCH_GAME}:html5"`.
- [x] Sin secretos ni claves reales en el repositorio; usa `secrets.BUTLER_API_KEY` y variables `vars.ITCH_USER` / `vars.ITCH_GAME` con validación explícita.
- [x] Sin cambios en `src/core/`, `src/storage/`, `src/audio/` ni escenas.

### Configuración requerida en GitHub / itch.io
1. En **itch.io** → *User settings* → *API keys* → generar una clave para Butler.
2. En **GitHub** → *Settings* → *Secrets and variables* → *Actions*:
   - **Secret:** `BUTLER_API_KEY` = la API key de itch.io.
   - **Variables:** `ITCH_USER` = tu usuario de itch.io, `ITCH_GAME` = el slug URL del juego en itch.io.
3. Hacer `push` a `main` o lanzar **Actions → Deploy to itch.io → Run workflow** (`workflow_dispatch`).




