import test from 'node:test';
import assert from 'node:assert/strict';
import { rectangleFromPoints, rectanglesIntersect } from '../src/selection-geometry.mjs';

test('normalizes a drag rectangle drawn from top-left to bottom-right', () => {
  assert.deepEqual(
    rectangleFromPoints({ x: 10, y: 20 }, { x: 80, y: 90 }),
    { left: 10, top: 20, right: 80, bottom: 90 }
  );
});

test('normalizes a drag rectangle drawn in the reverse direction', () => {
  assert.deepEqual(
    rectangleFromPoints({ x: 80, y: 90 }, { x: 10, y: 20 }),
    { left: 10, top: 20, right: 80, bottom: 90 }
  );
});

test('supports zero-width and zero-height selection rectangles', () => {
  assert.deepEqual(
    rectangleFromPoints({ x: 4, y: 8 }, { x: 4, y: 2 }),
    { left: 4, top: 2, right: 4, bottom: 8 }
  );
  assert.deepEqual(
    rectangleFromPoints({ x: 5, y: 3 }, { x: 9, y: 3 }),
    { left: 5, top: 3, right: 9, bottom: 3 }
  );
});

test('detects partial overlap and containment', () => {
  const first = { left: 0, top: 0, right: 20, bottom: 20 };
  assert.equal(rectanglesIntersect(first, { left: 10, top: 10, right: 30, bottom: 30 }), true);
  assert.equal(rectanglesIntersect(first, { left: 5, top: 5, right: 10, bottom: 10 }), true);
  assert.equal(rectanglesIntersect(first, { left: -5, top: -5, right: 25, bottom: 25 }), true);
});

test('treats touching rectangle edges and corners as intersections', () => {
  const first = { left: 0, top: 0, right: 10, bottom: 10 };
  assert.equal(rectanglesIntersect(first, { left: 10, top: 2, right: 20, bottom: 8 }), true);
  assert.equal(rectanglesIntersect(first, { left: 3, top: 10, right: 8, bottom: 20 }), true);
  assert.equal(rectanglesIntersect(first, { left: 10, top: 10, right: 20, bottom: 20 }), true);
});

test('returns false for rectangles separated horizontally or vertically', () => {
  const first = { left: 0, top: 0, right: 10, bottom: 10 };
  assert.equal(rectanglesIntersect(first, { left: 10.01, top: 0, right: 20, bottom: 10 }), false);
  assert.equal(rectanglesIntersect(first, { left: 0, top: 10.01, right: 10, bottom: 20 }), false);
});

test('returns immutable normalized rectangles', () => {
  const rectangle = rectangleFromPoints({ x: 0, y: 0 }, { x: 1, y: 1 });
  assert.equal(Object.isFrozen(rectangle), true);
});

test('rejects malformed points and non-finite coordinates', () => {
  assert.throws(() => rectangleFromPoints(null, { x: 1, y: 1 }), /point/i);
  assert.throws(() => rectangleFromPoints({ x: 0, y: NaN }, { x: 1, y: 1 }), /finite/i);
  assert.throws(() => rectangleFromPoints({ x: 0, y: 0 }, []), /point/i);
});

test('rejects malformed, inverted or non-finite rectangles', () => {
  assert.throws(() => rectanglesIntersect(null, { left: 0, top: 0, right: 1, bottom: 1 }), /rectangle/i);
  assert.throws(() => rectanglesIntersect({ left: 1, top: 0, right: 0, bottom: 1 }, { left: 0, top: 0, right: 1, bottom: 1 }), /ordered/i);
  assert.throws(() => rectanglesIntersect({ left: 0, top: 0, right: Infinity, bottom: 1 }, { left: 0, top: 0, right: 1, bottom: 1 }), /finite/i);
});
