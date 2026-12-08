// Static: a band of noise added to the clip's sound, in bursts or held, whose band can climb along the slider. The
// arithmetic of sensorium/sound/effects/static.py in 64-bit numbers; its text says what the effect is built to, how loud it
// is and when it sounds (order AU-22). Nobody has listened to it.
//
// The effect takes one number, its seed, and draws every other number from the repository's whole-number hash
// (lib/hash.js, the hash of sensorium/lattice.py). The Python draws that seed from the stream the renderer gives it; the
// page is given it as the voices are (`render.js`). With the Python's seed the samples are the Python's.
//
// The band's recurrence runs here one sample at a time, from silence at the start of each stretch where the gate is not 0,
// with each block's coefficients (the guard's blocks of 5 ms, counted from the clip's start). The Python works the same
// recurrence a block at a time and adds the same terms in another order. Where the Python rounds (`round`) it rounds half
// to even, as `pyRound` does here.

import { grainHash } from '../hash.js';
import { QUIET_LEVEL, blockLength } from './guard.js';
import { clipLevel, pyRound } from './auditory-hallucination.js';

export const name = 'static';

// The constants of the Python module, by the same names.
export const UNDER = 10.0 ** (-6.0 / 20.0);
export const NARROWEST = 2.0 ** (1.0 / 3.0);
export const HIGHEST = 0.45;
export const JUMPS = 30;
export const JUMP = 0.002;
export const FADE = 0.25;
export const GAP = 0.5;
const NOISE = 1, GRIT = 2, WHEN = 3;

/** `u`: a number from 0 up to 1 from the hash, `height(a, b, 0, seed, kind) + 0.5`. */
export const u = (a, b, seed, kind) => grainHash(a, b, 0, seed, kind) / 2 ** 32 - 0.5 + 0.5;

/** `height(n, c, 0, seed, kind)`: from -0.5 up to 0.5. */
const height = (a, b, seed, kind) => grainHash(a, b, 0, seed, kind) / 2 ** 32 - 0.5;

/** Half the sum of two waits drawn from an exponential: a gamma of shape 2 and mean 1. */
export const gapDraw = (seed, k) => -0.5 * (Math.log1p(-u(1, k, seed, WHEN)) + Math.log1p(-u(2, k, seed, WHEN)));

/** `bursts`: the bursts that start in a clip of `seconds`, each `[start, hold]` in seconds. `read(name, t)` is a parameter at `t`. */
export function bursts(seed, seconds, read) {
  const everyAt = (t) => Math.max(read('every', t), read('hold', t) + GAP);
  const out = [];
  let t = u(0, 0, seed, WHEN) * everyAt(0.0);
  for (let k = 0; t < seconds; k++) {
    const hold = read('hold', t);
    if (read('every', t) > 0.0) {
      out.push([t, hold]);
      t += hold + GAP + (everyAt(t) - hold - GAP) * gapDraw(seed, k);
    } else {
      t += hold + GAP;
    }
  }
  return out;
}

/** `gate`: 1 where `every` is 0, the bursts' envelope elsewhere. */
export function gate(seed, size, rate, every, read) {
  const out = new Float64Array(size);
  for (let n = 0; n < size; n++) out[n] = every[n] === 0.0 ? 1.0 : 0.0;
  const fade = pyRound(FADE * rate);
  for (const [t, hold] of bursts(seed, size / rate, read)) {
    const start = pyRound(t * rate);
    const length = pyRound(hold * rate);
    const stop = Math.min(size, start + length);
    for (let n = start; n < stop; n++) {
      const m = n - start;
      const ends = Math.min(m, length - m);
      out[n] = every[n] === 0.0 ? 1.0 : ends < fade ? 0.5 - 0.5 * Math.cos(Math.PI * ends / fade) : 1.0;
    }
  }
  return out;
}

/** `edges`: the band's edges [fl, fh] in Hz, held a third of an octave apart and under `HIGHEST` of the rate. */
export function edges(low, high, rate) {
  let fl = low;
  let fh = Math.max(high, fl * NARROWEST);
  fh = Math.min(fh, HIGHEST * rate);
  fl = Math.min(fl, fh / NARROWEST);
  return [fl, fh];
}

/** `power`: the band's power gain for white noise of mean square 1, from the analog filter. */
export const power = (fl, fh, rate) => (Math.PI / 3.0) * (fh - fl) / (1.0 - (fl / fh) ** 6) / (rate / 2.0);

/** `sections`: [b0, b1, b2, a1, a2] of each of the four sections in order, for one block's edges. */
export function sections(fl, fh, rate) {
  const kl = Math.tan(Math.PI * fl / rate);
  const kh = Math.tan(Math.PI * fh / rate);
  const nl = 1.0 / (1.0 + kl + kl * kl);
  const nh = 1.0 / (1.0 + kh + kh * kh);
  return [
    [1.0 / (1.0 + kl), -1.0 / (1.0 + kl), 0.0, (kl - 1.0) / (1.0 + kl), 0.0],
    [nl, -2.0 * nl, nl, 2.0 * (kl * kl - 1.0) * nl, (1.0 - kl + kl * kl) * nl],
    [kh / (1.0 + kh), kh / (1.0 + kh), 0.0, (kh - 1.0) / (1.0 + kh), 0.0],
    [kh * kh * nh, 2.0 * kh * kh * nh, kh * kh * nh, 2.0 * (kh * kh - 1.0) * nh, (1.0 - kh + kh * kh) * nh],
  ];
}

/** `grit_level`: the grit's height at each sample, a new one every `1 / JUMPS` seconds, each jump over `JUMP` seconds. */
export function gritLevel(seed, size, rate) {
  const out = new Float64Array(size);
  let k0 = -1, now = 0, before = 0;
  for (let n = 0; n < size; n++) {
    const k = Math.floor(n * JUMPS / rate);
    if (k !== k0) {
      now = 2.0 * u(k, 0, seed, GRIT);
      before = 2.0 * u(Math.max(k - 1, 0), 0, seed, GRIT);
      k0 = k;
    }
    const since = n / rate - k / JUMPS;
    const blend = since < JUMP ? 0.5 - 0.5 * Math.cos(Math.PI * since / JUMP) : 1.0;
    out[n] = before + (now - before) * blend;
  }
  return out;
}

/** One step of the band's four sections over `x`, the states `state` carried (x[-1], x[-2], y[-1], y[-2] of each). */
function bandStep(coefficients, state, x) {
  for (let s = 0; s < coefficients.length; s++) {
    const [b0, b1, b2, a1, a2] = coefficients[s];
    const z = state[s];
    const v = b0 * x + b1 * z[0] + b2 * z[1];
    const y = v - a1 * z[2] - a2 * z[3];
    z[1] = z[0];
    z[0] = x;
    z[3] = z[2];
    z[2] = y;
    x = y;
  }
  return x;
}

const silence = () => [0, 1, 2, 3].map(() => [0.0, 0.0, 0.0, 0.0]);

/**
 * The static of `seed` cut in place (AU-21): `make(a, b, level, out)` adds the noise of samples `a` to `b` into `out` (one
 * Float64Array of `b - a` samples for each channel): the left band into `out[0]` and, where `out` has two channels, the right
 * into `out[1]`. `level[i]` is the input's level at sample `a + i` (`clipLevel`, or the room's, `stream.js`). The calls come
 * in order, each from the last one's `b`. The bursts and the grit run open-ended, and both noise channels' bands are made at
 * every sample where the gate is not 0, from silence at the start of each stretch, their states carried from one call to the
 * next, so that over any pieces the samples are those of one call over the whole.
 */
export function maker(values, { rate, seed }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const read = (key, t) => values.at(key, Math.max(0, Math.trunc(t * rate)));
  const everyAt = (t) => Math.max(read('every', t), read('hold', t) + GAP);
  const fade = pyRound(FADE * rate);
  const b = blockLength(rate);
  const root = 2.0 * Math.sqrt(3.0);
  let next = null; // the clock of the bursts: { k, t }
  const live = []; // the bursts not yet over: [start, length] in samples
  const blocks = new Map(); // block k's sections and scale
  let states = null; // the two bands' states, or null outside a stretch
  const block = (k) => {
    let got = blocks.get(k);
    if (!got) {
      const [fl, fh] = edges(values.at('low', k * b), values.at('high', k * b), rate);
      got = { sections: sections(fl, fh, rate), scale: 1.0 / Math.sqrt(power(fl, fh, rate)) };
      blocks.set(k, got);
    }
    return got;
  };
  return {
    make(a, stop, level, out) {
      if (next === null) next = { k: 0, t: u(0, 0, seed, WHEN) * everyAt(0.0) };
      while (next.t < stop / rate) {
        const { k, t } = next;
        const hold = read('hold', t);
        if (read('every', t) > 0.0) {
          live.push([pyRound(t * rate), pyRound(hold * rate)]);
          next = { k: k + 1, t: t + hold + GAP + (everyAt(t) - hold - GAP) * gapDraw(seed, k) };
        } else {
          next = { k: k + 1, t: t + hold + GAP };
        }
      }
      const amount = values.one('amount', a, stop);
      const width = values.one('width', a, stop);
      const every = values.one('every', a, stop);
      const grit = values.one('grit', a, stop);
      const rough = gritAt(seed, a, stop, rate);
      for (let n = a, i = 0; n < stop; n++, i++) {
        // The gate, as `gate` lays it: the last burst over the sample wins.
        let g = every[i] === 0.0 ? 1.0 : 0.0;
        for (const [start, length] of live) {
          if (n < start || n >= start + length) continue;
          const m = n - start;
          const ends = Math.min(m, length - m);
          g = every[i] === 0.0 ? 1.0 : ends < fade ? 0.5 - 0.5 * Math.cos(Math.PI * ends / fade) : 1.0;
        }
        if (g === 0.0) {
          states = null;
          continue;
        }
        if (states === null) states = [silence(), silence()];
        const here = block(Math.floor(n / b));
        const b1 = bandStep(here.sections, states[0], root * height(n, 0, seed, NOISE)) * here.scale;
        const b2 = bandStep(here.sections, states[1], root * height(n, 1, seed, NOISE)) * here.scale;
        const loud = amount[i] * UNDER * Math.max(level[i], QUIET_LEVEL);
        const r = ((1.0 - grit[i]) + grit[i] * rough[i]) / Math.sqrt(1.0 + grit[i] * grit[i] / 3.0);
        const scale = loud * g * r;
        out[0][i] += scale * b1;
        if (out.length === 2) {
          const w = width[i];
          out[1][i] += scale * (((1.0 - w) * b1 + w * b2) / Math.sqrt((1.0 - w) ** 2 + w * w));
        }
      }
      for (let j = live.length - 1; j >= 0; j--) if (live[j][0] + live[j][1] <= stop) live.splice(j, 1);
      for (const k of blocks.keys()) if ((k + 1) * b <= stop) blocks.delete(k);
    },
  };
}

/** `gritLevel` at the samples `start` to `stop` alone: the same numbers, worked out from the sample's own place. */
export function gritAt(seed, start, stop, rate) {
  const out = new Float64Array(stop - start);
  for (let n = start; n < stop; n++) {
    const k = Math.floor(n * JUMPS / rate);
    const now = 2.0 * u(k, 0, seed, GRIT);
    const before = 2.0 * u(Math.max(k - 1, 0), 0, seed, GRIT);
    const since = n / rate - k / JUMPS;
    const blend = since < JUMP ? 0.5 - 0.5 * Math.cos(Math.PI * since / JUMP) : 1.0;
    out[n - start] = before + (now - before) * blend;
  }
  return out;
}

/**
 * The sound with the noise added: one new Float64Array for each channel, two for a mono sound where `width` is above 0 at
 * a sample where `amount` is. `sound` is never written into. `values.one(name, start, stop)` gives one parameter's values
 * at those samples and `values.at(name, n)` at one sample. `seed` is the effect's own number, a whole number below 2**32;
 * `source` the clip's sound before the profile's first sound effect, or nothing, where `sound` stands for it. `render.js`
 * does not call this for an entry that is off. It is `maker` over the whole clip in one call (AU-21).
 */
export function apply(sound, values, { rate, seed, source = null }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const size = sound[0].length;
  const channels = sound.length;
  const amount = values.one('amount', 0, size);
  const width = values.one('width', 0, size);
  let two = channels === 2;
  if (channels === 1) for (let n = 0; n < size && !two; n++) if (width[n] > 0.0 && amount[n] > 0.0) two = true;
  // The input's level (AU-19); the sound handed in when run alone.
  const level = clipLevel(source ?? sound, rate);
  const made = maker(values, { rate, seed });
  if (two) {
    const out = [Float64Array.from(sound[0]), Float64Array.from(sound[channels - 1])];
    made.make(0, size, level, out);
    return out;
  }
  // One channel, or more than two: every channel takes the left band's noise, as the Python's.
  const left = [new Float64Array(size)];
  made.make(0, size, level, left);
  return sound.map((x) => {
    const y = Float64Array.from(x);
    for (let i = 0; i < size; i++) y[i] += left[0][i];
    return y;
  });
}
