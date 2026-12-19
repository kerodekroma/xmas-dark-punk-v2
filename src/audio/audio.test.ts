import test from "node:test";
import assert from "node:assert/strict";

import {
  MUSIC_LABEL_OFF,
  MUSIC_LABEL_ON,
  SFX_LABEL_OFF,
  SFX_LABEL_ON,
  SOUND_ASSET_NAMES,
  SOUND_EVENT_IDS,
  SOUND_EVENTS,
  type AudioPlayer,
  type SoundEventId,
  cooldownKeyFor,
  cooldownMsFor,
  energyWarningEvent,
  isEventAllowedAt,
  markEventPlayed,
  plantEventFor,
  sfxLabel,
  musicLabel,
  toggleMute,
  toggleMusicMuted,
} from "./soundEvents.ts";
import { createSoundManager, eventBucket } from "./soundManager.ts";

interface PlayCall { readonly sound: string; readonly gain: number; }

function makeFakePlayer(): {
  player: AudioPlayer;
  plays: PlayCall[];
  preloads: number[];
  counters: { unlocks: number; disposes: number };
} {
  const plays: PlayCall[] = [];
  const preloads: number[] = [];
  const counters = { unlocks: 0, disposes: 0 };
  const player: AudioPlayer = {
    get ready() { return counters.unlocks > 0 && counters.disposes === 0; },
    unlock() { counters.unlocks += 1; },
    preload(names) { preloads.push(names.length); },
    play(sound, gain) { plays.push({ sound, gain }); },
    playMusic(sound, gain) { /* no-op in test */ },
    dispose() { counters.disposes += 1; },
  };
  return { player, plays, preloads, counters };
}

test("event catalog covers every semantic event with a valid sound and cooldown", () => {
  assert.equal(SOUND_EVENT_IDS.length, 20);
  for (const id of SOUND_EVENT_IDS) {
    const spec = SOUND_EVENTS[id];
    assert.ok(spec.sound.length > 0, `${id} has a sound`);
    assert.ok(spec.cooldownMs > 0, `${id} has a positive cooldown`);
    if (spec.gain !== undefined) assert.ok(spec.gain > 0 && spec.gain <= 1, `${id} gain in range`);
  }
  assert.equal(new Set(SOUND_ASSET_NAMES).size, SOUND_ASSET_NAMES.length);
  assert.ok(SOUND_ASSET_NAMES.includes("plant_neon"));
  assert.ok(SOUND_ASSET_NAMES.includes("energy_depleted"));
});

test("English-only audio UI labels (no Spanish strings)", () => {
  assert.equal(SFX_LABEL_ON, "SFX: ON");
  assert.equal(SFX_LABEL_OFF, "SFX: OFF");
  assert.equal(sfxLabel(false), "SFX: ON");
  assert.equal(sfxLabel(true), "SFX: OFF");
  assert.match(SFX_LABEL_ON + SFX_LABEL_OFF, /^SFX: (ON|OFF)SFX: (ON|OFF)$/);
  assert.equal(toggleMute(false), true);
  assert.equal(toggleMute(true), false);
});

test("cooldown throttles repeated events and never mutates the timestamp map", () => {
  const id: SoundEventId = "plant_neon";
  const empty: Record<string, number> = {};
  assert.equal(isEventAllowedAt(id, 1000, empty), true);
  const played = markEventPlayed(id, 1000, empty);
  assert.deepEqual(empty, {}, "input map untouched");
  assert.equal(played[id], 1000);
  const ms = cooldownMsFor(id);
  assert.equal(isEventAllowedAt(id, 1000 + ms - 1, played), false);
  assert.equal(isEventAllowedAt(id, 1000 + ms, played), true);
  assert.equal(isEventAllowedAt(id, Number.NaN, played), false);
});

test("day advance and rescue variant share one cooldown bucket", () => {
  assert.equal(cooldownKeyFor("day_advance"), "day");
  assert.equal(cooldownKeyFor("day_advance_rescue"), "day");
  assert.equal(eventBucket("day_advance"), "day");
  let stamps: Record<string, number> = {};
  stamps = markEventPlayed("day_advance", 5000, stamps);
  assert.equal(isEventAllowedAt("day_advance_rescue", 5400, stamps), false);
  assert.equal(isEventAllowedAt("day_advance_rescue", 5500, stamps), true);
});

test("energy warnings: depleted at 0%, low at <= 20%, defensive on invalid input", () => {
  assert.equal(energyWarningEvent({ current: 100, max: 100 }), null);
  assert.equal(energyWarningEvent({ current: 21, max: 100 }), null);
  assert.equal(energyWarningEvent({ current: 20, max: 100 }), "energy_low");
  assert.equal(energyWarningEvent({ current: 1, max: 100 }), "energy_low");
  assert.equal(energyWarningEvent({ current: 0, max: 100 }), "energy_depleted");
  assert.equal(energyWarningEvent({ current: 10, max: 0 }), null);
  assert.equal(energyWarningEvent({ current: Number.NaN, max: 100 }), null);
});

test("plant event follows the selected seed type", () => {
  assert.equal(plantEventFor("neon"), "plant_neon");
  assert.equal(plantEventFor("cyber"), "plant_cyber");
});

test("manager: unlock preloads once, mute blocks plays and resumes on toggle", () => {
  const fake = makeFakePlayer();
  let clock = 1000;
  const manager = createSoundManager(fake.player, () => clock);
  manager.unlock();
  manager.unlock();
  assert.equal(fake.counters.unlocks, 1, "unlock is idempotent at the manager level");
  assert.equal(fake.preloads.length, 1);
  assert.equal(fake.preloads[0], SOUND_ASSET_NAMES.length + 1); // + "theme"

  assert.equal(manager.isMuted(), false);
  assert.equal(manager.label(), "SFX: ON");
  manager.play("ui_start");
  assert.deepEqual(fake.plays, [{ sound: "start", gain: 1 }]);

  const muted = manager.toggleMute();
  assert.equal(muted, true);
  assert.equal(manager.label(), "SFX: OFF");
  clock += 1000;
  manager.play("harvest");
  assert.equal(fake.plays.length, 1, "muted events never reach the player");

  manager.toggleMute();
  assert.equal(manager.isMuted(), false);
  manager.play("harvest");
  assert.equal(fake.plays.length, 2);
  assert.equal(fake.plays[1]?.sound, "harvest");
});

test("manager: shared-clock cooldown prevents drag-style spam", () => {
  const fake = makeFakePlayer();
  let clock = 0;
  const manager = createSoundManager(fake.player, () => clock);
  manager.play("plant_neon");
  assert.equal(fake.plays.length, 1);
  clock = 50;
  manager.play("plant_neon");
  assert.equal(fake.plays.length, 1, "second plant inside 90ms is throttled");
  clock = 90;
  manager.play("plant_cyber");
  assert.equal(fake.plays.length, 2, "different bucket is independent");
  assert.deepEqual(Object.values(manager.cooldownSnapshot()), [0, 90]);
  manager.dispose();
  assert.equal(fake.counters.disposes, 1);
});

test("music toggle is independent from SFX mute (English-only labels)", () => {
  assert.equal(MUSIC_LABEL_ON, "Music: ON");
  assert.equal(MUSIC_LABEL_OFF, "Music: OFF");
  assert.equal(musicLabel(false), "Music: ON");
  assert.equal(musicLabel(true), "Music: OFF");
  assert.equal(toggleMusicMuted(false), true);
  assert.equal(toggleMusicMuted(true), false);

  const fake = makeFakePlayer();
  const manager = createSoundManager(fake.player);
  manager.unlock();

  // SFX mute must not touch music, and vice versa.
  manager.toggleMute();
  assert.equal(manager.isMuted(), true, "SFX muted");
  assert.equal(manager.isMusicMuted(), false, "music still on");
  assert.equal(manager.label(), "SFX: OFF");
  assert.equal(manager.musicLabel(), "Music: ON");

  manager.toggleMusicMute();
  assert.equal(manager.isMusicMuted(), true, "music muted");
  assert.equal(manager.isMuted(), true, "SFX remains muted");
  assert.equal(manager.musicLabel(), "Music: OFF");

  manager.toggleMute();
  assert.equal(manager.isMuted(), false, "SFX back on");
  assert.equal(manager.isMusicMuted(), true, "music stays muted");
  assert.equal(manager.label(), "SFX: ON");
  assert.equal(manager.musicLabel(), "Music: OFF");

  manager.toggleMusicMute();
  assert.equal(manager.isMusicMuted(), false);
  assert.equal(manager.musicLabel(), "Music: ON");
});
