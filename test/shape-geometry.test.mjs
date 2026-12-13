import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEllipsePath,
  createPolygonPath,
  createPolygonPoints,
  createRectanglePath,
  createShapePath,
  createStarPath,
  createStarPoints
} from '../src/shape-geometry.mjs';

test('creates a plain rectangle path within the exact bounds', () => {
  assert.equal(createRectanglePath({ width: 100, height: 50 }), 'M 0 0 H 100 V 50 H 0 Z');
});

test('creates a rounded rectangle using the bounded percentage radius', () => {
  const path = createRectanglePath({ width: 100, height: 50, cornerRadius: 50 });
  assert.equal(path, 'M 25 0 H 75 Q 100 0 100 25 V 25 Q 100 50 75 50 H 25 Q 0 50 0 25 V 25 Q 0 0 25 0 Z');
});

test('clamps rectangle corner radius to the supported range', () => {
  assert.equal(
    createRectanglePath({ width: 100, height: 50, cornerRadius: 99 }),
    createRectanglePath({ width: 100, height: 50, cornerRadius: 50 })
  );
});

test('creates an ellipse path centered in a non-square view box', () => {
  assert.equal(createEllipsePath({ width: 100, height: 50 }), 'M 0 25 A 50 25 0 1 0 100 25 A 50 25 0 1 0 0 25 Z');
});

test('creates the default five-sided polygon with the top vertex first', () => {
  const points = createPolygonPoints({ width: 100, height: 100 });
  assert.equal(points.length, 5);
  assert.ok(Math.abs(points[0].x - 50) < 1e-9);
  assert.equal(points[0].y, 0);
  assert.ok(points.every(Object.isFrozen));
});

test('clamps polygon side counts to the supported 3–12 range', () => {
  assert.equal(createPolygonPoints({ width: 100, height: 100, sides: 1 }).length, 3);
  assert.equal(createPolygonPoints({ width: 100, height: 100, sides: 99 }).length, 12);
});

test('creates polygon paths with and without rounded corners', () => {
  const plain = createPolygonPath({ width: 100, height: 100, sides: 3 });
  const rounded = createPolygonPath({ width: 100, height: 100, sides: 3, cornerRadius: 6 });
  assert.match(plain, /^M .* L .* L .* Z$/);
  assert.match(rounded, /^M .* Q .* L .* Q .* L .* Q .* Z$/);
  assert.notEqual(plain, rounded);
});

test('creates the default five-point star with ten alternating vertices', () => {
  const points = createStarPoints({ width: 100, height: 100 });
  assert.equal(points.length, 10);
  assert.ok(Math.abs(points[0].x - 50) < 1e-9);
  assert.equal(points[0].y, 0);
  assert.ok(points.every(Object.isFrozen));
});

test('star depth is bounded and changes the inner vertices', () => {
  const shallow = createStarPoints({ width: 100, height: 100, depth: 0.1 });
  const deep = createStarPoints({ width: 100, height: 100, depth: 0.9 });
  assert.notDeepEqual(shallow[1], deep[1]);
  assert.equal(
    createStarPath({ width: 100, height: 100, depth: 2 }),
    createStarPath({ width: 100, height: 100, depth: 0.99 })
  );
});

test('dispatches all four supported Brightdesk shape types', () => {
  assert.equal(createShapePath({ type: 'rectangle', width: 100, height: 50 }), createRectanglePath({ width: 100, height: 50 }));
  assert.equal(createShapePath({ type: 'ellipse', width: 100, height: 50 }), createEllipsePath({ width: 100, height: 50 }));
  assert.equal(createShapePath({ type: 'polygon', width: 100, height: 100 }), createPolygonPath({ width: 100, height: 100 }));
  assert.equal(createShapePath({ type: 'star', width: 100, height: 100 }), createStarPath({ width: 100, height: 100 }));
});

test('rejects unsupported shape types', () => {
  assert.throws(() => createShapePath({ type: 'logo', width: 10, height: 10 }), /Unsupported shape type/);
});

test('rejects zero, negative, non-finite and excessively large dimensions', () => {
  for (const width of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 1_000_001]) {
    assert.throws(() => createEllipsePath({ width, height: 10 }));
  }
});

test('rejects non-finite shape configuration values', () => {
  assert.throws(() => createRectanglePath({ width: 10, height: 10, cornerRadius: Number.NaN }));
  assert.throws(() => createPolygonPoints({ width: 10, height: 10, sides: Number.POSITIVE_INFINITY }));
  assert.throws(() => createStarPoints({ width: 10, height: 10, depth: Number.NaN }));
});

test('geometry output is deterministic and does not include caller-controlled text', () => {
  const first = createShapePath({ type: 'polygon', width: 320, height: 180, sides: 6, cornerRadius: 5 });
  const second = createShapePath({ type: 'polygon', width: 320, height: 180, sides: 6, cornerRadius: 5 });
  assert.equal(first, second);
  assert.doesNotMatch(first, /[<>"']/);
});
