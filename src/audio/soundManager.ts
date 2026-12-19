/**
 * T12 — scene-facing audio facade. Holds mute + throttle state in memory only
 * (no localStorage while persistence is paused). Pure enough to unit test with
 * a fake player and a fake clock.
 */
import {
  SOUND_ASSET_NAMES,
  SOUND_EVENTS,
  type AudioPlayer,
  type SoundEventId,
  cooldownKeyFor,
  isEventAllowedAt,
  markEventPlayed,
  sfxLabel,
  musicLabel,
  toggleMute,
  toggleMusicMuted,
} from "./soundEvents.ts";

export interface SoundManager {
  /** Call from a user gesture before the first play. Idempotent. */
  unlock(): void;
  /** Emit a semantic event; muted/throttled/unavailable sounds are no-ops. */
  play(eventId: SoundEventId): void;
  /** Play background music by asset name (e.g. "theme"). */
  playMusic(soundName: string): void;
  toggleMute(): boolean;
  isMuted(): boolean;
  /** Toggle background music independently from SFX. Returns true when muted. */
  toggleMusicMute(): boolean;
  isMusicMuted(): boolean;
  /** English-only HUD label. */
  label(): string;
  /** English-only HUD label for SFX. */
  sfxLabel(): string;
  /** English-only HUD label for music. */
  musicLabel(): string;
  /** Read-only snapshot for diagnostics/tests. */
  cooldownSnapshot(): Readonly<Record<string, number>>;
  dispose(): void;
}

export function createSoundManager(
  player: AudioPlayer,
  now: () => number = Date.now,
): SoundManager {
  let muted = false;
  let unlocked = false;
  let lastPlayedAt: Readonly<Record<string, number>> = {};

  function wake(): void {
    player.unlock();
    if (!muted) player.preload([...SOUND_ASSET_NAMES, "theme"]);
  }

  let musicMuted = false;

  return {
    unlock(): void {
      if (unlocked) return;
      unlocked = true;
      wake();
    },

    play(eventId: SoundEventId): void {
      if (muted) return;
      const t = now();
      if (!isEventAllowedAt(eventId, t, lastPlayedAt)) return;
      lastPlayedAt = markEventPlayed(eventId, t, lastPlayedAt);
      const spec = SOUND_EVENTS[eventId];
      player.play(spec.sound, spec.gain ?? 1);
    },

    playMusic(soundName: string): void {
      if (musicMuted) return;
      // Music names are not in SOUND_EVENTS; play directly via the adapter.
      player.playMusic(soundName, 1);
    },

    toggleMute(): boolean {
      muted = toggleMute(muted);
      if (!muted) wake();
      return muted;
    },

    isMuted(): boolean {
      return muted;
    },

    toggleMusicMute(): boolean {
      musicMuted = toggleMusicMuted(musicMuted);
      return musicMuted;
    },

    isMusicMuted(): boolean {
      return musicMuted;
    },

    sfxLabel(): string {
      return sfxLabel(muted);
    },

    musicLabel(): string {
      return musicMuted ? "Music: OFF" : "Music: ON";
    },

    label(): string {
      return sfxLabel(muted);
    },

    cooldownSnapshot(): Readonly<Record<string, number>> {
      return { ...lastPlayedAt };
    },

    dispose(): void {
      player.dispose();
    },
  };
}

/** Diagnostic helper: which cooldown bucket an event uses. */
export function eventBucket(eventId: SoundEventId): string {
  return cooldownKeyFor(eventId);
}
