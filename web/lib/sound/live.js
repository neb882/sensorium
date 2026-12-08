// The room heard live (AU-20): the features of the microphone's sound, worked out as it comes, from the past only. The
// camera's box "Let the picture hear the room" feeds the microphone through an AudioWorklet (`listen-worklet.js`), which
// runs `BlockEnergies` and posts each 5 ms block's energies; the page feeds them to `LiveHearing`, and the draw reads its
// latest sample. Nothing here keeps a sample of the sound: only block energies, windows and features, and only the last
// `W + S` samples of those. Nothing here uses a Web Audio node, so that Node can test it (web/tests/live.test.mjs).
//
// Each rule is the clip's (`features.js`), with the differences that a live sound forces: the window ends with the sample's
// own second block, the percentiles are those of the last 30 seconds worked out once a second, and the first second is 0.
// The 30 seconds, the once a second and the first second at 0 are guessed.

import { blockLength, highBandCoefficients, meanOverChannels, toneStepRuns, weightCoefficients } from './guard.js';
import {
  BEFORE, FALL, FEATURES, FLOOR, HIGH_CORNER, HIGH_PERCENTILE, LEAST_RANGE, LOW_PERCENTILE, MIDDLE_CORNER, ONSET_DB, SMOOTH, SPAN,
  hearsKey, highCoefficients, lowCoefficients, percentile, slowSpan,
} from './features.js';

export const BANDS = ['whole', 'low', 'high', 'middle'];
export const LIVE_SECONDS = 30; // the percentiles are those of the last 30 seconds (guessed)
export const LIVE_EVERY = 1; // worked out once a second, the first at the end of the first second (guessed)

/** One channel's filter states and the sums of its block so far, in each band. */
function freshChannel() {
  return {
    whole: 0.0, low: 0.0, high: 0.0, middle: 0.0,
    // The low band's filter, the high band's, and the middle band's two in a row: x1, x2, y1, y2 of each, silence before.
    l: [0.0, 0.0, 0.0, 0.0], h: [0.0, 0.0, 0.0, 0.0], m: [0.0, 0.0, 0.0, 0.0], n: [0.0, 0.0, 0.0, 0.0],
  };
}

/**
 * One step of a filter of `coefficients` with state `s` (x1, x2, y1, y2): the output for input `v`. The arithmetic of
 * `bandEnergies` and `chainEnergies` (guard.js) in the same order, so that a sound fed in pieces gives their blocks. [The order
 * asked that the two in a row be imported from guard.js. Its `chainEnergies`, as merged by FX-56, takes a whole sound and
 * starts each call from silence, so it cannot carry a filter from one piece to the next: the step is written here, and the test
 * holds it to `bandEnergies` and `chainEnergies` over the whole sound.]
 */
function step(c, s, v) {
  const y = c[0] * v + c[1] * s[0] + c[2] * s[1] - c[3] * s[2] - c[4] * s[3];
  s[1] = s[0]; s[0] = v; s[3] = s[2]; s[2] = y;
  return y;
}

/**
 * The energies of each 5 ms block (`blockLength`) of a sound fed in pieces of any length, in the four bands the features use:
 * the whole sound, `low`, `high` and `middle`, each channel's energy and then their mean (`meanOverChannels`). The filters
 * start from silence. `high` and `middle` are 0 where `rate <= 2 * HIGH_CORNER`, as in the clip's features. Only whole blocks
 * are given; the samples of a block not yet whole wait for the next piece.
 */
export class BlockEnergies {
  constructor(rate) {
    this.rate = rate;
    this.size = blockLength(rate);
    this.banded = rate > 2 * HIGH_CORNER;
    this.lowC = lowCoefficients(rate);
    this.highC = highCoefficients(rate);
    this.middleFirst = highCoefficients(rate, MIDDLE_CORNER);
    this.middleSecond = lowCoefficients(rate, HIGH_CORNER);
    this.channels = [];
    this.filled = 0; // the samples of the block now being filled
  }

  /**
   * Feeds a piece: `channels` a list of channels of equal length. A piece with no channels is `length` samples of silence. A
   * channel first seen part-way starts from silence; a channel missing from a piece hears silence in it. Gives the blocks
   * this piece completed: `{whole, low, high, middle}`, each a Float64Array, possibly empty.
   */
  feed(channels, length = 0) {
    const n = channels.length ? channels[0].length : length;
    const count = Math.max(channels.length, this.channels.length, 1);
    while (this.channels.length < count) this.channels.push(freshChannel());
    const done = Math.floor((this.filled + n) / this.size);
    const per = BANDS.map(() => this.channels.map(() => new Float64Array(done)));
    const b = this.size;
    for (let c = 0; c < this.channels.length; c++) {
      const st = this.channels[c];
      const x = channels[c] ?? null;
      let filled = this.filled;
      let block = 0;
      for (let i = 0; i < n; i++) {
        const v = x ? x[i] : 0.0;
        st.whole += v * v;
        const lo = step(this.lowC, st.l, v);
        st.low += lo * lo;
        if (this.banded) {
          const hi = step(this.highC, st.h, v);
          st.high += hi * hi;
          const mid = step(this.middleSecond, st.n, step(this.middleFirst, st.m, v));
          st.middle += mid * mid;
        }
        filled += 1;
        if (filled === b) {
          per[0][c][block] = st.whole / b;
          per[1][c][block] = st.low / b;
          per[2][c][block] = st.high / b;
          per[3][c][block] = st.middle / b;
          st.whole = 0.0; st.low = 0.0; st.high = 0.0; st.middle = 0.0;
          filled = 0;
          block += 1;
        }
      }
    }
    this.filled = (this.filled + n) % b;
    const out = {};
    BANDS.forEach((band, i) => { out[band] = meanOverChannels(per[i]); });
    return out;
  }
}

/**
 * The room's measures for the page's own sounds in headphones (AU-21): for each 5 ms block (`blockLength`) of a sound fed in
 * pieces of any length, by channel, the whole energy, the energy of the guard's high band `E` (1250 Hz) and of its weight `W`
 * (500 Hz), and the largest sample size: `blockEnergies`, `bandEnergies` and the peaks of guard.js, worked out from the past
 * only, each filter's state carried from one piece to the next from silence. `E` and `W` are 0 where the tone step cannot run
 * (`toneStepRuns`). Only whole blocks are given; the samples of a block not yet whole wait for the next piece. `feed` gives
 * `{ count, channels, whole, E, W, peak }`, each a Float64Array of `count * channels`, block by block and channel by channel
 * within a block. `BlockEnergies` above, for the features, is left as it is.
 */
export class RoomBlocks {
  constructor(rate) {
    this.rate = rate;
    this.size = blockLength(rate);
    this.tone = toneStepRuns(rate);
    this.highC = highBandCoefficients(rate);
    this.weightC = weightCoefficients(rate);
    this.channels = [];
    this.filled = 0;
  }

  /** Feeds a piece: `channels` a list of channels of equal length, or none for `length` samples of silence (as `BlockEnergies`). */
  feed(channels, length = 0) {
    const n = channels.length ? channels[0].length : length;
    const count = Math.max(channels.length, this.channels.length, 1);
    while (this.channels.length < count) this.channels.push({ whole: 0.0, E: 0.0, W: 0.0, peak: 0.0, e: [0.0, 0.0, 0.0, 0.0], w: [0.0, 0.0, 0.0, 0.0] });
    const width = this.channels.length;
    const done = Math.floor((this.filled + n) / this.size);
    const out = { count: done, channels: width };
    for (const key of ['whole', 'E', 'W', 'peak']) out[key] = new Float64Array(done * width);
    const b = this.size;
    for (let c = 0; c < width; c++) {
      const st = this.channels[c];
      const x = channels[c] ?? null;
      let filled = this.filled;
      let block = 0;
      for (let i = 0; i < n; i++) {
        const v = x ? x[i] : 0.0;
        st.whole += v * v;
        if (Math.abs(v) > st.peak) st.peak = Math.abs(v);
        if (this.tone) {
          const e = step(this.highC, st.e, v);
          st.E += e * e;
          const w = step(this.weightC, st.w, v);
          st.W += w * w;
        }
        filled += 1;
        if (filled === b) {
          const at = block * width + c;
          out.whole[at] = st.whole / b;
          out.E[at] = st.E / b;
          out.W[at] = st.W / b;
          out.peak[at] = st.peak;
          st.whole = 0.0; st.E = 0.0; st.W = 0.0; st.peak = 0.0;
          filled = 0;
          block += 1;
        }
      }
    }
    this.filled = (this.filled + n) % b;
    return out;
  }
}

/** A fixed number of the latest values of a series, read by their index from the series' start. */
class Ring {
  constructor(size) {
    this.data = new Float64Array(size);
    this.size = size;
    this.count = 0;
  }

  push(v) {
    this.data[this.count % this.size] = v;
    this.count += 1;
  }

  /** The value at `k`, or 0 for one before the start (the caller keeps `k` within what is kept). */
  at(k) {
    return k < 0 ? 0.0 : this.data[k % this.size];
  }

  /** The kept values from `from` (clamped to the first kept) to the latest, oldest first. */
  since(from = 0) {
    const start = Math.max(from, this.count - this.size, 0);
    const out = new Float64Array(this.count - start);
    for (let k = start; k < this.count; k++) out[k - start] = this.data[k % this.size];
    return out;
  }
}

const decibels = (w) => 10.0 * Math.log10(w + FLOOR);

/** `round` as `slowSpan` takes it: to the nearest whole number, at least 1. */
const whole = (x) => Math.max(1, Math.floor(x + 0.5));

/**
 * `shaped` (features.js, FX-56) one sample at a time: fed a series sample by sample, it gives the same samples as `shaped`
 * over the same series. The floor, then the fall, then the lag. `value` is the latest, 0 before the first.
 */
export class Shaper {
  constructor(floor, fall, lag, step) {
    this.floor = floor;
    this.fall = fall;
    this.lag = lag;
    this.keep = fall > 0 ? Math.exp(-step / fall) : 0.0;
    this.back = lag / step;
    this.held = lag > 0 ? new Ring(Math.ceil(this.back) + 2) : null;
    this.count = 0;
    this.last = 0.0;
    this.first = 0.0;
    this.value = 0.0;
  }

  push(x) {
    let v = x;
    if (this.floor > 0) v = Math.max((v - this.floor) / (1.0 - this.floor), 0.0);
    if (this.fall > 0) {
      v = this.count === 0 ? v : Math.max(v, this.last * this.keep);
      this.last = v;
    }
    const k = this.count;
    this.count += 1;
    if (this.lag > 0) {
      this.held.push(v);
      if (k === 0) this.first = v;
      const at = k - this.back;
      if (at <= 0) v = this.first;
      else {
        const i = Math.floor(at);
        v = this.held.at(i) + (this.held.at(i + 1) - this.held.at(i)) * (at - i);
      }
    }
    this.value = v;
    return v;
  }
}

/**
 * The six features of a live sound, from the past only (AU-20), fed the block energies of `BlockEnergies` and giving a sample
 * `k` for every two blocks, from `k = 0`, with the names and the 0-to-1 range of the clip's features. `step` is the clip's.
 * `S` is the samples in a second and `W` those in 30 seconds. The rules are the clip's (`features.js`) but for these:
 *
 * - The window of sample `k` is the mean of blocks `2k - 8` to `2k + 1`, those before block 0 counting as 0: it ends with
 *   the sample's own second block.
 * - The percentiles are worked out at each sample with `k + 1` a multiple of `S`, over the windows of the last `W` samples up
 *   to and including `k`, and apply from that sample on. `onset`'s floor is the 10th percentile of the linear windows over the
 *   same samples, at least `FLOOR`.
 * - Before the first percentiles (samples 0 to `S - 2`) every feature is 0, and `onset`'s fall starts from 0 at `S - 1`.
 * - `level`, `low`, `high` and `middle` are smoothed over samples `k - 9` to `k`, those that exist.
 * - `slow` is the clip's rule over the live `level`, the zeros of the first second included.
 *
 * Only the last `W + S` samples of each window and each feature are kept, however long it runs.
 */
export class LiveHearing {
  constructor(rate) {
    this.rate = rate;
    this.step = (2 * blockLength(rate)) / rate;
    this.S = whole(LIVE_EVERY / this.step);
    this.W = whole(LIVE_SECONDS / this.step);
    this.banded = rate > 2 * HIGH_CORNER;
    this.keep = this.W + this.S;
    this.blocks = Object.fromEntries(BANDS.map((band) => [band, new Ring(SPAN)]));
    this.blockCount = 0;
    this.windows = Object.fromEntries(BANDS.map((band) => [band, new Ring(this.keep)]));
    this.scaled = Object.fromEntries(BANDS.map((band) => [band, new Ring(SMOOTH)]));
    this.features = Object.fromEntries(FEATURES.map((name) => [name, new Ring(this.keep)]));
    this.scales = null; // {whole, low, high, middle: {bottom, span}, floor}, from the first second on
    this.last = 0.0; // onset's fall
    this.slowTotal = 0.0;
    this.slowSpan = slowSpan(this.step);
    this.energy = 0.0; // the latest block's energy of the whole sound
    this.shapers = new Map();
  }

  /** The samples worked out so far. */
  get count() {
    return this.features.level.count;
  }

  /** Feeds block energies, `{whole, low, high, middle}` of equal length, in order. */
  push(energies) {
    const n = energies.whole.length;
    for (let i = 0; i < n; i++) {
      for (const band of BANDS) this.blocks[band].push(energies[band][i]);
      this.energy = energies.whole[i];
      this.blockCount += 1;
      if (this.blockCount % 2 === 0) this.sample(this.blockCount / 2 - 1);
    }
  }

  /** Works out sample `k`, whose second block has just come. */
  sample(k) {
    const first = 2 * k - 8;
    for (const band of BANDS) {
      let total = 0.0;
      for (let j = 0; j < SPAN; j++) total += this.blocks[band].at(first + j);
      this.windows[band].push(total / SPAN);
    }
    if ((k + 1) % this.S === 0) this.scales = this.scalesAt(k);
    const out = {};
    for (const band of BANDS) {
      const name = band === 'whole' ? 'level' : band;
      let set = 0.0;
      if (this.scales && (this.banded || band === 'whole' || band === 'low')) {
        const { bottom, span } = this.scales[band];
        set = Math.min(Math.max((decibels(this.windows[band].at(k)) - bottom) / span, 0.0), 1.0);
      }
      this.scaled[band].push(set);
      let total = 0.0;
      let present = 0;
      for (let j = Math.max(0, k - SMOOTH + 1); j <= k; j++) {
        total += this.scaled[band].at(j);
        present += 1;
      }
      out[name] = total / present;
    }
    out.onset = 0.0;
    if (this.scales) {
      const window = this.windows.whole;
      let total = 0.0;
      for (let j = SPAN / 2; j < SPAN / 2 + BEFORE; j++) total += window.at(k - j);
      const mean = total / BEFORE;
      const floor = this.scales.floor;
      const rise = Math.min(Math.max((10.0 * Math.log10((window.at(k) + floor) / (mean + floor))) / ONSET_DB, 0.0), 1.0);
      this.last = Math.max(rise, this.last - this.step / FALL);
      out.onset = this.last;
    }
    this.slowTotal += out.level;
    if (k >= this.slowSpan) this.slowTotal -= this.features.level.at(k - this.slowSpan);
    out.slow = this.slowTotal / Math.min(k + 1, this.slowSpan);
    for (const name of FEATURES) this.features[name].push(out[name]);
    for (const shaper of this.shapers.values()) shaper.shaper.push(out[shaper.feature]);
  }

  /** The percentiles of the windows of the last `W` samples up to and including `k`, and `onset`'s floor. */
  scalesAt(k) {
    const from = Math.max(0, k - this.W + 1);
    const scales = {};
    for (const band of BANDS) {
      const db = this.windows[band].since(from).map(decibels);
      const bottom = percentile(db, LOW_PERCENTILE);
      const top = percentile(db, HIGH_PERCENTILE);
      scales[band] = { bottom, span: Math.max(top - bottom, LEAST_RANGE) };
    }
    scales.floor = Math.max(percentile(this.windows.whole.since(from), LOW_PERCENTILE), FLOOR);
    return scales;
  }

  /** The kept samples of a feature, oldest first. */
  series(name) {
    return this.features[name].since(0);
  }

  /** The latest sample of each feature, every one 0 before the first. */
  latest() {
    const out = {};
    for (const name of FEATURES) out[name] = this.count ? this.features[name].at(this.count - 1) : 0.0;
    return out;
  }

  /**
   * What `heardAt` gives, live: the latest sample of each feature and, given the parsed `profile`, the latest of each entry
   * that shapes its feature (FX-56), under its key (`hearsKey`), for the `effects` and the `closed` list. A shaper made for a
   * profile chosen part-way is fed the kept history first, from its start, in order; one no longer asked for is dropped.
   */
  heard(profile = null) {
    const out = this.latest();
    if (!profile) return out;
    const wanted = new Map();
    for (const use of [...(profile.effects ?? []), ...(profile.closed?.effects ?? [])]) {
      for (const entries of Object.values(use.hears ?? {})) {
        for (const one of entries) if (one.shaping && !wanted.has(hearsKey(one))) wanted.set(hearsKey(one), one);
      }
    }
    for (const key of [...this.shapers.keys()]) if (!wanted.has(key)) this.shapers.delete(key);
    for (const [key, one] of wanted) {
      if (!this.shapers.has(key)) {
        const shaper = new Shaper(one.floor, one.fall, one.lag, this.step);
        for (const x of this.series(one.feature)) shaper.push(x);
        this.shapers.set(key, { feature: one.feature, shaper });
      }
      out[key] = this.shapers.get(key).shaper.value;
    }
    return out;
  }
}
