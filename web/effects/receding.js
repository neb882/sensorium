// FX-78: the scene draws away down a dark hall and becomes its only light. A page prototype.
//
// `visual-disconnection` draws the picture back into a flat void. The reference's ketamine state ends in a dark, almost
// colourless tunnel of rings nested toward the centre (docs/REFERENCES.md, video 1), and the Effect Index speaks of
// vast dark spaces in which the view hangs far off. Here the void is a place:
// - The scene is the far end of a long hall, `1 - 0.78 * distance` of its size. The hall's walls and vault come in from outside
//   the frame, and the scene keeps its full size until they reach its edges (DR-16), so that nothing has to fill a gap; `round` turns the vault from square to an arch.
// - The scene is the only light. Walls, vault and air take a blurred, dulled likeness of the part of the scene nearest to
//   them, near grey (DR-16) and less with every step away, so a lamp or a window that moves in the scene moves in the hall.
// - Rows of columns stand out from the walls (`ribs`), dark against the light behind them with one lit edge. They pass from
//   the viewer toward the scene at `pace` rows a second, as if the viewer sank backward without end. A row sinks into the
//   walls over the last of its way, and the stone's grain moves with the rows, so that nothing in the hall jumps.
// - The floor is stone under a film of water: a rough mirror of the scene and the columns.
// - The view tilts and drifts slowly with `sway`, from a place in each swing that hangs on the seed (FX-110).
// Every measure is a part of the frame's height or a ratio, so a picture and a larger one of it look the same. The clock
// and the seed alone move it: nothing is held from frame to frame. Every figure is guessed; nobody has rated it.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';

export const prototype = true;

/** How much of its size the scene loses at `distance` 1. */
export const FARTHEST = 0.78;
/** The rows of columns in one unit of the hall's depth, the frame's own edge being at depth 1. */
export const RINGS = 1.7;
/** The rows of columns after which the stone's grain repeats: ten times what is in sight at once, and a whole number of the
 *  grain's cells for each of its four sizes. */
const AGAIN = 100;

const SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0), first = ivec2(gl_FragCoord.xy) * uStep;
  vec3 sum = vec3(0.0);
  float n = 0.0;
  for (int j = 0; j < uStep; j++) for (int i = 0; i < uStep; i++) {
    ivec2 here = first + ivec2(i, j);
    if (here.x < size.x && here.y < size.y) { sum += srgbToLinear(texelFetch(uImage, here, 0).rgb); n += 1.0; }
  }
  outColour = vec4(sum / max(n, 1.0), 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uGlow;   // the scene blurred, in linear light, uStep times smaller
uniform vec2 uSize;
uniform float uStep, uScale, uRound, uWalls, uRibs, uFall, uTilt, uSoft, uClose, uShown;
uniform float uPast;       // whole rows from the grain's start to the first row, 0 to AGAIN - 1: the grain keeps to its row
uniform vec2 uDrift;
out vec4 outColour;
${COLOUR_GLSL}
const float RINGS = ${RINGS};    // rows of columns in one unit of depth
const float STANDS = 0.12;  // how far a column stands out from the wall, as a part of the hall's half width
const float FAINT = 0.3;    // the 'ribs' from which a column hides all that is behind it
const float SINKS = 0.35;   // how far from the scene a row begins to sink into the walls, in rows
const float KEEPS = 0.12;      // how much of the scene's hue its light keeps on the walls and in the air
const float KEEPS_WET = 0.2;   // and in the wet floor
const int AGAIN = ${AGAIN};      // the rows after which the stone's grain comes round again

float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
// The stone's grain, a noise that comes round again after 'again' of its cells along the hall (p.y, never below 0). Across it,
// the cells from 'last' on are the ones 'cells' before them.
float stone(vec2 p, int again, float last, float cells) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 x = vec2(i.x, i.x + 1.0), y = vec2(float(int(i.y) % again), float((int(i.y) + 1) % again));
  x -= cells * step(last, x);
  return mix(mix(hash(vec2(x.x, y.x)), hash(vec2(x.y, y.x)), f.x), mix(hash(vec2(x.x, y.y)), hash(vec2(x.y, y.y)), f.x), f.y);
}
float stone(vec2 p, int again) { return stone(p, again, 1e9, 0.0); }

// How far out a point of the hall's cross-section is, 1 being its walls: upright sides below the middle, and an arch above
// it that is rounder with 'round'. The floor is not counted.
float outward(vec2 q) {
  q = abs(vec2(q.x, max(q.y, 0.0)));
  float n = mix(12.0, 2.4, uRound), most = max(max(q.x, q.y), 1e-5);
  q /= most;
  return most * pow(pow(q.x, n) + pow(q.y, n), 1.0 / n);
}

// The blurred scene at a place in it (0 to 1 each way, from its lower left), read smoothly.
vec3 glowAt(vec2 at) {
  ivec2 size = textureSize(uGlow, 0);
  vec2 q = clamp(vec2(at.x, 1.0 - at.y), 0.0, 1.0) * uSize / uStep - 0.5;
  ivec2 i = ivec2(floor(q));
  vec2 f = fract(q);
  ivec2 top = size - 1;
  vec3 a = texelFetch(uGlow, clamp(i, ivec2(0), top), 0).rgb, b = texelFetch(uGlow, clamp(i + ivec2(1, 0), ivec2(0), top), 0).rgb;
  vec3 c = texelFetch(uGlow, clamp(i + ivec2(0, 1), ivec2(0), top), 0).rgb, d = texelFetch(uGlow, clamp(i + 1, ivec2(0), top), 0).rgb;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// The scene itself at a place in the hall's end, averaged over what one pixel covers there.
vec3 sceneAt(vec2 p) {
  vec2 q = vec2(p.x, -p.y) / uShown * uSize.y + 0.5 * uSize;
  float reach = 1.0 / uShown;
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    vec2 at = q + ((vec2(i, j) + 0.5) / 4.0 - 0.5) * reach;
    ivec2 size = ivec2(uSize), here = ivec2(floor(at));
    sum += srgbToLinear(texelFetch(uImage, clamp(here, ivec2(0), size - 1), 0).rgb);
  }
  return sum / 16.0;
}

// A light of the hall's, near grey: 'keeps' of its hue is left.
vec3 dulled(vec3 lit, float keeps) { return mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, keeps); }

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uSize) / uSize.y - uDrift;
  float c = cos(uTilt), s = sin(uTilt);
  p = mat2(c, -s, s, c) * p;
  p.y = -p.y;                     // up is up in the hall; a picture's rows run down
  float aspect = uSize.x / uSize.y, pixel = 1.0 / uSize.y;
  // The ray through this pixel is 'ray * depth', in halves of the hall's width and height; the scene hangs at depth 'end'.
  vec2 ray = p / vec2(0.5 * aspect, 0.5) * uClose;
  float end = 1.0 / uScale;
  float side = 1.0 / max(outward(ray), 1e-4);
  float ground = ray.y < 0.0 ? 1.0 / max(-ray.y, 1e-4) : 1e4;
  bool wet = ground < side && ground < end;
  // Past the floor the ray goes on as its mirror image, so that columns, walls and the scene stand on their heads in it.
  float meets = min(side, end);
  float shut = 0.0, lip = 0.0;   // how far the column that is met still stands out, 0 to 1, and how near its lit edge this is
  // With no columns there is nothing to meet. Shallow ones stand on their heads in the floor by their upright sides alone (FX-110):
  // the vault's own turned line would lie there as a drawn ring.
  float vaulted = smoothstep(0.9, 1.0, uRibs);
  // A column shallower than FAINT fades in over what is behind it, and is drawn no narrower than a pixel or two: by its own depth
  // alone its edge would be met by some pixels and missed by the next, as a broken ring.
  float part = min(uRibs / FAINT, 1.0);
  for (int i = 0; i < 16 && uRibs > 0.0; i++) {
    float at = (float(i) + uFall) / RINGS;
    if (at < 0.2) continue;
    if (at > meets) break;
    vec2 q = ray * at;
    if (q.y < -1.0) q.y = -2.0 - q.y;
    float n = wet ? mix(abs(q.x), outward(q), vaulted) : outward(q);
    float stands = smoothstep(0.0, SINKS, (end - at) * RINGS), inner = 1.0 - STANDS * uRibs * stands;
    if (part < 1.0) inner = min(inner, 1.0 - 3.0 * pixel * at / min(aspect, 1.0));
    if (n > inner && stands > 0.0) {
      float blurred = max(pixel * at * 3.0, 0.004);
      shut = stands;
      lip = 1.0 - smoothstep(0.0, 0.1 * STANDS + blurred, n - inner);
      meets = at;
      break;
    }
  }
  vec3 all = glowAt(vec2(0.5) + 0.22 * normalize(p + 1e-5) * vec2(1.0 / aspect, 1.0));
  // The eye opens to a dark scene: the hall is lit by up to 2.4 times as much, so that its shape is still seen.
  float mean = 0.0;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) mean += dot(glowAt((vec2(i, j) + 0.5) / 3.0), vec3(0.2126, 0.7152, 0.0722)) / 9.0;
  float opened = clamp(sqrt(0.16 / max(mean, 1e-4)), 1.0, 2.4);
  vec3 seen, column = vec3(0.0);
  float inside = 0.0;
  // Once for what is met first, and where that is a faint column once more for what is behind it.
  for (int turn = 0; turn < 2; turn++) {
    float away = max(end - meets, 0.0);
    float reaches = 1.0 / (1.0 + 2.2 * away * away);
    // The air is lit near the scene, so that a far column stands paler than a near one.
    vec3 air = all * 0.17 * exp(-1.5 * away);
    vec2 q = ray * meets;
    if (q.y < -1.0) q.y = -2.0 - q.y;
    if (shut > 0.0) {
      seen = air + all * (0.012 + 0.75 * lip) * reaches * shut;
    } else if (side < end) {
      // A wall between two columns: lit by the part of the scene as far in from its edge as the wall is out from it.
      vec2 from = q * (1.0 - min(0.6 * away, 0.9));
      // The grain has 44 cells once round the hall and 114 finer ones: whole numbers, so that it closes on itself.
      float turn = atan(q.y, q.x) / 6.2831853;   // -0.5 to 0.5, which meet at the middle of the left wall
      float row = meets * RINGS - uFall + uPast;
      float grain = 0.6 * stone(vec2(turn * 44.0, row * 9.0) + 40.0, 9 * AGAIN, 40.0 + 22.0, 44.0);
      grain += 0.4 * stone(vec2(turn * 114.0, row * 21.0) + 90.0, 21 * AGAIN, 90.0 + 57.0, 114.0);
      float along = fract(meets * RINGS - uFall);
      seen = air + glowAt(0.5 * from + 0.5) * reaches * (0.12 + 0.3 * grain) * mix(1.0, smoothstep(0.02, 0.7, along), uRibs);
    } else {
      // The end of the hall: the scene in its own frame, and the dark about it.
      float edge = max(uSoft, 3.0 * pixel / uScale);
      inside = 1.0 - smoothstep(1.0 - edge, 1.0, outward(q));
      if (!wet) seen = mix(dulled(air, KEEPS) * uWalls * opened, sceneAt(p), inside);
      else seen = air + mix(sceneAt(vec2(p.x, -uScale / uClose - p.y)), glowAt(0.5 * q + 0.5), 0.35) * inside;
    }
    // What lies in the floor ends where the vault above would: else the walls' feet are lit on and on, as two bright legs.
    if (wet) seen *= mix(1.0 - 0.75 * smoothstep(1.0, 1.35, outward(q)), 1.0, vaulted);
    if (wet || inside <= 0.0) seen = dulled(seen, wet ? KEEPS_WET : KEEPS) * uWalls * opened;
    if (turn == 0 && shut > 0.0 && part < 1.0) {
      column = seen;
      shut = 0.0;
      meets = min(side, end);
      continue;
    }
    if (turn == 1) { seen = mix(seen, column, part); inside *= 1.0 - part; }
    break;
  }
  if (wet) {
    // Stone under a film of water: a rough, broken mirror, stronger toward the far end where the eye meets it at a slant.
    float far = clamp(ground / end, 0.0, 1.0), off = end - ground;
    vec2 at = vec2(ray.x * ground, ground * RINGS - uFall + uPast) * 6.0;
    float flaw = 0.6 * stone(at, 6 * AGAIN) + 0.4 * stone(at * 2.7 + 5.0, 27 * 6 * AGAIN / 10);
    float mirror = mix(0.1, 0.75, far * far) * (0.5 + 0.8 * flaw);
    vec3 lit = glowAt(vec2(0.5 * ray.x * ground + 0.5, 0.3)) * 0.1 / (1.0 + 3.0 * off * off) * uWalls * opened;
    seen = seen * mirror + dulled(lit, KEEPS_WET) * (0.5 + 0.8 * flaw);
    inside = 0.0;
  }
  float dither = (hash(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
  outColour = vec4(clamp(linearToSrgb(clamp(seen, 0.0, 1.0)) + dither * (1.0 - inside), 0.0, 1.0), 1.0);
}`;

/** How far the scene is on its way out of the frame's edge, 0 to 1. */
const leaving = (distance) => Math.min(1, distance / 0.18);
/** How near the hall's walls stand to the edge of the scene, 1 being on it. They start outside the frame, so that the hall
 *  comes in from the edges as the scene leaves and no corner is cut off at once. */
export const closing = (distance) => 0.8 + 0.2 * leaving(distance);
/** The `distance` from which the scene is drawn smaller than the frame: until there the hall is still wider than the frame, so a
 *  scene drawn at its place in it would leave a gap. */
export const LEAVES = 0.2 / (FARTHEST + 0.2 / 0.18);
/** The part of its size the scene is drawn at: whole until `LEAVES`, and from there as large as the hall's end. */
export const shown = (distance) => Math.min(1, (1 - FARTHEST * distance) / closing(distance));
/** How much of `sway` moves the view: none while the scene fills the frame, or it would be pushed past its own edge. */
const swaying = (distance) => {
  const t = Math.min(1, Math.max(0, (distance - LEAVES) / (0.18 - LEAVES)));
  return Math.min(1, 2.5 * distance) * t * t * (3 - 2 * t);
};
/** The most of `soft` and of `round` that does not reach into the frame yet: the largest of either comes in from the edges
 *  too. Neither limits a value at or below its default. */
const softest = (distance) => 0.06 + 0.44 * leaving(distance);
const roundest = (distance) => 0.75 + 0.25 * leaving(distance);

const turns = (rate, seconds, from = 0) => Math.sin(2 * Math.PI * (((rate * seconds) % 1) + from));

/** Where in its swing each of the view's four slow sines begins, as a part of a turn: two of its tilt, one of its drift to the
 *  side and one up and down. They hang on the seed (FX-110), so that each version sways in its own way. An effect drawn with no
 *  version has the seed 0, and begins where it did before there was one. */
export const phasesOf = (seed) => [0, 0.3, 0.2, 0.6].map((from, k) => (seed === 0 ? from : grainHash(0, 0, k, seed, 0) / 2 ** 32));

export default {
  name: 'receding',
  prototype: true,
  title: 'Drawn away down a dark hall',
  index: 'https://effectindex.com/effects/visual-disconnection', // the entry it draws after
  flicker: false,
  built_to: 'The Effect Index\'s entry on visual disconnection, and the dark, colourless tunnel of nested rings at the end of reference video 1\'s ketamine state (docs/REFERENCES.md, described). Every figure is guessed.',
  summary: 'The scene draws away to the far end of a long dark hall and is its only light: it glows on the walls and in the wet floor, and rows of columns slide past toward it, as if the viewer sank backward.',
  params: [
    { name: 'distance', low: 0, high: 1, default: 0, does: 'How far away the scene is drawn: it keeps its size up to about 0.11, and at 1 it is 0.22 of its size. At 0 nothing changes.', strength: true },
    { name: 'walls', low: 0, high: 2, default: 1, does: 'How much of the scene\'s light the hall takes. At 0 the hall is black.' },
    { name: 'ribs', low: 0, high: 1, default: 1, does: 'How far the columns stand out from the walls.' },
    { name: 'pace', low: 0, high: 2, default: 0.25, does: 'How many rows of columns a second pass from the viewer toward the scene.', steady: true },
    { name: 'sway', low: 0, high: 1, default: 0.5, does: 'How far the view tilts and drifts, slowly, once the scene is away.' },
    { name: 'round', low: 0, high: 1, default: 0.5, does: 'How round the vault is: at 0 a flat ceiling, at 1 an arch.' },
    { name: 'soft', low: 0, high: 0.5, default: 0.06, does: 'How wide the soft edge of the scene is, as a part of half its height.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const [tilts, trembles, drifts, rises] = phasesOf(seed);
    const small = gpu.program('receding/small', SMALL);
    const blur = gpu.program('receding/blur', blurPass(false));
    const draw = gpu.program('receding/draw', FRAGMENT);
    return {
      apply({ input, output, values, info, width, height }) {
        const step = Math.max(1, Math.round(height / 72));
        const [w, h] = [Math.ceil(width / step), Math.ceil(height / step)];
        const first = gpu.acquire(w, h, 'rgba32f');
        const second = gpu.acquire(w, h, 'rgba32f');
        gpu.pass({ program: small, inputs: { uImage: input }, uniforms: { uStep: step }, target: first });
        const k = kernelOf((0.05 * height) / step);
        const shared = { uSigma: k.sigma, uRadius: k.radius, uNorm: k.norm };
        gpu.pass({ program: blur, inputs: { uImage: first }, uniforms: { ...shared, uStep: [1, 0] }, target: second });
        gpu.pass({ program: blur, inputs: { uImage: second }, uniforms: { ...shared, uStep: [0, 1] }, target: first });
        const seconds = info?.seconds ?? 0;
        const gone = values.pace * seconds; // the rows that have passed
        const rows = Math.floor(gone);
        const away = Math.min(1, Math.max(0, values.distance));
        const sway = values.sway * swaying(away);
        gpu.pass({
          program: draw,
          inputs: { uImage: input, uGlow: first },
          uniforms: {
            uSize: [width, height],
            uStep: step,
            uScale: 1 - FARTHEST * away,
            uShown: shown(away),
            uRound: Math.min(values.round, roundest(away)),
            uWalls: values.walls,
            uRibs: values.ribs,
            uFall: gone - rows,
            uPast: (AGAIN - (rows % AGAIN)) % AGAIN,
            uTilt: sway * (0.09 * turns(0.043, seconds, tilts) + 0.03 * turns(0.11, seconds, trembles)),
            uDrift: [sway * 0.05 * turns(0.057, seconds, drifts), sway * 0.035 * turns(0.071, seconds, rises)],
            uSoft: Math.min(values.soft, softest(away)),
            uClose: closing(away),
          },
          target: output,
        });
        gpu.release(first);
        gpu.release(second);
      },
      dispose() {},
    };
  },
};
