// Visual noise, as sensorium/effects/visual_noise.py does it: grain from whole-number arithmetic alone, so the
// page draws the very same grain. `grainHash` turns five whole numbers (a cell's column and row, the time step,
// the seed and a stream number) into one unsigned 32-bit number, every product wrapping round, as the Python's
// does. A grain value is four of those divided by 2**32, summed, then scaled to a mean of 0 and a spread of 1.
// Every pixel of a cell has the same value. The grain is added to the sRGB-encoded values and held to 0 to 1.
//
// The effect's seed comes in `create`'s second argument (the page makes one if the caller gave none, see
// lib/seed.js), and the frame's seconds in `info`. The name, range and default of `amount`, `size`, `rate`
// and `colour` are in web/effects.json, not here.

// The hash and the grain value as shader source. The test builds its own shader from this same text.
export const HASH_GLSL = `
const uint M1 = 0x9E3779B1u, M2 = 0x85EBCA77u, M3 = 0xC2B2AE3Du, M4 = 0x27D4EB2Fu, M5 = 0x165667B1u;
const uint F1 = 0x7FEB352Du, F2 = 0x846CA68Bu;

uint grainHash(int cx, int cy, int n, int seed, int k) {
  uint h = uint(cx) * M1 ^ uint(cy) * M2 ^ uint(n) * M3 ^ uint(seed) * M4 ^ uint(k) * M5;
  h ^= h >> 16u;
  h *= F1;
  h ^= h >> 15u;
  h *= F2;
  h ^= h >> 16u;
  return h;
}

// One grain value for a cell: four hashes, each as a share of 2**32, summed, with a mean of 0 and a spread of 1.
float grainValue(ivec2 cell, int n, int seed, int k) {
  float total = 0.0;
  for (int j = 0; j < 4; j++) total += float(grainHash(cell.x, cell.y, n, seed, k + j)) / 4294967296.0;
  return (total - 2.0) * sqrt(3.0);
}
`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform int uCell;
uniform int uStep;
uniform int uSeed;
uniform float uAmount;
uniform float uColour;
out vec4 outColour;
${HASH_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 srgb = texelFetch(uImage, here, 0).rgb;
  ivec2 cell = here / uCell;
  vec3 grain = vec3(0.0);
  if (uColour < 1.0) grain += (1.0 - uColour) * grainValue(cell, uStep, uSeed, 0);
  if (uColour > 0.0) grain += uColour * vec3(grainValue(cell, uStep, uSeed, 4), grainValue(cell, uStep, uSeed, 8), grainValue(cell, uStep, uSeed, 12));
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

/** The width of one grain in pixels: `max(1, round(size * height))`. */
export function cellSize(size, height) {
  return Math.max(1, roundHalfEven(size * height));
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
      apply({ input, output, values, info, height }) {
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: {
            uCell: cellSize(values.size, height),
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
