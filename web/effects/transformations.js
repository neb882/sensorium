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
import { blurPass, kernelOf } from './visual-acuity-suppression.js';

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
/** The rows of the small picture the blobs are found on. */
export const SMALL_ROWS = 180;

/** The lattice of cells for `count` eyes on a frame of width by height: as near square as fits, never more than `count`. */
export function cellsOf(count, width, height) {
  const n = Math.max(1, Math.min(MAX_EYES, Math.round(count)));
  const rows = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * height) / width))));
  const cols = Math.max(1, Math.floor(n / rows));
  return { cols, rows, cells: cols * rows };
}

/** The speeds the shader draws with: the crawl (parts of the height a second) and the hue (turns a second), as asked. */
export function speeds(values) {
  return { crawl: values.crawl, hue: values.hue, swings: Math.abs(values.crawl) / RIPPLE };
}

const fract = (x) => x - Math.floor(x);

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

// The eyes' memory, one texel a cell: (x, y, grown, waited), waited -1 for a cell with no eye.
const UPDATE = `
uniform sampler2D uState;
uniform sampler2D uNear;
uniform sampler2D uFar;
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
const float BIRTH = 0.22;
const float HOLD = 0.12;
const float MARGIN = 0.15;
const int SEARCH = 20;
const float FADE = ${FADE.toFixed(1)};
float hash01(int i, int k) { return float(grainHash(i, 0, 37, uSeed, k)) / 4294967296.0; }
float smallAt(sampler2D t, vec2 pixel) {
  vec2 p = pixel / uSmallStep - 0.5;
  ivec2 size = textureSize(t, 0);
  ivec2 a = ivec2(floor(p));
  vec2 f = p - floor(p);
  float c00 = texelFetch(t, clamp(a, ivec2(0), size - 1), 0).r;
  float c10 = texelFetch(t, clamp(a + ivec2(1, 0), ivec2(0), size - 1), 0).r;
  float c01 = texelFetch(t, clamp(a + ivec2(0, 1), ivec2(0), size - 1), 0).r;
  float c11 = texelFetch(t, clamp(a + ivec2(1, 1), ivec2(0), size - 1), 0).r;
  return mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y);
}
// How much darker a blob is than what is round it: (surround - blob) / (surround + 0.02), in linear light.
float darkAt(vec2 pixel) {
  float n = smallAt(uNear, pixel);
  float f = smallAt(uFar, pixel);
  return (f - n) / (f + 0.02);
}
void main() {
  int i = int(gl_FragCoord.x);
  vec4 prev = uFresh == 1 ? vec4(0.0, 0.0, 0.0, -1.0) : texelFetch(uState, ivec2(i, 0), 0);
  float delay = 2.0 * uGrow * hash01(i, 1);
  if (prev.w >= 0.0) {
    if (darkAt(prev.xy) > HOLD) {
      prev.w += uDt;
      if (prev.w >= delay) prev.z = min(1.0, prev.z + uDt / uGrow);
      outColour = prev;
      return;
    }
    prev.z = max(0.0, prev.z - uDt / FADE);
    if (prev.z > 0.0) {
      outColour = prev;
      return;
    }
  }
  ivec2 cell = ivec2(i % uCells.x, i / uCells.x);
  vec2 cellSize = uSize / vec2(uCells);
  vec2 lo = (vec2(cell) + MARGIN) * cellSize;
  vec2 hi = (vec2(cell) + 1.0 - MARGIN) * cellSize;
  float best = -1.0;
  vec2 at = lo;
  for (int y = 0; y < SEARCH; y++) {
    for (int x = 0; x < SEARCH; x++) {
      vec2 p = mix(lo, hi, (vec2(x, y) + 0.5) / float(SEARCH));
      float d = darkAt(p);
      if (d > best) { best = d; at = p; }
    }
  }
  if (best > BIRTH) {
    outColour = uStill == 1 ? vec4(at, 1.0, delay) : vec4(at, 0.0, 0.0);
  } else {
    outColour = vec4(0.0, 0.0, 0.0, -1.0);
  }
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

const DRAW = `
uniform sampler2D uImage;
uniform sampler2D uFine;
uniform sampler2D uTensor;
uniform sampler2D uLayer;
uniform sampler2D uCoarse;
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
const float PI = 3.14159265358979;
const int LIC_STEPS = 8;
const int MAX_EYES = ${MAX_EYES};
const float SHARP = 1.5;
const float VEIN_LIGHT = 0.6;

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

// The mesh's light at a pixel: (colour, how much of it shows). Voronoi cells of uCell pixels, their points hashed, read at
// the pixel moved by the scene's coarse light so that the cells bend with the surface; the edge is where the nearest two
// points are nearly as near.
vec4 meshAt(vec2 pixel, ivec2 here) {
  vec3 t = texelFetch(uTensor, here, 0).rgb;
  float grain = sqrt(max(t.r + t.g, 0.0)) * uLineScale;
  float reach = mix(0.09, 0.012, uMesh);
  float on = smoothstep(reach, 1.8 * reach + 0.01, grain);
  if (on <= 0.001) return vec4(0.0);
  float light = dot(texelFetch(uCoarse, here, 0).rgb, LUMINANCE);
  vec2 p = pixel / uCell + vec2(1.4 * light, 0.9 * light);
  vec2 cell = floor(p);
  float f1 = 9.0;
  float f2 = 9.0;
  vec2 nearest = cell;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 c = cell + vec2(x, y);
      ivec2 ic = ivec2(c);
      vec2 point = c + 0.15 + 0.7 * vec2(hash01(ic.x, ic.y, 7), hash01(ic.x, ic.y, 8));
      float d = length(p - point);
      if (d < f1) { f2 = f1; f1 = d; nearest = c; }
      else if (d < f2) { f2 = d; }
    }
  }
  float width = (0.7 + 0.04 * uCell) / uCell;
  float edge = 1.0 - smoothstep(0.0, width, f2 - f1);
  ivec2 n = ivec2(nearest);
  float pick = floor(3.0 * hash01(n.x, n.y, 9));
  // Pink, green and cyan, turning together with the palette.
  float h = uHue + 0.92 + pick / 3.0 + 0.08 * hash01(n.x, n.y, 10);
  return vec4(paletteAt(h, 0.55), edge * on);
}

vec4 veinLayer(vec2 pixel, ivec2 here) {
    vec3 t = texelFetch(uTensor, here, 0).rgb;
    float contrast = sqrt(max(t.r + t.g, 0.0)) * uLineScale;
    float line = smoothstep(0.1, 0.3, contrast);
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
    vec4 m = meshAt(pixel, here);
    lin = mix(lin, lin * 0.6 + m.rgb, uMesh * m.a);
  }

  if (uEyes > 0.0) {
    for (int i = 0; i < MAX_EYES; i++) {
      if (i >= uCount) break;
      vec4 st = texelFetch(uState, ivec2(i, 0), 0);
      if (st.w < 0.0 || st.z <= 0.0) continue;
      float g = smoothstep(0.0, 1.0, st.z);
      float a = 0.5 * uEyeSize * (0.8 + 0.4 * hash01(i, 0, 2)) * (0.55 + 0.45 * g);
      vec2 off = pixel - st.xy;
      if (dot(off, off) > 1.6 * a * a) continue;
      float turn = (hash01(i, 0, 3) - 0.5) * 0.7;
      float c = cos(turn);
      float sn = sin(turn);
      vec2 q = vec2(c * off.x + sn * off.y, -sn * off.x + c * off.y) / a;
      // The almond: inside two circles through (-1, 0) and (1, 0), reaching beta above and below the middle.
      const float BETA = 0.48;
      float r = (1.0 + BETA * BETA) / (2.0 * BETA);
      float sdf = max(length(q - vec2(0.0, BETA - r)), length(q - vec2(0.0, r - BETA))) - r;
      float px = 1.0 / a;
      float inside = 1.0 - smoothstep(-px, px, sdf);
      float lw = 0.06 + px;
      float outline = exp(-(sdf * sdf) / (lw * lw));
      vec2 gaze = (vec2(hash01(i, 0, 4), hash01(i, 0, 5)) - 0.5) * vec2(0.4, 0.12);
      float ri = 0.86 * BETA;
      vec2 fromIris = q - gaze;
      float rq = length(fromIris);
      float iris = 1.0 - smoothstep(ri - px, ri + px, rq);
      float pupil = 1.0 - smoothstep(0.42 * ri - px, 0.42 * ri + px, rq);
      float hue = uHue + hash01(i, 0, 6);
      float white = clamp(0.12 + 1.8 * farAt(st.xy), 0.12, 0.7);
      vec3 eye = vec3(white) * vec3(1.03, 1.0, 0.92);
      float streaks = 0.72 + 0.28 * cos(16.0 * atan(fromIris.y, fromIris.x));
      float rim = smoothstep(0.55 * ri, ri, rq);
      eye = mix(eye, paletteAt(hue + 0.15 * rim, 0.24 * streaks * (1.0 - 0.6 * rim)), iris);
      eye = mix(eye, vec3(0.004), pupil);
      eye *= 1.0 - 0.45 * smoothstep(-0.3, 0.0, sdf);
      float alpha = uEyes * g;
      lin = mix(lin, eye, alpha * inside);
      lin += alpha * outline * paletteAt(hue + 0.5, 0.3);
    }
  }
  outColour = vec4(clamp(linearToSrgb(intoGamut(lin)), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'transformations',
  prototype,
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
    { name: 'cell', low: 0.008, high: 0.05, default: 0.018, does: 'The size of the mesh\'s cells, in parts of the height across.' },
    { name: 'width', low: 0.006, high: 0.018, default: 0.01, does: 'The veins\' width, in parts of the height.' },
    { name: 'crawl', low: 0, high: 0.2, default: 0.03, does: 'How fast the veins\' light crawls along them, in parts of the height a second.', steady: true },
    { name: 'size', low: 0.03, high: 0.14, default: 0.07, does: 'The size of the dark gaps that become eyes, and of the eyes, in parts of the height across.' },
    { name: 'count', low: 1, high: 40, default: 24, does: 'The most eyes there can be (a whole number).', steady: true },
    { name: 'grow', low: 0.5, high: 20, default: 4, does: 'The seconds an eye takes to grow; eyes start at times spread over twice this.', steady: true },
    { name: 'hue', low: -1, high: 1, default: 0.1, does: 'How many turns a second the palette makes round the hue circle.', steady: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const across = gpu.program('transformations/across', blurPass(false));
    const toSmall = gpu.program('transformations/to-small', TO_SMALL);
    const tensor = gpu.program('transformations/tensor', TENSOR);
    const update = gpu.program('transformations/update', UPDATE);
    const draw = gpu.program('transformations/draw', DRAW);
    const keep = gpu.program('transformations/keep', KEEP);
    let state = null; // [current, spare], cells by 1
    let layers = null; // the veins' layer kept between frames: [current, spare], the frame's size
    let lastLayer = null; // the seconds of the last frame the layer took in
    let cellCount = 0;
    let last = null; // the seconds of the last frame taken in

    const blur2 = (source, sigma, temp, target) => {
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
        const take = (w, h) => { const t = gpu.acquire(w, h, 'rgba32f'); held.push(t); return t; };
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
          blur2(input, sigmaE, temp, fine);
          let edges = fine;
          if (sigmaG > sigmaE) {
            edges = take(width, height);
            blur2(input, sigmaG, temp, edges);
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
          const near = take(sw, sh);
          far = take(sw, sh);
          gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: smallStep }, target: small });
          const across0 = (values.size * height) / smallStep;
          blur2(small, 0.3 * across0, temp, near);
          blur2(small, 0.75 * across0, temp, far);
          const still = info?.repeat === undefined;
          const repeat = info?.repeat === true;
          const seconds = info?.seconds ?? 0;
          if (state && cells !== cellCount) forget();
          if (!repeat || !state) {
            const fresh = still || !state || last === null || !(seconds > last) || seconds - last > 1;
            if (!state) {
              state = [gpu.acquire(cells, 1, 'rgba32f'), gpu.acquire(cells, 1, 'rgba32f')];
              cellCount = cells;
            }
            gpu.pass({
              program: update,
              inputs: { uState: state[0], uNear: near, uFar: far },
              uniforms: {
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

        let coarse = input;
        if (values.mesh > 0) {
          const temp = take(width, height);
          coarse = take(width, height);
          blur2(input, Math.max(1, values.cell * height), temp, coarse);
        }
        const speed = speeds(values);
        const seconds = info?.seconds ?? 0;
        const uniforms = {
          uMesh: values.mesh,
          uCell: Math.max(2, values.cell * height),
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
            const now = take(width, height);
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
          inputs: { uImage: input, uFine: fine, uTensor: tensorWide, uCoarse: coarse, uLayer: layers ? layers[0] : input, uState: state ? state[0] : input, uFar: far },
          uniforms: { ...uniforms, uMode: 0 },
          target: output,
        });
        held.forEach((t) => gpu.release(t));
      },
      /** The eyes alive (grown above 0) now, read back from the memory: for the tests. */
      eyesAlive() {
        if (!state) return 0;
        const texels = gpu.readFloats(state[0]);
        let alive = 0;
        for (let i = 0; i < cellCount; i++) if (texels[4 * i + 3] >= 0 && texels[4 * i + 2] > 0) alive += 1;
        return alive;
      },
      dispose() {
        forgetLayer();
        forget();
      },
    };
  },
};
