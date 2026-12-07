// The loudness guard of sensorium/sound/guard.py, line for line, in 64-bit numbers: a cap on how loud changed sound can
// get (`CLAUDE.md`, "Sound gets a loudness guard"). The Python's text says what it holds to, what is proven and what is
// not held; this file repeats its arithmetic and nothing more. `render.js` here runs it after the effects, always, and
// nothing in the page switches it off.
//
// A sound here is an array of channels, each a Float64Array of the same length, full scale at 1.0. (The Python's is one
// array of samples by channels: the same numbers, laid out as Web Audio lays them out.)
//
// No Web Audio node is used here, so that it runs in node for the tests and in a worker in the page.
//
// The tone step (order AU-07, ported by AU-06b) runs last, as in the Python. Its two filters, `E` (the high band) and `W`
// (the weight for the reference level), run straight through, one sample at a time, from silence. The Python works the
// same recurrences in pieces and segments side by side, which its own tests hold to a loop over single samples within
// 1e-12 of the loudest value; this file is that loop.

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

// The tone step. The high band's corner, in hertz: a Butterworth high-pass of two poles (`TONE_CORNER`).
export const TONE_CORNER = 1250.0;
// The weight's corner for the reference level, in hertz: a one-pole high-pass (`WEIGHT_CORNER`).
export const WEIGHT_CORNER = 500.0;
// How far under the weighted reference level a tone may be: 12 dB (`TONE_UNDER`).
export const TONE_UNDER = 10 ** (-12 / 20);
// The high band's level always allowed, however quiet the input: -42 dB of full scale (`TONE_QUIET`).
export const TONE_QUIET = QUIET_LEVEL * TONE_UNDER;
// The held level is taken over this many blocks, 8 seconds (`HELD_BLOCKS`).
export const HELD_BLOCKS = 1600;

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

/** `tone_step_runs`: whether the tone step can work at this rate, the 1250 Hz corner under half the rate. */
export function toneStepRuns(rate) {
  return rate > 2 * TONE_CORNER;
}

/** `high_band_coefficients`: `[b0, b1, b2, a1, a2]` of `E`, a Butterworth high-pass of two poles at `TONE_CORNER`. */
export function highBandCoefficients(rate) {
  const k = Math.tan(Math.PI * TONE_CORNER / rate);
  const n = 1.0 / (1.0 + Math.sqrt(2.0) * k + k * k);
  return [n, -2.0 * n, n, 2.0 * (k * k - 1.0) * n, (1.0 - Math.sqrt(2.0) * k + k * k) * n];
}

/** `weight_coefficients`: `[b0, b1, b2, a1, a2]` of `W`, a one-pole high-pass at `WEIGHT_CORNER`; `b2` and `a2` are 0. */
export function weightCoefficients(rate) {
  const k = Math.tan(Math.PI * WEIGHT_CORNER / rate);
  return [1.0 / (1.0 + k), -1.0 / (1.0 + k), 0.0, (k - 1.0) / (1.0 + k), 0.0];
}

/**
 * `band_energies`: `blockEnergies` of the sound run through the filter of `coefficients`, with silence before the start:
 * `y[i] = b0 * x[i] + b1 * x[i - 1] + b2 * x[i - 2] - a1 * y[i - 1] - a2 * y[i - 2]`, straight through, one sample at a
 * time. No filtered array of the sound's size is made.
 */
export function bandEnergies(sound, rate, coefficients) {
  const [b0, b1, b2, a1, a2] = coefficients;
  const size = sound[0].length;
  const b = blockLength(rate);
  const blocks = Math.ceil(size / b);
  return sound.map((x) => {
    const out = new Float64Array(blocks);
    let x1 = 0.0, x2 = 0.0, y1 = 0.0, y2 = 0.0;
    for (let k = 0; k < blocks; k++) {
      let sum = 0;
      const stop = Math.min(size, (k + 1) * b);
      for (let n = k * b; n < stop; n++) {
        const v = x[n];
        const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = v; y2 = y1; y1 = y;
        sum += y * y;
      }
      out[k] = sum / b;
    }
    return out;
  });
}

/**
 * `chain_energies` (FX-56): `blockEnergies` of the sound run through the filter of `first` and then through the filter of
 * `second`, each with silence before the start. Beside `bandEnergies` and not in place of it: the guard uses neither.
 */
export function chainEnergies(sound, rate, first, second) {
  const [b0, b1, b2, a1, a2] = first;
  const [c0, c1, c2, d1, d2] = second;
  const size = sound[0].length;
  const b = blockLength(rate);
  const blocks = Math.ceil(size / b);
  return sound.map((x) => {
    const out = new Float64Array(blocks);
    let x1 = 0.0, x2 = 0.0, y1 = 0.0, y2 = 0.0;
    let u1 = 0.0, u2 = 0.0, z1 = 0.0, z2 = 0.0;
    for (let k = 0; k < blocks; k++) {
      let sum = 0;
      const stop = Math.min(size, (k + 1) * b);
      for (let n = k * b; n < stop; n++) {
        const v = x[n];
        const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = v; y2 = y1; y1 = y;
        const z = c0 * y + c1 * u1 + c2 * u2 - d1 * z1 - d2 * z2;
        u2 = u1; u1 = y; z2 = z1; z1 = z;
        sum += z * z;
      }
      out[k] = sum / b;
    }
    return out;
  });
}

/**
 * `_held_windows`: for each 8-second window, each channel's mean energy. The windows of `HELD_BLOCKS` blocks that end on
 * block 1599 and after, as the mean of 20 windows of 80 (`short`, each channel's `windows`), or one window of the whole
 * clip where it is shorter than 8 seconds (the mean over its length).
 */
export function heldWindows(energies, short, size, b) {
  const blocks = energies[0].length;
  if (size < HELD_BLOCKS * b) {
    return energies.map((e) => {
      let sum = 0;
      for (let k = 0; k < blocks; k++) sum += e[k];
      return Float64Array.of((sum * b) / size);
    });
  }
  const parts = HELD_BLOCKS / WINDOW_BLOCKS;
  const first = HELD_BLOCKS - 1;
  return short.map((w) => {
    const total = new Float64Array(blocks - first);
    for (let k = 0; k < parts; k++) {
      const from = first - k * WINDOW_BLOCKS;
      for (let i = 0; i < total.length; i++) total[i] += w[from + i];
    }
    for (let i = 0; i < total.length; i++) total[i] /= parts;
    return total;
  });
}

/** For each window, the root of the largest over the channels (`np.sqrt(x.max(axis=1))`, a value that is no number wins). */
function loudestChannel(perChannel) {
  const out = new Float64Array(perChannel[0].length);
  for (let i = 0; i < out.length; i++) {
    let top = -Infinity;
    for (const values of perChannel) {
      const v = values[i];
      if (Number.isNaN(v) || Number.isNaN(top)) top = NaN;
      else if (v > top) top = v;
    }
    out[i] = Math.sqrt(top);
  }
  return out;
}

/** `_band_levels`: the loudest single channel's level of every 0.4-second window and of every 8-second window. */
function bandLevels(energies, size, b) {
  const short = energies.map(windows);
  const held = heldWindows(energies, short, size, b);
  return { short: loudestChannel(short), held: loudestChannel(held) };
}

/**
 * `tone_levels`: the loudest 0.4-second and 8-second level of `E(sound)`, the loudest single channel's, as
 * `{ short, held }`. Both 0 for no samples and for a rate of 2500 or below.
 */
export function toneLevels(sound, rate) {
  checkSound(sound);
  if (!sound[0].length || !toneStepRuns(rate)) return { short: 0.0, held: 0.0 };
  const { short, held } = bandLevels(bandEnergies(sound, rate, highBandCoefficients(rate)), sound[0].length, blockLength(rate));
  return { short: largest([short]), held: largest([held]) };
}

/** `_tone_caps`: `{ toneCap, heldCap }` from the input, infinity at a rate of 2500 or below. */
function toneCaps(reference, rate) {
  if (!toneStepRuns(rate)) return { toneCap: Infinity, heldCap: Infinity };
  const size = reference[0].length;
  if (!size) return { toneCap: TONE_QUIET, heldCap: TONE_QUIET };
  const { short, held } = toneLevels(reference, rate);
  const weighted = bandEnergies(reference, rate, weightCoefficients(rate));
  const reach = largest([bandLevels(weighted, size, blockLength(rate)).held]);
  const floor = Math.max(reach * TONE_UNDER, TONE_QUIET);
  return { toneCap: Math.max(short, floor), heldCap: Math.max(held, floor) };
}

/**
 * The caps that sound made from `reference` (the input, before any effect) is held to (`caps`):
 * `{ cap, channelCap, ceiling, toneCap, heldCap }`. The last two are the tone step's (the Python's module text, "The
 * tone step"), infinity at a rate of 2500 or below.
 */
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
    ...toneCaps(reference, rate),
  };
}

/** `_smallest_over`: for each block, the smallest of `values` over `reach` blocks after it, or with `back` before it. */
export function smallestOver(values, reach, back) {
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
export function applyGains(sound, perBlock, rate) {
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

/** `_over`: the gain each window needs to come to `cap`, `cap / level` where the level is over it and 1 elsewhere. */
const over = (levels, cap) => levels.map((level) => (level > cap ? cap / Math.max(level, 1e-300) : 1.0));

/**
 * `_tone_step`: the tone step, in place on `x`. Where a window of the high band `E` is over `toneCap` (0.4 seconds) or
 * `heldCap` (8 seconds), the gain line of the smallest need of every window over a block multiplies every channel; then,
 * where `E` of that is still over, one constant multiplies the whole clip. Returns the smallest gain used, the constant
 * included, 1.0 if it did nothing.
 */
function toneStep(x, rate, limits) {
  const size = x[0].length;
  if (!size || !toneStepRuns(rate)) return 1.0;
  const b = blockLength(rate);
  const blocks = Math.ceil(size / b);
  const coefficients = highBandCoefficients(rate);
  let levels = bandLevels(bandEnergies(x, rate, coefficients), size, b);
  const need = smallestOver(over(levels.short, limits.toneCap), WINDOW_BLOCKS, false);
  const heldNeed = over(levels.held, limits.heldCap);
  if (heldNeed.length === 1) {
    // One window of the whole clip, over every block.
    for (let k = 0; k < blocks; k++) need[k] = Math.min(need[k], heldNeed[0]);
  } else {
    // The windows that end on block 1599 and after.
    const ends = new Float64Array(blocks).fill(1.0);
    ends.set(heldNeed, HELD_BLOCKS - 1);
    const reach = smallestOver(ends, HELD_BLOCKS, false);
    for (let k = 0; k < blocks; k++) need[k] = Math.min(need[k], reach[k]);
  }
  const gain = smallest(need);
  if (gain >= 1.0) return 1.0;
  applyGains(x, need, rate);
  // The filter has memory, so the moving gain need not have lowered every window of the band by its own size.
  levels = bandLevels(bandEnergies(x, rate, coefficients), size, b);
  const trim = Math.min(1.0, smallest(over(levels.short, limits.toneCap)), smallest(over(levels.held, limits.heldCap)));
  if (trim < 1.0) for (const c of x) for (let i = 0; i < c.length; i++) c[i] *= trim;
  return gain * trim;
}

/**
 * Holds `samples` to `limits` (the caps `caps` worked out from the input before any effect ran), or to the caps of
 * `reference`, and returns the result and what was done, as `guard` of the Python does:
 * `{ samples, notFinite, cap, channelCap, ceiling, levelGain, peakGain, toneGain }`. Exactly one of `reference` and
 * `limits` is given. `samples` is copied and never written into. The steps run in the Python's order: what is not a number
 * becomes silence, the level step, the peak step, and the tone step last.
 */
export function guard(samples, rate, { reference = null, limits = null } = {}) {
  if ((reference === null) === (limits === null)) throw new Error('give the guard exactly one of reference and limits');
  checkSound(samples);
  // Caps given with three values get the tone step's floor for the other two, as the Python's `Caps` built by hand does.
  limits = limits === null ? caps(reference, rate) : { toneCap: TONE_QUIET, heldCap: TONE_QUIET, ...limits };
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
  // 5. The tone step, on the result of the peak step.
  const toneGain = toneStep(x, rate, limits);
  return { samples: x, notFinite, cap: limits.cap, channelCap: limits.channelCap, ceiling: limits.ceiling, levelGain, peakGain, toneGain };
}

// Levelling (order AU-16, `level` of sensorium/sound/guard.py, whose text says what it is). The level a clip is brought to,
// in dB of full scale; the largest sample after it; the most it may raise a clip; the gate under which a block is not
// counted; and a block's length in seconds. All guessed.
export const LEVEL_TARGET = -23;
export const LEVEL_PEAK = -1;
export const LEVEL_MOST = 24;
export const LEVEL_GATE = -70;
export const LEVEL_BLOCK = 0.4;

/**
 * The one gain that levels the whole clip (`level_gain` of the Python): blocks of `round(0.4 * rate)` samples side by side,
 * the last part block dropped unless the clip is shorter than one block; a block's power the mean of its squares over its
 * samples and every channel; blocks above -70 dB kept, and their mean power the clip's level. The gain brings that level
 * to -23 dB, but no higher than puts the largest sample at -1 dB, by no more than +24 dB, and never below 1. With no block
 * kept, or a largest sample of 0, it is 1. A sample that is not finite counts as 0.
 */
export function levelGain(sound, rate) {
  checkSound(sound);
  const size = sound[0].length;
  const channels = sound.length;
  const block = Math.max(1, Math.round(LEVEL_BLOCK * rate));
  const length = size >= block ? block : size;
  const blocks = size >= block ? Math.floor(size / block) : (size ? 1 : 0);
  const gate = 10 ** (LEVEL_GATE / 10);
  const finite = (v) => (Number.isFinite(v) ? v : 0);
  let kept = 0;
  let count = 0;
  for (let k = 0; k < blocks; k++) {
    let sum = 0;
    for (let n = k * length; n < (k + 1) * length; n++) for (let c = 0; c < channels; c++) { const v = finite(sound[c][n]); sum += v * v; }
    const power = sum / (length * channels);
    if (power > gate) { kept += power; count += 1; }
  }
  let peak = 0;
  for (const x of sound) for (let n = 0; n < size; n++) { const v = Math.abs(finite(x[n])); if (v > peak) peak = v; }
  if (!count || peak === 0) return 1.0;
  const level = 10 * Math.log10(kept / count);
  const gain = Math.min(10 ** ((LEVEL_TARGET - level) / 20), 10 ** (LEVEL_PEAK / 20) / peak, 10 ** (LEVEL_MOST / 20));
  return Math.max(1.0, gain);
}

/**
 * `{ samples, gain }`: the clip times the one gain of `levelGain`, as new channels, or the very list given where the gain is
 * 1. Levelling is a change of volume, not an effect: it comes before the effects and before `caps`.
 */
export function level(sound, rate) {
  const gain = levelGain(sound, rate);
  if (gain === 1.0) return { samples: sound, gain };
  return { samples: sound.map((x) => x.map((v) => v * gain)), gain };
}
