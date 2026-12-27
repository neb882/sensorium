// Melting, a page prototype (FX-83): whole things in the picture swell and sink about their own middles, each in its own time,
// and slump downward like warm wax, while the wall, the sky or the ground behind them stands still. The Effect Index's entry
// is `drifting`, of which breathing and melting are kinds; the effect built under that name moves the picture in patches that
// know nothing of what is in it. It is built to docs/REFERENCES.md, the fourth batch, and to replies 040 (a bush that swells
// more up and down than sideways) and 048 (planks that sag by 1 to 2.5 percent beside posts that stay straight). Every figure
// here is guessed.
//
// How things are found. No trained model: a thing is what is enclosed by edges and unlike what lies open. All of it is
// worked out on the card, on a small copy of the picture FIELD_HEIGHT rows high, and nothing is read back.
//   1. FIELD, FLAT: the picture averaged down and smoothed within its edges, so that a surface is one colour.
//   2. ENCLOSED: how many of 24 ways out of a place meet an edge within `size`.
//   3. THING: an enclosed place is a thing unless its colour is that of what lies open at its height or above, which is a
//      wall or a sky seen between things. A chair on a carpet of its own colour is still a thing: the carpet is below it.
//   4. TIDY: holes are closed among neighbours of one colour.
//   5. MIDDLE: the middle and the height of the thing each place belongs to, by moving to the mean of what is like it.
//   6. SHAPE: from the blurred outline, the way out of the thing at each place (about 1 at a rim, 0 in the middle and from
//      about 0.13 of the height outside), how far it can slump, and which of four clocks it goes by, chosen by where its
//      middle stands in the scene, so that one thing breathes as one.
//   7. CUT: the outline again at up to CUT_HEIGHT rows, after the picture's own colours.
//
// How it is drawn. Each pixel looks back along the move for what has come to it. If that is part of a thing, the thing is
// drawn there, over whatever was behind. If not, the pixel shows what is behind: still where a rim comes over it, and
// stretched after the rim where the rim draws back, so that nothing is left bare. Where a rim is no edge in the picture
// (moss that fades into moss) both sides move together and there is no seam.
//
// In time. The breath and the slump are worked out from the clock alone. What is found is eased from frame to frame (EASED),
// carried with the scene by `info.moved`, so that a thing that comes or goes in a video does so over about a second. The
// first frame, a jump in time and a change of `size` take what is found whole, and on a still picture what is kept equals
// what is found, so that any frame is the same reached at once or after others.
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { movedOf } from '../lib/follow.js';
import { ADAPT_GLSL, meanLightness } from '../lib/adapt.js';
import { AT_GLSL } from '../lib/textured.js';

export const prototype = true;

export const FIELD_HEIGHT = 180;   // rows of the small copy that things are found on
const CUT_HEIGHT = 360;           // rows of the copy their outlines are cut on
const FLATTEN = [1, 2, 4, 3, 2, 1];  // the steps of the edge-keeping smoothing, in small pixels

// The picture averaged down, as lightness and two axes of colour (Oklab's), the colour counted for more than the light.
const FIELD = `
uniform sampler2D uImage;
uniform sampler2D uMean;
uniform float uScale;
out vec4 outColour;
${COLOUR_GLSL}
${ADAPT_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 first = ivec2(floor(floor(gl_FragCoord.xy) * uScale));
  ivec2 last = min(size, max(first + 1, ivec2(floor((floor(gl_FragCoord.xy) + 1.0) * uScale))));
  first = min(first, last - 1);
  vec3 sum = vec3(0.0);
  for (int y = first.y; y < last.y; y++) for (int x = first.x; x < last.x; x++) sum += srgbToLinear(texelFetch(uImage, ivec2(x, y), 0).rgb);
  sum /= float((last.x - first.x) * (last.y - first.y));
  vec3 lms = pow(max(vec3(0.0), vec3(dot(sum, vec3(0.4122, 0.5363, 0.0515)), dot(sum, vec3(0.2119, 0.6807, 0.1074)), dot(sum, vec3(0.0883, 0.2817, 0.6300)))), vec3(1.0 / 3.0));
  lms *= adaptGain(texelFetch(uMean, ivec2(0), 0).r, 1.0);
  outColour = vec4(dot(lms, vec3(0.2105, 0.7936, -0.0041)), 2.0 * dot(lms, vec3(1.9780, -2.4286, 0.4506)), 2.0 * dot(lms, vec3(0.0259, 0.7828, -0.8087)), 1.0);
}`;

// One round of smoothing that keeps edges: the mean of 5 by 5 points uStep apart, those of another colour left out.
const FLAT = `
uniform sampler2D uImage;
uniform int uStep;
uniform float uSpread;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uImage, 0) - 1;
  vec4 own = texelFetch(uImage, here, 0), sum = vec4(0.0);
  float total = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec4 near = texelFetch(uImage, clamp(here + uStep * ivec2(x, y), ivec2(0), last), 0);
    vec3 off = (near.rgb - own.rgb) / uSpread;
    float w = exp(-0.35 * float(x * x + y * y) - 0.5 * dot(off, off));
    sum += w * near;
    total += w;
  }
  outColour = sum / total;
}`;

// How enclosed a place is (a), 0 to 1: of 24 ways out from it, how many meet an edge within uReach. A way that leaves the
// frame has met none. A slow change of light along a wall is no edge.
const ENCLOSED = `
uniform sampler2D uImage;
uniform float uReach;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), size = textureSize(uImage, 0);
  vec3 own = texelFetch(uImage, here, 0).rgb;
  float met = 0.0;
  for (int k = 0; k < 24; k++) {
    float angle = 6.2831853 * (float(k) + 0.5) / 24.0;
    vec2 way = vec2(cos(angle), sin(angle));
    vec3 before = own;
    float risen = 0.0;
    for (float r = 1.5; r <= uReach; r += 1.0 + 0.09 * r) {
      ivec2 p = here + ivec2(round(r * way));
      if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, size))) {
        if (p.y < 0) risen = max(risen, 0.10);
        break;
      }
      vec3 now = texelFetch(uImage, p, 0).rgb;
      risen += max(0.0, length(now - before) - 0.012);
      before = now;
      if (risen > 0.14) break;
    }
    met += smoothstep(0.06, 0.14, risen);
  }
  outColour = vec4(own, met / 24.0);
}`;

const THING = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), size = textureSize(uImage, 0);
  vec4 own = texelFetch(uImage, here, 0);
  float same = 0.0, total = 0.0;
  for (int y = -9; y <= 0; y++) for (int x = 0; x < 28; x++) {
    float dy = 0.054 * float(y);
    ivec2 p = ivec2((float(x) + 0.5) / 28.0 * float(size.x), float(here.y) + dy * float(size.y));
    if (p.y < 0 || p.y >= size.y) continue;
    vec4 near = texelFetch(uImage, p, 0);
    vec3 off = (near.rgb - own.rgb) / 0.07;
    if (off.r < 0.0) off.r *= 0.4;   // lighter than what lies open above it, as a sky is toward the horizon
    float w = exp(-0.5 * dy * dy / 0.05) * (0.01 + 1.0 - smoothstep(0.35, 0.65, near.a));
    same += w * exp(-0.5 * dot(off, off));
    total += w;
  }
  same /= total;
  outColour = vec4(own.rgb, smoothstep(0.5, 0.7, own.a) * (1.0 - smoothstep(0.17, 0.3, same)));
}`;

// One round of tidying: how far a place is a thing (a) becomes that of its neighbours of its own colour, so that holes close.
const TIDY = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uImage, 0) - 1;
  vec4 own = texelFetch(uImage, here, 0);
  float sum = 0.0, total = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec4 near = texelFetch(uImage, clamp(here + uStep * ivec2(x, y), ivec2(0), last), 0);
    vec3 off = (near.rgb - own.rgb) / 0.06;
    float w = exp(-0.25 * float(x * x + y * y) - 0.5 * dot(off, off));
    sum += w * near.a;
    total += w;
  }
  outColour = vec4(own.rgb, sum / total);
}`;

const BILINEAR = `
vec4 at(sampler2D image, vec2 p) {
  ivec2 last = textureSize(image, 0) - 1;
  vec2 whole = floor(p), f = p - whole;
  ivec2 i = ivec2(whole);
  #define T(x, y) texelFetch(image, clamp(i + ivec2(x, y), ivec2(0), last), 0)
  return mix(mix(T(0, 0), T(1, 0), f.x), mix(T(0, 1), T(1, 1), f.x), f.y);
}`;

// What was kept from the frame before, read where the scene has carried it, and eased toward what this frame found by
// uShare. On a still picture the two are equal and the result is exactly either.
const EASE = `
uniform sampler2D uFound;
uniform sampler2D uKept;
uniform float uShare;
uniform vec2 uShift;
uniform vec2 uBack;
out vec4 outColour;
${BILINEAR}
void main() {
  vec2 here = floor(gl_FragCoord.xy), middle = 0.5 * vec2(textureSize(uFound, 0)) - 0.5;
  vec2 d = here - middle - uShift;
  vec4 found = texelFetch(uFound, ivec2(here), 0);
  vec4 kept = at(uKept, middle + vec2(uBack.x * d.x + uBack.y * d.y, -uBack.y * d.x + uBack.x * d.y));
  outColour = found + (1.0 - uShare) * (kept - found);
}`;

// A copy of half the size: the mean of 2 by 2.
const HALVE = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 p = 2 * ivec2(gl_FragCoord.xy), last = textureSize(uImage, 0) - 1;
  outColour = 0.25 * (texelFetch(uImage, min(p, last), 0) + texelFetch(uImage, min(p + ivec2(1, 0), last), 0)
    + texelFetch(uImage, min(p + ivec2(0, 1), last), 0) + texelFetch(uImage, min(p + 1, last), 0));
}`;

// The middle of the thing a place belongs to, as the way there (r, g), and half its height (b), all in heights: the mean
// place of what is a thing and of one colour with it, taken again about that mean until it settles. Times how far the
// place is a thing, with that in a, so that a blur can carry them past the rim.
const MIDDLE = `
uniform sampler2D uImage;
uniform float uReach;
uniform float uRows;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), size = textureSize(uImage, 0);
  vec4 own = texelFetch(uImage, here, 0);
  vec2 middle = vec2(here);
  float tall = 0.25 * uReach;
  if (own.a > 0.02) for (int turn_ = 0; turn_ < 8; turn_++) {
    vec3 sum = vec3(0.0);
    float total = 1e-5;
    for (int y = -5; y <= 5; y++) for (int x = -5; x <= 5; x++) {
      vec2 d = vec2(x, y) / 5.0;
      ivec2 p = ivec2(round(middle + uReach * d));
      if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, size))) continue;
      vec4 near = texelFetch(uImage, p, 0);
      vec3 off = (near.rgb - own.rgb) / 0.16;
      float w = near.a * exp(-1.5 * dot(d, d) - 0.5 * dot(off, off));
      sum += w * vec3(vec2(p), 0.0);
      sum.z += w * (float(p.y) - middle.y) * (float(p.y) - middle.y);
      total += w;
    }
    if (total > 0.01) { middle = sum.xy / total; tall = sqrt(sum.z / total); }
  }
  outColour = vec4(own.a * vec3((middle - vec2(here)) / uRows, 1.8 * tall / uRows), own.a);
}`;

// Where the rims are and how much of an edge the picture has there (r, g), times a tenth.
const RIM = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uImage, 0) - 1;
  #define V(x, y) texelFetch(uImage, clamp(here + ivec2(x, y), ivec2(0), last), 0)
  vec4 across = V(1, 0) - V(-1, 0), down = V(0, 1) - V(0, -1);
  float rim = length(vec2(across.a, down.a));
  float edge = smoothstep(0.06, 0.16, max(length(across.rgb), length(down.rgb)));
  outColour = vec4(rim * edge, rim, V(0, 0).a, 1.0);
}`;

const BLUR = `
uniform sampler2D uImage;
uniform ivec2 uStep;
uniform float uSigma;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uImage, 0) - 1;
  int reach = int(ceil(3.0 * uSigma));
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -reach; i <= reach; i++) {
    float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
    sum += w * texelFetch(uImage, clamp(here + i * uStep, ivec2(0), last), 0);
    total += w;
  }
  outColour = sum / total;
}`;

// What the drawing needs of each place. Part 0: the way out of the thing (r, g; about 1 long at a rim, nothing in the
// middle and far off), how far it can slump (b), and whether its rim is an edge in the picture (a). Part 1: how much the
// place goes with each of the four clocks, chosen by where the middle of its thing stands in the scene.
const SHAPE = `
uniform sampler2D uWide;
uniform sampler2D uTight;
uniform sampler2D uMiddle;
uniform float uSigmaWide;
uniform float uSigmaTight;
uniform float uRows;
uniform int uPart;
uniform int uSeed;
uniform vec2 uMoved;
uniform vec2 uInverse;
out vec4 outColour;
${HASH_GLSL}
float value(vec2 p, int k) {
  ivec2 i = ivec2(floor(p));
  vec2 f = p - floor(p);
  f = f * f * (3.0 - 2.0 * f);
  #define N(a, b) (float(grainHash(i.x + a, i.y + b, 0, uSeed, k)) / 4294967296.0)
  return mix(mix(N(0, 0), N(1, 0), f.x), mix(N(0, 1), N(1, 1), f.x), f.y);
}
vec2 slope(sampler2D image, ivec2 here) {
  ivec2 last = textureSize(image, 0) - 1;
  #define B(x, y) texelFetch(image, clamp(here + ivec2(x, y), ivec2(0), last), 0).b
  return 0.5 * vec2(B(1, 0) - B(-1, 0), B(0, 1) - B(0, -1));
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 middle = texelFetch(uMiddle, here, 0);
  vec3 to = middle.rgb / max(middle.a, 1e-4);
  if (uPart == 1) {
    vec2 centre = 0.5 * vec2(textureSize(uWide, 0));
    vec2 d = vec2(here) + to.xy * uRows - centre - uMoved;
    vec2 p = (vec2(uInverse.x * d.x + uInverse.y * d.y, -uInverse.y * d.x + uInverse.x * d.y)) / uRows / 0.22;
    vec4 w = exp(36.0 * vec4(value(p, 1), value(p, 2), value(p, 3), value(p, 4)));
    outColour = w / dot(w, vec4(1.0));
    return;
  }
  vec4 wide = texelFetch(uWide, here, 0), tight = texelFetch(uTight, here, 0);
  // Past the rim everything dies away, and is gone about 0.13 of the height from it.
  float near = smoothstep(0.03, 0.3, wide.b);
  vec2 way = -2.5 * uSigmaWide * slope(uWide, here);
  way += -1.0 * uSigmaTight * slope(uTight, here) * (1.0 - min(1.0, length(way)));
  float down = -to.y / max(to.z, 0.02);
  float held = smoothstep(-1.0, 0.35, down);
  outColour = vec4(way * near, held * near * mix(0.45, 1.0, smoothstep(0.35, 0.95, wide.b)), wide.r / max(wide.g, 1e-4));
}`;

// The outlines at a finer size (r): each point takes after the small copy's points round it that have its own colour.
const CUT = `
uniform sampler2D uFine;
uniform sampler2D uThing;
uniform float uScale;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uThing, 0) - 1;
  vec3 own = texelFetch(uFine, here, 0).rgb;
  vec2 p = (vec2(here) + 0.5) / uScale - 0.5;
  ivec2 i = ivec2(floor(p + 0.5));
  float sum = 0.0, total = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec4 near = texelFetch(uThing, clamp(i + ivec2(x, y), ivec2(0), last), 0);
    vec2 d = vec2(i + ivec2(x, y)) - p;
    vec3 off = (near.rgb - own) / 0.09;
    float w = exp(-0.4 * dot(d, d)) * (exp(-0.5 * dot(off, off)) + 0.002);
    sum += w * near.a;
    total += w;
  }
  outColour = vec4(sum / total, 0.0, 0.0, 1.0);
}`;

const DRAW = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform sampler2D uShape;
uniform sampler2D uClocks;
uniform sampler2D uCut;
uniform float uShapeScale;
uniform float uCutScale;
uniform float uHeight;
uniform float uSwell;
uniform float uSag;
uniform float uDrips;
uniform vec2 uBreath01;
uniform vec2 uBreath23;
uniform vec2 uSlump01;
uniform vec2 uSlump23;
uniform int uSeed;
uniform vec2 uMoved;
uniform vec2 uInverse;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
${WARP_GLSL}
${AT_GLSL}
// Tongues along a line, 0 to 1: a few long ones among short.
float tongues(float x) {
  float i = floor(x), f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  #define C(a) (float(grainHash(int(i) + a, 0, 0, uSeed, 9)) / 4294967296.0)
  float v = mix(C(0), C(1), f);
  return v * v;
}
float cut(vec2 p) { return at(uCut, (p + 0.5) / uCutScale - 0.5).r; }
// How far what is drawn at p has moved, in pixels.
vec2 carried(vec2 p) {
  vec2 q = (p + 0.5) / uShapeScale - 0.5;
  vec4 shape = at(uShape, q), clocks = at(uClocks, q);
  float breath = dot(clocks, vec4(uBreath01, uBreath23)), slump = dot(clocks, vec4(uSlump01, uSlump23));
  vec2 d = p - 0.5 * vec2(textureSize(uImage, 0)) - uMoved;
  float along = (uInverse.x * d.x + uInverse.y * d.y) / uHeight;
  float drip = uDrips * slump * max(0.0, shape.g) * tongues(along / 0.028);
  return uHeight * (0.04 * uSwell * breath * shape.rg + vec2(0.0, 0.06 * uSag * shape.b * (slump + drip)));
}
void main() {
  vec2 here = floor(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, ivec2(here), 0).rgb;
  vec2 from = here, by = vec2(0.0);
  for (int i = 0; i < 6; i++) { by = carried(from); from = here - by; }
  if (dot(by, by) < 0.0004) { outColour = vec4(own, 1.0); return; }
  vec4 shape = at(uShape, (from + 0.5) / uShapeScale - 0.5);
  vec2 out_ = shape.rg / (length(shape.rg) + 1e-4);
  // Behind: still where the thing comes over it, and stretched after the rim where the thing draws back or has left the
  // place bare. Where the rim is no edge in the picture there is nothing to come over, and both go together.
  float back = smoothstep(0.0, 0.5, -dot(by, out_) / length(by));
  float e = 0.005 * uHeight;
  float was = max(cut(here), max(max(cut(here + vec2(e, 0.0)), cut(here - vec2(e, 0.0))), max(cut(here + vec2(0.0, e)), cut(here - vec2(0.0, e)))));
  back = max(back, smoothstep(0.05, 0.25, was));
  vec2 behind = here - by * mix(1.0, back, shape.a);
  float thing = smoothstep(0.32, 0.48, cut(from));
  vec3 light = thing > 0.0 ? filterMirrored(uLinear, from) : vec3(0.0);
  if (thing < 1.0) light = mix(filterMirrored(uLinear, behind), light, thing);
  outColour = vec4(clamp(linearToSrgb(clamp(light, 0.0, 1.0)), 0.0, 1.0), 1.0);
}`;

const SAME = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;

const CLOCKS = [1, 0.87, 0.75, 0.64]; // the four clocks' speeds, as parts of `speed`
const EASED = 0.35;                   // seconds for what is kept to go two thirds of the way to what is found

/** Where each clock stands at `seconds`: the breath, -1 to 1, and the slump, 0 to 1, at two fifths of the pace. */
export function clocksAt(seconds, speed) {
  const turn = (rate, start) => { const t = rate * seconds + start; return 2 * Math.PI * (t - Math.floor(t)); };
  return {
    breath: CLOCKS.map((c, i) => Math.sin(turn(c * speed, 0.05 + 0.29 * i))),
    slump: CLOCKS.map((c, i) => 0.5 - 0.5 * Math.cos(turn(0.4 * c * speed, 0.12 + 0.23 * i))),
  };
}

export default {
  name: 'melting',
  prototype: true,
  title: 'Things that swell and sag',
  index: 'https://effectindex.com/effects/drifting',
  flicker: false,
  built_to: 'the fourth batch of docs/REFERENCES.md and replies 040 and 048 in docs/exchange/, by a second model',
  // Read at the scene's point (`info.moved`). On a fast move things swell and sag less, by a third of the most (DR-28).
  follows: true,
  dims: 0.33,
  carries: ['swell', 'sag'],
  summary: 'Whole things swell and shrink in their own time and slump like warm wax, while what is behind them stands still.',
  params: [
    { name: 'swell', low: 0, high: 1, default: 0, does: 'How far things grow and shrink about their own middles. At 1 a rim moves by up to 0.04 of the height.', strength: true },
    { name: 'sag', low: 0, high: 1, default: 0, does: 'How far things slump downward, held at their tops, and ease back. At 1 by up to 0.06 of the height.', strength: true },
    { name: 'size', low: 0.15, high: 0.8, default: 0.45, does: 'How large a thing may be, as a part of the height. What is larger lies behind, and stays still.', strength: false },
    { name: 'drips', low: 0, high: 1, default: 0.4, does: 'How far tongues run down from the lower rims as a thing sags.', strength: false },
    { name: 'speed', low: 0, high: 0.285, default: 0.24, does: 'How many breaths the quickest thing takes in a second. The others are slower, and a slump takes two and a half breaths.', strength: false, steady: true },
  ],
  create(gpu, { seed }) {
    const P = {};
    for (const [key, source] of Object.entries({ FIELD, FLAT, ENCLOSED, THING, TIDY, EASE, HALVE, MIDDLE, RIM, BLUR, SHAPE, CUT, DRAW, SAME })) P[key] = gpu.program(`melting/${key.toLowerCase()}`, source);
    P.LINEAR = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    let kept = null; // { seconds, size, moved, thing, shape, clocks }
    const drop = () => { if (kept) for (const t of [kept.thing, kept.shape, kept.clocks]) gpu.release(t); kept = null; };
    return {
      apply({ input, output, values, info, width, height }) {
        if (values.swell <= 0 && values.sag <= 0) { gpu.pass({ program: P.SAME, inputs: { uImage: input }, target: output }); return; }
        const pass = (program, inputs, uniforms, target) => gpu.pass({ program, inputs, uniforms, target });
        const scale = Math.max(1, height / FIELD_HEIGHT);
        const [fw, fh, rows] = [Math.ceil(width / scale), Math.ceil(height / scale), height / scale];
        const [hw, hh, half] = [Math.ceil(fw / 2), Math.ceil(fh / 2), rows / 2];
        const held = [];
        const take = (w, h, format = 'rgba32f') => { const t = gpu.acquire(w, h, format); held.push(t); return t; };
        const letGo = (t) => { held.splice(held.indexOf(t), 1); return t; };
        const moved = movedOf(info);
        const inverse = [Math.cos(moved.turn) / moved.zoom, Math.sin(moved.turn) / moved.zoom];

        // What is found in this frame.
        const mean = meanLightness(gpu, input, width, height);
        let a = take(fw, fh), b = take(fw, fh);
        const step = (program, uniforms) => { pass(program, { uImage: a }, uniforms, b); [a, b] = [b, a]; };
        pass(P.FIELD, { uImage: input, uMean: mean }, { uScale: scale }, a);
        for (const s of FLATTEN) step(P.FLAT, { uStep: s, uSpread: 0.08 });
        step(P.ENCLOSED, { uReach: values.size * rows });
        step(P.THING, {});
        for (const s of [1, 3, 2, 1]) step(P.TIDY, { uStep: s });

        // Eased from what the frame before found, carried with the scene.
        const since = kept ? info.seconds - kept.seconds : -1;
        const same = kept && kept.size === values.size && kept.thing.width === fw && kept.thing.height === fh;
        const share = !same || since < 0 || since > 1 || (since === 0 && !info.repeat) ? 1 : 1 - Math.exp(-since / EASED);
        const last = kept?.moved ?? moved;
        const zoom = moved.zoom / last.zoom, turn = moved.turn - last.turn;
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const shift = [moved.x - zoom * (c * last.x - s * last.y), moved.y - zoom * (s * last.x + c * last.y)];
        const ease = (found, before, w, h, per, format) => {
          if (share === 1) return found;
          const target = take(w, h, format);
          pass(P.EASE, { uFound: found, uKept: before }, { uShare: share, uShift: shift.map((v) => v / per), uBack: [c / zoom, s / zoom] }, target);
          return target;
        };
        const thing = ease(a, kept?.thing, fw, fh, scale);

        const small = take(hw, hh), middle = take(hw, hh), rim = take(hw, hh), spare = take(hw, hh), wide = take(hw, hh), tight = take(hw, hh);
        const blur = (from, to, sigma) => { pass(P.BLUR, { uImage: from }, { uStep: [1, 0], uSigma: sigma }, spare); pass(P.BLUR, { uImage: spare }, { uStep: [0, 1], uSigma: sigma }, to); };
        pass(P.HALVE, { uImage: thing }, {}, small);
        pass(P.MIDDLE, { uImage: small }, { uReach: 0.6 * values.size * half, uRows: half }, rim);
        blur(rim, middle, 0.045 * half);
        pass(P.RIM, { uImage: small }, {}, rim);
        const [sigmaWide, sigmaTight] = [0.065 * half, 0.02 * half];
        blur(rim, wide, sigmaWide);
        blur(rim, tight, sigmaTight);
        const scene = { uSeed: seed, uInverse: inverse };
        const shapeOf = (part, sigma) => {
          const target = take(hw, hh, 'rgba16f');   // this and the outlines: half floats, which DRAW reads through the filter
          pass(P.SHAPE, { uWide: wide, uTight: tight, uMiddle: middle }, { ...scene, uMoved: [moved.x / (2 * scale), moved.y / (2 * scale)], uSigmaWide: sigmaWide, uSigmaTight: sigmaTight, uRows: half, uPart: part }, rim);
          blur(rim, target, sigma * half);
          return target;
        };
        const shape = ease(shapeOf(0, 0.015), kept?.shape, hw, hh, 2 * scale, 'rgba16f');
        const clocks = ease(shapeOf(1, 0.05), kept?.clocks, hw, hh, 2 * scale, 'rgba16f');

        const cutScale = Math.max(1, height / CUT_HEIGHT);
        const [cw, ch] = [Math.ceil(width / cutScale), Math.ceil(height / cutScale)];
        const fine = take(cw, ch), cut = take(cw, ch, 'rgba16f');
        pass(P.FIELD, { uImage: input, uMean: mean }, { uScale: cutScale }, fine);
        gpu.release(mean);
        pass(P.CUT, { uFine: fine, uThing: thing }, { uScale: scale / cutScale }, cut);

        const linear = take(width, height, 'rgba16f');
        pass(P.LINEAR, { uImage: input }, {}, linear);
        const { breath, slump } = clocksAt(info.seconds, values.speed);
        pass(P.DRAW, { uImage: input, uLinear: linear, uShape: shape, uClocks: clocks, uCut: cut }, {
          ...scene, uMoved: [moved.x, moved.y], uShapeScale: 2 * scale, uCutScale: cutScale, uHeight: height,
          uSwell: values.swell, uSag: values.sag, uDrips: values.drips,
          uBreath01: breath.slice(0, 2), uBreath23: breath.slice(2), uSlump01: slump.slice(0, 2), uSlump23: slump.slice(2),
        }, output);
        drop();
        kept = { seconds: info.seconds, size: values.size, moved, thing: letGo(thing), shape: letGo(shape), clocks: letGo(clocks) };
        for (const t of held) gpu.release(t);
      },
      dispose: drop,
    };
  },
};
