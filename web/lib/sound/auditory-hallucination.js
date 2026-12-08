// Auditory hallucination, its voices: whispers and murmurs that nobody is speaking, with no words in them. The arithmetic
// of sensorium/sound/effects/auditory_hallucination.py in 64-bit numbers; its text says what the effect is built to, how a
// voice is made and what is left out. Every phrase is cut from the LibriVox readings of sounds/voices/ handed to `apply`
// (`recordings`; AU-08, AU-12): the page reads and decodes them (`voices.js`), and this file only makes sound from the
// samples it is given. Without them every phrase is left out. No voice is made in code: until AU-18 (2026-12-04) a
// parameter, `recorded`, chose between the readings and phrases made by formant synthesis, and the owner asked for the
// ones made in code to go.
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
import { fft, rfft, irfft } from './fft.js';

export const name = 'auditory-hallucination';

// The constants of the Python module, by the same names.
export const MOST = 6;
export const BEFORE = 3.0;
export const MEAN_PHRASE = 2.5;
export const SHORTEST_PAUSE = 0.15;
export const EDGE = 0.03;
const TRAIT = 1, TURN = 2, NOISE = 64;
const RECORDED = 128, GRAIN = 160, NEAR = 130;

// The readings of sounds/voices/ by file name, each with its reader's median pitch in Hz.
export const RECORDINGS = [
  ['lucretius-rerum-natura.flac', 93.0],
  ['poe-alone.flac', 118.0],
  ['rossetti-dream-land.flac', 182.0],
  ['noyes-drake.flac', 207.0],
];
export const FILE_RATE = 24000;
export const SHORTEST_GRAIN = 0.06, LONGEST_GRAIN = 0.15;
export const SPACING = 1.0;
export const FADE = 0.008;
export const REVERSED = 1.0 / 3.0, MURMUR_REVERSED = 0.5;
export const SHIFT = 3.0, DEEP_SHIFT = 5.0;
export const DEEP = 120.0;
export const LPC_ORDER = 24, LPC_FRAME = 480, LPC_HOP = 240, LPC_FFT = 2048;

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
    const clock = { t: u(8, k, 0, seed, TRAIT) * (MEAN_PHRASE + 2.0), number: 0 };
    while (clock.t < seconds) {
      const phrase = turn(seed, voices, k, clock, read);
      if (phrase) out.push(phrase);
    }
  });
  return out;
}

/**
 * Voice `k`'s turn at `clock.t` (`{ t, number }`, its time and the number of the turn): the phrase heard then, or null where
 * the voice is silent. `clock` is moved on to the next turn. `schedule` is these turns from the start, voice by voice.
 */
export function turn(seed, voices, k, clock, read) {
  const voice = voices[k];
  const { t, number } = clock;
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
  let phrase = null;
  if (heard) {
    const ranks = voices.slice(0, many).map((v) => v.rank).sort((a, b) => a - b);
    const whispering = pyRound(read('whisper', t) * many);
    const swing = read('vary', t) * (2.0 * u(0, k, number, seed, NEAR) - 1.0);
    const near = clip(read('near', t) + voice.nearer + swing, 0.0, 1.0);
    phrase = {
      voice: k,
      number,
      start: t,
      lengths,
      whisper: ranks.indexOf(voice.rank) < whispering,
      corner: 500.0 * 16.0 ** near,
      side: voice.side * read('spread', t),
      deep: read('deep', t),
    };
  }
  clock.t = t + (npSum(lengths) + pause);
  clock.number = number + 1;
  return phrase;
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

/** 1 inside a phrase, rising from 0 over `EDGE` seconds at its start and falling to 0 over it at its end (`_edges`). */
function edge(seconds, total) {
  const rise = clip(seconds / EDGE, 0.0, 1.0);
  const fall = clip((total - seconds) / EDGE, 0.0, 1.0);
  const s = Math.sin(0.5 * Math.PI * Math.min(rise, fall));
  return s * s;
}

// --- the readings (AU-08, AU-12) ---------------------------------------------------------------------------------------

/** The recording voice `k` speaks from, as `recording_for`: an index into `RECORDINGS`. */
export function recordingFor(k, voices) {
  const first = RECORDINGS.length;
  if (k < first) {
    const order = Array.from({ length: first }, (_, j) => j).sort((a, b) => voices[a].pitch - voices[b].pitch || a - b);
    return order.indexOf(k);
  }
  let best = 0, nearest = Infinity;
  RECORDINGS.forEach(([, pitch], j) => {
    const apart = Math.abs(Math.log(pitch / voices[k].pitch));
    if (apart < nearest) { nearest = apart; best = j; }
  });
  return best;
}

/** How far a phrase's pitch is moved, in semitones, as `semitones`. */
export function semitones(phrase, voice, seed) {
  const draw = u(1, phrase.voice, phrase.number, seed, RECORDED);
  if (!phrase.whisper && voice.pitch < DEEP) return between(-phrase.deep, 0.0, draw);
  return between(-SHIFT, SHIFT, draw);
}

/** The grains of a phrase, as `grains`: { start, length, backwards, at, size }, in samples at `FILE_RATE`. */
export function grains(phrase, voice, seed, recording) {
  const room = recording.length - pyRound(LONGEST_GRAIN * FILE_RATE);
  const step = pyRound(SPACING * FILE_RATE);
  if (room <= 2 * step) throw new Error(`a reading of ${recording.length} samples is too short to take grains ${SPACING} seconds apart`);
  const f = 2.0 ** (semitones(phrase, voice, seed) / 12.0);
  const fade = pyRound(FADE * FILE_RATE);
  const backwards = phrase.whisper ? REVERSED : MURMUR_REVERSED;
  const total = pyRound(pySum(phrase.lengths) * FILE_RATE);
  const out = [];
  let at = 0, g = 0, previous = null;
  while (at < total) {
    const where = u(g, phrase.voice, phrase.number, seed, GRAIN);
    const long = u(g, phrase.voice, phrase.number, seed, GRAIN + 1);
    const back = u(g, phrase.voice, phrase.number, seed, GRAIN + 2);
    const first = previous === null ? Math.floor(where * room) : (previous + Math.floor(between(step, room - step, where))) % room;
    const length = pyRound(FILE_RATE * between(SHORTEST_GRAIN, LONGEST_GRAIN, long));
    const size = Math.max(2 * fade + 1, pyRound(length / f));
    out.push({ start: first, length, backwards: back < backwards, at, size });
    at += size - fade;
    previous = first;
    g += 1;
  }
  return out;
}

// --- a phrase's making in steps (HK-21) ------------------------------------------------------------------------------
//
// A phrase is made in steps, so that a stream can spread one phrase's making over the blocks before it is heard: each step
// yields the work it did, counted in units that do not depend on the machine. A plain pass over the samples counts 1 for
// each sample it makes, and one frame of the whisper counts `FRAME_WORK`. The steps run in the order one call would run
// them, on the same numbers, so the samples are the same however the steps are spread. `job.left` is the work a range may
// still take in the call that runs it (a grain or a frame is one step, whatever is left).

/**
 * One frame of the whisper, in plain samples' work: measured on the machine of HK-21 (2026-12-08), a whisper frame took
 * about 320 microseconds and a plain pass 10 to 20 nanoseconds a sample (`docs/reports/HK-21.md`).
 */
export const FRAME_WORK = 16000;

/** Runs `steps` to the end and gives what it returns. */
function drain(steps) {
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
  }
}

/** The end of the next range from `at` to at most `end`, as long as the work left in this call (at least one sample). */
const rangeEnd = (job, at, end) => Math.min(end, at + Math.max(1, job.left));

/** The steps of `assemble` into `out`: one grain a step. */
function* assembleSteps(phrase, voice, seed, recording, list, out) {
  const f = 2.0 ** (semitones(phrase, voice, seed) / 12.0);
  const fade = pyRound(FADE * FILE_RATE);
  const rise = Float64Array.from({ length: fade }, (_, i) => 0.5 - 0.5 * Math.cos(Math.PI * (i + 0.5) / fade));
  for (const grain of list) {
    const { start, length, size } = grain;
    for (let i = 0; i < size; i++) {
      let x = Math.min(i * f, length - 1);
      if (grain.backwards) x = (length - 1) - x;
      // np.interp over the samples of the grain, which are 0, 1, 2 ...: a straight line between two
      const j = Math.min(Math.trunc(x), length - 1);
      const value = j === length - 1 || x === j ? recording[start + j] : (recording[start + j + 1] - recording[start + j]) * (x - j) + recording[start + j];
      let w = 1.0;
      if (i < fade) w = rise[i];
      if (i >= size - fade) w = rise[size - 1 - i];
      out[grain.at + i] += value * w;
    }
    yield size;
  }
}

/** A phrase at `FILE_RATE`, as recorded, as `assemble`. `recording` is a reading's samples. */
export function assemble(phrase, voices, seed, recording) {
  const voice = voices[phrase.voice];
  const total = pyRound(pySum(phrase.lengths) * FILE_RATE);
  const out = new Float64Array(total + pyRound(LONGEST_GRAIN * FILE_RATE * 2) + 1);
  drain(assembleSteps(phrase, voice, seed, recording, grains(phrase, voice, seed, recording), out));
  return out.subarray(0, total);
}

/**
 * Linear prediction of one frame of `width` samples at a time, as `predict` does each row: `row(frame)` gives
 * { a: coefficients with a[0] = 1, error }. The buffers are shared from frame to frame, as `predict`'s were.
 */
function predictor(width, order) {
  const size = 1 << Math.ceil(Math.log2(2 * width));
  const re = new Float64Array(size), im = new Float64Array(size);
  const r = new Float64Array(order + 1);
  const terms = new Float64Array(order);
  return (frame) => {
    re.fill(0); im.fill(0);
    re.set(frame);
    fft(re, im);
    for (let k = 0; k < size; k++) { re[k] = re[k] * re[k] + im[k] * im[k]; im[k] = 0; }
    fft(re, im, true);
    for (let i = 0; i <= order; i++) r[i] = re[i] / size;
    r[0] = r[0] * (1.0 + 1e-9) + 1e-12;
    const row = new Float64Array(order + 1);
    row[0] = 1.0;
    let e = r[0];
    for (let i = 1; i <= order; i++) {
      for (let j = 1; j < i; j++) terms[j - 1] = row[j] * r[i - j];
      const k = -(r[i] + npSum(terms, 0, i - 1)) / e;
      const old = row.slice(1, i);
      for (let j = 1; j < i; j++) row[j] = old[j - 1] + k * old[i - 1 - j];
      row[i] = k;
      e *= 1.0 - k * k;
    }
    return { a: row, error: e };
  };
}

/** The steps of `whisper`: its hiss by range, then one frame a step, the frames added in order. Returns the whisper. */
function* whisperSteps(y, phrase, seed, job) {
  const size = y.length;
  const hop = LPC_HOP, width = LPC_FRAME;
  const window = Float64Array.from({ length: width }, (_, n) => 0.5 - 0.5 * Math.cos(2.0 * Math.PI * n / width));
  const count = Math.ceil(size / hop) + 1;
  const padded = new Float64Array(hop + size + width + hop);
  padded.set(y, hop);
  const squares = window.map((w) => w * w);
  const energy = npSum(squares);
  const root3 = Math.sqrt(3.0);
  const hiss = new Float64Array(padded.length);
  for (let s = 0; s < hiss.length;) {
    const end = rangeEnd(job, s, hiss.length);
    const from = s;
    for (; s < end; s++) hiss[s] = root3 * (2.0 * u(s, phrase.voice, phrase.number, seed, NOISE + 2) - 1.0);
    yield end - from;
  }
  const predict = predictor(width, LPC_ORDER);
  const out = new Float64Array((count - 1) * hop + LPC_FFT);
  const frame = new Float64Array(width);
  const noiseFrame = new Float64Array(width);
  const bins = LPC_FFT / 2 + 1;
  for (let m = 0; m < count; m++) {
    for (let n = 0; n < width; n++) frame[n] = padded[m * hop + n] * window[n];
    const { a, error } = predict(frame);
    for (let n = 0; n < width; n++) noiseFrame[n] = hiss[m * hop + n] * window[n];
    const noise = rfft(noiseFrame, LPC_FFT);
    const shape = rfft(a, LPC_FFT);
    const gain = Math.sqrt(Math.max(error, 0.0) / energy);
    const sr = new Float64Array(bins), si = new Float64Array(bins);
    for (let k = 0; k < bins; k++) {
      const [qr, qi] = divide(gain, 0.0, shape.re[k], shape.im[k]);
      sr[k] = noise.re[k] * qr - noise.im[k] * qi;
      si[k] = noise.re[k] * qi + noise.im[k] * qr;
    }
    const piece = irfft(sr, si, LPC_FFT);
    const at = m * hop;
    for (let n = 0; n < LPC_FFT; n++) out[at + n] += piece[n];
    yield FRAME_WORK;
  }
  return out.subarray(hop, hop + size);
}

/** The phrase made into a whisper, as `whisper`: its spectral shape found by linear prediction, laid on white noise. */
export function whisper(y, phrase, seed) {
  return drain(whisperSteps(y, phrase, seed, { left: Infinity }));
}

/**
 * The steps of `recordedSound`: the grains, the whisper, then the turn to `rate`, the wall, the squares of the level, the
 * level's one sum and the divide and the edges, each by range. Returns the phrase.
 */
function* soundSteps(phrase, voices, seed, rate, recording, list, job) {
  const voice = voices[phrase.voice];
  const total = pyRound(pySum(phrase.lengths) * FILE_RATE);
  const assembled = new Float64Array(total + pyRound(LONGEST_GRAIN * FILE_RATE * 2) + 1);
  yield* assembleSteps(phrase, voice, seed, recording, list, assembled);
  let y = assembled.subarray(0, total);
  if (phrase.whisper) y = yield* whisperSteps(y, phrase, seed, job);
  const size = Math.max(1, pyRound(pySum(phrase.lengths) * rate));
  // The turn to `rate`: np.interp of the phrase at the samples' places.
  const sound = new Float64Array(size);
  const last = y.length - 1;
  for (let n = 0; n < size;) {
    const end = rangeEnd(job, n, size);
    const from = n;
    for (; n < end; n++) {
      const x = n * (FILE_RATE / rate);
      if (x >= last) { sound[n] = y[last]; continue; }
      const j = Math.trunc(x);
      sound[n] = x === j ? y[j] : (y[j + 1] - y[j]) * (x - j) + y[j];
    }
    yield end - from;
  }
  // The wall, as `wall`: two averaging steps in a row, 6 dB down at the phrase's corner, their state kept from range to range.
  const a = 1.0 - Math.exp(-2.0 * Math.PI * phrase.corner / rate);
  const r = 1.0 - a;
  const walled = new Float64Array(size);
  let s1 = 0.0, s2 = 0.0;
  for (let i = 0; i < size;) {
    const end = rangeEnd(job, i, size);
    const from = i;
    for (; i < end; i++) {
      s1 = r * s1 + a * sound[i];
      s2 = r * s2 + a * s1;
      walled[i] = s2;
    }
    yield end - from;
  }
  // The level, the root of the mean square: the squares by range, then one sum of them all, since NumPy's pairwise sum
  // depends on the length.
  const squares = new Float64Array(size);
  for (let i = 0; i < size;) {
    const end = rangeEnd(job, i, size);
    const from = i;
    for (; i < end; i++) squares[i] = walled[i] * walled[i];
    yield end - from;
  }
  const l = Math.sqrt(npSum(squares) / size);
  yield size;
  // At a level of 1, fading at the ends: each sample divided by the level, then times the edge.
  const seconds = size / rate;
  for (let n = 0; n < size;) {
    const end = rangeEnd(job, n, size);
    const from = n;
    for (; n < end; n++) {
      if (l > 0) walled[n] /= l;
      walled[n] *= edge(n / rate, seconds);
    }
    yield end - from;
  }
  return walled;
}

/**
 * One phrase's making in steps (HK-21): `{ total, spent, result, work(budget) }`. `work(budget)` runs steps until it has done
 * at least `budget` units of work or the phrase is whole, and gives the work it did; `result` is `undefined` until the phrase
 * is whole, then the samples `recordedSound` gives. `total` is all its work in the same units, known from the start.
 */
export function phraseJob(phrase, voices, seed, rate, recording) {
  const voice = voices[phrase.voice];
  const list = grains(phrase, voice, seed, recording);
  const fileTotal = pyRound(pySum(phrase.lengths) * FILE_RATE);
  const size = Math.max(1, pyRound(pySum(phrase.lengths) * rate));
  let total = list.reduce((n, g) => n + g.size, 0) + 5 * size;
  if (phrase.whisper) total += (Math.ceil(fileTotal / LPC_HOP) + 1) * FRAME_WORK + (LPC_HOP + fileTotal + LPC_FRAME + LPC_HOP);
  const job = { total, spent: 0, left: 0, result: undefined };
  const steps = soundSteps(phrase, voices, seed, rate, recording, list, job);
  job.work = (budget) => {
    job.left = budget;
    let did = 0;
    while (job.result === undefined && (job.left > 0 || job.spent >= job.total)) {
      const r = steps.next();
      if (r.done) {
        job.result = r.value;
        break;
      }
      did += r.value;
      job.spent += r.value;
      job.left -= r.value;
    }
    return did;
  };
  return job;
}

/** One phrase from a recording, alone, at a level of 1 over its length and fading at its ends (`recorded_sound`). */
export function recordedSound(phrase, voices, seed, rate, recording) {
  const job = phraseJob(phrase, voices, seed, rate, recording);
  job.work(Infinity);
  return job.result;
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
 * The voices of `seed` cut in place (AU-21): `make(a, b, level, out)` adds the voices of samples `a` to `b` into `out` (one
 * Float64Array of `b - a` samples for each channel), `level[i]` being the input's level at sample `a + i` (`clipLevel`, or
 * the room's, `stream.js`). The calls come in order, each from the last one's `b`. Each voice's turns run open-ended. A phrase
 * does not depend on the room, only its gain does, so a stream makes it ahead of its samples. `ahead(until, pace)` takes the
 * turns that start before sample `until`; with `pace`, `{ at, block }`, it is called once a block of `block` samples, after
 * the `make` that ended at sample `at`, and it does a slice of each phrase taken and not yet whole (HK-21): the phrase's
 * work left (`phraseJob`) divided by the calls left before the `make` that needs it, and at least one whisper frame's work
 * (`FRAME_WORK`), so that each phrase is whole just in time and no block makes a phrase whole at once. `make` takes the turns
 * before `b` and finishes the phrases that start before `b` from where their making stands. A phrase's samples are handed out
 * over the calls it spans, and over any pieces, and however its making is spread, the samples are those of one call over the
 * whole. `recordings` is as `apply`'s; without them every phrase is left out. A phrase's making starts once readings are
 * there, and keeps the reading it started with. `work` is the work done so far in the units of `phraseJob`; `heard` counts
 * the phrases made whole, whispers and murmurs.
 */
export function maker(values, { rate, seed, channels, recordings = null }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const read = (key, t) => values.at(key, Math.max(0, Math.trunc(t * rate)));
  const two = channels === 2;
  const voices = traits(seed);
  const clocks = voices.map((_, k) => ({ t: u(8, k, 0, seed, TRAIT) * (MEAN_PHRASE + 2.0), number: 0 }));
  let live = []; // the phrases taken and not yet over, in the order `schedule` gives them: by voice, then by turn
  let readings = recordings;
  const heard = { whispers: 0, murmurs: 0 };
  let work = 0;
  // A phrase taken is `undefined` until it is whole, then its samples, or null where it is left out for want of readings.
  // Its making (`one.job`) starts with the readings there then.
  const begin = (one) => {
    if (one.job) return true;
    if (!readings) return false;
    one.job = phraseJob(one.phrase, voices, seed, rate, readings[recordingFor(one.phrase.voice, voices)]);
    return true;
  };
  const whole = (one) => {
    one.made = one.job.result;
    one.job = null;
    heard[one.phrase.whisper ? 'whispers' : 'murmurs'] += 1;
  };
  const finish = (one) => {
    // Left out without the readings: no voice is made in code.
    if (!begin(one)) {
      one.made = null;
      return;
    }
    work += one.job.work(Infinity);
    whole(one);
  };
  const ahead = (until, pace = null) => {
    let added = false;
    clocks.forEach((clock, k) => {
      while (clock.t < until / rate) {
        const phrase = turn(seed, voices, k, clock, read);
        if (!phrase) continue;
        const angle = (phrase.side + 1.0) * Math.PI / 4.0;
        live.push({ phrase, start: pyRound(phrase.start * rate), made: undefined, job: null, total: pySum(phrase.lengths), left: Math.sqrt(2.0) * Math.cos(angle), right: Math.sqrt(2.0) * Math.sin(angle) });
        added = true;
      }
    });
    if (added) live.sort((x, y) => x.phrase.voice - y.phrase.voice || x.phrase.number - y.phrase.number);
    if (!pace) return;
    // A slice of each phrase not yet whole, the earliest first: its work left over the calls left before the `make` that
    // wants it (this one and one after each block until then), at least a whisper frame's work.
    const waiting = live.filter((one) => one.made === undefined).sort((x, y) => x.start - y.start);
    for (const one of waiting) {
      if (!begin(one)) continue;
      const calls = Math.floor((one.start - pace.at) / pace.block) + 1;
      if (calls <= 1) {
        finish(one);
        continue;
      }
      work += one.job.work(Math.max(FRAME_WORK, Math.ceil((one.job.total - one.job.spent) / calls)));
      if (one.job.result !== undefined) whole(one);
    }
  };
  return {
    ahead,
    heard,
    /** The work done so far, in the units of `phraseJob`. */
    get work() {
      return work;
    },
    /** The readings for the phrases made from now on (a stream may be given them after its start). */
    use(list) {
      readings = list;
    },
    make(a, b, level, out) {
      ahead(b);
      for (const one of live) if (one.made === undefined && one.start < b) finish(one);
      const length = b - a;
      const bus = Array.from({ length: two ? 2 : 1 }, () => new Float64Array(length));
      const crowd = new Float64Array(length);
      for (const one of live) {
        if (!one.made) continue;
        const from = Math.max(a, one.start), to = Math.min(b, one.start + one.made.length);
        for (let n = from; n < to; n++) {
          const i = n - one.start;
          const e = edge(i / rate, one.total);
          crowd[n - a] += e * e;
          if (two) {
            bus[0][n - a] += one.left * one.made[i];
            bus[1][n - a] += one.right * one.made[i];
          } else {
            bus[0][n - a] += one.made[i];
          }
        }
      }
      live = live.filter((one) => one.made === undefined || (one.made && one.start + one.made.length > b));
      const amount = values.one('amount', a, b);
      for (let i = 0; i < length; i++) {
        const gain = amount[i] * Math.max(level[i], QUIET_LEVEL) / Math.sqrt(Math.max(crowd[i], 1.0));
        for (let c = 0; c < out.length; c++) out[c][i] += bus[two ? c : 0][i] * gain;
      }
    },
  };
}

/**
 * The sound with the voices added: one new Float64Array for each channel. `sound` is never written into.
 * `values.one(name, start, stop)` gives one parameter's values at those samples and `values.at(name, n)` at one sample.
 * `seed` is the effect's own number, a whole number below 2**32. `render.js` does not call this for an entry that is off.
 * `recordings` is the four readings of `RECORDINGS`, in that order, each a Float64Array at `FILE_RATE` (`voices.js`), or
 * null or absent where they could not be read: every phrase is then left out, and the sound comes back as it was.
 * `source` is the clip's sound before the profile's first sound effect (`render.js` hands it to every effect): the voices
 * take their level from it, so a profile that muffles the room first does not muffle the voices (AU-19). Absent, `sound` is
 * read. It is `maker` over the whole clip in one call (AU-21).
 */
export function apply(sound, values, { rate, seed, recordings = null, source = null }) {
  const out = sound.map((x) => Float64Array.from(x));
  // The level of the input, before the profile's first sound effect (AU-19, as the Python): the sound handed in when run alone.
  maker(values, { rate, seed, channels: sound.length, recordings }).make(0, sound[0].length, clipLevel(source ?? sound, rate), out);
  return out;
}
