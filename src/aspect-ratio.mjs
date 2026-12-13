// SPDX-License-Identifier: MIT
//
// Brightdesk-owned aspect-ratio formatting helper. The Euclidean GCD approach
// is adapted from a permissively licensed upstream geometry utility.
// Provenance and the selected MIT licence are recorded in THIRD_PARTY_NOTICES.md.

/**
 * Reduces positive integer pixel dimensions to their simplest aspect ratio.
 *
 * Examples: 1920 x 1080 -> "16:9", 1000 x 1000 -> "1:1".
 * Inputs must be positive safe integers; fractional CSS dimensions are not
 * accepted because this helper is intended for pixel/image dimensions.
 */
export function dimensionToAspectRatio({ width, height } = {}) {
  if (!Number.isSafeInteger(width) || width <= 0) {
    throw new RangeError('width must be a positive safe integer.');
  }
  if (!Number.isSafeInteger(height) || height <= 0) {
    throw new RangeError('height must be a positive safe integer.');
  }

  let a = width;
  let b = height;
  while (b !== 0) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }

  return (width / a) + ':' + (height / a);
}
