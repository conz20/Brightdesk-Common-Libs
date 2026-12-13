// SPDX-License-Identifier: MIT
//
// Brightdesk-owned, framework-neutral scalar interpolation helpers. The
// cubic-Bezier evaluation and time-solving approach is adapted from an
// upstream editor's generic curve helpers. Attribution and the selected MIT
// licence are recorded in THIRD_PARTY_NOTICES.md.

const DEFAULT_SOLVE_ITERATIONS = 24;
const MAX_SOLVE_ITERATIONS = 64;

function finiteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
  return value;
}

function readKey(key, name) {
  if (!key || typeof key !== 'object' || Array.isArray(key)) {
    throw new TypeError(`${name} must be an object with finite time and value properties.`);
  }
  return {
    time: finiteNumber(key.time, `${name}.time`),
    value: finiteNumber(key.value, `${name}.value`),
    leftHandle: key.leftHandle,
    rightHandle: key.rightHandle
  };
}

function readHandle(handle, name, fallback) {
  if (handle === undefined || handle === null) return fallback;
  if (!handle || typeof handle !== 'object' || Array.isArray(handle)) {
    throw new TypeError(`${name} must be an object containing finite dt and dv values.`);
  }
  return {
    dt: finiteNumber(handle.dt, `${name}.dt`),
    dv: finiteNumber(handle.dv, `${name}.dv`)
  };
}

/** Evaluates one scalar coordinate on a cubic Bezier curve at progress 0–1. */
export function evaluateCubicBezier({ progress, p0, p1, p2, p3 } = {}) {
  const t = Math.max(0, Math.min(1, finiteNumber(progress, 'progress')));
  const start = finiteNumber(p0, 'p0');
  const control1 = finiteNumber(p1, 'p1');
  const control2 = finiteNumber(p2, 'p2');
  const end = finiteNumber(p3, 'p3');
  const inverse = 1 - t;
  return inverse ** 3 * start
    + 3 * inverse ** 2 * t * control1
    + 3 * inverse * t ** 2 * control2
    + t ** 3 * end;
}

/** Returns the default outgoing one-third tangent handle for a key pair. */
export function getDefaultBezierRightHandle({ leftKey, rightKey } = {}) {
  const left = readKey(leftKey, 'leftKey');
  const right = readKey(rightKey, 'rightKey');
  const span = right.time - left.time;
  if (span <= 0) throw new RangeError('rightKey.time must be greater than leftKey.time.');
  return Object.freeze({ dt: span / 3, dv: (right.value - left.value) / 3 });
}

/** Returns the default incoming one-third tangent handle for a key pair. */
export function getDefaultBezierLeftHandle({ leftKey, rightKey } = {}) {
  const left = readKey(leftKey, 'leftKey');
  const right = readKey(rightKey, 'rightKey');
  const span = right.time - left.time;
  if (span <= 0) throw new RangeError('rightKey.time must be greater than leftKey.time.');
  return Object.freeze({ dt: -span / 3, dv: -(right.value - left.value) / 3 });
}

/**
 * Finds the cubic Bezier parameter whose x-coordinate corresponds to `time`.
 * Time handles are clamped into the segment so the x-coordinate remains
 * monotonic. A bounded bisection avoids Newton-step divergence at flat slopes.
 */
export function solveBezierProgressForTime({ time, leftKey, rightKey, iterations = DEFAULT_SOLVE_ITERATIONS } = {}) {
  const targetTime = finiteNumber(time, 'time');
  const left = readKey(leftKey, 'leftKey');
  const right = readKey(rightKey, 'rightKey');
  const span = right.time - left.time;
  if (span <= 0) throw new RangeError('rightKey.time must be greater than leftKey.time.');
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_SOLVE_ITERATIONS) {
    throw new RangeError(`iterations must be an integer from 1 to ${MAX_SOLVE_ITERATIONS}.`);
  }
  if (targetTime <= left.time) return 0;
  if (targetTime >= right.time) return 1;

  const rightHandle = readHandle(
    left.rightHandle,
    'leftKey.rightHandle',
    getDefaultBezierRightHandle({ leftKey: left, rightKey: right })
  );
  const leftHandle = readHandle(
    right.leftHandle,
    'rightKey.leftHandle',
    getDefaultBezierLeftHandle({ leftKey: left, rightKey: right })
  );
  const p0 = left.time;
  const p1 = left.time + Math.max(0, Math.min(span, rightHandle.dt));
  const p2 = right.time + Math.max(-span, Math.min(0, leftHandle.dt));
  const p3 = right.time;

  let lower = 0;
  let upper = 1;
  for (let index = 0; index < iterations; index += 1) {
    const middle = (lower + upper) / 2;
    const estimate = evaluateCubicBezier({ progress: middle, p0, p1, p2, p3 });
    if (estimate < targetTime) lower = middle;
    else upper = middle;
  }
  return (lower + upper) / 2;
}

/**
 * Evaluates one scalar segment using step, linear or cubic-Bezier interpolation.
 * Times outside the segment return the nearest endpoint value. The function
 * reads but never mutates either key.
 */
export function evaluateScalarSegment({ time, leftKey, rightKey, mode = 'linear' } = {}) {
  const currentTime = finiteNumber(time, 'time');
  const left = readKey(leftKey, 'leftKey');
  const right = readKey(rightKey, 'rightKey');
  if (right.time <= left.time) throw new RangeError('rightKey.time must be greater than leftKey.time.');
  if (!['step', 'linear', 'bezier'].includes(mode)) {
    throw new RangeError(`Unsupported interpolation mode: ${String(mode)}.`);
  }
  if (currentTime <= left.time) return left.value;
  if (currentTime >= right.time) return right.value;
  if (mode === 'step') return left.value;

  const span = right.time - left.time;
  if (mode === 'linear') {
    const progress = (currentTime - left.time) / span;
    return left.value + (right.value - left.value) * progress;
  }

  const progress = solveBezierProgressForTime({ time: currentTime, leftKey: left, rightKey: right });
  const rightHandle = readHandle(
    left.rightHandle,
    'leftKey.rightHandle',
    getDefaultBezierRightHandle({ leftKey: left, rightKey: right })
  );
  const leftHandle = readHandle(
    right.leftHandle,
    'rightKey.leftHandle',
    getDefaultBezierLeftHandle({ leftKey: left, rightKey: right })
  );
  return evaluateCubicBezier({
    progress,
    p0: left.value,
    p1: left.value + rightHandle.dv,
    p2: right.value + leftHandle.dv,
    p3: right.value
  });
}

function readBezierPoint(point, name) {
  if (!point || typeof point !== 'object' || Array.isArray(point)) {
    throw new TypeError(name + ' must be an object containing finite x and y values.');
  }
  return {
    x: finiteNumber(point.x, name + '.x'),
    y: finiteNumber(point.y, name + '.y')
  };
}

function lerpBezierPoint(left, right, progress) {
  return {
    x: left.x + (right.x - left.x) * progress,
    y: left.y + (right.y - left.y) * progress
  };
}

/**
 * Splits a two-dimensional cubic Bezier curve into two exactly equivalent
 * cubic segments using de Casteljau subdivision.
 *
 * The returned left and right control-point arrays are frozen. The split
 * parameter must be between zero and one; it is a curve parameter, not the
 * x-coordinate/time value. Call solveBezierProgressForTime first when the
 * desired split is expressed as a time coordinate.
 */
export function splitCubicBezierAtProgress({ progress, p0, p1, p2, p3 } = {}) {
  const t = finiteNumber(progress, 'progress');
  if (t < 0 || t > 1) {
    throw new RangeError('progress must be between zero and one.');
  }

  const start = readBezierPoint(p0, 'p0');
  const control1 = readBezierPoint(p1, 'p1');
  const control2 = readBezierPoint(p2, 'p2');
  const end = readBezierPoint(p3, 'p3');

  const q0 = lerpBezierPoint(start, control1, t);
  const q1 = lerpBezierPoint(control1, control2, t);
  const q2 = lerpBezierPoint(control2, end, t);
  const r0 = lerpBezierPoint(q0, q1, t);
  const r1 = lerpBezierPoint(q1, q2, t);
  const splitPoint = lerpBezierPoint(r0, r1, t);

  const left = [start, q0, r0, splitPoint].map(point => Object.freeze(point));
  const right = [splitPoint, r1, q2, end].map(point => Object.freeze(point));

  return Object.freeze({
    left: Object.freeze(left),
    right: Object.freeze(right),
    splitPoint
  });
}

function readSegmentValueSpan(leftValue, rightValue, referenceSpanValue) {
  const spanValue = rightValue - leftValue;
  if (Math.abs(spanValue) > 1e-6) return spanValue;
  if (referenceSpanValue === undefined) return null;
  const reference = finiteNumber(referenceSpanValue, 'referenceSpanValue');
  return Math.abs(reference) > 1e-6 ? reference : null;
}

/**
 * Converts scalar-key tangent offsets to normalized [x1, y1, x2, y2] Bezier
 * controls. X controls are clamped to 0–1; Y controls may overshoot.
 *
 * A flat value segment returns null unless a non-zero referenceSpanValue is
 * provided to define the Y-axis scale.
 */
export function getNormalizedBezierForScalarSegment({
  leftKey,
  rightKey,
  referenceSpanValue
} = {}) {
  const left = readKey(leftKey, 'leftKey');
  const right = readKey(rightKey, 'rightKey');
  const spanTime = right.time - left.time;
  if (spanTime <= 0) return null;

  const effectiveSpanValue = readSegmentValueSpan(left.value, right.value, referenceSpanValue);
  if (effectiveSpanValue === null) return null;

  const rightHandle = readHandle(
    left.rightHandle,
    'leftKey.rightHandle',
    getDefaultBezierRightHandle({ leftKey: left, rightKey: right })
  );
  const leftHandle = readHandle(
    right.leftHandle,
    'rightKey.leftHandle',
    getDefaultBezierLeftHandle({ leftKey: left, rightKey: right })
  );

  return Object.freeze([
    Math.max(0, Math.min(1, rightHandle.dt / spanTime)),
    rightHandle.dv / effectiveSpanValue,
    Math.max(0, Math.min(1, 1 + leftHandle.dt / spanTime)),
    1 + leftHandle.dv / effectiveSpanValue
  ]);
}

/**
 * Converts normalized [x1, y1, x2, y2] Bezier controls into scalar-key
 * tangent offsets. X values are clamped to 0–1; Y values remain unbounded.
 *
 * A flat value segment returns null unless a non-zero referenceSpanValue is
 * provided to define the Y-axis scale. Returned handles are floating-point
 * offsets; products may quantize them to their own timeline units.
 */
export function getScalarSegmentHandlesFromNormalizedBezier({
  leftKey,
  rightKey,
  cubicBezier,
  referenceSpanValue
} = {}) {
  const left = readKey(leftKey, 'leftKey');
  const right = readKey(rightKey, 'rightKey');
  const spanTime = right.time - left.time;
  if (spanTime <= 0) return null;

  if (!Array.isArray(cubicBezier) || cubicBezier.length !== 4) {
    throw new TypeError('cubicBezier must be an array of four finite numbers.');
  }
  const [rawX1, y1, rawX2, y2] = cubicBezier.map((value, index) =>
    finiteNumber(value, 'cubicBezier[' + index + ']')
  );

  const effectiveSpanValue = readSegmentValueSpan(left.value, right.value, referenceSpanValue);
  if (effectiveSpanValue === null) return null;

  const x1 = Math.max(0, Math.min(1, rawX1));
  const x2 = Math.max(0, Math.min(1, rawX2));

  return Object.freeze({
    rightHandle: Object.freeze({
      dt: spanTime * x1,
      dv: effectiveSpanValue * y1
    }),
    leftHandle: Object.freeze({
      dt: spanTime * (x2 - 1),
      dv: effectiveSpanValue * (y2 - 1)
    })
  });
}
