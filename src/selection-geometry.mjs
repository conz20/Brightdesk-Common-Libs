// SPDX-License-Identifier: MIT
//
// Brightdesk-owned, DOM-independent rectangle geometry. The drag-rectangle
// normalization and inclusive intersection rule are adapted from a
// permissively licensed upstream selection hit-testing helper. Attribution
// and the selected MIT licence are recorded in THIRD_PARTY_NOTICES.md.

function finite(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
}

function validatePoint(point, label) {
  if (!point || typeof point !== 'object' || Array.isArray(point)) {
    throw new TypeError(`${label} must be a point object.`);
  }
  return {
    x: finite(point.x, `${label}.x`),
    y: finite(point.y, `${label}.y`)
  };
}

function validateRectangle(rectangle, label) {
  if (!rectangle || typeof rectangle !== 'object' || Array.isArray(rectangle)) {
    throw new TypeError(`${label} must be a rectangle object.`);
  }
  const normalized = {
    left: finite(rectangle.left, `${label}.left`),
    top: finite(rectangle.top, `${label}.top`),
    right: finite(rectangle.right, `${label}.right`),
    bottom: finite(rectangle.bottom, `${label}.bottom`)
  };
  if (normalized.left > normalized.right || normalized.top > normalized.bottom) {
    throw new RangeError(`${label} edges must be ordered left-to-right and top-to-bottom.`);
  }
  return normalized;
}

/** Create an immutable normalized rectangle from two drag/pointer positions. */
export function rectangleFromPoints(startPoint, endPoint) {
  const start = validatePoint(startPoint, 'startPoint');
  const end = validatePoint(endPoint, 'endPoint');
  return Object.freeze({
    left: Math.min(start.x, end.x),
    top: Math.min(start.y, end.y),
    right: Math.max(start.x, end.x),
    bottom: Math.max(start.y, end.y)
  });
}

/**
 * Tests two axis-aligned rectangles for intersection.
 *
 * Edge and corner contact count as an intersection, matching marquee-selection
 * hit testing. Rectangles may have zero width or height but must be normalized.
 */
export function rectanglesIntersect(firstRectangle, secondRectangle) {
  const first = validateRectangle(firstRectangle, 'firstRectangle');
  const second = validateRectangle(secondRectangle, 'secondRectangle');
  return !(
    first.right < second.left ||
    first.left > second.right ||
    first.bottom < second.top ||
    first.top > second.bottom
  );
}
