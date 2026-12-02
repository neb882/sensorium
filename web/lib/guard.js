// The flash guard (WB-10): the state of the damper that softens what the page draws when what it draws is flashing.
// It reads numbers and nothing else (no graphics, no page): `lib/render.js` makes the blend it asks for, `lib/api.js`
// (`clip`, with `guard: true`) and `app.js` (a video on the page) feed it one frame at a time, so that the page and
// the reference path run one guard.
//
// `d` runs from 1 to 0. A frame is drawn with `d`: the input frame mixed with the render by `d`, so 1 is the render and 0
// is the input (`Session.frame`, option `damp`). The guard works in the frames' own seconds, as the counter does:
//
//   begin(seconds, repeat)             before a frame is drawn: moves `d` by the time since the last new frame and says
//                                      what to draw it with
//   finish(blocks, seconds, repeat)    after it is drawn: counts it (flash.js) and, if the frame is new, decides
//
// What decides, on each new frame, from the counter's figures for what the effects added in the last second:
//
//   act    the line is met (ACT_AT flashes in ACT_AREA of the blocks, here 2 or more flashes in a quarter of them)
//          while `d` is 1 or climbing. `d` then falls in a straight line to 0 over FALL seconds. The line met while
//          `d` is falling or at 0 is not an act.
//   let go once the worst block has made under CALM_BELOW flashes for CALM seconds, `d` climbs in a straight line to 1
//          over CLIMB seconds. An act during the climb starts a fall from where `d` is.
//   stay   three acts within STAY_WITHIN seconds of the guard's own clock (the sum of the new frames' steps, which a
//          jump does not move) keep `d` at 0 until `retry()`.
//
// A step is the time since the last new frame, held to MAX_STEP, and 0 for the first new frame after a jump (`jump()`),
// after a restart of the counter (the second goes back) and at the start. A redraw (`repeat`) is counted but moves
// nothing and cannot act: while a video is paused `d` stays where it is, so a slider moved on a paused frame is not
// damped (WB-08's point 6 is left open for paused frames, and the report says so).
//
// The figures (FALL, CLIMB, CALM, STAY) are the orchestrator's answers to WB-08 and WB-10's order. They are guesses
// that nobody has rated. A fall over a quarter of a second holds a source near 4 flashes a second and not faster ones.
import { FlashCounter, shareOver } from './flash.js';

export const ACT_AT = 1.5; // a block is over the act-at line when its flashes in the window are more than this: 2 or more
export const ACT_AREA = 0.25; // and the line is met when this part of the blocks or more are over it
export const FALL = 0.25; // seconds of frame time for `d` to fall from 1 to 0
export const CLIMB = 2; // seconds of frame time for `d` to climb from 0 to 1
export const CALM = 1; // seconds of frame time the worst block must stay under CALM_BELOW before `d` climbs
export const CALM_BELOW = 1; // flashes in the window
export const MAX_STEP = 0.5; // seconds: the most a step moves `d` (frames that the page skipped make large steps)
export const STAY_ACTS = 3; // acts within STAY_WITHIN seconds keep `d` at 0 ...
export const STAY_WITHIN = 60; // ... of the guard's own clock

export class Guard {
  constructor() {
    this.reset();
  }

  /** Starts afresh: `d` 1, no stay, no acts, a new counter. A new video, profile, effect or picture does this. */
  reset() {
    this.counter = new FlashCounter();
    this.d = 1;
    this.mode = 'up'; // up (d is 1), fall, down (d is 0), climb
    this.calm = null; // seconds of frame time the worst block has been under CALM_BELOW since `d` reached 0, or null
    this.acts = []; // the guard's clock at each act since the last retry
    this.clock = 0; // seconds of drawn time: the sum of the new frames' steps
    this.previous = null; // the second of the last new frame, or null at the start and after a jump
    this.step = 0; // the step of the frame being drawn
    this.stay = false;
    this.videoFlash = false; // the input itself is at the act-at line
    this.drawn = 0;
  }

  /** Whether `d` is below 1: the page says that it has softened the effects. */
  get softened() {
    return this.d < 1;
  }

  /**
   * The video was moved to another time: the frames before and after are not a run, so the counter starts again and
   * the next new frame has a step of 0. `d`, the stay and the acts are kept.
   */
  jump() {
    this.counter.reset();
    this.previous = null;
  }

  /** The visitor pressed "Try the effects again": `d` climbs from the next new frame, and the acts are forgotten. */
  retry() {
    this.stay = false;
    this.acts = [];
    this.calm = null;
    if (this.mode === 'fall' || this.mode === 'down') this.mode = 'climb';
  }

  /** What the frame about to be drawn at `seconds` is drawn with. A redraw (`repeat`) leaves `d` where it is. */
  begin(seconds, repeat = false) {
    this.step = 0;
    if (!repeat) {
      this.step = this.previous === null || seconds < this.previous ? 0 : Math.min(seconds - this.previous, MAX_STEP);
      this.previous = seconds;
      this.clock += this.step;
      if (this.mode === 'fall') {
        this.d = Math.max(0, this.d - this.step / FALL);
        if (this.d === 0) { this.mode = 'down'; this.calm = null; }
      } else if (this.mode === 'climb') {
        this.d = Math.min(1, this.d + this.step / CLIMB);
        if (this.d === 1) this.mode = 'up';
      }
    }
    this.drawn += 1;
    return this.d;
  }

  /**
   * The frame has been drawn with the `d` that `begin` gave. `blocks` is { input, output }, its block luminance
   * (`Session.frame` with `blocks`). Returns the counter's figures for the window that ends at the frame.
   */
  finish(blocks, seconds, repeat = false) {
    const figures = this.counter.push(blocks, seconds);
    this.videoFlash = shareOver(figures.window.input.flashes, ACT_AT) >= ACT_AREA;
    if (!repeat) this.decide(figures.window.added);
    return figures;
  }

  decide(added) {
    if (this.mode === 'up' || this.mode === 'climb') {
      if (shareOver(added.flashes, ACT_AT) >= ACT_AREA) {
        this.mode = 'fall';
        this.calm = null;
        this.acts.push(this.clock);
        if (this.acts.filter((at) => at > this.clock - STAY_WITHIN).length >= STAY_ACTS) this.stay = true;
      }
    } else if (this.mode === 'down' && !this.stay) {
      if (added.worstBlock < CALM_BELOW) {
        this.calm = this.calm === null ? 0 : this.calm + this.step;
        if (this.calm >= CALM) { this.mode = 'climb'; this.calm = null; }
      } else {
        this.calm = null;
      }
    }
  }

  /** `draw(d)` draws a frame with `d` and returns what `Session.frame` gives, with `blocks`. */
  frame(seconds, repeat, draw) {
    const d = this.begin(seconds, repeat);
    const out = draw(d);
    this.finish(out.blocks, seconds, repeat);
    return out;
  }
}
