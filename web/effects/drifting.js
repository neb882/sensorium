// Drifting, the flowing kind, as sensorium/effects/drifting.py does it: small slow eddies carry the picture along and
// smear it into short strokes. The flow is the turn of the slope of a smooth random surface made on the lattice of
// sensorium/lattice.py (lib/hash-glsl.js and lib/lattice-glsl.js), in two sizes of eddy. A pixel is carried by
// `amount` of the picture's shorter side where the flow is strongest, and smeared along the flow into a stroke of `smear` of
// the shorter side; the eddies' `size` and the edge's `reach` are parts of it too (FX-108). In a picture no higher than wide
// that is its height. The flow fades inward from the frame's edges (`reach`); a pixel it does not reach keeps the input's own
// numbers. The picture is read in linear light and mirrored at the frame's edges (lib/warp-glsl.js).
// `breathe` turns every flow vector by `breathe` times 90 degrees and keeps its length: at 0 the picture swirls, at 1
// the flow is the surface's own slope and the picture swells and pinches in place. The script works the turn's
// cosine and sine out and hands them to the shader, and at 0 the shader leaves the flow as it is.
//
// A stroke is the mean of an odd number of reads. The number is `max(3, ceil(2 * longest) | 1)` with `longest` the
// longest stroke anywhere in the frame, so the page works the longest out first: a pass finds the largest stroke
// in each block of 16 by 16 pixels, passes of the same kind reduce those to one texel, and that one number is read
// back (`gpu.readFloats`; `reduceLargest` below does the reducing). The card works in 32-bit floats and the Python in
// 64-bit, so where `2 * longest` lies within 0.001 of a whole number n the page's count may differ from the Python's.
// Every count is odd (`| 1`). Near an even n the ceiling is n or n + 1 and both give n + 1, so the counts are equal;
// near an odd n the ceiling is n or n + 1 and they give n or n + 2, so the counts may differ by two. Nowhere else may
// they differ.
// The name, range and default of `amount`, `smear`, `size`, `speed`, `reach` and `breathe` are in web/effects.json,
// not here.
//
// In the page the eddies stick to the scene (FX-55): the flow is read at the scene's point, the screen pixel taken back
// through the inverse of `info.moved`'s map (the scene's move, turn and zoom about the frame's middle since the run's first
// frame, lib/follow.js; FX-75), in the pass that draws and in the pass that finds the longest stroke, so that the count of
// reads is worked out on the field that is drawn. The flow vector read there is turned by the map's turn and scaled by its
// zoom (FX-75), for the carry and the stroke alike, so that an eddy on a wall turns and grows with the wall. Where the turn
// is exactly 0 and the zoom exactly 1 the arithmetic is FX-55's, the pixel less the shift. The edge weight (`reach`), the
// carry and the reads stay on the screen. Where the scene has not moved (a run's first frame, a still picture) it draws
// what the Python draws. The module also says `dims` and `carries`: on a fast move the session lowers `amount` and `smear`
// (lib/render.js), so that the picture is carried less far. Guessed, from a second model's readings of works in which the camera
// moves (reply 051). Until DR-28 the drifted picture was mixed with its input there, and a thin line stood twice. The Python
// draws the eddies on the screen and does not dim them.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { LATTICE_GLSL } from '../lib/lattice-glsl.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';

// OCTAVES in drifting.py: the two sizes of eddy, (their cell as a part of the larger's, their weight).
const OCTAVES = [[1.0, 1.0], [0.45, 0.5]];
// Each size of eddy is read from its own part of the lattice: 17 lattice steps along u and 31 along v for each
// octave after the first (`17.0 * j` and `31.0 * j` in `raw_flow`).
const OFFSET_U = 17.0;
const OFFSET_V = 31.0;
// FLOW_SCALE in drifting.py: the raw flow's length at its 99th percentile.
export const FLOW_SCALE = 1.58;

/** A number as a shader float literal, as written: JavaScript's own text for it, with a point added to a whole number. */
export const glslFloat = (value) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

/** The block of pixels one texel of the first reduction covers, along each side. */
const BLOCK = 16;

// The flow, the edge weight and the stroke, shared by the pass that finds the longest stroke and the pass that
// draws. Everything about an octave comes in as uniforms, worked out in 64-bit floats by the script: its cell, its
// step of time (a whole step, and the smooth mix of the next set into this one) and the factor that keeps the
// length while two sets are mixed.
export const FLOW_GLSL = `
uniform ivec2 uSize;
uniform int uSeed;
uniform float uSide;         // the picture's shorter side, in pixels
uniform float uAmountPx;
uniform float uSmearPx;
uniform float uReachRange;   // min(reach, 0.5)
uniform float uReachExtra;   // the share (reach - 0.5) / 0.5 of what is missing from 1 that is added, from reach 0.5 up
uniform float uCell0, uCell1;
uniform float uGain0, uGain1;
uniform int uStep0, uStep1;
uniform float uMix0, uMix1;
uniform float uKeep0, uKeep1;
uniform vec2 uOffset1;
uniform vec2 uTurn;          // the cosine and sine of breathe times 90 degrees
uniform vec2 uMoved;         // the scene's move since the run's first frame, in pixels (FX-55)
uniform int uTurned;         // 1 where the scene has turned or zoomed since the run's first frame (FX-75)
uniform vec2 uMap;           // the total's map: its zoom times the cosine and sine of its turn
uniform vec2 uInverse;       // the same of the map's inverse: the cosine and sine over the zoom
uniform vec2 uCentre;        // the map's middle, (width / 2, height / 2)

const float FLOW_SCALE = ${glslFloat(FLOW_SCALE)};

// edge_weight in the Python: 1 at the frame's edge, falling to 0 at the reach in from the nearest edge.
float edgeWeight(vec2 point) {
  vec2 last = vec2(uSize - 1);
  float d = min(min(point.x, last.x - point.x), min(point.y, last.y - point.y)) / uSide;
  float s = clamp(1.0 - d / uReachRange, 0.0, 1.0);
  float weight = s * s * (3.0 - 2.0 * s);
  return weight + (1.0 - weight) * uReachExtra;
}

// One size of eddy: (dv, -du) of the slope, from the one set of eddies or from a mix of two (raw_flow).
vec2 octaveFlow(vec2 point, float cell, vec2 offset, int step, float mixing, float keep, int k) {
  vec2 at = point / cell + offset;
  vec2 slope = latticeSlope(at, step, uSeed, k);
  if (mixing > 0.0) {
    vec2 next = latticeSlope(at, step + 1, uSeed, k);
    slope = keep * ((1.0 - mixing) * slope + mixing * next);
  }
  return vec2(slope.y, -slope.x);
}

// flow in the Python: a pair of numbers of about 1 at their largest, turned by breathe times 90 degrees.
vec2 flowAt(vec2 point) {
  vec2 raw = uGain0 * octaveFlow(point, uCell0, vec2(0.0), uStep0, uMix0, uKeep0, 0)
           + uGain1 * octaveFlow(point, uCell1, uOffset1, uStep1, uMix1, uKeep1, 1);
  vec2 flow = raw / FLOW_SCALE;
  if (uTurn.y == 0.0) return flow;   // breathe 0: the swirl, as it was
  return vec2(uTurn.x * flow.x - uTurn.y * flow.y, uTurn.y * flow.x + uTurn.x * flow.y);
}

// The flow at a screen pixel: read at the scene's point there (FX-55). Where the scene has turned or zoomed (FX-75) the
// point is the pixel taken back through the inverse of the total's map, and the flow is turned and scaled by the map, so
// that an eddy on a wall turns and grows with the wall. Where it has not, the arithmetic is FX-55's as it was.
vec2 sceneFlow(vec2 point) {
  if (uTurned == 0) return flowAt(point - uMoved);
  vec2 d = point - uCentre - uMoved;
  vec2 scene = uCentre + vec2(uInverse.x * d.x + uInverse.y * d.y, -uInverse.y * d.x + uInverse.x * d.y);
  vec2 f = flowAt(scene);
  return vec2(uMap.x * f.x - uMap.y * f.y, uMap.y * f.x + uMap.x * f.y);
}
`;

// The largest stroke in each BLOCK by BLOCK pixels, and so in the texel that covers them.
const LONGEST_FRAGMENT = `
out vec4 outColour;
${HASH_GLSL}
${LATTICE_GLSL}
${FLOW_GLSL}
void main() {
  ivec2 first = ivec2(gl_FragCoord.xy) * ${BLOCK};
  float longest = 0.0;
  for (int j = 0; j < ${BLOCK}; j++) {
    for (int i = 0; i < ${BLOCK}; i++) {
      ivec2 here = first + ivec2(i, j);
      if (here.x >= uSize.x || here.y >= uSize.y) continue;
      vec2 point = vec2(here);
      float weight = edgeWeight(point);
      if (weight > 0.0) longest = max(longest, length(uSmearPx * weight * sceneFlow(point)));
    }
  }
  outColour = vec4(longest, 0.0, 0.0, 1.0);
}`;

// The largest of the red numbers in each BLOCK by BLOCK texels.
const REDUCE_FRAGMENT = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 first = ivec2(gl_FragCoord.xy) * ${BLOCK};
  float largest = 0.0;
  for (int j = 0; j < ${BLOCK}; j++) {
    for (int i = 0; i < ${BLOCK}; i++) {
      ivec2 here = first + ivec2(i, j);
      if (here.x < size.x && here.y < size.y) largest = max(largest, texelFetch(uImage, here, 0).r);
    }
  }
  outColour = vec4(largest, 0.0, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
uniform int uReads;   // 0 for a carry without strokes
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
${HASH_GLSL}
${LATTICE_GLSL}
${FLOW_GLSL}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 own = texelFetch(uImage, here, 0).rgb;
  vec2 point = vec2(here);
  float weight = edgeWeight(point);
  // Only pixels the flow reaches are read. The rest keep their own value exactly.
  if (weight <= 0.0) {
    outColour = vec4(own, 1.0);
    return;
  }
  vec2 flow = sceneFlow(point);
  vec2 carry = uAmountPx * weight * flow;
  vec2 stroke = uSmearPx * weight * flow;
  vec3 mixed;
  if (uReads == 0) {
    mixed = sampleMirrored(uLinear, point - carry);
  } else {
    // The mean of an odd number of reads spread evenly from one end of the stroke to the other, through the point
    // the pixel is carried from.
    mixed = vec3(0.0);
    for (int r = 0; r < uReads; r++) {
      float along = 2.0 * float(r) / float(uReads - 1) - 1.0;
      mixed += sampleMirrored(uLinear, point - carry + along * stroke);
    }
    mixed /= float(uReads);
  }
  outColour = vec4(clamp(linearToSrgb(mixed), 0.0, 1.0), 1.0);
}`;

const COPY_FRAGMENT = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

/**
 * What the last stroke count was, for the tests and the measurements: the longest stroke the card found in the
 * last frame drawn with a smear, in pixels, and the number of reads it made of each pixel.
 */
export const lastStroke = { longest: 0, reads: 0 };

/** The number of reads of a stroke, as the Python works it out from the longest stroke in pixels. */
export function readsFor(longest) {
  return Math.max(3, Math.ceil(2.0 * longest) | 1);
}

/** One size of eddy's uniforms at a time: the step (a whole number), its mix in and the factor that keeps the length. */
export function stepOf(seconds, speed, rel) {
  const step = (seconds * speed) / rel;
  const n = Math.floor(step);
  const f = step - n;
  const mix = f * f * (3.0 - 2.0 * f);
  const keep = mix > 0.0 ? 1.0 / Math.sqrt((1.0 - mix) ** 2 + mix ** 2) : 1.0;
  return { n: n | 0, mix, keep }; // the Python cuts the step to 32 bits (`& 0xFFFFFFFF`); so does this
}

/** `turn` in the Python: the cosine and sine of `breathe` times 90 degrees, exactly [1, 0] at 0 and [0, 1] at 1. */
export function turnOf(breathe) {
  if (breathe === 1) return [0.0, 1.0];
  const angle = breathe * (Math.PI / 2.0);
  return [Math.cos(angle), Math.sin(angle)];
}

/**
 * The largest of the red numbers of a 32-bit float texture, of any size, read back as one number. Each pass takes the
 * largest of every BLOCK by BLOCK texels (the last block of a row or a column may be partial) into a texture that is
 * that much smaller, until one texel is left. There is always at least one pass, so a texture of one texel is also
 * read from a texture that has been drawn into. `source` is not released; the textures made on the way are.
 */
export function reduceLargest(gpu, source) {
  const reduce = gpu.program('drifting/reduce', REDUCE_FRAGMENT);
  let current = source;
  let size = [source.width, source.height];
  do {
    size = [Math.ceil(size[0] / BLOCK), Math.ceil(size[1] / BLOCK)];
    const next = gpu.acquire(size[0], size[1], 'rgba32f');
    gpu.pass({ program: reduce, inputs: { uImage: current }, target: next });
    if (current !== source) gpu.release(current);
    current = next;
  } while (size[0] > 1 || size[1] > 1);
  const largest = gpu.readFloats(current)[0];
  gpu.release(current);
  return largest;
}

/**
 * The uniforms of the total's map (FX-75): `uTurned` 0 where `info.moved`'s turn is exactly 0 and its zoom exactly 1 (or it
 * has none), so that the shader keeps FX-55's arithmetic; else `uMap` [a, b], a = zoom cos(turn) and b = zoom sin(turn)
 * (the map [a -b; b a] about `uCentre`, the turn clockwise on the screen), and `uInverse` [cos(turn) / zoom, sin(turn) / zoom].
 */
export function mapUniforms(info, width, height) {
  const turn = info?.moved?.turn ?? 0;
  const zoom = info?.moved?.zoom ?? 1;
  const turned = turn !== 0 || zoom !== 1;
  return {
    uTurned: turned ? 1 : 0,
    uMap: turned ? [zoom * Math.cos(turn), zoom * Math.sin(turn)] : [1, 0],
    uInverse: turned ? [Math.cos(turn) / zoom, Math.sin(turn) / zoom] : [1, 0],
    uCentre: [width / 2, height / 2],
  };
}

export default {
  name: 'drifting',
  // FX-55: the eddies stick to the scene, and carry less far on a fast move (DR-28, lib/render.js's Session).
  follows: true,
  dims: true,
  carries: ['amount', 'smear'],
  create(gpu, { seed }) {
    const copy = gpu.program('drifting/copy', COPY_FRAGMENT);
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const longestProgram = gpu.program('drifting/longest', LONGEST_FRAGMENT);
    const program = gpu.program('drifting', FRAGMENT);

    /** The longest stroke anywhere in the frame, in pixels, read back from the card as one number. */
    function longestStroke(uniforms, width, height) {
      const blocks = gpu.acquire(Math.ceil(width / BLOCK), Math.ceil(height / BLOCK), 'rgba32f');
      gpu.pass({ program: longestProgram, uniforms, target: blocks });
      const longest = reduceLargest(gpu, blocks);
      gpu.release(blocks);
      return longest;
    }

    return {
      apply({ input, output, values, info, width, height }) {
        if (values.amount === 0 && values.smear === 0) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const side = Math.min(height, width);
        const octaves = OCTAVES.map(([rel, gain]) => ({ cell: values.size * rel * side, gain, ...stepOf(info.seconds, values.speed, rel) }));
        const uniforms = {
          uSize: [width, height],
          uSeed: seed,
          uSide: side,
          uAmountPx: values.amount * side,
          uSmearPx: values.smear * side,
          uReachRange: Math.min(values.reach, 0.5),
          uReachExtra: values.reach > 0.5 ? (values.reach - 0.5) / 0.5 : 0.0,
          uOffset1: [OFFSET_U, OFFSET_V],
          uTurn: turnOf(values.breathe),
          uMoved: [info?.moved?.x ?? 0, info?.moved?.y ?? 0],
          ...mapUniforms(info, width, height),
        };
        octaves.forEach((o, j) => {
          uniforms[`uCell${j}`] = o.cell;
          uniforms[`uGain${j}`] = o.gain;
          uniforms[`uStep${j}`] = o.n;
          uniforms[`uMix${j}`] = o.mix;
          uniforms[`uKeep${j}`] = o.keep;
        });
        let reads = 0;
        if (values.smear !== 0) {
          lastStroke.longest = longestStroke(uniforms, width, height);
          reads = readsFor(lastStroke.longest);
          lastStroke.reads = reads;
        }
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({ program, inputs: { uImage: input, uLinear: linear }, uniforms: { ...uniforms, uReads: reads }, target: output });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
