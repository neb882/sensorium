// A view that builds at rest and falls back at a blink or a move, and one swell for picture and sound (FX-51). A profile's
// `settle` ({ build, floor, swell, period }, docs/PROFILES.md) is read by the page only. Nothing here draws: it is the
// arithmetic, so that it runs in node for the tests.
//
// For each new frame the page reads every effect of the profile's `effects` list (but `blinks`, and a parameter that says `atNow`,
// as `lead` does: `settledValues` of lib/profile.js) at `now * factor(t)` in place of `now`, where
//
//   factor(t) = (floor + (1 - floor) * rest) * (1 - swell * (1 - wave(t)))
//
// `rest` runs from 0 (after a whole move) to 1 (the view has rested `build` seconds), and `wave` is a slow swell
// from 0 to 1 that depends only on the time in the course, the period and the version. The sound takes the swell alone
// (`swellFactor`), since it is drawn ahead of time, before anyone has moved. Every figure here is guessed.

import { grainHash } from './hash.js';
import { versionSeed } from './seed.js';
import { moving } from './follow.js';

/** The range of each key of `settle`, as [least, most], both allowed. The same figures as SETTLE_RANGES of sensorium/profile.py. */
export const SETTLE_RANGES = { build: [1, 60], floor: [0.3, 1], swell: [0, 0.5], period: [1, 30] };

// The move `q` is `moving(speed)` of lib/follow.js (FX-55): the scene's speed in frame heights a second over about half a
// second, from the follow's shift of the whole picture, 0 at or under 0.02 and 1 at or over 0.25 (both guessed). A shake back
// and forth adds up to almost nothing over the half second, and a pan does not. A zoom or a walk forward gives a speed of about
// 0 from one shift of the whole picture, so it does not knock the view back. [Until FX-55 `q` came from the change of the
// input's 18 by 32 blocks from frame to frame, where a hand-held shake counted as much as a pan.]
// How fast `rest` falls while the view moves: 1.5 times `q` a second, so a whole move takes what has built down over about
// two thirds of a second, and a slower one over longer. And what a blink or a cut leaves of it: 0.4. From a second model's
// measures of a maker's clip (reply 048, part A.4: a move drops 75 to 90 percent smoothly over 1.0 to 1.5 seconds, a short
// blink 50 to 70 percent at once); guessed.
const FALL = 1.5;
export const BLINK_KEEPS = 0.4;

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

/**
 * The settle of one run of frames. `settings` is a profile's parsed `settle` or null (then `factor` is 1 always and `step`
 * keeps nothing). `version` is the page's version, whose seed sets the swell's phases.
 *
 * - `reset()` sets `rest` to 1 and forgets the frames.
 * - `step({ seconds, speed, cut, opened })` takes a new frame's time, the scene's speed (`out.moved.speed` of `Session.frame`,
 *   in frame heights a second), whether the follow saw a cut there (`out.moved.cut`) and whether the eyes have just opened. A
 *   time that does not grow changes nothing. A cut leaves `rest` at BLINK_KEEPS times itself, as a blink does, so that a cut
 *   to a new scene still knocks the view back.
 * - `factor(t)` is the share of `now` the effects are read at, at `t` seconds of the course.
 * - `rest` and `q` (the last frame's move share) are there to be read.
 */
export function createSettle(settings, version = 0) {
  let rest = 1;
  let last = null;
  let q = 0;
  return {
    get rest() { return rest; },
    get q() { return q; },
    reset() {
      rest = 1;
      last = null;
      q = 0;
    },
    step({ seconds, speed = 0, cut = false, opened = false }) {
      if (!settings) return rest;
      if (last !== null && !(seconds > last)) return rest;
      const dt = last === null ? 0 : seconds - last;
      q = moving(Number.isFinite(speed) ? speed : 0);
      if (q > 0) rest = Math.max(0, rest - FALL * q * dt);
      else rest = Math.min(1, rest + dt / settings.build);
      if (cut) rest *= BLINK_KEEPS;
      if (opened) rest *= BLINK_KEEPS;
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
