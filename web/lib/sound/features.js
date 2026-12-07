// What the picture hears (FX-35, FX-56): the six features of a clip's sound of sensorium/sound/features.py, each from 0 to 1,
// worked out in the same steps and the same order, so that they equal the Python's within 1e-9 (web/tests/hears.test.mjs).
// The sound worker works them out from the decoded samples and posts them; the draw reads them at the video's time.
// Every constant here is guessed, as in the Python. A profile's `hears` entry may shape the feature it follows (FX-56):
// `shaped`, and `heardAt` given the profile.

import { bandEnergies, blockEnergies, blockLength, chainEnergies, meanOverChannels } from './guard.js';

export const FEATURES = ['level', 'onset', 'low', 'high', 'middle', 'slow'];
export const LOW_CORNER = 300.0;
export const HIGH_CORNER = 2500.0;
// FX-56, guessed from the second model's reply 042, as in the Python: the middle band runs from MIDDLE_CORNER to
// HIGH_CORNER, and `slow` is the mean of `level` over SLOW_SECONDS.
export const MIDDLE_CORNER = 600.0;
export const SLOW_SECONDS = 10.0;
// Exported for the live hearing of the room (AU-20, `live.js`), which follows the same rules from the past only.
export const SPAN = 10;
export const BEFORE = 50;
export const SMOOTH = 10;
export const FLOOR = 1e-10;
export const LOW_PERCENTILE = 10.0;
export const HIGH_PERCENTILE = 99.0;
export const LEAST_RANGE = 3.0;
export const ONSET_DB = 6.0;
export const FALL = 0.3;

/** `low_coefficients`: a Butterworth low-pass of two poles at `corner`. */
export function lowCoefficients(rate, corner = LOW_CORNER) {
  const k = Math.tan(Math.PI * corner / rate);
  const n = 1.0 / (1.0 + Math.sqrt(2.0) * k + k * k);
  return [k * k * n, 2.0 * k * k * n, k * k * n, 2.0 * (k * k - 1.0) * n, (1.0 - Math.sqrt(2.0) * k + k * k) * n];
}

/** `high_coefficients`: a Butterworth high-pass of two poles at `corner`. */
export function highCoefficients(rate, corner = HIGH_CORNER) {
  const k = Math.tan(Math.PI * corner / rate);
  const n = 1.0 / (1.0 + Math.sqrt(2.0) * k + k * k);
  return [n, -2.0 * n, n, 2.0 * (k * k - 1.0) * n, (1.0 - Math.sqrt(2.0) * k + k * k) * n];
}

/** `_windows`: for each sample k, the mean of blocks 2k - 5 to 2k + 4, those outside counting as 0, added in order. */
function windows(energy) {
  const count = Math.ceil(energy.length / 2);
  const half = SPAN / 2;
  const total = new Float64Array(count);
  for (let j = 0; j < SPAN; j++) {
    for (let k = 0; k < count; k++) {
      const at = 2 * k + j - half;
      total[k] += at >= 0 && at < energy.length ? energy[at] : 0.0;
    }
  }
  for (let k = 0; k < count; k++) total[k] /= SPAN;
  return total;
}

/** `_percentile`: sorted, at `(n - 1) * q / 100`, the straight line between the two values either side. */
export function percentile(values, q) {
  const ordered = Float64Array.from(values).sort();
  const at = ((ordered.length - 1) * q) / 100.0;
  const lo = Math.floor(at);
  const hi = Math.min(lo + 1, ordered.length - 1);
  return ordered[lo] + (ordered[hi] - ordered[lo]) * (at - lo);
}

/** `_level`. */
function levelOf(window) {
  const count = window.length;
  const db = window.map((w) => 10.0 * Math.log10(w + FLOOR));
  const bottom = percentile(db, LOW_PERCENTILE);
  const top = percentile(db, HIGH_PERCENTILE);
  const span = Math.max(top - bottom, LEAST_RANGE);
  const set = db.map((d) => Math.min(Math.max((d - bottom) / span, 0.0), 1.0));
  const total = new Float64Array(count);
  const present = new Float64Array(count);
  const half = SMOOTH / 2;
  for (let j = -half; j < SMOOTH - half; j++) {
    const lo = Math.max(0, -j);
    const hi = Math.min(count, count - j);
    for (let k = lo; k < hi; k++) {
      total[k] += set[k + j];
      present[k] += 1.0;
    }
  }
  return total.map((t, k) => t / present[k]);
}

/** `_onset`. */
function onsetOf(window, step) {
  const count = window.length;
  const total = new Float64Array(count);
  const gap = SPAN / 2;
  for (let j = gap; j < gap + BEFORE; j++) {
    for (let k = j; k < count; k++) total[k] += window[k - j];
  }
  const floor = Math.max(percentile(window, LOW_PERCENTILE), FLOOR);
  const fall = step / FALL;
  const out = new Float64Array(count);
  let last = 0.0;
  for (let k = 0; k < count; k++) {
    const mean = total[k] / BEFORE;
    const rise = Math.min(Math.max((10.0 * Math.log10((window[k] + floor) / (mean + floor))) / ONSET_DB, 0.0), 1.0);
    last = Math.max(rise, last - fall);
    out[k] = last;
  }
  return out;
}

/** `slow_span`: the samples `slow` is the mean over, `SLOW_SECONDS / step` to the nearest whole number. */
export function slowSpan(step) {
  return Math.max(1, Math.floor(SLOW_SECONDS / step + 0.5));
}

/** `_slow`: for each sample, the mean of `level` over the `slowSpan` samples that end at it, a running sum in order. */
function slowOf(level, step) {
  const span = slowSpan(step);
  const out = new Float64Array(level.length);
  let total = 0.0;
  for (let k = 0; k < level.length; k++) {
    total += level[k];
    if (k >= span) total -= level[k - span];
    out[k] = total / Math.min(k + 1, span);
  }
  return out;
}

/** `hearing`: the features of a sound (a list of channels, each a Float64Array or Float32Array) at `rate`. */
export function hearing(sound, rate) {
  const step = (2 * blockLength(rate)) / rate;
  if (!sound.length || !sound[0].length) return { step, ...Object.fromEntries(FEATURES.map((name) => [name, null])) };
  const whole = windows(meanOverChannels(blockEnergies(sound, rate)));
  const low = windows(meanOverChannels(bandEnergies(sound, rate, lowCoefficients(rate))));
  const banded = rate > 2 * HIGH_CORNER;
  const high = banded ? levelOf(windows(meanOverChannels(bandEnergies(sound, rate, highCoefficients(rate))))) : new Float64Array(whole.length);
  const middle = banded
    ? levelOf(windows(meanOverChannels(chainEnergies(sound, rate, highCoefficients(rate, MIDDLE_CORNER), lowCoefficients(rate, HIGH_CORNER)))))
    : new Float64Array(whole.length);
  const level = levelOf(whole);
  return { step, level, onset: onsetOf(whole, step), low: levelOf(low), high, middle, slow: slowOf(level, step) };
}

/** `key_of`: the key a shaped series is read under, such as `onset|0|1|0.3`. */
export function keyOf(feature, floor, fall, lag) {
  return [feature, floor, fall, lag].map(String).join('|');
}

/**
 * `shaped` of the Python (FX-56): a feature shaped as a `hears` entry asks, a new series of the same length; the floor, then
 * the fall, then the lag, 0 being none of each. Worked out from what came before only, in the Python's steps and order.
 */
export function shaped(series, floor, fall, lag, step) {
  const count = series ? series.length : 0;
  let out = Float64Array.from(series ?? []);
  if (!count) return out;
  if (floor > 0) out = out.map((x) => Math.max((x - floor) / (1.0 - floor), 0.0));
  if (fall > 0) {
    const keep = Math.exp(-step / fall);
    let last = out[0];
    for (let k = 1; k < count; k++) {
      last = Math.max(out[k], last * keep);
      out[k] = last;
    }
  }
  if (lag > 0) {
    const back = lag / step;
    const late = new Float64Array(count);
    for (let k = 0; k < count; k++) {
      const x = k - back;
      if (x <= 0) late[k] = out[0];
      else {
        const i = Math.floor(x);
        late[k] = out[i] + (out[i + 1] - out[i]) * (x - i);
      }
    }
    out = late;
  }
  return out;
}

/** The entry's key in `heardAt`'s result (`Hears.key`): its feature's name, or for an entry that shapes it, `keyOf`. */
export function hearsKey(one) {
  return one.shaping ? keyOf(one.feature, one.floor, one.fall, one.lag) : one.feature;
}

// The shaped series of each features object, by key (FX-56): worked out once and kept. A new sound is a new object.
const shapes = new WeakMap();

function shapeOf(features, one) {
  const key = hearsKey(one);
  let kept = shapes.get(features);
  if (!kept) {
    kept = new Map();
    shapes.set(features, kept);
  }
  if (!kept.has(key)) kept.set(key, shaped(features[one.feature], one.floor, one.fall, one.lag, features.step));
  return kept.get(key);
}

/** The straight line between the two samples either side of `seconds`, held at the first and the last; 0 for none. */
function between(v, seconds, step) {
  if (!v || !v.length) return 0.0;
  const x = Math.min(Math.max(seconds / step, 0.0), v.length - 1.0);
  const i = Math.floor(x);
  return i >= v.length - 1 ? v[v.length - 1] : v[i] + (v[i + 1] - v[i]) * (x - i);
}

/**
 * `Hearing.at`: each feature at `seconds`, the straight line between the two samples either side, held at the first and
 * the last. `features` null (no sound, a still, or not worked out yet) is every feature at 0. Given the parsed `profile`,
 * also each shaped series (FX-56) at `seconds`, under its key, for every entry of the profile's `effects` and of its
 * `closed` list that shapes its feature.
 */
export function heardAt(features, seconds, profile = null) {
  const out = {};
  for (const name of FEATURES) out[name] = features ? between(features[name], seconds, features.step) : 0.0;
  if (profile) {
    for (const use of [...(profile.effects ?? []), ...(profile.closed?.effects ?? [])]) {
      for (const entries of Object.values(use.hears ?? {})) {
        for (const one of entries) {
          if (!one.shaping) continue;
          const key = hearsKey(one);
          if (key in out) continue;
          out[key] = features ? between(shapeOf(features, one), seconds, features.step) : 0.0;
        }
      }
    }
  }
  return out;
}
