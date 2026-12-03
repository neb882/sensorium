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
// What decides, on each new frame, from the counter's figures for the last second of the output and of the input:
//
//   act    the line is met (a quarter of any one window of the output has made ACT_FLASHES or more flashes in the last
//          second, as flash.js counts a window, `worstArea`: one below the 3 that the Python's `over` refuses a render
//          for; and the output's worst window is above the input's own worst window over the same second, the command
//          line's comparison; FL-05) while `d` is 1 or climbing. `d` then falls in a straight line to 0 over FALL seconds. The line met while `d`
//          is falling or at 0 is not an act. One block, or a few, flashing alone do not meet it (before FL-05 any one
//          block at 2 flashes did, and the guard tripped on grain and small blinks). A video that flashes by itself,
//          drawn a frame late or moved a little, does not meet it: before, the guard compared block by block, and each
//          block of such a video looked added.
//          The fine count (FL-06) meets the line too: a quarter or more of the fine blocks of one fine window (flash.js,
//          `FineCount`) at ACT_FLASHES or more flashes in the last second, and the output's worst fine window above the
//          input's (`area`, in flashes); so stripes and checks too fine for the blocks soften what is drawn as a block does.
//   let go once, for CALM seconds, the output's worst window has made under CALM_BELOW flashes or no more than the input's (and its worst fine window has
//          under a quarter of its fine blocks at CALM_BELOW or more, or makes no more flashes than the input's), `d` climbs in a straight line to 1
//          over CLIMB seconds. An act during the climb starts a fall from where `d` is.
//   stay   three acts within STAY_WITHIN seconds of the guard's own clock (the sum of the new frames' steps, which a
//          jump does not move) keep `d` at 0 until `retry()`.
//
// A step is the time since the last new frame, held to MAX_STEP, and 0 for the first new frame after a jump (`jump()`),
// after the second goes back and at the start. The counter is given the guard's own clock (the sum of the steps), not the
// frame's second: the clock never goes back and a jump does not move it, so a jump, forward or back, neither empties
// nor restarts the window, and a visitor who scrubs the position slider cannot keep the count near empty. The frames on
// either side of a jump are counted as if one followed the other, which counts on the side of too much. A redraw (`repeat`) is counted but moves
// nothing and cannot act: while a video is paused `d` stays where it is, so a slider moved on a paused frame is not
// damped (WB-08's point 6 is left open for paused frames, and the report says so).
//
// The visitor's opt-in (WB-26): `setOff(true)` stops the guard softening. It then draws every frame with 1, decides
// nothing and says nothing (`softened` is false), while the counter goes on counting and `videoFlash` goes on being set.
// `setOff(false)` starts it afresh, as a new load does. Being off is kept through `reset()`: a new video, profile or
// effect does not tick the box again.
//
// The figures (FALL, CLIMB, CALM, STAY) are the orchestrator's answers to WB-08 and WB-10's order. They are guesses
// that nobody has rated.
import { FlashCounter, shareOver } from './flash.js';

export const ACT_FLASHES = 2; // flashes in the last second that a quarter of any one window (flash.js, `worstArea`) must make for the line to be met
export const ACT_AT = 1.5; // the video's own flashing: a block is over this line when its flashes in the window are more than this: 2 or more
export const ACT_AREA = 0.25; // and the video flashes by itself when this part of the blocks or more are over it
export const FALL = 0.1; // seconds of frame time for `d` to fall from 1 to 0
export const CLIMB = 2; // seconds of frame time for `d` to climb from 0 to 1
export const CALM = 1; // seconds of frame time the output's worst window must stay under CALM_BELOW (or at the input's) before `d` climbs
export const CALM_BELOW = 1; // flashes in the last second, of the output's worst window
export const FINE_AREA = 0.25; // the fine count (FL-06): the line is met, too, when this part or more of the fine blocks of one fine window make ACT_FLASHES or more flashes in the last second, and the output's worst fine window makes more than the input's
export const MAX_STEP = 0.5; // seconds: the most a step moves `d` (frames that the page skipped make large steps)
export const STAY_ACTS = 3; // acts within STAY_WITHIN seconds keep `d` at 0 ...
export const STAY_WITHIN = 60; // ... of the guard's own clock

export class Guard {
  constructor() {
    this.off = false; // the visitor ticked the box that stops the softening (WB-26)
    this.reset();
  }

  /** The visitor's opt-in: true stops the softening; false starts the guard afresh (`d` 1), to act from the next frame. */
  setOff(off) {
    const was = this.off;
    this.off = Boolean(off);
    if (was && !this.off) this.reset();
  }

  /** Starts afresh: `d` 1, no stay, no acts, a new counter. A new video, profile, effect or picture does this. */
  reset() {
    this.counter = new FlashCounter();
    this.d = 1;
    this.mode = 'up'; // up (d is 1), fall, down (d is 0), climb
    this.calm = null; // seconds of frame time the worst window has been under CALM_BELOW since `d` reached 0, or null
    this.acts = []; // the guard's clock at each act since the last retry
    this.clock = 0; // seconds of drawn time: the sum of the new frames' steps
    this.previous = null; // the second of the last new frame, or null at the start and after a jump
    this.step = 0; // the step of the frame being drawn
    this.stay = false;
    this.videoFlash = false; // the input itself is at the act-at line
    this.drawn = 0;
  }

  /** Whether frames are drawn with `d` below 1: the page says that it has softened the effects. Never while it is off. */
  get softened() {
    return !this.off && this.d < 1;
  }

  /**
   * The video was moved to another time: the next new frame has a step of 0. `d`, the stay, the acts and the counter's
   * window are all kept (the counter runs on the guard's clock, which a jump does not move).
   */
  jump() {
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
    // A time that is no time is refused before anything moves: a clock that took a NaN would stay NaN for good.
    if (!(typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0)) throw new Error(`seconds is the frame's time, a number from 0 up, not ${seconds}`);
    this.step = 0;
    if (!repeat) {
      this.step = this.previous === null || seconds < this.previous ? 0 : Math.min(seconds - this.previous, MAX_STEP);
      this.previous = seconds;
      this.clock += this.step;
      if (this.off) {
        // Switched off by the visitor: `d` is not moved, and the frame is drawn with 1 below.
      } else if (this.mode === 'fall') {
        this.d = Math.max(0, this.d - this.step / FALL);
        if (this.d < 1e-9) this.d = 0; // a sum of steps that falls short of 0 by rounding is 0
        if (this.d === 0) { this.mode = 'down'; this.calm = null; }
      } else if (this.mode === 'climb') {
        this.d = Math.min(1, this.d + this.step / CLIMB);
        if (this.d > 1 - 1e-9) this.d = 1;
        if (this.d === 1) this.mode = 'up';
      }
    }
    this.drawn += 1;
    return this.off ? 1 : this.d;
  }

  /**
   * The frame has been drawn with the `d` that `begin` gave. `blocks` is { input, output }, its block luminance
   * (`Session.frame` with `blocks`). Returns the counter's figures for the window that ends at the frame.
   */
  finish(blocks, seconds, repeat = false) {
    // The counter's time is the guard's clock, which only rises, so that no jump restarts or empties its window.
    const figures = this.counter.push(blocks, this.clock);
    this.videoFlash = shareOver(figures.window.input.flashes, ACT_AT) >= ACT_AREA;
    if (!repeat && !this.off) this.decide(figures.window.output, figures.window.input);
    return figures;
  }

  /** `output` and `input` are the counter's figures for the last second (flash.js, `window`). */
  decide(output, input) {
    const above = output.worstArea > input.worstArea;
    // The fine count (FL-06), when the blocks brought cells: the part of the fine blocks of the worst fine window at
    // `flashes` flashes or more in the last second, the output's and the input's.
    // A quarter of a fine window at `flashes` or more, and the output's worst fine window above the input's, in flashes as
    // the coarse line compares them. The windows' flashes are worked out only when the output is at the line.
    const fineAbove = (flashes) => {
      if (!output.fine || output.fine.atLeast(flashes) < FINE_AREA) return false;
      return output.fine.area > (input.fine?.area ?? 0);
    };
    const fineMet = fineAbove(ACT_FLASHES);
    if (this.mode === 'up' || this.mode === 'climb') {
      if ((above && output.worstArea >= ACT_FLASHES) || fineMet) {
        this.mode = 'fall';
        this.calm = null;
        this.acts.push(this.clock);
        if (this.acts.filter((at) => at > this.clock - STAY_WITHIN).length >= STAY_ACTS) this.stay = true;
      }
    } else if (this.mode === 'down' && !this.stay) {
      if ((!above || output.worstArea < CALM_BELOW) && !fineAbove(CALM_BELOW)) {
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
