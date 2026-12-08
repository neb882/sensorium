// How dark a frame is, and the gain that lets an effect see a dark frame as a lit one (FX-70), as sensorium/adapt.py
// does it. `environmental-patterning` and `texture-liquidation` use it when their `adapt` is above 0.
//
// The mean lightness (the mean over every pixel of the cube root of its luminance in linear light) is worked out on the
// graphics card, from the effect's own input, into a 1 by 1 float texture that the effect's shaders `texelFetch`. There
// is no read-back to the processor: an effect's `apply` is synchronous, and a read-back stalls the page (follow.js).
// Every pixel counts once. The first pass turns each row into sums of GROUP pixels each; further passes sum GROUP of
// those at a time, along the rows until one column is left and then down it, and the last pass divides by the number
// of pixels. A sum of a few numbers at a time keeps the float32 sums within about 1e-6 of the exact mean. The frame is
// read alone: nothing is kept from one frame to the next.
import { COLOUR_GLSL } from './colour-glsl.js';

// The constants of sensorium/adapt.py. Guessed (FX-70).
export const KEY = 0.4;
export const MAX_GAIN = 4.0;
// How many numbers each pass of the reduction sums at a time.
const GROUP = 16;

const float = (x) => {
  const text = String(x);
  return /[.e]/.test(text) ? text : `${text}.0`;
};

/** GLSL: `adaptGain(mean, adapt)`, the gain of sensorium/adapt.py's `gain`. */
export const ADAPT_GLSL = `
float adaptGain(float mean, float adapt) {
  return 1.0 + adapt * (clamp(${float(KEY)} / max(mean, ${float(KEY / MAX_GAIN)}), 1.0, ${float(MAX_GAIN)}) - 1.0);
}`;

// The first pass: each texel the sum of the lightness of up to GROUP pixels of the input's row.
const FIRST = `
uniform sampler2D uImage;
uniform int uGroup;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  int width = textureSize(uImage, 0).x;
  int first = here.x * uGroup;
  int last = min(first + uGroup, width);
  float sum = 0.0;
  for (int x = first; x < last; x++) {
    float luminance = dot(srgbToLinear(texelFetch(uImage, ivec2(x, here.y), 0).rgb), LUMINANCE);
    sum += luminance > 0.0 ? pow(luminance, 1.0 / 3.0) : 0.0;
  }
  outColour = vec4(sum, 0.0, 0.0, 1.0);
}`;

// A further pass: each texel the sum of up to GROUP texels (r) along uStep, divided by uCount (1 but in the last pass).
const REDUCE = `
uniform sampler2D uSums;
uniform ivec2 uStep;
uniform int uGroup;
uniform float uCount;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(uSums, 0);
  bool across = uStep.x == 1;
  int count = across ? size.x : size.y;
  int first = (across ? here.x : here.y) * uGroup;
  int last = min(first + uGroup, count);
  float sum = 0.0;
  for (int i = first; i < last; i++) sum += texelFetch(uSums, across ? ivec2(i, here.y) : ivec2(here.x, i), 0).r;
  outColour = vec4(sum / uCount, 0.0, 0.0, 1.0);
}`;

/**
 * The mean lightness of an sRGB picture on the card (`input`, of `width` by `height`), in the r of a 1 by 1 'rgba32f'
 * texture from `gpu.acquire`. The caller gives it back with `gpu.release`.
 */
export function meanLightness(gpu, input, width, height) {
  const first = gpu.program('adapt/first', FIRST);
  const reduce = gpu.program('adapt/reduce', REDUCE);
  let w = Math.ceil(width / GROUP);
  let h = height;
  let current = gpu.acquire(w, h, 'rgba32f');
  gpu.pass({ program: first, inputs: { uImage: input }, uniforms: { uGroup: GROUP }, target: current });
  const steps = [];
  while (w > 1) {
    w = Math.ceil(w / GROUP);
    steps.push({ step: [1, 0], w, h });
  }
  while (h > 1) {
    h = Math.ceil(h / GROUP);
    steps.push({ step: [0, 1], w, h });
  }
  // A picture one row high and at most GROUP wide is summed by the first pass alone: one more pass divides.
  if (steps.length === 0) steps.push({ step: [0, 1], w: 1, h: 1 });
  steps.forEach(({ step, w: sw, h: sh }, index) => {
    const next = gpu.acquire(sw, sh, 'rgba32f');
    const count = index === steps.length - 1 ? width * height : 1;
    gpu.pass({ program: reduce, inputs: { uSums: current }, uniforms: { uStep: step, uGroup: GROUP, uCount: count }, target: next });
    gpu.release(current);
    current = next;
  });
  return current;
}
