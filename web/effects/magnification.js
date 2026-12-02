// Magnification, as sensorium/effects/magnification.py does it: the picture is enlarged about its centre, more
// sideways than up and down when `widen` is above 1. The pixel at (x, y) reads the picture at
// cx + (x - cx) / (1 + zoom * widen) across and cy + (y - cy) / (1 + zoom) up and down, where (cx, cy) is the frame's
// centre, ((width - 1) / 2, (height - 1) / 2), in linear light (lib/warp-glsl.js; the read never leaves the frame, so
// the mirror there changes nothing). Both divisors are worked out in script, in 64-bit as the Python does, and handed
// as one vec2: worked out in the shader in 32-bit floats, 1.0 + zoom * widen differs in its last bit from 1.0 + zoom
// for some zooms (0.18 and 0.251 among them), and the pixels at `widen` 1 would not be those of the module before
// `widen`. The result is held, in each channel, between the lowest and highest of the four input pixels it was read
// from, in the input's own sRGB numbers: changing to linear light and back, and mixing, are each off by a rounding,
// and the hold makes a flat frame stay flat to the last bit and a read that lands on a pixel give that pixel back.
// The name, range and default of `zoom` and `widen` are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform vec2 uDivisor;   // (1 + zoom * widen, 1 + zoom)
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(uImage, 0);
  vec2 last = vec2(size - 1);
  vec2 centre = last / 2.0;
  // The clip holds a read that rounding put a hair outside the frame.
  vec2 point = clamp(centre + (vec2(here) - centre) / uDivisor, vec2(0.0), last);
  vec3 encoded = linearToSrgb(sampleMirrored(uLinear, point));
  // The four input pixels the read mixes: the next one along an axis is read only where the point is past the
  // pixel (px > x0 in the Python), so a read that lands on a pixel is held to that pixel alone.
  ivec2 p0 = ivec2(floor(point));
  ivec2 p1 = ivec2(point.x > float(p0.x) ? min(p0.x + 1, size.x - 1) : p0.x, point.y > float(p0.y) ? min(p0.y + 1, size.y - 1) : p0.y);
  vec3 a = texelFetch(uImage, ivec2(p0.x, p0.y), 0).rgb;
  vec3 b = texelFetch(uImage, ivec2(p1.x, p0.y), 0).rgb;
  vec3 c = texelFetch(uImage, ivec2(p0.x, p1.y), 0).rgb;
  vec3 d = texelFetch(uImage, ivec2(p1.x, p1.y), 0).rgb;
  vec3 low = min(min(a, b), min(c, d));
  vec3 high = max(max(a, b), max(c, d));
  outColour = vec4(clamp(encoded, low, high), 1.0);
}`;

/** The two divisors of the read, across and up and down, in 64-bit: [1 + zoom * widen, 1 + zoom]. */
export function divisors(zoom, widen) {
  return [1.0 + zoom * widen, 1.0 + zoom];
}

export default {
  name: 'magnification',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const program = gpu.program('magnification', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program,
          inputs: { uImage: input, uLinear: linear },
          // Worked out in double, as the Python does, then rounded once. At `widen` 1, zoom * widen is zoom to the last bit.
          uniforms: { uDivisor: divisors(values.zoom, values.widen) },
          target: output,
        });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
