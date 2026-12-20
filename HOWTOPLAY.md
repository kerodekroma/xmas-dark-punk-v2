# How to Play — Xmas Dark Punk v2

**Xmas Dark Punk v2** is a cozy cyberpunk winter farming game built for the browser at **800x600**. Tend an open **180x180** snowy isometric field, grow neon and cyber crops, manage your energy, rest at **HOME**, and trade seeds and harvests at the **TERMINAL**.

---

## Starting State

Every new browser session starts cleanly in **memory-only mode**:

- **Money:** `$10`
- **Day:** `1`
- **Energy:** `100 / 100` (drains continuously at `-0.10` per second while no panel is open)
- **Seeds:** `10 Neon Seeds` / `0 Cyber Seeds`
- **Field:** `180x180` open snowy isometric farm (`2.00x`–`4.00x` zoom)
- **Persistence:** `localStorage` saving is currently paused; refreshing the page resets the session.

---

## Core Gameplay Loop

1. **Start the Game**
   - On the animated home screen, press **`ENTER`**, **`SPACE`**, or click **`START`**.
   - Your first click or keypress unlocks WebAudio in the browser.

2. **Select & Move Your Farmer**
   - Left-click directly on the farmer to select them (a pulsing golden ring and floating arrow appear).
   - Move around the field with **`WASD`** or the **Arrow keys**; the camera follows smoothly.
   - Left-click an empty cell (outside Plant Mode) to deselect the farmer.
   - Drag on the field to pan the camera around the `180x180` map. The **MINIMAP** in the bottom-right shows your position, active plots, and camera viewport.

3. **Choose a Seed & Plant**
   - Select your active seed with **`1`** (`Neon Seed`) or **`2`** (`Cyber Seed`), or click the seed selector buttons below the field.
   - Seed types are independent: having `0` of one seed type never blocks planting the other.
   - With the farmer selected, press **`P`** to enter **Plant Mode**, then click or drag across empty cells to sow seeds (`1` seed consumed per plot). Press **`P`** or **`ESC`** to exit Plant Mode.

4. **Water Your Crops**
   - Click a planted (`growing`) plot to water it.
   - Each crop needs **2 watered days** to mature:
     - **Stage 0 (just planted):** First watering shows cyan droplets/ripple and a cyan plot border.
     - **Stage 1 (growing):** Second watering shows magenta/cyan splash droplets and a magenta plot border.
   - Unwatered crops **do not advance**, and they **do not die or disappear**.

5. **Advance the Day at HOME**
   - Click **`HOME`** on the right sidebar (or press **`H`**) to rest.
   - Resting advances **`Day +1`**, restores **Energy to `100/100`**, and advances every **watered** crop by one stage (resetting the watered flag for the new day).
   - **Zero-money rescue:** If you rest at `HOME` with **`$0`**, you automatically receive a **`$1` rescue grant**.

6. **Harvest**
   - Mature crops glow with a golden border (`ready`).
   - Click a ready plot to harvest it. You receive **1 random product** from that seed's drop table, a floating pixel-art icon pops above the plot, and **`Last harvest`** updates in the top HUD.

7. **Buy Seeds & Sell Harvests at TERMINAL**
   - Click **`TERMINAL`** on the right sidebar (or press **`B`**, or **`E`** when the farmer is selected).
   - **Buy tab:** Purchase `Neon Seed` (`$1`) or `Cyber Seed` (`$10`). You cannot buy what you cannot afford.
   - **Sell tab:** Click a product row (or select it with `Tab` / `Enter`) and use **`Sell 1`** or **`Sell all`**. Only harvested products can be sold; seeds are never sellable.
   - Press **`ESC`** or click **`Close`** to return to the field.

---

## HUD Overview (800x600)

The compact top bar shows all key stats in one row:

- **Money (`$10`):** Your current balance (isolated in golden text for clarity).
- **Last harvest:** Pixel-art icon and name of the most recently harvested product.
- **Day (`Day 1`):** Current day counter.
- **Energy (`Energy 100%` + Battery):** Synchronized percentage and proportional battery indicator colored by threshold:
  - **Green (`> 60`):** Healthy energy
  - **Yellow (`21–60`):** Moderate energy
  - **Red (`<= 20`):** Low energy warning (rest soon)
  - **`0`:** Field actions are blocked until you rest at `HOME`
- **Music (`Music: ON` / `Music: OFF`):** Clickable toggle for ambient music playback (independent from SFX).

---

## Controls & Shortcuts

| Action | Control / Shortcut |
| --- | --- |
| Start game (Home screen) | `ENTER`, `SPACE`, or click `START` |
| Move farmer (camera follows) | `W` / `A` / `S` / `D` or `Arrow` keys |
| Select farmer | Left-click farmer sprite |
| Deselect farmer | Left-click empty cell (outside Plant Mode) |
| Pan camera | Left-click and drag on field |
| Zoom in / out (`2.00x`–`4.00x`) | `Ctrl + mouse wheel`, `+` / `-`, or `[` / `]` |
| Toggle Plant Mode | `P` (farmer must be selected) |
| Select Neon / Cyber seed | `1` / `2` or click bottom selector buttons |
| Plant on empty plots | Click / drag in Plant Mode |
| Water / Harvest plot | Left-click growing / ready plot |
| Rest at HOME (`Day +1`, restore energy) | `H` or click `HOME` |
| Open TERMINAL (`Buy` tab) | `B`, `E` (farmer selected), or click `TERMINAL` |
| Open Status panel | `N` |
| Move UI focus | `TAB` / `Shift+TAB` |
| Activate focused UI control | `ENTER` / `SPACE` |
| Close panel / exit Plant Mode | `ESC` |
| Toggle Music (`ON` / `OFF`) | `Shift+M` or click `Music: ON/OFF` button |

> **Audio note:** Sound effects (`SFX`) are managed by `src/audio/` and unlocked on your first click or keypress. Music (`Shift+M`) toggles independently from SFX.

---

## Economy & Harvest Reference

### Seeds (Buyable, Not Sellable)

| Seed | Cost | Starting Stock | Possible Harvest Drops (1 per harvest) |
| --- | --- | --- | --- |
| **Neon Seed** | `$1` | `10` | Apple, Grape, Strawberries |
| **Cyber Seed** | `$10` | `0` | Xmas Boots, Tree, Candy Cane |

### Harvest Products (Sellable)

| Product | Source Seed | Sell Price |
| --- | --- | --- |
| **Apple** | Neon Seed | `$1` |
| **Grape** | Neon Seed | `$2` |
| **Strawberries** | Neon Seed | `$5` |
| **Xmas Boots** | Cyber Seed | `$7` |
| **Tree** | Cyber Seed | `$15` |
| **Candy Cane** | Cyber Seed | `$25` |

### Energy Rules

- **Drain rate:** `-0.10` energy per `1000ms` while actively playing (paused when a modal panel is open).
- **Zero energy (`0`):** Planting, watering, and harvesting are blocked with a warning until you rest at `HOME`.
- **Recovery:** Resting at `HOME` restores energy to `100/100`.
- **Rescue rule:** Resting at `HOME` when your balance is `$0` grants **`+$1`**.

---

## Build, Debug & Known Notes

- **Resolution:** Designed for **`800x600`**.
- **Memory-only mode:** `localStorage` save/load is intentionally paused in `GameScene` while the persistence adapter remains tested in `src/storage/`. Refreshing the browser starts a fresh game.
- **Debug UI flag (`VITE_DEBUG_UI`):** Defaults to **`false`** (clean player-facing HUD and minimal home screen). Setting `VITE_DEBUG_UI=true` (or `1`) reveals extra developer overlays, header shortcut buttons, the `FARMER` helper panel, zoom badge, and controls footer.
- **Ambient visuals:** The snowy ground patches, twinkling lights, mini pines, gift ornaments, and falling snow are strictly decorative and never block clicks, planting, dragging, or zooming.
- **Ambient music status:** The `Music: ON/OFF` toggle (`Shift+M`) is wired in `GameScene` and `src/audio/`. If audio assets fail to load or WebAudio is blocked, the game silently continues without errors.
