// The change from one track to another while it plays, under the loudness guard. No Web Audio node is used here.
//
// The page plays one track at a time (`player.js`). When the settings change, the new track comes in at a place `at` in
// the clip with a short crossfade. What is heard is then the old track up to `at`, the two mixed over `fade` seconds, and
// the new track after: one more sound, and it is held to the caps of the input, so that the crossfade too is never louder
// than the video's own loudest moment. [Two tracks each under the caps can, mixed, have a stretch of 0.4 seconds over
// them: the loud part of one beside the loud part of the other.] It is held in two parts.
//
// 1. The guard of the stretch round the crossfade. It is worked out over a stretch from `BEFORE` seconds before the
//    crossfade to `AFTER` seconds after it, starting on a line between the guard's blocks, and the rest is copied from the
//    two tracks. Every window of 0.4 seconds that ends before the crossfade is the old track's, and every one that starts
//    after it the new track's, each already under the caps, so the guard asks for no gain below 1 there. A gain below 1
//    asked for by a window that holds the crossfade reaches back 80 blocks (0.4 seconds) and one more for the line
//    between blocks, and forward through the hold of 40 blocks (0.2 seconds) and the window itself. That gives the level,
//    the peak and the high band's 0.4-second windows of the guard of the whole sound, to rounding (1e-12). The guard's
//    held windows of 8 seconds are left out of it (`heldCap` is infinite there): a stretch of 1.5 seconds would be judged
//    as one window and held far lower than an 8-second window needs.
// 2. The hold of the 8-second windows of the high band (`holdAfter`), over the whole sound as it is heard. The tone step's
//    held windows are 8 seconds long (`HELD_BLOCKS`), so a window that holds the change holds 8 seconds of the old track
//    and of the new, and two tracks each under the held cap can be over it heard one after the other [found by AU-06b; a
//    stretch of 8.5 seconds before and 9 after held them, and put the new track in 8.75 seconds late, so that on a clip
//    shorter than that it never came in (WB-30)]. The hold works forward only: what comes before the stretch is the old
//    track's, already under the cap, so every such window can be met by lowering only what comes after the change. After a
//    change from one held high tone to another, the new sound may come in quieter for up to 8 seconds; nothing heard is
//    ever over a cap. Since it is not the guard of the whole, `web/tests/sound.test.mjs` holds the result to the caps and
//    not to the guard of the whole.

import {
  applyGains, bandEnergies, blockEnergies, blockLength, guard, highBandCoefficients, HELD_BLOCKS, meanOverChannels,
  smallestOver, TONE_QUIET, toneStepRuns, WINDOW_BLOCKS,
} from './guard.js';

// Seconds before and after the crossfade that the guard of the stretch is worked out over: 0.5 for the level and peak
// steps, and 1 for the hold that follows them.
export const BEFORE = 0.5;
export const AFTER = 1.0;
// The crossfade's length, in seconds. Guessed.
export const FADE = 0.05;
// How far over a cap a window may be before the hold acts on it: rounding, in energy.
const TOLERANCE = 1e-13;
// How many times the hold is worked out again where the filter's memory leaves a window over, before the constant.
const PASSES = 3;
// The blocks the filter of the high band takes to forget where it started, 1 second. Guessed.
const SETTLE = 200;

/**
 * The sound heard when `next` comes in after `previous` at the sample `at`, mixed over `fade` samples, before the guard:
 * one Float64Array a channel. Both are lists of channels of one length.
 */
export function joined(previous, next, at, fade) {
  return previous.map((old, c) => {
    const neu = next[c];
    const out = new Float64Array(old.length);
    for (let n = 0; n < out.length; n++) {
      if (n < at) out[n] = old[n];
      else if (n >= at + fade) out[n] = neu[n];
      else {
        const g = (n - at + 1) / (fade + 1);
        out[n] = (1 - g) * old[n] + g * neu[n];
      }
    }
    return out;
  });
}

/** `prefix[i]` is the sum of the first `i` values. */
function prefixOf(values) {
  const out = new Float64Array(values.length + 1);
  for (let i = 0; i < values.length; i++) out[i + 1] = out[i] + values[i];
  return out;
}

/**
 * The checks the hold makes: each is one kind of window over the sound as heard, with the energies it is measured on,
 * its length in blocks and the cap on its mean energy. `series` are lists of block energies, one for each thing the cap
 * holds (the mean over the channels, or each channel alone, or each channel's high band), `windows(blocks)` gives its
 * windows as [first block, last block] and `reach` how far back from its last block a window holds a block.
 */
function checksOf(samples, rate, limits) {
  const size = samples[0].length;
  const b = blockLength(rate);
  const blocks = Math.ceil(size / b);
  const plain = blockEnergies(samples, rate);
  const checks = [
    { what: 'level', series: [meanOverChannels(plain)], cap2: limits.cap ** 2, len: WINDOW_BLOCKS, reach: WINDOW_BLOCKS },
    { what: 'channel level', series: plain, cap2: limits.channelCap ** 2, len: WINDOW_BLOCKS, reach: WINDOW_BLOCKS },
  ];
  if (toneStepRuns(rate)) {
    const band = bandEnergies(samples, rate, highBandCoefficients(rate));
    checks.push({ what: 'tone', series: band, cap2: limits.toneCap ** 2, len: WINDOW_BLOCKS, reach: WINDOW_BLOCKS });
    checks.push({ what: 'held', series: band, cap2: limits.heldCap ** 2, ...(size < HELD_BLOCKS * b ? { len: size / b, whole: true } : { len: HELD_BLOCKS }), reach: HELD_BLOCKS });
  }
  for (const check of checks) {
    check.prefix = check.series.map(prefixOf);
    // The windows of the guard: of `len` blocks ending on each block (the first ones padded with zeros), or, for the held
    // level, ending on block 1599 and after, or one window of the whole sound when it is under 8 seconds.
    check.first = check.whole ? blocks - 1 : check.what === 'held' ? HELD_BLOCKS - 1 : 0;
    check.last = blocks - 1;
  }
  return { checks, blocks, b };
}

/**
 * The gain that brings the window ending on block `e` to its cap by lowering only the blocks after `f`, the smallest over
 * the check's series: `sqrt((T - O) / N)`, where `O` is the energy of the window's blocks up to and including `f`, `N`
 * that of its blocks after it, and `T` the energy the cap allows the whole window. 1 where the window is not over or
 * holds no block after `f`.
 */
function windowGain(check, e, f) {
  if (e <= f) return 1.0;
  const start = check.whole ? 0 : Math.max(0, e - check.len + 1);
  const allowed = check.cap2 * check.len;
  let gain = 1.0;
  for (const prefix of check.prefix) {
    const total = prefix[e + 1] - prefix[start];
    if (!(total > allowed * (1 + TOLERANCE))) continue;
    const old = start <= f ? prefix[Math.min(e, f) + 1] - prefix[start] : 0;
    const after = prefix[e + 1] - prefix[Math.max(start, f + 1)];
    gain = Math.min(gain, after > 0 ? Math.sqrt(Math.max(0, allowed - old) / after) : 1.0);
  }
  return gain;
}

/** The gain of each block, and the smallest gain of any window, over every check. */
function gainLine(checks, f, blocks) {
  const line = new Float64Array(blocks).fill(1.0);
  let smallest = 1.0;
  for (const check of checks) {
    const ends = new Float64Array(blocks).fill(1.0);
    let any = false;
    for (let e = check.first; e < blocks; e++) {
      const g = windowGain(check, e, f);
      if (g < 1.0) { ends[e] = g; any = true; smallest = Math.min(smallest, g); }
    }
    if (!any) continue;
    const reach = smallestOver(ends, check.reach, false);
    for (let k = 0; k < blocks; k++) line[k] = Math.min(line[k], reach[k]);
  }
  for (let k = 0; k <= f && k < blocks; k++) line[k] = 1.0; // nothing before block f changes, and block f itself ramps down
  return { line, smallest };
}

/** Multiplies the samples from block `f` on by the gain line, in place (`applyGains` of the guard, on that part alone). */
function applyFrom(samples, line, f, b, rate) {
  applyGains(samples.map((x) => x.subarray(f * b)), line.subarray(f), rate);
}

/**
 * The 8-second windows of the high band, and with them every other cap, held by lowering only what is heard after the
 * first block that may change: the block that starts at `from`. `samples` is the sound as heard, a list of Float64Array
 * channels, and is changed in place; nothing before `from` is touched. Returns the smallest gain used.
 *
 * Each window over its cap that holds a block after that one gets the gain `sqrt((T - O) / N)` (`windowGain`), and each
 * block after takes the smallest gain of the windows that hold it, as the tone step's does, ramping from 1 in the first
 * block. The sound is then measured again over every cap (the filter has memory, and a moving gain moves a little of the
 * low band into the high one): where a window after the block is still over, the hold is worked out again, at most
 * `passes` (`PASSES`, 3) times in all, and then every sample after the block is multiplied by the one constant that brings
 * the worst under.
 *
 * With `to`, the first sample after the stretch of the guard, only the part of the sound that can hold a window over its
 * cap is measured: from `HELD_BLOCKS` blocks and `SETTLE` blocks (the filter's memory) before `from`, to `HELD_BLOCKS` and
 * `SETTLE` blocks after `to`. A window that ends later holds the new track alone, which is under the caps as it is, and one
 * that starts earlier is the old track's. [A clip of minutes would otherwise take longer to measure than the time the page
 * has between the change and the place the new track comes in.] A sound under 8 seconds is measured whole.
 */
export function holdAfter(samples, from, rate, limits, { to = Infinity, passes = PASSES } = {}) {
  const caps = { toneCap: TONE_QUIET, heldCap: TONE_QUIET, ...limits };
  const size = samples[0].length;
  if (!size || !toneStepRuns(rate)) return 1.0;
  const b = blockLength(rate);
  const blocks = Math.ceil(size / b);
  const f = Math.floor(from / b);
  if (f >= blocks - 1) return 1.0;
  let lo = 0;
  let hi = blocks;
  if (size >= HELD_BLOCKS * b) {
    lo = Math.max(0, f - HELD_BLOCKS - SETTLE);
    hi = Number.isFinite(to) ? Math.min(blocks, Math.ceil(to / b) + HELD_BLOCKS + SETTLE) : blocks;
  }
  const part = samples.map((x) => x.subarray(lo * b, Math.min(size, hi * b)));
  const partBlocks = Math.ceil(part[0].length / b);
  const first = f - lo;
  let used = 1.0;
  for (let pass = 0; pass <= passes; pass++) {
    const { checks } = checksOf(part, rate, caps);
    const { line, smallest } = gainLine(checks, first, partBlocks);
    if (smallest >= 1.0) return used;
    if (pass === passes) {
      // Still over after the hold was worked out `passes` times: one constant for everything after the block.
      line.fill(smallest, first + 1);
      line[first] = 1.0;
      applyFrom(part, line, first, b, rate);
      return used * smallest;
    }
    applyFrom(part, line, first, b, rate);
    used = Math.min(used, smallest);
  }
  return used;
}

/**
 * `sound` with `channels` channels: the same list where it has them already, and its one channel copied to each where it
 * has one, as a browser plays one channel to two speakers. [`orbit` (AU-17) makes a track of one channel into two, so the
 * track heard and the one that comes in can differ.]
 */
export function widened(sound, channels) {
  if (sound.length === channels) return sound;
  if (sound.length !== 1) throw new Error(`a sound of ${sound.length} channels cannot be made ${channels}`);
  return Array.from({ length: channels }, () => sound[0]);
}

/**
 * The guarded sound heard when `next` comes in after `previous` at the sample `at` (see the top of this file), held to
 * `limits`, the caps of the input. Where one has one channel and the other two, the one is copied to both first
 * (`widened`), and the result has two. Returns `{ samples, from, to, over, levelGain, peakGain, heldGain }`: `samples` equals
 * `previous` before `from`, sample for sample, and `next` from `over` on: `to` where the hold lowered nothing (`heldGain` is
 * 1), and otherwise the first sample after the last one it lowered, which can be the end of the sound (AU-28).
 */
export function crossfade(previous, next, at, rate, limits, fade = Math.round(FADE * rate)) {
  const channels = Math.max(previous.length, next.length);
  previous = widened(previous, channels);
  next = widened(next, channels);
  const size = previous[0].length;
  at = Math.min(Math.max(0, Math.round(at)), size);
  const b = blockLength(rate);
  const from = Math.max(0, Math.floor((at - Math.ceil(BEFORE * rate)) / b) * b);
  const to = Math.min(size, at + fade + Math.ceil(AFTER * rate));
  const mixed = joined(previous.map((x) => x.subarray(from, to)), next.map((x) => x.subarray(from, to)), at - from, fade);
  // The stretch alone is not 8 seconds long, so its high band is held to the 0.4-second cap here and to the 8-second one after.
  const held = guard(mixed, rate, { limits: { ...limits, heldCap: Infinity } });
  const samples = previous.map((old, c) => {
    const out = new Float64Array(size);
    out.set(old.subarray(0, from), 0);
    out.set(held.samples[c], from);
    out.set(next[c].subarray(to), to);
    return out;
  });
  const heldGain = holdAfter(samples, from, rate, limits, { to });
  let over = to;
  if (heldGain < 1) {
    over = size;
    while (over > to && samples.every((x, c) => x[over - 1] === next[c][over - 1])) over -= 1;
  }
  return { samples, from, to, over, levelGain: held.levelGain, peakGain: held.peakGain, heldGain };
}
