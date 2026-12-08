// Modal synthesis for the knocks and the heartbeat (knocks.js, heartbeat.js): a short impulse into a few damped resonances,
// and what they share. The arithmetic of sensorium/sound/modal.py in 64-bit numbers; its text says what each part is.
//
// The Python works its recurrences block by block in closed form; here they are plain loops, which give the same numbers to
// about 1 part in 10**10. Where the Python rounds (`round`) it rounds half to even, and so does `pyRound` here.
// Nothing here uses a Web Audio node, so that it runs in node for the tests and in a worker in the page.

import { grainHash } from '../hash.js';
import { QUIET_PEAK, blockLength } from './guard.js';

// The clip's largest sample is taken over this many seconds before each moment.
export const BEFORE = 3.0;
// At `amount` 1 an event's largest sample is this share of the clip's largest over the seconds before.
export const SHARE = 0.5;

/** A number from 0 up to 1 from the hash: `height(a, b, n, seed, kind) + 0.5`, which is the hash over 2**32. */
export const u = (a, b, n, seed, kind) => grainHash(a, b, n, seed, kind) / 2 ** 32 - 0.5 + 0.5;

export const between = (low, high, draw) => low + (high - low) * draw;

/** Python's `round` of a float: the nearest whole number, and the even one of two at a half. */
export function pyRound(x) {
  const f = Math.floor(x);
  const d = x - f;
  if (d < 0.5) return f;
  if (d > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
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
 * `resonate` with its centre held still: the complex recurrence `z[n] = p * z[n-1] + x[n]`, `y[n] = real(k * z[n])`, the
 * classic resonator `y[n] = A x[n] + 2 r cos(t) y[n-1] - r**2 y[n-2]` with `r = exp(-pi * width / rate)`,
 * `t = 2 * pi * centre / rate` and `A = 1 - 2 r cos(t) + r**2`. A new array.
 */
export function resonate(x, centre, width, rate) {
  const one = new Resonator(centre, width, rate);
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = one.step(x[i]);
  return out;
}

/**
 * `resonate` one sample at a time (AU-21): the same recurrence and the same arithmetic, with its state carried from one
 * call to the next, from silence, so that a sound fed in pieces gives the samples of the whole.
 */
export class Resonator {
  constructor(centre, width, rate) {
    const r = Math.exp(-Math.PI * width / rate);
    const t = 2.0 * Math.PI * centre / rate;
    const c = Math.cos(t), s = Math.sin(t);
    this.pr = r * c;
    this.pi = r * s;
    const first = 1.0 - 2.0 * r * c + r * r;
    [this.kr, this.ki] = divide(2.0 * first * this.pr, 2.0 * first * this.pi, this.pr - this.pr, this.pi - -this.pi);
    this.zr = 0.0;
    this.zi = 0.0;
  }

  step(x) {
    const nr = this.pr * this.zr - this.pi * this.zi + x;
    this.zi = this.pr * this.zi + this.pi * this.zr;
    this.zr = nr;
    return this.kr * this.zr - this.ki * this.zi;
  }
}

/** Two averaging steps in a row, 6 dB down at `corner` Hz, as `wall`. A new array. */
export function wall(x, corner, rate) {
  const one = new Wall(corner, rate);
  const out = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = one.step(x[i]);
  return out;
}

/** `wall` one sample at a time (AU-21), its two states carried from one call to the next, from silence. */
export class Wall {
  constructor(corner, rate) {
    this.a = 1.0 - Math.exp(-2.0 * Math.PI * corner / rate);
    this.r = 1.0 - this.a;
    this.s1 = 0.0;
    this.s2 = 0.0;
  }

  step(x) {
    this.s1 = this.r * this.s1 + this.a * x;
    this.s2 = this.r * this.s2 + this.a * this.s1;
    return this.s2;
  }
}

/**
 * `ring` one sample at a time (AU-21): each resonance `[frequency, fall, weight]` fed `weight / frequency` of the sample,
 * and their outputs added in order, as `ring` adds them.
 */
export class Ring {
  constructor(modes, rate) {
    this.parts = modes.map(([frequency, fall, weight]) => ({ by: weight / frequency, one: new Resonator(frequency, width(fall), rate) }));
  }

  step(x) {
    let out = 0.0;
    for (const { by, one } of this.parts) out += one.step(x * by);
    return out;
  }
}

/** The width in Hz of a resonance whose sound falls by 60 dB in `fall` seconds. */
export const width = (fall) => Math.log(1000.0) / (Math.PI * fall);

/**
 * `x` through each resonance `[frequency, fall, weight]` side by side, each fed `weight / frequency` of it, which makes its
 * ring about `weight` times the same size whatever its frequency.
 */
export function ring(x, modes, rate) {
  const out = new Float64Array(x.length);
  for (const [frequency, fall, weight] of modes) {
    const scaled = new Float64Array(x.length);
    const by = weight / frequency;
    for (let i = 0; i < x.length; i++) scaled[i] = x[i] * by;
    const part = resonate(scaled, frequency, width(fall), rate);
    for (let i = 0; i < x.length; i++) out[i] += part[i];
  }
  return out;
}

/** A raised sine over `seconds`: the shape of an impulse. */
export function pulse(seconds, rate) {
  const n = Math.max(2, pyRound(seconds * rate));
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.sin(Math.PI * (i + 0.5) / n) ** 2;
  return out;
}

/** The largest sample size of `x`. */
export function largest(x) {
  let top = 0.0;
  for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i]));
  return top;
}

/**
 * For each sample, the clip's largest sample size over the `BEFORE` seconds up to it: over the blocks of the guard's length
 * that end with the sample's own, all channels together (at the start, over what there is). `sound` is a list of channels.
 */
export function clipPeak(sound, rate) {
  const size = sound[0].length;
  const b = blockLength(rate);
  const blocks = Math.ceil(size / b);
  const peaks = new Float64Array(blocks);
  for (const x of sound) {
    for (let n = 0; n < size; n++) {
      const v = Math.abs(x[n]);
      const k = (n / b) | 0;
      if (v > peaks[k]) peaks[k] = v;
    }
  }
  const reach = Math.max(1, pyRound(BEFORE / (b / rate)));
  // The largest over `reach` blocks ending at each, by doubling, as the Python does.
  const out = Float64Array.from(peaks);
  let span = 1;
  while (span < reach) {
    const step = Math.min(span, reach - span);
    if (step < blocks) for (let k = blocks - 1; k >= step; k--) out[k] = Math.max(out[k], out[k - step]);
    span += step;
  }
  const full = new Float64Array(size);
  for (let n = 0; n < size; n++) full[n] = out[(n / b) | 0];
  return full;
}

/** The blocks `clipPeak` takes its largest over: those of the `BEFORE` seconds up to a sample, by the guard's blocks. */
export const peakReach = (rate) => Math.max(1, pyRound(BEFORE / (blockLength(rate) / rate)));

/** For each sample, an event's largest sample at `amount` 1: `SHARE` of the larger of `clipPeak` and `QUIET_PEAK`. */
export function reference(sound, rate) {
  const peak = clipPeak(sound, rate);
  for (let n = 0; n < peak.length; n++) peak[n] = SHARE * Math.max(peak[n], QUIET_PEAK);
  return peak;
}

/** The gains of the left and the right ear for a place `side` from -1 (left) to 1 (right): equal power, nearer ear at 1. */
export function pan(side) {
  const angle = (side + 1.0) * Math.PI / 4.0;
  const left = Math.cos(angle), right = Math.sin(angle);
  const top = Math.max(left, right);
  return [left / top, right / top];
}
