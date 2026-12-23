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
//      `texture`, and on none that is plain and much lighter than the lower half of the frame, which is taken for a sky.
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

// The mean lightness of the lower half of the frame, where the ground is: what a sky is judged against. Against the whole
// frame's mean, a sky that fills half of it would raise its own bar.
const GROUND = `
uniform sampler2D uNear;
out vec4 outColour;
void main() {
  vec2 size = vec2(textureSize(uNear, 0));
  float sum = 0.0;
  for (int y = 0; y < 24; y++) for (int x = 0; x < 48; x++) {
    sum += texelFetch(uNear, ivec2(size * vec2((float(x) + 0.5) / 48.0, 0.5 + (float(y) + 0.5) / 48.0)), 0).a;
  }
  outColour = vec4(sum / 1152.0, 0.0, 0.0, 1.0);
}`;

// The way the ridges run: (r, g) its unit vector, b the outward share s of the way across, a where ridges may stand.
const DIRECTION = `
uniform sampler2D uSlope;
uniform sampler2D uNear;
uniform sampler2D uTextured;
uniform int uSeed;
uniform float uCell;
uniform float uWhorls;
uniform float uTexture;
uniform float uCeiling;
uniform sampler2D uGround;
uniform float uTurns;
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
float chance(ivec2 cell, int k) { return float(grainHash(cell.x, cell.y, 0, uSeed, k)) / 4294967296.0; }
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
    vec2 centre = vec2(cell) + 0.5 + 0.7 * (vec2(chance(cell, 0), chance(cell, 1)) - 0.5);
    vec2 d = at - centre;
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
  float angle = 0.5 * atan(both.y, both.x);
  vec2 run = vec2(cos(angle), sin(angle));
  float s = dot(vec2(-run.y, run.x), outward);
  // Where it may stand: on texture, and not on the brightest parts (a pale sky).
  float light = texelFetch(uNear, here, 0).a;
  // A plain place much lighter than the ground is taken for sky, at noon and at dusk, and keeps none. Measured on the
  // trial pictures: skies stand at 2.6 times the ground's lightness and walls at 1.2 times or less.
  float sky = smoothstep(1.3, 1.6, light / max(texelFetch(uGround, ivec2(0), 0).r, 1e-3));
  float mask = mix(1.0, texelFetch(uTextured, here, 0).r, max(uTexture, sky));
  mask *= 1.0 - smoothstep(uCeiling, uCeiling + 0.12, light);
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

const BILINEAR = `
vec4 at(sampler2D image, vec2 p) {
  ivec2 last = textureSize(image, 0) - 1;
  vec2 whole = floor(p), f = p - whole;
  ivec2 i = ivec2(whole);
  #define T(x, y) texelFetch(image, clamp(i + ivec2(x, y), ivec2(0), last), 0)
  return mix(mix(T(0, 0), T(1, 0), f.x), mix(T(0, 1), T(1, 1), f.x), f.y);
}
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

// The height drawn: the travelling wave (r) and where it may stand (g).
const HEIGHT = `
uniform sampler2D uImage;
uniform sampler2D uWay;
uniform vec2 uPhase;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 wave = texelFetch(uImage, here, 0).rg;
  vec4 way = texelFetch(uWay, here, 0);
  outColour = vec4(wave.x * uPhase.x + way.b * wave.y * uPhase.y, way.a, way.rg);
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
      linear: gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT),
      draw: gpu.program('surface-relief', FRAGMENT),
    };
    return {
      apply({ input, output, values, info, width, height }) {
        const scale = Math.max(1, height / FIELD_HEIGHT);
        const fw = Math.ceil(width / scale), fh = Math.ceil(height / scale);
        const high = height / scale;
        const held = [];
        const take = () => { const t = gpu.acquire(fw, fh, 'rgba32f'); held.push(t); return t; };
        const blur = (source, spare, target, sigma) => {
          gpu.pass({ program: programs.blur, inputs: { uImage: source }, uniforms: { uStep: [1, 0], uSigma: sigma }, target: spare });
          gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, 1], uSigma: sigma }, target });
        };
        const [field, near, slope, way, a, b] = [take(), take(), take(), take(), take(), take()];
        const mean = meanLightness(gpu, input, width, height);
        gpu.pass({ program: programs.field, inputs: { uImage: input, uMean: mean }, uniforms: { uAdapt: values.adapt, uScale: scale }, target: field });
        blur(field, a, near, NEAR * high);
        gpu.pass({ program: programs.slope, inputs: { uField: field, uNear: near }, target: b });
        blur(b, a, slope, GRAIN * high);
        gpu.pass({ program: programs.textured, inputs: { uField: field, uNear: near }, uniforms: { uStep: 0.0065 * high }, target: b });

        const ground = gpu.acquire(1, 1, 'rgba32f');
        gpu.pass({ program: programs.ground, inputs: { uNear: near }, target: ground });

        const moved = movedOf(info);
        const scene = {
          uMoved: [moved.x / scale, moved.y / scale],
          uInverse: [Math.cos(moved.turn) / moved.zoom, Math.sin(moved.turn) / moved.zoom],
          uCentre: [fw / 2, fh / 2],
        };
        const wave = values.size * high;
        const turns = values.speed * info.seconds;
        const place = turns - Math.floor(turns);
        gpu.pass({
          program: programs.direction,
          inputs: { uSlope: slope, uNear: near, uTextured: b, uGround: ground },
          uniforms: { ...scene, uSeed: seed, uCell: WHORL * wave, uWhorls: values.whorls, uTexture: values.texture, uCeiling: values.ceiling, uTurns: 2 * (turns / 2 - Math.floor(turns / 2)) },
          target: way,
        });
        gpu.release(mean);
        gpu.release(ground);
        const sets = info.seconds / CHANGE;
        const set = Math.floor(sets);
        const m = sets - set;
        gpu.pass({ program: programs.noise, inputs: { uField: field, uNear: near }, uniforms: { ...scene, uSeed: seed, uGrain: 0.45 * wave, uSet: set, uMix: m * m * (3 - 2 * m) }, target: a });
        const level = levelOf(wave);
        for (let i = 0; i < ROUNDS; i++) {
          gpu.pass({ program: programs.along, inputs: { uImage: a, uWay: way }, uniforms: { uReach: Math.max(2, Math.round(1.1 * wave)) }, target: b });
          gpu.pass({ program: programs.across, inputs: { uImage: b, uWay: way }, uniforms: { uWave: wave, uLevel: level, uGain: i === 0 ? 14 : 5 }, target: a });
        }
        gpu.pass({ program: programs.height, inputs: { uImage: a, uWay: way }, uniforms: { uPhase: [Math.cos(2 * Math.PI * place), Math.sin(2 * Math.PI * place)] }, target: b });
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
