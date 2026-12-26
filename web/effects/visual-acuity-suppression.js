// Visual acuity suppression, as sensorium/effects/visual_acuity_suppression.py does it: a Gaussian blur done in
// linear light, round or stretched along an angle (`across`, `angle`), over the whole frame or a part of it
// (`place`). The name, range and default of each parameter are in web/effects.json.
//
// A round blur over the whole frame (`across` 1, `place` 0) is the three passes this module always made: to linear
// light, across, and down with the encoding. Anything else follows the Python's `stretched`. At an angle of exactly
// 0, 90 or 180, or with `across` 1, it is a pass down and then a pass across, each with its own standard deviation
// (the same blur program, stepping whole pixels). At any other angle it is two line passes, along the angle and then
// across it: each read is the mix of the four pixels around the moved point, as the Python's `blur_line` reads. A
// pass whose standard deviation is 0 (`across` 0) is left out. A last pass mixes the blurred light with the
// picture's by the place weight and encodes it; where the weight is 0 it writes the input's own texel.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { PLACE_GLSL } from '../lib/place-glsl.js';
import { evenSteps } from './visual-haze.js';

// The Gaussian is cut off this many standard deviations from its centre (REACH in the Python file).
const REACH = 4.0;
// How much the blur's size bends up as `blur` rises (BLUR_BEND in the Python, FX-38).
export const BLUR_BEND = 3.5;

/** The standard deviation, as a part of the shorter side, that the parameter `blur` asks for (`spread` in the Python). */
export const spread = (blur) => evenSteps(blur, 0.05, BLUR_BEND);

// The sRGB picture becomes linear light in a texture of its own, so that the blur's many reads are plain
// reads. Without it every one of a pixel's hundreds of neighbours would be converted again.
export const TO_LINEAR = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 srgb = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  outColour = vec4(srgbToLinear(srgb), 1.0);
}`;

// One pass of the blur along one axis. The weights are worked out here from sigma, as the Python does, and
// divided by the same sum (uNorm, which the script works out as the Python does). A read outside the picture
// is a read of its nearest edge pixel, so the edges do not darken.
export const blurPass = (encode) => `
uniform sampler2D uImage;
uniform ivec2 uStep;
uniform float uSigma;
uniform int uRadius;
uniform float uNorm;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 sum = texelFetch(uImage, here, 0).rgb;
  for (int offset = 1; offset <= uRadius; offset++) {
    float x = float(offset) / uSigma;
    float weight = exp(-0.5 * x * x);
    ivec2 a = clamp(here - uStep * offset, ivec2(0), size - 1);
    ivec2 b = clamp(here + uStep * offset, ivec2(0), size - 1);
    sum += weight * (texelFetch(uImage, a, 0).rgb + texelFetch(uImage, b, 0).rgb);
  }
  vec3 blurred = sum / uNorm;
  ${encode ? 'outColour = vec4(clamp(linearToSrgb(blurred), 0.0, 1.0), 1.0);' : 'outColour = vec4(blurred, 1.0);'}
}`;

// One pass of the blur along a line that is not on the picture's axes (`blur_line` in the Python): the sum over k
// from -uRadius to uRadius of the weight at |k| times the picture moved by k pixels along uDir. A move by a part of
// a pixel is the mix of the four pixels around the moved point, and a read outside the picture is a read of its
// nearest edge pixel. The move is the same for every pixel, as in the Python.
const LINE_PASS = `
uniform sampler2D uImage;
uniform vec2 uDir;      // (cos, sin) of the pass's angle, x to the right and y down, worked out in script
uniform float uSigma;
uniform int uRadius;
uniform float uNorm;
out vec4 outColour;
vec3 moved(ivec2 here, ivec2 last, float k) {
  vec2 d = k * uDir;
  vec2 whole = floor(d);
  vec2 f = d - whole;
  ivec2 p0 = here + ivec2(whole);
  ivec2 a = clamp(p0, ivec2(0), last);
  ivec2 b = clamp(p0 + 1, ivec2(0), last);
  vec3 upper = texelFetch(uImage, ivec2(a.x, a.y), 0).rgb * (1.0 - f.x) + texelFetch(uImage, ivec2(b.x, a.y), 0).rgb * f.x;
  vec3 lower = texelFetch(uImage, ivec2(a.x, b.y), 0).rgb * (1.0 - f.x) + texelFetch(uImage, ivec2(b.x, b.y), 0).rgb * f.x;
  return upper * (1.0 - f.y) + lower * f.y;
}
void main() {
  ivec2 last = textureSize(uImage, 0) - 1;
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 sum = texelFetch(uImage, here, 0).rgb;
  for (int offset = 1; offset <= uRadius; offset++) {
    float x = float(offset) / uSigma;
    float weight = exp(-0.5 * x * x);
    sum += weight * (moved(here, last, -float(offset)) + moved(here, last, float(offset)));
  }
  outColour = vec4(sum / uNorm, 1.0);
}`;

// The last pass of a stretched or placed blur: the blurred light mixed with the picture's own by the place weight,
// then encoded. Where the blur does not show (a weight of 0) the pixel is the input's own texel, not its round trip
// through linear light.
const FINISH = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform sampler2D uBlurred;
uniform float uPlace;
out vec4 outColour;
${COLOUR_GLSL}
${PLACE_GLSL}
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec3 blurred = texelFetch(uBlurred, cell, 0).rgb;
  if (uPlace == 0.0) {
    outColour = vec4(clamp(linearToSrgb(blurred), 0.0, 1.0), 1.0);
    return;
  }
  float weight = placeWeight(gl_FragCoord.xy - 0.5, vec2(textureSize(uLinear, 0)), uPlace);
  if (!(weight > 0.0)) {
    outColour = vec4(texelFetch(uImage, cell, 0).rgb, 1.0);
    return;
  }
  vec3 linear = texelFetch(uLinear, cell, 0).rgb;
  outColour = vec4(clamp(linearToSrgb(linear + weight * (blurred - linear)), 0.0, 1.0), 1.0);
}`;

/** The radius the Python cuts a Gaussian of this standard deviation (in pixels) off at, and the sum its weights are divided by. */
export function kernelOf(sigma) {
  const radius = Math.max(1, Math.ceil(REACH * sigma));
  let sum = 1.0; // the weight at offset 0
  for (let offset = 1; offset <= radius; offset++) sum += 2.0 * Math.exp(-0.5 * (offset / sigma) ** 2);
  return { sigma, radius, norm: sum };
}

/** sigma and radius as the Python works them out from the parameter `blur`, and the sum its weights are
 *  divided by. `side` is the picture's shorter side (FX-110). */
export const kernel = (blur, side) => kernelOf(spread(blur) * side);

/**
 * The passes of a stretched blur, in the Python's order (`stretched`): each is { sigma, step } for a pass along one
 * of the picture's axes (`step` is [0, 1] down or [1, 0] across) or { sigma, dir } for a line pass along (cos, sin).
 * `sigma` is the standard deviation along `angle`, in pixels. A pass with no standard deviation is not in the list.
 */
export function passesOf(sigma, across, angle) {
  const sideways = across > 0 ? across * sigma : null;
  const passes = [];
  if (across === 1 || angle === 0 || angle === 90 || angle === 180) {
    const [down, right] = across === 1 || angle === 90 ? [sigma, sideways] : [sideways, sigma];
    if (down !== null) passes.push({ sigma: down, step: [0, 1] });
    if (right !== null) passes.push({ sigma: right, step: [1, 0] });
    return passes;
  }
  const direction = (degrees) => [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  passes.push({ sigma, dir: direction(angle) });
  if (sideways !== null) passes.push({ sigma: sideways, dir: direction(angle + 90) });
  return passes;
}

export default {
  name: 'visual-acuity-suppression',
  create(gpu) {
    const toLinear = gpu.program('visual-acuity-suppression/to-linear', TO_LINEAR);
    const across = gpu.program('visual-acuity-suppression/across', blurPass(false));
    const down = gpu.program('visual-acuity-suppression/down', blurPass(true));
    const line = gpu.program('visual-acuity-suppression/line', LINE_PASS);
    const finish = gpu.program('visual-acuity-suppression/finish', FINISH);
    return {
      apply({ input, output, values, width, height }) {
        const { sigma, radius, norm } = kernel(values.blur, Math.min(width, height));
        const linear = gpu.acquire(width, height, 'rgba32f');
        const wide = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        if (values.across === 1 && values.place === 0) {
          // The round blur over the whole frame, as it was before it could be stretched or placed.
          const shared = { uSigma: sigma, uRadius: radius, uNorm: norm };
          gpu.pass({ program: across, inputs: { uImage: linear }, uniforms: { ...shared, uStep: [1, 0] }, target: wide });
          gpu.pass({ program: down, inputs: { uImage: wide }, uniforms: { ...shared, uStep: [0, 1] }, target: output });
          gpu.release(linear);
          gpu.release(wide);
          return;
        }
        // `across` is the blur program that does not encode: it steps whole pixels along whichever axis uStep names.
        let blurred = linear;
        let spare = wide;
        const other = gpu.acquire(width, height, 'rgba32f');
        for (const pass of passesOf(sigma, values.across, values.angle)) {
          const k = kernelOf(pass.sigma);
          const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
          if (pass.step) gpu.pass({ program: across, inputs: { uImage: blurred }, uniforms: { ...shared, uStep: pass.step }, target: spare });
          else gpu.pass({ program: line, inputs: { uImage: blurred }, uniforms: { ...shared, uDir: pass.dir }, target: spare });
          [blurred, spare] = [spare, blurred === linear ? other : blurred];
        }
        gpu.pass({ program: finish, inputs: { uImage: input, uLinear: linear, uBlurred: blurred }, uniforms: { uPlace: values.place }, target: output });
        gpu.release(linear);
        gpu.release(wide);
        gpu.release(other);
      },
      dispose() {},
    };
  },
};
