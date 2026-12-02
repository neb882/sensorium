// Environmental patterning, as sensorium/effects/environmental_patterning.py does it: fine ridges that are the level
// lines of the picture's own lightness (the cube root of luminance), smoothed. The name, range and default of
// `depth`, `bands`, `radius`, `detail`, `speed` and `tint` are in web/effects.json, not here.
//
// The passes: the lightness (and the picture in linear light) into 32-bit textures; the lightness blurred down and
// then across with the standard deviation `radius` times the fitted height (`span` of nystagmus.js), with the blur
// program of visual acuity suppression, whose kernel and repeated border are those of the Python's `blur_plane`;
// when `detail` is above 0, that blur blurred again, down and across, with `sqrt(15)` times the standard deviation;
// then one pass that works out the phase, the slope of the first blur (as numpy's `gradient`: the central difference
// inside the frame and the one-sided difference at its edges), the two cuts and the tint.
//
// The cosines take the phase less its whole part first (`fract`), which changes nothing in exact arithmetic and keeps
// the argument small, where the software renderer's cosine is good.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';
import { ACROSS_1, ACROSS_2 } from './colour-shifting.js';
import { span } from './nystagmus.js';

// The constants of environmental_patterning.py.
const BROADER = 4.0;
const DETAIL_GAIN = 3.0;
const DARK_FROM = 0.25;
const DARK_FULL = 0.5;
const SLOPE_FULL = 3.0;

const float = (x) => {
  const text = String(x);
  return /[.e]/.test(text) ? text : `${text}.0`;
};
const vec3 = (v) => `vec3(${v.map(float).join(', ')})`;

// The picture in linear light (rgb) with its luminance's cube root (a), the lightness. The cube root of 0 is 0.
const LIGHTNESS = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec3 linear = srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb);
  float luminance = dot(linear, LUMINANCE);
  outColour = vec4(linear, luminance > 0.0 ? pow(luminance, 1.0 / 3.0) : 0.0);
}`;

// The lightness alone, in all three channels, for the blur program, which blurs rgb.
const SPREAD = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(vec3(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).a), 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;      // linear light (rgb) and lightness (a)
uniform sampler2D uNear;       // the lightness blurred once (r)
uniform sampler2D uFar;        // the first blur blurred again (r), read only when uDetail is above 0
uniform float uDepth;
uniform float uBands;
uniform float uDetail;
uniform float uShift;
uniform float uReach;          // the fitted height in pixels
uniform float uTint;
out vec4 outColour;
${COLOUR_GLSL}

const vec3 ACROSS_1 = ${vec3(ACROSS_1)};
const vec3 ACROSS_2 = ${vec3(ACROSS_2)};

float nearAt(ivec2 p) { return texelFetch(uNear, p, 0).r; }

// numpy's gradient along one axis: the central difference inside, the one-sided difference at the two ends.
float gradientAlong(ivec2 here, ivec2 step, int position, int count) {
  if (position == 0) return nearAt(here + step) - nearAt(here);
  if (position == count - 1) return nearAt(here) - nearAt(here - step);
  return 0.5 * (nearAt(here + step) - nearAt(here - step));
}

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(uNear, 0);
  vec4 own = texelFetch(uImage, here, 0);
  vec3 linear = own.rgb;
  float lightness = own.a;
  float near = nearAt(here);
  float phase = uBands * near + uShift;
  if (uDetail > 0.0) phase += uDetail * ${float(DETAIL_GAIN)} * uBands * (near - texelFetch(uFar, here, 0).r);
  float down = gradientAlong(here, ivec2(0, 1), here.y, size.y);
  float along = gradientAlong(here, ivec2(1, 0), here.x, size.x);
  float slope = length(vec2(down, along)) * uReach;
  float dark = clamp((lightness - ${float(DARK_FROM)}) / ${float(DARK_FULL - DARK_FROM)}, 0.0, 1.0);
  float allowed = dark * dark * (3.0 - 2.0 * dark) * clamp(slope / ${float(SLOPE_FULL)}, 0.0, 1.0);
  float wave = cos(${float(2 * Math.PI)} * fract(phase));
  float strength = uDepth * allowed;
  vec3 out3 = linear * (1.0 + strength * wave);
  if (uTint > 0.0) {
    // The hue is pi times the phase, so it comes round every two ridges.
    float hue = ${float(Math.PI)} * (phase - 2.0 * floor(0.5 * phase));
    float luminance = dot(linear, LUMINANCE);
    out3 += uTint * strength * max(wave, 0.0) * luminance * (cos(hue) * ACROSS_1 + sin(hue) * ACROSS_2);
  }
  outColour = vec4(clamp(linearToSrgb(clamp(out3, 0.0, 1.0)), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'environmental-patterning',
  create(gpu) {
    const lightnessProgram = gpu.program('environmental-patterning/lightness', LIGHTNESS);
    const spread = gpu.program('environmental-patterning/spread', SPREAD);
    // The same key and source as visual acuity suppression's blur that does not encode, so the two share it.
    const blur = gpu.program('visual-acuity-suppression/across', blurPass(false));
    const program = gpu.program('environmental-patterning', FRAGMENT);

    /** `source` blurred down and then across, as `blur_plane` does, into `target`, by way of `spare`. */
    function blurPlane(source, spare, target, sigma) {
      const { radius, norm } = kernelOf(sigma);
      const shared = { uSigma: sigma, uRadius: radius, uNorm: norm };
      gpu.pass({ program: blur, inputs: { uImage: source }, uniforms: { ...shared, uStep: [0, 1] }, target: spare });
      gpu.pass({ program: blur, inputs: { uImage: spare }, uniforms: { ...shared, uStep: [1, 0] }, target });
    }

    return {
      apply({ input, output, values, info, width, height }) {
        const reach = span(height, width);
        const sigma = values.radius * reach;
        const image = gpu.acquire(width, height, 'rgba32f');
        const plane = gpu.acquire(width, height, 'rgba32f');
        const spare = gpu.acquire(width, height, 'rgba32f');
        const near = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: lightnessProgram, inputs: { uImage: input }, target: image });
        gpu.pass({ program: spread, inputs: { uImage: image }, target: plane });
        blurPlane(plane, spare, near, sigma);
        let far = near;
        if (values.detail > 0) {
          // The plane is free again: it takes the broader blur.
          blurPlane(near, spare, plane, sigma * Math.sqrt(BROADER ** 2 - 1.0));
          far = plane;
        }
        gpu.pass({
          program,
          inputs: { uImage: image, uNear: near, uFar: far },
          uniforms: {
            uDepth: values.depth,
            uBands: values.bands,
            uDetail: values.detail,
            uShift: values.speed * info.seconds,
            uReach: reach,
            uTint: values.tint,
          },
          target: output,
        });
        gpu.release(image);
        gpu.release(plane);
        gpu.release(spare);
        gpu.release(near);
      },
      dispose() {},
    };
  },
};
