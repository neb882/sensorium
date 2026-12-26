// What `surface-relief` and `surface-geometry` both work out about the picture's surfaces, as shaders over a small copy of it,
// the field: its light and lightness, a blur, the slope of the lightness, how textured each place is, and where a pixel lies
// in the scene. Each effect runs them on its own input, at its own sizes.
import { COLOUR_GLSL } from './colour-glsl.js';
import { ADAPT_GLSL } from './adapt.js';

// Reading between texels, in one read: the card's own filter mixes the four. The texture has to be an 'rgba16f' (lib/gpu.js).
export const AT_GLSL = `
vec4 at(sampler2D image, vec2 p) { return texture(image, (p + 0.5) / vec2(textureSize(image, 0))); }
`;

// The picture averaged down in linear light (r, g, b), and its lightness, the cube root of its luminance (a).
export const FIELD = `
uniform sampler2D uImage;
uniform sampler2D uMean;
uniform float uAdapt;
uniform float uScale;
out vec4 outColour;
${COLOUR_GLSL}
${ADAPT_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 first = ivec2(floor(floor(gl_FragCoord.xy) * uScale));
  ivec2 last = max(first + 1, ivec2(floor((floor(gl_FragCoord.xy) + 1.0) * uScale)));
  vec3 sum = vec3(0.0);
  float count = 0.0;
  for (int y = first.y; y < last.y; y++) for (int x = first.x; x < last.x; x++) {
    sum += srgbToLinear(texelFetch(uImage, min(ivec2(x, y), size - 1), 0).rgb);
    count += 1.0;
  }
  sum /= count;
  float luminance = dot(sum, LUMINANCE);
  float lightness = luminance > 0.0 ? pow(luminance, 1.0 / 3.0) : 0.0;
  if (uAdapt > 0.0) lightness *= adaptGain(texelFetch(uMean, ivec2(0), 0).r, uAdapt);
  outColour = vec4(sum, lightness);
}`;

// The lightness of the picture (a) alone, for a grain that has to stand still as the camera moves. Each pixel takes the picture's over
// twice its own width, less the further off they are. [FIELD holds one or two of the picture's by turns where the copy is two thirds as
// high, and a grain read off that pulses by several degrees with every pixel that a camera moves.] The squares of the channels stand for
// their light, which is near enough here.
export const EVEN = `
uniform sampler2D uImage;
uniform sampler2D uMean;
uniform float uAdapt;
uniform float uScale;
out vec4 outColour;
${COLOUR_GLSL}
${ADAPT_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  vec2 middle = gl_FragCoord.xy * uScale;
  ivec2 first = max(ivec2(0), ivec2(ceil(middle - uScale - 0.5))), last = min(size, ivec2(floor(middle + uScale + 0.5)));
  float sum = 0.0, total = 0.0;
  for (int y = first.y; y < last.y; y++) {
    float down = 1.0 - abs(float(y) + 0.5 - middle.y) / uScale;
    for (int x = first.x; x < last.x; x++) {
      float w = max(0.0, down * (1.0 - abs(float(x) + 0.5 - middle.x) / uScale));
      vec3 c = texelFetch(uImage, ivec2(x, y), 0).rgb;
      sum += w * dot(c * c, LUMINANCE);
      total += w;
    }
  }
  float lightness = pow(max(sum / max(total, 1e-6), 1e-9), 1.0 / 3.0);
  if (uAdapt > 0.0) lightness *= adaptGain(texelFetch(uMean, ivec2(0), 0).r, uAdapt);
  outColour = vec4(0.0, 0.0, 0.0, lightness);
}`;

// A Gaussian blur of all four channels along one axis, the edge repeated.
export const BLUR = `
uniform sampler2D uImage;
uniform ivec2 uStep;
uniform float uSigma;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uImage, 0) - 1;
  int reach = int(ceil(2.5 * uSigma));
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -reach; i <= reach; i++) {
    float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
    sum += w * texelFetch(uImage, clamp(here + i * uStep, ivec2(0), last), 0);
    total += w;
  }
  outColour = sum / total;
}`;

// The same blur for a step of one pixel and an 'rgba16f' picture, its taps read two at a time: the filter mixes a pair by where
// between the two the read falls, which is set so that each counts by its own weight. Beyond the edge a pair is the edge twice.
export const BLUR_PAIRS = `
uniform sampler2D uImage;
uniform ivec2 uStep;
uniform float uSigma;
out vec4 outColour;
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  int reach = int(ceil(2.5 * uSigma));
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -reach; i <= reach; i += 2) {
    float a = exp(-0.5 * float(i * i) / (uSigma * uSigma));
    float b = i < reach ? exp(-0.5 * float((i + 1) * (i + 1)) / (uSigma * uSigma)) : 0.0;
    float w = a + b;
    sum += w * texture(uImage, (gl_FragCoord.xy + (float(i) + b / w) * vec2(uStep)) / size);
    total += w;
  }
  outColour = sum / total;
}`;

// How much larger the slope's map holds its squares than they are: they run down to a millionth and less, which a half float
// keeps coarsely as it is, and as finely as any other number once scaled.
export const SLOPE_SCALE = 4096;

// The slope of the lightness as a doubled angle (r, g) and its square (b), times SLOPE_SCALE.
export const SLOPE = `
uniform sampler2D uNear;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uNear, 0) - 1;
  #define L(x, y) texelFetch(uNear, clamp(here + ivec2(x, y), ivec2(0), last), 0).a
  vec2 g = ${(0.5 * Math.sqrt(SLOPE_SCALE)).toFixed(1)} * vec2(L(1, 0) - L(-1, 0), L(0, 1) - L(0, -1));
  outColour = vec4(g.x * g.x - g.y * g.y, 2.0 * g.x * g.y, dot(g, g), 0.0);
}`;

export const SCENE_GLSL = `
uniform vec2 uMoved;      // the scene's move, in field pixels
uniform vec2 uInverse;    // the cosine and sine of its turn, over its zoom
uniform vec2 uCentre;
vec2 scenePoint(vec2 point) {
  vec2 d = point - uCentre - uMoved;
  return uCentre + vec2(uInverse.x * d.x + uInverse.y * d.y, -uInverse.y * d.x + uInverse.x * d.y);
}
vec2 toScreen(vec2 v) { return vec2(uInverse.x * v.x - uInverse.y * v.y, uInverse.y * v.x + uInverse.x * v.y); }
`;

// How textured each place is (r), 0 to 1: the fine detail round it, counted only among neighbours of its own lightness and
// clipped, so that the sky beside a trunk is judged by the sky and one hard edge is not taken for texture. It changes slowly, so
// it is worked out at half the field's size, each pixel for the middle of two by two of the field's, whose fine detail it
// reads one by one. TEXTURED_AT reads it at a place of the field.
export const TEXTURED = `
uniform sampler2D uField;
uniform sampler2D uNear;
uniform float uStep;
out vec4 outColour;
void main() {
  ivec2 last = textureSize(uNear, 0) - 1;
  vec2 here = 2.0 * floor(gl_FragCoord.xy) + 0.5;
  float own = texture(uNear, (here + 0.5) / vec2(last + 1)).a, sum = 0.0, total = 0.0;
  for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
    ivec2 p = clamp(ivec2(floor(here + uStep * vec2(x, y) + 0.5)), ivec2(0), last);
    float near = texelFetch(uNear, p, 0).a, off = (near - own) / 0.09;
    float w = exp(-0.12 * float(x * x + y * y) - off * off);
    sum += w * min(abs(texelFetch(uField, p, 0).a - near), 0.03);
    total += w;
  }
  outColour = vec4(smoothstep(0.004, 0.014, sum / total), 0.0, 0.0, 1.0);
}`;

// The map of TEXTURED at `p`, a pixel of the field. Twice its size is the field's, or one more where that is odd.
export const TEXTURED_AT = `
float texturedAt(sampler2D image, vec2 p) { return texture(image, (p + 0.5) / vec2(2 * textureSize(image, 0))).r; }
`;
