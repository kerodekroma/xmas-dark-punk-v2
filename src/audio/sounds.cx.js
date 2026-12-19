// XMAS Dark Punk v2 — T12 SFX source (chirp DSL, build-time only).
//
// Build (Node >= 22.18, deps installed once in .opencode/skills/chirp-main):
//   node .opencode/skills/chirp-main/bin/chirp.js build src/audio/sounds.cx.js \
//     --out public/assets/audio --mono --no-preview
//
// This file is NEVER imported by the app. `chirp` synthesizes the WAV files into
// public/assets/audio/sfx/ and `chirpAdapter.ts` plays them behind AudioPlayer.
// Keep SFX short (<= ~0.5s), peaks around -6..-12 dBFS, no CLIPPED lines.
// Family: square/triangle/FM chip tones + short filtered-noise transients.

// --- UI & navigation -------------------------------------------------------
sfx("start", { vol: 0.5, fx: [limiter({ ceiling: 0.9 })] },
  at(0.00, tone({ wave: "square", freq: "C5", duty: 0.25, dur: 0.055, env: [0.001, 0.02, 0.7, 0.02] })),
  at(0.06, tone({ wave: "square", freq: "E5", duty: 0.25, dur: 0.055, env: [0.001, 0.02, 0.7, 0.02] })),
  at(0.12, tone({ wave: "square", freq: "G5", duty: 0.25, dur: 0.055, env: [0.001, 0.02, 0.7, 0.02] })),
  at(0.18, tone({ wave: "square", freq: "C6", duty: 0.25, dur: 0.15, env: [0.001, 0.04, 0.5, 0.12] })),
)

sfx("panel_open", { vol: 0.38 },
  tone({ wave: "square", freq: 520, to: 780, slide: 0.05, dur: 0.06, env: [0.001, 0.015, 0.6, 0.03] }),
)

sfx("panel_close", { base: "panel_open", pitch: -5 })

sfx("focus_move", { vol: 0.16 },
  tone({ wave: "triangle", freq: 900, dur: 0.025, env: [0.001, 0.008, 0.5, 0.012] }),
)

sfx("button_click", { vol: 0.34 },
  tone({ wave: "square", freq: 660, to: 560, slide: 0.03, dur: 0.035, env: [0.001, 0.01, 0.55, 0.02] }),
  noise({ color: "white", dur: 0.018, vol: 0.18, filter: { type: "hp", cutoff: 2500 } }),
)

sfx("home_zone", { vol: 0.4 },
  tone({ wave: "triangle", freq: "G4", dur: 0.09, env: [0.003, 0.02, 0.7, 0.04] }),
  at(0.07, tone({ wave: "triangle", freq: "C5", dur: 0.14, env: [0.003, 0.03, 0.6, 0.08] })),
)

sfx("terminal_zone", { vol: 0.4 },
  tone({ wave: "square", freq: 300, to: 900, slide: 0.09, dur: 0.1, duty: 0.25, env: [0.001, 0.02, 0.6, 0.04] }),
  noise({ color: "pink", dur: 0.05, vol: 0.12, filter: { type: "bp", cutoff: 2200 } }),
)

// --- Farmer selection ------------------------------------------------------
sfx("select", { vol: 0.42 },
  tone({ wave: "square", freq: "E5", dur: 0.05, duty: 0.25, env: [0.001, 0.015, 0.7, 0.02] }),
  at(0.05, tone({ wave: "square", freq: "B5", dur: 0.09, duty: 0.25, env: [0.001, 0.02, 0.6, 0.05] })),
)

sfx("deselect", { base: "select", pitch: -4 })

// --- Farming ---------------------------------------------------------------
sfx("plant_neon", { vol: 0.42 },
  tone({ wave: "triangle", freq: 330, to: 660, slide: 0.07, dur: 0.09, env: [0.002, 0.02, 0.65, 0.05] }),
  noise({ color: "white", dur: 0.03, vol: 0.14, filter: { type: "lp", cutoff: 1800 } }),
)

sfx("plant_cyber", { vol: 0.45 },
  tone({ wave: "square", freq: 200, to: 480, slide: 0.06, dur: 0.09, duty: 0.25, env: [0.001, 0.02, 0.65, 0.05] }),
  noise({ color: "brown", dur: 0.04, vol: 0.2, filter: { type: "lp", cutoff: 900 } }),
)

sfx("water", { vol: 0.4 },
  noise({ color: "pink", dur: 0.18, env: [0.005, 0.04, 0.5, 0.12], filter: { type: "lp", from: 3200, to: 600 } }),
  tone({ wave: "sine", freq: 500, to: 260, slide: 0.12, dur: 0.14, vol: 0.3 }),
)

sfx("day_advance", { vol: 0.42 },
  tone({ wave: "triangle", freq: "C5", dur: 0.08, env: [0.004, 0.02, 0.7, 0.04] }),
  at(0.08, tone({ wave: "triangle", freq: "E5", dur: 0.08, env: [0.004, 0.02, 0.7, 0.04] })),
  at(0.16, tone({ wave: "sine", freq: "G5", dur: 0.16, env: [0.004, 0.04, 0.6, 0.1] })),
)

// Subtle rescue variant: same day chime + one high sparkle.
sfx("day_rescue", { vol: 0.6 },
  play("day_advance", { vol: 0.95 }),
  at(0.22, tone({ wave: "fm", fm: { ratio: 3.5, index: 3, decay: 0.2 }, freq: "C6", dur: 0.16, vol: 0.4, env: [0.002, 0.03, 0.5, 0.1] })),
)

sfx("harvest", { vol: 0.5, fx: [limiter({ ceiling: 0.9 })] },
  tone({ wave: "square", freq: "C5", duty: 0.25, dur: 0.05, env: [0.001, 0.015, 0.7, 0.02] }),
  at(0.05, tone({ wave: "square", freq: "E5", duty: 0.25, dur: 0.05, env: [0.001, 0.015, 0.7, 0.02] })),
  at(0.10, tone({ wave: "square", freq: "G5", duty: 0.25, dur: 0.05, env: [0.001, 0.015, 0.7, 0.02] })),
  at(0.15, tone({ wave: "fm", fm: { ratio: 3.5, index: 3, decay: 0.25 }, freq: "C6", dur: 0.18, vol: 0.45, env: [0.002, 0.03, 0.5, 0.12] })),
)

// --- Economy & feedback ----------------------------------------------------
sfx("buy_seed", { vol: 0.45 },
  tone({ wave: "square", freq: "B5", duty: 0.25, dur: 0.045, env: [0.001, 0.015, 0.7, 0.02] }),
  at(0.05, tone({ wave: "square", freq: "E6", duty: 0.25, dur: 0.14, env: [0.001, 0.03, 0.55, 0.09] })),
)

sfx("sell_product", { vol: 0.5, fx: [limiter({ ceiling: 0.9 })] },
  play("buy_seed"),
  at(0.10, tone({ wave: "square", freq: "G6", duty: 0.25, dur: 0.16, env: [0.001, 0.03, 0.55, 0.1] })),
)

sfx("blocked", { vol: 0.42 },
  tone({ wave: "square", freq: 190, to: 95, slide: 0.12, dur: 0.13, duty: 0.25, env: [0.001, 0.02, 0.6, 0.04] }),
  noise({ color: "brown", dur: 0.05, vol: 0.18, filter: { type: "lp", cutoff: 700 } }),
)

sfx("energy_low", { vol: 0.34 },
  tone({ wave: "triangle", freq: 440, dur: 0.07, env: [0.002, 0.02, 0.6, 0.03] }),
  at(0.12, tone({ wave: "triangle", freq: 392, dur: 0.09, env: [0.002, 0.02, 0.6, 0.04] })),
)

sfx("energy_empty", { vol: 0.42, fx: [limiter({ ceiling: 0.9 })] },
  at(0.00, tone({ wave: "square", freq: 330, dur: 0.08, duty: 0.25, env: [0.001, 0.02, 0.6, 0.03] })),
  at(0.12, tone({ wave: "square", freq: 262, dur: 0.08, duty: 0.25, env: [0.001, 0.02, 0.6, 0.03] })),
  at(0.24, tone({ wave: "square", freq: 196, dur: 0.14, duty: 0.25, env: [0.001, 0.03, 0.55, 0.06] })),
)
