// Surface relief, a page prototype (HK-02): rounded ridges that run with the grain of each surface, wind into whorls where
// the surface has no grain, and are lit as a relief in the scene's own colours. A plain name: the Effect Index's nearest
// entry is `environmental-patterning` (textures shift into patterns made of the same material), and the effect of that name
// here draws the level lines of the picture's lightness, which trace what is there and make no pattern of their own. It is
// built to the descriptions of videos 22, 23 and the ridge video in docs/REFERENCES.md: "dense, rounded, flowing relief
// patterns in the scene's own mossy greens, gold and bronze come out of the grass and leaves and keep to them", the sky left
// clean. Every figure here is guessed.
//
// How it is drawn. Everything but the last pass is worked out on a small copy of the picture, at most 360 pixels high,
// so that a ridge is the same part of the frame's height at every size and the cost hardly grows with the picture. Wide
// ridges are drawn on a lower copy (FIELD_HEIGHTS): what they cost goes by the cube of its height.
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
// Straight ridges. `corners` (FX-92) draws the ridges another way, for LSD: straight runs that turn at sharp corners. FIGURES and
// what follows it says how. Steps 3 and 4 are then left out, and between 0 and 1 both are drawn and mixed. At 0 nothing of it runs.
//
// The skyline. A stroke at the edge of a sky took in sky and ground by turns, and tore the edge into scraps. With `skyline` the
// ridges fade out over the last ridge before a sky, and so off a thin stem that stands before one (SKY and what follows
// it), straight ones too (DR-23), beside a rule of their own (STANDING). At 0 nothing of it runs.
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
import { meanLightness } from '../lib/adapt.js';
import { LEAD_GLSL } from '../lib/lead.js';
import { AT_GLSL, BLUR_PAIRS, EVEN, FIELD, SCENE_GLSL, SLOPE, SLOPE_SCALE, TEXTURED, TEXTURED_AT } from '../lib/textured.js';

export const prototype = true;

// The rows the copy may have: the first of these on which a ridge is RIDGE pixels wide, or the last. Few and fixed, since each
// is a set of textures of its own, which the pool in lib/gpu.js keeps. At 192 rows DMT's ridges were softer (docs/reports/PF-03.md).
export const FIELD_HEIGHTS = [240, 288, 360];
const RIDGE = 6.9;
const NEAR = 0.0045;     // the first blur of the lightness, of the height
const GRAIN = 0.02;      // how far slopes are averaged for the grain, of the height
const WHORL = 4.5;       // a whorl's cell, in ridges
const ROUNDS = 4;
const PATCH = 0.32;       // a patch of the swell, of the height
const REACH = 2;         // how many cells away an eye can still be seen
export const MOST_CELLS = 96;   // the most cells each way that are looked over for eyes: beyond them there are none
const CHANGE = 9.0;      // seconds for one set of noise to give way to the next

// What the frame says of its sky: r the mean lightness of the lower half, where the ground is; g how surely the top of the
// frame is a pale sky over pale ground, 0 to 1; b the lightness of that top; a how surely the light plain places are the
// walls of a room. The figures were measured on the trial pictures (docs/reports/FX-84.md).
const GROUND = `
uniform sampler2D uNear;
uniform sampler2D uTextured;
out vec4 outColour;
${TEXTURED_AT}
/** Blue's share of the light less red's: above 0 for a blue sky, 0 for grey, below it for a warm wall or a sunset. */
float coolness(vec3 light) { return (light.b - light.r) / (light.r + light.g + light.b + 1e-6); }
void main() {
  vec2 size = vec2(textureSize(uNear, 0));
  float sum = 0.0, rough = 0.0;
  for (int y = 0; y < 24; y++) for (int x = 0; x < 48; x++) {
    ivec2 p = ivec2(size * vec2((float(x) + 0.5) / 48.0, 0.5 + (float(y) + 0.5) / 48.0));
    sum += texelFetch(uNear, p, 0).a;
    rough += texturedAt(uTextured, vec2(p));
  }
  float ground = max(sum / 1152.0, 1e-3);
  rough /= 1152.0;

  // The top edge: how much of it is plain and not darker than the ground, how light and how cool that part is.
  float plain = 0.0, light = 0.0, cool = 0.0;
  for (int y = 0; y < 3; y++) for (int x = 0; x < 48; x++) {
    ivec2 p = ivec2(size * vec2((float(x) + 0.5) / 48.0, 0.02 + 0.03 * float(y)));
    vec4 near = texelFetch(uNear, p, 0);
    float w = (1.0 - texturedAt(uTextured, vec2(p))) * smoothstep(0.75, 0.9, near.a / ground);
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
    unlike += max(texturedAt(uTextured, vec2(p)), smoothstep(0.08, 0.2, abs(texelFetch(uNear, p, 0).a - top) / max(top, 1e-3)));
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
      float w = (1.0 - texturedAt(uTextured, vec2(p))) * smoothstep(1.3, 1.6, near.a / ground), c = coolness(near.rgb);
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
${TEXTURED_AT}
vec2 standing(ivec2 here) {
  vec4 near = texelFetch(uNear, here, 0);
  vec4 frame = texelFetch(uGround, ivec2(0), 0);
  float textured = texturedAt(uTextured, vec2(here));
  // Much lighter than the ground, it is sky wherever it stands in the frame.
  float sky = smoothstep(1.3, 1.6, near.a / frame.r);
  // Else it is sky where the top of the frame is, and it is as light as that all the way up: a trunk or two may cross.
  if (frame.g > 0.0) {
    float like = 0.0;
    for (int i = 0; i < 12; i++) {
      ivec2 p = ivec2(here.x, int(float(here.y) * (1.0 - float(i) / 12.0)));
      like += (1.0 - texturedAt(uTextured, vec2(p))) * smoothstep(0.7, 0.82, texelFetch(uNear, p, 0).a / max(frame.b, 1e-3));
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
  float grain = smoothstep(0.3, 0.75, length(slope.rg) / (slope.b + ${1e-6 * SLOPE_SCALE}));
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
      textured += texturedAt(uTextured, vec2(p)) / 9.0;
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
// With `corners` its lids are two straight sides each and its middle has six.
const eyeShader = (corners) => `
uniform sampler2D uEyes;
uniform ivec2 uBase;
uniform float uCell;
uniform float uWave;${corners ? '\nuniform float uCorners;' : ''}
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
    v += ${corners ? '(1.0 - uCorners) * ' : ''}0.05 * sin(3.1 * v.yx + vec2(5.0, 9.0) * one.w + vec2(0.0, 1.7));
    // The upper lid is arched more than the lower.
    float tall = two.y * (v.y < 0.0 ? 1.15 : 0.85);
    float radius = (1.0 + tall * tall) / (2.0 * tall), back = radius - tall;
    vec2 p = abs(v);
    vec2 away = (p.x - 1.0) * back > p.y ? p - vec2(1.0, 0.0) : p + vec2(0.0, back);
    float far = ((p.x - 1.0) * back > p.y ? length(away) : length(away) - radius) * one.w / uWave;   // in ridges${corners ? `
    vec2 side = normalize(vec2(tall, 1.0));
    // Past a corner the rings are cut across, or those of an eye nearly shut would run on past the cells looked over.
    far = mix(far, max(dot(p, side) - side.x, p.x - 1.0) * one.w / uWave, uCorners);
    away = mix(away, side, uCorners);` : ''}
    float there = one.z * (1.0 - smoothstep(0.8 * reach, 1.9 * reach, far));
    if (there <= outColour.b) continue;
    away *= vec2(v.x < 0.0 ? -1.0 : 1.0, v.y < 0.0 ? -1.0 : 1.0);
    // Rings: a groove at the lids' edge, a ridge for each lid, and the next ridges beyond.
    float height = cos(6.2831853 * (far - 0.36));
    float light = -0.35 * bump(far, -0.08, 0.14) * two.w;
    float inside = smoothstep(0.02, -0.12, far);
    if (inside > 0.0) {
      vec2 e = v - vec2(0.22, 0.07) * look;
      float r = length(e) / 0.44;${corners ? `
      r = mix(r, max(abs(e.x), max(abs(0.5 * e.x + 0.8660254 * e.y), abs(0.5 * e.x - 0.8660254 * e.y))) / 0.42, uCorners);` : ''}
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

// How far the ridges keep clear of a sky, for `skyline`: four small maps at half the field's size, with a blur between them.
// SKY says where the sky is (g) and where it is plain besides (r): a light stone on the ground is as light as a sky, and is not
// plain. It asks for more than `standing` does, since what is taken for a sky here loses its ridges for a ridge's width all round:
// 1.55 to 1.75 times the ground's lightness, or 1.15 to 1.35 where it is blue. The pale walls of rooms are at 1.3 to 1.6 and none
// of them blue; most skies are at 1.7 to 2.5, and dim ones blue. A grey sky over snow or in mist has no fade before it.
// A sky is never plain close to its own edge, so CLEAN takes it on from its plain part, blurred, to what is as light
// beside it. CLEAR reads that, blurred over half a ridge: 1 where the ridges may stand, 0 at the edge.
const SKY = `
uniform sampler2D uNear;
uniform sampler2D uTextured;
uniform sampler2D uGround;
uniform float uRoom;         // 1, or 2 where a frame that is half surely a room is one
out vec4 outColour;
${TEXTURED_AT}
void main() {
  ivec2 here = min(2 * ivec2(gl_FragCoord.xy), textureSize(uNear, 0) - 1);
  vec4 frame = texelFetch(uGround, ivec2(0), 0);
  vec4 near = texelFetch(uNear, here, 0);
  float blue = smoothstep(0.04, 0.14, (near.b - near.r) / (near.r + near.g + near.b + 1e-6)), least = mix(1.55, 1.15, blue);
  float sky = smoothstep(least, least + 0.2, near.a / frame.r) * (1.0 - min(uRoom * frame.a, 1.0));
  outColour = vec4(sky * (1.0 - smoothstep(0.5, 1.0, texturedAt(uTextured, vec2(here) + 0.5))), sky, 0.0, 1.0);
}`;

const CLEAN = `
uniform sampler2D uSky;
uniform sampler2D uPlain;    // SKY, blurred
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  outColour = vec4(texelFetch(uSky, here, 0).g * smoothstep(0.02, 0.1, texelFetch(uPlain, here, 0).r), 0.0, 0.0, 1.0);
}`;

const CLEAR = `
uniform sampler2D uNearSky;  // CLEAN, blurred over half a ridge
out vec4 outColour;
void main() {
  outColour = vec4(1.0 - smoothstep(0.03, 0.3, texelFetch(uNearSky, ivec2(gl_FragCoord.xy), 0).r), 0.0, 0.0, 1.0);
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
uniform sampler2D uClear;
uniform float uSkyline;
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
  float agree = strength / (slope.b + ${1e-6 * SLOPE_SCALE});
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
  if (uSkyline > 0.0) mask *= mix(1.0, texturedAt(uClear, vec2(here)), uSkyline);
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

const BILINEAR = `
${AT_GLSL}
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

// With `corners`: the relief in straight runs. No noise is smoothed for it. The scene is strewn with figures, each a nest of
// straight-sided rings: hexagons, diamonds, and, where the surface has a grain, long lozenges that lie along it. A place belongs
// to the figure it is nearest to, by the figure's own many-sided distance, and the ridges are the level lines of that distance.
// The least of several unbroken distances is unbroken, so a ridge runs on from one figure into the next and only turns.
// Every side lies on one of six directions, 30 degrees apart, fixed in the scene.
const FIGURE = 6.0;      // a figure's cell, in ridges
const EDGE = 0.15;       // how far from the frame's edge a figure's middle is before it goes by the grain, of the height
const SOFT = 0.012;      // the blur of the lightness by which a figure keeps to its own surface, of the height

const NORMALS = `
const vec2 NORMAL[6] = vec2[6](vec2(1.0, 0.0), vec2(0.8660254, 0.5), vec2(0.5, 0.8660254), vec2(0.0, 1.0), vec2(-0.5, 0.8660254), vec2(-0.8660254, 0.5));
`;

// How sure a surface's grain is, 0 to 1: its slopes agree, and are not the faint ones of a plain wall, which noise would turn. Where they
// agree by less than about half, as among twigs, the way they point swings from frame to frame of a clip, and no nest goes by it (DR-23).
const SURENESS_GLSL = `
float sureness(vec4 slope) {
  return smoothstep(0.4, 0.8, length(slope.rg) / (slope.b + ${1e-6 * SLOPE_SCALE})) * smoothstep(1.5, 3.0, uHigh * sqrt(slope.b / ${SLOPE_SCALE.toFixed(1)}));
}
`;

// One texel a figure: its middle (x, y) in the scene; its kind (0 a hexagon, 1 a diamond, 2 a lozenge along the grain) times 6
// and its direction, with the lightness of its surface as the fraction; and where its first
// ring lies, in ridges, plus 1, with how far it shrinks before its neighbours, in 63rds, times 4.
const FIGURES = `
uniform sampler2D uSlope;
uniform sampler2D uSoft;
uniform ivec2 uBase;
uniform float uCell;
uniform float uHigh;
uniform float uWhorls;
uniform float uSeconds;
uniform int uSeed;
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
${AT_GLSL}
${WHORL_GLSL}
${SURENESS_GLSL}
void main() {
  ivec2 cell = uBase + ivec2(gl_FragCoord.xy);
  vec2 middle = whorlOf(cell) * uCell;
  vec2 screen = uCentre + uMoved + toScreen(middle - uCentre) / dot(uInverse, uInverse);
  // Read at five places, or a small thing that passes under the one would turn the figure.
  vec4 slope = 0.2 * at(uSlope, screen);
  for (int k = 0; k < 4; k++) slope += 0.2 * at(uSlope, screen + 0.25 * uCell * (k < 2 ? vec2(2 * k - 1, 0) : vec2(0, 2 * k - 5)));
  float sure = sureness(slope);
  // Near the frame's edge the grain is read from the edge itself, repeated, and would change at once as the camera moves. A figure
  // there goes by its hash, and one that comes to that line shrinks away before it changes.
  vec2 inside = min(screen, vec2(textureSize(uSlope, 0)) - 1.0 - screen) / uHigh;
  float edge = min(inside.x, inside.y) - ${EDGE.toFixed(2)};
  // Few figures keep to a faint grain and all to a sure one. One that is about to change its mind shrinks out of sight first.
  float asked = mix(1.0, 0.45, uWhorls) * chance(cell, 40) + 0.35 * uWhorls * chance(cell, 41) + 0.08;
  float back = edge > 0.0 ? 1.0 - smoothstep(0.0, 0.12, abs(sure - asked)) : 0.0;
  // By how near it is to going by its grain, and not at once at a point, or one whose grain wavers would snap in and out. One on a plain wall never does.
  back = max(back, smoothstep(asked - 0.12, asked, sure) * (1.0 - smoothstep(0.0, 0.06, abs(edge))));
  float code;
  if (sure > asked && edge > 0.0) {
    // Across the grain, brought from the screen into the scene, in steps of 30 degrees.
    float across = 0.5 * atan(slope.g, slope.r) - atan(uInverse.y, uInverse.x);
    float steps = mod(across / 0.5235988, 6.0), part = fract(steps);
    back = max(back, 1.0 - smoothstep(0.0, 0.1, min(part, 1.0 - part)));
    code = 12.0 + min(floor(steps), 5.0);
  } else {
    code = (chance(cell, 42) < 0.45 ? 0.0 : 6.0) + min(floor(6.0 * chance(cell, 43)), 5.0);
  }
  float breath = sin(6.2831853 * (uSeconds / mix(7.0, 12.0, chance(cell, 44)) + chance(cell, 45)));
  outColour = vec4(middle, code + clamp(at(uSoft, screen).a, 0.0, 0.99), 1.0 + 0.9 * chance(cell, 46) + 0.35 * breath + 4.0 * floor(63.0 * back + 0.5));
}`;

// One figure as a place has it: how far off it counts as (x), its own distance in ridges (y), and which way that grows, in the
// scene (zw). `px` is one pixel, in ridges: a crease is a pixel wide. `across` is the way across the surface's grain here, in the
// scene, and how sure it is.
const FIGURE_GLSL = `
uniform sampler2D uFigures;
uniform sampler2D uSoft;
uniform ivec2 uBase;
uniform float uCell;
uniform float uWave;
${NORMALS}
vec4 figureAt(ivec2 cell, vec2 point, float lightness, vec3 across, float px) {
  vec4 one = texelFetch(uFigures, cell, 0);
  vec2 d = (point - one.xy) / uWave;
  int code = int(floor(one.z)), kind = code / 6, k = code % 6;
  vec2 a, b, c;
  if (kind == 0) { a = NORMAL[k]; b = NORMAL[(k + 2) % 6]; c = NORMAL[(k + 4) % 6]; }
  else if (kind == 1) { a = NORMAL[(k + 1) % 6]; b = NORMAL[(k + 5) % 6]; c = a; }
  else { a = NORMAL[k]; b = NORMAL[(k + 1) % 6] * (k == 5 ? -1.0 : 1.0); c = a; }
  vec3 far = vec3(dot(d, a), dot(d, b), dot(d, c)), away = abs(far);
  if (kind > 0) away.z = -1.0;
  if (kind == 2) {
    // The ends of a lozenge are cut off, or it would run on past the figures that are looked for.
    c = normalize(vec2(-a.y - b.y, a.x + b.x));
    far.z = dot(d, c);
    away.z = abs(far.z) - ${(1.1 * FIGURE).toFixed(2)};
  }
  float ring = max(away.x, max(away.y, away.z)) + mod(one.w, 4.0) - 1.0;
  // Another surface, told by its light, is further off: so figures end where a thing ends. So is a side that lies across the
  // surface's own grain.
  vec2 facet = away.x >= away.y && away.x >= away.z ? a : away.y >= away.z ? b : c;
  float lean = dot(facet, across.xy);
  float off = ring + ${(FIGURE / 63).toFixed(5)} * floor(one.w / 4.0) + ${(0.8 * FIGURE).toFixed(2)} * smoothstep(0.08, 0.24, abs(lightness - fract(one.z)))
    + ${(0.7 * FIGURE).toFixed(2)} * across.z * (1.0 - lean * lean);
  vec3 share = clamp(0.5 + (away - vec3(max(away.y, away.z), max(away.x, away.z), max(away.x, away.y))) / px, 0.0, 1.0);
  return vec4(off, ring, share.x * sign(far.x) * a + share.y * sign(far.y) * b + share.z * sign(far.z) * c);
}
// The way across the grain at a place of the field, and how sure it is: not at all near the frame's edge, as in FIGURES.
vec3 acrossAt(sampler2D slopes, vec2 p) {
  vec4 slope = at(slopes, p);
  float angle = 0.5 * atan(slope.g, slope.r) - atan(uInverse.y, uInverse.x);
  vec2 inside = min(p, vec2(textureSize(slopes, 0)) - 1.0 - p) / uHigh;
  return vec3(cos(angle), sin(angle), sureness(slope) * smoothstep(0.04, 0.14, min(inside.x, inside.y)));
}`;

// The two figures nearest to each place of the small copy (r, g), as numbers in the table of figures. Looking for them there and
// not at each pixel of the screen is most of what the straight ridges cost.
const NEAREST = `
uniform sampler2D uSlope;
uniform float uHigh;
out vec4 outColour;
${AT_GLSL}
${SCENE_GLSL}
${SURENESS_GLSL}
${FIGURE_GLSL}
void main() {
  vec2 p = floor(gl_FragCoord.xy), point = scenePoint(p);
  float lightness = texelFetch(uSoft, ivec2(p), 0).a;
  vec3 across = acrossAt(uSlope, p);
  ivec2 base = ivec2(floor(point / uCell)) - uBase, count = textureSize(uFigures, 0);
  float first = 1e6, second = 1e6;
  outColour = vec4(-1.0);
  for (int j = -${REACH}; j <= ${REACH}; j++) for (int i = -${REACH}; i <= ${REACH}; i++) {
    ivec2 cell = base + ivec2(i, j);
    if (cell.x < 0 || cell.y < 0 || cell.x >= count.x || cell.y >= count.y) continue;
    float off = figureAt(cell, point, lightness, across, 1.0).x, which = float(cell.x + count.x * cell.y);
    if (off < first) { second = first; outColour.g = outColour.r; first = off; outColour.r = which; }
    else if (off < second) { second = off; outColour.g = which; }
  }
}`;

// Where ridges may stand with `corners`: as DIRECTION says it, but less on clouds and on thin things before
// a sky, and without what that takes off where two ways cancel.
const STANDING = `
uniform sampler2D uEye;
uniform float uWave;
uniform bool uGazing;
uniform float uHigh;
uniform sampler2D uClear;
uniform float uSkyline;
uniform float uOff;        // from the middle of a field pixel to that of one of 360 rows, in heights, as surface-geometry has it
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
${LEAD_GLSL}
${STAND_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 stand = standing(here);
  // Straight lines are seen sooner on a cloud than round ones: a pale place that is all but plain takes none.
  float mask = stand.x * mix(1.0, smoothstep(0.35, 0.85, texturedAt(uTextured, vec2(here))), stand.y);
  // Nor does a thing before the sky that is narrower than about two ridges, such as a bare trunk: the ridges that cross it would cut
  // it into beads. It has the sky, light and plain, on two opposite sides, as a hill's edge never has.
  vec4 frame = texelFetch(uGround, ivec2(0), 0);
  ivec2 last = textureSize(uNear, 0) - 1;
  float thin = 0.0;
  for (int k = 0; k < 6; k++) {
    float a = 0.5235988 * float(k);
    vec2 way = 1.6 * uWave * vec2(cos(a), sin(a));
    float both = 1.0;
    for (int side = -1; side <= 1; side += 2) {
      ivec2 p = clamp(ivec2(floor(vec2(here) + float(side) * way + 0.5)), ivec2(0), last);
      both = min(both, smoothstep(1.2, 1.5, texelFetch(uNear, p, 0).a / frame.r) * (1.0 - smoothstep(0.5, 1.0, texturedAt(uTextured, vec2(p)))));
    }
    thin = max(thin, both);
  }
  mask *= 1.0 - (1.0 - frame.a) * smoothstep(0.15, 0.6, thin);
  float eye = uGazing ? texelFetch(uEye, here, 0).b : 0.0;
  if (eye > 0.0) mask += 0.5 * eye * (1.0 - mask) * (1.0 - stand.y) * smoothstep(0.0, 0.3, mask);
  // Clear of a sky's edge, as the round ridges are.
  if (uSkyline > 0.0) mask *= mix(1.0, texturedAt(uClear, vec2(here)), uSkyline);
  // Where the tiles of surface-geometry lead, the ridges give way.
  if (uLead > 0.0) mask *= ridgesKeep(scenePoint(vec2(here)) / uHigh + uOff);
  outColour = vec4(mask, 0.0, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform sampler2D uHeight;
uniform sampler2D uWay;
uniform float uScale;
uniform float uWave;       // a ridge's length in field pixels
uniform float uApart;      // how far off the relief's slope is taken, in field pixels: the same part of the height on every copy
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
  vec2 g = 0.5 * uWave / uApart * vec2(at(uHeight, p + vec2(uApart, 0.0)).r - at(uHeight, p - vec2(uApart, 0.0)).r,
                                       at(uHeight, p + vec2(0.0, uApart)).r - at(uHeight, p - vec2(0.0, uApart)).r);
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

// What the last two passes draw with `corners`. HEIGHT_CORNERS gives the round ridges and the eyes by their share (r), where the
// relief may stand (g), an eye's own light (b), and the share of the straight ridges (a), which FRAGMENT_CORNERS works out at
// each pixel of the screen, so that they are crisp at any size.
const HEIGHT_CORNERS = `
uniform sampler2D uRound;      // what HEIGHT drew, where there are round ridges left
uniform sampler2D uStanding;
uniform sampler2D uSwelling;
uniform sampler2D uEye;
uniform float uCorners;
uniform float uSwell;
uniform bool uGazing;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  float stand = uSwell > 0.0 ? mix(1.0, texelFetch(uSwelling, here, 0).r, uSwell) : 1.0, height = 0.0, light = 0.0, seen = 0.0;
  if (uGazing) {
    vec4 eye = texelFetch(uEye, here, 0);
    seen = smoothstep(0.2, 0.8, eye.b);
    height = eye.r;
    light = eye.g * eye.b;
    stand = mix(stand, max(stand, 0.3), eye.b);
  }
  float mask = texelFetch(uStanding, here, 0).r * stand, straight = uCorners * (1.0 - seen);
  height *= seen;
  if (uCorners < 1.0) {
    vec4 round_ = texelFetch(uRound, here, 0);
    height = mix(round_.r, height, uCorners);
    mask = mix(round_.g, mask, uCorners);
    light = round_.b;
  }
  outColour = vec4(height, mask, light, straight);
}`;

const FRAGMENT_CORNERS = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform sampler2D uHeight;
uniform sampler2D uWay;
uniform sampler2D uSlope;
uniform sampler2D uNearest;
uniform float uScale;
uniform float uHigh;
uniform float uApart;
uniform float uAmount;
uniform float uPaint;
uniform float uTint;
uniform float uDye;
uniform float uHue;
uniform float uCorners;
uniform float uTravel;     // the ridges gone by
out vec4 outColour;
${COLOUR_GLSL}
${BILINEAR}
${SCENE_GLSL}
${SURENESS_GLSL}
${FIGURE_GLSL}
vec3 light(vec2 p) { return at(uLinear, p).rgb; }
// Cyan, magenta, violet and gold in turn, in linear light, each of luminance near 0.6. Together they come to a
// grey, so that a surface full of lines keeps its hue seen from afar.
vec3 four(float t) {
  vec3 c[4] = vec3[4](vec3(0.10, 0.86, 0.80), vec3(0.85, 0.42, 0.72), vec3(0.55, 0.50, 0.92), vec3(0.90, 0.66, 0.10));
  t = 4.0 * fract(t);
  int i = int(t);
  return mix(c[i % 4], c[(i + 1) % 4], smoothstep(0.3, 0.7, fract(t)));
}
void main() {
  vec2 here = floor(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, ivec2(here), 0).rgb;
  vec2 p = (here + 0.5) / uScale - 0.5;
  vec4 m = at(uHeight, p);
  float strength = uAmount * m.g;
  if (strength <= 0.002) { outColour = vec4(own, 1.0); return; }
  float h = m.r;
  vec2 g = vec2(0.0);
  if (m.a < 1.0) g = 0.5 * uWave / uApart * vec2(at(uHeight, p + vec2(uApart, 0.0)).r - at(uHeight, p - vec2(uApart, 0.0)).r,
                                                 at(uHeight, p + vec2(0.0, uApart)).r - at(uHeight, p - vec2(0.0, uApart)).r);
  vec2 run = vec2(1.0, 0.0);
  float ring = 0.0, line = exp(-9.0 * h * h) * smoothstep(1.0, 3.5, length(g)) * (1.0 - m.a);
  if (m.a > 0.0) {
    float px = length(uInverse) / (uScale * uWave);
    vec2 two = texelFetch(uNearest, clamp(ivec2(floor(p + 0.5)), ivec2(0), textureSize(uNearest, 0) - 1), 0).rg;
    vec2 point = scenePoint(p);
    float lightness = at(uSoft, p).a;
    vec3 across = acrossAt(uSlope, p);
    int wide = textureSize(uFigures, 0).x, which = int(max(two.x, 0.0)), other = int(max(two.y, two.x));
    vec4 near = figureAt(ivec2(which % wide, which / wide), point, lightness, across, px);
    vec4 next = other >= 0 && two.y >= 0.0 ? figureAt(ivec2(other % wide, other / wide), point, lightness, across, px) : near;
    if (next.x < near.x) { vec4 held = near; near = next; next = held; }
    vec2 n = toScreen(mix(next.zw, near.zw, clamp(0.5 + 0.5 * (next.x - near.x) / px, 0.0, 1.0))) / length(uInverse);
    // A ridge has two flat sides, its crest and its groove rounded by a pixel.
    float turns = near.y - uTravel, c = cos(6.2831853 * turns), s = sin(6.2831853 * turns);
    float keen = clamp(1.0 - 5.0 * px * px, 0.5, 0.99);
    // Flat sides stand higher over their whole width than round ones do, so they are taken lower.
    h += 0.85 * m.a * asin(keen * c) / asin(keen);
    g -= 0.85 * m.a * 6.2831853 * keen * s / (sqrt(1.0 - keen * keen * c * c) * asin(keen)) * n;
    run = vec2(-n.y, n.x) / max(length(n), 1e-3);
    // One thin line, along the crest.
    ring = floor(turns + 0.5);
    line += m.a * (1.0 - smoothstep(0.0, 1.0, (abs(turns - ring) - 0.06) / px + 0.25));
  }
  if (uCorners < 1.0) {
    vec2 way = texelFetch(uWay, clamp(ivec2(floor(p + 0.5)), ivec2(0), textureSize(uWay, 0) - 1), 0).rg;
    run = mix(way, dot(way, run) < 0.0 ? -run : run, m.a);
  }
  vec2 from = here + strength * 0.035 * uWave * uScale * g;
  vec3 stroke = 0.2 * light(from);
  for (int i = 1; i <= 2; i++) stroke += 0.2 * (light(from + run * strength * uPaint * 0.5 * float(i)) + light(from - run * strength * uPaint * 0.5 * float(i)));
  if (uCorners < 1.0) {
    // The bent stroke of the round ridges, by their share.
    vec3 sum = light(from);
    for (int side = 0; side < 2; side++) {
      vec2 bent = side == 0 ? run : -run, q = from;
      for (int i = 1; i <= 5; i++) {
        q += bent * strength * uPaint / 5.0;
        bent = runAt(uWay, (q + 0.5) / uScale - 0.5, bent);
        sum += light(q);
      }
    }
    stroke = mix(sum / 11.0, stroke, uCorners);
  }
  float lit = 0.55 * h + 0.16 * dot(g, vec2(-0.5, -0.85));
  vec3 relief = stroke * exp(1.1 * strength * lit);
  if (m.b != 0.0) {
    float gain = exp(strength * m.b), most = max(relief.r, max(relief.g, relief.b));
    relief *= gain > 1.0 ? min(gain, max(1.0, 0.9 / max(most, 1e-4))) : gain;
  }
  float luminance = dot(relief, LUMINANCE);
  relief = max(vec3(0.0), luminance + (relief - luminance) * (1.0 + 0.35 * strength));
  if (uTint > 0.0) {
    // A ring has one colour all the way round, and keeps it as it travels. The round ridges' line gives way within the first
    // quarter of \`corners\`.
    float hue = uHue + 5.0 * p.x / uWave / 9.0 + 3.1 * p.y / uWave / 9.0 + 1.6 * sign(dot(g, vec2(-0.5, -0.85)));
    vec3 rainbow = (0.62 + 0.38 * cos(hue + vec3(0.0, 2.0944, 4.18879))) * (0.12 + 0.9 * luminance);
    vec3 colour = four(0.25 * ring + uHue / 6.2831853 + dot(scenePoint(p), vec2(0.02, 0.013)) / uWave) * (0.12 + 1.3 * luminance);
    relief = mix(relief, mix(rainbow, colour, smoothstep(0.0, 0.25, uCorners)), uTint * strength * line);
  }
  if (uDye > 0.0) {
    float hue = 2.0 * uHue + 1.9 * h + 2.2 * p.x / uWave / 9.0 - 1.7 * p.y / uWave / 9.0;
    vec3 deep = 0.5 + 0.5 * cos(hue + vec3(0.0, 2.0944, 4.18879));
    deep = deep * deep + 0.02;
    vec3 dyed = deep * (dot(relief, LUMINANCE) / dot(deep, LUMINANCE));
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

/** The rows of the copy for ridges `size` of the height wide. */
export const fieldRows = (size) => FIELD_HEIGHTS.find((rows) => size * rows >= RIDGE) ?? FIELD_HEIGHTS.at(-1);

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
    { name: 'corners', low: 0, high: 1, default: 0, does: 'How far the ridges are straight runs that turn at sharp corners, with nests of diamonds and hexagons where the whorls would be, and a thin line of cyan, magenta, violet or gold along a crest. At 0 they are round.', strength: false },
    { name: 'paint', low: 0, high: 0.04, default: 0.012, does: 'Half the length of the strokes the picture is pulled into, as a part of the height.', strength: false },
    { name: 'tint', low: 0, high: 1, default: 0, does: 'How much colour of its own the relief takes, as a thin line along each side of a ridge. At 0 it keeps to the surface\'s colours.', strength: false },
    { name: 'dye', low: 0, high: 1, default: 0, does: 'How far whole ridges turn to deep colours of their own, the hue running from valley to crest and cycling, with the light of the scene kept. At 0 they keep to the surface\'s colours.', strength: false },
    { name: 'speed', low: 0, high: 1, default: 0.15, does: 'How many ridges pass a point in a second.', strength: false, steady: true },
    { name: 'texture', low: 0, high: 1, default: 0.9, does: 'How far the relief keeps to textured places. At 0 it stands on plain ones too.', strength: false },
    { name: 'ceiling', low: 0, high: 1, default: 0.8, does: 'The lightness above which the relief fades out, so that a pale sky keeps none.', strength: false },
    { name: 'swell', low: 0, high: 1, default: 0, does: 'How far the relief sinks and rises again, each patch of the scene in its own time. At 0 it stands all the time.', strength: false },
    { name: 'breath', low: 2, high: 10, default: 4.3, does: 'The seconds of one rise and fall of the swell.', strength: false, steady: true },
    { name: 'gaze', low: 0, high: 1, default: 0, does: 'How many whorls close into eyes made of the surface\'s own ridges and light. At 0 none do, at 1 about one in five.', strength: false },
    { name: 'skyline', low: 0, high: 1, default: 0, does: 'How far the ridges keep clear of a sky, so that its edge stays one line: they fade over the last ridge before it, and so off a thin stem that stands before one. At 0 they run up to it.', strength: false },
    { name: 'adapt', low: 0, high: 1, default: 1, does: 'How far the lightness is read as if a dim scene were lit as a bright one.', strength: false },
    { name: 'lead', low: 0, high: 1, default: 0, does: 'How far the straight ridges give way in the patches that the tiles of surface-geometry lead in, which has the same parameter. At 0 they run on under them; round ridges always do.', strength: false },
  ],
  create(gpu, { seed, shared = 0 }) {
    const programs = {
      field: gpu.program('textured/field', FIELD),
      blur: gpu.program('textured/blur-pairs', BLUR_PAIRS),
      slope: gpu.program('textured/slope', SLOPE),
      direction: gpu.program('surface-relief/direction', DIRECTION),
      noise: gpu.program('surface-relief/noise', NOISE),
      along: gpu.program('surface-relief/along', ALONG),
      across: gpu.program('surface-relief/across', ACROSS),
      height: gpu.program('surface-relief/height', HEIGHT),
      textured: gpu.program('textured', TEXTURED),
      ground: gpu.program('surface-relief/ground', GROUND),
      eyes: gpu.program('surface-relief/eyes', EYES),
      eye: gpu.program('surface-relief/eye', eyeShader(false)),
      swell: gpu.program('surface-relief/swell', SWELL),
      linear: gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT),
      draw: gpu.program('surface-relief', FRAGMENT),
    };
    // Made when `corners` first asks for them: two of the three drafts that use this effect never do.
    let straight = null, skies = null;
    const skyPrograms = () => (skies ??= {
      sky: gpu.program('surface-relief/sky', SKY),
      clean: gpu.program('surface-relief/clean', CLEAN),
      clear: gpu.program('surface-relief/clear', CLEAR),
    });
    const straightPrograms = () => (straight ??= {
      even: gpu.program('textured/even', EVEN),
      eye: gpu.program('surface-relief/eye-corners', eyeShader(true)),
      figures: gpu.program('surface-relief/figures', FIGURES),
      nearest: gpu.program('surface-relief/nearest', NEAREST),
      standing: gpu.program('surface-relief/standing', STANDING),
      height: gpu.program('surface-relief/height-corners', HEIGHT_CORNERS),
      draw: gpu.program('surface-relief/corners', FRAGMENT_CORNERS),
    });
    return {
      apply({ input, output, values, info, width, height }) {
        const corners = values.corners ?? 0;
        const scale = Math.max(1, height / fieldRows(values.size));
        const fw = Math.ceil(width / scale), fh = Math.ceil(height / scale);
        const high = height / scale;
        const held = [];
        const take = (w = fw, h = fh) => { const t = gpu.acquire(w, h, 'rgba16f'); held.push(t); return t; };   // half floats, which the card can filter
        const blur = (source, spare, target, sigma) => {
          gpu.pass({ program: programs.blur, inputs: { uImage: source }, uniforms: { uStep: [1, 0], uSigma: sigma }, target: spare });
          gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, 1], uSigma: sigma }, target });
        };
        const [field, near, slope, way, a, b] = [take(), take(), take(), take(), take(), take()];
        const textured = take(Math.ceil(fw / 2), Math.ceil(fh / 2));
        const mean = meanLightness(gpu, input, width, height);
        gpu.pass({ program: programs.field, inputs: { uImage: input, uMean: mean }, uniforms: { uAdapt: values.adapt, uScale: scale }, target: field });
        blur(field, a, near, NEAR * high);
        if (corners < 1) {
          gpu.pass({ program: programs.slope, inputs: { uNear: near }, target: b });
          blur(b, a, slope, GRAIN * high);
        }
        // The straight ridges, whose nests each take one of six directions, read the grain and the light off an even copy (DR-23): off the
        // field's, which holds one or two of the picture's pixels by turns, a nest near two directions snapped from one to the other as the camera moved.
        const grain = corners > 0 ? take() : slope, soft = corners > 0 ? take() : null;
        if (corners > 0) {
          const even = take();
          gpu.pass({ program: straightPrograms().even, inputs: { uImage: input, uMean: mean }, uniforms: { uAdapt: values.adapt, uScale: scale }, target: even });
          blur(even, a, soft, NEAR * high);
          gpu.pass({ program: programs.slope, inputs: { uNear: soft }, target: b });
          blur(b, a, grain, GRAIN * high);
          blur(even, a, soft, Math.hypot(NEAR, SOFT) * high);
        }
        gpu.pass({ program: programs.textured, inputs: { uField: field, uNear: near }, uniforms: { uStep: 0.0065 * high }, target: textured });

        const ground = gpu.acquire(1, 1, 'rgba32f');
        gpu.pass({ program: programs.ground, inputs: { uNear: near, uTextured: textured }, target: ground });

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
        const eyeProgram = corners > 0 ? straightPrograms().eye : programs.eye;
        const stand = { uTexture: values.texture, uCeiling: values.ceiling };
        const eye = gaze > 0 ? take() : null;
        if (eye) {
          const { base, count } = cellsSeen(scene, fw, fh, cell);
          const eyes = gpu.acquire(3 * count[0], count[1], 'rgba32f');   // places in pixels, which a half float rounds
          gpu.pass({ program: programs.eyes, inputs: { uSlope: grain, uNear: near, uTextured: textured, uGround: ground }, uniforms: { ...scene, ...stand, uSeed: seed, uBase: base, uCell: cell, uWave: wave, uGaze: gaze, uSeconds: info.seconds }, target: eyes });
          gpu.pass({ program: eyeProgram, inputs: { uEyes: eyes }, uniforms: { ...scene, uBase: base, uCell: cell, uWave: wave, ...(corners > 0 ? { uCorners: corners } : {}) }, target: eye });
          gpu.release(eyes);
        }
        const swelling = swell > 0 ? take() : null;
        if (swelling) {
          const breaths = info.seconds / (values.breath ?? 4.3);
          gpu.pass({ program: programs.swell, uniforms: { ...scene, uSeed: seed, uCell: cell, uPatch: PATCH * high, uTurn: breaths - Math.floor(breaths) }, target: swelling });
        }
        const skyline = values.skyline ?? 0;
        let clear = null;
        if (skyline > 0) {
          const { sky, clean, clear: last } = skyPrograms();
          const [half, spare, plain] = [0, 1, 2].map(() => take(Math.ceil(fw / 2), Math.ceil(fh / 2)));
          clear = take(Math.ceil(fw / 2), Math.ceil(fh / 2));
          // Under straight ridges a frame that is half surely a room is one: the page's bedroom, as its camera moves, is 0.7 to 1 of a room, and lost
          // the ridges on its pale walls (DR-23). Ten outdoor and indoor pictures beside it were none at all.
          gpu.pass({ program: sky, inputs: { uNear: near, uTextured: textured, uGround: ground }, uniforms: { uRoom: corners > 0 ? 2 : 1 }, target: half });
          blur(half, spare, plain, 0.35 * wave);
          gpu.pass({ program: clean, inputs: { uSky: half, uPlain: plain }, target: clear });
          blur(clear, spare, plain, 0.25 * wave);
          gpu.pass({ program: last, inputs: { uNearSky: plain }, target: spare });
          clear = spare;
        }
        if (corners < 1) {   // the round ridges
          gpu.pass({
            program: programs.direction,
            inputs: { uSlope: slope, uNear: near, uTextured: textured, uGround: ground, uEye: eye ?? near, uClear: clear ?? near },
            uniforms: { ...scene, uSeed: seed, ...stand, uSkyline: skyline, uGazing: eye !== null, uCell: cell, uWhorls: values.whorls, uTurns: 2 * (turns / 2 - Math.floor(turns / 2)) },
            target: way,
          });
          const sets = info.seconds / CHANGE;
          const set = Math.floor(sets);
          const m = sets - set;
          gpu.pass({ program: programs.noise, inputs: { uField: field, uNear: near }, uniforms: { ...scene, uSeed: seed, uGrain: 0.45 * wave, uSet: set, uMix: m * m * (3 - 2 * m) }, target: a });
          const level = levelOf(wave);
          const first = swell > 0 ? take() : null;
          for (let i = 0; i < ROUNDS; i++) {
            gpu.pass({ program: programs.along, inputs: { uImage: a, uWay: way }, uniforms: { uReach: Math.max(2, Math.round(1.1 * wave)) }, target: b });
            gpu.pass({ program: programs.across, inputs: { uImage: b, uWay: way }, uniforms: { uWave: wave, uLevel: level, uGain: i === 0 ? 14 : 5 }, target: a });
            if (first && i === 0) gpu.pass({ program: programs.across, inputs: { uImage: b, uWay: way }, uniforms: { uWave: wave, uLevel: level, uGain: 14 }, target: first });
          }
          gpu.pass({ program: programs.height, inputs: { uImage: a, uWay: way, uEye: eye ?? near, uFirst: first ?? near, uSwelling: swelling ?? near }, uniforms: { uSwell: swell, uGazing: eye !== null, uPhase: [Math.cos(2 * Math.PI * place), Math.sin(2 * Math.PI * place)] }, target: b });
        }
        // The straight ones: the nests of sides are worked out as the picture is drawn, so nothing is smoothed for them.
        let figures = null, nearest = null, relief = b;
        const nests = {};
        if (corners > 0) {
          const nest = FIGURE * wave, { base, count } = cellsSeen(scene, fw, fh, nest);
          Object.assign(nests, { uBase: base, uCell: nest });
          const [spare, standing] = [take(), take()];
          figures = gpu.acquire(count[0], count[1], 'rgba32f');   // places in pixels, which a half float rounds
          gpu.pass({ program: straight.figures, inputs: { uSlope: grain, uSoft: soft }, uniforms: { ...scene, ...nests, uSeed: seed, uHigh: high, uWhorls: values.whorls, uSeconds: info.seconds }, target: figures });
          nearest = gpu.acquire(fw, fh, 'rgba32f');   // whole numbers up to MOST_CELLS squared
          gpu.pass({ program: straight.nearest, inputs: { uFigures: figures, uSoft: soft, uSlope: grain }, uniforms: { ...scene, ...nests, uWave: wave, uHigh: high }, target: nearest });
          gpu.pass({ program: straight.standing, inputs: { uNear: near, uTextured: textured, uGround: ground, uEye: eye ?? near, uClear: clear ?? near }, uniforms: { ...scene, ...stand, uSkyline: skyline, uWave: wave, uGazing: eye !== null, uHigh: high, uOff: 0.5 / high - 0.5 / Math.min(height, 360), uLead: values.lead ?? 0, uShared: shared }, target: standing });
          gpu.pass({ program: straight.height, inputs: { uRound: b, uStanding: standing, uSwelling: swelling ?? near, uEye: eye ?? near }, uniforms: { uCorners: corners, uSwell: swell, uGazing: eye !== null }, target: spare });
          relief = spare;
        }
        gpu.release(mean);
        gpu.release(ground);
        const linear = gpu.acquire(width, height, 'rgba16f');
        gpu.pass({ program: programs.linear, inputs: { uImage: input }, target: linear });
        const drawn = { uScale: scale, uWave: wave, uApart: high / Math.min(height, FIELD_HEIGHTS.at(-1)), uAmount: values.amount, uPaint: values.paint * height, uTint: values.tint, uDye: values.dye ?? 0, uHue: 2 * Math.PI * (info.seconds / 11 - Math.floor(info.seconds / 11)) };
        const inputs = { uImage: input, uLinear: linear, uHeight: relief, uWay: way };
        if (corners > 0) {
          // The rings are counted by fours, since that is how their colours go round.
          gpu.pass({ program: straight.draw, inputs: { ...inputs, uFigures: figures, uSoft: soft, uSlope: grain, uNearest: nearest }, uniforms: { ...drawn, ...scene, ...nests, uHigh: high, uCorners: corners, uTravel: 4 * (turns / 4 - Math.floor(turns / 4)) }, target: output });
          gpu.release(figures);
          gpu.release(nearest);
        } else gpu.pass({ program: programs.draw, inputs, uniforms: drawn, target: output });
        gpu.release(linear);
        for (const t of held) gpu.release(t);
      },
      dispose() {},
    };
  },
};
