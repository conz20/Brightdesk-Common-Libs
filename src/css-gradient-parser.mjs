// Brightdesk wrapper around the pinned, MIT-licensed CSS gradient parser.
// The vendored upstream implementation and full licence are retained alongside
// this module. Brightdesk applies a bounded input length before parsing.

import { parse as upstreamParse, stringify as upstreamStringify } from './vendor/gradient-parser-1.2.0.mjs';

export const MAX_GRADIENT_SOURCE_LENGTH = 65_536;

/**
 * Parses one or more CSS gradient functions into structured gradient AST data.
 * Supported syntax follows the pinned upstream gradient-parser v1.2.0 API.
 */
export function parseCssGradient(source) {
  if (typeof source !== 'string') {
    throw new TypeError('Gradient source must be a string.');
  }
  if (source.length > MAX_GRADIENT_SOURCE_LENGTH) {
    throw new RangeError('Gradient source exceeds the 65536-character limit.');
  }
  return upstreamParse(source);
}

/**
 * Serializes a parsed gradient AST back to CSS.
 * Prefer AST values returned by parseCssGradient or a product-owned validated AST.
 */
export function stringifyCssGradient(ast) {
  return upstreamStringify(ast);
}
