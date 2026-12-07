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

/**
 * The band of channel `c`'s noise over the samples `start` to `stop`, from silence at `start`, each block's sections in
 * `blocks[b]` and its scale `scales[b]` (one over the root of its power gain).
 */
function band(seed, c, start, stop, blocks, scales, b) {
  const out = new Float64Array(stop - start);
  const state = blocks[0].map(() => [0.0, 0.0, 0.0, 0.0]); // x[-1], x[-2], y[-1], y[-2] of each section
  const root = 2.0 * Math.sqrt(3.0);
  for (let n = start; n < stop; n++) {
    const coefficients = blocks[Math.floor(n / b)];
    let x = root * height(n, c, seed, NOISE);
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
    out[n - start] = x * scales[Math.floor(n / b)];
  }
  return out;
}

/**
 * The sound with the noise added: one new Float64Array for each channel, two for a mono sound where `width` is above 0 at
 * a sample where `amount` is. `sound` is never written into. `values.one(name, start, stop)` gives one parameter's values
 * at those samples and `values.at(name, n)` at one sample. `seed` is the effect's own number, a whole number below 2**32;
 * `source` the clip's sound before the profile's first sound effect, or nothing, where `sound` stands for it. `render.js`
 * does not call this for an entry that is off.
 */
export function apply(sound, values, { rate, seed, source = null }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const size = sound[0].length;
  const channels = sound.length;
  const amount = values.one('amount', 0, size);
  const width = values.one('width', 0, size);
  const every = values.one('every', 0, size);
  const grit = values.one('grit', 0, size);
  let two = channels === 2;
  if (channels === 1) for (let n = 0; n < size && !two; n++) if (width[n] > 0.0 && amount[n] > 0.0) two = true;
  const read = (key, t) => values.at(key, Math.min(size - 1, Math.max(0, Math.trunc(t * rate))));
  const g = gate(seed, size, rate, every, read);
  // The input's level (AU-19); the sound handed in when run alone.
  const clipped = clipLevel(source ?? sound, rate);
  const rough = gritLevel(seed, size, rate);
  const scale = new Float64Array(size);
  for (let n = 0; n < size; n++) {
    const level = amount[n] * UNDER * Math.max(clipped[n], QUIET_LEVEL);
    const r = ((1.0 - grit[n]) + grit[n] * rough[n]) / Math.sqrt(1.0 + grit[n] * grit[n] / 3.0);
    scale[n] = level * g[n] * r;
  }
  const b = blockLength(rate);
  const count = Math.ceil(size / b);
  const blocks = new Array(count);
  const scales = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    const [fl, fh] = edges(values.at('low', k * b), values.at('high', k * b), rate);
    blocks[k] = sections(fl, fh, rate);
    scales[k] = 1.0 / Math.sqrt(power(fl, fh, rate));
  }
  const left = new Float64Array(size);
  const right = two ? new Float64Array(size) : null;
  let n = 0;
  while (n < size) {
    if (g[n] === 0.0) {
      n += 1;
      continue;
    }
    const start = n;
    while (n < size && g[n] !== 0.0) n += 1;
    const stop = n;
    const b1 = band(seed, 0, start, stop, blocks, scales, b);
    let any = false;
    for (let i = start; i < stop; i++) if (width[i] !== 0.0) any = true;
    const b2 = two && any ? band(seed, 1, start, stop, blocks, scales, b) : null;
    for (let i = start; i < stop; i++) {
      const j = i - start;
      left[i] = scale[i] * b1[j];
      if (two) {
        const w = width[i];
        right[i] = scale[i] * (b2 ? ((1.0 - w) * b1[j] + w * b2[j]) / Math.sqrt((1.0 - w) ** 2 + w * w) : b1[j]);
      }
    }
  }
  if (channels === 1 && two) {
    const l = new Float64Array(size), r = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      l[i] = sound[0][i] + left[i];
      r[i] = sound[0][i] + right[i];
    }
    return [l, r];
  }
  const out = sound.map((x) => Float64Array.from(x));
  if (channels === 2) {
    for (let i = 0; i < size; i++) {
      out[0][i] += left[i];
      out[1][i] += right[i];
    }
  } else {
    for (const x of out) for (let i = 0; i < size; i++) x[i] += left[i];
  }
  return out;
}
