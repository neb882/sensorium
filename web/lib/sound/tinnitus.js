// Tinnitus: a drone, a whine and a crackle that no outside source makes, added to the clip's own sound. The arithmetic of
// sensorium/sound/effects/tinnitus.py, line for line in 64-bit numbers but for the drone's harmonics (below); its text says
// what the effect is built to, how loud each part is and what is left out. Nobody has listened to it.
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
// The drone's harmonics are stepped from one to the next and not each worked out by a sine (AU-24), so that the drone is the
// Python's within rounding and not line for line.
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
 * The tinnitus of `seed` cut in place (AU-21): `make(a, b, room, out)` adds the drone, the whine and the crackle of samples
 * `a` to `b` into `out` (one Float64Array of `b - a` samples for each channel). `room.level[i]` is the input's level at
 * sample `a + i` (`clipLevel`, or the room's, `stream.js`), and `room.held`, where given, the held cap that the whine and the
 * crackle are held to half of: one number for the whole clip, or one for each sample. The calls come in order, each from
 * the last one's `b`. The strengths' slew and every phase advance at every sample whatever the values, and the clicks run
 * open-ended, each made whole at its start, so that over any pieces the samples are those of one call over the whole.
 * `channels` is 2 for two ears and 1 otherwise.
 */
export function maker(values, { rate, seed, channels }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const two = channels === 2;
  const step = SLEW / rate;
  const read = (t) => values.at('rate', Math.max(0, Math.trunc(t * rate)));
  let sDrone = 0.0, sWhine = 0.0, sCrackle = 0.0; // the slewed strengths, from 0
  let p = 0.0, q = 0.0, r = 0.0, w = 0.0; // the phases
  let next = { j: 0, t: 0.0 }; // the clock of the clicks: the last click's time, and the next click's number
  const live = []; // the clicks made and not yet over: { start, sound, left, right }
  // The drone's weights and their energy, worked out again only when `hum`, `beat` or `edge` changes (AU-24): the same lines
  // in the same order, so the same numbers. `top` is the last harmonic that has a weight.
  let atHum = NaN, atBeat = NaN, atEdge = NaN;
  let ones = new Float64Array(0), twos = new Float64Array(0); // the weights of harmonic `k` of the two copies, at `k`
  let top = 0, energy = 0.0;
  // A harmonic of both copies at or under `TOP_FADE` weighs what `edge` alone gives it (`whole`), and `sums[k]` is the energy of
  // the first `k` of those: kept while a hum moves, which would else work every weight out again at every sample (AU-26).
  const whole = new Float64Array(Math.floor(TOP_FADE / 40.0) + 2), sums = new Float64Array(whole.length);
  const weigh = (hum, beat, edge) => {
    if (edge !== atEdge) {
      for (let k = 1; k < whole.length; k++) {
        const a = droneWeight(0.0, edge, k);
        whole[k] = a;
        sums[k] = sums[k - 1] + (a * a + a * a);
      }
    }
    atHum = hum; atBeat = beat; atEdge = edge;
    const most = Math.floor(TOP / hum) + 1;
    if (ones.length <= most) { ones = new Float64Array(most + 1); twos = new Float64Array(most + 1); }
    let kept = Math.min(most, whole.length - 1, Math.floor(TOP_FADE / (hum + beat)));
    while (kept > 0 && kept * (hum + beat) > TOP_FADE) kept -= 1;
    top = 0;
    for (let k = 1; k <= kept; k++) {
      ones[k] = twos[k] = whole[k];
      if (whole[k] !== 0) top = k;
    }
    energy = sums[kept];
    for (let k = kept + 1; k <= most; k++) {
      const a1 = droneWeight(hum, edge, k);
      const a2 = droneWeight(hum + beat, edge, k);
      ones[k] = a1;
      twos[k] = a2;
      if (a1 === 0 && a2 === 0) continue;
      energy += a1 * a1 + a2 * a2;
      top = k;
    }
  };
  return {
    make(a, b, room, out) {
      // The clicks that start before `b`, as `clicks` and `crackleSound` make them.
      for (;;) {
        const t = next.t + -Math.log(1.0 - u(next.j, 0, seed, CLICK)) / read(next.t);
        if (t >= b / rate) break;
        const j = next.j;
        const length = SHORTEST_CLICK + (LONGEST_CLICK - SHORTEST_CLICK) * u(j, 1, seed, CLICK);
        const size = 10.0 ** (-SIZE_SPAN * u(j, 2, seed, CLICK));
        const side = 2.0 * u(j, 3, seed, CLICK) - 1.0;
        next = { j: j + 1, t };
        const shapedClick = shaped(seed, j, Math.max(2, pyRound(length * rate)), rate);
        const energy = npSum(shapedClick.map((v) => v * v)) / rate;
        if (energy <= 0.0) continue;
        const scale = size / Math.sqrt(read(t) * SIZE_SQUARED * energy);
        const angle = (side + 1.0) * Math.PI / 4.0;
        live.push({ start: pyRound(t * rate), sound: shapedClick.map((v) => v * scale), left: Math.sqrt(2.0) * Math.cos(angle), right: Math.sqrt(2.0) * Math.sin(angle) });
      }
      const length = b - a;
      const crackleBus = Array.from({ length: two ? 2 : 1 }, () => new Float64Array(length));
      for (const one of live) {
        const from = Math.max(a, one.start), to = Math.min(b, one.start + one.sound.length);
        for (let n = from; n < to; n++) {
          const v = one.sound[n - one.start];
          if (two) {
            crackleBus[0][n - a] += one.left * v;
            crackleBus[1][n - a] += one.right * v;
          } else {
            crackleBus[0][n - a] += v;
          }
        }
      }
      for (let i = live.length - 1; i >= 0; i--) if (live[i].start + live[i].sound.length <= b) live.splice(i, 1);
      const drone = values.one('drone', a, b);
      const whine = values.one('whine', a, b);
      const crackle = values.one('crackle', a, b);
      const clickRate = values.one('rate', a, b);
      const hum = values.one('hum', a, b);
      const beat = values.one('beat', a, b);
      const edge = values.one('edge', a, b);
      const trill = values.one('trill', a, b);
      const pitch = values.one('pitch', a, b);
      const wobble = values.one('wobble', a, b);
      const held = room.held ?? null;
      for (let i = 0; i < length; i++) {
        sDrone = slewStep(sDrone, drone[i], step);
        sWhine = slewStep(sWhine, whine[i], step);
        sCrackle = slewStep(sCrackle, crackle[i], step);
        const level = UNDER * Math.max(room.level[i], QUIET_LEVEL);
        // The hold on the high parts.
        let hold = 1.0;
        const cap = held === null ? null : typeof held === 'number' ? held : held[i];
        if (cap !== null && Number.isFinite(cap)) {
          const most = HIGH_HOLD * cap;
          const fill = Math.sqrt(Math.max(1.0, 1.0 / (WINDOW * clickRate[i] * SIZE_SQUARED)));
          const fc = fill * sCrackle;
          const high = level * Math.sqrt(sWhine * sWhine + fc * fc);
          if (high > most) hold = most / high;
        }
        let added = 0.0;
        // The drone, worked out only where it sounds; its phases advance all the same.
        const upper = hum[i] + beat[i];
        if (sDrone !== 0) {
          if (hum[i] !== atHum || beat[i] !== atBeat || edge[i] !== atEdge) weigh(hum[i], beat[i], edge[i]);
          // sin(k p) and cos(k q), each harmonic from the two before it: s[k] = 2 cos(p) s[k-1] - s[k-2], and the same for the
          // cosines (AU-24). Within 1e-9 of a sine and a cosine worked out for every harmonic (tests/sound.test.mjs).
          let d = 0.0;
          const stepP = 2.0 * Math.cos(p), stepQ = 2.0 * Math.cos(q);
          let s0 = 0.0, s1 = Math.sin(p), c0 = 1.0, c1 = Math.cos(q);
          for (let k = 1; k <= top; k++) {
            d += ones[k] * s1 + twos[k] * c1;
            const s2 = stepP * s1 - s0, c2 = stepQ * c1 - c0;
            s0 = s1; s1 = s2;
            c0 = c1; c1 = c2;
          }
          added += sDrone * level * d / Math.sqrt(energy / 2.0);
        }
        p += 2.0 * Math.PI * hum[i] / rate;
        q += 2.0 * Math.PI * upper / rate;
        // The whine.
        const f = pitch[i] * 2.0 ** (wobble[i] / 1200.0 * Math.sin(r));
        r += 2.0 * Math.PI * trill[i] / rate;
        added += hold * sWhine * level * Math.sqrt(2.0) * Math.sin(w);
        w += 2.0 * Math.PI * f / rate;
        for (const x of out) x[i] += added;
        const gain = hold * sCrackle * level;
        for (let c = 0; c < out.length; c++) out[c][i] += crackleBus[two ? c : 0][i] * gain;
      }
    },
  };
}

/**
 * The sound with the drone, the whine and the crackle added: one new Float64Array for each channel. `sound` is never
 * written into. `values.one(name, start, stop)` gives one parameter's values at those samples and `values.at(name, n)` at
 * one sample. `seed` is the effect's own number, a whole number below 2**32; `caps` the guard's caps of this render, or
 * nothing; `source` the clip's sound before the profile's first sound effect, or nothing, where `sound` stands for it.
 * `render.js` does not call this for an entry that is off. It is `maker` over the whole clip in one call (AU-21).
 */
export function apply(sound, values, { rate, seed, caps = null, source = null }) {
  const out = sound.map((x) => Float64Array.from(x));
  // The level of the input, before the profile's first sound effect (AU-07b); the sound handed in when run alone.
  const level = clipLevel(source ?? sound, rate);
  maker(values, { rate, seed, channels: sound.length }).make(0, sound[0].length, { level, held: caps ? caps.heldCap : null }, out);
  return out;
}
