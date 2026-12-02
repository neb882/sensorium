// Scene mirroring, as sensorium/effects/scene_mirroring.py does it: one side of an upright fold line is kept, and each
// pixel on the other side is mixed, in linear light, with the pixel the same distance from the line on the kept side.
// The mix is whole up to half of `reach` from the line and falls smoothly to nothing at `reach` (a part of the fitted
// height). `four` adds a second fold about the level line through the middle, the top shown again below it, made from
// the first fold's result as the Python makes it: the first fold's weight depends on x alone, so the first fold of the
// row above the line is worked out here for the pixel's own x. A pixel no fold reaches keeps the input's own numbers.
// The line, the fitted height and the weights' scales are worked out in script, in 64-bit as the Python does.
// The name, range and default of each parameter are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform float uLine;      // the upright fold line, in pixels from the left
uniform float uLevel;     // the level fold line, in pixels from the top
uniform float uKeepLeft;  // 1 where the left side is kept
uniform float uAmount;    // the first fold's weight at the line
uniform float uSecond;    // the second fold's weight at the line: amount * four
uniform float uReach;
uniform float uUnit;      // the fitted height, in pixels
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
float foldWeight(float distance) {
  float s = clamp((uReach - distance) / (0.5 * uReach), 0.0, 1.0);
  return s * s * (3.0 - 2.0 * s);
}
// The first fold's result at (x, y), where y is a whole row.
vec3 first(float x, float y, float weight) {
  vec3 own = texelFetch(uLinear, ivec2(int(x), int(y)), 0).rgb;
  if (weight == 0.0) return own;
  return own * (1.0 - weight) + sampleMirrored(uLinear, vec2(2.0 * uLine - x, y)) * weight;
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 at = vec2(here);
  float away = at.x - uLine;
  bool far = uKeepLeft > 0.5 ? away > 0.0 : away < 0.0;
  float across = far ? uAmount * foldWeight(abs(away) / uUnit) : 0.0;
  float below = at.y - uLevel;
  float down = (uSecond > 0.0 && below > 0.0) ? uSecond * foldWeight(below / uUnit) : 0.0;
  if (across == 0.0 && down == 0.0) {
    outColour = vec4(texelFetch(uImage, here, 0).rgb, 1.0);
    return;
  }
  vec3 light = first(at.x, at.y, across);
  if (down > 0.0) {
    // 2 * level - y is a whole row: the level line is (height - 1) / 2.
    light = light * (1.0 - down) + first(at.x, 2.0 * uLevel - at.y, across) * down;
  }
  vec3 own = texelFetch(uLinear, here, 0).rgb;
  outColour = vec4(light == own ? texelFetch(uImage, here, 0).rgb : clamp(linearToSrgb(light), 0.0, 1.0), 1.0);
}`;

/** The fitted height in pixels (`span` in sensorium/effects/nystagmus.py). */
export const span = (height, width) => Math.min(height, (9.0 * width) / 16.0);

/** The numbers the shader is handed, in 64-bit: the two fold lines, the side kept, the two weights and the unit. */
export function folds(values, width, height) {
  return {
    uLine: (width - 1) / 2.0 + values.centre * width,
    uLevel: (height - 1) / 2.0,
    uKeepLeft: values.side < 0.5 ? 1 : 0,
    uAmount: values.amount,
    uSecond: values.four > 0.0 ? values.amount * values.four : 0,
    uReach: values.reach,
    uUnit: span(height, width),
  };
}

export default {
  name: 'scene-mirroring',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('scene-mirroring', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({ program, inputs: { uImage: input, uLinear: linear }, uniforms: folds(values, width, height), target: output });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
