// Visual haze, as sensorium/effects/visual_haze.py does it, in one pass in linear light: one even veil of a
// single grey laid over the whole picture. The veil's grey is `lightness` read as an sRGB-encoded value, so the
// script converts it to linear light once, in 64-bit numbers as the Python does, and the shader mixes with it.
// The name, range and default of both parameters are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform float uDensity;
uniform float uVeil;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 linear = srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb);
  linear = linear * (1.0 - uDensity) + uVeil * uDensity;
  outColour = vec4(clamp(linearToSrgb(linear), 0.0, 1.0), 1.0);
}`;

/** One sRGB-encoded value as linear light (`srgb_to_linear` of colour.py, for one number). */
export function srgbToLinear(value) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export default {
  name: 'visual-haze',
  create(gpu) {
    const program = gpu.program('visual-haze', FRAGMENT);
    return {
      apply({ input, output, values }) {
        gpu.pass({ program, inputs: { uImage: input }, uniforms: { uDensity: values.density, uVeil: srgbToLinear(values.lightness) }, target: output });
      },
      dispose() {},
    };
  },
};
