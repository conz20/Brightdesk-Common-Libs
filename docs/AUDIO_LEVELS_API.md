# Audio level and display-curve API

The `audio-levels` module provides small, framework-neutral mappings between decibels, linear gain, a vertical volume-slider position and a normalized waveform-bar height.

## Functions

| Function | Purpose |
|---|---|
| `decibelsToLinearGain(db, options?)` | Converts dB to linear gain within the configured dB range. |
| `linearGainToDecibels(gain, options?)` | Converts linear gain to dB; zero maps to the configured minimum. |
| `decibelsToSliderPosition(db, options?)` | Maps a dB setting to a vertical slider position from 0 (top/max) to 100 (bottom/min). |
| `sliderPositionToDecibels(position, options?)` | Inverse slider mapping; positions outside 0–100 are clamped. |
| `outputAmplitudeToBarFraction(amplitude, options?)` | Maps an output amplitude to a logarithmic 0–1 waveform height. |

## Defaults and options

The volume mappings default to `minDb: -60`, `maxDb: 20` and `curveExponent: 2`. The waveform display mapping defaults to `minDisplayDb: -40` and `curveExponent: 1.5`. Each is configurable by passing an options object.

The dB-to-gain conversion follows (g = 10^{dB/20}). The volume slider uses normalized linear gain with a configurable curve exponent. The waveform meter converts amplitude to dB, hides values at or below its display floor and clamps visible height to 1.

A minimum dB value is not the same as mute: with the default -60 dB floor, the corresponding linear gain is 0.001. Keep mute as an explicit product/audio-engine state rather than treating the minimum slider position as guaranteed silence.

## Example

```js
import {
  decibelsToSliderPosition,
  sliderPositionToDecibels,
  outputAmplitudeToBarFraction
} from 'brightdesk-common-libs/audio-levels';

const sliderPosition = decibelsToSliderPosition(-12);
const selectedDb = sliderPositionToDecibels(sliderPosition);
const barHeight = outputAmplitudeToBarFraction(0.25);
```

This module does not read or play audio, access an audio device, calculate RMS/peak samples, provide a waveform decoder or own mute/volume state. The product or local audio engine supplies validated amplitude values and decides how to display or apply the result.
