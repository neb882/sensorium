// External hallucination, its lowest level only, as sensorium/effects/external_hallucination.py does it: soft dark
// smudges bloom in bursts, drift each its own way and fade. Nothing with a face or a figure is drawn.
//
// The script works out the blobs alive at the frame's seconds in 64-bit, as the Python does, from the lattice's hash
// (lib/hash.js, ported whole): each blob's centre and radius, its strength and its place on the lattice. The card then
// draws one pass for each blob into an RGBA32F texture of what each pixel keeps (1 where no blob is), multiplying in
// one less the blob's share as the Python does, and a last pass darkens the picture in linear light by `darkness`
// times one less what it keeps. A pixel that keeps all of it is the input's own texel. A blob's outline is bent by the
// lattice's smooth surface read round a circle, one point for each direction out from its centre (lib/lattice-glsl.js).
// `feather` (FX-27) moves the end of a blob's fall from its bent radius out to 1.6 times it at 1, keeping the core.
// The name, range and default of each parameter are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { LATTICE_GLSL } from '../lib/lattice-glsl.js';
import { grainHash } from '../lib/hash.js';
import { glslFloat } from './drifting.js';

// The constants of the Python module, by the same names.
const BLOB_STREAM = 7;
const OUTLINE_STREAM = 8;
const CENTRE_SLOT = 8;
const COME_IN = 0.2;
const GO_FROM = 0.6;
const EASE = 0.1;
const SIZE_LOW = 0.6;
const SIZE_SPAN = 0.8;
const OUTLINE_SCALE = 1.3;
const BEND = 0.35;
const OFFSET_U = 17.0;
const OFFSET_V = 31.0;
const FEATHER_REACH = 0.6;

/** The fitted height in pixels (`span` in sensorium/effects/nystagmus.py). */
const span = (height, width) => Math.min(height, (9.0 * width) / 16.0);

/** `ease` in the Python: a smooth ramp from 0 to 1, flat at both ends. */
export function ease(s) {
  s = Math.min(Math.max(s, 0.0), 1.0);
  const peak = 1.0 / (1.0 - EASE);
  if (s < EASE) return (peak * s * s) / (2.0 * EASE);
  if (s > 1.0 - EASE) return 1.0 - (peak * (1.0 - s) * (1.0 - s)) / (2.0 * EASE);
  return peak * (s - EASE / 2.0);
}

/** `envelope` in the Python: a blob's strength at a part of its life. */
export function envelope(part) {
  if (part <= 0.0 || part >= 1.0) return 0.0;
  if (part < COME_IN) return ease(part / COME_IN);
  if (part > GO_FROM) return ease((1.0 - part) / (1.0 - GO_FROM));
  return 1.0;
}

/** A number from 0 up to 1 for burst `n` (`number` in the Python). */
const number = (seed, n, who, which) => grainHash(who, which, n, seed, BLOB_STREAM) / 2 ** 32;

/** A place along one side, mirrored back at the frame's edges and then held inside (`inside` in the Python). */
function inside(value, half) {
  if (value > half) value = 2.0 * half - value;
  else if (value < -half) value = -2.0 * half - value;
  return Math.min(Math.max(value, -half), half);
}

/** `blobs` in the Python: the blobs alive at `seconds`, in parts of the fitted height from the frame's centre. */
export function blobs(seed, seconds, values, width, height) {
  const { every, life } = values;
  const unit = span(height, width);
  const wide = width / unit;
  const tall = height / unit;
  const first = Math.floor((seconds - life / 2.0) / every) + 1;
  const last = Math.floor((seconds + life / 2.0) / every);
  const count = Math.floor(values.count + 0.5);
  const found = [];
  for (let n = first; n <= last; n++) {
    const age = seconds - (n * every - life / 2.0);
    const cover = envelope(age / life);
    if (cover <= 0.0) continue;
    const cx = (number(seed, n, CENTRE_SLOT, 0) - 0.5) * wide;
    const cy = (number(seed, n, CENTRE_SLOT, 1) - 0.5) * tall;
    for (let j = 0; j < count; j++) {
      const angle = 2.0 * Math.PI * number(seed, n, j, 0);
      const reach = values.spread * Math.sqrt(number(seed, n, j, 1));
      const radius = 0.5 * values.size * (SIZE_LOW + SIZE_SPAN * number(seed, n, j, 2));
      const heading = 2.0 * Math.PI * number(seed, n, j, 3);
      const travel = values.drift * age;
      const startX = inside(cx + reach * Math.cos(angle), wide / 2.0);
      const startY = inside(cy + reach * Math.sin(angle), tall / 2.0);
      found.push({
        x: startX + travel * Math.cos(heading),
        y: startY + travel * Math.sin(heading),
        radius,
        cover,
        n,
        j,
      });
    }
  }
  return found;
}

// One blob: what each pixel keeps is multiplied by one less the blob's share of it.
const BLOB_FRAGMENT = `
uniform sampler2D uKeep;
uniform bool uFirst;      // the first blob: what came before is 1 everywhere
uniform vec2 uCentre;     // in pixels from the top left
uniform float uUnit;      // the fitted height, in pixels
uniform float uRadius;    // in parts of the fitted height
uniform float uCover;
uniform vec2 uOffset;     // the blob's own part of the lattice
uniform int uBurst;
uniform int uSeed;
uniform float uFeather;
out vec4 outColour;
${HASH_GLSL}
${LATTICE_GLSL}
// surface in sensorium/effects/colour_shifting.py: the smooth surface through the lattice's heights.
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
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  float before = uFirst ? 1.0 : texelFetch(uKeep, here, 0).r;
  vec2 offset = (vec2(here) - uCentre) / uUnit;
  float distance = length(offset);
  vec2 direction = distance > 0.0 ? offset / distance : vec2(0.0);
  float bend = latticeSurface(direction * ${glslFloat(OUTLINE_SCALE)} + uOffset, uBurst, uSeed, ${OUTLINE_STREAM});
  float edge = uRadius * (1.0 + ${glslFloat(2.0 * BEND)} * bend);
  float s;
  if (uFeather == 0.0) {
    s = clamp((edge - distance) / (0.5 * edge), 0.0, 1.0);
  } else {
    // The fall ends at 1 + FEATHER_REACH * feather times the bent radius, and the core stays half of it.
    float reach = 1.0 + ${glslFloat(FEATHER_REACH)} * uFeather;
    s = clamp((reach * edge - distance) / ((reach - 0.5) * edge), 0.0, 1.0);
  }
  float held = s * s * (3.0 - 2.0 * s);
  outColour = vec4(before * (1.0 - uCover * held), 0.0, 0.0, 1.0);
}`;

const DARKEN_FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uKeep;
uniform float uDarkness;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 srgb = texelFetch(uImage, here, 0).rgb;
  float keep = texelFetch(uKeep, here, 0).r;
  if (keep < 1.0) srgb = clamp(linearToSrgb(srgbToLinear(srgb) * (1.0 - uDarkness * (1.0 - keep))), 0.0, 1.0);
  outColour = vec4(srgb, 1.0);
}`;

const COPY_FRAGMENT = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'external-hallucination',
  create(gpu, { seed }) {
    const copy = gpu.program('external-hallucination/copy', COPY_FRAGMENT);
    const blobProgram = gpu.program('external-hallucination/blob', BLOB_FRAGMENT);
    const darken = gpu.program('external-hallucination', DARKEN_FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const found = blobs(seed, info.seconds, values, width, height);
        if (found.length === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const unit = span(height, width);
        let keep = null;
        for (const blob of found) {
          const next = gpu.acquire(width, height, 'rgba32f');
          gpu.pass({
            program: blobProgram,
            // The first pass reads nothing of uKeep, but a texture is bound to it so that the sampler's unit is never
            // the one being drawn into.
            inputs: { uKeep: keep ?? input },
            uniforms: {
              uFirst: keep === null,
              uCentre: [blob.x * unit + (width - 1) / 2.0, blob.y * unit + (height - 1) / 2.0],
              uUnit: unit,
              uRadius: blob.radius,
              uCover: blob.cover,
              uOffset: [OFFSET_U * blob.j, OFFSET_V * blob.j],
              uBurst: blob.n,
              uSeed: seed,
              uFeather: values.feather,
            },
            target: next,
          });
          if (keep) gpu.release(keep);
          keep = next;
        }
        gpu.pass({ program: darken, inputs: { uImage: input, uKeep: keep }, uniforms: { uDarkness: values.darkness }, target: output });
        gpu.release(keep);
      },
      dispose() {},
    };
  },
};
