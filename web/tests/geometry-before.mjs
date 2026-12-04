// Geometry as it was before FX-42 (web/effects/geometry.js at 0660443, with DR-05's bloom, neon and the golden mandala),
// under the name geometry-before, so that draft-dmt.test.mjs can hold the module as it is, with FX-42's new parameters
// and `face` at 0, to the pixels it drew before. Not a module of the page: only that test loads it.
// Geometry (FX-36), a page prototype (HK-02): full-frame symmetrical geometry, drawn as a tunnel going in, lit by the
// scene's own coarse light. Effect Index entry: geometry (docs/EFFECTS.md links it). Every figure here is guessed; the
// look is built to the DMT references' top (docs/REFERENCES.md: video 1's DMT state, videos 10 and 17): ribbed arches,
// rows of glowing dots and a tunnel in cycling colour, through which the scene's light and dark masses still show.
//
// How it is drawn:
// - Log-polar coordinates about the centre (`x`, `y`, fractions of the width and height): u = scale * folds * log(r / height) / (2 pi)
//   and v = folds * angle / (2 pi). A cell of the pattern is one unit of u by one unit of v, so it keeps its shape as it
//   goes in, and `folds` (a whole number) cells go round the centre.
// - Four families, blended by `form` (0 to 3): 0 a honeycomb lattice, 1 a tunnel of rings and ribs, 2 a spiral of arms,
//   3 a cobweb of spokes and sagging threads. Each family repeats once in u and once in v. Glowing dots sit where its
//   lines cross.
// - The colour is a hue that turns `hue` times a second and changes a little across the pattern. It is a change of
//   chroma about grey with no luminance of its own (the luminance weights of COLOUR_GLSL), so the hue does not move the
//   light, except where a channel clips.
// - Lit by the scene: the input in linear light, box-averaged into a small picture and blurred (a Gaussian of a fortieth
//   of the height, so its reach is about a twentieth), read back smoothly. `takeover` swaps the scene's own texture for
//   that coarse light and darkens the gaps between the lines; the lines and dots are that coarse light times the
//   colour times `glow`. The output is mixed over the input by `amount`, and by the edge mask (`edge` 1 keeps the
//   middle of the frame clear and grows the geometry in from the frame's edges).
// - Near the centre a cell becomes smaller than a few pixels; there the pattern fades to its mean, a soft lit centre.
//
// The flash rule (docs/PLAN.md, "The flash question the geometry waited on, answered"): no part whose light contrast is
// above 0.1 swings any point more than 2 times a second. A point sees FEATURES[i][0] bright lines or dots of family i go
// past for each unit of u the pattern travels, and FEATURES[i][1] for each unit of v it turns. Travel and turn add, so a
// point swings at most |du/dt| * (sum of the u counts) + |dv/dt| * (sum of the v counts) times a second, summed over the
// families that show. `speeds` holds that to HELD_SWINGS (1.5, under the rule's 2) by slowing both speeds by one factor,
// whatever a profile asks.
// The hue is held to MAX_SWINGS turns a second as well, though it moves no light but where a channel clips.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { blurPass, kernelOf } from '../effects/visual-acuity-suppression.js';

export const prototype = true;

/** The most times a second any point's light may swing (docs/PLAN.md). */
export const MAX_SWINGS = 2;

/** What the speeds are held to: under MAX_SWINGS, so that the scene's own changes of light, which the geometry is lit
 *  by, have room under the rule. At 2 a block of the page's flash count reached 3 flashes a second on the test video,
 *  where its moving disc passed under rings going by at 2 a second. */
export const HELD_SWINGS = 1.5;

/** For each family (honeycomb, tunnel, spiral, cobweb): the bright features a point sees go past per unit of u
 *  travelled, and per unit of v turned. Counted from the drawings below, rounded up. */
export const FEATURES = [
  [2, 2], // honeycomb: a column of cells crosses two edges per unit of u (two rows), and a row up to two per unit of v
  [1, 1], // tunnel: one ring per unit of u, one rib per unit of v
  [1, 2], // spiral: the arms run along u + v, one per unit of either; the dots on them slide along an arm by one per unit
  //         of v when the travel and the turn go opposite ways, so up to two per unit of v
  [1, 3], // cobweb: one thread per unit of u; per unit of v one spoke, and a sagging thread that passes down and up again
];

/** The families that show at `form`, with their weights. */
export function weightsOf(form) {
  return FEATURES.map((_, i) => Math.max(0, 1 - Math.abs(form - i)));
}

/** The speeds the shader draws with: `inward` (units of u a second) and the turn (units of v a second), slowed together
 *  so that no point swings more than HELD_SWINGS times a second, and the hue (turns a second) held to MAX_SWINGS. */
export function speeds(values) {
  const folds = Math.round(values.folds);
  const turnV = (values.turn / 360) * folds;
  let nu = 0;
  let nv = 0;
  weightsOf(values.form).forEach((w, i) => {
    if (w > 0) {
      nu += FEATURES[i][0];
      nv += FEATURES[i][1];
    }
  });
  const swings = Math.abs(values.inward) * nu + Math.abs(turnV) * nv;
  const slow = swings > HELD_SWINGS ? HELD_SWINGS / swings : 1;
  const hue = Math.sign(values.hue) * Math.min(Math.abs(values.hue), MAX_SWINGS);
  return { inward: values.inward * slow, turn: turnV * slow, hue, swings: swings * slow };
}

/** The fractional part, for a phase worked out in 64-bit numbers before it goes to the shader. */
const fract = (x) => x - Math.floor(x);

// The input in linear light, averaged over boxes of uStep by uStep pixels (the part of a box outside the frame is left out).
const TO_LINEAR_SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 corner = ivec2(gl_FragCoord.xy) * uStep;
  vec3 sum = vec3(0.0);
  float count = 0.0;
  for (int y = 0; y < uStep; y++) {
    for (int x = 0; x < uStep; x++) {
      ivec2 at = corner + ivec2(x, y);
      if (at.x < size.x && at.y < size.y) {
        sum += srgbToLinear(texelFetch(uImage, at, 0).rgb);
        count += 1.0;
      }
    }
  }
  outColour = vec4(sum / max(count, 1.0), 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLight;
uniform vec2 uSize;
uniform vec2 uCentre;
uniform float uLightStep;
uniform float uFolds;
uniform float uScale;
uniform float uTravel;
uniform float uTurn;
uniform float uHue;
uniform float uForm;
uniform float uAmount;
uniform float uTakeover;
uniform float uGlow;
uniform float uEdge;
uniform float uBloom;
uniform float uNeon;
uniform float uFace;
uniform float uFaceGlow;
out vec4 outColour;
${COLOUR_GLSL}
const float PI = 3.14159265358979;
const float SQRT3 = 1.7320508075688772;

// The distance from x to the nearest whole number.
float toWhole(float x) { return abs(x - floor(x + 0.5)); }

// A line's light at distance d (cell units) from its middle, for a core of half-width w: a bright core and a soft halo.
float line(float d, float w) { return exp(-(d * d) / (w * w)) + 0.35 * exp(-(d * d) / (25.0 * w * w)); }

// A dot's light at distance d from its middle, for a radius w.
float dotAt(float d, float w) { return 1.6 * exp(-(d * d) / (w * w)); }

// The coarse light, read between the small picture's texels.
vec3 coarse(vec2 pixel) {
  vec2 p = pixel / uLightStep - 0.5;
  ivec2 size = textureSize(uLight, 0);
  ivec2 a = ivec2(floor(p));
  vec2 f = p - floor(p);
  vec3 c00 = texelFetch(uLight, clamp(a, ivec2(0), size - 1), 0).rgb;
  vec3 c10 = texelFetch(uLight, clamp(a + ivec2(1, 0), ivec2(0), size - 1), 0).rgb;
  vec3 c01 = texelFetch(uLight, clamp(a + ivec2(0, 1), ivec2(0), size - 1), 0).rgb;
  vec3 c11 = texelFetch(uLight, clamp(a + ivec2(1, 1), ivec2(0), size - 1), 0).rgb;
  return mix(mix(c00, c10, f.x), mix(c01, c11, f.x), f.y);
}

// 0: a honeycomb. Pointy-topped hexagons one unit wide in v; u is stretched by sqrt(3) so that two rows make one unit of u.
float honeycomb(vec2 uv, float w) {
  vec2 p = vec2(uv.y, uv.x * SQRT3);
  const vec2 s = vec2(1.0, SQRT3);
  // Two lattices of centres, at ((i + 0.5), (j + 0.5) sqrt(3)) and at (i, j sqrt(3)); the nearer centre's cell holds p.
  vec2 qa = p - (floor(p / s) + 0.5) * s;
  vec2 qb = p - floor(p / s + 0.5) * s;
  vec2 q = dot(qa, qa) < dot(qb, qb) ? qa : qb;
  vec2 a = abs(q);
  float edge = 0.5 - max(a.x, dot(a, vec2(0.5, 0.5 * SQRT3)));
  // The nearest corner: corners are at 30 + 60k degrees, 1 / sqrt(3) from the middle.
  float angle = atan(q.y, q.x);
  float k = floor((angle - PI / 6.0) / (PI / 3.0) + 0.5);
  float c = PI / 6.0 + k * PI / 3.0;
  float corner = length(q - vec2(cos(c), sin(c)) / SQRT3);
  return line(edge, w) + dotAt(corner, 2.2 * w);
}

// 1: a tunnel. Rings at whole u, lit as ribs, ribs at whole v, and dots where they cross.
float tunnel(vec2 uv, float w) {
  float du = toWhole(uv.x);
  float dv = toWhole(uv.y);
  float ring = line(du, w);
  float rib = 0.7 * line(dv, w);
  float shade = 0.35 * pow(cos(PI * du), 6.0);
  return ring + rib + shade + dotAt(length(vec2(du, dv)), 2.2 * w);
}

// 2: a spiral. Arms along whole u + v, and dots on the arms at whole v.
float spiral(vec2 uv, float w) {
  float arm = toWhole(uv.x + uv.y) / sqrt(2.0);
  float dv = toWhole(uv.y);
  float du = toWhole(uv.x + uv.y);
  float shade = 0.35 * pow(cos(PI * arm * sqrt(2.0)), 6.0);
  return line(arm, w) + shade + dotAt(length(vec2(du, dv)), 2.2 * w);
}

// 3: a cobweb. Spokes at whole v, and threads at whole u that sag towards the centre between the spokes; dew at the
// crossings.
float cobweb(vec2 uv, float w) {
  float f = uv.y - floor(uv.y);
  float sag = 0.22 * (1.0 - (2.0 * f - 1.0) * (2.0 * f - 1.0));
  float thread = toWhole(uv.x + sag);
  float spoke = toWhole(uv.y);
  return line(thread, w) + 0.8 * line(spoke, w) + dotAt(length(vec2(toWhole(uv.x), spoke)), 2.2 * w);
}

// A colour scaled to the luminance of another, so that a tint changes the colour and not the light.
vec3 lumaOf(vec3 colour, vec3 like) {
  float y = dot(colour, LUMINANCE);
  return y > 0.0 ? colour * (dot(like, LUMINANCE) / y) : like;
}

// A colour with a channel over 1 mixed towards its own luminance (held to 1) until no channel is over 1, so that a
// bright line keeps its light whatever its hue, and turns white rather than changing its light as the hue turns.
vec3 intoGamut(vec3 colour) {
  colour = max(colour, 0.0);
  float y = min(dot(colour, LUMINANCE), 1.0);
  float top = max(colour.r, max(colour.g, colour.b));
  if (top <= 1.0) return colour;
  float t = (top - 1.0) / max(top - y, 1e-6);
  return mix(colour, vec3(y), clamp(t, 0.0, 1.0));
}

// A pure hue (one channel at 1, one at 0) at a place on the hue circle, in linear light.
vec3 pureHue(float h) {
  return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
}

// The white-out (DR-05, bloom): a white field of yellow cells, the pattern's lines in iridescent colour that turns with
// the distance from the centre and along the lines, as on a film of oil. g is the pattern's light, uv the cell
// coordinates, hue the turning hue.
vec3 bloomField(float g, vec2 uv, float hue) {
  // Inside a cell, pale yellow towards its middle and white at its rim.
  float inner = pow(cos(PI * toWhole(uv.x)) * cos(PI * toWhole(uv.y)), 2.0);
  vec3 field = mix(vec3(0.95, 0.93, 0.85), vec3(1.0, 0.82, 0.18), 0.75 * inner);
  vec3 film = 0.55 + 0.45 * pureHue(hue + 0.9 * uv.x + 0.35 * g);
  return mix(field, film, clamp(0.55 * g, 0.0, 0.85));
}

// The face in a golden mandala (DR-05, face): drawn here, nobody's likeness, the same left and right. p is the place
// in parts of the mandala's radius from its middle (y up). Returns the colour in linear light and, in w, how much of the
// place it covers (1 inside the mandala, falling to 0 just outside its spikes).
// 1 between lo and hi, falling to 0 over 0.02 at either end.
float window(float x, float lo, float hi) { return smoothstep(lo - 0.02, lo, x) * (1.0 - smoothstep(hi, hi + 0.02, x)); }
float glowLine(float d, float w) { return exp(-(d * d) / (w * w)) + 0.4 * exp(-(d * d) / (16.0 * w * w)); }
vec4 mandala(vec2 p, float glow) {
  vec2 q = vec2(abs(p.x), p.y);
  float r = length(p);
  float a = atan(q.x, q.y); // 0 straight up, the same either side
  const vec3 GOLD = vec3(1.0, 0.6, 0.12);
  const vec3 RED = vec3(1.0, 0.04, 0.02);
  float w = 0.008;
  float gold = 0.0;
  // Sixteen spikes round the rim, and eight longer ones between, their outline drawn in gold.
  float spikes = 0.78 + 0.16 * pow(abs(cos(8.0 * a)), 6.0) + 0.12 * pow(abs(cos(4.0 * a)), 24.0);
  gold += glowLine(r - spikes, w);
  gold += 0.8 * glowLine(r - 0.66, w) + 0.6 * glowLine(r - 0.6, 0.6 * w);
  // A ring of 24 dots between the rings.
  float dots = 24.0 / (2.0 * PI);
  float at = abs(fract(a * dots + 0.5) - 0.5) / dots;
  gold += 1.2 * exp(-(pow(r - 0.63, 2.0) + pow(at * 0.63, 2.0)) / (0.012 * 0.012));
  // Petals between the inner ring and the face.
  float petal = 0.5 + 0.06 * cos(12.0 * a);
  gold += 0.5 * glowLine(r - petal, w);
  // The face: an oval with a dim golden ground, brows that arch over almond eyes with red irises, a nose, lips and a dot
  // on the brow.
  vec2 o = vec2(q.x / 0.3, (q.y + 0.02) / 0.42);
  float oval = length(o);
  gold += glowLine(oval - 1.0, w / 0.33);
  // Each eye an almond: the overlap of two circles, 0.2 wide and 0.1 high.
  vec2 e = q - vec2(0.12, 0.07);
  const float HALF_W = 0.1;
  const float HALF_H = 0.05;
  const float BEND = (HALF_W * HALF_W + HALF_H * HALF_H) / (2.0 * HALF_H);
  float almond = max(length(e + vec2(0.0, BEND - HALF_H)) - BEND, length(e - vec2(0.0, BEND - HALF_H)) - BEND);
  gold += glowLine(almond, w);
  float eye = 1.0 - smoothstep(-0.004, 0.002, almond);
  float iris = length(e);
  // The strokes fade in and out at their ends, so that no halo is cut off square.
  vec2 b = e + vec2(0.0, 0.03);
  gold += 0.9 * glowLine(length(b) - 0.11, w) * smoothstep(0.06, 0.09, b.y);
  gold += 0.8 * glowLine(q.x - 0.022 - 0.12 * (0.02 - q.y), w) * window(q.y, -0.1, 0.02);
  gold += 0.8 * glowLine(length(q - vec2(0.0, -0.085)) - 0.045, w) * (1.0 - smoothstep(0.03, 0.06, q.x)) * (1.0 - smoothstep(-0.09, -0.06, q.y));
  gold += 0.9 * glowLine(q.y - (-0.2 + 0.035 * pow(q.x / 0.11, 2.0)), w) * (1.0 - smoothstep(0.09, 0.12, q.x));
  gold += 0.7 * glowLine(q.y - (-0.235 - 0.012 * (1.0 - pow(q.x / 0.08, 2.0))), w) * (1.0 - smoothstep(0.06, 0.09, q.x));
  gold += 1.4 * exp(-(pow(q.x, 2.0) + pow(q.y - 0.26, 2.0)) / (0.018 * 0.018));
  vec3 colour = GOLD * gold * glow;
  // The irises glow red, with a dark pupil; the eyes' whites are dark gold.
  colour = mix(colour, GOLD * 0.25 * glow, eye * 0.8);
  colour += RED * glow * eye * (1.6 * exp(-(iris * iris) / (0.032 * 0.032)));
  colour *= 1.0 - eye * exp(-(iris * iris) / (0.012 * 0.012));
  // A dim golden ground on the face and between the rings, black between the face and the rings.
  colour += GOLD * glow * (0.1 * (1.0 - smoothstep(0.95, 1.0, oval)) * (1.0 - eye) + 0.06 * smoothstep(0.5, 0.62, r));
  float cover = 1.0 - smoothstep(spikes, spikes + 0.06, r);
  return vec4(colour, cover);
}

void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 pixel = gl_FragCoord.xy;
  // The edge mask: 1 everywhere at edge 0; at edge 1, 1 at the frame's edges falling to 0 at the middle.
  float fromEdge = min(min(pixel.x, uSize.x - pixel.x), min(pixel.y, uSize.y - pixel.y)) / (0.5 * uSize.y);
  float mask = 1.0 - uEdge * smoothstep(0.12, 0.75, fromEdge);
  float share = uAmount * mask;
  if (share <= 0.0 && uFace <= 0.0) {
    outColour = vec4(texel, 1.0);
    return;
  }
  vec2 d = pixel - uCentre;
  float r = max(length(d), 0.5);
  float angle = atan(d.y, d.x);
  float k = uFolds / (2.0 * PI);
  vec2 uv = vec2(uScale * k * log(r / uSize.y) + uTravel, k * angle + uTurn);
  // The size of a cell in pixels, and the fade to the pattern's mean where it is too small to draw.
  float cell = r / (k * max(uScale, 1.0));
  float fade = smoothstep(3.0, 10.0, cell);
  // The lines' core is about 1.5 pixels plus a sixtieth of a cell, so they stay crisp on large cells.
  float w = (1.5 + cell / 60.0) / cell;

  float g = 0.0;
  float wh = max(0.0, 1.0 - abs(uForm - 0.0));
  float wt = max(0.0, 1.0 - abs(uForm - 1.0));
  float ws = max(0.0, 1.0 - abs(uForm - 2.0));
  float wc = max(0.0, 1.0 - abs(uForm - 3.0));
  if (wh > 0.0) g += wh * honeycomb(uv, w);
  if (wt > 0.0) g += wt * tunnel(uv, w);
  if (ws > 0.0) g += ws * spiral(uv, w);
  if (wc > 0.0) g += wc * cobweb(uv, w);
  g = mix(0.45, g, fade);

  // The colour: a hue about grey with no luminance of its own, turning over time and across the pattern.
  float hue = uHue + 0.22 * uv.x + 0.3 * sin(2.0 * PI * uv.y / max(uFolds, 1.0) * 2.0);
  vec3 wheel = 0.5 + 0.5 * cos(2.0 * PI * (hue + vec3(0.0, 1.0 / 3.0, 2.0 / 3.0)));
  vec3 chroma = wheel - dot(wheel, LUMINANCE);
  vec3 tint = max(1.0 + 2.6 * chroma, 0.0);

  vec3 scene = srgbToLinear(texel);
  vec3 light = coarse(pixel);
  vec3 base = mix(scene, light, uTakeover) * mix(1.0, 0.35, uTakeover);
  // The lines take the coarse light's colour turned by the tint, at the coarse light's own luminance.
  // Half of it is the tint alone at that luminance, so the turning hue shows on a scene of one colour.
  vec3 lit = mix(lumaOf(light * tint, light), lumaOf(tint, light), 0.5);
  vec3 gap = lumaOf(base * mix(vec3(1.0), tint, 0.5 * uTakeover), base);
  vec3 drawn = gap + uGlow * g * lit * 1.4;
  // The white-out and the neon (DR-05): at 0 each leaves what is drawn as it was.
  if (uBloom > 0.0) drawn = mix(drawn, bloomField(g, uv, hue), uBloom);
  if (uNeon > 0.0) {
    // Lines in pure, turning hues at their own light, over gaps fallen towards black; the coarse light still shows a little.
    float y = dot(light, LUMINANCE);
    vec3 neon = pureHue(hue) * min(g, 1.2) * uGlow * (0.3 + 0.5 * sqrt(clamp(y, 0.0, 1.0)));
    vec3 ground = 0.12 * light * mix(vec3(1.0), tint, 0.5);
    drawn = mix(drawn, ground + neon, uNeon);
  }
  vec3 linear = intoGamut(mix(scene, drawn, share));
  if (uFace > 0.0) {
    // The mandala sits over the middle, its radius 0.45 of the height.
    // The page's frames run from the top row down, so the face's up is the frame's row 0.
    vec4 m = mandala(vec2(d.x, -d.y) / (0.45 * uSize.y), uFaceGlow);
    linear = intoGamut(mix(linear, m.rgb, uFace * m.w));
  }
  outColour = vec4(clamp(linearToSrgb(linear), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'geometry-before',
  prototype,
  title: 'Geometry',
  summary:
    'Full-frame symmetrical geometry drawn as a tunnel going in (a honeycomb, rings and ribs, a spiral or a cobweb) with glowing dots where its lines cross, in a turning hue, lit by the scene\'s own coarse light. Every figure is guessed.',
  flicker: false,
  built_to:
    'the DMT references\' top (video 1\'s DMT state, videos 10 and 17): ribbed arches, rows of glowing dots and a tunnel in cycling colour, with the scene\'s light and dark masses still showing',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much of the geometry is laid over the scene.', strength: true },
    { name: 'takeover', low: 0, high: 1, default: 0, does: 'How much of the scene\'s fine texture is replaced by its coarse light, with the gaps between the lines darkened.', strength: true },
    { name: 'form', low: 0, high: 3, default: 1, does: 'The family: 0 a honeycomb, 1 a tunnel, 2 a spiral, 3 a cobweb; between, a blend of the two nearest.' },
    { name: 'folds', low: 4, high: 16, default: 12, does: 'How many cells go round the centre (a whole number).', steady: true },
    { name: 'scale', low: 0.5, high: 2, default: 1, does: 'How close the rings are, against the cells round the centre.' },
    { name: 'inward', low: -4, high: 4, default: 0.25, does: 'The tunnel\'s travel inward, in cells a second (negative goes outward). Slowed in the shader so no point swings more than twice a second.', steady: true },
    { name: 'turn', low: -90, high: 90, default: 0, does: 'The turn, in degrees a second. Slowed with the travel so no point swings more than twice a second.', steady: true },
    { name: 'glow', low: 0, high: 2, default: 1, does: 'How bright the lines and dots are, against the scene\'s coarse light.' },
    { name: 'hue', low: -1, high: 1, default: 0.05, does: 'How many turns a second the colour makes round the hue circle.', steady: true },
    { name: 'edge', low: 0, high: 1, default: 0, does: 'At 1 the geometry grows in from the frame\'s edges and the middle stays clear; at 0 it fills the frame.' },
    { name: 'bloom', low: 0, high: 1, default: 0, does: 'The white-out: how far the geometry turns into a white field of yellow cells with iridescent lines (DR-05). At 0 nothing changes.', strength: true },
    { name: 'neon', low: 0, high: 1, default: 0, does: 'How far the lines turn to pure, turning hues over gaps fallen towards black, the coarse light still showing a little (DR-05). It covers the white-out. At 0 nothing changes.', strength: true },
    { name: 'face', low: 0, high: 1, default: 0, does: 'How much of a golden mandala with a face and red eyes, drawn here and the same left and right, sits over the middle, 0.45 of the height across in radius (DR-05). At 0 there is none.', strength: true },
    { name: 'shine', low: 0, high: 2, default: 1, does: 'How bright the mandala\'s gold and the eyes\' red are (DR-05).' },
    { name: 'x', low: 0, high: 1, default: 0.5, does: 'The centre, across the width from the left.' },
    { name: 'y', low: 0, high: 1, default: 0.5, does: 'The centre, down the height from the top.' },
  ],
  create(gpu) {
    const toSmall = gpu.program('geometry/to-small', TO_LINEAR_SMALL);
    const blur = gpu.program('geometry/blur', blurPass(false));
    const draw = gpu.program('geometry/draw', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        // The coarse light: boxes of `step` pixels averaged in linear light, then a Gaussian of a fortieth of the height.
        const step = Math.max(1, Math.round(height / 90));
        const sw = Math.ceil(width / step);
        const sh = Math.ceil(height / step);
        const small = gpu.acquire(sw, sh, 'rgba32f');
        const wide = gpu.acquire(sw, sh, 'rgba32f');
        const light = gpu.acquire(sw, sh, 'rgba32f');
        gpu.pass({ program: toSmall, inputs: { uImage: input }, uniforms: { uStep: step }, target: small });
        const k = kernelOf(height / 40 / step);
        const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
        gpu.pass({ program: blur, inputs: { uImage: small }, uniforms: { ...shared, uStep: [1, 0] }, target: wide });
        gpu.pass({ program: blur, inputs: { uImage: wide }, uniforms: { ...shared, uStep: [0, 1] }, target: light });
        const speed = speeds(values);
        const seconds = info?.seconds ?? 0;
        gpu.pass({
          program: draw,
          inputs: { uImage: input, uLight: light },
          uniforms: {
            uSize: [width, height],
            // The frame's rows are drawn bottom up, so the centre's y is counted from the bottom.
            uCentre: [values.x * width, (1 - values.y) * height],
            uLightStep: step,
            uFolds: Math.round(values.folds),
            uScale: values.scale,
            uTravel: fract(speed.inward * seconds),
            uTurn: fract(speed.turn * seconds),
            uHue: fract(speed.hue * seconds),
            uForm: values.form,
            uAmount: values.amount,
            uTakeover: values.takeover,
            uGlow: values.glow,
            uEdge: values.edge,
            uBloom: values.bloom,
            uNeon: values.neon,
            uFace: values.face,
            uFaceGlow: values.shine,
          },
          target: output,
        });
        gpu.release(small);
        gpu.release(wide);
        gpu.release(light);
      },
      dispose() {},
    };
  },
};
