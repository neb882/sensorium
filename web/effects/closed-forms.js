// Closed forms (FX-85), a page prototype (HK-02): the filled, many-coloured patterns seen behind closed eyes, drawn flat over
// whatever the effect is given. It is built to the Effect Index's `geometry` entry and to a second model's descriptions of
// eyes-closed clips (docs/REFERENCES.md, "Behind closed eyes": mottled clouds, then mirrored webs, then crisp kaleidoscopes
// that fill the view). Every figure here is guessed.
//
// How it is drawn. A `scene` is one arrangement with its own folds, middle, motif and five colours, all from the seed
// (`sceneOf`). A scene lasts STAY seconds, and over the last GROW of them the next grows over it from its own middle, along
// the lumps of a slow noise (`turnAt`). One program draws a scene in one of two looks, `soft` (round 1) or `crisp` (round 0),
// over what is there already, so a frame is one pass, two while one scene grows out of another, and twice as many where
// `round` is between its ends. The share of each look in each pixel is worked out in the shader from the same mask.
//
// In a scene each pixel's place is bent into the arrangement's own plane q (`mapOf`), in which the patterns repeat along x once
// a cell and along y with every other row half a cell across. For the round arrangements q is the log of the distance from the
// middle and the angle round it, so a cell keeps its shape as it grows outward. Three layers are drawn in that plane, each at
// its own speed: a fine one far behind, the forms (petals with eyes, honeycombs, vines; or feathers, stars, plaits), and large
// ones in front. Under them all are clouds of the scene's colours, so that no ground is black.
//
// `amount` never moves anything: it lets in the clouds, then the forms where the slow noise is low, then all of them, then the
// fine detail, the shadows and the front layer, which is the fastest. All clocks are worked out in script in 64-bit and handed
// over wrapped to a whole number of rows.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';

export const prototype = true;

export const ARRANGEMENTS = ['mandala', 'tiles', 'arches', 'vortex', 'fan', 'weave'];
export const STAY = 15; // seconds from one scene's first being whole to the next one's
export const GROW = 7; // the seconds at the end of a stay over which the next scene grows over it

const TAU = 2 * Math.PI;

/** A share from 0 up to 1 from a seed and two whole numbers. */
function share(seed, a, b) {
  let h = (Math.imul(seed ^ 0x5bd1e995, 0x9E3779B1) ^ Math.imul(a + 1, 0x85EBCA77) ^ Math.imul(b + 1, 0xC2B2AE3D)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7FEB352D) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846CA68B) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The number in ARRANGEMENTS of a seed's scene `n` (0 is the first). Two scenes that follow one another are never of one arrangement. */
export function arrangementOf(seed, n = 0) {
  const count = ARRANGEMENTS.length;
  const first = Math.floor(share(seed, 0, 0) * count);
  // A walk by 1 or by count - 1 reaches them all; the sign is the seed's.
  const step = share(seed, 0, 1) < 0.5 ? 1 : count - 1;
  return (first + step * n) % count;
}

/** Where a clip is at `seconds`: the scene that is there, and how far the next has grown over it, 0 to 1. */
export function turnAt(seconds) {
  const t = Math.max(seconds, 0);
  const n = Math.floor(t / STAY);
  const x = Math.min(Math.max((t - n * STAY - (STAY - GROW)) / GROW, 0), 1);
  return { n, grown: x };
}

// Five colours a palette, sRGB. Soft: earths and jewels. Crisp: electric, and short of the pure green, pink and violet of a
// screen, which the owner found a little too neon.
const SOFT = [
  ['8f1530', 'dc8a22', '23743f', '6a2580', '1f7d8c'],
  ['2148ad', '14927f', 'c8642e', '96205a', '8050c4'],
  ['10834f', '94a030', 'bd4a1e', '3338ab', 'd9677f'],
  ['7434ae', 'd8661c', '11697f', 'b01a35', '459f5c'],
  ['1c936a', '91511f', '5430ad', 'e2704e', '2fb0ae'],
  ['a83a14', '1f5f9c', 'd9a62c', '71205f', '4f9a48'],
];
const CRISP = [
  ['60d94d', 'ec4fa9', '3058df', '12e2ff', 'ff7a12'],
  ['894ddd', 'a1de15', 'f34676', '1890ff', 'ffe220'],
  ['f24544', '10f7c4', '4948d5', 'ffbe14', 'd964e1'],
  ['00c8ff', 'f5509a', '74dc44', '6547d8', 'fff04a'],
  ['fe5b18', '1affe0', 'b355dd', '49db5c', '3564ea'],
  ['e65ac7', '00df71', 'ff9a18', '296ff3', 'badf00'],
];

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** A palette's colours in linear light, its hues turned by `turn` radians about the grey axis and its first colour moved along. */
function coloursOf(list, seed, n, most) {
  const names = list[Math.floor(share(seed, n, 11) * list.length)];
  const turn = (share(seed, n, 12) - 0.5) * 2 * most;
  const from = Math.floor(share(seed, n, 13) * 5);
  const c = Math.cos(turn), s = Math.sin(turn);
  const k = (1 - c) / 3, m = s / Math.sqrt(3);
  return names.map((_, i) => {
    const hex = names[(i + from) % 5];
    const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
    return [(c + k) * r + (k - m) * g + (k + m) * b, (k + m) * r + (c + k) * g + (k - m) * b, (k - m) * r + (k + m) * g + (c + k) * b]
      .map((v) => linear(Math.min(Math.max(v, 0), 1)));
  });
}

/** The figures of a seed's scene `n` in a look (`soft` or not): everything of it that does not move. */
export function sceneOf(seed, n, soft) {
  const kind = arrangementOf(seed, n);
  const name = ARRANGEMENTS[kind];
  const at = (k) => share(seed, n, 20 + k + (soft ? 40 : 0));
  const pick = (k, list) => list[Math.floor(at(k) * list.length)];
  const side = at(0) < 0.5 ? -1 : 1;
  // Folds come in fours in the soft look and in twos in the crisp one, and the wind in eights and fours: the front layer has
  // three quarters or half as many cells round, and they must meet where the circle closes.
  const scene = { kind, name, side, wind: 0, rows: 12, centre: [0, 0], turn: 0, motif: 0, spare: at(9) };
  if (name === 'mandala') {
    scene.centre = [side * (0.12 + 0.3 * at(1)), (at(2) - 0.5) * 0.4];
    scene.motif = soft ? pick(4, [0, 0, 1]) : pick(4, [0, 1, 0]);
    scene.folds = soft ? pick(3, scene.motif === 1 ? [12, 16] : [8, 12, 16]) : pick(3, [10, 12, 16, 18]);
  } else if (name === 'tiles') {
    scene.centre = [at(1) - 0.5, at(2) - 0.5];
    scene.folds = 12;
    scene.turn = at(3) * TAU;
    scene.motif = soft ? pick(4, [0, 1]) : pick(4, [0, 1]);
  } else if (name === 'arches') {
    scene.centre = [side * 0.2 * at(1), -0.02 - 0.14 * at(2)];
    scene.folds = soft ? pick(3, [9, 10, 11]) : pick(3, [11, 12, 14]);
    scene.motif = soft ? pick(4, [0, 1, 2]) : pick(4, [0, 1]);
  } else if (name === 'vortex') {
    scene.centre = [side * (0.05 + 0.25 * at(1)), (at(2) - 0.5) * 0.3];
    scene.folds = soft ? pick(3, [12, 16]) : pick(3, [10, 14]);
    scene.wind = side * (soft ? 8 : pick(5, [8, 12]));
    scene.rows = Math.abs(scene.wind);
    scene.motif = soft ? pick(4, [0, 1, 2]) : pick(4, [0, 2, 1]);
  } else if (name === 'fan') {
    scene.centre = [side * 0.35 * at(1), -0.56 - 0.12 * at(2)];
    scene.folds = soft ? pick(3, [16, 20, 24]) : pick(3, [20, 24, 28]);
    scene.motif = 0;
  } else {
    scene.centre = [at(1), at(2)];
    scene.folds = soft ? 3.8 + at(3) : 3.4 + 1.2 * at(3);
    scene.turn = (at(5) - 0.5) * 1.6;
    scene.motif = soft ? pick(4, [2, 1, 0]) : pick(4, [2, 1]);
  }
  scene.colours = coloursOf(soft ? SOFT : CRISP, seed, n, soft ? 0.15 : 0.35);
  return scene;
}

const wrap = (v, by) => v - Math.floor(v / by) * by;

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec2 uSize;
uniform float uShort;     // the frame's shorter side, in pixels
uniform float uAmount;
uniform float uSeconds;   // for the slow noises and swells alone
uniform int uSeed;
uniform bool uSoft;
uniform float uRound;
uniform bool uNext;       // this pass is the scene that grows
uniform float uGrown;     // how far it has
uniform vec2 uNextCentre; // where it grows from
uniform bool uGrowsFlat;  // it has no middle
uniform int uKind;
uniform float uFolds;
uniform float uWind;
uniform float uRows;      // the rows after which the colours come round
uniform vec2 uCentre;
uniform float uTurn;
uniform int uMotif;
uniform float uSpare;
uniform vec3 uFlow;       // each layer's way along its rows: the far, the forms, the front
uniform float uHue;       // the palette's slow turn, 0 to 1
uniform vec3 uP0;
uniform vec3 uP1;
uniform vec3 uP2;
uniform vec3 uP3;
uniform vec3 uP4;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
const float PI = 3.14159265358979;
const float TAU = 6.28318530717959;

// GLSL's pow is undefined for a number below 0, and some cards give not-a-number there.
float squared(float x) { return x * x; }

float corner(ivec2 c, int k) { return float(grainHash(c.x, c.y, 0, uSeed, k) >> 8u) / 16777216.0; }
float noise(vec2 p, int k) {
  vec2 f = floor(p);
  ivec2 i = ivec2(f);
  vec2 t = p - f;
  t = t * t * (3.0 - 2.0 * t);
  return mix(mix(corner(i, k), corner(i + ivec2(1, 0), k), t.x), mix(corner(i + ivec2(0, 1), k), corner(i + ivec2(1, 1), k), t.x), t.y);
}
mat2 turned(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// The palette, once round for x from 0 to 1. edge is where one colour starts to turn into the next.
vec3 palette(float x, float edge) {
  x = fract(x) * 5.0;
  float t = smoothstep(edge, 1.0 - edge, fract(x));
  if (x < 1.0) return mix(uP0, uP1, t);
  if (x < 2.0) return mix(uP1, uP2, t);
  if (x < 3.0) return mix(uP2, uP3, t);
  if (x < 4.0) return mix(uP3, uP4, t);
  return mix(uP4, uP0, t);
}

vec3 pal(float x) { return palette(x, uSoft ? 0.1 : 0.35); }

// How far a point of a six-sided cell, its sides 0.5 from its middle, is from the nearest of its corners, where three cells meet.
float toCorner(vec2 d) { vec2 e = abs(d); return min(length(e - vec2(0.0, 0.5773503)), length(e - vec2(0.5, 0.2886751))); }

// Where a pixel is in the arrangement's plane. s is how many cells one short side of the frame spans there; core is 1 in the
// middle, where the cells grow too small to draw; seam is how near a tile's edge is, 0 on it.
struct Map { vec2 q; float s; float core; float seam; vec2 d; float floor_; float deep; float corner; float side; };

// The soft look has no corner anywhere: what is six-sided in the crisp one is round in it (FX-106).
// The larger of two, with the crease between them rounded over ROUNDED.
const float ROUNDED = 0.22;
float softMost(float a, float b) { float h = max(ROUNDED - abs(a - b), 0.0) / ROUNDED; return max(a, b) + 0.25 * ROUNDED * h * h; }

Map mapOf(vec2 p) {
  Map m;
  m.core = 0.0;
  m.seam = 1.0;
  m.floor_ = 0.0;
  m.deep = 1.0;
  m.corner = 1.0;
  m.side = 1.0;
  float k = uFolds / TAU;
  if (uKind == 1) { // tiles, each a small mandala
    p = turned(uTurn) * p + uCentre;
    float size = 0.52;
    p /= size;
    vec2 g = vec2(1.0, 1.7320508);
    vec2 a = mod(p, g) - 0.5 * g;
    vec2 b = mod(p + 0.5 * g, g) - 0.5 * g;
    vec2 d = dot(a, a) < dot(b, b) ? a : b;
    vec2 e = abs(d);
    float hexed = max(e.x, dot(e, vec2(0.5, 0.8660254)));
    float r = max(mix(length(d), hexed, uSoft ? 0.0 : 0.6), 1e-4);
    // The soft look's walls swell where three meet, so that the opening between them is round.
    if (uSoft) hexed = softMost(softMost(e.x, dot(e, vec2(0.5, 0.8660254))), dot(e, vec2(-0.5, 0.8660254)));
    m.corner = toCorner(d);
    m.side = min(length(e - vec2(0.5, 0.0)), length(e - vec2(0.25, 0.4330127)));
    m.seam = 1.0 - 2.0 * hexed;
    m.q = vec2(atan(d.x, d.y) * k, log(r) * k);
    m.s = k / (r * size);
    m.core = 1.0 - smoothstep(0.045, 0.075, r);
    m.d = d / 0.075;
    return m;
  }
  if (uKind == 5) { // a weave with no middle
    p = turned(uTurn) * p;
    p += 0.07 * vec2(sin(3.1 * p.y + 0.23 * uSeconds), sin(2.7 * p.x - 0.19 * uSeconds));
    m.q = p * uFolds + uCentre;
    m.s = uFolds;
    m.d = vec2(9.0);
    return m;
  }
  vec2 d = p - uCentre;
  if (uKind == 2) { // arches, one inside another down a flat corridor
    const float FLOOR = 0.8;
    float x = abs(d.x);
    float power = uSoft ? 2.0 : 1.55;
    float r, along;
    if (d.y > 0.0) { r = pow(pow(x, power) + pow(d.y, power), 1.0 / power); along = atan(x, d.y); }
    else if (uSoft) { r = length(vec2(x, d.y / FLOOR)); along = 0.5 * PI + (FLOOR + 1.0) * atan(-d.y / FLOOR, x) / (0.5 * PI); }   // no floor: it closes round
    else if (-d.y < FLOOR * x) { r = x; along = 0.5 * PI - d.y / max(x, 1e-4); }
    else { r = -d.y / FLOOR; along = 0.5 * PI + FLOOR + 1.0 - x / max(r, 1e-4); }
    r = max(r, 1e-4);
    float cells = uFolds / (0.5 * PI + FLOOR + 1.0);
    m.q = vec2(along, log(r)) * cells;
    m.s = cells / r;
    m.core = 1.0 - smoothstep(0.03, 0.06, r);
    m.d = d / 0.06;
    m.floor_ = uSoft ? smoothstep(0.2, 0.95, -d.y / (FLOOR * r)) : smoothstep(-0.004, 0.004, -d.y - FLOOR * x);
    m.deep = smoothstep(-0.5, 0.5, r);
    return m;
  }
  float r = max(length(d), 1e-4);
  float a = atan(d.x, d.y) + uTurn;
  float l = log(r);
  float w = uWind / TAU;
  m.q = vec2(k * a + w * l, k * l - w * a);
  m.s = length(vec2(k, w)) / r;
  m.core = 1.0 - smoothstep(0.035, 0.07, r);
  m.d = turned(uTurn) * d / 0.07;
  m.deep = smoothstep(-0.25, 0.35, r);
  return m;
}

// A line of half width w at distance d, both in cells, e the cells one pixel spans.
float line(float d, float w, float e) { return smoothstep(w + e, w - e, abs(d)); }
// Stripes: 1 over half of each whole step of x, e being the steps a pixel spans. Fades to a half where they are too fine.
float stripe(float x, float e) {
  float t = abs(fract(x) - 0.5) * 2.0 - 0.5;
  return mix(clamp(0.5 + t / max(4.0 * e, 1e-3), 0.0, 1.0), 0.5, smoothstep(0.2, 0.5, e));
}

struct Petal { vec2 at; float edge; float row; float under; bool there; };

// The petal a point is on: rows of them, each row lying over the next one out. at.x is -1 to 1 across it, at.y 0 to 1 up it.
Petal petalOf(vec2 q, float tall, float blunt, float wide) {
  Petal o;
  o.under = 1.0;
  o.there = false;
  float j = floor(q.y);
  for (int k = 1; k >= 0; k--) {
    float row = j - float(k);
    float y = (q.y - row) / tall;
    float x = 2.0 * fract(q.x + 0.5 * mod(row, 2.0)) - 1.0;
    float edge = wide * pow(max(1.0 - pow(y, blunt), 0.0), 1.0 / blunt) * min(1.0, sqrt(max(y, 0.0) / 0.2)) - abs(x);
    if (y < 1.0 && edge > 0.0) { o.at = vec2(x, y); o.edge = edge; o.row = row; o.there = true; return o; }
    if (k == 1) o.under = 1.0 - 0.75 * exp(4.5 * min(edge, 0.0)) * smoothstep(1.0, 0.85, y);
  }
  return o;
}

// The honeycomb cell a point is in: d from its middle, and how far out that is, 0.5 at every side.
struct Cell { vec2 d; float hexed; float row; };
Cell cellOf(vec2 q) {
  float j = floor(q.y);
  vec2 a = vec2(fract(q.x + 0.5 * mod(j, 2.0) + 0.5) - 0.5, (q.y - j) * 0.866);
  vec2 b = vec2(fract(q.x + 0.5 * mod(j + 1.0, 2.0) + 0.5) - 0.5, (q.y - j - 1.0) * 0.866);
  Cell c;
  bool low = dot(a, a) < dot(b, b); // the nearer of the two rows on either side
  c.d = low ? a : b;
  c.row = low ? j : j + 1.0;
  c.hexed = max(abs(c.d.x), dot(abs(c.d), vec2(0.5, 0.866)));
  return c;
}

float cells(vec2 q) { // 1 in the middle of a honeycomb's cell, 0 at its corners
  return (cos(TAU * (q.x - 0.5 * q.y)) + cos(TAU * q.y) + cos(TAU * (q.x + 0.5 * q.y)) + 1.5) / 4.5;
}

// Mottled clouds: two colours of the palette that part and meet, in lumps with smaller lumps in them.
// fine is how much of the smaller lumps is wanted: none where the forms lie over them.
vec3 clouds(vec2 p, float fine) {
  vec2 w = vec2(noise(p * 2.1 + vec2(0.05, 0.031) * uSeconds, 1), noise(p * 2.1 + vec2(5.2 - 0.037 * uSeconds, 1.3), 2)) - 0.5;
  float a = noise(turned(0.4) * p * 3.1 + 1.6 * w + vec2(0.0, 0.043 * uSeconds), 3);
  float b = noise(turned(0.7) * p * 6.5 + 3.0 * w - vec2(0.061 * uSeconds, 0.0), 4);
  float c = 0.5, d = 0.5;
  if (fine > 0.0) {
    c = mix(0.5, noise(turned(1.9) * p * 14.0 + 5.0 * w, 5), fine);
    d = mix(0.5, noise(turned(2.6) * p * 33.0 + 8.0 * w, 6), fine);
  }
  vec3 col = mix(palette(uHue + 0.45 * a, 0.0), palette(uHue + 0.5 + 0.3 * b, 0.0), smoothstep(0.25, 0.75, 0.6 * b + 0.4 * c));
  return col * (0.22 + 0.7 * b * a + 0.5 * c * c) * (0.8 + 0.4 * d);
}

// ---- the soft look ----

vec4 softPetals(vec2 q, float rows, float e, float detail) {
  Petal o = petalOf(q, 2.0, 2.3, 1.03);
  if (!o.there) return vec4(0.0, 0.0, 0.0, 0.8 * (1.0 - o.under));
  float x = o.at.x, y = o.at.y;
  float ph = uHue + o.row / rows;
  float dome = sqrt(clamp(o.edge * 1.5, 0.0, 1.0));
  vec3 col = mix(pal(ph + 0.2), pal(ph), smoothstep(0.25, 0.95, y));
  float fine = 1.0 - smoothstep(0.015, 0.05, e);
  col *= 0.55 + 0.45 * smoothstep(0.75, 0.2, abs(x));
  col *= 1.0 + 0.55 * detail * fine * sin(TAU * (6.0 * y - 2.6 * abs(x)));
  col += pal(ph + 0.8) * 0.5 * detail * fine * smoothstep(0.7, 0.95, cells(vec2(1.5 * x + 0.5, 7.0 * y)));
  float eye = length(vec2(x * 1.05, (y - 0.66) * 2.1));
  float aa = 2.5 * e + 0.03;
  col = mix(col, pal(ph + 0.4) * 1.1, smoothstep(0.62 + aa, 0.62 - aa, eye));
  col = mix(col, pal(ph + 0.8) * 1.25, smoothstep(0.45 + aa, 0.45 - aa, eye));
  col = mix(col, pal(ph + 0.6) * 0.8, smoothstep(0.31 + aa, 0.31 - aa, eye));
  col = mix(col, pal(ph + 0.6) * 0.12, detail * smoothstep(0.17 + aa, 0.17 - aa, eye));
  float ring = eye * 9.0;
  col *= 1.0 + 0.25 * detail * fine * cos(TAU * ring) * smoothstep(0.66, 0.6, eye);
  col += pal(ph + 0.8) * 0.6 * exp(-9.0 * squared(eye - 0.38)) * (0.4 + 0.6 * dome);
  col *= 0.12 + 1.0 * dome * dome;
  col += pal(ph + 0.6) * 0.6 * exp(-squared((o.edge - 0.08) / 0.045)) * (1.0 - smoothstep(0.1, 0.3, e));
  return vec4(col * mix(1.0, o.under, 0.75), 1.0);
}

// One ring of 'count' round seeds, at 'at' from the middle and 'size' in radius: 1 on a seed.
float seed(float r, float turn, float at, float count, float size, float aa) {
  float along = (fract(turn * count / TAU) - 0.5) * TAU / count * at;
  return smoothstep(size + aa, size - aa, length(vec2(along, r - at)));
}

// Round cells with thick soft walls, lit from inside, as a seed head has them: two rings of seeds about a dark middle, and a bead
// where three walls meet.
vec4 softComb(vec2 q, float rows, float e, float detail) {
  Cell c = cellOf(q);
  float ph = uHue + c.row / rows;
  float fine = 1.0 - smoothstep(0.02, 0.08, e);
  float r = length(c.d);
  float aa = 1.5 * e + 0.012;
  float wall = smoothstep(0.375 - aa, 0.375 + aa, r);
  float turn = atan(c.d.x, c.d.y);
  vec3 inside = mix(pal(ph + 0.8) * 1.3, pal(ph + 0.4), smoothstep(0.04, 0.24, r));
  inside = mix(inside, pal(ph + 0.2) * 0.75, smoothstep(0.22, 0.36, r));
  // They stand further apart than they are wide, or the gaps between them would read as the points of a star.
  float seeds = max(seed(r, turn, 0.19, 9.0, 0.03, aa), seed(r, turn + 0.2, 0.29, 14.0, 0.027, aa));
  inside = mix(inside, pal(ph + 0.6) * 1.15, 0.85 * detail * fine * seeds);
  inside = mix(inside, pal(ph + 0.6) * 0.15, detail * smoothstep(0.075 + aa, 0.075 - aa, r));
  inside *= 0.25 + 0.95 * smoothstep(0.4, 0.2, r);
  // The walls' colour runs smoothly over the rows, so that two cells share the wall between them.
  float walls = uHue + 0.1 + q.y / rows;
  float ridge = clamp((r - 0.36) / 0.13, 0.0, 1.0);
  vec3 stuff = pal(walls) * (0.15 + 0.95 * ridge * (2.0 - ridge)) + pal(walls + 0.2) * 0.45 * exp(-squared((r - 0.4) / 0.018));
  stuff += pal(walls + 0.4) * detail * fine * 0.6 * smoothstep(0.07 + aa, 0.07 - aa, toCorner(c.d));
  return vec4(mix(mix(inside, stuff, wall), 0.5 * pal(ph + 0.4), smoothstep(0.2, 0.6, e)), 1.0);
}

vec4 softVines(vec2 q, float rows, float e, float detail, float thick) {
  float ph = uHue + q.y / rows;
  float x = fract(q.x) - 0.5;
  float bend = 0.2 * sin(PI * q.y);
  float d = x - bend;
  float j = floor(q.y);
  float side = mod(j, 2.0) < 0.5 ? -1.0 : 1.0;
  float y = q.y - j - 0.5;
  float aa = e + 0.015;
  // A leaf off each bend, curled, with a paler rib.
  vec2 leaf = turned(-0.65 * side) * vec2(x - side * -0.17, y);
  float big = 0.6 + 5.0 * thick;
  leaf.x += 0.5 * side * leaf.y * leaf.y; // curled
  float shape = 1.0 - length(vec2(leaf.x / (0.17 + 0.07 * leaf.y), leaf.y / 0.43)) / big;
  float leafy = smoothstep(-aa * 3.0, aa * 3.0, shape);
  vec3 leafCol = mix(pal(ph + 0.4), pal(ph + 0.2), smoothstep(-0.3, 0.3, leaf.y)) * (0.15 + 0.9 * clamp(shape * 1.6, 0.0, 1.0));
  leafCol = mix(leafCol, pal(ph + 0.6) * 1.2, smoothstep(0.35, 0.6, shape));
  leafCol = mix(leafCol, pal(ph + 0.8) * 0.25, detail * smoothstep(0.66, 0.78, shape));
  leafCol *= 1.0 + 0.4 * detail * (1.0 - smoothstep(0.02, 0.07, e)) * cos(TAU * 7.0 * shape);
  float stem = smoothstep(thick + aa, thick - aa, abs(d));
  float round_ = sqrt(clamp(1.0 - squared(d / (1.05 * thick)), 0.0, 1.0));
  vec3 stemCol = pal(ph) * (0.25 + round_) + pal(ph + 0.8) * 0.4 * pow(round_, 6.0);
  float a = max(leafy, stem);
  // The shadow is gone at the sides of the column and, for a leaf's, of the row, where the next one's begins.
  float leafShade = exp(3.6 * min(shape, 0.0)) * smoothstep(0.5, 0.4, abs(y));
  float shadow = 0.6 * max(exp(-9.0 * max(abs(d) - thick, 0.0)), leafShade) * smoothstep(0.5, 0.35, abs(x));
  return vec4(mix(leafCol, stemCol, stem) * step(0.001, a), max(a, shadow * (1.0 - a)));
}

// ---- the crisp look ----

const vec3 SILVER = vec3(0.78, 0.86, 1.0);

vec3 crispFar(vec2 q, float rows, float e, float detail) {
  float ph = uHue + q.y / rows;
  float x = abs(2.0 * fract(q.x + 0.5) - 1.0);
  float s = stripe(q.y * 2.0 + x * 1.5, 3.0 * e);
  vec3 col = mix(pal(ph + 0.2) * 0.35, pal(ph + 0.6) * 0.85, s);
  float s2 = stripe(q.y * 8.0 - x * 6.0, 14.0 * e);
  return col * mix(1.0, 0.55 + 0.9 * s2, detail);
}

vec4 crispFeathers(vec2 q, float rows, float e, float detail) {
  Petal o = petalOf(q, 2.0, 1.35, 1.0);
  if (!o.there) return vec4(0.0, 0.0, 0.0, 0.8 * (1.0 - o.under));
  float x = abs(o.at.x), y = o.at.y;
  float ph = uHue + o.row / rows;
  float rise = 7.0 * y - 3.0 * x; // the barbs lean up from the quill
  vec3 col = mix(pal(ph), pal(ph + 0.2), smoothstep(0.1, 0.7, x));
  col = mix(col, pal(ph + 0.4), 0.85 * stripe(rise * 0.5, 4.0 * e));
  float barbs = stripe(rise * 3.0, 24.0 * e);
  col *= mix(1.0, 0.3 + 1.2 * barbs, 0.35 + 0.65 * detail);
  // A star near the tip, in rings.
  vec2 c = vec2(o.at.x, (o.at.y - 0.55) * 2.0);
  float turn = abs(mod(atan(c.x, c.y), TAU / 8.0) - TAU / 16.0);
  float star = length(c) * (cos(turn) + 0.75 * sin(turn));
  float aa = 2.5 * e + 0.01;
  col = mix(col, pal(ph + 0.8) * 1.1, smoothstep(0.42 + aa, 0.42 - aa, star));
  col = mix(col, pal(ph + 0.4) * 0.35, smoothstep(0.3 + aa, 0.3 - aa, star));
  col = mix(col, SILVER, detail * smoothstep(0.11 + aa, 0.11 - aa, star));
  col = mix(col, SILVER, detail * line(star - 0.21, 0.018, 2.5 * e));
  float bright = 1.0 - smoothstep(0.08, 0.22, e);
  col = mix(col, SILVER, bright * line(o.at.x, 0.02, 2.0 * e) * step(0.42, star));
  col = mix(col, SILVER, bright * line(o.edge - 0.045, 0.02, 2.0 * e));
  col *= mix(1.0, 0.45 + 0.75 * smoothstep(0.0, 0.5, o.edge), 0.6);
  return vec4(col * mix(1.0, o.under, 0.7), 1.0);
}

vec4 crispStars(vec2 q, float rows, float e, float detail) {
  Cell c = cellOf(q);
  vec2 d = c.d;
  float ph = uHue + c.row / rows;
  float turn = abs(mod(atan(d.x, d.y), TAU / 12.0) - TAU / 24.0);
  float r = length(d);
  float star = r * (cos(turn) + 1.5 * sin(turn));
  float far = 0.5 - c.hexed; // to the cell's side
  float bands = star * 9.0;
  float n = floor(bands);
  vec3 col = pal(ph + 0.2 * n);
  col *= 0.5 + 0.8 * fract(bands);
  float ray = stripe(turn * 24.0 / TAU * 2.0 + 0.25, 8.0 * e / max(r, 0.05));
  col = mix(col, col * (0.35 + 1.1 * ray), 0.4 + 0.6 * detail);
  float bright = 1.0 - smoothstep(0.1, 0.3, e);
  col = mix(col, SILVER, bright * line(star - 0.222, 0.008, e));
  col = mix(col, SILVER, bright * line(star - 0.444, 0.007, e));
  col = mix(col, pal(ph + 0.5) * 1.1, smoothstep(0.1 + e, 0.1 - e, far) * 0.75);
  col = mix(col, SILVER, bright * line(far - 0.1, 0.009, e));
  col = mix(col, vec3(1.0), smoothstep(0.05 + e, 0.05 - e, star));
  return vec4(col, 1.0);
}

// Two straight straps a column that cross over and under one another and turn at sharp corners, each a band of thin bright lines.
vec4 crispPlait(vec2 q, float rows, float e, float detail, float thick) {
  float ph = uHue + q.y / rows;
  float x = fract(q.x) - 0.5;
  float s = 0.36 * (1.0 - 4.0 * abs(fract(0.5 * q.y + 0.25) - 0.5));
  float over = cos(PI * q.y);
  vec4 col = vec4(0.0);
  const float slope = 1.0 / sqrt(1.0 + 0.72 * 0.72);
  for (int k = 0; k < 2; k++) {
    float way = (k == 0) == (over > 0.0) ? 1.0 : -1.0; // the lower strand first
    float d = (x - way * s) * slope;
    float band = smoothstep(thick + e, thick - e, abs(d));
    float shade = 0.75 * exp(-max(abs(d) - thick, 0.0) * 16.0);
    vec3 own = pal(ph + (way > 0.0 ? 0.0 : 0.4)) * (0.45 + 0.65 * stripe(q.y * 4.0 + way * d * 6.0, 6.0 * e));
    own = mix(own, SILVER, (1.0 - smoothstep(0.08, 0.25, e)) * max(line(abs(d) - thick * 0.82, thick * 0.13, e), detail * line(d, thick * 0.1, e)));
    col = vec4(col.rgb * (1.0 - shade), max(col.a, shade));
    col = mix(col, vec4(own, 1.0), band);
  }
  return col;
}

// ----

vec3 lay(vec3 under, vec4 over, float share) { return mix(under, over.rgb, over.a * share); }

vec3 middle(vec2 d, vec3 col, float core) {
  float r = length(d);
  float turn = abs(mod(atan(d.x, d.y), TAU / 8.0) - TAU / 16.0);
  if (uSoft) {
    vec3 c = mix(pal(uHue + 0.8) * 1.4, pal(uHue + 0.4), smoothstep(0.09, 0.46, r));
    c = mix(c, pal(uHue) * 0.6, smoothstep(0.41, 0.82, r));
    return mix(col, c, core);
  }
  float star = r * (cos(turn) + 1.2 * sin(turn));
  vec3 c = mix(vec3(1.0), pal(uHue + 0.2), smoothstep(0.15, 0.25, star));
  c = mix(c, pal(uHue + 0.6), smoothstep(0.5, 0.56, star));
  return mix(col, c, core);
}

// What holds an arrangement together: the tiles' walls, and the ribs of the arches.
vec3 framed(vec3 col, Map m, vec2 q, float e, float detail) {
  if (uKind == 1) {
    if (uSoft) {
      float d = max(m.seam, 0.0) / 0.13;
      // Where three walls meet they are one broad ridge, with a soft round hollow of another colour in it.
      float hollow = smoothstep(0.125, 0.03, m.corner);
      float ridge = sqrt(clamp(1.0 - d * d, 0.0, 1.0));
      vec3 stuff = mix(pal(uHue + 0.1), pal(uHue + 0.5), hollow) * (0.12 + 0.75 * ridge) * (1.0 - 0.45 * hollow);
      stuff += pal(uHue + 0.7) * 0.4 * exp(-squared((m.corner - 0.115) / 0.02)) * ridge;
      stuff += pal(uHue + 0.7) * detail * smoothstep(0.05, 0.02, m.side);
      col *= 1.0 - 0.7 * exp(-4.0 * max(d - 1.0, 0.0));
      return mix(col, stuff, smoothstep(1.03, 0.94, d));
    }
    col *= 1.0 - 0.6 * smoothstep(0.12, 0.03, m.seam);
    return mix(col, SILVER, max(smoothstep(0.022, 0.012, m.seam), detail * (smoothstep(0.045, 0.052, m.seam) - smoothstep(0.06, 0.067, m.seam))));
  }
  if (uKind == 2) {
    float y = (fract(0.5 * q.y) - 0.5) * 2.0; // a rib to every other row
    float d = y / 0.24;
    col *= 1.0 - 0.7 * exp(-3.0 * max(abs(d) - 1.0, 0.0));
    float ph = uHue + 2.0 * floor(0.5 * q.y) / uRows;
    float in_ = smoothstep(0.0, 1.0, (1.0 - abs(d)) * 0.24 / max(2.0 * e, 0.004));
    if (uSoft) {
      float ridge = sqrt(clamp(1.0 - d * d, 0.0, 1.0));
      vec3 stuff = pal(ph + 0.3) * (0.1 + 0.8 * ridge) + pal(ph + 0.7) * 0.4 * pow(ridge, 10.0);
      stuff = mix(stuff, pal(ph + 0.9) * 1.1, detail * smoothstep(0.42, 0.26, length(vec2(fract(q.x * 3.0) - 0.5, 0.6 * d))));
      return mix(col, stuff, in_);
    }
    vec3 stuff = mix(pal(ph + 0.4), pal(ph + 0.8) * 0.4, stripe(q.x * 4.0 + abs(d), 4.0 * e));
    stuff = mix(stuff, SILVER, max(line(abs(d) - 0.88, 0.09, 6.0 * e), detail * line(d, 0.06, 6.0 * e)));
    return mix(col, stuff, in_);
  }
  return col;
}

vec3 scene(vec2 p) {
  float a = uAmount;
  // The forms gather where a slow noise is low, and part again as it moves.
  float up = (a - 0.2) * 2.3;
  float slow = up >= 1.55 ? 0.0 : 0.7 * noise(p * 2.1 + vec2(0.11, -0.07) * uSeconds, 7) + 0.3 * noise(p * 5.0 - vec2(0.09, 0.05) * uSeconds, 8);
  float forms = smoothstep(0.0, 0.8, up - 0.75 * slow);
  vec3 col = clouds(p, 1.0 - forms);
  float detail = smoothstep(0.4, 1.05, a);
  float front = smoothstep(0.6, 1.0, a);
  if (forms > 0.0) {
    vec2 b = p + (uSoft ? 0.018 : 0.004) * vec2(sin(7.0 * p.y + 0.6 * uSeconds), sin(6.0 * p.x - 0.5 * uSeconds));
    Map m = mapOf(b);
    float e = m.s / uShort; // cells in a pixel
    vec2 far = 2.0 * m.q - vec2(0.0, uFlow.x);
    vec2 mid = m.q - vec2(0.0, uFlow.y);
    vec2 near = 0.5 * m.q - vec2(0.0, uFlow.z);
    vec3 made;
    if (uSoft) {
      vec4 main_ = uMotif == 0 ? softPetals(mid, uRows, e, detail) : uMotif == 1 ? softComb(mid, uRows, e, detail) : softVines(mid, uRows, e, detail, 0.07);
      // The far layer is drawn only where the forms leave a gap.
      made = main_.a < 1.0 ? softComb(far, 2.0 * uRows, 2.0 * e, detail).rgb * mix(1.0, 0.75, detail) : vec3(0.0);
      made = lay(made, main_, 1.0);
      if (front > 0.0) {
        // A far larger flower of light passing over, and thin tendrils before it.
        Petal o = petalOf(near, 2.0, 2.3, 1.03);
        float ph = uHue + o.row / (0.5 * uRows);
        if (o.there) made = made * mix(1.0, 0.72 + 0.28 * smoothstep(0.0, 0.5, o.edge), front) + front * (pal(ph + 0.8) * 0.45 * exp(-squared((o.edge - 0.05) / 0.035)) + pal(ph + 0.4) * 0.22 * exp(-o.edge * 5.0));
        made = lay(made, softVines(1.5 * near + vec2(0.25, 0.0), 0.75 * uRows, 0.75 * e, detail, 0.03), front * 0.85);
      }
    } else {
      vec4 main_ = uMotif == 0 ? crispFeathers(mid, uRows, e, detail) : uMotif == 1 ? crispStars(mid, uRows, e, detail) : crispPlait(mid, uRows, e, detail, 0.13);
      made = main_.a < 1.0 ? crispFar(far, 2.0 * uRows, 2.0 * e, detail) : vec3(0.0);
      made = lay(made, main_, 1.0);
      if (front > 0.0) made = lay(made, crispPlait(near, 0.5 * uRows, 0.5 * e, detail, 0.017), front);
    }
    made = framed(made, m, mid, e, detail);
    made *= m.deep * (1.0 - 0.35 * m.floor_);
    made = middle(m.d, made, m.core);
    // The clouds' light comes through everywhere, so that a shadow is a dark colour and not black.
    col = mix(col, made + (uSoft ? 0.2 : 0.08) * col, forms);
  }
  return col;
}

void main() {
  vec4 input_ = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0);
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uShort * vec2(1.0, -1.0); // up is up: the first row is the top of the picture
  // How far the next scene has grown here.
  float grown = 0.0;
  if (uGrown > 0.0) {
    float from = 0.55 * noise(p * 3.0, 9) + 0.2 * noise(p * 9.0, 10) + (uGrowsFlat ? 0.35 * noise(p * 1.3, 11) : 0.35 * min(length(p - uNextCentre), 1.0));
    grown = smoothstep(0.0, 0.3, 1.4 * uGrown - from);
  }
  // What each pass shows, as a share of the finished picture, and what is laid over it later: from them its share over what is there.
  float cover = smoothstep(0.0, 0.4, uAmount);
  float look = uSoft ? uRound : 1.0 - uRound;
  float mine = cover * (uNext ? grown : 1.0 - grown) * look;
  float later = cover * ((uNext ? 0.0 : grown) + (uNext ? grown : 1.0 - grown) * (uSoft ? 0.0 : uRound));
  float over = mine > 0.0 ? clamp(mine / max(1.0 - later, 1e-5), 0.0, 1.0) : 0.0;
  if (over <= 0.0) { outColour = input_; return; }
  vec3 light = scene(p);
  // Large slow swells of light and shade, and a curve that deepens the colours.
  float swell = 0.5 + 0.3 * sin(3.1 * p.x + 1.7 * p.y + 0.41 * uSeconds + TAU * uSpare) + 0.2 * sin(4.3 * p.y - 2.2 * p.x - 0.33 * uSeconds);
  if (uSoft) light = pow(light, vec3(1.35)) * (0.85 + 0.8 * swell);
  else light = pow(light, vec3(1.15)) * (0.42 + 0.75 * swell);
  light *= mix(uSoft ? 0.4 : 0.3, 1.0, clamp((uAmount - 0.1) / 0.9, 0.0, 1.0));
  float bright = dot(light, LUMINANCE);
  light = max(mix(vec3(bright), light, uSoft ? 1.3 : 1.15), 0.0);
  outColour = vec4(mix(input_.rgb, clamp(linearToSrgb(light), 0.0, 1.0), over), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0);
}`;

// Rows a second of the forms, and degrees a second of the turn, by look. The far layer goes at 0.6 of that, the front at 1.7.
const SPEED = { soft: { flow: 0.16, turn: 3, hue: 1 / 26 }, crisp: { flow: 0.55, turn: 9, hue: 1 / 12 } };

export default {
  name: 'closed-forms',
  prototype,
  index: 'https://effectindex.com/effects/geometry',
  title: 'Closed forms',
  summary:
    'Patterns that fill the view from edge to edge, as behind closed eyes: dim mottled clouds at first, then forms that gather and part, then a whole field of them in layers that move over one another. They are petals, honeycombs and vines in deep colours, or feathers, stars and plaits in electric ones, and one arrangement grows out of another. Every figure is guessed.',
  flicker: false,
  built_to:
    'the Effect Index\'s entry for geometry, and a second model\'s descriptions of eyes-closed replications of psilocybin and LSD (docs/exchange/041-what-is-behind-closed-eyes.reply.md)',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much there is. About 0.25 is dim mottled colour that stirs, 0.5 forms that gather and part, 0.75 a whole field of them, and 1 adds depth, fine detail and the fastest layer. At 0 nothing changes.', strength: true },
    { name: 'round', low: 0, high: 1, default: 0.5, does: 'The look. At 1 soft and slow, rounded petals, honeycombs and vines in deep earthy and jewel colours; at 0 crisp and fast, feathers, stars and thin plaited lines in electric colours; between them the two are blended.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const copy = gpu.program('closed-forms/copy', COPY);
    const program = gpu.program('closed-forms', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const { amount, round } = values;
        if (!(amount > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const seconds = info?.seconds ?? 0;
        const { n, grown } = turnAt(seconds);
        const looks = [round < 1 ? 'crisp' : null, round > 0 ? 'soft' : null].filter(Boolean);
        const passes = [];
        for (const next of grown > 0 ? [false, true] : [false]) for (const look of looks) passes.push({ next, look });
        const nextScene = sceneOf(seed, n + 1, looks[0] === 'soft');
        let from = input;
        passes.forEach(({ next, look }, i) => {
          const soft = look === 'soft';
          const scene = sceneOf(seed, n + (next ? 1 : 0), soft);
          const speed = SPEED[look];
          const target = i === passes.length - 1 ? output : gpu.acquire(width, height, 'rgba16f');
          const flow = speed.flow * seconds + 40 * scene.spare;
          const swings = scene.name === 'fan';
          const still = scene.name === 'tiles' || scene.name === 'weave';
          const turn = scene.turn + (still ? 0 : swings ? 0.12 * Math.sin(0.35 * seconds * (soft ? 1 : 2)) : scene.side * wrap((speed.turn * Math.PI / 180) * seconds, TAU));
          const [uP0, uP1, uP2, uP3, uP4] = scene.colours;
          gpu.pass({
            program,
            inputs: { uImage: from },
            uniforms: {
              uSize: [width, height],
              uShort: Math.min(width, height),
              uAmount: amount,
              uSeconds: seconds,
              uSeed: seed,
              uSoft: soft,
              uRound: round,
              uNext: next,
              uGrown: grown,
              uNextCentre: nextScene.centre,
              uGrowsFlat: nextScene.name === 'tiles' || nextScene.name === 'weave',
              uKind: scene.kind,
              uFolds: scene.folds,
              uWind: scene.wind,
              uRows: scene.rows,
              uCentre: scene.centre,
              uTurn: turn,
              uMotif: scene.motif,
              uFlow: [wrap(1.2 * flow, 2 * scene.rows), wrap(flow, scene.rows), wrap(0.85 * flow, scene.rows)],
              uHue: wrap(speed.hue * seconds + scene.spare, 1),
              uP0, uP1, uP2, uP3, uP4,
            },
            target,
          });
          if (from !== input) gpu.release(from);
          from = target;
        });
      },
      dispose() {},
    };
  },
};
