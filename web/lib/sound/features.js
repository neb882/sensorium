// What the picture hears (FX-35): the four features of a clip's sound of sensorium/sound/features.py, each from 0 to 1,
// worked out in the same steps and the same order, so that they equal the Python's within 1e-9 (web/tests/hears.test.mjs).
// The sound worker works them out from the decoded samples and posts them; the draw reads them at the video's time.
// Every constant here is guessed, as in the Python.

import { bandEnergies, blockEnergies, blockLength, meanOverChannels } from './guard.js';

export const FEATURES = ['level', 'onset', 'low', 'high'];
export const LOW_CORNER = 300.0;
export const HIGH_CORNER = 2500.0;
const SPAN = 10;
const BEFORE = 50;
const SMOOTH = 10;
const FLOOR = 1e-10;
const LOW_PERCENTILE = 10.0;
const HIGH_PERCENTILE = 99.0;
const LEAST_RANGE = 3.0;
const ONSET_DB = 6.0;
const FALL = 0.3;

/** `low_coefficients`: a Butterworth low-pass of two poles at `LOW_CORNER`. */
export function lowCoefficients(rate) {
  const k = Math.tan(Math.PI * LOW_CORNER / rate);
  const n = 1.0 / (1.0 + Math.sqrt(2.0) * k + k * k);
  return [k * k * n, 2.0 * k * k * n, k * k * n, 2.0 * (k * k - 1.0) * n, (1.0 - Math.sqrt(2.0) * k + k * k) * n];
}

/** `high_coefficients`: a Butterworth high-pass of two poles at `HIGH_CORNER`. */
export function highCoefficients(rate) {
  const k = Math.tan(Math.PI * HIGH_CORNER / rate);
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
function percentile(values, q) {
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

/** `hearing`: the features of a sound (a list of channels, each a Float64Array or Float32Array) at `rate`. */
export function hearing(sound, rate) {
  const step = (2 * blockLength(rate)) / rate;
  if (!sound.length || !sound[0].length) return { step, level: null, onset: null, low: null, high: null };
  const whole = windows(meanOverChannels(blockEnergies(sound, rate)));
  const low = windows(meanOverChannels(bandEnergies(sound, rate, lowCoefficients(rate))));
  const high = rate > 2 * HIGH_CORNER ? levelOf(windows(meanOverChannels(bandEnergies(sound, rate, highCoefficients(rate))))) : new Float64Array(whole.length);
  return { step, level: levelOf(whole), onset: onsetOf(whole, step), low: levelOf(low), high };
}

/**
 * `Hearing.at`: each feature at `seconds`, the straight line between the two samples either side, held at the first and
 * the last. `features` null (no sound, a still, or not worked out yet) is every feature at 0.
 */
export function heardAt(features, seconds) {
  const out = {};
  for (const name of FEATURES) {
    const v = features?.[name];
    if (!v || !v.length) {
      out[name] = 0.0;
      continue;
    }
    const x = Math.min(Math.max(seconds / features.step, 0.0), v.length - 1.0);
    const i = Math.floor(x);
    out[name] = i >= v.length - 1 ? v[v.length - 1] : v[i] + (v[i + 1] - v[i]) * (x - i);
  }
  return out;
}
