// Stepped copies, as sensorium/effects/stepped_copies.py does it: the picture is followed by a few see-through
// copies of itself, stepped one behind another along a line, in linear light. Copy k of n (k from 1 to n) reads the
// picture at the point k / n * reach * height back along the step's direction, and takes the weight with index k - 1
// times insideWeight of that point (lib/warp-glsl.js): a copy whose read lies beyond the frame drops out there, and the
// light it would have carried stays with the picture (FX-38). The weights are (1 - fade) ** i for i from 0 to n - 1,
// scaled in script to add up to 1, and are passed as eight single numbers (a list is not a kind of uniform
// `gpu.pass` sets). The share of the light the copies carry at a pixel is `solidity`, times the place weight when
// `place` is not 0, times the clear middle's weight when `clear` is above 0 (`clear_weight` of the Python, with the
// ramp of chromatic-aberration.js). Where `place` is not 0 or `clear` is above 0 and the share is 0 the pixel is the
// input's own texel, not its round trip through linear light.
// The direction is the angle's (cos, sin), the same at every pixel, when `rays` is 0. When `rays` is above 0 it is
// the Python's `directions` pixel by pixel: `o` the unit vector from the frame's centre to the pixel, turned by the
// angle (the angle's own vector at the centre), `(1 - rays) * a + rays * o` made a unit vector, and `a` where that
// is shorter than 1e-9. The shader works it out step by step, as the Python does, with no `normalize()`, and takes
// `a` from one uniform for both parts, so that where the two cancel exactly (at `rays` 0.5, in the centre row left
// of the centre) the sum is exactly 0, as it is in the Python.
// The name, range and default of each parameter are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT, FEATHER } from '../lib/warp-glsl.js';
import { span } from './nystagmus.js';
import { CLEAR_RAMP } from './chromatic-aberration.js';

const MOST_COPIES = 8; // the top of the `copies` range

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform vec2 uStep;      // at rays 0: the step from one copy to the next, in pixels, reach * height / n along the angle
uniform float uStepLength; // with rays: reach * height / n, along each pixel's own direction
uniform vec2 uAngle;     // a: (cos, sin) of the angle, worked out in script
uniform float uRays;
uniform int uCount;      // n
uniform float uW0;
uniform float uW1;
uniform float uW2;
uniform float uW3;
uniform float uW4;
uniform float uW5;
uniform float uW6;
uniform float uW7;
uniform float uSolidity;
uniform float uPlace;
uniform float uClearRadius; // clear * span, in pixels; 0 for no clear middle
uniform float uClearRamp;   // CLEAR_RAMP * span, in pixels
uniform float uFeather;     // FEATHER * span, in pixels, never under 1
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}

// place_weight of the Python for the pixel at (x, y) of a frame width by height: m is 1 at the centre and 0 on every
// edge (an axis one pixel long counts as the centre), u its smooth step.
float placeWeight(vec2 here, vec2 size) {
  float mx = 1.0;
  float my = 1.0;
  if (size.x > 1.0) mx = 1.0 - abs(2.0 * here.x / (size.x - 1.0) - 1.0);
  if (size.y > 1.0) my = 1.0 - abs(2.0 * here.y / (size.y - 1.0) - 1.0);
  float m = min(mx, my);
  float u = m * m * (3.0 - 2.0 * m);
  return uPlace >= 0.0 ? 1.0 - uPlace * (1.0 - u) : 1.0 + uPlace * u;
}

// directions() of the Python for the pixel at (x, y) of a frame width by height, worked out in the same steps.
vec2 rayDirection(vec2 here, vec2 size) {
  vec2 e = here - (size - 1.0) / 2.0;
  float away = sqrt(e.x * e.x + e.y * e.y);
  bool centre = away < 1e-9;
  float safe = centre ? 1.0 : away;
  e = vec2(e.x / safe, e.y / safe);
  float ox = centre ? uAngle.x : e.x * uAngle.x - e.y * uAngle.y;
  float oy = centre ? uAngle.y : e.x * uAngle.y + e.y * uAngle.x;
  float vx = (1.0 - uRays) * uAngle.x + uRays * ox;
  float vy = (1.0 - uRays) * uAngle.y + uRays * oy;
  float size2 = sqrt(vx * vx + vy * vy);
  if (size2 < 1e-9) return uAngle;
  return vec2(vx / size2, vy / size2);
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec2 here = gl_FragCoord.xy - 0.5;
  float share = uSolidity;
  if (uPlace != 0.0) share = uSolidity * placeWeight(here, vec2(textureSize(uLinear, 0)));
  if (uClearRadius > 0.0) {
    // clear_weight of the Python: 0 inside the clear middle, a smooth step over the ramp past it.
    vec2 away = here - (vec2(textureSize(uLinear, 0)) - 1.0) / 2.0;
    float t = clamp((sqrt(away.x * away.x + away.y * away.y) - uClearRadius) / uClearRamp, 0.0, 1.0);
    share = share * (t * t * (3.0 - 2.0 * t));
  }
  if (uPlace != 0.0 || uClearRadius > 0.0) {
    // Where no copy shows, the input's own numbers come back.
    if (!(share > 0.0)) {
      outColour = vec4(texelFetch(uImage, cell, 0).rgb, 1.0);
      return;
    }
  }
  float weights[${MOST_COPIES}] = float[${MOST_COPIES}](uW0, uW1, uW2, uW3, uW4, uW5, uW6, uW7);
  vec3 copies = vec3(0.0);
  float lost = 0.0; // the part of the copies' weight whose reads lie beyond the frame
  vec2 size = vec2(textureSize(uLinear, 0));
  vec2 along = uRays == 0.0 ? uStep : uStepLength * rayDirection(here, size);
  for (int k = 1; k <= ${MOST_COPIES}; k++) {
    if (k > uCount) break;
    vec2 point = here - float(k) * along;
    float counts = insideWeight(point, size, uFeather);
    copies += (weights[k - 1] * counts) * sampleMirrored(uLinear, point);
    lost += weights[k - 1] * (1.0 - counts);
  }
  vec3 linear = texelFetch(uLinear, cell, 0).rgb;
  // What the copies lost stays with the picture; where every read lies inside the frame lost is 0 and the sum is the
  // one it was before FX-38, to the last bit.
  outColour = vec4(clamp(linearToSrgb((1.0 - share) * linear + share * (copies + lost * linear)), 0.0, 1.0), 1.0);
}`;

// The input's pixels, as they are: what the effect gives when `solidity` is 0 (the page's own `isOff` judges by the
// strength parameter, `reach`, so this module sees that case).
const COPY_FRAGMENT = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

/** The nearest whole number of copies, a half rounding up (copy_count in the Python). */
export const copyCount = (copies) => Math.floor(copies + 0.5);

/** The eight weights, (1 - fade) ** i scaled to add up to 1, the unused ones 0. At a fade of 1 the first takes it all. */
export function copyWeights(copies, fade) {
  const n = copyCount(copies);
  const raw = Array.from({ length: n }, (_, i) => (1.0 - fade) ** i); // 0 ** 0 is 1
  const total = raw.reduce((a, b) => a + b, 0);
  return Array.from({ length: MOST_COPIES }, (_, i) => (i < n ? raw[i] / total : 0));
}

export default {
  name: 'stepped-copies',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('stepped-copies', FRAGMENT);
    const copy = gpu.program('stepped-copies/copy', COPY_FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const n = copyCount(values.copies);
        if (values.solidity === 0 || values.reach === 0 || n < 1) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const angle = (values.angle * Math.PI) / 180;
        const step = (values.reach * height) / n;
        const weights = copyWeights(values.copies, values.fade);
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uImage: input, uLinear: linear },
          uniforms: {
            uStep: [step * Math.cos(angle), step * Math.sin(angle)],
            uStepLength: step,
            uAngle: [Math.cos(angle), Math.sin(angle)],
            uRays: values.rays,
            uCount: n,
            uW0: weights[0], uW1: weights[1], uW2: weights[2], uW3: weights[3], uW4: weights[4], uW5: weights[5], uW6: weights[6], uW7: weights[7],
            uSolidity: values.solidity,
            uPlace: values.place,
            uClearRadius: values.clear * span(height, width),
            uClearRamp: CLEAR_RAMP * span(height, width),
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
