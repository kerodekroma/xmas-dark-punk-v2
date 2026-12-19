import Phaser from "phaser";
import { BootScene } from "./scenes/BootScene.ts";
import { GameScene } from "./scenes/GameScene.ts";
import { UI_HEIGHT, UI_WIDTH } from "./ui/theme.ts";

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: UI_WIDTH,
  height: UI_HEIGHT,
  parent: "app",
  backgroundColor: "#0a0a0f",
  pixelArt: true,
  roundPixels: true,
  scene: [BootScene, GameScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
};

// Exported for potential smoke tests / embedding; bootstraps on import.
// First scene in `scene` array (BootScene) auto-starts.
export const game = new Phaser.Game(config);
