// Visual disconnection, as sensorium/effects/visual_disconnection.py does it: the whole picture is made s = 1 - 0.6 *
// `distance` times its size about the frame's centre ((width - 1) / 2, (height - 1) / 2), and a void of the grey `void`
// fills what it leaves.
//   - The read is the Python's area average in linear light: output pixel x covers [X - h, X + h] of the picture, with
//     X = c + (x - c) / s and h = 1 / (2 * s), and each picture pixel i, covering [i - 1/2, i + 1/2], counts by its part
//     inside (the end pixel standing for every pixel past the picture's ends). Down each column first, then across: the
//     first pass writes the column means into a float texture, the second takes the row means of those, in steps k = 0
//     to 4 from floor(X - h + 1/2), as `area_weights` does.
//   - `dim`: the read keeps 1 - dim * distance of its contrast about the mean relative luminance of the whole input in
//     linear light. That mean is summed on the card, 16 by 16 texels a pass, to one texel (`sumToOne`), and the last pass
//     reads it there: nothing is read back.
//   - The window is the frame's rectangle made s times its size, its corners rounded by `round` (quarter circles of
//     radius `round` in parts of the half-size, an ellipse at 1). Below distance GROW, `round` is scaled by
//     `grown(distance)`, so that the window's shape grows out of the whole frame, and below distance RIM, `soft` is
//     scaled by `rimGrown(distance)`, so that the rim grows in step with the void's border. The roundness is never less
//     than `leastRound`, the rim's width plus half a pixel as a part of the window's smaller half-size, so that the
//     lines along which the depth breaks lie where the picture is shown whole and the fade has no seam. How far a pixel is inside its
//     edge, in pixels, is the Python's `inside`, and the picture fades into the void along its `window`: a smooth step
//     from half a pixel outside the edge to `soft` times the fitted height (`span` of nystagmus) plus half a pixel
//     inside it.
// It holds no state. The name, range and default of each parameter are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { span } from './nystagmus.js';

const BLOCK = 16;

// The distance by which the window's shape has grown out of the whole frame: below it `round` is its set value times a
// smooth step from 0 at distance 0 to 1 here, as `GROW` and `grown` in the Python. The one-pixel edge is not scaled.
export const GROW = 0.25;

// The distance by which the rim has its set width: below it `soft` is its set value times distance / RIM, as `RIM` and
// `rim_grown` in the Python.
export const RIM = 0.1;

/** `grown` in the Python: how far the window's shape has grown, from 0 at distance 0 to 1 at GROW and above. */
export function grown(distance) {
  const t = Math.min(distance / GROW, 1);
  return t * t * (3 - 2 * t);
}

/** `rim_grown` in the Python: how far the rim has grown, from 0 at distance 0 to 1 at RIM and above. */
export function rimGrown(distance) {
  return Math.min(distance / RIM, 1);
}

/**
 * `least_round` in the Python: the least roundness of the window's corners for a rim `fade` pixels wide, the rim's width
 * plus half a pixel as a part of the window's smaller half-size, and 0 with no rim. At this roundness or more the lines
 * along which the window's depth breaks lie where the picture is shown whole, so the fade has no seam (FX-46, round 2).
 */
export function leastRound(height, width, scale, fade) {
  if (fade <= 0) return 0;
  return Math.min((fade + 0.5) / Math.min(scale * width / 2, scale * height / 2), 1);
}

// The sum of the light in each BLOCK by BLOCK texels, in the red: of the relative luminance on the first pass
// (uLuminance true), of the red numbers after.
const SUM_FRAGMENT = `
${COLOUR_GLSL}
uniform sampler2D uImage;
uniform bool uLuminance;
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 first = ivec2(gl_FragCoord.xy) * ${BLOCK};
  float sum = 0.0;
  for (int j = 0; j < ${BLOCK}; j++) {
    for (int i = 0; i < ${BLOCK}; i++) {
      ivec2 here = first + ivec2(i, j);
      if (here.x >= size.x || here.y >= size.y) continue;
      vec3 texel = texelFetch(uImage, here, 0).rgb;
      sum += uLuminance ? dot(texel, LUMINANCE) : texel.r;
    }
  }
  outColour = vec4(sum, 0.0, 0.0, 1.0);
}`;

// The area average along one side, as 'area_weights' in the Python.
const AREA_GLSL = `
const int CELLS = 5;
// The picture pixel that step k reads, and its weight, for output pixel x of a side of n pixels at scale s.
float areaWeight(float x, int n, float s, int k, out int cell) {
  float c = (float(n) - 1.0) / 2.0;
  float half_ = 0.5 / s;
  float centre = c + (x - c) / s;
  float a = centre - half_;
  float b = centre + half_;
  float i = floor(a + 0.5) + float(k);
  cell = clamp(int(i), 0, n - 1);
  return max(min(b, i + 0.5) - max(a, i - 0.5), 0.0) / (2.0 * half_);
}`;

// Down each column: the linear picture's mean under each output pixel's rows.
const DOWN_FRAGMENT = `
uniform sampler2D uLinear;
uniform float uScale;
out vec4 outColour;
${AREA_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(uLinear, 0);
  vec3 total = vec3(0.0);
  for (int k = 0; k < CELLS; k++) {
    int row;
    float weight = areaWeight(float(here.y), size.y, uScale, k, row);
    total += weight * texelFetch(uLinear, ivec2(here.x, row), 0).rgb;
  }
  outColour = vec4(total, 1.0);
}`;

// Across each row, then the contrast, the window and the void.
const FRAGMENT = `
${COLOUR_GLSL}
uniform sampler2D uDown;
uniform sampler2D uSum;
uniform float uScale;
uniform float uKeep;    // 1 - dim * distance
uniform float uRound;
uniform float uFade;    // soft times the fitted height, in pixels
uniform float uVoid;    // sRGB-encoded
out vec4 outColour;
${AREA_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  ivec2 size = textureSize(uDown, 0);
  vec3 far = vec3(0.0);
  for (int k = 0; k < CELLS; k++) {
    int column;
    float weight = areaWeight(float(here.x), size.x, uScale, k, column);
    far += weight * texelFetch(uDown, ivec2(column, here.y), 0).rgb;
  }
  if (uKeep != 1.0) {
    float grey = texelFetch(uSum, ivec2(0, 0), 0).r / (float(size.x) * float(size.y));
    far = grey + uKeep * (far - grey);
  }
  vec2 centre = (vec2(size) - 1.0) / 2.0;
  vec2 halfSize = uScale * vec2(size) / 2.0;
  vec2 pq = abs(vec2(here) - centre) / halfSize;
  float corner = 1.0 - uRound;
  vec2 d = pq - corner;
  float beyond;
  vec2 normal;
  if (d.x > 0.0 && d.y > 0.0) {
    float reach = sqrt(d.x * d.x + d.y * d.y);
    beyond = reach - uRound;
    normal = d / reach;
  } else if (d.x >= d.y) {
    beyond = pq.x - 1.0;
    normal = vec2(1.0, 0.0);
  } else {
    beyond = pq.y - 1.0;
    normal = vec2(0.0, 1.0);
  }
  vec2 n = normal / halfSize;
  float depth = -beyond / sqrt(n.x * n.x + n.y * n.y);
  float t = clamp((depth + 0.5) / (uFade + 1.0), 0.0, 1.0);
  float shown = t * t * (3.0 - 2.0 * t);
  vec3 voidLight = srgbToLinear(vec3(uVoid));
  outColour = vec4(clamp(linearToSrgb(shown * far + (1.0 - shown) * voidLight), 0.0, 1.0), 1.0);
}`;

/**
 * The sum of the relative luminance of a linear-light texture, as a texture of one texel (its red), summed BLOCK by
 * BLOCK texels a pass. The caller releases it.
 */
function sumToOne(gpu, linear) {
  const sum = gpu.program('visual-disconnection/sum', SUM_FRAGMENT);
  let current = linear;
  let size = [linear.width, linear.height];
  let first = true;
  do {
    size = [Math.ceil(size[0] / BLOCK), Math.ceil(size[1] / BLOCK)];
    const next = gpu.acquire(size[0], size[1], 'rgba32f');
    gpu.pass({ program: sum, inputs: { uImage: current }, uniforms: { uLuminance: first }, target: next });
    if (current !== linear) gpu.release(current);
    current = next;
    first = false;
  } while (size[0] > 1 || size[1] > 1);
  return current;
}

export default {
  name: 'visual-disconnection',
  create(gpu) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const down = gpu.program('visual-disconnection/down', DOWN_FRAGMENT);
    const program = gpu.program('visual-disconnection', FRAGMENT);
    return {
      apply({ input, output, values, width, height }) {
        const scale = 1 - 0.6 * values.distance;
        const keep = 1 - values.dim * values.distance;
        const fade = values.soft * span(height, width) * rimGrown(values.distance);
        const roundness = Math.max(values.round * grown(values.distance), leastRound(height, width, scale, fade));
        const linear = gpu.acquire(width, height, 'rgba32f');
        const columns = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({ program: down, inputs: { uLinear: linear }, uniforms: { uScale: scale }, target: columns });
        const sum = keep !== 1 ? sumToOne(gpu, linear) : null;
        gpu.pass({
          program,
          inputs: { uDown: columns, uSum: sum ?? columns },
          uniforms: {
            uScale: scale,
            uKeep: keep,
            uRound: roundness,
            uFade: fade,
            uVoid: values.void,
          },
          target: output,
        });
        if (sum) gpu.release(sum);
        gpu.release(columns);
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
