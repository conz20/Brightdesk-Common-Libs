# Aspect-ratio API

`dimensionToAspectRatio({ width, height })` reduces positive integer pixel dimensions to their simplest aspect-ratio string.

## Example

```js
import { dimensionToAspectRatio } from 'brightdesk-common-libs/aspect-ratio';

dimensionToAspectRatio({ width: 1920, height: 1080 }); // "16:9"
dimensionToAspectRatio({ width: 1000, height: 1000 }); // "1:1"
```

## Input rules

- Width and height must be positive safe integers.
- Fractional CSS dimensions, zero, negative, infinite and unsafe integer values are rejected with a `RangeError`.
- The result is a simple `width:height` ratio with common factors removed.
- The function does not scale, crop, resize or decode an image; it only formats dimensions.

This helper can be used by Pages, Sheets, Decks, image previews and other products that need to display or compare pixel aspect ratios. Each product retains its own presets, crop/fit controls and document model.
