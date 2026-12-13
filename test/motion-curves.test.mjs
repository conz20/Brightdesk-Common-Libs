import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCubicBezier,
  evaluateScalarSegment,
  getDefaultBezierLeftHandle,
  getDefaultBezierRightHandle,
  solveBezierProgressForTime,
  splitCubicBezierAtProgress
} from '../src/motion-curves.mjs';

const left = Object.freeze({ time: 0, value: 0 });
const right = Object.freeze({ time: 100, value: 100 });

test('evaluates cubic Bezier endpoints exactly', () => {
  assert.equal(evaluateCubicBezier({ progress: 0, p0: 2, p1: 4, p2: 8, p3: 10 }), 2);
  assert.equal(evaluateCubicBezier({ progress: 1, p0: 2, p1: 4, p2: 8, p3: 10 }), 10);
});

test('clamps Bezier progress at both ends', () => {
  assert.equal(evaluateCubicBezier({ progress: -1, p0: 0, p1: 0, p2: 1, p3: 1 }), 0);
  assert.equal(evaluateCubicBezier({ progress: 2, p0: 0, p1: 0, p2: 1, p3: 1 }), 1);
});

test('returns default outgoing and incoming one-third handles', () => {
  assert.deepEqual(getDefaultBezierRightHandle({ leftKey: left, rightKey: right }), { dt: 100 / 3, dv: 100 / 3 });
  assert.deepEqual(getDefaultBezierLeftHandle({ leftKey: left, rightKey: right }), { dt: -100 / 3, dv: -100 / 3 });
});

test('solves the linear time curve at its midpoint', () => {
  const progress = solveBezierProgressForTime({ time: 50, leftKey: left, rightKey: right });
  assert.ok(Math.abs(progress - 0.5) < 1e-6);
});

test('solves custom monotonic time handles', () => {
  const progress = solveBezierProgressForTime({
    time: 25,
    leftKey: { time: 0, value: 0, rightHandle: { dt: 0, dv: 0 } },
    rightKey: { time: 100, value: 100, leftHandle: { dt: 0, dv: 0 } }
  });
  assert.ok(progress > 0 && progress < 0.5);
});

test('clamps time handles to preserve monotonic segment time', () => {
  const progress = solveBezierProgressForTime({
    time: 50,
    leftKey: { time: 0, value: 0, rightHandle: { dt: 500, dv: 0 } },
    rightKey: { time: 100, value: 100, leftHandle: { dt: -500, dv: 0 } }
  });
  assert.ok(progress >= 0 && progress <= 1);
});

test('step interpolation holds the left value until the right key', () => {
  assert.equal(evaluateScalarSegment({ time: 49, leftKey: left, rightKey: right, mode: 'step' }), 0);
  assert.equal(evaluateScalarSegment({ time: 100, leftKey: left, rightKey: right, mode: 'step' }), 100);
});

test('linear interpolation returns the expected scalar values', () => {
  assert.equal(evaluateScalarSegment({ time: 25, leftKey: left, rightKey: right }), 25);
  assert.equal(evaluateScalarSegment({ time: 50, leftKey: left, rightKey: right, mode: 'linear' }), 50);
});

test('Bezier interpolation uses default tangent handles', () => {
  assert.ok(Math.abs(evaluateScalarSegment({ time: 50, leftKey: left, rightKey: right, mode: 'bezier' }) - 50) < 0.001);
});

test('Bezier interpolation responds to custom easing handles', () => {
  const value = evaluateScalarSegment({
    time: 25,
    leftKey: { time: 0, value: 0, rightHandle: { dt: 30, dv: 0 } },
    rightKey: { time: 100, value: 100, leftHandle: { dt: -30, dv: 0 } },
    mode: 'bezier'
  });
  assert.ok(value < 25);
});

test('returns endpoint values outside the segment bounds', () => {
  assert.equal(evaluateScalarSegment({ time: -5, leftKey: left, rightKey: right, mode: 'bezier' }), 0);
  assert.equal(evaluateScalarSegment({ time: 105, leftKey: left, rightKey: right, mode: 'bezier' }), 100);
});

test('does not mutate input keys or handles', () => {
  const a = Object.freeze({ time: 0, value: 5, rightHandle: Object.freeze({ dt: 20, dv: 30 }) });
  const b = Object.freeze({ time: 100, value: 80, leftHandle: Object.freeze({ dt: -10, dv: -15 }) });
  const before = JSON.stringify([a, b]);
  evaluateScalarSegment({ time: 35, leftKey: a, rightKey: b, mode: 'bezier' });
  assert.equal(JSON.stringify([a, b]), before);
});

test('rejects invalid key order, modes, values and non-finite time', () => {
  assert.throws(() => evaluateScalarSegment({ time: 1, leftKey: { time: 2, value: 1 }, rightKey: { time: 2, value: 3 } }), /greater than/);
  assert.throws(() => evaluateScalarSegment({ time: 1, leftKey: left, rightKey: right, mode: 'elastic' }), /Unsupported interpolation mode/);
  assert.throws(() => evaluateScalarSegment({ time: Number.NaN, leftKey: left, rightKey: right }), /finite number/);
  assert.throws(() => evaluateScalarSegment({ time: 1, leftKey: { time: 0, value: Infinity }, rightKey: right }), /finite number/);
});

test('bounds solver iterations to avoid unbounded work', () => {
  assert.throws(() => solveBezierProgressForTime({ time: 50, leftKey: left, rightKey: right, iterations: 1000 }), /iterations/);
});


test('splits a cubic Bezier curve at both endpoints without changing its trace', () => {
  const points = {
    p0: { x: 0, y: 2 },
    p1: { x: 10, y: 30 },
    p2: { x: 80, y: -10 },
    p3: { x: 100, y: 50 }
  };
  const atStart = splitCubicBezierAtProgress({ ...points, progress: 0 });
  const atEnd = splitCubicBezierAtProgress({ ...points, progress: 1 });
  assert.deepEqual(atStart.left, [points.p0, points.p0, points.p0, points.p0]);
  assert.deepEqual(atStart.right, [points.p0, points.p1, points.p2, points.p3]);
  assert.deepEqual(atEnd.left, [points.p0, points.p1, points.p2, points.p3]);
  assert.deepEqual(atEnd.right, [points.p3, points.p3, points.p3, points.p3]);
});

test('de Casteljau halves reproduce the original curve on each remapped interval', () => {
  const original = {
    p0: { x: 0, y: 0 },
    p1: { x: 25, y: 80 },
    p2: { x: 75, y: -20 },
    p3: { x: 100, y: 40 }
  };
  const splitProgress = 0.37;
  const split = splitCubicBezierAtProgress({ ...original, progress: splitProgress });
  const evaluatePoint = (points, progress) => ({
    x: evaluateCubicBezier({
      progress,
      p0: points[0].x, p1: points[1].x, p2: points[2].x, p3: points[3].x
    }),
    y: evaluateCubicBezier({
      progress,
      p0: points[0].y, p1: points[1].y, p2: points[2].y, p3: points[3].y
    })
  });
  for (const localProgress of [0, 0.2, 0.5, 0.8, 1]) {
    const leftExpected = evaluatePoint(
      [original.p0, original.p1, original.p2, original.p3],
      localProgress * splitProgress
    );
    const leftActual = evaluatePoint(split.left, localProgress);
    assert.ok(Math.abs(leftExpected.x - leftActual.x) < 1e-9);
    assert.ok(Math.abs(leftExpected.y - leftActual.y) < 1e-9);

    const rightExpected = evaluatePoint(
      [original.p0, original.p1, original.p2, original.p3],
      splitProgress + localProgress * (1 - splitProgress)
    );
    const rightActual = evaluatePoint(split.right, localProgress);
    assert.ok(Math.abs(rightExpected.x - rightActual.x) < 1e-9);
    assert.ok(Math.abs(rightExpected.y - rightActual.y) < 1e-9);
  }
});

test('returns frozen curve halves and does not mutate control points', () => {
  const points = {
    p0: Object.freeze({ x: 1, y: 2 }),
    p1: Object.freeze({ x: 3, y: 4 }),
    p2: Object.freeze({ x: 5, y: 6 }),
    p3: Object.freeze({ x: 7, y: 8 })
  };
  const before = JSON.stringify(points);
  const split = splitCubicBezierAtProgress({ ...points, progress: 0.4 });
  assert.ok(Object.isFrozen(split));
  assert.ok(Object.isFrozen(split.left));
  assert.ok(Object.isFrozen(split.right));
  assert.ok(split.left.every(Object.isFrozen));
  assert.ok(split.right.every(Object.isFrozen));
  assert.equal(JSON.stringify(points), before);
});

test('rejects out-of-range or non-finite split progress and invalid points', () => {
  const points = {
    p0: { x: 0, y: 0 },
    p1: { x: 1, y: 2 },
    p2: { x: 3, y: 2 },
    p3: { x: 4, y: 0 }
  };
  assert.throws(() => splitCubicBezierAtProgress({ ...points, progress: -0.1 }), /between zero and one/);
  assert.throws(() => splitCubicBezierAtProgress({ ...points, progress: 1.1 }), /between zero and one/);
  assert.throws(() => splitCubicBezierAtProgress({ ...points, progress: Number.NaN }), /finite number/);
  assert.throws(() => splitCubicBezierAtProgress({ ...points, p2: { x: Number.POSITIVE_INFINITY, y: 0 }, progress: 0.5 }), /finite number/);
});
