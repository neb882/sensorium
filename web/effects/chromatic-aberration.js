// Chromatic aberration, as sensorium/effects/chromatic_aberration.py does it: green is the input's own, the red
// channel is read at shifted places and the blue channel at places shifted the opposite way, each in linear light
// and mirrored at the frame's edge (lib/warp-glsl.js). A point p of the red moves to c + (p - c) * (1 + grow) +
// even, and a point of the blue to c + (p - c) * (1 - grow) - even, so each output pixel reads the point that
// lands on it. The name, range and default of `spread`, `outward` and `angle` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform vec2 uCentre;
uniform vec2 uEven;
uniform float uGrow;
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 point = vec2(here);
  vec3 own = texelFetch(uImage, here, 0).rgb;
  vec3 red = sampleMirrored(uLinear, (point - uCentre - uEven) / (1.0 + uGrow) + uCentre);
  vec3 blue = sampleMirrored(uLinear, (point - uCentre + uEven) / (1.0 - uGrow) + uCentre);
  vec3 encoded = linearToSrgb(vec3(red.r, 0.0, blue.b)); // the middle number is not used: green is the input's own
  outColour = vec4(clamp(encoded.r, 0.0, 1.0), own.g, clamp(encoded.b, 0.0, 1.0), 1.0);
}`;

export default {
  name: 'chromatic-aberration',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('chromatic-aberration', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        // The shift in pixels at the corners, and for the even part. A fraction of the height looks the same
        // at any size.
        const reach = values.spread * height;
        const angle = (values.angle * Math.PI) / 180;
        const even = [(1.0 - values.outward) * reach * Math.cos(angle), (1.0 - values.outward) * reach * Math.sin(angle)];
        // The picture's centre, and the distance from it to a corner, both between pixel centres.
        const centre = [(width - 1) / 2.0, (height - 1) / 2.0];
        const corner = Math.max(Math.hypot(width - 1, height - 1) / 2.0, 1.0);
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uImage: input, uLinear: linear },
          uniforms: { uCentre: centre, uEven: even, uGrow: (values.outward * reach) / corner },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
