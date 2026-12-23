// Geometry on surfaces, a page prototype (HK-02): inlaid tilework of stars, diamonds and hexagons, laid in patches on the
// surfaces of the scene. Each tile is a tone of the surface's own colour, and a thin groove runs between them. It is a second
// way of drawing the Effect Index's `geometry`: the effect of that name here draws forms that hang before the scene. Built to
// the descriptions of videos 18, 19 and 21 and of the corridor replication in docs/REFERENCES.md: a fine, angular, half
// see-through lacework over surfaces that keep their own colour. Coloured lines were tried first and read as wire laid on the
// picture (FX-82, round 3). Every figure here is guessed.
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
//      Where two lines cross, one passes over and the other breaks for a hair on either side, over and under by turns. A line
//      is a groove, pressed in: its side toward the lamp is shaded and the far side lit. The shapes the lines cut a tile into
//      are lighter and darker by turns; what lies between the stars keeps the surface's own tone. All of it works on each
//      pixel's own light, so weave, wood and twigs run on under the tiles. `depth` puts the same tiling, a third the size,
//      inside the stars, only where they are drawn large enough for its lines to stay apart.
//   4. The turn of a patch follows the surface's grain at its middle, and the tiles are drawn out along it, as they would be on
//      a floor seen from low down or on bark. The lines shift a little with the light beneath them.
//
// Whole figures. A tile's star stands only where all of it lies inside its own patch and off the sky, and it is as strong as the
// surface under the whole of it, so that no star is cut, by a patch's border or by a thing's, and no two patches overlap.
// One that lies over two surfaces of different light stands back. Toward a patch's border the tiles fade one after another.
// `amount` says how many stand as well as how solid they are.
//
// A life. The figures of a patch are drawn one after another. Each line starts at the middle of its tile's edge and grows until
// it meets the others. The patch holds, then goes the way it came, and its next life has another tiling.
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
export const PATCH = 0.62;      // the spacing of the patches' middles, of the height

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

// How strongly lines may stand here (r), the light that shifts them (g), how textured the place is (b), and that it is no sky (a).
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
  // Twigs against a sky make it look textured, so a sky is held apart by its light alone: no figure touches one.
  float clear = 1.0 - sky;
  mask *= 1.0 - smoothstep(uCeiling, uCeiling + 0.12, near.a);
  // Textured and green: leaves, moss and grass. A plain green wall is a wall.
  float green = (soft.g - max(soft.r, soft.b)) / (soft.g + 1e-4);
  mask *= 1.0 - 0.6 * textured * smoothstep(0.04, 0.2, green);
  outColour = vec4(mask, soft.a, textured, clear);
}`;

/** The tilings. The tests build a shader of their own from this same text. */
export const TILES_GLSL = `
vec2 turned(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
// The tile that holds p: its middle, the way to the middle of one of its edges, how many edges, and how far off they are.
struct Tile { vec2 middle; float way; float sides; float off; };
vec2 hexagon(vec2 p) {
  const vec2 r = vec2(1.0, 1.7320508);
  vec2 a = p - r * floor(p / r + 0.5), b = p - r * (floor(p / r) + 0.5);
  return p - (dot(a, a) < dot(b, b) ? a : b);
}
Tile tileOf(vec2 p, int kind) {
  if (kind == 0) return Tile(hexagon(p), 0.0, 6.0, 0.5);
  if (kind == 1) {
    vec2 c = floor(p + 0.5), d = p - c;
    if (abs(d.x) + abs(d.y) < 0.70710678) return Tile(c, 0.0, 8.0, 0.5);
    return Tile(floor(p) + 0.5, 3.14159265 / 4.0, 4.0, 0.20710678);
  }
  // Twelve-sided shapes 1 apart, squares between two of them and hexagons between three. An edge is EDGE long.
  const float EDGE = 0.21132487;
  vec2 c = hexagon(p), d = p - c;
  float a = atan(d.y, d.x), k = floor(a / (3.14159265 / 6.0) + 0.5), w = k * 3.14159265 / 6.0;
  if (dot(d, vec2(cos(w), sin(w))) < 1.8660254 * EDGE) return Tile(c, 0.0, 12.0, 1.8660254 * EDGE);
  float even = floor(a / (3.14159265 / 3.0) + 0.5) * 3.14159265 / 3.0;
  vec2 u = vec2(cos(even), sin(even));
  if (abs(dot(d, vec2(-u.y, u.x))) < 0.5 * EDGE) return Tile(c + 0.5 * u, even, 4.0, 0.5 * EDGE);
  float odd = (floor(a / (3.14159265 / 3.0)) + 0.5) * 3.14159265 / 3.0;
  return Tile(c + 0.57735027 * vec2(cos(odd), sin(odd)), odd, 6.0, 0.8660254 * EDGE);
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
uniform float uTone;
uniform float uEdge;
uniform float uLift;
uniform float uTime;       // seconds at \`speed\`
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
${SCENE_GLSL}
const float PI = 3.14159265, PATCH = ${PATCH.toFixed(3)};
float chance(ivec2 cell, int life, int k) { return float(grainHash(cell.x, cell.y, life, uSeed, k)) / 4294967296.0; }
vec4 at(sampler2D image, vec2 p) {
  ivec2 last = textureSize(image, 0) - 1;
  vec2 whole = floor(p), f = p - whole;
  ivec2 i = ivec2(whole);
  #define T(x, y) texelFetch(image, clamp(i + ivec2(x, y), ivec2(0), last), 0)
  return mix(mix(T(0, 0), T(1, 0), f.x), mix(T(0, 1), T(1, 1), f.x), f.y);
}

${TILES_GLSL}
// When a line or a figure starts, 0 to 1. The same for the point opposite.
float turnOf(vec2 m) { return 0.5 + 0.25 * cos(dot(m, vec2(9.1, 5.3))) + 0.25 * cos(dot(m, vec2(-6.7, 12.9))); }

// Which patch q is in (its cell and middle), and how far q is from that patch's nearest border, under 0 outside it. Both in
// cells of the lattice.
vec2 middleOf(ivec2 c) { return vec2(c) + 0.5 + 0.5 * (vec2(chance(c, 0, 0), chance(c, 0, 1)) - 0.5); }
void patchOf(vec2 q, out ivec2 cell, out vec2 middle) {
  ivec2 base = ivec2(floor(q));
  float first = 1e9;
  for (int k = 0; k < 9; k++) {
    ivec2 c = base + ivec2(k % 3 - 1, k / 3 - 1);
    vec2 m = middleOf(c);
    float r = dot(q - m, q - m);
    if (r < first) { first = r; cell = c; middle = m; }
  }
}
// Round the patch's own cell, not q's: a neighbour of the patch can be two cells from q.
float borderOf(vec2 q, ivec2 cell, vec2 middle) {
  float first = dot(q - middle, q - middle), border = 1e9;
  for (int k = 0; k < 9; k++) if (k != 4) {
    vec2 m = middleOf(cell + ivec2(k % 3 - 1, k / 3 - 1));
    border = min(border, (dot(q - m, q - m) - first) / (2.0 * length(m - middle)));
  }
  return border;
}

// A patch, as its figures need it: where its tiles lie in the scene, and how far it has drawn itself. With \`all\` every tile
// is drawn (the large pattern of \`lift\`).
struct Laid { bool all; ivec2 cell; vec2 origin; float turn; float stretch; float tile; int kind; float share; float grown; vec2 lamp; };
vec2 inScene(Laid l, vec2 p) { p *= l.tile; p.x *= l.stretch; return l.origin + turned(p, l.turn); }

// How far the figure in a tile has been drawn, 0 to 1, less what the surface under it holds back (y). A figure stands only
// where the whole of it lies inside its own patch and off the sky, so none is cut and no two patches overlap.
vec2 figure(Laid l, Tile t) {
  if (l.all) return vec2(l.grown, 1.0);
  vec2 at_ = inScene(l, t.middle);
  float room = PATCH * borderOf(at_ / PATCH, l.cell, l.origin / PATCH) - t.off * l.tile * l.stretch - 0.012;
  if (room <= 0.0) return vec2(0.0);
  float mine = turnOf(2.3 * t.middle + 0.7);
  if (t.sides < 5.0) mine = 0.55 + 0.45 * mine;   // the small squares fill in after the stars they join
  // By \`amount\`, a figure is there faintly and whole before it is strong: never as a stub.
  float shown = smoothstep(0.75 * mine, 0.75 * mine + 0.2, l.share);
  // A field ends by its tiles fading one after another toward the border, each from its own distance.
  float from = 0.03 * turnOf(1.9 * t.middle + 1.7);
  shown *= smoothstep(from, from + 0.04, room);
  // The surface under the whole figure: its middle and six places round it.
  float stand = 0.0, clear = 1.0, sum = 0.0, squares = 0.0;
  for (int k = 0; k < 7; k++) {
    float a = float(k) * PI / 3.0;
    vec2 p = inScene(l, t.middle + (k == 6 ? vec2(0.0) : 0.75 * t.off * vec2(cos(a), sin(a)))) * uHigh;
    vec4 s = at(uStand, uCentre + uMoved + toScreen(p - uCentre) / dot(uInverse, uInverse));
    stand += s.r / 7.0;
    clear = min(clear, s.a);
    sum += s.g / 7.0;
    squares += s.g * s.g / 7.0;
  }
  // A figure whose places differ much in light lies over the edge of a thing, and stands back: one field, one surface.
  // Rough ground differs more within itself, and is allowed more.
  float most = 0.08 + 0.2 * stand;
  shown *= 1.0 - smoothstep(most, most + 0.1, sqrt(max(0.0, squares - sum * sum)));
  return vec2(clamp(l.grown * 3.0 - 2.0 * mine, 0.0, 1.0), shown * stand * smoothstep(0.3, 0.8, clear));
}

// The pattern at p: the lit edge of the groove between two tiles (x) and its shaded edge (y), the tone of the tile (z), above 0
// lighter and below 0 darker than the surface, and the groove itself (w); all by the strength of the surface under the figure.
// \`px\` is one screen pixel and \`wide\` a groove's half width, both in tiles.
vec4 lines(Laid l, vec2 p, float contact, float px, float wide, out float inside) {
  inside = 0.0;
  Tile t = tileOf(p, l.kind);
  vec2 drawn = figure(l, t);
  if (drawn.x <= 0.0 || drawn.y <= 0.0) return vec4(0.0);
  vec2 d = p - t.middle;
  float wedge = 2.0 * PI / t.sides;
  float k = floor((atan(d.y, d.x) - t.way) / wedge + 0.5);
  vec2 f = turned(d, -(t.way + k * wedge));
  float side = f.y < 0.0 ? -1.0 : 1.0;
  f.y = abs(f.y);
  vec2 lamp = turned(l.lamp, -(t.way + k * wedge));
  lamp.y *= side;
  float half_ = 0.5 * wedge;
  int legs = t.sides > 10.0 ? 3 : t.sides > 7.0 ? 2 : 1;
  // Walk one line in the folded wedge: from the edge's middle to the wedge's side, and mirrored back.
  vec2 from = vec2(t.off, 0.0), run = vec2(-sin(contact), cos(contact)), wall = vec2(-sin(half_), cos(half_));
  vec2 ray = vec2(cos(half_), sin(half_));
  float last = float(legs) * half_, whole = t.off * sin(last) / cos(contact - last), gone = 0.0;
  // What a line leaves clear of one that passes over it: half that one, half its own and a hair.
  float hair = 2.0 * wide + max(0.7 * wide, 0.8 * px);
  // The next tile's figure may not stand: then two lines end in a point at the edge, and neither passes over.
  bool crossed = false;
  if (length(f - from) < 6.0 * hair) {
    float a = t.way + k * wedge;
    vec2 next = figure(l, tileOf(t.middle + 1.02 * t.off * vec2(cos(a), sin(a)), l.kind));
    crossed = next.x > 0.5 && next.y > 0.0;
  }
  vec4 cover = vec4(0.0);
  // The tones of the shapes within a tile, from the star's points inward: by turns lighter and darker, the middle by the kind of
  // tile. What lies between the stars keeps the surface's own tone, so a field has no outline but its figures.
  float tone = 0.0, own_ = 0.25 * (turnOf(2.9 * t.middle + 2.1) - 0.5);
  for (int i = 0; i < 3; i++) {
    if (i >= legs) break;
    float past = clamp(0.5 + dot(from - f, vec2(run.y, -run.x) * (i % 2 == 0 ? 1.0 : -1.0)) / px, 0.0, 1.0);
    float next = i == legs - 1 ? (t.sides < 5.0 ? -1.0 : t.sides < 7.0 ? 0.9 : t.sides < 9.0 ? 0.75 : 0.6) : i == 0 ? -0.8 : 1.0;
    tone = mix(tone, next + own_, past);
    float leg = i % 2 == 0 ? -dot(from, wall) / dot(run, wall) : from.y / -run.y;
    float whose = i == 0 ? k : i == 1 ? k + side : k - side;
    float start = turnOf(3.1 * t.middle + 4.0 * vec2(cos(whose * wedge), sin(whose * wedge)));
    float reach = whole * clamp((drawn.x - 0.5 * start) / 0.5, 0.0, 1.0) - gone;
    if (reach > 0.0) {
      float along = clamp(dot(f - from, run), 0.0, min(leg, reach));
      vec2 away = f - from - along * run;
      float off = length(away);
      // Over and under by turns: with the faces of the pattern in two colours, the line that passes over is the one with the
      // same colour on the same hand at every crossing. That holds across tiles too.
      float lean = side * (i % 2 == 0 ? -1.0 : 1.0);
      float open = 1.0;
      for (int e = 0; e < 2; e++) {
        int crossing = i + e;
        if (crossing == legs || (crossing == 0 && !crossed)) continue;
        if (lean == (crossing % 2 == 0 ? 1.0 : -1.0)) continue;
        float c = abs(dot(run, crossing % 2 == 0 ? vec2(1.0, 0.0) : ray));
        float apart = max(2.0 * c * sqrt(max(0.0, 1.0 - c * c)), 0.35);
        open *= clamp(0.5 + ((e == 0 ? along : leg - along) * apart - hair) / px, 0.0, 1.0);
      }
      // Pressed in: across the groove the side toward the lamp is in shade and the far side is lit.
      float w = max(wide, 0.75 * px), slope = dot(away, lamp) / w;
      float edge = slope * exp(0.5 - 0.5 * off * off / (w * w)), floor_ = exp(-off * off / (w * w));
      cover.xyw = max(cover.xyw, open * clamp(reach / (3.0 * px), 0.0, 1.0) * vec3(max(-edge, 0.0), max(edge, 0.0) + 0.35 * floor_, floor_));
    }
    from += leg * run;
    run = i % 2 == 0 ? run - 2.0 * dot(run, wall) * wall : vec2(run.x, -run.y);
    gone += leg;
  }
  // The clear middle of a star, where the smaller pattern goes.
  float clear = t.off * cos(contact);
  inside = drawn.y * drawn.x * (1.0 - smoothstep(0.8 * clear, clear, length(d))) * step(6.0, t.sides);
  cover.z = tone * smoothstep(0.55, 1.0, drawn.x);
  return cover * drawn.y;
}

vec4 both(Laid l, vec2 p, float contact, float px, float wide) {
  float inside, none;
  vec4 c = lines(l, p, contact, px, wide, inside);
  // The smaller pattern is a third of the size. It stands only where that leaves several pixels between its lines.
  float small = uDepth * inside * smoothstep(0.012, 0.006, px);
  if (small > 0.01) {
    l.all = true;
    l.grown = clamp(2.0 * l.grown - 1.0, 0.0, 1.0);
    vec4 n = small * lines(l, 3.0 * p, contact, 3.0 * px, 2.0 * wide, none);
    c = vec4(max(c.xy, n.xy), c.z + 0.5 * n.z, max(c.w, n.w));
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
  if (uAmount <= 0.0 && uLift <= 0.0) { outColour = vec4(own, 1.0); return; }
  float zoomed = 1.0 / length(uInverse);
  vec4 cover = vec4(0.0);
  float hue = 0.0;
  if (uAmount > 0.0 && stand.a > 0.004) {
    vec2 s = scenePoint(p) / uHigh;
    ivec2 cell; vec2 middle;
    patchOf(s / PATCH, cell, middle);
    // Its life: 4.5 s to draw itself, a hold, 4.5 s to withdraw. Each has its own length and its own moment.
    float length_ = mix(24.0, 36.0, chance(cell, 0, 2));
    float turns = uTime / length_ + chance(cell, 0, 3);
    int life = int(floor(turns));
    float age = (turns - floor(turns)) * length_;
    float grown = smoothstep(0.0, 4.5, age) * (1.0 - smoothstep(length_ - 4.5, length_, age));
    if (grown > 0.0) {
      Laid l;
      l.all = false;
      l.cell = cell;
      l.grown = grown;
      l.kind = int(3.0 * chance(cell, life, 4));
      // The first few figures come at a small \`amount\`, the rest as it rises.
      l.share = uAmount * 1.15 - 0.12 * chance(cell, life, 12);
      float swell = sin(2.0 * PI * (uTime / mix(4.0, 6.0, chance(cell, 0, 5)) + chance(cell, 0, 6)));
      // The surface's grain at the patch's middle, on the screen, then turned back into the scene.
      l.origin = middle * PATCH;
      vec2 centre = l.origin * uHigh;
      vec2 on = uCentre + uMoved + toScreen(centre - uCentre) / dot(uInverse, uInverse);
      vec4 slope = at(uSlope, on);
      vec2 back = uInverse / length(uInverse);
      vec2 grain = -slope.rg / (slope.b + 1e-7);
      vec2 double_ = vec2(back.x * back.x - back.y * back.y, 2.0 * back.x * back.y);
      grain = vec2(grain.x * double_.x + grain.y * double_.y, grain.y * double_.x - grain.x * double_.y);
      float own_ = 2.0 * PI * chance(cell, life, 7);
      vec2 way = 2.2 * grain + 0.45 * vec2(cos(own_), sin(own_));
      l.turn = 0.5 * atan(way.y, way.x);
      l.stretch = 1.0 + 0.2 * smoothstep(0.1, 0.6, length(grain));
      l.lamp = turned(vec2(-0.5, -0.85), -l.turn);
      l.tile = uSize * mix(0.85, 1.15, chance(cell, life, 8)) * (l.kind == 2 ? 1.5 : l.kind == 1 ? 1.0 : 0.8);
      // The light beneath shifts the lines, as the rise and fall of the surface would.
      vec2 local = s - l.origin + clamp(0.02 * (stand.g - 0.5), -0.006, 0.006) * vec2(0.5, 0.85);
      local = turned(local, -l.turn);
      local.x /= l.stretch;
      float px = 1.0 / (uScale * uHigh * l.tile * zoomed);
      float contact = radians(mix(l.kind == 0 ? 38.0 : 52.0, l.kind == 0 ? 70.0 : 68.0, 0.5 + 0.5 * sin(2.0 * PI * (uTime / 23.0 + chance(cell, life, 9)))));
      cover = both(l, local / l.tile, contact, px, 0.5 * max(uLine / l.tile, 0.9 * px));
      cover *= sqrt(uAmount) * stand.a * (0.88 + 0.12 * swell);
      hue = chance(cell, life, 10) + 0.18 * (local.x + 0.6 * local.y) / 0.085 + uTime / 40.0;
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
    Laid l;
    l.all = true;
    l.kind = 2;
    l.grown = clamp(grown, 0.0, 1.0);
    l.lamp = turned(vec2(-0.5, -0.85), 0.0);
    vec4 c = grown > 0.0 ? both(l, f / tile, contact, px, 0.5 * max(uLine / tile, 0.9 * px)) : vec4(0.0);
    // None at the very middle: a hub of light there would read as the end of a tunnel.
    c *= smoothstep(0.0, 0.15, uLift) * smoothstep(0.06, 0.3, r) * vec4(0.8, 0.8, 0.2, 0.8);
    if (c.w > cover.w) { hue = 1.3 * r + uTime / 40.0; }
    cover = vec4(max(cover.xy, c.xy), cover.z + c.z, max(cover.w, c.w));
  }
  if (max(max(cover.x, cover.y), abs(cover.z)) <= 0.002) { outColour = vec4(own, 1.0); return; }
  vec3 linear = srgbToLinear(own);
  // Everything here works on the pixel's own light, so weave, wood and twigs run on under the tiles. A tile is lighter or
  // darker and a little more vivid; the groove has a shaded and a lit edge. The three channels are multiplied alike, and moved
  // from or to their grey together, so the hue stays the surface's own.
  // The steps are taken on the eye's scale and not as shares of the light, so that they are as strong on dark cloth as on
  // plaster: a tile's by its tone, a groove's by its two edges.
  vec3 made = linear;
  float light = dot(linear, LUMINANCE), least = min(made.r, min(made.g, made.b));
  float vivid = 1.0 + 0.45 * uTone * abs(cover.z);
  if (light - least > 1e-5) vivid = min(vivid, light / (light - least));
  made = light + (made - light) * vivid;
  float now = max(pow(light, 1.0 / 2.4), 0.05);
  float round_ = max(pow(dot(at(uNear, p).rgb, LUMINANCE), 1.0 / 2.4), 0.05);
  float step_ = uTone * cover.z * (0.17 + 0.1 * round_) * min(1.0, 0.3 + 0.7 * now / round_) + 0.13 * uEdge * (cover.x - cover.y);
  float then_ = max(now + step_, 0.3 * now);
  made *= pow(then_ / now, 2.4);
  if (uTint > 0.0) made = mix(made, pastel(hue) * dot(made, LUMINANCE), uTint * cover.w);
  float most = max(made.r, max(made.g, made.b));
  if (most > 1.0) made /= most;
  outColour = vec4(clamp(linearToSrgb(max(made, 0.0)), 0.0, 1.0), 1.0);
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
  summary: 'Inlaid tiles of stars, diamonds and hexagons in tones of the surface\'s own colour, with thin grooves between them, in patches on the surfaces of the scene.',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How many figures stand on the surfaces and how strongly they show. At 0 there are none.', strength: true },
    { name: 'size', low: 0.04, high: 0.3, default: 0.15, does: 'The width of one tile of the pattern, as a part of the height. Each patch is a little larger or smaller.', strength: false },
    { name: 'line', low: 0.001, high: 0.01, default: 0.0036, does: 'The width of a groove, as a part of the height. It is never drawn under nine tenths of a pixel.', strength: false },
    { name: 'depth', low: 0, high: 1, default: 0.2, does: 'How strongly a smaller pattern stands inside the stars, where they are drawn large enough to hold it. At 0 there is none.', strength: false },
    { name: 'tone', low: 0, high: 1.5, default: 1, does: 'How far the tiles differ in light and vividness from the surface\'s own colour. At 0 only the grooves are seen.', strength: false },
    { name: 'edge', low: 0, high: 2, default: 1, does: 'How strongly the lit and the shaded edge of a groove show. At 0 there are only the tiles.', strength: false },
    { name: 'tint', low: 0, high: 1, default: 0.1, does: 'How much pastel colour of its own runs along a groove. At 0 it keeps to the surface\'s colour.', strength: false },
    { name: 'speed', low: 0, high: 3, default: 1, does: 'How fast patches draw themselves in, swell, turn from stars to crosses and withdraw. At 1 a patch lasts 24 to 36 seconds; at 0 all stands still.', strength: false, steady: true },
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
            uTint: values.tint, uTone: values.tone, uEdge: values.edge, uLift: values.lift, uTime: values.speed * info.seconds,
          },
          target: output,
        });
        for (const t of held) gpu.release(t);
      },
      dispose() {},
    };
  },
};
