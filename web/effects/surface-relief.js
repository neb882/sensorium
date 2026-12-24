// Surface relief, a page prototype (HK-02): rounded ridges that run with the grain of each surface, wind into whorls where
// the surface has no grain, and are lit as a relief in the scene's own colours. A plain name: the Effect Index's nearest
// entry is `environmental-patterning` (textures shift into patterns made of the same material), and the effect of that name
// here draws the level lines of the picture's lightness, which trace what is there and make no pattern of their own. It is
// built to the descriptions of videos 22, 23 and the ridge video in docs/REFERENCES.md: "dense, rounded, flowing relief
// patterns in the scene's own mossy greens, gold and bronze come out of the grass and leaves and keep to them", the sky left
// clean. Every figure here is guessed.
//
// How it is drawn. Everything but the last pass is worked out on a small copy of the picture, at most FIELD_HEIGHT pixels
// high, so that a ridge is the same part of the frame's height at every size and the cost hardly grows with the picture.
//
//   1. The picture averaged down in linear light, with its lightness (the cube root of luminance), and that lightness
//      blurred a little.
//   2. The grain. The slope of the blurred lightness at each point, as a direction with no sign (its angle doubled) and its
//      strength, averaged over GRAIN of the height. Where the slopes agree the surface has a grain, and the ridges run with
//      it; `agree` (0 to 1) is how well they do.
//      Where ridges may stand: on places with fine detail among neighbours of their own lightness, less on plain ones by
//      `texture`, and on none that is taken for a sky. A plain place much lighter than the lower half of the frame is one,
//      unless the frame looks like a room (GROUND says how). So is a plain place no lighter than that, over snow or mist, if
//      it is as light as the plain part of the top edge and joined to it. A wall that cannot be told from a sky is left
//      clean: a sky full of coils is seen at once, and a clean wall is not.
//   3. Whorls. Centres stand on a jittered lattice of `WHORL * size` in the scene. Round each the ridges want to run in
//      rings, wound a little into a spiral by chance. Where the surface has little grain, `whorls` lets them.
//   4. The ridges. Noise that sticks to the scene, with the scene's own fine detail added so that ridges form on real
//      stones and stems, is smoothed along the direction and sharpened across it into a wave `size` of the height long,
//      ROUNDS times over. Each round joins broken pieces, as a fingerprint's ridges are joined; the last keeps the wave a
//      quarter of its length on as well (the odd part), so that the ridges can travel.
//   5. The relief. The picture is pulled along the direction into short strokes and in toward the crests, and the result is
//      lit from above. Light is only multiplied, the same in each channel, so a surface keeps its hue.
//      `tint` draws a thin line of colour along each side of a ridge.
//
// The swell. With `swell` the height is scaled by a level that rises and falls every `breath` seconds, in patches of PATCH of
// the height that each have their own time. The times are spread evenly, so the frame as a whole never sinks. Low, the wave
// is the broken pieces of the first round; as the level rises they join and move outward by half a ridge (SWELL, HEIGHT).
//
// The eyes. With `gaze` some whorls close into eyes: EYES works out, for each cell of the whorls' lattice, whether it is one
// now, how far it is open, where it looks and whether it blinks, all from the hash and the time. EYE draws them as height and
// light: rings that are level lines of the distance to an almond, a dark middle, a paler ring, a small light. The way the
// ridges run (3) follows those rings, so the coils round an eye lead into its lids. Both keep to the scene.
//
// Travel. The wave drawn is `even * cos(p) + s * odd * sin(p)`, p the turns gone by at `speed`, and s how far the way across
// the ridges points out from the nearest whorl, -1 to 1. The way across has no sign of its own, and s gives it one without a
// seam: where s is 1 the ridges travel outward, where it passes 0 they swell in place.
//
// It keeps to the scene (FX-55): the noise and the whorls are read at the scene's point, the pixel taken back through the
// inverse of `info.moved`'s map. A fast move of the camera dims it a little (`dims`, lib/render.js). It holds nothing from
// one frame to the next: the same frame at the same seconds gives the same pixels. At `amount` 0 the profile leaves it out.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { movedOf } from '../lib/follow.js';
import { ADAPT_GLSL, meanLightness } from '../lib/adapt.js';

export const prototype = true;

export const FIELD_HEIGHT = 360;
const NEAR = 0.0045;     // the first blur of the lightness, of the height
const GRAIN = 0.02;      // how far slopes are averaged for the grain, of the height
const WHORL = 4.5;       // a whorl's cell, in ridges
const ROUNDS = 4;
const PATCH = 0.32;       // a patch of the swell, of the height
const REACH = 2;         // how many cells away an eye can still be seen
export const MOST_CELLS = 96;   // the most cells each way that are looked over for eyes: beyond them there are none
const CHANGE = 9.0;      // seconds for one set of noise to give way to the next

const FIELD = `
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

// A Gaussian blur of all four channels along one axis, the edge repeated.
const BLUR = `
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

// The slope as a doubled angle (r, g), its square (b), and the square of the fine detail (a).
const SLOPE = `
uniform sampler2D uField;
uniform sampler2D uNear;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uNear, 0) - 1;
  #define L(x, y) texelFetch(uNear, clamp(here + ivec2(x, y), ivec2(0), last), 0).a
  vec2 g = 0.5 * vec2(L(1, 0) - L(-1, 0), L(0, 1) - L(0, -1));
  float fine = texelFetch(uField, here, 0).a - L(0, 0);
  outColour = vec4(g.x * g.x - g.y * g.y, 2.0 * g.x * g.y, dot(g, g), fine * fine);
}`;

const SCENE_GLSL = `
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
// clipped, so that the sky beside a trunk is judged by the sky and one hard edge is not taken for texture.
const TEXTURED = `
uniform sampler2D uField;
uniform sampler2D uNear;
uniform float uStep;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uNear, 0) - 1;
  float own = texelFetch(uNear, here, 0).a, sum = 0.0, total = 0.0;
  for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
    ivec2 p = clamp(here + ivec2(round(uStep * vec2(x, y))), ivec2(0), last);
    float near = texelFetch(uNear, p, 0).a, off = (near - own) / 0.09;
    float w = exp(-0.12 * float(x * x + y * y) - off * off);
    sum += w * min(abs(texelFetch(uField, p, 0).a - near), 0.03);
    total += w;
  }
  outColour = vec4(smoothstep(0.004, 0.014, sum / total), 0.0, 0.0, 1.0);
}`;

// What the frame says of its sky: r the mean lightness of the lower half, where the ground is; g how surely the top of the
// frame is a pale sky over pale ground, 0 to 1; b the lightness of that top; a how surely the light plain places are the
// walls of a room. The figures were measured on the trial pictures (docs/reports/FX-84.md).
const GROUND = `
uniform sampler2D uNear;
uniform sampler2D uTextured;
out vec4 outColour;
/** Blue's share of the light less red's: above 0 for a blue sky, 0 for grey, below it for a warm wall or a sunset. */
float coolness(vec3 light) { return (light.b - light.r) / (light.r + light.g + light.b + 1e-6); }
void main() {
  vec2 size = vec2(textureSize(uNear, 0));
  float sum = 0.0, rough = 0.0;
  for (int y = 0; y < 24; y++) for (int x = 0; x < 48; x++) {
    ivec2 p = ivec2(size * vec2((float(x) + 0.5) / 48.0, 0.5 + (float(y) + 0.5) / 48.0));
    sum += texelFetch(uNear, p, 0).a;
    rough += texelFetch(uTextured, p, 0).r;
  }
  float ground = max(sum / 1152.0, 1e-3);
  rough /= 1152.0;

  // The top edge: how much of it is plain and not darker than the ground, how light and how cool that part is.
  float plain = 0.0, light = 0.0, cool = 0.0;
  for (int y = 0; y < 3; y++) for (int x = 0; x < 48; x++) {
    ivec2 p = ivec2(size * vec2((float(x) + 0.5) / 48.0, 0.02 + 0.03 * float(y)));
    vec4 near = texelFetch(uNear, p, 0);
    float w = (1.0 - texelFetch(uTextured, p, 0).r) * smoothstep(0.75, 0.9, near.a / ground);
    plain += w;
    light += w * near.a;
    cool += w * coolness(near.rgb);
  }
  float top = light / max(plain, 1e-3);
  cool /= max(plain, 1e-3);
  // How much of the lower half is unlike it: a frame that is all one wall, or all one cloud, has no sky to spare.
  float unlike = 0.0;
  for (int y = 0; y < 12; y++) for (int x = 0; x < 24; x++) {
    ivec2 p = ivec2(size * vec2((float(x) + 0.5) / 24.0, 0.5 + (float(y) + 0.5) / 24.0));
    unlike += max(texelFetch(uTextured, p, 0).r, smoothstep(0.08, 0.2, abs(texelFetch(uNear, p, 0).a - top) / max(top, 1e-3)));
  }
  // Warmth counts against a sky only over a smooth floor: over rough ground a warm pale top is left clean too.
  float pale = smoothstep(0.15, 0.35, plain / 144.0) * smoothstep(0.15, 0.35, unlike / 288.0)
    * max(smoothstep(-0.045, -0.01, cool), smoothstep(0.6, 0.8, rough));

  // The light plain places: how much of the frame's third quarter they fill, and how much their colour differs along a row.
  // A room's walls run down past the middle, over a smooth floor, are broken along the top by what hangs there, and take
  // lamplight here and daylight there. All four are asked for, since each is true of some sky.
  float low = 0.0, all = 0.0, spread = 0.0;
  for (int y = 0; y < 24; y++) {
    float w1 = 0.0, c1 = 0.0, c2 = 0.0;
    for (int x = 0; x < 48; x++) {
      ivec2 p = ivec2(size * vec2((float(x) + 0.5) / 48.0, (float(y) + 0.5) / 32.0));
      vec4 near = texelFetch(uNear, p, 0);
      float w = (1.0 - texelFetch(uTextured, p, 0).r) * smoothstep(1.3, 1.6, near.a / ground), c = coolness(near.rgb);
      w1 += w;
      c1 += w * c;
      c2 += w * c * c;
    }
    if (y >= 16) low += w1 / 384.0;
    all += w1;
    spread += c2 - c1 * c1 / max(w1, 1e-3);
  }
  spread = sqrt(max(0.0, spread) / max(all, 1e-3));
  float wall = (1.0 - smoothstep(0.6, 0.8, rough)) * smoothstep(0.12, 0.28, low)
    * (1.0 - smoothstep(0.6, 0.8, plain / 144.0)) * smoothstep(0.04, 0.07, spread);
  outColour = vec4(ground, pale, top, wall);
}`;

// Where ridges may stand, 0 to 1 (x), and how surely the place is sky (y).
const STAND_GLSL = `
uniform sampler2D uNear;
uniform sampler2D uTextured;
uniform sampler2D uGround;
uniform float uTexture;
uniform float uCeiling;
vec2 standing(ivec2 here) {
  vec4 near = texelFetch(uNear, here, 0);
  vec4 frame = texelFetch(uGround, ivec2(0), 0);
  float textured = texelFetch(uTextured, here, 0).r;
  // Much lighter than the ground, it is sky wherever it stands in the frame.
  float sky = smoothstep(1.3, 1.6, near.a / frame.r);
  // Else it is sky where the top of the frame is, and it is as light as that all the way up: a trunk or two may cross.
  if (frame.g > 0.0) {
    float like = 0.0;
    for (int i = 0; i < 12; i++) {
      ivec2 p = ivec2(here.x, int(float(here.y) * (1.0 - float(i) / 12.0)));
      like += (1.0 - texelFetch(uTextured, p, 0).r) * smoothstep(0.7, 0.82, texelFetch(uNear, p, 0).a / max(frame.b, 1e-3));
    }
    sky = max(sky, frame.g * smoothstep(0.7, 0.82, near.a / max(frame.b, 1e-3)) * smoothstep(0.45, 0.7, like / 12.0));
  }
  sky *= 1.0 - frame.a;
  float mask = mix(1.0, textured, max(uTexture, sky));
  return vec2(mask * (1.0 - smoothstep(uCeiling, uCeiling + 0.12, near.a)), sky);
}
`;

// The lattice of the whorls, in cells of the scene.
const WHORL_GLSL = `
float chance(ivec2 cell, int k) { return float(grainHash(cell.x, cell.y, 0, uSeed, k)) / 4294967296.0; }
vec2 whorlOf(ivec2 cell) { return vec2(cell) + 0.5 + 0.7 * (vec2(chance(cell, 0), chance(cell, 1)) - 0.5); }
`;

// The whorls that are eyes, three texels a cell of the lattice from uBase on:
//   (centre x, y on the screen, how far it is there, half its width), all in field pixels;
//   (its angle, how far it is open as a part of its half width, how far a blink covers it, how fully it is formed);
//   (where it looks x, y, 0, 0).
// A whorl can be one when no whorl near it has a higher number, which keeps them apart and out of rows: about one in five.
// Each has turns of 9 to 16 seconds of its own, and is another eye, or none, in each turn.
// Where the surface has a grain, an eye lies along it as a knot lies in wood, and there is none where that would stand it up.
const EYES = `
uniform sampler2D uSlope;
uniform ivec2 uBase;
uniform float uCell;
uniform float uWave;
uniform float uGaze;
uniform float uSeconds;
uniform int uSeed;
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
${WHORL_GLSL}
${STAND_GLSL}
void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy);
  ivec2 cell = uBase + ivec2(texel.x / 3, texel.y);
  int part = texel.x % 3;
  outColour = vec4(0.0);
  vec2 centre = whorlOf(cell);
  float own = chance(cell, 10);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 other = cell + ivec2(i, j);
    if (other != cell && chance(other, 10) > own && distance(whorlOf(other), centre) < 1.15) return;
  }
  float period = 9.0 + 7.0 * chance(cell, 11);
  float turns = uSeconds / period + chance(cell, 12);
  int n = int(floor(turns));
  float f = turns - floor(turns);
  #define TURN(k) (float(grainHash(cell.x, cell.y, n + 1, uSeed, k)) / 4294967296.0)
  float full = 0.4 + 0.6 * smoothstep(0.15, 0.6, TURN(13));
  if (part == 2) {
    // It looks at one place for a second or two, then at another.
    float looks = uSeconds / 1.9 + 7.0 * chance(cell, 14);
    int k = int(floor(looks));
    #define LOOK(m, a) (float(grainHash(cell.x, cell.y, m, uSeed, a)) / 2147483648.0 - 1.0)
    float to = smoothstep(0.75, 1.0, looks - floor(looks));
    outColour = vec4(mix(vec2(LOOK(k, 15), LOOK(k, 16)), vec2(LOOK(k + 1, 15), LOOK(k + 1, 16)), to), 0.0, 0.0);
    return;
  }
  float across = uWave * (1.5 + 1.9 * TURN(17) * TURN(18) + 0.5 * TURN(19)) * length(uInverse) / dot(uInverse, uInverse);
  // Forward through the scene's move: scenePoint undone.
  vec2 q = centre * uCell - uCentre;
  vec2 screen = uCentre + uMoved + toScreen(q) / dot(uInverse, uInverse);
  vec4 slope = texelFetch(uSlope, clamp(ivec2(floor(screen + 0.5)), ivec2(0), textureSize(uSlope, 0) - 1), 0);
  float grain = smoothstep(0.3, 0.75, length(slope.rg) / (slope.b + 1e-6));
  float lie = length(slope.rg) > 0.0 ? 0.5 * atan(-slope.g, -slope.r) : 0.0;
  if (part == 0) {
    ivec2 last = textureSize(uNear, 0) - 1;
    float stand = 0.0, clear = 0.0, dark = 0.0, textured = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      ivec2 p = clamp(ivec2(floor(screen + 0.8 * across * vec2(i, j) + 0.5)), ivec2(0), last);
      vec2 here = standing(p);
      stand += here.x / 9.0;
      clear += here.y / 9.0;
      dark += (1.0 - smoothstep(0.3, 0.6, texelFetch(uNear, p, 0).a)) / 9.0;
      textured += texelFetch(uTextured, p, 0).r / 9.0;
    }
    float likely = uGaze * mix(0.85, 1.0, max(dark, textured));
    float chosen = smoothstep(0.0, 0.2, 1.2 * likely - TURN(20)) * (1.0 - grain * smoothstep(0.6, 0.95, abs(lie)));
    float there = smoothstep(0.02, 0.28, f) * (1.0 - smoothstep(0.74, 0.98, f));
    outColour = vec4(screen, chosen * there * smoothstep(0.15, 0.4, stand) * (1.0 - smoothstep(0.1, 0.3, clear)), across);
    return;
  }
  float open = smoothstep(0.1, 0.36, f) * (1.0 - smoothstep(0.68, 0.9, f));
  float since = (f - 0.44 - 0.14 * TURN(21)) * period;
  float blink = TURN(22) < 0.6 ? smoothstep(0.0, 0.13, since) * (1.0 - smoothstep(0.17, 0.42, since)) : 0.0;
  float angle = mix(0.9 * (TURN(23) - 0.5) + atan(uInverse.y, uInverse.x), clamp(lie, -0.8, 0.8), 0.85 * grain);
  outColour = vec4(angle, max(0.04, (0.4 + 0.22 * TURN(24)) * full * open), blink, full * open);
}`;

// Each place's share in an eye: its height (r), its own light as a power of e (g), how far it is one (b), and the angle its
// ridges run at, doubled (a). The eye is an almond of two arcs, and the rings round it are level lines of the distance to it.
// An eye reaches 0.87 of a cell and its rings 1.9 ridges more, 1.3 cells in all, so it is looked for REACH cells each way.
// Zoomed out, a ridge keeps its width while the cells draw together, so the rings are drawn in with them.
const EYE = `
uniform sampler2D uEyes;
uniform ivec2 uBase;
uniform float uCell;
uniform float uWave;
out vec4 outColour;
${SCENE_GLSL}
float bump(float x, float at, float wide) { float d = (x - at) / wide; return exp(-d * d); }
void main() {
  vec2 here = floor(gl_FragCoord.xy);
  ivec2 base = ivec2(floor(scenePoint(here) / uCell)) - uBase, count = textureSize(uEyes, 0) / ivec2(3, 1);
  outColour = vec4(0.0);
  float reach = min(1.0, inversesqrt(dot(uInverse, uInverse)));
  for (int j = -${REACH}; j <= ${REACH}; j++) for (int i = -${REACH}; i <= ${REACH}; i++) {
    ivec2 cell = base + ivec2(i, j);
    if (cell.x < 0 || cell.y < 0 || cell.x >= count.x || cell.y >= count.y) continue;
    vec4 one = texelFetch(uEyes, ivec2(3 * cell.x, cell.y), 0);
    if (one.z <= outColour.b) continue;
    vec4 two = texelFetch(uEyes, ivec2(3 * cell.x + 1, cell.y), 0);
    vec2 look = texelFetch(uEyes, ivec2(3 * cell.x + 2, cell.y), 0).xy;
    float c = cos(two.x), s = sin(two.x);
    vec2 d = here - one.xy;
    vec2 v = vec2(c * d.x + s * d.y, -s * d.x + c * d.y) / one.w;
    // No two are quite alike, and none is drawn with a compass.
    v += 0.05 * sin(3.1 * v.yx + vec2(5.0, 9.0) * one.w + vec2(0.0, 1.7));
    // The upper lid is arched more than the lower.
    float tall = two.y * (v.y < 0.0 ? 1.15 : 0.85);
    float radius = (1.0 + tall * tall) / (2.0 * tall), back = radius - tall;
    vec2 p = abs(v);
    vec2 away = (p.x - 1.0) * back > p.y ? p - vec2(1.0, 0.0) : p + vec2(0.0, back);
    float far = ((p.x - 1.0) * back > p.y ? length(away) : length(away) - radius) * one.w / uWave;   // in ridges
    float there = one.z * (1.0 - smoothstep(0.8 * reach, 1.9 * reach, far));
    if (there <= outColour.b) continue;
    away *= vec2(v.x < 0.0 ? -1.0 : 1.0, v.y < 0.0 ? -1.0 : 1.0);
    // Rings: a groove at the lids' edge, a ridge for each lid, and the next ridges beyond.
    float height = cos(6.2831853 * (far - 0.36));
    float light = -0.35 * bump(far, -0.08, 0.14) * two.w;
    float inside = smoothstep(0.02, -0.12, far);
    if (inside > 0.0) {
      vec2 e = v - vec2(0.22, 0.07) * look;
      float r = length(e) / 0.44;
      float bright = 0.6 * bump(r, 0.72, 0.17) - 0.55 * bump(r, 1.06, 0.13) + 0.12 * smoothstep(1.1, 1.3, r);
      bright = mix(bright, -2.6, 1.0 - smoothstep(0.36, 0.54, r));
      bright += 2.9 * exp(-dot(e + vec2(0.1, 0.13), e + vec2(0.1, 0.13)) / 0.0075);
      bright -= 0.5 * smoothstep(-0.45, -0.1, far) * (v.y < 0.0 ? 1.0 : 0.3);
      // A blink: the upper lid comes down over it, a ridge of its own.
      float lid = mix(-1.15, 0.9, two.z) * two.y * (1.0 - v.x * v.x);
      float seen = two.z > 0.0 ? smoothstep(-0.05, 0.05, v.y - lid) : 1.0;
      light = mix(light, bright * two.w * seen, inside);
      height = mix(height, 0.45 * (1.0 - seen), inside);
      if (r < 1.1) away = e;
    }
    float angle = atan(away.y, away.x) + two.x + 1.5707963;
    outColour = vec4(height, light, there, 2.0 * angle);
  }
}`;

// The swell: how high the relief stands at each place, 0 to 1. Patches on a lattice of the scene take the same time over a
// rise and fall and are spread evenly over it by the golden ratio, so that the frame as a whole never sinks. The middle of a
// whorl goes a little before its rim, so that the ridges grow outward.
const SWELL = `
uniform float uPatch;
uniform float uCell;
uniform float uTurn;
uniform int uSeed;
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
${WHORL_GLSL}
void main() {
  vec2 point = scenePoint(floor(gl_FragCoord.xy));
  vec2 at = point / uCell;
  float nearest = 1.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) nearest = min(nearest, distance(at, whorlOf(ivec2(floor(at)) + ivec2(i, j))));
  at = point / uPatch;
  float sum = 0.0, total = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 cell = ivec2(floor(at)) + ivec2(i, j);
    vec2 d = at - (vec2(cell) + 0.5 + 0.7 * (vec2(chance(cell, 30), chance(cell, 31)) - 0.5));
    float w = exp(-9.0 * dot(d, d)) + 1e-6;
    float own = fract(0.618034 * float(cell.x)) + fract(0.754878 * float(cell.y)) + 0.15 * chance(cell, 32);
    sum += w * smoothstep(0.1, 0.9, 0.5 - 0.5 * cos(6.2831853 * (uTurn + own - 0.16 * nearest)));
    total += w;
  }
  outColour = vec4(0.03 + 0.97 * sum / total, 0.0, 0.0, 1.0);
}`;

// The way the ridges run: (r, g) its unit vector, b the outward share s of the way across, a where ridges may stand.
const DIRECTION = `
uniform sampler2D uSlope;
uniform sampler2D uEye;
uniform int uSeed;
uniform float uCell;
uniform float uWhorls;
uniform float uTurns;
uniform bool uGazing;
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
${WHORL_GLSL}
${STAND_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 slope = texelFetch(uSlope, here, 0);
  // The ridges run along the edge, a quarter turn from the slope: with the angle doubled, the opposite way.
  float strength = length(slope.rg);
  float agree = strength / (slope.b + 1e-6);
  vec2 along = strength > 0.0 ? -slope.rg / strength : vec2(1.0, 0.0);
  vec2 at = scenePoint(vec2(here)) / uCell;
  ivec2 base = ivec2(floor(at));
  vec2 ring = vec2(0.0), out2 = vec2(0.0);
  float total = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 cell = base + ivec2(i, j);
    vec2 d = at - whorlOf(cell);
    float r = length(d);
    float w = exp(-5.0 * r * r) + 1e-5;
    // The angle of the ring here, wound by up to 40 degrees either way, a little more and less over time.
    float wound = 1.4 * (chance(cell, 2) - 0.5) + 0.2 * sin(6.2831853 * (uTurns * 0.5 + chance(cell, 3)));
    float angle = 2.0 * (atan(d.y, d.x) + 1.5707963 - wound);
    ring += w * vec2(cos(angle), sin(angle)) * smoothstep(0.0, 0.05, r);
    out2 += w * d / (r + 0.02);
    total += w;
  }
  ring /= total;
  // The ring's doubled angle is in the scene's frame; the map's turn (doubled) brings it onto the screen.
  vec2 t = toScreen(vec2(1.0, 0.0)); t /= length(t);
  vec2 t2 = vec2(t.x * t.x - t.y * t.y, 2.0 * t.x * t.y);
  ring = vec2(t2.x * ring.x - t2.y * ring.y, t2.y * ring.x + t2.x * ring.y);
  vec2 outward = toScreen(out2);
  outward /= length(outward) + 1e-6;
  float grain = smoothstep(0.15, 0.6, agree);
  vec2 both = mix(along * agree, ring, uWhorls * (1.0 - 0.75 * grain));
  vec4 eye = uGazing ? texelFetch(uEye, here, 0) : vec4(0.0);
  if (eye.b > 0.0) both = mix(both, vec2(cos(eye.a), sin(eye.a)), smoothstep(0.0, 0.7, eye.b));
  float angle = 0.5 * atan(both.y, both.x);
  vec2 run = vec2(cos(angle), sin(angle));
  float s = dot(vec2(-run.y, run.x), outward);
  vec2 stand = standing(here);
  float mask = stand.x;
  // An eye stands a little clearer than the coils round it, and never on a sky.
  if (eye.b > 0.0) mask += 0.5 * eye.b * (1.0 - mask) * (1.0 - stand.y) * smoothstep(0.0, 0.3, mask);
  // Where the two ways cancel, the way turns about within a pixel or two: nothing stands there.
  mask *= smoothstep(0.02, 0.16, length(both));
  outColour = vec4(run, s, mask);
}`;

const NOISE = `
uniform sampler2D uField;
uniform sampler2D uNear;
uniform int uSeed;
uniform float uGrain;
uniform int uSet;
uniform float uMix;
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
float value(vec2 p, int n) {
  ivec2 i = ivec2(floor(p));
  vec2 f = p - floor(p);
  f = f * f * (3.0 - 2.0 * f);
  #define V(a, b) (float(grainHash(i.x + a, i.y + b, n, uSeed, 5)) / 2147483648.0 - 1.0)
  return mix(mix(V(0, 0), V(1, 0), f.x), mix(V(0, 1), V(1, 1), f.x), f.y);
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 p = scenePoint(vec2(here)) / uGrain;
  float keep = 1.0 / sqrt((1.0 - uMix) * (1.0 - uMix) + uMix * uMix);
  float n = keep * mix(value(p, uSet), value(p, uSet + 1), uMix);
  float fine = texelFetch(uField, here, 0).a - texelFetch(uNear, here, 0).a;
  outColour = vec4(n + clamp(14.0 * fine, -1.5, 1.5), 0.0, 0.0, 1.0);
}`;

// `at` reads between texels with the card's own filter, so the texture has to be an 'rgba16f' (lib/gpu.js).
const BILINEAR = `
vec4 at(sampler2D image, vec2 p) { return texture(image, (p + 0.5) / vec2(textureSize(image, 0))); }
vec2 runAt(sampler2D way, vec2 p, vec2 before) {
  ivec2 last = textureSize(way, 0) - 1;
  vec2 run = texelFetch(way, clamp(ivec2(floor(p + 0.5)), ivec2(0), last), 0).rg;
  return dot(run, before) < 0.0 ? -run : run;
}`;

// The mean along the ridges' own way, by steps of one pixel each way from here.
const ALONG = `
uniform sampler2D uImage;
uniform sampler2D uWay;
uniform int uReach;
out vec4 outColour;
${BILINEAR}
void main() {
  vec2 here = floor(gl_FragCoord.xy);
  vec2 start = texelFetch(uWay, ivec2(here), 0).rg;
  float sum = at(uImage, here).r, total = 1.0;
  for (int side = 0; side < 2; side++) {
    vec2 run = side == 0 ? start : -start, p = here;
    for (int i = 1; i <= uReach; i++) {
      p += run;
      run = runAt(uWay, p, run);
      float w = 1.0 - float(i) / float(uReach + 1);
      sum += w * at(uImage, p).r;
      total += w;
    }
  }
  outColour = vec4(sum / total, 0.0, 0.0, 1.0);
}`;

// The wave across the ridges: its even part (r) and, a quarter of a wave on, its odd part (g).
const ACROSS = `
uniform sampler2D uImage;
uniform sampler2D uWay;
uniform float uWave;
uniform float uLevel;     // what the even kernel gives on a flat picture, taken off
uniform float uGain;
out vec4 outColour;
${BILINEAR}
void main() {
  vec2 here = floor(gl_FragCoord.xy);
  vec2 run = texelFetch(uWay, ivec2(here), 0).rg;
  vec2 over = vec2(-run.y, run.x);
  int reach = int(ceil(1.1 * uWave));
  float sigma = 0.42 * uWave, even = 0.0, odd = 0.0, total = 0.0;
  for (int i = -reach; i <= reach; i++) {
    float x = float(i), w = exp(-0.5 * x * x / (sigma * sigma)), v = at(uImage, here + x * over).r;
    even += w * (cos(6.2831853 * x / uWave) - uLevel) * v;
    odd += w * sin(6.2831853 * x / uWave) * v;
    total += w;
  }
  vec2 wave = uGain * vec2(even, odd) / total;
  float size = length(wave);
  outColour = vec4(wave * (size > 0.0 ? tanh(size) / size : 1.0), 0.0, 1.0);
}`;

// The height drawn: the travelling wave (r), where it may stand (g) and the light of its own an eye gives it (b).
const HEIGHT = `
uniform sampler2D uImage;
uniform sampler2D uWay;
uniform sampler2D uFirst;    // the wave after one round: broken pieces, not joined yet
uniform sampler2D uSwelling;
uniform sampler2D uEye;
uniform vec2 uPhase;
uniform float uSwell;
uniform bool uGazing;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 wave = texelFetch(uImage, here, 0).rg;
  vec4 way = texelFetch(uWay, here, 0);
  vec2 phase = uPhase;
  float stand = 1.0;
  if (uSwell > 0.0) {
    stand = mix(1.0, texelFetch(uSwelling, here, 0).r, uSwell);
    // Low, it is the broken pieces the grain gives; they join as it rises, and move outward by half a ridge.
    wave = mix(texelFetch(uFirst, here, 0).rg, wave, smoothstep(0.0, 0.6, stand));
    float out1 = 3.1415927 * (stand - 1.0);
    phase = vec2(cos(out1) * phase.x - sin(out1) * phase.y, sin(out1) * phase.x + cos(out1) * phase.y);
  }
  float height = wave.x * phase.x + way.b * wave.y * phase.y, light = 0.0;
  if (uGazing) {
    vec4 eye = texelFetch(uEye, here, 0);
    height = mix(height, eye.r, smoothstep(0.2, 0.8, eye.b));   // beyond the lids, the ridges are the surface's own
    light = eye.g * eye.b;
    // An eye sinks less than the coils round it: it lasts longer than a breath.
    stand = mix(stand, max(stand, 0.3), eye.b);
  }
  outColour = vec4(height, way.a * stand, light, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform sampler2D uHeight;
uniform sampler2D uWay;
uniform float uScale;
uniform float uWave;       // a ridge's length in field pixels
uniform float uAmount;
uniform float uPaint;      // half a stroke, in full pixels
uniform float uTint;
uniform float uDye;
uniform float uHue;
out vec4 outColour;
${COLOUR_GLSL}
${BILINEAR}
vec3 light(vec2 p) { return at(uLinear, p).rgb; }
void main() {
  vec2 here = floor(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, ivec2(here), 0).rgb;
  vec2 p = (here + 0.5) / uScale - 0.5;
  vec4 m = at(uHeight, p);
  float strength = uAmount * m.g;
  if (strength <= 0.002) { outColour = vec4(own, 1.0); return; }
  float h = m.r;
  // The slope of the relief for one ridge's length: about 6 at its steepest.
  vec2 g = 0.5 * uWave * vec2(at(uHeight, p + vec2(1.0, 0.0)).r - at(uHeight, p - vec2(1.0, 0.0)).r,
                              at(uHeight, p + vec2(0.0, 1.0)).r - at(uHeight, p - vec2(0.0, 1.0)).r);
  // The stroke, from a point drawn in toward the crest.
  vec2 from = here + strength * 0.035 * uWave * uScale * g;
  vec2 start = texelFetch(uWay, clamp(ivec2(floor(p + 0.5)), ivec2(0), textureSize(uWay, 0) - 1), 0).rg;
  vec3 sum = light(from);
  float total = 1.0;
  for (int side = 0; side < 2; side++) {
    vec2 run = side == 0 ? start : -start, q = from;
    for (int i = 1; i <= 5; i++) {
      q += run * strength * uPaint / 5.0;
      run = runAt(uWay, (q + 0.5) / uScale - 0.5, run);
      sum += light(q);
      total += 1.0;
    }
  }
  vec3 stroke = sum / total;
  float lit = 0.55 * h + 0.16 * dot(g, vec2(-0.5, -0.85));
  vec3 relief = stroke * exp(1.1 * strength * lit);
  if (m.b != 0.0) {
    // An eye's own light, held where the strongest channel would clip, so that the hue stays.
    float gain = exp(strength * m.b), most = max(relief.r, max(relief.g, relief.b));
    relief *= gain > 1.0 ? min(gain, max(1.0, 0.9 / max(most, 1e-4))) : gain;
  }
  float luminance = dot(relief, LUMINANCE);
  relief = max(vec3(0.0), luminance + (relief - luminance) * (1.0 + 0.35 * strength));
  if (uTint > 0.0) {
    // A thin line of colour along each flank of a ridge, its hue turning slowly over the frame and in time.
    float line = exp(-9.0 * h * h) * smoothstep(1.0, 3.5, length(g));
    float hue = uHue + 5.0 * p.x / uWave / 9.0 + 3.1 * p.y / uWave / 9.0 + 1.6 * sign(dot(g, vec2(-0.5, -0.85)));
    vec3 colour = 0.62 + 0.38 * cos(hue + vec3(0.0, 2.0944, 4.18879));
    relief = mix(relief, colour * (0.12 + 0.9 * luminance), uTint * strength * line);
  }
  if (uDye > 0.0) {
    // The whole ridge in deep colour, its hue running from the valley to the crest, over the frame and in time. It keeps
    // the light that is there, as far as so deep a colour can carry it, so that the scene is still read by its shading.
    float hue = 2.0 * uHue + 1.9 * h + 2.2 * p.x / uWave / 9.0 - 1.7 * p.y / uWave / 9.0;
    vec3 deep = 0.5 + 0.5 * cos(hue + vec3(0.0, 2.0944, 4.18879));
    deep = deep * deep + 0.02;
    float light = dot(relief, LUMINANCE);
    vec3 dyed = deep * (light / dot(deep, LUMINANCE));
    float most = max(dyed.r, max(dyed.g, dyed.b));
    if (most > 1.0) dyed = mix(dyed / most, vec3(1.0), 0.35 * (1.0 - 1.0 / most));
    relief = mix(relief, dyed, uDye * strength);
  }
  outColour = vec4(clamp(linearToSrgb(clamp(relief, 0.0, 1.0)), 0.0, 1.0), 1.0);
}`;

/**
 * The cells of the whorls' lattice whose eyes the frame may show, REACH beyond its edges: the first, and how many. No more
 * than MOST_CELLS each way, those about the middle: a frame zoomed far out shows more whorls than can be drawn.
 */
export function cellsSeen({ uMoved, uInverse, uCentre }, width, height, cell) {
  const xs = [], ys = [];
  for (const x of [0, width]) for (const y of [0, height]) {
    const dx = x - uCentre[0] - uMoved[0], dy = y - uCentre[1] - uMoved[1];
    xs.push((uCentre[0] + uInverse[0] * dx + uInverse[1] * dy) / cell);
    ys.push((uCentre[1] - uInverse[1] * dx + uInverse[0] * dy) / cell);
  }
  const spans = [xs, ys].map((v) => {
    const first = Math.floor(Math.min(...v)) - REACH, count = Math.floor(Math.max(...v)) + REACH + 1 - first;
    return count <= MOST_CELLS ? [first, count] : [first + Math.floor((count - MOST_CELLS) / 2), MOST_CELLS];
  });
  return { base: spans.map(([first]) => first), count: spans.map(([, count]) => count) };
}

/** What the even kernel of ACROSS gives on a flat picture: its mean cosine. */
export function levelOf(wave) {
  const reach = Math.ceil(1.1 * wave), sigma = 0.42 * wave;
  let sum = 0, total = 0;
  for (let i = -reach; i <= reach; i++) {
    const w = Math.exp(-0.5 * i * i / (sigma * sigma));
    sum += w * Math.cos(2 * Math.PI * i / wave);
    total += w;
  }
  return sum / total;
}

export default {
  name: 'surface-relief',
  prototype: true,
  title: 'Relief on surfaces',
  index: null, // no Effect Index entry under this name: a plain name
  flicker: false,
  built_to: 'descriptions of videos 22, 23 and the ridge video in docs/REFERENCES.md, by a second model',
  // FX-55: read at the scene's point (`info.moved`). It dims by a third of what the others do on a fast move: an
  // ordinary hand-held pan of a quarter of the height a second takes three quarters off an effect that says `true`, and
  // the relief had nearly gone from a moving shot of a room (2026-12-22). It is pinned to the scene, so there is little
  // sliding to hide.
  follows: true,
  dims: 0.33,
  summary: 'Rounded ridges run with the grain of each surface, wind into whorls and are lit as a relief, in the scene\'s own colours.',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How strong the relief is. At 0 there is none.', strength: true },
    { name: 'size', low: 0.012, high: 0.08, default: 0.03, does: 'The width of one ridge with its groove, as a part of the height.', strength: false },
    { name: 'whorls', low: 0, high: 1, default: 0.8, does: 'How far the ridges wind into whorls where a surface has no grain of its own.', strength: false },
    { name: 'paint', low: 0, high: 0.04, default: 0.012, does: 'Half the length of the strokes the picture is pulled into, as a part of the height.', strength: false },
    { name: 'tint', low: 0, high: 1, default: 0, does: 'How much colour of its own the relief takes, as a thin line along each side of a ridge. At 0 it keeps to the surface\'s colours.', strength: false },
    { name: 'dye', low: 0, high: 1, default: 0, does: 'How far whole ridges turn to deep colours of their own, the hue running from valley to crest and cycling, with the light of the scene kept. At 0 they keep to the surface\'s colours.', strength: false },
    { name: 'speed', low: 0, high: 1, default: 0.15, does: 'How many ridges pass a point in a second.', strength: false, steady: true },
    { name: 'texture', low: 0, high: 1, default: 0.9, does: 'How far the relief keeps to textured places. At 0 it stands on plain ones too.', strength: false },
    { name: 'ceiling', low: 0, high: 1, default: 0.8, does: 'The lightness above which the relief fades out, so that a pale sky keeps none.', strength: false },
    { name: 'swell', low: 0, high: 1, default: 0, does: 'How far the relief sinks and rises again, each patch of the scene in its own time. At 0 it stands all the time.', strength: false },
    { name: 'breath', low: 2, high: 10, default: 4.3, does: 'The seconds of one rise and fall of the swell.', strength: false, steady: true },
    { name: 'gaze', low: 0, high: 1, default: 0, does: 'How many whorls close into eyes made of the surface\'s own ridges and light. At 0 none do, at 1 about one in five.', strength: false },
    { name: 'adapt', low: 0, high: 1, default: 1, does: 'How far the lightness is read as if a dim scene were lit as a bright one.', strength: false },
  ],
  create(gpu, { seed }) {
    const programs = {
      field: gpu.program('surface-relief/field', FIELD),
      blur: gpu.program('surface-relief/blur', BLUR),
      slope: gpu.program('surface-relief/slope', SLOPE),
      direction: gpu.program('surface-relief/direction', DIRECTION),
      noise: gpu.program('surface-relief/noise', NOISE),
      along: gpu.program('surface-relief/along', ALONG),
      across: gpu.program('surface-relief/across', ACROSS),
      height: gpu.program('surface-relief/height', HEIGHT),
      textured: gpu.program('surface-relief/textured', TEXTURED),
      ground: gpu.program('surface-relief/ground', GROUND),
      eyes: gpu.program('surface-relief/eyes', EYES),
      eye: gpu.program('surface-relief/eye', EYE),
      swell: gpu.program('surface-relief/swell', SWELL),
      linear: gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT),
      draw: gpu.program('surface-relief', FRAGMENT),
    };
    return {
      apply({ input, output, values, info, width, height }) {
        const scale = Math.max(1, height / FIELD_HEIGHT);
        const fw = Math.ceil(width / scale), fh = Math.ceil(height / scale);
        const high = height / scale;
        const held = [];
        // Half floats, which the card can filter, but for the slopes: they are squares near a millionth.
        const take = (format = 'rgba16f') => { const t = gpu.acquire(fw, fh, format); held.push(t); return t; };
        const blur = (source, spare, target, sigma) => {
          gpu.pass({ program: programs.blur, inputs: { uImage: source }, uniforms: { uStep: [1, 0], uSigma: sigma }, target: spare });
          gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, 1], uSigma: sigma }, target });
        };
        const [field, near, way, a, b] = [take(), take(), take(), take(), take()];
        const [slope, raw, spare] = [take('rgba32f'), take('rgba32f'), take('rgba32f')];
        const mean = meanLightness(gpu, input, width, height);
        gpu.pass({ program: programs.field, inputs: { uImage: input, uMean: mean }, uniforms: { uAdapt: values.adapt, uScale: scale }, target: field });
        blur(field, a, near, NEAR * high);
        gpu.pass({ program: programs.slope, inputs: { uField: field, uNear: near }, target: raw });
        blur(raw, spare, slope, GRAIN * high);
        gpu.pass({ program: programs.textured, inputs: { uField: field, uNear: near }, uniforms: { uStep: 0.0065 * high }, target: b });

        const ground = gpu.acquire(1, 1, 'rgba32f');
        gpu.pass({ program: programs.ground, inputs: { uNear: near, uTextured: b }, target: ground });

        const moved = movedOf(info);
        const scene = {
          uMoved: [moved.x / scale, moved.y / scale],
          uInverse: [Math.cos(moved.turn) / moved.zoom, Math.sin(moved.turn) / moved.zoom],
          uCentre: [fw / 2, fh / 2],
        };
        const wave = values.size * high;
        const turns = values.speed * info.seconds;
        const place = turns - Math.floor(turns);
        const cell = WHORL * wave;
        const swell = values.swell ?? 0, gaze = values.gaze ?? 0;
        const stand = { uTexture: values.texture, uCeiling: values.ceiling };
        const eye = gaze > 0 ? take() : null;
        if (eye) {
          const { base, count } = cellsSeen(scene, fw, fh, cell);
          const eyes = gpu.acquire(3 * count[0], count[1], 'rgba32f');   // places in pixels, which a half float rounds
          gpu.pass({ program: programs.eyes, inputs: { uSlope: slope, uNear: near, uTextured: b, uGround: ground }, uniforms: { ...scene, ...stand, uSeed: seed, uBase: base, uCell: cell, uWave: wave, uGaze: gaze, uSeconds: info.seconds }, target: eyes });
          gpu.pass({ program: programs.eye, inputs: { uEyes: eyes }, uniforms: { ...scene, uBase: base, uCell: cell, uWave: wave }, target: eye });
          gpu.release(eyes);
        }
        gpu.pass({
          program: programs.direction,
          inputs: { uSlope: slope, uNear: near, uTextured: b, uGround: ground, uEye: eye ?? near },
          uniforms: { ...scene, uSeed: seed, ...stand, uGazing: eye !== null, uCell: cell, uWhorls: values.whorls, uTurns: 2 * (turns / 2 - Math.floor(turns / 2)) },
          target: way,
        });
        gpu.release(mean);
        gpu.release(ground);
        const sets = info.seconds / CHANGE;
        const set = Math.floor(sets);
        const m = sets - set;
        gpu.pass({ program: programs.noise, inputs: { uField: field, uNear: near }, uniforms: { ...scene, uSeed: seed, uGrain: 0.45 * wave, uSet: set, uMix: m * m * (3 - 2 * m) }, target: a });
        const level = levelOf(wave);
        const [first, swelling] = swell > 0 ? [take(), take()] : [null, null];
        for (let i = 0; i < ROUNDS; i++) {
          gpu.pass({ program: programs.along, inputs: { uImage: a, uWay: way }, uniforms: { uReach: Math.max(2, Math.round(1.1 * wave)) }, target: b });
          gpu.pass({ program: programs.across, inputs: { uImage: b, uWay: way }, uniforms: { uWave: wave, uLevel: level, uGain: i === 0 ? 14 : 5 }, target: a });
          if (first && i === 0) gpu.pass({ program: programs.across, inputs: { uImage: b, uWay: way }, uniforms: { uWave: wave, uLevel: level, uGain: 14 }, target: first });
        }
        if (swelling) {
          const breaths = info.seconds / (values.breath ?? 4.3);
          gpu.pass({ program: programs.swell, uniforms: { ...scene, uSeed: seed, uCell: cell, uPatch: PATCH * high, uTurn: breaths - Math.floor(breaths) }, target: swelling });
        }
        gpu.pass({ program: programs.height, inputs: { uImage: a, uWay: way, uEye: eye ?? near, uFirst: first ?? near, uSwelling: swelling ?? near }, uniforms: { uSwell: swell, uGazing: eye !== null, uPhase: [Math.cos(2 * Math.PI * place), Math.sin(2 * Math.PI * place)] }, target: b });
        const linear = gpu.acquire(width, height, 'rgba16f');
        gpu.pass({ program: programs.linear, inputs: { uImage: input }, target: linear });
        gpu.pass({
          program: programs.draw,
          inputs: { uImage: input, uLinear: linear, uHeight: b, uWay: way },
          uniforms: { uScale: scale, uWave: wave, uAmount: values.amount, uPaint: values.paint * height, uTint: values.tint, uDye: values.dye ?? 0, uHue: 2 * Math.PI * (info.seconds / 11 - Math.floor(info.seconds / 11)) },
          target: output,
        });
        gpu.release(linear);
        for (const t of held) gpu.release(t);
      },
      dispose() {},
    };
  },
};
