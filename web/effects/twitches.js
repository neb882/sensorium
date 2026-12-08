// Twitches (FX-52), a page prototype (HK-02): small sudden twitches of things in the room. Now and then a small part of
// the picture jumps a little way and comes back. Nothing flows and nothing is patterned. It has no Effect Index entry: it
// is built to what viewers of deliriant replications single out as true to what they saw
// (docs/research/outside-searches/gemini-chat.md, described by a model that watched the works and by their viewers; nobody
// here has watched them). Every figure here is guessed; nobody has rated it.
//
// When: a `Schedule` of blinks.js with this effect's own seed, `every` seconds (made up to UNEVEN of itself longer or
// shorter, never under LEAST), the first event at `every / 2`. Before that first event (`seconds - start` under 0) nothing
// is drawn. An event lasts `hold` seconds and is drawn only by the frame's seconds, so a clip can be sought.
//
// Where: on the first frame drawn in an event the module reads the scene's coarse light (`coarseLightOf` of
// apparitions.js), takes CANDIDATES places from the hash in the middle of the frame and keeps the one with the largest
// change of light between its cell and the cells next to it (`placeOf`). The place and the direction of the jump are kept
// for the rest of the event, so a redraw (`repeat` true) uses them; a seek into the middle of an event can give another
// place. The place follows the camera as the places of apparitions do: by the session's one follow, `info.moved`
// (lib/follow.js, WB-52).
//
// What: for `hold` seconds a patch `size` of the height across, with a soft edge (full to 0.6 of its radius, falling to
// nothing at the radius), shows the picture as read from a point `amount * far` of the height away in the event's
// direction (the mirrored read of lib/warp-glsl.js, in linear light), and then from its own place again. No easing in or
// out. A pixel outside the patch keeps the input's own numbers.
//
// A still picture (a render whose info has no `repeat`) is left as it is, and at `amount` 0 nothing is drawn.
// Flashing: a patch of about a seventh of the height moves for a tenth of a second, never twice in under a second
// (LEAST), so it sets no `flicker`.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { movedOf } from '../lib/follow.js';
import { Schedule } from './blinks.js';
import { coarseLightOf } from './apparitions.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 52;

/** How uneven the gaps are, and the shortest gap (seconds). */
export const UNEVEN = 0.6;
export const LEAST = 1.0;

/** The candidate places read at each event. */
export const CANDIDATES = 16;

/** A number from 0 up to 1 for field `f` of event `n`. */
const hashOf = (seed, n, f) => grainHash(n, f, 0, seed, K) / 2 ** 32;

/** The direction of event `n`, in radians (y counts down the picture). */
export const directionOf = (seed, n) => 2 * Math.PI * hashOf(seed, n, 40);

/** The change of light at a pixel of the coarse picture `grid` ({ w, h, step, lum }): the most the cell's light differs
 *  from any cell next to it (above, below, left, right). */
export function changeAt(grid, x, y) {
  const cx = Math.min(Math.max(Math.floor(x / grid.step), 0), grid.w - 1);
  const cy = Math.min(Math.max(Math.floor(y / grid.step), 0), grid.h - 1);
  const here = grid.lum[cy * grid.w + cx];
  let most = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = cx + dx;
    const ny = cy + dy;
    if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h) continue;
    most = Math.max(most, Math.abs(grid.lum[ny * grid.w + nx] - here));
  }
  return most;
}

/** The CANDIDATES places of event `n` in a frame of `width` by `height`, { x, y } in pixels (y down): hashed, in the
 *  middle nine tenths of the frame. */
export function candidatesOf(seed, n, width, height) {
  return Array.from({ length: CANDIDATES }, (_, c) => ({
    x: (0.05 + 0.9 * hashOf(seed, n, 2 * c)) * width,
    y: (0.05 + 0.9 * hashOf(seed, n, 2 * c + 1)) * height,
  }));
}

/**
 * The place of event `n` by the coarse light `grid`: { x, y, change } in pixels (y down), the one of the candidates with
 * the largest change of light (the first, where they tie).
 */
export function placeOf(grid, n, seed, width, height) {
  let best = null;
  for (const { x, y } of candidatesOf(seed, n, width, height)) {
    const change = changeAt(grid, x, y);
    if (best === null || change > best.change) best = { x, y, change };
  }
  return best;
}

/** For the tests: the last event's place as drawn, { number, x, y, move: [dx, dy] } (pixels), or null. */
export const seen = { drawn: null };

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform vec2 uCentre;   // the patch's middle (pixels, rows from the top)
uniform float uRadius;  // pixels
uniform vec2 uMove;     // where the patch reads from, relative to its own place (pixels)
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  float r = length(gl_FragCoord.xy - uCentre);
  float w = 1.0 - smoothstep(0.6 * uRadius, uRadius, r);
  if (w <= 0.0) {
    outColour = vec4(texel, 1.0);
    return;
  }
  vec3 own = srgbToLinear(texel);
  vec3 moved = sampleMirrored(uLinear, gl_FragCoord.xy - 0.5 + uMove);
  outColour = vec4(clamp(linearToSrgb(mix(own, moved, w)), 0.0, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'twitches',
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Twitches',
  summary:
    'Now and then a small part of the picture, a tenth of a second long, jumps a little way and comes back, in the place where the scene\'s light changes most. Nothing flows. Drawn by the page\'s own code; every figure is guessed.',
  flicker: false,
  built_to:
    'the small sudden twitches of ordinary things in the room that viewers of deliriant replications single out (docs/research/outside-searches/gemini-chat.md; described by a model, not watched by anyone here)',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How far a patch jumps: this times `far`. 0 draws nothing.', strength: true },
    { name: 'every', low: 2, high: 30, default: 5, does: 'The seconds from one twitch to the next, made up to 0.6 of itself longer or shorter and never under 1 second.', steady: true },
    { name: 'size', low: 0.02, high: 0.4, default: 0.12, does: 'How big the patch is, a part of the height across.' },
    { name: 'hold', low: 0.04, high: 0.5, default: 0.1, does: 'How long the patch stays moved, in seconds.' },
    { name: 'far', low: 0, high: 0.05, default: 0.012, does: 'How far the patch is read from at `amount` 1, a part of the height.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const draw = gpu.program('twitches/draw', FRAGMENT);
    const copy = gpu.program('twitches/copy', COPY);
    const coarseLight = coarseLightOf(gpu);
    const schedule = new Schedule(seed);
    let moved = { x: 0, y: 0 }; // the scene's move of the last frame, the session's follow's (`info.moved`)
    let kept = null; // { number, place, at } of the event last drawn

    return {
      /** For a frame where the effect is off: the scene's move is still kept. */
      observe({ input, info, width, height }) {
        moved = movedOf(info);
      },
      apply({ input, output, values, info, width, height }) {
        moved = movedOf(info);
        seen.drawn = null;
        let event = null;
        if (info.repeat !== undefined && values.amount > 0) {
          const [number, start] = schedule.event(info.seconds, values.every, UNEVEN, LEAST, values.every / 2);
          const since = info.seconds - start;
          // At `hold` seconds after the start the twitch is over (a little under, so that rounding cannot hold it on).
          if (since >= 0 && since < values.hold - 1e-6) event = number;
        }
        if (event === null) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        if (kept === null || kept.number !== event) {
          const grid = coarseLight(input, width, height);
          kept = { number: event, place: placeOf(grid, event, seed, width, height), at: moved };
        }
        const x = kept.place.x + moved.x - kept.at.x;
        const y = kept.place.y + moved.y - kept.at.y;
        const far = values.amount * values.far * height;
        const angle = directionOf(seed, event);
        const move = [far * Math.cos(angle), far * Math.sin(angle)];
        seen.drawn = { number: event, x, y, move };
        if (far === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program: draw,
          inputs: { uImage: input, uLinear: linear },
          uniforms: { uCentre: [x, y], uRadius: (values.size * height) / 2, uMove: move },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
