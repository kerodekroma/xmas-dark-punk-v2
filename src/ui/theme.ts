/** Base design resolution for the game canvas. */
export const UI_WIDTH = 800;
export const UI_HEIGHT = 600;

/**
 * Six-color UI palette (SPEC-style constraint carried into v2 docs).
 * Keep usage disciplined: dark base + limited neon/warm accents.
 */
export const PALETTE = {
  deepNight: 0x0a0a0f,
  electricBlue: 0x00ffff,
  pulsePink: 0xff00ff,
  goldenGlow: 0xffd93d,
  festiveRed: 0xff6b6b,
  softSnow: 0xffffff,
} as const;

export type PaletteName = keyof typeof PALETTE;

export function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

export const TEXT_STYLES = {
  title: {
    fontFamily: "monospace",
    fontSize: "32px",
    color: hex(PALETTE.softSnow),
  },
  label: {
    fontFamily: "monospace",
    fontSize: "16px",
    color: hex(PALETTE.softSnow),
  },
  muted: {
    fontFamily: "monospace",
    fontSize: "14px",
    color: "#b8b8c8",
  },
} as const;

export const UI_LAYOUT = {
  hudPadding: 16,
  panelRadius: 8,
  buttonMinWidth: 120,
  buttonMinHeight: 40,
} as const;
