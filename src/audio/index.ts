/** T12 — public audio facade. Scenes import only from here. */
export * from "./soundEvents.ts";
export * from "./soundManager.ts";
export { createChirpPlayer } from "./chirpAdapter.ts";

import { createChirpPlayer } from "./chirpAdapter.ts";
import { createSoundManager } from "./soundManager.ts";

/** Shared in-memory audio state for the whole game session. */
export const soundManager = createSoundManager(createChirpPlayer());
