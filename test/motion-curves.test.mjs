import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCubicBezier,
  evaluateScalarSegment,
  getDefaultBezierLeftHandle,
  getDefaultBezierRightHandle,
  solveBezierProgressForTime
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
