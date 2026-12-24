// Reading a picture at points that are not on its grid, as sensorium/warp.py does with edge="mirror", as shader
// source that effect modules put into their shaders. The picture is a texture of linear light. `sampleMirrored` reads
// it with `texelFetch`, so that the mix of the four pixels is ours. `filterMirrored` leaves the mix to the card, in one
// read in place of four: its picture has to be an 'rgba16f' (lib/gpu.js).
import { COLOUR_GLSL } from './colour-glsl.js';

export const WARP_GLSL = `
// A coordinate folded back into 0 to last as a mirror at each end would show it: -3 reads 3, and last + 3 reads
// last - 3. It folds as many times as it takes (_mirrored in the Python).
float mirrored(float v, float last) {
  if (last <= 0.0) return 0.0;
  v = mod(v, 2.0 * last);
  return v > last ? 2.0 * last - v : v;
}

// The picture at a point, in pixels from the top left: the mix of the four pixels around the point, by how
// close each is. A point outside the picture reads the picture as a mirror standing on that edge would show it.
vec3 sampleMirrored(sampler2D picture, vec2 point) {
  ivec2 size = textureSize(picture, 0);
  vec2 last = vec2(size - 1);
  vec2 at = clamp(vec2(mirrored(point.x, last.x), mirrored(point.y, last.y)), vec2(0.0), last);
  ivec2 p0 = ivec2(floor(at));
  ivec2 p1 = min(p0 + 1, size - 1);
  vec2 f = at - vec2(p0);
  vec3 top = texelFetch(picture, ivec2(p0.x, p0.y), 0).rgb * (1.0 - f.x) + texelFetch(picture, ivec2(p1.x, p0.y), 0).rgb * f.x;
  vec3 bottom = texelFetch(picture, ivec2(p0.x, p1.y), 0).rgb * (1.0 - f.x) + texelFetch(picture, ivec2(p1.x, p1.y), 0).rgb * f.x;
  return top * (1.0 - f.y) + bottom * f.y;
}

// The same mix worked out by the card's filter, in one read of an 'rgba16f' picture.
vec3 filterMirrored(sampler2D picture, vec2 point) {
  vec2 size = vec2(textureSize(picture, 0));
  return texture(picture, (vec2(mirrored(point.x, size.x - 1.0), mirrored(point.y, size.y - 1.0)) + 0.5) / size).rgb;
}

// How much a read at a point counts, 0 to 1 (inside in the Python): 1 anywhere inside the frame (out to the centres of
// its outer pixels), falling evenly to 0 at feather pixels beyond it. FX-38.
float insideWeight(vec2 point, vec2 size, float feather) {
  vec2 last = size - 1.0;
  float r = min(min(point.x, last.x - point.x), min(point.y, last.y - point.y));
  return clamp(1.0 + r / feather, 0.0, 1.0);
}
`;

// FEATHER of sensorium/warp.py: how far beyond the frame's edge a read still counts in part, as a part of the fitted
// height, and never under one pixel.
export const FEATHER = 0.01;

// The sRGB picture as linear light in a texture of its own, so that the reads of a warp are plain reads of
// light. The mix is done on the numbers as given (warp.py says so), so what is mixed must be light.
export const TO_LINEAR_FRAGMENT = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  outColour = vec4(srgbToLinear(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb), 1.0);
}`;
