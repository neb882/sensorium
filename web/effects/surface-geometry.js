// Geometry on surfaces, a page prototype (HK-02): thin straight lines that interlace into stars, diamonds and hexagons, laid
// in patches on the surfaces of the scene and lit by their light. It is a second way of drawing the Effect Index's `geometry`:
// the effect of that name here draws forms that hang before the scene. Built to the descriptions of videos 18, 19 and 21 and of
// the corridor replication in docs/REFERENCES.md: a fine, angular, half see-through lacework in pastel colours, over surfaces
// that keep their own colour. Every figure here is guessed.
//
// How it is drawn.
//
//   1. On a small copy of the picture, at most FIELD_HEIGHT pixels high: its light and lightness, the grain of each surface
//      averaged over GRAIN of the height, how textured each place is and whether it is a sky. These are surface-relief's own
//      passes, copied (FX-82 may not touch that file). STAND joins them into one map of how strongly lines may stand: less on
//      plain places by `texture`, none on a sky, and less than half on textured green, which is taken for leaves, moss and grass.
//   2. At full size, the lines, worked out at each pixel and not kept, so that they are crisp at any size. The scene is divided
//      into patches round points scattered over it. Each has a tiling of its own (hexagons; octagons and squares; or
//      twelve-sided shapes with hexagons and squares), a size, a turn, and a life.
//   3. The pattern is Hankin's "polygons in contact": from the middle of every edge of the tiling two straight lines leave
//      into each tile at a contact angle, and run on, crossing their neighbours, until they have made a star. The two sides of an
//      edge use the same angle, so lines pass from tile to tile unbroken, at any angle: turning it slowly turns stars to crosses.
//      `depth` puts the same tiling, a third the size, inside some of the tiles.
//   4. The turn of a patch follows the surface's grain at its middle, and the tiles are drawn out along it, as they would be on
//      a floor seen from low down or on bark. The lines shift a little with the light beneath them.
//
// A life. Each line starts at the middle of its edge and grows both ways until it meets the others; each starts at its own
// moment, those near the patch's middle first. The patch holds, then goes the way it came, and its next life has another tiling.
// Lines near the border of a patch come last or not at all, so a patch ends raggedly and not along an edge.
//
// `lift` adds one large pattern about the middle of the frame, over the air as well, mirrored into 6 to 12 folds. Only its lines
// are mirrored, never the scene. It comes in from the frame's edges, line by line.
//
// It keeps to the scene (FX-55): the patches are read at the scene's point, the pixel taken back through the inverse of
// `info.moved`'s map. The large pattern of `lift` keeps to the frame. Nothing is held from one frame to the next.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { movedOf } from '../lib/follow.js';
import { ADAPT_GLSL, meanLightness } from '../lib/adapt.js';

export const prototype = true;

export const FIELD_HEIGHT = 360;
const NEAR = 0.0045;     // the first blur of the lightness, of the height
const BEND = 0.01;       // the blur of the lightness that shifts the lines
const GRAIN = 0.05;      // how far slopes are averaged for the grain, of the height
const PATCH = 0.36;      // the spacing of the patches' middles, of the height

// FIELD, BLUR, SLOPE, TEXTURED, GROUND and SCENE_GLSL are copies of surface-relief's; BLUR has a stride besides.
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

// How strongly lines may stand here (r), the light that shifts them (g), and how textured the place is (b).
const STAND = `
uniform sampler2D uNear;
uniform sampler2D uSoft;
uniform sampler2D uTextured;
uniform sampler2D uGround;
uniform float uTexture;
uniform float uCeiling;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 near = texelFetch(uNear, here, 0);
  vec4 soft = texelFetch(uSoft, here, 0);
  float textured = texelFetch(uTextured, here, 0).r;
  // surface-relief takes for a sky what is 1.3 to 1.6 times as light as the ground, and so spares the pale walls of
  // web/scenes/room.jpg, at 1.7 to 1.8. Walls come first here, and the sky of web/scenes/hillside.jpg stands at 2.3 to 2.6.
  float sky = smoothstep(1.75, 1.9, near.a / max(texelFetch(uGround, ivec2(0), 0).r, 1e-3));
  float mask = mix(1.0, textured, max(uTexture, sky));
  // Twigs against a sky make it look textured: what is that much lighter than the ground keeps little there too.
  mask *= 1.0 - 0.85 * sky;
  mask *= 1.0 - smoothstep(uCeiling, uCeiling + 0.12, near.a);
  // Textured and green: leaves, moss and grass. A plain green wall is a wall.
  float green = (soft.g - max(soft.r, soft.b)) / (soft.g + 1e-4);
  mask *= 1.0 - 0.6 * textured * smoothstep(0.04, 0.2, green);
  outColour = vec4(mask, soft.a, textured, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uNear;
uniform sampler2D uSlope;
uniform sampler2D uStand;
uniform int uSeed;
uniform float uScale;
uniform float uHigh;       // the height, in field pixels
uniform float uAmount;
uniform float uSize;
uniform float uLine;
uniform float uDepth;
uniform float uTint;
uniform float uLift;
uniform float uTime;       // seconds at \`speed\`
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
${SCENE_GLSL}
const float PI = 3.14159265;
float chance(ivec2 cell, int life, int k) { return float(grainHash(cell.x, cell.y, life, uSeed, k)) / 4294967296.0; }
vec4 at(sampler2D image, vec2 p) {
  ivec2 last = textureSize(image, 0) - 1;
  vec2 whole = floor(p), f = p - whole;
  ivec2 i = ivec2(whole);
  #define T(x, y) texelFetch(image, clamp(i + ivec2(x, y), ivec2(0), last), 0)
  return mix(mix(T(0, 0), T(1, 0), f.x), mix(T(0, 1), T(1, 1), f.x), f.y);
}
vec2 turned(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

// The tile that holds p: its middle, the way to the middle of one of its edges, how many edges, and how far off they are.
struct Tile { vec2 middle; float way; float sides; float off; };
vec2 hexagon(vec2 p) {
  const vec2 r = vec2(1.0, 1.7320508);
  vec2 a = p - r * floor(p / r + 0.5), b = p - r * (floor((p - 0.5 * r) / r) + 0.5);
  return p - (dot(a, a) < dot(b, b) ? a : b);
}
Tile tileOf(vec2 p, int kind) {
  if (kind == 0) return Tile(hexagon(p), 0.0, 6.0, 0.5);
  if (kind == 1) {
    vec2 c = floor(p + 0.5), d = p - c;
    if (abs(d.x) + abs(d.y) < 0.70710678) return Tile(c, 0.0, 8.0, 0.5);
    return Tile(floor(p) + 0.5, PI / 4.0, 4.0, 0.20710678);
  }
  // Twelve-sided shapes 1 apart, squares between two of them and hexagons between three. An edge is EDGE long.
  const float EDGE = 0.21132487;
  vec2 c = hexagon(p), d = p - c;
  float a = atan(d.y, d.x), k = floor(a / (PI / 6.0) + 0.5), w = k * PI / 6.0;
  if (dot(d, vec2(cos(w), sin(w))) < 1.8660254 * EDGE) return Tile(c, 0.0, 12.0, 1.8660254 * EDGE);
  float even = floor(a / (PI / 3.0) + 0.5) * PI / 3.0;
  vec2 u = vec2(cos(even), sin(even));
  if (abs(dot(d, vec2(-u.y, u.x))) < 0.5 * EDGE) return Tile(c + 0.5 * u, even, 4.0, 0.5 * EDGE);
  float odd = (floor(a / (PI / 3.0)) + 0.5) * PI / 3.0;
  return Tile(c + 0.57735027 * vec2(cos(odd), sin(odd)), odd, 6.0, 0.8660254 * EDGE);
}

// When the line from the middle of an edge starts, 0 to 1. The same from both tiles, and at the point opposite.
float turnOf(vec2 m) { return 0.5 + 0.25 * cos(dot(m, vec2(9.1, 5.3))) + 0.25 * cos(dot(m, vec2(-6.7, 12.9))); }

// The pattern at p: how far a line covers it (x), how far the groove along a line does (y), and which side of the star it is on,
// inside 1 and outside -1 (z). \`grown\` is how far the patch has drawn itself, less what its border holds back.
// \`px\` is one screen pixel and \`wide\` a line's half width, both in tiles.
vec3 lines(vec2 p, int kind, float contact, float grown, float px, float wide, out float inside) {
  Tile t = tileOf(p, kind);
  vec2 d = p - t.middle;
  float wedge = 2.0 * PI / t.sides;
  float k = floor((atan(d.y, d.x) - t.way) / wedge + 0.5);
  vec2 f = turned(d, -(t.way + k * wedge));
  float side = f.y < 0.0 ? -1.0 : 1.0;
  f.y = abs(f.y);
  float half_ = 0.5 * wedge;
  int legs = t.sides > 10.0 ? 3 : t.sides > 7.0 ? 2 : 1;
  // Walk one line in the folded wedge: from the edge's middle to the wedge's side, and mirrored back.
  vec2 from = vec2(t.off, 0.0), run = vec2(-sin(contact), cos(contact)), wall = vec2(-sin(half_), cos(half_));
  float gone = 0.0, last = float(legs) * half_, whole = t.off * sin(last) / cos(contact - last);
  vec3 cover = vec3(0.0);
  // The star's own face, as far as the line at its edge has been drawn.
  float mine = clamp((grown - 0.7 * turnOf(t.middle + t.off * vec2(cos(t.way + k * wedge), sin(t.way + k * wedge)))) / 0.3, 0.0, 1.0);
  cover.z = mine * clamp(dot(from - f, vec2(run.y, -run.x)) / px, -1.0, 1.0);
  for (int i = 0; i < 3; i++) {
    if (i >= legs) break;
    float leg = i % 2 == 0 ? -dot(from, wall) / dot(run, wall) : from.y / -run.y;
    float whose = i == 0 ? k : i == 1 ? k + side : k - side;
    float a = t.way + whose * wedge;
    float start = turnOf(t.middle + t.off * vec2(cos(a), sin(a)));
    float reach = whole * clamp((grown - 0.7 * start) / 0.3, 0.0, 1.0) - gone;
    if (reach > 0.0) {
      float along = clamp(dot(f - from, run), 0.0, min(leg, reach));
      float off = length(f - from - along * run);
      vec2 c = vec2(clamp(0.5 + (wide - off) / px, 0.0, 1.0), 1.0 - smoothstep(wide, 3.2 * wide + px, off));
      cover.xy = max(cover.xy, c * clamp(reach / (3.0 * px), 0.0, 1.0));
    }
    from += leg * run;
    run = i % 2 == 0 ? run - 2.0 * dot(run, wall) * wall : vec2(run.x, -run.y);
    gone += leg;
  }
  // The clear middle of a star, where the smaller pattern goes.
  float clear = t.off * cos(contact);
  inside = (1.0 - smoothstep(0.8 * clear, clear, length(d))) * smoothstep(0.2, 0.4, turnOf(1.7 * t.middle + 0.3));
  return cover;
}

vec3 both(vec2 p, int kind, float contact, float grown, float px, float wide) {
  float inside, none;
  vec3 c = lines(p, kind, contact, grown, px, wide, inside);
  float small = uDepth * inside;
  if (small > 0.01) {
    vec3 n = small * lines(3.0 * p, kind, contact, 1.6 * grown - 0.6, 3.0 * px, 2.2 * wide, none);
    c = vec3(max(c.xy, vec2(0.85, 0.6) * n.xy), c.z + 0.7 * n.z);
  }
  return c;
}

// Pastel pink, gold, green and violet in turn, in linear light, each of luminance near 1.
vec3 pastel(float t) {
  vec3 c[4] = vec3[4](vec3(1.75, 0.70, 1.15), vec3(1.50, 0.92, 0.32), vec3(0.45, 1.20, 0.72), vec3(1.10, 0.80, 2.10));
  t = 4.0 * fract(t);
  int i = int(t);
  return mix(c[i % 4], c[(i + 1) % 4], smoothstep(0.25, 0.75, fract(t)));
}

void main() {
  vec2 here = floor(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, ivec2(here), 0).rgb;
  vec2 p = (here + 0.5) / uScale - 0.5;
  vec4 stand = at(uStand, p);
  float strength = uAmount * stand.r;
  if (strength <= 0.004 && uLift <= 0.0) { outColour = vec4(own, 1.0); return; }
  float zoomed = 1.0 / length(uInverse);
  vec3 cover = vec3(0.0);
  float hue = 0.0;
  if (strength > 0.004) {
    vec2 s = scenePoint(p) / uHigh;
    // Which patch: the nearest middle, seen through a slow bend so that no border is straight.
    vec2 q = s / ${PATCH.toFixed(3)};
    q += 0.13 * vec2(sin(5.1 * q.y + 1.3) + 0.5 * sin(11.0 * q.x), sin(4.7 * q.x + 0.4) + 0.5 * sin(12.0 * q.y));
    ivec2 base = ivec2(floor(q)), cell = base;
    float first = 9.0, second = 9.0;
    vec2 middle = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      ivec2 c = base + ivec2(i, j);
      vec2 m = vec2(c) + 0.5 + 0.8 * (vec2(chance(c, 0, 0), chance(c, 0, 1)) - 0.5);
      float r = length(q - m);
      if (r < first) { second = first; first = r; cell = c; middle = m; } else second = min(second, r);
    }
    float border = second - first;
    // Its life: 4 s to draw itself, a hold, 4 s to withdraw. Each has its own length and its own moment.
    float length_ = mix(17.0, 26.0, chance(cell, 0, 2));
    float turns = uTime / length_ + chance(cell, 0, 3);
    int life = int(floor(turns));
    float age = (turns - floor(turns)) * length_;
    float grown = smoothstep(0.0, 4.5, age) * (1.0 - smoothstep(length_ - 4.5, length_, age));
    grown = 1.5 * grown - 0.55 * (1.0 - smoothstep(0.0, 0.55, border));
    if (grown > 0.0) {
      int kind = int(3.0 * chance(cell, life, 4));
      float swell = sin(2.0 * PI * (uTime / mix(4.0, 6.0, chance(cell, 0, 5)) + chance(cell, 0, 6)));
      // The surface's grain at the patch's middle, on the screen, then turned back into the scene.
      vec2 centre = middle * ${PATCH.toFixed(3)} * uHigh;
      vec2 on = uCentre + uMoved + toScreen(centre - uCentre) / dot(uInverse, uInverse);
      vec4 slope = at(uSlope, on);
      vec2 back = uInverse / length(uInverse);
      vec2 grain = -slope.rg / (slope.b + 1e-7);
      vec2 double_ = vec2(back.x * back.x - back.y * back.y, 2.0 * back.x * back.y);
      grain = vec2(grain.x * double_.x + grain.y * double_.y, grain.y * double_.x - grain.x * double_.y);
      float own_ = 2.0 * PI * chance(cell, life, 7);
      vec2 way = 2.2 * grain + 0.45 * vec2(cos(own_), sin(own_));
      float agree = smoothstep(0.1, 0.6, length(grain));
      float turn = 0.5 * atan(way.y, way.x);
      vec2 local = s - centre / uHigh;
      // The light beneath shifts the lines, as the rise and fall of the surface would.
      local += 0.06 * (stand.g - 0.5) * vec2(0.5, 0.85);
      local = turned(local, -turn);
      local.x /= 1.0 + 0.5 * agree;
      float tile = uSize * mix(0.75, 1.3, chance(cell, life, 8)) * (kind == 2 ? 1.9 : kind == 1 ? 1.15 : 0.85) * (1.0 + 0.02 * swell);
      float px = 1.0 / (uScale * uHigh * tile * zoomed);
      float contact = radians(mix(kind == 0 ? 38.0 : 52.0, kind == 0 ? 72.0 : 70.0, 0.5 + 0.5 * sin(2.0 * PI * (uTime / 23.0 + chance(cell, life, 9)))));
      cover = both(local / tile, kind, contact, grown, px, 0.5 * max(uLine / tile, 0.9 * px));
      // On a plain wall a star's face would read as a stencil: there it is mostly lines.
      cover.z *= mix(0.2, 0.75, stand.b);
      cover *= strength * (0.85 + 0.15 * swell);
      hue = chance(cell, life, 10) + 0.9 * (local.x + 0.6 * local.y) / uSize * 0.2 + uTime / 40.0;
    }
  }
  if (uLift > 0.0) {
    // One large pattern about the middle of the frame, its lines mirrored into an even number of folds.
    vec2 d = (p - 0.5 * (vec2(textureSize(uStand, 0)) - 1.0)) / uHigh;
    float folds = 6.0 + 2.0 * floor(4.0 * chance(ivec2(0), 0, 11));
    float r = length(d), sector = 2.0 * PI / folds;
    float a = atan(d.y, d.x) + 0.15 * sin(uTime / 9.0);
    a = abs(a - sector * floor(a / sector + 0.5));
    vec2 f = r * vec2(cos(a), sin(a));
    float tile = 0.42;
    float px = 1.0 / (uScale * uHigh * tile);
    float grown = 1.6 * uLift - 1.1 * (1.0 - smoothstep(0.05, 0.8, r));
    float contact = radians(61.0 + 7.0 * sin(uTime / 5.0));
    vec3 c = grown > 0.0 ? both(f / tile, 2, contact, grown, px, 0.5 * max(uLine / tile, 0.9 * px)) : vec3(0.0);
    // None at the very middle: a hub of light there would read as the end of a tunnel.
    c *= smoothstep(0.0, 0.15, uLift) * smoothstep(0.06, 0.3, r) * vec3(0.42, 0.3, 0.1);
    if (c.x > cover.x) { hue = 1.3 * r + uTime / 40.0; }
    cover = max(cover, c);
  }
  if (max(cover.y, abs(cover.z)) <= 0.002) { outColour = vec4(own, 1.0); return; }
  vec3 linear = srgbToLinear(own);
  // Lit by the surface: mostly the light round it, partly the pixel's own, so that the surface's detail runs through a line.
  float round_ = dot(at(uNear, p).rgb, LUMINANCE), here_ = dot(linear, LUMINANCE);
  float light = mix(round_, here_, 0.45);
  // A line lies on what stands up and is lost in the dark gaps between: bark, weave and gravel break it.
  cover.x *= mix(0.35, 1.0, smoothstep(0.35, 1.0, (here_ + 0.002) / (round_ + 0.002)));
  vec3 ink = mix(linear / max(dot(linear, LUMINANCE), 1e-3), pastel(hue), uTint);
  vec3 line = ink * (0.03 + 2.6 * light / (1.0 + 2.6 * light));
  // Between the lines light is only multiplied, the same in each channel, so the surface keeps its hue: a groove along each
  // line, and the faces of a star a little lighter than those round it.
  linear *= exp(0.45 * cover.z - 0.75 * cover.y);
  outColour = vec4(clamp(linearToSrgb(clamp(mix(linear, line, min(1.3 * cover.x, 1.0)), 0.0, 1.0)), 0.0, 1.0), 1.0);
}`;

export default {
  name: 'surface-geometry',
  prototype: true,
  title: 'Geometry on surfaces',
  index: 'https://effectindex.com/effects/geometry',
  flicker: false,
  built_to: 'descriptions of videos 18, 19 and 21 and of a corridor replication in docs/REFERENCES.md, by a second model',
  follows: true,
  dims: 0.33,   // pinned to the scene, as surface-relief is
  summary: 'Thin straight lines interlace into stars, diamonds and hexagons in patches on the surfaces of the scene, lit by their light.',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How solid the lines are where they stand strongest. At 0 there are none on the surfaces.', strength: true },
    { name: 'size', low: 0.04, high: 0.3, default: 0.085, does: 'The width of one tile of the pattern, as a part of the height. Each patch is a little larger or smaller.', strength: false },
    { name: 'line', low: 0.001, high: 0.01, default: 0.0026, does: 'The width of a line, as a part of the height. It is never drawn under nine tenths of a pixel.', strength: false },
    { name: 'depth', low: 0, high: 1, default: 0.9, does: 'How strongly a smaller pattern stands inside the stars. At 0 there is none.', strength: false },
    { name: 'tint', low: 0, high: 1, default: 0.8, does: 'How far the lines take pastel colours of their own. At 0 they are the surface\'s colour, made lighter.', strength: false },
    { name: 'speed', low: 0, high: 3, default: 1, does: 'How fast patches draw themselves in, swell, turn from stars to crosses and withdraw. At 1 a patch lasts 17 to 26 seconds; at 0 all stands still.', strength: false, steady: true },
    { name: 'texture', low: 0, high: 1, default: 0.65, does: 'How far the lines keep to textured places. At 0 they are as strong on plain ones; a sky takes none either way.', strength: false },
    { name: 'ceiling', low: 0, high: 1, default: 0.85, does: 'The lightness above which the lines on surfaces fade out.', strength: false },
    { name: 'adapt', low: 0, high: 1, default: 1, does: 'How far the lightness is read as if a dim scene were lit as a bright one.', strength: false },
    { name: 'lift', low: 0, high: 1, default: 0, does: 'How far the lines leave the surfaces: one large pattern of 6 to 12 folds about the middle, over the air too, coming in from the frame\'s edges.', strength: true },
  ],
  create(gpu, { seed }) {
    const programs = {
      field: gpu.program('surface-geometry/field', FIELD),
      blur: gpu.program('surface-geometry/blur', BLUR),
      slope: gpu.program('surface-geometry/slope', SLOPE),
      textured: gpu.program('surface-geometry/textured', TEXTURED),
      ground: gpu.program('surface-geometry/ground', GROUND),
      stand: gpu.program('surface-geometry/stand', STAND),
      draw: gpu.program('surface-geometry', FRAGMENT),
    };
    return {
      apply({ input, output, values, info, width, height }) {
        const scale = Math.max(1, height / FIELD_HEIGHT);
        const fw = Math.ceil(width / scale), fh = Math.ceil(height / scale);
        const high = height / scale;
        const held = [];
        const take = (w = fw, h = fh) => { const t = gpu.acquire(w, h, 'rgba32f'); held.push(t); return t; };
        const blur = (source, spare, target, sigma, stride = 1) => {
          gpu.pass({ program: programs.blur, inputs: { uImage: source }, uniforms: { uStep: [stride, 0], uSigma: sigma / stride }, target: spare });
          gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, stride], uSigma: sigma / stride }, target });
        };
        const [field, near, slope, soft, stand, a, b] = [take(), take(), take(), take(), take(), take(), take()];
        const mean = meanLightness(gpu, input, width, height);
        gpu.pass({ program: programs.field, inputs: { uImage: input, uMean: mean }, uniforms: { uAdapt: values.adapt, uScale: scale }, target: field });
        gpu.release(mean);
        blur(field, a, near, NEAR * high);
        blur(near, a, soft, BEND * high);
        gpu.pass({ program: programs.slope, inputs: { uField: field, uNear: near }, target: b });
        blur(b, a, slope, GRAIN * high, 3);
        gpu.pass({ program: programs.textured, inputs: { uField: field, uNear: near }, uniforms: { uStep: 0.0065 * high }, target: b });
        const ground = take(1, 1);
        gpu.pass({ program: programs.ground, inputs: { uNear: near }, target: ground });
        gpu.pass({ program: programs.stand, inputs: { uNear: near, uSoft: soft, uTextured: b, uGround: ground }, uniforms: { uTexture: values.texture, uCeiling: values.ceiling }, target: stand });
        const moved = movedOf(info);
        gpu.pass({
          program: programs.draw,
          inputs: { uImage: input, uNear: near, uSlope: slope, uStand: stand },
          uniforms: {
            uMoved: [moved.x / scale, moved.y / scale],
            uInverse: [Math.cos(moved.turn) / moved.zoom, Math.sin(moved.turn) / moved.zoom],
            uCentre: [fw / 2, fh / 2],
            uSeed: seed, uScale: scale, uHigh: high, uAmount: values.amount, uSize: values.size, uLine: values.line, uDepth: values.depth,
            uTint: values.tint, uLift: values.lift, uTime: values.speed * info.seconds,
          },
          target: output,
        });
        for (const t of held) gpu.release(t);
      },
      dispose() {},
    };
  },
};
