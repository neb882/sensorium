// Long shadows (FX-52), a page prototype (HK-02): the dark of one shadow slowly reaches out in one direction. Nothing
// flows and nothing is patterned. It has no Effect Index entry: it is built to what viewers of deliriant replications
// single out as true to what they saw ("the fan's shadow becoming long is too accurate",
// docs/research/outside-searches/gemini-chat.md, described by a model that watched the works and by their viewers;
// nobody here has watched them). Every figure here is guessed; nobody has rated it.
//
// When: a cycle that starts at 0 seconds. The length grows over `grow` seconds, holds HOLD, draws back over BACK, rests
// REST and begins again (`phaseOf`: 0 to 1 by the seconds; 26 seconds at the defaults). What is drawn depends only on the
// frame's seconds, so a clip can be sought. A still picture (a render whose info has no `repeat`) is drawn at the hold.
//
// Where: on the first frame drawn in a cycle the module reads the scene's coarse light (`coarseLightOf` of apparitions.js),
// takes CANDIDATES places from the hash, keeps those whose cell is under the grid's 30th percentile and takes the darkest
// (`placeOf`); with none the cycle draws nothing. The place, and a direction chosen by the hash from straight down, 30
// degrees either side of down, straight left and straight right (`directionOf`), are kept for the cycle, so a redraw
// uses them; a seek into the middle of a cycle can give another place. The place follows the camera as the places of
// apparitions do: by the session's one follow, `info.moved` (lib/follow.js, WB-52). The shadow is taken from a soft disc of radius `room` of the height round the place.
//
// The shadow mask, each frame, at half size: the luminance in linear light (a 2 by 2 mean), blurred by two passes of
// sigma 0.02 of the height; a pixel is shadow to the degree `(1 - smoothstep(dark / 2, dark, lum)) * (1 - smoothstep(-0.02,
// 0, lum - blurred))`: dark in itself, and darker than the picture round it. (The order wrote these as
// smoothstep(dark, 0.5 * dark, lum) and smoothstep(0, -0.02, ...), which GLSL leaves undefined when the first edge is
// above the second; the two forms here are the same curves.) The mask and the luminance are kept at half size and read
// with a bilinear mix, so that a thin shadow does not flicker as the length grows.
//
// The pass: one fragment with STEPS reads of the mask and the luminance along the line back toward the direction's start,
// over a length L = amount * reach * phase of the height. For read i at distance d_i = L (i + 1/2) / STEPS, with the
// shadow weight s_i (the mask times the disc at the read's place) and the luminance v_i there:
// c_i = own - s_i * (own - min(own, v_i)) * (1 - d_i / L); the new luminance is min(own, min_i c_i) and the pixel's colour
// is scaled by it over its own, in linear light. It never brightens a pixel.
//
// Flashing: the length changes over seconds, so nothing flashes; it sets no `flicker`.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { movedOf } from '../lib/follow.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';
import { coarseLightOf, lightAt } from './apparitions.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 53;

/** The cycle's hold, draw back and rest, in seconds (the growth is the parameter `grow`). */
export const HOLD = 4;
export const BACK = 3;
export const REST = 5;

/** The candidate places read at each cycle, the share of the grid's cells a place must be darker than, and the reads
 *  along the line. */
export const CANDIDATES = 16;
export const QUANTILE = 0.3;
export const STEPS = 24;

/** The directions, as (across, down) with y counting down the picture. */
const DOWN_TILT = 0.5; // sin 30 degrees
export const DIRECTIONS = [
  [0, 1],
  [DOWN_TILT, Math.sqrt(1 - DOWN_TILT * DOWN_TILT)],
  [-DOWN_TILT, Math.sqrt(1 - DOWN_TILT * DOWN_TILT)],
  [-1, 0],
  [1, 0],
];

/** A number from 0 up to 1 for field `f` of cycle `n`. */
const hashOf = (seed, n, f) => grainHash(n, f, 0, seed, K) / 2 ** 32;

/** The seconds of one cycle. */
export const periodOf = (grow) => grow + HOLD + BACK + REST;

/** The cycle that `seconds` falls in (0 before the start). */
export const cycleOf = (seconds, grow) => Math.max(0, Math.floor(seconds / periodOf(grow)));

/** How far the shadow has grown at `seconds`, 0 to 1: up over `grow`, held, down over BACK, at rest. */
export function phaseOf(seconds, grow) {
  const period = periodOf(grow);
  const t = seconds - Math.floor(seconds / period) * period;
  if (t < grow) return t / grow;
  if (t < grow + HOLD) return 1;
  if (t < grow + HOLD + BACK) return 1 - (t - grow - HOLD) / BACK;
  return 0;
}

/** The direction of cycle `n`, as (across, down). */
export const directionOf = (seed, n) => DIRECTIONS[Math.min(DIRECTIONS.length - 1, Math.floor(hashOf(seed, n, 40) * DIRECTIONS.length))];

/**
 * The place of cycle `n` by the coarse light `grid` ({ w, h, step, lum }): { x, y, light } in pixels (y down), the darkest
 * of CANDIDATES hashed places whose light is under the grid's QUANTILE (the first, where they tie), or null.
 */
export function placeOf(grid, n, seed, width, height) {
  const sorted = Float64Array.from(grid.lum).sort();
  const limit = sorted[Math.min(sorted.length - 1, Math.floor(QUANTILE * sorted.length))];
  let best = null;
  for (let c = 0; c < CANDIDATES; c++) {
    const x = (0.05 + 0.9 * hashOf(seed, n, 2 * c)) * width;
    const y = (0.05 + 0.9 * hashOf(seed, n, 2 * c + 1)) * height;
    const light = lightAt(grid, x, y);
    if (!(light < limit)) continue;
    if (best === null || light < best.light) best = { x, y, light };
  }
  return best;
}

/** For the tests: what the last frame drew, { cycle, x, y, direction, length, shadow } (pixels; `shadow` the pixels of
 *  the half-size mask over 0.5, counted only while `watch` is true), or null where nothing was drawn. */
export const seen = { drawn: null, watch: false };

// The input as linear luminance at half size, a 2 by 2 mean (the part of a block outside the frame is left out), in all
// three channels so that the blur of visual-acuity-suppression.js can be used as it is.
const TO_HALF = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 corner = ivec2(gl_FragCoord.xy) * 2;
  float sum = 0.0;
  float count = 0.0;
  for (int y = 0; y < 2; y++) {
    for (int x = 0; x < 2; x++) {
      ivec2 at = corner + ivec2(x, y);
      if (at.x < size.x && at.y < size.y) {
        sum += dot(srgbToLinear(texelFetch(uImage, at, 0).rgb), LUMINANCE);
        count += 1.0;
      }
    }
  }
  float l = sum / max(count, 1.0);
  outColour = vec4(l, l, l, 1.0);
}`;

// The mask (red) and the luminance (green) at half size.
const MASK = `
uniform sampler2D uLum;
uniform sampler2D uBlur;
uniform float uDark;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  float l = texelFetch(uLum, here, 0).r;
  float b = texelFetch(uBlur, here, 0).r;
  float shadow = (1.0 - smoothstep(0.5 * uDark, uDark, l)) * (1.0 - smoothstep(-0.02, 0.0, l - b));
  outColour = vec4(shadow, l, 0.0, 1.0);
}`;

const DRAW = `
uniform sampler2D uImage;
uniform sampler2D uMask;
uniform vec2 uDir;      // across, down (unit)
uniform float uLength;  // pixels
uniform vec3 uDisc;     // the place's x, y and the disc's radius (pixels, rows from the top)
out vec4 outColour;
${COLOUR_GLSL}

// The mask (red) and the luminance (green) at a pixel's place in the picture, by a bilinear mix of the half-size cells.
vec2 maskAt(vec2 p) {
  ivec2 size = textureSize(uMask, 0);
  vec2 g = clamp(p * 0.5 - 0.5, vec2(0.0), vec2(size - 1));
  ivec2 c0 = ivec2(floor(g));
  ivec2 c1 = min(c0 + 1, size - 1);
  vec2 f = g - vec2(c0);
  vec2 top = mix(texelFetch(uMask, ivec2(c0.x, c0.y), 0).rg, texelFetch(uMask, ivec2(c1.x, c0.y), 0).rg, f.x);
  vec2 bottom = mix(texelFetch(uMask, ivec2(c0.x, c1.y), 0).rg, texelFetch(uMask, ivec2(c1.x, c1.y), 0).rg, f.x);
  return mix(top, bottom, f.y);
}

void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 lin = srgbToLinear(texel);
  float own = dot(lin, LUMINANCE);
  float best = own;
  for (int i = 0; i < ${STEPS}; i++) {
    float d = uLength * (float(i) + 0.5) / ${STEPS.toFixed(1)};
    vec2 q = gl_FragCoord.xy - uDir * d;
    vec2 m = maskAt(q);
    float disc = 1.0 - smoothstep(0.6 * uDisc.z, uDisc.z, length(q - uDisc.xy));
    float s = m.x * disc;
    float c = own - s * (own - min(own, m.y)) * (1.0 - d / uLength);
    best = min(best, c);
  }
  if (own <= 1e-6 || best >= own * 0.9999) {
    outColour = vec4(texel, 1.0);
    return;
  }
  outColour = vec4(clamp(linearToSrgb(lin * (best / own)), 0.0, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'long-shadows',
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Long shadows',
  summary:
    'The dark of one shadow slowly reaches out in one direction, over about fourteen seconds, holds, draws back and rests, and then another shadow in another place does the same. It never brightens anything. Drawn by the page\'s own code; every figure is guessed.',
  flicker: false,
  built_to:
    'the shadow of a fan growing long, which viewers of deliriant replications single out as true to what they saw (docs/research/outside-searches/gemini-chat.md; described by a model, not watched by anyone here)',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How far the shadow reaches: this times `reach`. 0 draws nothing.', strength: true },
    { name: 'reach', low: 0, high: 0.5, default: 0.18, does: 'The longest the shadow grows at `amount` 1, a part of the height.' },
    { name: 'grow', low: 2, high: 60, default: 14, does: 'The seconds the shadow takes to grow; it holds 4, draws back over 3 and rests 5 after that.', steady: true },
    { name: 'room', low: 0.05, high: 0.6, default: 0.3, does: 'The radius of the soft disc round the place that the shadow is taken from, a part of the height.' },
    { name: 'dark', low: 0.01, high: 0.5, default: 0.12, does: 'How dark a pixel must be, in linear light, to be shadow: fully so at half this and not at all at this.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const toHalf = gpu.program('long-shadows/to-half', TO_HALF);
    const blur = gpu.program('apparitions/blur', blurPass(false));
    const mask = gpu.program('long-shadows/mask', MASK);
    const draw = gpu.program('long-shadows/draw', DRAW);
    const copy = gpu.program('long-shadows/copy', COPY);
    const coarseLight = coarseLightOf(gpu);
    let moved = { x: 0, y: 0 }; // the scene's move of the last frame, the session's follow's (`info.moved`)
    let kept = null; // { cycle, place, direction, at } of the cycle last drawn

    return {
      /** For a frame where the effect is off: the scene's move is still kept. */
      observe({ input, info, width, height }) {
        moved = movedOf(info);
      },
      apply({ input, output, values, info, width, height }) {
        moved = movedOf(info);
        seen.drawn = null;
        const still = info.repeat === undefined;
        const seconds = still ? 0 : info.seconds;
        const phase = still ? 1 : phaseOf(seconds, values.grow);
        const length = values.amount * values.reach * phase * height;
        if (!(length > 0.5)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const cycle = still ? 0 : cycleOf(seconds, values.grow);
        if (kept === null || kept.cycle !== cycle) {
          const grid = coarseLight(input, width, height);
          kept = { cycle, place: placeOf(grid, cycle, seed, width, height), direction: directionOf(seed, cycle), at: moved };
        }
        if (kept.place === null) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const x = kept.place.x + moved.x - kept.at.x;
        const y = kept.place.y + moved.y - kept.at.y;
        const hw = Math.ceil(width / 2);
        const hh = Math.ceil(height / 2);
        const lum = gpu.acquire(hw, hh, 'rgba32f');
        const wide = gpu.acquire(hw, hh, 'rgba32f');
        const soft = gpu.acquire(hw, hh, 'rgba32f');
        const shadow = gpu.acquire(hw, hh, 'rgba32f');
        gpu.pass({ program: toHalf, inputs: { uImage: input }, target: lum });
        const k = kernelOf((0.02 * height) / 2);
        const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
        gpu.pass({ program: blur, inputs: { uImage: lum }, uniforms: { ...shared, uStep: [1, 0] }, target: wide });
        gpu.pass({ program: blur, inputs: { uImage: wide }, uniforms: { ...shared, uStep: [0, 1] }, target: soft });
        gpu.pass({ program: mask, inputs: { uLum: lum, uBlur: soft }, uniforms: { uDark: values.dark }, target: shadow });
        let count = 0;
        if (seen.watch) {
          const floats = gpu.readFloats(shadow);
          for (let i = 0; i < hw * hh; i++) if (floats[4 * i] > 0.5) count += 1;
        }
        gpu.pass({
          program: draw,
          inputs: { uImage: input, uMask: shadow },
          uniforms: { uDir: kept.direction, uLength: length, uDisc: [x, y, values.room * height] },
          target: output,
        });
        gpu.release(lum);
        gpu.release(wide);
        gpu.release(soft);
        gpu.release(shadow);
        seen.drawn = { cycle, x, y, direction: kept.direction, length, shadow: count };
      },
      dispose() {},
    };
  },
};
