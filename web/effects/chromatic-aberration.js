// Chromatic aberration, as sensorium/effects/chromatic_aberration.py does it: green is the input's own, the red
// channel is read at shifted places and the blue channel at places shifted the opposite way, each in linear light
// (lib/warp-glsl.js). Where a channel's read lies beyond the frame its fringe drops out (FX-38): the shifted channel is
// mixed with the input's own in linear light by insideWeight, times the clear middle's weight where there is one. A point p of the red moves to c + (p - c) * (1 + grow) +
// even, and a point of the blue to c + (p - c) * (1 - grow) - even, so each output pixel reads the point that
// lands on it. `spread` is a part of the picture's shorter side, and `clear` and the feather are parts of the fitted height of
// the picture laid wide, so that a picture taken upright is fringed as the same picture taken wide (FX-108). The name, range and default of `spread`, `outward`, `angle` and `clear` are in web/effects.json, not
// here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT, FEATHER } from '../lib/warp-glsl.js';
import { span } from './nystagmus.js';

// `clear` is a middle part of the frame that keeps no fringe, as the Python's `clear_weight` has it: a radius of
// `clear` of the fitted height (`span`, of the picture laid wide: `laidWide`), the weight 0 inside it and the smooth step of the distance past it over this
// part of the fitted height outside it. At `clear` 0 the shader takes the branch it always took.
export const CLEAR_RAMP = 0.25;

/** `laid_wide` in the Python: the fitted height, in pixels, of the picture laid with its longer side across. */
const laidWide = (height, width) => span(Math.min(height, width), Math.max(height, width));

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform vec2 uCentre;
uniform vec2 uEven;
uniform float uGrow;
uniform float uClearRadius; // clear * laidWide, in pixels; 0 for no clear middle
uniform float uClearRamp;   // CLEAR_RAMP * laidWide, in pixels
uniform float uFeather;     // FEATHER * laidWide, in pixels, never under 1
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 point = vec2(here);
  vec3 own = texelFetch(uImage, here, 0).rgb;
  vec2 redAt = (point - uCentre - uEven) / (1.0 + uGrow) + uCentre;
  vec2 blueAt = (point - uCentre + uEven) / (1.0 - uGrow) + uCentre;
  vec3 red = sampleMirrored(uLinear, redAt);
  vec3 blue = sampleMirrored(uLinear, blueAt);
  vec3 encoded = linearToSrgb(vec3(red.r, 0.0, blue.b)); // the middle number is not used: green is the input's own
  vec2 fringe = vec2(clamp(encoded.r, 0.0, 1.0), clamp(encoded.b, 0.0, 1.0));
  vec2 size = vec2(textureSize(uLinear, 0));
  vec2 weight = vec2(insideWeight(redAt, size, uFeather), insideWeight(blueAt, size, uFeather));
  if (uClearRadius > 0.0) {
    vec2 away = point - uCentre;
    float t = clamp((sqrt(away.x * away.x + away.y * away.y) - uClearRadius) / uClearRamp, 0.0, 1.0);
    weight = weight * (t * t * (3.0 - 2.0 * t));
  }
  // The input itself where a weight is 0, the shifted channel itself where it is 1, and between them the two mixed
  // in linear light (fade_in in the Python).
  vec3 mine = srgbToLinear(vec3(own.r, 0.0, own.b));
  vec3 theirs = srgbToLinear(vec3(fringe.x, 0.0, fringe.y));
  vec3 mixed = linearToSrgb(mine + vec3(weight.x, 0.0, weight.y) * (theirs - mine));
  vec2 between = vec2(clamp(mixed.r, 0.0, 1.0), clamp(mixed.b, 0.0, 1.0));
  fringe.x = !(weight.x > 0.0) ? own.r : (weight.x < 1.0 ? between.x : fringe.x);
  fringe.y = !(weight.y > 0.0) ? own.b : (weight.y < 1.0 ? between.y : fringe.y);
  outColour = vec4(fringe.x, own.g, fringe.y, 1.0);
}`;

export default {
  name: 'chromatic-aberration',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('chromatic-aberration', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        // The shift in pixels at the corners, and for the even part. A fraction of the shorter side
        // looks the same at any size, and the same in a picture taken upright as in one taken wide.
        const reach = values.spread * Math.min(height, width);
        const side = laidWide(height, width);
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
          uniforms: {
            uCentre: centre,
            uEven: even,
            uGrow: (values.outward * reach) / corner,
            uClearRadius: values.clear * side,
            uClearRamp: CLEAR_RAMP * side,
            uFeather: Math.max(FEATHER * side, 1.0),
          },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
