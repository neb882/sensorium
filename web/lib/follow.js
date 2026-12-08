// How far the scene has moved on the screen (FX-45): the one shift of the whole picture from one frame to the next,
// summed over a clip, so that a thing put on a wall (apparitions, projections) can move with the wall when the camera
// moves. Every figure here is guessed.
//
// - `stepBetween(before, now)` is a pure function of two small pictures of light ({ w, h, lum }, rows from the top),
//   for Node as well as the page. It returns { x, y, cut }: the shift, in small pixels, x to the right and y down, that
//   carries `before` onto `now` (a point of the scene at p in `before` is at p + (x, y) in `now`).
//   - Each picture is taken as the square root of its light (so that a lit window does not drown a dim wall).
//   - A search by whole small pixels from coarse to fine, each picture less its own mean over its own spread (its mean
//     distance from its mean), so that a change of exposure is not read as a move: the pictures are halved until they
//     are under 24 rows, every shift out to 0.1 of the height is tried on the smallest, and each finer level tries the
//     shifts one either side of twice the one found, never past 0.1 of the height. A shift costs the mean over the
//     overlap of each pixel's difference, held to at most HELD, so that a part that moves on its own adds at most its
//     share and does not drag the answer.
//   - Then REFINE steps of Lucas-Kanade on the full small picture, both pictures less their joint mean over their joint
//     spread and softened by a binomial of 1 4 6 4 1, leaving out 3 rows and columns at each edge: the shift, with a
//     change of gain and level between the two, that best explains the differences by the picture's own gradients, each
//     pixel weighed down by its difference (a Cauchy weight, at CAUCHY times the median difference), held within 1.5
//     small pixels of the whole shift.
//   - A cut: the mean difference at the shift found is over CUT of the spread; the step is then 0.
//   - A picture under 16 small pixels either way, or with almost no contrast (a spread under FLAT), gives a step of 0
//     and is not a cut. No answer is NaN, and a zero is +0.
// - `createFollow(gpu)` keeps the clip's total: `at(input, width, height, info)` returns { x, y }, in pixels, how far
//   the scene has moved since the first frame it was handed. A camera that pans right moves the scene left: x falls.
//   The small picture is the frame's linear light, box-averaged over `round(height / 96)` pixels, drawn in one pass and
//   read back once a frame. A step is 0 on the first frame, on a frame that is not the next one (an index that is not
//   the last plus 1, or a time behind the last frame's or more than MAX_GAP seconds after it) and on a cut. A redraw
//   (`info.repeat` true) returns what the frame returned before and keeps nothing new. It uses no random number.
// - `createMotion()` (FX-55) is pure arithmetic over the follow's answers, for Node as well as the page: how fast the scene
//   moves (`speed`, in frame heights a second, over about SPAN seconds, so that a shake back and forth adds up to almost
//   nothing and a pan does not) and how far the effects that say `dims` are dimmed (`d`, going toward `moving(speed)`).
//   `web/lib/render.js`'s `Session` keeps one of each a run. Every figure of it is guessed, from a second model's readings by
//   eye of six works in which the camera moves (reply 051) and of one maker's clip (reply 048).
import { COLOUR_GLSL } from './colour-glsl.js';

/** The smallest picture, in small pixels either way, that a step is sought on. */
export const SMALLEST = 16;
/** The longest a shift is sought, as a part of the height, at each step. */
export const REACH = 0.1;
/** A pixel's difference counts for at most this much in the search (in spreads). */
export const HELD = 1;
/** The mean difference at the best shift, in spreads, over which the two pictures are taken as a cut. */
export const CUT = 0.6;
/** A spread under this (of the square root of linear light) is no contrast. */
export const FLAT = 0.002;
/** The steps of Lucas-Kanade after the search. */
export const REFINE = 4;
/** The Cauchy weight's scale, in medians of the differences. */
export const CAUCHY = 2.5;
/** The most seconds between two frames that are still followed. */
export const MAX_GAP = 0.25;

/** The rows and columns at each edge that the refinement leaves out: the softening's reach and one. */
const EDGE = 3;

const NONE = Object.freeze({ x: 0, y: 0, cut: false });
const plus = (v) => (Number.isFinite(v) ? v + 0 : 0) || 0;

/** The square root of the picture's light, with its mean and its spread (its mean distance from its mean). */
function rooted({ w, h, lum }) {
  const n = w * h;
  const v = new Float64Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) {
    v[i] = Math.sqrt(Math.max(lum[i], 0) || 0);
    mean += v[i];
  }
  mean /= n;
  let spread = 0;
  for (let i = 0; i < n; i++) spread += Math.abs(v[i] - mean);
  return { w, h, v, mean, spread: spread / n };
}

/** The picture less `mean`, over `spread`. Both pictures of a step take the same two, so that a shift of one picture
 *  gives the other exactly where they overlap. */
function scaled({ w, h, v }, mean, spread) {
  const out = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = (v[i] - mean) / spread;
  return { w, h, v: out };
}

/** The picture halved each way (a 2 by 2 mean; an odd last row or column is left out). */
function halve({ w, h, v }) {
  const hw = w >> 1;
  const hh = h >> 1;
  const out = new Float64Array(hw * hh);
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < hw; x++) {
      const i = 2 * y * w + 2 * x;
      out[y * hw + x] = 0.25 * (v[i] + v[i + 1] + v[i + w] + v[i + w + 1]);
    }
  }
  return { w: hw, h: hh, v: out };
}

/** The held and the plain mean difference of `a` and `b` at a whole shift (dx, dy), over their overlap. */
function costAt(a, b, dx, dy) {
  const { w, h } = a;
  const x0 = Math.max(0, -dx);
  const x1 = Math.min(w, w - dx);
  const y0 = Math.max(0, -dy);
  const y1 = Math.min(h, h - dy);
  if (x1 - x0 < 4 || y1 - y0 < 4) return { held: Infinity, plain: Infinity };
  let held = 0;
  let plain = 0;
  for (let y = y0; y < y1; y++) {
    const ra = y * w;
    const rb = (y + dy) * w + dx;
    for (let x = x0; x < x1; x++) {
      const d = Math.abs(b.v[rb + x] - a.v[ra + x]);
      plain += d;
      held += d < HELD ? d : HELD;
    }
  }
  const count = (x1 - x0) * (y1 - y0);
  return { held: held / count, plain: plain / count };
}

/** The whole shift of least held cost among those from (cx, cy) out to `r` either way and no further than `bound` from 0
 *  either way; ties go to the smaller shift. */
function search(a, b, cx, cy, r, bound) {
  let best = null;
  for (let dy = Math.max(cy - r, -bound); dy <= Math.min(cy + r, bound); dy++) {
    for (let dx = Math.max(cx - r, -bound); dx <= Math.min(cx + r, bound); dx++) {
      const c = costAt(a, b, dx, dy);
      const size = Math.abs(dx) + Math.abs(dy);
      if (!best || c.held < best.held - 1e-12 || (Math.abs(c.held - best.held) <= 1e-12 && size < best.size)) best = { dx, dy, size, ...c };
    }
  }
  return best;
}

/** `b` read at (x, y) by its four nearest pixels; null outside it. */
function bilinear(p, x, y) {
  if (x < 0 || y < 0 || x > p.w - 1 || y > p.h - 1) return null;
  const x0 = Math.min(Math.floor(x), p.w - 2);
  const y0 = Math.min(Math.floor(y), p.h - 2);
  const fx = x - x0;
  const fy = y - y0;
  const i = y0 * p.w + x0;
  return (p.v[i] * (1 - fx) + p.v[i + 1] * fx) * (1 - fy) + (p.v[i + p.w] * (1 - fx) + p.v[i + p.w + 1] * fx) * fy;
}

/** The picture blurred by a binomial of 1 4 6 4 1 across and down (the edge repeated), so that a read between its
 *  pixels is close to what a finer picture would give there. */
function soften({ w, h, v }) {
  const k = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16];
  const across = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let o = -2; o <= 2; o++) sum += k[o + 2] * v[y * w + Math.min(Math.max(x + o, 0), w - 1)];
      across[y * w + x] = sum;
    }
  }
  const out = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let o = -2; o <= 2; o++) sum += k[o + 2] * across[Math.min(Math.max(y + o, 0), h - 1) * w + x];
      out[y * w + x] = sum;
    }
  }
  return { w, h, v: out };
}

/** The solution of the 4 by 4 system `m` x = `v` (rows of `m`), by elimination with the largest pivot; null where it
 *  has none. */
function solve4(m, v) {
  const a = m.map((row, i) => [...row, v[i]]);
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (!(Math.abs(a[p][c]) > 1e-12)) return null;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = c + 1; r < 4; r++) {
      const f = a[r][c] / a[c][c];
      for (let k = c; k < 5; k++) a[r][k] -= f * a[c][k];
    }
  }
  const x = [0, 0, 0, 0];
  for (let r = 3; r >= 0; r--) {
    let sum = a[r][4];
    for (let k = r + 1; k < 4; k++) sum -= a[r][k] * x[k];
    x[r] = sum / a[r][r];
  }
  return x.every(Number.isFinite) ? x : null;
}

/** Steps of Lucas-Kanade from the whole shift (dx, dy): the shift, with a change of gain and of level between the two
 *  pictures (a camera that opens up or a light that comes on), that explains the differences by the gradients of `b`,
 *  each pixel weighed down by its difference. */
function refine(a, b, dx, dy) {
  const { w, h } = a;
  // The gradients of `b` by central differences, inside a border of one.
  const gx = { w, h, v: new Float64Array(w * h) };
  const gy = { w, h, v: new Float64Array(w * h) };
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx.v[i] = 0.5 * (b.v[i + 1] - b.v[i - 1]);
      gy.v[i] = 0.5 * (b.v[i + w] - b.v[i - w]);
    }
  }
  let sx = dx;
  let sy = dy;
  let gain = 0;
  let level = 0;
  const residuals = new Float64Array(w * h);
  for (let step = 0; step < REFINE; step++) {
    // The differences at the shift so far, and their median size.
    let count = 0;
    const at = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // Away from both pictures' edges by more than the softening's reach, where it is made up.
        if (x < EDGE || y < EDGE || x > w - 1 - EDGE || y > h - 1 - EDGE) continue;
        const X = x + sx;
        const Y = y + sy;
        if (X < EDGE || Y < EDGE || X > w - 1 - EDGE || Y > h - 1 - EDGE) continue;
        const here = a.v[y * w + x];
        const r = bilinear(b, X, Y) - (1 + gain) * here - level;
        residuals[count++] = Math.abs(r);
        at.push(x, y, r, here);
      }
    }
    if (count < 16) break;
    const sorted = residuals.subarray(0, count).slice().sort();
    const scale = Math.max(CAUCHY * sorted[count >> 1], 1e-3);
    const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    const v = [0, 0, 0, 0];
    for (let k = 0; k < at.length; k += 4) {
      const X = at[k] + sx;
      const Y = at[k + 1] + sy;
      const r = at[k + 2];
      const J = [bilinear(gx, X, Y), bilinear(gy, X, Y), -at[k + 3], -1];
      const q = r / scale;
      const weight = 1 / (1 + q * q);
      for (let i = 0; i < 4; i++) {
        v[i] -= weight * J[i] * r;
        for (let j = 0; j < 4; j++) m[i][j] += weight * J[i] * J[j];
      }
    }
    const u = solve4(m, v);
    if (!u) break;
    sx = Math.min(Math.max(sx + u[0], dx - 1.5), dx + 1.5);
    sy = Math.min(Math.max(sy + u[1], dy - 1.5), dy + 1.5);
    gain += u[2];
    level += u[3];
    if (Math.abs(u[0]) < 1e-4 && Math.abs(u[1]) < 1e-4) break;
  }
  return { x: sx, y: sy };
}

/** The one shift of the whole picture that carries `before` onto `now`, in small pixels: { x, y, cut }. */
export function stepBetween(before, now) {
  if (!before || !now || before.w !== now.w || before.h !== now.h) return { ...NONE };
  const { w, h } = now;
  if (!(w >= SMALLEST && h >= SMALLEST)) return { ...NONE };
  const ra = rooted(before);
  const rb = rooted(now);
  if (!(ra.spread >= FLAT && rb.spread >= FLAT)) return { ...NONE };
  // The search takes each picture over its own mean and spread, so that a change of exposure is not read as a move.
  const levels = [[scaled(ra, ra.mean, ra.spread), scaled(rb, rb.mean, rb.spread)]];
  while (levels[levels.length - 1][0].h >= 24 && levels[levels.length - 1][0].w >= 16) {
    const [p, q] = levels[levels.length - 1];
    levels.push([halve(p), halve(q)]);
  }
  const top = levels.length - 1;
  const reach = Math.max(1, Math.round(REACH * h));
  const bound = (l) => Math.ceil(reach / 2 ** l);
  let found = search(levels[top][0], levels[top][1], 0, 0, bound(top), bound(top));
  for (let l = top - 1; l >= 0; l--) found = search(levels[l][0], levels[l][1], 2 * found.dx, 2 * found.dy, 1, bound(l));
  if (!(found.plain <= CUT)) return { x: 0, y: 0, cut: true };
  // The refinement takes both over their joint mean and spread, so that where they overlap a shift of one gives the
  // other exactly, and finds the change of gain and level between them itself.
  const mean = (ra.mean + rb.mean) / 2;
  const spread = (ra.spread + rb.spread) / 2;
  const { x, y } = refine(soften(scaled(ra, mean, spread)), soften(scaled(rb, mean, spread)), found.dx, found.dy);
  return { x: plus(x), y: plus(y), cut: false };
}

// The frame's linear luminance, averaged over boxes of uStep by uStep pixels (the part of a box outside the frame left out).
const SMALL = `
uniform sampler2D uImage;
uniform int uStep;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  ivec2 size = textureSize(uImage, 0);
  ivec2 corner = ivec2(gl_FragCoord.xy) * uStep;
  float sum = 0.0;
  float count = 0.0;
  for (int y = 0; y < uStep; y++) {
    for (int x = 0; x < uStep; x++) {
      ivec2 at = corner + ivec2(x, y);
      if (at.x < size.x && at.y < size.y) {
        sum += dot(srgbToLinear(texelFetch(uImage, at, 0).rgb), LUMINANCE);
        count += 1.0;
      }
    }
  }
  outColour = vec4(sum / max(count, 1.0), 0.0, 0.0, 1.0);
}`;

/** The pixels to a box of the small picture, for a frame `height` tall. */
export const boxOf = (height) => Math.max(1, Math.round(height / 96));

/**
 * WB-52: the small pictures read back by every follow made, shared by all of them, for the tests. Each read holds the page
 * for about 10 to 12 ms on the owner's card (reply 056), so a frame reads one at most: `render.js`'s `Session` keeps the one
 * follow, and the effects that stick to the scene take its answer as `info.moved` (`movedOf`).
 */
export const followReads = { count: 0 };

/** The scene's move of a frame's `info` ({ x, y }, in pixels): `info.moved`, or 0 where it has none (a direct `apply`). */
export const movedOf = (info) => ({ x: info?.moved?.x ?? 0, y: info?.moved?.y ?? 0 });

/** The follow of a run: `at(input, width, height, info)` returns { x, y }, the scene's total move in pixels. */
export function createFollow(gpu) {
  const program = gpu.program('follow/small', SMALL);
  let last = null; // { index, seconds, small, answer }
  let total = { x: 0, y: 0 };

  function small(input, width, height) {
    const box = boxOf(height);
    const w = Math.ceil(width / box);
    const h = Math.ceil(height / box);
    const target = gpu.acquire(w, h, 'rgba32f');
    gpu.pass({ program, inputs: { uImage: input }, uniforms: { uStep: box }, target });
    const floats = gpu.readFloats(target);
    followReads.count += 1;
    gpu.release(target);
    const lum = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) lum[i] = floats[4 * i];
    return { w, h, lum, box };
  }

  return {
    /** The last step taken, in pixels ({ x, y, cut }), for the tests. */
    step: { ...NONE },
    at(input, width, height, info = {}) {
      if (info?.repeat === true) return last ? { ...last.answer } : { x: 0, y: 0 };
      const index = info?.index ?? 0;
      const seconds = info?.seconds ?? 0;
      const now = small(input, width, height);
      let step = { ...NONE };
      const next = last && index === last.index + 1 && seconds >= last.seconds && seconds - last.seconds <= MAX_GAP && last.small.box === now.box;
      if (next) {
        const found = stepBetween(last.small, now);
        step = found.cut ? { x: 0, y: 0, cut: true } : { x: plus(found.x * now.box), y: plus(found.y * now.box), cut: false };
      }
      total = { x: plus(total.x + step.x), y: plus(total.y + step.y) };
      this.step = step;
      last = { index, seconds, small: now, answer: { ...total } };
      return { ...total };
    },
  };
}

/** The seconds over which the speed is taken: long enough that a shake of a few frames adds up to nothing. Guessed. */
export const SPAN = 0.5;
/** The speed, in frame heights a second, at or under which the scene counts as still: reply 051's slow sway sticks and does
 *  not dim. Guessed. */
export const LO = 0.02;
/** The speed, in frame heights a second, at or over which the scene counts as wholly moving: reply 051's pans of 0.43 to 0.89
 *  heights a second dim curls by 60 to 80 percent, and a tilt of 0.1 heights a second dims a floor lattice by 30 to 55
 *  percent. Guessed. */
export const HI = 0.25;
/** The most a dimmed effect is dimmed: at `d` 1 a quarter of its change is kept. Guessed. */
export const MOST = 0.75;
/** The fewest seconds `d` takes to rise from 0 to 1: reply 051's droops stop outright on a fast pan. Guessed. */
export const TAKE = 0.5;
/** The fewest seconds `d` takes to fall from 1 to 0: reply 048, part A.4, what a move knocks back builds again over seconds.
 *  Guessed. */
export const BACK = 2;

/** How far a speed (frame heights a second) counts as a move: 0 at or under `lo`, 1 at or over `hi`, a straight line between. */
export function moving(speed, lo = LO, hi = HI) {
  return Math.min(Math.max((speed - lo) / (hi - lo), 0), 1);
}

/** The share of a dimmed effect's change that is kept at a dimming `d`: 1 - MOST * d. */
export const keepOf = (d) => 1 - MOST * d;

/** A scene that has not moved: what an effect given no `info.moved` reads. */
export const STILL = Object.freeze({ x: 0, y: 0, speed: 0, cut: false });

// A kept answer counts as SPAN seconds before this frame when it is within this of it, so that 12 frames at 24 a second do.
const SLACK = 1e-9;

/**
 * The scene's speed and the dimming of one run (FX-55). `see({ x, y, cut }, info, height)` takes a new frame's answer from
 * the follow (`at`'s total in pixels and its step's `cut`), the frame's `info` ({ index, seconds, repeat }) and the frame's
 * height, and returns { x, y, speed, cut }:
 * - `speed` is the distance from this answer to the kept answer about SPAN seconds earlier (the latest at least SPAN before
 *   it, or the earliest kept where fewer than SPAN seconds are kept), over the seconds between them and the height: 0 on the
 *   run's first frame.
 * - The kept answers are cleared where the follow takes a step of 0 for a frame out of order (an index that is not the last
 *   plus 1, or a time behind the last or more than MAX_GAP after it). A cut keeps them: its step is 0 and the total is right.
 * - `d` (read as `motion.d`) starts at 0 and on every new frame goes toward `moving(speed)`, rising by at most dt / TAKE and
 *   falling by at most dt / BACK, dt being the seconds since the last new frame, never under 0.
 * - A redraw (`info.repeat` true) returns what the frame before returned and changes nothing.
 */
export function createMotion() {
  let kept = []; // { seconds, x, y }, oldest first
  let last = null; // { index, seconds, moved }
  let d = 0;
  return {
    get d() { return d; },
    see({ x, y, cut = false }, info = {}, height = 1) {
      if (info?.repeat === true) return last ? { ...last.moved } : { ...STILL };
      const index = info?.index ?? 0;
      const seconds = info?.seconds ?? 0;
      const next = last && index === last.index + 1 && seconds >= last.seconds && seconds - last.seconds <= MAX_GAP;
      if (!next) kept = [];
      kept.push({ seconds, x, y });
      let from = 0;
      for (let k = kept.length - 1; k >= 0; k--) {
        if (kept[k].seconds <= seconds - SPAN + SLACK) {
          from = k;
          break;
        }
      }
      if (from > 0) kept = kept.slice(from);
      const then = kept[0];
      const span = seconds - then.seconds;
      const speed = span > 0 && height > 0 ? plus(Math.hypot(x - then.x, y - then.y) / span / height) : 0;
      const dt = last ? Math.max(0, seconds - last.seconds) : 0;
      const target = moving(speed);
      d = target > d ? Math.min(target, d + dt / TAKE) : Math.max(target, d - dt / BACK);
      const moved = { x: plus(x), y: plus(y), speed, cut: Boolean(cut) };
      last = { index, seconds, moved };
      return { ...moved };
    },
  };
}
