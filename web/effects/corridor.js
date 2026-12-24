// Corridor (FX-64, FX-89), a page prototype (HK-02): a dark place without an end, of stone slabs and pillars that the view
// glides among, drawn over the input by `amount`. A plain name: the Effect Index has no entry under it. It is built to a
// second model's description of an eyes-closed clip its maker calls dissociative
// (docs/exchange/041-what-is-behind-closed-eyes.reply.md, part D; docs/REFERENCES.md, "Behind closed eyes"): black voids
// between towering slabs whose faces are softly lit and grooved, near without colour, in a steady glide with no pulsing.
// These are a second model's words, a proposal and not evidence. Every figure here is guessed.
//
// The place. Lengths are in units of `scale`, the eye is at height 0 and the ground at -0.8. The way runs along +z in cells,
// four stones to a cell, each a box with a size, a place and a turn of its own from the hash of the seed, the cell and the
// stone. The seed chooses one of three arrangements: a row of slabs with others further out and some hung in the dark, a
// field of pillars, and a stair of slabs that goes down over nothing. The stones keep off the middle of the way, so the view
// passes close by one now and then. The view's cell and the fraction of it are worked out in script in 64-bit numbers, so the
// stones stay where they are after an hour. The view sways: a roll of up to `roll` degrees, one sway every 23 seconds, and a
// pitch of half that every 31 seconds.
//
// The light. One dim light travels with the view, ahead of it and to one side, and in every third cell a lamp waits off to a
// side of the way and lights its own stretch. Each falls off with the square of the distance, meets a face by its angle to it,
// and is stopped by the stones between, with a shadow whose edge is softer further from the stone that throws it. The dark
// takes everything with distance (`fog`), and has taken it wholly before the last stones, so none is seen to appear. The faces
// are cut with grooves (a labyrinth, frames in frames, or upright slots; `carve` times 0.04 deep) whose walls shade their
// floors, and are stained, worn at the edges and grained. A shoulder holds the brightest near 130 of 255.
//
// How it is drawn: rays from the eye against the boxes, worked out exactly and not marched, at the frame's own size up to 720
// rows and at 720 rows above that. Lists of the stones that each tile of 16 pixels can meet, and be shaded by, keep that
// cheap and are made to leave out no stone that matters. Outlines are smoothed over a disc of SMOOTHING pixels. The last pass
// lays the result over the input in linear light: out = mix(input, stones, amount). At `amount` 0 the input is handed on
// unchanged (a plain copy). It holds no state: the same seed and seconds give the same pixels.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';

export const prototype = true;

/** The three arrangements: a row of slabs, a field of pillars, a stair that goes down. */
export const ARRANGEMENTS = ['slabs', 'pillars', 'stair'];

// For each arrangement: the length of a cell and how far the ground falls over one, in units of `scale`; the cells drawn
// (nine at most: the stones are told apart by 36 bits); how far the view looks down, in radians; and how strong its light is against the others'. A cell holds four stones.
const LAYOUT = [
  { length: 1.6, drop: 0, cells: 9, down: 0, light: 1.5 },
  { length: 1.3, drop: 0, cells: 9, down: 0, light: 0.58 },
  { length: 1.1, drop: 0.5, cells: 9, down: 0.4, light: 1 },
];
const STONES_IN_CELL = 4;

// Chosen so that versions 0 to 3 draw all three, both alone and in a profile's `closed` list.
const SALT = 2694;

/** Which arrangement a seed draws: an even share of the seeds each, and versions 0 to 3 of a list between them draw all three. */
export function arrangementOf(seed) {
  let h = Math.imul((seed ^ SALT) >>> 0, 0x9E3779B1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85EBCA77) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) % ARRANGEMENTS.length;
}

/** The size the hall is drawn at: the frame's own up to ROWS rows, and ROWS rows above that. */
export const ROWS = 720;
export function drawnSize(width, height) {
  const share = Math.min(1, ROWS / height);
  return { width: Math.max(1, Math.round(width * share)), height: Math.max(1, Math.round(height * share)) };
}

// An outline is smoothed over a disc of this radius, in drawn pixels: a little over a pixel's own size, so it stays crisp.
const SMOOTHING = 0.75;

/** The view's place at `seconds`: whole cells of `length` units and the fraction of one (64-bit, in script). */
export function placeAt(seconds, speed, length) {
  const cells = (speed * seconds) / length;
  const whole = Math.floor(cells);
  return { whole, fraction: cells - whole };
}

/** The sway at `seconds`, in radians: a roll of up to `roll` degrees every 23 seconds, a pitch of half that every 31. */
export function swayAt(seconds, roll) {
  const r = (roll * Math.PI) / 180;
  return {
    roll: r * Math.sin((2 * Math.PI * seconds) / 23),
    pitch: 0.5 * r * Math.sin((2 * Math.PI * seconds) / 31 + 1.1),
  };
}

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0);
}`;

// The stones, laid out once a frame: column i is stone i (cell i / 4 from one behind the view), lengths in units of
// `scale` and places from the eye. Row 0: its middle, and 1 where there is one. Row 1: its half sizes. Row 2: its turn (a
// quaternion). Rows 3 and 4: the eye and the travelling light as the stone sees them.
const STONES = `
uniform int uSeed;
uniform int uKind;        // the arrangement
uniform int uCell;        // whole cells the view has passed
uniform float uFraction;  // and the fraction of the next
uniform float uLength;
uniform float uDrop;
uniform vec3 uLamp;
out vec4 outColour;
${HASH_GLSL}
const float FLOOR = -0.8;
int gCell, gStone;
float u01(int k) { return float(grainHash(gCell, gStone, k, uSeed, 64)) / 4294967296.0; }
float pm(int k) { return 2.0 * u01(k) - 1.0; }
vec4 about(vec3 axis, float angle) { return vec4(axis * sin(0.5 * angle), cos(0.5 * angle)); }
vec4 times(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
vec3 unturn(vec4 q, vec3 v) { return v + 2.0 * cross(cross(v, q.xyz) + q.w * v, q.xyz); }

void main() {
  int i = int(gl_FragCoord.x), row = int(gl_FragCoord.y);
  int at = i / 4 - 1;
  gCell = uCell + at;
  gStone = i % 4;
  float there = 1.0;
  vec3 middle = vec3(0.0), size = vec3(0.1);
  float yaw = 0.0, lean = 0.0, tip = 0.0; // turns about y, x and z
  float side = ((gCell + gStone) & 1) == 0 ? -1.0 : 1.0;
  float ground = FLOOR;
  if (uKind == 0) {
    if (gStone == 0) {
      // A great slab, its face half turned to the view; now and then its edge all but touches the way.
      size = vec3(mix(0.4, 0.95, u01(1)), mix(0.75, 2.2, u01(2) * u01(2)), mix(0.05, 0.13, u01(3)));
      yaw = -side * mix(0.1, 0.75, u01(4));
      float gap = u01(5);
      middle.x = side * (0.36 + 0.9 * gap * gap + size.x * cos(yaw) + size.z);
      lean = 0.09 * pm(6);
      tip = u01(7) < 0.35 ? 0.24 * pm(8) : 0.03 * pm(8);
      middle.z = 0.5 * pm(9);
      middle.y = ground + size.y - 0.08;
    } else if (gStone == 1) {
      // A smaller one, further out.
      size = vec3(mix(0.14, 0.5, u01(1)), mix(0.35, 1.5, u01(2)), mix(0.05, 0.2, u01(3)));
      yaw = 0.9 * pm(4);
      middle = vec3(side * mix(1.5, 3.4, u01(5)), ground + size.y - 0.06, 0.7 * pm(9));
      lean = 0.16 * pm(6);
      tip = 0.16 * pm(8);
    } else if (gStone == 2) {
      // One that hangs in the dark over the way or beside it.
      there = u01(0) < 0.6 ? 1.0 : 0.0;
      size = vec3(mix(0.25, 0.9, u01(1)), mix(0.12, 0.6, u01(2)), mix(0.05, 0.14, u01(3)));
      middle = vec3(side * mix(0.5, 2.4, u01(5)), mix(1.25, 2.1, u01(6)) + size.y, 0.7 * pm(9));
      yaw = 0.7 * pm(4);
      lean = 0.35 * pm(7);
      tip = 0.3 * pm(8);
    } else {
      // A low block, or a thin tall post.
      bool post = u01(0) < 0.45;
      size = post ? vec3(0.07, mix(0.8, 2.0, u01(2)), 0.07) : vec3(mix(0.12, 0.4, u01(1)), mix(0.06, 0.2, u01(2)), mix(0.12, 0.3, u01(3)));
      yaw = 1.5 * pm(4);
      middle = vec3(side * mix(0.7, 2.6, u01(5)), ground + size.y - 0.03, 0.8 * pm(9));
      lean = post ? 0.1 * pm(6) : 0.0;
    }
  } else if (uKind == 1) {
    // Four pillars across, each off its place; one in six broken short, one in eight thick as a tower, one in nine hung.
    float line = float(gStone) - 1.5;
    float r = u01(0);
    float wide = mix(0.07, 0.19, u01(1) * u01(1) + 0.3 * u01(10));
    if (r < 0.09) wide = mix(0.35, 0.55, u01(1));
    size = vec3(wide, mix(1.0, 3.2, u01(2)), wide * mix(0.6, 1.3, u01(3)));
    if (r > 0.83) size.y = mix(0.15, 0.6, u01(2));
    yaw = 0.8 * pm(4);
    float reach = 1.3 * max(size.x, size.z);
    middle.x = line * 1.75 + 0.6 * pm(5) + (line > 0.0 ? 1.0 : -1.0) * -0.15;
    if (abs(middle.x) < 0.62 + reach) middle.x = (line > 0.0 ? 1.0 : -1.0) * (0.62 + reach);
    middle.z = 0.5 * pm(9);
    middle.y = ground + size.y - 0.05;
    if (u01(7) < 0.3) { lean = 0.22 * pm(6); tip = 0.22 * pm(8); }
    there = u01(12) < 0.82 ? 1.0 : 0.0;
    if (r > 0.45 && r < 0.56) middle.y = 0.75 + size.y + 0.6 * u01(11);
  } else {
    float below = -uDrop * float(at); // the ground of this cell, before the fraction is taken off
    if (gStone < 2) {
      // Two treads a cell, each a slab over nothing, none quite straight.
      float half_ = float(gStone);
      size = vec3(mix(0.6, 1.15, u01(1)), mix(0.05, 0.1, u01(2)), mix(0.17, 0.23, u01(3)));
      middle = vec3(0.22 * pm(5), FLOOR + below - 0.5 * uDrop * half_ - size.y, -0.25 * uLength + 0.5 * uLength * half_);
      yaw = 0.09 * pm(4);
      tip = 0.05 * pm(8);
    } else if (gStone == 2) {
      // A slab that stands up out of the dark beside the stair.
      side = (gCell & 1) == 0 ? -1.0 : 1.0;
      size = vec3(mix(0.2, 0.6, u01(1)), mix(1.2, 2.6, u01(2)), mix(0.07, 0.2, u01(3)));
      yaw = -side * mix(0.0, 0.8, u01(4));
      middle = vec3(side * (1.35 + 1.3 * u01(5) * u01(6) + 0.5 * size.x), below + mix(-0.9, 0.9, u01(7)) - size.y + 0.6, 0.4 * pm(9));
      lean = 0.1 * pm(10);
      tip = 0.1 * pm(8);
    } else {
      // One that hangs further off, over the well.
      there = u01(0) < 0.75 ? 1.0 : 0.0;
      size = vec3(mix(0.15, 0.7, u01(1)), mix(0.2, 0.9, u01(2)), mix(0.05, 0.16, u01(3)));
      middle = vec3(side * mix(1.6, 3.4, u01(5)), below + mix(-1.6, 1.6, u01(7)), 0.5 * pm(9));
      yaw = 1.0 * pm(4);
      lean = 0.3 * pm(6);
      tip = 0.3 * pm(8);
    }
    middle.y += uDrop * uFraction;
  }
  middle.z += (float(at) + 0.5 - uFraction) * uLength;
  vec4 turn = times(about(vec3(0, 1, 0), yaw), times(about(vec3(1, 0, 0), lean), about(vec3(0, 0, 1), tip)));
  if (row == 0) outColour = vec4(middle, there);
  else if (row == 1) outColour = vec4(size, 0.0);
  else if (row == 2) outColour = turn;
  else if (row == 3) outColour = vec4(unturn(turn, -middle), 0.0);
  else outColour = vec4(unturn(turn, uLamp - middle), 0.0);
}`;

// What the passes that follow a ray share. Lengths are in units of `scale`, the eye is at 0.
const SPACE = `
uniform sampler2D uStones;
uniform int uCount;
uniform int uSeed;
uniform int uKind;
uniform int uCell;
uniform float uFraction;
uniform float uLength;
uniform float uDrop;
uniform float uFar;       // where the last stones are gone into the dark
uniform float uCarve;     // the grooves' depth
uniform float uFog;
uniform float uLight;
uniform vec3 uTint;
uniform vec3 uLamp;       // the travelling light
uniform vec2 uSize;       // the size drawn, in pixels
uniform float uFocal;     // in pixels of it
uniform float uRoll;      // radians
uniform float uPitch;     // radians
uniform bool uPlain;      // for the tests: no grooves, grain, stains or wear
${HASH_GLSL}
const float FLOOR = -0.8;

vec3 turned(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 unturn(vec4 q, vec3 v) { return v + 2.0 * cross(cross(v, q.xyz) + q.w * v, q.xyz); }
float share(int a, int b, int k) { return float(grainHash(a, b, k, uSeed, 65)) / 4294967296.0; }

vec3 rayAt(vec2 at) {
  vec2 off = at - 0.5 * uSize;
  vec3 dir = normalize(vec3(off.x, -off.y, uFocal));
  float cr = cos(uRoll), sr = sin(uRoll);
  dir.xy = mat2(cr, sr, -sr, cr) * dir.xy;
  float cp = cos(uPitch), sp = sin(uPitch);
  dir.yz = mat2(cp, sp, -sp, cp) * dir.yz;
  return dir;
}

// Which stones a tile's rays can meet, or its shadows can come from, as 18 bits in each of two floats.
uvec2 gMask;
// The next stone of gMask, taken out of it, or -1.
int next() {
  if (gMask.x != 0u) {
    uint low = gMask.x & (~gMask.x + 1u);
    gMask.x ^= low;
    return (floatBitsToInt(float(low)) >> 23) - 127;
  }
  if (gMask.y != 0u) {
    uint low = gMask.y & (~gMask.y + 1u);
    gMask.y ^= low;
    return (floatBitsToInt(float(low)) >> 23) - 127 + 18;
  }
  return -1;
}
const int TILE = 16;

// Where a line from \`from\` along \`way\` enters and leaves a box round 0 of half size \`size\`.
vec2 through(vec3 from, vec3 way, vec3 size, out vec3 near) {
  vec3 m = 1.0 / way;
  vec3 n = -m * from;
  vec3 k = abs(m) * size;
  near = n - k;
  vec3 far = n + k;
  return vec2(max(near.x, max(near.y, near.z)), min(far.x, min(far.y, far.z)));
}

// The nearest thing a ray from the eye meets among the stones of \`mask\`: 0 nothing, 1 the floor, 8 (i + 1) + a face's
// number for stone i.
float meets(vec3 dir, vec2 mask, out float t) {
  t = uFar;
  float id = 0.0;
  if (uKind != 2 && dir.y < 0.0 && FLOOR / dir.y < t) { t = FLOOR / dir.y; id = 1.0; }
  gMask = uvec2(mask);
  for (int i = next(); i >= 0; i = next()) {
    vec3 size = texelFetch(uStones, ivec2(i, 1), 0).xyz;
    vec3 way = unturn(texelFetch(uStones, ivec2(i, 2), 0), dir);
    vec3 near;
    vec2 s = through(texelFetch(uStones, ivec2(i, 3), 0).xyz, way, size, near);
    if (s.x < s.y && s.x > 0.0 && s.x < t) {
      t = s.x;
      int axis = near.x == s.x ? 0 : near.y == s.x ? 1 : 2;
      id = float(8 * (i + 1) + 2 * axis + (way[axis] > 0.0 ? 1 : 0));
    }
  }
  return id;
}

// The lamp that waits in the stretch of the way that z is in: three cells long, a lamp to a stretch, off to one side. Each
// lights its own stretch and is nothing at the stretch's ends. Its strength is in w.
vec4 lampAt(float z) {
  float w = z / uLength + uFraction;
  int here = uCell + int(floor(w));
  int stretch = int(floor(float(here) / 3.0));
  float along = float(here - 3 * stretch) + fract(w);
  vec3 lamp = vec3((share(stretch, 5, 94) < 0.5 ? -1.0 : 1.0) * mix(0.9, 1.9, share(stretch, 5, 95)), mix(0.5, 1.5, share(stretch, 5, 96)), z + (1.5 - along) * uLength);
  lamp.y -= uDrop * lamp.z / uLength;
  return vec4(lamp, smoothstep(0.0, 0.9, along) * smoothstep(3.0, 2.1, along) * mix(1.3, 2.2, share(stretch, 5, 93)));
}

// How much of a light at \`lamp\` reaches p past the stones of \`mask\`, 0 to 1, with a soft edge that widens away from the
// stone that throws the shadow. For the travelling light row 4 holds it as each stone sees it.
float reaches(vec3 p, vec3 lamp, int own, bool travelling, vec2 mask) {
  vec3 way = p - lamp;
  float open_ = 1.0;
  gMask = uvec2(mask);
  for (int i = next(); i >= 0; i = next()) {
    if (i == own) continue;
    vec3 size = texelFetch(uStones, ivec2(i, 1), 0).xyz;
    vec4 q = texelFetch(uStones, ivec2(i, 2), 0);
    vec3 from = travelling ? texelFetch(uStones, ivec2(i, 4), 0).xyz : unturn(q, lamp - texelFetch(uStones, ivec2(i, 0), 0).xyz);
    vec3 d = unturn(q, way), near;
    vec2 cross_ = through(from, d, size, near);
    float s = clamp(0.5 * (cross_.x + cross_.y), 0.0, 1.0);
    if (s <= 0.0 || s >= 1.0) continue;
    vec3 e = abs(from + s * d) - size;
    float away = length(max(e, 0.0)) + min(max(e.x, max(e.y, e.z)), 0.0);
    float soft = min(0.006 + 0.09 * (1.0 - s) / max(s, 0.2), 0.9 * min(size.x, min(size.y, size.z)));
    open_ = min(open_, smoothstep(-soft, soft, away));
    if (open_ <= 0.0) break;
  }
  return open_;
}

// Smooth noise from 0 to 1 at p, and its slope.
vec3 noise(ivec2 base, vec2 p, int key) {
  vec2 c = floor(p), f = p - c;
  ivec2 b = base + ivec2(c);
  float h00 = share(b.x, b.y, key), h10 = share(b.x + 1, b.y, key), h01 = share(b.x, b.y + 1, key), h11 = share(b.x + 1, b.y + 1, key);
  vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float k = h00 - h10 - h01 + h11;
  return vec3(h00 + (h10 - h00) * u.x + (h01 - h00) * u.y + k * u.x * u.y, du * vec2(h10 - h00 + k * u.y, h01 - h00 + k * u.x));
}

// The carving of the face being drawn: its kind, its half size and, for the maze, the lines round the cell looked at.
int cKind;
vec2 cHalf, cCell;
vec4 cEdges;
float cStep, cWide, cFine;
float line_(float d) { return 1.0 - smoothstep(cWide - cFine, cWide + cFine, d); }
// How deep the face is cut at uv, 0 to 1.
float cut(vec2 uv) {
  vec2 in_ = cHalf - abs(uv);
  float edge = min(in_.x, in_.y);
  float border = 1.6 * cStep * 0.5;
  float deep = 0.0;
  if (edge < border + cWide + cFine) return cKind == 3 ? 0.0 : line_(abs(edge - border));
  if (cKind == 0) {
    vec2 f = uv - cCell;
    float d = 1e3;
    if (cEdges.x > 0.5) d = min(d, abs(f.x));
    if (cEdges.y > 0.5) d = min(d, abs(f.y));
    if (cEdges.z > 0.5) d = min(d, abs(f.x - cStep));
    if (cEdges.w > 0.5) d = min(d, abs(f.y - cStep));
    vec2 corner = min(abs(f), abs(f - cStep));
    d = min(d, max(corner.x, corner.y)); // a line runs from every corner, so every corner is cut
    deep = line_(d);
  } else if (cKind == 1) {
    // Frames within frames.
    deep = line_(abs(mod(edge - border + 0.5 * cStep, cStep) - 0.5 * cStep));
  } else if (cKind == 2) {
    // Upright slots.
    deep = line_(abs(mod(uv.x + 0.5 * cStep, cStep) - 0.5 * cStep));
  }
  return deep;
}

vec3 shade(vec3 dir, float id, float t, vec2 mask) {
  if (id < 0.5) return vec3(0.0);
  vec3 p = t * dir;
  // Into the dark with distance: by the fog, and wholly by the last stones.
  float dark = exp(-0.55 * uFog * t) * (1.0 - smoothstep(0.6 * uFar, 0.92 * uFar, t));
  if (dark < 0.002) return vec3(0.0);
  float pixel = t / uFocal; // the size of a drawn pixel there
  vec3 n, flat_ = vec3(0, 1, 0); // the normal as worn and carved, and the face's own
  float albedo, hue = 1.0, deep = 0.0, foot = 1.0;
  int own = -1;
  vec4 q = vec4(0, 0, 0, 1);
  vec3 ax = vec3(1, 0, 0), ay = vec3(0, 0, 1);
  vec2 uv = vec2(0.0);
  float depth = 0.0;
  bool carved = false;
  if (id < 1.5) {
    n = vec3(0, 1, 0);
    vec2 g = vec2(p.x, (p.z / uLength + uFraction) * 2.0);
    vec3 a = noise(ivec2(0, 2 * uCell), g, 1);
    vec3 b = noise(ivec2(0, 16 * uCell), g * 8.0, 2);
    float fine = 1.0 - smoothstep(0.03, 0.12, pixel);
    n = normalize(n - fine * 0.035 * vec3(b.y, 0.0, b.z));
    albedo = 0.09 * (0.1 + 1.2 * a.x) * (0.8 + 0.4 * mix(0.5, b.x, fine));
  } else {
    int code = int(id + 0.5);
    own = code / 8 - 1;
    int axis = (code % 8) / 2;
    float sign_ = (code % 2) == 1 ? -1.0 : 1.0;
    vec3 size = texelFetch(uStones, ivec2(own, 1), 0).xyz;
    q = texelFetch(uStones, ivec2(own, 2), 0);
    vec3 at = texelFetch(uStones, ivec2(own, 3), 0).xyz + t * unturn(q, dir);
    int cell = uCell + own / 4 - 1, which = own % 4;
    int key = 8 * which + 2 * axis + (sign_ > 0.0 ? 1 : 0);
    ax = axis == 0 ? vec3(0, 0, 1) : vec3(1, 0, 0);
    ay = axis == 1 ? vec3(0, 0, 1) : vec3(0, 1, 0);
    vec3 an = vec3(0.0);
    an[axis] = sign_;
    pixel /= max(sqrt(abs(dot(turned(q, an), dir))), 0.3); // wider on a face seen aslant
    uv = vec2(dot(at, ax), dot(at, ay));
    cHalf = vec2(dot(size, ax), dot(size, ay));
    ivec2 base = ivec2(977 * cell, 131 * key);
    // The stone: broad stains, runs down the face, a middling wear and a fine grain, each gone where it is finer than a pixel.
    vec3 a = noise(base, uv * 2.3, 11);
    vec3 run = noise(base, uv * (axis == 1 ? vec2(5.0) : vec2(9.0, 1.3)) + 2.0 * a.yz * 0.12, 15); // what water left, down the face
    vec3 b = noise(base, uv * 11.0, 12);
    vec3 c = noise(base, uv * 52.0, 13);
    float fineB = 1.0 - smoothstep(0.03, 0.09, pixel), fineC = 1.0 - smoothstep(0.006, 0.019, pixel);
    vec2 slope = fineB * 0.022 * 11.0 * b.yz * 0.22 + fineC * 0.0022 * 52.0 * c.yz;
    if (pixel < 0.005) {
      vec3 g = noise(base, uv * 210.0, 14) * (1.0 - smoothstep(0.0015, 0.005, pixel));
      slope += 0.001 * 210.0 * g.yz;
    }
    albedo = (0.3 + 1.1 * mix(smoothstep(0.05, 0.95, a.x), smoothstep(0.1, 0.9, 0.5 * (run.x + b.x)), 0.55)) * (1.0 + fineB * 0.45 * (b.x - 0.5)) * (1.0 + fineC * 0.4 * (c.x - 0.5));
    hue = 0.3 + 1.4 * share(cell, which, 90);
    // The carving.
    float least = min(cHalf.x, cHalf.y);
    float r = share(cell, key, 91);
    cKind = r < 0.4 ? 0 : r < 0.64 ? 1 : r < 0.86 ? 2 : 3;
    if (uCarve > 0.0 && least > 0.1) {
      carved = true;
      cStep = clamp(least * mix(0.28, 0.46, share(cell, key, 92)), 0.05, 0.24);
      cWide = cStep * 0.15;
      cFine = max(0.35 * cWide, 1.4 * pixel);
      depth = uCarve * (1.0 - smoothstep(0.35, 1.0, pixel / cWide));
      if (cKind == 0) {
        ivec2 at_ = ivec2(floor(uv / cStep));
        cCell = vec2(at_) * cStep;
        ivec2 m = base + at_;
        // From every corner of the grid one line, along or up: a labyrinth with no loose ends.
        float here = share(m.x, m.y, 21);
        cEdges = vec4(here, 1.0 - here, share(m.x + 1, m.y, 21), 1.0 - share(m.x, m.y + 1, 21));
      }
      deep = cut(uv);
      vec2 e = vec2(max(0.35 * cWide, 0.5 * pixel), 0.0);
      vec2 fall = vec2(cut(uv + e.xy) - cut(uv - e.xy), cut(uv + e.yx) - cut(uv - e.yx)) / (2.0 * e.x);
      slope -= depth * fall;
      albedo *= 1.0 - 0.4 * deep * min(1.0, depth / 0.02);
    }
    // Worn edges: the last of the face turns toward the one round the corner, more where the stone is worn.
    vec2 in_ = cHalf - abs(uv);
    float worn = 0.012 + 0.05 * b.x * b.x * a.x;
    vec2 round_ = (1.0 - smoothstep(vec2(0.0), vec2(max(worn, 1.5 * pixel)), in_)) * sign(uv);
    slope -= 0.8 * round_;
    if (uPlain) { slope = vec2(0.0); albedo = 0.85; carved = false; }
    n = normalize(an - ax * slope.x - ay * slope.y);
    n = turned(q, n);
    flat_ = turned(q, an);
    albedo *= 1.0 - 0.6 * max(-flat_.y, 0.0); // an underside is dark, or it reads as a lamp
    if (uKind != 2) foot = mix(0.3, 1.0, smoothstep(0.0, 0.5, p.y - FLOOR));
  }
  // Two lights: the one that travels with the view, and the lamp that waits in this stretch of the way.
  // With them a trace of light from the eye itself, so that no face near the view is left with none.
  float got = 0.12 * max(-dot(n, dir), 0.0) / (0.3 + 1.3 * t * t);
  for (int k = 0; k < 2; k++) {
    vec3 lamp = uLamp;
    float power = 0.55;
    if (k == 1) {
      vec4 waits = lampAt(p.z);
      lamp = waits.xyz;
      power = waits.w;
    }
    vec3 l = lamp - p;
    float d2 = dot(l, l);
    l /= sqrt(d2);
    // A face turned from a light has no lit grooves: its own stone stands in the way.
    float facing = dot(n, l) * smoothstep(0.0, 0.1, dot(flat_, l));
    if (facing <= 0.0 || power <= 0.0) continue;
    float reach = power * facing / (0.45 + d2);
    if (reach * uLight * dark < 0.0004) continue;
    if (carved && depth > 0.0) {
      // The wall of a groove toward the light shades its floor.
      vec3 s = unturn(q, l);
      float up = max(dot(s, unturn(q, n)), 0.12);
      vec2 toward = vec2(dot(s, ax), dot(s, ay)) * min(depth / up, 1.5 * cWide / max(length(vec2(dot(s, ax), dot(s, ay))), 0.01));
      reach *= 1.0 - 0.85 * clamp(deep - cut(uv + toward), 0.0, 1.0);
    }
    got += reach * reaches(p, lamp, own, k == 0, mask);
  }
  float light = uLight * GAIN * albedo * foot * dark * got;
  light = light / (1.0 + light / 0.26); // a shoulder: no stone near a light is brighter than about 0.26 of white
  return light * mix(vec3(1.0), uTint, hue);
}`.replaceAll('GAIN', '5.5');

// For each tile of 16 by 16 pixels, the stones its rays can meet: a stone's box, made larger by how wide the tile's rays
// have spread by the stone's far side, against the tile's middle ray.
const TILES = `${SPACE}
out vec4 outColour;
void main() {
  vec3 dir = rayAt(float(TILE) * gl_FragCoord.xy);
  float spread = (0.7072 * float(TILE) + 4.0) / uFocal;
  uvec2 mask = uvec2(0u);
  for (int i = 0; i < uCount; i++) {
    vec4 middle = texelFetch(uStones, ivec2(i, 0), 0);
    if (middle.w < 0.5) continue;
    vec3 size = texelFetch(uStones, ivec2(i, 1), 0).xyz, near;
    vec2 s = through(texelFetch(uStones, ivec2(i, 3), 0).xyz, unturn(texelFetch(uStones, ivec2(i, 2), 0), dir), size + spread * (length(middle.xyz) + length(size)), near);
    if (s.x <= s.y && s.y > 0.0) { if (i < 18) mask.x |= 1u << uint(i); else mask.y |= 1u << uint(i - 18); }
  }
  outColour = vec4(vec2(mask), 0.0, 1.0);
}`;

// What each pixel's middle ray meets, and how far off.
const FACES = `${SPACE}
uniform sampler2D uTiles;
out vec4 outColour;
void main() {
  float t;
  float id = meets(rayAt(gl_FragCoord.xy), texelFetch(uTiles, ivec2(gl_FragCoord.xy) / TILE, 0).xy, t);
  outColour = vec4(id, t, 0.0, 1.0);
}`;

// For each tile, the stones whose shadow can fall on what the tile sees: a ball round that, and each stone's box, made
// larger by the ball, against the line from each light to the ball's middle.
const SHADOWS = `${SPACE}
uniform sampler2D uTiles;
uniform sampler2D uFaces;
out vec4 outColour;
void main() {
  ivec2 tile = ivec2(gl_FragCoord.xy), last = textureSize(uFaces, 0) - 1;
  vec2 seen = texelFetch(uTiles, tile, 0).xy;
  float low = 1e6, high = 0.0;
  for (int y = -4; y < TILE + 4; y++) for (int x = -4; x < TILE + 4; x++) {
    vec2 face = texelFetch(uFaces, clamp(tile * TILE + ivec2(x, y), ivec2(0), last), 0).xy;
    if (face.x > 0.5) { low = min(low, face.y); high = max(high, face.y); }
  }
  uvec2 mask = uvec2(0u);
  if (high > 0.0) {
    // A little to spare: an outline's rays can meet what no pixel's middle ray did.
    low *= 0.98; high *= 1.02;
    vec3 ball = 0.5 * (low + high) * rayAt(float(TILE) * gl_FragCoord.xy);
    float radius = 0.5 * (high - low) + high * (0.7072 * float(TILE) + 4.0) / uFocal;
    vec4 one = lampAt(ball.z - radius), two = lampAt(ball.z + radius);
    bool wide = 2.0 * radius > 3.0 * uLength; // more than two stretches: every stone
    for (int i = 0; i < uCount; i++) {
      vec4 middle = texelFetch(uStones, ivec2(i, 0), 0);
      if (middle.w < 0.5) continue;
      vec3 size = texelFetch(uStones, ivec2(i, 1), 0).xyz + radius + 0.12, near;
      vec4 q = texelFetch(uStones, ivec2(i, 2), 0);
      bool may = wide;
      for (int k = 0; k < 3 && !may; k++) {
        vec3 lamp = k == 0 ? uLamp : k == 1 ? one.xyz : two.xyz;
        vec2 s = through(unturn(q, lamp - middle.xyz), unturn(q, ball - lamp), size, near);
        may = s.x <= s.y && s.y > 0.0 && s.x < 1.0;
      }
      if (may) { if (i < 18) mask.x |= 1u << uint(i); else mask.y |= 1u << uint(i - 18); }
    }
  }
  outColour = vec4(seen, vec2(mask));
}`;

// The light of each pixel, and the softening of the outlines: where a pixel's neighbourhood holds more than one face, its
// light is the mean over a disc of eight rays, each face lit once, taken on the encoded numbers so that the steps across
// it are even to the eye.
const HALL = `${SPACE}
uniform sampler2D uShadows;
uniform sampler2D uFaces;
uniform float uSoft;
uniform bool uFour;       // for the tests: four rays in every pixel, each lit
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uFaces, 0) - 1;
  vec2 seen = texelFetch(uFaces, here, 0).xy;
  vec4 masks = texelFetch(uShadows, here / TILE, 0);
  if (uFour) {
    vec3 all_ = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      vec3 dir = rayAt(gl_FragCoord.xy + (k == 0 ? vec2(-0.125, -0.375) : k == 1 ? vec2(0.375, -0.125) : k == 2 ? vec2(-0.375, 0.125) : vec2(0.125, 0.375)));
      float t;
      float id = meets(dir, masks.xy, t);
      all_ += linearToSrgb(shade(dir, id, t, masks.zw));
    }
    outColour = vec4(srgbToLinear(all_ / 4.0), 1.0);
    return;
  }
  int r = int(ceil(uSoft));
  bool edge = false;
  for (int k = 0; k < 8; k++) {
    ivec2 to = ivec2(k < 3 ? -1 : k < 5 ? 0 : 1, k == 0 || k == 3 || k == 5 ? -1 : k == 1 || k == 6 ? 0 : 1);
    if (texelFetch(uFaces, clamp(here + r * to, ivec2(0), last), 0).x != seen.x) edge = true;
  }
  vec3 own = shade(rayAt(gl_FragCoord.xy), seen.x, seen.y, masks.zw);
  outColour = vec4(own, 1.0);
  if (!edge) return;
  own = linearToSrgb(own);
  vec3 sum = vec3(0.0), other = vec3(0.0);
  float lit = -1.0; // the last face lit beside the pixel's own
  for (int k = 0; k < 8; k++) {
    float a = 2.39996323 * float(k);
    vec3 dir = rayAt(gl_FragCoord.xy + uSoft * sqrt((float(k) + 0.5) / 8.0) * vec2(cos(a), sin(a)));
    float t;
    float id = meets(dir, masks.xy, t);
    if (id != seen.x && id != lit) { other = linearToSrgb(shade(dir, id, t, masks.zw)); lit = id; }
    sum += id == seen.x ? own : other;
  }
  sum /= 8.0;
  outColour = vec4(srgbToLinear(sum), 1.0);
}`;

const LAY = `
uniform sampler2D uImage;
uniform sampler2D uHall;
uniform vec2 uShare;      // the hall's size over the frame's
uniform float uAmount;
out vec4 outColour;
${COLOUR_GLSL}
vec3 hallAt(ivec2 at, ivec2 size) {
  return texelFetch(uHall, clamp(at, ivec2(0), size - 1), 0).rgb;
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 seen = texelFetch(uImage, here, 0);
  ivec2 size = textureSize(uHall, 0);
  vec2 s = gl_FragCoord.xy * uShare - 0.5;
  vec2 base = floor(s);
  vec2 w = s - base;
  ivec2 b = ivec2(base);
  vec3 hall = mix(mix(hallAt(b, size), hallAt(b + ivec2(1, 0), size), w.x), mix(hallAt(b + ivec2(0, 1), size), hallAt(b + ivec2(1, 1), size), w.x), w.y);
  vec3 light = mix(srgbToLinear(seen.rgb), hall, uAmount);
  outColour = vec4(clamp(linearToSrgb(light), 0.0, 1.0), seen.a);
}`;

// The travelling light's place from the eye, in units of `scale`, and the angle the frame's shorter side sees, in degrees.
const LAMP = [-0.28, 0.55, 0.45];
const VIEW = 62;

export default {
  name: 'corridor',
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Corridor',
  summary:
    'A dark place without an end that the view glides through: slabs and pillars of heavy stone, some leaning, some hanging, with black between them. A dim light goes with the view and others wait along the way, so grooves, worn edges and grain show where it grazes them, and the stones throw shadows on one another. By version it is a row of slabs, a field of pillars or a stair going down. Every figure is guessed.',
  flicker: false,
  built_to:
    'a second model\'s description of an eyes-closed clip its maker calls dissociative (docs/exchange/041-what-is-behind-closed-eyes.reply.md, part D): towering grooved slabs and pillars, softly lit, with black voids between them, passed in a steady glide',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much of the stones and their dark is laid over the picture. At 0 nothing changes; at 1 only they are seen.', strength: true },
    { name: 'speed', low: 0, high: 0.6, default: 0.18, does: 'How fast the view glides on, in units a second (a great slab stands every 1.6 `scale` units).', steady: true },
    { name: 'scale', low: 0.5, high: 2.5, default: 1.2, does: 'The size of the place: the eye is 0.8 `scale` units above the ground. A larger one passes more slowly at the same speed.', steady: true },
    { name: 'carve', low: 0, high: 1, default: 0.55, does: 'How deep the grooves in the faces are cut: 0.04 of `scale` at 1. At 0 the faces are plain.' },
    { name: 'fog', low: 0.2, high: 1.5, default: 0.75, does: 'How soon the dark takes a stone with distance: more hides it sooner.' },
    { name: 'roll', low: 0, high: 12, default: 3.5, does: 'How far the view sways, in degrees of roll (one sway every 23 seconds), with a pitch of half as much (every 31 seconds).', steady: true },
    { name: 'tint', low: 0, high: 0.4, default: 0.14, does: 'How far the stone leans from grey toward teal, some stones more than others.' },
    { name: 'light', low: 0.05, high: 0.4, default: 0.15, does: 'How bright the light that travels with the view and the lamps along the way are.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const kind = arrangementOf(seed | 0);
    const layout = LAYOUT[kind];
    const count = layout.cells * STONES_IN_CELL;
    const copy = gpu.program('corridor/copy', COPY);
    const stonesOf = gpu.program('corridor/stones', STONES);
    const tilesOf = gpu.program('corridor/tiles', TILES);
    const facesOf = gpu.program('corridor/faces', FACES);
    const shadowsOf = gpu.program('corridor/shadows', SHADOWS);
    const hall = gpu.program('corridor/hall', HALL);
    const lay = gpu.program('corridor/lay', LAY);
    // The stones of this moment, and what every pass that follows a ray is told, for a picture of `size`.
    const setUp = (values, seconds, size) => {
      const length = layout.length * values.scale;
      const place = placeAt(seconds, values.speed, length);
      const sway = swayAt(seconds, values.roll);
      const shared = {
        uSeed: seed | 0,
        uKind: kind,
        uCell: place.whole | 0,
        uFraction: place.fraction,
        uLength: layout.length,
        uDrop: layout.drop,
        uLamp: LAMP,
      };
      const stones = gpu.acquire(count, 5, 'rgba32f');
      gpu.pass({ program: stonesOf, uniforms: shared, target: stones });
      const uniforms = {
          ...shared,
          uCount: count,
          uFar: (layout.cells - 2) * layout.length,
          uCarve: 0.04 * values.carve,
          uFog: values.fog,
          uLight: values.light * layout.light,
          uTint: [1 - 0.5 * values.tint, 1, 1 + 0.3 * values.tint],
          uSize: [size.width, size.height],
          uFocal: (0.5 * Math.min(size.width, size.height)) / Math.tan((VIEW * Math.PI) / 360),
          uRoll: sway.roll,
          uPitch: sway.pitch + layout.down,
          uSoft: SMOOTHING,
      };
      const tiles = gpu.acquire(Math.ceil(size.width / 16), Math.ceil(size.height / 16), 'rgba32f');
      gpu.pass({ program: tilesOf, inputs: { uStones: stones }, uniforms, target: tiles });
      return { stones, tiles, uniforms };
    };
    return {
      // For the tests: `plain` draws the stones with no grooves or grain, `four` with four rays lit in every pixel.
      apply({ input, output, values, info, width, height, plain = false, four = false }) {
        if (!(values.amount > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const size = drawnSize(width, height);
        const { stones, tiles, uniforms } = setUp(values, info?.seconds ?? 0, size);
        Object.assign(uniforms, { uPlain: plain, uFour: four });
        const faces = gpu.acquire(size.width, size.height, 'rgba32f');
        const shadows = gpu.acquire(tiles.width, tiles.height, 'rgba32f');
        const lit = gpu.acquire(size.width, size.height, 'rgba32f');
        gpu.pass({ program: facesOf, inputs: { uStones: stones, uTiles: tiles }, uniforms, target: faces });
        gpu.pass({ program: shadowsOf, inputs: { uStones: stones, uTiles: tiles, uFaces: faces }, uniforms, target: shadows });
        gpu.pass({ program: hall, inputs: { uStones: stones, uShadows: shadows, uFaces: faces }, uniforms, target: lit });
        gpu.pass({ program: lay, inputs: { uImage: input, uHall: lit }, uniforms: { uAmount: values.amount, uShare: [size.width / width, size.height / height] }, target: output });
        for (const texture of [stones, tiles, faces, shadows, lit]) gpu.release(texture);
      },
      /**
       * For the tests: draws into `output` ('rgba32f') which face each pixel sees in red (0 the dark, 1 the floor, else
       * 8 times the stone's number and the face's) and how far off it is, in units of `scale`, in green.
       */
      mask({ output, values, info }) {
        const { stones, tiles, uniforms } = setUp(values, info?.seconds ?? 0, output);
        gpu.pass({ program: facesOf, inputs: { uStones: stones, uTiles: tiles }, uniforms, target: output });
        for (const texture of [stones, tiles]) gpu.release(texture);
      },
      dispose() {},
    };
  },
};
