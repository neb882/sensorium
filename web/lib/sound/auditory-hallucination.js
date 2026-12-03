// Auditory hallucination, its voices: whispers and murmurs that nobody is speaking, with no words in them. The arithmetic
// of sensorium/sound/effects/auditory_hallucination.py in 64-bit numbers; its text says what the effect is built to, how a
// voice is made and what is left out. No recording of anyone is used: every voice is made here from numbers.
//
// The effect takes one number, its seed (`seed` below), and draws every other number from the repository's whole-number
// hash (lib/hash.js, the hash of sensorium/lattice.py). The Python draws that seed from the stream the renderer gives it;
// the page is given it as the picture effects' seeds are (lib/seed.js, `render.js`). With the Python's seed the samples
// are the Python's.
//
// The Python works its recurrences block by block in closed form; here they are plain loops, which give the same numbers
// to about 1 part in 10**10. Where the Python rounds (`round`) it rounds half to even, and where it sums an array with
// NumPy (`np.sum`) it sums in pairs, and both are done here as there, so that the same phrases start at the same samples.

import { grainHash } from '../hash.js';
import { QUIET_LEVEL, blockEnergies, blockLength, meanOverChannels } from './guard.js';

export const name = 'auditory-hallucination';

// The constants of the Python module, by the same names.
export const MOST = 6;
export const POINTS = 200;
export const BEFORE = 3.0;
export const VOICED_FADE = 3400.0;
export const VOICED_TOP = 4000.0;
export const MEAN_PHRASE = 2.5;
export const SHORTEST_PAUSE = 0.15;
export const EDGE = 0.03;
export const BREATH = 0.12;
export const WIDTHS = [80.0, 130.0, 200.0, 280.0];
export const WHISPER_WIDTHS = [200.0, 250.0, 300.0, 350.0];
const TRAIT = 1, TURN = 2, SYLLABLE = 16, NOISE = 64;

/** A number from 0 up to 1 from the hash: `height(a, b, n, seed, kind) + 0.5`, which is the hash over 2**32. */
export const u = (a, b, n, seed, kind) => grainHash(a, b, n, seed, kind) / 2 ** 32 - 0.5 + 0.5;

const between = (low, high, draw) => low + (high - low) * draw;
const clip = (x, low, high) => Math.min(high, Math.max(low, x));

/** Python's `round` of a float: the nearest whole number, and the even one of two at a half. */
export function pyRound(x) {
  const f = Math.floor(x);
  const d = x - f;
  if (d < 0.5) return f;
  if (d > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
}

/** Python's `a // b` of two floats (both positive here), as NumPy and Python work it, through the remainder. */
function floorDivide(a, b) {
  const mod = a % b;
  const div = (a - mod) / b;
  if (!div) return 0;
  let floor = Math.floor(div);
  if (div - floor > 0.5) floor += 1;
  return floor;
}

/** `np.sum` of a short array: in pairs, as NumPy adds (eight running sums from eight numbers up). */
export function npSum(x, start = 0, n = x.length - start) {
  if (n < 8) {
    let res = 0;
    for (let i = 0; i < n; i++) res += x[start + i];
    return res;
  }
  if (n <= 128) {
    const r = [];
    for (let j = 0; j < 8; j++) r.push(x[start + j]);
    let i = 8;
    for (; i < n - (n % 8); i += 8) for (let j = 0; j < 8; j++) r[j] += x[start + i + j];
    let res = ((r[0] + r[1]) + (r[2] + r[3])) + ((r[4] + r[5]) + (r[6] + r[7]));
    for (; i < n; i++) res += x[start + i];
    return res;
  }
  let n2 = Math.floor(n / 2);
  n2 -= n2 % 8;
  return npSum(x, start, n2) + npSum(x, start + n2, n - n2);
}

/** Python's built-in `sum`: one after another. */
function pySum(x) {
  let s = 0;
  for (const v of x) s += v;
  return s;
}

/** `numpy.interp(x, xp, fp)` for one `x`; `xp` rises. `guess` is where to start looking, and is updated. */
function interpAt(x, xp, fp, guess = { j: 0 }) {
  const last = xp.length - 1;
  if (x < xp[0]) return fp[0];
  if (x > xp[last]) return fp[last];
  if (last === 0) return fp[0];
  let j = Math.min(Math.max(guess.j, 0), last);
  while (j < last && xp[j + 1] <= x) j += 1;
  while (j > 0 && xp[j] > x) j -= 1;
  guess.j = j;
  if (j === last) return fp[last];
  if (xp[j] === x) return fp[j];
  const slope = (fp[j + 1] - fp[j]) / (xp[j + 1] - xp[j]);
  let out = slope * (x - xp[j]) + fp[j];
  if (Number.isNaN(out)) {
    out = slope * (x - xp[j + 1]) + fp[j + 1];
    if (Number.isNaN(out) && fp[j] === fp[j + 1]) out = fp[j];
  }
  return out;
}

/** `numpy.interp` over an array of `x`. */
function interp(xs, xp, fp) {
  const out = new Float64Array(xs.length);
  const guess = { j: 0 };
  for (let i = 0; i < xs.length; i++) out[i] = interpAt(xs[i], xp, fp, guess);
  return out;
}

/** Each voice's traits, as `traits(seed)`. */
export function traits(seed) {
  const keys = Array.from({ length: MOST }, (_, k) => u(6, k, 0, seed, TRAIT));
  const order = Array.from({ length: MOST }, (_, k) => k).sort((a, b) => keys[a] - keys[b] || a - b);
  const step = 2.0 / (MOST - 1);
  const sides = new Float64Array(MOST);
  order.forEach((k, i) => { sides[k] = i === MOST - 1 ? 1.0 : i * step + -1.0; });
  const out = [];
  for (let k = 0; k < MOST; k++) {
    const pitch = 85.0 * (220.0 / 85.0) ** u(0, k, 0, seed, TRAIT);
    out.push({
      pitch,
      tract: (pitch / 140.0) ** 0.2 * between(0.94, 1.06, u(1, k, 0, seed, TRAIT)),
      tilt: between(0.8, 1.3, u(2, k, 0, seed, TRAIT)),
      pace: between(3.0, 6.0, u(3, k, 0, seed, TRAIT)),
      side: clip(sides[k] + between(-0.15, 0.15, u(4, k, 0, seed, TRAIT)), -1.0, 1.0),
      nearer: between(-0.2, 0.2, u(5, k, 0, seed, TRAIT)),
      rank: u(7, k, 0, seed, TRAIT),
    });
  }
  return out;
}

/** Every phrase heard in a clip of `seconds`, as `schedule`. `read(name, t)` gives a parameter's value at `t` seconds. */
export function schedule(seed, seconds, read) {
  const voices = traits(seed);
  const out = [];
  voices.forEach((voice, k) => {
    let t = u(8, k, 0, seed, TRAIT) * (MEAN_PHRASE + 2.0);
    let number = 0;
    while (t < seconds) {
      const length = between(1.0, 4.0, u(0, k, number, seed, TURN));
      const count = Math.max(2, pyRound(length * voice.pace * between(0.85, 1.15, u(1, k, number, seed, TURN))));
      const lengths = Float64Array.from({ length: count }, (_, i) => between(0.7, 1.3, u(i + 4, k, number, seed, TURN)) / voice.pace);
      const pauseDraw = -0.5 * (Math.log1p(-u(2, k, number, seed, TURN)) + Math.log1p(-u(3, k, number, seed, TURN)));
      const many = Math.min(MOST, Math.max(1, pyRound(read('voices', t))));
      const talk = read('talk', t);
      const heard = k < many && talk > 0.0;
      let pause;
      if (talk > 0.0) {
        const share = 1.0 - (1.0 - Math.min(talk, 1.0)) ** (1.0 / many);
        pause = SHORTEST_PAUSE + pauseDraw * MEAN_PHRASE * (1.0 - share) / Math.max(share, 1e-9);
      } else {
        pause = 1.0;
      }
      if (heard) {
        const ranks = voices.slice(0, many).map((v) => v.rank).sort((a, b) => a - b);
        const whispering = pyRound(read('whisper', t) * many);
        const near = clip(read('near', t) + voice.nearer, 0.0, 1.0);
        out.push({
          voice: k,
          number,
          start: t,
          lengths,
          whisper: ranks.indexOf(voice.rank) < whispering,
          corner: 500.0 * 16.0 ** near,
          side: voice.side * read('spread', t),
        });
      }
      t += npSum(lengths) + pause;
      number += 1;
    }
  });
  return out;
}

/** The phrase's formants, pitch, loudness and bursts of noise at `times` (seconds from its start), as `_syllables`. */
function syllables(phrase, voice, seed, times) {
  const lengths = phrase.lengths;
  const count = lengths.length;
  const starts = new Float64Array(count);
  for (let i = 1; i < count; i++) starts[i] = starts[i - 1] + lengths[i - 1];
  const perSyllable = (j) => Float64Array.from({ length: count }, (_, i) => u(i, phrase.voice, phrase.number, seed, SYLLABLE + j));
  const once = (j) => u(0, phrase.voice, phrase.number, seed, SYLLABLE + 20 + j);

  const f1 = perSyllable(0).map((d) => between(280.0, 800.0, d));
  const f2 = perSyllable(1).map((d, i) => between(Math.max(f1[i] + 350.0, 850.0), 2300.0, d));
  const f3 = perSyllable(2).map((d, i) => between(Math.max(f2[i] + 600.0, 2300.0), 3300.0, d));
  const f4 = perSyllable(3).map((d, i) => between(Math.max(f3[i] + 400.0, 3400.0), 4500.0, d));
  const knots = new Float64Array(2 * count);
  for (let i = 0; i < count; i++) {
    knots[2 * i] = starts[i] + 0.4 * lengths[i];
    knots[2 * i + 1] = starts[i] + 0.6 * lengths[i];
  }
  const twice = (f) => Float64Array.from({ length: 2 * count }, (_, i) => f[i >> 1]);
  const formants = [f1, f2, f3, f4].map((f) => interp(times, knots, twice(f)).map((v) => voice.tract * v));

  const stress = perSyllable(4).map((d) => between(0.55, 1.0, d));
  const loud = new Float64Array(times.length);
  let which = 0;
  for (let p = 0; p < times.length; p++) {
    // searchsorted(starts, t, side='right') - 1, kept within the syllables
    while (which + 1 < count && starts[which + 1] <= times[p]) which += 1;
    const v = clip((times[p] - starts[which]) / lengths[which], 0.0, 1.0);
    loud[p] = stress[which] * (0.12 + 0.88 * Math.sin(Math.PI * v) ** 0.7);
  }

  const total = npSum(lengths);
  const glide = interp(times, [0.0, total], [between(0.5, 2.0, once(0)), -between(1.0, 3.0, once(1))]);
  const sign = once(2) < 0.5 ? 1.0 : -1.0;
  const accents = perSyllable(5).map((d, i) => between(0.8, 2.5, d) * (i % 2 === 0 ? 1.0 : -1.0) * sign);
  const middles = Float64Array.from({ length: count }, (_, i) => starts[i] + 0.5 * lengths[i]);
  const accent = interp(times, middles, accents);
  const fast = 2 * Math.PI * between(4.0, 6.5, once(3));
  const fastPhase = 2 * Math.PI * once(4);
  const slow = 2 * Math.PI * between(0.9, 1.7, once(5));
  const slowPhase = 2 * Math.PI * once(6);
  const pitch = new Float64Array(times.length);
  for (let p = 0; p < times.length; p++) {
    const wobble = 0.25 * Math.sin(fast * times[p] + fastPhase) + 0.3 * Math.sin(slow * times[p] + slowPhase);
    pitch[p] = clip(voice.pitch * 2.0 ** ((glide[p] + accent[p] + wobble) / 12.0), 60.0, 320.0);
  }

  const bursts = [];
  const [has, kind, length, centre, size] = [6, 7, 8, 9, 10].map(perSyllable);
  for (let i = 1; i < count; i++) {
    if (has[i] < 0.35) {
      if (kind[i] < 0.4) bursts.push([starts[i], between(0.06, 0.13, length[i]), between(5000.0, 7500.0, centre[i]), 2.0, between(0.5, 0.9, size[i])]);
      else if (kind[i] < 0.7) bursts.push([starts[i], between(0.06, 0.13, length[i]), between(2600.0, 4000.0, centre[i]), 2.0, between(0.5, 0.9, size[i])]);
      else bursts.push([starts[i], between(0.02, 0.035, length[i]), between(3500.0, 5000.0, centre[i]), 0.8, between(0.6, 1.0, size[i])]);
    }
  }
  return { formants, loud, pitch, bursts };
}

/** Noise from -1 up to 1, one number for each of `size` samples of the phrase, from the hash. */
function noise(size, phrase, seed, stream) {
  const out = new Float64Array(size);
  for (let s = 0; s < size; s++) out[s] = 2.0 * u(s, phrase.voice, phrase.number, seed, NOISE + stream) - 1.0;
  return out;
}

/** The pulse train, as `_voiced`: a sum of harmonics of the pitch, none above `VOICED_TOP`. */
function voiced(points, pitch, loud, tilt, size, rate) {
  const turn = new Float64Array(size);
  const guess = { j: 0 };
  let running = 0;
  for (let n = 0; n < size; n++) {
    running += interpAt(n / rate, points, pitch, guess);
    turn[n] = 2.0 * Math.PI * running / rate;
  }
  let lowest = Infinity;
  for (const p of pitch) lowest = Math.min(lowest, p);
  const most = floorDivide(VOICED_TOP, lowest) + 1;
  const sizes = Array.from({ length: points.length }, () => new Float64Array(most));
  const squares = new Float64Array(most);
  for (let p = 0; p < points.length; p++) {
    const row = sizes[p];
    for (let i = 0; i < most; i++) {
      const h = i + 1;
      row[i] = h ** -tilt * clip((VOICED_TOP - pitch[p] * h) / (VOICED_TOP - VOICED_FADE), 0.0, 1.0);
      squares[i] = row[i] * row[i];
    }
    const scale = Math.sqrt(2.0) / Math.sqrt(Math.max(npSum(squares), 1e-30));
    for (let i = 0; i < most; i++) row[i] = row[i] * scale * loud[p];
  }
  const out = new Float64Array(size);
  const terms = new Float64Array(most);
  const top = points.length - 2;
  for (let n = 0; n < size; n++) {
    const at = (n / rate) * POINTS;
    const i0 = Math.min(Math.trunc(at), top);
    const frac = at - i0;
    const a = sizes[i0], b = sizes[i0 + 1];
    for (let i = 0; i < most; i++) terms[i] = (a[i] * (1.0 - frac) + b[i] * frac) * Math.sin(turn[n] * (i + 1));
    out[n] = npSum(terms);
  }
  return out;
}

/** The root of the mean square. */
function level(x, n = x.length) {
  if (!n) return 0;
  const squares = new Float64Array(n);
  for (let i = 0; i < n; i++) squares[i] = x[i] * x[i];
  return Math.sqrt(npSum(squares) / n);
}

/** `x / y` of two complex numbers, as NumPy divides them. Returns [real, imaginary]. */
function divide(ar, ai, br, bi) {
  if (Math.abs(br) >= Math.abs(bi)) {
    const rat = bi / br;
    const scl = 1.0 / (br + bi * rat);
    return [(ar + ai * rat) * scl, (ai - ar * rat) * scl];
  }
  const rat = br / bi;
  const scl = 1.0 / (bi + br * rat);
  return [(ar * rat + ai) * scl, (ai * rat - ar) * scl];
}

/**
 * A two-pole resonator with its centre (Hz) read once a block of `size` samples, as `resonate`: the complex recurrence
 * `z[n] = p * z[n-1] + x[n]`, `y[n] = real(k * z[n])`, with `p` and `k` of the block that holds `n`. A new array.
 */
function resonate(x, centre, width, size, rate, bandPass = false) {
  const r = Math.exp(-Math.PI * width / rate);
  const n = x.length;
  let input = x;
  if (bandPass) {
    input = new Float64Array(n);
    for (let i = 0; i < n; i++) input[i] = x[i] - (i >= 2 ? x[i - 2] : 0.0);
  }
  const out = new Float64Array(n);
  let zr = 0.0, zi = 0.0;
  for (let b = 0; b * size < n; b++) {
    const t = 2.0 * Math.PI * centre[b] / rate;
    const c = Math.cos(t), s = Math.sin(t);
    const pr = r * c, pi = r * s;
    const first = bandPass ? (1.0 - r * r) / 2.0 : 1.0 - 2.0 * r * c + r * r;
    const [kr, ki] = divide(2.0 * first * pr, 2.0 * first * pi, pr - pr, pi - -pi);
    const stop = Math.min(n, (b + 1) * size);
    for (let i = b * size; i < stop; i++) {
      const nr = pr * zr - pi * zi + input[i];
      zi = pr * zi + pi * zr;
      zr = nr;
      out[i] = kr * zr - ki * zi;
    }
  }
  return out;
}

/** Two averaging steps in a row, 6 dB down at `corner` Hz, as `wall`. A new array. */
function wall(x, corner, rate) {
  const a = 1.0 - Math.exp(-2.0 * Math.PI * corner / rate);
  const r = 1.0 - a;
  const out = new Float64Array(x.length);
  let s1 = 0.0, s2 = 0.0;
  for (let i = 0; i < x.length; i++) {
    s1 = r * s1 + a * x[i];
    s2 = r * s2 + a * s1;
    out[i] = s2;
  }
  return out;
}

/** 1 inside a phrase, rising from 0 over `EDGE` seconds at its start and falling to 0 over it at its end (`_edges`). */
function edge(seconds, total) {
  const rise = clip(seconds / EDGE, 0.0, 1.0);
  const fall = clip((total - seconds) / EDGE, 0.0, 1.0);
  const s = Math.sin(0.5 * Math.PI * Math.min(rise, fall));
  return s * s;
}

/** One phrase alone, at a level of 1 over its length and fading in and out at its ends (`phrase_sound`). */
export function phraseSound(phrase, voice, seed, rate) {
  const size = Math.max(1, pyRound(pySum(phrase.lengths) * rate));
  const points = Float64Array.from({ length: Math.ceil((size / rate) * POINTS) + 2 }, (_, k) => k / POINTS);
  const { formants, loud, pitch, bursts } = syllables(phrase, voice, seed, points);
  const block = blockLength(rate);
  const atBlocks = Float64Array.from({ length: Math.ceil(size / block) }, (_, k) => (k * block) / rate);
  const hiss = noise(size, phrase, seed, 0);
  {
    const guess = { j: 0 };
    for (let n = 0; n < size; n++) hiss[n] *= interpAt(n / rate, points, loud, guess);
  }
  let sound;
  if (phrase.whisper) sound = hiss;
  else {
    sound = voiced(points, pitch, loud, voice.tilt, size, rate);
    for (let n = 0; n < size; n++) sound[n] += BREATH * hiss[n];
  }
  const widths = phrase.whisper ? WHISPER_WIDTHS : WIDTHS;
  formants.forEach((track, i) => { sound = resonate(sound, interp(atBlocks, points, track), widths[i], block, rate); });
  let l = level(sound);
  if (l > 0) for (let n = 0; n < size; n++) sound[n] /= l;

  if (bursts.length) {
    const rush = noise(size, phrase, seed, 1);
    for (const [middle, length, centre, sharpness, sizeOf] of bursts) {
      const first = Math.max(0, pyRound((middle - length / 2) * rate));
      const last = Math.min(size, pyRound((middle + length / 2) * rate));
      const tail = Math.min(size, last + pyRound(0.03 * rate));
      if (last <= first) continue;
      const piece = new Float64Array(tail - first);
      for (let n = first; n < tail; n++) piece[n - first] = rush[n] * Math.sin(Math.PI * clip((n / rate - middle + length / 2) / length, 0.0, 1.0));
      const part = resonate(piece, new Float64Array(Math.ceil((tail - first) / block)).fill(centre), centre / sharpness, block, rate, true);
      const pl = level(part, last - first);
      if (pl > 0) {
        const scale = sizeOf / pl;
        for (let n = first; n < tail; n++) sound[n] += part[n - first] * scale;
      }
    }
  }

  sound = wall(sound, phrase.corner, rate);
  l = level(sound);
  if (l > 0) for (let n = 0; n < size; n++) sound[n] /= l;
  const total = size / rate;
  for (let n = 0; n < size; n++) sound[n] *= edge(n / rate, total);
  return sound;
}

/** For each sample, the clip's level over the `BEFORE` seconds up to it (`clip_level`). */
export function clipLevel(sound, rate) {
  const energies = meanOverChannels(blockEnergies(sound, rate));
  const b = blockLength(rate);
  const reach = Math.max(1, pyRound(BEFORE / (b / rate)));
  const blocks = energies.length;
  const total = new Float64Array(blocks + 1);
  for (let k = 0; k < blocks; k++) total[k + 1] = total[k] + energies[k];
  const size = sound[0].length;
  const out = new Float64Array(size);
  for (let k = 0; k < blocks; k++) {
    const end = k + 1;
    const begin = Math.max(0, end - reach);
    const value = Math.sqrt(Math.max(total[end] - total[begin], 0.0) / (end - begin));
    out.fill(value, k * b, Math.min(size, (k + 1) * b));
  }
  return out;
}

/**
 * The sound with the voices added: one new Float64Array for each channel. `sound` is never written into.
 * `values.one(name, start, stop)` gives one parameter's values at those samples and `values.at(name, n)` at one sample.
 * `seed` is the effect's own number, a whole number below 2**32. `render.js` does not call this for an entry that is off.
 */
export function apply(sound, values, { rate, seed }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const size = sound[0].length;
  const channels = sound.length;
  const read = (key, t) => values.at(key, Math.min(size - 1, Math.max(0, Math.trunc(t * rate))));
  const voices = traits(seed);
  const bus = Array.from({ length: channels === 2 ? 2 : 1 }, () => new Float64Array(size));
  const crowd = new Float64Array(size);
  for (const phrase of schedule(seed, size / rate, read)) {
    const start = pyRound(phrase.start * rate);
    if (start >= size) continue;
    const made = phraseSound(phrase, voices[phrase.voice], seed, rate);
    const length = Math.min(made.length, size - start);
    const total = pySum(phrase.lengths);
    for (let i = 0; i < length; i++) {
      const e = edge(i / rate, total);
      crowd[start + i] += e * e;
    }
    if (bus.length === 2) {
      const angle = (phrase.side + 1.0) * Math.PI / 4.0;
      const left = Math.sqrt(2.0) * Math.cos(angle), right = Math.sqrt(2.0) * Math.sin(angle);
      for (let i = 0; i < length; i++) {
        bus[0][start + i] += left * made[i];
        bus[1][start + i] += right * made[i];
      }
    } else {
      for (let i = 0; i < length; i++) bus[0][start + i] += made[i];
    }
  }
  const clipped = clipLevel(sound, rate);
  const amount = values.one('amount', 0, size);
  const out = sound.map((x) => Float64Array.from(x));
  for (let n = 0; n < size; n++) {
    const gain = amount[n] * Math.max(clipped[n], QUIET_LEVEL) / Math.sqrt(Math.max(crowd[n], 1.0));
    for (let c = 0; c < channels; c++) out[c][n] += bus[bus.length === 2 ? c : 0][n] * gain;
  }
  return out;
}
