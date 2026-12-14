import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decibelsToLinearGain,
  linearGainToDecibels,
  decibelsToSliderPosition,
  sliderPositionToDecibels,
  outputAmplitudeToBarFraction
} from '../src/audio-levels.mjs';

test('converts decibels to linear gain using the configured range', () => {
  assert.equal(decibelsToLinearGain(-60), 0.001);
  assert.equal(decibelsToLinearGain(0), 1);
  assert.equal(decibelsToLinearGain(20), 10);
  assert.equal(decibelsToLinearGain(-100), 0.001);
  assert.equal(decibelsToLinearGain(40), 10);
});

test('converts linear gain back to decibels and maps zero to the minimum', () => {
  assert.equal(linearGainToDecibels(1), 0);
  assert.equal(linearGainToDecibels(10), 20);
  assert.equal(linearGainToDecibels(0.001), -60);
  assert.equal(linearGainToDecibels(0), -60);
});

test('supports custom dB limits', () => {
  const options = { minDb: -48, maxDb: 12 };
  assert.equal(decibelsToLinearGain(-48, options), 10 ** (-48 / 20));
  assert.equal(decibelsToLinearGain(12, options), 10 ** (12 / 20));
  assert.equal(linearGainToDecibels(0, options), -48);
});

test('maps volume dB values onto the top-to-bottom slider range', () => {
  assert.equal(decibelsToSliderPosition(20), 0);
  assert.equal(decibelsToSliderPosition(-60), 100);
  assert.equal(sliderPositionToDecibels(0), 20);
  assert.equal(sliderPositionToDecibels(100), -60);
  assert.ok(decibelsToSliderPosition(0) > 0);
  assert.ok(decibelsToSliderPosition(0) < 100);
});

test('slider-to-dB conversion round-trips intermediate positions', () => {
  for (const position of [5, 20, 50, 75, 95]) {
    const db = sliderPositionToDecibels(position);
    assert.ok(Math.abs(decibelsToSliderPosition(db) - position) < 1e-10);
  }
});

test('allows a custom positive slider curve exponent', () => {
  const options = { curveExponent: 1.5 };
  assert.equal(decibelsToSliderPosition(20, options), 0);
  assert.equal(decibelsToSliderPosition(-60, options), 100);
  const middle = sliderPositionToDecibels(50, options);
  assert.ok(Math.abs(decibelsToSliderPosition(middle, options) - 50) < 1e-10);
});

test('maps output amplitude to logarithmic waveform height', () => {
  assert.equal(outputAmplitudeToBarFraction(0), 0);
  assert.equal(outputAmplitudeToBarFraction(-1), 0);
  assert.equal(outputAmplitudeToBarFraction(0.01), 0);
  assert.ok(Math.abs(outputAmplitudeToBarFraction(0.1) - (0.5 ** 1.5)) < 1e-12);
  assert.equal(outputAmplitudeToBarFraction(1), 1);
  assert.equal(outputAmplitudeToBarFraction(10), 1);
});

test('supports a custom waveform display floor and curve', () => {
  const options = { minDisplayDb: -60, curveExponent: 2 };
  assert.equal(outputAmplitudeToBarFraction(0.001, options), 0);
  assert.ok(Math.abs(outputAmplitudeToBarFraction(0.1, options) - (2 / 3) ** 2) < 1e-12);
});

test('rejects invalid dB ranges, exponents and non-finite inputs', () => {
  assert.throws(() => decibelsToLinearGain(NaN), /finite/i);
  assert.throws(() => decibelsToLinearGain(0, { minDb: 10, maxDb: 10 }), /range/i);
  assert.throws(() => decibelsToLinearGain(0, { minDb: -1e308, maxDb: 1e308 }), /finite positive gain/i);
  assert.throws(() => linearGainToDecibels(-1), /gain/i);
  assert.throws(() => decibelsToSliderPosition(Infinity), /finite/i);
  assert.throws(() => sliderPositionToDecibels(50, { curveExponent: 0 }), /exponent/i);
  assert.throws(() => sliderPositionToDecibels(NaN), /finite/i);
  assert.throws(() => outputAmplitudeToBarFraction(Infinity), /finite/i);
  assert.throws(() => outputAmplitudeToBarFraction(0.5, { minDisplayDb: 0 }), /negative/i);
});
