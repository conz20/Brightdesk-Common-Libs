import test from 'node:test';
import assert from 'node:assert/strict';
import {
  notifyAudioStopped, registerAudioPlayer, requestAudioPlayback,
  resetAudioPlaybackControllerForTests, unregisterAudioPlayer
} from '../src/audio-playback-controller.mjs';

test.beforeEach(() => resetAudioPlaybackControllerForTests());

test('starting another audio player pauses the previous player', () => {
  let pauseCount = 0;
  registerAudioPlayer('a', () => pauseCount++);
  registerAudioPlayer('b', () => {});
  requestAudioPlayback('a');
  requestAudioPlayback('b');
  assert.equal(pauseCount, 1);
});

test('re-requesting playback from the current player does not pause it', () => {
  let pauseCount = 0;
  registerAudioPlayer('a', () => pauseCount++);
  requestAudioPlayback('a');
  requestAudioPlayback('a');
  assert.equal(pauseCount, 0);
});

test('a stopped player is not paused again when a different player starts', () => {
  let pauseCount = 0;
  registerAudioPlayer('a', () => pauseCount++);
  registerAudioPlayer('b', () => {});
  requestAudioPlayback('a');
  notifyAudioStopped('a');
  requestAudioPlayback('b');
  assert.equal(pauseCount, 0);
});

test('unregistering the active player clears the active id', () => {
  let pauseCount = 0;
  registerAudioPlayer('a', () => pauseCount++);
  registerAudioPlayer('b', () => {});
  requestAudioPlayback('a');
  unregisterAudioPlayer('a');
  requestAudioPlayback('b');
  assert.equal(pauseCount, 0);
});

test('registration validates the id and pause callback', () => {
  assert.throws(() => registerAudioPlayer('', () => {}), /id is required/);
  assert.throws(() => registerAudioPlayer('x', null), /pause callback is required/);
});
