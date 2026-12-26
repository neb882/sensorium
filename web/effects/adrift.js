// FX-96: the scene hangs far off in an endless dark that the viewer floats in, and is its light. A page prototype.
//
// `receding` puts the scene at the far end of a hall. The Effect Index and PsychonautWiki also describe a far end with no
// walls at all: a great dark with nothing in it but slow dim clouds, where one floats and huge shapes
// drift by (https://effectindex.com/effects/visual-disconnection). That is the place drawn here:
// - Up to CLOSES of `distance` the dark comes in from the frame's edges, evenly at first and torn as it closes (FX-110), over the scene at its full size. From there
//   the scene grows smaller, to `1 - SHRINKS` of its size, and turns in depth and in the frame. It is a plane seen in
//   perspective, but none of its outline is ever drawn: it is lit through an uneven round opening whose edge blurs and
//   dissolves over `soft` of its half size, and what lies past that is mist that takes a little of the scene's light.
// - The dark holds clouds: three slow fields of noise, very large, each in a dim hue of the version's own, and two
//   banks on opposite sides, so that some colour is in the frame at every moment.
// - Great shapes (KINDS) pass, two to four at a time, each a flat distance field lit as a round body.
//   They are blurred and half transparent. The side turned to the scene takes its light, and the other is darker than the
//   clouds behind it and takes some of their colour.
//   Some pass before the scene. One begins every 6 to 12 seconds, fades in, passes, and fades out. One in four
//   is there only toward the top of `distance`.
// - The view floats: sines of periods that share no multiple move the scene, the clouds and the shapes, the near ones most.
// The places are worked out in script from the clock and the seed alone, in 64-bit numbers, so nothing is held from frame to
// frame and nothing comes round again at a seam. Lengths are parts of the frame's height. Every figure is guessed; nobody has
// rated it.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';

export const prototype = true;

/** The `distance` at which the dark has closed round the scene, and from which the scene grows smaller. */
export const CLOSES = 0.35;
/** How much of its size the scene loses at `distance` 1. */
export const SHRINKS = 0.75;
/** The great shapes. */
export const KINDS = ['pillar', 'slab', 'ring', 'stair'];

const SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0), first = ivec2(gl_FragCoord.xy) * uStep;
  vec3 sum = vec3(0.0);
  float n = 0.0;
  for (int j = 0; j < uStep; j++) for (int i = 0; i < uStep; i++) {
    ivec2 here = first + ivec2(i, j);
    if (here.x < size.x && here.y < size.y) { sum += srgbToLinear(texelFetch(uImage, here, 0).rgb); n += 1.0; }
  }
  outColour = vec4(sum / max(n, 1.0), 1.0);
}`;

// A smooth noise in three dimensions, 0 to 1, that hangs on the seed: `k` tells one field from another.
const NOISE = `
uniform int uSeed;
${HASH_GLSL}
float corner(ivec3 i, int k) { return float(grainHash(i.x, i.y, i.z, uSeed, k) >> 8u) / 16777216.0; }
float field(vec3 p, int k) {
  vec3 w = floor(p), f = p - w;
  ivec3 i = ivec3(w);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec4 near = vec4(corner(i, k), corner(i + ivec3(1, 0, 0), k), corner(i + ivec3(0, 1, 0), k), corner(i + ivec3(1, 1, 0), k));
  vec4 far = vec4(corner(i + ivec3(0, 0, 1), k), corner(i + ivec3(1, 0, 1), k), corner(i + ivec3(0, 1, 1), k), corner(i + ivec3(1, 1, 1), k));
  vec4 v = mix(near, far, f.z);
  return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}
`;

// The clouds, drawn small, since nothing in them is: their light, and in the fourth channel the mist that the scene lights.
const CLOUDS = `
uniform vec2 uSize;
uniform float uStep, uRoll, uClock;
uniform vec2 uFloat;
uniform vec3 uHueA, uHueB, uHueC;
uniform vec2 uBankA, uBankB;   // two banks of cloud that are always in the frame, on opposite sides
out vec4 outColour;
${NOISE}
const float BRIGHTEST = 0.045;   // of linear light, which no cloud passes
float cloud(vec2 p, int k) {
  p = mat2(0.8, 0.6, -0.6, 0.8) * p;
  return 0.52 * field(vec3(p, uClock), k) + 0.26 * field(vec3(p * 2.1 + 7.0, 1.4 * uClock), k + 1)
    + 0.14 * field(vec3(p * 4.4 + 3.0, 2.0 * uClock), k + 2) + 0.08 * field(vec3(p * 9.0 + 1.0, 2.6 * uClock), k + 3);
}
void main() {
  vec2 p = (gl_FragCoord.xy * uStep - 0.5 * uSize) / uSize.y;
  p.y = -p.y;
  vec2 flat_ = p;
  float c = cos(uRoll), s = sin(uRoll);
  p = mat2(c, -s, s, c) * p + uFloat;
  // The noises' cells are turned against the frame, or their sides would show as upright and level edges.
  const mat2 ASKEW = mat2(0.88, 0.47, -0.47, 0.88);
  vec2 slant = ASKEW * p * 1.3;
  vec2 bent = p + 0.9 * (vec2(field(vec3(slant, uClock), 20), field(vec3(slant + 5.0, uClock), 21)) - 0.5);
  bent += 0.35 * (vec2(field(vec3(bent * 3.1, uClock), 22), field(vec3(bent * 3.1 + 5.0, uClock), 23)) - 0.5);
  float a = cloud(bent * 0.8, 30), b = cloud(bent + 11.0, 40), d = cloud(bent * 0.9 - 9.0, 50);
  vec3 light = uHueA * smoothstep(0.46, 0.78, a) + uHueB * smoothstep(0.5, 0.8, b) + uHueC * smoothstep(0.5, 0.8, d);
  light *= smoothstep(0.36, 0.66, field(vec3(p * 0.75 + 31.0, 0.7 * uClock), 70));   // wide stretches with nothing in them
  // The banks are torn where they fall off. They are not bent as the fields are, which pressed them into bars with straight ends.
  float bankA = length(flat_ - uBankA) + 1.25 * (cloud(flat_ * 2.4 + 3.0, 80) - 0.5), bankB = length(flat_ - uBankB) + 1.25 * (cloud(flat_ * 2.4 + 3.0, 90) - 0.5);
  light += uHueA * smoothstep(0.64, -0.3, bankA) * (1.4 + 0.6 * b) + uHueB * smoothstep(0.64, -0.3, bankB) * (1.4 + 0.6 * a);
  float most = max(light.r, max(light.g, light.b));
  light *= BRIGHTEST * (1.0 - exp(-most / BRIGHTEST)) / max(most, 1e-5);   // where clouds lie over one another they stay dim
  outColour = vec4(light, smoothstep(0.25, 0.75, cloud(bent * 2.2 + 23.0, 60)));
}`;

// How far the opening's edge is moved in or out, over the scene's own plane from -SPAN to SPAN of its half size: -0.5 to 0.5.
const SPAN = 1.7, EDGE = 64;
const TORN = `
uniform float uAspect, uClock;
out vec4 outColour;
${NOISE}
void main() {
  vec2 p = (gl_FragCoord.xy / ${EDGE.toFixed(1)} * 2.0 - 1.0) * ${SPAN} * vec2(uAspect, 1.0);
  float n = 0.55 * field(vec3(p * 1.3, uClock), 100) + 0.3 * field(vec3(p * 3.1 + 7.0, 1.5 * uClock), 101) + 0.15 * field(vec3(p * 7.0 + 3.0, 2.2 * uClock), 102);
  outColour = vec4(clamp(1.7 * (n - 0.5), -0.5, 0.5), 0.0, 0.0, 1.0);
}`;

// The scene's light as a whole, one value for the frame: the eye opens to a dark scene, by up to 2.4 times, and half the hue is kept.
const WHOLE = `
uniform sampler2D uGlow;
out vec4 outColour;
const vec3 LUMINANCE = vec3(0.2126, 0.7152, 0.0722);
void main() {
  vec2 size = vec2(textureSize(uGlow, 0));
  vec3 all = vec3(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) all += texelFetch(uGlow, ivec2((vec2(i, j) * 0.2 + 0.2) * size), 0).rgb / 16.0;
  all *= clamp(sqrt(0.16 / max(dot(all, LUMINANCE), 1e-4)), 1.0, 2.4);
  outColour = vec4(mix(vec3(dot(all, LUMINANCE)), all, 0.5), 1.0);
}`;

const slots = [0, 1, 2, 3];
const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uGlow;     // the scene blurred, in linear light, uStep times smaller
uniform sampler2D uClouds;
uniform sampler2D uTorn;     // how far the opening's edge is moved, over the scene's plane
uniform sampler2D uAll;      // one pixel: the scene's light as a whole
uniform vec2 uSize, uAt;     // the frame in pixels; where the scene's middle is, in heights from the frame's middle
uniform float uStep, uShown, uGone, uSoft, uCloudy;
uniform vec3 uAcross, uDown; // the scene's own axes, as it is turned
${slots.map((i) => `uniform vec3 uPlace${i}, uForm${i}, uMood${i};   // x, y, turn; half width, half length, blur; kind, how far there, before the scene`).join('\n')}
out vec4 outColour;
${COLOUR_GLSL}
const float TEARS = 0.5;    // how far the opening's edge is torn, out and in together, in halves of the scene
const float TAKES = 0.4;     // how much of the clouds' light a great shape's unlit side takes
const vec3 NOTHING = vec3(0.0012, 0.0014, 0.002);   // the light where nothing is
const float EYE = 1.5;       // how far the eye is from the frame, in heights
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }

vec4 read(sampler2D from, vec2 q) {
  ivec2 top = textureSize(from, 0) - 1;
  q -= 0.5;
  ivec2 i = ivec2(floor(q));
  vec2 f = fract(q);
  vec4 a = texelFetch(from, clamp(i, ivec2(0), top), 0), b = texelFetch(from, clamp(i + ivec2(1, 0), ivec2(0), top), 0);
  vec4 c = texelFetch(from, clamp(i + ivec2(0, 1), ivec2(0), top), 0), d = texelFetch(from, clamp(i + 1, ivec2(0), top), 0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec4 smoothly(sampler2D from, vec2 at) { return read(from, at * uSize / uStep); }

float box(vec2 p, vec2 half_) { vec2 d = abs(p) - half_; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
// How far a point is outside a shape, below 0 within it. 'form' is its half width and half length.
float outside(vec2 p, vec2 form, int kind) {
  if (kind == 0) {
    float head = box(vec2(p.x, abs(p.y) - form.y + 0.09 * form.y), vec2(1.45 * form.x, 0.09 * form.y));
    return min(box(p, form * vec2(1.0 - 0.12 * p.y / form.y, 1.0)), head);
  }
  if (kind == 1) { float round_ = 0.6 * form.x; return box(p, form - round_) - round_; }
  if (kind == 2) {
    vec2 round_ = vec2(0.42, 1.0) * form.y, q = p / round_;
    float k = length(q);
    return abs((k - 1.0) * k / max(length(q / round_), 1e-4)) - form.x;
  }
  // Four blocks, each higher than the one before it and set back from its edge. All of them stand on the ground, so that no seam
  // is seen where one ends.
  float d = 1e3;
  for (int i = 0; i < 4; i++) {
    float n = float(i), high = 0.27 + 0.25 * n;
    d = min(d, box(p - vec2(0.75 * n * form.x, (high - 1.02) * form.y), vec2((3.0 - 0.75 * n) * form.x, high * form.y)));
  }
  return d;
}

// A great shape at a point: how much of what is behind it it hides, and the light it gives back.
vec4 great(vec2 p, vec3 place, vec3 form, vec3 mood, vec3 lit, vec3 beside) {
  if (mood.y <= 0.0) return vec4(0.0);
  float c = cos(place.z), s = sin(place.z);
  mat2 turn = mat2(c, -s, s, c);
  vec2 from = p - place.xy, q = turn * from;
  if (length(from) > 1.1 * form.y + 3.2 * form.x + 8.0 * form.z) return vec4(0.0);
  int kind = int(mood.x);
  float d = outside(q, form.xy, kind), blur = form.z, whole = smoothstep(blur, -blur, d);
  if (whole <= 0.0) return vec4(0.0);
  // How its surface leans here, as a round body's: 0 where it faces the viewer, and 1 long at its outline.
  vec2 leans;
  if (kind == 0) {
    // Its foot and head are wider blocks, each round over its own width; the one passes into the other over the blur.
    float block = smoothstep(0.82 * form.y - 1.5 * blur, 0.82 * form.y + 1.5 * blur, abs(q.y));
    leans = vec2(clamp(q.x / (form.x * mix(1.0 - 0.12 * q.y / form.y, 1.45, block)), -1.0, 1.0), 0.0);
  }
  else if (kind == 1) { leans = q * abs(q) / (form.xy * form.xy); leans /= max(length(leans), 1.0); }   // nothing along its axes, so no line down its middle
  else {
    // Taken over a wide step, so that no crease is seen where two of its outlines are as near.
    float wide = kind == 3 ? max(blur, 0.8 * form.x) : blur;
    vec2 h = vec2(wide, 0.0);
    leans = vec2(outside(q + h.xy, form.xy, kind) - outside(q - h.xy, form.xy, kind), outside(q + h.yx, form.xy, kind) - outside(q - h.yx, form.xy, kind)) / (2.0 * wide);
    leans *= clamp(1.0 + d / form.x, 0.0, 1.0);
  }
  // The scene lights the whole side that is turned to it. One beyond the scene is lit from the front as well, and one before
  // it a little from behind. What is turned away takes TAKES of the colour of the clouds round it: a darker body in the same air.
  vec2 toScene = uAt - p;
  float far = length(toScene), beyond = mix(0.45, -0.1, mood.z);
  float turned = clamp(dot(leans, turn * toScene / max(far, 1e-3)) + beyond * sqrt(max(1.0 - dot(leans, leans), 0.0)), 0.0, 1.0);
  far = max(far - 0.45 * uShown, 0.0);
  // The clouds are read here and halfway to the shape's middle, so that they lie on it smeared and are not seen through it.
  vec2 half_ = mix(p, place.xy, 0.5) * uSize.y / uSize;
  vec3 air = NOTHING + TAKES * uCloudy * 0.5 * (beside + smoothly(uClouds, vec2(0.5 + half_.x, 0.5 - half_.y)).rgb);
  return vec4((lit * turned / (1.0 + 11.0 * far * far) + air) * whole, whole) * mood.y;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uSize.y;
  p.y = -p.y;                // up is up; a picture's rows run down
  float aspect = uSize.x / uSize.y;
  vec4 mist = smoothly(uClouds, gl_FragCoord.xy / uSize);
  // Where this pixel's ray meets the scene's plane, in halves of the scene's width and height.
  vec3 ray = vec3(p, EYE), middle = vec3(uAt, EYE) / uShown, face = cross(uAcross, uDown);
  vec3 met = ray * dot(middle, face) / dot(ray, face) - middle;
  vec2 q = vec2(dot(met, uAcross), dot(met, uDown));
  vec2 at = q / vec2(0.5 * aspect, 0.5);
  // The opening the scene is seen through: round, torn and slowly changing, its light falling off over 'uSoft'. 'uGone' is how
  // far the dark has come in, and the tear grows with it: from CLOSES on it is whole. A second, wider mask closes it before the scene's own edge, wherever the first is torn outward.
  float tear = read(uTorn, (at / ${SPAN} * 0.5 + 0.5) * ${EDGE.toFixed(1)}).r, still = 1.1 * (1.0 - uGone);
  float r = pow(pow(abs(at.x), 2.2) + pow(abs(at.y), 2.2), 1.0 / 2.2) + TEARS * tear * uGone * uGone - still;
  float open = 1.0 - smoothstep(0.89 - 0.32 * uSoft, 0.89 + 0.32 * uSoft, r);
  open *= 1.0 - smoothstep(0.88 - 0.29 * uSoft, 1.0, pow(dot(at * at, at * at), 0.25) - still);
  open *= mix(1.0, open, uGone);   // the eye sees a light fade evenly when it falls as its square
  vec3 blurred = smoothly(uGlow, clamp(vec2(at.x, -at.y) * 0.5 + 0.5, 0.0, 1.0)).rgb;
  vec3 all = texelFetch(uAll, ivec2(0), 0).rgb;
  vec3 dark = NOTHING + mist.rgb * uCloudy;
  // The light a great shape takes nearest the scene: about 0.1, for a dark scene somewhat less, and none from a black one.
  float strong = dot(all, LUMINANCE);
  vec3 lit = all * 0.14 / (strong + 0.05);
  dark += all * 0.07 * exp(-2.6 * max(length(at) - 0.5, 0.0) * uShown) * mist.a;
  vec4 s0 = great(p, uPlace0, uForm0, uMood0, lit, mist.rgb), s1 = great(p, uPlace1, uForm1, uMood1, lit, mist.rgb);
  vec4 s2 = great(p, uPlace2, uForm2, uMood2, lit, mist.rgb), s3 = great(p, uPlace3, uForm3, uMood3, lit, mist.rgb);
  // From the furthest to the nearest, with the scene among them.
  vec3 seen = dark;
  ${slots.map((i) => `if (uMood${i}.z < 0.5) seen = seen * (1.0 - 0.93 * s${i}.a) + s${i}.rgb;`).join('\n  ')}
  if (open > 0.0) {
    vec2 centre = vec2(q.x, -q.y) * uSize.y + 0.5 * uSize;
    vec3 sum = vec3(0.0);
    ivec2 top = ivec2(uSize) - 1;
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
      vec2 here = centre + ((vec2(i, j) + 0.5) / 4.0 - 0.5) / uShown;
      sum += srgbToLinear(texelFetch(uImage, clamp(ivec2(floor(here)), ivec2(0), top), 0).rgb);
    }
    vec3 scene = mix(blurred, sum / 16.0, smoothstep(0.02, 0.45, open));
    seen = mix(seen, scene, open);
  }
  ${slots.map((i) => `if (uMood${i}.z >= 0.5) seen = seen * (1.0 - 0.5 * s${i}.a) + s${i}.rgb;`).join('\n  ')}
  float dither = (hash(gl_FragCoord.xy + 17.0) + hash(gl_FragCoord.yx + 71.0) - 1.0) / 255.0;
  outColour = vec4(clamp(linearToSrgb(clamp(seen, 0.0, 1.0)) + dither * (1.0 - open), 0.0, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;

const TURN = 2 * Math.PI;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
/** A number from 0 to 1 that hangs on the seed, a count and a place in a list. */
const chance = (seed, n, k) => grainHash(n, 0, 0, seed, k) / 2 ** 32;

/** The part of its size the scene is drawn at. */
export const shown = (distance) => 1 - (SHRINKS * Math.max(0, distance - CLOSES)) / (1 - CLOSES);
/** How much of `drift` moves the scene: none until the dark has closed round it, or its own edge would be seen. */
const loose = (distance) => smooth(CLOSES, 0.6, distance);

/** The slow swings, their periods in seconds: none a multiple of another. */
export const PERIODS = { yaw: 29, pitch: 41, roll: 47, across: 37, up: 23, floatAcross: 71, floatUp: 97, bank: 83 };
const swing = (what, seconds, seed) => Math.sin(TURN * (seconds / PERIODS[what] + chance(seed, Object.keys(PERIODS).indexOf(what), 1)));

/** Where the scene hangs at `seconds`: `at` in frame heights from the middle (up is above 0), and its turns in radians. */
export function hangs(distance, drift, seconds, seed, aspect = 16 / 9) {
  const much = loose(distance), way = TURN * chance(seed, 0, 2), wide = Math.min(1, aspect);
  const radians = (degrees) => (degrees * Math.PI * much * drift) / 180;
  return {
    size: shown(distance),
    at: [
      much * wide * (0.06 * Math.cos(way) + 0.1 * drift * swing('across', seconds, seed)),
      much * (0.05 * Math.sin(way) + 0.06 * drift * swing('up', seconds, seed)),
    ],
    yaw: radians(21) * swing('yaw', seconds, seed),
    pitch: radians(13) * swing('pitch', seconds, seed),
    roll: radians(15) * swing('roll', seconds, seed),
  };
}

/** The scene's own axes, across and up, once turned. */
export function axes({ yaw, pitch, roll }) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const across = [cy, 0, sy], up = [-sy * sp, cp, cy * sp];
  return [across.map((v, i) => cr * v + sr * up[i]), across.map((v, i) => cr * up[i] - sr * v)];
}

/** How far the view has floated at `seconds`, in seconds of an even float: its speed swells and fades between 0.35 and 1.65. */
const floated = (seconds) => seconds + 0.35 * (17 / TURN) * Math.sin((TURN * seconds) / 17) + 0.3 * (27 / TURN) * Math.sin((TURN * seconds) / 27 + 1);

/** The seconds from one great shape to the next, and how much later than its turn one may begin. */
const EVERY = 9, LATE = 3;
/** Great shape `n`: what it is, when it begins and ends, and how long it takes to come and to go. */
export function shapeOf(n, seed) {
  const u = (k) => chance(seed, n, 10 + k);
  const near = mix(0.8, 1.45, u(2));
  // Every four in a row are one of each, in an order of their own.
  const four = Math.floor(n / 4), order = [0, 1, 2, 3].sort((a, b) => chance(seed, 4 * four + a, 9) - chance(seed, 4 * four + b, 9));
  return {
    kind: order[n - 4 * four],
    begins: EVERY * n + LATE * u(0),
    lasts: mix(30, 33, u(1)),
    fades: mix(5, 8, u(3)),
    late: n % 4 === 2 || n % 4 === -2,   // one in four is there only toward the top of `distance`
    near,
    before: near > 1.15,
    // The view veers slowly, so the shapes come by from much the same way for a while, and one after another on either side.
    heading: TURN * (chance(seed, 0, 4) + n * 0.07 + 0.08 * u(4)),
    off: mix(0.45, 0.8, u(5)) * (near > 1.15 ? 1.2 : 1) * (n % 2 ? 1 : -1),
    turn: u(7),
    spins: mix(-0.012, 0.012, u(8)),
    long: mix(0.68, 0.9, u(9)),
    wide: u(10),
  };
}

/** The great shapes at `seconds`, the furthest first: three or four, one at most of them `late`, each with its place, its turn, its size and how far it is there. */
export function shapesAt(seconds, drift, seed) {
  const list = [];
  const last = Math.floor(seconds / EVERY);
  for (let n = last - 3; n <= last; n++) {
    const one = shapeOf(n, seed), age = seconds - one.begins;
    if (age <= 0 || age >= one.lasts) continue;
    const along = 0.075 * one.near * drift * (floated(seconds) - floated(one.begins + 0.5 * one.lasts));
    const [c, s] = [Math.cos(one.heading), Math.sin(one.heading)];
    const long = one.long * one.near;
    // Half the width, and how far each kind leans.
    const wide = [mix(0.1, 0.15, one.wide), mix(0.2, 0.32, one.wide), mix(0.1, 0.14, one.wide), mix(0.13, 0.18, one.wide)][one.kind] * one.near;
    const lean = [mix(-0.35, 0.35, one.turn), mix(0.3, 0.8, one.turn) * (one.off < 0 ? -1 : 1), mix(-0.9, 0.9, one.turn), mix(-0.3, 0.3, one.turn)][one.kind];
    list.push({
      n,
      kind: one.kind,
      there: smooth(0, one.fades, age) * smooth(0, one.fades, one.lasts - age),
      late: one.late,
      near: one.near,
      before: one.before,
      at: [c * along - s * one.off, s * along + c * one.off],
      turn: lean + drift * one.spins * (age - 0.5 * one.lasts),
      long: one.kind === 2 ? 0.95 * long : long,
      wide,
      blur: 0.034 + 0.05 * Math.abs(one.near - 0.95),
    });
  }
  return list.sort((a, b) => a.near - b.near);
}

/** The version's hues, in linear light at their brightest: three of a set that sit together. */
const HUES = [
  [[0.010, 0.018, 0.045], [0.026, 0.012, 0.040], [0.006, 0.026, 0.030]], // indigo, plum, teal
  [[0.006, 0.026, 0.032], [0.010, 0.016, 0.042], [0.030, 0.018, 0.010]], // teal, indigo, rust
  [[0.032, 0.012, 0.022], [0.014, 0.012, 0.040], [0.030, 0.019, 0.009]], // wine, violet, rust
  [[0.010, 0.026, 0.018], [0.008, 0.020, 0.036], [0.022, 0.014, 0.034]], // moss, slate, plum
];
/** The middle of the first bank of cloud, in frame heights from the frame's middle. The second is as far off on the other side. */
export function bankAt(drift, seconds, seed, aspect) {
  const round = TURN * chance(seed, 0, 5) + 0.9 * drift * swing('bank', seconds, seed);
  return [0.36 * aspect * Math.cos(round), 0.33 * Math.sin(round)];
}
export const huesOf = (seed) => HUES[Math.floor(4 * chance(seed, 0, 3))];

export default {
  name: 'adrift',
  prototype: true,
  title: 'Adrift in an endless dark',
  index: 'https://effectindex.com/effects/visual-disconnection', // the entry it draws after
  flicker: false,
  built_to: 'The Effect Index\'s entry on visual disconnection and PsychonautWiki\'s page of the same name, which describe a vast dark chamber that one floats through, with great shapes in it (described). Every figure is guessed.',
  summary: 'The dark closes round the scene, which then hangs small and far away in it, turning slowly as if you floated. Dim clouds and enormous blurred shapes pass, lit by the scene alone.',
  params: [
    { name: 'distance', low: 0, high: 1, default: 0, does: 'How far off the scene is. Up to 0.35 the dark comes in from the edges, and from there the scene grows smaller, to a quarter of its size at 1. At 0 nothing changes.', strength: true },
    { name: 'drift', low: 0, high: 1, default: 0.8, does: 'How far the view floats and tilts, always at the same slow pace.' },
    { name: 'clouds', low: 0, high: 1, default: 1, does: 'How strong the dim colour of the clouds is. At 0 the dark is black.' },
    { name: 'shapes', low: 0, high: 1, default: 1, does: 'How strong the great shapes are that pass in the dark.' },
    { name: 'soft', low: 0.1, high: 1, default: 0.75, does: 'How wide the scene\'s edge dissolves, as a part of half its size.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const copy = gpu.program('adrift/copy', COPY);
    const small = gpu.program('adrift/small', SMALL);
    const blur = gpu.program('adrift/blur', blurPass(false));
    const clouds = gpu.program('adrift/clouds', CLOUDS);
    const torn = gpu.program('adrift/torn', TORN);
    const whole = gpu.program('adrift/whole', WHOLE);
    const draw = gpu.program('adrift/draw', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const distance = Math.min(1, Math.max(0, values.distance));
        if (distance === 0) { gpu.pass({ program: copy, inputs: { uImage: input }, target: output }); return; }
        const seconds = info?.seconds ?? 0;
        const step = Math.max(1, Math.round(height / 72));
        const [w, h] = [Math.ceil(width / step), Math.ceil(height / step)];
        const first = gpu.acquire(w, h, 'rgba32f'), second = gpu.acquire(w, h, 'rgba32f'), sky = gpu.acquire(w, h, 'rgba32f');
        gpu.pass({ program: small, inputs: { uImage: input }, uniforms: { uStep: step }, target: first });
        const k = kernelOf((0.035 * height) / step);
        const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
        gpu.pass({ program: blur, inputs: { uImage: first }, uniforms: { ...shared, uStep: [1, 0] }, target: second });
        gpu.pass({ program: blur, inputs: { uImage: second }, uniforms: { ...shared, uStep: [0, 1] }, target: first });
        const scene = hangs(distance, values.drift, seconds, seed, width / height);
        const floats = [0.5, 0.35].map((far, i) => values.drift * far * swing(i ? 'floatUp' : 'floatAcross', seconds, seed) + 0.4 * scene.at[i]);
        const [hueA, hueB, hueC] = huesOf(seed);
        const bank = bankAt(values.drift, seconds, seed, width / height);
        gpu.pass({
          program: clouds,
          uniforms: { uSize: [width, height], uStep: step, uRoll: 0.7 * scene.roll, uClock: 0.018 * seconds, uFloat: floats, uSeed: seed, uHueA: hueA, uHueB: hueB, uHueC: hueC, uBankA: bank, uBankB: [-bank[0], -bank[1]] },
          target: sky,
        });
        const edge = gpu.acquire(EDGE, EDGE, 'rgba32f'), all = gpu.acquire(1, 1, 'rgba32f');
        gpu.pass({ program: torn, uniforms: { uAspect: Math.min(4, Math.max(0.25, width / height)), uClock: 0.03 * seconds, uSeed: seed }, target: edge });
        gpu.pass({ program: whole, inputs: { uGlow: first }, target: all });
        const [across, up] = axes(scene);
        const uniforms = {
          uSize: [width, height], uStep: step, uAt: scene.at, uShown: scene.size, uAcross: across, uDown: up,
          uGone: Math.min(1, distance / CLOSES) ** 0.6, uSoft: values.soft, uCloudy: values.clouds,
        };
        const list = shapesAt(seconds, values.drift, seed), strong = values.shapes * smooth(CLOSES - 0.05, 0.6, distance);
        for (let i = 0; i < 4; i++) {
          const one = list[i];
          uniforms[`uPlace${i}`] = one ? [one.at[0] + 0.5 * one.near * scene.at[0], one.at[1] + 0.5 * one.near * scene.at[1], one.turn + 0.7 * scene.roll] : [0, 0, 0];
          uniforms[`uForm${i}`] = one ? [one.wide, one.long, one.blur] : [1, 1, 1];
          uniforms[`uMood${i}`] = one ? [one.kind, strong * one.there * (one.late ? smooth(0.74, 0.95, distance) : 1), one.before ? 1 : 0] : [0, 0, 0];
        }
        gpu.pass({ program: draw, inputs: { uImage: input, uGlow: first, uClouds: sky, uTorn: edge, uAll: all }, uniforms, target: output });
        gpu.release(first);
        gpu.release(second);
        gpu.release(sky);
        gpu.release(edge);
        gpu.release(all);
      },
      dispose() {},
    };
  },
};
