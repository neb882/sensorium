// FX-78: the scene draws away down a dark hall and becomes its only light. A page prototype.
//
// `visual-disconnection` draws the picture back into a flat void. The reference's ketamine state ends in a dark, almost
// colourless tunnel of rings nested toward the centre (docs/REFERENCES.md, video 1), and the Effect Index speaks of
// vast dark spaces in which the view hangs far off. Here the void is a place:
// - The scene is the far end of a long hall, `1 - 0.78 * distance` of its size. The hall's walls and vault come in from the
//   frame's edges as it leaves; `round` turns the vault from square to an arch.
// - The scene is the only light. Walls, vault and air take a blurred, dulled likeness of the part of the scene nearest to
//   them, less with every step away, so a lamp or a window that moves in the scene moves in the hall.
// - Rows of columns stand out from the walls (`ribs`), dark against the light behind them with one lit edge. They pass from
//   the viewer toward the scene at `pace` rows a second, as if the viewer sank backward without end.
// - The floor is stone under a film of water: a rough mirror of the scene and the columns.
// - The view tilts and drifts slowly with `sway`.
// Every measure is a part of the frame's height or a ratio, so a picture and a larger one of it look the same. The clock
// alone moves it: nothing is held from frame to frame. Every figure is guessed; nobody has rated it.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { blurPass, kernelOf } from './visual-acuity-suppression.js';

export const prototype = true;

/** How much of its size the scene loses at `distance` 1. */
export const FARTHEST = 0.78;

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
uniform float uStep, uScale, uRound, uWalls, uRibs, uFall, uTilt, uSoft, uClose;
uniform vec2 uDrift;
out vec4 outColour;
${COLOUR_GLSL}
const float RINGS = 1.7;    // rows of columns in one unit of depth, the frame's own edge being at depth 1
const float STANDS = 0.12;  // how far a column stands out from the wall, as a part of the hall's half width

float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float stone(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}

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
  vec2 q = vec2(p.x, -p.y) / uScale * uSize.y + 0.5 * uSize;
  float reach = 1.0 / uScale;
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    vec2 at = q + ((vec2(i, j) + 0.5) / 4.0 - 0.5) * reach;
    ivec2 size = ivec2(uSize), here = ivec2(floor(at));
    here = min(max(here, -1 - here), 2 * size - 1 - max(here, -1 - here));   // past its edge the scene is its mirror image
    sum += srgbToLinear(texelFetch(uImage, clamp(here, ivec2(0), size - 1), 0).rgb);
  }
  return sum / 16.0;
}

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
  float shut = 0.0, lip = 0.0;
  for (int i = 0; i < 16; i++) {
    float at = (float(i) + uFall) / RINGS;
    if (at < 0.2) continue;
    if (at > meets) break;
    vec2 q = ray * at;
    if (q.y < -1.0) q.y = -2.0 - q.y;
    float n = outward(q);
    float inner = 1.0 - STANDS * uRibs;
    if (n > inner) {
      float blurred = max(pixel * at * 3.0, 0.004);
      shut = 1.0;
      lip = 1.0 - smoothstep(0.0, 0.1 * STANDS + blurred, n - inner);
      meets = at;
      break;
    }
  }
  vec3 all = glowAt(vec2(0.5) + 0.22 * normalize(p + 1e-5) * vec2(1.0 / aspect, 1.0));
  float away = max(end - meets, 0.0);
  float reaches = 1.0 / (1.0 + 2.2 * away * away);
  // The air is lit near the scene, so that a far column stands paler than a near one.
  vec3 air = all * 0.17 * exp(-1.5 * away);
  vec2 q = ray * meets;
  if (q.y < -1.0) q.y = -2.0 - q.y;
  vec3 seen;
  float inside = 0.0;
  if (shut > 0.0) {
    seen = air + all * (0.012 + 0.75 * lip) * reaches;
  } else if (side < end) {
    // A wall between two columns: lit by the part of the scene as far in from its edge as the wall is out from it.
    vec2 from = q * (1.0 - min(0.6 * away, 0.9));
    float around = atan(q.y, q.x) * 7.0;
    float grain = 0.6 * stone(vec2(around, (meets * RINGS - uFall) * 9.0) + 40.0) + 0.4 * stone(vec2(around * 2.6, (meets * RINGS - uFall) * 21.0) + 90.0);
    float along = fract(meets * RINGS - uFall);
    seen = air + glowAt(0.5 * from + 0.5) * reaches * (0.12 + 0.3 * grain) * mix(1.0, smoothstep(0.02, 0.7, along), uRibs);
  } else {
    // The end of the hall: the scene in its own frame, and the dark about it.
    float edge = max(uSoft, 3.0 * pixel / uScale);
    inside = 1.0 - smoothstep(1.0 - edge, 1.0, outward(q));
    if (!wet) seen = mix(air, sceneAt(p), inside);
    else seen = air + mix(sceneAt(vec2(p.x, -uScale / uClose - p.y)), glowAt(0.5 * q + 0.5), 0.35) * inside;
  }
  float grey = dot(seen, vec3(0.2126, 0.7152, 0.0722));
  // The eye opens to a dark scene: the hall is lit by up to 2.4 times as much, so that its shape is still seen.
  float mean = 0.0;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) mean += dot(glowAt((vec2(i, j) + 0.5) / 3.0), vec3(0.2126, 0.7152, 0.0722)) / 9.0;
  float opened = clamp(sqrt(0.16 / max(mean, 1e-4)), 1.0, 2.4);
  if (wet || inside <= 0.0) seen = mix(vec3(grey), seen, 0.6) * uWalls * opened;
  if (wet) {
    // Stone under a film of water: a rough, broken mirror, stronger toward the far end where the eye meets it at a slant.
    float far = clamp(ground / end, 0.0, 1.0), off = end - ground;
    vec2 at = vec2(ray.x * ground * 6.0, (ground * RINGS - uFall) * 6.0);
    float flaw = 0.6 * stone(at) + 0.4 * stone(at * 2.7 + 5.0);
    float mirror = mix(0.1, 0.75, far * far) * (0.5 + 0.8 * flaw);
    vec3 lit = glowAt(vec2(0.5 * ray.x * ground + 0.5, 0.3)) * 0.1 / (1.0 + 3.0 * off * off) * uWalls * opened;
    seen = seen * mirror + mix(vec3(dot(lit, vec3(0.333))), lit, 0.5) * (0.5 + 0.8 * flaw);
    inside = 0.0;
  }
  float dither = (hash(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
  outColour = vec4(clamp(linearToSrgb(clamp(seen, 0.0, 1.0)) + dither * (1.0 - inside), 0.0, 1.0), 1.0);
}`;

/** How near the hall's walls stand to the edge of the scene, 1 being on it. They start outside the frame, so that the hall
 *  comes in from the edges as the scene leaves and no corner is cut off at once. */
export const closing = (distance) => 0.8 + 0.2 * Math.min(1, distance / 0.18);

const turns = (rate, seconds, from = 0) => Math.sin(2 * Math.PI * (((rate * seconds) % 1) + from));

export default {
  name: 'receding',
  prototype: true,
  title: 'Drawn away down a dark hall',
  index: 'https://effectindex.com/effects/visual-disconnection', // the entry it draws after
  flicker: false,
  built_to: 'The Effect Index\'s entry on visual disconnection, and the dark, colourless tunnel of nested rings at the end of reference video 1\'s ketamine state (docs/REFERENCES.md, described). Every figure is guessed.',
  summary: 'The scene draws away to the far end of a long dark hall and is its only light: it glows on the walls and in the wet floor, and rows of columns slide past toward it, as if the viewer sank backward.',
  params: [
    { name: 'distance', low: 0, high: 1, default: 0, does: 'How far away the scene is drawn: at 1 it is 0.22 of its size. At 0 nothing changes.', strength: true },
    { name: 'walls', low: 0, high: 2, default: 1, does: 'How much of the scene\'s light the hall takes. At 0 the hall is black.' },
    { name: 'ribs', low: 0, high: 1, default: 1, does: 'How far the columns stand out from the walls.' },
    { name: 'pace', low: 0, high: 2, default: 0.25, does: 'How many rows of columns a second pass from the viewer toward the scene.', steady: true },
    { name: 'sway', low: 0, high: 1, default: 0.5, does: 'How far the view tilts and drifts, slowly, once the scene is away.' },
    { name: 'round', low: 0, high: 1, default: 0.5, does: 'How round the vault is: at 0 a flat ceiling, at 1 an arch.' },
    { name: 'soft', low: 0, high: 0.5, default: 0.06, does: 'How wide the soft edge of the scene is, as a part of half its height.' },
  ],
  create(gpu) {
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
        const away = Math.min(1, Math.max(0, values.distance));
        const sway = values.sway * Math.min(1, 2.5 * away);
        gpu.pass({
          program: draw,
          inputs: { uImage: input, uGlow: first },
          uniforms: {
            uSize: [width, height],
            uStep: step,
            uScale: 1 - FARTHEST * away,
            uRound: values.round,
            uWalls: values.walls,
            uRibs: values.ribs,
            uFall: (values.pace * seconds) % 1,
            uTilt: sway * (0.09 * turns(0.043, seconds) + 0.03 * turns(0.11, seconds, 0.3)),
            uDrift: [sway * 0.05 * turns(0.057, seconds, 0.2), sway * 0.035 * turns(0.071, seconds, 0.6)],
            uSoft: values.soft,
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
