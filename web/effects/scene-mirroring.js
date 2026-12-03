// Scene mirroring, as sensorium/effects/scene_mirroring.py does it: one side of an upright fold line is kept, and each
// pixel on the other side is mixed, in linear light, with the pixel the same distance from the line on the kept side.
// The mix is whole up to half of `reach` from the line and falls smoothly to nothing at `reach` (a part of the fitted
// height). `four` adds a second fold about the level line through the middle, the top shown again below it, made from
// the first fold's result as the Python makes it: the first fold's weight depends on x alone, so the first fold of the
// row above the line is worked out here for the pixel's own x. A pixel no fold reaches keeps the input's own numbers.
// The line, the fitted height and the weights' scales are worked out in script, in 64-bit as the Python does.
//
// The kaleidoscope (FX-29), while `kaleido` is above 0, is a pass of its own after the fold: the fold then writes its
// result in linear light to a texture (or, with `amount` 0, the picture in linear light is used as it is), and the
// kaleidoscope reads that. Each pixel's place about the centre point, from the middle of the kept wedge as the turned
// pattern stands, is folded into the kept wedge (a fold that repeats every two wedges and mirrors on each wedge line),
// and the pixel reads the fold's result, mirrored at the frame's edges, at its own distance from the centre at the
// folded angle from the kept wedge's middle. The fold is done with turns by whole repeats and a mirror on the wedge
// line, from cosines and sines worked out in script, not with the shader's own atan, cos and sin: those put the read
// up to 34 levels off the Python's on the photograph (software WebGL). While the pattern has not turned, a pixel inside the kept wedge reads
// itself. `core` fades the kaleidoscope out near the centre; it is mixed in by `kaleido` in linear light. The
// number of wedges, the pattern's turn (spin times the frame's seconds, as a part of one repeat of 720 / wedges
// degrees) and the cosines and sines of the two angles are worked out in script in 64-bit, as the Python does.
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
uniform float uLinearOut; // 1 to write the result in linear light, for the kaleidoscope to read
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
    outColour = vec4(uLinearOut > 0.5 ? texelFetch(uLinear, here, 0).rgb : texelFetch(uImage, here, 0).rgb, 1.0);
    return;
  }
  vec3 light = first(at.x, at.y, across);
  if (down > 0.0) {
    // 2 * level - y is a whole row: the level line is (height - 1) / 2.
    light = light * (1.0 - down) + first(at.x, 2.0 * uLevel - at.y, across) * down;
  }
  if (uLinearOut > 0.5) {
    outColour = vec4(light, 1.0);
    return;
  }
  vec3 own = texelFetch(uLinear, here, 0).rgb;
  outColour = vec4(light == own ? texelFetch(uImage, here, 0).rgb : clamp(linearToSrgb(light), 0.0, 1.0), 1.0);
}`;

const KALEIDOSCOPE = `
uniform sampler2D uImage;
uniform sampler2D uLinear;  // the picture in linear light
uniform sampler2D uFolded;  // the fold's result in linear light
uniform float uKaleido;
uniform float uWedge;       // one wedge, in radians
uniform vec2 uCentre;       // the centre point, in pixels
uniform vec2 uAcross;       // (cos, sin) of the kept wedge's middle as the turned pattern stands
uniform vec2 uKept;         // (cos, sin) of the kept wedge's middle
uniform vec2 uRepeat;       // (cos, sin) of one repeat, two wedges
uniform vec2 uHalf;         // (cos, sin) of half a wedge: the wedge line on the side of positive angles
uniform float uStill;       // 1 while the pattern has not turned: a pixel in the kept wedge reads itself
uniform float uCore;        // core times the fitted height, in pixels; 0 for none
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 d = vec2(here) - uCentre;
  vec3 base = texelFetch(uFolded, here, 0).rgb;
  float radius = length(d);
  vec3 drawn = base;
  if (radius > 0.0) {
    // The pixel from the centre, turned so that the kept wedge's middle, as the pattern stands, lies along x.
    vec2 v = vec2(uAcross.x * d.x + uAcross.y * d.y, uAcross.x * d.y - uAcross.y * d.x);
    // Turned back by the nearest whole number of repeats, a step of one repeat at a time. The angle only picks how
    // many, and near the halfway point either choice folds to the same point.
    float repeats = floor(atan(v.y, v.x) / (2.0 * uWedge) + 0.5);
    vec2 back = vec2(uRepeat.x, -sign(repeats) * uRepeat.y);
    for (int i = 0; i < 8; i++) {
      if (float(i) >= abs(repeats)) break;
      v = vec2(back.x * v.x - back.y * v.y, back.y * v.x + back.x * v.y);
    }
    // Now within a wedge of the kept one's middle; beyond the kept wedge's line, mirrored on the line.
    float side = v.y < 0.0 ? -1.0 : 1.0;
    vec2 up = vec2(v.x, side * v.y);
    bool beyond = up.y * uHalf.x - up.x * uHalf.y > 0.0;
    if (beyond) up = 2.0 * dot(up, uHalf) * uHalf - up;
    if (!(uStill > 0.5 && repeats == 0.0 && !beyond)) {
      v = vec2(up.x, side * up.y);
      drawn = sampleMirrored(uFolded, uCentre + vec2(uKept.x * v.x - uKept.y * v.y, uKept.y * v.x + uKept.x * v.y));
    }
  }
  float weight = uKaleido;
  if (uCore > 0.0) {
    float s = clamp(radius / uCore, 0.0, 1.0);
    weight *= s * s * (3.0 - 2.0 * s);
  }
  vec3 light = base * (1.0 - weight) + drawn * weight;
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

/** The number of wedges a `segments` value is read as: the nearest even whole number (`wedges` in the Python). */
export const wedges = (segments) => 2 * Math.floor(segments / 2 + 0.5);

/** How far the pattern has turned at `seconds`, in degrees, within one repeat of 720 / count (`turned` in the Python). */
export function turned(spin, seconds, count) {
  const repeat = 720 / count;
  let turn = (spin * seconds) % repeat;
  if (turn < 0) turn += repeat;
  return turn;
}

/** The numbers the kaleidoscope's shader is handed, in 64-bit as the Python works them out. */
export function kaleidoscope(values, seconds, width, height) {
  const count = wedges(values.segments);
  const turn = turned(values.spin, seconds, count);
  const radians = (degrees) => ((((degrees % 360) + 360) % 360) * Math.PI) / 180;
  const across = radians(values.angle + turn);
  const kept = radians(values.angle);
  return {
    uKaleido: values.kaleido,
    uWedge: (2 * Math.PI) / count,
    uCentre: [values.kx * (width - 1), values.ky * (height - 1)],
    uAcross: [Math.cos(across), Math.sin(across)],
    uKept: [Math.cos(kept), Math.sin(kept)],
    uRepeat: [Math.cos((4 * Math.PI) / count), Math.sin((4 * Math.PI) / count)],
    uHalf: [Math.cos(Math.PI / count), Math.sin(Math.PI / count)],
    uStill: turn === 0 ? 1 : 0,
    uCore: values.core * span(height, width),
  };
}

export default {
  name: 'scene-mirroring',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('scene-mirroring', FRAGMENT);
    const turning = gpu.program('scene-mirroring/kaleidoscope', KALEIDOSCOPE);
    return {
      apply({ input, output, values, info, width, height }) {
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        if (values.kaleido === 0) {
          gpu.pass({ program, inputs: { uImage: input, uLinear: linear }, uniforms: { ...folds(values, width, height), uLinearOut: 0 }, target: output });
          gpu.release(linear);
          return;
        }
        let folded = linear;
        if (values.amount !== 0) {
          folded = gpu.acquire(width, height, 'rgba32f');
          gpu.pass({ program, inputs: { uImage: input, uLinear: linear }, uniforms: { ...folds(values, width, height), uLinearOut: 1 }, target: folded });
        }
        gpu.pass({
          program: turning,
          inputs: { uImage: input, uLinear: linear, uFolded: folded },
          uniforms: kaleidoscope(values, info.seconds, width, height),
          target: output,
        });
        if (folded !== linear) gpu.release(folded);
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
