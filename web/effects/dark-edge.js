// Dark edge, as sensorium/effects/dark_edge.py does it: the picture darkens toward its edges and corners.
// `rho` is a pixel's distance from the frame's centre, ((width - 1) / 2, (height - 1) / 2), as a share of the
// centre's distance to a corner. The weight is 0 where rho is at most 1 - reach and rises along a smooth step to
// 1 at rho 1. A pixel with no weight keeps the input's own numbers, as the Python's does. The name, range and
// default of each parameter are in web/effects.json, not here.
//
// The edge as moving smoke (FX-31). `surge` grows the reach by up to half of itself on a raised cosine, once every
// `loop` seconds; the script works it out in 64-bit numbers, as the Python does, and hands the shader the reach of
// this frame. With `smoke` above 0 the start of the darkening moves in and out by up to SMOKE_SHIFT of the way to the
// centre, by the cloud of lib/cloud-glsl.js (its larger lattice step SMOKE_ACROSS of the fitted height, moved up by
// `drift` times the seconds and sliding to a new pattern each fitted height it travels, from the effect's own seed),
// and the band is UNEVEN as dark where the cloud is none. `spare` multiplies the weight by what the Python's `spared`
// keeps: at 1, none on the bottom row within SPARE_FLAT of the half-width round the centre, coming back by a smooth
// step toward the sides and the middle of the height.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { LATTICE_GLSL } from '../lib/lattice-glsl.js';
import { CLOUD_GLSL, cloudUniforms } from '../lib/cloud-glsl.js';

// The figures of dark_edge.py.
export const SMOKE_ACROSS = 0.3;
export const SMOKE_CUTS = [-0.25, 0.25];
export const STREAM = 0;
export const SMOKE_SHIFT = 0.25;
export const UNEVEN = 0.5;
export const SURGE_GROWTH = 0.5;
export const SPARE_FLAT = 0.4;

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec2 uCentre;
uniform float uCorner;
uniform float uDarkness;
uniform float uReach;
uniform float uSmoke;
uniform float uSpare;
uniform vec2 uSize;
uniform float uFitted;
uniform vec2 uShift;
uniform int uStep;
uniform float uMixing;
uniform float uNorm;
uniform int uSeed;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
${LATTICE_GLSL}
${CLOUD_GLSL}
float smoothStep01(float s) { return s * s * (3.0 - 2.0 * s); }
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 srgb = texelFetch(uImage, here, 0).rgb;
  float weight = 0.0;
  if (uCorner > 0.0) { // a one-pixel frame has no edge
    float rho = length(vec2(here) - uCentre) / uCorner;
    if (uSmoke > 0.0) {
      float c = cloudAt(cloudPoint(gl_FragCoord.xy, uSize, uFitted, uShift), ${SMOKE_ACROSS}, uStep, uMixing, uNorm, uSeed, ${STREAM}, vec2(${SMOKE_CUTS[0]}, ${SMOKE_CUTS[1]}));
      float start = (1.0 - uReach) - uSmoke * ${SMOKE_SHIFT} * (2.0 * c - 1.0);
      weight = smoothStep01(clamp((rho - start) / uReach, 0.0, 1.0));
      weight *= 1.0 - uSmoke * (1.0 - ${UNEVEN}) * (1.0 - c);
    } else {
      float s = clamp((rho - (1.0 - uReach)) / uReach, 0.0, 1.0);
      weight = s * s * (3.0 - 2.0 * s);
    }
    if (uSpare > 0.0) {
      // \`spared\` in the Python: the row from 0 at the top against the middle of the height, the column against the
      // middle of the width.
      vec2 at = gl_FragCoord.xy - 0.5;
      float middleRow = (uSize.y - 1.0) / 2.0;
      float down = middleRow > 0.0 ? clamp((at.y - middleRow) / middleRow, 0.0, 1.0) : 1.0;
      float middleColumn = (uSize.x - 1.0) / 2.0;
      float side = middleColumn > 0.0 ? clamp((abs(at.x - middleColumn) / middleColumn - ${SPARE_FLAT}) / (1.0 - ${SPARE_FLAT}), 0.0, 1.0) : 0.0;
      weight *= 1.0 - uSpare * smoothStep01(down) * (1.0 - smoothStep01(side));
    }
  }
  if (weight > 0.0) {
    srgb = clamp(linearToSrgb(srgbToLinear(srgb) * (1.0 - uDarkness * weight)), 0.0, 1.0);
  }
  outColour = vec4(srgb, 1.0);
}`;

/** The reach at this time, as dark_edge.py's `surged` works it out. */
export function surged(reach, surge, loop, seconds) {
  if (surge === 0) return reach;
  const rise = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * seconds) / loop));
  return reach * (1.0 + SURGE_GROWTH * surge * rise);
}

export default {
  name: 'dark-edge',
  create(gpu, { seed }) {
    const program = gpu.program('dark-edge', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const cx = (width - 1) / 2;
        const cy = (height - 1) / 2;
        // The smoke rises `drift` fitted heights a second: the pattern is moved up by that much, and its count of
        // patterns is how far it has travelled.
        const travel = values.drift * info.seconds;
        const cloud = cloudUniforms(Math.abs(travel), height, width);
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: {
            uCentre: [cx, cy],
            uCorner: Math.hypot(cx, cy),
            uDarkness: values.darkness,
            uReach: surged(values.reach, values.surge, values.loop, info.seconds),
            uSmoke: values.smoke,
            uSpare: values.spare,
            uSize: [width, height],
            uFitted: cloud.fitted,
            uShift: [0, -travel],
            uStep: cloud.n | 0,
            uMixing: cloud.mixing,
            uNorm: cloud.norm,
            uSeed: seed,
          },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
