// SPDX-License-Identifier: MIT
//
// Framework-neutral RGB/HSV helpers. The basic RGB-to-HSV calculation is
// adapted from a small upstream colour-picker helper; source provenance and
// the selected MIT licence are retained in THIRD_PARTY_NOTICES.md.

function validateRecord(value, fields, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  for (const field of fields) {
    if (!Number.isFinite(value[field])) {
      throw new TypeError(`${label}.${field} must be a finite number.`);
    }
  }
}

function validateRgb(value) {
  validateRecord(value, ['r', 'g', 'b'], 'RGB colour');
  const { r, g, b } = value;
  for (const [name, channel] of Object.entries({ r, g, b })) {
    if (!Number.isInteger(channel) || channel < 0 || channel > 255) {
      throw new RangeError(`RGB ${name} channel must be an integer from 0 to 255.`);
    }
  }
}

function validateHsv(value) {
  validateRecord(value, ['h', 's', 'v'], 'HSV colour');
  const { h, s, v } = value;
  if (h < 0 || h > 360) throw new RangeError('HSV hue must be between 0 and 360 degrees.');
  if (s < 0 || s > 100) throw new RangeError('HSV saturation must be between 0 and 100 percent.');
  if (v < 0 || v > 100) throw new RangeError('HSV value must be between 0 and 100 percent.');
}

/** Parse #RGB or #RRGGBB into immutable 8-bit RGB channels. */
export function hexToRgb(hex) {
  if (typeof hex !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(hex)) {
    throw new TypeError('Hex colour must use #RGB or #RRGGBB notation.');
  }
  const digits = hex.slice(1);
  const expanded = digits.length === 3
    ? [...digits].map((digit) => digit + digit).join('')
    : digits;
  return Object.freeze({
    r: Number.parseInt(expanded.slice(0, 2), 16),
    g: Number.parseInt(expanded.slice(2, 4), 16),
    b: Number.parseInt(expanded.slice(4, 6), 16)
  });
}

/** Format integer RGB byte channels as a lower-case #RRGGBB string. */
export function rgbToHex(rgb) {
  validateRgb(rgb);
  const { r, g, b } = rgb;
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** Convert integer RGB byte channels into HSV (hue degrees, S/V percent). */
export function rgbToHsv(rgb) {
  validateRgb(rgb);
  const red = rgb.r / 255;
  const green = rgb.g / 255;
  const blue = rgb.b / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;

  let h = 0;
  if (delta !== 0) {
    if (maximum === red) h = (60 * (((green - blue) / delta) % 6) + 360) % 360;
    else if (maximum === green) h = 60 * ((blue - red) / delta + 2);
    else h = 60 * ((red - green) / delta + 4);
  }

  const s = maximum === 0 ? 0 : (delta / maximum) * 100;
  const v = maximum * 100;
  return Object.freeze({ h, s, v });
}

/** Convert HSV (hue degrees, S/V percent) into rounded integer RGB channels. */
export function hsvToRgb(hsv) {
  validateHsv(hsv);
  const h = hsv.h === 360 ? 0 : hsv.h;
  const s = hsv.s / 100;
  const v = hsv.v / 100;
  const chroma = v * s;
  const sector = h / 60;
  const x = chroma * (1 - Math.abs((sector % 2) - 1));
  const match = v - chroma;

  let channels;
  if (sector < 1) channels = [chroma, x, 0];
  else if (sector < 2) channels = [x, chroma, 0];
  else if (sector < 3) channels = [0, chroma, x];
  else if (sector < 4) channels = [0, x, chroma];
  else if (sector < 5) channels = [x, 0, chroma];
  else channels = [chroma, 0, x];

  const [r, g, b] = channels.map((channel) => Math.round((channel + match) * 255));
  return Object.freeze({ r, g, b });
}

/** Parse a hexadecimal colour directly into immutable HSV values. */
export function hexToHsv(hex) {
  return rgbToHsv(hexToRgb(hex));
}

/** Convert HSV values directly into a lower-case #RRGGBB string. */
export function hsvToHex(hsv) {
  return rgbToHex(hsvToRgb(hsv));
}
