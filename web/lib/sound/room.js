// The test video's sound (WB-28): a quiet room, made here in code, so that a visitor with no video of their own can hear what
// a profile does to sound. It is soft noise with a few soft knocks, as the room under the voices' trial render was made
// (docs/reports/AU-05.md, "out/au05/input.mkv"), and nothing recorded. Every number comes from the whole-number hash
// (lib/hash.js), so the room is the same on every run. Nothing here plays sound.
//
// - Noise from -1 to 1 for each channel, through a running average of 0.5 milliseconds, which takes off its hiss.
// - Knocks: tones of 95 to 120 Hz that start at once and die away over about a tenth of a second, at `KNOCKS` seconds, each
//   at its own place between the ears.
// - The whole is then set to `LEVEL` over its length and all its channels: -40 dB of full scale, under the loudness guard's
//   quiet level (-30 dB), so that the guard's caps for it are the quiet ones.
// The room lasts as long as the clip and loops with it; the knocks have died away before the end.

import { grainHash } from '../hash.js';

// The level of the whole room, the root of the mean square over its samples and channels: -40 dB of full scale. Guessed.
export const LEVEL = 10 ** (-40 / 20);
// When the knocks fall, in seconds of the clip, and how much louder their start is than the noise's level. Guessed.
export const KNOCKS = [1.3, 3.4, 4.9, 7.2, 8.6];
const KNOCK_SIZE = 6;
// How fast a knock dies away: it falls by e every this many seconds.
const KNOCK_DECAY = 0.04;
// The running average's length, in seconds.
const SMOOTH = 0.0005;
// The hash's own numbers for the room, so that it shares nothing with an effect's draws.
const SEED = 0x524f4f4d; // "ROOM"
const NOISE = 1, KNOCK = 2;

const draw = (a, b, kind) => grainHash(a, b, 0, SEED, kind) / 2 ** 32;

/** The room: `channels` Float32Arrays of `seconds` at `rate` samples a second. */
export function room(rate, seconds, channels = 2) {
  const size = Math.round(seconds * rate);
  const out = Array.from({ length: channels }, () => new Float64Array(size));
  const a = 1 - Math.exp(-1 / (SMOOTH * rate));
  out.forEach((x, c) => {
    let s = 0;
    let energy = 0;
    for (let n = 0; n < size; n++) {
      s += a * (2 * draw(n, c, NOISE) - 1 - s);
      x[n] = s;
      energy += s * s;
    }
    const scale = 1 / Math.sqrt(energy / size || 1);
    for (let n = 0; n < size; n++) x[n] *= scale;
  });
  KNOCKS.forEach((at, k) => {
    const hertz = 95 + 25 * draw(k, 0, KNOCK);
    const side = channels === 2 ? (draw(k, 1, KNOCK) * 2 - 1) * 0.6 : 0;
    const angle = (side + 1) * Math.PI / 4;
    const gains = channels === 2 ? [Math.SQRT2 * Math.cos(angle), Math.SQRT2 * Math.sin(angle)] : [1];
    const first = Math.round(at * rate);
    const last = Math.min(size, first + Math.round(10 * KNOCK_DECAY * rate));
    for (let n = first; n < last; n++) {
      const t = (n - first) / rate;
      const v = KNOCK_SIZE * Math.exp(-t / KNOCK_DECAY) * Math.sin(2 * Math.PI * hertz * t);
      out.forEach((x, c) => { x[n] += gains[c] * v; });
    }
  });
  let energy = 0;
  for (const x of out) for (let n = 0; n < size; n++) energy += x[n] * x[n];
  const scale = LEVEL / Math.sqrt(energy / (size * channels) || 1);
  return out.map((x) => Float32Array.from(x, (v) => v * scale));
}
