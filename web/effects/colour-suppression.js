// Colour suppression, as sensorium/effects/colour_suppression.py does it, in one pass in linear light: every
// colour moves `greyness` of the way to the grey of its own luminance, then every pixel's light is multiplied by
// 1 minus `darkening`. The name, range and default of both are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform float uGreyness;
uniform float uDarkening;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 linear = srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb);
  float grey = dot(linear, LUMINANCE);
  linear = (grey + (linear - grey) * (1.0 - uGreyness)) * (1.0 - uDarkening);
  outColour = vec4(clamp(linearToSrgb(linear), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'colour-suppression',
  create(gpu) {
    const program = gpu.program('colour-suppression', FRAGMENT);
    return {
      apply({ input, output, values }) {
        gpu.pass({ program, inputs: { uImage: input }, uniforms: { uGreyness: values.greyness, uDarkening: values.darkening }, target: output });
      },
      dispose() {},
    };
  },
};
