// Dark edge, as sensorium/effects/dark_edge.py does it: the picture darkens toward its edges and corners.
// `rho` is a pixel's distance from the frame's centre, ((width - 1) / 2, (height - 1) / 2), as a share of the
// centre's distance to a corner. The weight is 0 where rho is at most 1 - reach and rises along a smooth step to
// 1 at rho 1. A pixel with no weight keeps the input's own numbers, as the Python's does. The name, range and
// default of `darkness` and `reach` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec2 uCentre;
uniform float uCorner;
uniform float uDarkness;
uniform float uReach;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 srgb = texelFetch(uImage, here, 0).rgb;
  float weight = 0.0;
  if (uCorner > 0.0) { // a one-pixel frame has no edge
    float rho = length(vec2(here) - uCentre) / uCorner;
    float s = clamp((rho - (1.0 - uReach)) / uReach, 0.0, 1.0);
    weight = s * s * (3.0 - 2.0 * s);
  }
  if (weight > 0.0) {
    srgb = clamp(linearToSrgb(srgbToLinear(srgb) * (1.0 - uDarkness * weight)), 0.0, 1.0);
  }
  outColour = vec4(srgb, 1.0);
}`;

export default {
  name: 'dark-edge',
  create(gpu) {
    const program = gpu.program('dark-edge', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const cx = (width - 1) / 2;
        const cy = (height - 1) / 2;
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: { uCentre: [cx, cy], uCorner: Math.hypot(cx, cy), uDarkness: values.darkness, uReach: values.reach },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
