// Colour enhancement, as sensorium/effects/colour_enhancement.py does it: every colour moves away from the
// grey of the same luminance, softly limited by vividness / (1 + vividness) of how far it can go before a channel
// reaches 0 or 1 (FX-38).
// `spare` (FX-76) multiplies a pixel's vividness by a smooth step of its saturation, so that a faint colour is left
// nearer to what it is.
// The name, range and default of `vividness` and `spare` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

// The Python divides by zero on purpose and lets `inf` sort it out. A shader cannot, so each division is
// guarded: a channel that does not move has no limit (a large number stands in for inf), and `room` is held
// between 0 and 1e6 as the Python holds it.
const FRAGMENT = `
uniform sampler2D uImage;
uniform float uVividness;
uniform float uSpare;
out vec4 outColour;
${COLOUR_GLSL}
const float NO_LIMIT = 1.0e7;
// SPARE_FROM and SPARE_FULL in the Python.
const float SPARE_FROM = 0.2, SPARE_FULL = 0.5;

float reachOf(float away, float grey) {
  if (away > 0.0) return min((1.0 - grey) / away, NO_LIMIT);
  if (away < 0.0) return min(grey / -away, NO_LIMIT);
  return NO_LIMIT;
}

void main() {
  vec3 srgb = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 linear = srgbToLinear(srgb);
  float grey = dot(linear, LUMINANCE);
  vec3 away = linear - grey;
  vec3 reach = vec3(reachOf(away.r, grey), reachOf(away.g, grey), reachOf(away.b, grey));
  float room = clamp(min(reach.r, min(reach.g, reach.b)) - 1.0, 0.0, 1.0e6);
  float want = uVividness;
  if (uSpare > 0.0) {
    float high = max(srgb.r, max(srgb.g, srgb.b));
    float faint = high > 0.0 ? (high - min(srgb.r, min(srgb.g, srgb.b))) / high : 0.0;
    float t = clamp((faint - SPARE_FROM) / (SPARE_FULL - SPARE_FROM), 0.0, 1.0);
    want *= 1.0 - uSpare * (1.0 - t * t * (3.0 - 2.0 * t));
  }
  float share = room * (want / (1.0 + want));
  float move = 0.0;
  if (share > 0.0) {
    // tanh of anything above 20 is 1, and capping the ratio keeps it finite however small the share is.
    float ratio = min(want / max(share, 1.0e-20), 20.0);
    move = share * tanh(ratio);
  }
  vec3 result = linearToSrgb(grey + away * (1.0 + move));
  outColour = vec4(clamp(result, 0.0, 1.0), 1.0);
}`;

export default {
  name: 'colour-enhancement',
  create(gpu) {
    const program = gpu.program('colour-enhancement', FRAGMENT);
    return {
      apply({ input, output, values }) {
        gpu.pass({ program, inputs: { uImage: input }, uniforms: { uVividness: values.vividness, uSpare: values.spare ?? 0 }, target: output });
      },
      dispose() {},
    };
  },
};
