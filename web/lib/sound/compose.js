// The change from one track to another while it plays, under the loudness guard. No Web Audio node is used here.
//
// The page plays one track at a time (`player.js`). When the settings change, the new track comes in at a place `at` in
// the clip with a short crossfade. What is heard is then the old track up to `at`, the two mixed over `fade` seconds, and
// the new track after: one more sound, and it goes through the guard as a whole, with the caps of the input, so that the
// crossfade too is never louder than the video's own loudest moment. [Two tracks each under the caps can, mixed, have a
// stretch of 0.4 seconds over them: the loud part of one beside the loud part of the other.]
//
// The guard of that whole sound is worked out over a stretch round the crossfade only, from `BEFORE` seconds before it to
// `AFTER` seconds after it, starting on a line between the guard's blocks, and the rest is copied from the two tracks. That
// gives the numbers of the guard of the whole sound, to rounding (1e-12). Every window of 0.4 seconds that ends before the crossfade is the
// old track's, and every one that starts after it the new track's, each already under the caps, so the guard asks for no
// gain below 1 there. A gain below 1 asked for by a window that holds the crossfade reaches back 80 blocks (0.4 seconds)
// and one more for the line between blocks, and forward through the hold of 40 blocks (0.2 seconds) and the window
// itself. `web/tests/sound.test.mjs` holds it to the guard of the whole.

import { blockLength, guard } from './guard.js';

// Seconds before and after the crossfade that the guard is worked out over.
export const BEFORE = 0.5;
export const AFTER = 1.0;
// The crossfade's length, in seconds. Guessed.
export const FADE = 0.05;

/**
 * The sound heard when `next` comes in after `previous` at the sample `at`, mixed over `fade` samples, before the guard:
 * one Float64Array a channel. Both are lists of channels of one length.
 */
export function joined(previous, next, at, fade) {
  return previous.map((old, c) => {
    const neu = next[c];
    const out = new Float64Array(old.length);
    for (let n = 0; n < out.length; n++) {
      if (n < at) out[n] = old[n];
      else if (n >= at + fade) out[n] = neu[n];
      else {
        const g = (n - at + 1) / (fade + 1);
        out[n] = (1 - g) * old[n] + g * neu[n];
      }
    }
    return out;
  });
}

/**
 * The guarded sound heard when `next` comes in after `previous` at the sample `at` (see the top of this file), held to
 * `limits`, the caps of the input. Returns `{ samples, from, to, levelGain, peakGain }`: `samples` equals `previous`
 * before `from` and `next` from `to` on, sample for sample.
 */
export function crossfade(previous, next, at, rate, limits, fade = Math.round(FADE * rate)) {
  const size = previous[0].length;
  at = Math.min(Math.max(0, Math.round(at)), size);
  const b = blockLength(rate);
  const from = Math.max(0, Math.floor((at - Math.ceil(BEFORE * rate)) / b) * b);
  const to = Math.min(size, at + fade + Math.ceil(AFTER * rate));
  const mixed = joined(previous.map((x) => x.subarray(from, to)), next.map((x) => x.subarray(from, to)), at - from, fade);
  const held = guard(mixed, rate, { limits });
  const samples = previous.map((old, c) => {
    const out = new Float64Array(size);
    out.set(old.subarray(0, from), 0);
    out.set(held.samples[c], from);
    out.set(next[c].subarray(to), to);
    return out;
  });
  return { samples, from, to, levelGain: held.levelGain, peakGain: held.peakGain };
}
