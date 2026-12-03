// Tinnitus: a drone, a whine and a crackle that no outside source makes, added to the clip's own sound. The arithmetic of
// sensorium/sound/effects/tinnitus.py, line for line in 64-bit numbers; its text says what the effect is built to, how
// loud each part is and what is left out. Nobody has listened to it.
//
// The effect takes one number, its seed, and draws every other number from the repository's whole-number hash
// (lib/hash.js, the hash of sensorium/lattice.py). The Python draws that seed from the stream the renderer gives it; the
// page is given it as the voices are (`render.js`). With the Python's seed the samples are the Python's.
//
// The high parts are held under the tone step's caps by themselves: `render.js` hands the effect the guard's caps
// (`caps`, as the Python's `SoundContext.caps`), and the whine and the crackle together are held to half of `heldCap`.
// Without caps (the effect run alone) nothing is held here. The guard runs after this effect all the same.
//
// Each part's level is set by the input's level, the sound before the profile's first sound effect (`source`, which
// `render.js` hands every effect, as the Python's `SoundContext.source`), not by the sound this effect is handed: the main
// session's choice of 2026-12-03 (AU-07b), so that an effect before it that turns the scene down (dmt-21's
// `auditory-suppression`) does not turn the buzz down with it. Run alone, the sound handed in stands for the input.
//
// The phases are running sums, one addition a sample in order, as NumPy's `cumsum` adds them. Where the Python rounds
// (`round`) it rounds half to even, and where it sums an array with NumPy (`np.sum`) it sums in pairs, and both are done
// here as there, so that the clicks start at the same samples.

import { grainHash } from '../hash.js';
import { QUIET_LEVEL } from './guard.js';
import { clipLevel, npSum, pyRound } from './auditory-hallucination.js';

export const name = 'tinnitus';

// The constants of the Python module, by the same names.
export const CHUNK = 65536;
export const UNDER = 0.1;
export const SLEW = 1.0;
export const HIGH_HOLD = 0.5;
export const WINDOW = 0.4;
export const TOP_FADE = 3400.0;
export const TOP = 4000.0;
export const SOFT = [1.0, 0.3, 0.1];
export const SHORTEST_CLICK = 0.002;
export const LONGEST_CLICK = 0.006;
export const CLICK_CORNER = 2000.0;
export const SIZE_SPAN = 0.9;
export const SIZE_SQUARED = (1.0 - 10.0 ** (-2.0 * SIZE_SPAN)) / (2.0 * SIZE_SPAN * Math.log(10.0));
const CLICK = 1, NOISE = 2;
export const CLICKS_AT_ONCE = 1024;

/** `u`: a number from 0 up to 1 from the hash, `height(a, b, 0, seed, kind) + 0.5`. */
export const u = (a, b, seed, kind) => grainHash(a, b, 0, seed, kind) / 2 ** 32 - 0.5 + 0.5;

/** One step of `slewed`: the strength moves from `s` towards `v` by at most `SLEW / rate`. */
function slewStep(s, v, step) {
  let d = v - s;
  if (d > step) d = step;
  else if (d < -step) d = -step;
  return s + d;
}

/** `slewed`: `s[n] = s[n-1] + clamp(v[n] - s[n-1], -SLEW / rate, SLEW / rate)` from `s[-1] = 0`, over a whole array. */
export function slewed(values, rate) {
  const out = new Float64Array(values.length);
  if (!values.some((v) => v !== 0)) return out;
  const step = SLEW / rate;
  let s = 0.0;
  for (let n = 0; n < values.length; n++) {
    s = slewStep(s, values[n], step);
    out[n] = s;
  }
  return out;
}

/** `drone_weights`: the weight of harmonic `k` of a copy at `f` Hz, with `edge`. */
function droneWeight(f, edge, k) {
  const soft = k <= SOFT.length ? SOFT[k - 1] : 0.0;
  const band = Math.min(1.0, Math.max(0.0, (TOP - k * f) / (TOP - TOP_FADE)));
  return ((1.0 - edge) * soft + edge / k) * band;
}

/** `clicks`: the clicks of a clip `seconds` long, each `{ t, length, size, side, here }`. `read(t)` is `rate` at `t`. */
export function clicks(seed, seconds, read) {
  const out = [];
  let t = 0.0;
  for (let j = 0; ; j++) {
    const here = read(t);
    t += -Math.log(1.0 - u(j, 0, seed, CLICK)) / here;
    if (t >= seconds) return out;
    const length = SHORTEST_CLICK + (LONGEST_CLICK - SHORTEST_CLICK) * u(j, 1, seed, CLICK);
    const size = 10.0 ** (-SIZE_SPAN * u(j, 2, seed, CLICK));
    const side = 2.0 * u(j, 3, seed, CLICK) - 1.0;
    out.push({ t, length, size, side, here: read(t) });
  }
}

/** `_shaped`: `b` of click `j`, `length` samples long: noise, high-passed by one pole, shaped. */
function shaped(seed, j, length, rate) {
  const a = Math.exp(-2.0 * Math.PI * CLICK_CORNER / rate);
  const out = new Float64Array(length);
  let h = 0.0;
  let before = 0.0;
  for (let m = 0; m < length; m++) {
    const e = 2.0 * u(m, j, seed, NOISE) - 1.0;
    h = a * (h + e - before);
    before = e;
    out[m] = Math.sin(Math.PI * (m + 0.5) / length) ** 2 * h;
  }
  return out;
}

/** `crackle_sound`: the clicks, two channels for two and one otherwise, with a mean square of about 1 over a long stretch. */
export function crackleSound(seed, size, rate, channels, read) {
  const out = Array.from({ length: channels === 2 ? 2 : 1 }, () => new Float64Array(size));
  const found = clicks(seed, size / rate, read);
  found.forEach(({ t, length, size: z, side, here }, j) => {
    let b = shaped(seed, j, Math.max(2, pyRound(length * rate)), rate);
    const energy = npSum(b.map((v) => v * v)) / rate;
    if (energy <= 0.0) return;
    const start = pyRound(t * rate);
    const stop = Math.min(size, start + b.length);
    if (stop <= start) return;
    const scale = z / Math.sqrt(here * SIZE_SQUARED * energy);
    b = b.subarray(0, stop - start).map((v) => v * scale);
    if (out.length === 2) {
      const angle = (side + 1.0) * Math.PI / 4.0;
      const left = Math.sqrt(2.0) * Math.cos(angle), right = Math.sqrt(2.0) * Math.sin(angle);
      for (let i = 0; i < b.length; i++) {
        out[0][start + i] += left * b[i];
        out[1][start + i] += right * b[i];
      }
    } else {
      for (let i = 0; i < b.length; i++) out[0][start + i] += b[i];
    }
  });
  return out;
}

/**
 * The sound with the drone, the whine and the crackle added: one new Float64Array for each channel. `sound` is never
 * written into. `values.one(name, start, stop)` gives one parameter's values at those samples and `values.at(name, n)` at
 * one sample. `seed` is the effect's own number, a whole number below 2**32; `caps` the guard's caps of this render, or
 * nothing; `source` the clip's sound before the profile's first sound effect, or nothing, where `sound` stands for it.
 * `render.js` does not call this for an entry that is off.
 */
export function apply(sound, values, { rate, seed, caps = null, source = null }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const size = sound[0].length;
  const channels = sound.length;
  // The level of the input, before the profile's first sound effect (AU-07b); the sound handed in when run alone.
  const clipped = clipLevel(source ?? sound, rate);
  const level = clipped.map((v) => UNDER * Math.max(v, QUIET_LEVEL));
  const drone = slewed(values.one('drone', 0, size), rate);
  const whine = slewed(values.one('whine', 0, size), rate);
  const crackle = slewed(values.one('crackle', 0, size), rate);
  const clickRate = values.one('rate', 0, size);
  // The hold on the high parts.
  const hold = new Float64Array(size).fill(1.0);
  if (caps && Number.isFinite(caps.heldCap)) {
    const most = HIGH_HOLD * caps.heldCap;
    for (let n = 0; n < size; n++) {
      const fill = Math.sqrt(Math.max(1.0, 1.0 / (WINDOW * clickRate[n] * SIZE_SQUARED)));
      const fc = fill * crackle[n];
      const high = level[n] * Math.sqrt(whine[n] * whine[n] + fc * fc);
      if (high > most) hold[n] = most / high;
    }
  }
  const out = sound.map((x) => Float64Array.from(x));
  const hasDrone = drone.some((v) => v !== 0);
  const hasWhine = whine.some((v) => v !== 0);
  let p = 0.0, q = 0.0, r = 0.0, w = 0.0;
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const length = stop - start;
    const added = new Float64Array(length);
    if (hasDrone) {
      const hum = values.one('hum', start, stop);
      const beat = values.one('beat', start, stop);
      const edge = values.one('edge', start, stop);
      const upper = hum.map((v, i) => v + beat[i]);
      const phaseP = new Float64Array(length);
      const phaseQ = new Float64Array(length);
      for (let i = 0; i < length; i++) {
        phaseP[i] = p;
        p += 2.0 * Math.PI * hum[i] / rate;
        phaseQ[i] = q;
        q += 2.0 * Math.PI * upper[i] / rate;
      }
      const d = new Float64Array(length);
      const energy = new Float64Array(length);
      const mostK = Math.floor(TOP / hum.reduce((a, v) => Math.min(a, v), Infinity)) + 1;
      const a1 = new Float64Array(length);
      const a2 = new Float64Array(length);
      for (let k = 1; k <= mostK; k++) {
        let any = false;
        for (let i = 0; i < length; i++) {
          a1[i] = droneWeight(hum[i], edge[i], k);
          a2[i] = droneWeight(upper[i], edge[i], k);
          if (a1[i] !== 0 || a2[i] !== 0) any = true;
        }
        if (!any) continue;
        for (let i = 0; i < length; i++) {
          d[i] += a1[i] * Math.sin(k * phaseP[i]) + a2[i] * Math.cos(k * phaseQ[i]);
          energy[i] += a1[i] * a1[i] + a2[i] * a2[i];
        }
      }
      for (let i = 0, n = start; i < length; i++, n++) added[i] += drone[n] * level[n] * d[i] / Math.sqrt(energy[i] / 2.0);
    }
    if (hasWhine) {
      const trill = values.one('trill', start, stop);
      const pitch = values.one('pitch', start, stop);
      const wobble = values.one('wobble', start, stop);
      for (let i = 0, n = start; i < length; i++, n++) {
        const f = pitch[i] * 2.0 ** (wobble[i] / 1200.0 * Math.sin(r));
        r += 2.0 * Math.PI * trill[i] / rate;
        added[i] += hold[n] * whine[n] * level[n] * Math.sqrt(2.0) * Math.sin(w);
        w += 2.0 * Math.PI * f / rate;
      }
    }
    for (const x of out) for (let i = 0, n = start; i < length; i++, n++) x[n] += added[i];
  }
  if (crackle.some((v) => v !== 0)) {
    const read = (t) => clickRate[Math.min(size - 1, Math.max(0, Math.trunc(t * rate)))];
    const c = crackleSound(seed, size, rate, channels, read);
    for (let n = 0; n < size; n++) {
      const gain = hold[n] * crackle[n] * level[n];
      for (let ch = 0; ch < channels; ch++) out[ch][n] += c[c.length === 2 ? ch : 0][n] * gain;
    }
  }
  return out;
}
