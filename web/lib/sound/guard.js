// The loudness guard of sensorium/sound/guard.py, line for line, in 64-bit numbers: a cap on how loud changed sound can
// get (`CLAUDE.md`, "Sound gets a loudness guard"). The Python's text says what it holds to, what is proven and what is
// not held; this file repeats its arithmetic and nothing more. `render.js` here runs it after the effects, always, and
// nothing in the page switches it off.
//
// A sound here is an array of channels, each a Float64Array of the same length, full scale at 1.0. (The Python's is one
// array of samples by channels: the same numbers, laid out as Web Audio lays them out.)
//
// No Web Audio node is used here, so that it runs in node for the tests and in a worker in the page.

// How far over the input's own loudest the output may go: not at all (`RELATIVE` of the Python).
export const RELATIVE = 1.0;
// The level always allowed, however quiet the input: -30 dB of full scale.
export const QUIET_LEVEL = 10 ** (-30 / 20);
// The sample size always allowed, however quiet the input: -20 dB of full scale.
export const QUIET_PEAK = 10 ** (-20 / 20);
// No sample passes full scale, whatever the input.
export const FULL = 1.0;
// A level is taken over this many blocks, 0.4 seconds.
export const WINDOW_BLOCKS = 80;
// A peak's gain holds for this many blocks after the block that holds it, about 0.2 seconds.
export const HOLD_BLOCKS = 40;
// Beyond this either way a sample is silenced.
export const BEYOND = 1e9;

/** Samples in a block: 5 milliseconds, at least 1. */
export function blockLength(rate) {
  return Math.max(1, Math.floor(rate / 200));
}

/** Refuses what is not a sound: a list of one or more channels, each a Float64Array, all of one length. */
export function checkSound(sound, what = 'samples') {
  if (!Array.isArray(sound) || sound.length < 1 || !sound.every((c) => c instanceof Float64Array) || !sound.every((c) => c.length === sound[0].length)) {
    throw new Error(`${what} must be a list of one or more channels, each a Float64Array of the same length`);
  }
  return sound;
}

/**
 * One Float64Array for each channel, with one value for each block: the mean of the squares of that channel's samples
 * in the block. The last block is filled up with zeros for measuring only (`block_energies`).
 */
export function blockEnergies(sound, rate) {
  const size = sound[0].length;
  const b = blockLength(rate);
  const blocks = Math.ceil(size / b);
  return sound.map((x) => {
    const out = new Float64Array(blocks);
    for (let k = 0; k < blocks; k++) {
      let sum = 0;
      const stop = Math.min(size, (k + 1) * b);
      for (let n = k * b; n < stop; n++) sum += x[n] * x[n];
      out[k] = sum / b;
    }
    return out;
  });
}

/** The mean over the channels of each block's energy (`energies.mean(axis=1)`). */
export function meanOverChannels(energies) {
  const out = new Float64Array(energies[0].length);
  for (let k = 0; k < out.length; k++) {
    let sum = 0;
    for (const e of energies) sum += e[k];
    out[k] = sum / energies.length;
  }
  return out;
}

/** `_windows`: the mean of each value and the 79 before it, values before the first counting as 0, added in the Python's order. */
export function windows(energies) {
  const blocks = energies.length;
  const total = new Float64Array(blocks);
  for (let k = 0; k < WINDOW_BLOCKS; k++) {
    // padded[k + e] is energies[e + k - 79], or 0 before the first.
    const shift = k - (WINDOW_BLOCKS - 1);
    for (let e = Math.max(0, -shift); e < blocks; e++) total[e] += energies[e + shift];
  }
  for (let e = 0; e < blocks; e++) total[e] /= WINDOW_BLOCKS;
  return total;
}

const roots = (values) => values.map(Math.sqrt);

/** For each channel and each block: the level over 0.4 seconds of that channel (`channel_levels`). */
export function channelLevels(sound, rate) {
  return blockEnergies(sound, rate).map((e) => roots(windows(e)));
}

/** For each block: the level over 0.4 seconds of all channels together (`window_levels`). */
export function windowLevels(sound, rate) {
  return roots(windows(meanOverChannels(blockEnergies(sound, rate))));
}

/** `_largest`: the largest value, 0 for none, and 0 where a value is not a number or the largest is not finite. */
function largest(lists) {
  let top = -Infinity;
  let any = false;
  for (const values of lists) {
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (Number.isNaN(v)) return 0;
      any = true;
      if (v > top) top = v;
    }
  }
  if (!any) return 0;
  return Number.isFinite(top) ? top : 0;
}

/** `_largest_sample`: the largest sample size, 0 for none, and 0 where it is not finite. */
function largestSample(sound) {
  let high = -Infinity;
  let low = Infinity;
  for (const x of sound) {
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (Number.isNaN(v)) return 0;
      if (v > high) high = v;
      if (v < low) low = v;
    }
  }
  if (high === -Infinity) return 0;
  const top = Math.max(high, -low);
  return Number.isFinite(top) ? top : 0;
}

/** The caps that sound made from `reference` (the input, before any effect) is held to (`caps`). */
export function caps(reference, rate) {
  checkSound(reference, 'reference');
  const energies = blockEnergies(reference, rate);
  const both = largest([roots(windows(meanOverChannels(energies)))]);
  const single = largest(energies.map((e) => roots(windows(e))));
  const peak = largestSample(reference);
  return {
    cap: Math.max(QUIET_LEVEL, RELATIVE * both),
    channelCap: Math.max(QUIET_LEVEL, RELATIVE * single),
    ceiling: Math.min(FULL, Math.max(QUIET_PEAK, RELATIVE * peak)),
  };
}

/** `_smallest_over`: for each block, the smallest of `values` over `reach` blocks after it, or with `back` before it. */
function smallestOver(values, reach, back) {
  const blocks = values.length;
  const out = values.slice();
  for (let k = 1; k < reach; k++) {
    if (k >= blocks) break;
    if (back) for (let i = k; i < blocks; i++) out[i] = Math.min(out[i], values[i - k]);
    else for (let i = 0; i < blocks - k; i++) out[i] = Math.min(out[i], values[i + k]);
  }
  return out;
}

const smallest = (values) => values.reduce((a, b) => Math.min(a, b), Infinity);

/**
 * `_apply_gains`: multiplies every channel in place by the gain line of `perBlock`. The gain at the edge between two
 * blocks is the smaller of the two, and a sample's gain runs in a straight line between the edges of its block, read
 * as `numpy.interp` reads it.
 */
function applyGains(sound, perBlock, rate) {
  const b = blockLength(rate);
  const blocks = perBlock.length;
  const edges = new Float64Array(blocks + 1);
  for (let i = 0; i <= blocks; i++) edges[i] = Math.min(i === 0 ? 1.0 : perBlock[i - 1], i === blocks ? 1.0 : perBlock[i]);
  const size = sound[0].length;
  for (let n = 0; n < size; n++) {
    const x = n / b;
    let gain;
    if (x >= blocks) gain = edges[blocks];
    else {
      const j = Math.floor(x);
      gain = x === j ? edges[j] : (edges[j + 1] - edges[j]) * (x - j) + edges[j];
    }
    for (const channel of sound) channel[n] *= gain;
  }
}

/**
 * Holds `samples` to `limits` (the caps `caps` worked out from the input before any effect ran), or to the caps of
 * `reference`, and returns the result and what was done, as `guard` of the Python does:
 * `{ samples, notFinite, cap, channelCap, ceiling, levelGain, peakGain }`. Exactly one of `reference` and `limits` is
 * given. `samples` is copied and never written into.
 */
export function guard(samples, rate, { reference = null, limits = null } = {}) {
  if ((reference === null) === (limits === null)) throw new Error('give the guard exactly one of reference and limits');
  checkSound(samples);
  if (limits === null) limits = caps(reference, rate);
  const x = samples.map((c) => Float64Array.from(c));
  // 1. What is not a number becomes silence.
  let notFinite = 0;
  for (const c of x) {
    for (let i = 0; i < c.length; i++) {
      if (!Number.isFinite(c[i]) || Math.abs(c[i]) > BEYOND) {
        c[i] = 0;
        notFinite += 1;
      }
    }
  }
  let levelGain = 1.0;
  let peakGain = 1.0;
  const size = x[0].length;
  if (size) {
    const b = blockLength(rate);
    const blocks = Math.ceil(size / b);

    // 3. The level step.
    const energies = blockEnergies(x, rate);
    const both = roots(windows(meanOverChannels(energies)));
    const perChannel = energies.map((e) => roots(windows(e)));
    const need = new Float64Array(blocks);
    for (let k = 0; k < blocks; k++) {
      let single = -Infinity;
      for (const levels of perChannel) single = Math.max(single, levels[k]);
      const forBoth = both[k] > limits.cap ? limits.cap / Math.max(both[k], 1e-300) : 1.0;
      const forOne = single > limits.channelCap ? limits.channelCap / Math.max(single, 1e-300) : 1.0;
      need[k] = Math.min(forBoth, forOne);
    }
    const allowed = smallestOver(need, WINDOW_BLOCKS, false);
    if (smallest(allowed) < 1.0) {
      applyGains(x, allowed, rate);
      levelGain = smallest(allowed);
    }

    // 4. The peak step, on the result of the level step.
    const peaks = new Float64Array(blocks);
    for (let k = 0; k < blocks; k++) {
      let top = -Infinity;
      let bottom = Infinity;
      const stop = Math.min(size, (k + 1) * b);
      for (const c of x) {
        for (let n = k * b; n < stop; n++) {
          if (c[n] > top) top = c[n];
          if (c[n] < bottom) bottom = c[n];
        }
      }
      peaks[k] = Math.max(top, -bottom);
    }
    const needed = peaks.map((p) => (p > limits.ceiling ? limits.ceiling / Math.max(p, 1e-300) : 1.0));
    const held = smallestOver(needed, HOLD_BLOCKS + 1, true);
    if (smallest(held) < 1.0) {
      applyGains(x, held, rate);
      for (const c of x) for (let i = 0; i < c.length; i++) c[i] = Math.min(Math.max(c[i], -limits.ceiling), limits.ceiling);
      peakGain = smallest(held);
    }
  }
  return { samples: x, notFinite, cap: limits.cap, channelCap: limits.channelCap, ceiling: limits.ceiling, levelGain, peakGain };
}
