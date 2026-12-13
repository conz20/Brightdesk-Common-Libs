# RGB and HSV colour conversion API

The shared `color-conversion` module provides framework-neutral conversion helpers for products that need to exchange colours between hexadecimal, RGB and HSV controls.

## Functions

| Function | Purpose |
|---|---|
| `hexToRgb(hex)` | Parses `#RGB` or `#RRGGBB` into integer RGB channels. |
| `rgbToHex({ r, g, b })` | Formats integer RGB channels as lower-case `#RRGGBB`. |
| `rgbToHsv({ r, g, b })` | Converts RGB bytes into HSV values. |
| `hsvToRgb({ h, s, v })` | Converts HSV values into rounded RGB bytes. |
| `hexToHsv(hex)` | Parses hexadecimal input directly into HSV. |
| `hsvToHex({ h, s, v })` | Converts HSV input directly into hexadecimal. |

## Units and validation

- RGB channels are integers from 0 to 255.
- HSV hue is measured in degrees from 0 to 360; 360 is treated as 0.
- HSV saturation and value are percentages from 0 to 100.
- Hex input must be exactly `#RGB` or `#RRGGBB`; alpha-channel hex is intentionally not accepted.
- Invalid object shapes, non-finite values and out-of-range channels are rejected. Parsed/converted record results are immutable.
- RGB output is rounded to the nearest integer byte. HSV values retain floating-point precision.

## Example

```js
import { hexToHsv, hsvToHex } from 'brightdesk-common-libs/color-conversion';

const colour = hexToHsv('#3a86ff');
// { h: ..., s: ..., v: ... }

const hex = hsvToHex({ h: 210, s: 77.5, v: 100 });
// '#3a86ff' (rounded RGB conversion)
```

The module is pure calculation only. It does not create a picker UI, choose product colours, apply contrast rules, read stylesheets or access the filesystem/network. Product interfaces own their own palette, theme tokens, alpha handling, colour accessibility checks and persistence.
