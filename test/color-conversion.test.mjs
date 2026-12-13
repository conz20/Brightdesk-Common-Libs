import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hexToRgb,
  rgbToHex,
  rgbToHsv,
  hsvToRgb,
  hexToHsv,
  hsvToHex
} from '../src/color-conversion.mjs';

test('converts primary and secondary RGB colours to HSV', () => {
  assert.deepEqual(rgbToHsv({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, v: 100 });
  assert.deepEqual(rgbToHsv({ r: 0, g: 255, b: 0 }), { h: 120, s: 100, v: 100 });
  assert.deepEqual(rgbToHsv({ r: 0, g: 0, b: 255 }), { h: 240, s: 100, v: 100 });
  assert.deepEqual(rgbToHsv({ r: 255, g: 0, b: 255 }), { h: 300, s: 100, v: 100 });
});

test('converts greyscale RGB colours without introducing hue or saturation', () => {
  assert.deepEqual(rgbToHsv({ r: 128, g: 128, b: 128 }), { h: 0, s: 0, v: 128 / 255 * 100 });
  assert.deepEqual(rgbToHsv({ r: 0, g: 0, b: 0 }), { h: 0, s: 0, v: 0 });
  assert.deepEqual(rgbToHsv({ r: 255, g: 255, b: 255 }), { h: 0, s: 0, v: 100 });
});

test('parses three- and six-digit hexadecimal RGB values', () => {
  assert.deepEqual(hexToRgb('#0f8'), { r: 0, g: 255, b: 136 });
  assert.deepEqual(hexToRgb('#00FF88'), { r: 0, g: 255, b: 136 });
  assert.deepEqual(hexToRgb('#aBcDeF'), { r: 171, g: 205, b: 239 });
});

test('formats RGB values as lower-case six-digit hex', () => {
  assert.equal(rgbToHex({ r: 0, g: 255, b: 136 }), '#00ff88');
  assert.equal(rgbToHex({ r: 171, g: 205, b: 239 }), '#abcdef');
});

test('converts HSV hue sectors to rounded RGB values', () => {
  assert.deepEqual(hsvToRgb({ h: 0, s: 100, v: 100 }), { r: 255, g: 0, b: 0 });
  assert.deepEqual(hsvToRgb({ h: 60, s: 100, v: 100 }), { r: 255, g: 255, b: 0 });
  assert.deepEqual(hsvToRgb({ h: 120, s: 100, v: 100 }), { r: 0, g: 255, b: 0 });
  assert.deepEqual(hsvToRgb({ h: 180, s: 100, v: 100 }), { r: 0, g: 255, b: 255 });
  assert.deepEqual(hsvToRgb({ h: 240, s: 100, v: 100 }), { r: 0, g: 0, b: 255 });
  assert.deepEqual(hsvToRgb({ h: 300, s: 100, v: 100 }), { r: 255, g: 0, b: 255 });
  assert.deepEqual(hsvToRgb({ h: 360, s: 100, v: 100 }), { r: 255, g: 0, b: 0 });
});

test('round-trips representative colours through hex and HSV', () => {
  for (const hex of ['#000000', '#ffffff', '#e85d04', '#3a86ff', '#6a994e', '#0f8']) {
    assert.equal(hsvToHex(hexToHsv(hex)), rgbToHex(hexToRgb(hex)));
  }
});

test('rejects malformed hex colours', () => {
  for (const value of ['000000', '#12', '#1234', '#12345', '#1234567', '#gggggg', '', null, 12]) {
    assert.throws(() => hexToRgb(value), /hex/i);
  }
});

test('rejects RGB channels outside the integer byte range', () => {
  for (const colour of [
    { r: -1, g: 0, b: 0 }, { r: 256, g: 0, b: 0 },
    { r: 0.5, g: 0, b: 0 }, { r: 0, g: Infinity, b: 0 },
    null, [], 'red'
  ]) {
    assert.throws(() => rgbToHex(colour), /RGB/i);
  }
});

test('rejects HSV values outside their documented ranges', () => {
  for (const colour of [
    { h: -1, s: 0, v: 0 }, { h: 361, s: 0, v: 0 },
    { h: 0, s: -1, v: 0 }, { h: 0, s: 101, v: 0 },
    { h: 0, s: 0, v: -1 }, { h: 0, s: 0, v: 101 },
    { h: NaN, s: 0, v: 0 }, null, [], 'red'
  ]) {
    assert.throws(() => hsvToRgb(colour), /HSV/i);
  }
});

test('returns immutable conversion records', () => {
  const rgb = hexToRgb('#123456');
  const hsv = hexToHsv('#123456');
  assert.equal(Object.isFrozen(rgb), true);
  assert.equal(Object.isFrozen(hsv), true);
});
