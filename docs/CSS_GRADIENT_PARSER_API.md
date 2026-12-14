# CSS gradient parser API

Brightdesk Common Libraries includes a pinned, vendored CSS gradient parser so desktop products can inspect and serialize gradient definitions without a runtime package download or hosted service.

## API

- `parseCssGradient(css)` parses one or more CSS gradient functions into AST data.
- `stringifyCssGradient(ast)` serializes a gradient AST back to CSS.
- `MAX_GRADIENT_SOURCE_LENGTH` is the 65,536-character input bound.

Import from `brightdesk-common-libs/css-gradient-parser` or the package root.

## Supported gradient families

The pinned upstream v1.2.0 parser supports:
- `linear-gradient()`
- `repeating-linear-gradient()`
- `radial-gradient()`
- `repeating-radial-gradient()`
- `conic-gradient()`
- `repeating-conic-gradient()`

Colour-stop positions may be lengths, percentages or (through a marked Brightdesk patch to the vendored file) angles such as `0deg`, `0.25turn` or `3.14rad`, which conic gradients use. Angle stops appear in the AST as `{ type: 'angular', value, unit }`.

The returned AST contains gradient orientation and colour-stop data (including positions and supported colour syntax). The parser does not render gradients, pick colours, provide palettes, or apply CSS to a document.

## Example

```js
import {
  parseCssGradient,
  stringifyCssGradient
} from 'brightdesk-common-libs/css-gradient-parser';

const ast = parseCssGradient('linear-gradient(to right, #ff0000, #0000ff)');
const css = stringifyCssGradient(ast);
```

## Safety and product ownership

- The wrapper accepts only strings and limits the input to 65,536 characters.
- Parsing returns data; it does not execute CSS, create DOM nodes, load images, or make network requests.
- Before applying gradients to a customer document or DOM style, the owning product must validate its own colour policy, variable references, dimensions and permitted CSS usage.
- Do not interpret arbitrary parsed CSS variables or `calc()` values as trusted Brightdesk theme tokens.
- Pages and Decks own their own gradient controls, palettes, fill/stroke settings, accessibility and document serialization.
- The vendored parser is offline source code, not an external runtime dependency.

## Source and licence

The ArtCraft v0.41.1 editor includes a TypeScript adaptation that explicitly references Rafael Caricio's `gradient-parser`. Brightdesk vendors the original ESM distribution from `gradient-parser` v1.2.0 at immutable commit `b1f68a1d85444cf25ba4c4fa82af8d0069d55c0e`, rather than copying the ArtCraft editor adaptation. The full MIT notice is in `licenses/gradient-parser-MIT.txt`.
