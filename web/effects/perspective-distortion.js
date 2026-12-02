// Perspective distortion, as sensorium/effects/perspective_distortion.py does it: the whole frame is bent by one
// homography, worked out in parts of the frame (u = x / (width - 1), v = y / (height - 1)): a keystone that narrows the
// top edge by the share `keystone`, a lean that moves the top row sideways by `lean` of the width and leaves the bottom
// row, and a stretch of the height by the share `stretch` about the level line at `anchor` of the height from the top.
// Each pixel reads the picture at the point that goes to it, the three steps undone by hand as the Python's `source`
// does: v' = a + (v - a) / (1 + s); u' = u - l * (1 - v'); then with e = 1 - k + k * v', the point (1/2 + (u' - 1/2) / e,
// v' / e). The read is of the picture in linear light with the mirrored edge (lib/warp-glsl.js), and the result is
// encoded and clamped to 0 to 1. It holds no state. The name, range and default of each parameter are in
// web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

const FRAGMENT = `
uniform sampler2D uLinear;
uniform vec2 uStretch; // (stretch, anchor)
uniform vec2 uLean;    // (lean, keystone)
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 size = vec2(textureSize(uLinear, 0));
  vec2 parts = max(size - 1.0, vec2(1.0));
  vec2 at = vec2(here) / parts;
  float v1 = uStretch.y + (at.y - uStretch.y) / (1.0 + uStretch.x);
  float u1 = at.x - uLean.x * (1.0 - v1);
  float e = 1.0 - uLean.y + uLean.y * v1;
  vec2 point = vec2(0.5 + (u1 - 0.5) / e, v1 / e) * parts;
  outColour = vec4(clamp(linearToSrgb(sampleMirrored(uLinear, point)), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'perspective-distortion',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('perspective-distortion', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uLinear: linear },
          uniforms: { uStretch: [values.stretch, values.anchor], uLean: [values.lean, values.keystone] },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
