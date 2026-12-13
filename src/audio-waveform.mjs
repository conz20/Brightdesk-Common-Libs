// SPDX-License-Identifier: MIT
//
// Brightdesk-owned, renderer-independent waveform peak and bar-geometry
// helpers. The peak-envelope resampling and centered bar-layout ideas are
// adapted from a permissively licensed upstream audio player. Attribution
// and the selected MIT licence are recorded in THIRD_PARTY_NOTICES.md.

const MAX_INPUT_PEAKS = 1_048_576;
const MAX_OUTPUT_BARS = 16_384;
const MAX_DIMENSION = 1_000_000;

function finite(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(name + ' must be a finite number.');
  }
  return value;
}

function positiveDimension(value, name) {
  finite(value, name);
  if (value <= 0 || value > MAX_DIMENSION) {
    throw new RangeError(name + ' must be greater than zero and no greater than ' + MAX_DIMENSION + '.');
  }
  return value;
}

function normalizePeaks(peaks) {
  if (!Array.isArray(peaks)) {
    throw new TypeError('peaks must be an array of finite numbers.');
  }
  if (peaks.length > MAX_INPUT_PEAKS) {
    throw new RangeError('peaks must not exceed ' + MAX_INPUT_PEAKS + ' entries.');
  }
  return peaks.map((value, index) => Math.max(0, Math.min(1, finite(value, 'peaks[' + index + ']'))));
}

/**
 * Reduces or stretches a normalized peak envelope to exactly count values.
 * Downsampling preserves the loudest peak in each bucket; upsampling repeats
 * the source bucket so short envelopes remain stable and do not invent detail.
 */
export function resampleWaveformPeaks(peaks, count) {
  const values = normalizePeaks(peaks);
  if (!Number.isInteger(count) || count < 0 || count > MAX_OUTPUT_BARS) {
    throw new RangeError('count must be an integer from 0 to ' + MAX_OUTPUT_BARS + '.');
  }
  if (count === 0) return [];
  if (values.length === 0) return Array(count).fill(0);

  return Array.from({ length: count }, (_, index) => {
    const start = Math.floor(index * values.length / count);
    const end = Math.min(
      values.length,
      Math.max(Math.floor((index + 1) * values.length / count), start + 1)
    );
    let peak = 0;
    for (let cursor = start; cursor < end; cursor += 1) {
      peak = Math.max(peak, values[cursor]);
    }
    return peak;
  });
}

/**
 * Creates centered waveform-bar rectangles from local peak values.
 * Coordinates are relative to the top-left of the requested drawing area.
 * Progress is a playback fraction from 0 to 1 and only marks which bars are
 * played; the caller owns the actual player, progress clock and UI.
 */
export function createWaveformBars({
  peaks,
  width,
  height,
  progress = 0,
  barWidth = 2,
  barGap = 1.5,
  minBarHeight = 2
} = {}) {
  const areaWidth = positiveDimension(width, 'width');
  const areaHeight = positiveDimension(height, 'height');
  const playbackProgress = Math.max(0, Math.min(1, finite(progress, 'progress')));
  const requestedBarWidth = positiveDimension(barWidth, 'barWidth');
  const gap = finite(barGap, 'barGap');
  if (gap < 0 || gap > MAX_DIMENSION) {
    throw new RangeError('barGap must be between 0 and 1,000,000.');
  }
  const minimumHeight = finite(minBarHeight, 'minBarHeight');
  if (minimumHeight < 0 || minimumHeight > areaHeight) {
    throw new RangeError('minBarHeight must be between zero and the waveform height.');
  }

  const slotWidth = requestedBarWidth + gap;
  const count = Math.min(
    MAX_OUTPUT_BARS,
    Math.max(1, Math.floor((areaWidth + gap) / slotWidth))
  );
  const resampled = resampleWaveformPeaks(peaks, count);
  const step = areaWidth / count;
  const actualBarWidth = Math.min(requestedBarWidth, step);
  const playedUntil = areaWidth * playbackProgress;
  const centerY = areaHeight / 2;

  return resampled.map((peak, index) => {
    const centerX = step * (index + 0.5);
    const barHeight = Math.min(areaHeight, Math.max(minimumHeight, peak * areaHeight));
    return Object.freeze({
      x: centerX - actualBarWidth / 2,
      y: centerY - barHeight / 2,
      width: actualBarWidth,
      height: barHeight,
      played: centerX <= playedUntil
    });
  });
}

/** Formats a non-negative audio time as minutes and zero-padded seconds. */
export function formatAudioTime(seconds) {
  const value = finite(seconds, 'seconds');
  const wholeSeconds = Math.floor(Math.max(0, value));
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  return minutes + ':' + String(remainder).padStart(2, '0');
}
