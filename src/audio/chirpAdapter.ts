/**
 * T12 — runtime player for the WAV files synthesized by `chirp` at build time.
 *
 * `chirp` itself is a Node CLI (not a browser runtime). This adapter is the only
 * place that knows about asset paths / AudioContext. It is intentionally silent
 * and non-throwing when audio is blocked, missing or unavailable.
 */
import type { AudioPlayer } from "./soundEvents.ts";

const ASSET_SFX_BASE = "assets/audio/sfx/";
const ASSET_MUSIC_BASE = "assets/audio/music/";
const MASTER_GAIN = 0.5;
const MUSIC_GAIN = 0.3;

export interface ChirpPlayer extends AudioPlayer {
  playMusic(soundName: string, gain: number): void;
}

function audioContextConstructor(): (new () => AudioContext) | null {
  if (typeof window === "undefined") return null;
  const ctor = window.AudioContext;
  return typeof ctor === "function" ? ctor : null;
}

export function createChirpPlayer(): ChirpPlayer {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;     // SFX master gain
  let musicMaster: GainNode | null = null; // Music master gain
  let unlocked = false;
  let disposed = false;
  const buffers = new Map<string, AudioBuffer>();
  const pending = new Map<string, Promise<AudioBuffer | null>>();

  function ensureContext(): AudioContext | null {
    if (disposed) return null;
    if (context) return context;
    try {
      const ctor = audioContextConstructor();
      if (!ctor) return null;
      context = new ctor();
      master = context.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(context.destination);
      musicMaster = context.createGain();
      musicMaster.gain.value = MUSIC_GAIN;
      musicMaster.connect(context.destination);
      return context;
    } catch {
      context = null;
      master = null;
      musicMaster = null;
      return null;
    }
  }

  function load(soundName: string): Promise<AudioBuffer | null> {
    const cached = buffers.get(soundName);
    if (cached) return Promise.resolve(cached);
    const inFlight = pending.get(soundName);
    if (inFlight) return inFlight;
    const ctx = ensureContext();
    if (!ctx || typeof fetch !== "function") return Promise.resolve(null);

    const task: Promise<AudioBuffer | null> = fetch(`${ASSET_SFX_BASE}${soundName}.wav`)
      .then((response: Response) => {
        if (!response.ok) throw new Error(`audio asset unavailable: ${soundName}`);
        return response.arrayBuffer();
      })
      .then((raw: ArrayBuffer) => new Promise<AudioBuffer>((resolve, reject) => {
        ctx.decodeAudioData(raw, (buffer: AudioBuffer) => resolve(buffer), (e: unknown) => reject(e instanceof Error ? e : new Error(String(e))));
      }))
      .then((decoded: AudioBuffer) => {
        buffers.set(soundName, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => { pending.delete(soundName); });
    pending.set(soundName, task);
    return task;
  }

  function loadMusic(soundName: string): Promise<AudioBuffer | null> {
    const cached = buffers.get(soundName);
    if (cached) return Promise.resolve(cached);
    const inFlight = pending.get(soundName);
    if (inFlight) return inFlight;
    const ctx = ensureContext();
    if (!ctx || typeof fetch !== "function") return Promise.resolve(null);

    const task: Promise<AudioBuffer | null> = fetch(`${ASSET_MUSIC_BASE}${soundName}.wav`)
      .then((response: Response) => {
        if (!response.ok) throw new Error(`audio asset unavailable: ${soundName}`);
        return response.arrayBuffer();
      })
      .then((raw: ArrayBuffer) => new Promise<AudioBuffer>((resolve, reject) => {
        ctx.decodeAudioData(raw, (buffer: AudioBuffer) => resolve(buffer), (e: unknown) => reject(e instanceof Error ? e : new Error(String(e))));
      }))
      .then((decoded: AudioBuffer) => {
        buffers.set(soundName, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => { pending.delete(soundName); });
    pending.set(soundName, task);
    return task;
  }

  return {
    get ready(): boolean {
      return !disposed && unlocked && context !== null && context.state === "running";
    },

    unlock(): void {
      if (disposed || unlocked) return;
      const ctx = ensureContext();
      if (!ctx) return;
      unlocked = true;
      if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    },

    preload(soundNames: readonly string[]): void {
      if (!unlocked || disposed) return;
      for (const name of soundNames) void load(name);
    },

    play(soundName: string, gain: number): void {
      if (!unlocked || disposed) return;
      const ctx = ensureContext();
      if (!ctx || ctx.state !== "running" || !master) return;
      const buffer = buffers.get(soundName);
      if (!buffer) {
        void load(soundName);
        return;
      }
      try {
        const source = ctx.createBufferSource();
        const level = ctx.createGain();
        level.gain.value = Math.max(0, Math.min(1, Number.isFinite(gain) ? gain : 1));
        source.buffer = buffer;
        source.connect(level);
        level.connect(master);
        source.start();
      } catch {
        // Silent fallback.
      }
    },

    playMusic(soundName: string, gain: number): void {
      if (!unlocked || disposed) return;
      const ctx = ensureContext();
      if (!ctx || ctx.state !== "running" || !musicMaster) return;

      // Ensure the audio buffer is loaded first (async fetch+decode).
      void loadMusic(soundName).then(() => {
        const buffer = buffers.get(soundName);
        if (!buffer) return; // buffer not ready yet; will work on next user interaction

        try {
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(musicMaster!);
          source.start();
          // Loop seamlessly: when the buffer ends, restart from the beginning.
          source.onended = () => {
            source.start(0, 0, buffer.duration);
          };
        } catch {
          // Silent fallback.
        }
      });
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      buffers.clear();
      pending.clear();
      try { if (context) void context.close().catch(() => undefined); } catch {}
      context = null;
      master = null;
      musicMaster = null;
    },
  };
}
