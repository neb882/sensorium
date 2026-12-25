// Ordinary things that were not there (FX-99): pictures made from three-dimensional models, set in a scene in the light of the place they stand in.
// `apparitions` draws the chair with the eyes open and `internal-hallucination` any of them behind closed eyes. What they are drawn from is in
// web/scenes/things/ (web/scenes/SOURCES.md), made by tools/thing_sheets.mjs, whose first lines say how a picture is laid out.
//
// - The pictures are fetched, kept, let go of and asked for again by the store of lib/people.js, which asks here for the folder and the cell of a
//   name that is no person's (`thingCell`, `thingAddress`).
// - The light is a person's: the light where it stands and from both sides and above (`lightOf` of lib/people.js), by which way each point faces. What
//   the thing keeps from itself is darker: the inside of a boot, the underside of a seat.
// - The floor round it is darker where the thing keeps the light from it, most where it touches the floor. The shape of that shadow is in the
//   picture; how much of it is drawn is SHADOW.
// - It is as grainy and as grey as the picture is, as a person is, and a little softer than its finest detail.
// - A thing is there or not. Nothing here fades one in.
//
// Every figure here is guessed. Nobody has rated it.
import { COLOUR_GLSL } from './colour-glsl.js';

/**
 * The views, printed by tools/thing_sheets.mjs: a cell's size in pixels, one frame each; the ground under the thing's middle and its top as seen,
 * from the cell's top, and its middle across it; `metres` how tall it is from the one to the other; `sides` how far it reaches to the left and the
 * right of its middle, `tone` how much its dark parts are lifted, and `under` how far below that ground its lowest point is seen, in parts of that height.
 */
export const THINGS = {
  'chair-behind': {"cell":[556,704],"columns":1,"frames":1,"feet":0.7559,"head":0.0156,"middle":0.5117,"metres":0.8563,"tone":3.5,"sides":[0.2831,0.2524],"under":0.1207}, // 12292 bytes
  'chair-turned': {"cell":[632,704],"columns":1,"frames":1,"feet":0.7503,"head":0.0148,"middle":0.5029,"metres":0.8926,"tone":3.5,"sides":[0.3618,0.3477],"under":0.1446}, // 15600 bytes
  'boots': {"cell":[480,448],"columns":1,"frames":1,"feet":0.7223,"head":0.0124,"middle":0.4797,"metres":0.344,"tone":1,"sides":[0.3315,0.3898],"under":0.1736}, // 10720 bytes
  'plant': {"cell":[480,448],"columns":1,"frames":1,"feet":0.7097,"head":0.0137,"middle":0.4952,"metres":0.2713,"tone":0,"sides":[0.3188,0.3332],"under":0.0856}, // 18620 bytes
  'rat': {"cell":[912,320],"columns":1,"frames":1,"feet":0.5584,"head":0.0117,"middle":0.4888,"metres":0.0731,"tone":1.35,"sides":[2.0677,2.1754],"under":0.5047}, // 17052 bytes
};

/** Whether a name is a thing's and not a person's. */
export const isThing = (name) => Object.hasOwn(THINGS, name);
/** The two views of the chair, which is the one thing the open eyes have. */
export const CHAIRS = ['chair-behind', 'chair-turned'];
/** Where its picture is. */
export const thingAddress = (name) => new URL(`../scenes/things/${name}.webp`, import.meta.url);

/** How much of the light it keeps from the floor is taken off it, and from itself. */
const SHADOW = 0.85;
/** How much each shines: leather, rubber, a glazed pot. */
const GLOSS = { 'chair-behind': 0.05, 'chair-turned': 0.05, boots: 0.06, plant: 0.03 };
/** The most light it is drawn in beside the light where it stands, as for a person. */
const MOST = 1.3;

// Made when it is first asked for: lib/people.js, which has EXPOSURE, reads this file.
const shader = (exposure) => `
uniform sampler2D uImage;
uniform sampler2D uGround;    // the picture with nothing in it, for its grain
uniform sampler2D uColour;    // colour, and cover as its fourth number
uniform sampler2D uWays;      // facing, how open it is itself, and how much light it keeps from the floor
uniform sampler2D uLight;     // the coarse light
uniform sampler2D uFine;      // how fine the picture is
uniform vec3 uAnchor;         // the ground under its middle (pixels, rows from the top) and its height (pixels)
uniform float uTurn;          // how far it is turned with the scene
uniform float uFacing;        // 1, or -1 for the mirror image
uniform float uShadow;        // how much of the light it keeps from the floor is taken off it
uniform vec2 uCell;           // the cell, pixels
uniform vec3 uFit;            // the top, the ground and the middle in the cell
uniform float uTone;          // how much what is dark is lifted
uniform float uGloss;         // how much it shines
out vec4 outColour;
${COLOUR_GLSL}

vec4 ways(vec2 p) { return texture(uWays, clamp(p, vec2(1.5), uCell - 1.5) / uCell); }
vec4 area(vec2 p, float wide) {
  int n = int(clamp(ceil(0.5 * wide), 1.0, 6.0));
  vec4 sum = vec4(0.0);
  for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) {
    vec2 at = p + ((vec2(i, j) + 0.5) / float(n) - 0.5) * wide;
    if (any(lessThan(at, vec2(0.0))) || any(greaterThan(at, uCell))) continue;
    vec4 c = texture(uColour, clamp(at, vec2(0.5), uCell - 0.5) / uCell);
    float a = smoothstep(0.08, 0.92, c.a);
    sum += vec4(srgbToLinear(c.rgb) * a, a);
  }
  return sum / float(n * n);
}
vec3 light(vec2 at) {
  vec3 c = texture(uLight, clamp(at / vec2(textureSize(uImage, 0)), vec2(0.0), vec2(1.0))).rgb;
  return mix(vec3(dot(c, LUMINANCE)), c, 0.45);
}

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 texel = texelFetch(uImage, here, 0).rgb;
  outColour = vec4(texel, 1.0);
  vec2 rel = (gl_FragCoord.xy - uAnchor.xy) / uAnchor.z; // in heights, down
  float ct = cos(uTurn), st = sin(uTurn);
  rel = vec2(ct * rel.x + st * rel.y, ct * rel.y - st * rel.x);
  float body = (uFit.y - uFit.x) * uCell.y;
  vec2 p = vec2(uFit.z * uCell.x + rel.x * uFacing * body, uFit.y * uCell.y + rel.y * body);
  vec2 fine = texelFetch(uFine, ivec2(0), 0).rg;
  float wide = body / uAnchor.z * 1.3 * fine.r; // a little softer than the picture's finest: what is drawn on it after its own softening counts as sharp
  if (p.x < -wide || p.y < -wide || p.x > uCell.x + wide || p.y > uCell.y + wide) return;
  // The floor first. The shadow runs out before the picture does.
  vec2 rim = min(p, uCell - p) / uCell.y;
  float kept = ways(p).a * smoothstep(0.0, 0.06, min(rim.x, rim.y));
  vec3 floorHere = srgbToLinear(texel) * (1.0 - uShadow * (1.0 - pow(1.0 - kept, 3.5)));
  vec4 cloth = area(p, wide);
  if (cloth.a <= 0.0) { outColour = vec4(linearToSrgb(floorHere), 1.0); return; }
  vec4 way = ways(p);
  vec2 n = way.rg * 2.0 - 1.004;
  n.x *= uFacing;
  float off = 0.35 * float(textureSize(uImage, 0).y);
  vec2 at = gl_FragCoord.xy;
  vec3 there = light(at);
  vec3 left = light(at - vec2(off, 0.0)), right = light(at + vec2(off, 0.0));
  vec3 lit = 0.6 * there + 0.8 * max(-n.x, 0.0) * left + 0.8 * max(n.x, 0.0) * right + 0.5 * max(n.y, 0.0) * light(at - vec2(0.0, off));
  lit *= min(1.0, ${MOST.toFixed(2)} * dot(there, LUMINANCE) / max(dot(lit, LUMINANCE), 1e-5));
  lit *= mix(0.15, 1.0, way.b) * (n.y < 0.0 ? 1.0 + 0.6 * n.y : 1.0); // what faces the floor has only what comes back from it
  vec3 seen = ${exposure.toFixed(3)} * cloth.rgb / cloth.a * (1.0 + uTone * exp(-dot(cloth.rgb / cloth.a, LUMINANCE) / 0.08)) * lit;
  // It shines a little of what is beside and above it, the more the flatter one looks along it.
  float along = 1.0 - sqrt(max(1.0 - dot(n, n), 0.0));
  seen += uGloss * way.b * (0.25 + 3.0 * along * along) * lit;
  seen = mix(vec3(dot(seen, LUMINANCE)), seen, fine.g);
  ivec2 last = textureSize(uGround, 0) - 1;
  vec3 round = vec3(0.0);
  for (int k = 0; k < 4; k++) round += 0.25 * texelFetch(uGround, clamp(here + ivec2(k == 0 ? 1 : k == 1 ? -1 : 0, k == 2 ? 1 : k == 3 ? -1 : 0), ivec2(0), last), 0).rgb;
  vec3 grain = texelFetch(uGround, here, 0).rgb - round;
  grain *= 1.0 - smoothstep(0.012, 0.03, length(grain));
  vec3 on = mix(floorHere, seen, cloth.a);
  outColour = vec4(clamp(linearToSrgb(on) + 0.7 * grain * cloth.a, 0.0, 1.0), 1.0);
}`;

/** What draws things with `gpu`. `exposure` and `texturesOf` are the people's (lib/people.js). */
export function createThings(gpu, { exposure, texturesOf }) {
  const lay = gpu.program('things/lay', shader(exposure));
  return {
    /** Lays one on `image` into `target`: (`x`, `y`) the ground under its middle and `size` its height, pixels; `lit` what `lightOf` gave. `shadow` is false where the floor it stands on is out of the frame. */
    draw({ image, ground, target, lit, name, x, y, size, facing = 1, turn = 0, shadow = true }) {
      const { cell, head, feet, middle, tone } = THINGS[name];
      const { colour, ways } = texturesOf(name);
      gpu.pass({
        program: lay,
        inputs: { uImage: image, uGround: ground, uColour: colour, uWays: ways, uLight: lit.light, uFine: lit.detail },
        uniforms: { uAnchor: [x, y, size], uTurn: turn, uShadow: shadow ? SHADOW : 0, uFacing: facing, uCell: cell, uFit: [head, feet, middle], uTone: tone, uGloss: GLOSS[name] ?? 0 },
        target,
      });
    },
    /** Its shader drawn once on a few pixels nobody sees, for each kind of picture it reads and draws into, as the people's is. */
    warmUp(input, output, lit) {
      const blank = gpu.acquire(2, 2, 'rgba8');
      gpu.upload(blank, 2, 2, new Uint8Array(16));
      const middle = gpu.acquire(2, 2, 'rgba16f');
      const end = gpu.acquire(2, 2, output.format);
      const uniforms = { uAnchor: [1, 1, 2], uFacing: 1, uCell: [2, 2], uFit: [0, 1, 0.5] };
      for (const [from, target] of [[input, end], [input, middle], [middle, end]]) {
        gpu.pass({ program: lay, inputs: { uImage: from, uGround: input, uColour: blank, uWays: blank, uLight: lit.light, uFine: lit.detail }, uniforms, target });
      }
      for (const t of [blank, middle, end]) gpu.release(t);
    },
  };
}
