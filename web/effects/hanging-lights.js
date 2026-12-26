// FX-104: the scene falls into black where it stands, and its lights are left hanging there. A page prototype.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { TO_LINEAR, kernelOf } from './visual-acuity-suppression.js';

export const prototype = true;

const ROWS = 180;          // the rows of the small picture the lights are found in
const EDGE = 0.011;        // the width of the blur that softens the lights' edges, in frame heights
const NEAR = 0.045;        // the width of the blur the trails follow, in frame heights
const FAR = 0.08;          // the width of the blur a large light lights its surroundings by, in frame heights
const HALO = 0.07;         // the width of the blur that says how near a brighter thing is, in frame heights
const [ACROSS, DOWN] = [32, 18];
const FALLING = 5;         // the lines that sink from the skyline
const DEEP = 0.38;         // how far under it a line is when it is gone, in frame heights

const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1137));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}`;

const SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uImage, 0), first = ivec2(gl_FragCoord.xy) * uStep;
  vec3 sum = vec3(0.0);
  float n = 0.0;
  for (int j = 0; j < uStep; j++) for (int i = 0; i < uStep; i++) {
    ivec2 here = first + ivec2(i, j);
    if (here.x < size.x && here.y < size.y) { sum += texelFetch(uImage, here, 0).rgb; n += 1.0; }
  }
  outColour = vec4(sum / max(n, 1.0), 1.0);
}`;

// The mean light and the brightest of each of 32 by 18 cells.
const CELLS = `
uniform sampler2D uSmall;
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uSmall, 0);
  vec2 cell = vec2(size) / vec2(${ACROSS}.0, ${DOWN}.0);
  ivec2 a = ivec2(floor(cell * floor(gl_FragCoord.xy))), b = max(a + 1, ivec2(floor(cell * (floor(gl_FragCoord.xy) + 1.0))));
  float sum = 0.0, n = 0.0, most = 0.0;
  for (int y = a.y; y < min(b.y, size.y); y++) for (int x = a.x; x < min(b.x, size.x); x++) {
    vec3 c = texelFetch(uSmall, ivec2(x, y), 0).rgb; float l = max(c.r, max(c.g, c.b));
    sum += l; n += 1.0; most = max(most, l);
  }
  outColour = vec4(sum / max(n, 1.0), most, 0.0, 1.0);
}`;

// The light over which a thing is one of the scene's lights: 'uKeep' of the frame lies above it. Where something in the picture is far
// brighter than its middle cell, as a lamp in a lit room is, it is never under a multiple of that middle, so that a bare wall is no
// light. How bright the brightest is does not matter once it is far above, or a flame would switch the other lights on and off.
const LEVEL = `
uniform sampler2D uCells;
uniform float uKeep;
out vec4 outColour;
float over(float level, float from, float to) {
  float sum = 0.0;
  for (int y = 0; y < ${DOWN}; y++) for (int x = 0; x < ${ACROSS}; x++) sum += smoothstep(from, to, texelFetch(uCells, ivec2(x, y), 0).r / max(level, 1e-6));
  return sum / ${ACROSS * DOWN}.0;
}
float under(float part) { // the level that 'part' of the cells lie above
  float low = 0.0, high = 1.0;
  for (int k = 0; k < 12; k++) {
    float middle = 0.5 * (low + high);
    if (over(middle, 0.9, 1.1) > part) low = middle; else high = middle;
  }
  return 0.5 * (low + high);
}
void main() {
  float most = 0.0, middle = under(0.5);
  for (int y = 0; y < ${DOWN}; y++) for (int x = 0; x < ${ACROSS}; x++) most = max(most, texelFetch(uCells, ivec2(x, y), 0).g);
  float at = max(under(uKeep), 2.3 * middle * smoothstep(2.0, 8.0, most / max(middle, 1e-4)));
  outColour = vec4(at, most, over(at, 0.74, 1.12), 1.0);
}`;

// Under a large sky (DR-21). Where one light holds the top of the frame and nearly nothing else is lit, the level above leaves that light
// alone hanging over flat black. There the ground is measured by its own light, and lines come off the skyline.
// The sky of each cell: how far it is lit, and how far every cell over it is too, up to the top of the frame.
const SKY = `
uniform sampler2D uCells, uLevel, uSmall;
out vec4 outColour;
float litAt(ivec2 i) {
  return smoothstep(0.4, 0.5, texelFetch(uCells, i, 0).r / max(texelFetch(uLevel, ivec2(0), 0).r, 1e-6));
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  float sky = 1.0;
  for (int y = 0; y <= here.y; y++) sky *= litAt(ivec2(here.x, y));
  // How much of the cell is lit, point by point: a thing that moves over it changes this little by little, where the cell's mean
  // passes from unlit to lit within a tenth of its width.
  ivec2 size = textureSize(uSmall, 0);
  vec2 cell = vec2(size) / vec2(${ACROSS}.0, ${DOWN}.0);
  ivec2 a = ivec2(floor(cell * vec2(here))), b = max(a + 1, ivec2(floor(cell * vec2(here + 1))));
  float level = max(texelFetch(uLevel, ivec2(0), 0).r, 1e-6), sum = 0.0, n = 0.0;
  for (int y = a.y; y < min(b.y, size.y); y++) for (int x = a.x; x < min(b.x, size.x); x++) {
    vec3 c = texelFetch(uSmall, ivec2(x, y), 0).rgb;
    sum += smoothstep(0.4, 0.5, max(c.r, max(c.g, c.b)) / level); n += 1.0;
  }
  outColour = vec4(texelFetch(uCells, here, 0).r, litAt(here), sky, sum / max(n, 1.0));
}`;

// Whether it is so (red): the top edge is lit, nothing else is, and the sky is no dim wall. And the level of the ground (green).
const JUDGE = `
uniform sampler2D uSky;
uniform float uKeep;
out vec4 outColour;
void main() {
  float top = 0.0, rest = 0.0, ground = 0.0, light = 0.0, low = 0.0, high = 1.0;
  for (int y = 0; y < ${DOWN}; y++) for (int x = 0; x < ${ACROSS}; x++) {
    vec4 c = texelFetch(uSky, ivec2(x, y), 0);
    if (y == 0) top += c.a / ${ACROSS}.0;
    rest += c.g * (1.0 - c.b);
    ground += 1.0 - c.b;
    light += c.r * c.b;
  }
  light /= max(${ACROSS * DOWN}.0 - ground, 1e-3);
  float acts = smoothstep(0.75, 0.85, top) * (1.0 - smoothstep(0.05, 0.1, rest / max(ground, 1.0))) * smoothstep(0.17, 0.24, light);
  if (acts > 0.0) for (int k = 0; k < 12; k++) {
    float middle = 0.5 * (low + high), over = 0.0;
    // A cell just under the sky has some of the sky's light in it, and is no part of the ground.
    for (int y = 1; y < ${DOWN}; y++) for (int x = 0; x < ${ACROSS}; x++) {
      over += (1.0 - texelFetch(uSky, ivec2(x, y - 1), 0).b) * smoothstep(0.9, 1.1, texelFetch(uSky, ivec2(x, y), 0).r / max(middle, 1e-6));
    }
    if (over > uKeep * ground) low = middle; else high = middle;
  }
  outColour = vec4(acts, 0.5 * (low + high), 0.0, 1.0);
}`;

// The sky of each column of the small picture: its light, and how far down it goes, as a part of the frame's height.
const COLUMN = `
uniform sampler2D uSoft, uLevel, uJudged;
out vec4 outColour;
void main() {
  outColour = vec4(0.0);
  if (texelFetch(uJudged, ivec2(0), 0).r <= 0.0) return;
  int x = int(gl_FragCoord.x), high = textureSize(uSoft, 0).y;
  float level = max(texelFetch(uLevel, ivec2(0), 0).r, 1e-6), sky = 1.0;
  for (int y = 0; y < high; y++) {
    vec3 c = texelFetch(uSoft, ivec2(x, y), 0).rgb;
    sky *= smoothstep(0.35, 0.5, max(c.r, max(c.g, c.b)) / level);
    if (sky < 1e-3) break;
    outColour += vec4(sky * c, sky) / float(high);
  }
}`;

// The skyline: of the columns near, the deep ones count for most, so that a trunk before the sky is no gap in it.
const SKYLINE = `
uniform sampler2D uColumn, uJudged;
uniform float uSigma;
out vec4 outColour;
void main() {
  outColour = vec4(0.0);
  if (texelFetch(uJudged, ivec2(0), 0).r <= 0.0) return;
  int here = int(gl_FragCoord.x), across = textureSize(uColumn, 0).x, wide = int(ceil(2.5 * uSigma));
  vec4 sum = vec4(0.0);
  float deep = 0.0, weigh = 0.0;
  for (int k = -wide; k <= wide; k++) {
    vec4 c = texelFetch(uColumn, ivec2(clamp(here + k, 0, across - 1), 0), 0);
    float w = exp(-0.5 * float(k * k) / (uSigma * uSigma)), d = w * c.a * c.a * c.a * c.a;
    sum += w * c;
    deep += d * c.a;
    weigh += d;
  }
  outColour = vec4(sum.rgb / max(sum.a, 1e-6), deep / max(weigh, 1e-9));
}`;

// The lines that sink from the skyline, a row each: how far down it is in each column, how strong, and how wide straight down.
const LINES = `
uniform sampler2D uSkyline, uJudged;
uniform float uTime, uSeed, uAspect;
out vec4 outColour;
${NOISE}
float skyAt(float x) {
  int across = textureSize(uSkyline, 0).x;
  float q = clamp(x / uAspect + 0.5, 0.0, 1.0) * float(across) - 0.5, i = floor(q);
  return mix(texelFetch(uSkyline, ivec2(clamp(int(i), 0, across - 1), 0), 0).a, texelFetch(uSkyline, ivec2(clamp(int(i) + 1, 0, across - 1), 0), 0).a, q - i);
}
// It starts as the skyline and grows straight as it sinks, leans its own way, and waves.
float downAt(float x, float age, float own, float lean, float middle) {
  float wave = noise(vec2(x * 2.3 + own, uTime * 0.05 + own)) - 0.5 + 0.45 * (noise(vec2(x * 7.0 - own, uTime * 0.11)) - 0.5) + 0.1 * (noise(vec2(x * 17.0 + own, uTime * 0.19)) - 0.5);
  return mix(skyAt(x), middle, 0.25 + 0.5 * age) + 0.03 + ${DEEP} * age + lean * x + (0.05 + 0.15 * age) * wave;
}
void main() {
  outColour = vec4(0.0);
  if (texelFetch(uJudged, ivec2(0), 0).r <= 0.0) return;
  int n = int(gl_FragCoord.y);
  float x = (gl_FragCoord.x / float(textureSize(uSkyline, 0).x) - 0.5) * uAspect, middle = 0.0;
  for (int k = 0; k < 8; k++) middle += 0.125 * skyAt(((float(k) + 0.5) / 8.0 - 0.5) * uAspect);
  float turn = uTime / 26.0 + uSeed + float(n) / ${FALLING}.0, age = fract(turn), own = 11.3 * float(n) + 5.3 * mod(floor(turn), 50.0);
  float lean = (n % 2 == 0 ? 1.0 : -1.0) * mix(0.06, 0.2, hash(vec2(own, 3.0)));
  float down = downAt(x, age, own, lean, middle), slope = (downAt(x + 0.01, age, own, lean, middle) - down) / 0.01;
  // Here it is thin and bright, there wide and faint, and there gone.
  float wisp = noise(vec2(x * 4.5 + own, own + uTime * 0.07));
  float strong = smoothstep(0.4, 0.85, wisp) * smoothstep(0.0, 0.12, age) * (1.0 - age);
  outColour = vec4(down, strong, mix(0.007, 0.0024, wisp) * (1.0 + age) * sqrt(1.0 + slope * slope), 1.0);
}`;

// The fourth power of the light. A blur of it is ruled by the brightest thing near, and yet moves smoothly with it.
const POWER = `
uniform sampler2D uSoft, uSkyline;
uniform float uUnder;
out vec4 outColour;
void main() {
  ivec2 first = ivec2(gl_FragCoord.xy) * 2, top = textureSize(uSoft, 0) - 1;
  float sum = 0.0;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec3 c = texelFetch(uSoft, min(first + ivec2(x, y), top), 0).rgb;
    float l = max(c.r, max(c.g, c.b));
    sum += l * l * l * l;
  }
  outColour = vec4(0.25 * sum);
  // The same without the sky (green), or the sky would put out what lies under it.
  if (uUnder > 0.0) outColour.g *= smoothstep(0.02, 0.05, float(first.y) / float(top.y) - texelFetch(uSkyline, ivec2(min(first.x, textureSize(uSkyline, 0).x - 1), 0), 0).a);
}`;

// The level at each place: near a brighter thing it is a part of that thing's light, so that a wall which a lamp lights is no light.
// Further off it is the frame's own, so that a window goes on hanging there when a lamp is lit across the room.
// Under a large sky (DR-21) all of the sky stays (alpha). The ground's level is its own: what stands out from the ground round it is a light
// there, in a few places that lie apart, so that a slope which is lit all over is not left whole.
const PLACES = `
uniform sampler2D uPower, uLevel, uJudged, uSkyline;
uniform float uUnder, uTime, uSeed;
uniform bool uLarge;
out vec4 outColour;
${NOISE}
void main() {
  vec3 level = texelFetch(uLevel, ivec2(0), 0).rgb;
  vec2 power = texelFetch(uPower, ivec2(gl_FragCoord.xy), 0).rg;
  float near = 3.0 * sqrt(sqrt(power.r)), own = level.r, sky = 0.0;
  if (uLarge) {
    vec2 judged = texelFetch(uJudged, ivec2(0), 0).rg, size = vec2(textureSize(uPower, 0)), at = gl_FragCoord.xy / size;
    float below = at.y - texelFetch(uSkyline, ivec2(at.x * float(textureSize(uSkyline, 0).x), 0), 0).a, ground = uUnder * judged.r * smoothstep(0.0, 0.05, below);
    sky = judged.r * (1.0 - smoothstep(-0.01, 0.015, below));
    if (ground > 0.0) {
      float beside = 3.0 * sqrt(sqrt(power.g));
      // The places: one in each square of a grid, whose columns lie at any height beside one another. Each has its own middle, its own size
      // and its own slow time, so that nothing of the grid is seen.
      vec2 p = (gl_FragCoord.xy - 0.5 * size) / min(size.x, size.y) / 0.36 + 7.0 + uSeed;
      p.y += 9.0 * hash(vec2(floor(p.x), 5.0));
      vec2 cell = floor(p), off = vec2(hash(cell + 11.0), hash(cell + 47.0)) - 0.5;
      float here = 1.0 - smoothstep(0.14, 0.37, length(fract(p) - 0.5 - 0.3 * off) / (0.85 + 0.3 * hash(cell + 29.0)));
      here *= smoothstep(0.11, 0.19, below); // none hangs on the ridge
      own = mix(own, min(1.15 * own, max(0.6 * judged.g, 0.37 * beside) * mix(5.0, 1.0, here) * (1.0 + 0.08 * sin(uTime * 0.3 + 40.0 * off.x))), ground); // what is a light without the rule stays one with it
      near = mix(near, beside, ground);
    }
  }
  outColour = vec4(max(own, 0.28 * min(near, level.g)), level.gb, sky);
}`;

const READS = `
// A small picture read between its pixels, at a place in frame heights from the middle, down above 0.
vec4 readAt(sampler2D from, vec2 p, float aspect) {
  ivec2 size = textureSize(from, 0);
  vec2 q = clamp(vec2(p.x / aspect, p.y) + 0.5, 0.0, 1.0) * vec2(size) - 0.5;
  ivec2 i = ivec2(floor(q)), top = size - 1;
  vec2 f = fract(q);
  vec4 above = mix(texelFetch(from, clamp(i, ivec2(0), top), 0), texelFetch(from, clamp(i + ivec2(1, 0), ivec2(0), top), 0), f.x);
  vec4 below = mix(texelFetch(from, clamp(i + ivec2(0, 1), ivec2(0), top), 0), texelFetch(from, clamp(i + 1, ivec2(0), top), 0), f.x);
  return mix(above, below, f.y);
}
float strongest(vec3 lit) {
  return max(lit.r, max(lit.g, lit.b));
}
float weighed(vec3 lit) {
  return dot(lit, vec3(0.2126, 0.7152, 0.0722));
}`;

// The scene is there up to three times over: how far each picture lies from its place, and how solid it is.
const PICTURES = `
uniform vec2 uSecond, uThird, uSolid;
vec2 apart(int j) {
  return j == 0 ? vec2(0.0) : j == 1 ? uSecond : uThird;
}
// The second and the third fade out towards the frame's sides, where their picture ends.
float solidAt(int j, vec2 q, float aspect) {
  if (j == 0) return 1.0;
  vec2 side = 0.5 * vec2(aspect, 1.0) - abs(q);
  return (j == 1 ? uSolid.x : uSolid.y) * smoothstep(0.0, 0.04, min(side.x, side.y));
}`;

// The lights alone, with how much of the light is kept in the alpha.
const LIGHTS = `
uniform sampler2D uSmall, uLevel;
out vec4 outColour;
${READS}
void main() {
  vec3 lit = texelFetch(uSmall, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 size = vec2(textureSize(uSmall, 0));
  float aspect = size.x / size.y, k;
  vec4 level = readAt(uLevel, (gl_FragCoord.xy / size - 0.5) * vec2(aspect, 1.0), aspect);
  k = max(smoothstep(0.74, 1.12, strongest(lit) / max(level.r, 1e-4)), level.a);
  outColour = vec4(lit * k, k);
}`;

// Every 'uEvery'th point of a small picture, a mean of the points round it: a wide blur has no use for more.
const FEWER = `
uniform sampler2D uImage;
uniform int uEvery;
out vec4 outColour;
void main() {
  ivec2 first = ivec2(gl_FragCoord.xy) * uEvery, top = textureSize(uImage, 0) - 1;
  vec4 sum = vec4(0.0);
  for (int y = 0; y < uEvery; y++) for (int x = 0; x < uEvery; x++) sum += texelFetch(uImage, min(first + ivec2(x, y), top), 0);
  outColour = sum / float(uEvery * uEvery);
}`;

const BLUR4 = `
uniform sampler2D uImage;
uniform float uSigma, uNorm;
uniform int uRadius;
uniform ivec2 uStep;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), top = textureSize(uImage, 0) - 1;
  vec4 sum = texelFetch(uImage, here, 0);
  for (int k = 1; k <= uRadius; k++) {
    float w = exp(-0.5 * float(k * k) / (uSigma * uSigma));
    sum += w * (texelFetch(uImage, clamp(here + k * uStep, ivec2(0), top), 0) + texelFetch(uImage, clamp(here - k * uStep, ivec2(0), top), 0));
  }
  outColour = sum / uNorm;
}`;

// What is seen of the lights once their edges are soft. The lines are made from this, so that no line has a light nobody sees.
const SEEN = `
uniform sampler2D uSoft;
out vec4 outColour;
void main() {
  vec4 soft = texelFetch(uSoft, ivec2(gl_FragCoord.xy), 0);
  float seen = smoothstep(0.06, 0.8, soft.a);
  outColour = vec4(soft.rgb / max(soft.a, 1e-6) * seen * seen, seen); // twice, so that a light hardly seen has lines as faint
}`;

// Where a light is large: in the middle of a window the wide blur is full, and in a bulb it never is. Beside it how much light there is,
// so that the next blur carries the answer outward with the light it belongs to. By the third power the middle of a light
// speaks and not the faint rim round it.
const LARGE = `
uniform sampler2D uGlow;
out vec4 outColour;
void main() {
  float glow = texelFetch(uGlow, ivec2(gl_FragCoord.xy), 0).a, light = glow * glow * glow;
  outColour = vec4(smoothstep(0.36, 0.55, glow) * light, light, glow, 1.0);
}`;

// What stays: in the alpha how much of the picture is kept, then how large the light is (red), the mean light round it (green) and how far
// inside it one is (blue).
const STAYS = `
uniform sampler2D uSmall, uSeen, uGlow, uLarge, uLevel;
out vec4 outColour;
${READS}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), size = textureSize(uSeen, 0);
  float aspect = float(size.x) / float(size.y);
  vec2 p = (gl_FragCoord.xy / vec2(size) - 0.5) * vec2(aspect, 1.0);
  vec4 glow = readAt(uGlow, p, aspect);
  vec3 spread = readAt(uLarge, p, aspect).rgb;
  float large = smoothstep(0.15, 0.6, spread.r / max(spread.g, 1e-9));
  // A small light keeps its own soft edge. A large one lights what is beside it, less and less over a tenth of the height, so that a
  // window hangs there with its curtains and a sky with its ridge.
  float beside = smoothstep(0.0, 0.48, spread.b);
  // What is nearly as bright as the light goes with it further out, or a darker cloud would be a hole in the sky.
  // The light is a mean of the nine points round it, so that the edge this draws has no stairs.
  vec3 level = readAt(uLevel, p, aspect).rgb, near = vec3(0.0);
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
    near += float((2 - abs(x)) * (2 - abs(y))) / 16.0 * texelFetch(uSmall, clamp(here + ivec2(x, y), ivec2(0), size - 1), 0).rgb;
  }
  float nearly = smoothstep(0.03, 0.2, spread.b) * smoothstep(0.35, 0.95, strongest(near) / max(level.r, 1e-4));
  float kept = mix(texelFetch(uSeen, here, 0).a, max(beside * beside, nearly), large);
  // The inside of a large light, gone before its edge: the second and the third picture of it are drawn only there, and so dissolve.
  float inside = smoothstep(0.45, 0.95, glow.a);
  // No small light is cut by the frame's side. A sky goes on past it. A picture that is all one light keeps a patch in the middle.
  vec2 q = 0.5 * vec2(aspect, 1.0) - abs(p);
  float side = min(q.x, q.y) + 0.35 * min(max(q.x, q.y), 0.1) - 0.035;
  float all = smoothstep(0.32, 0.52, level.b);
  kept *= mix(smoothstep(0.02, 0.17, side - 0.3 * all), 1.0, large * (1.0 - all));
  outColour = vec4(large, weighed(glow.rgb) / max(glow.a, 1e-6), inside, kept);
}`;

// The lines' ground: the distance from the nearest lights (alpha), and the lines' colour at their full strength. It is that of the
// first of the three pictures: round all three a line was the outline of a group of lamps, as on a map.
const GROUND = `
uniform sampler2D uGlow, uStays;
uniform float uMute;
out vec4 outColour;
${READS}
void main() {
  vec2 size = vec2(textureSize(uGlow, 0));
  float aspect = size.x / size.y;
  vec4 glow = texelFetch(uGlow, ivec2(gl_FragCoord.xy), 0);
  float b = max(glow.a, 1e-7), large = readAt(uStays, (gl_FragCoord.xy / size - 0.5) * vec2(aspect, 1.0), aspect).r;
  vec3 own = glow.rgb / b;
  own = mix(own, vec3(weighed(own)), 0.2 * uMute);
  float there = smoothstep(0.0002, 0.09, b) * (1.0 - smoothstep(mix(0.45, 0.3, large), mix(0.8, 0.5, large), b)) * (1.0 - 0.85 * large);
  outColour = vec4(own * there, ${NEAR} * 1.41421 * sqrt(max(log(1.0 / b), 0.0)));
}`;

const FRAGMENT = `
uniform sampler2D uImage, uSmall, uStays, uGround, uNear, uJudged, uSkyline, uLines;
uniform vec2 uSize;
uniform float uDark, uTrails, uFloat, uTime, uMute, uSeed, uSwell, uUnder, uFalls;
out vec4 outColour;
${COLOUR_GLSL}
${READS}
${PICTURES}
${NOISE}
vec3 lightAt(ivec2 i) {
  ivec2 size = ivec2(uSize);
  i = clamp(size - 1 - abs(size - 1 - abs(i)), ivec2(0), size - 1); // past a side the picture is its own mirror
  return texelFetch(uImage, i, 0).rgb;
}
vec3 sceneAt(vec2 p) {
  vec2 q = p * uSize.y + 0.5 * uSize - 0.5;
  ivec2 i = ivec2(floor(q));
  vec2 f = fract(q);
  return mix(mix(lightAt(i), lightAt(i + ivec2(1, 0)), f.x), mix(lightAt(i + ivec2(0, 1)), lightAt(i + 1), f.x), f.y);
}
// The ground of the lines read by a cubic, whose slope has no steps: a line follows it, and a step in it would be a hair.
// 'slope' is how fast the distance grows there, 1 beside a light alone and 0 half way between two.
vec4 groundAt(vec2 p, float aspect, out float slope) {
  ivec2 size = textureSize(uGround, 0);
  vec2 q = (vec2(p.x / aspect, p.y) + 0.5) * vec2(size) - 0.5, f = fract(q), g = 1.0 - f;
  ivec2 i = ivec2(floor(q));
  vec2 w[4] = vec2[4](g * g * g / 6.0, (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, (4.0 - 6.0 * g * g + 3.0 * g * g * g) / 6.0, f * f * f / 6.0);
  vec2 d[4] = vec2[4](-0.5 * g * g, 1.5 * f * f - 2.0 * f, 2.0 * g - 1.5 * g * g, 0.5 * f * f);
  vec4 sum = vec4(0.0);
  vec2 rise = vec2(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
    vec4 one = texelFetch(uGround, clamp(i + ivec2(x, y) - 1, ivec2(0), size - 1), 0);
    sum += w[x].x * w[y].y * one;
    rise += one.a * vec2(d[x].x * w[y].y, w[x].x * d[y].y);
  }
  slope = length(rise) * float(size.y);
  return sum;
}
// A table with a column for each of the small picture's, read between them.
vec4 acrossAt(sampler2D from, float x, float aspect, int row) {
  int across = textureSize(from, 0).x;
  float q = clamp(x / aspect + 0.5, 0.0, 1.0) * float(across) - 0.5, i = floor(q);
  return mix(texelFetch(from, ivec2(clamp(int(i), 0, across - 1), row), 0), texelFetch(from, ivec2(clamp(int(i) + 1, 0, across - 1), row), 0), q - i);
}
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uSize.y;
  float aspect = uSize.x / uSize.y;
  // Each part of the frame floats by itself, slowly, so that a light leaves its wire.
  vec2 at = p * (1.0 - uSwell);
  at += uFloat * 0.028 * vec2(sin(6.2832 * (0.9 * p.y + 0.5 * p.x + uTime / 11.0) + uSeed), sin(6.2832 * (0.7 * p.x - 0.6 * p.y + uTime / 14.0) + 2.3 * uSeed));
  // The lights are looked for in each of the three pictures. As the scene sinks, the three are no longer a mean: each point is
  // shared by the lights that lie there, so that no light is thinned by the dark beside it.
  float dark = 1.0 - uDark, rest = dark * dark * sqrt(dark); // everything that is no light sinks together
  float acts = uUnder + uFalls > 0.0 ? texelFetch(uJudged, ivec2(0), 0).r : 0.0, below = 0.0, soil = 0.0;
  vec4 skyline = vec4(0.0);
  if (acts > 0.0) {
    skyline = acrossAt(uSkyline, at.x, aspect, 0);
    below = at.y + 0.5 - skyline.a;
    soil = acts * uUnder * smoothstep(0.02, 0.08, below);
  }
  float total = 0.0, held = 0.0, k = 0.0, first = 1.0;
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 3; j++) {
    vec2 q = at + apart(j) * mix(1.0, 0.6 * min(aspect, 1.0), soil); // its things are small, and upright their copies would lie half the width apart
    float w = solidAt(j, q, aspect);
    if (w <= 0.0) continue;
    vec4 stays = readAt(uStays, q, aspect);
    // The second and third picture of a large light dissolve, and over what is black in the first they are fainter: a smudge there is of nothing.
    if (j == 0) first = stays.a; else w *= mix(1.0, stays.b * mix(0.3, 1.0, first), uDark * stays.r);
    if (j == 2) w *= 1.0 - 0.5 * soil;
    total += w;
    held += w * stays.a;
    k = max(k, stays.a * w);
    float left = mix(rest, 1.0, stays.a);
    if (left < 1e-5) continue; // black already: most of the frame, at the top
    vec3 soft = readAt(uSmall, q, aspect).rgb;
    float blurred = max(0.75 * uDark, j == 0 ? 0.0 : 0.4) * (1.0 - 0.8 * uDark * stays.r) * (1.0 - 0.7 * soil); // what is left of the ground is small, and has to be told
    vec3 one = mix(sceneAt(q), soft, blurred);
    // What stands before a large light is drawn darker against it, or three pictures of it over one another would wash it out.
    float against = clamp(weighed(one) / max(stays.g, 1e-4), 0.02, mix(1.5, 1.0, acts));
    one *= pow(against, uDark * stays.r * stays.b) * left;
    sum += w * one;
  }
  vec3 lit = sum / mix(total, max(1.0, held), smoothstep(0.2, 0.8, uDark));
  lit = mix(lit, vec3(weighed(lit)), 0.35 * uMute * uDark) * (1.0 - 0.2 * uMute * uDark);
  // The ground is dark: once the rest of it has sunk its lights get a little more than their own light.
  lit *= 1.0 + 0.9 * soil * smoothstep(0.8, 0.97, uDark);
  // No line is ever further than the wave from ground that has a colour: the black far from every light is left at once.
  if (uTrails > 0.0 && uDark > 0.25 && soil < 1.0 && readAt(uNear, at, aspect).a > 1e-5) {
    vec2 wave = vec2(noise(at * 9.0 + vec2(uTime * 0.11, uSeed)) - 0.5, noise(at * 9.0 + vec2(7.7, uSeed - uTime * 0.13)) - 0.5);
    wave += 0.45 * vec2(noise(at * 21.0 + vec2(uSeed, uTime * 0.2)) - 0.5, noise(at * 21.0 + vec2(3.1 - uTime * 0.2, uSeed)) - 0.5);
    float slope;
    vec4 ground = groundAt(at + 0.065 * wave, aspect, slope);
    const float SPACE = 0.027;
    float f = abs(fract(ground.a / SPACE - uTime * 0.012 / SPACE + 0.31 * uSeed) - 0.5) * SPACE;
    // A line is a wisp: here thin and bright, there wide and faint, and there gone.
    float wisp = noise(at * 7.0 + vec2(uTime * 0.17 + 4.0, 11.0 + uSeed)), wide = mix(0.0065, 0.0022, wisp);
    float line = exp(-f * f / (wide * wide)) * smoothstep(0.25, 0.8, wisp);
    // Where the lines of two lights meet the ground is level, and a line there would be a blot: both fade.
    line *= smoothstep(0.15, 0.5, slope);
    lit += ground.rgb * (0.42 * line * (1.0 - smoothstep(0.03, 0.3, k)) + 0.012 * (1.0 - k)) * uTrails * smoothstep(0.25, 0.9, uDark) * (1.0 - soil);
  }
  // The lines that sink from the skyline have the light of the sky over them. None is seen before it is clear of the ridge.
  if (uFalls * acts > 0.0 && uDark > 0.25 && below > 0.12) {
    float line = 0.0;
    for (int n = 0; n < ${FALLING}; n++) {
      vec3 one = acrossAt(uLines, at.x, aspect, n).rgb;
      float f = (at.y + 0.5 - one.r) / max(one.b, 1e-4);
      if (abs(f) < 3.0) line += exp(-f * f) * one.g;
    }
    lit += skyline.rgb * line * 0.34 * uFalls * acts * smoothstep(0.12, 0.18, below) * (1.0 - smoothstep(0.03, 0.3, k)) * smoothstep(0.25, 0.9, uDark);
  }
  float dither = (hash(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
  outColour = vec4(clamp(linearToSrgb(clamp(lit, 0.0, 1.0)) + dither * uDark, 0.0, 1.0), 1.0);
}`;

const eased = (x) => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };
const turns = (period, seconds, from = 0) => Math.sin(2 * Math.PI * ((seconds / period) % 1 + from));

export default {
  name: 'hanging-lights',
  prototype: true,
  title: 'Only the lights are left',
  index: 'https://effectindex.com/effects/visual-disconnection',
  flicker: false,
  built_to: 'A second model\'s description of a replication of the edge of the hole (docs/exchange/047, part D). Every figure is guessed.',
  summary: 'The scene falls into black where it stands, and only its lights are left hanging there, each seen two or three times, with thin wavy lines of its own colour drifting off it.',
  params: [
    { name: 'split', low: 0, high: 0.25, default: 0, does: 'How far apart the scene is seen two and three times over, in frame heights.', strength: true },
    { name: 'solid', low: 0, high: 1, default: 0.6, does: 'How solid the second and the third are. The third comes above 0.25.' },
    { name: 'dark', low: 0, high: 1, default: 0, does: 'How far everything but the scene\'s lights has fallen into black.', strength: true },
    { name: 'lights', low: 0.02, high: 0.5, default: 0.1, does: 'How much of the frame stays as lights at `dark` 1.' },
    { name: 'trails', low: 0, high: 2, default: 1, does: 'How strong the lines are that drift off the lights.' },
    { name: 'float', low: 0, high: 1, default: 1, does: 'How far the lights float from their places.' },
    { name: 'mute', low: 0, high: 1, default: 1, does: 'How far the lights lose their colour and their strength.' },
    { name: 'under', low: 0, high: 1, default: 0, does: 'How far, under a large sky, the ground keeps a few small lights of its own.' },
    { name: 'falls', low: 0, high: 2, default: 0, does: 'How strong the lines are that leave the skyline of a large sky and sink.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const programs = Object.entries({ linear: TO_LINEAR, small: SMALL, cells: CELLS, level: LEVEL, sky: SKY, judge: JUDGE, column: COLUMN, skyline: SKYLINE, falling: LINES, power: POWER, places: PLACES, lights: LIGHTS, fewer: FEWER, blur: BLUR4, seen: SEEN, large: LARGE, stays: STAYS, ground: GROUND, draw: FRAGMENT });
    const { linear, small, cells, level, sky, judge, column, skyline, falling, power, places, lights, fewer, blur, seen, large, stays, ground, draw } = Object.fromEntries(programs.map(([name, code]) => [name, gpu.program(`hanging-lights/${name}`, code)]));
    const own = (seed % 9973) / 9973 * 2 * Math.PI;
    return {
      apply({ input, output, values, info, width, height }) {
        const step = Math.max(1, Math.round(height / ROWS)), seconds = info?.seconds ?? 0;
        const taken = [];
        const take = (w, h, as = 'rgba32f') => { taken.push(gpu.acquire(w, h, as)); return taken.at(-1); };
        const planes = (n, every) => Array.from({ length: n }, () => take(Math.ceil(width / (step * every)), Math.ceil(height / (step * every))));
        const [scene, spare, a, b] = planes(4, 1), [spare2, c, glow, lie] = planes(4, 2), [spare4, e] = planes(2, 4);
        const full = take(width, height, 'rgba16f');
        const [grid, one] = [take(ACROSS, DOWN), take(1, 1)];
        const soften = (from, to, by, wide, every = 1) => {
          const { sigma, radius, norm } = kernelOf((wide * height) / (step * every));
          const shared = { uSigma: sigma, uRadius: radius, uNorm: norm };
          gpu.pass({ program: blur, inputs: { uImage: from }, uniforms: { ...shared, uStep: [1, 0] }, target: by });
          gpu.pass({ program: blur, inputs: { uImage: by }, uniforms: { ...shared, uStep: [0, 1] }, target: to });
        };
        const fewerOf = (from, to) => gpu.pass({ program: fewer, inputs: { uImage: from }, uniforms: { uEvery: 2 }, target: to });
        gpu.pass({ program: linear, inputs: { uImage: input }, target: full });
        gpu.pass({ program: small, inputs: { uImage: full }, uniforms: { uStep: step }, target: scene });
        soften(scene, b, spare, EDGE); // so that a dot of a few pixels does not count as a lamp
        gpu.pass({ program: cells, inputs: { uSmall: b }, target: grid });
        gpu.pass({ program: level, inputs: { uCells: grid }, uniforms: { uKeep: values.lights }, target: one });
        // Under a large sky (DR-21): whether it is so, the skyline, and the lines that sink from it. All five are small.
        const under = values.under + values.falls > 0, [heavens, judged, columns, edge] = [take(ACROSS, DOWN), take(1, 1), take(scene.width, 1), take(scene.width, 1)], sinking = take(scene.width, FALLING);
        if (under) {
          gpu.pass({ program: sky, inputs: { uCells: grid, uLevel: one, uSmall: b }, target: heavens });
          gpu.pass({ program: judge, inputs: { uSky: heavens }, uniforms: { uKeep: values.lights }, target: judged });
          gpu.pass({ program: column, inputs: { uSoft: b, uLevel: one, uJudged: judged }, target: columns });
          gpu.pass({ program: skyline, inputs: { uColumn: columns, uJudged: judged }, uniforms: { uSigma: (0.05 * height) / step }, target: edge });
          if (values.falls > 0) gpu.pass({ program: falling, inputs: { uSkyline: edge, uJudged: judged }, uniforms: { uTime: seconds, uSeed: own, uAspect: width / height }, target: sinking });
        }
        gpu.pass({ program: power, inputs: { uSoft: b, uSkyline: edge }, uniforms: { uUnder: values.under }, target: c });
        soften(c, c, spare2, HALO, 2);
        gpu.pass({ program: places, inputs: { uPower: c, uLevel: one, uJudged: judged, uSkyline: edge }, uniforms: { uUnder: values.under, uLarge: under, uTime: seconds, uSeed: own }, target: lie }); // lie: the level at each place, until the lines need it
        gpu.pass({ program: lights, inputs: { uSmall: scene, uLevel: lie }, target: b });
        soften(b, b, spare, EDGE);
        gpu.pass({ program: seen, inputs: { uSoft: b }, target: a }); // a: what is seen of the lights
        fewerOf(a, c);
        soften(c, glow, spare2, NEAR, 2); // the glow round them
        gpu.pass({ program: large, inputs: { uGlow: glow }, target: c });
        fewerOf(c, e);
        soften(e, e, spare4, FAR, 4); // e: how large they are, carried outward
        gpu.pass({ program: stays, inputs: { uSmall: scene, uSeen: a, uGlow: glow, uLarge: e, uLevel: lie }, target: b }); // b: what stays
        gpu.pass({ program: ground, inputs: { uGlow: glow, uStays: b }, uniforms: { uMute: values.mute }, target: lie });
        // The three pictures turn slowly about one another.
        const turn = 0.2 + 0.35 * Math.sin(2 * Math.PI * (seconds / 17) + own), { split, solid } = values;
        const pictures = {
          uSecond: [split * Math.cos(turn), split * Math.sin(turn)],
          uThird: [-0.85 * split * Math.cos(turn + 0.5), -0.85 * split * Math.sin(turn + 0.5)],
          uSolid: split > 0 ? [solid, 0.75 * solid * eased((solid - 0.25) / 0.35)] : [0, 0],
        };
        gpu.pass({
          program: draw,
          inputs: { uImage: full, uSmall: scene, uStays: b, uGround: lie, uNear: glow, uJudged: judged, uSkyline: edge, uLines: sinking },
          uniforms: {
            uUnder: values.under,
            uFalls: values.falls,
            ...pictures,
            uSize: [width, height],
            uDark: values.dark,
            uTrails: values.trails,
            uFloat: values.float * values.dark,
            uTime: seconds,
            uMute: values.mute,
            uSeed: own,
            uSwell: 0.03 * values.float * values.dark * turns(10, seconds, 0.2),
          },
          target: output,
        });
        for (const t of taken) gpu.release(t);
      },
      dispose() {},
    };
  },
};
