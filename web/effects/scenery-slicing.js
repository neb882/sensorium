// Scenery slicing, as sensorium/effects/scenery_slicing.py does it: the frame is cut by parallel straight lines at
// `angle` into slices that slide along the cuts, apart and back together over each cycle of `cycle` seconds, and are
// cut in other places for the next. The head of the Python file says why each step is as it is.
//
// Once a frame, in script and in 64-bit numbers as the Python does: which cycle the frame is in and how far through it
// (`phase`, 0 seconds being the height of cycle 0), the raised cosine (`rise`), where cuts 0 to MOST lie (`cuts`),
// each slice's share of the slide and of the lag (`shares`, `delays`), all from the lattice's hash (`grainHash` of
// lib/hash.js) of the slice's or cut's number, the cycle's number and the effect's seed. The shader gets each slice as
// one vec3 (its lower cut and upper cut across the frame, in pixels from the frame's middle, and its slide in
// pixels). A pixel's share of a slice is `clamp(p - low + 0.5, 0, 1) - clamp(p - high + 0.5, 0, 1)`, p being its place
// across the cuts, and the slice is read with the mirrored edge (lib/warp-glsl.js) in linear light at the point slid
// back along the cuts. The name, range and default of each parameter are in web/effects.json, not here.
//
// The lag. Each slice shows the newest frame taken in at or before `lag * r * rise(u)` seconds ago (r its share of the
// lag), or the oldest kept. The memory is one RGBA32F texture of linear light per frame of the last `lag` seconds and
// the one before them, with each frame's seconds. One pass draws the slices that show one kept frame and adds them to
// the sum of the passes before (two RGBA32F textures that swap); the last pass writes the output. With no lag every
// slice shows the frame in hand, and one pass draws them all. What the effect is handed (docs/page/rendering.md, "Keeping
// pictures from one frame to the next"):
//   - A new frame (`info.repeat` false) is taken in, whether the effect is on (`apply`) or off (`observe`), as the
//     Python takes in every frame. One whose time is before the last one's, or more than JUMP seconds after it, starts
//     the memory again.
//   - A redraw (`info.repeat` true) takes nothing in: it draws the frame it is given as the frame in hand, and the
//     kept frames as they are, at the values it is given.
// A still picture is one first frame at 0 seconds, the height of the first cycle, and has nothing to lag behind.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { span } from './nystagmus.js';

// The same numbers as MOST, ALLOWANCE, JUMP and EDGE in the Python, and the hash's last terms.
export const MOST = 21;
export const ALLOWANCE = 1e-6;
export const JUMP = 1.0;
export const EDGE = 1e-9;
const SHARE = 0, CUT = 1, DELAY = 2;
const SLICES = MOST + 2;
// Stands for no end: the first slice has no lower cut and the last no upper one; a slice another pass draws has both
// here, so that no pixel takes any of it.
const FAR = 1e30;

/** `phase` in the Python: [the cycle's number n, how far through it from 0 up to but not reaching 1]. */
export function phase(seconds, cycle) {
  const s = seconds / cycle + 0.5;
  const n = Math.floor(s + ALLOWANCE);
  return [n, Math.max(s - n, 0.0)];
}

/** `rise` in the Python: the raised cosine, 0 at a cycle's start and end and 1 at its middle. */
export const rise = (u) => (1.0 - Math.cos(2.0 * Math.PI * u)) / 2.0;

const unit = (number, cycleNumber, seed, k) => grainHash(number, 0, cycleNumber, seed, k) / 2 ** 32;

/** `cuts` in the Python: where cuts 0 to MOST lie, as parts of the frame's length across the cuts. */
export function cuts(cycleNumber, slices, uneven, seed) {
  const out = [];
  for (let k = 0; k <= MOST; k++) out.push((k + uneven * 0.5 * (2.0 * unit(k, cycleNumber, seed, CUT) - 1.0)) / slices);
  return out;
}

/** `shares` in the Python: each slice's share of the slide, from -1 to 1. */
export function shares(cycleNumber, seed) {
  return Array.from({ length: SLICES }, (_, j) => 2.0 * unit(j, cycleNumber, seed, SHARE) - 1.0);
}

/** `delays` in the Python: each slice's share of the lag, from 0 to 1. */
export function delays(cycleNumber, seed) {
  return Array.from({ length: SLICES }, (_, j) => unit(j, cycleNumber, seed, DELAY));
}

const SLICE_UNIFORMS = Array.from({ length: SLICES }, (_, j) => `uniform vec3 uSlice${j};`).join('\n');
const SLICE_CALLS = Array.from({ length: SLICES }, (_, j) => `  take(uSlice${j}, p, here, total);`).join('\n');

const FRAGMENT = `
uniform sampler2D uLinear; // the kept frame the slices of this pass show, in linear light
uniform sampler2D uSum;    // what the passes before drew, in linear light
uniform bool uHasSum;
uniform bool uFinal;       // the last pass: encode, and clamp to 0 to 1
uniform vec2 uCentre;      // the frame's middle, in pixels
uniform vec2 uAcross;      // the way across the cuts
uniform vec2 uAlong;       // the way along them, which a slice slides
${SLICE_UNIFORMS}
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void take(vec3 slice, float p, vec2 here, inout vec3 total) {
  float share = clamp(p - slice.x + 0.5, 0.0, 1.0) - clamp(p - slice.y + 0.5, 0.0, 1.0);
  // The slice moved by its slide along the cuts: each pixel reads the picture from behind its move.
  if (share > 0.0) total += share * sampleMirrored(uLinear, here - slice.z * uAlong);
}
void main() {
  vec2 here = gl_FragCoord.xy - 0.5;
  float p = dot(here - uCentre, uAcross);
  vec3 total = uHasSum ? texelFetch(uSum, ivec2(gl_FragCoord.xy), 0).rgb : vec3(0.0);
${SLICE_CALLS}
  outColour = uFinal ? vec4(clamp(linearToSrgb(total), 0.0, 1.0), 1.0) : vec4(total, 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'scenery-slicing',
  create(gpu, { seed } = {}) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('scenery-slicing', FRAGMENT);
    const copy = gpu.program('scenery-slicing/copy', COPY);
    // The kept frames, oldest first: { seconds, texture }.
    let kept = [];

    function forget() {
      for (const entry of kept) gpu.release(entry.texture);
      kept = [];
    }

    function linearOf(input, width, height) {
      const texture = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: toLinear, inputs: { uImage: input }, target: texture });
      return texture;
    }

    /** Keeps the frame, and lets go of every frame older than the newest one at or before `lag` seconds ago. */
    function takeIn(input, seconds, lag, width, height) {
      const last = kept[kept.length - 1];
      if (last && (seconds < last.seconds || seconds - last.seconds > JUMP)) forget();
      kept.push({ seconds, texture: linearOf(input, width, height) });
      while (kept.length >= 2 && kept[1].seconds <= seconds - lag + EDGE) gpu.release(kept.shift().texture);
    }

    /** The kept frame shown for a moment: the newest at or before it, or the oldest kept (`past` in the Python). */
    function past(frames, moment) {
      let chosen = frames[0];
      for (const entry of frames) if (entry.seconds <= moment + EDGE) chosen = entry;
      return chosen;
    }

    return {
      apply({ input, output, values, info, width, height }) {
        const seconds = info.seconds;
        if (!info.repeat) takeIn(input, seconds, values.lag, width, height);
        const [n, u] = phase(seconds, values.cycle);
        const lifted = rise(u);
        if ((values.shift === 0 && values.lag === 0) || lifted === 0 || kept.length === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        // In a redraw the frame in hand is the input, not the last frame taken in.
        let frames = kept;
        let temporary = null;
        if (info.repeat) {
          temporary = { seconds: kept[kept.length - 1].seconds, texture: linearOf(input, width, height) };
          frames = [...kept.slice(0, -1), temporary];
        }
        const angle = (values.angle * Math.PI) / 180;
        const along = [Math.cos(angle), Math.sin(angle)];
        const across = [-Math.sin(angle), Math.cos(angle)];
        const reach = (width * Math.abs(across[0]) + height * Math.abs(across[1])) / 2.0;
        const cut = cuts(n, values.slices, values.uneven, seed).map((c) => -reach + 2.0 * reach * c);
        const bounds = [-FAR, ...cut, FAR];
        const side = span(height, width);
        const share = shares(n, seed);
        const delay = delays(n, seed);
        // Which kept frame each slice shows, and the slices of each.
        const groups = new Map();
        for (let j = 0; j < SLICES; j++) {
          const low = bounds[j], high = bounds[j + 1];
          if (!(high > low) || high < -reach - 1.0 || low > reach + 1.0) continue;
          const source = values.lag > 0 ? past(frames, seconds - values.lag * delay[j] * lifted) : frames[frames.length - 1];
          if (!groups.has(source)) groups.set(source, []);
          groups.get(source).push([j, [low, high, values.shift * share[j] * lifted * side]]);
        }
        const common = { uCentre: [(width - 1) / 2, (height - 1) / 2], uAcross: across, uAlong: along };
        const sums = [];
        let sum = null;
        let left = groups.size;
        for (const [source, slices] of groups) {
          left -= 1;
          const uniforms = { ...common, uHasSum: sum !== null, uFinal: left === 0 };
          for (let j = 0; j < SLICES; j++) uniforms[`uSlice${j}`] = [FAR, FAR, 0];
          for (const [j, slice] of slices) uniforms[`uSlice${j}`] = slice;
          let target = output;
          if (left > 0) {
            target = gpu.acquire(width, height, 'rgba32f');
            sums.push(target);
          }
          gpu.pass({ program, inputs: { uLinear: source.texture, uSum: sum ?? source.texture }, uniforms, target });
          sum = target;
        }
        for (const texture of sums) gpu.release(texture);
        if (temporary) gpu.release(temporary.texture);
      },
      observe({ input, values, info, width, height }) {
        if (!info.repeat) takeIn(input, info.seconds, values.lag, width, height);
      },
      dispose: forget,
    };
  },
};
