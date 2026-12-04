// Colour shifting, as sensorium/effects/colour_shifting.py does it, in one pass in linear light: each pixel's colour
// is split into its luminance and what sets it apart from the grey of that luminance, and that second part is turned
// round the grey axis by an angle that follows a smooth surface through the whole-number lattice (lib/hash-glsl.js),
// `amount` turns at its largest, plus `march` degrees a second for every pixel alike. `tint` moves pixels with little
// colour of their own toward a hue of their patch, less in the highlights (whole up to an encoded luminance of 0.6,
// none from 0.85). `spare` (FX-27) lets the turn from `amount` and `march` fall away on the highlights by the same
// step with its own ends (whole to 0.5, none from 0.8), by its share. The luminance is kept, and a colour the screen cannot show is brought toward its grey until it can. The surfaces
// are replaced `speed` times a second, sliding from one set to the next. The name, range and default of `amount`,
// `size`, `speed`, `tint`, `march` and `spare` are in web/effects.json, not here.
//
// The effect's seed is its own, given by the caller (the Python's, in the tests) or made by the page (lib/seed.js).
// The constants the Python works out in 64-bit floats (the axis, the two directions across it, the cosine and sine of
// each lattice's turn) are worked out here in script and written into the shader as literals.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { span } from './nystagmus.js';

const LUMINANCE = [0.2126, 0.7152, 0.0722];
// The constants of colour_shifting.py.
const SURFACE_GAIN = 2.0;
const STREAM = 0;
const PATCH_STREAM = 1;
const HUE_STREAM = 2;
const PATCH_FROM = -0.15;
const PATCH_FULL = 0.25;
const TINT_GAIN = 1.5;
const TINT_HIGH_FROM = 0.6;
const TINT_HIGH_NONE = 0.85;
const SPARE_FROM = 0.5;
const SPARE_NONE = 0.8;
const HUE_FIRST = 4.45;
// The turns of the lattices of the patches and the hues, in radians (`turned` in the Python's calls).
const TURN_WIDE = 0.6;
const TURN_FINE = -0.45;
const TURN_HUE = 0.3;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const n = Math.hypot(...a);
  return a.map((x) => x / n);
};
/** AXIS, ACROSS_1 and ACROSS_2 of colour_shifting.py, in 64-bit floats. */
export const AXIS = unit(LUMINANCE);
export const ACROSS_1 = unit(cross(AXIS, [1, 0, 0]));
export const ACROSS_2 = cross(AXIS, ACROSS_1);

const float = (x) => {
  const text = String(x);
  return /[.e]/.test(text) ? text : `${text}.0`;
};
const vec3 = (v) => `vec3(${v.map(float).join(', ')})`;

/** The march's turn in radians, less its whole turns, worked out in 64-bit floats as the Python does. */
export function marchOf(seconds, march) {
  return (((march * seconds) % 360.0) * Math.PI) / 180.0;
}

/** The step of time: the whole step and the smooth mix of the next set into this one, as `turns` works them out. */
export function stepOf(seconds, speed) {
  const step = seconds * speed;
  const n = Math.floor(step);
  const f = step - n;
  return { n: n | 0, mix: f * f * (3.0 - 2.0 * f) };
}

// `surface` and `turns` of the Python. The surface is the mix of the four lattice heights round the point with the
// weight w(f) = f*f*f*(f*(f*6 - 15) + 10) along each axis. A negative lattice coordinate hashes as its 32-bit wrap,
// as in the Python: `grainHash` takes an int and turns it into an unsigned number.
export const SURFACE_GLSL = `
float latticeHeight(int ix, int iy, int n, int seed, int k) {
  return float(grainHash(ix, iy, n, seed, k)) / 4294967296.0 - 0.5;
}

float latticeSurface(vec2 point, int n, int seed, int k) {
  vec2 whole = floor(point);
  ivec2 i0 = ivec2(whole);
  ivec2 i1 = i0 + 1;
  vec2 f = point - whole;
  float a = latticeHeight(i0.x, i0.y, n, seed, k);
  float b = latticeHeight(i1.x, i0.y, n, seed, k);
  float c = latticeHeight(i0.x, i1.y, n, seed, k);
  float d = latticeHeight(i1.x, i1.y, n, seed, k);
  float wu = f.x * f.x * f.x * (f.x * (f.x * 6.0 - 15.0) + 10.0);
  float wv = f.y * f.y * f.y * (f.y * (f.y * 6.0 - 15.0) + 10.0);
  return (a * (1.0 - wu) + b * wu) * (1.0 - wv) + (c * (1.0 - wu) + d * wu) * wv;
}
`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec2 uSize;      // width, height
uniform float uCell;     // size times the fitted height, in pixels
uniform float uAmount;
uniform float uTint;
uniform float uMarch;    // the march's turn, in radians
uniform float uMarchShare; // the march's share in a course (1 outside one): its turn is weighted by it
uniform float uSpare;
uniform int uSeed;
uniform int uStep;
uniform float uMix;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
${SURFACE_GLSL}

const vec3 AXIS = ${vec3(AXIS)};
const vec3 ACROSS_1 = ${vec3(ACROSS_1)};
const vec3 ACROSS_2 = ${vec3(ACROSS_2)};
const float LUMINANCE_SUM = ${float(LUMINANCE[0] + LUMINANCE[1] + LUMINANCE[2])};

// One of the surfaces, from about -1 to 1, on a lattice of cells \`scale\` times uCell, turned by (cos, sin).
float turns(float scale, int stream, vec2 turn) {
  vec2 xy = (gl_FragCoord.xy - 0.5 * uSize) / (scale * uCell);
  vec2 uv = vec2(xy.x * turn.x - xy.y * turn.y, xy.x * turn.y + xy.y * turn.x);
  float s = latticeSurface(uv, uStep, uSeed, stream);
  if (uMix > 0.0) s = (1.0 - uMix) * s + uMix * latticeSurface(uv, uStep + 1, uSeed, stream);
  return ${float(SURFACE_GAIN)} * s;
}

// 1 up to an encoded luminance of \`start\`, 0 from \`end\`, a smooth step between (\`highlights\` in the Python).
float highlights(float grey, float start, float end) {
  float high = clamp((linearToSrgb(vec3(grey)).r - start) / (end - start), 0.0, 1.0);
  return 1.0 - high * high * (3.0 - 2.0 * high);
}

void main() {
  vec3 linear = srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb);
  float angle = ${float(2 * Math.PI)} * uAmount * turns(1.0, ${STREAM}, vec2(1.0, 0.0));
  if (uMarch != 0.0 && uMarchShare == 1.0) angle += uMarch;
  float grey = dot(linear, LUMINANCE);
  // The turn falls away on the highlights, by the share uSpare.
  float spared = 1.0;
  if (uSpare > 0.0) {
    spared = 1.0 - uSpare * (1.0 - highlights(grey, ${float(SPARE_FROM)}, ${float(SPARE_NONE)}));
    angle *= spared;
  }
  vec3 away = linear - grey;
  // The part along the axis stays, and the part across it is turned (Rodrigues' formula).
  vec3 along = dot(away, AXIS) * AXIS;
  vec3 across = away - along;
  vec3 turned = along + cos(angle) * across + sin(angle) * cross(AXIS, across);
  if (uMarch != 0.0 && uMarchShare < 1.0) {
    // A part of the march's turn: the colour across the axis mixed, by the share, with itself turned by the march.
    float march = uMarch * spared;
    across = turned - along;
    turned = along + (1.0 - uMarchShare + uMarchShare * cos(march)) * across + uMarchShare * sin(march) * cross(AXIS, across);
  }
  if (uTint > 0.0) {
    float wide = turns(0.5, ${PATCH_STREAM}, vec2(${float(Math.cos(TURN_WIDE))}, ${float(Math.sin(TURN_WIDE))}));
    float fine = turns(0.25, ${PATCH_STREAM + 2}, vec2(${float(Math.cos(TURN_FINE))}, ${float(Math.sin(TURN_FINE))}));
    float inPatch = clamp((0.7 * wide + 0.5 * fine - (${float(PATCH_FROM)})) / ${float(PATCH_FULL - PATCH_FROM)}, 0.0, 1.0);
    inPatch = inPatch * inPatch * (3.0 - 2.0 * inPatch);
    float hue = ${float(HUE_FIRST)} + ${float(Math.PI)} * turns(1.0, ${HUE_STREAM}, vec2(${float(Math.cos(TURN_HUE))}, ${float(Math.sin(TURN_HUE))}));
    // How much colour a pixel has: 0 for a grey, 1 for a colour with one of its three parts at nothing.
    float top = max(max(linear.r, linear.g), linear.b);
    float bottom = min(min(linear.r, linear.g), linear.b);
    float coloured = top > 0.0 ? (top - bottom) / max(top, 1e-12) : 0.0;
    // Off the highlights: whole up to an encoded luminance of TINT_HIGH_FROM, none from TINT_HIGH_NONE.
    float weight = ${float(TINT_GAIN)} * uTint * inPatch * (1.0 - coloured) * grey * highlights(grey, ${float(TINT_HIGH_FROM)}, ${float(TINT_HIGH_NONE)});
    turned += weight * (cos(hue) * ACROSS_1 + sin(hue) * ACROSS_2);
  }
  // What is left of the difference along luminance is taken out, so that no light moves.
  turned -= dot(turned, LUMINANCE) / LUMINANCE_SUM;
  // A colour past what the screen shows comes back toward its grey along a straight line.
  float keep = 1.0;
  for (int c = 0; c < 3; c++) {
    float t = turned[c];
    if (t > 0.0) keep = min(keep, (1.0 - grey) / t);
    else if (t < 0.0) keep = min(keep, grey / -t);
  }
  keep = max(keep, 0.0);
  outColour = vec4(clamp(linearToSrgb(grey + keep * turned), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'colour-shifting',
  create(gpu, { seed }) {
    const program = gpu.program('colour-shifting', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const { n, mix } = stepOf(info.seconds, values.speed);
        gpu.pass({
          program,
          inputs: { uImage: input },
          uniforms: {
            uSize: [width, height],
            uCell: values.size * span(height, width),
            uAmount: values.amount,
            uTint: values.tint,
            // In a course the march's rate is held and its turn weighted by its share (lib/profile.js, `valuesOf`); at
            // 0 it is no turn at all.
            uMarch: (values.march_share ?? 1.0) === 0 ? 0.0 : marchOf(info.seconds, values.march),
            uMarchShare: values.march_share ?? 1.0,
            uSpare: values.spare,
            uSeed: seed,
            uStep: n,
            uMix: mix,
          },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
