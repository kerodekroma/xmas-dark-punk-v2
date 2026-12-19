// XMAS Dark Punk v2 — T12 background music (chirp DSL, build-time only).
// Build: node .opencode/skills/chirp-main/bin/chirp.js build src/audio/music.cx.js --out public/assets/audio --mono --no-preview --only theme
// This file is NEVER imported by the app at runtime. chirp synthesizes WAV at build time.

// Light ambient loop for the isometric farm — gentle synth pad with slow arpeggios.
// Keeps headroom for SFX mixing; peaks stay around -12 to -18 dBSF.

inst("pad", { env: [0.02, 0.1, 0.7, 0.5], vol: 0.15 })
inst("lead", { env: [0.01, 0.05, 0.6, 0.2], vol: 0.1 })
inst("bass", { env: [0.01, 0.1, 0.7, 0.3], vol: 0.1 })

song("theme", { bpm: 60, vol: 0.3, loop: true },
  track("pad", "C2 E2 G2 C3 E3 G3 | C2 E2 G2 C3 E3 G3"),
  track("lead", "C2 G2 E3 C4 | G2 E3 C4 G3"),
  track("bass", "C2 G2 C3 G3 | C2 G2 C3 G3")
)
