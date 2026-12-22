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

/** The hash's stream for a stay's space: which of its kind's spaces, and where in its slow changes it starts. */
export const SPACE_STREAM = 4420;

/**
 * The spaces each kind of place can be (geometry's WHOS, in its order), looked at one by one before they were listed.
 * `mirror` 1 folds the view left over right, 2 also top over bottom, and 0 folds it round the way ahead as many times as
 * the stay has `folds`, halved. `shift` is where in the folded surface the way ahead lies and `size` how far each fold
 * swells: together they are the shape.
 */
export const SPACES = [
  // The wheel: rings within rings round the way ahead.
  [
    { mirror: 0, shift: [1.0, 0.35], size: 1.12 },
    { mirror: 0, shift: [0.6, 0.1], size: 1.28 },
    { mirror: 0, shift: [1.0, 0.35], size: 1.22 },
    { mirror: 0, shift: [0.2, 0.9], size: 1.06 },
  ],
  // The being: a body of nested pods stands in the middle of the way.
  [
    { mirror: 1, shift: [0.01, -0.64], size: 1.21 },
    { mirror: 1, shift: [-0.14, -0.68], size: 1.14 },
    { mirror: 1, shift: [0.0, 0.72], size: 1.26 },
  ],
  // The hall: columns on either hand, an open middle.
  [
    { mirror: 1, shift: [0.53, -0.56], size: 1.3 },
    { mirror: 1, shift: [-0.79, -0.57], size: 1.1 },
    { mirror: 1, shift: [-0.69, -0.87], size: 1.05 },
    { mirror: 1, shift: [0.76, 0.7], size: 1.3 },
  ],
  // The being over the hall: a body low or high in the middle of a wide one.
  [
    { mirror: 1, shift: [0.05, -0.8], size: 1.12 },
    { mirror: 1, shift: [-0.05, 0.6], size: 1.18 },
  ],
  // The chamber: a vault, the same above and below.
  [
    { mirror: 2, shift: [0.71, 0.76], size: 1.22 },
    { mirror: 2, shift: [0.5, 0.45], size: 1.3 },
    { mirror: 2, shift: [0.85, 0.3], size: 1.15 },
  ],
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

/** The `shine` at which a space is as it was made, which is the DMT draft's with no sound. Under it nothing dims; over it
 *  the space's light grows by SPACE_LIFT for each 1 of `shine`, so that what `shine` hears is seen. 1.5 gives the draft's
 *  top about the pulse its drawn wheel and being had: 15 to 28 levels between silence and full level. */
export const SPACE_SHINE = 1.1;
export const SPACE_LIFT = 1.5;

const TAU = 2 * Math.PI;
const wave = (rate, seconds, from) => Math.sin(TAU * (((rate * seconds) % 1) + from));

/**
 * The uniforms of one place's space at `seconds`, worked out in 64-bit numbers. `folds` is the stay's own, `morph` how
 * fast it changes, `shine` how bright it is. Pure: the same place, stay, seed, time and shine give the same space.
 */
export function spaceOf({ who, number = 0, folds = 12, world = 'rainbow', seed = 0, seconds = 0, morph = 1, shine = SPACE_SHINE }) {
  const u = (k) => grainHash(number, k, 0, seed, SPACE_STREAM) / 4294967296;
  const kinds = SPACES[who] ?? SPACES[0];
  const kind = kinds[Math.min(kinds.length - 1, Math.floor(u(0) * kinds.length))];
  const t = morph * seconds;
  const colours = SPACE_COLOURS[world] ?? SPACE_COLOURS.rainbow;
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
    uHueAt: (u(9) + 0.05 * t) % (1 / colours.reach),
    uMid: colours.mid,
    uSwing: colours.swing,
    uApart: colours.apart,
    uReachOf: colours.reach,
    uEdgeLight: colours.edge,
    uLit: 1 + SPACE_LIFT * Math.max(0, shine - SPACE_SHINE),
  };
}

const FRAGMENT = `
uniform sampler2D uScene;
uniform vec2 uSize, uCentre, uShift, uSway;
uniform float uMirror, uAround, uSwell, uTwist, uAhead, uRoll, uPulse, uHueAt, uReachOf, uPainted, uLit;
uniform vec3 uMid, uSwing, uApart, uEdgeLight;
out vec4 outColour;

const float PI = 3.14159265358979;
const int FOLDS = 8;
const int STEPS = 110;
const float FAR = 8.0;

mat2 turned(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec4 trap;   // the least of each folded coordinate and of the squared radius: what the surface is painted by
vec3 local;  // the point in the fourth fold's own cell

float distanceAt(vec3 p) {
  vec2 way = p.xy - uSway;
  if (uMirror < 0.5) {
    float a = atan(p.y, p.x), n = PI / uAround;
    a = abs(mod(a + n, 2.0 * n) - n);
    p.xy = length(p.xy) * vec2(cos(a), sin(a));
  } else {
    p.x = abs(p.x);
    if (uMirror > 1.5) p.y = abs(p.y);
  }
  p.xy = turned(uTwist * sin(p.z * PI)) * p.xy + uShift;
  float scale = 1.0;
  trap = vec4(9.0);
  local = p;
  for (int i = 0; i < FOLDS; i++) {
    p = 2.0 * fract(0.5 * p + 0.5) - 1.0;
    float rr = max(dot(p, p), 1e-6);
    trap = min(trap, vec4(abs(p), rr));
    if (i == 3) local = p;
    float k = uSwell / rr;
    p *= k;
    scale *= k;
  }
  // The way the view flies is kept clear: nothing stands within a tenth of it.
  return max(0.25 * abs(p.y) / scale, 0.1 - length(way));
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
  vec3 c = vec3(0.0);
  if (met || t < FAR) {
    vec3 p = from + along * t;
    distanceAt(p);
    vec4 tr = trap;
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
    float edge = 1.0 - smoothstep(0.02, 0.075, min(tr.x, tr.z));
    vec3 above = normalize(vec3(0.3 * sin(uPulse), 0.65, -0.65)), ahead = normalize(vec3(uSway, uAhead + 5.5) - p);
    float down = max(dot(n, above), 0.0), back = max(dot(n, ahead), 0.0);
    c = base * (0.05 + 1.15 * down) + base * endLight * back * 2.3 + paint(hue + 0.3) * first * close * (1.0 - second) * 0.32;
    c += uEdgeLight * edge * (0.15 + 0.9 * down + 1.2 * back);
    vec3 off = reflect(along, n);
    c += endLight * pow(max(dot(off, ahead), 0.0), 20.0) * 1.2 + pow(max(dot(off, above), 0.0), 50.0) * 1.3;
    c += mix(paint(1.3 * graze + uHueAt + 0.5 + 0.3 * n.y), base, 0.5 * uPainted) * graze * 1.6;
    c *= hollow * exp(-0.1 * t);
    c = mix(c, richer(paint(uHueAt + 0.66), 1.4) * 0.02, 1.0 - exp(-0.03 * t * t));
  }
  c += paint(uHueAt + 0.12) * min(0.018 * near, 0.5);
  c += endLight * (exp(-13.0 * r) * 1.8 + exp(-4.5 * r) * 0.16);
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
