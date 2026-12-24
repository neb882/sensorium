// Colour cells (FX-97), a page prototype: small irregular cells of every colour come over the scene and thicken until the scene
// is only its coarse light. It has no Effect Index entry. It is built to one stage of the longer Symmetric Vision replication,
// 49 to 54 seconds (docs/REFERENCES.md, "A second, longer Symmetric Vision DMT replication"), as the main session described it
// from frames. Nothing is copied from it. Every figure is guessed; nobody has rated it.
//
// The cut. A loose triangular lattice of middles, each scattered by nearly a whole step (`site`), each with a reach of its own:
// one in six reaches far, a third halfway, the rest hardly at all. A place belongs to the middle whose distance less its reach
// is the least, so that a far-reaching one swallows its neighbours and has curved sides, and small ones fill the gaps between.
// A lattice step is STEP of the height. The median cell is 0.010 of it across, and nine in ten are from 0.0035 to 0.022.
//
// The colour. A cell is one colour: its light is the scene's, from a small blurred copy of `input` under its middle, and its
// hue the seed's. Hues go by families (`familyOf`), patches of some twenty cells, each family with a hue of its own from the
// whole circle; one cell in five is far from its family's. A hue at random for each cell averages to grey from a distance.
// The families' hues turn once in 6 seconds, later the farther along, which reads as a wave going through the scene. The luma
// of a cell does not turn with its hue (`coloured`). There is a faint thin rim, paler than the cell, on one
// side, the same in the cell at every size of frame, and no dark line.
//
// How they come. `ORDER` says when a place is taken: the busy places of `source` (its light changes much from one small pixel to
// the next) before the plain ones, in patches by a smooth noise fixed to the scene. A cell has its own moment near that, small
// ones first, and grows from its middle over GROWS of `cover`. All are whole at 0.85; above it only their light swells.
// Between them the scene is dimmed by at most 28 levels.
//
// They keep to the scene: the lattice, the families and the noise are places of the scene, found through the inverse of
// `info.moved`'s map (lib/follow.js). Zoomed, they grow with it, and at each factor of LEVELS a finer or coarser cut grows out of
// its own middles over the one before, patch by patch, by the zoom alone. Both are drawn meanwhile.
// Nothing is kept from one frame to the next.
//
// Not built: cells that lie flatter toward the horizon. Nothing cheap here tells the lie of the ground, and a guess by the row of
// the screen would make the cells swim when the camera tilts.
//
// Flashing: a cell's light changes only with the scene's, so it sets no `flicker`.
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { movedOf } from '../lib/follow.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 97;
/** A step of the lattice of middles at `size` 1, a part of the height. */
export const STEP = 0.0108;
/** The zoom from one cut to the next. */
export const LEVELS = 1.6;
/** Rows of the small copy that light and busyness are read from. */
const ROWS = 240;
/** The blur of the light and of the busyness, parts of the height. The second is wide so that a camera's grain, which it averages
 *  away, does not make cells come and go. */
const SOFT = 0.01, WIDE = 0.075;
/** How far the small copy is softened before its steps are measured, in its own pixels. */
const CALM = 1.3;
/** The longest step of light that is taken for grain, on the small copy and on the one of half its size. */
const GRAIN = [0.014, 0.006];
/** The part of `cover` a cell grows over, and that at which every cell is whole. */
const GROWS = 0.1, FULL = 0.85;

// The small copy: the mean luma of `input` (r) and of `source` (g).
const MEASURE = `
uniform sampler2D uImage, uSource;
uniform float uScale;
out vec4 outColour;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
void main() {
  ivec2 size = textureSize(uImage, 0), here = ivec2(gl_FragCoord.xy);
  ivec2 first = ivec2(floor(vec2(here) * uScale)), last = max(first + 1, ivec2(floor(vec2(here + 1) * uScale)));
  vec2 sum = vec2(0.0);
  float count = 0.0;
  for (int y = first.y; y < last.y; y++) for (int x = first.x; x < last.x; x++) {
    ivec2 p = min(ivec2(x, y), size - 1);
    sum += vec2(dot(texelFetch(uImage, p, 0).rgb, LUMA), dot(texelFetch(uSource, p, 0).rgb, LUMA));
    count += 1.0;
  }
  sum /= count;
  outColour = vec4(sum, 0.0, 1.0);
}`;

// How much the light of `source` changes over two of the pixels it is given, as a step of its log (g), with what `uFiner` found
// added. The light goes through (r). It is measured twice, on the small copy and on one of half that, each softened first by CALM,
// so that a camera's grain is averaged away before the step is taken. Fine detail counts where it stands above strong grain; in
// the dark, where little does, the coarser steps are left, which hold hardly any grain.
const BUSY = `
uniform sampler2D uImage, uFiner;
uniform float uGrain;
uniform bool uSecond;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uImage, 0) - 1;
  #define LOG(x, y) log(texelFetch(uImage, min(here + ivec2(x, y), last), 0).g + 0.06)
  vec2 own = texelFetch(uImage, here, 0).rg;
  // The grain that is left is a step of up to uGrain of light, which in the dark is a longer step of the log.
  float change = max(0.0, length(vec2(LOG(2, 0), LOG(0, 2)) - LOG(0, 0)) - max(0.02, uGrain / (own.g + 0.06)));
  if (uSecond) change += texture(uFiner, gl_FragCoord.xy / vec2(textureSize(uImage, 0))).g;
  outColour = vec4(own.r, change, 0.0, 1.0);
}`;

// A Gaussian blur along one axis, its taps read two at a time, over what lies inside the frame alone. (That of lib/textured.js
// repeats the edge, which counts the grain of one row many times over: cells came and went along the frame's top.)
const BLUR = `
uniform sampler2D uImage;
uniform ivec2 uStep;
uniform float uSigma;
out vec4 outColour;
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  int here = uStep.x > 0 ? int(gl_FragCoord.x) : int(gl_FragCoord.y), count = uStep.x > 0 ? int(size.x) : int(size.y);
  int reach = int(ceil(2.5 * uSigma));
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -reach; i <= reach; i += 2) {
    float a = here + i < 0 || here + i >= count ? 0.0 : exp(-0.5 * float(i * i) / (uSigma * uSigma));
    float b = i == reach || here + i + 1 < 0 || here + i + 1 >= count ? 0.0 : exp(-0.5 * float((i + 1) * (i + 1)) / (uSigma * uSigma));
    float w = a + b;
    if (w == 0.0) continue;
    sum += w * texture(uImage, (gl_FragCoord.xy + (float(i) + b / w) * vec2(uStep)) / size);
    total += w;
  }
  outColour = sum / total;
}`;

// The same picture at another size, read between texels.
const RESIZED = `
uniform sampler2D uImage;
uniform vec2 uSize;
out vec4 outColour;
void main() { outColour = texture(uImage, gl_FragCoord.xy / uSize); }`;

// The place of the scene a pixel shows, in heights from the frame's middle at the run's first frame. The same in both shaders.
const SCENE = `
// Added to a place's two whole numbers before they are hashed, so that none is below 0: the hash gives (-i, -j) the number of
// (i, j) where both are odd, and 15 in 100 of the cells had a twin across the middle of the scene.
const int FAR = 1048576;
uniform vec2 uMoved, uInverse, uMiddle;
uniform float uHigh;
vec2 sceneOf(vec2 p) {
  vec2 q = p - uMiddle - uMoved;
  return vec2(uInverse.x * q.x + uInverse.y * q.y, uInverse.x * q.y - uInverse.y * q.x) / uHigh;
}
vec2 screenOf(vec2 s) {
  vec2 q = s * uHigh / dot(uInverse, uInverse);
  return uMiddle + uMoved + vec2(uInverse.x * q.x - uInverse.y * q.y, uInverse.x * q.y + uInverse.y * q.x);
}`;

// When a place is taken (g, 0 first to 1 last), its coarse light (r), and the noise of the patches alone (b).
const ORDER = `
uniform sampler2D uLight, uBusy;
uniform int uSeed, uCut;
uniform float uStep, uNext;
out vec4 outColour;
${HASH_GLSL}
${SCENE}
float smoothNoise(vec2 p, int n, int k) {
  vec2 whole = floor(p), f = p - whole;
  ivec2 i = ivec2(whole);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define AT(ox, oy) (float(grainHash(FAR + i.x + ox, FAR + i.y + oy, n, uSeed, k)) / 4294967296.0)
  return mix(mix(AT(0, 0), AT(1, 0), f.x), mix(AT(0, 1), AT(1, 1), f.x), f.y);
}
// Patches some eight cells across with smaller ones on them, spread out to fill 0 to 1.
float patches(vec2 scene, int cut, float cell) {
  vec2 p = scene / cell;
  float n = 0.65 * smoothNoise(p / 9.0, cut, ${K} + 10) + 0.35 * smoothNoise(p / 3.7 + 17.3, cut, ${K} + 11);
  return smoothstep(0.18, 0.82, n);
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec2 scene = sceneOf(gl_FragCoord.xy);
  float noise = patches(scene, uCut, uStep);
  if (uNext > 0.0) noise = mix(noise, patches(scene, uCut + 1, uStep / ${LEVELS.toFixed(3)}), uNext);
  float change = texture(uBusy, gl_FragCoord.xy / vec2(textureSize(uLight, 0))).g, busy = change / (change + 0.06);
  outColour = vec4(texelFetch(uLight, here, 0).r, clamp(1.0 - 1.15 * busy, 0.0, 1.0) * 0.68 + 0.32 * noise, noise, 1.0);
}`;

const DRAW = `
uniform sampler2D uImage, uOrder;
uniform int uSeed, uCut;
uniform float uStep, uNext, uCover, uLive, uSeconds, uTurn, uPixel;
out vec4 outColour;
${HASH_GLSL}
${SCENE}
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
const float ROW = 0.8660254;
const float TAU = 6.2831853;
const float ROUND = 7.0;      // how sharp the corners of a cell are
const float CLEAR = 0.55;    // how strong a rim is
const float SCATTER = 0.95;  // how far a middle strays from the lattice, in steps

vec4 orderAt(vec2 screen) { return texture(uOrder, screen / (2.0 * uMiddle)); }

// A saturated colour of this hue (in turns), made darker or paler until its luma is the one asked for.
vec3 coloured(float hue, float luma) {
  luma = min(luma, 0.95);   // so that the palest keep some hue
  vec3 pure = clamp(abs(fract(hue + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  float own = dot(pure, LUMA);
  return luma < own ? pure * luma / own : mix(pure, vec3(1.0), (luma - own) / (1.0 - own));
}

struct Site { vec2 at; float reach; vec2 half_; uint hash; };

// The middle named (i, j): where it is and how far it reaches, in lattice steps. Its 32 bits: 10 and 10 for its place, 6 for its
// kind, 6 for its clock.
Site site(ivec2 name, int cut) {
  Site s;
  s.hash = grainHash(FAR + name.x, FAR + name.y, cut, uSeed, ${K});
  vec2 scatter = vec2(float(s.hash & 1023u), float((s.hash >> 10u) & 1023u)) / 1023.0 - 0.5;
  s.at = vec2(float(name.x) + 0.5 * float(name.y & 1), float(name.y) * ROW) + SCATTER * scatter;
  uint kind = (s.hash >> 20u) & 63u;
  s.reach = kind < 10u ? 0.95 : kind < 32u ? 0.42 : 0.05;
  s.half_ = vec2(0.0);
  if (uLive > 0.0) {
    float clock = float(s.hash >> 26u) / 64.0;
    s.reach += uLive * 0.1 * (s.reach + 0.3) * sin(TAU * (uSeconds / (2.0 + 3.0 * fract(clock * 7.3)) + clock));
    // One in nine of the larger cells parts into two and closes again.
    if (kind < 32u && (kind * 7u + (s.hash >> 26u)) % 9u == 0u) {
      float open = smoothstep(-0.2, 1.0, sin(TAU * (uSeconds / (9.0 + 4.0 * clock) + clock)));
      float way = TAU * fract(clock * 11.7);
      s.half_ = uLive * open * 0.55 * (s.reach + 0.3) * vec2(cos(way), sin(way));
    }
  }
  return s;
}

// A family's hue: patches of some twenty cells, the nearest of scattered middles five steps apart.
float familyOf(vec2 at, int cut) {
  vec2 p = at / 5.0;
  ivec2 base = ivec2(floor(p));
  float best = 1e9, hue = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 name = base + ivec2(i, j);
    uint h = grainHash(FAR + name.x, FAR + name.y, cut, uSeed, ${K} + 1);
    vec2 middle = vec2(name) + vec2(float(h & 1023u), float((h >> 10u) & 1023u)) / 1023.0;
    float d = dot(p - middle, p - middle);
    if (d < best) { best = d; hue = float(h >> 20u) / 4096.0 - dot(middle, vec2(0.11, 0.05)); }
  }
  return hue + uTurn;
}

// One cut laid over \`under\`. \`there\` is how far this cut stands against the other while the two melt, 1 where it is alone.
vec3 laid(vec3 under, vec2 scene, int cut, float cell, float there, float pixel) {
  vec2 p = scene / cell;
  float unit = pixel / cell;               // a pixel, in lattice steps
  int row = int(floor(p.y / ROW + 0.5));
  Site own;
  float least = 1e9, d1 = 0.0, others = 0.0, ownPart = 0.0;
  vec2 toOwn = vec2(0.0);
  for (int j = row - 2; j <= row + 2; j++) {
    int column = int(floor(p.x - 0.5 * float(j & 1) + 0.5));
    for (int i = column - 2; i <= column + 2; i++) {
      Site s = site(ivec2(i, j), cut);
      vec2 way = p - s.at;
      if (dot(way, s.half_) < 0.0) s.half_ = -s.half_;
      way -= s.half_;
      float d = length(way), w = d - s.reach, part_ = exp(-ROUND * w);
      if (w < least) { others += ownPart; least = w; own = s; toOwn = way / max(d, 1e-4); d1 = d; ownPart = part_; }
      else others += part_;
    }
  }
  // How far in from the side: the step to the next, over how fast it changes, which is 1.4 on the whole. (Worked out from the way to
  // the second nearest it jumped where that changed, and drew a straight crease through the cell.) The next is a soft least of all
  // the others, which rounds the corners: where three cells meet there is a gap, under 0.
  float side = (-log(max(others, 1e-12)) / ROUND - least) / 1.4;
  float a = float((own.hash * 2654435769u) >> 16u) / 65536.0, b = float((own.hash * 2246822519u) >> 16u) / 65536.0;
  vec4 at = orderAt(screenOf(own.at * cell));
  float small = 1.0 - min(own.reach, 1.0);
  float begins = 0.005 + ${(FULL - GROWS - 0.005).toFixed(4)} * clamp(at.g + 0.16 * (a - 0.5) - 0.07 * (small - 0.5), 0.0, 1.0);
  float grown = clamp((uCover - begins) / ${GROWS.toFixed(2)}, 0.0, 1.0) * clamp(3.0 * there - 1.5 * at.b - 0.5 * b, 0.0, 1.0);
  if (grown <= 0.0) return under;
  float inside = grown * (d1 + side) - d1;  // how far in from the side of the cell as grown so far

  float hue = familyOf(own.at, cut) + 0.07 * (a - 0.5);
  if (b < 0.2) hue += 0.3 + 2.0 * b;
  float swell = smoothstep(${FULL.toFixed(2)}, 1.0, uCover);
  float light = 0.2 + 0.68 * at.r + 0.05 * (fract(a * 13.0) - 0.5);
  light += swell * 0.18 * (0.95 - light);
  float out_ = clamp(1.0 - inside / max(d1 + inside, 1e-4), 0.0, 1.0);   // 0 at the middle, 1 at the side
  vec3 colour = coloured(hue + 0.05 * out_, light * mix(1.3, 0.86, smoothstep(0.0, 1.0, out_)));
  // The rim: a thin pale line, the cell's colour mixed with some of the opposite hue, which takes its saturation more than it
  // turns its hue. It is bright and wide toward one side and gone on the other, so that the rims do not close into a net. Each
  // cell has a side of its own: with one for all the scene looked embossed. It is as faint and as wide, in the cell, at every
  // size of frame.
  float lamp = TAU * fract(a * 29.0);
  float facing = 0.5 + 0.5 * dot(toOwn, vec2(cos(lamp), sin(lamp)));
  float soft = max(0.28, unit);
  float lit = CLEAR * smoothstep(0.35, 0.95, facing);
  float rim = lit * (1.0 - smoothstep(0.03, soft, inside));
  // The seam of a cell that parts: as clear as the halves are far.
  float apart = length(own.half_);
  if (apart > 0.0) rim = max(rim, 0.8 * CLEAR * smoothstep(0.1, 0.35, apart) * (1.0 - smoothstep(0.05, soft, dot(p - own.at, own.half_ / apart))));
  vec3 opposite = coloured(hue + 0.5, min(light * 1.2 + 0.1, 0.93));
  colour = mix(colour, opposite, 0.8 * rim);
  // Past its side a cell that is nearly whole fills the gap with light, so that no dark line stands round it: the rim's on the
  // lit side, its own on the other.
  float shown = clamp(inside / unit + 0.5, 0.0, 1.0);
  float glow = max(grown * grown * exp(min(inside, 0.0) / 0.12) * 0.8, smoothstep(0.8, 1.0, grown));
  under = mix(under, mix(coloured(hue + 0.08, light), opposite, 0.8 * lit), glow);
  return mix(under, colour, shown);
}

void main() {
  vec4 input_ = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0);
  vec2 scene = sceneOf(gl_FragCoord.xy);
  float pixel = length(uInverse) / uHigh;
  // The scene between the cells, dimmer where they thicken, by 28 levels at most.
  float begins = ${(FULL - GROWS).toFixed(2)} * orderAt(gl_FragCoord.xy).g;
  float dim = smoothstep(-0.15, 0.12, uCover - begins) * smoothstep(0.0, 0.1, uCover);
  vec3 colour = input_.rgb * (1.0 - dim * min(0.35, 0.108 / max(max(input_.r, input_.g), max(input_.b, 1e-3))));
  if (uNext < 1.0) colour = laid(colour, scene, uCut, uStep, 1.0 - smoothstep(0.65, 1.0, uNext), pixel);
  if (uNext > 0.0) colour = laid(colour, scene, uCut + 1, uStep / ${LEVELS.toFixed(3)}, min(1.0, uNext / 0.65), pixel);
  outColour = vec4(colour, 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;

const part = (x) => x - Math.floor(x);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Which cut a zoom shows and how far the next finer one has come over it: { cut, next }. At a zoom of 1 it is cut 0 alone. */
export function cutOf(zoom) {
  const level = Math.log(zoom) / Math.log(LEVELS), cut = Math.floor(level);
  return { cut, next: smooth(0.3, 0.7, level - cut) };
}

export default {
  name: 'colour-cells',
  prototype: true,
  title: 'Colour cells',
  flicker: false,
  built_to: 'The longer Symmetric Vision DMT replication, 49 to 54 seconds (docs/REFERENCES.md, "A second, longer Symmetric Vision DMT replication"), as the main session described it from frames. Every figure is guessed.',
  follows: true,
  dims: false,
  summary: 'Small cells of every colour grow over the scene, the busy places first, until only its coarse light is left.',
  params: [
    { name: 'cover', low: 0, high: 1, default: 0, does: 'How much of the scene the cells take. They begin on what is busy and reach plain walls and the sky last. From 0.85 the whole frame is taken, and above it their light swells.', strength: true },
    { name: 'size', low: 0.5, high: 2, default: 1, does: 'How large the cells are. At 1 most are 0.0035 to 0.022 of the height across, and half are under 0.010.', strength: false },
    { name: 'live', low: 0, high: 1, default: 0, does: 'How far the cells swell and shrink, each in its own time, and how far a few of them part in two and close again.', strength: true },
    { name: 'speed', low: 0, high: 3, default: 1, does: 'How fast the cells live and the colours travel. At 1 the colours go round once in 6 seconds.', strength: false, steady: true },
  ],
  create(gpu, { seed }) {
    const programs = {
      copy: gpu.program('colour-cells/copy', COPY),
      measure: gpu.program('colour-cells/measure', MEASURE),
      busy: gpu.program('colour-cells/busy', BUSY),
      blur: gpu.program('colour-cells/blur', BLUR),
      resized: gpu.program('colour-cells/resized', RESIZED),
      order: gpu.program('colour-cells/order', ORDER),
      draw: gpu.program('colour-cells', DRAW),
    };
    return {
      apply({ input, source = input, output, values, info, width, height }) {
        if (!(values.cover > 0)) {
          gpu.pass({ program: programs.copy, inputs: { uImage: input }, target: output });
          return;
        }
        const seconds = (info?.seconds ?? 0) * values.speed, moved = movedOf(info);
        const scale = Math.max(1, height / ROWS), w = Math.ceil(width / scale), h = Math.ceil(height / scale), high = height / scale;
        const { cut, next } = cutOf(moved.zoom);
        const scene = (by) => ({
          uMoved: [moved.x / by, moved.y / by],
          uInverse: [Math.cos(moved.turn) / moved.zoom, Math.sin(moved.turn) / moved.zoom],
          uMiddle: [width / by / 2, height / by / 2],
          uHigh: height / by,
        });
        const cells = { uSeed: seed | 0, uCut: cut, uNext: next, uStep: (STEP * values.size) / LEVELS ** cut };
        const [small, spare, light, order] = [0, 1, 2, 3].map(() => gpu.acquire(w, h, 'rgba16f'));
        const half = [Math.ceil(w / 2), Math.ceil(h / 2)];
        const [halved, spared, busy] = [0, 1, 2].map(() => gpu.acquire(...half, 'rgba16f'));
        const blur = (from, spare, to, sigma) => {
          gpu.pass({ program: programs.blur, inputs: { uImage: from }, uniforms: { uStep: [1, 0], uSigma: sigma }, target: spare });
          gpu.pass({ program: programs.blur, inputs: { uImage: spare }, uniforms: { uStep: [0, 1], uSigma: sigma }, target: to });
        };
        gpu.pass({ program: programs.measure, inputs: { uImage: input, uSource: source }, uniforms: { uScale: scale }, target: small });
        // Softened: `light` at the small size and `spared` at half that. Their steps: `small`, then `halved` with both.
        blur(small, spare, light, CALM);
        gpu.pass({ program: programs.resized, inputs: { uImage: light }, uniforms: { uSize: half }, target: halved });
        gpu.pass({ program: programs.busy, inputs: { uImage: light, uFiner: light }, uniforms: { uGrain: GRAIN[0], uSecond: false }, target: small });
        blur(halved, spared, busy, CALM);
        gpu.pass({ program: programs.busy, inputs: { uImage: busy, uFiner: small }, uniforms: { uGrain: GRAIN[1], uSecond: true }, target: halved });
        blur(halved, spared, busy, Math.max(0.3, (WIDE * high) / 2));
        blur(small, spare, light, Math.max(0.3, SOFT * high));
        gpu.pass({ program: programs.order, inputs: { uLight: light, uBusy: busy }, uniforms: { ...cells, ...scene(scale) }, target: order });
        gpu.pass({
          program: programs.draw,
          inputs: { uImage: input, uOrder: order },
          uniforms: { ...cells, ...scene(1), uCover: values.cover, uLive: values.live, uSeconds: seconds, uTurn: part(seconds / 6) },
          target: output,
        });
        for (const t of [small, spare, light, order, halved, spared, busy]) gpu.release(t);
      },
      dispose() {},
    };
  },
};
