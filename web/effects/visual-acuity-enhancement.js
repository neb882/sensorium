// Visual acuity enhancement, as sensorium/effects/visual_acuity_enhancement.py does it: the picture's detail, which
// is the picture less a blurred copy of itself, is added to it again, in linear light, over the whole frame or a
// part of it (`place`). The name, range and default of each parameter are in web/effects.json.
//
// The blur is that of visual acuity suppression (its to-linear pass and its blur program, a pass down and then a
// pass across, with the standard deviation `radius` times the height). The last pass works out
// `sharp = clamp(linear + amount * (linear - soft), 0, 1)`, mixes it with the picture's light by the place weight
// and encodes it; where the weight is 0 it writes the input's own texel.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { PLACE_GLSL } from '../lib/place-glsl.js';
import { TO_LINEAR, blurPass, kernelOf } from './visual-acuity-suppression.js';

const SHARPEN = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform sampler2D uSoft;
uniform float uAmount;
uniform float uPlace;
out vec4 outColour;
${COLOUR_GLSL}
${PLACE_GLSL}
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  float weight = 1.0;
  if (uPlace != 0.0) {
    weight = placeWeight(gl_FragCoord.xy - 0.5, vec2(textureSize(uLinear, 0)), uPlace);
    // Where the sharpening does not show, the input's own numbers come back.
    if (!(weight > 0.0)) {
      outColour = vec4(texelFetch(uImage, cell, 0).rgb, 1.0);
      return;
    }
  }
  vec3 linear = texelFetch(uLinear, cell, 0).rgb;
  vec3 soft = texelFetch(uSoft, cell, 0).rgb;
  // The cut comes before the encoding: beside a bright edge the sum can fall below 0.
  vec3 sharp = clamp(linear + uAmount * (linear - soft), 0.0, 1.0);
  if (uPlace != 0.0) sharp = linear + weight * (sharp - linear);
  outColour = vec4(clamp(linearToSrgb(sharp), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'visual-acuity-enhancement',
  create(gpu) {
    // The same keys and the same source as visual acuity suppression's, so the two share the compiled programs.
    const toLinear = gpu.program('visual-acuity-suppression/to-linear', TO_LINEAR);
    const blur = gpu.program('visual-acuity-suppression/across', blurPass(false));
    const sharpen = gpu.program('visual-acuity-enhancement', SHARPEN);
    return {
      apply({ input, output, values, width, height }) {
        const { sigma, radius, norm } = kernelOf(values.radius * height);
        const linear = gpu.acquire(width, height, 'rgba32f');
        const tall = gpu.acquire(width, height, 'rgba32f');
        const soft = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        const shared = { uSigma: sigma, uRadius: radius, uNorm: norm };
        gpu.pass({ program: blur, inputs: { uImage: linear }, uniforms: { ...shared, uStep: [0, 1] }, target: tall });
        gpu.pass({ program: blur, inputs: { uImage: tall }, uniforms: { ...shared, uStep: [1, 0] }, target: soft });
        gpu.pass({
          program: sharpen,
          inputs: { uImage: input, uLinear: linear, uSoft: soft },
          uniforms: { uAmount: values.amount, uPlace: values.place },
          target: output,
        });
        gpu.release(linear);
        gpu.release(tall);
        gpu.release(soft);
      },
      dispose() {},
    };
  },
};
