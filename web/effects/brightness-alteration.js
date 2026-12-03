// Brightness alteration, as sensorium/effects/brightness_alteration.py does it: in linear light every pixel is
// multiplied by 2 ** (stops * level), and for a gain above 1 the highlights roll off above the knee 1 / sqrt(gain)
// (FX-38, `shoulder` in the Python): the brightest channel m becomes k + (1 - k) * tanh((m - k) / (1 - k)) and all
// three channels are scaled by the same number. `level` is how much of the change is on at this
// moment, worked out here from the frame's seconds as the Python does, in 64-bit numbers. The shader gets the
// gain. The name, range and default of `stops`, `swell` and `period` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform float uGain;
uniform float uKnee;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 linear = srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb) * uGain;
  float top = max(linear.r, max(linear.g, linear.b));
  if (uGain > 1.0 && top > uKnee) {
    // tanh of anything above 20 is 1; the cap keeps the ratio finite when the knee is all but 1.
    float rolled = uKnee + (1.0 - uKnee) * tanh(min((top - uKnee) / (1.0 - uKnee), 20.0));
    linear *= rolled / top;
  }
  outColour = vec4(clamp(linearToSrgb(linear), 0.0, 1.0), 1.0);
}`;

/** How much of the change is on at this moment, from 0 (none) to 1 (all of it): `level` in the Python. */
export function level(swell, period, seconds) {
  const wave = 0.5 - 0.5 * Math.cos((2.0 * Math.PI * seconds) / period);
  return 1.0 - swell + swell * wave;
}

export default {
  name: 'brightness-alteration',
  create(gpu) {
    const program = gpu.program('brightness-alteration', FRAGMENT);
    return {
      apply({ input, output, values, info }) {
        const now = level(values.swell, values.period, info.seconds);
        const gain = 2.0 ** (values.stops * now);
        const knee = gain > 1.0 ? 1.0 / Math.sqrt(gain) : 1.0;
        gpu.pass({ program, inputs: { uImage: input }, uniforms: { uGain: gain, uKnee: knee }, target: output });
      },
      dispose() {},
    };
  },
};
