// The cloud of sensorium/effects/visual_haze.py (`cloud`) as shader source, with the script's part of it: mist that
// moves for visual haze and static in patches for visual noise (FX-23). The text needs HASH_GLSL and LATTICE_GLSL
// (lib/hash-glsl.js, lib/lattice-glsl.js) before it, for `latticeHeight`.
//
// A cloud is two smooth surfaces through the lattice's heights (`surface` in colour_shifting.py), on lattices turned
// different ways and one the other's SMALL_ACROSS in step, added with the weights BIG and SMALL. Between two
// patterns the sums of each are mixed, with weights whose squares add to 1. The sum is 0 under one cut, 1 over the
// other and a straight line between. What is the same for every pixel (the pattern, the mix, the shift, the size of
// a lattice step in pixels) is worked out here in 64-bit numbers, as the Python works it, and given to the shader.
import { span } from '../effects/nystagmus.js';

// The figures of visual_haze.py.
export const BIG = 0.7;
export const SMALL = 0.4;
export const SMALL_ACROSS = 0.44;
export const BIG_TURN = 0.6;
export const SMALL_TURN = -0.45;
export const HAZE_CUTS = [-0.1, 0.2];
export const GRAIN_CUTS = [-0.08, 0.16];

export const CLOUD_GLSL = `
// surface in colour_shifting.py: the mix of the four heights round the point, with the weight
// w(f) = f*f*f*(f*(f*6 - 15) + 10) along each axis.
float cloudSurface(vec2 point, int n, int seed, int k) {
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

// The two surfaces added, at a point in fitted heights from the frame's centre (moved by the shift).
float cloudLayered(vec2 at, float across, int n, int seed, int k) {
  const vec2 BIG_ROT = vec2(${Math.cos(BIG_TURN)}, ${Math.sin(BIG_TURN)});
  const vec2 SMALL_ROT = vec2(${Math.cos(SMALL_TURN)}, ${Math.sin(SMALL_TURN)});
  vec2 big = vec2(at.x * BIG_ROT.x - at.y * BIG_ROT.y, at.x * BIG_ROT.y + at.y * BIG_ROT.x) / across;
  float small = ${SMALL_ACROSS} * across;
  vec2 fine = vec2(at.x * SMALL_ROT.x - at.y * SMALL_ROT.y, at.x * SMALL_ROT.y + at.y * SMALL_ROT.x) / small;
  return ${BIG} * cloudSurface(big, n, seed, k) + ${SMALL} * cloudSurface(fine, n, seed, k + 1);
}

// cloud in visual_haze.py at this pixel: 0 to 1. \`at\` is the point in fitted heights, already moved; \`mixing\` is
// the mix toward pattern n + 1 and \`norm\` the square root of the sum of the two weights' squares.
float cloudAt(vec2 at, float across, int n, float mixing, float norm, int seed, int k, vec2 cuts) {
  float s = cloudLayered(at, across, n, seed, k);
  if (mixing > 0.0) s = ((1.0 - mixing) * s + mixing * cloudLayered(at, across, n + 1, seed, k)) / norm;
  return clamp((s - cuts.x) / (cuts.y - cuts.x), 0.0, 1.0);
}

// The point of a pixel in fitted heights from the frame's centre, less the shift: x and y of visual_haze.py's cloud.
vec2 cloudPoint(vec2 frag, vec2 size, float fitted, vec2 shift) {
  return (frag - size / 2.0) / fitted - shift;
}
`;

/** The uniforms of a cloud that are the same for every pixel: the pattern `n`, the mix toward the next and its
 *  divisor, as visual_haze.py's `cloud` works them out from `step`, and the fitted height. */
export function cloudUniforms(step, height, width) {
  const n = Math.floor(step);
  const f = step - n;
  const mixing = f * f * (3.0 - 2.0 * f);
  return { n, mixing, norm: Math.sqrt((1.0 - mixing) ** 2 + mixing ** 2), fitted: span(height, width) };
}
