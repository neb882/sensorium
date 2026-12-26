// Symmetrical texture repetition, as sensorium/effects/symmetrical_texture_repetition.py does it: rough textures in the
// picture are mirrored into rosettes, one round each centre of a loose grid of cells, in linear light.
//
// The frame is cut into cells round the centres of a triangular grid, each centre moved off the grid by chance (the
// cells' arithmetic is lib/cells-glsl.js, from the lattice of lib/lattice-glsl.js). Inside a cell that is on, the
// picture is read again at a point whose angle round the cell's centre is folded into the first half of a wedge of
// `2 * pi / folds` (the nearest whole number of folds), with the mirrored edge (lib/warp-glsl.js). A cell's weight is 0
// on the line between two cells. It is multiplied by a gate that is 0 on plain parts of the picture, 1 on rough ones
// (`texture` says how far the effect keeps to them), and by a weight that grows from the middle of the frame toward its
// edges (`outward`, the place weight of lib/place-glsl.js, turned over). `solidity` times the result is the share of the
// mirrored picture in the pixel. Where that share is 0 the pixel is the input's own texel.
//
// `alike` above 0 (FX-106) lets the share fall where the light round the pixel and the light round the point it reads differ. That
// light is the mean of the gate's `g` over a box an eighth of a cell to either side, in two passes that run only then.
//
// The gate is four passes into 32-bit float textures (the Python's `texture_gate`): the relative luminance in linear
// light, `g = log(L + 0.02)`, is boxed across by `kf` pixels each side (g is worked out inside the pass, from the
// input), then down, and `abs(g - boxed g)` is boxed across and down by `kc`, with the picture's edge repeated (each
// read's coordinate is held inside the picture, as `texelFetch` outside it is undefined). The gate is the smoothstep of
// `(T - 0.03) / 0.07` and is written by the last pass.
//
// The effect draws a seed (the Python's `self.seed`, one whole number from the renderer's stream when it is made).
// The page takes it from `create`'s `seed`. Nothing here depends on time.
//
// In the page the cells stick to the scene (FX-55): the cell and its centre are found at the scene's point, the screen pixel
// taken back through the inverse of `info.moved`'s map (the scene's move, turn and zoom about the frame's middle since the
// run's first frame, lib/follow.js; FX-75), and the folded read is put back on the screen by the map. A cell is so larger on
// the screen as the scene zooms in, and turns with it. Where the turn is exactly 0 and the zoom exactly 1 the arithmetic is
// FX-55's: the pixel less the shift, and the read plus it. The gate, `outward`'s weight and the mirroring at the frame's edges stay on the
// screen. Where the scene has not moved (a run's first frame, a still picture) it draws what the Python draws. The module
// also says `dims`: the session mixes its change back toward its input on a fast move (lib/render.js). Guessed, from a second
// model's readings of works in which the camera moves (reply 051). The Python draws the cells on the screen and does not dim
// them.
// The name, range and default of each parameter are in web/effects.json, not here.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { LATTICE_GLSL } from '../lib/lattice-glsl.js';
import { CELLS_GLSL } from '../lib/cells-glsl.js';
import { PLACE_GLSL } from '../lib/place-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { roundHalfEven } from './visual-noise.js';
import { mapUniforms } from './drifting.js';

// FINE and COARSE in the Python: the texture measure's two box sizes as parts of the height.
const FINE = 0.004;
const COARSE = 0.03;
// GATE_LOW and GATE_WIDTH in the Python: where the gate opens and how wide it opens.
const GATE_LOW = 0.03;
const GATE_WIDTH = 0.07;
// LUMINANCE_FLOOR in the Python: added to the luminance before its logarithm, so that black is not at minus infinity.
const LUMINANCE_FLOOR = 0.02;
// ROUND and UNLIKE in the Python: the box of `alike` as a part of a cell, and the factor at which 1 leaves nothing.
const ROUND = 0.125;
const UNLIKE = 2;

/** `max(1, round(part * height))`, Python's round: the half width of a box. */
const boxHalfWidth = (part, height) => Math.max(1, roundHalfEven(part * height));
/** `kf` and `kc` of the Python's `texture_gate`. */
export const fineBox = (height) => boxHalfWidth(FINE, height);
export const coarseBox = (height) => boxHalfWidth(COARSE, height);

/** `info.moved`'s shift as a pair of pixels, x to the right and y down: (0, 0) where it is not given (FX-55). Named
 *  `shiftOf` since FX-75, so as not to share a name with lib/follow.js's `movedOf`. */
export const shiftOf = (info) => [info?.moved?.x ?? 0, info?.moved?.y ?? 0];

/** The nearest whole number of folds, a half rounding up (fold_count in the Python). */
export const foldCount = (folds) => Math.floor(folds + 0.5);

const LUMINANCE_GLSL = `
${COLOUR_GLSL}
// g in the Python: the log of the relative luminance in linear light, plus the floor.
float logLuminance(sampler2D picture, ivec2 at) {
  return log(dot(srgbToLinear(texelFetch(picture, at, 0).rgb), LUMINANCE) + ${LUMINANCE_FLOOR});
}
`;

// The first half of the fine box: the mean of g over 2 * uK + 1 reads along the row, each coordinate held inside the picture.
const ACROSS_FRAGMENT = `
uniform sampler2D uImage;
uniform int uK;
out vec4 outColour;
${LUMINANCE_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  int last = textureSize(uImage, 0).x - 1;
  float total = 0.0;
  for (int d = -uK; d <= uK; d++) total += logLuminance(uImage, ivec2(clamp(here.x + d, 0, last), here.y));
  outColour = vec4(total / float(2 * uK + 1), 0.0, 0.0, 1.0);
}`;

// The second half of the fine box, and `abs(g - box(g, kf))`.
const DOWN_FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uAcross;
uniform int uK;
out vec4 outColour;
${LUMINANCE_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  int last = textureSize(uAcross, 0).y - 1;
  float total = 0.0;
  for (int d = -uK; d <= uK; d++) total += texelFetch(uAcross, ivec2(here.x, clamp(here.y + d, 0, last)), 0).r;
  outColour = vec4(abs(logLuminance(uImage, here) - total / float(2 * uK + 1)), 0.0, 0.0, 1.0);
}`;

// The coarse box, across (uFinish false) and down (uFinish true, which also turns T into the gate).
const BOX_FRAGMENT = `
uniform sampler2D uSource;
uniform ivec2 uDirection;
uniform int uK;
uniform bool uFinish;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(uSource, 0) - 1;
  float total = 0.0;
  for (int d = -uK; d <= uK; d++) total += texelFetch(uSource, clamp(here + d * uDirection, ivec2(0), last), 0).r;
  float mean = total / float(2 * uK + 1);
  if (uFinish) {
    float q = clamp((mean - ${GATE_LOW}) / ${GATE_WIDTH}, 0.0, 1.0);
    mean = q * q * (3.0 - 2.0 * q);
  }
  outColour = vec4(mean, 0.0, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform sampler2D uGate;   // the gate in its red channel; read only where uTexture is above 0
uniform ivec2 uSize;
uniform int uSeed;
uniform int uFolds;
uniform float uScale;      // cell * height: one cell distance in pixels
uniform float uScatter;
uniform float uShare;
uniform float uSpin;
uniform float uSolidity;
uniform float uTexture;
uniform float uOutward;
uniform float uAlike;
uniform sampler2D uAround; // the light round each pixel, in its red channel; read only where uAlike is above 0
uniform vec2 uMoved;       // the scene's move since the run's first frame, in pixels (FX-55)
uniform int uTurned;       // 1 where the scene has turned or zoomed since the run's first frame (FX-75)
uniform vec2 uMap;         // the total's map: its zoom times the cosine and sine of its turn
uniform vec2 uInverse;     // the same of the map's inverse: the cosine and sine over the zoom
uniform vec2 uCentre;      // the map's middle, (width / 2, height / 2)
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
${HASH_GLSL}
${LATTICE_GLSL}
${CELLS_GLSL}
${PLACE_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, here, 0).rgb;
  vec2 pixel = gl_FragCoord.xy - 0.5;
  vec2 middle = (vec2(uSize) - 1.0) / 2.0;
  // The scene's point at this pixel: the pixel less the shift, or (FX-75) taken back through the inverse of the map.
  vec2 point;
  if (uTurned == 0) {
    point = (pixel - uMoved - middle) / uScale;
  } else {
    vec2 d = pixel - uCentre - uMoved;
    vec2 scene = uCentre + vec2(uInverse.x * d.x + uInverse.y * d.y, -uInverse.y * d.x + uInverse.x * d.y);
    point = (scene - middle) / uScale;
  }
  Nearest cell = nearestCentre(point, uSeed, uScatter);
  float weight = cellWeight(cell.d1, cell.d2, cellOn(cell.name, uSeed, uShare));
  if (uTexture > 0.0) weight *= 1.0 - uTexture * (1.0 - texelFetch(uGate, here, 0).r);
  if (uOutward > 0.0) weight *= 1.0 - uOutward * placeWeight(pixel, vec2(uSize), 1.0);
  float share = uSolidity * weight;
  // Only pixels that take some of the mirrored picture read it. The rest keep their own value exactly.
  if (!(share > 0.0)) {
    outColour = vec4(own, 1.0);
    return;
  }
  vec2 folded = foldPoint(point - cell.centre, cellTurn(cell.name, uSeed, uSpin), uFolds);
  // The folded read put back on the screen: plus the shift, or (FX-75) through the map.
  vec2 read;
  if (uTurned == 0) {
    read = (cell.centre + folded) * uScale + middle + uMoved;
  } else {
    vec2 r = (cell.centre + folded) * uScale + middle - uCentre;
    read = uCentre + vec2(uMap.x * r.x - uMap.y * r.y, uMap.y * r.x + uMap.x * r.y) + uMoved;
  }
  if (uAlike > 0.0) {
    float apart = abs(texelFetch(uAround, here, 0).r - sampleMirrored(uAround, read).r);
    float q = min(uAlike * apart / ${Math.log(UNLIKE)}, 1.0);
    share *= 1.0 - q * q * (3.0 - 2.0 * q);
    if (!(share > 0.0)) {
      outColour = vec4(own, 1.0);
      return;
    }
  }
  vec3 reflected = sampleMirrored(uLinear, read);
  vec3 linear = texelFetch(uLinear, here, 0).rgb;
  outColour = vec4(clamp(linearToSrgb((1.0 - share) * linear + share * reflected), 0.0, 1.0), 1.0);
}`;

// The input's pixels, as they are: what the effect gives when `solidity` is 0.
const COPY_FRAGMENT = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'symmetrical-texture-repetition',
  // FX-55: the cells stick to the scene, and the change dims on a fast move (lib/render.js's Session).
  follows: true,
  dims: true,
  create(gpu, { seed }) {
    const copy = gpu.program('symmetry/copy', COPY_FRAGMENT);
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const across = gpu.program('symmetry/across', ACROSS_FRAGMENT);
    const down = gpu.program('symmetry/down', DOWN_FRAGMENT);
    const box = gpu.program('symmetry/box', BOX_FRAGMENT);
    const program = gpu.program('symmetry', FRAGMENT);

    /** The gate (texture_gate in the Python) as a texture of 32-bit floats, in its red channel. The caller releases it. */
    function gate(input, width, height) {
      const kf = fineBox(height);
      const kc = coarseBox(height);
      const first = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: across, inputs: { uImage: input }, uniforms: { uK: kf }, target: first });
      const second = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: down, inputs: { uImage: input, uAcross: first }, uniforms: { uK: kf }, target: second });
      gpu.release(first);
      const third = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: box, inputs: { uSource: second }, uniforms: { uK: kc, uDirection: [1, 0], uFinish: false }, target: third });
      gpu.release(second);
      const fourth = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: box, inputs: { uSource: third }, uniforms: { uK: kc, uDirection: [0, 1], uFinish: true }, target: fourth });
      gpu.release(third);
      return fourth;
    }

    /** The light round each pixel (light_round in the Python), in the red channel. The caller releases it. */
    function lightRound(input, width, height, scale) {
      const k = Math.max(1, roundHalfEven(ROUND * scale));
      const first = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: across, inputs: { uImage: input }, uniforms: { uK: k }, target: first });
      const second = gpu.acquire(width, height, 'rgba32f');
      gpu.pass({ program: box, inputs: { uSource: first }, uniforms: { uK: k, uDirection: [0, 1], uFinish: false }, target: second });
      gpu.release(first);
      return second;
    }

    return {
      gate,
      apply({ input, output, values, info, width, height }) {
        if (values.solidity === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        const gated = values.texture > 0 ? gate(input, width, height) : null;
        const alike = values.alike ?? 0;
        const around = alike > 0 ? lightRound(input, width, height, values.cell * height) : null;
        gpu.pass({
          program,
          inputs: { uImage: input, uLinear: linear, uGate: gated ?? linear, uAround: around ?? linear },
          uniforms: {
            uSize: [width, height],
            uSeed: seed,
            uFolds: foldCount(values.folds),
            uScale: values.cell * height,
            uScatter: values.scatter,
            uShare: values.share,
            uSpin: values.spin,
            uSolidity: values.solidity,
            uTexture: values.texture,
            uOutward: values.outward,
            uAlike: alike,
            uMoved: shiftOf(info),
            ...mapUniforms(info, width, height),
          },
          target: output,
        });
        gpu.release(linear);
        if (gated) gpu.release(gated);
        if (around) gpu.release(around);
      },
      dispose() {},
    };
  },
};
