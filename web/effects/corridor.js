// Corridor (FX-64), a page prototype (HK-02): a dark hall of stone that the view glides down, drawn over the input by
// `amount`. A plain name: the Effect Index has no entry under it. It is built to a second model's description of an
// eyes-closed clip its maker calls dissociative (docs/exchange/041-what-is-behind-closed-eyes.reply.md, part D) and of
// reference video 3 (docs/REFERENCES.md): a black void, towering dark grey-teal slabs, stone reliefs and corridors that the
// view glides through in depth, with no pulsing; a colourless corridor with fog in the middle. Reply 044 (part D, design
// 3) designs it. These are a second model's words, a proposal and not evidence. Every figure here is guessed.
//
// How it is drawn. The view stands at height 0 on the hall's middle line and looks down its length (+z), with a field of
// view of 70 degrees across the frame's shorter side, and moves down the hall at `speed` units a second. Its place is
// worked out in script in 64-bit numbers and handed to the shader as a whole number of slab periods (an int, for the hash)
// and a fraction of one, so slab numbers stay right after an hour. The shader marches each ray through a scene of
// distances, at most 32 steps: the floor at -0.8 `scale`, the ceiling at +1.0 `scale`, a wall at `scale` on each side,
// and along each wall, every 2 `scale` of length, a slab standing out from the wall or a fluted pillar before it, chosen
// with the slab's sizes by the hash of the seed, the side and the slab's number (some slabs have a recessed doorway). The
// distance looks at the slab period a point is in and the one on each side, no further. The slabs' faces toward the
// middle are carved with shallow grooves, the outlines of rectangles from the hash, `carve` times 0.04 units deep. A ray
// that has met nothing by the last step takes the stone at its last point.
//
// The light: one soft light from the far end, half-Lambert, stone = light x albedo x (0.5 + 0.5 n.L)^2 with L = +z,
// albedo 1 (0.6 on a groove's floor); then fog over the distance, colour = stone f + fog (1 - f), f = exp(-fog d / 4),
// the fog's colour 0.007 in linear light. `tint` scales both by (1 - 0.5 tint, 1, 1 + 0.3 tint). The view sways: a roll
// of up to `roll` degrees, one sway every 23 seconds, and a pitch of half that every 31 seconds.
//
// The hall is drawn at half the width and height (rounded up) into a linear texture, and scaled up with a four-texel mix
// in the last pass, which lays it over the input in linear light: out = mix(input, hall, amount). At `amount` 0 the input
// is handed on unchanged (a plain copy). It holds no state: the same seed and seconds give the same pixels.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';

export const prototype = true;

/** The view's place down the hall at `seconds`: whole slab periods and the fraction of one (64-bit, in script). */
export function placeAt(seconds, speed, scale) {
  const periods = (speed * seconds) / (2 * scale);
  const whole = Math.floor(periods);
  return { whole, fraction: periods - whole };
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

const HALL = `
uniform int uSeed;
uniform int uPeriod;      // whole slab periods the view has passed
uniform float uFraction;  // and the fraction of the next
uniform float uScale;
uniform float uCarve;     // the grooves' depth, in units
uniform float uFog;
uniform float uLight;
uniform vec3 uTint;
uniform vec2 uFull;       // the frame's width and height in pixels
uniform float uFocal;     // in pixels of the frame
uniform float uRoll;      // radians
uniform float uPitch;     // radians
out vec4 outColour;
${HASH_GLSL}

const float FLOOR = -0.8;
const float CEILING = 1.0;
const vec3 FOG = vec3(0.007);

float u01(int n, int side, int k) {
  return float(grainHash(n, side, k, uSeed, 64)) / 4294967296.0;
}

float box(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float rect(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

// One slab period's shape on one side, at u (distance in from the wall), y and z (along the length, from the period's
// middle). n is the slab's number. Returns the distance, and in groove whether the point is on a groove's floor.
float piece(float u, float y, float z, int n, int side, out float groove) {
  groove = 0.0;
  float s = uScale;
    float low = FLOOR * s;
  if (u01(n, side, 0) < 0.3) {
    // A fluted pillar standing before the wall, floor to ceiling, with a square foot and head.
    float r = s * (0.12 + 0.08 * u01(n, side, 1));
    float cu = r + s * (0.04 + 0.06 * u01(n, side, 2));
    vec2 q = vec2(u - cu, z);
    float a = atan(q.y, q.x);
    float d = length(q) - r + 0.12 * r * (0.5 + 0.5 * cos(16.0 * a));
    d *= 0.8;
    float block = 0.12 * s;
    float foot = box(vec3(u - cu, y - (low + 0.5 * block), z), vec3(r * 1.35, 0.5 * block, r * 1.35));
    float head = box(vec3(u - cu, y - (CEILING * s - 0.5 * block), z), vec3(r * 1.35, 0.5 * block, r * 1.35));
    return min(d, min(foot, head));
  }
  // A slab: out from the wall by its depth, up from the floor to its top, along the length by its half-length.
  float depth = s * (0.2 + 0.3 * u01(n, side, 1));
  float top = low + s * (0.9 + 0.9 * u01(n, side, 2));
  float lz = s * (0.5 + 0.4 * u01(n, side, 3));
  float h = 0.5 * (top - low);
  float cy = low + h;
  float edge = 0.02 * s;
  float d = box(vec3(u - 0.5 * (depth - 0.3 * s), y - cy, z), vec3(0.5 * (depth + 0.3 * s), h + 0.2 * s, lz) - edge) - edge;
  // Its top: the slab ends at top (the box above reaches below the floor and into the wall).
  d = max(d, y - top);
  if (u01(n, side, 4) < 0.6) {
    // A recessed doorway in its face.
    float dh = (top - low) * (0.45 + 0.2 * u01(n, side, 5));
    float dw = lz * (0.3 + 0.2 * u01(n, side, 6));
    float door = box(vec3(u - depth, y - low, z), vec3(0.6 * depth, dh, dw));
    d = max(d, -door);
  }
  if (uCarve > 0.0) {
    // The reliefs on the face toward the middle: bands up the face, each cut into panels, each panel's rectangle cut
    // as a groove round its outline.
    float b = clamp(y - low, 0.0, 2.0 * h);
    float bands = 2.0 + floor(3.0 * u01(n, side, 7));
    float bh = 2.0 * h / bands;
    float bi = min(floor(b / bh), bands - 1.0);
    int band = int(bi);
    float panels = 1.0 + floor(3.0 * u01(n, side, 10 + band));
    float pw = 2.0 * lz / panels;
    float pi = clamp(floor((z + lz) / pw), 0.0, panels - 1.0);
    vec2 local = vec2(z + lz - (pi + 0.5) * pw, b - (bi + 0.5) * bh);
    float inset = 0.18 + 0.12 * u01(n, side, 20 + band);
    vec2 size = 0.5 * vec2(pw, bh) - inset * min(pw, bh);
    float line = abs(rect(local, size)) - 0.04 * s;
    // A second, smaller rectangle inside some panels.
    if (u01(n, side, 30 + band) < 0.5) line = min(line, abs(rect(local, size * 0.55)) - 0.03 * s);
    float cut = max(line, depth - uCarve - u);
    if (-cut > d) groove = 1.0;
    d = max(d, -cut);
  }
  return d;
}

// The scene's distance at p (x across, y up, z along from the start of the view's period), and whether it is a groove.
float scene(vec3 p, out float groove) {
  groove = 0.0;
  float s = uScale;
  float period = 2.0 * s;
  float d = min(p.y - FLOOR * s, CEILING * s - p.y);
  float u = s - abs(p.x);
  d = min(d, u);
  int side = p.x < 0.0 ? 0 : 1;
  int c = int(floor(p.z / period));
  for (int k = -1; k <= 1; k++) {
    int cell = c + k;
    float z = p.z - (float(cell) + 0.5) * period;
    float g;
    float e = piece(u, p.y, z, uPeriod + cell, side, g);
    if (e < d) { d = e; groove = g; }
  }
  return d;
}

vec3 normalAt(vec3 p) {
  float g;
  const vec2 k = vec2(1.0, -1.0);
  float h = 0.002 * uScale;
  return normalize(k.xyy * scene(p + k.xyy * h, g) + k.yyx * scene(p + k.yyx * h, g) + k.yxy * scene(p + k.yxy * h, g) + k.xxx * scene(p + k.xxx * h, g));
}

void main() {
  // The hall's texel stands for the frame's pixels round (2i + 1, 2j + 1); the image's rows run down.
  vec2 at = 2.0 * gl_FragCoord.xy;
  vec2 off = at - 0.5 * uFull;
  vec3 dir = normalize(vec3(off.x, -off.y, uFocal));
  float cr = cos(uRoll), sr = sin(uRoll);
  dir.xy = mat2(cr, sr, -sr, cr) * dir.xy;
  float cp = cos(uPitch), sp = sin(uPitch);
  dir.yz = mat2(cp, sp, -sp, cp) * dir.yz;
  vec3 origin = vec3(0.0, 0.0, uFraction * 2.0 * uScale);
  float t = 0.0;
  float groove = 0.0;
  vec3 p = origin;
  for (int i = 0; i < 32; i++) {
    p = origin + t * dir;
    float d = scene(p, groove);
    if (d < 0.001 * (1.0 + t)) break;
    t += d;
  }
  p = origin + t * dir;
  scene(p, groove);
  vec3 n = normalAt(p);
  float lit = 0.5 + 0.5 * n.z;
  float albedo = groove > 0.5 ? 0.6 : 1.0;
  vec3 stone = vec3(uLight * albedo * lit * lit);
  float f = exp(-uFog * t / 4.0);
  vec3 colour = (stone * f + FOG * (1.0 - f)) * uTint;
  outColour = vec4(colour, 1.0);
}`;

const LAY = `
uniform sampler2D uImage;
uniform sampler2D uHall;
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
  vec2 s = (vec2(here) + 0.5) / 2.0 - 0.5;
  vec2 base = floor(s);
  vec2 w = s - base;
  ivec2 b = ivec2(base);
  vec3 hall = mix(mix(hallAt(b, size), hallAt(b + ivec2(1, 0), size), w.x), mix(hallAt(b + ivec2(0, 1), size), hallAt(b + ivec2(1, 1), size), w.x), w.y);
  vec3 light = mix(srgbToLinear(seen.rgb), hall, uAmount);
  outColour = vec4(clamp(linearToSrgb(light), 0.0, 1.0), seen.a);
}`;

export default {
  name: 'corridor',
  prototype,
  index: null, // the Effect Index entry's address, or null for a plain name (WB-45)
  title: 'Corridor',
  summary:
    'A dark hall of heavy stone that the view glides down: slabs and fluted pillars along the walls, carved with shallow panels, lit softly from the far end so that their faces toward the view are black, and fading into a murky grey fog in the distance. The view sways slowly. Every figure is guessed.',
  flicker: false,
  built_to:
    'a second model\'s description of an eyes-closed clip its maker calls dissociative (docs/exchange/041-what-is-behind-closed-eyes.reply.md, part D) and of reference video 3: towering dark slabs, stone reliefs and corridors glided through, with fog in the middle; designed in reply 044, part D, design 3',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much of the hall is laid over the picture. At 0 nothing changes; at 1 only the hall is seen.', strength: true },
    { name: 'speed', low: 0, high: 0.6, default: 0.18, does: 'How fast the view glides down the hall, in units a second (the hall is 2 `scale` units wide).', steady: true },
    { name: 'scale', low: 0.5, high: 2.5, default: 1.2, does: 'The hall\'s size: half its width, in units. A larger hall passes more slowly at the same speed.', steady: true },
    { name: 'carve', low: 0, high: 1, default: 0.55, does: 'How deep the panels carved on the slabs are cut: 0.04 units at 1. At 0 the faces are plain.' },
    { name: 'fog', low: 0.2, high: 1.5, default: 0.75, does: 'How thick the fog is: more hides the far end sooner.' },
    { name: 'roll', low: 0, high: 12, default: 3.5, does: 'How far the view sways, in degrees of roll (one sway every 23 seconds), with a pitch of half as much (every 31 seconds).', steady: true },
    { name: 'tint', low: 0, high: 0.4, default: 0.14, does: 'How far the stone and the fog lean from grey toward teal.' },
    { name: 'light', low: 0.05, high: 0.4, default: 0.15, does: 'How bright the soft light from the far end is.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const copy = gpu.program('corridor/copy', COPY);
    const hall = gpu.program('corridor/hall', HALL);
    const lay = gpu.program('corridor/lay', LAY);
    return {
      apply({ input, output, values, info, width, height }) {
        if (!(values.amount > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const seconds = info?.seconds ?? 0;
        const place = placeAt(seconds, values.speed, values.scale);
        const sway = swayAt(seconds, values.roll);
        const small = gpu.acquire(Math.max(1, Math.ceil(width / 2)), Math.max(1, Math.ceil(height / 2)), 'rgba32f');
        const focal = (0.5 * Math.min(width, height)) / Math.tan((35 * Math.PI) / 180);
        gpu.pass({
          program: hall,
          uniforms: {
            uSeed: seed | 0,
            uPeriod: place.whole | 0,
            uFraction: place.fraction,
            uScale: values.scale,
            uCarve: 0.04 * values.carve,
            uFog: values.fog,
            uLight: values.light,
            uTint: [1 - 0.5 * values.tint, 1, 1 + 0.3 * values.tint],
            uFull: [width, height],
            uFocal: focal,
            uRoll: sway.roll,
            uPitch: sway.pitch,
          },
          target: small,
        });
        gpu.pass({ program: lay, inputs: { uImage: input, uHall: small }, uniforms: { uAmount: values.amount }, target: output });
        gpu.release(small);
      },
      dispose() {},
    };
  },
};
