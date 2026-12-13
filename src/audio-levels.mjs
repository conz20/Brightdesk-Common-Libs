// SPDX-License-Identifier: MIT
//
// Framework-neutral audio level and display-curve helpers. The logarithmic
// gain, slider and waveform mappings are adapted from a permissively licensed
// upstream audio timeline utility. Provenance and the selected MIT licence
// are retained in THIRD_PARTY_NOTICES.md.

const DEFAULT_MIN_DB = -60;
const DEFAULT_MAX_DB = 20;
const DEFAULT_CURVE_EXPONENT = 2;
const DEFAULT_MIN_DISPLAY_DB = -40;
const DEFAULT_WAVEFORM_EXPONENT = 1.5;

function finite(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
}

function resolveGainRange(options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Audio level options must be an object.');
  }
  const minDb = finite(options.minDb ?? DEFAULT_MIN_DB, 'minDb');
  const maxDb = finite(options.maxDb ?? DEFAULT_MAX_DB, 'maxDb');
  if (minDb >= maxDb) {
    throw new RangeError('dB range must have minDb lower than maxDb.');
  }
  const curveExponent = finite(options.curveExponent ?? DEFAULT_CURVE_EXPONENT, 'curveExponent');
  if (curveExponent <= 0) {
    throw new RangeError('curveExponent must be greater than zero.');
  }
  const minGain = 10 ** (minDb / 20);
  const maxGain = 10 ** (maxDb / 20);
  const gainRange = maxGain - minGain;
  if (!Number.isFinite(minGain) || minGain <= 0 || !Number.isFinite(maxGain) || !Number.isFinite(gainRange) || gainRange <= 0) {
    throw new RangeError('dB range must produce finite positive gain values.');
  }
  return { minDb, maxDb, curveExponent, minGain, maxGain, gainRange };
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

/** Convert dB to linear gain, clamping to the configured dB range. */
export function decibelsToLinearGain(db, options = {}) {
  finite(db, 'decibels');
  const range = resolveGainRange(options);
  return 10 ** (clamp(db, range.minDb, range.maxDb) / 20);
}

/** Convert linear gain to dB, mapping zero gain to the configured minimum. */
export function linearGainToDecibels(gain, options = {}) {
  finite(gain, 'linear gain');
  const range = resolveGainRange(options);
  if (gain < 0) throw new RangeError('linear gain must not be negative.');
  if (gain === 0) return range.minDb;
  return clamp(20 * Math.log10(gain), range.minDb, range.maxDb);
}

/** Map a dB value to a vertical slider position (0 top/max, 100 bottom/min). */
export function decibelsToSliderPosition(db, options = {}) {
  finite(db, 'decibels');
  const range = resolveGainRange(options);
  const gain = 10 ** (clamp(db, range.minDb, range.maxDb) / 20);
  const normalizedGain = clamp((gain - range.minGain) / range.gainRange, 0, 1);
  const progress = normalizedGain ** (1 / range.curveExponent);
  return (1 - progress) * 100;
}

/** Inverse of decibelsToSliderPosition; input is a 0–100 vertical position. */
export function sliderPositionToDecibels(position, options = {}) {
  finite(position, 'slider position');
  const range = resolveGainRange(options);
  const progress = 1 - clamp(position, 0, 100) / 100;
  const normalizedGain = progress ** range.curveExponent;
  const gain = range.minGain + normalizedGain * range.gainRange;
  return clamp(20 * Math.log10(gain), range.minDb, range.maxDb);
}

/** Convert output amplitude to a normalized logarithmic waveform-bar height. */
export function outputAmplitudeToBarFraction(outputAmplitude, options = {}) {
  finite(outputAmplitude, 'output amplitude');
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Waveform display options must be an object.');
  }
  const minDisplayDb = finite(options.minDisplayDb ?? DEFAULT_MIN_DISPLAY_DB, 'minDisplayDb');
  const curveExponent = finite(options.curveExponent ?? DEFAULT_WAVEFORM_EXPONENT, 'curveExponent');
  if (minDisplayDb >= 0) {
    throw new RangeError('minDisplayDb must be negative.');
  }
  if (curveExponent <= 0) {
    throw new RangeError('curveExponent must be greater than zero.');
  }
  if (outputAmplitude <= 0) return 0;
  const db = 20 * Math.log10(outputAmplitude);
  if (db <= minDisplayDb) return 0;
  return Math.min(1, ((db - minDisplayDb) / -minDisplayDb) ** curveExponent);
}
