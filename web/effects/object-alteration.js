// Object alteration (FX-62), a page prototype (HK-02): things in the room that have changed while the eyes were shut. After
// a blink a picture on the wall hangs crooked, a door frame leans, a thing has moved a little; while the eyes are open
// nothing moves. After the Effect Index's entry (https://effectindex.com/effects/object-alteration), described in our own
// words, and design 2B of reply 044 (docs/exchange/044-tune-and-design-the-five-drafts.reply.md, part D), with no slow
// creep while the eyes are open. Every figure here is guessed; nobody has rated it.
//
// When: only on a frame of a clip whose `info.shut` (lib/render.js, the profile's first active `blinks`, its `shutOf`) is at
// least SHUT and that is not a redraw, once a spell: the first such frame this effect sees with an `info.spell` it has not
// taken patches for. A profile whose blinks do not shut the view fully (`closed` under 0.999) changes nothing, and a blink
// whose fully shut stretch is shorter than a frame may be missed. The patches of a spell come from the first frame of it
// that the effect sees, so a seek can give other patches than a play from the start; a fresh clip has no warp until its
// first spell (its frame 0 can be in one: the first blink starts before 0).
//
// Which things: on that frame the module reads the scene's coarse light (`coarseLightOf` of apparitions.js, linear light)
// and scores every square of whole coarse cells whose side is between SMALLEST and LARGEST of the height (at least 3
// cells) and that lies wholly in the frame (`candidatesOf`): the spread of its cells' light plus the mean difference
// between each border cell and the cell outside it, over its mean light plus 0.05. Patches are chosen one at a time
// (`choose`): the hash picks among the candidates left that score within NEAR of the best left, and each choice removes
// every candidate whose zone (the disc of ZONE half-sides about its middle) would meet the chosen one's. Zones never meet,
// so the warps never overlap. Before new ones are chosen, each patch of the spell numbered one less stays with share `keep`
// (by the hash), with all its numbers, its zone removing candidates as a chosen one's does. The patches of a spell number
// at most `patches` (rounded), the kept ones among them: this is the builder's reading of the order (FX-62), which does not
// say whether the kept count toward `patches`.
//
// How a thing changes: each new patch takes from the hash a tilt about its middle of up to `tilt` degrees, a stretch of up
// to `stretch` along one axis (across or down) and a shift of up to `shift` of the height in a direction from the whole
// circle, each times `amount` at that frame and times a draw between one third and 1, each sign drawn. It is a warp of the
// scene's own pixels: the output at a point reads the input (the mirrored read of lib/warp-glsl.js, in linear light) at the
// point that the change, scaled by a weight of 1 within one half-side of the middle falling by a smooth step to 0 at ZONE
// half-sides, would have carried there. Nothing is added or darkened. Outside every zone the input's texel is returned.
//
// Between spells it holds still: every other frame draws the warps of the last spell as they were set, each middle carried
// by the session's one follow (`info.moved`, lib/follow.js, WB-52; handed on every frame, to `observe` as well), so a patch rides with the scene as a
// block. A redraw draws them and takes none. They are scaled by the smaller of 1 and `amount` now over `amount` at their
// spell, so a come-down takes them away and a come-up does not grow them between spells. A still picture is left as it is.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { WARP_GLSL, TO_LINEAR_FRAGMENT } from '../lib/warp-glsl.js';
import { movedOf } from '../lib/follow.js';
import { coarseLightOf } from './apparitions.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 62;
/** How shut the view must be for a change. */
export const SHUT = 0.999;
/** The sides of a candidate square, as parts of the height. */
export const SMALLEST = 0.08;
export const LARGEST = 0.22;
/** The fewest coarse cells on a side. */
export const FEWEST = 3;
/** A candidate is chosen among those that score at least this share of the best left. */
export const NEAR = 0.9;
/** A patch's zone: its radius in half-sides. */
export const ZONE = 1.6;
/** The most patches a spell has (the top of `patches`). */
export const MOST = 3;

/** A number from 0 up to 1 for field `f` of spell `s`. */
const hashOf = (seed, s, f) => grainHash(s, f, 0, seed, K) / 2 ** 32;

/**
 * The candidate squares of the coarse light `grid` ({ w, h, step, lum }, linear light, rows from the top) in a frame of
 * `width` by `height`: [{ x, y, h, score }], the middle and half-side in pixels, in order of side, then row, then column.
 */
export function candidatesOf(grid, width, height, largest = LARGEST, whole = 0, smallest = SMALLEST) {
  const { w, h, step, lum } = grid;
  const least = Math.max(FEWEST, Math.round((smallest * height) / step));
  const most = Math.round((largest * height) / step);
  const out = [];
  for (let side = least; side <= most; side++) {
    for (let cy = 0; cy + side <= h && (cy + side) * step <= height; cy++) {
      for (let cx = 0; cx + side <= w && (cx + side) * step <= width; cx++) {
        let sum = 0;
        let squares = 0;
        for (let y = cy; y < cy + side; y++) for (let x = cx; x < cx + side; x++) {
          const v = lum[y * w + x];
          sum += v;
          squares += v * v;
        }
        const n = side * side;
        const mean = sum / n;
        const spread = Math.sqrt(Math.max(squares / n - mean * mean, 0));
        // Each border cell against the cell outside it next to it, side by side (a corner cell counts once a side).
        let edge = 0;
        let pairs = 0;
        const sides = [[0, 0], [0, 0], [0, 0], [0, 0]]; // each side's sum and count (FX-65)
        const pair = (x, y, ox, oy, k) => {
          if (ox < 0 || oy < 0 || ox >= w || oy >= h) return;
          const d = Math.abs(lum[y * w + x] - lum[oy * w + ox]);
          edge += d;
          pairs += 1;
          sides[k][0] += d;
          sides[k][1] += 1;
        };
        for (let i = 0; i < side; i++) {
          pair(cx + i, cy, cx + i, cy - 1, 0);
          pair(cx + i, cy + side - 1, cx + i, cy + side, 1);
          pair(cx, cy + i, cx - 1, cy + i, 2);
          pair(cx + side - 1, cy + i, cx + side, cy + i, 3);
        }
        let score = (spread + (pairs ? edge / pairs : 0)) / (mean + 0.05);
        // FX-65: `whole` moves the score toward the side of least difference alone, so that a thing set apart on all four
        // sides (a frame on a wall, a door's panel) wins over a line that runs through the square (the foot of a wall), which
        // has a large spread and two sides of large difference but two of none. 0 is today's score.
        if (whole > 0) {
          const least = Math.min(...sides.map(([sum, n]) => (n ? sum / n : 0)));
          score = (1 - whole) * score + (whole * least) / (mean + 0.05);
        }
        out.push({ x: (cx + side / 2) * step - 0.5, y: (cy + side / 2) * step - 0.5, h: (side * step) / 2, score });
      }
    }
  }
  return out;
}

/** Whether the zones of two patches ({ x, y, h }) meet. */
export const meet = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < ZONE * (a.h + b.h);

/**
 * Up to `count` new patches' places ({ x, y, h }) from `candidates`, each chosen by the hash of `seed` and `spell` among
 * those left within NEAR of the best left, none whose zone meets that of a patch of `taken` or of one chosen before.
 */
export function choose(candidates, count, taken, seed, spell) {
  let left = candidates.filter((c) => !taken.some((t) => meet(c, t)));
  const chosen = [];
  for (let i = 0; i < count && left.length; i++) {
    const best = Math.max(...left.map((c) => c.score));
    const pool = left.filter((c) => c.score >= NEAR * best);
    const pick = pool[Math.min(pool.length - 1, Math.floor(hashOf(seed, spell, 100 + i) * pool.length))];
    chosen.push({ x: pick.x, y: pick.y, h: pick.h });
    left = left.filter((c) => !meet(c, pick));
  }
  return chosen;
}

/** The numbers of new patch `i` of spell `spell` at `values` and frame `height`: { tilt (degrees), stretch, axis (0 across,
 *  1 down), dx, dy (pixels) }. */
export function numbersOf(seed, spell, i, values, height) {
  const f = (n) => hashOf(seed, spell, 16 * i + n);
  // FX-65: the least draw is `least` (a third by default). A third is kept to today's exact sum, since 1 - 1 / 3 is not 2 / 3.
  const least = values.least ?? 1 / 3;
  const span = least === 1 / 3 ? 2 / 3 : 1 - least;
  const draw = (n) => least + span * f(n);
  const sign = (n) => (f(n) < 0.5 ? -1 : 1);
  const tilt = values.tilt * values.amount * draw(0) * sign(1);
  const stretch = values.stretch * values.amount * draw(2) * sign(3);
  const axis = f(4) < 0.5 ? 0 : 1;
  const far = values.shift * height * values.amount * draw(5);
  const angle = 2 * Math.PI * f(6);
  return { tilt, stretch, axis, dx: far * Math.cos(angle), dy: far * Math.sin(angle) };
}

/** For the tests and the sheets: the last frame drawn, { shut, spell, patches: [{ x, y, h, tilt, stretch, axis, dx, dy }] }
 *  in pixels and degrees, the patches as drawn (their middles carried, their numbers scaled). */
export const seen = { shut: 0, spell: null, patches: [] };

const FRAGMENT = `
uniform sampler2D uImage;
uniform sampler2D uLinear;
${[0, 1, 2].map((i) => `uniform vec3 uM${i};   // the middle (pixels from the top left) and the half-side; 0 for none
uniform vec2 uR${i};   // the inverse change's first row
uniform vec2 uS${i};   // its second row
uniform vec2 uD${i};   // the shift (pixels)`).join('\n')}
out vec4 outColour;
${COLOUR_GLSL}
${WARP_GLSL}
// The point that patch (m, rows r and s of the inverse, shift d) carries to p, the change scaled by the weight.
bool readOf(vec2 p, vec3 m, vec2 r, vec2 s, vec2 d, out vec2 from) {
  if (m.z <= 0.0) return false;
  float dist = length(p - m.xy);
  if (dist >= ${ZONE.toFixed(4)} * m.z) return false;
  float w = 1.0 - smoothstep(m.z, ${ZONE.toFixed(4)} * m.z, dist);
  vec2 q = p - m.xy - w * d;
  vec2 back = vec2(dot(r, q), dot(s, q));
  from = m.xy + q + w * (back - q);
  return true;
}
void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 p = gl_FragCoord.xy - 0.5;
  vec2 from;
  bool hit = readOf(p, uM0, uR0, uS0, uD0, from);
  if (!hit) hit = readOf(p, uM1, uR1, uS1, uD1, from);
  if (!hit) hit = readOf(p, uM2, uR2, uS2, uD2, from);
  if (!hit) {
    outColour = vec4(texel, 1.0);
    return;
  }
  outColour = vec4(clamp(linearToSrgb(sampleMirrored(uLinear, from)), 0.0, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

/** The inverse of the change of a patch ({ tilt, stretch, axis }), as two rows: the tilt (y counts down) after the stretch. */
export function inverseOf({ tilt, stretch, axis }) {
  const a = (tilt * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const sx = axis === 0 ? 1 / (1 + stretch) : 1;
  const sy = axis === 1 ? 1 / (1 + stretch) : 1;
  // The change is R(a) S; its inverse S^-1 R(-a): rows [sx c, sx s] and [-sy s, sy c].
  return [[sx * c, sx * s], [-sy * s, sy * c]];
}

export default {
  name: 'object-alteration',
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: 'https://effectindex.com/effects/object-alteration', // the Effect Index entry's address (WB-45)
  title: 'Object alteration',
  summary:
    'While the eyes are shut by a blink, a few things in the scene change: after the blink one hangs crooked, one is stretched or squeezed, one has moved a little. While the eyes are open nothing moves. Drawn by the page\'s own code; every figure is guessed.',
  flicker: false,
  built_to:
    'the Effect Index entry on object alteration (things in the room that change their shape or place), and design 2B of reply 044 (a picture on the wall that hangs crooked after a blink, a door frame that leans)',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much each thing changes: the tilt, stretch and shift times this. Nothing changes unless the profile\'s blinks shut the view fully, and a change is seen only after a blink. 0 draws nothing.', strength: true },
    { name: 'tilt', low: 0, high: 12, default: 6, does: 'The most a thing turns about its middle, in degrees.' },
    { name: 'stretch', low: 0, high: 0.2, default: 0.08, does: 'The most a thing is stretched or squeezed along one axis, a part of its size.' },
    { name: 'shift', low: 0, high: 0.05, default: 0.03, does: 'The most a thing moves, a part of the height.' },
    { name: 'patches', low: 1, high: 3, default: 2, does: 'How many things a blink changes, at most (rounded).' },
    { name: 'keep', low: 0, high: 1, default: 0.5, does: 'The share of the things changed at one blink that stay changed after the next.' },
    { name: 'least', low: 0, high: 1, default: 1 / 3, does: 'The least share of `tilt`, `stretch` and `shift` a thing is given: each is drawn between this and the whole (FX-65).' },
    { name: 'smallest', low: 0.08, high: 0.3, default: SMALLEST, does: 'The smallest side of a thing changed, a part of the height (FX-65).' },
    { name: 'largest', low: 0.1, high: 0.3, default: LARGEST, does: 'The largest side of a thing changed, a part of the height (FX-65).' },
    { name: 'whole', low: 0, high: 1, default: 0, does: 'How much a thing set apart from what is round it on all four sides (a frame on a wall) is preferred over a line through the square (FX-65). 0 scores as before.' },
  ],
  create(gpu, { seed = 0 } = {}) {
    const toLinear = gpu.program('warp/to-linear', TO_LINEAR_FRAGMENT);
    const draw = gpu.program('object-alteration/draw', FRAGMENT);
    const copy = gpu.program('object-alteration/copy', COPY);
    const coarseLight = coarseLightOf(gpu);
    let moved = { x: 0, y: 0 }; // the scene's move of the last frame, the session's follow's (`info.moved`)
    let spellTaken = null; // the spell the patches were taken at
    let patches = []; // [{ x, y, h, tilt, stretch, axis, dx, dy, at, amount }]: the middle where chosen, `at` the follow's answer then

    /** The patches of `spell` taken at this frame, whose scene's move (`info.moved`) is `now`. */
    function take(input, values, spell, width, height, now) {
      const count = Math.min(MOST, Math.max(1, Math.round(values.patches)));
      const kept = [];
      if (spellTaken !== null && spell === spellTaken + 1) {
        patches.forEach((p, i) => {
          if (kept.length < count && hashOf(seed, spell, 200 + i) < values.keep) {
            kept.push({ ...p, x: p.x + now.x - p.at.x, y: p.y + now.y - p.at.y, at: now });
          }
        });
      }
      const grid = coarseLight(input, width, height);
      const places = choose(candidatesOf(grid, width, height, values.largest ?? LARGEST, values.whole ?? 0, values.smallest ?? SMALLEST), count - kept.length, kept, seed, spell);
      const fresh = places.map((place, i) => ({ ...place, ...numbersOf(seed, spell, i, values, height), at: now, amount: values.amount }));
      patches = [...kept, ...fresh];
      spellTaken = spell;
    }

    return {
      /** The scene's move of the last frame (`info.moved`), for the tests. */
      get moved() {
        return { ...moved };
      },
      /** For a frame where the effect is off: the scene's move is still kept. */
      observe({ input, info, width, height }) {
        moved = movedOf(info);
      },
      apply({ input, output, values, info, width, height }) {
        moved = movedOf(info);
        const shut = info.shut ?? 0;
        const spell = info.spell ?? null;
        seen.shut = shut;
        seen.spell = spell;
        seen.patches = [];
        if (info.repeat === undefined || !(values.amount > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        if (info.repeat !== true && shut >= SHUT && spell !== null && spell !== spellTaken) take(input, values, spell, width, height, movedOf(info));
        const drawn = patches.map((p) => {
          const scale = p.amount > 0 ? Math.min(1, values.amount / p.amount) : 0;
          return {
            x: p.x + moved.x - p.at.x,
            y: p.y + moved.y - p.at.y,
            h: p.h,
            tilt: p.tilt * scale,
            stretch: p.stretch * scale,
            axis: p.axis,
            dx: p.dx * scale,
            dy: p.dy * scale,
          };
        });
        seen.patches = drawn.map((p) => ({ ...p }));
        const live = drawn.filter((p) => p.tilt !== 0 || p.stretch !== 0 || p.dx !== 0 || p.dy !== 0);
        if (!live.length) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const uniforms = {};
        for (let i = 0; i < MOST; i++) {
          const p = live[i];
          if (!p) {
            uniforms[`uM${i}`] = [0, 0, 0];
            continue;
          }
          const [r, s] = inverseOf(p);
          uniforms[`uM${i}`] = [p.x, p.y, p.h];
          uniforms[`uR${i}`] = r;
          uniforms[`uS${i}`] = s;
          uniforms[`uD${i}`] = [p.dx, p.dy];
        }
        const linear = gpu.acquire(width, height, 'rgba32f');
        gpu.pass({ program: toLinear, inputs: { uImage: input }, target: linear });
        gpu.pass({ program: draw, inputs: { uImage: input, uLinear: linear }, uniforms, target: output });
        gpu.release(linear);
      },
      dispose() {},
    };
  },
};
