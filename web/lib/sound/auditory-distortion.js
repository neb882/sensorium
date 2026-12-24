// Auditory distortion in four parts: a wavering pitch, a swept comb, trailing echoes and a distant room. The arithmetic of
// sensorium/sound/effects/auditory_distortion.py, line for line in 64-bit numbers; its text says what the effect is built
// to and why no part is louder by itself. The parts run in the Python's order, the waver, then the comb, then the echo,
// then the room, each on what the one before gave, and a part whose strength is 0 at every sample is skipped. For each
// channel on its own, with every value read at its own sample `n` of a clip at `rate` samples a second, `x` a part's
// input, `y` its output, and every sample before the clip 0:
//
//     read(s, d) = (1 - f) * s[n - k] + f * s[n - k - 1]          k = floor(d), f = d - k
//
// The waver (`waver` in cents, `pace` swings a second):
//     depth[n] = (2 ** (waver[n] / 1200) - 1) / (2 * pi * pace[n])
//     d[n]     = depth[n] * rate * (1 + sin(2 * pi * pace[n] * n / rate)),   y[n] = read(x, d[n])
// The comb (`mix`, `feedback`, `delay` in milliseconds, `sweep`, and `rate` as `speed`, sweeps a second):
//     d[n] = max(1, delay[n] / 1000 * rate * (1 + sweep[n] * sin(2 * pi * speed[n] * n / rate)))
//     c[n] = (1 - feedback[n]) * x[n] + feedback[n] * read(c, d[n]),   y[n] = (1 - mix[n]) * x[n] + mix[n] * c[n]
// The echo (`echo`, `gap` in milliseconds, `repeats`):
//     d[n] = max(1, gap[n] / 1000 * rate)
//     e[n] = (1 - repeats[n]) * read(x, d[n]) + repeats[n] * read(e, d[n]),   y[n] = (1 - echo[n]) * x[n] + echo[n] * e[n]
// The room (`room`, `decay` in seconds, `damping`): eight feedback combs side by side, each with a one-pole average in
// its loop, and their mean:
//     D    = max(1, floor(ms * rate / 1000 + 0.5))                  ms from ROOM_DELAYS, ROOM_SPREAD longer for channel 1
//     g[n] = 10 ** (-3 * D / (decay[n] * rate)),   a[n] = (0.4 * damping[n]) ** (44100 / rate)
//     l[n] = (1 - a[n]) * c[n - D] + a[n] * l[n - 1],   c[n] = (1 - g[n]) * x[n] + g[n] * l[n]
//     r[n] = (c_0[n] + ... + c_7[n]) / 8,   y[n] = (1 - room[n]) * x[n] + room[n] * r[n]
//
// The Python keeps only the samples a delay can reach from one piece to the next; this keeps the whole of each copy, which
// reads the same samples.
//
// The distortion starts over (AU-11): one envelope `e`, from 0 to 1, worked on the effect's input, scales the strengths
// `mix`, `echo` and `room` by `1 - follow + follow * e` before the parts run (not the waver: see the Python's text). It falls to 0 in a straight line
// over 30 ms when a band of the sound (split at 300 and 2500 Hz) rises `jump` dB over its average of about a second, or
// the whole sound falls as far under it, and then builds as `1 - exp(-t / build)`. At `follow` 0 nothing changes.

export const name = 'auditory-distortion';

// Samples worked at once, as the Python's `CHUNK`. It changes no sample.
export const CHUNK = 65536;

// The room's comb delays for the first channel, in milliseconds, and how much longer each is for the second channel.
export const ROOM_DELAYS = [25.3, 26.9, 29.0, 30.7, 32.2, 33.8, 35.3, 36.7];
export const ROOM_SPREAD = 0.52;

/** `room_delays`: the room's eight comb delays in whole samples for a channel. */
export function roomDelays(rate, channel) {
  const extra = channel % 2 ? ROOM_SPREAD : 0.0;
  return ROOM_DELAYS.map((ms) => Math.max(1, Math.floor((ms + extra) * rate / 1000.0 + 0.5)));
}

/** `read(s, d)` at sample `n`: a straight-line mix of the two samples `d` back, with samples before the clip 0. */
function read(s, n, d) {
  const k = Math.floor(d);
  const f = d - k;
  const at = n - k;
  const near = at >= 0 ? s[at] : 0.0;
  const far = at >= 1 ? s[at - 1] : 0.0;
  return (1.0 - f) * near + f * far;
}

/** `_on`: a part runs unless its strength is 0 at every sample. */
function on(values, strength, size) {
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    if (values.one(strength, start, stop).some((v) => v !== 0.0)) return true;
  }
  return false;
}

/** `_waver`: the sound read through a delay that swings slowly. */
function waver(sound, values, rate) {
  const size = sound[0].length;
  const out = sound.map(() => new Float64Array(size));
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const w = values.one('waver', start, stop);
    const pace = values.one('pace', start, stop);
    for (let i = 0, n = start; n < stop; i++, n++) {
      const depth = (2.0 ** (w[i] / 1200.0) - 1.0) / (2.0 * Math.PI * pace[i]);
      const d = depth * rate * (1.0 + Math.sin(2.0 * Math.PI * pace[i] * n / rate));
      sound.forEach((x, c) => { out[c][n] = read(x, n, d); });
    }
  }
  return out;
}

/** `kept`: `keep`'s scale of a changed copy whose power for white noise is `power` times its input's (AU-15). */
export function kept(power, keep) {
  return 1.0 + keep * (1.0 / Math.sqrt(power) - 1.0);
}

/** `loop_power`: the comb's copy, fed back at `g` through a read between samples whose share is `c`. */
export function loopPower(g, c) {
  const big = 1.0 - g * g + g * g * c;
  return (1.0 - g) * (1.0 - g) / Math.sqrt(big * big - g ** 4 * c * c);
}

/** `echo_power`: the echo's copy, its input read between samples as its loop is. */
export function echoPower(r, c) {
  if (r < 1e-6) return 1.0 - c;
  const big = 1.0 - r * r + r * r * c;
  return (1.0 - r) * (1.0 - r) / (r * r) * (1.0 / Math.sqrt(big * big - r ** 4 * c * c) - 1.0);
}

/** `read_share`: `2 * f * (1 - f)` of a delay of `d` samples. */
export function readShare(d) {
  const f = d - Math.floor(d);
  return 2.0 * f * (1.0 - f);
}

/** `sweep_share`: the comb's `c`, 1/3 for a sweep across a whole sample or more, the middle's below, a line between. */
export function sweepShare(delay, sweep, rate) {
  const middle = delay / 1000.0 * rate;
  const t = Math.min(sweep * middle, 1.0);
  return (1.0 - t) * readShare(middle) + t / 3.0;
}

/** `room_power`: the room's tail, the mean of combs with loop gains `gains` at one sample and the average's share `a`. */
export function roomPower(gains, a) {
  let first = 0.0;
  let tails = 0.0;
  gains.forEach((g, j) => {
    const k = g * g * (1.0 - a) * (1.0 - a);
    const b = 1.0 + a * a - k;
    const tail = (1.0 - g) * (1.0 - g) * k / Math.sqrt(b * b - 4.0 * a * a);
    first = j === 0 ? 1.0 - g : first + (1.0 - g);
    tails = j === 0 ? tail : tails + tail;
  });
  return (first * first + tails) / (gains.length * gains.length);
}

/** `_combed`: the sound mixed with a copy of itself fed back through a short delay that sweeps. */
function combed(sound, values, rate) {
  const size = sound[0].length;
  const out = sound.map(() => new Float64Array(size));
  const copies = sound.map(() => new Float64Array(size));
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const v = values.chunk(start, stop);
    const d = new Float64Array(stop - start);
    for (let i = 0, n = start; n < stop; i++, n++) {
      d[i] = Math.max(v.delay[i] / 1000.0 * rate * (1.0 + v.sweep[i] * Math.sin(2.0 * Math.PI * v.rate[i] * n / rate)), 1.0);
    }
    sound.forEach((x, ch) => {
      const c = copies[ch];
      const y = out[ch];
      // `keep`'s scale is worked out again only when one of its inputs changes: the same lines, so the same numbers.
      let kg = NaN, kd = NaN, ks = NaN, kk = NaN, scale = 1.0;
      for (let i = 0, n = start; n < stop; i++, n++) {
        const g = v.feedback[i];
        c[n] = (1.0 - g) * x[n] + g * read(c, n, d[i]);
        const m = v.mix[i];
        const k = v.keep[i];
        if (k !== 0.0 && (g !== kg || v.delay[i] !== kd || v.sweep[i] !== ks || k !== kk)) {
          kg = g; kd = v.delay[i]; ks = v.sweep[i]; kk = k;
          scale = kept(loopPower(g, sweepShare(kd, ks, rate)), k);
        }
        y[n] = (1.0 - m) * x[n] + m * (k !== 0.0 ? c[n] * scale : c[n]);
      }
    });
  }
  return out;
}

/** `_echoed`: copies of the sound trail after it, `gap` apart, each `repeats` times the one before. */
function echoed(sound, values, rate) {
  const size = sound[0].length;
  const out = sound.map(() => new Float64Array(size));
  const copies = sound.map(() => new Float64Array(size));
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const gap = values.one('gap', start, stop);
    const repeats = values.one('repeats', start, stop);
    const echo = values.one('echo', start, stop);
    const keep = values.one('keep', start, stop);
    sound.forEach((x, ch) => {
      const e = copies[ch];
      const y = out[ch];
      let kr = NaN, kd = NaN, kk = NaN, scale = 1.0;
      for (let i = 0, n = start; n < stop; i++, n++) {
        const d = Math.max(gap[i] / 1000.0 * rate, 1.0);
        const r = repeats[i];
        e[n] = (1.0 - r) * read(x, n, d) + r * read(e, n, d);
        const m = echo[i];
        if (keep[i] !== 0.0 && (r !== kr || d !== kd || keep[i] !== kk)) {
          kr = r; kd = d; kk = keep[i];
          scale = kept(echoPower(r, readShare(d)), kk);
        }
        y[n] = (1.0 - m) * x[n] + m * (keep[i] !== 0.0 ? e[n] * scale : e[n]);
      }
    });
  }
  return out;
}

/** `f` of every value, worked out again only where the value is not the one before it (AU-24): the same numbers as `values.map(f)`. */
function mapHeld(values, f) {
  let at = NaN, got = 0.0;
  return values.map((v) => {
    if (v !== at) { at = v; got = f(v); }
    return got;
  });
}

/** `_roomed`: the sound smeared into a long, dull tail by eight damped feedback combs side by side. */
function roomed(sound, values, rate) {
  const size = sound[0].length;
  const sets = sound.map((_, c) => roomDelays(rate, c));
  const combs = sets.map((set) => set.map(() => new Float64Array(size)));
  const lasts = sets.map((set) => set.map(() => 0.0));
  const out = sound.map(() => new Float64Array(size));
  for (let start = 0; start < size; start += CHUNK) {
    const stop = Math.min(start + CHUNK, size);
    const decay = values.one('decay', start, stop);
    const damping = values.one('damping', start, stop);
    const room = values.one('room', start, stop);
    const keep = values.one('keep', start, stop);
    const a = mapHeld(damping, (v) => (0.4 * v) ** (44100.0 / rate));
    const gains = new Map();
    for (const delay of new Set(sets.flat())) gains.set(delay, mapHeld(decay, (v) => 10.0 ** (-3.0 * delay / (v * rate))));
    sound.forEach((x, ch) => {
      const total = new Float64Array(stop - start);
      sets[ch].forEach((delay, j) => {
        const c = combs[ch][j];
        const g = gains.get(delay);
        let last = lasts[ch][j];
        for (let i = 0, n = start; n < stop; i++, n++) {
          last = (1.0 - a[i]) * (n >= delay ? c[n - delay] : 0.0) + a[i] * last;
          c[n] = (1.0 - g[i]) * x[n] + g[i] * last;
        }
        lasts[ch][j] = last;
        // The combs are added in order, the first on its own, as the Python adds them.
        if (j === 0) total.set(c.subarray(start, stop));
        else for (let i = 0, n = start; n < stop; i++, n++) total[i] += c[n];
      });
      const y = out[ch];
      let kdecay = NaN, ka = NaN, kk = NaN, scale = 1.0;
      for (let i = 0, n = start; n < stop; i++, n++) {
        const m = room[i];
        const tail = total[i] / ROOM_DELAYS.length;
        // The gains depend on `decay` alone, so `decay`, `a` and `keep` decide the scale.
        if (keep[i] !== 0.0 && (decay[i] !== kdecay || a[i] !== ka || keep[i] !== kk)) {
          kdecay = decay[i]; ka = a[i]; kk = keep[i];
          scale = kept(roomPower(sets[ch].map((delay) => gains.get(delay)[i]), ka), kk);
        }
        y[n] = (1.0 - m) * x[n] + m * (keep[i] !== 0.0 ? tail * scale : tail);
      }
    });
  }
  return out;
}

// The envelope (AU-11): the distortion starts over when a sound changes. The Python module's text writes out every line;
// these are the same lines, with the block sums added in the same order (sample by sample, channel by channel within
// each), so that the same blocks count as changes.
export const LOW_CORNER = 300.0;
export const HIGH_CORNER = 2500.0;
export const SLOW = 1.0;
export const FALL = 0.03;
export const FOLLOWING = ['mix', 'echo', 'room'];

/** The guard's block: 5 milliseconds, at least 1 sample (`block_length` of sensorium/sound/guard.py). */
const blockLength = (rate) => Math.max(1, Math.floor(rate / 200));

/** `changes`: for each block of the guard's length, true where the block holds a change. Block 0 never does. */
export function changes(sound, jump, rate) {
  const size = sound[0].length;
  const channels = sound.length;
  const length = blockLength(rate);
  const count = Math.ceil(size / length);
  const aLow = 1.0 - Math.exp(-2.0 * Math.PI * LOW_CORNER / rate);
  const aHigh = 1.0 - Math.exp(-2.0 * Math.PI * HIGH_CORNER / rate);
  const c = 1.0 - Math.exp(-length / (rate * SLOW));
  const p = new Float64Array(channels);
  const q = new Float64Array(channels);
  const found = new Uint8Array(count);
  let averages = null;
  for (let k = 0; k < count; k++) {
    const start = k * length;
    const stop = Math.min(start + length, size);
    let low = 0.0, middle = 0.0, high = 0.0, whole = 0.0;
    for (let n = start; n < stop; n++) {
      for (let ch = 0; ch < channels; ch++) {
        const x = sound[ch][n];
        const pc = p[ch] + aLow * (x - p[ch]);
        const qc = q[ch] + aHigh * (x - q[ch]);
        p[ch] = pc;
        q[ch] = qc;
        const b = qc - pc;
        const h = x - qc;
        low += pc * pc;
        middle += b * b;
        high += h * h;
        whole += x * x;
      }
    }
    const n = (stop - start) * channels;
    const levels = [low / n, middle / n, high / n, whole / n];
    if (averages === null) {
      averages = levels;
      continue;
    }
    const j = 10.0 ** (jump[stop - 1] / 10.0);
    const rose = levels[0] > j * averages[0] || levels[1] > j * averages[1] || levels[2] > j * averages[2];
    found[k] = rose || levels[3] < averages[3] / j ? 1 : 0;
    averages = averages.map((a, i) => a + c * (levels[i] - a));
  }
  return found;
}

/** `envelope`: `e[n]` of the Python module's text, from 0 to 1, one for each sample. */
export function envelope(sound, values, rate) {
  const size = sound[0].length;
  const length = blockLength(rate);
  const found = changes(sound, values.one('jump', 0, size), rate);
  const build = values.one('build', 0, size);
  const step = 1.0 / (FALL * rate);
  const out = new Float64Array(size);
  let e = 0.0;
  let falling = false;
  for (let n = 0; n < size; n++) {
    if (n % length === 0 && n > 0 && found[n / length - 1]) falling = true;
    if (falling) {
      e -= step;
      if (e <= 0.0) {
        e = 0.0;
        falling = false;
      }
    } else {
      e += (1.0 - e) * (1.0 - Math.exp(-1.0 / (build[n] * rate)));
    }
    out[n] = e;
  }
  return out;
}

/**
 * `followed`: the values with each part's strength multiplied by `1 - follow + follow * e`, or `values` itself where
 * `follow` is 0 at every sample. The result answers `one` and `chunk` as `values` does.
 */
export function followed(sound, values, rate) {
  const size = sound[0].length;
  const follow = values.one('follow', 0, size);
  if (follow.every((v) => v === 0.0)) return values;
  const e = envelope(sound, values, rate);
  const factor = new Float64Array(size);
  for (let n = 0; n < size; n++) factor[n] = 1.0 - follow[n] + follow[n] * e[n];
  const scale = (name, got, start) => {
    if (!FOLLOWING.includes(name)) return got;
    for (let i = 0; i < got.length; i++) got[i] = got[i] * factor[start + i];
    return got;
  };
  return {
    one: (name, start, stop) => scale(name, values.one(name, start, stop), start),
    chunk: (start, stop) => {
      const out = values.chunk(start, stop);
      for (const name of FOLLOWING) if (name in out) scale(name, out[name], start);
      return out;
    },
  };
}

/**
 * The changed sound: new Float64Arrays, one for each channel, or `sound` itself where every part is skipped. `sound` is
 * never written into. `values.chunk(start, stop)` gives each parameter's values at those samples and `values.one(name,
 * start, stop)` one parameter's. `render.js` does not call this for an entry that is off.
 */
export function apply(sound, values, { rate }) {
  const size = sound[0].length;
  values = followed(sound, values, rate);
  let out = sound;
  for (const [strength, part] of [['waver', waver], ['mix', combed], ['echo', echoed], ['room', roomed]]) {
    if (on(values, strength, size)) out = part(out, values, rate);
  }
  return out;
}
