// Stepped copies, as sensorium/effects/stepped_copies.py does it: the picture is followed by a few see-through
// copies of itself, stepped one behind another along a line, in linear light. Copy k of n (k from 1 to n) reads the
// picture at the point k / n * reach * height back along the angle, with the mirrored edge (lib/warp-glsl.js), and
// takes the weight with index k - 1. The weights are (1 - fade) ** i for i from 0 to n - 1, scaled in script to add up
// to 1, and are passed as six single numbers (a list is not a kind of uniform `gpu.pass` sets). The share of the
// light the copies carry at a pixel is `solidity`, times the place weight when `place` is not 0. Where `place` is not
// 0 and the share is 0 the pixel is the input's own texel, not its round trip through linear light.
// The name, range and default of each parameter are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

const MOST_COPIES = 6; // the top of the `copies` range

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform vec2 uStep;      // the step from one copy to the next, in pixels: reach * height / n along the angle
uniform int uCount;      // n
uniform float uW0;
uniform float uW1;
uniform float uW2;
uniform float uW3;
uniform float uW4;
uniform float uW5;
uniform float uSolidity;
uniform float uPlace;
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}

// place_weight of the Python for the pixel at (x, y) of a frame width by height: m is 1 at the centre and 0 on every
// edge (an axis one pixel long counts as the centre), u its smooth step.
float placeWeight(vec2 here, vec2 size) {
  float mx = 1.0;
  float my = 1.0;
  if (size.x > 1.0) mx = 1.0 - abs(2.0 * here.x / (size.x - 1.0) - 1.0);
  if (size.y > 1.0) my = 1.0 - abs(2.0 * here.y / (size.y - 1.0) - 1.0);
  float m = min(mx, my);
  float u = m * m * (3.0 - 2.0 * m);
  return uPlace >= 0.0 ? 1.0 - uPlace * (1.0 - u) : 1.0 + uPlace * u;
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec2 here = gl_FragCoord.xy - 0.5;
  float share = uSolidity;
  if (uPlace != 0.0) {
    share = uSolidity * placeWeight(here, vec2(textureSize(uLinear, 0)));
    // Where no copy shows, the input's own numbers come back.
    if (!(share > 0.0)) {
      outColour = vec4(texelFetch(uImage, cell, 0).rgb, 1.0);
      return;
    }
  }
  float weights[${MOST_COPIES}] = float[${MOST_COPIES}](uW0, uW1, uW2, uW3, uW4, uW5);
  vec3 copies = vec3(0.0);
  for (int k = 1; k <= ${MOST_COPIES}; k++) {
    if (k > uCount) break;
    copies += weights[k - 1] * sampleMirrored(uLinear, here - float(k) * uStep);
  }
  vec3 linear = texelFetch(uLinear, cell, 0).rgb;
  outColour = vec4(clamp(linearToSrgb((1.0 - share) * linear + share * copies), 0.0, 1.0), 1.0);
}`;

// The input's pixels, as they are: what the effect gives when `solidity` is 0 (the page's own `isOff` judges by the
// strength parameter, `reach`, so this module sees that case).
const COPY_FRAGMENT = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

/** The nearest whole number of copies, a half rounding up (copy_count in the Python). */
export const copyCount = (copies) => Math.floor(copies + 0.5);

/** The six weights, (1 - fade) ** i scaled to add up to 1, the unused ones 0. At a fade of 1 the first takes it all. */
export function copyWeights(copies, fade) {
  const n = copyCount(copies);
  const raw = Array.from({ length: n }, (_, i) => (1.0 - fade) ** i); // 0 ** 0 is 1
  const total = raw.reduce((a, b) => a + b, 0);
  return Array.from({ length: MOST_COPIES }, (_, i) => (i < n ? raw[i] / total : 0));
}

export default {
  name: 'stepped-copies',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('stepped-copies', FRAGMENT);
    const copy = gpu.program('stepped-copies/copy', COPY_FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const n = copyCount(values.copies);
        if (values.solidity === 0 || values.reach === 0 || n < 1) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const angle = (values.angle * Math.PI) / 180;
        const step = (values.reach * height) / n;
        const weights = copyWeights(values.copies, values.fade);
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uImage: input, uLinear: linear },
          uniforms: {
            uStep: [step * Math.cos(angle), step * Math.sin(angle)],
            uCount: n,
            uW0: weights[0], uW1: weights[1], uW2: weights[2], uW3: weights[3], uW4: weights[4], uW5: weights[5],
            uSolidity: values.solidity,
            uPlace: values.place,
          },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
