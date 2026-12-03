// Sudden jolts, as sensorium/effects/jolts.py does it: now and then the whole picture is knocked a small way in one
// direction and settles back. Built to the jittery shifts reply 032 lists, so it has no Effect Index entry.
//
// Once a frame, in script and in 64-bit numbers, as the Python does: the jolts' starts (`Schedule` of blinks.js: the
// first at 0 seconds, each next one `gap` after it, never under `floorGap`), the last start at or before the frame's
// seconds, how far the picture stands from its place (`knock`: the full knock at the start, a damped swing after, 0 from
// `settle` on), and the jolt's direction from the hash. The knock is a part of the fitted height (`span` of
// nystagmus.js). The shader reads the picture in linear light at the shifted points with the mirrored edge
// (lib/warp-glsl.js), encodes and clamps. A frame between jolts keeps the input's own numbers.
//
// A still picture stands in its own place, as the Python's with no frame rate does: a still is told from a frame of a
// clip as blinks.js tells it, by an info with no `repeat`. The name, range and default of each parameter are in
// web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { Schedule } from './blinks.js';
import { span } from './nystagmus.js';

// The same numbers as MIN_GAP, OPEN_AFTER, CYCLES, DAMP and DIRECTION in the Python.
export const MIN_GAP = 1.0;
export const OPEN_AFTER = 0.5;
export const CYCLES = 0.75;
export const DAMP = 3.0;
export const DIRECTION = 1;

/** `floor_gap` in jolts.py: the shortest gap from one jolt's start to the next. */
export function floorGap(settle) {
  return Math.max(MIN_GAP, settle + OPEN_AFTER);
}

/** `knock` in jolts.py: how far the picture stands from its place, as a part of the knock. */
export function knock(since, settle) {
  if (since < 0.0 || since >= settle) return 0.0;
  const x = since / settle;
  return Math.exp(-DAMP * x) * Math.cos(2.0 * Math.PI * CYCLES * x);
}

/** `direction` in jolts.py: the direction of jolt `number`, in radians. */
export function direction(number, seed) {
  return (2.0 * Math.PI * grainHash(0, 0, number, seed, DIRECTION)) / 2 ** 32;
}

const FRAGMENT = `
uniform sampler2D uLinear;
uniform vec2 uMove;   // how far the picture is moved, in pixels (x, y)
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  vec2 here = gl_FragCoord.xy - 0.5;
  // The picture moved by uMove: each pixel reads the picture from behind its move.
  outColour = vec4(clamp(linearToSrgb(sampleMirrored(uLinear, here - uMove)), 0.0, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'jolts',
  create(gpu, { seed } = {}) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('jolts', FRAGMENT);
    const copy = gpu.program('jolts/copy', COPY);
    const schedule = new Schedule(seed);
    return {
      apply({ input, output, values, info, width, height }) {
        let dx = 0.0;
        let dy = 0.0;
        if (info.repeat !== undefined) {
          const [number, start] = schedule.event(info.seconds, values.every, values.uneven, floorGap(values.settle), 0.0);
          const far = values.size * knock(info.seconds - start, values.settle);
          const angle = direction(number, seed);
          dx = far * Math.cos(angle);
          dy = far * Math.sin(angle);
        }
        if (dx === 0.0 && dy === 0.0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const side = span(height, width);
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({ program, inputs: { uLinear: linear }, uniforms: { uMove: [dx * side, dy * side] }, target: output });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
