// A slow heartbeat: two low thumps, lub and dub, over and over, each with a soft, dull knock above it (AU-26). The arithmetic of
// sensorium/sound/effects/heartbeat.py in 64-bit numbers; its text says what the effect is built to, how a beat is made and
// how loud. Every sound is made here from numbers: no recording is used. Nobody has listened to it.
//
// The effect takes one number, its seed (`seed` below), and draws every other number from the repository's whole-number
// hash (lib/hash.js). With the Python's seed the samples are the Python's.

import { Ring, Wall, between, largest, pulse, pyRound, reference, ring, u, wall } from './modal.js';

export const name = 'heartbeat';

// The constants of the Python module, by the same names.
export const LUB_PULSE = 0.025, DUB_PULSE = 0.018;
export const CORNER = 150.0;
export const KNOCK_PULSE = 0.005, KNOCK = 2.9, KNOCK_CORNER = 700.0;
export const WAVER = 0.04;
const HEART = 1, BEAT = 2;

/** The heart of one render, from the hash: the lub's and the dub's resonances `[frequency, fall, weight]`, the gap between them, the dub's strength and the resonance of the knock above each. */
export function heart(seed) {
  const d = (j) => u(j, 0, 0, seed, HEART);
  const low = between(38.0, 55.0, d(0));
  return {
    lub: [[low, between(0.12, 0.2, d(1)), 1.0], [low * between(1.3, 1.45, d(2)), between(0.12, 0.2, d(3)), between(0.3, 0.6, d(4))]],
    dub: [[between(50.0, 72.0, d(5)), between(0.08, 0.14, d(6)), 1.0]],
    gap: between(0.22, 0.28, d(7)),
    dubStrength: between(0.5, 0.7, d(8)),
    lubKnock: [[between(300.0, 340.0, d(9)), between(0.03, 0.045, d(10)), KNOCK]],
    dubKnock: [[between(330.0, 370.0, d(11)), between(0.03, 0.04, d(12)), KNOCK]],
  };
}

/** Each beat that starts in a clip of `seconds`: `[time, strength]`. `read(name, t)` gives a parameter's value at `t` seconds. */
export function beats(seed, seconds, read) {
  const out = [];
  let t = u(0, 0, 0, seed, BEAT) * 60.0 / read('rate', 0.0);
  let k = 0;
  while (t < seconds) {
    out.push([t, between(0.9, 1.0, u(0, k, 1, seed, BEAT))]);
    t += 60.0 / read('rate', t) * (1.0 + WAVER * (2.0 * u(1, k, 1, seed, BEAT) - 1.0));
    k += 1;
  }
  return out;
}

/** One turn of a sine under a raised sine: the impulse of a knock. */
function knockPulse(rate) {
  const shape = pulse(KNOCK_PULSE, rate);
  return shape.map((v, i) => v * Math.sin(2.0 * Math.PI * (i + 0.5) / shape.length));
}

/** What is struck for a beat: each impulse, how long after the lub it falls, and its strength. The two thumps, then the two knocks. */
function strikes(one, rate) {
  const knock = knockPulse(rate);
  return [[pulse(LUB_PULSE, rate), 0.0, 1.0], [pulse(DUB_PULSE, rate), one.gap, one.dubStrength], [knock, 0.0, 1.0], [knock, one.gap, one.dubStrength]];
}

/** The heartbeat of `times` over `size` samples, before it is set to a level. */
export function track(one, times, size, rate) {
  const [lubs, dubs, overLubs, overDubs] = strikes(one, rate).map(([shape, after, scale]) => {
    const into = new Float64Array(size);
    for (const [t, strength] of times) {
      const first = pyRound((t + after) * rate);
      if (first < size) {
        const count = Math.min(shape.length, size - first);
        for (let i = 0; i < count; i++) into[first + i] += strength * scale * shape[i];
      }
    }
    return into;
  });
  const both = (a, b) => a.map((v, i) => v + b[i]);
  const thumps = wall(both(ring(lubs, one.lub, rate), ring(dubs, one.dub, rate)), CORNER, rate);
  return both(thumps, wall(both(ring(overLubs, one.lubKnock, rate), ring(overDubs, one.dubKnock, rate)), KNOCK_CORNER, rate));
}

/** The largest sample of one beat alone at full strength. */
export const unit = (one, rate) => largest(track(one, [[0.0, 1.0]], pyRound((one.gap + 1.0) * rate), rate));

/**
 * The heartbeat of `seed` cut in place (AU-21): `make(a, b, reference, out)` adds the heartbeat of samples `a` to `b` into
 * every channel of `out` (one Float64Array of `b - a` samples each), `reference[i]` being sample `a + i`'s largest at
 * `amount` 1. The calls come in order, each from the last one's `b`. The beats run open-ended, and the resonances and the
 * wall carry their states from one call to the next, so that over any pieces the samples are those of one call over the
 * whole, `track` of the beats.
 */
export function maker(values, { rate, seed }) {
  if (!(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)) throw new Error(`${name} takes a whole number below 2**32 as its seed, not ${seed}`);
  const read = (key, t) => values.at(key, Math.max(0, Math.trunc(t * rate)));
  const one = heart(seed);
  const by = unit(one, rate);
  const lubRing = new Ring(one.lub, rate), dubRing = new Ring(one.dub, rate);
  const lubKnockRing = new Ring(one.lubKnock, rate), dubKnockRing = new Ring(one.dubKnock, rate);
  const smooth = new Wall(CORNER, rate), dull = new Wall(KNOCK_CORNER, rate);
  const shapes = strikes(one, rate);
  let next = null; // the next beat not yet taken: { k, t }
  let live = []; // the beats taken whose pulses are not yet over: [time, strength]
  return {
    make(a, b, reference, out) {
      if (next === null) next = { k: 0, t: u(0, 0, 0, seed, BEAT) * 60.0 / read('rate', 0.0) };
      while (next.t < b / rate) {
        live.push([next.t, between(0.9, 1.0, u(0, next.k, 1, seed, BEAT))]);
        next = { k: next.k + 1, t: next.t + 60.0 / read('rate', next.t) * (1.0 + WAVER * (2.0 * u(1, next.k, 1, seed, BEAT) - 1.0)) };
      }
      const length = b - a;
      const pulses = shapes.map(() => new Float64Array(length)); // the lubs, the dubs, then the knock of each, as `track` lays them
      shapes.forEach(([shape, after, scale], j) => {
        for (const [t, strength] of live) {
          const first = pyRound((t + after) * rate);
          const from = Math.max(a, first), to = Math.min(b, first + shape.length);
          for (let n = from; n < to; n++) pulses[j][n - a] += strength * scale * shape[n - first];
        }
      });
      live = live.filter(([t]) => pyRound((t + one.gap) * rate) + shapes[1][0].length > b || pyRound(t * rate) + shapes[0][0].length > b);
      const amount = values.one('amount', a, b);
      for (let i = 0; i < length; i++) {
        const beating = smooth.step(lubRing.step(pulses[0][i]) + dubRing.step(pulses[1][i]))
          + dull.step(lubKnockRing.step(pulses[2][i]) + dubKnockRing.step(pulses[3][i]));
        const added = (beating / by) * (amount[i] * reference[i]);
        for (let c = 0; c < out.length; c++) out[c][i] += added;
      }
    },
  };
}

/**
 * The sound with the heartbeat added: one new Float64Array for each channel. `sound` is never written into.
 * `values.one(name, start, stop)` gives one parameter's values at those samples and `values.at(name, n)` at one sample.
 * `seed` is the effect's own number, a whole number below 2**32. `render.js` does not call this for an entry that is off.
 * `source` is the clip's sound before the profile's first sound effect, by which the level is set (AU-26), or nothing, where
 * `sound` stands for it. It is `maker` over the whole clip in one call (AU-21).
 */
export function apply(sound, values, { rate, seed, source = null }) {
  const out = sound.map((x) => Float64Array.from(x));
  maker(values, { rate, seed }).make(0, sound[0].length, reference(source ?? sound, rate), out);
  return out;
}
