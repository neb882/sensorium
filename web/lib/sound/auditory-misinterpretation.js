// Auditory misinterpretation: now and then, for a phrase, the clip's own sound takes on the rhythm and vowels of speech. The
// arithmetic of sensorium/sound/effects/auditory_misinterpretation.py in 64-bit numbers; its text says what the effect is
// built to, how a phrase is made and when. The clip's sound is the carrier, and the band levels of a phrase of the voices
// (auditory-hallucination.js) shape it, a vocoder. Where the clip is silent, nothing speaks. Nobody has listened to it.
//
// The effect takes one number, its seed (`seed` below), and draws every other number from the repository's whole-number
// hash (lib/hash.js). The Python draws that seed from the stream the renderer gives it; the page is given it as the voices'
// seed is (`render.js`). With the Python's seed, and the readings the Python reads, the samples are the Python's. Plain
// loops stand for the Python's recurrences in closed form; they agree to about 1 part in 10**10.

import { MOST, DEEP_SHIFT, phraseSound, pyRound, recordedSound, recordingFor, traits, u } from './auditory-hallucination.js';
import { wall } from './modal.js';
import { blockLength } from './guard.js';

export const name = 'auditory-misinterpretation';

// The constants of the Python module, by the same names.
export const LOWEST = 150.0, HIGHEST = 6000.0;
export const FEWEST_BANDS = 6, MOST_BANDS = 24;
export const LOW_CORNER = 150.0;
export const CORNER = 8000.0;
export const EDGE = 0.08;
export const LEAD = 0.05;
export const MOST_GAIN = 10.0 ** (24.0 / 20.0);
export const PAUSE = 1.0;
export const SPREAD = 0.15;
export const SHORTEST = 1.0, LONGEST = 3.0;
const EVENT = 1, SYLLABLE = 2, GAP = 4;

/** The `count + 1` edges of `count` bands, evenly spaced in octaves from `LOWEST` to `HIGHEST`. */
export function edges(count) {
  return Float64Array.from({ length: count + 1 }, (_, i) => LOWEST * (HIGHEST / LOWEST) ** (i / count));
}

/** Half the sum of two waits drawn from an exponential: a gamma of shape 2 and mean 1. */
export const gapDraw = (seed, k) => -0.5 * (Math.log1p(-u(1, k, 0, seed, GAP)) + Math.log1p(-u(2, k, 0, seed, GAP)));

/** Every phrase that starts in a clip of `seconds`: `{ phrase, bands }`, `phrase` a phrase of the voices. */
export function schedule(seed, seconds, read) {
  const voices = traits(seed);
  const out = [];
  let t = u(0, 0, 0, seed, GAP) * read('every', 0.0);
  let k = 0;
  while (t < seconds) {
    const draw = u(0, k, 0, seed, EVENT);
    const length = Math.min(LONGEST, Math.max(SHORTEST, read('length', t) * (1.0 - SPREAD + 2.0 * SPREAD * draw)));
    const voice = Math.min(MOST - 1, Math.trunc(u(1, k, 0, seed, EVENT) * MOST));
    const count = Math.max(2, pyRound(length * voices[voice].pace));
    const raw = Array.from({ length: count }, (_, i) => 0.7 + 0.6 * u(i, k, 0, seed, SYLLABLE));
    let total = 0;
    for (const x of raw) total += x;
    const phrase = {
      voice,
      number: k,
      start: t,
      lengths: raw.map((x) => (x * length) / total),
      whisper: false,
      corner: CORNER,
      side: 0.0,
      recorded: u(2, k, 0, seed, EVENT) < read('recorded', t),
      deep: DEEP_SHIFT,
    };
    const bands = Math.min(MOST_BANDS, Math.max(FEWEST_BANDS, pyRound(read('bands', t))));
    out.push({ phrase, bands });
    const every = read('every', t);
    t += length + PAUSE + Math.max(0.0, every - length - PAUSE) * gapDraw(seed, k);
    k += 1;
  }
  return out;
}

/** One two-pole band-pass (`band_pass`): `z[n] = p z[n-1] + x[n] - x[n-2]`, `y[n] = real(k z[n])`. A new array. */
export function bandPass(x, centre, width, rate) {
  const r = Math.exp(-Math.PI * width / rate);
  const t = 2.0 * Math.PI * centre / rate;
  const pr = r * Math.cos(t), pi = r * Math.sin(t);
  // k = (1 - r**2) * p / (p - conj(p)), and p - conj(p) = 2i * pi: k = (1 - r**2) * (pi - i pr) / (2 pi).
  const g = (1.0 - r * r) / (2.0 * pi);
  const kr = g * pi, ki = -g * pr;
  const n = x.length;
  const out = new Float64Array(n);
  let zr = 0.0, zi = 0.0;
  for (let i = 0; i < n; i++) {
    const drive = x[i] - (i >= 2 ? x[i - 2] : 0.0);
    const nr = pr * zr - pi * zi + drive;
    zi = pr * zi + pi * zr;
    zr = nr;
    out[i] = kr * zr - ki * zi;
  }
  return out;
}

/** The band from `low` to `high` Hz: two band-passes in a row. */
export function band(x, low, high, rate) {
  const centre = Math.sqrt(low * high), width = high - low;
  return bandPass(bandPass(x, centre, width, rate), centre, width, rate);
}

/**
 * `energies`: the mean of the squares in each block of `size` samples from the first (over all the channels given), the
 * last over what there is, then each the mean of itself and its neighbours. `channels` is a list of Float64Array.
 */
export function energies(channels, size) {
  const n = channels[0].length;
  const count = Math.ceil(n / size);
  const raw = new Float64Array(count);
  for (let j = 0; j < count; j++) {
    const stop = Math.min(n, (j + 1) * size);
    let sum = 0;
    for (let i = j * size; i < stop; i++) {
      let square = 0;
      for (const x of channels) square += x[i] * x[i];
      sum += square / channels.length;
    }
    raw[j] = sum / (stop - j * size);
  }
  const out = new Float64Array(count);
  for (let j = 0; j < count; j++) {
    const before = j > 0 ? raw[j - 1] : 0.0, after = j < count - 1 ? raw[j + 1] : 0.0;
    out[j] = (before + raw[j] + after) / (1 + (j > 0) + (j < count - 1));
  }
  return out;
}

/** 1 inside a phrase of `size` samples, rising from 0 over `EDGE` seconds at its start and falling to 0 at its end. */
export function fade(size, rate) {
  const out = new Float64Array(size);
  const total = size / rate;
  for (let n = 0; n < size; n++) {
    const s = n / rate;
    const v = Math.sin(0.5 * Math.PI * Math.min(Math.min(Math.max(s / EDGE, 0), 1), Math.min(Math.max((total - s) / EDGE, 0), 1)));
    out[n] = v * v;
  }
  return out;
}

/** `numpy.interp(n, middles, values)` at every sample `n` up to `size`, the middles `(j + 0.5) * b`. */
function alongBlocks(values, b, size) {
  const out = new Float64Array(size);
  const last = values.length - 1;
  for (let n = 0; n < size; n++) {
    const x = n - 0.5 * b;
    if (x <= 0 || last === 0) { out[n] = values[0]; continue; }
    const j = Math.min(last, Math.floor(x / b));
    if (j >= last) { out[n] = values[last]; continue; }
    const left = (j + 0.5) * b;
    out[n] = n === left ? values[j] : ((values[j + 1] - values[j]) / b) * (n - left) + values[j];
  }
  return out;
}

/**
 * The shaped sound `v` over a phrase (`shaped`): `carrier` is the clip from `start` samples before the phrase to its end
 * (a list of channels), `high` its part above `LOW_CORNER` over the phrase alone, `speech` the phrase's speech, as long as
 * `high`. A list of channels.
 */
export function shaped(carrier, high, speech, start, bands, rate) {
  const size = high[0].length;
  const b = blockLength(rate);
  const cut = edges(bands);
  const parts = [], s = [], c = [];
  for (let i = 0; i < bands; i++) {
    const part = carrier.map((x) => band(x, cut[i], cut[i + 1], rate).subarray(start));
    parts.push(part);
    c.push(energies(part, b));
    s.push(energies([band(speech, cut[i], cut[i + 1], rate)], b));
  }
  const blocks = s[0].length;
  let mean = 0;
  for (let j = 0; j < blocks; j++) {
    let sum = 0;
    for (let i = 0; i < bands; i++) sum += s[i][j];
    mean += sum;
  }
  mean /= blocks;
  const out = carrier.map(() => new Float64Array(size));
  if (!(mean > 0)) return out;
  const h = energies(high, b);
  for (let i = 0; i < bands; i++) {
    const gain = new Float64Array(blocks);
    for (let j = 0; j < blocks; j++) gain[j] = c[i][j] > 0 ? Math.min(MOST_GAIN, Math.sqrt(((s[i][j] / mean) * h[j]) / c[i][j])) : 0.0;
    const line = alongBlocks(gain, b, size);
    parts[i].forEach((x, ch) => { for (let n = 0; n < size; n++) out[ch][n] += x[n] * line[n]; });
  }
  const v = energies(out, b);
  const hold = Float64Array.from(v, (e, j) => (e > h[j] ? Math.sqrt(h[j] / e) : 1.0));
  const line = alongBlocks(hold, b, size);
  for (const x of out) for (let n = 0; n < size; n++) x[n] *= line[n];
  return out;
}

/**
 * The sound with the phrases misheard: one new Float64Array for each channel. `sound` is never written into.
 * `values.one(name, start, stop)` gives one parameter's values at those samples and `values.at(name, n)` at one sample.
 * `seed` is the effect's own number, a whole number below 2**32. `render.js` does not call this for an entry that is off.
 * `recordings` is the four readings, as the voices take them, or null: a phrase that would be recorded is then left out,
 * and the clip's sound there is its own (the voices' rule, the owner's word of 2026-12-04).
 */
export function apply(sound, values, { rate, seed, recordings = null }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const size = sound[0].length;
  const read = (key, t) => values.at(key, Math.min(size - 1, Math.max(0, Math.trunc(t * rate))));
  const voices = traits(seed);
  const out = sound.map((x) => Float64Array.from(x));
  const lead = pyRound(LEAD * rate);
  for (const { phrase, bands } of schedule(seed, size / rate, read)) {
    const start = pyRound(phrase.start * rate);
    if (start >= size) continue;
    if (phrase.recorded && !recordings) continue; // left out, never made in code in its place
    const speech = phrase.recorded
      ? recordedSound(phrase, voices, seed, rate, recordings[recordingFor(phrase.voice, voices)])
      : phraseSound(phrase, voices[phrase.voice], seed, rate);
    const stop = Math.min(size, start + speech.length);
    const first = Math.max(0, start - lead);
    const carrier = sound.map((x) => x.subarray(first, stop));
    const high = carrier.map((x) => {
      const low = wall(x, LOW_CORNER, rate);
      return Float64Array.from(x.subarray(start - first), (v, n) => v - low[start - first + n]);
    });
    const v = shaped(carrier, high, speech.subarray(0, stop - start), start - first, bands, rate);
    const amount = values.one('amount', start, stop);
    const edge = fade(speech.length, rate);
    out.forEach((x, ch) => {
      for (let n = 0; n < stop - start; n++) x[start + n] += amount[n] * edge[n] * (v[ch][n] - high[ch][n]);
    });
  }
  return out;
}
