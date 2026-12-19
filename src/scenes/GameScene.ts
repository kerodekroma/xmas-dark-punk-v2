import Phaser from "phaser";
import { DEBUG_ENABLED } from "../config/debug.ts";

import {
  energyWarningEvent,
  plantEventFor,
  soundManager,
  type SoundEventId,
} from "../audio/index.ts";
import {
  GRID_COLS,
  GRID_ROWS,
  PRODUCT_DEFINITIONS,
  SEED_DEFINITIONS,
  advanceDay,
  buySeed,
  drainEnergyByTime,
  getEnergyStatus,
  getItemCount,
  getPlot,
  harvestCrop,
  isPlotCoordInBounds,
  plantCrop,
  plotIdFor,
  productItemId,
  sanitizeGameState,
  seedItemId,
  sellProduct,
  waterPlot,
  type GameState,
  type Plot,
  type ProductId,
  type SeedId,
} from "../core/index.ts";
import { PALETTE, TEXT_STYLES, UI_HEIGHT, UI_WIDTH, hex } from "../ui/theme.ts";

export const GAME_SCENE_KEY = "GameScene";

type PanelName = "none" | "buy" | "sell" | "status";
interface Btn { bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; }
interface FocusTarget {
  id: string;
  getRect: () => Phaser.GameObjects.Rectangle;
  getLabel: () => Phaser.GameObjects.Text;
  onActivate: () => void;
  enabled: () => boolean;
  visible: () => boolean;
}

const TILE_W = 24;
const TILE_H = 12;
const WORLD_ORIGIN_X = 1200;
const WORLD_ORIGIN_Y = 120;
const FIELD_VIEW = { x: 10, y: 132, w: 600, h: 418 };

const PLOT_COLORS: Record<Plot["state"], number> = {
  empty: 0x2a2a35,
  growing: 0x1f6f5f,
  ready: PALETTE.goldenGlow,
};

function plotFillColor(plot: Plot): number {
  if (plot.state === "empty") return PLOT_COLORS.empty;
  if (plot.state === "ready") return PLOT_COLORS.ready;
  // growing: distinguish stage 0 vs stage 1, and watered state
  // First watering = cool cyan; second watering = vivid magenta (clearly distinct).
  if (plot.stage >= 1) return plot.watered ? 0x9f4f9f : 0x2a7a68;
  return plot.watered ? 0x2f9fff : 0x1f6f5f;
}
function nowMs(): number { return Date.now(); }
function clampInt(n: number, min: number, max: number): number { return Math.max(min, Math.min(max, n)); }

export class GameScene extends Phaser.Scene {
  private state: GameState;
  private selectedSeed: SeedId = "neon";
  private selectedPlotId: string | null = null;
  private selectedProduct: ProductId | null = null;
  private lastHarvest: ProductId | null = null;
  private activePanel: PanelName = "none";
  private moneyText!: Phaser.GameObjects.Text;
  private lastHarvestText!: Phaser.GameObjects.Text;
  private lastHarvestIcon!: Phaser.GameObjects.Image;
  private hudText!: Phaser.GameObjects.Text;
  private energyText!: Phaser.GameObjects.Text;
  private energyBarBg!: Phaser.GameObjects.Rectangle;
  private energyBarFill!: Phaser.GameObjects.Rectangle;
  private warningText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private feedbackUntilMs = 0;
  private focusTargets: FocusTarget[] = [];
  private sellFocusTargets: FocusTarget[] = [];
  private focusIndex = 0;
  private btnBuy!: Btn; private btnSell!: Btn; private btnStatus!: Btn; private btnHome!: Btn;
  private btnSeedNeon!: Btn; private btnSeedCyber!: Btn;
  private terminalBg!: Phaser.GameObjects.Rectangle;
  private panelBg!: Phaser.GameObjects.Rectangle;
  private panelTitle!: Phaser.GameObjects.Text;
  private panelBody!: Phaser.GameObjects.Text;
  private panelClose!: Btn; private panelTabBuy!: Btn; private panelTabSell!: Btn;
  private panelActionA!: Btn; private panelActionB!: Btn; private panelActionC!: Btn;
  private sellRowHits: Array<{ bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; icon: Phaser.GameObjects.Image; productId: ProductId; }> = [];
  private worldGfx!: Phaser.GameObjects.Graphics;
  private groundGfx!: Phaser.GameObjects.Graphics;
  private cursorGfx!: Phaser.GameObjects.Graphics;
  private overlayGfx!: Phaser.GameObjects.Graphics;
  private debugText!: Phaser.GameObjects.Text;
  private dragPlanting = false;
  private dragVisited = new Set<string>();
  private worldDirty = true;
  private groundDrawn = false;
  private hoverCol = -1;
  private hoverRow = -1;
  private lastHudRenderMs = 0;
  private activePlotIds = new Set<string>();
  private keyW: Phaser.Input.Keyboard.Key | undefined;
  private keyA: Phaser.Input.Keyboard.Key | undefined;
  private keyS: Phaser.Input.Keyboard.Key | undefined;
  private keyD: Phaser.Input.Keyboard.Key | undefined;
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | undefined;
  private playerCol = 90;
  private playerRow = 90;
  private playerSprite!: Phaser.GameObjects.Sprite;
  private farmerHighlightGfx!: Phaser.GameObjects.Graphics;
  private farmerArrowGfx!: Phaser.GameObjects.Graphics;
  private farmerHighlightPhase = 0;
  private playerMoving = false;
  private playerFacing: "down" | "up" | "side" = "down";
  private cropSprites = new Map<string, Phaser.GameObjects.Image>();
  private waterSprites = new Map<string, Phaser.GameObjects.Image>();
  private farmerSelected = false;
  private plantMode = false;
  private pointerDownField = false;
  private pointerDragCamera = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private cameraDragStartX = 0;
  private cameraDragStartY = 0;
  private readonly dragThresholdPx = 6;
  private zoomLevel = 2;
  private readonly minZoom = 2;
  private readonly maxZoom = 4;
  private minimapGfx!: Phaser.GameObjects.Graphics;
  private minimapBg!: Phaser.GameObjects.Rectangle;
  private minimapLabel!: Phaser.GameObjects.Text;
  private readonly minimap = { x: 640, y: 432, w: 140, h: 110 };
  private actionHintText!: Phaser.GameObjects.Text;
  private btnActionPlant!: Btn; private btnActionGoHome!: Btn; private btnActionGoTerminal!: Btn;
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private farmerHover = false;
  private zoomText!: Phaser.GameObjects.Text;
  private btnMusic!: Btn;
  private lastEnergyWarnEvent: SoundEventId | null = null;
  private lastDebugCheck = 0;

  public constructor() {
    super(GAME_SCENE_KEY);
    this.state = sanitizeGameState(null, nowMs());
  }

  public create(): void {
    this.cameras.main.setBackgroundColor(PALETTE.deepNight);
    this.cameras.main.setName("world");
    this.resetState();
    this.createAnimations();
    this.buildWorld();
    this.buildLayout();
    this.buildHud();
    this.buildPanel();
    this.registerFocusTargets();
    this.registerInput();
    this.renderAll();
    this.setupUiCamera();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  public override update(_time: number, delta: number): void {
    this.handlePlayerMovement(delta);
    this.tickEnergyDrain();
    // Render heavy world only when state/selection changed; cursor hover updates lightly.
    if (this.worldDirty) {
      this.renderWorld();
      this.renderMinimap();
      this.renderActionHints();
    } else {
      this.renderCursorOnly();
      // lightweight minimap/player marker refresh at low frequency
      if (nowMs() - this.lastHudRenderMs > 120) {
        this.lastHudRenderMs = nowMs();
        this.renderMinimap();
      }
    }
    this.renderFeedback(nowMs());
    this.renderDebugOverlay();
  }
  private resetState(): void {
    this.state = sanitizeGameState(null, nowMs());
    this.selectedPlotId = null;
    this.selectedProduct = null;
    this.lastHarvest = null;
    this.activePanel = "none";
    this.focusIndex = 0;
    this.dragPlanting = false;
    this.dragVisited.clear();
    this.playerCol = 90; this.playerRow = 90;
    this.playerMoving = false; this.playerFacing = "down";
    this.farmerSelected = false; this.plantMode = false;
    this.pointerDownField = false; this.pointerDragCamera = false;
    this.zoomLevel = 2; this.lastEnergyWarnEvent = null;
    this.rebuildActivePlotIds();
  }

  private rebuildActivePlotIds(): void {
    this.activePlotIds.clear();
    for (const p of this.state.plots) {
      if (p.state !== "empty" || p.cropId !== null || p.watered) this.activePlotIds.add(p.id);
    }
  }

  private commitState(next: GameState): void {
    this.state = next;
    this.rebuildActivePlotIds();
    this.worldDirty = true;
    this.renderHud();
    this.renderInfo();
    this.renderWorld();
    this.renderMinimap();
  }

  private makeButton(x: number, y: number, w: number, h: number, label: string, onClick: () => void, depth = 10): Btn {
    const bg = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x222233).setStrokeStyle(1, PALETTE.softSnow, 0.45).setInteractive({ useHandCursor: true }).setDepth(depth).setScrollFactor(0);
    const text = this.add.text(x + w / 2, y + h / 2, label, { fontFamily: "monospace", fontSize: "13px", color: hex(PALETTE.softSnow) }).setOrigin(0.5).setDepth(depth + 1).setScrollFactor(0);
    bg.on("pointerdown", (pointer: Phaser.Input.Pointer) => { pointer.event?.stopPropagation?.(); onClick(); });
    return { bg, label: text };
  }

  private createAnimations(): void {
    const dirs = ["down", "up", "side"] as const;
    for (const dir of dirs) {
      const walkKey = `anim_farmer_${dir}_walk`;
      if (!this.anims.exists(walkKey)) {
        this.anims.create({ key: walkKey, frames: [0,1,2,3].map((i) => ({ key: `farmer_${dir}_walk_${i}` })), frameRate: 8, repeat: -1 });
      }
      const idleKey = `anim_farmer_${dir}_idle`;
      if (!this.anims.exists(idleKey)) {
        this.anims.create({ key: idleKey, frames: [{ key: `farmer_${dir}_idle` }], frameRate: 1, repeat: -1 });
      }
    }
  }

  private buildWorld(): void {
    const worldW = (GRID_COLS + GRID_ROWS) * (TILE_W / 2) + 400;
    const worldH = (GRID_COLS + GRID_ROWS) * (TILE_H / 2) + 400;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setBackgroundColor(0x0f0f18);
    this.groundGfx = this.add.graphics().setDepth(0);
    this.worldGfx = this.add.graphics().setDepth(0);
    this.cursorGfx = this.add.graphics().setDepth(1);
    this.overlayGfx = this.add.graphics().setDepth(2);
    this.registerWorldObject(this.groundGfx);
    this.registerWorldObject(this.worldGfx);
    this.registerWorldObject(this.cursorGfx);
    this.registerWorldObject(this.overlayGfx);
    this.worldDirty = true;

    const start = this.cellToWorld(this.playerCol, this.playerRow);
    this.playerSprite = this.add.sprite(start.x, start.y - 6, "farmer_down_idle");
    this.playerSprite.setOrigin(0.5, 1);
    this.playerSprite.setDepth(3);
    this.playerSprite.setScale(1);

    // Dedicated selection/hover indicator (separate from the tinted sprite so the
    // pixel-art stays readable while the farmer is selected).
    this.farmerHighlightGfx = this.add.graphics().setDepth(999);
    this.farmerArrowGfx = this.add.graphics().setDepth(2000);
    this.registerWorldObject(this.farmerHighlightGfx);
    this.registerWorldObject(this.farmerArrowGfx);

    this.cameras.main.setZoom(this.zoomLevel);
    this.cameras.main.centerOn(start.x, start.y);
  }

  private buildLayout(): void {
    this.add.rectangle(UI_WIDTH / 2, FIELD_VIEW.y / 2, UI_WIDTH, FIELD_VIEW.y, 0x0a0a0f).setDepth(4).setScrollFactor(0);
    this.add.rectangle(UI_WIDTH / 2, (FIELD_VIEW.y + FIELD_VIEW.h + UI_HEIGHT) / 2, UI_WIDTH, UI_HEIGHT - (FIELD_VIEW.y + FIELD_VIEW.h), 0x0a0a0f).setDepth(4).setScrollFactor(0);
    this.add.rectangle(FIELD_VIEW.x / 2, FIELD_VIEW.y + FIELD_VIEW.h / 2, FIELD_VIEW.x, FIELD_VIEW.h, 0x0a0a0f).setDepth(4).setScrollFactor(0);
    this.add.rectangle((FIELD_VIEW.x + FIELD_VIEW.w + UI_WIDTH) / 2, FIELD_VIEW.y + FIELD_VIEW.h / 2, UI_WIDTH - (FIELD_VIEW.x + FIELD_VIEW.w), FIELD_VIEW.h, 0x0a0a0f).setDepth(4).setScrollFactor(0);
    this.add.rectangle(UI_WIDTH / 2, 68, UI_WIDTH - 20, 116, 0x14141c).setStrokeStyle(1, PALETTE.electricBlue, 0.7).setDepth(5).setScrollFactor(0);
    this.add.rectangle(700, 342, 170, FIELD_VIEW.h + 8, 0x14141c).setStrokeStyle(1, PALETTE.pulsePink, 0.35).setDepth(5).setScrollFactor(0);
    this.add.rectangle(UI_WIDTH / 2, 588, UI_WIDTH - 20, 24, 0x101018).setStrokeStyle(1, 0x333344, 0.8).setDepth(5).setScrollFactor(0);
    this.add.rectangle(FIELD_VIEW.x + FIELD_VIEW.w / 2, FIELD_VIEW.y + FIELD_VIEW.h / 2, FIELD_VIEW.w + 8, FIELD_VIEW.h + 8).setStrokeStyle(1, 0x333344, 0.8).setDepth(6).setScrollFactor(0);
    this.add.text(16, 10, "XMAS DARK PUNK - T11 (selection / zoom / minimap)", { ...TEXT_STYLES.label, fontSize: "12px", color: hex(PALETTE.electricBlue) }).setDepth(6).setScrollFactor(0);
    this.btnBuy = this.makeButton(430, 10, 84, 24, "Buy", () => this.openPanel("buy"));
    this.btnSell = this.makeButton(520, 10, 74, 24, "Sell", () => this.openPanel("sell"));
    this.btnStatus = this.makeButton(600, 10, 74, 24, "Status", () => this.openPanel("status"));
    this.btnHome = this.makeButton(680, 10, 100, 24, "HOME (day+)", () => this.onRest());

    this.add.text(700, 145, "ZONES", { fontFamily: "monospace", fontSize: "12px", color: hex(PALETTE.pulsePink) }).setOrigin(0.5).setDepth(6).setScrollFactor(0);
    const casaBg = this.add.rectangle(700, 190, 140, 52, 0x1f2a1f).setStrokeStyle(1, PALETTE.goldenGlow, 0.5).setInteractive({ useHandCursor: true }).setDepth(6).setScrollFactor(0);
    this.add.image(646, 190, "icon_casa").setOrigin(0.5).setDepth(7).setScrollFactor(0);
    this.add.text(712, 182, "HOME", { fontFamily: "monospace", fontSize: "13px", color: hex(PALETTE.goldenGlow) }).setOrigin(0.5).setDepth(7).setScrollFactor(0);
    this.add.text(712, 200, "(rest)", { fontFamily: "monospace", fontSize: "10px", color: "#d8d8e6" }).setOrigin(0.5).setDepth(7).setScrollFactor(0);
    casaBg.on("pointerdown", (p: Phaser.Input.Pointer) => { p.event?.stopPropagation?.(); this.onRest(); });
    this.terminalBg = this.add.rectangle(700, 255, 140, 52, 0x1f1f33).setStrokeStyle(1, PALETTE.electricBlue, 0.7).setInteractive({ useHandCursor: true }).setDepth(6).setScrollFactor(0);
    this.add.image(646, 255, "icon_terminal").setOrigin(0.5).setDepth(7).setScrollFactor(0);
    this.add.text(712, 247, "TERMINAL", { fontFamily: "monospace", fontSize: "13px", color: hex(PALETTE.electricBlue) }).setOrigin(0.5).setDepth(7).setScrollFactor(0);
    this.add.text(712, 265, "(buy/sell)", { fontFamily: "monospace", fontSize: "10px", color: "#d8d8e6" }).setOrigin(0.5).setDepth(7).setScrollFactor(0);
    this.terminalBg.on("pointerdown", (p: Phaser.Input.Pointer) => { p.event?.stopPropagation?.(); this.openPanel("buy"); });

    this.add.text(622, 286, "FARMER", { fontFamily: "monospace", fontSize: "11px", color: hex(PALETTE.goldenGlow) }).setDepth(7).setScrollFactor(0);
    this.actionHintText = this.add.text(622, 300, "", { fontFamily: "monospace", fontSize: "9px", color: "#d8d8e6", wordWrap: { width: 155 }, lineSpacing: 2 }).setDepth(7).setScrollFactor(0);
    this.btnActionPlant = this.makeButton(622, 346, 150, 22, "Plant (mode)", () => this.togglePlantMode());
    this.btnActionGoHome = this.makeButton(622, 372, 150, 22, "Go HOME", () => this.goToCasaAction());
    this.btnActionGoTerminal = this.makeButton(622, 398, 150, 22, "Go to TERMINAL", () => this.goToTerminalAction());

    this.minimapBg = this.add.rectangle(this.minimap.x + this.minimap.w / 2, this.minimap.y + this.minimap.h / 2, this.minimap.w, this.minimap.h, 0x0b0b14, 0.95).setStrokeStyle(1, PALETTE.electricBlue, 0.8).setDepth(8).setScrollFactor(0);
    this.minimapLabel = this.add.text(this.minimap.x, this.minimap.y - 12, "MINIMAP 180x180", { fontFamily: "monospace", fontSize: "9px", color: "#c8c8d8" }).setDepth(9).setScrollFactor(0);
    this.minimapGfx = this.add.graphics().setDepth(9).setScrollFactor(0);

    this.add.text(16, 560, "Plant with:", { fontFamily: "monospace", fontSize: "11px", color: "#d8d8e6" }).setDepth(7).setScrollFactor(0);
    this.btnSeedNeon = this.makeButton(110, 554, 150, 24, "1 Neon (x0)", () => this.selectSeed("neon"));
    this.btnSeedCyber = this.makeButton(268, 554, 150, 24, "2 Cyber (x0)", () => this.selectSeed("cyber"));
    this.add.text(16, 582, "Click farmer=select | Click empty cell=deselect | Drag=camera | Ctrl+wheel/+/- zoom | -0.10/s", { fontFamily: "monospace", fontSize: "9px", color: "#b8b8c8" }).setDepth(7).setScrollFactor(0);

    this.debugText = this.add.text(12, 120, "", { fontFamily: "monospace", fontSize: "10px", color: "#7CFC00", backgroundColor: "#000000aa" }).setDepth(100).setScrollFactor(0).setVisible(false);
  }

  private buildHud(): void {
    this.moneyText = this.add.text(16, 34, "", { ...TEXT_STYLES.label, fontSize: "20px", color: hex(PALETTE.goldenGlow) }).setDepth(6).setScrollFactor(0);
    this.lastHarvestIcon = this.add.image(302, 44, "icon_apple").setOrigin(0.5).setDepth(7).setScrollFactor(0).setScale(1.4).setVisible(false);
    this.lastHarvestText = this.add.text(320, 36, "", { ...TEXT_STYLES.muted, fontSize: "10px", color: hex(PALETTE.softSnow) }).setDepth(7).setScrollFactor(0);
    this.hudText = this.add.text(16, 60, "", { ...TEXT_STYLES.label, fontSize: "13px", color: hex(PALETTE.softSnow), lineSpacing: 3 }).setDepth(6).setScrollFactor(0);
    this.energyText = this.add.text(16, 100, "", { ...TEXT_STYLES.label, fontSize: "12px", color: "#4dff88" }).setDepth(6).setScrollFactor(0);
    this.energyBarBg = this.add.rectangle(246, 107, 220, 12, 0x333344).setOrigin(0, 0.5).setStrokeStyle(1, 0x777788, 0.8).setDepth(6).setScrollFactor(0);
    this.energyBarFill = this.add.rectangle(246, 107, 220, 12, 0x4dff88).setOrigin(0, 0.5).setDepth(7).setScrollFactor(0);
    this.warningText = this.add.text(476, 100, "", { fontFamily: "monospace", fontSize: "12px", color: hex(PALETTE.festiveRed) }).setDepth(6).setScrollFactor(0);
    this.zoomText = this.add.text(476, 118, "", { ...TEXT_STYLES.label, fontSize: "11px", color: hex(PALETTE.electricBlue) }).setDepth(6).setScrollFactor(0);
    this.btnMusic = this.makeButton(620, 112, 120, 20, "", () => this.toggleMusic(), 7);
    this.infoText = this.add.text(622, 360, "", { ...TEXT_STYLES.muted, fontSize: "11px", color: hex(PALETTE.softSnow), lineSpacing: 3, wordWrap: { width: 155 } }).setDepth(7).setScrollFactor(0);
    this.feedbackText = this.add.text(310, 542, "", { ...TEXT_STYLES.label, fontSize: "13px", color: hex(PALETTE.goldenGlow) }).setOrigin(0.5).setDepth(20).setScrollFactor(0);
  }

  private buildPanel(): void {
    this.panelBg = this.add.rectangle(UI_WIDTH / 2, UI_HEIGHT / 2 + 18, 560, 390, 0x111122, 0.98).setStrokeStyle(2, PALETTE.electricBlue, 0.9).setDepth(30).setVisible(false).setScrollFactor(0);
    this.panelTitle = this.add.text(UI_WIDTH / 2, 160, "", { fontFamily: "monospace", fontSize: "20px", color: hex(PALETTE.goldenGlow) }).setOrigin(0.5).setDepth(31).setVisible(false).setScrollFactor(0);
    this.panelBody = this.add.text(150, 232, "", { fontFamily: "monospace", fontSize: "12px", color: hex(PALETTE.softSnow), lineSpacing: 5, wordWrap: { width: 500 } }).setDepth(31).setVisible(false).setScrollFactor(0);
    this.panelClose = this.makeButton(600, 150, 70, 28, "Close", () => this.closePanel(), 32);
    this.panelTabBuy = this.makeButton(150, 192, 120, 28, "Buy", () => this.openPanel("buy"), 32);
    this.panelTabSell = this.makeButton(278, 192, 120, 28, "Sell", () => this.openPanel("sell"), 32);
    this.panelActionA = this.makeButton(150, 476, 170, 30, "", () => this.activatePanelAction("a"), 32);
    this.panelActionB = this.makeButton(330, 476, 170, 30, "", () => this.activatePanelAction("b"), 32);
    this.panelActionC = this.makeButton(510, 476, 140, 30, "", () => this.activatePanelAction("c"), 32);
    this.panelBg.on("pointerdown", (p: Phaser.Input.Pointer) => p.event?.stopPropagation?.());
    this.setPanelVisible(false);
  }

  private setPanelVisible(visible: boolean): void {
    this.panelBg.setVisible(visible);
    if (visible) this.panelBg.setInteractive(); else this.panelBg.disableInteractive();
    this.panelTitle.setVisible(visible);
    this.panelBody.setVisible(visible);
    for (const b of [this.panelClose, this.panelTabBuy, this.panelTabSell, this.panelActionA, this.panelActionB, this.panelActionC]) {
      b.bg.setVisible(visible); b.label.setVisible(visible);
      if (visible) b.bg.setInteractive({ useHandCursor: true }); else b.bg.disableInteractive();
    }
    for (const row of this.sellRowHits) { row.bg.destroy(); row.label.destroy(); row.icon.destroy(); }
    this.sellRowHits = [];
  }

  private tickEnergyDrain(): void {
    if (this.activePanel !== "none") {
      const anchored = { ...this.state, lastTickMs: nowMs() };
      if (anchored.lastTickMs !== this.state.lastTickMs) this.state = anchored;
      return;
    }
    const next = drainEnergyByTime(this.state, nowMs());
    if (next !== this.state) {
      this.state = next;
      this.renderHud();
      this.renderInfo();
      const warn = energyWarningEvent(next.energy);
      if (warn && warn !== this.lastEnergyWarnEvent) { this.lastEnergyWarnEvent = warn; soundManager.play(warn); }
      if (warn === null) this.lastEnergyWarnEvent = null;
      if (next.energy.current <= 0) this.warningText.setText("WARNING: Energy at 0. Go HOME.");
    }
  }

  private registerFocusTargets(): void {
    this.focusTargets = [
      { id: "btn-buy", getRect: () => this.btnBuy.bg, getLabel: () => this.btnBuy.label, onActivate: () => this.openPanel("buy"), enabled: () => true, visible: () => true },
      { id: "btn-sell", getRect: () => this.btnSell.bg, getLabel: () => this.btnSell.label, onActivate: () => this.openPanel("sell"), enabled: () => true, visible: () => true },
      { id: "btn-status", getRect: () => this.btnStatus.bg, getLabel: () => this.btnStatus.label, onActivate: () => this.openPanel("status"), enabled: () => true, visible: () => true },
      { id: "btn-home", getRect: () => this.btnHome.bg, getLabel: () => this.btnHome.label, onActivate: () => this.onRest(), enabled: () => true, visible: () => true },
      { id: "zone-terminal", getRect: () => this.terminalBg, getLabel: () => this.btnBuy.label, onActivate: () => this.openPanel("buy"), enabled: () => true, visible: () => true },
      { id: "action-plant", getRect: () => this.btnActionPlant.bg, getLabel: () => this.btnActionPlant.label, onActivate: () => this.togglePlantMode(), enabled: () => this.farmerSelected, visible: () => true },
      { id: "action-home", getRect: () => this.btnActionGoHome.bg, getLabel: () => this.btnActionGoHome.label, onActivate: () => this.goToCasaAction(), enabled: () => this.farmerSelected, visible: () => true },
      { id: "action-terminal", getRect: () => this.btnActionGoTerminal.bg, getLabel: () => this.btnActionGoTerminal.label, onActivate: () => this.goToTerminalAction(), enabled: () => this.farmerSelected, visible: () => true },
      { id: "seed-neon", getRect: () => this.btnSeedNeon.bg, getLabel: () => this.btnSeedNeon.label, onActivate: () => this.selectSeed("neon"), enabled: () => true, visible: () => true },
      { id: "seed-cyber", getRect: () => this.btnSeedCyber.bg, getLabel: () => this.btnSeedCyber.label, onActivate: () => this.selectSeed("cyber"), enabled: () => true, visible: () => true },
      { id: "panel-close", getRect: () => this.panelClose.bg, getLabel: () => this.panelClose.label, onActivate: () => this.closePanel(), enabled: () => true, visible: () => this.activePanel !== "none" },
      { id: "panel-tab-buy", getRect: () => this.panelTabBuy.bg, getLabel: () => this.panelTabBuy.label, onActivate: () => this.openPanel("buy"), enabled: () => true, visible: () => this.activePanel === "buy" || this.activePanel === "sell" },
      { id: "panel-tab-sell", getRect: () => this.panelTabSell.bg, getLabel: () => this.panelTabSell.label, onActivate: () => this.openPanel("sell"), enabled: () => true, visible: () => this.activePanel === "buy" || this.activePanel === "sell" },
      { id: "panel-action-a", getRect: () => this.panelActionA.bg, getLabel: () => this.panelActionA.label, onActivate: () => this.activatePanelAction("a"), enabled: () => true, visible: () => this.activePanel === "buy" || this.activePanel === "sell" },
      { id: "panel-action-b", getRect: () => this.panelActionB.bg, getLabel: () => this.panelActionB.label, onActivate: () => this.activatePanelAction("b"), enabled: () => true, visible: () => this.activePanel === "buy" },
      { id: "panel-action-c", getRect: () => this.panelActionC.bg, getLabel: () => this.panelActionC.label, onActivate: () => this.activatePanelAction("c"), enabled: () => this.activePanel !== "sell" || this.canSellSelected(), visible: () => this.activePanel === "buy" || this.activePanel === "sell" },
    ];
  }

  private visibleFocusTargets(): FocusTarget[] { return [...this.focusTargets, ...this.sellFocusTargets].filter((t) => t.visible()); }
  private setFocusByObject(bg: Phaser.GameObjects.Rectangle): void { const visible = this.visibleFocusTargets(); const idx = visible.findIndex((t) => t.getRect() === bg); if (idx >= 0) this.focusIndex = idx; }
  private moveFocus(delta: number): void { const visible = this.visibleFocusTargets(); if (visible.length === 0) return; const total = visible.length; this.focusIndex = (this.focusIndex + delta + total * 1000) % total; soundManager.play("ui_focus_move"); this.renderFocus(); }
  private renderFocus(): void {
    const visible = this.visibleFocusTargets(); if (visible.length === 0) return; if (this.focusIndex >= visible.length) this.focusIndex = 0;
    visible.forEach((t, i) => { const focused = i === this.focusIndex; const enabled = t.enabled(); const bg = t.getRect(); const label = t.getLabel();
      bg.setStrokeStyle(focused ? 3 : 1, focused ? PALETTE.electricBlue : (enabled ? PALETTE.softSnow : 0x666677), focused ? 1 : (enabled ? 0.5 : 0.25));
      bg.setFillStyle(!enabled ? 0x1a1a22 : focused ? 0x2f3f66 : 0x222233); bg.setAlpha(enabled ? 1 : 0.55); label.setAlpha(enabled ? 1 : 0.55); });
    this.renderSeedSelector(getItemCount(this.state.inventory, seedItemId("neon")), getItemCount(this.state.inventory, seedItemId("cyber")));
  }

  private registerInput(): void {
    this.input.mouse?.disableContextMenu();
    const kb = this.input.keyboard;
    this.keyW = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyA = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyS = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.keyD = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.cursors = kb?.createCursorKeys();

    kb?.on("keydown-M", (ev: KeyboardEvent) => {
      if (ev.shiftKey) { ev.preventDefault(); this.toggleMusic(); }
    });
    kb?.on("keydown-TAB", (ev: KeyboardEvent) => { ev.preventDefault(); this.moveFocus(ev.shiftKey ? -1 : 1); });
    kb?.on("keydown-ENTER", () => this.activateFocused());
    kb?.on("keydown-SPACE", () => this.activateFocused());
    kb?.on("keydown-ESC", () => { if (this.activePanel !== "none") this.closePanel(); else if (this.plantMode) { this.plantMode = false; this.renderAll(); } });
    kb?.on("keydown-ONE", () => this.selectSeed("neon"));
    kb?.on("keydown-TWO", () => this.selectSeed("cyber"));
    kb?.on("keydown-E", () => { if (this.farmerSelected) this.openContextPanel(); });
    kb?.on("keydown-P", () => { if (this.farmerSelected) this.togglePlantMode(); });
    kb?.on("keydown-H", () => this.onRest());
    kb?.on("keydown-B", () => this.openPanel("buy"));
    kb?.on("keydown-N", () => this.openPanel("status"));
    kb?.on("keydown-PLUS", () => this.adjustZoom(1));
    kb?.on("keydown-MINUS", () => this.adjustZoom(-1));
    kb?.on("keydown-OPEN_BRACKET", () => this.adjustZoom(-1));
    kb?.on("keydown-CLOSED_BRACKET", () => this.adjustZoom(1));

    this.input.on("wheel", (_pointer: Phaser.Input.Pointer, _gos: Phaser.GameObjects.GameObject[], _dx: number, dy: number, _dz: number, event: WheelEvent) => {
      // Zoom with Ctrl+wheel (or trackpad pinch gesture reported as ctrlKey).
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (dy < 0) this.adjustZoom(1);
      else if (dy > 0) this.adjustZoom(-1);
    });

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      soundManager.unlock();
      soundManager.playMusic("theme");
      this.pointerDownField = this.isPointerInField(pointer) && this.activePanel === "none";
      this.pointerDragCamera = false;
      this.pointerDownX = pointer.x;
      this.pointerDownY = pointer.y;
      this.cameraDragStartX = this.cameras.main.scrollX;
      this.cameraDragStartY = this.cameras.main.scrollY;
      this.dragPlanting = false;
      this.dragVisited.clear();
      if (this.pointerDownField) {
        const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const cell = this.worldToCell(wp.x, wp.y);
        if (cell && isPlotCoordInBounds(cell.col, cell.row)) {
          const plot = this.getPlotAtCell(cell.col, cell.row);
          if (plot) {
            // Immediate select for responsiveness.
            this.selectedPlotId = plot.id;
            this.renderCursorOnly();
            this.renderInfo();

            // Only start plant-drag when in plant mode and clicking an empty plot.
            if (this.plantMode && this.farmerSelected && plot.state === "empty") {
              this.dragPlanting = true;
              this.tryPlantAtCell(cell.col, cell.row, false);
            }
          }
        }
      }
    });

    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      // Hover highlight for plot targeting (when not dragging camera)
      if (this.isPointerInField(pointer) && this.activePanel === "none") {
        const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const cell = this.worldToCell(wp.x, wp.y);
        const nextCol = cell ? cell.col : -1;
        const nextRow = cell ? cell.row : -1;
        if (nextCol !== this.hoverCol || nextRow !== this.hoverRow) {
          this.hoverCol = nextCol;
          this.hoverRow = nextRow;
        }
        // farmer hover state (rendered as a dedicated ring in renderCursorOnly,
        // so we don't wash out the pixel-art with a tint).
        if (this.playerSprite) {
          const bounds = this.playerSprite.getBounds();
          const over = bounds.contains(wp.x, wp.y);
          if (over !== this.farmerHover) {
            this.farmerHover = over;
            if (!this.farmerSelected) this.playerSprite.clearTint();
          }
        }
      } else if (this.hoverCol !== -1 || this.hoverRow !== -1) {
        this.hoverCol = -1;
        this.hoverRow = -1;
      }

      if (!pointer.isDown) return;
      const dx = pointer.x - this.pointerDownX;
      const dy = pointer.y - this.pointerDownY;
      const dist = Math.hypot(dx, dy);

      if (this.dragPlanting && this.isPointerInField(pointer)) {
        const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const cell = this.worldToCell(wp.x, wp.y);
        if (cell && isPlotCoordInBounds(cell.col, cell.row)) {
          this.tryPlantAtCell(cell.col, cell.row, true);
        }
        return;
      }

      if (this.pointerDownField && dist > this.dragThresholdPx) {
        this.pointerDragCamera = true;
        // Move camera opposite to drag direction.
        this.cameras.main.scrollX = this.cameraDragStartX - dx / this.cameras.main.zoom;
        this.cameras.main.scrollY = this.cameraDragStartY - dy / this.cameras.main.zoom;
      }
    });

    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      const wasDrag = this.pointerDragCamera || (this.dragPlanting && this.dragVisited.size > 0);
      const inField = this.isPointerInField(pointer);
      const didPlantDrag = this.dragPlanting;
      this.pointerDownField = false;
      this.pointerDragCamera = false;
      this.dragPlanting = false;
      this.dragVisited.clear();
      if (wasDrag) return;
      if (this.activePanel !== "none") return; // panel handles its own clicks
      if (!inField) return;
      // If we already planted on pointerdown in plant mode, don't double-handle.
      if (didPlantDrag) return;
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.handleFieldClick(wp.x, wp.y);
    });

    // Farmer hover tint is handled via bounds check on pointer move (lightweight).
  }

  private onShutdown(): void {
    this.cropSprites.forEach((s) => s.destroy());
    this.cropSprites.clear();
    // Do not dispose the shared soundManager here (it's a module singleton),
    // but stop any per-scene references.
  }

  private isPointerInField(pointer: Phaser.Input.Pointer): boolean {
    return pointer.x >= FIELD_VIEW.x && pointer.x <= FIELD_VIEW.x + FIELD_VIEW.w
      && pointer.y >= FIELD_VIEW.y && pointer.y <= FIELD_VIEW.y + FIELD_VIEW.h;
  }

  private worldToCell(worldX: number, worldY: number): { col: number; row: number } | null {
    const dx = worldX - WORLD_ORIGIN_X;
    const dy = worldY - WORLD_ORIGIN_Y;
    // inverse isometric
    const colF = (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2;
    const rowF = (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2;
    // Try nearest candidates (floor/ceil) and pick the one whose diamond contains the point.
    const candidates = [
      { col: Math.floor(colF), row: Math.floor(rowF) },
      { col: Math.ceil(colF), row: Math.floor(rowF) },
      { col: Math.floor(colF), row: Math.ceil(rowF) },
      { col: Math.ceil(colF), row: Math.ceil(rowF) },
    ];
    let best: { col: number; row: number; d: number } | null = null;
    for (const c of candidates) {
      if (c.col < 0 || c.row < 0 || c.col >= GRID_COLS || c.row >= GRID_ROWS) continue;
      const p = this.cellToWorld(c.col, c.row);
      const localDx = Math.abs(worldX - p.x) / (TILE_W / 2);
      const localDy = Math.abs(worldY - p.y) / (TILE_H / 2);
      const d = localDx + localDy; // diamond metric
      if (d <= 1.05) {
        if (!best || d < best.d) best = { col: c.col, row: c.row, d };
      }
    }
    if (best) return { col: best.col, row: best.row };
    // fallback to rounded cell if within bounds
    const col = Math.round(colF);
    const row = Math.round(rowF);
    if (col < 0 || row < 0 || col >= GRID_COLS || row >= GRID_ROWS) return null;
    const p = this.cellToWorld(col, row);
    const localDx = Math.abs(worldX - p.x) / (TILE_W / 2);
    const localDy = Math.abs(worldY - p.y) / (TILE_H / 2);
    if (localDx + localDy <= 1.25) return { col, row };
    return null;
  }

  private cellToWorld(col: number, row: number): { x: number; y: number } {
    const x = WORLD_ORIGIN_X + (col - row) * (TILE_W / 2);
    const y = WORLD_ORIGIN_Y + (col + row) * (TILE_H / 2);
    return { x, y };
  }

  private getPlotAtCell(col: number, row: number): Plot | null {
    const id = plotIdFor(col, row);
    return getPlot(this.state, id) ?? null;
  }

  private handleFieldClick(worldX: number, worldY: number): void {
    // Check farmer click first.
    const bounds = this.playerSprite.getBounds();
    if (bounds.contains(worldX, worldY)) {
      this.toggleFarmerSelection();
      return;
    }

    const cell = this.worldToCell(worldX, worldY);
    if (!cell) {
      // Clicked empty ground: deselect.
      this.deselectFarmer();
      return;
    }

    const plot = this.getPlotAtCell(cell.col, cell.row);
    if (!plot) {
      this.deselectFarmer();
      return;
    }

    // In plant mode, plant only on empty plots; otherwise fall back to normal interaction (water/harvest).
    if (this.plantMode && this.farmerSelected && plot.state === "empty") {
      this.tryPlantAtCell(cell.col, cell.row, false);
      return;
    }

    // Normal interaction: water / harvest / select plot / inspect
    this.onPlotAction(plot);
  }

  private toggleFarmerSelection(): void {
    if (this.farmerSelected) this.deselectFarmer();
    else this.selectFarmer();
  }

  private selectFarmer(): void {
    this.farmerSelected = true;
    this.selectedPlotId = null;
    this.playerSprite.clearTint();
    soundManager.play("farmer_select");
    this.setFeedback("Farmer selected.");
    this.renderAll();
  }

  private deselectFarmer(): void {
    if (!this.farmerSelected && !this.plantMode && !this.selectedPlotId) return;
    const wasSelected = this.farmerSelected;
    this.farmerSelected = false;
    this.plantMode = false;
    this.selectedPlotId = null;
    this.playerSprite.clearTint();
    if (wasSelected) soundManager.play("farmer_deselect");
    this.renderAll();
  }

  private pulsePlot(plotId: string, color: number): void {
    const coord = this.parsePlotCoord(plotId);
    if (!coord) return;
    const p = this.cellToWorld(coord.col, coord.row);
    const ring = this.add.graphics().setDepth(900);
    this.registerWorldObject(ring);
    // Ring hugs the exact tile footprint: no enlarged ellipse/circle offset.
    this.drawDiamond(ring, p.x, p.y, TILE_W, TILE_H, 0x000000, color, 1, 0);
    this.drawDiamond(ring, p.x, p.y, TILE_W - 3, TILE_H - 2, color, color, 0.35, 0.12);
    this.tweens.add({
      targets: ring,
      alpha: 0,
      duration: 260,
      ease: "Quad.Out",
      onComplete: () => ring.destroy(),
    });
  }

  private pulseCrop(plotId: string): void {
    const spr = this.cropSprites.get(plotId);
    if (!spr) return;
    this.tweens.killTweensOf(spr);
    spr.setScale(1);
    this.tweens.add({
      targets: spr,
      scaleX: 1.25,
      scaleY: 1.25,
      yoyo: true,
      duration: 120,
      ease: "Quad.Out",
    });
  }

  /** Floating pixel-art product icon over a plot (drop preview or actual harvest). */
  private spawnProductIcon(plotId: string, productId: ProductId, scale: number, rise: number, ttl: number, offsetX = 0): void {
    const coord = this.parsePlotCoord(plotId);
    if (!coord) return;
    const key = "icon_" + productId;
    if (!this.textures.exists(key)) return;
    const p = this.cellToWorld(coord.col, coord.row);
    const icon = this.add.image(p.x + offsetX, p.y - 24, key).setOrigin(0.5, 0.5).setDepth(1600).setScale(scale);
    this.registerWorldObject(icon);
    this.tweens.add({
      targets: icon,
      y: p.y - 24 - rise,
      alpha: 0,
      scale: scale * 1.2,
      duration: ttl,
      ease: "Cubic.Out",
      onComplete: () => icon.destroy(),
    });
  }

  /** A few subtle pixels where the seed was sown (first step, not a product preview). */
  private spawnPlantPixels(plotId: string): void {
    const coord = this.parsePlotCoord(plotId);
    if (!coord || !this.textures.exists("overlay_planted")) return;
    const p = this.cellToWorld(coord.col, coord.row);
    // Center the texture on the tile: the seed pixels sit at ~y=14 of a 24px
    // texture, so origin (0.5, 0.5) puts them on the diamond, not floating above it.
    const pixels = this.add.image(p.x, p.y, "overlay_planted").setOrigin(0.5, 0.5).setDepth(460);
    this.registerWorldObject(pixels);
    this.tweens.add({
      targets: pixels,
      alpha: 0,
      scale: 1.15,
      duration: 900,
      ease: "Quad.Out",
      onComplete: () => pixels.destroy(),
    });
  }

  private togglePlantMode(): void {
    if (!this.farmerSelected) {
      this.setFeedback("Select farmer first.");
      soundManager.play("blocked");
      return;
    }
    this.plantMode = !this.plantMode;
    this.setFeedback(this.plantMode ? `Plant mode ON (${this.selectedSeed}).` : "Plant mode OFF.");
    this.renderAll();
  }

  private selectSeed(seed: SeedId): void {
    this.selectedSeed = seed;
    soundManager.play("ui_button");
    this.renderAll();
  }

  private tryPlantAtCell(col: number, row: number, fromDrag: boolean): void {
    if (!isPlotCoordInBounds(col, row)) return;
    const key = `${col},${row}`;
    if (fromDrag && this.dragVisited.has(key)) return;
    if (fromDrag) this.dragVisited.add(key);

    const plot = this.getPlotAtCell(col, row);
    if (!plot) return;
    if (plot.state !== "empty") {
      if (!fromDrag) { this.setFeedback("Plot is not empty."); soundManager.play("blocked"); }
      return;
    }
    if (getItemCount(this.state.inventory, seedItemId(this.selectedSeed)) <= 0) {
      if (!fromDrag) { this.setFeedback(`No ${this.selectedSeed} seeds.`); soundManager.play("blocked"); }
      return;
    }
    const before = this.state;
    const outcome = plantCrop(before, plot.id, this.selectedSeed);
    if (!outcome.ok) {
      if (!fromDrag) { this.setFeedback(`Cannot plant: ${outcome.error}.`); soundManager.play("blocked"); }
      return;
    }
    this.selectedPlotId = plot.id;
    this.commitState(outcome.state);
    // Immediate visual feedback on plant.
    this.pulsePlot(plot.id, this.selectedSeed === "cyber" ? PALETTE.pulsePink : PALETTE.electricBlue);
    this.pulseCrop(plot.id);
    this.spawnPlantPixels(plot.id);
    soundManager.play(plantEventFor(this.selectedSeed));
    this.setFeedback(`Planted ${this.selectedSeed}. Water it, then go HOME to advance the day.`);
  }

  private onPlotAction(plot: Plot): void {
    this.selectedPlotId = plot.id;
    this.worldDirty = true;
    if (plot.state === "ready") {
      const outcome = harvestCrop(this.state, plot.id);
      if (!outcome.ok) { this.setFeedback(`Cannot harvest: ${outcome.error}.`); soundManager.play("blocked"); this.renderHud(); this.renderInfo(); this.renderWorld(); return; }
      this.commitState(outcome.state);
      this.pulsePlot(plot.id, PALETTE.goldenGlow);
      if (outcome.harvested) {
        this.lastHarvest = outcome.harvested;
        this.spawnProductIcon(plot.id, outcome.harvested, 1.6, 30, 1500);
        this.renderHud();
      }
      soundManager.play("harvest");
      this.setFeedback(outcome.harvested ? `Harvested ${PRODUCT_DEFINITIONS[outcome.harvested].label}!` : "Harvested.");
      return;
    }
    if (plot.state === "growing") {
      if (plot.watered) {
        this.setFeedback("Already watered. Advance day at HOME.");
        soundManager.play("blocked");
        this.renderHud(); this.renderInfo(); this.renderWorld();
        return;
      }
      const outcome = waterPlot(this.state, plot.id);
      if (!outcome.ok) {
        const msg = outcome.error === "no_energy" ? "No energy. Go HOME." : `Cannot water: ${outcome.error}.`;
        this.setFeedback(msg);
        soundManager.play("blocked");
        this.renderHud(); this.renderInfo(); this.renderWorld();
        return;
      }
      this.commitState(outcome.state);
      this.pulsePlot(plot.id, 0x3399ff);
      this.pulseCrop(plot.id);
      soundManager.play("water");
      this.setFeedback("Watered. Go HOME to advance day.");
      return;
    }
    // empty
    if (this.farmerSelected) {
      this.setFeedback("Empty plot. Press P to plant mode, then click/drag.");
    } else {
      this.setFeedback("Select the farmer to plant.");
    }
    this.renderHud();
    this.renderInfo();
    this.renderActionHints();
    this.renderWorld();
  }

  private onRest(): void {
    const before = this.state;
    const beforeMoney = before.economy.money;
    const beforeReadyIds = new Set(before.plots.filter((p) => p.state === "ready").map((p) => p.id));
    const wateredGrowingIds = before.plots.filter((p) => p.state === "growing" && p.watered).map((p) => p.id);

    const next = advanceDay(before);
    this.commitState(next);

    const maturedIds = next.plots
      .filter((p) => p.state === "ready" && !beforeReadyIds.has(p.id))
      .map((p) => p.id);
    const advancedIds = wateredGrowingIds.filter((id) => {
      const p = next.plots.find((x) => x.id === id);
      return p !== undefined && (p.state === "growing" || p.state === "ready");
    });
    const stillGrowing = next.plots.filter((p) => p.state === "growing").length;

    soundManager.play("ui_home");
    if (beforeMoney === 0) soundManager.play("day_advance_rescue");
    else soundManager.play("day_advance");

    // Visual feedback for day-advance growth.
    for (const id of advancedIds) this.pulseCrop(id);
    for (const id of maturedIds) this.pulsePlot(id, PALETTE.goldenGlow);

    // Brief camera nudge to make the day change noticeable.
    const cam = this.cameras.main;
    this.tweens.add({ targets: cam, zoom: this.zoomLevel * 1.03, duration: 120, yoyo: true, ease: "Sine.Out", onComplete: () => cam.setZoom(this.zoomLevel) });

    const parts: string[] = ["Day +1 at HOME. Energy restored."];
    if (beforeMoney === 0) parts.push("Rescue +$1.");
    if (maturedIds.length > 0) parts.push(maturedIds.length + " crop(s) READY to harvest.");
    else if (wateredGrowingIds.length > 0) parts.push(wateredGrowingIds.length + " crop(s) advanced.");
    else if (stillGrowing > 0) parts.push("Crops need water before they grow.");
    this.setFeedback(parts.join(" "));
    this.lastEnergyWarnEvent = null;
  }

  private openContextPanel(): void {
    // Open buy/sell/status depending on proximity/selection; default to buy.
    this.openPanel("buy");
  }

  private openPanel(name: PanelName): void {
    this.activePanel = name;
    if (name !== "none") soundManager.play(name === "status" ? "ui_panel_open" : "ui_terminal");
    this.renderAll();
    this.focusIndex = 0;
    this.renderFocus();
  }

  private closePanel(): void {
    if (this.activePanel === "none") return;
    this.activePanel = "none";
    soundManager.play("ui_panel_close");
    this.sellFocusTargets = [];
    this.renderAll();
  }

  private toggleMusic(): void {
    soundManager.toggleMusicMute();
    this.setFeedback(soundManager.musicLabel());
    this.renderHud();
    if (!soundManager.isMusicMuted()) soundManager.playMusic("theme");
  }

  private goToCasaAction(): void {
    if (!this.farmerSelected) { this.setFeedback("Select farmer first."); soundManager.play("blocked"); return; }
    soundManager.play("ui_home");
    this.setFeedback("At HOME. Press H to rest (day+).");
    this.renderAll();
  }

  private goToTerminalAction(): void {
    if (!this.farmerSelected) { this.setFeedback("Select farmer first."); soundManager.play("blocked"); return; }
    soundManager.play("ui_terminal");
    this.openPanel("buy");
  }

  private adjustZoom(delta: number): void {
    const next = clampInt(this.zoomLevel + delta, this.minZoom, this.maxZoom);
    if (next === this.zoomLevel) return;
    this.zoomLevel = next;
    this.cameras.main.setZoom(this.zoomLevel);
    this.renderHud();
  }

  private activateFocused(): void {
    const visible = this.visibleFocusTargets();
    const target = visible[this.focusIndex];
    if (!target || !target.enabled()) { soundManager.play("blocked"); return; }
    soundManager.play("ui_button");
    target.onActivate();
  }

  private canSellSelected(): boolean {
    if (!this.selectedProduct) return false;
    return getItemCount(this.state.inventory, productItemId(this.selectedProduct)) > 0;
  }

  private sellSelectedProduct(): void {
    if (!this.selectedProduct) { this.setFeedback("Select a product to sell."); soundManager.play("blocked"); return; }
    const count = getItemCount(this.state.inventory, productItemId(this.selectedProduct));
    if (count <= 0) { this.setFeedback("No stock to sell."); soundManager.play("blocked"); return; }
    const res = sellProduct(this.state, this.selectedProduct);
    if (!res.ok) { this.setFeedback("Cannot sell: " + res.error + "."); soundManager.play("blocked"); return; }
    this.commitState(res.state);
    soundManager.play("sell_product");
    this.setFeedback("Sold " + PRODUCT_DEFINITIONS[this.selectedProduct].label + " for $" + PRODUCT_DEFINITIONS[this.selectedProduct].sellPrice + ".");
    this.renderAll();
  }

  private sellAllSelectedProduct(): void {
    if (!this.selectedProduct) { this.setFeedback("Select a product to sell."); soundManager.play("blocked"); return; }
    const count = getItemCount(this.state.inventory, productItemId(this.selectedProduct));
    if (count <= 0) { this.setFeedback("No stock to sell."); soundManager.play("blocked"); return; }
    let next: GameState = this.state;
    let sold = 0;
    for (let i = 0; i < count; i++) {
      const r = sellProduct(next, this.selectedProduct);
      if (!r.ok) break;
      next = r.state;
      sold++;
    }
    if (sold === 0) { this.setFeedback("Cannot sell."); soundManager.play("blocked"); return; }
    this.commitState(next);
    soundManager.play("sell_product");
    this.setFeedback("Sold " + sold + "x " + PRODUCT_DEFINITIONS[this.selectedProduct].label + ".");
    this.renderAll();
  }

  private activatePanelAction(action: "a" | "b" | "c"): void {
    if (this.activePanel === "buy") {
      if (action === "a") this.buySeedAction("neon");
      else if (action === "b") this.buySeedAction("cyber");
      else this.closePanel();
      return;
    }
    if (this.activePanel === "sell") {
      if (action === "a") this.sellSelectedProduct();
      else if (action === "c") this.sellAllSelectedProduct();
      return;
    }
    if (this.activePanel === "status") {
      this.closePanel();
    }
  }

  private buySeedAction(seed: SeedId): void {
    const res = buySeed(this.state, seed);
    if (!res.ok) {
      this.setFeedback(res.error === "insufficient_funds" ? "Not enough money." : "Cannot buy: " + res.error + ".");
      soundManager.play("blocked");
      return;
    }
    this.commitState(res.state);
    soundManager.play("buy_seed");
    this.setFeedback("Bought 1 " + SEED_DEFINITIONS[seed].label + " seed.");
  }

  private setFeedback(message: string): void {
    this.feedbackText.setText(message);
    this.feedbackUntilMs = nowMs() + 2200;
  }

  private renderFeedback(now: number): void {
    if (this.feedbackUntilMs > 0 && now > this.feedbackUntilMs) {
      this.feedbackText.setText("");
      this.feedbackUntilMs = 0;
    }
  }

  private renderAll(): void {
    this.worldDirty = true;
    this.renderHud();
    this.renderInfo();
    this.renderActionHints();
    this.renderPanel();
    this.renderFocus();
    this.renderWorld();
    this.renderMinimap();
  }

  private renderHud(): void {
    const invNeon = getItemCount(this.state.inventory, seedItemId("neon"));
    const invCyber = getItemCount(this.state.inventory, seedItemId("cyber"));
    const energy = this.state.energy.current;
    const max = this.state.energy.max;
    const status = getEnergyStatus(this.state.energy);

    this.moneyText.setText(`$${this.state.economy.money}`);
    if (this.lastHarvest) {
      const key = "icon_" + this.lastHarvest;
      this.lastHarvestIcon.setTexture(this.textures.exists(key) ? key : "icon_apple").setVisible(true);
      this.lastHarvestText.setText("Last harvest:\n" + PRODUCT_DEFINITIONS[this.lastHarvest].label);
    } else {
      this.lastHarvestIcon.setVisible(false);
      this.lastHarvestText.setText("");
    }
    this.hudText.setText(
      `Day ${this.state.day} | Energy ${energy.toFixed(2)} / ${max.toFixed(0)} | ${this.state.plots.length} plots\n` +
      `Seeds  neon:${invNeon} cyber:${invCyber}   |   ${soundManager.label()}`
    );
    this.energyText.setText(`Energy ${energy.toFixed(2)} (${status})`);
    this.zoomText.setText(`Zoom x${this.zoomLevel}  ${this.plantMode ? "[PLANT MODE]" : ""}`);
    const musicMuted = soundManager.isMusicMuted();
    this.btnMusic.label.setText(soundManager.musicLabel());
    this.btnMusic.bg.setFillStyle(musicMuted ? 0x2a1a22 : 0x1a2f3f);
    this.btnMusic.bg.setStrokeStyle(1, musicMuted ? PALETTE.festiveRed : PALETTE.goldenGlow, 0.9);

    const ratio = max > 0 ? Phaser.Math.Clamp(energy / max, 0, 1) : 0;
    this.energyBarFill.width = 220 * ratio;
    const color = status === "green" ? 0x4dff88 : status === "yellow" ? 0xffd93d : 0xff6b6b;
    this.energyBarFill.setFillStyle(color);
    this.energyText.setColor(status === "green" ? "#4dff88" : status === "yellow" ? "#ffd93d" : "#ff6b6b");
    if (energy <= 0) this.warningText.setText("WARNING: Energy at 0. Go HOME to rest.");
    else if (status === "red") this.warningText.setText("WARNING: Low energy (<20%).");
    else this.warningText.setText("");

    this.renderSeedSelector(invNeon, invCyber);
  }

  private renderSeedSelector(invNeon: number, invCyber: number): void {
    this.btnSeedNeon.label.setText(`1 Neon (x${invNeon})`);
    this.btnSeedCyber.label.setText(`2 Cyber (x${invCyber})`);
    const neonSel = this.selectedSeed === "neon";
    const cyberSel = this.selectedSeed === "cyber";
    this.btnSeedNeon.bg.setFillStyle(neonSel ? 0x2f5f66 : 0x222233);
    this.btnSeedCyber.bg.setFillStyle(cyberSel ? 0x5f2f66 : 0x222233);
    this.btnSeedNeon.bg.setStrokeStyle(neonSel ? 2 : 1, neonSel ? PALETTE.electricBlue : PALETTE.softSnow, neonSel ? 1 : 0.45);
    this.btnSeedCyber.bg.setStrokeStyle(cyberSel ? 2 : 1, cyberSel ? PALETTE.pulsePink : PALETTE.softSnow, cyberSel ? 1 : 0.45);
  }

  private renderActionHints(): void {
    if (!this.farmerSelected) {
      this.actionHintText.setText("Click the farmer to select.\nThen use actions here.");
      this.setActionButtonsVisible(false);
      this.infoText.setVisible(true);
      return;
    }
    this.actionHintText.setText(this.plantMode
      ? "PLANT MODE: click/drag on empty plot.\nPress P or ESC to exit."
      : "Farmer selected. Choose an action.");
    this.setActionButtonsVisible(true);
    this.infoText.setVisible(false);
  }

  private setActionButtonsVisible(visible: boolean): void {
    const btns = [this.btnActionPlant, this.btnActionGoHome, this.btnActionGoTerminal];
    for (const b of btns) {
      b.bg.setVisible(visible); b.label.setVisible(visible);
      if (visible) b.bg.setInteractive({ useHandCursor: true }); else b.bg.disableInteractive();
    }
    this.btnActionPlant.label.setText(this.plantMode ? "Exit Plant Mode" : "Plant (mode)");
  }

  private ensureGround(): void {
    if (!this.groundGfx) {
      this.groundGfx = this.add.graphics().setDepth(0);
      this.registerWorldObject(this.groundGfx);
    }
    // Draw a simple static ground backdrop once (cheap), not 32k individual tiles.
    if (this.groundDrawn) return;
    this.groundGfx.clear();
    const top = this.cellToWorld(0, 0);
    const right = this.cellToWorld(GRID_COLS - 1, 0);
    const bottom = this.cellToWorld(GRID_COLS - 1, GRID_ROWS - 1);
    const left = this.cellToWorld(0, GRID_ROWS - 1);
    this.groundGfx.fillStyle(0x142417, 1);
    this.groundGfx.beginPath();
    this.groundGfx.moveTo(top.x, top.y - TILE_H / 2);
    this.groundGfx.lineTo(right.x + TILE_W / 2, right.y);
    this.groundGfx.lineTo(bottom.x, bottom.y + TILE_H / 2);
    this.groundGfx.lineTo(left.x - TILE_W / 2, left.y);
    this.groundGfx.closePath();
    this.groundGfx.fillPath();
    this.groundGfx.lineStyle(1, 0x2d5a2d, 0.45);
    this.groundGfx.strokePath();
    this.groundDrawn = true;
  }

  private renderCursorOnly(): void {
    if (!this.cursorGfx) return;
    this.cursorGfx.clear();
    // Hover highlight (makes selection easy without redrawing whole world)
    if (this.hoverCol >= 0 && this.hoverRow >= 0) {
      const p = this.cellToWorld(this.hoverCol, this.hoverRow);
      const plot = this.getPlotAtCell(this.hoverCol, this.hoverRow);
      const color = plot?.state === "ready" ? PALETTE.goldenGlow
        : plot?.state === "growing" ? (plot.watered ? 0x66ccff : 0x66ff99)
        : PALETTE.electricBlue;
      // Hover must match the exact clickable diamond (no oversized "circle/offset"):
      // same size as the tile, thin centered outline, very subtle fill.
      this.drawDiamond(this.cursorGfx, p.x, p.y, TILE_W, TILE_H, color, color, 1, 0.16);
      this.drawDiamond(this.cursorGfx, p.x, p.y, TILE_W + 2, TILE_H + 1, 0x000000, color, 0.9, 0.0);
    }
    // Selected plot highlight
    if (this.selectedPlotId) {
      const coord = this.parsePlotCoord(this.selectedPlotId);
      if (coord) {
        const p = this.cellToWorld(coord.col, coord.row);
        // Selection frame hugs the tile edge; no enlarged ring that reads as an offset circle.
        this.drawDiamond(this.cursorGfx, p.x, p.y, TILE_W + 2, TILE_H + 1, 0x000000, PALETTE.goldenGlow, 1, 0.0);
        this.drawDiamond(this.cursorGfx, p.x, p.y, TILE_W, TILE_H, PALETTE.goldenGlow, PALETTE.goldenGlow, 0.7, 0.1);
      }
    }
    // keep farmer position fresh
    const fp = this.cellToWorld(this.playerCol, this.playerRow);
    this.playerSprite.setPosition(fp.x, fp.y - 2);
    this.playerSprite.setDepth(1000 + Math.floor(this.playerRow));
    this.renderFarmerHighlight(fp.x, fp.y);
  }

  /** Strong, readable selection ring + arrow for the farmer (hover is subtler). */
  private renderFarmerHighlight(x: number, y: number): void {
    if (!this.farmerHighlightGfx) return;
    const g = this.farmerHighlightGfx;
    const arrow = this.farmerArrowGfx;
    g.clear();
    arrow.clear();
    if (!this.farmerSelected && !this.farmerHover) return;

    const selected = this.farmerSelected;
    // Animate only while selected so a hovered-but-unselected farmer stays calm.
    if (selected) this.farmerHighlightPhase += Math.min(this.game.loop.delta, 50) / 1000;
    const pulse = selected ? 0.5 + 0.5 * Math.sin(this.farmerHighlightPhase * 5) : 0;
    const color = selected ? PALETTE.goldenGlow : PALETTE.electricBlue;
    const baseAlpha = selected ? 0.9 : 0.5;

    // Ground ring drawn at the farmer's feet (matches isometric tile footprint).
    const ringW = TILE_W + 8 + pulse * 4;
    const ringH = TILE_H + 6 + pulse * 2;
    g.lineStyle(selected ? 3 : 2, color, baseAlpha);
    g.strokeEllipse(x, y, ringW, ringH);
    g.fillStyle(color, selected ? 0.12 + pulse * 0.10 : 0.06);
    g.fillEllipse(x, y, ringW - 4, ringH - 2);

    if (selected) {
      // Soft outer glow ring.
      g.lineStyle(1, color, 0.25 + pulse * 0.35);
      g.strokeEllipse(x, y, ringW + 8, ringH + 5);

      // Floating selection arrow above the farmer's head.
      const bob = Math.sin(this.farmerHighlightPhase * 5) * 2;
      const ay = y - 30 + bob;
      arrow.fillStyle(color, 0.95);
      arrow.fillTriangle(x, ay + 8, x - 5, ay - 2, x + 5, ay - 2);
      arrow.fillStyle(PALETTE.deepNight, 0.9);
      arrow.fillTriangle(x, ay + 5, x - 2.5, ay - 1, x + 2.5, ay - 1);
    }
  }

  private renderWorld(): void {
    if (!this.worldGfx || !this.cameras.main) return;
    this.ensureGround();
    this.worldGfx.clear();
    this.cursorGfx.clear();
    this.overlayGfx.clear();

    const drawn = new Set<string>();
    const drawPlot = (plot: Plot): void => {
      if (drawn.has(plot.id)) return;
      drawn.add(plot.id);
      const coord = this.parsePlotCoord(plot.id);
      if (!coord) return;
      const p = this.cellToWorld(coord.col, coord.row);
      const isSelected = plot.id === this.selectedPlotId;
      const fill = plotFillColor(plot);
      const alpha = plot.state === "empty" ? 0.18 : 0.82;
      const stroke = isSelected ? PALETTE.electricBlue : (plot.state === "ready" ? PALETTE.goldenGlow : 0x88aa88);
      const strokeAlpha = isSelected ? 1 : (plot.state === "ready" ? 0.95 : 0.75);
      this.drawDiamond(this.worldGfx, p.x, p.y, TILE_W, TILE_H, fill, stroke, strokeAlpha, alpha);

      if (plot.watered && plot.state === "growing") {
        this.syncWaterSprite(plot, p.x, p.y);
      }
      if (plot.state === "ready") {
        this.drawDiamond(this.overlayGfx, p.x, p.y, TILE_W + 4, TILE_H + 2, 0x000000, PALETTE.goldenGlow, 0.95, 0.0);
      }
      this.syncCropSprite(plot, p.x, p.y);
    };

    // Draw only active plots (small set), not the full 32k grid.
    for (const plotId of this.activePlotIds) {
      const plot = this.getPlotById(plotId);
      if (plot) drawPlot(plot);
    }
    // Draw selected empty plot for context.
    if (this.selectedPlotId && !drawn.has(this.selectedPlotId)) {
      const selected = this.getPlotById(this.selectedPlotId);
      if (selected) drawPlot(selected);
    }
    // Draw hovered plot for targeting.
    if (this.hoverCol >= 0 && this.hoverRow >= 0) {
      const hover = this.getPlotAtCell(this.hoverCol, this.hoverRow);
      if (hover) drawPlot(hover);
    }

    // Remove sprites for plots that are no longer planted.
    for (const [plotId, spr] of this.cropSprites.entries()) {
      const plot = this.getPlotById(plotId);
      if (!plot || plot.state === "empty" || !plot.cropId) {
        spr.destroy();
        this.cropSprites.delete(plotId);
      }
    }
    // Drop watering sprites once the plot is no longer watered (e.g. after HOME).
    for (const [plotId, spr] of this.waterSprites.entries()) {
      const plot = this.getPlotById(plotId);
      if (!plot || !plot.watered || plot.state !== "growing") {
        spr.destroy();
        this.waterSprites.delete(plotId);
      }
    }

    this.renderCursorOnly();
    this.worldDirty = false;
  }

  private drawDiamond(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, fill: number, stroke: number, strokeAlpha: number, fillAlpha = 1): void {
    const hw = w / 2;
    const hh = h / 2;
    g.fillStyle(fill, fillAlpha);
    g.lineStyle(1, stroke, strokeAlpha);
    g.beginPath();
    g.moveTo(cx, cy - hh);
    g.lineTo(cx + hw, cy);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx - hw, cy);
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  private parsePlotCoord(plotId: string): { col: number; row: number } | null {
    const m = /^plot-(\d+)-(\d+)$/.exec(plotId);
    if (!m) return null;
    return { col: Number(m[1]), row: Number(m[2]) };
  }

  private syncCropSprite(plot: Plot, x: number, y: number): void {
    const existing = this.cropSprites.get(plot.id);
    if (plot.state === "empty" || !plot.cropId) {
      if (existing) { existing.destroy(); this.cropSprites.delete(plot.id); }
      return;
    }
    const texKey = this.textureKeyForCrop(plot.cropId, plot.state, plot.stage);
    if (!this.textures.exists(texKey)) {
      if (existing) { existing.destroy(); this.cropSprites.delete(plot.id); }
      return;
    }
    if (existing) {
      if (existing.texture.key !== texKey) existing.setTexture(texKey);
      existing.setPosition(x, y - 6);
    } else {
      const img = this.add.image(x, y - 6, texKey);
      img.setOrigin(0.5, 1);
      img.setDepth(500);
      this.cropSprites.set(plot.id, img);
      this.registerWorldObject(img);
    }
  }

  private syncWaterSprite(plot: Plot, x: number, y: number): void {
    const texKey = plot.stage >= 1 ? "overlay_watered_2" : "overlay_watered_1";
    const existing = this.waterSprites.get(plot.id);
    if (!this.textures.exists(texKey)) {
      if (existing) { existing.destroy(); this.waterSprites.delete(plot.id); }
      return;
    }
    if (existing) {
      if (existing.texture.key !== texKey) existing.setTexture(texKey);
      existing.setPosition(x, y - 2);
    } else {
      const img = this.add.image(x, y - 2, texKey);
      img.setOrigin(0.5, 1);
      img.setDepth(450); // above tile, below crop
      this.waterSprites.set(plot.id, img);
      this.registerWorldObject(img);
    }
  }

  private textureKeyForCrop(cropId: SeedId, state: Plot["state"], stage: number): string {
    // Visual progression: growing stage 0/1 use early sprites, ready uses final sprite.
    if (state === "ready") return `crop_${cropId}_2`;
    if (state === "growing") return `crop_${cropId}_${stage >= 1 ? "1" : "0"}`;
    return `crop_${cropId}_0`;
  }


  private renderInfo(): void {
    const selected = this.selectedPlotId ? this.getPlotById(this.selectedPlotId) : null;
    const lines: string[] = [];
    lines.push(this.farmerSelected ? "Farmer: SELECTED" : "Farmer: (click to select)");
    lines.push("Mode: " + (this.plantMode ? "PLANT" : "normal"));
    lines.push("");
    if (selected) {
      const coord = this.parsePlotCoord(selected.id);
      lines.push("Plot: " + (coord ? coord.col + "," + coord.row : selected.id));
      lines.push("State: " + selected.state);
      lines.push("Crop: " + (selected.cropId ?? "-"));
      lines.push("Watered: " + (selected.watered ? "yes" : "no"));
      lines.push("Stage: " + selected.stage);
      lines.push("");
      lines.push(this.hintForPlot(selected));
    } else {
      lines.push("No plot selected.");
      lines.push("Click a plot to inspect.");
      lines.push("");
      lines.push("HOME: rest (day +1, energy full)");
      lines.push("TERMINAL: buy/sell");
    }
    this.infoText.setText(lines.join("\n"));
  }

  private hintForPlot(plot: Plot): string {
    if (plot.state === "empty") return "Empty: select farmer + Plant mode, then click/drag.";
    if (plot.state === "growing") {
      if (plot.watered) return "Watered (stage " + (plot.stage + 1) + "/2). Go HOME to advance day.";
      return "Growing (stage " + (plot.stage + 1) + "/2). Click to water, then go HOME.";
    }
    return "READY: click to harvest.";
  }

  private getPlotById(plotId: string): Plot | null {
    return getPlot(this.state, plotId) ?? null;
  }

  private renderPanel(): void {
    const visible = this.activePanel !== "none";
    this.setPanelVisible(visible);
    if (!visible) return;
    const tabBuyActive = this.activePanel === "buy";
    const tabSellActive = this.activePanel === "sell";
    this.panelTabBuy.bg.setFillStyle(tabBuyActive ? 0x2f5f66 : 0x222233);
    this.panelTabSell.bg.setFillStyle(tabSellActive ? 0x5f2f66 : 0x222233);
    this.panelTabBuy.bg.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    this.panelTabBuy.label.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    this.panelTabSell.bg.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    this.panelTabSell.label.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    this.panelActionA.bg.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    this.panelActionA.label.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    this.panelActionB.bg.setVisible(this.activePanel === "buy");
    this.panelActionB.label.setVisible(this.activePanel === "buy");
    this.panelActionC.bg.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    this.panelActionC.label.setVisible(this.activePanel === "buy" || this.activePanel === "sell");
    if (this.activePanel === "buy") this.renderBuyPanel();
    else if (this.activePanel === "sell") this.renderSellPanel();
    else if (this.activePanel === "status") this.renderStatusPanel();
  }

  private renderBuyPanel(): void {
    this.panelTitle.setText("TERMINAL - BUY SEEDS");
    const lines: string[] = [];
    lines.push("Money: $" + this.state.economy.money);
    lines.push("");
    for (const def of Object.values(SEED_DEFINITIONS)) {
      const owned = getItemCount(this.state.inventory, seedItemId(def.id));
      lines.push(def.label + " seed  |  cost $" + def.seedCost + "  |  owned: " + owned);
      lines.push("  drops: " + def.drops.join(", "));
    }
    lines.push("");
    lines.push("Select action below to buy 1 seed.");
    this.panelBody.setText(lines.join("\n"));
    this.panelActionA.label.setText("Buy Neon ($5)");
    this.panelActionB.label.setText("Buy Cyber ($7)");
    this.panelActionC.label.setText("Close");
    this.layoutPanelButtons(["a", "b", "c"]);
  }

  private renderSellPanel(): void {
    this.panelTitle.setText("TERMINAL - SELL PRODUCTS");
    const lines: string[] = [];
    lines.push("Money: $" + this.state.economy.money);
    lines.push("");
    lines.push("Click a product row, then sell 1 / sell all.");
    this.panelBody.setText(lines.join("\n"));
    this.sellFocusTargets = [];
    const startY = 260;
    const rowH = 24;
    const defs = Object.values(PRODUCT_DEFINITIONS);
    if (!this.selectedProduct && defs.length > 0) { const first = defs[0]; if (first) this.selectedProduct = first.id; }
    defs.forEach((def, i) => {
      const y = startY + i * rowH;
      const count = getItemCount(this.state.inventory, productItemId(def.id));
      const selected = this.selectedProduct === def.id;
      const bg = this.add.rectangle(400, y + 10, 500, 22, selected ? 0x2f2f55 : 0x1a1a28, 0.9)
        .setStrokeStyle(1, selected ? PALETTE.goldenGlow : 0x555566, selected ? 1 : 0.6)
        .setDepth(32).setScrollFactor(0).setInteractive({ useHandCursor: true });
      const iconKey = "icon_" + def.id;
      const icon = this.add.image(165, y + 10, iconKey).setDepth(33).setScrollFactor(0).setScale(1);
      if (!this.textures.exists(iconKey)) { icon.setVisible(false); }
      const label = this.add.text(185, y + 2, def.label.padEnd(14) + " price $" + String(def.sellPrice).padEnd(3) + "  owned: " + count, {
        fontFamily: "monospace", fontSize: "12px", color: count > 0 ? hex(PALETTE.softSnow) : "#888899",
      }).setDepth(33).setScrollFactor(0);
      bg.on("pointerdown", (p: Phaser.Input.Pointer) => { p.event?.stopPropagation?.(); this.selectedProduct = def.id; soundManager.play("ui_button"); this.renderPanel(); this.renderFocus(); });
      this.sellRowHits.push({ bg, label, icon, productId: def.id });
      this.registerUiObject(bg); this.registerUiObject(icon); this.registerUiObject(label);
      const productId = def.id;
      this.sellFocusTargets.push({
        id: "sell-row-" + def.id, getRect: () => bg, getLabel: () => label,
        onActivate: () => { this.selectedProduct = productId; this.renderPanel(); },
        enabled: () => true, visible: () => this.activePanel === "sell",
      });
    });
    const selectedDef = this.selectedProduct ? PRODUCT_DEFINITIONS[this.selectedProduct] : null;
    const selectedCount = this.selectedProduct ? getItemCount(this.state.inventory, productItemId(this.selectedProduct)) : 0;
    this.panelActionA.label.setText(selectedDef ? "Sell 1 (" + selectedDef.label + ")" : "Sell 1");
    this.panelActionC.label.setText(selectedDef ? "Sell all (" + selectedCount + ")" : "Sell all");
    this.panelActionA.bg.setAlpha(selectedCount > 0 ? 1 : 0.5);
    this.panelActionC.bg.setAlpha(selectedCount > 0 ? 1 : 0.5);
    this.layoutPanelButtons(["a", "c"]);
  }

  private renderStatusPanel(): void {
    this.panelTitle.setText("STATUS");
    const lines: string[] = [];
    lines.push("Money: $" + this.state.economy.money);
    lines.push("Day: " + this.state.day);
    lines.push("Energy: " + this.state.energy.current.toFixed(2) + " / " + this.state.energy.max.toFixed(0) + " (" + getEnergyStatus(this.state.energy) + ")");
    lines.push("");
    lines.push("Inventory (seeds):");
    for (const def of Object.values(SEED_DEFINITIONS)) lines.push("  " + def.label + ": " + getItemCount(this.state.inventory, seedItemId(def.id)));
    lines.push("Inventory (products):");
    for (const def of Object.values(PRODUCT_DEFINITIONS)) lines.push("  " + def.label + ": " + getItemCount(this.state.inventory, productItemId(def.id)));
    lines.push("");
    lines.push("Plots: " + this.state.plots.length + " total");
    const growing = this.state.plots.filter((p) => p.state === "growing").length;
    const ready = this.state.plots.filter((p) => p.state === "ready").length;
    const empty = this.state.plots.filter((p) => p.state === "empty").length;
    lines.push("  empty:" + empty + " growing:" + growing + " ready:" + ready);
    this.panelBody.setText(lines.join("\n"));
    this.panelActionA.label.setText("Close");
    this.panelActionA.bg.setVisible(true); this.panelActionA.label.setVisible(true);
    this.panelActionB.bg.setVisible(false); this.panelActionB.label.setVisible(false);
    this.panelActionC.bg.setVisible(false); this.panelActionC.label.setVisible(false);
    this.layoutPanelButtons(["a"]);
  }

  private layoutPanelButtons(which: Array<"a" | "b" | "c">): void {
    const configs: Record<"a" | "b" | "c", Btn> = { a: this.panelActionA, b: this.panelActionB, c: this.panelActionC };
    const startX = 150; const gap = 10; let x = startX;
    for (const key of which) {
      const b = configs[key]; const w = b.bg.width;
      b.bg.setPosition(x + w / 2, 491); b.label.setPosition(x + w / 2, 491);
      x += w + gap; b.bg.setVisible(true); b.label.setVisible(true); b.bg.setInteractive({ useHandCursor: true });
    }
  }

  private renderMinimap(): void {
    this.minimapGfx.clear();
    const mm = this.minimap;
    const scaleX = mm.w / GRID_COLS;
    const scaleY = mm.h / GRID_ROWS;
    // Draw only active plots (non-empty) to keep it cheap.
    for (const plotId of this.activePlotIds) {
      const plot = this.getPlotById(plotId);
      if (!plot || plot.state === "empty") continue;
      const coord = this.parsePlotCoord(plot.id);
      if (!coord) continue;
      const x = mm.x + coord.col * scaleX;
      const y = mm.y + coord.row * scaleY;
      const color = plot.state === "ready" ? 0xffd93d : (plot.watered ? 0x3399ff : 0x33aa66);
      this.minimapGfx.fillStyle(color, 0.95);
      this.minimapGfx.fillRect(x, y, Math.max(1, scaleX), Math.max(1, scaleY));
    }
    // player marker
    const px = mm.x + this.playerCol * scaleX + scaleX / 2;
    const py = mm.y + this.playerRow * scaleY + scaleY / 2;
    this.minimapGfx.fillStyle(0xff00ff, 1);
    this.minimapGfx.fillCircle(px, py, 2.5);
    // viewport rectangle
    const cam = this.cameras.main;
    const view = cam.worldView;
    const topLeft = this.worldToCellFloat(view.x, view.y);
    const botRight = this.worldToCellFloat(view.x + view.width, view.y + view.height);
    const vx = mm.x + clampInt(Math.floor(topLeft.col), 0, GRID_COLS) * scaleX;
    const vy = mm.y + clampInt(Math.floor(topLeft.row), 0, GRID_ROWS) * scaleY;
    const vw = (clampInt(Math.ceil(botRight.col), 0, GRID_COLS) - clampInt(Math.floor(topLeft.col), 0, GRID_COLS)) * scaleX;
    const vh = (clampInt(Math.ceil(botRight.row), 0, GRID_ROWS) - clampInt(Math.floor(topLeft.row), 0, GRID_ROWS)) * scaleY;
    this.minimapGfx.lineStyle(1, 0x00ffff, 0.9);
    this.minimapGfx.strokeRect(vx, vy, Math.max(4, vw), Math.max(4, vh));
  }

  private worldToCellFloat(worldX: number, worldY: number): { col: number; row: number } {
    const dx = worldX - WORLD_ORIGIN_X;
    const dy = worldY - WORLD_ORIGIN_Y;
    const colF = (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2;
    const rowF = (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2;
    return { col: colF, row: rowF };
  }

  private handlePlayerMovement(delta: number): void {
    if (this.activePanel !== "none") { this.setPlayerIdle(); return; }
    const speed = 0.010; // cells per ms
    let dc = 0; let dr = 0;
    const left = this.keyA?.isDown || this.cursors?.left?.isDown;
    const right = this.keyD?.isDown || this.cursors?.right?.isDown;
    const up = this.keyW?.isDown || this.cursors?.up?.isDown;
    const down = this.keyS?.isDown || this.cursors?.down?.isDown;
    if (left) dc -= 1; if (right) dc += 1; if (up) dr -= 1; if (down) dr += 1;
    if (dc === 0 && dr === 0) { this.setPlayerIdle(); return; }
    const len = Math.hypot(dc, dr) || 1;
    const move = speed * delta;
    this.playerCol = Phaser.Math.Clamp(this.playerCol + (dc / len) * move, 0, GRID_COLS - 1);
    this.playerRow = Phaser.Math.Clamp(this.playerRow + (dr / len) * move, 0, GRID_ROWS - 1);
    if (dr < 0 && Math.abs(dr) >= Math.abs(dc)) this.playerFacing = "up";
    else if (dr > 0 && Math.abs(dr) >= Math.abs(dc)) this.playerFacing = "down";
    else this.playerFacing = "side";
    if (this.playerFacing === "side") { this.playerSprite.setFlipX(dc < 0); } else { this.playerSprite.setFlipX(false); }
    const animKey = "anim_farmer_" + this.playerFacing + "_walk";
    if (this.anims.exists(animKey)) {
      if (this.playerSprite.anims.currentAnim?.key !== animKey || !this.playerSprite.anims.isPlaying) this.playerSprite.play(animKey);
    }
    this.playerMoving = true;
    const fp = this.cellToWorld(this.playerCol, this.playerRow);
    const cam = this.cameras.main;
    cam.scrollX += (fp.x - cam.midPoint.x) * 0.12;
    cam.scrollY += (fp.y - cam.midPoint.y) * 0.12;
  }

  private setPlayerIdle(): void {
    if (!this.playerSprite) return;
    if (!this.playerMoving) {
      const idleKey = "anim_farmer_" + this.playerFacing + "_idle";
      if (this.anims.exists(idleKey) && this.playerSprite.anims.currentAnim?.key !== idleKey) this.playerSprite.play(idleKey);
      return;
    }
    this.playerMoving = false;
    const idleKey = "anim_farmer_" + this.playerFacing + "_idle";
    if (this.anims.exists(idleKey)) this.playerSprite.play(idleKey);
    else { this.playerSprite.anims.stop(); const tex = "farmer_" + this.playerFacing + "_idle"; if (this.textures.exists(tex)) this.playerSprite.setTexture(tex); }
  }

  private renderDebugOverlay(): void {
    if (!DEBUG_ENABLED) { if (this.debugText.visible) this.debugText.setVisible(false); return; }
    const now = Date.now();
    if (now - this.lastDebugCheck < 250) return;
    this.lastDebugCheck = now;
    if (!this.debugText.visible) this.debugText.setVisible(true);
    const lines = [
      "DEBUG ON",
      "fps: " + Math.round(this.game.loop.actualFps),
      "pointer: " + this.input.activePointer.x.toFixed(0) + "," + this.input.activePointer.y.toFixed(0),
      "player(col,row): " + this.playerCol.toFixed(2) + "," + this.playerRow.toFixed(2),
      "zoom: " + this.zoomLevel,
      "panel: " + this.activePanel,
      "plantMode: " + this.plantMode,
      "selectedPlot: " + (this.selectedPlotId ?? "-"),
      "energy: " + this.state.energy.current.toFixed(2),
      "day: " + this.state.day,
    ];
    this.debugText.setText(lines.join("\n"));
  }

  private isUiObject(obj: Phaser.GameObjects.GameObject): boolean {
    // UI objects are created with scrollFactor(0,0). World objects use default (1,1).
    const o = obj as unknown as { scrollFactorX?: number; scrollFactorY?: number };
    return o.scrollFactorX === 0 && o.scrollFactorY === 0;
  }

  private setupUiCamera(): void {
    // World camera: clipped to the field viewport (zoom/pan).
    const worldCam = this.cameras.main;
    worldCam.setViewport(FIELD_VIEW.x, FIELD_VIEW.y, FIELD_VIEW.w, FIELD_VIEW.h);
    worldCam.setZoom(this.zoomLevel);
    const start = this.cellToWorld(this.playerCol, this.playerRow);
    worldCam.centerOn(start.x, start.y);

    // UI camera: full-screen fixed overlay.
    this.uiCam = this.cameras.add(0, 0, UI_WIDTH, UI_HEIGHT);
    this.uiCam.setScroll(0, 0);
    this.uiCam.setName('ui');

    this.applyCameraIgnores();
  }

  private applyCameraIgnores(): void {
    if (!this.uiCam) return;
    const worldCam = this.cameras.main;
    const uiObjs: Phaser.GameObjects.GameObject[] = [];
    const worldObjs: Phaser.GameObjects.GameObject[] = [];
    for (const obj of this.children.list) {
      if (this.isUiObject(obj)) uiObjs.push(obj);
      else worldObjs.push(obj);
    }
    worldCam.ignore(uiObjs);
    this.uiCam.ignore(worldObjs);
  }

  private registerWorldObject(obj: Phaser.GameObjects.GameObject): void {
    if (this.uiCam) this.uiCam.ignore(obj);
  }

  private registerUiObject(obj: Phaser.GameObjects.GameObject): void {
    if (this.uiCam) this.cameras.main.ignore(obj);
  }
}
