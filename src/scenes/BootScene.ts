import Phaser from "phaser";
import { soundManager } from "../audio/index.ts";
import { PALETTE, TEXT_STYLES, UI_HEIGHT, UI_WIDTH, hex } from "../ui/theme.ts";
import { GAME_SCENE_KEY } from "./GameScene.ts";

export const BOOT_SCENE_KEY = "BootScene";

/**
 * T6/T11 welcome/menu screen (memory-only session starts from GameScene initial state).
 * No business logic here; only navigation + instructions.
 */
export class BootScene extends Phaser.Scene {
  private startButton!: Phaser.GameObjects.Rectangle;
  private startLabel!: Phaser.GameObjects.Text;
  private focused = true;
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
    this.cameras.main.setBackgroundColor(PALETTE.deepNight);

    this.add
      .rectangle(UI_WIDTH / 2, UI_HEIGHT / 2, UI_WIDTH - 40, UI_HEIGHT - 40)
      .setStrokeStyle(2, PALETTE.electricBlue, 0.9)
      .setFillStyle(0x11111a, 1);

    // small visual preview from generated pixel art
    this.add.image(110, 92, "farmer_down_idle").setScale(3).setOrigin(0.5);
    this.add.image(700, 100, "icon_casa").setScale(2).setOrigin(0.5);
    this.add.image(740, 100, "icon_terminal").setScale(2).setOrigin(0.5);

    this.add.text(UI_WIDTH / 2, 78, "XMAS DARK PUNK v2", {
      ...TEXT_STYLES.title,
      color: hex(PALETTE.softSnow),
    }).setOrigin(0.5);

    this.add.text(UI_WIDTH / 2, 128, "Isometric farm - memory mode (refresh resets)", {
      ...TEXT_STYLES.label,
      fontSize: "16px",
      color: hex(PALETTE.goldenGlow),
    }).setOrigin(0.5);

    this.add.text(UI_WIDTH / 2, 210,
      [
        "Clean start: $10 | Day 1 | Energy 100/100",
        "Seeds: 10 Neon / 0 Cyber | Field 180x180",
        "",
        "Click the farmer to select (WASD/arrows to move).",
        "Click an empty cell to deselect. Drag on field = pan camera.",
        "Ctrl+wheel or Ctrl+/- = zoom. 1/2 seed, B/V/I/C panels, ESC closes.",
        "Energy -0.10/s. HOME rests (day+1) and restores energy.",
        "M toggles SFX, Shift+M toggles music (ON / OFF).",
      ].join("\n"),
      {
        fontFamily: "monospace",
        fontSize: "13px",
        color: hex(PALETTE.softSnow),
        align: "center",
        lineSpacing: 6,
      },
    ).setOrigin(0.5);

    this.startButton = this.add.rectangle(UI_WIDTH / 2, 470, 220, 54, 0x223344)
      .setStrokeStyle(2, PALETTE.goldenGlow, 1)
      .setInteractive({ useHandCursor: true });

    this.startLabel = this.add.text(UI_WIDTH / 2, 470, "START", {
      fontFamily: "monospace",
      fontSize: "28px",
      color: hex(PALETTE.goldenGlow),
      fontStyle: "bold",
    }).setOrigin(0.5);

    this.add.text(UI_WIDTH / 2, 535, "ENTER or click to start", {
      ...TEXT_STYLES.muted,
      color: "#c8c8d8",
    }).setOrigin(0.5);

    this.startButton.on("pointerover", () => this.setFocus(true));
    this.startButton.on("pointerout", () => this.setFocus(false));
    this.startButton.on("pointerdown", () => this.startGame());
    // Make label clickable too (it sits on top of the button).
    this.startLabel.setInteractive({ useHandCursor: true });
    this.startLabel.on("pointerdown", () => this.startGame());
    this.startLabel.on("pointerover", () => this.setFocus(true));

    // Be resilient to browser focus/canvas input timing.
    this.input.keyboard?.on("keydown-ENTER", () => this.startGame());
    this.input.keyboard?.on("keydown-SPACE", () => this.startGame());
    this.input.keyboard?.on("keydown-TAB", (event: KeyboardEvent) => {
      event.preventDefault();
      this.setFocus(true);
    });
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      // First user gesture anywhere on the boot screen unlocks WebAudio.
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
  }

  private readonly handleWindowKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.startGame();
    } else if (event.key.length === 1) {
      // Any printable keypress is a valid user gesture to unlock WebAudio.
      soundManager.unlock();
    }
  };

  private setFocus(focused: boolean): void {
    this.focused = focused;
    this.startButton.setFillStyle(focused ? 0x334466 : 0x223344);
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
