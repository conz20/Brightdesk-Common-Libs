# Selection rectangle geometry API

The `selection-geometry` module provides small, DOM-independent rectangle helpers for pointer selection and drag-target calculations.

## Functions

| Function | Purpose |
|---|---|
| `rectangleFromPoints(startPoint, endPoint)` | Normalizes two finite `{ x, y }` points into `{ left, top, right, bottom }`. |
| `rectanglesIntersect(firstRectangle, secondRectangle)` | Returns whether two normalized axis-aligned rectangles overlap. |

## Behaviour

- Drag direction does not matter; the returned rectangle always has ordered left/right and top/bottom edges.
- Zero-width and zero-height rectangles are valid.
- Rectangle edge or corner contact counts as intersection. This matches marquee-selection hit testing, where touching an element boundary selects it.
- Returned normalized rectangles are immutable.
- Invalid shapes, non-finite coordinates and inverted input rectangles are rejected.
- Coordinates are plain finite numbers. The helper does not know whether they are viewport, document, canvas, scroll or device-pixel coordinates.

## Example

```js
import { rectangleFromPoints, rectanglesIntersect } from 'brightdesk-common-libs/selection-geometry';

const selection = rectangleFromPoints({ x: 220, y: 180 }, { x: 40, y: 30 });
const card = { left: 90, top: 80, right: 260, bottom: 210 };

if (rectanglesIntersect(selection, card)) {
  // The product can select the card in its own state model.
}
```

The module contains pure geometry only. It does not read DOM bounds, account for scroll offsets, map timeline time to pixels, know about tracks/layers, select application objects, create drag targets or own selection state. Each product is responsible for converting its own pointer coordinates into a common coordinate space before calling these helpers.
