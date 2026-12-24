// Texture liquidation, as sensorium/effects/texture_liquidation.py does it: a generalised Kuwahara filter in linear
// light. Round each pixel, eight sectors are read at the same 64 points as the Python's (four rings at 1/8, 3/8, 5/8
// and 7/8 of the radius, each of 16 directions at 11.25 degrees plus whole steps of 22.5), each point the mix of the
// four pixels round it with the picture mirrored at the frame's edge, and the pixel itself. The mix is the card's own
// filter's, on a half float copy: one read a point, within a level of the Python. Each sector has a mean of its light
// less the pixel's own and a spread; the result is the means weighted by the spread, raised to at least FLAT, to the
// power -sharpness, relative to the smoothest sector, and `amount` mixes it into the input. The
// directions, rings and shares are worked out here in 64-bit and written into the shader as constants. The name,
// range and default of each parameter are in web/effects.json, not here.
//
// FX-70: when `adapt` is above 0 a pass first works out the frame's mean lightness into a 1 by 1 texture (lib/adapt.js),
// and FLAT is divided by the cube of its gain, so that a dark frame's sectors are told apart as a lit frame's are.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { ADAPT_GLSL, meanLightness } from '../lib/adapt.js';

const SECTORS = 8;
const RINGS = 4;
const ANGLES = 16;
const CENTRE = 0.25; // the pixel's own weight in each sector (CENTRE in the Python)
const FLAT = 1.0 / 255.0; // the spread at or under which a sector counts as flat (FLAT in the Python)

/** Each ring's part of the radius and its weight, from the middle out (`ring_weights` in the Python). */
export const rings = () =>
  Array.from({ length: RINGS }, (_, j) => {
    const t = (j + 0.5) / RINGS;
    return [t, t * Math.exp(-2.0 * t * t)];
  });

/** The 16 directions as (cos, sin), x to the right and y down (`points` in the Python). */
export const directions = () =>
  Array.from({ length: ANGLES }, (_, i) => {
    const a = (2.0 * Math.PI * (i + 0.5)) / ANGLES;
    return [Math.cos(a), Math.sin(a)];
  });

const NEAR = Math.cos((22.5 * Math.PI) / 180) ** 2;
const FAR = Math.cos((67.5 * Math.PI) / 180) ** 2;

const number = (x) => {
  const text = x.toPrecision(17);
  return text.includes('.') || text.includes('e') ? text : `${text}.0`;
};

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform float uRadius;     // in pixels
uniform float uSharpness;
uniform float uAmount;
uniform sampler2D uMean;   // the frame's mean lightness (r), read only when uAdapt is above 0
uniform float uAdapt;
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
${ADAPT_GLSL}
const vec2 DIRECTIONS[${ANGLES}] = vec2[${ANGLES}](${directions().map(([c, s]) => `vec2(${number(c)}, ${number(s)})`).join(', ')});
const float RING_T[${RINGS}] = float[${RINGS}](${rings().map(([t]) => number(t)).join(', ')});
const float RING_G[${RINGS}] = float[${RINGS}](${rings().map(([, g]) => number(g)).join(', ')});
const float NEAR = ${number(NEAR)};
const float FAR = ${number(FAR)};
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 at = vec2(here);
  vec3 own = texelFetch(uLinear, here, 0).rgb;
  float total[${SECTORS}];
  vec3 sums[${SECTORS}];
  float squares[${SECTORS}];
  for (int k = 0; k < ${SECTORS}; k++) {
    total[k] = ${number(CENTRE)};
    sums[k] = vec3(0.0);
    squares[k] = 0.0;
  }
  for (int i = 0; i < ${ANGLES}; i++) {
    // The rings along one direction share their sectors, so they are summed first.
    vec3 along = vec3(0.0);
    float alongSquares = 0.0;
    float weight = 0.0;
    for (int j = 0; j < ${RINGS}; j++) {
      vec3 v = filterMirrored(uLinear, at + (RING_T[j] * uRadius) * DIRECTIONS[i]) - own;
      along += RING_G[j] * v;
      alongSquares += RING_G[j] * dot(v, v);
      weight += RING_G[j];
    }
    int first = i / 2;
    int second = (first + 1) % ${SECTORS};
    bool even = (i % 2) == 0;
    float a = even ? NEAR : FAR;
    float b = even ? FAR : NEAR;
    total[first] += a * weight;
    sums[first] += a * along;
    squares[first] += a * alongSquares;
    total[second] += b * weight;
    sums[second] += b * along;
    squares[second] += b * alongSquares;
  }
  vec3 means[${SECTORS}];
  float floored[${SECTORS}];
  float smoothest = 1e30;
  float flatSpread = ${number(FLAT)};
  if (uAdapt > 0.0) {
    float g = adaptGain(texelFetch(uMean, ivec2(0, 0), 0).r, uAdapt);
    flatSpread = flatSpread / (g * g * g);
  }
  for (int k = 0; k < ${SECTORS}; k++) {
    means[k] = sums[k] / total[k];
    float spread = sqrt(max(squares[k] / total[k] - dot(means[k], means[k]), 0.0));
    floored[k] = max(spread, flatSpread);
    smoothest = min(smoothest, floored[k]);
  }
  vec3 mixed = vec3(0.0);
  float weights = 0.0;
  for (int k = 0; k < ${SECTORS}; k++) {
    float w = pow(smoothest / floored[k], uSharpness);
    mixed += w * means[k];
    weights += w;
  }
  vec3 filtered = own + mixed / weights;
  outColour = vec4(clamp(linearToSrgb(own + uAmount * (filtered - own)), 0.0, 1.0), 1.0);
}`;

/** The fitted height in pixels (`span` in sensorium/effects/nystagmus.py). */
export const span = (height, width) => Math.min(height, (9.0 * width) / 16.0);

export default {
  name: 'texture-liquidation',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('texture-liquidation', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const linear = gpu.acquire(width, height, 'rgba16f'); // half floats, which the card can filter
        // FX-70: the mean is worked out only where `adapt` is above 0; otherwise uMean is bound to the input and not read.
        const adapt = values.adapt ?? 0;
        const mean = adapt > 0 ? meanLightness(gpu, input, width, height) : null;
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uImage: input, uLinear: linear, uMean: mean ?? input },
          uniforms: {
            uRadius: values.radius * span(height, width),
            uSharpness: values.sharpness,
            uAmount: values.amount,
            uAdapt: adapt,
          },
          target: output,
        });
        gpu.release(linear);
        if (mean) gpu.release(mean);
      },
      dispose() {},
    };
  },
};
