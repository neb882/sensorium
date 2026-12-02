// Brightness alteration, as sensorium/effects/brightness_alteration.py does it: in linear light every pixel is
// multiplied by 2 ** (stops * level), then held to 0 to 1. `level` is how much of the change is on at this
// moment, worked out here from the frame's seconds as the Python does, in 64-bit numbers. The shader gets the
// gain. The name, range and default of `stops`, `swell` and `period` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform float uGain;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 linear = srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb);
  outColour = vec4(clamp(linearToSrgb(linear * uGain), 0.0, 1.0), 1.0);
}`;

/** How much of the change is on at this moment, from 0 (none) to 1 (all of it): `level` in the Python. */
export function level(swell, period, seconds) {
  const wave = 0.5 - 0.5 * Math.cos((2.0 * Math.PI * seconds) / period);
  return 1.0 - swell + swell * wave;
}

export default {
  name: 'brightness-alteration',
  motionParams: ['swell'], // swell comes and goes over time, so it shows only in a moving picture (WB-16)
  create(gpu) {
    const program = gpu.program('brightness-alteration', FRAGMENT);
    return {
      apply({ input, output, values, info }) {
        const now = level(values.swell, values.period, info.seconds);
        const gain = 2.0 ** (values.stops * now);
        gpu.pass({ program, inputs: { uImage: input }, uniforms: { uGain: gain }, target: output });
      },
      dispose() {},
    };
  },
};
