// SPDX-License-Identifier: MIT
// Adapted from a general single-active-player coordination utility in an
// MIT-licensed upstream application source release. Copyright attribution is
// retained in THIRD_PARTY_NOTICES.md. No remote media fetching is performed.

let currentId = null;
const players = new Map();

export function registerAudioPlayer(id, pause) {
  if (typeof id !== 'string' || !id) throw new TypeError('Audio player id is required.');
  if (typeof pause !== 'function') throw new TypeError('Audio player pause callback is required.');
  players.set(id, pause);
}

export function unregisterAudioPlayer(id) {
  players.delete(id);
  if (currentId === id) currentId = null;
}

/** Call when a player starts. Any previously active player is paused. */
export function requestAudioPlayback(id) {
  if (typeof id !== 'string' || !id) throw new TypeError('Audio player id is required.');
  if (currentId && currentId !== id) players.get(currentId)?.();
  currentId = id;
}

/** Call when playback stops through pause, completion or unmount. */
export function notifyAudioStopped(id) {
  if (currentId === id) currentId = null;
}

/** Test helper to isolate module-level coordination state. */
export function resetAudioPlaybackControllerForTests() {
  currentId = null;
  players.clear();
}
