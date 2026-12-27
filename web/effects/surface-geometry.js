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
//      averaged over GRAIN of the height, how textured each place is and whether it is a sky. These are the passes
//      of lib/textured.js, which surface-relief shares. STAND joins them into one map of how strongly lines may stand: less on
//      plain places by `texture`, and none on a sky. In a room a window's sky is told by its colour (lib/walls.js), and
//      the outline of a pale thing, such as a door in a white wall, stays clear of the tiles.
//      Whether it is a room is asked of the frame as it came in, once for both effects (lib/room.js): the ridges of surface-relief, drawn
//      before the tiles, make a wall's top edge rough, and the tiles then took a room for none in one version and not in the next.
//      The grain is read off a copy of its own (EVEN), and how strongly each figure stands is worked out once, in a table (FIGURES).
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
//   4. A patch lies along the surface's grain round its middle, on the nearest of six directions of its own, and its tiles are
//      drawn out that way, as they would be on a floor seen from low down or on bark. A plain wall or carpet has no grain, and the patch keeps a turn
//      of its own from its place and the seed. PATCHES holds this for every patch. The lines shift a little with the light beneath them.
//
// Whole figures. A tile's star stands only where all of it lies inside its own patch and off the sky, and it is as strong as the
// surface under the whole of it, so that no star is cut, by a patch's border or by a thing's, and no two patches overlap.
// One that lies over two surfaces of different light stands back. Where a tile would be cut by its patch's border, small stars
// stand in its place, each whole too and on none of the tiles that stand (FX-92). `amount` says how far a patch has grown out from
// its middle as well as how solid its figures are: at any `amount` the figures that stand are joined, and at 1 all stand (FX-107).
// With `lead` past 0.15 no ridges lie under the tiles, so the tiles run on to the patch's border and are cut there against the next patch's, and
// there are no small stars: whole figures left a bare strip along it (DR-23, step 6). No figure lies over two surfaces there either.
//
// Lines first (DR-27). With `lead` past 0.15 the lines are what is seen and not the tones between them, or tiles of eight and twelve sides
// read as dots: they run on over every crossing, at steeper angles that make every star pointed, on tiles LARGER times as wide, lit on dark
// ground and pressed in on light ground, and they even out the grain they cross. On rough ground a line takes on most of the colour it
// crosses and more of the grain, or it reads as wire laid on top. All of it begins at 0.15, where every tile is gone for a moment.
// The large pattern of `lift` is not gone there, and its lines switch at once; no draft sets it.
//
// A life. A tiling holds for 24 to 36 seconds. Then a front crosses the patch: ahead of it the old figures withdraw one after
// another, behind it those of the next tiling draw themselves, each line from the middle of its tile's edge until it meets the
// others. No figure stands across the front, and no patch is ever bare. With `lead` past 0.15 a figure comes nearer to the front, and the front
// cuts its rim.
//
// `lift` adds one large pattern about the middle of the frame, over the air as well, mirrored into 6 to 12 folds. Only its lines
// are mirrored, never the scene. It comes in from the frame's edges, line by line.
//
// It keeps to the scene (FX-55): the patches are read at the scene's point, the pixel taken back through the inverse of
// `info.moved`'s map. The large pattern of `lift` keeps to the frame. Nothing is held from one frame to the next but how
// surely it is a room, which the run holds.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { movedOf } from '../lib/follow.js';
import { meanLightness } from '../lib/adapt.js';
import { LEAD_GLSL } from '../lib/lead.js';
import { frameSays, CEILING_GLSL } from '../lib/frame.js';
import { roomInputs, roomPrograms } from '../lib/room.js';
import { PLACE_GLSL } from '../lib/walls.js';
import { AT_GLSL, EVEN, SCENE_GLSL, SLOPE, SLOPE_SCALE, TEXTURED_AT } from '../lib/textured.js';

export const prototype = true;

export const FIELD_HEIGHT = 240;   // the stars are drawn at full size, so what lies under them can be coarse (docs/reports/PF-03.md)
const GRAIN_ROWS = 120;  // the rows of the copy that the grain is read from
const PLACED = 360;      // the rows the patches' places are counted on: they are the same whatever FIELD_HEIGHT is
const NEAR = 0.0045;     // the first blur of the lightness, of the height
const BEND = 0.01;       // the blur of the lightness that shifts the lines
const GRAIN = 0.05;      // how far slopes are averaged for the grain, of the height
export const PATCH = 0.75;      // the spacing of the patches' middles, of the height

// How strongly lines may stand here (r), the light that shifts them (g), that no outline of a pale thing in a room runs here (b), and
// that it is no sky (a).
const STAND = `
uniform sampler2D uNear;
uniform sampler2D uSoft;
uniform sampler2D uTextured;
uniform sampler2D uGround;   // what is said of the frame's sky, and how surely it is a room (a)
uniform float uTexture;
uniform float uCeiling;
out vec4 outColour;
${AT_GLSL}
${TEXTURED_AT}
${CEILING_GLSL}
${PLACE_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 near = texelFetch(uNear, here, 0);
  vec4 soft = at(uSoft, (vec2(here) + 0.5) * vec2(textureSize(uSoft, 0)) / vec2(textureSize(uNear, 0)) - 0.5);
  float textured = texturedAt(uTextured, vec2(here));
  // Where the frame is no room, surface-relief takes for a sky what is 1.3 to 1.6 times as light as the ground. The tiles ask for more:
  // the pale walls of web/scenes/room.jpg stand at 1.7 to 1.8, and the sky of web/scenes/hillside.jpg at 2.3 to 2.6.
  vec4 frame = texelFetch(uGround, ivec2(0), 0);
  vec2 place = (vec2(here) + 0.5) / vec2(textureSize(uNear, 0));
  float pane = windowAt(frame, place);
  float sky = max(smoothstep(1.75, 1.9, near.a / frame.r) * (1.0 - min(frame.a, 1.0)), pane);
  float mask = mix(1.0, textured, max(uTexture, sky));
  // Twigs against a sky make it look textured, so a sky is held apart by its light alone: no figure touches one.
  float clear = 1.0 - sky;
  mask *= mix(underCeiling(near.a, uCeiling, frame.a), underCeiling(near.a, uCeiling, 0.0), pane) * (1.0 - 0.7 * pane);
  outColour = vec4(mask, soft.a, besideOutline(frame, place), clear);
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

const STRETCH = '1.2';   // how far tiles are drawn out along a grain
const TURNS = '0.15';    // the `lead` at which the tiles let go of the grain
const LARGER = '1.8';    // how many times their size they are past it

const NEARER = '0.2';    // how much of its half width a figure then keeps from the front that turns its patch's tiling
const SUNK = '0.7';      // how much of a line's own colour rough ground takes from it there

// The middle of a patch, in cells of the lattice.
const MIDDLE_GLSL = `
vec2 middleOf(ivec2 c) { return vec2(c) + 0.5 + 0.5 * (vec2(chance(c, 0, 0), chance(c, 0, 1)) - 0.5); }
`;

// Nine texels a patch. The first: the way its surface's grain runs, in steps of 30 degrees in the scene (x; -1 where the patch keeps a
// turn of its own), how far it stands (y), and its middle, in cells of the lattice (zw). A patch takes the nearest of six directions
// of its own, 30 degrees apart: with the same six for all, a slope whose grain lies between two would leave every patch on it undecided.
// One whose reading comes near to another direction, to none, or to the frame's edge fades out, turns while it is gone and comes
// back. So one that lies just there is faint in a still picture too. On three photographs that pan by 2.2 pixels, roll by 0.23
// degrees or come 0.3 percent nearer a frame, with eight seeds, none turned while it stood at more than a tenth, and its strength
// changed by less than a half in a frame (docs/reports/FX-92.md); a faster move, or a cut, can do more. The grain is read at 25 places,
// each counting less toward the frame's edge, where the blur has only the edge itself to read.
// The other eight are its borders with the patches round it: the way out across each (xy), how far out along that it lies (z), and
// how much further a figure drawn out along the grain reaches that way than one that is not (w).
const PATCHES = `
uniform sampler2D uSlope;
uniform ivec2 uBase;
uniform float uHigh;
uniform float uOff;
uniform float uShare;      // the rows of the copy the grain is read from, over the field's
uniform int uSeed;
uniform float uLead;
out vec4 outColour;
${HASH_GLSL}
${SCENE_GLSL}
${AT_GLSL}
float chance(ivec2 cell, int life, int k) { return float(grainHash(cell.x, cell.y, life, uSeed, k)) / 4294967296.0; }
${MIDDLE_GLSL}
const float STRETCH = ${STRETCH}, SEEN = 0.2;
void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy), cell = uBase + ivec2(texel.x / 9, texel.y);
  int part_ = texel.x % 9;
  vec2 at_ = middleOf(cell), middle = at_ * ${PATCH.toFixed(3)}, size = vec2(textureSize(uSlope, 0)) / uShare;
  vec4 slope = vec4(0.0);
  float all = 0.0, seen = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 p = (middle + 0.075 * vec2(i, j) - uOff) * uHigh;
    p = uCentre + uMoved + toScreen(p - uCentre) / dot(uInverse, uInverse);
    vec2 inside = min(p, size - 1.0 - p) / uHigh;
    float w = exp(-0.2 * float(i * i + j * j)), here = w * smoothstep(0.02, 0.16, min(inside.x, inside.y));
    if (here > 0.0) slope += here * at(uSlope, (p + 0.5) * uShare - 0.5);
    all += w;
    seen += here;
  }
  slope /= max(seen, 1e-4);
  // How sure the grain is: nothing where the slopes are weak or point every way. The coils that surface-relief lays on a plain wall
  // are such weak slopes.
  float sure = smoothstep(0.7, 1.7, uHigh * uShare * sqrt(slope.b / ${SLOPE_SCALE.toFixed(1)})) * smoothstep(0.05, 0.45, length(slope.rg) / (slope.b + ${1e-7 * SLOPE_SCALE}));
  // The way the grain runs, a quarter turn from the slope, brought from the screen into the scene, in steps of 30 degrees from the
  // patch's own first direction.
  float first = chance(cell, 0, 14);
  float steps = mod((0.5 * atan(-slope.g, -slope.r) - atan(uInverse.y, uInverse.x)) / 0.5235988 + 0.5 - first, 6.0), part = fract(steps);
  // How much of the reading is in the frame, 0 to 1: a patch with less than SEEN goes by its own turn.
  float share = seen / all, wide = 1.0 + 9.0 * (1.0 - share);   // one that is only partly read changes faster
  float asked = mix(0.2, 0.7, chance(cell, 0, 15));   // each patch its own, so that no surface leaves all of them undecided
  bool grained = sure > asked && share > SEEN;
  float stands = share > SEEN ? smoothstep(0.02, min(0.1 * wide, 0.19), abs(sure - asked)) : 1.0;
  if (grained) stands = min(stands, smoothstep(0.01, min(0.045 * wide, 0.3), min(part, 1.0 - part)));
  stands = min(stands, mix(1.0, smoothstep(0.0, 0.14, abs(share - SEEN)), smoothstep(0.0, asked, sure)));
  float way = grained ? min(floor(steps), 5.0) + first : -1.0;
  // With \`lead\` the ridges give way to the tiles, and a patch that fades for its surface's grain would leave the place bare: there each keeps
  // a turn of its own. It fades out, turns and comes back while \`lead\` is low and the ridges still stand.
  if (uLead > 0.0) {
    if (uLead > ${TURNS}) { way = -1.0; stands = 1.0; }
    stands *= smoothstep(0.0, ${TURNS}, abs(uLead - ${TURNS}));
  }
  outColour = vec4(way, stands, at_);
  if (part_ == 0) return;
  int n = part_ < 5 ? part_ - 1 : part_;
  vec2 to = middleOf(cell + ivec2(n % 3 - 1, n / 3 - 1)) - at_;
  float turn = 0.5235988 * way, apart = length(to), lean = dot(to, vec2(cos(turn), sin(turn))) / apart;
  outColour = vec4(to / apart, 0.5 * apart, way < 0.0 ? 1.0 : sqrt(1.0 + (STRETCH * STRETCH - 1.0) * lean * lean));
}`;

// How a patch lies at a place, and how strong a figure of it is: the same text for the table of figures and for the picture.
const LAID_GLSL = `
uniform sampler2D uPatches;
uniform sampler2D uStand;
uniform ivec2 uBase;
uniform int uSeed;
uniform float uScale;
uniform float uHigh;       // the height, in field pixels
uniform float uOff;        // from the middle of a field pixel to that of one of PLACED rows, in heights
uniform float uAmount;
uniform float uSize;
uniform float uLine;
uniform float uTime;       // seconds at \`speed\`
${HASH_GLSL}
${LEAD_GLSL}
${SCENE_GLSL}
// Whether the lines are what is seen: past TURNS, where every tile is gone for a moment, so that none is seen to
// switch. The large pattern of \`lift\` does, at once.
#define LINES (uLead > ${TURNS} ? 1.0 : 0.0)
const float PI = 3.14159265, PATCH = ${PATCH.toFixed(3)};
const float CROSSING = 12.0, REACH = 0.8;   // seconds, and how far from its middle a patch goes, in heights
float chance(ivec2 cell, int life, int k) { return float(grainHash(cell.x, cell.y, life, uSeed, k)) / 4294967296.0; }
${TILES_GLSL}
// When a line or a figure starts, 0 to 1. The same for the point opposite.
float turnOf(vec2 m) { return 0.5 + 0.25 * cos(dot(m, vec2(9.1, 5.3))) + 0.25 * cos(dot(m, vec2(-6.7, 12.9))); }

// Which patch q is in (its cell and middle), and how far q is from that patch's nearest border, under 0 outside it. Both in
// cells of the lattice.
vec4 patchAt(ivec2 c, int k) {
  c = clamp(c - uBase, ivec2(0), textureSize(uPatches, 0) / ivec2(9, 1) - 1);
  return texelFetch(uPatches, ivec2(9 * c.x + k, c.y), 0);
}
vec2 middleOf(ivec2 c) { return patchAt(c, 0).zw; }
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
// A patch, as its figures need it: where its tiles lie in the scene, and how far it has drawn itself. With \`all\` every tile
// is drawn (the large pattern of \`lift\`). With \`small\` it is the small figures that fill a patch's edge, which stand only where the
// patch's own figures do not.
struct Laid { ivec2 cell; int life; bool all; bool small; vec2 origin; float turn; float stretch; float tile; int kind; int whole; float share; float grown; vec2 lamp; vec3 front; float strength; float corner; };
// How much finer the small figures are than the patch's own, by its tiling: they are all about one size.
float finer(Laid l) { return l.whole == 0 ? 2.0 : l.whole == 1 ? 2.5 : 3.5; }
vec2 inScene(Laid l, vec2 p) { p = turned(p * l.tile, l.corner); p.x *= l.stretch; return l.origin + turned(p, l.turn); }

vec4 borders[8];   // of the pixel's patch, from the table
// How far a tile lies inside its patch's nearest border, in heights, less what a figure wants for itself: above 0 the figure stands.
// Once \`lead\` is past TURNS every one stands and is cut at the border, for no ridges fill a bare strip there. Every tile is gone at TURNS itself, so
// that none is seen to switch. [At 0 in its place a block of 20 pixels changes by 36 levels in a step of 0.01, and a slope makes the small stars pop.]
float roomOf(Laid l, Tile t) {
  if (uLead > ${TURNS}) return 1.0;
  vec2 d = inScene(l, t.middle) - l.origin;
  float border = 1e9, reach = t.off * l.tile;
  for (int k = 0; k < 8; k++) border = min(border, PATCH * borders[k].z - dot(d, borders[k].xy) - reach * borders[k].w);
  return border - 0.004 - 0.003 * turnOf(1.9 * t.middle + 1.7);
}
// Whether the whole of a small figure lies on tiles whose own figures do not stand: the points of its star, which
// are the middles of its tile's edges.
bool bare(Laid l, Tile t) {
  float times = finer(l);
  l.tile *= times;
  l.kind = l.whole;
  for (int k = 0; k < int(t.sides); k++) {
    float a = t.way + 2.0 * PI * float(k) / t.sides;
    vec2 p = t.middle + 0.98 * t.off * vec2(cos(a), sin(a));
    if (roomOf(l, tileOf(p / times, l.kind)) > 0.0) return false;
  }
  return true;
}

// How far a figure has been drawn by how far it is on its own side of the front (\`l.front\`: the way across the front, and where
// it is) between a patch's old tiling and its new one.
float drawnBy(Laid l, Tile t) {
  // Past TURNS a figure comes nearer to it, and the front cuts its rim, so that the seam is no wider for the larger tiles.
  float past = dot(inScene(l, t.middle) - l.origin, l.front.xy) - l.front.z - t.off * l.tile * l.stretch * (uLead > ${TURNS} ? ${NEARER} : 1.0);
  // With \`lead\` no ridges stand under the front, so it is narrower.
  return clamp((past - 0.02 * (1.0 - 0.9 * uLead) * turnOf(2.3 * t.middle + 0.7)) / (0.07 - 0.04 * uLead), 0.0, 1.0);
}

// How far the figure in a tile has been drawn, 0 to 1, less what the surface under it holds back (y). A figure stands only
// where the whole of it lies inside its own patch and off the sky, so none is cut and no two patches overlap; past TURNS its patch's border cuts it.
vec2 figure(Laid l, Tile t) {
  if (l.all) return vec2(l.grown, 1.0);
  vec2 at_ = inScene(l, t.middle);
  float room = roomOf(l, t);
  if (room <= 0.0 || (l.small && !bare(l, t))) return vec2(0.0);
  float drawn = drawnBy(l, t);
  if (drawn <= 0.0) return vec2(0.0);
  // A patch grows out from its middle, ring by ring, as \`amount\` rises, so that what stands is joined. A square, and a hexagon between
  // twelve-sided shapes, comes a little after its place would have it: else it would stand at the rim on one neighbour alone. The
  // lot moves a figure by less than that.
  float late = t.sides < 5.0 ? 0.37 : l.kind == 2 && t.sides < 7.0 ? 0.3 : 0.0;
  float mine = min((length(at_ - l.origin) + l.tile * (late + 0.05 * turnOf(2.3 * t.middle + 0.7))) / REACH, 1.0);
  // By \`amount\`, a figure is there faintly and whole before it is strong: never as a stub.
  float shown = l.strength * smoothstep(0.75 * mine, 0.75 * mine + 0.2, l.share);
  shown *= smoothstep(0.0, 0.008, room);
  // Where the ridges lead no figure stands: judged at its middle and at six places round it, so that the ridges cut none.
  if (uLead > 0.0) {
    float keep = tilesKeep(at_);
    for (int k = 0; k < 6; k++) keep = min(keep, tilesKeep(inScene(l, t.middle + 0.6 * t.off * vec2(cos(float(k) * PI / 3.0), sin(float(k) * PI / 3.0)))));
    if (keep <= 0.0) return vec2(0.0);
    shown *= keep;
  }
  // The surface under the whole figure: its middle and six places round it.
  float stand = 0.0, clear = 1.0, sum = 0.0, squares = 0.0;
  for (int k = 0; k < 7; k++) {
    float a = float(k) * PI / 3.0;
    vec2 p = inScene(l, t.middle + (k == 6 ? vec2(0.0) : 0.75 * t.off * vec2(cos(a), sin(a)))) * uHigh - uOff * uHigh;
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
  return vec2(drawn, shown * stand * smoothstep(0.3, 0.8, clear));
}

// Where a point of the scene, in heights, is on the screen, in field pixels.
vec2 onScreen(vec2 s) { return uCentre + uMoved + toScreen(s * uHigh - uOff * uHigh - uCentre) / dot(uInverse, uInverse); }
// What is laid at p, a pixel of the field, where the light is \`soft\`: the patch, the place in its tiling (on_), one screen pixel and
// a groove's half width in tiles, the angle of its lines, its swell and the turn of its colours.
void laidAt(vec2 p, float soft, out Laid l, out vec2 on_, out float px, out float wide, out float contact, out float swell, out float hue) {
  vec2 s = scenePoint(p) / uHigh + uOff;
  ivec2 cell; vec2 middle;
  patchOf(s / PATCH, cell, middle);
  // Its life: a tiling stays until a front crosses the patch in CROSSING seconds, and the next stands behind it, so a patch is
  // never bare. Each life has its own length and its own moment.
  float length_ = mix(24.0, 36.0, chance(cell, 0, 2));
  float turns = uTime / length_ + chance(cell, 0, 3);
  int life = int(floor(turns));
  float age = (turns - floor(turns)) * length_, facing = 2.0 * PI * chance(cell, life, 13);
  vec3 front = vec3(cos(facing), sin(facing), mix(-REACH, REACH, min(age / CROSSING, 1.0)));
  if (dot(s - middle * PATCH, front.xy) < front.z) front = -front;
  else life -= 1;
  l.cell = cell;
  l.life = life;
  l.all = false;
  l.small = false;
  l.grown = 1.0;
  l.front = front;
  l.kind = l.whole = int(3.0 * chance(cell, life, 4));
  // Every patch begins at a small \`amount\` of its own, and grows as it rises.
  l.share = uAmount * 1.15 - 0.12 * chance(cell, life, 12);
  swell = sin(2.0 * PI * (uTime / mix(4.0, 6.0, chance(cell, 0, 5)) + chance(cell, 0, 6)));
  // The surface's grain at the patch's middle, on the screen, then turned back into the scene.
  l.origin = middle * PATCH;
  vec4 set = patchAt(cell, 0);
  l.turn = set.x < 0.0 ? PI * chance(cell, life, 7) : 0.5235988 * set.x;
  l.stretch = set.x < 0.0 ? 1.0 : ${STRETCH};
  l.strength = set.y;
  for (int k = 0; k < 8; k++) borders[k] = patchAt(cell, k + 1);
  // Octagons and squares stand on a corner: along a level grain they would read as graph paper.
  l.corner = l.whole == 1 ? 0.25 * PI : 0.0;
  l.lamp = turned(vec2(-0.5, -0.85), -l.turn - l.corner);
  // Past TURNS, where every tile is gone for a moment, they come back LARGER times the size: no ridges lie under them there, and the
  // lines of a small tile stand too close to be followed. [A curve of \`size\` in a draft would swing them with its \`settle\`.]
  l.tile = uSize * (uLead > ${TURNS} ? ${LARGER} : 1.0) * mix(0.85, 1.15, chance(cell, life, 8)) * (l.kind == 2 ? 1.5 : l.kind == 1 ? 1.0 : 0.8);
  // The light beneath shifts the lines, as the rise and fall of the surface would.
  vec2 local = s - l.origin + clamp(0.02 * (soft - 0.5), -0.006, 0.006) * vec2(0.5, 0.85);
  local = turned(local, -l.turn);
  local.x /= l.stretch;
  px = 1.0 / (uScale * uHigh * l.tile / length(uInverse));
  float sway = 0.5 + 0.5 * sin(2.0 * PI * (uTime / 23.0 + chance(cell, life, 9)));
  // Past TURNS the lines run closer to the middles of their tiles. At the first angles a star of eight or twelve leaves a clear shape of up
  // to 0.6 of its tile, with so many corners that it is seen as a disc, and one of six is so blunt that a field of them is a net of cracks.
  contact = radians(l.kind == 0 ? mix(mix(38.0, 70.0, sway), mix(60.0, 72.0, sway), LINES) : mix(mix(52.0, 68.0, sway), mix(66.0, 76.0, sway), LINES));
  on_ = turned(local, -l.corner) / l.tile;
  wide = 0.5 * max(uLine / l.tile, 0.9 * px);
  // Toward the patch's border, where a tile would be cut, smaller ones stand in its place: stars of six, whole as well.
  if (roomOf(l, tileOf(on_, l.kind)) <= 0.0) {
    l.small = true;
    l.kind = 0;
    float times = finer(l);
    l.tile /= times;
    on_ *= times; px *= times; wide *= 0.75 * times;
    contact = radians(60.0);
  }
  hue = chance(cell, life, 10) + 0.18 * (local.x + 0.6 * local.y) / 0.085 + uTime / 40.0;
}
`;

// The figures' strengths, for the frame with \`uEdge\` field pixels more on every side, a pixel for two by two: at each the figure in whose tile it
// lies, how far that is drawn (x) and how strong it is (y, and 2 more for a small one), and where its middle is (zw), by which the
// picture tells that it has found the figure it looks for. All of this is the same for every pixel of a figure.
const FIGURES = `
uniform int uEdge;
out vec4 outColour;
${AT_GLSL}
${LAID_GLSL}
void main() {
  vec2 p = 2.0 * gl_FragCoord.xy - 0.5 - float(uEdge), on_;
  Laid l;
  float px, wide, contact, swell, hue;
  laidAt(p, 0.5, l, on_, px, wide, contact, swell, hue);
  Tile t = tileOf(on_, l.kind);
  vec2 drawn = figure(l, t);
  outColour = vec4(drawn.x, drawn.y + (l.small ? 2.0 : 0.0), inScene(l, t.middle));
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uNear;
uniform sampler2D uFigures;
uniform sampler2D uTextured;
uniform int uEdge;
uniform float uDepth;
uniform float uTint;
uniform float uTone;
uniform float uGroove;
uniform float uLift;
out vec4 outColour;
${COLOUR_GLSL}
${AT_GLSL}
${TEXTURED_AT}
${LAID_GLSL}
// The strength of the figure in a tile, from the table at the tile's middle; worked out here where the table holds another
// figure there, as beside a front, or does not reach.
vec2 strengthOf(Laid l, Tile t) {
  if (l.all) return vec2(l.grown, 1.0);
  vec2 middle = inScene(l, t.middle);
  ivec2 k = ivec2(floor(0.5 * (onScreen(middle) + 0.5 + float(uEdge))));
  if (all(greaterThanEqual(k, ivec2(0))) && all(lessThan(k, textureSize(uFigures, 0)))) {
    vec4 one = texelFetch(uFigures, k, 0);
    bool small = one.y >= 2.0;
    if (small == l.small && distance(one.zw, middle) < 1e-4) return vec2(one.x, small ? one.y - 2.0 : one.y);
  }
  return figure(l, t);
}

// The pattern at p: the lit edge of the groove between two tiles (x) and its shaded edge (y), the tone of the tile (z), above 0
// lighter and below 0 darker than the surface, and the groove itself (w); all by the strength of the surface under the figure.
// \`px\` is one screen pixel and \`wide\` a groove's half width, both in tiles.
vec4 lines(Laid l, vec2 p, float contact, float px, float wide, out float inside) {
  inside = 0.0;
  Tile t = tileOf(p, l.kind);
  vec2 drawn = strengthOf(l, t);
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
    vec2 next = strengthOf(l, tileOf(t.middle + 1.02 * t.off * vec2(cos(a), sin(a)), l.kind));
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
      // Past TURNS the lines are what is seen, and a break at every crossing makes dashes of them.
      open = mix(open, 1.0, LINES);
      // Pressed in: across the groove the side toward the lamp is in shade and the far side is lit.
      float w = max(wide, 0.75 * px), slope = dot(away, lamp) / w;
      float edge = slope * exp(0.5 - 0.5 * off * off / (w * w)), floor_ = exp(-off * off / (w * w));
      cover.xyw = max(cover.xyw, open * clamp(reach / (3.0 * px), 0.0, 1.0) * vec3(max(-edge, 0.0), max(edge, 0.0) + 0.35 * (1.0 - LINES) * floor_, floor_));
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

// Cyan, magenta, violet and gold in turn, in linear light, each of luminance near 1. Together they come to a
// grey, so that a surface full of lines keeps its hue seen from afar.
vec3 four(float t) {
  vec3 c[4] = vec3[4](vec3(0.16, 1.38, 1.28), vec3(1.45, 0.72, 1.22), vec3(0.94, 0.85, 1.56), vec3(1.44, 1.06, 0.16));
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
  vec4 cover = vec4(0.0);
  float hue = 0.0;
  if (uAmount > 0.0 && stand.a > 0.004) {
    Laid l;
    vec2 on_;
    float px, wide, contact, swell;
    laidAt(p, stand.g, l, on_, px, wide, contact, swell, hue);
    cover = both(l, on_, contact, px, wide) * sqrt(uAmount) * stand.a * stand.b * (0.88 + 0.12 * swell);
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
    l.small = false;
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
  float rough = LINES > 0.0 ? texturedAt(uTextured, p) : 0.0;
  // Past TURNS a line is lit on dark ground, where a shaded groove is not seen, and stays pressed in on light ground.
  float lit = LINES * mix(0.6, -0.15, smoothstep(0.35, 0.75, round_));
  float step_ = uTone * cover.z * (0.17 + 0.1 * round_) * min(1.0, 0.3 + 0.7 * now / round_) + 0.13 * mix(1.0, 1.2, LINES) * uGroove * (cover.x - cover.y + lit * cover.w);
  // The line also evens out the grain it crosses, or rough ground breaks it into dashes: half as much where the ground is roughest.
  float then_ = max(now + step_ + 0.6 * LINES * min(1.0, uGroove) * (1.0 - 0.5 * rough) * cover.w * (round_ - now), 0.3 * now);
  made *= pow(then_ / now, 2.4);
  if (uTint > 0.0) made = mix(made, four(hue) * dot(made, LUMINANCE), uTint * (1.0 - ${SUNK} * rough) * cover.w);
  float most = max(made.r, max(made.g, made.b));
  if (most > 1.0) made /= most;
  outColour = vec4(clamp(linearToSrgb(max(made, 0.0)), 0.0, 1.0), 1.0);
}`;

/** The patches the frame may show: the first of them and how many, each way. No more than 96, those about the middle. */
export function patchesSeen({ uMoved, uInverse, uCentre }, width, height, high, off) {
  const at = [[], []];
  for (const x of [0, width]) for (const y of [0, height]) {
    const dx = x - uCentre[0] - uMoved[0], dy = y - uCentre[1] - uMoved[1];
    at[0].push(((uCentre[0] + uInverse[0] * dx + uInverse[1] * dy) / high + off) / PATCH);
    at[1].push(((uCentre[1] - uInverse[1] * dx + uInverse[0] * dy) / high + off) / PATCH);
  }
  const spans = at.map((v) => {
    const first = Math.floor(Math.min(...v)) - 2, count = Math.floor(Math.max(...v)) + 3 - first;   // a patch's neighbours too
    return count <= 96 ? [first, count] : [first + Math.floor((count - 96) / 2), 96];
  });
  return { base: spans.map(([first]) => first), count: spans.map(([, count]) => count) };
}

export default {
  name: 'surface-geometry',
  prototype: true,
  title: 'Geometry on surfaces',
  index: 'https://effectindex.com/effects/geometry',
  flicker: false,
  built_to: 'descriptions of videos 18, 19 and 21 and of a corridor replication in docs/REFERENCES.md, by a second model',
  follows: true,
  dims: 0.33,   // pinned to the scene, as surface-relief is
  summary: 'Inlaid tiles of stars, diamonds and hexagons in tones of the surface\'s own colour, with thin lines between them, in patches on the surfaces of the scene.',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How far each patch of figures has grown out from its middle and how strongly it shows. At 0 there are none.', strength: true },
    { name: 'size', low: 0.04, high: 0.3, default: 0.15, does: 'The width of one tile of the pattern, as a part of the height. Each patch is a little larger or smaller, and all are 1.8 times as wide where `lead` is past 0.15.', strength: false },
    { name: 'line', low: 0.001, high: 0.01, default: 0.0036, does: 'The width of a line, as a part of the height. It is never drawn under nine tenths of a pixel.', strength: false },
    { name: 'depth', low: 0, high: 1, default: 0.2, does: 'How strongly a smaller pattern stands inside the stars, where they are drawn large enough to hold it. At 0 there is none.', strength: false },
    { name: 'tone', low: 0, high: 1.5, default: 1, does: 'How far the tiles differ in light and vividness from the surface\'s own colour. At 0 only the lines are seen.', strength: false },
    { name: 'edge', low: 0, high: 2, default: 1, does: 'How strongly the lit and the shaded edge of a line show. Where `lead` is past 0.15 a line is lit on dark ground and pressed in on light ground. At 0 there are only the tiles.', strength: false },
    { name: 'tint', low: 0, high: 1, default: 0.1, does: 'How much colour of its own, cyan, magenta, violet and gold in turn, runs along a line. Where `lead` is past 0.15 rough ground takes up to 0.7 of it away. At 0 a line keeps to the surface\'s colour.', strength: false },
    { name: 'speed', low: 0, high: 3, default: 1, does: 'How fast patches swell, turn from stars to crosses and change their tiling. At 1 a tiling lasts 24 to 36 seconds; at 0 all stands still.', strength: false, steady: true },
    { name: 'texture', low: 0, high: 1, default: 0.65, does: 'How far the lines keep to textured places. At 0 they are as strong on plain ones; a sky takes none either way.', strength: false },
    { name: 'ceiling', low: 0, high: 1, default: 0.85, does: 'The lightness above which the lines on surfaces fade out. In a room it is 0.84 at the least, but in a window.', strength: false },
    { name: 'adapt', low: 0, high: 1, default: 1, does: 'How far the lightness is read as if a dim scene were lit as a bright one.', strength: false },
    { name: 'lift', low: 0, high: 1, default: 0, does: 'How far the lines leave the surfaces: one large pattern of 6 to 12 folds about the middle, over the air too, coming in from the frame\'s edges. Its lines change at once where `lead` passes 0.15; no draft sets it.', strength: true },
    { name: 'lead', low: 0, high: 1, default: 0, does: 'How far the tiles keep to patches of their own and leave the others to the ridges of surface-relief, which has the same parameter. Past 0.15 the tiles are larger, their stars pointed and their lines unbroken. At 0 they stand everywhere.', strength: false, atNow: true },
  ],
  create(gpu, { seed, shared = 0 }) {
    const programs = {
      ...roomPrograms(gpu),
      even: gpu.program('textured/even', EVEN),
      slope: gpu.program('textured/slope', SLOPE),
      stand: gpu.program('surface-geometry/stand', STAND),
      patches: gpu.program('surface-geometry/patches', PATCHES),
      figures: gpu.program('surface-geometry/figures', FIGURES),
      draw: gpu.program('surface-geometry', FRAGMENT),
    };
    return {
      apply({ input, source = input, room = null, output, values, info, width, height }) {
        const scale = Math.max(1, height / FIELD_HEIGHT);
        const fw = Math.ceil(width / scale), fh = Math.ceil(height / scale);
        const high = height / scale;
        const held = [];
        const take = (w = fw, h = fh) => { const t = gpu.acquire(w, h, 'rgba16f'); held.push(t); return t; };   // half floats, which the card can filter
        const blur = (from, spare, target, sigma) => {
          gpu.pass({ program: programs.blur, inputs: { uImage: from }, uniforms: { uStep: [1, 0], uSigma: sigma }, target: spare });
          gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, 1], uSigma: sigma }, target });
        };
        const [field, near, stand, a] = [take(), take(), take(), take()];
        // The copy for the grain, and how many of its rows there are to one of the field's.
        const coarse = Math.max(1, height / GRAIN_ROWS), share = scale / coarse, rows = height / coarse;
        const [soft, slope, c, d] = [0, 1, 2, 3].map(() => take(Math.ceil(width / coarse), Math.ceil(height / coarse)));
        const textured = take(Math.ceil(fw / 2), Math.ceil(fh / 2));
        const mean = meanLightness(gpu, input, width, height);
        gpu.pass({ program: programs.field, inputs: { uImage: input, uMean: mean }, uniforms: { uAdapt: values.adapt, uScale: scale }, target: field });
        gpu.pass({ program: programs.even, inputs: { uImage: input, uMean: mean }, uniforms: { uAdapt: values.adapt, uScale: coarse }, target: c });
        gpu.release(mean);
        blur(c, d, soft, Math.hypot(NEAR, BEND) * rows);
        blur(field, a, near, NEAR * high);
        gpu.pass({ program: programs.slope, inputs: { uNear: soft }, target: c });
        blur(c, d, slope, GRAIN * rows);
        gpu.pass({ program: programs.textured, inputs: { uField: field, uNear: near }, uniforms: { uStep: 0.0065 * high }, target: textured });
        const ground = gpu.acquire(1, 1, 'rgba16f');   // rounded, as it always was here: in full, single bytes of tiles outdoors move
        frameSays(gpu, programs.frame, near, textured, ground);
        const asked = roomInputs(gpu, programs, { room, input, source, near, textured, ground, width, height });
        gpu.pass({ program: programs.stand, inputs: { uNear: near, uSoft: soft, uTextured: textured, ...asked.inputs }, uniforms: { uTexture: values.texture, uCeiling: values.ceiling }, target: stand });
        asked.release();
        gpu.release(ground);
        const moved = movedOf(info);
        const scene = {
          uMoved: [moved.x / scale, moved.y / scale],
          uInverse: [Math.cos(moved.turn) / moved.zoom, Math.sin(moved.turn) / moved.zoom],
          uCentre: [fw / 2, fh / 2],
        };
        const off = 0.5 / high - 0.5 / Math.min(height, PLACED);
        const { base, count } = patchesSeen(scene, fw, fh, high, off);
        const patches = gpu.acquire(9 * count[0], count[1], 'rgba32f');   // places, which a half float rounds
        gpu.pass({ program: programs.patches, inputs: { uSlope: slope }, uniforms: { ...scene, uBase: base, uHigh: high, uOff: off, uShare: share, uSeed: seed, uLead: values.lead ?? 0 }, target: patches });
        const laid = { ...scene, uBase: base, uSeed: seed, uScale: scale, uHigh: high, uOff: off, uAmount: values.amount, uSize: values.size, uLine: values.line, uTime: values.speed * info.seconds, uLead: values.lead ?? 0, uShared: shared };
        // Half the widest tile, on the screen: no figure that the frame shows has its middle further out.
        const edge = Math.min(96, Math.ceil(1.05 * values.size * ((values.lead ?? 0) > Number(TURNS) ? Number(LARGER) : 1) * high * moved.zoom) + 2);
        const figures = values.amount > 0 ? gpu.acquire(Math.ceil(fw / 2) + edge, Math.ceil(fh / 2) + edge, 'rgba32f') : null;   // places, which a half float rounds
        if (figures) gpu.pass({ program: programs.figures, inputs: { uPatches: patches, uStand: stand }, uniforms: { ...laid, uEdge: edge }, target: figures });
        gpu.pass({
          program: programs.draw,
          inputs: { uImage: input, uNear: near, uPatches: patches, uStand: stand, uFigures: figures ?? stand, uTextured: textured },
          uniforms: { ...laid, uEdge: edge, uDepth: values.depth, uTint: values.tint, uTone: values.tone, uGroove: values.edge, uLift: values.lift },
          target: output,
        });
        if (figures) gpu.release(figures);
        gpu.release(patches);
        for (const t of held) gpu.release(t);
      },
      dispose() {},
    };
  },
};
