// Visual noise, as sensorium/effects/visual_noise.py does it: grain from whole-number arithmetic alone, so the
// page draws the very same grain. `grainHash` turns five whole numbers (a cell's column and row, the time step,
// the seed and a stream number) into one unsigned 32-bit number, every product wrapping round, as the Python's
// does. A draw is four of those divided by 2**32, summed, then scaled to a mean of 0 and a spread of 1. A cell's grain
// (FL-03, `grain_field`) is its draw less the mean of the draws of the 3 by 3 cells centred on it, itself included,
// divided by sqrt(8 / 9) so that the spread stays 1: neighbouring cells no longer lean the same way together, so a block
// of the flash count's grid does not brighten and darken as one. The draws are read one cell past the frame on every
// side (a column or row of -1 is hashed as the Python hashes it, wrapped to 32 bits). The cell is a part of the fitted
// height (`span` in nystagmus.js). Every pixel of a cell has the same value. The grain is laid on in linear light
// (`lay` in the Python, FX-38): each channel's light gets the grain, held to REACH spreads either way, times a spread
// that is `amount` times the slope of the sRGB curve at the pixel's own level, held to what leaves the channel KEEP of
// its light and of its room to white. So the grain adds as much light as it takes, at every level.
//
// Static in patches (`patchy`, FX-23): at patchy 0 the grain is everywhere. Above 0 the grain's spread at each pixel,
// after the room has held it, is multiplied by (1 - patchy + patchy times the cloud), the cloud of
// lib/cloud-glsl.js with its larger lattice step 0.3 of the fitted height, from the grain's own seed on streams 16
// and 17, drifting a tenth of the fitted height a second in a direction set by stream 18 and sliding to a new
// pattern every ten seconds.
//
// The effect's seed comes in `create`'s second argument (the page makes one if the caller gave none, see
// lib/seed.js), and the frame's seconds in `info`. The name, range and default of `amount`, `size`, `rate`
// and `colour` are in web/effects.json, not here.

// The hash and the grain value as shader source live in lib/hash-glsl.js, since drifting uses the hash too. They
// are re-exported here because the test of the page's arithmetic reads them from this module.
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { LATTICE_GLSL } from '../lib/lattice-glsl.js';
import { CLOUD_GLSL, GRAIN_CUTS, cloudUniforms } from '../lib/cloud-glsl.js';
import { grainHash } from '../lib/hash.js';
import { span } from './nystagmus.js';
export { HASH_GLSL };

// The figures of visual_noise.py: the cloud's streams, the stream of its direction, the larger lattice step as a
// part of the fitted height, its speed in fitted heights a second and its patterns a second.
const CLOUD = 16;
const DIRECTION = 18;
const PATCH = 0.3;
const DRIFT = 0.1;
const RENEW = 0.1;
// REACH and KEEP of visual_noise.py: how far the grain may reach, in spreads, and the part of its light and of its
// room to white that a pixel keeps.
export const REACH = 3.0;
export const KEEP = 0.2;

const FRAGMENT = `
uniform sampler2D uImage;
uniform int uCell;
uniform int uStep;
uniform int uSeed;
uniform float uAmount;
uniform float uColour;
uniform float uPatchy;
uniform vec2 uSize;
uniform float uFitted;
uniform vec2 uShift;
uniform int uCloudStep;
uniform float uMixing;
uniform float uNorm;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
${LATTICE_GLSL}
${CLOUD_GLSL}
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
  float share = 1.0;
  if (uPatchy > 0.0) {
    float cloud = cloudAt(cloudPoint(gl_FragCoord.xy, uSize, uFitted, uShift), ${PATCH}, uCloudStep, uMixing, uNorm, uSeed, ${CLOUD}, vec2(${GRAIN_CUTS[0]}, ${GRAIN_CUTS[1]}));
    share = (1.0 - uPatchy) + uPatchy * cloud;
  }
  // lay() of the Python: the slope of the sRGB curve at the pixel's level, the spread held to the room, the grain
  // held to its reach and added to the light.
  vec3 light = srgbToLinear(srgb);
  vec3 slope = mix(2.4 / 1.055 * pow((max(srgb, vec3(0.04045)) + 0.055) / 1.055, vec3(1.4)), vec3(1.0 / 12.92), lessThanEqual(srgb, vec3(0.04045)));
  vec3 room = ${(1 - KEEP).toFixed(1)} * min(light, 1.0 - light) / ${REACH.toFixed(1)};
  vec3 spread = share * min(uAmount * slope, room);
  vec3 held = clamp(grain, -${REACH.toFixed(1)}, ${REACH.toFixed(1)});
  outColour = vec4(clamp(linearToSrgb(clamp(light + spread * held, 0.0, 1.0)), 0.0, 1.0), 1.0);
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

/** The way the patches drift, as an angle in radians: `lattice_height(0, 0, 0, seed, DIRECTION)` of the Python, a
 *  number from -0.5 to 0.5, plus a half, as a part of a whole turn. */
export function driftAngle(seed) {
  return 2.0 * Math.PI * (grainHash(0, 0, 0, seed, DIRECTION) / 4294967296.0 - 0.5 + 0.5);
}

export default {
  name: 'visual-noise',
  create(gpu, { seed }) {
    const program = gpu.program('visual-noise', FRAGMENT);
    const angle = driftAngle(seed);
    return {
      apply({ input, output, values, info, width, height }) {
        const travel = DRIFT * info.seconds;
        const cloud = cloudUniforms(RENEW * info.seconds, height, width);
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: {
            uCell: cellSize(values.size, height, width),
            uStep: timeStep(info.seconds, values.rate) | 0, // the Python cuts it to 32 bits (`& 0xFFFFFFFF`); so does this
            uSeed: seed,
            uAmount: values.amount,
            uColour: values.colour,
            uPatchy: values.patchy,
            uSize: [width, height],
            uFitted: cloud.fitted,
            uShift: [travel * Math.cos(angle), travel * Math.sin(angle)],
            uCloudStep: cloud.n | 0,
            uMixing: cloud.mixing,
            uNorm: cloud.norm,
          },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
