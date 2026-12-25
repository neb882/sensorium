// Slow blinks, as sensorium/effects/blinks.py does it: now and then the view closes to black and opens again. Built to
// the slow blinks of reference videos 1 and 5 (docs/REFERENCES.md), so it has no Effect Index entry.
//
// Once a frame, in script and in 64-bit numbers, as the Python does: the blinks' starts (`Schedule`: the first at
// -(close + shut), so that a clip opens from closed, or at `first` seconds where that is above 0 (FX-91), and each next one `gap` after it, `every` made up to `uneven` of
// itself longer or shorter by `grainHash` of lib/hash.js of the gap's number and the effect's seed, never under
// `floorGap`), the last start at or before the frame's seconds, and how closed the view is (`closedness`). The starts
// worked out are kept, so that a long clip does not lay them again from the first, but what is drawn depends only on
// the frame's seconds. The shader gets the closedness, the strength and `lids`, works out each row's shade (the two
// lids from the top and the bottom edges with a soft rim of RIM of the height, mixed with an even shade by `lids`), and
// darkens the row in linear light. A pixel the blink does not touch keeps the input's own numbers.
//
// A still picture is open, as the Python's with no frame rate is. The page tells a still from a frame of a clip by its
// info: a still is drawn once by the renderer's `render` (`renderParsed`), whose info has no `repeat`; a clip's frames
// (`clip(...).frame` and the page's video) always say whether they are a redraw. The name, range and default of each
// parameter are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';

// The same numbers as MIN_GAP, OPEN_AFTER, RIM and ALLOWANCE in the Python.
export const MIN_GAP = 1.0;
export const OPEN_AFTER = 0.5;
export const RIM = 0.05;
export const ALLOWANCE = 1e-6;

/** `floor_gap` in blinks.py: the shortest gap from one blink's start to the next. */
export function floorGap(close, shut) {
  return Math.max(MIN_GAP, 2.0 * close + shut + OPEN_AFTER);
}

/** `first_start` in blinks.py (FX-91): when the first blink begins to close, at `first` seconds where that is above 0. */
export function firstStart(close, shut, first = 0) {
  return first > 0 ? first : -(close + shut);
}

/** `gap` in blinks.py: the seconds from the start of event `number` to the next. */
export function gap(number, every, uneven, least, seed, k = 0) {
  const r = grainHash(0, 0, number, seed, k) / 2 ** 32;
  return Math.max(least, every * (1.0 + uneven * (2.0 * r - 1.0)));
}

/** `Schedule` in blinks.py: the starts of a render's events, kept as they are worked out. */
export class Schedule {
  constructor(seed, k = 0) {
    this.seed = seed;
    this.k = k;
    this.key = null;
    this.starts = [];
  }

  /** [the number of the last event that started at or before `seconds`, its start]. */
  event(seconds, every, uneven, least, first) {
    const key = `${every} ${uneven} ${least} ${first}`;
    if (key !== this.key) {
      this.key = key;
      this.starts = [first];
    }
    const starts = this.starts;
    while (starts[starts.length - 1] <= seconds + ALLOWANCE) {
      const n = starts.length - 1;
      starts.push(starts[n] + gap(n, every, uneven, least, this.seed, this.k));
    }
    // The last start at or before the time: the list rises, so search it by halves.
    let low = 0;
    let high = starts.length - 1; // starts[high] is past the time
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (starts[middle] <= seconds + ALLOWANCE) low = middle;
      else high = middle;
    }
    return [low, starts[low]];
  }
}

/** `smooth` in blinks.py. */
export function smooth(x) {
  const t = Math.min(Math.max(x, 0.0), 1.0);
  return t * t * (3.0 - 2.0 * t);
}

/** `closedness` in blinks.py: how closed the view is, 0 to 1, `since` seconds after a blink started. */
export function closedness(since, close, shut) {
  if (since < 0.0 || since >= 2.0 * close + shut) return 0.0;
  if (since < close) return smooth(since / close);
  if (since <= close + shut) return 1.0;
  return 1.0 - smooth((since - close - shut) / close);
}

const FRAGMENT = `
uniform sampler2D uImage;
uniform float uClosedness;
uniform float uClosed;
uniform float uLids;
uniform float uRows;   // the height less one, at least 1
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 srgb = texelFetch(uImage, here, 0).rgb;
  float v = float(here.y) / uRows;
  float edge = min(v, 1.0 - v);
  float reach = uClosedness * (0.5 + ${RIM.toFixed(6)});
  float s = clamp((reach - edge) / ${RIM.toFixed(6)}, 0.0, 1.0);
  float lid = s * s * (3.0 - 2.0 * s);
  float take = uClosed * ((1.0 - uLids) * uClosedness + uLids * lid);
  if (take > 0.0) srgb = clamp(linearToSrgb(srgbToLinear(srgb) * (1.0 - take)), 0.0, 1.0);
  outColour = vec4(srgb, 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

/**
 * Whether the blink that begins at `start` is passed by (FX-100): the page may hand `held` beside the parameters, a second of the course before
 * which no blink that begins shuts the view, in the first seconds after a press. Such a blink is none to every reader here: it
 * draws nothing, does not linger, and is in no list of the shuts, so that nothing changes behind lids that never came down.
 */
const passed = (values, start) => values.held > 0 && start < values.held;

export default {
  name: 'blinks',
  create(gpu, { seed } = {}) {
    const program = gpu.program('blinks', FRAGMENT);
    const copy = gpu.program('blinks/copy', COPY);
    const schedule = new Schedule(seed);
    return {
      /**
       * How the blink holds the view at this frame (FX-47), for the closed eyes of lib/render.js: `c`, how closed it holds
       * it (the closedness times the `closed` strength), and `e`, the seconds since this blink became fully shut (0 before
       * then, and 0 while the view is open). From the frame's exact values and seconds, so a frame drawn twice, or out of
       * order, gives the same. A still picture is open: 0 and 0.
       * With `linger` (WB-50, the profile's `closed.linger` in seconds) it also gives `a`, the seconds since this blink's lids
       * began to open (null before then), `c0`, its `closed` strength, and `e0`, its `e` at that moment (its `shut`), from that
       * moment until `a` reaches `linger`, with `c` 0 once the lids are open. The next blink's start ends them: the schedule has
       * moved on to it.
       */
      view(values, info, linger = 0) {
        if (info.repeat === undefined) return { c: 0, e: 0 };
        const { close, shut } = values;
        const [, start] = schedule.event(info.seconds, values.every, values.uneven, floorGap(close, shut), firstStart(close, shut, values.first));
        if (passed(values, start)) return { c: 0, e: 0 };
        const since = info.seconds - start;
        const c = closedness(since, close, shut) * values.closed;
        const a = since - close - shut;
        const opening = a >= 0 && a < linger && values.closed > 0 ? { a, c0: values.closed, e0: shut } : {};
        return c > 0 ? { c, e: Math.max(since - close, 0), ...opening } : { c: 0, e: 0, ...opening };
      },
      /**
       * How shut the lids hold the view at this frame (FX-62), for every effect of the list (lib/render.js gives it as
       * `info.shut` and `info.spell`): `shut`, the closedness times the `closed` strength (the `c` that `view` gives, 0 to 1),
       * and `spell`, the number of the blink the frame is in (the first number `Schedule.event` returns). From the frame's
       * values and seconds alone. A still picture is open: 0 and null.
       */
      shutOf(values, info) {
        if (info.repeat === undefined) return { shut: 0, spell: null };
        const { close, shut } = values;
        const [spell, start] = schedule.event(info.seconds, values.every, values.uneven, floorGap(close, shut), firstStart(close, shut, values.first));
        return { shut: passed(values, start) ? 0 : closedness(info.seconds - start, close, shut) * values.closed, spell };
      },
      /**
       * The stretches between `from` and `to` seconds in which the lids are fully shut (FX-93), [[from, to], ...], by this frame's
       * values, or null where they never shut the view fully (`closed` under 0.999) or the picture is a still. So an effect can have
       * something change behind them, and know of it before and after.
       */
      shutsOf(values, info, from, to) {
        if (info.repeat === undefined || !(values.closed >= 0.999)) return null;
        const { close, shut } = values;
        const first = firstStart(close, shut, values.first);
        const at = (seconds) => schedule.event(seconds, values.every, values.uneven, floorGap(close, shut), first);
        const found = [];
        const [last] = at(Math.max(to, first));
        for (let n = last; n >= 0; n--) {
          const begins = schedule.starts[n] + close;
          if (begins + shut < from || passed(values, schedule.starts[n])) break; // those before it are passed by too
          if (begins <= to) found.unshift([begins, begins + shut]);
        }
        return found;
      },
      apply({ input, output, values, info, height }) {
        let c = 0.0;
        if (info.repeat !== undefined) {
          const { close, shut } = values;
          const [, start] = schedule.event(info.seconds, values.every, values.uneven, floorGap(close, shut), firstStart(close, shut, values.first));
          c = passed(values, start) ? 0.0 : closedness(info.seconds - start, close, shut);
        }
        if (c === 0.0 || values.closed === 0.0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: { uClosedness: c, uClosed: values.closed, uLids: values.lids, uRows: Math.max(height - 1, 1) },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
