import test from 'node:test';
import assert from 'node:assert/strict';
import { dimensionToAspectRatio } from '../src/aspect-ratio.mjs';

test('reduces common landscape and portrait pixel dimensions', () => {
  assert.equal(dimensionToAspectRatio({ width: 1920, height: 1080 }), '16:9');
  assert.equal(dimensionToAspectRatio({ width: 1080, height: 1920 }), '9:16');
  assert.equal(dimensionToAspectRatio({ width: 1280, height: 720 }), '16:9');
});

test('reduces square and common photo dimensions', () => {
  assert.equal(dimensionToAspectRatio({ width: 1000, height: 1000 }), '1:1');
  assert.equal(dimensionToAspectRatio({ width: 4000, height: 3000 }), '4:3');
  assert.equal(dimensionToAspectRatio({ width: 3000, height: 2000 }), '3:2');
});

test('handles coprime and prime dimensions without changing their ratio', () => {
  assert.equal(dimensionToAspectRatio({ width: 997, height: 991 }), '997:991');
  assert.equal(dimensionToAspectRatio({ width: 17, height: 19 }), '17:19');
});

test('handles large safe integer pixel dimensions', () => {
  assert.equal(
    dimensionToAspectRatio({ width: 8_000_000_000, height: 4_500_000_000 }),
    '16:9'
  );
});

test('rejects zero and negative dimensions', () => {
  assert.throws(() => dimensionToAspectRatio({ width: 0, height: 100 }), /width/);
  assert.throws(() => dimensionToAspectRatio({ width: 100, height: 0 }), /height/);
  assert.throws(() => dimensionToAspectRatio({ width: -100, height: 100 }), /width/);
  assert.throws(() => dimensionToAspectRatio({ width: 100, height: -100 }), /height/);
});

test('rejects fractional, infinite and unsafe integer dimensions', () => {
  assert.throws(() => dimensionToAspectRatio({ width: 10.5, height: 10 }), /width/);
  assert.throws(() => dimensionToAspectRatio({ width: 10, height: 10.5 }), /height/);
  assert.throws(() => dimensionToAspectRatio({ width: Infinity, height: 10 }), /width/);
  assert.throws(() => dimensionToAspectRatio({ width: Number.MAX_SAFE_INTEGER + 1, height: 10 }), /width/);
});
