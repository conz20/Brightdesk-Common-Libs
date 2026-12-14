import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_GRADIENT_SOURCE_LENGTH,
  parseCssGradient,
  stringifyCssGradient
} from '../src/css-gradient-parser.mjs';

test('parses a linear gradient with direction and positioned color stops', () => {
  const [gradient] = parseCssGradient('linear-gradient(to right, #ff0000 0%, rgba(0,0,255,0.5) 100%)');
  assert.equal(gradient.type, 'linear-gradient');
  assert.deepEqual(gradient.orientation, { type: 'directional', value: 'right' });
  assert.equal(gradient.colorStops.length, 2);
  assert.equal(gradient.colorStops[0].type, 'hex');
  assert.equal(gradient.colorStops[0].value, 'ff0000');
  assert.equal(gradient.colorStops[0].length.type, '%');
  assert.equal(gradient.colorStops[0].length.value, '0');
  assert.equal(gradient.colorStops[1].type, 'rgba');
});

test('parses a radial gradient with a shape and position', () => {
  const [gradient] = parseCssGradient('radial-gradient(circle at center, red 0%, blue 100%)');
  assert.equal(gradient.type, 'radial-gradient');
  assert.equal(gradient.orientation[0].type, 'shape');
  assert.equal(gradient.orientation[0].value, 'circle');
  assert.equal(gradient.colorStops.length, 2);
});

test('parses conic gradients with angle and color stops', () => {
  const [gradient] = parseCssGradient('conic-gradient(from 45deg at 50% 50%, red 0deg, blue 360deg)');
  assert.equal(gradient.type, 'conic-gradient');
  assert.equal(gradient.orientation.type, 'conic');
  assert.equal(gradient.orientation.angle.type, 'angular');
  assert.equal(gradient.colorStops.length, 2);
});

test('accepts angle colour-stop positions in conic gradients and round-trips them', () => {
  const [gradient] = parseCssGradient('conic-gradient(red 0deg 90deg, blue 0.25turn, green 3.14rad)');
  assert.equal(gradient.colorStops.length, 3);
  assert.deepEqual(gradient.colorStops[0].length, { type: 'angular', value: '0', unit: 'deg' });
  assert.deepEqual(gradient.colorStops[0].length2, { type: 'angular', value: '90', unit: 'deg' });
  assert.equal(gradient.colorStops[1].length.unit, 'turn');
  assert.equal(gradient.colorStops[2].length.unit, 'rad');
  const parsed = parseCssGradient('repeating-conic-gradient(from 0deg, black 0deg 10deg, white 10deg 20deg)');
  assert.deepEqual(parseCssGradient(stringifyCssGradient(parsed)), parsed);
});

test('parses repeating gradients and multiple gradient layers', () => {
  const gradients = parseCssGradient(
    'repeating-linear-gradient(45deg, red 0px, blue 10px), radial-gradient(circle, white, black)'
  );
  assert.equal(gradients.length, 2);
  assert.equal(gradients[0].type, 'repeating-linear-gradient');
  assert.equal(gradients[1].type, 'radial-gradient');
});

test('round-trips a valid gradient through the AST serializer', () => {
  const parsed = parseCssGradient('linear-gradient(to right, red, blue)');
  const css = stringifyCssGradient(parsed);
  const reparsed = parseCssGradient(css);
  assert.deepEqual(reparsed, parsed);
});

test('rejects non-string input and malformed gradient syntax', () => {
  assert.throws(() => parseCssGradient(null), /must be a string/);
  assert.throws(() => parseCssGradient('linear-gradient(red, )'));
});

test('bounds input length before invoking the parser', () => {
  assert.equal(MAX_GRADIENT_SOURCE_LENGTH, 65_536);
  assert.throws(
    () => parseCssGradient('x'.repeat(MAX_GRADIENT_SOURCE_LENGTH + 1)),
    /65536-character limit/
  );
});
