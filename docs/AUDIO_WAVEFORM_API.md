# Audio waveform API

Brightdesk Common Libraries provides pure data helpers for visualising already-decoded local audio peak envelopes. It does not decode, download, store or play audio.

## Exports

Import from `brightdesk-common-libs/audio-waveform` or the package root:

- `resampleWaveformPeaks(peaks, count)` — downsample by preserving the maximum peak in each bucket, or stretch a shorter array by repeating source buckets.
- `createWaveformBars({ peaks, width, height, progress?, barWidth?, barGap?, minBarHeight? })` — return frozen bar rectangles and played/unplayed flags.
- `formatAudioTime(seconds)` — format a non-negative time as minutes and zero-padded seconds.

## Limits and behavior

- Input peaks must be an array of finite numbers; values are clamped to 0–1.
- Input peak arrays are limited to 1,048,576 entries.
- Output bar count is bounded to 16,384.
- Width and height must be positive and no greater than 1,000,000 units.
- The default bar width is 2 units, gap is 1.5 units and minimum height is 2 units.
- Playback progress is clamped to 0–1; it marks bars but does not start or control playback.
- Returned bar objects are frozen and do not reference or mutate the caller's input array.

## Example

```js
import { createWaveformBars } from 'brightdesk-common-libs/audio-waveform';

const bars = createWaveformBars({
  peaks: [0.1, 0.4, 0.8, 0.3],
  width: 320,
  height: 48,
  progress: 0.35
});
```

The caller may map the returned rectangles to its own SVG, canvas or DOM presentation. It must provide a trusted, local peak envelope that has already been decoded and normalized by an owning media/audio pipeline.

## Product ownership

Decks may use the helper for a future local presentation audio clip preview. Voice remains a speech-to-text and microphone-processing system, not an audio-player product. The shared helper does not introduce an audio codec, network transport, audio device, playback service, remote file URL or background download.

## Source and licence

This Brightdesk implementation adapts only generic max-peak resampling and centered bar-geometry ideas from the source paths recorded in `THIRD_PARTY_NOTICES.md`. It replaces the source egui player, remote audio loader, device output and theme with pure JavaScript data functions.
