// Nystagmus, as sensorium/effects/nystagmus.py does it: the whole picture slides slowly one way and snaps back, again
// and again, as through an eye that drifts and jerks. Built to the clinical sources that module names, so it has no
// Effect Index entry. The slide and the blur are parts of the fitted height (`span`), the height of the largest 16 by
// 9 frame that fits inside the picture, so that a picture of any shape slides no faster across the blocks the flashes
// are counted in than a 16 by 9 picture does (the Python's own first lines say why).
//
// Once a frame, in script and in 64-bit numbers, as the Python does: which beat the frame is in and how far through
// it (`beat`), the beat's own speed from the hash (`place`, with `grainHash` of lib/hash.js and the effect's seed),
// where the picture stands, the length of the blur and the number of reads (`reads`: always odd, never more than a
// pixel apart). The shader gets them as three numbers and an int, and takes the mean, in linear light, of that many
// reads of the picture at points spread evenly along the blur. A read beyond the frame counts by insideWeight
// (lib/warp-glsl.js) and the pixel's own light makes up what it lacks (FX-38).
// The name, range and default of `speed`, `rate`, `direction`, `exposure` and `unevenness` are in web/effects.json.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT, FEATHER } from '../lib/warp-glsl.js';

// ALLOWANCE in nystagmus.py: the small allowance that puts a frame meant to start a beat into that beat.
export const ALLOWANCE = 1e-6;

/** `span` in nystagmus.py: the length, in pixels, that the travel and the blur are parts of. */
export function span(height, width) {
  return Math.min(height, (9 * width) / 16);
}

/** `beat` in nystagmus.py: [the beat's number n (0 for the first), how far through its slow phase, from 0 up to but not reaching 1]. */
export function beat(seconds, rate) {
  const s = seconds * rate + 0.5;
  const n = Math.floor(s + ALLOWANCE);
  return [n, Math.max(s - n, 0.0)];
}

/** `place` in nystagmus.py: [where the picture stands along the direction, as a part of the span, and this beat's own speed]. */
export function place(seconds, speed, rate, unevenness, seed) {
  const [n, u] = beat(seconds, rate);
  const own = speed * (1.0 - (unevenness * grainHash(0, 0, n, seed, 0)) / 2 ** 32);
  return [(own / rate) * (u - 0.5), own];
}

/** `reads` in nystagmus.py: how many reads make the blur of this many pixels. Always odd; 1 for a length of 0. */
export function reads(lengthInPixels) {
  return 2 * Math.ceil(lengthInPixels / 2.0 - ALLOWANCE) + 1;
}

const FRAGMENT = `
uniform sampler2D uLinear;
uniform vec2 uBase;   // where the picture stands, in pixels, along the direction (x, y)
uniform vec2 uBlur;   // the blur's length, in pixels, along the direction (x, y)
uniform int uReads;
uniform float uFeather; // FEATHER * span, in pixels, never under 1
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  vec2 here = gl_FragCoord.xy - 0.5;
  vec3 total = vec3(0.0);
  float kept = 0.0;
  vec2 size = vec2(textureSize(uLinear, 0));
  for (int k = 0; k < uReads; k++) {
    // offset runs evenly from -length / 2 to +length / 2, and is 0 for a single read.
    float offset = uReads > 1 ? float(k) / float(uReads - 1) - 0.5 : 0.0;
    // The picture moved by that far along the direction: each pixel reads the picture from behind its move.
    vec2 point = here - (uBase + offset * uBlur);
    float w = insideWeight(point, size, uFeather);
    total += w * sampleMirrored(uLinear, point);
    kept += w;
  }
  total += (float(uReads) - kept) * texelFetch(uLinear, ivec2(gl_FragCoord.xy), 0).rgb;
  outColour = vec4(clamp(linearToSrgb(total / float(uReads)), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'nystagmus',
  create(gpu, { seed }) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('nystagmus', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const side = span(height, width);
        const [where, own] = place(info.seconds, values.speed, values.rate, values.unevenness, seed);
        const length = own * values.exposure; // the blur, a part of the fitted height
        const count = reads(length * side);
        const angle = (values.direction * Math.PI) / 180;
        const ux = Math.cos(angle);
        const uy = Math.sin(angle);
        const base = where * side;
        const blur = length * side;
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uLinear: linear },
          uniforms: {
            uBase: [base * ux, base * uy],
            uBlur: [blur * ux, blur * uy],
            uReads: count,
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
