import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWaveformBars,
  formatAudioTime,
  resampleWaveformPeaks
} from '../src/audio-waveform.mjs';

test('resamples peaks by preserving the maximum value in each output bucket', () => {
  assert.deepEqual(resampleWaveformPeaks([0.1, 0.9, 0.2, 0.4], 2), [0.9, 0.4]);
});

test('stretches short peak arrays by repeating source buckets', () => {
  assert.deepEqual(resampleWaveformPeaks([0.5, 1], 4), [0.5, 0.5, 1, 1]);
});

test('returns zeros for an empty waveform and the requested output length', () => {
  assert.deepEqual(resampleWaveformPeaks([], 3), [0, 0, 0]);
  assert.deepEqual(resampleWaveformPeaks([0.1], 0), []);
});

test('clamps peak values into the normalized zero-to-one interval', () => {
  assert.deepEqual(resampleWaveformPeaks([-1, 0.5, 2], 3), [0, 0.5, 1]);
});

test('creates centered bars and marks progress without mutating peak input', () => {
  const peaks = Object.freeze([0.2, 0.5, 1, 0.25]);
  const bars = createWaveformBars({
    peaks,
    width: 32,
    height: 20,
    progress: 0.5,
    barWidth: 4,
    barGap: 4
  });
  assert.equal(bars.length, 4);
  assert.deepEqual(bars.map(bar => bar.played), [true, true, false, false]);
  assert.equal(bars[0].height, 4);
  assert.equal(bars[2].height, 20);
  assert.ok(bars.every(Object.isFrozen));
  assert.deepEqual(peaks, [0.2, 0.5, 1, 0.25]);
});

test('uses a non-zero minimum height for silent peaks', () => {
  const bars = createWaveformBars({
    peaks: [0, 0],
    width: 20,
    height: 10,
    minBarHeight: 2
  });
  assert.ok(bars.every(bar => bar.height === 2));
});

test('clamps playback progress and keeps geometry inside the requested area', () => {
  const bars = createWaveformBars({
    peaks: [1, 1, 1],
    width: 30,
    height: 12,
    progress: 2,
    barWidth: 4,
    barGap: 2
  });
  assert.ok(bars.every(bar => bar.x >= 0 && bar.x + bar.width <= 30));
  assert.ok(bars.every(bar => bar.y >= 0 && bar.y + bar.height <= 12));
  assert.ok(bars.every(bar => bar.played));
});

test('formats audio time using minutes and zero-padded seconds', () => {
  assert.equal(formatAudioTime(0), '0:00');
  assert.equal(formatAudioTime(65.9), '1:05');
  assert.equal(formatAudioTime(600), '10:00');
  assert.equal(formatAudioTime(-1), '0:00');
});

test('rejects malformed peak arrays, non-finite values and excessive counts', () => {
  assert.throws(() => resampleWaveformPeaks('no', 1), /peaks must be an array/);
  assert.throws(() => resampleWaveformPeaks([Number.NaN], 1), /finite number/);
  assert.throws(() => resampleWaveformPeaks([0.5], 16_385), /count must be an integer/);
});

test('rejects invalid drawing dimensions and spacing', () => {
  assert.throws(() => createWaveformBars({ peaks: [1], width: 0, height: 10 }), /width/);
  assert.throws(() => createWaveformBars({ peaks: [1], width: 10, height: 0 }), /height/);
  assert.throws(() => createWaveformBars({ peaks: [1], width: 10, height: 10, barGap: -1 }), /barGap/);
  assert.throws(() => createWaveformBars({ peaks: [1], width: 10, height: 10, minBarHeight: 20 }), /minBarHeight/);
});

test('rejects non-finite playback progress and formatting values', () => {
  assert.throws(() => createWaveformBars({ peaks: [1], width: 10, height: 10, progress: Infinity }), /progress/);
  assert.throws(() => formatAudioTime(NaN), /finite number/);
});
