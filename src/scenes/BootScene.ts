import Phaser from "phaser";
import { soundManager } from "../audio/index.ts";
import { DEBUG_ENABLED } from "../config/debug.ts";
import { PALETTE, TEXT_STYLES, UI_HEIGHT, UI_WIDTH, hex } from "../ui/theme.ts";
import { GAME_SCENE_KEY } from "./GameScene.ts";

export const BOOT_SCENE_KEY = "BootScene";

interface BootSnowflake {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftAmp: number;
  driftPhase: number;
  alpha: number;
  tint: number;
}

interface TwinkleLight {
  x: number;
  y: number;
  color: number;
  phase: number;
  radius: number;
}

const SNOW_COUNT = 46;
const FARMER_MIN_X = 210;
const FARMER_MAX_X = 590;
const FARMER_GROUND_Y = 368;
const FARMER_SPEED_PX_S = 62;

/**
 * Animated Home / welcome screen (800x600, English-only, memory-only session).
 * No business logic here; only visual ambiance, audio unlock, and scene launch.
 */
export class BootScene extends Phaser.Scene {
  private startButton!: Phaser.GameObjects.Rectangle;
  private startLabel!: Phaser.GameObjects.Text;
  private farmerSprite!: Phaser.GameObjects.Sprite;
  private farmerShadow!: Phaser.GameObjects.Ellipse;
  private farmerDir: 1 | -1 = 1;
  private snowGfx!: Phaser.GameObjects.Graphics;
  private lightsGfx!: Phaser.GameObjects.Graphics;
  private snowflakes: BootSnowflake[] = [];
  private fairyLights: TwinkleLight[] = [];
  private stars: Array<{ x: number; y: number; size: number; phase: number }> = [];
  private elapsedSec = 0;
  private starting = false;

  public constructor() {
    super(BOOT_SCENE_KEY);
  }

  public preload(): void {
    // Pixel-art assets (generated deterministically by scripts/gen_pixel_art.py)
    const base = "assets/pixel";
    this.load.image("tile_ground", `${base}/tile_ground.png`);
    this.load.image("tile_empty", `${base}/tile_empty.png`);
    this.load.image("overlay_watered", `${base}/overlay_watered.png`);
    this.load.image("overlay_watered_1", `${base}/overlay_watered_1.png`);
    this.load.image("overlay_watered_2", `${base}/overlay_watered_2.png`);
    this.load.image("overlay_planted", `${base}/overlay_planted.png`);
    this.load.image("icon_seed_neon", `${base}/icon_seed_neon.png`);
    this.load.image("icon_seed_cyber", `${base}/icon_seed_cyber.png`);
    this.load.image("icon_apple", `${base}/icon_apple.png`);
    this.load.image("icon_grape", `${base}/icon_grape.png`);
    this.load.image("icon_strawberries", `${base}/icon_strawberries.png`);
    this.load.image("icon_xmas_boots", `${base}/icon_xmas_boots.png`);
    this.load.image("icon_tree", `${base}/icon_tree.png`);
    this.load.image("icon_candy_cane", `${base}/icon_candy_cane.png`);
    this.load.image("icon_casa", `${base}/icon_casa.png`);
    this.load.image("icon_terminal", `${base}/icon_terminal.png`);
    for (const dir of ["down", "up", "side"] as const) {
      this.load.image(`farmer_${dir}_idle`, `${base}/farmer_${dir}_idle.png`);
      for (let i = 0; i < 4; i += 1) {
        this.load.image(`farmer_${dir}_walk_${i}`, `${base}/farmer_${dir}_walk_${i}.png`);
      }
    }
    for (const seed of ["neon", "cyber"] as const) {
      for (const stage of ["growing0", "growing1", "ready"] as const) {
        this.load.image(`crop_${seed}_${stage}`, `${base}/crop_${seed}_${stage}.png`);
      }
    }
  }

  public create(): void {
    this.starting = false;
    this.elapsedSec = 0;
    this.farmerDir = 1;
    this.cameras.main.setBackgroundColor(PALETTE.deepNight);

    // Background frame and layered winter night backdrop.
    this.add
      .rectangle(UI_WIDTH / 2, UI_HEIGHT / 2, UI_WIDTH - 36, UI_HEIGHT - 36)
      .setFillStyle(0x0d0f1a, 1)
      .setStrokeStyle(2, PALETTE.electricBlue, 0.85)
      .setDepth(0);

    // Subtle sky bands for cozy cyberpunk night depth.
    this.add.rectangle(UI_WIDTH / 2, 130, UI_WIDTH - 40, 220, 0x121629, 0.9).setDepth(0);
    this.add.rectangle(UI_WIDTH / 2, 260, UI_WIDTH - 40, 90, 0x181b33, 0.65).setDepth(0);

    // Deterministic pixel stars + festive fairy-light string across the top edge.
    this.initBackdropData();
    this.lightsGfx = this.add.graphics().setDepth(2);

    // Distant snow hills & crisp snowy ground strip.
    const groundGfx = this.add.graphics().setDepth(1);
    groundGfx.fillStyle(0x1a2638, 1);
    groundGfx.fillRect(20, 326, UI_WIDTH - 40, 74);
    groundGfx.fillStyle(0x243449, 1);
    groundGfx.fillTriangle(80, 326, 200, 290, 340, 326);
    groundGfx.fillTriangle(300, 326, 460, 282, 620, 326);
    groundGfx.fillTriangle(520, 326, 680, 294, 780, 326);
    // Snowy walking strip (pixel-clean bright edge + cool shadow underneath).
    groundGfx.fillStyle(0x2a3b4e, 1);
    groundGfx.fillRect(20, 366, UI_WIDTH - 40, 36);
    groundGfx.fillStyle(PALETTE.softSnow, 0.9);
    groundGfx.fillRect(20, 362, UI_WIDTH - 40, 6);
    groundGfx.fillStyle(PALETTE.electricBlue, 0.25);
    groundGfx.fillRect(20, 368, UI_WIDTH - 40, 3);
    // Subtle dark base below the snow strip so the CTA pops cleanly.
    groundGfx.fillStyle(0x0b0d17, 1);
    groundGfx.fillRect(20, 402, UI_WIDTH - 40, 178);
    groundGfx.lineStyle(1, 0x2c3b55, 0.7);
    groundGfx.lineBetween(20, 402, UI_WIDTH - 20, 402);

    // Decorative buildings and Xmas trees framing the animated strip.
    this.add.image(118, 340, "icon_casa").setScale(2.6).setOrigin(0.5).setDepth(3);
    this.add.image(682, 340, "icon_terminal").setScale(2.6).setOrigin(0.5).setDepth(3);
    this.add.image(64, 348, "icon_tree").setScale(1.9).setOrigin(0.5).setDepth(2);
    this.add.image(174, 350, "icon_tree").setScale(1.5).setOrigin(0.5).setDepth(2);
    this.add.image(626, 350, "icon_tree").setScale(1.5).setOrigin(0.5).setDepth(2);
    this.add.image(736, 348, "icon_tree").setScale(1.9).setOrigin(0.5).setDepth(2);

    // Animated farmer walking across the snowy strip between HOME and TERMINAL.
    if (!this.anims.exists("anim_boot_farmer_side_walk")) {
      this.anims.create({
        key: "anim_boot_farmer_side_walk",
        frames: [0, 1, 2, 3].map((i) => ({ key: `farmer_side_walk_${i}` })),
        frameRate: 8,
        repeat: -1,
      });
    }
    this.farmerShadow = this.add.ellipse(FARMER_MIN_X + 60, FARMER_GROUND_Y, 26, 7, PALETTE.deepNight, 0.55).setDepth(3);
    this.farmerSprite = this.add
      .sprite(FARMER_MIN_X + 60, FARMER_GROUND_Y + 2, "farmer_side_walk_0")
      .setOrigin(0.5, 1)
      .setScale(2.4)
      .setDepth(4);
    this.farmerSprite.play("anim_boot_farmer_side_walk");

    // Falling snow layer (strictly decorative, non-interactive).
    this.snowGfx = this.add.graphics().setDepth(5);
    this.initSnowflakes();

    // Protagonist title with subtle neon shadow + compact v2 badge.
    this.add.text(UI_WIDTH / 2 + 3, 141, "XMAS DARK PUNK", {
      fontFamily: "monospace",
      fontSize: "52px",
      color: hex(PALETTE.pulsePink),
      fontStyle: "bold",
    }).setOrigin(0.5).setAlpha(0.45).setDepth(6);

    this.add.text(UI_WIDTH / 2, 138, "XMAS DARK PUNK", {
      fontFamily: "monospace",
      fontSize: "52px",
      color: hex(PALETTE.softSnow),
      fontStyle: "bold",
    }).setOrigin(0.5).setDepth(6);

    // Compact "v2" badge + short cozy subtitle.
    this.add.rectangle(UI_WIDTH / 2, 188, 62, 22, 0x162436, 0.95)
      .setStrokeStyle(1, PALETTE.electricBlue, 0.9)
      .setDepth(6);
    this.add.text(UI_WIDTH / 2, 188, "v2", {
      fontFamily: "monospace",
      fontSize: "13px",
      color: hex(PALETTE.electricBlue),
      fontStyle: "bold",
    }).setOrigin(0.5).setDepth(7);

    this.add.text(UI_WIDTH / 2, 222, "Cozy cyberpunk winter farm", {
      ...TEXT_STYLES.label,
      fontSize: "15px",
      color: hex(PALETTE.goldenGlow),
    }).setOrigin(0.5).setDepth(6);

    // Primary CTA button.
    this.startButton = this.add.rectangle(UI_WIDTH / 2, 466, 228, 56, 0x1e3346)
      .setStrokeStyle(2, PALETTE.goldenGlow, 1)
      .setInteractive({ useHandCursor: true })
      .setDepth(6);

    this.startLabel = this.add.text(UI_WIDTH / 2, 466, "START", {
      fontFamily: "monospace",
      fontSize: "28px",
      color: hex(PALETTE.goldenGlow),
      fontStyle: "bold",
    }).setOrigin(0.5).setDepth(7);

    this.add.text(UI_WIDTH / 2, 520, "ENTER or click to start", {
      ...TEXT_STYLES.muted,
      fontSize: "13px",
      color: "#c8c8d8",
    }).setOrigin(0.5).setDepth(6);

    // Keep verbose technical hints gated behind VITE_DEBUG_UI so Home stays clean.
    if (DEBUG_ENABLED) {
      this.add.text(
        UI_WIDTH / 2,
        556,
        "DEBUG: $10 | Day 1 | Energy 100/100 | 10 Neon / 0 Cyber | 180x180 | M=SFX Shift+M=Music",
        {
          fontFamily: "monospace",
          fontSize: "10px",
          color: "#9c9cb8",
        },
      ).setOrigin(0.5).setDepth(6);
    }

    this.startButton.on("pointerover", () => this.setFocus(true));
    this.startButton.on("pointerout", () => this.setFocus(false));
    this.startButton.on("pointerdown", () => this.startGame());
    this.startLabel.setInteractive({ useHandCursor: true });
    this.startLabel.on("pointerdown", () => this.startGame());
    this.startLabel.on("pointerover", () => this.setFocus(true));

    // Resilient keyboard/pointer start and WebAudio unlock on first user gesture.
    this.input.keyboard?.on("keydown-ENTER", () => this.startGame());
    this.input.keyboard?.on("keydown-SPACE", () => this.startGame());
    this.input.keyboard?.on("keydown-TAB", (event: KeyboardEvent) => {
      event.preventDefault();
      this.setFocus(true);
    });
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      soundManager.unlock();
      const b = this.startButton.getBounds();
      if (p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom) this.startGame();
    });
    window.addEventListener("keydown", this.handleWindowKeyDown);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("keydown", this.handleWindowKeyDown);
      this.input.keyboard?.removeAllListeners();
    });

    this.setFocus(true);
    this.drawLights();
    this.drawSnow();
  }

  public override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.elapsedSec += dt;

    // Move farmer back and forth along the snowy strip.
    if (this.farmerSprite) {
      let nextX = this.farmerSprite.x + this.farmerDir * FARMER_SPEED_PX_S * dt;
      if (nextX >= FARMER_MAX_X) {
        nextX = FARMER_MAX_X;
        this.farmerDir = -1;
      } else if (nextX <= FARMER_MIN_X) {
        nextX = FARMER_MIN_X;
        this.farmerDir = 1;
      }
      this.farmerSprite.setX(nextX);
      this.farmerSprite.setFlipX(this.farmerDir < 0);
      this.farmerShadow.setX(nextX);
    }

    // Update falling snow positions.
    for (const f of this.snowflakes) {
      f.y += f.speedY * dt;
      if (f.y > UI_HEIGHT - 22) {
        f.y = 24;
        f.x = 24 + ((f.x * 1.37 + 97) % (UI_WIDTH - 48));
      }
    }

    this.drawLights();
    this.drawSnow();
  }

  private initBackdropData(): void {
    this.stars = [];
    for (let i = 0; i < 34; i += 1) {
      const sx = 32 + ((i * 197 + 41) % (UI_WIDTH - 64));
      const sy = 38 + ((i * 73 + 19) % 210);
      this.stars.push({
        x: sx,
        y: sy,
        size: i % 5 === 0 ? 3 : 2,
        phase: i * 0.77,
      });
    }

    const paletteCycle = [
      PALETTE.festiveRed,
      PALETTE.goldenGlow,
      PALETTE.electricBlue,
      PALETTE.pulsePink,
    ];
    this.fairyLights = [];
    const bulbCount = 19;
    const span = UI_WIDTH - 96;
    for (let i = 0; i < bulbCount; i += 1) {
      const t = i / (bulbCount - 1);
      const x = 48 + t * span;
      const sag = Math.sin(t * Math.PI) * 14;
      this.fairyLights.push({
        x,
        y: 44 + sag,
        color: paletteCycle[i % paletteCycle.length] ?? PALETTE.goldenGlow,
        phase: i * 0.9,
        radius: 3.5,
      });
    }
  }

  private initSnowflakes(): void {
    this.snowflakes = [];
    for (let i = 0; i < SNOW_COUNT; i += 1) {
      const size = i % 4 === 0 ? 3 : 2;
      this.snowflakes.push({
        x: 24 + ((i * 131 + 17) % (UI_WIDTH - 48)),
        y: 24 + ((i * 89 + 53) % (UI_HEIGHT - 48)),
        size,
        speedY: 18 + (i % 5) * 6,
        driftAmp: 6 + (i % 4) * 3,
        driftPhase: i * 0.65,
        alpha: 0.45 + (i % 4) * 0.14,
        tint: i % 6 === 0 ? PALETTE.electricBlue : PALETTE.softSnow,
      });
    }
  }

  private drawLights(): void {
    const g = this.lightsGfx;
    g.clear();

    // Twinkling pixel stars.
    for (const s of this.stars) {
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(this.elapsedSec * 2.1 + s.phase));
      g.fillStyle(PALETTE.softSnow, alpha);
      g.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }

    // Fairy-light wire across the top.
    g.lineStyle(1, 0x3b4860, 0.9);
    for (let i = 0; i < this.fairyLights.length - 1; i += 1) {
      const a = this.fairyLights[i]!;
      const b = this.fairyLights[i + 1]!;
      g.lineBetween(a.x, a.y - 3, b.x, b.y - 3);
    }

    // Twinkling bulbs.
    for (const l of this.fairyLights) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 3.0 + l.phase);
      g.fillStyle(l.color, 0.22 + pulse * 0.22);
      g.fillCircle(l.x, l.y, l.radius + 3.5);
      g.fillStyle(l.color, 0.72 + pulse * 0.28);
      g.fillRect(Math.round(l.x - 2), Math.round(l.y - 2), 4, 4);
    }
  }

  private drawSnow(): void {
    const g = this.snowGfx;
    g.clear();
    for (const f of this.snowflakes) {
      const dx = Math.sin(this.elapsedSec * 1.15 + f.driftPhase) * f.driftAmp;
      g.fillStyle(f.tint, f.alpha);
      g.fillRect(Math.round(f.x + dx), Math.round(f.y), f.size, f.size);
    }
  }

  private readonly handleWindowKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.startGame();
    } else if (event.key.length === 1) {
      soundManager.unlock();
    }
  };

  private setFocus(focused: boolean): void {
    this.startButton.setFillStyle(focused ? 0x29445e : 0x1e3346);
    this.startButton.setStrokeStyle(2, focused ? PALETTE.electricBlue : PALETTE.goldenGlow, 1);
    this.startLabel.setColor(focused ? hex(PALETTE.electricBlue) : hex(PALETTE.goldenGlow));
  }

  private startGame(): void {
    if (this.starting) return;
    this.starting = true;
    soundManager.unlock();
    soundManager.play("ui_start");
    this.startLabel.setText("LOADING...");
    this.scene.start(GAME_SCENE_KEY);
  }
}
