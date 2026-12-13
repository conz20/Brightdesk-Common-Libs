# Shape geometry API

Brightdesk Common Libraries provides pure SVG path geometry for common office-document and presentation shapes. The module creates geometry data only; it does not create DOM nodes, canvas contexts, user interface controls, product documents or theme styles.

## Exports

Import from `brightdesk-common-libs/shape-geometry` or the package root:

- `createRectanglePath({ width, height, cornerRadius? })`
- `createEllipsePath({ width, height })`
- `createPolygonPoints({ width, height, sides? })`
- `createPolygonPath({ width, height, sides?, cornerRadius? })`
- `createStarPoints({ width, height, points?, depth? })`
- `createStarPath({ width, height, points?, depth? })`
- `createShapePath({ type, width, height, ...options })`

## Defaults and limits

- Width and height must be finite positive numbers and must not exceed 1,000,000 units.
- Rectangle `cornerRadius` uses the range 0–50, relative to half the smaller dimension.
- Polygon side count is rounded and bounded to 3–12; the default is 5.
- Star point count is rounded and bounded to 3–12; the default is 5.
- Star `depth` is the inner-to-outer radius ratio, bounded to 0.01–0.99; default 0.45.
- Polygon corner radius is a non-negative distance in the same units as width and height.
- Coordinates are emitted to at most three decimal places for stable, compact SVG path strings.

Invalid dimensions or non-finite configuration values throw a `TypeError` or `RangeError`. Unsupported shape types throw a `RangeError`.

## Example

```js
import { createShapePath } from 'brightdesk-common-libs/shape-geometry';

const pathData = createShapePath({
  type: 'star',
  width: 240,
  height: 180,
  points: 6,
  depth: 0.42
});

// A product may use the resulting pathData in its own trusted SVG renderer.
```

## Product ownership

Pages, Decks or another product may use these helpers as the geometry layer for a shape-insertion workflow. The owning product retains its own shape selection UI, fill/stroke palette, accessibility description, document schema, editing handles, undo/redo commands, serialization and export behavior. This library does not claim to implement an end-to-end drawing or shape-editing feature.

## Source and licence

The geometry is a Brightdesk adaptation of the generic rectangle, ellipse, regular-polygon and star construction patterns in the MIT-licensed source files recorded in `THIRD_PARTY_NOTICES.md`. The source editor's React parameter definitions, UI components, theme, branded controls and application state are not included.
