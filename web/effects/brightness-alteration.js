// Brightness alteration, as sensorium/effects/brightness_alteration.py does it: in linear light every pixel is
// multiplied by 2 ** (stops * level), and for a gain above 1 the highlights roll off above the knee 1 / sqrt(gain)
// (FX-38, `shoulder` in the Python): the brightest channel m becomes k + (1 - k) * tanh((m - k) / (1 - k)) and all
// three channels are scaled by the same number. `level` is how much of the change is on at this
// moment, worked out here from the frame's seconds as the Python does, in 64-bit numbers. The shader gets the
// gain. `warmth` (DR-08) gives each channel a gain of its own, red 1 + 0.25 w and blue 1 - 0.35 w with green keeping
// a grey's luminance, where w is the warmth times `level`; the roll-off then acts when the largest of the three gains
// is above 1, with the knee from that gain. At a warmth of 0 the three gains are the one gain, as before.
// `spare` (FX-108) takes a brightening off the bright places: the pixel's light is first multiplied by the part of the gain
// G it keeps, (1 - spare) + spare / (1 + (G - 1) * t), where t is the largest of its channels (`spared` in the Python). The
// gains, the knee and the roll-off after it are as before. At a spare of 0, or a gain at or below 1, that step is left out.
// The name, range and default of `stops`, `swell`, `period`, `warmth` and `spare` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec3 uGains;
uniform float uKnee;
uniform float uRoll;
uniform float uSpare; // 0 where nothing is brightened
uniform float uGain;  // the gain of the stops alone
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 linear = srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb);
  if (uSpare > 0.0) {
    float light = clamp(max(linear.r, max(linear.g, linear.b)), 0.0, 1.0);
    linear *= (1.0 - uSpare) + uSpare / (1.0 + (uGain - 1.0) * light);
  }
  linear *= uGains;
  float top = max(linear.r, max(linear.g, linear.b));
  if (uRoll > 0.5 && top > uKnee) {
    // tanh of anything above 20 is 1; the cap keeps the ratio finite when the knee is all but 1.
    float rolled = uKnee + (1.0 - uKnee) * tanh(min((top - uKnee) / (1.0 - uKnee), 20.0));
    linear *= rolled / top;
  }
  outColour = vec4(clamp(linearToSrgb(linear), 0.0, 1.0), 1.0);
}`;

// How far red and blue move at a warmth of 1, and the luminance weights: `WARM_RED`, `WARM_BLUE` and `LUMINANCE` in
// the Python.
const WARM_RED = 0.25;
const WARM_BLUE = -0.35;
const LUMINANCE = [0.2126, 0.7152, 0.0722];

/** The gain of each channel for a warmth: `tint` in the Python. Exactly 1, 1 and 1 at a warmth of 0. */
export function tint(warmth) {
  if (warmth === 0) return [1, 1, 1];
  const red = 1.0 + WARM_RED * warmth;
  const blue = 1.0 + WARM_BLUE * warmth;
  const green = (1.0 - LUMINANCE[0] * red - LUMINANCE[2] * blue) / LUMINANCE[1];
  return [red, green, blue];
}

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
        const gains = tint((values.warmth ?? 0) * now).map((each) => each * gain);
        const most = Math.max(...gains);
        const knee = most > 1.0 ? 1.0 / Math.sqrt(most) : 1.0;
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: { uGains: gains, uKnee: knee, uRoll: most > 1.0 ? 1 : 0, uSpare: gain > 1.0 ? values.spare ?? 0 : 0, uGain: gain },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
