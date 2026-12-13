# Motion curves API

Brightdesk Common Libraries provides pure scalar interpolation helpers for products that need to animate numeric properties. It does not own animation timelines, frames, slides, document objects, clocks, rendering or UI state.

## Exports

Import from `brightdesk-common-libs/motion-curves` or the package root:

- `evaluateCubicBezier({ progress, p0, p1, p2, p3 })`
- `getDefaultBezierRightHandle({ leftKey, rightKey })`
- `getDefaultBezierLeftHandle({ leftKey, rightKey })`
- `solveBezierProgressForTime({ time, leftKey, rightKey, iterations? })`
- `evaluateScalarSegment({ time, leftKey, rightKey, mode? })`

A key contains finite numeric `time` and `value` values. Optional cubic handles are `{ dt, dv }` offsets: the left key may include `rightHandle`; the right key may include `leftHandle`.

## Behavior and limits

- Supported scalar modes are `step`, `linear` and `bezier`; the default is `linear`.
- `step` holds the left key's value until the right key time.
- `linear` interpolates directly between numeric endpoint values.
- `bezier` solves the time-coordinate curve using bounded bisection, then evaluates the value-coordinate curve.
- Missing handles use the default one-third tangents from the endpoint pair.
- Time-handle offsets are clamped to the segment interval to keep the time curve monotonic.
- Time outside the segment returns the nearest endpoint value.
- Solver iterations default to 24 and are restricted to 1–64.
- Inputs are read without mutation. Non-finite values, unsupported modes and non-increasing key times are rejected.

## Example

```js
import { evaluateScalarSegment } from 'brightdesk-common-libs/motion-curves';

const opacity = evaluateScalarSegment({
  time: 350,
  leftKey: { time: 0, value: 0 },
  rightKey: { time: 700, value: 1 },
  mode: 'bezier'
});
```

## Product ownership

Decks may use these helpers as the scalar interpolation layer for future slide-object animation. The product must own its timeline, keyframe records, presentation clock, object model, transitions, user controls, accessibility and undo/redo. Pages and other products may use the same math for appropriate numeric properties; no integration is asserted by this shared-library addition.

## Source and licence

This is a Brightdesk adaptation of the generic cubic-Bezier math and time-solving approach from the MIT-licensed source file recorded in `THIRD_PARTY_NOTICES.md`. Video editor state, WASM media-time helpers, keyframe management and product UI were not copied.


## Exact cubic curve subdivision

`splitCubicBezierAtProgress({ progress, p0, p1, p2, p3 })` splits a two-dimensional cubic Bezier curve into left and right cubic segments using de Casteljau subdivision. Each control point is an `{ x, y }` object. The return value contains frozen `left` and `right` four-point arrays plus the shared `splitPoint`.

The supplied progress is the curve parameter, bounded to 0–1. It is not necessarily the x-coordinate/time fraction for a nonlinear time curve. For a time-based split, call `solveBezierProgressForTime` first and pass its returned parameter to `splitCubicBezierAtProgress`.

This operation preserves the original curve exactly (apart from normal floating-point arithmetic) on both remapped intervals. It only returns control-point geometry; it does not create keyframe records, IDs, media-time objects, animation channels, timelines or editor state.


## Normalized curve-editor handle bridge

- `getNormalizedBezierForScalarSegment({ leftKey, rightKey, referenceSpanValue? })` converts key tangent offsets to normalized `[x1, y1, x2, y2]` controls.
- `getScalarSegmentHandlesFromNormalizedBezier({ leftKey, rightKey, cubicBezier, referenceSpanValue? })` converts those controls back to `{ rightHandle, leftHandle }` offset objects.

The normalized X coordinates are clamped to 0–1; Y coordinates are allowed to overshoot so easing curves can extend beyond endpoint values. If the segment's value span is effectively zero, the functions return `null` unless a non-zero `referenceSpanValue` is supplied to define a vertical scale. Returned handle offsets are floating-point values; a product may quantize them to its own timeline units.

This is a conversion layer for a future curve editor, not the editor itself. Brightdesk products own the controls, key storage, undo/redo, accessibility and persistence.


## Normalized curve-editor handle conversion

The helper pair `getNormalizedBezierForScalarSegment` and `getScalarSegmentHandlesFromNormalizedBezier` converts between absolute key tangent offsets (`dt`/`dv`) and normalized cubic controls `[x1, y1, x2, y2]`. X controls are clamped to 0–1; Y controls may overshoot the endpoint value range.

A flat segment (equal endpoint values) has no meaningful normalized Y scale and returns `null` unless the caller supplies a non-zero `referenceSpanValue`. The conversion returns floating-point time offsets; a product can quantize them to its own time unit. This is data conversion only, not a visual curve picker.
