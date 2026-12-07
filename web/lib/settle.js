// A view that builds at rest and falls back at a blink or a move, and one swell for picture and sound (FX-51). A profile's
// `settle` ({ build, floor, swell, period }, docs/PROFILES.md) is read by the page only. Nothing here draws: it is the
// arithmetic, so that it runs in node for the tests.
//
// For each new frame the page reads every effect of the profile's `effects` list (but `blinks`) at `now * factor(t)` in place
// of `now`, where
//
//   factor(t) = (floor + (1 - floor) * rest) * (1 - swell * (1 - wave(t)))
//
// `rest` runs from 0 (after a whole move) to 1 (the view has rested `build` seconds), and `wave` is a slow swell
// from 0 to 1 that depends only on the time in the course, the period and the version. The sound takes the swell alone
// (`swellFactor`), since it is drawn ahead of time, before anyone has moved. Every figure here is guessed.

import { grainHash } from './hash.js';
import { versionSeed } from './seed.js';

/** The range of each key of `settle`, as [least, most], both allowed. The same figures as SETTLE_RANGES of sensorium/profile.py. */
export const SETTLE_RANGES = { build: [1, 60], floor: [0.3, 1], swell: [0, 0.5], period: [1, 30] };

// The motion that counts as none (`LO`) and as a whole move (`HI`): the mean change of a block's log luminance per frame at 30
// frames a second. Set from what FX-51 measured over the forest scene of tools/scenes.py at 640 by 360, 30 frames a second, H.264
// at CRF 12: held still, `m` was 0.0009 at most; panned by 80 pixels a second, 0.0296 on average (0.025 the median frame); shaken
// by up to 2 pixels at random each frame, 0.0344 on average. So a still view gives `q` 0 and the pan 0.69 on average; the shake
// moves `q` as much as the pan does. Guessed.
export const LO = 0.005;
export const HI = 0.035;
// Added to a block's linear luminance before its log, so that a change in a dark room counts like the same share of change in a
// bright one and black does not count as an endless fall.
const DARK = 0.002;
// How fast `rest` falls while the view moves: 1.5 times `q` a second, so a whole move takes what has built down over about
// two thirds of a second, and a slower one over longer. And what a blink leaves of it: 0.4. From a second model's measures of
// a maker's clip (reply 048, part A.4: a move drops 75 to 90 percent smoothly over 1.0 to 1.5 seconds, a short blink 50 to 70
// percent at once); guessed.
const FALL = 1.5;
const BLINK_KEEPS = 0.4;

const TAU = 2 * Math.PI;
const GOLDEN = 1.618;

/**
 * The swell's `wave` at `t` seconds of the course: a number from 0 to 1 from two sines, of `period` and of 1.618 times it, with
 * phases from the version's seed. `1 - (1 - w0)^2` keeps it nearer 1 than 0 for longer.
 */
export function settleWave(t, period, version = 0) {
  const s = versionSeed(version, 0, 'settle');
  const p1 = grainHash(1, 0, 0, s, 0) / 2 ** 32;
  const p2 = grainHash(2, 0, 0, s, 0) / 2 ** 32;
  const a = 0.5 + 0.5 * Math.sin(TAU * (t / period + p1));
  const b = 0.5 + 0.5 * Math.sin(TAU * (t / (GOLDEN * period) + p2));
  const w0 = 0.6 * a + 0.4 * b;
  return 1 - (1 - w0) ** 2;
}

/** The swell alone at `t`: `1 - swell * (1 - wave(t))`, 1 with no `settle`. The sound's share of the settle (FX-51). */
export function swellFactor(settings, t, version = 0) {
  if (!settings || !(settings.swell > 0)) return 1;
  return 1 - settings.swell * (1 - settleWave(t, settings.period, version));
}

/** The motion `m` between two grids of the same blocks' `log(x + 0.002)`, as a change per frame at 30 frames a second. */
export function motion(before, after, dt) {
  let sum = 0;
  for (let i = 0; i < after.length; i++) sum += Math.abs(after[i] - before[i]);
  return (sum / after.length) * ((1 / 30) / dt);
}

/** `q` of a motion `m`: 0 at or under LO, 1 at or over HI, a straight line between. */
export function moving(m, lo = LO, hi = HI) {
  return Math.min(Math.max((m - lo) / (hi - lo), 0), 1);
}

const logGrid = (blocks) => Float64Array.from(blocks, (x) => Math.log(x + DARK));

/**
 * The settle of one run of frames. `settings` is a profile's parsed `settle` or null (then `factor` is 1 always and `step`
 * keeps nothing). `version` is the page's version, whose seed sets the swell's phases.
 *
 * - `reset()` sets `rest` to 1 and forgets the frames.
 * - `step({ seconds, blocks, opened })` takes a new frame's time, its 18 by 32 grid of linear-light luminance (the input's,
 *   `out.blocks.input` of `Session.frame`) and whether the eyes have just opened. A time that does not grow changes nothing.
 * - `factor(t)` is the share of `now` the effects are read at, at `t` seconds of the course.
 * - `rest` and `q` (the last frame's motion share) are there to be read.
 */
export function createSettle(settings, version = 0) {
  let rest = 1;
  let grid = null;
  let last = null;
  let q = 0;
  let m = 0;
  return {
    get rest() { return rest; },
    get q() { return q; },
    get m() { return m; },
    reset() {
      rest = 1;
      grid = null;
      last = null;
      q = 0;
      m = 0;
    },
    step({ seconds, blocks = null, opened = false }) {
      if (!settings) return rest;
      if (last !== null && !(seconds > last)) return rest;
      const dt = last === null ? 0 : seconds - last;
      const here = blocks ? logGrid(blocks) : null;
      m = here && grid && dt > 0 && grid.length === here.length ? motion(grid, here, dt) : 0;
      q = moving(m);
      if (q > 0) rest = Math.max(0, rest - FALL * q * dt);
      else rest = Math.min(1, rest + dt / settings.build);
      if (opened) rest *= BLINK_KEEPS;
      grid = here;
      last = seconds;
      return rest;
    },
    factor(t) {
      if (!settings) return 1;
      return (settings.floor + (1 - settings.floor) * rest) * swellFactor(settings, t, version);
    },
  };
}

/**
 * The flag that turns a frame's eye weight `w` (`Session.frame`'s `w`) into `opened`: a new frame with `w` at or over 0.5 sets
 * it; the first new frame after that with `w` under 0.5 gives true and clears it. `see(w)` is called once a new frame.
 */
export function createEyes() {
  let shut = false;
  return {
    see(w) {
      if (w >= 0.5) {
        shut = true;
        return false;
      }
      if (shut) {
        shut = false;
        return true;
      }
      return false;
    },
    reset() { shut = false; },
  };
}
