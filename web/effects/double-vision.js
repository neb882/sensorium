// Double vision, as sensorium/effects/double_vision.py does it: the picture is shown as two copies held apart
// and mixed in linear light. The first copy is the picture moved by (dx, dy), so each pixel of it reads the
// picture at (x - dx, y - dy); the second reads at (x + dx, y + dy). A copy whose read lies beyond the frame drops
// out there: each copy's share is scaled by insideWeight (lib/warp-glsl.js) over the feather, the two made to add up
// to one again, and the input's own light is kept where neither counts (FX-38). The name, range and default of
// `separation`, `angle` and `balance` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT, FEATHER } from '../lib/warp-glsl.js';
import { span } from './nystagmus.js';

const FRAGMENT = `
uniform sampler2D uLinear;
uniform vec2 uShift;
uniform float uShare;
uniform float uFeather;
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  vec2 here = gl_FragCoord.xy - 0.5;
  vec3 first = sampleMirrored(uLinear, here - uShift);
  vec3 second = sampleMirrored(uLinear, here + uShift);
  vec2 size = vec2(textureSize(uLinear, 0));
  float a = (1.0 - uShare) * insideWeight(here - uShift, size, uFeather);
  float b = uShare * insideWeight(here + uShift, size, uFeather);
  float total = a + b;
  vec3 mixed = total > 0.0 ? (a * first + b * second) / total : texelFetch(uLinear, ivec2(gl_FragCoord.xy), 0).rgb;
  outColour = vec4(clamp(linearToSrgb(mixed), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'double-vision',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('double-vision', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        // Half the separation each way, in pixels. A fraction of the height looks the same at any size.
        const half = 0.5 * values.separation * height;
        const angle = (values.angle * Math.PI) / 180;
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uLinear: linear },
          uniforms: {
            uShift: [half * Math.cos(angle), half * Math.sin(angle)],
            uShare: values.balance,
            uFeather: Math.max(FEATHER * span(height, width), 1.0),
          },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
