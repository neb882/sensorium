// FX-77: the places at the top of `geometry` as spaces in three dimensions, flown through (its `space`). A surface folded
// into itself eight times over is marched by its distance estimate, so every part of it holds smaller parts; it is lit
// from the far end and from above, banded, edged with light and coloured by the run's world. It is drawn here at no more
// than SPACE_ROWS rows and read back smoothly by geometry's own shader, which keeps the disc that opens on it, the change
// of place and the cover. Every figure is guessed: the DMT references show rooms, wheels and beings made of nested,
// jewelled, never-still pattern, and no source gives a shape.
import { grainHash } from './hash.js';

/** The most rows the space is drawn at: the march is the dearest thing on the page. */
export const SPACE_ROWS = 450;

/** The rows of the copy of the scene that is painted on the surfaces. */
export const SCENE_ROWS = 180;

/** The hash's streams for a stay's space: which of its family's shapes, and where in its slow changes it starts. FX-86: the next
 *  three are the family, the palette and the drawing. */
export const SPACE_STREAM = 4420;

/** FX-86: how a family's folded surface lies: as floors and ceilings, as upright walls at the sides, as faces turned to the
 *  view, or thinned to threads with the haze behind them. */
export const SKINS = ['floors', 'sides', 'faces', 'threads'];

/**
 * FX-86: the families of places, each a kind of place a person can name apart, looked at one by one over their slow change
 * before they were listed. A stay's family is dealt from the seed and the stay's number (`familyOf`), whatever its who is.
 * In a shape, `mirror` 1 folds the view left over right, 2 also top over bottom, and 0 folds it round the way ahead as many
 * times as the stay has `folds`, halved. `shift` is where in the folded surface the way ahead lies and `size` how far each
 * fold swells: together they are the shape. `ball` is a white light in the middle of the view, which one family has.
 */
export const FAMILIES = [
  { name: 'hall', skin: 'floors', shapes: [
    { mirror: 1, shift: [0.53, -0.56], size: 1.3 },
    { mirror: 1, shift: [0.76, 0.7], size: 1.3 },
  ] },
  { name: 'eyes', skin: 'floors', shapes: [
    { mirror: 2, shift: [0.23, 1.24], size: 1.62 },
    { mirror: 2, shift: [0.15, 1.24], size: 1.5 },
  ] },
  { name: 'cavern', skin: 'floors', shapes: [
    { mirror: 1, shift: [-0.51, -0.33], size: 1.52 },
    { mirror: 1, shift: [-0.45, -0.2], size: 1.45 },
  ] },
  { name: 'star', skin: 'floors', shapes: [
    { mirror: 0, shift: [0.25, -0.31], size: 1.05 },
    { mirror: 0, shift: [-0.1, -0.37], size: 1.05 },
    { mirror: 0, shift: [0.43, -0.3], size: 1.39 },
  ] },
  { name: 'flower', skin: 'faces', shapes: [
    { mirror: 0, shift: [0.6, 0.1], size: 1.28 },
    { mirror: 0, shift: [0.7, -0.2], size: 1.2 },
    { mirror: 0, shift: [0.75, 0.2], size: 1.4 },
  ] },
  { name: 'rose', skin: 'floors', ball: true, shapes: [
    { mirror: 0, shift: [0.19, 0.71], size: 1.67 },
    { mirror: 0, shift: [-0.92, -0.85], size: 1.65 },
  ] },
  { name: 'portal', skin: 'floors', shapes: [
    { mirror: 1, shift: [-0.87, 0.93], size: 1.61 },
    { mirror: 1, shift: [-0.63, 0.99], size: 1.64 },
  ] },
  { name: 'passage', skin: 'sides', shapes: [
    { mirror: 1, shift: [0.53, -0.56], size: 1.1 },
    { mirror: 2, shift: [0.63, 0.46], size: 1.34 },
  ] },
  { name: 'cage', skin: 'threads', shapes: [
    { mirror: 2, shift: [0.9, 0.2], size: 1.15 },
    { mirror: 1, shift: [0.5, 0.5], size: 1.2 },
  ] },
  { name: 'plain', skin: 'floors', shapes: [
    { mirror: 2, shift: [0.35, -0.15], size: 1.24 },
    { mirror: 2, shift: [0.3, -0.12], size: 1.3 },
  ] },
];

/** A world's colours (geometry's WORLDS by name): a cosine wave in each of red, green and blue, `mid + swing * cos(turns)`,
 *  whose phases stand `apart` from one another, `reach` how much of the wave the surfaces run through, and `edge` the
 *  light of the fine edges between the parts. */
export const SPACE_COLOURS = {
  rainbow: { mid: [0.5, 0.5, 0.5], swing: [0.5, 0.5, 0.5], apart: [0, 0.33, 0.67], reach: 1, edge: [1, 0.72, 0.28] },
  neon: { mid: [0.55, 0.35, 0.6], swing: [0.55, 0.45, 0.5], apart: [0, 0.5, 0.25], reach: 1.2, edge: [0.35, 0.95, 1] },
  ember: { mid: [0.72, 0.3, 0.12], swing: [0.4, 0.34, 0.16], apart: [0, 0.08, 0.45], reach: 0.9, edge: [1, 0.62, 0.16] },
  cold: { mid: [0.28, 0.42, 0.72], swing: [0.34, 0.42, 0.34], apart: [0.3, 0.62, 0], reach: 0.9, edge: [0.7, 0.86, 1] },
  gold: { mid: [0.62, 0.42, 0.18], swing: [0.44, 0.4, 0.3], apart: [0, 0.06, 0.55], reach: 0.8, edge: [1, 0.78, 0.34] },
};

/**
 * FX-86: the palettes a change of look deals from, by world: each is a colour wave as in SPACE_COLOURS and the light of its
 * edges. They stand apart in their mean colour, so that every change is seen; the gold world's are golds, reds and black.
 */
export const LOOK_PALETTES = {
  rainbow: [
    { mid: [0.95, 0.3, 0.45], swing: [0.35, 0.35, 0.45], apart: [0, 0.4, 0.75], edge: [1, 0.95, 0.3] },
    { mid: [0.1, 0.72, 0.72], swing: [0.25, 0.4, 0.4], apart: [0.1, 0.45, 0.8], edge: [1, 0.4, 0.75] },
    { mid: [0.95, 0.68, 0.1], swing: [0.3, 0.42, 0.25], apart: [0.1, 0.3, 0.7], edge: [0.3, 0.9, 1] },
    { mid: [0.42, 0.2, 0.95], swing: [0.45, 0.3, 0.3], apart: [0, 0.35, 0.6], edge: [0.5, 1, 0.4] },
    { mid: [0.35, 0.85, 0.2], swing: [0.4, 0.35, 0.3], apart: [0.3, 0, 0.6], edge: [1, 0.45, 0.2] },
  ],
  neon: [
    { mid: [1.0, 0.12, 0.7], swing: [0.3, 0.3, 0.45], apart: [0, 0.5, 0.3], edge: [0.3, 1, 1] },
    { mid: [0.08, 0.95, 0.5], swing: [0.3, 0.3, 0.5], apart: [0.5, 0, 0.3], edge: [1, 0.3, 0.9] },
    { mid: [0.15, 0.3, 1.0], swing: [0.4, 0.45, 0.25], apart: [0, 0.5, 0.2], edge: [1, 1, 0.25] },
    { mid: [0.8, 0.66, 0.08], swing: [0.5, 0.64, 0.3], apart: [0.08, 0, 0.6], edge: [1, 0.6, 0.85] },
    { mid: [0.55, 0.16, 0.9], swing: [0.5, 0.42, 0.4], apart: [0, 0.4, 0.2], edge: [0.5, 1, 0.2] },
  ],
  ember: [
    { mid: [0.8, 0.18, 0.05], swing: [0.6, 0.36, 0.1], apart: [0, 0.08, 0.5], edge: [1, 0.75, 0.2] },
    { mid: [1.0, 0.7, 0.12], swing: [0.25, 0.35, 0.18], apart: [0, 0.08, 0.4], edge: [1, 0.25, 0.06] },
    { mid: [0.5, 0.14, 0.12], swing: [0.5, 0.3, 0.14], apart: [0, 0.1, 0.5], edge: [1, 0.5, 0.1] },
    { mid: [1.0, 0.42, 0.06], swing: [0.25, 0.3, 0.12], apart: [0, 0.1, 0.5], edge: [1, 0.92, 0.6] },
  ],
  cold: [
    { mid: [0.06, 0.6, 0.95], swing: [0.18, 0.4, 0.25], apart: [0.3, 0.5, 0], edge: [0.9, 0.95, 1] },
    { mid: [0.42, 0.26, 0.85], swing: [0.4, 0.5, 0.45], apart: [0.2, 0.6, 0], edge: [0.4, 0.9, 1] },
    { mid: [0.72, 0.85, 1.0], swing: [0.3, 0.25, 0.2], apart: [0.2, 0.5, 0], edge: [0.35, 0.3, 1] },
    { mid: [0.06, 0.24, 0.75], swing: [0.16, 0.42, 0.45], apart: [0.4, 0.6, 0], edge: [0.6, 0.55, 1] },
  ],
  gold: [
    { mid: [0.8, 0.52, 0.1], swing: [0.55, 0.5, 0.1], apart: [0, 0.05, 0.08], edge: [1, 0.88, 0.42] },
    { mid: [0.72, 0.16, 0.04], swing: [0.6, 0.32, 0.04], apart: [0, 0.06, 0.1], edge: [1, 0.72, 0.2] },
    { mid: [0.42, 0.27, 0.06], swing: [0.42, 0.27, 0.06], apart: [0, 0.02, 0.04], edge: [1, 0.8, 0.35] },
    { mid: [1.0, 0.4, 0.06], swing: [0.25, 0.25, 0.06], apart: [0, 0.06, 0.1], edge: [1, 0.85, 0.45] },
  ],
};

/** FX-86: the ways a space's surface is drawn, dealt with the palettes: filled as it was made, outlined in light over a deep
 *  ground, in one colour from dark to white, and as flat panes with dark lines between them. */
export const DRAWINGS = ['filled', 'outlined', 'one colour', 'panes'];

/** FX-86: the looks come in between these two values of `restyle`: the draft's at 0.85 and at 1. */
export const LOOKS_FROM = 1.7;
export const LOOKS_WHOLE = 2.5;

/** The `shine` at which a space is as it was made, which is the DMT draft's with no sound. Under it nothing dims; over it
 *  the space's light grows by SPACE_LIFT for each 1 of `shine`, so that what `shine` hears is seen. 1.5 gives the draft's
 *  top about the pulse its drawn wheel and being had: 15 to 28 levels between silence and full level. */
export const SPACE_SHINE = 1.1;
export const SPACE_LIFT = 1.5;

const TAU = 2 * Math.PI;
const wave = (rate, seconds, from) => Math.sin(TAU * (((rate * seconds) % 1) + from));

/**
 * FX-86: draw `n` of an endless deal of `count` cards (3 or more): each run of `count` draws holds every card once, and no
 * card comes twice in a row. Pure, and worked out from the run `n` is in and the one before it, so that it costs the same at any `n`.
 */
export function dealt(seed, stream, n, count) {
  const shuffled = (run) => {
    const cards = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor((grainHash(run, i, 0, seed, stream) / 4294967296) * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  };
  const run = Math.floor(n / count);
  const cards = shuffled(run);
  // The first two change places where the run would open on the card the last one closed on. The last card never moves.
  if (cards[0] === shuffled(run - 1)[count - 1]) [cards[0], cards[1]] = [cards[1], cards[0]];
  return cards[n - run * count];
}

/** FX-86: the family of the space of stay `number` (geometry's `spaceStayOf`), an index of FAMILIES. */
export function familyOf(seed, number) {
  return dealt(seed, SPACE_STREAM + 1, number, FAMILIES.length);
}

/** FX-86: the look after the `count`th change: a palette (an index of the world's LOOK_PALETTES) and a drawing (of DRAWINGS). */
export function spaceLookOf(seed, count, world) {
  const palettes = LOOK_PALETTES[world] ?? LOOK_PALETTES.rainbow;
  return { palette: dealt(seed, SPACE_STREAM + 2, count, palettes.length), drawing: dealt(seed, SPACE_STREAM + 3, count, DRAWINGS.length) };
}

const ease = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };
const between = (a, b, x) => a.map((v, i) => v + (b[i] - v) * x);

/**
 * The uniforms of one place's space at `seconds`, worked out in 64-bit numbers. `folds` is the stay's own, `morph` how
 * fast it changes, `shine` how bright it is. FX-86: `restyle` is how many times a second the look changes, and `look` the
 * count of the changes so far and how far the last has gone (geometry's `looksAt`); `family` and `shape` stand over the
 * seed's own. Pure: the same place, stay, seed, time, look and shine give the same space.
 */
export function spaceOf({ number = 0, folds = 12, world = 'rainbow', seed = 0, seconds = 0, morph = 1, shine = SPACE_SHINE, restyle = 0, look = { count: 0, mix: 1 }, family = familyOf(seed, number), shape = null }) {
  const u = (k) => grainHash(number, k, 0, seed, SPACE_STREAM) / 4294967296;
  const { shapes, skin = 'floors', ball = false } = typeof family === 'number' ? FAMILIES[family] : family;
  const kind = shapes[shape ?? Math.min(shapes.length - 1, Math.floor(u(0) * shapes.length))];
  const t = morph * seconds;
  const own = SPACE_COLOURS[world] ?? SPACE_COLOURS.rainbow;
  let colours = own;
  let drawn = DRAWINGS.map((_, i) => (i === 0 ? 1 : 0));
  const far = ease((restyle - LOOKS_FROM) / (LOOKS_WHOLE - LOOKS_FROM));
  if (far > 0) {
    const palettes = LOOK_PALETTES[world] ?? LOOK_PALETTES.rainbow;
    const [before, after] = [look.count - 1, look.count].map((count) => spaceLookOf(seed, count, world));
    const mixed = (k) => between(own[k], between(palettes[before.palette][k], palettes[after.palette][k], look.mix), far);
    colours = { reach: own.reach, mid: mixed('mid'), swing: mixed('swing'), apart: mixed('apart'), edge: mixed('edge') };
    const one = (i) => DRAWINGS.map((_, j) => (i === j ? 1 : 0));
    drawn = between(drawn, between(one(before.drawing), one(after.drawing), look.mix), far);
  }
  return {
    uMirror: kind.mirror,
    uAround: Math.max(3, Math.round(folds / 2)),
    uShift: [kind.shift[0] + 0.07 * wave(0.031, t, u(1)), kind.shift[1] + 0.07 * wave(0.023, t, u(2))],
    uSwell: kind.size + 0.06 * wave(0.071, t, u(3)),
    uTwist: (kind.mirror === 0 ? 0.3 : 0.12) * wave(0.037, t, u(4)),
    // The surface repeats every 2 along the way, so the way ahead may wrap there with nothing to see.
    uAhead: 2 * (((0.17 * t) % 1 + u(5)) % 1),
    uRoll: kind.mirror === 0 ? TAU * ((0.02 * t + u(6)) % 1) : 0.07 * wave(0.041, t, u(6)),
    uSway: [0.03 * wave(0.067, t, u(7)), 0.03 * wave(0.049, t, u(8))],
    uPulse: TAU * ((0.27 * t) % 1),
    // The shader runs a hue through `reach` of the colour wave, so the wave is whole again after 1 / reach, not after 1.
    // A look keeps its world's reach for that reason.
    uHueAt: (u(9) + 0.05 * t) % (1 / colours.reach),
    uMid: colours.mid,
    uSwing: colours.swing,
    uApart: colours.apart,
    uReachOf: colours.reach,
    uEdgeLight: colours.edge,
    uDrawn: drawn.slice(1),
    uBall: ball ? 1 : 0,
    uSkin: SKINS.indexOf(skin),
    uLit: 1 + SPACE_LIFT * Math.max(0, shine - SPACE_SHINE),
  };
}

const FRAGMENT = `
uniform sampler2D uScene;
uniform vec2 uSize, uCentre, uShift, uSway;
uniform float uMirror, uAround, uSwell, uTwist, uAhead, uRoll, uPulse, uHueAt, uReachOf, uPainted, uLit, uBall, uSkin;
uniform vec3 uDrawn; // the shares of the outlined, the one colour and the panes: the rest is filled
uniform vec3 uMid, uSwing, uApart, uEdgeLight;
out vec4 outColour;

const float PI = 3.14159265358979;
const int FOLDS = 8;
const int STEPS = 110;
const float FAR = 8.0;

mat2 turned(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec4 trap;   // the least of each folded coordinate and of the squared radius: what the surface is painted by
vec3 local;  // the point in the fourth fold's own cell

// The point as the first fold takes it: mirrored or folded round the way, twisted and moved by the shape.
vec3 folded(vec3 p) {
  if (uMirror < 0.5) {
    float a = atan(p.y, p.x), n = PI / uAround;
    a = abs(mod(a + n, 2.0 * n) - n);
    p.xy = length(p.xy) * vec2(cos(a), sin(a));
  } else {
    p.x = abs(p.x);
    if (uMirror > 1.5) p.y = abs(p.y);
  }
  p.xy = turned(uTwist * sin(p.z * PI)) * p.xy + uShift;
  return p;
}

float distanceAt(vec3 at) {
  vec3 p = folded(at);
  vec2 way = at.xy - uSway;
  float scale = 1.0;
  for (int i = 0; i < FOLDS; i++) {
    p = 2.0 * fract(0.5 * p + 0.5) - 1.0;
    float k = uSwell / max(dot(p, p), 1e-6);
    p *= k;
    scale *= k;
  }
  // Which way the folded surface lies: flat as floors, upright at the sides, facing the view, or thinned to threads.
  float skin = uSkin < 0.5 ? abs(p.y) : uSkin < 1.5 ? abs(p.x) : uSkin < 2.5 ? abs(p.z) : length(p.xz) - 0.04 * scale;
  // The way the view flies is kept clear: nothing stands within a tenth of it.
  return max(0.25 * skin / scale, 0.1 - length(way));
}

// What the surface at a point is painted by. FX-86: a fold whose cells are finer than a pixel, whose width there is given, is left
// out, softly, so that small parts melt into their neighbours instead of glittering.
void paintedBy(vec3 at, float pixel) {
  vec3 p = folded(at);
  float scale = 1.0;
  trap = vec4(9.0);
  local = p;
  for (int i = 0; i < FOLDS; i++) {
    p = 2.0 * fract(0.5 * p + 0.5) - 1.0;
    float rr = max(dot(p, p), 1e-6);
    trap = mix(min(trap, vec4(abs(p), rr)), trap, i == 0 ? 0.0 : smoothstep(0.12, 0.5, scale * pixel));
    if (i == 3) local = p;
    float k = uSwell / rr;
    p *= k;
    scale *= k;
  }
}

// Squared for the most part, so that the hues are deep: a plain cosine wave is pastel.
vec3 paint(float t) { vec3 c = max(uMid + uSwing * cos(2.0 * PI * (t * uReachOf + uApart)), 0.0); return mix(c * c, c, 0.2); }

vec3 richer(vec3 c, float k) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return max(vec3(0.0), l + (c - l) * k); }

// The scene in a mirror-repeated square, read smoothly between its pixels.
vec3 sceneAt(vec2 q) {
  ivec2 size = textureSize(uScene, 0);
  q = abs(mod(q, 2.0) - 1.0) * vec2(size) - 0.5;
  ivec2 at = ivec2(floor(q));
  vec2 f = fract(q);
  ivec2 top = size - 1;
  vec3 a = texelFetch(uScene, clamp(at, ivec2(0), top), 0).rgb, b = texelFetch(uScene, clamp(at + ivec2(1, 0), ivec2(0), top), 0).rgb;
  vec3 c = texelFetch(uScene, clamp(at + ivec2(0, 1), ivec2(0), top), 0).rgb, d = texelFetch(uScene, clamp(at + 1, ivec2(0), top), 0).rgb;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec2 uv = 2.0 * (gl_FragCoord.xy - uCentre) / uSize.y;
  float r = length(uv);
  vec3 from = vec3(uSway, uAhead);
  vec3 along = normalize(vec3(uv * (1.0 + 0.12 * min(r * r, 4.0)), 1.25));
  along.xy = turned(uRoll) * along.xy;
  float t = 0.02, near = 0.0, steps = 0.0;
  bool met = false;
  for (int i = 0; i < STEPS; i++) {
    float d = distanceAt(from + along * t);
    near += exp(-140.0 * d) / (1.0 + 3.0 * t);
    if (d < 0.0006 * t) { met = true; break; }
    t += 0.95 * d;
    if (t > FAR) break;
    steps += 1.0;
  }
  vec3 endLight = paint(uHueAt + 0.12) * 0.6 + 0.4;
  // The haze the way ends in, in the place's colour and deeper toward the edges, so that no gap is a black hole.
  vec3 haze = (paint(uHueAt + 0.12) + 0.12 * uEdgeLight + 0.04) * mix(0.34, 0.16, smoothstep(0.0, 1.2, r)) * (1.0 - 0.6 * uBall) * (uSkin > 2.5 ? 0.5 : 1.0);
  // Slow rings of light come up it, so that it reads as depth and not as a flat disc.
  haze *= 1.0 + 0.16 * smoothstep(0.02, 0.2, r) * sin(7.0 * log(r + 0.02) - uPulse);
  vec3 c = haze;
  if (met || t < FAR) {
    vec3 p = from + along * t;
    paintedBy(p, 1.6 * t / uSize.y);
    // The coordinate that is nothing on the surface itself is y for every skin, so that edges and bands lie across it.
    vec4 tr = uSkin < 0.5 ? trap : uSkin < 1.5 ? trap.yxzw : uSkin < 2.5 ? trap.xzyw : trap;
    vec3 q = local;
    vec2 h = vec2(0.0008 * t + 0.0002, 0.0);
    vec3 n = normalize(vec3(distanceAt(p + h.xyy) - distanceAt(p - h.xyy), distanceAt(p + h.yxy) - distanceAt(p - h.yxy), distanceAt(p + h.yyx) - distanceAt(p - h.yyx)) + 1e-9);
    float hollow = clamp(2.2 * tr.w, 0.0, 1.0);
    hollow *= hollow * (1.0 - 0.55 * steps / float(STEPS));
    float graze = pow(1.0 - abs(dot(n, along)), 3.0);
    // A slow wave of colour runs down the way toward the view.
    float hue = uHueAt + 0.8 * tr.x + 0.55 * tr.y - 0.35 * tr.z + 0.08 * sin(PI * p.z + uPulse);
    vec3 base = paint(hue);
    // Bands that follow the forms, softer with distance so that none is finer than a pixel.
    float close = exp(-0.45 * t), wide = 0.1 + 0.5 * (1.0 - close);
    float first = 1.0 - smoothstep(0.12 - 0.1 * wide, 0.12 + wide, abs(sin(34.0 * tr.w - uPulse)));
    float second = 1.0 - smoothstep(0.16, 0.16 + wide, abs(sin(21.0 * tr.x + 13.0 * tr.z + uPulse)));
    base = mix(base, paint(hue + 0.38), 0.85 * first * close);
    base *= 1.0 - 0.85 * second * close;
    // The scene is laid on by its own light and colour, so that a bright window or a red cloth is still seen as one.
    vec3 laid = sceneAt(0.5 * q.xz + 0.5);
    base = mix(base, richer(laid, 1.5) * 2.2, uPainted * (1.0 - 0.6 * first * close));
    float edge = 1.0 - smoothstep(0.02, 0.075, uSkin > 2.5 ? tr.y : min(tr.x, tr.z));
    vec3 above = normalize(vec3(0.3 * sin(uPulse), 0.65, -0.65)), ahead = normalize(vec3(uSway, uAhead + 5.5) - p);
    float down = max(dot(n, above), 0.0), back = max(dot(n, ahead), 0.0) * (uSkin < 0.5 || uSkin > 2.5 ? 1.0 : 0.45);
    c = base * (0.05 + 1.15 * down) + base * endLight * back * 2.3 + paint(hue + 0.3) * first * close * (1.0 - second) * 0.32;
    c += uEdgeLight * edge * (0.15 + 0.9 * down + 1.2 * back);
    vec3 off = reflect(along, n);
    c += endLight * pow(max(dot(off, ahead), 0.0), 20.0) * 1.2 + pow(max(dot(off, above), 0.0), 50.0) * 1.3;
    c += mix(paint(1.3 * graze + uHueAt + 0.5 + 0.3 * n.y), base, 0.5 * uPainted) * graze * 1.6;
    c *= hollow * (uSkin > 2.5 ? 1.5 : 1.0);
    // FX-86: the other drawings of the same surface, each by its share.
    vec3 other = vec3(0.0);
    float lines = clamp(edge + first * close * (1.0 - 0.5 * second) + 0.8 * graze, 0.0, 1.0);
    float shape = 0.35 + 0.9 * down + 0.9 * back;
    // The scene stays on the surface in each: as colour in the grounds and panes, as light and dark in the one colour.
    vec3 seen = min(richer(laid, 1.5) * 2.2, vec3(1.2));
    if (uDrawn.x > 0.0) {
      vec3 ground = mix(paint(hue) * 0.09, seen * 0.3, uPainted) * shape + 0.012 * uEdgeLight;
      vec3 light = mix(uEdgeLight, paint(hue + 0.3), 0.35) * (0.5 + shape);
      other += uDrawn.x * (ground + light * lines);
    }
    if (uDrawn.y > 0.0) {
      vec3 one = paint(uHueAt + 0.12) + 0.03;
      one -= 0.7 * min(min(one.r, one.g), one.b);
      one /= max(max(one.r, one.g), one.b);
      float tone = (0.1 + 0.75 * down + 0.6 * back) * (1.0 - 0.8 * second * close) * (0.08 + 0.92 * hollow) + 0.3 * edge + 0.25 * graze;
      tone *= mix(1.0, 0.35 + 1.3 * dot(seen, vec3(0.2126, 0.7152, 0.0722)), uPainted);
      other += uDrawn.y * (one * (0.02 + 0.55 * tone) + vec3(1.3) * pow(clamp(tone, 0.0, 1.3), 3.0));
    }
    if (uDrawn.z > 0.0) {
      // Flat steps of the colour wave, five to a unit of the folds, with a dark line where two meet.
      float at = 5.0 * (0.8 * tr.x + 0.55 * tr.y + 0.5 * tr.w), rung = floor(at);
      float seam = smoothstep(0.0, 0.12, min(at - rung, rung + 1.0 - at));
      vec3 pane = paint(uHueAt + 0.29 * rung);
      pane /= max(1.0, max(max(pane.r, pane.g), pane.b));
      // By turns deep, plain and the light of the edges, so that they part by light in a world of one hue too.
      float turn = mod(rung, 3.0);
      pane = mix(pane, seen, uPainted);
      pane = (turn < 0.5 ? 0.09 * pane : turn < 1.5 ? 0.3 * pane : mix(max(pane, uEdgeLight), seen, 0.6 * uPainted)) * (0.55 + 0.45 * shape) + 0.03 * uEdgeLight;
      other += uDrawn.z * mix(pane * 0.12, pane, mix(1.0, seam, close));
    }
    c = c * (1.0 - uDrawn.x - uDrawn.y - uDrawn.z) + other;
    c = mix(haze, c * exp(-0.1 * t), exp(-0.03 * t * t));
  }
  // The glow about near edges, thinner over the other drawings, whose darks it would fill in.
  c += paint(uHueAt + 0.12) * min(0.018 * near, 0.5) * (1.0 - 0.75 * (uDrawn.x + uDrawn.y + uDrawn.z));
  c += uBall * endLight * (exp(-13.0 * r) * 1.8 + exp(-4.5 * r) * 0.16);
  c = richer(c, 1.5);
  // Before the light is rolled off, so that a loud moment lifts the dark and middle parts and burns nothing out.
  c *= uLit;
  c = 1.0 - exp(-2.1 * c);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.45);
  // Linear light, as geometry mixes in.
  outColour = vec4(c, 1.0);
}`;

/** The program that draws a space: linear light, bottom row first as every pass here writes. */
export function spaceProgram(gpu) {
  return gpu.program('geometry/space', FRAGMENT);
}

/** The size a frame's space is drawn at. */
export function spaceSize(width, height) {
  const rows = Math.min(height, SPACE_ROWS);
  return { width: Math.max(1, Math.round((width * rows) / height)), height: rows };
}
