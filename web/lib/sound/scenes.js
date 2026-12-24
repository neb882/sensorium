// The sound of each of the page's own scenes (AU-25), made here in code: wind and three small calls for the hillside, leaves,
// a run of water and one small bird for the moss path, a clock and the quiet of a house for the bedroom. Before it, all three
// had the soft noise and knocks of `room.js`, in which nothing rings, sings or moves, so that a profile's echo had nothing to
// repeat. Nothing recorded is used. The calls are shaped on figures measured on the real ones (docs/reports/AU-25.md); every
// other figure here is guessed, and nobody has listened to any of it. Nothing here plays sound.
//
// How a scene is made:
// - Its bed is noise in bands (`bed`), one number of the whole-number hash (`lib/hash.js`) for each sample, its upper half
//   for one ear and its lower half for the other, so that the two ears hear different noise. How loud and how high each band
//   is moves slowly (`mover`).
// - Its single sounds (`SOUNDS`) are laid over the bed, each set by its level over the whole bed's.
// - The whole is set to `LEVEL` of `room.js`, -40 dB of full scale, over its length and channels.
//
// How it meets its own beginning: the noise is made `FADE` seconds longer than the scene and what is over is crossfaded into
// its start (`closeLoop`); every slow movement comes round in the scene's length; no single sound is within 0.1 second of
// the join; and the water, which has no beginning, runs across it.
//
// Every number is drawn from the hash, so a scene is the same on every run. Its movements and single sounds are at the same
// seconds at every rate, and its noise is another noise, as between two rates of `room.js`.

import { grainHash } from '../hash.js';
import { LEVEL } from './room.js';

// The hash's own numbers for the scenes, so that they share nothing with an effect's draws or with the room's.
const SEED = 0x504c4143; // "PLAC"
const NOISE = 1, MOVE = 2, CALL = 3, DROP = 4, CREAK = 5, CAR = 6;
const draw = (a, b, kind) => grainHash(a, b, 0, SEED, kind) / 2 ** 32;

/** How long the noise's end is crossfaded into its start, in seconds. */
export const FADE = 0.5;
// How often a band's level and place are worked out, in seconds; between, the level runs in a straight line.
const STEP = 0.01;

/**
 * The single sounds of each scene, in the order they are heard. `at` is when one starts and `seconds` how long it lasts.
 * `side` is where it is between the ears, -1 the left and 1 the right (a pair for one that moves). `over` is its level over
 * its own length against the whole bed's, in dB. `first` and `highest` are the pitch it starts at and the highest it
 * reaches, in hertz.
 *
 * A call: `rise` seconds from its first pitch to its highest, then `fall` hertz down to its end; its pitch wavers by
 * `waver` hertz, `quiver` times a second; it swells in over `attack` seconds and dies away over `release`; `second` is the
 * level of its faint second part, `ratio` of its pitch; and `far`, 0 to 1, is how much of it comes back from the slopes.
 */
export const SOUNDS = {
  hillside: [
    { what: 'call', at: 2.0, seconds: 0.21, side: -0.45, over: 5, first: 2170, highest: 2320, rise: 0.05, fall: 70, waver: 13, quiver: 27, attack: 0.042, release: 0.09, second: 0.11, ratio: 0.74, far: 0.35 },
    { what: 'call', at: 5.1, seconds: 0.17, side: 0.5, over: 4.5, first: 2215, highest: 2360, rise: 0.042, fall: 50, waver: 10, quiver: 31, attack: 0.038, release: 0.075, second: 0.09, ratio: 0.73, far: 0.5 },
    { what: 'call', at: 8.3, seconds: 0.24, side: 0.12, over: 2, first: 2110, highest: 2250, rise: 0.065, fall: 85, waver: 9, quiver: 24, attack: 0.055, release: 0.12, second: 0.04, ratio: 0.75, far: 1 },
  ],
  moss: [
    { what: 'bird', at: 6.3, seconds: 0.13, side: -0.35, over: 1, first: 3260, highest: 3380, rise: 0.045, fall: 60, waver: 12, quiver: 29, attack: 0.035, release: 0.07, second: 0, ratio: 0.5, far: 0.9 },
    { what: 'bird', at: 6.52, seconds: 0.19, side: -0.35, over: -1, first: 2780, highest: 2870, rise: 0.05, fall: 110, waver: 10, quiver: 26, attack: 0.04, release: 0.11, second: 0, ratio: 0.5, far: 0.9 },
  ],
  room: [
    ...Array.from({ length: 10 }, (_, k) => ({ what: 'tick', at: k + 0.5, seconds: 0.04, side: -0.5, over: k % 2 ? 1 : 2, first: k % 2 ? 1080 : 1260, highest: k % 2 ? 2650 : 2940, sort: k % 2 })),
    { what: 'creak', at: 3.08, seconds: 0.34, side: 0.35, over: 1, first: 390, highest: 1240 },
    { what: 'car', at: 4.6, seconds: 4.2, side: [-0.7, 0.7], over: 0.5, first: 160, highest: 300 },
  ].sort((a, b) => a.at - b.at),
};

const mix = (a, b, q) => a + (b - a) * q;
/** From 0 up to 1 over `q` from 0 to 1, level at both ends. */
const ease = (q) => (q <= 0 ? 0 : q >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * q));

/**
 * A slow movement: a function of the second, from 0 to 1, that wanders between `points` drawn values spread over `seconds`
 * and comes round to its first value at the end.
 */
export function mover(points, seconds, key) {
  const values = Float64Array.from({ length: points }, (_, k) => draw(k, key, MOVE));
  return (t) => {
    const at = (t / seconds) * points;
    const k = Math.floor(at);
    return mix(values[k % points], values[(k + 1) % points], ease(at - k));
  };
}

/** A swell that rises from 0 at `from` to 1 at `top` and is back at 0 at `to`, in seconds of the scene. */
const swell = (t, from, top, to) => (t < top ? ease((t - from) / (top - from)) : ease((to - t) / (to - top)));

/**
 * What a scene's bed is made of, for one ear: a list of bands, each with `level(t)`, its level at second `t` (against the
 * other bands'), and either `centre(t)` and `q`, a band of noise round a pitch, or `from` and `to`, all the noise between two
 * pitches. `under` is a pitch over which a `centre` band falls away at twice the rate.
 */
const BEDS = {
  // Wind in dry grass. Three bands from 200 to 1,150 Hz, each with its own wandering, and the rustle of the grass over them,
  // which follows the wind. One gust, from 5.6 to 8.2 seconds, that crosses from the left ear to the right.
  hillside(seconds, ear) {
    const loud = [0, 1, 2].map((k) => mover([4, 5, 7][k], seconds, 10 + 10 * ear + k));
    const high = [0, 1, 2].map((k) => mover([5, 4, 6][k], seconds, 13 + 10 * ear + k));
    const flutter = mover(110, seconds, 16 + 10 * ear);
    const late = 0.22 * ear;
    const gust = (t) => swell(t, 5.6 + late, 6.75 + late, 7.98 + late);
    return [
      { q: 0.9, under: 1200, level: (t) => 0.75 * mix(0.75, 1.2, loud[0](t)) * (1 + 0.45 * gust(t)), centre: (t) => mix(200, 300, high[0](t)) + 50 * gust(t) },
      { q: 1.0, under: 1200, level: (t) => 0.55 * mix(0.6, 1.3, loud[1](t)) * (1 + 0.75 * gust(t)), centre: (t) => mix(400, 620, high[1](t)) + 120 * gust(t) },
      { q: 1.2, under: 1200, level: (t) => 0.24 * mix(0.45, 1.4, loud[2](t)) * (1 + 1.1 * gust(t)), centre: (t) => mix(720, 980, high[2](t)) + 170 * gust(t) },
      { from: 1700, to: 8000, level: (t) => (0.13 * mix(0.5, 1.4, loud[1](t)) + 0.4 * gust(t)) * mix(0.35, 1.3, flutter(t) ** 2) },
    ];
  },
  // Under trees: leaves, which stir in small flurries, a few in each ear, over a faint steady rustle.
  moss(seconds, ear) {
    const flurry = mover(34, seconds, 40 + 10 * ear);
    const stir = mover(6, seconds, 41 + 10 * ear);
    const flutter = mover(140, seconds, 42 + 10 * ear);
    return [
      { from: 1500, to: 7000, level: (t) => 0.35 * mix(0.8, 1.2, stir(t)) + 1.1 * mix(0.4, 1.2, stir(t)) * flurry(t) ** 3 * mix(0.6, 1.2, flutter(t)) },
      { q: 0.8, under: 1200, level: (t) => 0.22 * mix(0.7, 1.2, stir(t)), centre: () => 380 },
    ];
  },
  // The air of a closed room: low and dull, with a little up to a few thousand hertz.
  room(seconds, ear) {
    const drift = mover(4, seconds, 70 + 10 * ear);
    const other = mover(5, seconds, 71 + 10 * ear);
    return [
      { q: 0.6, under: 900, level: (t) => 0.8 * mix(0.85, 1.12, drift(t)), centre: () => 260 },
      { from: 500, to: 3200, level: (t) => 0.4 * mix(0.85, 1.12, other(t)) },
    ];
  },
};

/** The bands of a scene's bed for one ear, 0 or 1. The tests read their movements. */
export const bandsOf = (place, seconds, ear) => BEDS[place](seconds, ear);

/**
 * The first `size` samples of `x`, with the samples after them crossfaded into the start: the first sample is the one that
 * follows the last. The two weights' squares add to 1, so that a noise keeps its level through the crossfade.
 */
export function closeLoop(x, size) {
  const over = x.length - size;
  const out = x.slice(0, size);
  for (let n = 0; n < over; n++) {
    const angle = (0.5 * Math.PI * n) / over;
    out[n] = x[n] * Math.sin(angle) + x[size + n] * Math.cos(angle);
  }
  return out;
}

/** Noise of level 1 for two ears, `total` samples of each. */
function noise(total, place) {
  const left = new Float64Array(total);
  const right = new Float64Array(total);
  const scale = Math.sqrt(3) / 32768;
  for (let n = 0; n < total; n++) {
    const h = grainHash(n, place, 0, SEED, NOISE);
    left[n] = ((h >>> 16) - 32767.5) * scale;
    right[n] = ((h & 0xffff) - 32767.5) * scale;
  }
  return [left, right];
}

/**
 * Adds a band of the noise `x` to `out`. Its filters are two-pole ones worked a sample at a time, their pitch set again
 * every `STEP` seconds. The noise is scaled by how wide the band is, so that `level` is near the level that comes out, at
 * every rate. `shift` reads the noise from that sample on and round, so that two bands of one ear are not the same noise:
 * where they meet, the same noise would cancel itself in one and the other.
 */
function addBand(out, x, rate, seconds, band, shift = 0) {
  const step = Math.round(STEP * rate);
  const sweep = !!band.centre;
  const top = sweep ? band.under : band.to;
  const k = sweep ? 1 / band.q : Math.SQRT2;
  const g2 = Math.tan((Math.PI * top) / rate);
  const b1 = 1 / (1 + g2 * (g2 + Math.SQRT2)), b2 = g2 * b1, b3 = g2 * b2;
  let p = 0, q = 0, r = 0, s = 0;
  let from = 0;
  for (let start = 0; start < x.length; start += step) {
    const end = Math.min(x.length, start + step);
    const t = (start / rate) % seconds;
    const hertz = sweep ? band.centre(t) : band.from;
    const wide = sweep ? (0.5 * Math.PI * hertz) / band.q : top - hertz;
    const spread = Math.sqrt(rate / (2 * wide));
    if (start === 0) from = band.level(0) * spread;
    const to = band.level(((start + step) / rate) % seconds) * spread;
    const g = Math.tan((Math.PI * hertz) / rate);
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    for (let n = start; n < end; n++) {
      const m = n + shift;
      const v0 = x[m < x.length ? m : m - x.length];
      const v3 = v0 - q;
      const v1 = a1 * p + a2 * v3;
      const v2 = q + a2 * p + a3 * v3;
      p = 2 * v1 - p;
      q = 2 * v2 - q;
      const w3 = (sweep ? k * v1 : v0 - k * v1 - v2) - s;
      const w1 = b1 * r + b2 * w3;
      const w2 = s + b2 * r + b3 * w3;
      r = 2 * w1 - r;
      s = 2 * w2 - s;
      out[n] += w2 * (from + ((to - from) * (n - start)) / step);
    }
    from = to;
  }
}

/** The gains of a sound at `side` for each channel, whose squares add to the number of channels. */
function gainsOf(side, channels) {
  if (channels === 1) return [1];
  const angle = ((side + 1) * Math.PI) / 4;
  return [Math.SQRT2 * Math.cos(angle), Math.SQRT2 * Math.sin(angle)];
}

/** The level of channels over their samples from `first` up to `last`. */
function levelOf(out, first = 0, last = out[0].length) {
  let energy = 0;
  for (const x of out) for (let n = first; n < last; n++) energy += x[n] * x[n];
  return Math.sqrt(energy / ((last - first) * out.length) || 0);
}

/** Adds the one-channel sound `x` from sample `first`, at `side` and at the level `level` over its own length; nothing past the end. */
function lay(out, x, first, side, level) {
  const own = levelOf([x]);
  if (!own) return;
  gainsOf(side, out.length).forEach((gain, c) => {
    const scale = (gain * level) / own;
    for (let n = 0; n < x.length && first + n < out[c].length; n++) out[c][first + n] += x[n] * scale;
  });
}

/** A call by itself: a whistle whose pitch and strength are never quite steady, and its faint second part. */
function callOf(one, rate, key) {
  const size = Math.round(one.seconds * rate);
  const out = new Float64Array(size);
  // Breath: the pitch and the strength tremble by values drawn about 90 times a second.
  const grain = Math.ceil(one.seconds * 90) + 1;
  const pitchy = mover(grain, one.seconds, 100 + 10 * key);
  const breathy = mover(grain, one.seconds, 101 + 10 * key);
  const start = draw(key, 0, CALL);
  let turn = 0;
  for (let n = 0; n < size; n++) {
    const t = n / rate;
    const swing = Math.sin(2 * Math.PI * (one.quiver * t + start)) * ease(t / one.rise);
    const hertz = mix(one.first, one.highest, ease(t / one.rise)) - one.fall * ease((t - one.rise) / (one.seconds - one.rise))
      + one.waver * (swing - 1) * ease(t / one.rise) + 16 * (pitchy(t) - 0.5);
    turn += hertz / rate;
    const strength = ease(t / one.attack) * ease((one.seconds - t) / one.release) * (1 + 0.12 * swing) * mix(0.82, 1.1, breathy(t));
    const second = one.second * ease((t - 0.02) / one.attack);
    out[n] = strength * (Math.sin(2 * Math.PI * turn) + second * Math.sin(2 * Math.PI * one.ratio * turn));
  }
  return out;
}

/** Lays a call and what comes back of it from the slopes: five faint copies, later and later, each from its own side. */
function layCall(out, one, rate, bed, key) {
  const x = callOf(one, rate, key);
  const first = Math.round(one.at * rate);
  const level = bed * 10 ** (one.over / 20);
  lay(out, x, first, one.side, level);
  for (let k = 0; k < 5; k++) {
    const after = 0.03 + 0.045 * k + 0.03 * draw(key, 1 + k, CALL);
    const side = (2 * draw(key, 10 + k, CALL) - 1) * 0.9;
    lay(out, x, first + Math.round(after * rate), side, level * mix(0.05, 0.2, one.far) * 0.72 ** k);
  }
}

/** Adds a tone of `hertz` that dies away by e every `decay` seconds and starts over `onset` seconds. */
function ring(out, first, rate, hertz, decay, size, onset) {
  const pole = Math.exp(-1 / (decay * rate));
  const turn = (2 * Math.PI * hertz) / rate;
  const near = 2 * pole * Math.cos(turn);
  const far = pole * pole;
  const last = Math.min(out.length, first + Math.round(8 * decay * rate));
  let a = 0;
  let b = -(size * Math.sin(turn)) / pole;
  for (let n = first; n < last; n++) {
    const t = (n - first) / rate;
    out[n] += a * (t < onset ? t / onset : 1);
    const next = near * a - far * b;
    b = a;
    a = next;
  }
}

// The two sorts of tick, tick and tock: the pitches that ring, in hertz, how loud each is, and how fast each dies away.
const TICKS = [
  [[1260, 0.7, 0.007], [1980, 1, 0.005], [2940, 0.55, 0.0035]],
  [[1080, 0.8, 0.008], [1710, 1, 0.006], [2650, 0.4, 0.004]],
];

function layTick(out, one, rate, bed, key) {
  const x = new Float64Array(Math.round(one.seconds * rate));
  for (const [hertz, size, decay] of TICKS[one.sort]) ring(x, 0, rate, hertz, decay, size, 0.001);
  lay(out, x, Math.round(one.at * rate), one.side, bed * 10 ** (one.over / 20) * mix(0.93, 1.07, draw(key, 0, CREAK)));
}

/** A floorboard: it sticks and slips some tens of times a second, faster and then slower, and each slip rings the wood. */
function layCreak(out, one, rate, bed, key) {
  const x = new Float64Array(Math.round(one.seconds * rate));
  for (let t = 0, k = 0; t < one.seconds - 0.06; k++) {
    const q = t / one.seconds;
    const size = Math.sin(Math.PI * Math.min(1, q + 0.12)) * mix(0.5, 1, draw(k, key, CREAK));
    for (const [hertz, loud, decay] of [[one.first, 1, 0.009], [710, 0.6, 0.006], [one.highest, 0.3, 0.004]]) {
      ring(x, Math.round(t * rate), rate, hertz * mix(0.94, 1.08, q), decay, loud * size, 0.0015);
    }
    t += mix(0.75, 1.25, draw(k, key + 1, CREAK)) / mix(48, 85, Math.sin(Math.PI * q));
  }
  lay(out, x, Math.round(one.at * rate), one.side, bed * 10 ** (one.over / 20));
}

/** A car outside, dull through the walls: a low noise that comes, is highest as it passes, and goes, from one side to the other. */
function layCar(out, one, rate, bed) {
  const size = Math.round(one.seconds * rate);
  const x = new Float64Array(size);
  for (let n = 0; n < size; n++) x[n] = 2 * draw(n, 0, CAR) - 1;
  const near = (t) => ease(1 - Math.abs((2 * t) / one.seconds - 1)) ** 1.3;
  const made = new Float64Array(size);
  addBand(made, x, rate, one.seconds, { q: 0.8, under: 420, level: near, centre: (t) => mix(one.first, one.highest, near(t)) });
  const scale = (bed * 10 ** (one.over / 20)) / (levelOf([made]) || 1);
  const first = Math.round(one.at * rate);
  const step = Math.round(STEP * rate);
  let gains = [];
  for (let n = 0; n < size && first + n < out[0].length; n++) {
    if (n % step === 0) gains = gainsOf(mix(one.side[0], one.side[1], ease(n / size)), out.length);
    for (let c = 0; c < out.length; c++) out[c][first + n] += made[n] * gains[c] * scale;
  }
}

// The run of water: so many drops a second, and its level against the leaves', in dB.
const DROPS = 27;
const WATER = -4;

/** A thin run of water at the right: many short tones that fall, each its own pitch and place, across the join as well. */
function layWater(out, rate, seconds, bed) {
  const size = out[0].length;
  const made = out.map(() => new Float64Array(size));
  const count = Math.round(DROPS * seconds);
  for (let k = 0; k < count; k++) {
    const first = Math.round(((k + draw(k, 0, DROP)) / count) * size);
    const long = mix(0.03, 0.085, draw(k, 1, DROP));
    const top = mix(560, 1400, draw(k, 2, DROP) ** 1.4);
    const low = Math.max(400, top * mix(0.68, 0.86, draw(k, 3, DROP)));
    const loud = mix(0.12, 1, draw(k, 4, DROP) ** 2.5);
    const gains = gainsOf(mix(0.35, 0.8, draw(k, 5, DROP)), out.length);
    const samples = Math.round(long * rate);
    const pole = Math.exp(-4.5 / samples);
    let fade = loud;
    let turn = 0;
    for (let n = 0; n < samples; n++) {
      const q = n / samples;
      turn += (top + (low - top) * q) / rate;
      fade *= pole;
      const v = fade * Math.min(1, n / (0.004 * rate)) * (1 - q) * Math.sin(2 * Math.PI * turn);
      const at = (first + n) % size;
      for (let c = 0; c < made.length; c++) made[c][at] += v * gains[c];
    }
  }
  const scale = (bed * 10 ** (WATER / 20)) / (levelOf(made) || 1);
  out.forEach((x, c) => { for (let n = 0; n < size; n++) x[n] += made[c][n] * scale; });
}

// The hum of a house: hertz and size, a whole number of times round in a scene of whole seconds.
const HUM = [[60, 1], [120, 0.55], [180, 0.2]];
const HUM_LEVEL = -10;

function layHum(out, rate, seconds, bed) {
  const move = mover(3, seconds, 90);
  const step = Math.round(STEP * rate);
  const size = out[0].length;
  const scale = (bed * 10 ** (HUM_LEVEL / 20)) / Math.sqrt(HUM.reduce((sum, [, loud]) => sum + (loud * loud) / 2, 0));
  // The hum is the same in every second, so one second of it is worked out.
  const second = Math.min(size, Math.round(rate));
  out.forEach((x, c) => {
    const wave = Float64Array.from({ length: second }, (_, n) => HUM.reduce((sum, [hertz, loud]) => sum + loud * Math.sin((2 * Math.PI * hertz * n) / rate + 0.6 * c), 0) * scale);
    let from = move(0);
    for (let start = 0; start < size; start += step) {
      const to = move(Math.min(size, start + step) / rate);
      for (let n = start; n < Math.min(size, start + step); n++) {
        x[n] += wave[n % second] * mix(0.8, 1.2, from + ((to - from) * (n - start)) / step);
      }
      from = to;
    }
  });
}

const LAY = { call: layCall, bird: layCall, tick: layTick, creak: layCreak, car: layCar };

/** The sound of `place` (`hillside`, `moss` or `room`): `channels` (1 or 2) Float32Arrays of `seconds` at `rate` samples a second. */
export function sceneSound(place, rate, seconds = 10, channels = 2) {
  if (!Object.hasOwn(SOUNDS, place)) throw new RangeError(`there is no sound for a place ${place}`);
  const size = Math.round(seconds * rate);
  const total = size + Math.min(size, Math.round(FADE * rate));
  const raw = noise(total, Object.keys(SOUNDS).indexOf(place));
  const out = Array.from({ length: channels }, (_, ear) => {
    const x = new Float64Array(total);
    BEDS[place](seconds, ear).forEach((band, k) => addBand(x, raw[ear], rate, seconds, band, Math.floor((k * total) / 5)));
    return closeLoop(x, size);
  });
  const bed = levelOf(out);
  if (place === 'moss') layWater(out, rate, seconds, bed);
  if (place === 'room') layHum(out, rate, seconds, bed);
  SOUNDS[place].forEach((one, key) => {
    if (one.at + one.seconds < seconds) LAY[one.what](out, one, rate, bed, key);
  });
  const scale = LEVEL / (levelOf(out) || 1);
  return out.map((x) => Float32Array.from(x, (v) => v * scale));
}
