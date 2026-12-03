// Visual haze, as sensorium/effects/visual_haze.py does it, in one pass in linear light: a veil of a single grey laid
// over the picture. The veil's grey is `lightness` read as an sRGB-encoded value, so the script converts it to
// linear light once, in 64-bit numbers as the Python does, and the shader mixes with it.
//
// `patchy` and `rise` (FX-23): at patchy 0 the veil is even, with the arithmetic it always had. Above 0 the veil's
// share at each pixel is density times (1 - patchy + patchy times the cloud), the cloud of lib/cloud-glsl.js with its
// larger lattice step half the fitted height, moved up the frame by rise times the seconds and sliding to a new
// pattern each fitted height it travels. The effect's seed comes in `create`'s second argument (the Python's when
// it is given, see lib/seed.js), and the frame's seconds in `info`. `floor` (FX-27) multiplies the share by what each
// row keeps: at 1, all of it on the bottom row, falling by a smooth step to none at the middle of the height and
// above; at a share between, it falls by that share. A pixel the veil does not reach is the input's own texel. The name, range and default of each parameter
// are in web/effects.json, not here.
//
// `density` is read through `evenSteps` (FX-38), as the Python reads it: the veil's share is
// 0.9 * (exp(3.2 * density / 0.9) - 1) / (exp(3.2) - 1), worked out here in 64-bit numbers once a frame.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { LATTICE_GLSL } from '../lib/lattice-glsl.js';
import { CLOUD_GLSL, HAZE_CUTS, cloudUniforms } from '../lib/cloud-glsl.js';

// The haze's surfaces are streams 0 and 1 of its seed (STREAM in the Python), and the larger lattice step is half
// the fitted height.
const STREAM = 0;
const ACROSS = 0.5;
// How much the veil's share bends up as `density` rises (HAZE_BEND in the Python).
export const HAZE_BEND = 3.2;

/** A strength read so that equal steps of it are near-equal steps of what is seen (`even_steps` in visual_haze.py):
 * 0 at 0, `top` at `top`, and `top * (exp(bend * value / top) - 1) / (exp(bend) - 1)` between. */
export function evenSteps(value, top, bend) {
  return top * (Math.expm1((bend * value) / top) / Math.expm1(bend));
}

const FRAGMENT = `
uniform sampler2D uImage;
uniform float uDensity;
uniform float uVeil;
uniform float uPatchy;
uniform float uFloor;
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
void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 linear = srgbToLinear(texel);
  float share = uDensity;
  if (uPatchy > 0.0) {
    float cloud = cloudAt(cloudPoint(gl_FragCoord.xy, uSize, uFitted, uShift), ${ACROSS}, uStep, uMixing, uNorm, uSeed, ${STREAM}, vec2(${HAZE_CUTS[0]}, ${HAZE_CUTS[1]}));
    share = uDensity * ((1.0 - uPatchy) + uPatchy * cloud);
  }
  if (uFloor > 0.0) {
    // \`floored\` in the Python: the row, from 0 at the top, against the middle of the height.
    float middle = (uSize.y - 1.0) / 2.0;
    float p = middle > 0.0 ? clamp((gl_FragCoord.y - 0.5 - middle) / middle, 0.0, 1.0) : 1.0;
    float ramp = p * p * (3.0 - 2.0 * p);
    share *= 1.0 - uFloor * (1.0 - ramp);
    if (share == 0.0) {
      outColour = vec4(texel, 1.0);
      return;
    }
  }
  linear = linear * (1.0 - share) + uVeil * share;
  outColour = vec4(clamp(linearToSrgb(linear), 0.0, 1.0), 1.0);
}`;

/** One sRGB-encoded value as linear light (`srgb_to_linear` of colour.py, for one number). */
export function srgbToLinear(value) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export default {
  name: 'visual-haze',
  create(gpu, { seed }) {
    const program = gpu.program('visual-haze', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        // The clouds rise `rise` fitted heights a second: the pattern is moved by that much up, and its count of
        // patterns is how far it has travelled.
        const travel = values.rise * info.seconds;
        const cloud = cloudUniforms(Math.abs(travel), height, width);
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: {
            uDensity: evenSteps(values.density, 0.9, HAZE_BEND),
            uVeil: srgbToLinear(values.lightness),
            uPatchy: values.patchy,
            uFloor: values.floor,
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
