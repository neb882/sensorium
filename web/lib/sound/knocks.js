// Knocks and steps that nobody makes: now and then a short run of knocks, or a few footsteps, somewhere in the room. The
// arithmetic of sensorium/sound/effects/knocks.py in 64-bit numbers; its text says what the effect is built to, how an
// event is made and how loud. Every sound is made here from numbers: no recording is used. Nobody has listened to it.
//
// The effect takes one number, its seed (`seed` below), and draws every other number from the repository's whole-number
// hash (lib/hash.js). The Python draws that seed from the stream the renderer gives it; the page is given it as the voices'
// seed is (`render.js`). With the Python's seed the samples are the Python's.

import { between, largest, pan, pulse, pyRound, reference, ring, u, wall } from './modal.js';

export const name = 'knocks';

// The constants of the Python module, by the same names.
export const SHORTEST = 4.0;
export const TAIL = 1.0;
export const FAR = 0.5;
export const ROUGH = 0.5;
const EVENT = 1, HIT = 2, MODE = 3, GAP = 4, NOISE = 64;

/** Half the sum of two waits drawn from an exponential: a gamma of shape 2 and mean 1. */
export const gapDraw = (seed, k) => -0.5 * (Math.log1p(-u(1, k, 0, seed, GAP)) + Math.log1p(-u(2, k, 0, seed, GAP)));

/** Event `k`, starting at `start` seconds. `read(name, t)` gives a parameter's value at `t` seconds. */
export function event(seed, k, start, read) {
  const d = (j) => u(j, k, 0, seed, EVENT);
  const step = d(0) < read('steps', start);
  let count, pace, modes, low, high, falls, impulse, strongest;
  if (step) {
    count = 3 + Math.min(3, Math.trunc(d(1) * 4));
    pace = between(0.42, 0.6, d(2));
    modes = 3 + Math.min(2, Math.trunc(d(3) * 3));
    low = 50.0; high = 300.0; falls = [0.03, 0.12];
    impulse = between(0.008, 0.015, d(4));
    strongest = [0.6, 1.0];
  } else {
    count = 2 + Math.min(2, Math.trunc(d(1) * 3));
    pace = between(0.15, 0.35, d(2));
    modes = 3 + Math.min(5, Math.trunc(d(3) * 6));
    low = 80.0; high = 900.0; falls = [0.08, 0.5];
    impulse = between(0.002, 0.004, d(4));
    strongest = [0.75, 1.0];
  }
  // `hits` is `[0, cumsum(gaps[:-1])]`: one gap before each hit but the first, `gaps[i] = pace * between(0.9, 1.1, u)`.
  const hits = [0.0];
  const strengths = [];
  let at = 0.0;
  for (let i = 0; i < count; i++) {
    if (i < count - 1) {
      at += pace * between(0.9, 1.1, u(i, k, 1, seed, HIT));
      hits.push(at);
    }
    strengths.push(between(strongest[0], strongest[1], u(i, k, 2, seed, HIT)));
  }
  const rings = [];
  for (let j = 0; j < modes; j++) {
    const frequency = low * (high / low) ** u(j, k, 0, seed, MODE);
    const fall = between(falls[0], falls[1], u(j, k, 1, seed, MODE));
    const weight = between(0.4, 1.0, u(j, k, 2, seed, MODE)) * (frequency / low) ** -0.5;
    rings.push([frequency, fall, weight]);
  }
  return {
    number: k,
    start,
    step,
    hits,
    strengths,
    modes: rings,
    impulse,
    side: between(-1.0, 1.0, d(5)),
    near: Math.min(1.0, Math.max(0.0, read('near', start) + between(-0.2, 0.2, d(6)))),
  };
}

/** Every event that starts in a clip of `seconds`. */
export function schedule(seed, seconds, read) {
  const out = [];
  let t = u(0, 0, 0, seed, GAP) * read('every', 0.0);
  let k = 0;
  while (t < seconds) {
    out.push(event(seed, k, t, read));
    const every = Math.max(SHORTEST, read('every', t));
    t += SHORTEST + (every - SHORTEST) * gapDraw(seed, k);
    k += 1;
  }
  return out;
}

/** One event alone, its largest sample `0.5 + 0.5 * near`, from its start to `TAIL` seconds after its last hit. */
export function eventSound(ev, seed, rate) {
  const size = pyRound((ev.hits[ev.hits.length - 1] + TAIL) * rate);
  const x = new Float64Array(size);
  const shape = pulse(ev.impulse, rate);
  const n = shape.length;
  ev.hits.forEach((at, i) => {
    const first = pyRound(at * rate);
    const strength = ev.strengths[i];
    for (let s = 0; s < n && first + s < size; s++) {
      const rough = 1.0 + ROUGH * (2.0 * u(s, ev.number, i, seed, NOISE) - 1.0);
      x[first + s] += strength * shape[s] * rough;
    }
  });
  const sound = wall(ring(x, ev.modes, rate), 500.0 * 16.0 ** ev.near, rate);
  const top = largest(sound);
  if (top > 0) {
    const scale = (FAR + (1.0 - FAR) * ev.near) / top;
    for (let i = 0; i < size; i++) sound[i] *= scale;
  }
  return sound;
}

/**
 * The knocks of `seed` cut in place (AU-21): `make(a, b, reference, out)` adds the knocks' sound of samples `a` to `b` into
 * `out` (one Float64Array of `b - a` samples for each channel), `reference[i]` being sample `a + i`'s largest at `amount` 1
 * (`reference` of modal.js, or the room's, `stream.js`). The calls come in order, each from the last one's `b`. The events
 * run open-ended: those that start before `b` are made, each whole at its start, and their samples are handed out over the
 * calls they span. Over any pieces the samples are those of one call over the whole. `values` gives the parameters
 * (`one`, `at`), by sample from the start; `channels` is 2 for two ears and 1 otherwise.
 */
export function maker(values, { rate, seed, channels }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const read = (key, t) => values.at(key, Math.max(0, Math.trunc(t * rate)));
  const two = channels === 2;
  let next = null; // the next event not yet made: { k, t }
  const live = []; // events made and not yet over: { start, made, left, right }
  return {
    make(a, b, reference, out) {
      if (next === null) next = { k: 0, t: u(0, 0, 0, seed, GAP) * read('every', 0.0) };
      while (next.t < b / rate) {
        const ev = event(seed, next.k, next.t, read);
        const [left, right] = two ? pan(ev.side) : [1.0, 1.0];
        live.push({ start: pyRound(ev.start * rate), made: eventSound(ev, seed, rate), left, right });
        const every = Math.max(SHORTEST, read('every', next.t));
        next = { k: next.k + 1, t: next.t + SHORTEST + (every - SHORTEST) * gapDraw(seed, next.k) };
      }
      const length = b - a;
      const bus = Array.from({ length: two ? 2 : 1 }, () => new Float64Array(length));
      for (const one of live) {
        const from = Math.max(a, one.start), to = Math.min(b, one.start + one.made.length);
        for (let n = from; n < to; n++) {
          const v = one.made[n - one.start];
          if (two) {
            bus[0][n - a] += one.left * v;
            bus[1][n - a] += one.right * v;
          } else {
            bus[0][n - a] += v;
          }
        }
      }
      for (let i = live.length - 1; i >= 0; i--) if (live[i].start + live[i].made.length <= b) live.splice(i, 1);
      const amount = values.one('amount', a, b);
      for (let i = 0; i < length; i++) {
        const gain = amount[i] * reference[i];
        for (let c = 0; c < out.length; c++) out[c][i] += bus[two ? c : 0][i] * gain;
      }
    },
  };
}

/**
 * The sound with the knocks and steps added: one new Float64Array for each channel. `sound` is never written into.
 * `values.one(name, start, stop)` gives one parameter's values at those samples and `values.at(name, n)` at one sample.
 * `seed` is the effect's own number, a whole number below 2**32. `render.js` does not call this for an entry that is off.
 * `source` is the clip's sound before the profile's first sound effect, by which the level is set (AU-26), or nothing, where
 * `sound` stands for it. It is `maker` over the whole clip in one call (AU-21).
 */
export function apply(sound, values, { rate, seed, source = null }) {
  const out = sound.map((x) => Float64Array.from(x));
  maker(values, { rate, seed, channels: sound.length }).make(0, sound[0].length, reference(source ?? sound, rate), out);
  return out;
}
