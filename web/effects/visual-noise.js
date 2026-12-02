// Visual noise, as sensorium/effects/visual_noise.py does it: grain from whole-number arithmetic alone, so the
// page draws the very same grain. `grainHash` turns five whole numbers (a cell's column and row, the time step,
// the seed and a stream number) into one unsigned 32-bit number, every product wrapping round, as the Python's
// does. A draw is four of those divided by 2**32, summed, then scaled to a mean of 0 and a spread of 1. A cell's grain
// (FL-03, `grain_field`) is its draw less the mean of the draws of the 3 by 3 cells centred on it, itself included,
// divided by sqrt(8 / 9) so that the spread stays 1: neighbouring cells no longer lean the same way together, so a block
// of the flash count's grid does not brighten and darken as one. The draws are read one cell past the frame on every
// side (a column or row of -1 is hashed as the Python hashes it, wrapped to 32 bits). The cell is a part of the fitted
// height (`span` in nystagmus.js). Every pixel of a cell has the same value. The grain is added to the sRGB-encoded
// values and held to 0 to 1.
//
// The effect's seed comes in `create`'s second argument (the page makes one if the caller gave none, see
// lib/seed.js), and the frame's seconds in `info`. The name, range and default of `amount`, `size`, `rate`
// and `colour` are in web/effects.json, not here.

// The hash and the grain value as shader source live in lib/hash-glsl.js, since drifting uses the hash too. They
// are re-exported here because the test of the page's arithmetic reads them from this module.
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { span } from './nystagmus.js';
export { HASH_GLSL };

const FRAGMENT = `
uniform sampler2D uImage;
uniform int uCell;
uniform int uStep;
uniform int uSeed;
uniform float uAmount;
uniform float uColour;
out vec4 outColour;
${HASH_GLSL}
// grain_field of visual_noise.py for one cell and stream: the sum runs as the Python's does (rows of the 3 by 3 outer,
// columns inner), then is divided by 9.
float grainField(ivec2 cell, int k) {
  float total = 0.0;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) total += grainValue(cell + ivec2(dx, dy), uStep, uSeed, k);
  }
  return (grainValue(cell, uStep, uSeed, k) - total / 9.0) / sqrt(8.0 / 9.0);
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 srgb = texelFetch(uImage, here, 0).rgb;
  ivec2 cell = here / uCell;
  vec3 grain = vec3(0.0);
  if (uColour < 1.0) grain += (1.0 - uColour) * grainField(cell, 0);
  if (uColour > 0.0) grain += uColour * vec3(grainField(cell, 4), grainField(cell, 8), grainField(cell, 12));
  outColour = vec4(clamp(srgb + uAmount * grain, 0.0, 1.0), 1.0);
}`;

/** Python's `round` of a number: halves go to the even whole number, where `Math.round` takes them up. */
export function roundHalfEven(x) {
  const floor = Math.floor(x);
  const rest = x - floor;
  if (rest < 0.5) return floor;
  if (rest > 0.5) return floor + 1;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** The width of one grain in pixels: `max(1, round(size * span(height, width)))`, span being the fitted height. */
export function cellSize(size, height, width) {
  return Math.max(1, roundHalfEven(size * span(height, width)));
}

/** Which grain pattern a moment has, as `time_step` does: the count of whole steps of 1 / rate that have passed,
 *  with the same small allowance (frame 123 at 30 a second would otherwise land a hair before its step). */
export function timeStep(seconds, rate) {
  return Math.floor(seconds * rate + 1e-6);
}

export default {
  name: 'visual-noise',
  create(gpu, { seed }) {
    const program = gpu.program('visual-noise', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: {
            uCell: cellSize(values.size, height, width),
            uStep: timeStep(info.seconds, values.rate) | 0, // the Python cuts it to 32 bits (`& 0xFFFFFFFF`); so does this
            uSeed: seed,
            uAmount: values.amount,
            uColour: values.colour,
          },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
