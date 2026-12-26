// A profile's `sound` list over the sound of a clip, under the loudness guard: `render_sound` of
// sensorium/sound/render.py, in 64-bit numbers. Nothing here reads or plays sound, and no Web Audio node is used, so that
// it runs in node for the tests and in a worker in the page.
//
// A sound is an array of channels, each a Float64Array of the same length, full scale at 1.0 (`guard.js`). Sample `n` is
// at `n / rate` seconds.
//
// A sound effect needs each parameter at every sample. The values are worked out at control points 0.01 seconds apart
// and run in straight lines between them, as the Python's are, so that waves and the rise move the sound as they move
// the picture and a steady parameter holds one value.

import { courseDark, courseHeard, courseInfo, valuesOf } from '../profile.js';
import { WHOS, placeAt } from '../../effects/geometry.js';
import { caps, checkSound, guard } from './guard.js';
import * as suppression from './auditory-suppression.js';
import * as distortion from './auditory-distortion.js';
import * as hallucination from './auditory-hallucination.js';
import * as tinnitus from './tinnitus.js';
import * as knocks from './knocks.js';
import * as heartbeat from './heartbeat.js';
import * as misinterpretation from './auditory-misinterpretation.js';
import * as enhancement from './auditory-enhancement.js';
import * as orbit from './orbit.js';
import * as pulse from './pulse.js';
import * as noiseBand from './static.js';
import { versionSeed } from '../seed.js';
import { swellFactor } from '../settle.js';
import { ALLOWANCE, Schedule, closedness, firstStart, floorGap, smooth } from '../../effects/blinks.js';
import { widened } from './compose.js';

// Most channels changed: the command line changes the sound of one or two channels and refuses more.
export const MOST_CHANNELS = 2;

// The four readings that the voices' phrases are cut from, as the sound worker holds them (`useRecordings`), or null: every
// phrase is then left out.
let readings = null;

/** Keeps the readings (a list of four Float64Array at 24000 a second, or null) for every `renderSound` that is given none. */
export function useRecordings(list) {
  readings = list;
}

/** The sound effects the page has, by name. */
export const MODULES = new Map([suppression, distortion, hallucination, tinnitus, knocks, heartbeat, misinterpretation, enhancement, orbit, pulse, noiseBand].map((module) => [module.name, module]));

/** `control_times`: point `k` is at `k / 100` seconds, and there are `ceil(seconds * 100) + 1` points. */
export function controlTimes(seconds) {
  const count = Math.ceil(seconds * 100) + 1;
  const times = new Float64Array(count);
  for (let k = 0; k < count; k++) times[k] = k / 100.0;
  return times;
}

/** AU-23: a place of `geometry`'s (as `placesOf` gives it) by the name a `places` factor is given under: its WHOS, spaces made `-`. */
export function placeName(place) {
  return WHOS[place.who].replace(/ /g, '-');
}

/**
 * AU-23: where the picture's places at the top are at each control time: for each of `times`, `{ at, q }` or null. `at` is
 * `placeAt` of the profile's first `geometry` that gives a place there, and `q` that `geometry`'s own `places`, 0 to 1. Its
 * values are read at the picture's intensity (`courseDark`, as `viewClosed` reads it), with `pictureFixed[index]` as its
 * sliders set by hand and nothing heard: for `placeAt` with its steady parameters held at the intensity set, as the picture
 * holds them, and for `q` with them held at the picture's intensity at that time, so that `q` follows the slider over a
 * come-up and a come-down, and its `info` is `{ seconds, ...courseInfo }`, as the
 * page's frames have it. Its seed is `geometrySeed` where given, else the page Session's, `versionSeed(version, index,
 * 'geometry')`. Null where no `geometry` gives a place (its `places` or its `visits` is 0).
 */
export function placesAt(effects, intensity, times, { rise = 0, fall = 0, length = 0, comedown = null, comeup = null, pictureFixed = [], version = 0, geometrySeed = null } = {}) {
  const geometries = [];
  (effects ?? []).forEach((use, index) => {
    if (use.effect.name === 'geometry') geometries.push({ use, index, seed: geometrySeed ?? versionSeed(version, index, 'geometry') });
  });
  const out = new Array(times.length).fill(null);
  if (!geometries.length) return out;
  const span = { rise, fall, length };
  for (let k = 0; k < times.length; k++) {
    const t = times[k];
    const now = courseDark(intensity, t, span, comedown, comeup).intensity;
    const info = { seconds: t, ...courseInfo(span, t) };
    for (const { use, index, seed } of geometries) {
      // The schedule is the picture's own, its steady `places` and `visits` held at the intensity set.
      const at = placeAt(valuesOf(use, now, pictureFixed[index] ?? {}, t, intensity), info, seed);
      if (at) {
        // `q` is read at the picture's intensity at this time, so that a come-up or a come-down eases it with the slider.
        const q = valuesOf(use, now, pictureFixed[index] ?? {}, t, now).places ?? 0;
        out[k] = { at, q: Math.min(1, Math.max(0, q)) };
        break;
      }
    }
  }
  return out;
}

/**
 * AU-23: a parameter's factor from its `places` (a factor for each place or change it names, 1 for the rest) at one control
 * time of `placesAt` (null: 1). With no change under way it is the place's factor `p`. Over a flare or a fall to black `p` is
 * that of `placeAt`'s place (it switches half way) and the weight `w` its cover; over a dissolve `p` runs from the place
 * before to the place after by its mix, and `w` is `4 * mix * (1 - mix)`. The factor is `max(0, p + (c - 1) * w)`, `c` the
 * change's, eased in by the `geometry`'s own `places`, `q`: `1 + (factor - 1) * q`.
 */
export function placeFactor(places, point) {
  if (!point) return 1;
  const f = (name) => places[name] ?? 1;
  const { at, q } = point;
  let p;
  let w;
  let c = 1;
  // FX-111: a flare and a fall to black mix their places in the picture too. Here they keep the rush and the drop of their cover.
  if (at.kind === 'dissolve' && at.mix > 0 && at.mix < 1) {
    // As the picture takes them (geometry.js): `place` is the place before until the middle, then the place after.
    const [from, to] = at.mix < 0.5 ? [at.place, at.other] : [at.other, at.place];
    p = f(placeName(from)) * (1 - at.mix) + f(placeName(to)) * at.mix;
    w = 4 * at.mix * (1 - at.mix);
    c = f('dissolve');
  } else {
    p = f(placeName(at.place));
    w = at.cover;
    if (at.kind) c = f(at.kind);
  }
  const factor = Math.max(0, p + (c - 1) * w);
  return 1 + (factor - 1) * q;
}

/**
 * AU-23: the camera's factor, which has no place schedule: the `wheel`'s factor (1 where `places` names none) at all times,
 * eased in by `q`, the profile's first `geometry`'s own `places` at the intensity `now` where its `visits` is above 0 (else 0).
 */
export function wheelFactor(places, effects, now, seconds = 0) {
  for (const use of effects ?? []) {
    if (use.effect.name !== 'geometry') continue;
    const values = valuesOf(use, now, {}, seconds, now);
    if (!((values.places ?? 0) > 0 && (values.visits ?? 0) > 0)) continue;
    const q = Math.min(1, values.places);
    return 1 + ((places.wheel ?? 1) - 1) * q;
  }
  return 1;
}

/** AU-23: an entry's values at one time with each parameter's `places` factor applied, held to the parameter's range. */
export function withPlaces(use, got, factorOf) {
  if (!use.places) return got;
  for (const param of use.effect.params) {
    const places = use.places[param.name];
    if (!places) continue;
    const factor = factorOf(places);
    if (factor === 1) continue;
    got[param.name] = Math.min(Math.max(got[param.name] * factor, param.low), param.high);
  }
  return got;
}

/**
 * `_at_points`: one entry's values at each control point, as {parameter: Float64Array}. `now` is the intensity the
 * rise and the fall (`course` of profile.js, WB-38; the fall counted back from `length` seconds) give at that time, or, for a
 * profile that comes down by way of black (`comedown`, WB-40), `courseHeard`, as the Python's `course_heard`. `fixed` maps a parameter to a value held at every time (a slider set by hand).
 * With a profile's `settle` (FX-51) that intensity is multiplied by its swell at `t` (`swellFactor` of lib/settle.js, with the
 * `version`'s phases); the Python has no such key.
 */
export function atPoints(use, intensity, times, rise = 0, fixed = {}, fall = 0, length = 0, comedown = null, comeup = null, settle = null, version = 0, places = null) {
  const out = {};
  for (const param of use.effect.params) out[param.name] = new Float64Array(times.length);
  for (let k = 0; k < times.length; k++) {
    const t = times[k];
    // A profile's `settle` (FX-51): the sound takes its swell, the picture's at the same time, and not the rest, which follows a
    // view the sound is drawn ahead of. Without it the factor is 1.
    const now = courseHeard(intensity, t, { rise, fall, length }, comedown, comeup) * swellFactor(settle, t, version);
    const got = valuesOf(use, now, fixed, t, intensity);
    // AU-23: a parameter with `places` follows the picture's places at the top (`placesAt`, given only where one has them).
    if (places) withPlaces(use, got, (factors) => placeFactor(factors, places[k]));
    for (const param of use.effect.params) out[param.name][k] = got[param.name];
  }
  return out;
}

/** `Effect.off` over values at points or samples: every strength parameter is at its default everywhere. */
function isOffAt(effect, values) {
  return effect.params.every((p) => !p.strength || values[p.name].every((v) => v === p.default));
}

/**
 * `numpy.interp(at, times, points)` at the samples `start` to `stop` of a clip at `rate`, with `at = n / rate` and the
 * control points `k / 100` seconds apart: the first value before the first point, the last after the last, a straight
 * line between, and a point's own value where a sample falls on it.
 */
function interpolateSamples(points, times, start, stop, rate) {
  const out = new Float64Array(stop - start);
  const last = times.length - 1;
  // A stretch between two points at a time (AU-28): its line is the same for every sample in it, and a level one is filled at once.
  for (let n = start; n < stop;) {
    const x = n / rate;
    if (x < times[0]) {
      out[n++ - start] = points[0];
      continue;
    }
    let j = Math.min(last, Math.floor(x * 100));
    while (j < last && times[j + 1] <= x) j += 1;
    while (j > 0 && times[j] > x) j -= 1;
    const here = points[j];
    let ends = j;
    while (ends < last && points[ends + 1] === here) ends += 1;
    if (ends === last) return out.fill(here, n - start);
    if (ends > j) {
      // Level from here to the point `ends`: up to the last sample before it.
      const to = Math.max(n + 1, Math.min(stop, Math.floor(times[ends] * rate)));
      out.fill(here, n - start, to - start);
      n = to;
      continue;
    }
    const from = times[j];
    const until = times[j + 1];
    const slope = (points[j + 1] - here) / (until - from);
    for (let at = x; at < until; at = n / rate) {
      out[n - start] = at === from ? here : slope * (at - from) + here;
      n += 1;
      if (n === stop) break;
    }
  }
  return out;
}

/**
 * `view_closed` of sensorium/effects/blinks.py (order AU-13): how closed the picture's blinks hold the view at each sample
 * of a clip of `size` samples at `rate`, from 0 (open) to 1 (black), as a Float64Array, or null when the profile has no
 * `blinks` effect. It is the closedness of the profile's first `blinks` effect times its `closed`. The closedness is the
 * picture's own at every sample: the same starts (`Schedule` of effects/blinks.js) from `seed`, the seed the page gave
 * the picture's blinks (`versionSeed` of its place, unless given). `closed` follows the rise and its waves, worked out at
 * points 0.01 seconds apart and run in straight lines between, as the Python's is. `fixed` maps a parameter of the
 * picture's blinks to a value held at every time (its sliders set by hand).
 */
export function viewClosed(effects, intensity, size, rate, options = {}) {
  const blinks = blinksOf(effects, intensity, size, rate, options);
  if (!blinks) return null;
  const { starts, close, shut } = blinks;
  const out = blinks.closed(0, size);
  let j = 0;
  for (let n = 0; n < size; n++) {
    const t = n / rate;
    while (j + 1 < starts.length && starts[j + 1] <= t + ALLOWANCE) j += 1;
    out[n] *= closedness(t - starts[j], close, shut);
  }
  return out;
}

/**
 * The picture's blinks over a clip, as `viewClosed` and `blinkSpans` read them, or null with none: `{ starts, close, shut,
 * closed }`, `starts` the seconds each begins (the last is past the clip) and `closed(first, last)` its `closed` at those samples. A blink that
 * begins before `held` seconds has a `closed` of 0: the page passes it by in the first seconds after a press (`heldOpen` of app.js).
 */
function blinksOf(effects, intensity, size, rate, { seed = null, rise = 0, fall = 0, fixed = {}, comedown = null, comeup = null, version = 0, held = 0 } = {}) {
  const place = (effects ?? []).findIndex((use) => use.effect.name === 'blinks');
  if (place < 0) return null;
  const use = effects[place];
  const steady = valuesOf(use, intensity, fixed, 0, intensity);
  const { close, shut } = steady;
  const least = floorGap(close, shut);
  const schedule = new Schedule(seed ?? versionSeed(version, place, 'blinks'));
  const lastSeconds = size ? (size - 1) / rate : 0;
  schedule.event(lastSeconds, steady.every, steady.uneven, least, firstStart(close, shut, steady.first));
  const starts = schedule.starts;
  const count = Math.ceil(lastSeconds * 100) + 1;
  const times = new Float64Array(count);
  const closed = new Float64Array(count);
  let j = 0;
  for (let k = 0; k < count; k++) {
    const t = k / 100.0;
    times[k] = t;
    const now = courseDark(intensity, t, { rise, fall, length: size / rate }, comedown, comeup).intensity; // the picture's (WB-40)
    closed[k] = valuesOf(use, now, fixed, t, intensity).closed;
    // FX-100: a blink that began before `held` is passed by, eyes open; with a `held` of 0 none is, the one a clip opens in included.
    while (j + 1 < starts.length && starts[j + 1] <= t + ALLOWANCE) j += 1;
    if (held > 0 && starts[j] < held) closed[k] = 0;
  }
  return { starts, close, shut, closed: (first, last) => interpolateSamples(closed, times, first, last, rate) };
}

// The seconds before a blink from which its closed sound is worked, so that a room and an echo have filled (AU-28). Guessed.
const BEFORE_BLINK = 0.5;

// What the closed list is worked on has nothing under this, in Hz (AU-29). [Its rooms and combs lift what lies lower, which nobody
// hears, by up to 39 dB, and the guard then turns the rest down.] Guessed; 45 gave the same figures.
const LOWEST_CLOSED = 30;

/**
 * AU-29: `sound` with what lies under `LOWEST_CLOSED` taken off, as new channels: a Butterworth high-pass of four poles, two
 * sections one after the other. Each starts as if its first sample had stood there for ever, so that the start makes no thump.
 */
function lowCut(sound, rate) {
  const w = (2 * Math.PI * LOWEST_CLOSED) / rate;
  const cos = Math.cos(w);
  return sound.map((x) => [0.5412, 1.3066].reduce((heard, q) => {
    const alpha = Math.sin(w) / (2 * q);
    const b = (1 + cos) / 2 / (1 + alpha);
    const a1 = (-2 * cos) / (1 + alpha);
    const a2 = (1 - alpha) / (1 + alpha);
    const out = new Float64Array(heard.length);
    let [x1, x2, y1, y2] = [heard[0], heard[0], 0, 0];
    for (let n = 0; n < heard.length; n++) {
      const y = b * (heard[n] - 2 * x1 + x2) - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = heard[n];
      y2 = y1;
      y1 = y;
      out[n] = y;
    }
    return out;
  }, x));
}

/**
 * AU-28: where the closed sound is heard for the picture's blinks, and how much of it: a list of `{ first, last, weight }`, the
 * samples from `BEFORE_BLINK` seconds before a blink to its end or the end of its linger, and the weight at each. The weight
 * is the closed picture's own (docs/PROFILES.md, "Closed eyes"): `closed * s(e / arrive)` while the eyes are shut, `e` the
 * seconds since they were, and as they open the larger of the lids' closedness and the linger, times what it was. Two
 * blinks whose stretches meet make one, with the larger weight of the two. A blink with no weight anywhere is left out.
 */
export function blinkSpans(profile, intensity, size, rate, options) {
  const blinks = blinksOf(profile.effects, intensity, size, rate, options);
  if (!blinks) return [];
  const { starts, close, shut } = blinks;
  const { arrive, linger } = profile.closed;
  const arrived = (e) => (arrive > 0 ? smooth(e / arrive) : 1);
  const weightOf = (since) => {
    if (since < close) return 0;
    if (since <= close + shut) return arrived(since - close);
    const a = since - close - shut;
    return arrived(shut) * Math.max(1 - smooth(a / close), linger > 0 ? 1 - smooth(a / linger) : 0);
  };
  const spans = [];
  for (const start of starts) {
    const first = Math.max(0, Math.floor((start - BEFORE_BLINK) * rate));
    const last = Math.min(size, Math.ceil((start + close + shut + Math.max(close, linger)) * rate));
    if (last <= first) continue;
    const before = spans.at(-1);
    if (before && first < before.last) {
      before.last = Math.max(before.last, last);
      before.starts.push(start);
    } else spans.push({ first, last, starts: [start] });
  }
  return spans.map((span) => {
    const weight = blinks.closed(span.first, span.last);
    for (let i = 0; i < weight.length; i++) {
      const t = (span.first + i) / rate;
      weight[i] *= span.starts.reduce((most, start) => Math.max(most, weightOf(t - start)), 0);
    }
    return { first: span.first, last: span.last, weight };
  }).filter(({ weight }) => weight.some((w) => w > 0));
}

/** An entry's values at every sample, made a piece at a time: `chunk(start, stop)` is {parameter: Float64Array}. */
export class SampleValues {
  constructor(use, atPointsValues, times, rate, size) {
    this.use = use;
    this.points = atPointsValues;
    this.times = times;
    this.rate = rate;
    this.size = size;
  }

  chunk(start, stop) {
    const out = {};
    for (const [key, points] of Object.entries(this.points)) out[key] = interpolateSamples(points, this.times, start, stop, this.rate);
    return out;
  }

  /** One parameter's values at the samples `start` to `stop`. */
  one(name, start, stop) {
    return interpolateSamples(this.points[name], this.times, start, stop, this.rate);
  }

  /** One parameter's value at sample `n`. */
  at(name, n) {
    return interpolateSamples(this.points[name], this.times, n, n + 1, this.rate)[0];
  }

  /** True if every strength parameter is at its default at every sample (`Effect.off` of the Python's `apply`). */
  off(step = 65536) {
    const strengths = this.use.effect.params.filter((p) => p.strength);
    for (let start = 0; start < this.size; start += step) {
      const stop = Math.min(start + step, this.size);
      for (const p of strengths) {
        const values = this.one(p.name, start, stop);
        if (!values.every((v) => v === p.default)) return false;
      }
    }
    return true;
  }
}

/** An entry's values over a stretch of a clip from the sample `first` on, read at the clip's own seconds (AU-28). */
class SpanValues extends SampleValues {
  constructor(use, points, times, rate, size, first) {
    super(use, points, times, rate, size);
    this.first = first;
  }

  chunk(start, stop) {
    return super.chunk(start + this.first, stop + this.first);
  }

  one(name, start, stop) {
    return super.one(name, start + this.first, stop + this.first);
  }

  at(name, n) {
    return super.at(name, n + this.first);
  }
}

/**
 * An entry's values open-ended (AU-21), for a stream that has no length: `one(name, start, stop)` and `at(name, n)` as
 * `SampleValues` gives them, from control points 0.01 seconds apart run in straight lines between, with no last point.
 * `pointAt(k)` gives every parameter's value at point `k` ({parameter: number}); a point is worked out when a sample first
 * needs it, the next one ahead of the samples between, and kept. Over the samples of a clip, with the clip's points, the
 * values are `SampleValues`'s. `forget(n)` drops the points no sample from `n` on needs, and `redo(n)` the points after
 * sample `n`, which are worked out again from `pointAt` when next needed (the settings changed).
 */
export class StreamValues {
  constructor(pointAt, rate) {
    this.pointAt = pointAt;
    this.rate = rate;
    this.points = new Map();
  }

  point(k) {
    let got = this.points.get(k);
    if (!got) {
      got = this.pointAt(k);
      this.points.set(k, got);
    }
    return got;
  }

  /** A parameter's value at sample `n`, as `interpolateSamples` reads the points `k / 100` seconds apart. */
  value(name, n) {
    const x = n / this.rate;
    let j = Math.floor(x * 100);
    while ((j + 1) / 100.0 <= x) j += 1;
    while (j > 0 && j / 100.0 > x) j -= 1;
    const here = this.point(j)[name];
    if (x === j / 100.0) return here;
    const there = this.point(j + 1)[name];
    return ((there - here) / ((j + 1) / 100.0 - j / 100.0)) * (x - j / 100.0) + here;
  }

  one(name, start, stop) {
    const out = new Float64Array(stop - start);
    for (let n = start; n < stop; n++) out[n - start] = this.value(name, n);
    return out;
  }

  at(name, n) {
    return this.value(name, n);
  }

  forget(n) {
    const keep = Math.floor((n / this.rate) * 100) - 1;
    for (const k of this.points.keys()) if (k < keep) this.points.delete(k);
  }

  redo(n) {
    const after = (n / this.rate) * 100;
    for (const k of this.points.keys()) if (k > after) this.points.delete(k);
  }
}

function checkArguments(sound, rate, intensity, rise, fall = 0) {
  if (!(typeof intensity === 'number' && intensity >= 0 && intensity <= 1)) throw new Error(`intensity runs from 0 to 1, not ${intensity}`);
  if (!(typeof rise === 'number' && rise >= 0 && rise < Infinity)) throw new Error(`rise is a number of seconds from 0 up, not ${rise}`);
  if (!(typeof fall === 'number' && fall >= 0 && fall < Infinity)) throw new Error(`fall is a number of seconds from 0 up, not ${fall}`);
  if (!(Number.isInteger(rate) && rate >= 1)) throw new Error(`the sample rate is a whole number of hertz from 1 up, not ${rate}`);
  checkSound(sound);
}

/**
 * `changes_sound`: false when the profile has no `sound` entries, or when every one of them is off at every control
 * point of a clip this many seconds long. It needs no samples. `fixed` is one object for each entry, as in
 * `renderSound`.
 */
export function changesSound(profile, intensity, seconds, { rise = 0, fall = 0, fixed = [], settle = profile.settle ?? null, version = 0 } = {}) {
  const times = controlTimes(seconds);
  return (profile.sound ?? []).some((use, i) => !isOffAt(use.effect, atPoints(use, intensity, times, rise, fixed[i] ?? {}, fall, seconds, profile.comedown ?? null, profile.comeup ?? null, settle, version)));
}

/**
 * The sound with the profile's `sound` list applied, and held to the loudness guard: `render_sound` of the Python.
 *
 * `sound` is a whole clip: a list of channels, each a Float64Array of the same length. `intensity` runs from 0 (the input
 * unchanged) to 1. With `rise` above 0 the intensity climbs from 0 as the Python's does, and with `fall` above 0 it comes
 * down to 0 over the sound's last `fall` seconds as the Python's does (WB-38). `fixed` is one object for each
 * entry of the profile's `sound` list, mapping a parameter to a value held at every time (the page's sliders set by
 * hand); the Python has no such thing, and with none given the result is the Python's.
 *
 * Returns `{ samples, changed, notFinite, cap, channelCap, ceiling, toneCap, heldCap, levelGain, peakGain, toneGain }`.
 * When `changesSound` is false, `samples` is the array it was given, the same object, `changed` is false and the guard is
 * not run: its caps are still worked out and its gains are 1. Otherwise the caps are worked out from `sound` before the
 * first effect runs, the effects run in the order listed, each on the result of the one before, and the last result goes
 * through the guard, always. No argument switches the guard off. Every effect is handed those caps (`caps` in its
 * context, as the Python's `SoundContext.caps`), so that one that adds sound can stay under them by itself (`tinnitus`),
 * and the input (`source` in its context, as the Python's `SoundContext.source`, AU-07b), so that one that sets its level
 * by the scene reads the scene before the profile's effects changed it (`tinnitus`). No effect writes into it.
 *
 * An effect that draws random numbers (the voices, tinnitus, the misheard phrases) is given one whole number, its seed: `seeds[i]` for entry `i` where it
 * is given, and otherwise `defaultSeed(i, name)` of lib/seed.js, as the page seeds its picture effects. The Python draws
 * that number from a stream set by its render seed, the entry's place and its name (`render_sound`); with the Python's
 * number in `seeds` the samples are the Python's. `seed`, the render seed, is not used by the page.
 *
 * `profile.effects`, the picture's list, is read for its `blinks` effect: every effect is handed how closed the picture's
 * blinks hold the view at each sample (`view` in its context, as the Python's `SoundContext.view`, AU-13), or null where
 * the profile has none. `blinksSeed` is the seed the page gave the picture's blinks (`defaultSeed` of its place where none
 * is given, as the page's picture does), and `pictureFixed` one object for each picture effect, its sliders set by hand.
 *
 * `recordings` is the four LibriVox readings the voices cut every phrase from (AU-12), each a Float64Array at 24000 a
 * second in the order of `RECORDINGS` in auditory-hallucination.js; with none (the default is what `useRecordings` was given,
 * or null) every phrase is left out. No voice is made in code (AU-18). `auditory-misinterpretation` takes
 * its speech from the same readings (AU-14).
 *
 * `orbit` (AU-17) turns a sound of one channel into two, as the Python's does: `samples` then has two channels where `sound`
 * had one, and the caps are still the one channel's.
 *
 * A parameter's `places` (AU-23) multiplies its value by a factor for the place the picture's `geometry` shows at the top
 * and adds a part over each change (`placeFactor`), read from that `geometry`'s schedule at the control times (`placesAt`).
 * `geometrySeed` is the seed the page gave that `geometry` (`versionSeed(version, index, 'geometry')` where none is given,
 * as a page Session gives it). The Python has no such schedule and ignores the key.
 *
 * `settle` (FX-51, the profile's own unless given) gives the sound the swell of the picture: the course's intensity at each
 * control point is multiplied by `swellFactor` of lib/settle.js, with the `version`'s phases. The guard is after it, as always.
 * The Python ignores the key, so a profile with a `settle` whose `swell` is above 0 sounds otherwise there.
 *
 * `profile.closed.sound` (AU-28) is what the closed eyes sound like: a list worked on what the `sound` list gives, before the
 * guard and with nothing under 30 Hz (`lowCut`, AU-29), and mixed with it by the weight of the closed picture in the picture's
 * own blinks (`blinkSpans`). Only those stretches are worked, and outside them the open sound is not cut. The guard then holds the whole, once. An entry's seed is `versionSeed(version, i, 'closed ' + name)`.
 * With no such list, with every entry of it off, or with no blink that shuts the view, no sample is touched. The Python
 * ignores the key.
 */
export function renderSound(sound, rate, profile, intensity, options = {}) {
  const steps = renderSteps(sound, rate, profile, intensity, options);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/**
 * `renderSound` one entry of the list at a time (AU-24), for a caller that lets something else run between two of them (the
 * sound worker, `worker.js`): a generator that gives the number of entries worked through after each one that is not off, and
 * returns what `renderSound` returns. The guard is worked after the last of them, inside the last step: what a caller
 * that stops early holds is nothing, never a sound that has not been through the guard. For a profile with a `closed.sound`
 * the result also has `open`, what the `sound` list gave before the closed sound and the guard: `closedSteps` starts from it,
 * and it is not to be played.
 */
export function* renderSteps(sound, rate, profile, intensity, { seed = 0, rise = 0, fall = 0, fixed = [], seeds = [], recordings = readings, blinksSeed = null, pictureFixed = [], version = 0, settle = profile.settle ?? null, geometrySeed = null, held = 0 } = {}) {
  checkArguments(sound, rate, intensity, rise, fall);
  const size = sound[0].length;
  const limits = caps(sound, rate);
  const course = { rise, fall, pictureFixed, version, settle, geometrySeed };
  const { times, entries } = entriesOf(profile, profile.sound ?? [], intensity, size, rate, { ...course, fixed });
  const place = (profile.effects ?? []).findIndex((use) => use.effect.name === 'blinks');
  const blinks = { seed: blinksSeed, rise, fall, fixed: pictureFixed[place] ?? {}, comedown: profile.comedown ?? null, comeup: profile.comeup ?? null, version, held };
  const behind = closedEntries(profile, intensity, size, rate, course);
  const spans = behind.length ? blinkSpans(profile, intensity, size, rate, blinks) : [];
  if (!spans.length && !entries.some(isOn)) {
    return { samples: sound, changed: false, notFinite: 0, ...limits, levelGain: 1.0, peakGain: 1.0, toneGain: 1.0 };
  }
  // How closed the picture's blinks hold the view at each sample (AU-13), from the seed the page gave the picture's blinks.
  const view = viewClosed(profile.effects, intensity, size, rate, blinks);
  let result = sound;
  let finished = 0;
  for (const [i, { use, points }] of entries.entries()) {
    const module = moduleOf(use);
    const values = new SampleValues(use, points, times, rate, size);
    // An effect that is off returns what it was given, as the Python's do.
    if (values.off()) continue;
    const own = seeds[i] ?? versionSeed(version, i, use.effect.name);
    // `orbit` makes one channel two (AU-17): every effect after it, and the guard, are handed the two.
    result = module.apply(result, values, { rate, channels: result.length, seed: own, caps: limits, source: sound, recordings, view });
    finished += 1;
    yield finished;
  }
  const open = result;
  for (const { first, last, weight } of spans) {
    const cut = (channels) => channels.map((x) => x.subarray(first, last));
    if (behind.every(({ use, points }) => new SpanValues(use, points, times, rate, last - first, first).off())) continue; // nothing to hear in it
    let part = lowCut(cut(open), rate);
    const source = cut(sound);
    for (const { use, points, seed: own } of behind) {
      const values = new SpanValues(use, points, times, rate, last - first, first);
      if (values.off()) continue;
      part = moduleOf(use).apply(part, values, { rate, channels: part.length, seed: own, caps: limits, source, recordings, view: null });
      finished += 1;
      yield finished;
    }
    if (result === open || result.length < part.length) result = widened(result, Math.max(result.length, part.length)).map((x) => Float64Array.from(x));
    widened(part, result.length).forEach((y, c) => {
      const x = result[c];
      for (let i = 0; i < weight.length; i++) if (weight[i] > 0) x[first + i] = (1 - weight[i]) * x[first + i] + weight[i] * y[i];
    });
  }
  const guarded = guard(result, rate, { limits });
  return { ...guarded, changed: true, ...(profile.closed?.sound?.length ? { open } : {}) };
}

/** The module of a sound entry's effect. */
function moduleOf(use) {
  const module = MODULES.get(use.effect.name);
  if (!module) throw new Error(`the page does not have the sound effect ${use.effect.name} yet`);
  return module;
}

const isOn = ({ use, points }) => !isOffAt(use.effect, points);

/** The control times of a clip and each entry of `list` with its values at them: `{ times, entries: [{ use, points }] }`. */
function entriesOf(profile, list, intensity, size, rate, { rise, fall, fixed = [], pictureFixed, version, settle, geometrySeed }) {
  const times = controlTimes(size / rate);
  const [comedown, comeup] = [profile.comedown ?? null, profile.comeup ?? null];
  // AU-23: the picture's places at the top, worked out only where a sound parameter follows them.
  const following = list.some((use) => use.places && Object.keys(use.places).length);
  const places = following ? placesAt(profile.effects, intensity, times, { rise, fall, length: size / rate, comedown, comeup, pictureFixed, version, geometrySeed }) : null;
  return { times, entries: list.map((use, i) => ({ use, points: atPoints(use, intensity, times, rise, fixed[i] ?? {}, fall, size / rate, comedown, comeup, settle, version, places) })) };
}

/** AU-28: the entries of the profile's `closed.sound` that are not off all through, each with its values and its seed. No slider moves them. */
function closedEntries(profile, intensity, size, rate, course) {
  const list = profile.closed?.sound ?? [];
  if (!list.length) return [];
  return entriesOf(profile, list, intensity, size, rate, course).entries
    .map((entry, i) => ({ ...entry, seed: versionSeed(course.version, i, `closed ${entry.use.effect.name}`) })).filter(isOn);
}

/**
 * AU-28: the closed sound from end to end, as the visitor's button plays it, one entry at a time as `renderSteps` gives it:
 * the profile's `closed.sound` over `open` (the `open` of `renderSteps`, or the input where the `sound` list changes nothing) with
 * nothing under 30 Hz (`lowCut`),
 * under the guard with the caps of `source`, the input. A blink adds nothing: the eyes are shut already. Returns what the
 * guard returns with `changed`, true, or null where every entry is off: the sound is then what it is with the eyes open.
 */
export function* closedSteps(open, source, rate, profile, intensity, { rise = 0, fall = 0, recordings = readings, pictureFixed = [], version = 0, settle = profile.settle ?? null, geometrySeed = null } = {}) {
  checkArguments(source, rate, intensity, rise, fall);
  const size = source[0].length;
  const behind = closedEntries(profile, intensity, size, rate, { rise, fall, pictureFixed, version, settle, geometrySeed });
  if (!behind.length) return null;
  const limits = caps(source, rate);
  const times = controlTimes(size / rate);
  let result = lowCut(open, rate);
  let finished = 0;
  for (const { use, points, seed } of behind) {
    result = moduleOf(use).apply(result, new SampleValues(use, points, times, rate, size), { rate, channels: result.length, seed, caps: limits, source, recordings, view: null });
    finished += 1;
    yield finished;
  }
  return { ...guard(result, rate, { limits }), changed: true };
}
