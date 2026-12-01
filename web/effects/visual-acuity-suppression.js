// Visual acuity suppression, as sensorium/effects/visual_acuity_suppression.py does it: a Gaussian blur of the
// whole picture, done in linear light. The name, range and default of `blur` are in web/effects.json.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

// The Gaussian is cut off this many standard deviations from its centre (REACH in the Python file).
const REACH = 4.0;

// The sRGB picture becomes linear light in a texture of its own, so that the blur's many reads are plain
// reads. Without it every one of a pixel's hundreds of neighbours would be converted again.
const TO_LINEAR = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 srgb = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  outColour = vec4(srgbToLinear(srgb), 1.0);
}`;

// One pass of the blur along one axis. The weights are worked out here from sigma, as the Python does, and
// divided by the same sum (uNorm, which the script works out as the Python does). A read outside the picture
// is a read of its nearest edge pixel, so the edges do not darken.
const blurPass = (encode) => `
uniform sampler2D uImage;
uniform ivec2 uStep;
uniform float uSigma;
uniform int uRadius;
uniform float uNorm;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 sum = texelFetch(uImage, here, 0).rgb;
  for (int offset = 1; offset <= uRadius; offset++) {
    float x = float(offset) / uSigma;
    float weight = exp(-0.5 * x * x);
    ivec2 a = clamp(here - uStep * offset, ivec2(0), size - 1);
    ivec2 b = clamp(here + uStep * offset, ivec2(0), size - 1);
    sum += weight * (texelFetch(uImage, a, 0).rgb + texelFetch(uImage, b, 0).rgb);
  }
  vec3 blurred = sum / uNorm;
  ${encode ? 'outColour = vec4(clamp(linearToSrgb(blurred), 0.0, 1.0), 1.0);' : 'outColour = vec4(blurred, 1.0);'}
}`;

/** sigma and radius as the Python works them out, and the sum its weights are divided by. */
export function kernel(blur, height) {
  const sigma = blur * height;
  const radius = Math.max(1, Math.ceil(REACH * sigma));
  let sum = 1.0; // the weight at offset 0
  for (let offset = 1; offset <= radius; offset++) sum += 2.0 * Math.exp(-0.5 * (offset / sigma) ** 2);
  return { sigma, radius, norm: sum };
}

export default {
  name: 'visual-acuity-suppression',
  create(gpu) {
    const toLinear = gpu.program('visual-acuity-suppression/to-linear', TO_LINEAR);
    const across = gpu.program('visual-acuity-suppression/across', blurPass(false));
    const down = gpu.program('visual-acuity-suppression/down', blurPass(true));
    return {
      apply({ input, output, values, width, height }) {
        const { sigma, radius, norm } = kernel(values.blur, height);
        const linear = gpu.acquire(width, height, 'rgba32f');
        const wide = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        const shared = { uSigma: sigma, uRadius: radius, uNorm: norm };
        gpu.pass({ program: across, inputs: { uImage: linear }, uniforms: { ...shared, uStep: [1, 0] }, target: wide });
        gpu.pass({ program: down, inputs: { uImage: wide }, uniforms: { ...shared, uStep: [0, 1] }, target: output });
        gpu.release(linear);
        gpu.release(wide);
      },
      dispose() {},
    };
  },
};
