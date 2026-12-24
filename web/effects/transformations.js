// Transformations (FX-37), a page prototype (HK-02): the scene's surfaces redrawn into crawling coloured veins and
// eyes. Effect Index entry: transformations (docs/EFFECTS.md links it). Every figure here is guessed; the look is built
// to the DMT state of reference video 1 (docs/REFERENCES.md): edges sharpen and take coloured lines, shaded gaps round
// into eyes, 0.03 to 0.14 of the height across, that stay where they formed and grow from about 10 to about 40, and
// stems lengthen into veins 0.006 to 0.018 of the height wide that follow the footage's own edges and crawl. The
// scene's coarse light stays.
//
// How it is drawn, all in texel space (row 0 is the texture's first row):
// - Sharpening (`sharpen`): the input less its blur over EDGE_SIGMA of the height, times SHARP, added back.
// - Veins (`veins`): the gradient of that blurred light, as the structure tensor (gx², gy², gx gy), blurred over the
//   vein's `width`. Its trace gives each pixel's edge contrast (scaled so that a sharp step of contrast C reads about C)
//   and its minor axis the edge's direction. A line is drawn where the contrast is high. Its light is a noise carried
//   along the edge's direction by line-integral convolution: 2 * LIC_STEPS samples along the streamline, spread over two
//   ripple periods (RIPPLE of the height), weighted by a raised cosine whose phase moves. The weighted sum is then exactly
//   one sinusoid in the phase, so each point's light swings once for each ripple that passes: `crawl` (parts of the
//   height a second) divided by RIPPLE times a second.
// - Eyes (`eyes`): a lattice of `count` cells at most (`cellsOf`). Each cell keeps one eye in a texture between frames:
//   its place, how grown it is (0 to 1) and how long its blob has been there. A cell with no eye looks over its inner part
//   for the darkest blob of the scene's light, a difference of two blurs of linear luminance at `size`, and takes it
//   when it is dark enough (BIRTH). The eye waits a time from the hash (0 to 2 `grow`, so that the count rises), grows
//   over `grow` seconds and holds its place. When its blob leaves (under HOLD) it fades over FADE seconds and the cell
//   is free. An eye is an almond of two arcs with a glowing outline, a pale white lit by the scene's coarse light, an
//   iris ring in the palette and a dark pupil.
// - Mesh (`mesh`, cells of `cell` of the height): a fine mesh of closed cells like scales over the scene's textured
//   surfaces, built to the come-up of the Symmetric Vision DMT replication (docs/REFERENCES.md). The cells are a Voronoi
//   pattern of hashed points, bent by the scene's light blurred over a cell, so that they bulge and crowd with the
//   surface's shading; their thin edges glow pink, green and cyan. It lies where the surface has texture (the veins'
//   edge contrast, blurred over the vein's width): the higher `mesh`, the smoother the surface it reaches, so it grows
//   from bark to leaves. The scene under it is not blurred. The cells are drawn on the screen, not tracked: on moving
//   footage the surface slides under them.
// - Colour: a palette whose hue turns `hue` times a second, changing across the frame. Each colour is held to a set
//   luminance, so the turning hue moves colour and not light.
//
// Flashing (CLAUDE.md, "Flashing is warned of, not capped", the owner's word of 2026-12-04): nothing here is held to a
// speed. The veins' layer follows the scene over SMOOTH seconds, so that a line on an edge that slides past steadies
// rather than shimmers; that is for the look.
//
// Frames: a still (info with no `repeat`, as blinks.js tells it) shows every eye it finds fully grown; a clip's first
// frame, a frame whose time is not after the last one's or more than a second after it, starts the eyes afresh; a redraw
// (`repeat` true) draws the eyes as they stand and takes nothing in.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { AT_GLSL } from '../lib/textured.js';
import { kernelOf } from './visual-acuity-suppression.js';

export const prototype = true;

/** The period of the veins' crawling ripple, in parts of the height. */
export const RIPPLE = 0.05;
/** The blur of the scene's light that the veins are found on and sharpening takes off, in parts of the height. */
export const EDGE_SIGMA = 0.004;
/** The least blur, in pixels, of the light the veins are found on. */
export const VEIN_FLOOR = 1.5;
/** The time, in seconds, over which the veins' layer follows the scene (an exponential mix, below, KEEP). */
export const SMOOTH = 0.12;
/** The most eyes there can be (the top of `count`). */
export const MAX_EYES = 40;
/** Seconds an eye takes to fade when its blob leaves. */
export const FADE = 1;
/** The reach, in parts of the height, of the light the mesh's ground is compared with. */
export const BROAD = 0.15;
/** The rows of the small picture the blobs are found on. */
export const SMALL_ROWS = 180;

/** The lattice of cells for `count` eyes on a frame of width by height: as near square as fits, never more than `count`. */
export function cellsOf(count, width, height) {
  const n = Math.max(1, Math.min(MAX_EYES, Math.round(count)));
  const rows = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * height) / width))));
  const cols = Math.max(1, Math.floor(n / rows));
  return { cols, rows, cells: cols * rows };
}

/** The three scales of gap the eyes are looked for at, in parts of the height: half, once and twice `size`, held to
 *  0.03 to 0.14. */
export function scalesOf(size) {
  return [0.5, 1, 2].map((f) => Math.min(0.14, Math.max(0.03, f * size)));
}

/** The speeds the shader draws with: the crawl (parts of the height a second) and the hue (turns a second), as asked. */
export function speeds(values) {
  return { crawl: values.crawl, hue: values.hue, swings: Math.abs(values.crawl) / RIPPLE };
}

const fract = (x) => x - Math.floor(x);

// The input as half floats, which the card can filter: the blurs below read it.
const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;

// One pass of a Gaussian blur along one axis, with the weights of `blurPass` in visual-acuity-suppression.js. The taps are read
// two at a time from an 'rgba16f' picture: the filter mixes a pair by where between the two the read falls, which is set so
// that each counts by its own weight.
const BLUR_PAIRS = `
uniform sampler2D uImage;
uniform ivec2 uStep;
uniform float uSigma;
uniform int uRadius;
uniform float uNorm;
out vec4 outColour;
float weight(int offset) { float x = float(offset) / uSigma; return abs(offset) > uRadius ? 0.0 : exp(-0.5 * x * x); }
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  vec3 sum = vec3(0.0);
  for (int offset = -uRadius; offset <= uRadius; offset += 2) {
    float next = weight(offset + 1), both = weight(offset) + next;
    sum += both * texture(uImage, (gl_FragCoord.xy + (float(offset) + next / both) * vec2(uStep)) / size).rgb;
  }
  outColour = vec4(sum / uNorm, 1.0);
}`;

// A copy at half the size, each pixel the mean of two by two, and the way back: one read between texels each. uTimes is how many
// pixels of the source one pixel of the target spans: 2 for the one, and a half, a quarter and so on for the other.
const RESIZE = `
uniform sampler2D uImage;
uniform float uTimes;
out vec4 outColour;
void main() { outColour = texture(uImage, gl_FragCoord.xy * uTimes / vec2(textureSize(uImage, 0))); }`;

/** The least standard deviation, in its own pixels, that a blur may have on a smaller copy. */
const COARSE = 3;
/**
 * How a blur of `sigma` pixels is done: on a copy `times` smaller each way, a power of 2, with `sigma` pixels of that copy. What
 * the halving and the read back between texels spread by themselves is taken off, so that the whole spreads as asked.
 */
export function coarseOf(sigma) {
  let times = 1;
  while (sigma / (2 * times) >= COARSE) times *= 2;
  if (times === 1) return { times, sigma };
  return { times, sigma: Math.sqrt(sigma * sigma - (times * times - 1) / 12 - (times * times) / 6) / times };
}

// The input's linear luminance, averaged over boxes of uStep by uStep pixels, in all three channels (the blur passes
// blur rgb).
const TO_SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 corner = ivec2(gl_FragCoord.xy) * uStep;
  float sum = 0.0;
  float count = 0.0;
  for (int y = 0; y < uStep; y++) {
    for (int x = 0; x < uStep; x++) {
      ivec2 at = corner + ivec2(x, y);
      if (at.x < size.x && at.y < size.y) {
        sum += dot(srgbToLinear(texelFetch(uImage, at, 0).rgb), LUMINANCE);
        count += 1.0;
      }
    }
  }
  outColour = vec4(vec3(sum / max(count, 1.0)), 1.0);
}`;

// The structure tensor of the blurred sRGB picture's luminance: (gx², gy², gx gy), the gradient scaled by sigma
// sqrt(2 pi), so that a sharp step of contrast C has a gradient of about C at its middle.
const TENSOR = `
uniform sampler2D uImage;
uniform float uScale;
out vec4 outColour;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
float lumaAt(ivec2 at, ivec2 size) { return dot(texelFetch(uImage, clamp(at, ivec2(0), size - 1), 0).rgb, LUMA); }
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 here = ivec2(gl_FragCoord.xy);
  float gx = 0.5 * (lumaAt(here + ivec2(1, 0), size) - lumaAt(here - ivec2(1, 0), size)) * uScale;
  float gy = 0.5 * (lumaAt(here + ivec2(0, 1), size) - lumaAt(here - ivec2(0, 1), size)) * uScale;
  outColour = vec4(gx * gx, gy * gy, gx * gy, 1.0);
}`;

// The eyes' memory, two texels a cell. Texel 2i: (x, y, grown, waited), waited -1 for a cell with no eye. Texel 2i + 1:
// the eye's shape, taken from its gap when it is born: (diameter in pixels, tilt in radians, length over height, scale).
const UPDATE = `
uniform sampler2D uState;
uniform sampler2D uNear0;
uniform sampler2D uFar0;
uniform sampler2D uNear1;
uniform sampler2D uFar1;
uniform sampler2D uNear2;
uniform sampler2D uFar2;
uniform vec3 uScales;
uniform ivec2 uCells;
uniform vec2 uSize;
uniform float uSmallStep;
uniform float uDt;
uniform float uGrow;
uniform int uFresh;
uniform int uStill;
uniform int uSeed;
out vec4 outColour;
${HASH_GLSL}
${AT_GLSL}
const float BIRTH = 0.22;
const float HOLD = 0.12;
const float MARGIN = 0.15;
const int SEARCH = 16;
const float FADE = ${FADE.toFixed(1)};
const vec4 NONE = vec4(0.0, 0.0, 0.0, -1.0);
float hash01(int i, int k) { return float(grainHash(i, 0, 37, uSeed, k)) / 4294967296.0; }
float smallAt(sampler2D t, vec2 pixel) { return at(t, pixel / uSmallStep - 0.5).r; }
// How much darker a blob of scale k is than what is round it: (surround - blob) / (surround + 0.02), in linear light.
float darkAt(vec2 pixel, int k) {
  float n = k == 0 ? smallAt(uNear0, pixel) : k == 1 ? smallAt(uNear1, pixel) : smallAt(uNear2, pixel);
  float f = k == 0 ? smallAt(uFar0, pixel) : k == 1 ? smallAt(uFar1, pixel) : smallAt(uFar2, pixel);
  return (f - n) / (f + 0.02);
}
float scaleOf(int k) { return k == 0 ? uScales.x : k == 1 ? uScales.y : uScales.z; }
void main() {
  int texel = int(gl_FragCoord.x);
  int i = texel / 2;
  bool second = texel - 2 * i == 1;
  vec4 prev = uFresh == 1 ? NONE : texelFetch(uState, ivec2(2 * i, 0), 0);
  vec4 shape = uFresh == 1 ? vec4(0.0) : texelFetch(uState, ivec2(2 * i + 1, 0), 0);
  float delay = 2.0 * uGrow * hash01(i, 1);
  if (prev.w >= 0.0) {
    if (darkAt(prev.xy, int(shape.w + 0.5)) > HOLD) {
      prev.w += uDt;
      if (prev.w >= delay) prev.z = min(1.0, prev.z + uDt / uGrow);
      outColour = second ? shape : prev;
      return;
    }
    prev.z = max(0.0, prev.z - uDt / FADE);
    if (prev.z > 0.0) {
      outColour = second ? shape : prev;
      return;
    }
  }
  ivec2 cell = ivec2(i % uCells.x, i / uCells.x);
  vec2 cellSize = uSize / vec2(uCells);
  vec2 lo = (vec2(cell) + MARGIN) * cellSize;
  vec2 hi = (vec2(cell) + 1.0 - MARGIN) * cellSize;
  float best = -1.0;
  vec2 at = lo;
  int scale = 1;
  for (int k = 0; k < 3; k++) {
    for (int y = 0; y < SEARCH; y++) {
      for (int x = 0; x < SEARCH; x++) {
        vec2 p = mix(lo, hi, (vec2(x, y) + 0.5) / float(SEARCH));
        float d = darkAt(p, k);
        if (d > best) { best = d; at = p; scale = k; }
      }
    }
  }
  if (best <= BIRTH) {
    outColour = second ? vec4(0.0) : NONE;
    return;
  }
  // The gap's shape: the second moments of how much darker than its surround each point near it is, on the finest blur.
  float across = scaleOf(scale);
  float surround = scale == 0 ? smallAt(uFar0, at) : scale == 1 ? smallAt(uFar1, at) : smallAt(uFar2, at);
  float sw = 0.0;
  vec2 mean = vec2(0.0);
  vec3 m2 = vec3(0.0);
  for (int y = -5; y <= 5; y++) {
    for (int x = -5; x <= 5; x++) {
      vec2 o = vec2(x, y) * (0.6 * across / 5.0);
      if (dot(o, o) > 0.36 * across * across) continue;
      float w = max(0.0, surround - smallAt(uNear0, at + o));
      sw += w;
      mean += w * o;
      m2 += w * vec3(o.x * o.x, o.y * o.y, o.x * o.y);
    }
  }
  float tilt = 0.0;
  float aspect = 1.6;
  vec2 centre = at;
  if (sw > 0.0) {
    mean /= sw;
    m2 = m2 / sw - vec3(mean.x * mean.x, mean.y * mean.y, mean.x * mean.y);
    tilt = 0.5 * atan(2.0 * m2.z, m2.x - m2.y);
    float t = 0.5 * (m2.x + m2.y);
    float r = sqrt(max(0.25 * (m2.x - m2.y) * (m2.x - m2.y) + m2.z * m2.z, 0.0));
    aspect = sqrt((t + r) / max(t - r, 1e-6 * across * across));
    centre = at + 0.5 * mean;
  }
  aspect = clamp(aspect * 1.25, 1.35, 2.8);
  vec4 born = uStill == 1 ? vec4(centre, 1.0, delay) : vec4(centre, 0.0, 0.0);
  outColour = second ? vec4(across, tilt, aspect, float(scale)) : born;
}`;

// The veins' layer kept between frames: the new layer mixed in by 1 - exp(-dt / SMOOTH), so that the veins' light, which
// follows the scene's edges as they slide, cannot swing faster than the scene's own light does by much.
const KEEP = `
uniform sampler2D uPrev;
uniform sampler2D uNow;
uniform float uMix;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  outColour = mix(texelFetch(uPrev, here, 0), texelFetch(uNow, here, 0), uMix);
}`;

// The mesh's two band-passes of the scene's linear light: (fine, coarse, the light over a cell against the light round it,
// 1). uA, uB and uC are the
// scene blurred over an eighth, a quarter and a half of a cell; each band is a difference of two of them over the light.
const BANDS = `
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
uniform sampler2D uBroad;
uniform float uSmallStep;
out vec4 outColour;
${COLOUR_GLSL}
${AT_GLSL}
float broadAt(vec2 pixel) { return at(uBroad, pixel / uSmallStep - 0.5).r; }
float lightOf(sampler2D t, ivec2 here) { return dot(srgbToLinear(clamp(texelFetch(t, here, 0).rgb, 0.0, 1.0)), LUMINANCE); }
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  float a = lightOf(uA, here);
  float b = lightOf(uB, here);
  float c = lightOf(uC, here);
  float norm = c + 0.08;
  // The light over a cell against the light over BROAD of the height: over 1 on ground brighter than what is round it.
  outColour = vec4((a - b) / norm, (b - c) / norm, c / (broadAt(gl_FragCoord.xy) + 0.005), 1.0);
}`;

// The squares of the two bands, which blurred over half a cell give each band's local energy.
const SQUARES = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  vec4 b = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0);
  outColour = vec4(b.x * b.x, b.y * b.y, 0.0, 1.0);
}`;

const DRAW = `
uniform sampler2D uImage;
uniform sampler2D uFine;
uniform sampler2D uTensor;
uniform sampler2D uLayer;
uniform sampler2D uBands;
uniform sampler2D uEnergy;
uniform float uMesh;
uniform float uCell;
uniform int uMode;
uniform sampler2D uState;
uniform sampler2D uFar;
uniform vec2 uSize;
uniform int uCount;
uniform float uVeins;
uniform float uEyes;
uniform float uSharpen;
uniform float uLineScale;
uniform float uWidthPx;
uniform vec2 uBandSigma;
uniform float uRipple;
uniform float uPhase;
uniform float uNoiseCell;
uniform float uHue;
uniform float uEyeSize;
uniform float uSmallStep;
uniform int uSeed;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
${AT_GLSL}
const float PI = 3.14159265358979;
const int LIC_STEPS = 8;
const int MAX_EYES = ${MAX_EYES};
const float SHARP = 1.5;
const float VEIN_LIGHT = 0.6;
// The most of a colour that is the palette's in an eye: the rest is the scene's own.
const float PALETTE = 0.55;

float hash01(int x, int y, int k) { return float(grainHash(x, y, 41, uSeed, k)) / 4294967296.0; }

// Smooth value noise with cells of uNoiseCell pixels, 0 to 1.
float noiseAt(vec2 pixel, float cellSize, int k) {
  vec2 p = pixel / cellSize;
  ivec2 c = ivec2(floor(p));
  vec2 f = p - floor(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash01(c.x, c.y, k);
  float b = hash01(c.x + 1, c.y, k);
  float d = hash01(c.x, c.y + 1, k);
  float e = hash01(c.x + 1, c.y + 1, k);
  return mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
}

// The edge's direction at a point: the minor axis of the blurred structure tensor.
vec2 tangentAt(vec2 pixel) {
  ivec2 size = textureSize(uTensor, 0);
  vec3 t = texelFetch(uTensor, clamp(ivec2(floor(pixel)), ivec2(0), size - 1), 0).rgb;
  float theta = 0.5 * atan(2.0 * t.b, t.r - t.g);
  return vec2(-sin(theta), cos(theta));
}

float farAt(vec2 pixel) {
  ivec2 size = textureSize(uFar, 0);
  return texelFetch(uFar, clamp(ivec2(pixel / uSmallStep), ivec2(0), size - 1), 0).r;
}

// A colour of the palette at hue h, with luminance y.
vec3 paletteAt(float h, float y) {
  vec3 wheel = 0.5 + 0.5 * cos(2.0 * PI * (h + vec3(0.0, 1.0 / 3.0, 2.0 / 3.0)));
  vec3 chroma = wheel - dot(wheel, LUMINANCE);
  vec3 tint = max(1.0 + 2.6 * chroma, 0.0);
  return tint * (y / max(dot(tint, LUMINANCE), 1e-6));
}

// A colour with a channel over 1 mixed toward its own luminance (held to 1), so that it keeps its light.
vec3 intoGamut(vec3 colour) {
  colour = max(colour, 0.0);
  float y = min(dot(colour, LUMINANCE), 1.0);
  float top = max(colour.r, max(colour.g, colour.b));
  if (top <= 1.0) return colour;
  float t = (top - 1.0) / max(top - y, 1e-6);
  return mix(colour, vec3(y), clamp(t, 0.0, 1.0));
}

// The mesh, drawn from the frame itself as environmental patterning draws its ridges: uBands holds two band-passes of
// the scene's light (a difference of two blurs, over the local light), at about half a cell and at a cell. Their zero
// crossings close round the light and dark specks of a texture of that size, so they are cell walls that sit on the
// texture and move with it. A wall is drawn where the nearer band's zero crossing is within about a pixel, and kept only
// where that band is strong: flat ground and sky have no wall. Of the two bands the stronger is drawn, so cells are
// smaller where the texture is fine. Returns (colour, how much of it shows).
vec4 meshAt(ivec2 here) {
  ivec2 size = textureSize(uBands, 0);
  vec4 c = texelFetch(uBands, here, 0);
  vec2 energy = sqrt(max(texelFetch(uEnergy, here, 0).xy, 0.0));
  vec4 l = texelFetch(uBands, clamp(here - ivec2(1, 0), ivec2(0), size - 1), 0);
  vec4 r = texelFetch(uBands, clamp(here + ivec2(1, 0), ivec2(0), size - 1), 0);
  vec4 d = texelFetch(uBands, clamp(here - ivec2(0, 1), ivec2(0), size - 1), 0);
  vec4 u = texelFetch(uBands, clamp(here + ivec2(0, 1), ivec2(0), size - 1), 0);
  vec2 g0 = 0.5 * vec2(r.x - l.x, u.x - d.x);
  vec2 g1 = 0.5 * vec2(r.y - l.y, u.y - d.y);
  // A band's strength is its local energy (its square blurred over half a cell), so a wall is kept along its whole
  // length and the cells close.
  // The cell-sized band is drawn unless the fine one is plainly stronger, so that cells are smaller only where the
  // texture is clearly finer.
  bool fine = energy.x > 1.6 * energy.y;
  float value = fine ? c.x : c.y;
  vec2 slope = fine ? g0 : g1;
  float strength = fine ? energy.x : energy.y;
  float reach = mix(0.12, 0.03, uMesh);
  float on = smoothstep(reach, 1.5 * reach, strength);
  // Ground brighter than what is round it (a path, a sunlit gap) carries no net: it grows in the shaded surface.
  on *= 1.0 - smoothstep(0.7, 1.1, c.z);
  if (on <= 0.001) return vec4(0.0);
  float dist = abs(value) / max(length(slope), 1e-6);
  float wall = 1.0 - smoothstep(0.35, 1.1, dist);
  // Pink, green and cyan by the wall's direction, turning together with the palette.
  float pick = floor(3.0 * fract(atan(slope.y, slope.x) / PI + 1.0));
  float h = uHue + 0.92 + pick / 3.0;
  return vec4(paletteAt(h, 0.55), wall * on);
}

// The edge contrast at a point, read between texels.
float contrastAt(vec2 pixel) {
  vec3 t = at(uTensor, pixel - 0.5).rgb;
  return sqrt(max(t.r + t.g, 0.0)) * uLineScale;
}

vec4 veinLayer(vec2 pixel, ivec2 here) {
    // The ridge step: only the crest of the edge contrast across the edge is drawn, uWidthPx wide. A parabola through
    // the contrast at the pixel and a step either side along the edge's normal gives the crest's distance and height.
    vec2 normal = tangentAt(pixel).yx * vec2(-1.0, 1.0);
    float step = max(1.5, 0.75 * uWidthPx);
    float c0 = contrastAt(pixel);
    float cm = contrastAt(pixel - normal * step);
    float cp = contrastAt(pixel + normal * step);
    float bend = cm - 2.0 * c0 + cp;
    if (bend >= 0.0) return vec4(0.0);
    float delta = 0.5 * (cm - cp) / bend;
    if (abs(delta) > 1.0) return vec4(0.0);
    float crest = c0 - 0.25 * (cm - cp) * delta;
    // The parabola puts the crest a little nearer than it is on a curved or uneven edge, so the half-width is drawn a
    // fifth wider than asked; measured, the drawn width then comes to about the width asked (docs/reports/FX-37.md).
    float half_ = 0.62 * uWidthPx;
    float line = (1.0 - smoothstep(half_ - 0.5, half_ + 0.5, abs(delta) * step)) * smoothstep(0.08, 0.2, crest);
    if (line > 0.001) {
      // The line-integral convolution: samples along the streamline at s = -N .. N-1 steps of uRipple / N, each
      // weighted by a raised cosine of (s / uRipple - uPhase); the weights sum to N whatever the phase.
      float step = uRipple / float(LIC_STEPS);
      float sum = 0.0;
      vec2 start = tangentAt(pixel);
      vec2 q = pixel;
      vec2 d = start;
      for (int j = 0; j < LIC_STEPS; j++) {
        float at = float(j) * step;
        sum += noiseAt(q, uNoiseCell, 0) * (0.5 + 0.5 * cos(2.0 * PI * (at / uRipple - uPhase)));
        q += d * step;
        vec2 next = tangentAt(q);
        d = dot(next, d) < 0.0 ? -next : next;
      }
      q = pixel;
      d = -start;
      for (int j = 1; j <= LIC_STEPS; j++) {
        q += d * step;
        vec2 next = tangentAt(q);
        d = dot(next, d) < 0.0 ? -next : next;
        float at = -float(j) * step;
        sum += noiseAt(q, uNoiseCell, 0) * (0.5 + 0.5 * cos(2.0 * PI * (at / uRipple - uPhase)));
      }
      float lic = sum / float(LIC_STEPS);
      float pulse = clamp(0.5 + 2.5 * (lic - 0.5), 0.0, 1.0);
      float bright = line * (0.3 + 0.7 * pulse);
      float h = uHue + 0.45 * noiseAt(pixel, 6.0 * uNoiseCell, 1) + 0.2 * pixel.x / uSize.y;
      return vec4(bright * paletteAt(h, VEIN_LIGHT), line);
    }
  return vec4(0.0);
}


void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  if (uMode == 1) {
    outColour = veinLayer(gl_FragCoord.xy, here);
    return;
  }
  vec3 texel = texelFetch(uImage, here, 0).rgb;
  if (uVeins <= 0.0 && uEyes <= 0.0 && uSharpen <= 0.0 && uMesh <= 0.0) {
    outColour = vec4(texel, 1.0);
    return;
  }
  vec2 pixel = gl_FragCoord.xy;
  vec3 s = texel;
  if (uSharpen > 0.0) s = clamp(texel + uSharpen * SHARP * (texel - texelFetch(uFine, here, 0).rgb), 0.0, 1.0);
  vec3 lin = srgbToLinear(s);

  if (uVeins > 0.0) {
    vec4 layer = texelFetch(uLayer, here, 0);
    lin = lin * (1.0 - 0.35 * uVeins * layer.a) + uVeins * layer.rgb;
  }

  if (uMesh > 0.0) {
    vec4 m = meshAt(here);
    lin = mix(lin, lin * 0.6 + m.rgb, uMesh * m.a);
  }

  if (uEyes > 0.0) {
    // Each eye is made of the scene under it: the gap's dark core made darker is the pupil, the scene's own texture in a
    // ring, raised and pushed toward the palette by at most PALETTE, is the iris, the gap's rim lightened and tinted is the
    // lids, and the scene inside them lightened is the white. Its size, tilt and length are the gap's own (UPDATE).
    vec3 scene = lin;
    for (int i = 0; i < MAX_EYES; i++) {
      if (i >= uCount) break;
      vec4 st = texelFetch(uState, ivec2(2 * i, 0), 0);
      if (st.w < 0.0 || st.z <= 0.0) continue;
      vec4 shape = texelFetch(uState, ivec2(2 * i + 1, 0), 0);
      float g = smoothstep(0.0, 1.0, st.z);
      float a = 0.5 * shape.x * sqrt(shape.z) * (0.55 + 0.45 * g);
      vec2 off = pixel - st.xy;
      if (dot(off, off) > 1.8 * a * a) continue;
      float c = cos(shape.y);
      float sn = sin(shape.y);
      vec2 q = vec2(c * off.x + sn * off.y, -sn * off.x + c * off.y) / a;
      // The almond: inside two circles through (-1, 0) and (1, 0), reaching beta above and below the middle.
      float beta = clamp(1.0 / shape.z, 0.32, 0.74);
      float r = (1.0 + beta * beta) / (2.0 * beta);
      float sdf = max(length(q - vec2(0.0, beta - r)), length(q - vec2(0.0, r - beta))) - r;
      float px = 1.0 / a;
      float inside = 1.0 - smoothstep(-px, px, sdf);
      float lid = 0.09 + px;
      float rim = exp(-(sdf * sdf) / (lid * lid));
      float crease = exp(-((sdf - 2.2 * lid) * (sdf - 2.2 * lid)) / (lid * lid));
      vec2 gaze = (vec2(hash01(i, 0, 4), hash01(i, 0, 5)) - 0.5) * vec2(0.35, 0.1) * beta;
      float ri = 0.92 * beta;
      vec2 fromIris = q - gaze;
      float rq = length(fromIris);
      float iris = (1.0 - smoothstep(ri - px, ri + px, rq)) * inside;
      float pupil = (1.0 - smoothstep(0.42 * ri - px, 0.42 * ri + px, rq)) * inside;
      float hue = uHue + hash01(i, 0, 6);
      float alpha = uEyes * g;
      float y = dot(scene, LUMINANCE);
      // The white: the scene inside the lids, lightened and a little greyed.
      vec3 white = mix(scene * 2.2 + 0.015, vec3(y * 2.2 + 0.015), 0.35);
      // The iris: the scene's texture raised, with streaks of its own light, pushed toward the palette.
      float streaks = 0.8 + 0.2 * cos(14.0 * atan(fromIris.y, fromIris.x));
      vec3 raised = scene * 2.4 * streaks + 0.01;
      vec3 irisColour = mix(raised, paletteAt(hue + 0.1 * rq / ri, dot(raised, LUMINANCE)), PALETTE);
      vec3 eye = mix(white, irisColour, iris / max(inside, 1e-6));
      eye = mix(eye, scene * 0.06, pupil / max(inside, 1e-6));
      eye *= 1.0 - 0.4 * smoothstep(-0.35, 0.0, sdf);
      lin = mix(lin, eye, alpha * inside);
      // The lids: the gap's rim lightened and tinted, and a darker crease outside it.
      vec3 lit = scene * 2.0 + 0.01;
      vec3 lidColour = mix(lit, paletteAt(hue + 0.5, dot(lit, LUMINANCE)), PALETTE);
      lin = mix(lin, lidColour, alpha * rim);
      lin *= 1.0 - 0.45 * alpha * crease * (1.0 - inside);
    }
  }
  outColour = vec4(clamp(linearToSrgb(intoGamut(lin)), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'transformations',
  prototype,
  index: 'https://effectindex.com/effects/transformations', // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Transformations',
  summary:
    'The scene\'s surfaces redrawn into crawling coloured veins along its own edges, a fine mesh of cells like scales over its textured surfaces, and eyes that grow in its dark gaps and stay where they formed, with its edges sharpened, in a turning palette. Every figure is guessed.',
  flicker: false,
  built_to:
    'the DMT state of reference video 1: edges that sharpen and take coloured lines, shaded gaps that round into eyes 0.03 to 0.14 of the height across, growing from about 10 to about 40, and veins 0.006 to 0.018 of the height wide that follow the footage\'s edges and crawl; and the come-up of the Symmetric Vision DMT replication: a fine mesh like scales over the bark with thin pink, green and cyan lines, the scene sharp under it',
  params: [
    { name: 'veins', low: 0, high: 1, default: 0, does: 'How strongly the scene\'s edges are drawn as glowing coloured veins.', strength: true },
    { name: 'eyes', low: 0, high: 1, default: 0, does: 'How strongly eyes are drawn in the scene\'s dark gaps.', strength: true },
    { name: 'sharpen', low: 0, high: 1, default: 0, does: 'How much the scene under them is sharpened.', strength: true },
    { name: 'mesh', low: 0, high: 1, default: 0, does: 'How strongly a fine mesh of closed cells like scales is drawn over the scene\'s textured surfaces; the higher, the smoother the surfaces it reaches.', strength: true },
    { name: 'cell', low: 0.008, high: 0.05, default: 0.025, does: 'The size of the mesh\'s cells, in parts of the height across.' },
    { name: 'width', low: 0.006, high: 0.018, default: 0.01, does: 'The veins\' width, in parts of the height.' },
    { name: 'crawl', low: 0, high: 0.2, default: 0.03, does: 'How fast the veins\' light crawls along them, in parts of the height a second.', steady: true },
    { name: 'size', low: 0.03, high: 0.14, default: 0.07, does: 'The size of the dark gaps that become eyes, and of the eyes, in parts of the height across.' },
    { name: 'count', low: 1, high: 40, default: 24, does: 'The most eyes there can be (a whole number).', steady: true },
    { name: 'grow', low: 0.5, high: 20, default: 4, does: 'The seconds an eye takes to grow; eyes start at times spread over twice this.', steady: true },
    { name: 'hue', low: -1, high: 1, default: 0.1, does: 'How many turns a second the palette makes round the hue circle.', steady: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const across = gpu.program('transformations/across', BLUR_PAIRS);
    const copy = gpu.program('transformations/copy', COPY);
    const resize = gpu.program('transformations/resize', RESIZE);
    const toSmall = gpu.program('transformations/to-small', TO_SMALL);
    const tensor = gpu.program('transformations/tensor', TENSOR);
    const update = gpu.program('transformations/update', UPDATE);
    const draw = gpu.program('transformations/draw', DRAW);
    const keep = gpu.program('transformations/keep', KEEP);
    const bands = gpu.program('transformations/bands', BANDS);
    const squares = gpu.program('transformations/squares', SQUARES);
    let state = null; // [current, spare], cells by 1
    let layers = null; // the veins' layer kept between frames: [current, spare], the frame's size
    let lastLayer = null; // the seconds of the last frame the layer took in
    let cellCount = 0;
    let last = null; // the seconds of the last frame taken in

    const blur2 = (source, sigma, temp, target) => {
      // A wide blur has nothing fine left in it, so it is done on a smaller copy and brought back.
      const coarse = coarseOf(sigma);
      if (coarse.times > 1) {
        const held = [];
        const take = (w, h) => { const t = gpu.acquire(w, h, 'rgba16f'); held.push(t); return t; };
        let from = source;
        for (let times = 1; times < coarse.times; times *= 2) {
          const half = take(Math.ceil(from.width / 2), Math.ceil(from.height / 2));
          gpu.pass({ program: resize, inputs: { uImage: from }, uniforms: { uTimes: 2 }, target: half });
          from = half;
        }
        const blurred = take(from.width, from.height);
        blur2(from, coarse.sigma, take(from.width, from.height), blurred);
        gpu.pass({ program: resize, inputs: { uImage: blurred }, uniforms: { uTimes: 1 / coarse.times }, target });
        held.forEach((t) => gpu.release(t));
        return;
      }
      const k = kernelOf(Math.max(sigma, 0.3));
      const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
      gpu.pass({ program: across, inputs: { uImage: source }, uniforms: { ...shared, uStep: [1, 0] }, target: temp });
      gpu.pass({ program: across, inputs: { uImage: temp }, uniforms: { ...shared, uStep: [0, 1] }, target });
    };
    const forgetLayer = () => {
      if (layers) layers.forEach((t) => gpu.release(t));
      layers = null;
      lastLayer = null;
    };
    const forget = () => {
      if (state) state.forEach((t) => gpu.release(t));
      state = null;
      cellCount = 0;
      last = null;
    };

    return {
      apply({ input, output, values, info, width, height }) {
        const veinsOn = values.veins > 0 || values.sharpen > 0 || values.mesh > 0;
        const eyesOn = values.eyes > 0;
        const held = [];
        const take = (w, h, format = 'rgba16f') => { const t = gpu.acquire(w, h, format); held.push(t); return t; };
        // The input to blur, copied once for the five blurs of it.
        let whole = null;
        const copied = () => {
          if (!whole) gpu.pass({ program: copy, inputs: { uImage: input }, target: whole = take(width, height) });
          return whole;
        };
        let fine = input;
        let tensorWide = input;
        // Sharpening takes off the blur at EDGE_SIGMA of the height, as small as it is. The veins are found on a blur of
        // at least VEIN_FLOOR pixels: on a small frame an edge found at the scale of a pixel moves in and out of the
        // line's threshold as the scene slides, and swings the line's light.
        const sigmaE = Math.max(0.3, EDGE_SIGMA * height);
        const sigmaG = Math.max(VEIN_FLOOR, EDGE_SIGMA * height);
        const sigmaW = Math.max(VEIN_FLOOR, (values.width * height) / 2.35);
        if (veinsOn) {
          const temp = take(width, height);
          fine = take(width, height);
          blur2(copied(), sigmaE, temp, fine);
          let edges = fine;
          if (sigmaG > sigmaE) {
            edges = take(width, height);
            blur2(copied(), sigmaG, temp, edges);
          }
          const raw = take(width, height);
          gpu.pass({ program: tensor, inputs: { uImage: edges }, uniforms: { uScale: sigmaG * Math.sqrt(2 * Math.PI) }, target: raw });
          tensorWide = take(width, height);
          blur2(raw, sigmaW, temp, tensorWide);
        }

        const { cols, rows, cells } = cellsOf(values.count, width, height);
        let far = input;
        const smallStep = Math.max(1, Math.round(height / SMALL_ROWS));
        if (!eyesOn) {
          forget();
        } else {
          const sw = Math.ceil(width / smallStep);
          const sh = Math.ceil(height / smallStep);
          const small = take(sw, sh);
          const temp = take(sw, sh);
          gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: smallStep }, target: small });
          // Three scales of gap, about half, once and twice `size`, held to 0.03 to 0.14 of the height; an eye takes the
          // scale its gap is darkest at.
          const scales = scalesOf(values.size).map((f) => f * height);
          const blobs = {};
          scales.forEach((across, k) => {
            blobs[`uNear${k}`] = take(sw, sh);
            blobs[`uFar${k}`] = take(sw, sh);
            blur2(small, (0.3 * across) / smallStep, temp, blobs[`uNear${k}`]);
            blur2(small, (0.75 * across) / smallStep, temp, blobs[`uFar${k}`]);
          });
          far = blobs.uFar1;
          const still = info?.repeat === undefined;
          const repeat = info?.repeat === true;
          const seconds = info?.seconds ?? 0;
          if (state && cells !== cellCount) forget();
          if (!repeat || !state) {
            const fresh = still || !state || last === null || !(seconds > last) || seconds - last > 1;
            if (!state) {
              state = [gpu.acquire(2 * cells, 1, 'rgba32f'), gpu.acquire(2 * cells, 1, 'rgba32f')];
              cellCount = cells;
            }
            gpu.pass({
              program: update,
              inputs: { uState: state[0], ...blobs },
              uniforms: {
                uScales: scales,
                uCells: [cols, rows],
                uSize: [width, height],
                uSmallStep: smallStep,
                uDt: fresh ? 0 : seconds - last,
                uGrow: Math.max(values.grow, 0.5),
                uFresh: fresh ? 1 : 0,
                uStill: still ? 1 : 0,
                uSeed: seed | 0,
              },
              target: state[1],
            });
            state.reverse();
            last = seconds;
          }
        }

        // The mesh's band-passes, from the scene blurred over an eighth, a quarter and a half of a cell.
        let banded = input;
        let energy = input;
        const cellPx = Math.max(4, values.cell * height);
        if (values.mesh > 0) {
          const temp = take(width, height);
          const [a, b, c] = [take(width, height), take(width, height), take(width, height)];
          blur2(copied(), cellPx / 8, temp, a);
          blur2(copied(), cellPx / 4, temp, b);
          blur2(copied(), cellPx / 2, temp, c);
          const smallStep = Math.max(1, Math.round(height / SMALL_ROWS));
          const sw = Math.ceil(width / smallStep);
          const sh = Math.ceil(height / smallStep);
          const small = take(sw, sh);
          const smallTemp = take(sw, sh);
          const broad = take(sw, sh);
          gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: smallStep }, target: small });
          blur2(small, (BROAD * height) / smallStep, smallTemp, broad);
          banded = take(width, height, 'rgba32f');
          gpu.pass({ program: bands, inputs: { uA: a, uB: b, uC: c, uBroad: broad }, uniforms: { uSmallStep: smallStep }, target: banded });
          gpu.pass({ program: squares, inputs: { uImage: banded }, target: a });
          energy = take(width, height);
          blur2(a, cellPx / 2, temp, energy);
        }
        const speed = speeds(values);
        const seconds = info?.seconds ?? 0;
        const uniforms = {
          uMesh: values.mesh,
          uBandSigma: [cellPx / 8, cellPx / 4],
          uWidthPx: values.width * height,
          uSize: [width, height],
          uCount: state ? cellCount : 0,
          uVeins: values.veins,
          uEyes: state ? values.eyes : 0,
          uSharpen: values.sharpen,
          uLineScale: Math.sqrt((Math.SQRT2 * sigmaW) / sigmaG),
          uRipple: RIPPLE * height,
          uPhase: fract((speed.crawl * seconds) / RIPPLE),
          uNoiseCell: Math.max(1.5, 0.5 * RIPPLE * height),
          uHue: fract(speed.hue * seconds),
          uEyeSize: values.size * height,
          uSmallStep: smallStep,
          uSeed: seed | 0,
        };
        // The veins' layer: drawn new on a frame taken in and mixed into what is kept; a redraw draws what is kept.
        if (values.veins > 0) {
          const still = info?.repeat === undefined;
          const repeat = info?.repeat === true;
          if (!repeat || !layers) {
            const now = take(width, height, 'rgba32f');
            gpu.pass({ program: draw, inputs: { uTensor: tensorWide }, uniforms: { ...uniforms, uMode: 1 }, target: now });
            const fresh = still || !layers || lastLayer === null || !(seconds > lastLayer) || seconds - lastLayer > 1;
            if (!layers) layers = [gpu.acquire(width, height, 'rgba32f'), gpu.acquire(width, height, 'rgba32f')];
            const mix = fresh ? 1 : 1 - Math.exp(-(seconds - lastLayer) / SMOOTH);
            gpu.pass({ program: keep, inputs: { uPrev: fresh ? now : layers[0], uNow: now }, uniforms: { uMix: mix }, target: layers[1] });
            layers.reverse();
            lastLayer = seconds;
          }
        } else {
          forgetLayer();
        }
        gpu.pass({
          program: draw,
          inputs: { uImage: input, uFine: fine, uTensor: tensorWide, uBands: banded, uEnergy: energy, uLayer: layers ? layers[0] : input, uState: state ? state[0] : input, uFar: far },
          uniforms: { ...uniforms, uMode: 0 },
          target: output,
        });
        held.forEach((t) => gpu.release(t));
      },
      /** How much of the veins' line shows at each pixel (the kept layer's fourth channel), read back: for the tests. */
      veinLines() {
        if (!layers) return null;
        const texels = gpu.readFloats(layers[0]);
        const lines = new Float32Array(texels.length / 4);
        for (let k = 0; k < lines.length; k++) lines[k] = texels[4 * k + 3];
        return { width: layers[0].width, height: layers[0].height, lines };
      },
      /** The eyes alive (grown above 0) now, read back from the memory: for the tests. */
      eyesAlive() {
        if (!state) return 0;
        const texels = gpu.readFloats(state[0]);
        let alive = 0;
        for (let i = 0; i < cellCount; i++) if (texels[8 * i + 3] >= 0 && texels[8 * i + 2] > 0) alive += 1;
        return alive;
      },
      dispose() {
        forgetLayer();
        forget();
      },
    };
  },
};
