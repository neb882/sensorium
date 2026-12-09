// How far the scene has moved on the screen (FX-45), and how far it has turned and zoomed (FX-72): the one turn, zoom and
// shift of the whole picture since a clip's first frame, so that a thing put on a wall (apparitions, projections) can
// move with the wall when the camera moves. Every figure here is guessed.
//
// - `stepBetween(before, now)` is a pure function of two small pictures of light ({ w, h, lum }, rows from the top),
//   for Node as well as the page. It returns { x, y, turn, zoom, cut }: a point of the scene at p in `before` is at
//   c + zoom * R(turn) * (p - c) + (x, y) in `now`, c being the small picture's middle ((w - 1) / 2, (h - 1) / 2), the
//   shift in small pixels, x to the right and y down, and the turn in radians, positive clockwise on the screen (y down).
//   - Each picture is taken as the square root of its light (so that a lit window does not drown a dim wall).
//   - A search of whole shifts from coarse to fine, each picture less its own mean over its own spread (its mean
//     distance from its mean), so that a change of exposure is not read as a move: the pictures are halved until they
//     are under 24 rows, every shift out to 0.1 of the height is tried on the smallest, and each finer level tries the
//     shifts NEAR either side of twice the one found (1 until FX-74), never past 0.1 of the height. A shift costs the mean
//     over the overlap of each pixel's difference, held to at most HELD, so that a part that moves on its own adds at most
//     its share and does not drag the answer; a shift's sum stops once its mean must be over the best so far, which picks
//     the same shift for less work.
//   - Then up to REFINE steps of Lucas-Kanade on the full small picture, both pictures less their joint mean over their
//     joint spread and softened by a binomial of 1 4 6 4 1, leaving out 3 rows and columns at each edge: six unknowns,
//     the shift, the map [a -b; b a] about c (turn atan2(b, a), zoom hypot(a, b)) and a change of gain and level between
//     the two, that best explain the differences by the picture's own gradients, each pixel weighed down by its
//     difference (a Cauchy weight, at CAUCHY times the median difference), the shift held within 1.5 small pixels of the
//     whole shift. It stops early when the shift changes by under 1e-4 and a and b by under 1e-6.
//   - The answer's turn is then held within MOST_TURN either way and its zoom within ZOOMS. The follow is good to about 2
//     degrees a step: a faster turn is under-read or taken as a cut (a reader measured 2.62 degrees found for 3 on the
//     room scene of tools/scenes.py, and a cut on the moss).
//   - A cut: the mean difference at the shift found is over CUT of the spread; the step is then 0, with turn 0 and zoom 1.
//   - A picture under 16 small pixels either way, or with almost no contrast (a spread under FLAT), gives a step of 0
//     (turn 0, zoom 1) and is not a cut. No answer is NaN, and a zero is +0.
// - `createTrack()` (FX-72, round 3) is the follow's core over small pictures, pure, for Node as well as the page. Each
//   frame is found against a kept key frame by the same refinement, started from the last frame's answer, and a new key
//   is taken only when too little of it is seen, or it has turned or zoomed far (the constants LEAST to LOOSE). An
//   answer against the key that fits badly, or implies a step outside MOST_TURN and ZOOMS, is not taken: one step from
//   the last frame is composed onto the total instead, and now is the key. So the small bias of each step (a pan read as
//   a turn of up to 0.01 degree a step in the page and 0.04 on the room scene in Node, a turn read as a zoom out of
//   about 1e-4 a step) does not add up over a clip as composing every step would. What it costs, measured by the
//   adviser of round 3 and the builder: a fast turn on a scene with little in it is followed worse (2 degrees a step on
//   the room over 12 frames: 5.7 pixels and 0.74 degree off, against 3.0 and 0.29 composed); the total depends on which
//   frames were keys; one turn, zoom and shift against a key up to 40 percent of a frame away cannot express a real
//   pan's perspective or parallax, and no camera footage was measured. A coarse shift misread at the top level by more
//   than NEAR at the finer levels would still send a frame to the fallback, its error kept in the total (FX-74 mended the
//   near-ties of the room at a box of 6, over 360 starts of a pan of (6, 2) pixels a frame; no other scene was swept).
// - `createFollow(gpu)` keeps the clip's total: `at(input, width, height, info)` returns { x, y, turn, zoom }, the total
//   of `createTrack` as one map about the frame's middle in pixels (width / 2, height / 2), x and y the move of that
//   middle. A step's shift is made pixels by the box, and its turn and zoom are taken as they are, about the frame's
//   middle (the half-box between the two middles is left; guessed). A camera that pans right moves the scene left: x
//   falls. `step` is the total after the inverse of the total before.
//   The small picture is the frame's linear light, box-averaged over `round(height / 96)` pixels, drawn in one pass and
//   read back once a frame. A step is 0 (turn 0, zoom 1) on the first frame, on a frame that is not the next one (an index
//   that is not the last plus 1, or a time behind the last frame's or more than MAX_GAP seconds after it) and on a cut,
//   and that frame is the key. A redraw (`info.repeat` true) returns what the frame returned before and keeps nothing
//   new. It uses no random number.
// - `carry(then, now, point, width, height)` and `carried(then, now)` (FX-72) are pure: where a point found when the
//   total was `then` is now, and the turn and zoom between the two.
// - `createMotion()` (FX-55) is pure arithmetic over the follow's answers, for Node as well as the page: how fast the scene
//   moves (`speed`, in frame heights a second, over about SPAN seconds, so that a shake back and forth adds up to almost
//   nothing and a pan does not; since FX-72 the mean move of the frame's four corners, so that a turn and a zoom count) and
//   how far the effects that say `dims` are dimmed (`d`, going toward `moving(speed)`).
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
/** The steps of Lucas-Kanade after the search (4 until FX-72, which a reader measured too few for the room). */
export const REFINE = 12;
/** The Cauchy weight's scale, in medians of the differences. */
export const CAUCHY = 2.5;
/** The most a step's turn is taken to be, in radians either way. Guessed. */
export const MOST_TURN = 0.05;
/** The least and the most a step's zoom is taken to be. Guessed. */
export const ZOOMS = [0.95, 1.05];
/** The most seconds between two frames that are still followed. */
export const MAX_GAP = 0.25;

/** The rows and columns at each edge that the refinement leaves out: the softening's reach and one. */
const EDGE = 3;

const NONE = Object.freeze({ x: 0, y: 0, turn: 0, zoom: 1, cut: false });
const plus = (v) => (Number.isFinite(v) ? v + 0 : 0) || 0;
/** A zoom that is a number above 0, else 1. */
const zoomOf = (v) => (Number.isFinite(v) && v > 0 ? v : 1);
/** A turn wrapped to -pi to pi, with no NaN and a zero +0. */
const turnOf = (v) => (Number.isFinite(v) ? plus(v > Math.PI || v <= -Math.PI ? Math.atan2(Math.sin(v), Math.cos(v)) : v) : 0);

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

/** The held and the plain mean difference of `a` and `b` at a whole shift (dx, dy), over their overlap. Where `most` is
 *  given, it stops summing once the held sum is over `most` times the overlap's count, a shift whose mean must be over
 *  `most`, and returns a held cost of Infinity (FX-74: the same shift is picked for less work). */
function costAt(a, b, dx, dy, most = Infinity) {
  const { w, h } = a;
  const x0 = Math.max(0, -dx);
  const x1 = Math.min(w, w - dx);
  const y0 = Math.max(0, -dy);
  const y1 = Math.min(h, h - dy);
  if (x1 - x0 < 4 || y1 - y0 < 4) return { held: Infinity, plain: Infinity };
  const count = (x1 - x0) * (y1 - y0);
  const stop = most * count;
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
    if (held > stop) return { held: Infinity, plain: Infinity };
  }
  return { held: held / count, plain: plain / count };
}

/** Whether the shift `c` is picked over `best`: a held cost less by over 1e-12, or one within 1e-12 and a smaller shift
 *  (|dx| + |dy|), or as small and earlier row by row, so that the order in which shifts are tried does not matter. */
const better = (c, best) =>
  !best ||
  c.held < best.held - 1e-12 ||
  (Math.abs(c.held - best.held) <= 1e-12 && (c.size < best.size || (c.size === best.size && (c.dy < best.dy || (c.dy === best.dy && c.dx < best.dx)))));

/** The whole shift of least held cost among those from (cx, cy) out to `r` either way and no further than `bound` from 0
 *  either way; ties go to the smaller shift. (cx, cy) is tried first, and a shift's sum stops once it cannot be picked
 *  (FX-74). */
function search(a, b, cx, cy, r, bound) {
  const lo = (c) => Math.max(c - r, -bound);
  const hi = (c) => Math.min(c + r, bound);
  let best = null;
  const tryAt = (dx, dy) => {
    const c = { dx, dy, size: Math.abs(dx) + Math.abs(dy), ...costAt(a, b, dx, dy, best ? best.held + 1e-12 : Infinity) };
    if (better(c, best)) best = c;
  };
  const middle = Math.abs(cx) <= bound && Math.abs(cy) <= bound;
  if (middle) tryAt(cx, cy);
  for (let dy = lo(cy); dy <= hi(cy); dy++) {
    for (let dx = lo(cx); dx <= hi(cx); dx++) if (!(middle && dx === cx && dy === cy)) tryAt(dx, dy);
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

/** The solution of the n by n system `m` x = `v` (rows of `m`), by elimination with the largest pivot; null where it
 *  has none. */
function solve(m, v) {
  const n = v.length;
  const a = m.map((row, i) => [...row, v[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (!(Math.abs(a[p][c]) > 1e-12)) return null;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = c + 1; r < n; r++) {
      const f = a[r][c] / a[c][c];
      for (let k = c; k <= n; k++) a[r][k] -= f * a[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = a[r][n];
    for (let k = r + 1; k < n; k++) sum -= a[r][k] * x[k];
    x[r] = sum / a[r][r];
  }
  return x.every(Number.isFinite) ? x : null;
}

/**
 * Up to REFINE steps of Lucas-Kanade from the map `from` ({ a, b, x, y }: the map [a -b; b a] about the picture's middle
 * and the shift): the shift, a turn and a zoom (a and b) and a change of gain and of level between the two pictures (a
 * camera that opens up or a light that comes on) that explain the differences by the gradients of `b`, each pixel weighed
 * down by its difference. The shift is held within 1.5 small pixels of `from`'s. It stops early when the shift changes by
 * under `loose` times 1e-4 and a and b by under `loose` times 1e-6. Returns the map, `share`, the pixels counted as a
 * part of the inside (the picture less EDGE at each edge), and `ok`, false where too few were counted or the system had
 * no answer.
 */
function refine(a, b, from, loose = 1) {
  const { w, h } = a;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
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
  let sx = from.x;
  let sy = from.y;
  let ma = from.a;
  let mb = from.b;
  let gain = 0;
  let level = 0;
  let count = 0;
  let ok = false;
  const residuals = new Float64Array(w * h);
  const at = new Float64Array(6 * w * h); // each pixel's X, Y, u, v, difference and value, for the pixels counted
  for (let step = 0; step < REFINE; step++) {
    // The differences at the map so far, and their median size, away from both pictures' edges by more than the
    // softening's reach, where it is made up.
    count = 0;
    for (let y = EDGE; y <= h - 1 - EDGE; y++) {
      for (let x = EDGE; x <= w - 1 - EDGE; x++) {
        const u = x - cx;
        const v = y - cy;
        const X = cx + ma * u - mb * v + sx;
        const Y = cy + mb * u + ma * v + sy;
        if (X < EDGE || Y < EDGE || X > w - 1 - EDGE || Y > h - 1 - EDGE) continue;
        const here = a.v[y * w + x];
        const r = bilinear(b, X, Y) - (1 + gain) * here - level;
        const k = 6 * count;
        at[k] = X;
        at[k + 1] = Y;
        at[k + 2] = u;
        at[k + 3] = v;
        at[k + 4] = r;
        at[k + 5] = here;
        residuals[count++] = Math.abs(r);
      }
    }
    if (count < 16) {
      ok = false;
      break;
    }
    const sorted = residuals.subarray(0, count).slice().sort();
    const scale = Math.max(CAUCHY * sorted[count >> 1], 1e-3);
    const m = new Float64Array(36); // rows of the normal matrix, the upper half summed and the lower copied
    const rhs = [0, 0, 0, 0, 0, 0];
    const J = new Float64Array(6);
    for (let k = 0; k < 6 * count; k += 6) {
      const X = at[k];
      const Y = at[k + 1];
      const u = at[k + 2];
      const v = at[k + 3];
      const r = at[k + 4];
      const ex = bilinear(gx, X, Y);
      const ey = bilinear(gy, X, Y);
      // The shift, a and b of the map, the gain and the level.
      J[0] = ex;
      J[1] = ey;
      J[2] = ex * u + ey * v;
      J[3] = ey * u - ex * v;
      J[4] = -at[k + 5];
      J[5] = -1;
      const q = r / scale;
      const weight = 1 / (1 + q * q);
      for (let i = 0; i < 6; i++) {
        const wi = weight * J[i];
        rhs[i] -= wi * r;
        for (let j = i; j < 6; j++) m[6 * i + j] += wi * J[j];
      }
    }
    const rows = [];
    for (let i = 0; i < 6; i++) rows.push(Array.from({ length: 6 }, (_, j) => (j >= i ? m[6 * i + j] : m[6 * j + i])));
    const d = solve(rows, rhs);
    if (!d) {
      ok = false;
      break;
    }
    ok = true;
    sx = Math.min(Math.max(sx + d[0], from.x - 1.5), from.x + 1.5);
    sy = Math.min(Math.max(sy + d[1], from.y - 1.5), from.y + 1.5);
    ma += d[2];
    mb += d[3];
    gain += d[4];
    level += d[5];
    if (Math.abs(d[0]) < 1e-4 * loose && Math.abs(d[1]) < 1e-4 * loose && Math.abs(d[2]) < 1e-6 * loose && Math.abs(d[3]) < 1e-6 * loose) break;
  }
  return { x: sx, y: sy, a: ma, b: mb, share: count / ((w - 2 * EDGE) * (h - 2 * EDGE)), ok };
}

/** How far either way each level below the top searches about twice the shift the level above found (1 until FX-74, when a
 *  near-tie at the top on the room scene's pans left the true shift outside the finer levels' window). Guessed, from the
 *  reader's measure of FX-74's order: 0 wrong steps in 25 pans of the room at a box of 6, against 11 at 1 and 8 at 2. */
export const NEAR = 3;

/** The whole shift of least held cost between two rooted pictures, from coarse to fine: { dx, dy, held, plain }. */
function coarseOf(ra, rb) {
  const { h } = ra;
  // Each picture over its own mean and spread, so that a change of exposure is not read as a move.
  const levels = [[scaled(ra, ra.mean, ra.spread), scaled(rb, rb.mean, rb.spread)]];
  while (levels[levels.length - 1][0].h >= 24 && levels[levels.length - 1][0].w >= 16) {
    const [p, q] = levels[levels.length - 1];
    levels.push([halve(p), halve(q)]);
  }
  const top = levels.length - 1;
  const reach = Math.max(1, Math.round(REACH * h));
  const bound = (l) => Math.ceil(reach / 2 ** l);
  let found = search(levels[top][0], levels[top][1], 0, 0, bound(top), bound(top));
  for (let l = top - 1; l >= 0; l--) found = search(levels[l][0], levels[l][1], 2 * found.dx, 2 * found.dy, NEAR, bound(l));
  return found;
}

/** For the tests only (FX-74): the coarse search between two small pictures ({ w, h, lum }), as `stepBetween` and
 *  `createTrack` make it: { dx, dy, held, plain }, in small pixels. */
export const coarse = (before, now) => coarseOf(rooted(before), rooted(now));

/** Two rooted pictures over their joint mean and spread, softened, so that where they overlap a shift of one gives the
 *  other exactly; the refinement finds the change of gain and level between them itself. */
function paired(ra, rb) {
  const mean = (ra.mean + rb.mean) / 2;
  const spread = (ra.spread + rb.spread) / 2;
  return [soften(scaled(ra, mean, spread)), soften(scaled(rb, mean, spread))];
}

/** The refined step between two rooted pictures from the coarse shift `found`, its turn held within MOST_TURN and its
 *  zoom within ZOOMS: { a, b, x, y }. */
function stepOf(ra, rb, found) {
  const [pa, pb] = paired(ra, rb);
  const got = refine(pa, pb, { a: 1, b: 0, x: found.dx, y: found.dy });
  const turn = Math.min(Math.max(plus(Math.atan2(got.b, got.a)), -MOST_TURN), MOST_TURN);
  const zoom = Math.min(Math.max(zoomOf(Math.hypot(got.a, got.b)), ZOOMS[0]), ZOOMS[1]);
  return { a: zoom * Math.cos(turn), b: zoom * Math.sin(turn), x: got.x, y: got.y, turn, zoom };
}

/** The turn, zoom and shift of the whole picture that carry `before` onto `now`, in small pixels and radians:
 *  { x, y, turn, zoom, cut }. */
export function stepBetween(before, now) {
  if (!before || !now || before.w !== now.w || before.h !== now.h) return { ...NONE };
  const { w, h } = now;
  if (!(w >= SMALLEST && h >= SMALLEST)) return { ...NONE };
  const ra = rooted(before);
  const rb = rooted(now);
  if (!(ra.spread >= FLAT && rb.spread >= FLAT)) return { ...NONE };
  const found = coarseOf(ra, rb);
  if (!(found.plain <= CUT)) return { ...NONE, cut: true };
  const step = stepOf(ra, rb, found);
  return { x: plus(step.x), y: plus(step.y), turn: plus(step.turn), zoom: step.zoom, cut: false };
}

/** The mean difference, each held to HELD, of `b` read through `map` ({ a, b, x, y }) and `a`, over the inside pixels
 *  that the map keeps inside: how well the map fits. */
function fitOf(a, b, map) {
  const { w, h } = a;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  let sum = 0;
  let count = 0;
  for (let y = EDGE; y <= h - 1 - EDGE; y++) {
    for (let x = EDGE; x <= w - 1 - EDGE; x++) {
      const u = x - cx;
      const v = y - cy;
      const X = cx + map.a * u - map.b * v + map.x;
      const Y = cy + map.b * u + map.a * v + map.y;
      if (X < EDGE || Y < EDGE || X > w - 1 - EDGE || Y > h - 1 - EDGE) continue;
      const d = Math.abs(bilinear(b, X, Y) - a.v[y * w + x]);
      sum += d < HELD ? d : HELD;
      count++;
    }
  }
  return count ? sum / count : Infinity;
}

/** The map `s` after the map `t`, both { a, b, x, y } about one middle. */
const compose = (s, t) => ({ a: s.a * t.a - s.b * t.b, b: s.b * t.a + s.a * t.b, x: s.a * t.x - s.b * t.y + s.x, y: s.b * t.x + s.a * t.y + s.y });
/** The inverse of the map `m`. */
function inverse(m) {
  const d = m.a * m.a + m.b * m.b;
  const a = m.a / d;
  const b = -m.b / d;
  return { a, b, x: -(a * m.x - b * m.y), y: -(b * m.x + a * m.y) };
}
const IDENTITY = Object.freeze({ a: 1, b: 0, x: 0, y: 0 });

/** The share of the inside under which a key frame's answer is not taken. Guessed. */
export const LEAST = 0.35;
/** The share of the inside under which a new key frame is taken. Guessed. */
export const RENEW = 0.6;
/** The turn from the key, in radians, over which a new key frame is taken. Guessed. */
export const KEY_TURN = 0.2;
/** The zooms from the key outside which a new key frame is taken. Guessed. */
export const KEY_ZOOMS = [0.8, 1.25];
/** A key frame's answer is taken only where its fit is at most FIT times the step's fit, or FIT_FLOOR. Guessed. Without
 *  it the zoom of the room at a box of 6 panned (12, 5) pixels a frame and back for 300 frames falls to 0.78 (FX-74). */
export const FIT = 2;
export const FIT_FLOOR = 0.03;
/** How much looser the refinement's early stop is against a key frame than for one step. Guessed. */
export const LOOSE = 10;

/**
 * The follow's core over small pictures (FX-72, round 3), pure, for Node as well as the page: each frame is found against
 * a kept key frame, not composed onto the last total, so that the small bias of each step does not add up. `at(small,
 * box)` takes a small picture ({ w, h, lum }) and the pixels to a small pixel, and returns the total since the first
 * frame, in pixels, as the map { a, b, x, y } about the frame's middle. `restart()` makes the next frame a first frame;
 * `cut` says whether the last frame was a cut.
 * - A first frame takes no move and becomes the key: `K` is the total then, and `rel`, the map from the key to the last
 *   frame in small pixels, is no move.
 * - Two pictures, either with almost no contrast (a spread under FLAT), keep the total, and so does the same picture as
 *   the last frame.
 * - The coarse search between the last frame and now; a cut (CUT) keeps the total and makes now the key.
 * - The refinement from the key to now, from `rel`'s a and b and `rel`'s shift plus the coarse shift, its early stop
 *   LOOSE times looser. Its answer is taken where the pixels counted are at least LEAST of the inside, the step it
 *   implies (it after the inverse of `rel`) is within MOST_TURN and ZOOMS, and it fits the key and now at most
 *   max(FIT times the fit of the last frame and now at the coarse shift, FIT_FLOOR) (`fitOf`). Then `rel` is the answer
 *   and the total is `rel` after `K`.
 * - Otherwise one step from the last frame to now (as `stepBetween`) is composed onto the total, and now is the key.
 * - A new key is taken when the share counted is under RENEW, `rel`'s turn is over KEY_TURN or its zoom is outside
 *   KEY_ZOOMS.
 */
export function createTrack() {
  let last = null; // the last frame, rooted
  let key = null; // the key frame, rooted
  let K = IDENTITY; // the total at the key, in pixels
  let rel = IDENTITY; // the key to the last frame, in small pixels
  let total = IDENTITY;
  const renew = (rb) => {
    key = rb;
    K = total;
    rel = IDENTITY;
  };
  return {
    cut: false,
    restart() {
      last = null;
    },
    at(small, box = 1) {
      const pixels = (m) => ({ a: m.a, b: m.b, x: m.x * box, y: m.y * box });
      this.cut = false;
      const rb = rooted(small);
      if (!last) {
        last = rb;
        renew(rb);
        return { ...total };
      }
      const ra = last;
      last = rb;
      if (!(ra.spread >= FLAT && rb.spread >= FLAT) || ra.w !== rb.w || ra.h !== rb.h || !(rb.w >= SMALLEST && rb.h >= SMALLEST)) return { ...total };
      // The same picture as the last frame is no move, exactly, as it is for `stepBetween`: the refinement against the
      // key, started from the last answer, would come to it again only within its early stop.
      if (ra.v.every((v, i) => v === rb.v[i])) return { ...total };
      const found = coarseOf(ra, rb);
      if (!(found.plain <= CUT)) {
        this.cut = true;
        renew(rb);
        return { ...total };
      }
      const [ka, kb] = paired(key, rb);
      const got = refine(ka, kb, { a: rel.a, b: rel.b, x: rel.x + found.dx, y: rel.y + found.dy }, LOOSE);
      const step = compose(got, inverse(rel));
      const stepTurn = Math.abs(Math.atan2(step.b, step.a));
      const stepZoom = Math.hypot(step.a, step.b);
      const [fa, fb] = paired(ra, rb);
      const fits = fitOf(ka, kb, got) <= Math.max(FIT * fitOf(fa, fb, { a: 1, b: 0, x: found.dx, y: found.dy }), FIT_FLOOR);
      if (got.ok && got.share >= LEAST && stepTurn <= MOST_TURN && stepZoom >= ZOOMS[0] && stepZoom <= ZOOMS[1] && fits) {
        rel = { a: got.a, b: got.b, x: got.x, y: got.y };
        total = compose(pixels(rel), K);
        const turn = Math.abs(Math.atan2(rel.b, rel.a));
        const zoom = Math.hypot(rel.a, rel.b);
        if (got.share < RENEW || turn > KEY_TURN || zoom < KEY_ZOOMS[0] || zoom > KEY_ZOOMS[1]) renew(rb);
      } else {
        total = compose(pixels(stepOf(ra, rb, found)), total);
        renew(rb);
      }
      return { ...total };
    },
  };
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

/** The scene's move of a frame's `info` ({ x, y } in pixels, and the turn in radians and the zoom, FX-72): `info.moved`,
 *  or 0 and 1 where it has none (a direct `apply`). */
export const movedOf = (info) => ({ x: info?.moved?.x ?? 0, y: info?.moved?.y ?? 0, turn: info?.moved?.turn ?? 0, zoom: info?.moved?.zoom ?? 1 });

/** A total's map [a -b; b a] about the frame's middle, with its shift: { a, b, x, y }. */
function mapOf(total) {
  const zoom = zoomOf(total?.zoom ?? 1);
  const turn = turnOf(total?.turn ?? 0);
  return { a: zoom * Math.cos(turn), b: zoom * Math.sin(turn), x: total?.x ?? 0, y: total?.y ?? 0 };
}

/** The turn (radians, clockwise on the screen) and the zoom between two totals of a follow: `now`'s after the inverse of
 *  `then`'s. Equal totals give exactly 0 and 1. */
export function carried(then, now) {
  return {
    turn: turnOf((now?.turn ?? 0) - (then?.turn ?? 0)),
    zoom: zoomOf(zoomOf(now?.zoom ?? 1) / zoomOf(then?.zoom ?? 1)),
  };
}

/**
 * Where a point found when the follow's total was `then` is when it is `now` (FX-72): the map of `now` after the inverse of
 * the map of `then`, each about the frame's middle (width / 2, height / 2). `then` and `now` are { x, y, turn, zoom }, a turn
 * or zoom left out being 0 or 1; `point` is { x, y } in pixels, y down. Returns { x, y }.
 */
export function carry(then, now, point, width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const { turn, zoom } = carried(then, now);
  const a = zoom * Math.cos(turn);
  const b = zoom * Math.sin(turn);
  const u = point.x - cx - (then?.x ?? 0);
  const v = point.y - cy - (then?.y ?? 0);
  return { x: cx + a * u - b * v + (now?.x ?? 0), y: cy + b * u + a * v + (now?.y ?? 0) };
}

/** The follow of a run: `at(input, width, height, info)` returns { x, y, turn, zoom }, the scene's total move in pixels
 *  and its turn and zoom about the frame's middle, from `createTrack` over the graphics card's small pictures. */
export function createFollow(gpu) {
  const program = gpu.program('follow/small', SMALL);
  const track = createTrack();
  let last = null; // { index, seconds, box, answer }
  let total = IDENTITY;
  const answerOf = () => ({ x: plus(total.x), y: plus(total.y), turn: plus(Math.atan2(total.b, total.a)), zoom: zoomOf(Math.hypot(total.a, total.b)) });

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
    /** The last step taken, in pixels ({ x, y, turn, zoom, cut }): the total after the inverse of the total before. */
    step: { ...NONE },
    at(input, width, height, info = {}) {
      if (info?.repeat === true) return last ? { ...last.answer } : { x: 0, y: 0, turn: 0, zoom: 1 };
      const index = info?.index ?? 0;
      const seconds = info?.seconds ?? 0;
      const now = small(input, width, height);
      const next = last && index === last.index + 1 && seconds >= last.seconds && seconds - last.seconds <= MAX_GAP && last.box === now.box;
      if (!next) track.restart();
      const before = total;
      total = track.at(now, now.box);
      const same = total.a === before.a && total.b === before.b && total.x === before.x && total.y === before.y;
      const s = compose(total, inverse(before));
      this.step = same ? { ...NONE, cut: track.cut } : { x: plus(s.x), y: plus(s.y), turn: plus(Math.atan2(s.b, s.a)), zoom: zoomOf(Math.hypot(s.a, s.b)), cut: false };
      const answer = answerOf();
      last = { index, seconds, box: now.box, answer };
      return { ...answer };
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
 * The scene's speed and the dimming of one run (FX-55). `see({ x, y, turn, zoom, cut }, info, height, width)` takes a new
 * frame's answer from the follow (`at`'s total in pixels, with its turn and zoom, 0 and 1 where they are left out, and its
 * step's `cut`), the frame's `info` ({ index, seconds, repeat }) and the frame's height and width (16 / 9 of the height
 * where it is left out), and returns { x, y, speed, cut }:
 * - `speed` is how far the frame's four corners have moved since the kept answer about SPAN seconds earlier (the latest at
 *   least SPAN before it, or the earliest kept where fewer than SPAN seconds are kept), the mean of the four lengths, over
 *   the seconds between them and the height: 0 on the run's first frame. Each corner's move is the change of the shift plus
 *   the change of the map [a -b; b a] times the corner about the middle (FX-72), so that equal answers give exactly 0 and a
 *   shift alone gives exactly its own length: a turn or a zoom counts as a pan does.
 * - The kept answers are cleared where the follow takes a step of 0 for a frame out of order (an index that is not the last
 *   plus 1, or a time behind the last or more than MAX_GAP after it). A cut keeps them: its step is 0 and the total is right.
 * - `d` (read as `motion.d`) starts at 0 and on every new frame goes toward `moving(speed)`, rising by at most dt / TAKE and
 *   falling by at most dt / BACK, dt being the seconds since the last new frame, never under 0.
 * - A redraw (`info.repeat` true) returns what the frame before returned and changes nothing.
 */
export function createMotion() {
  let kept = []; // { seconds, x, y, a, b }, oldest first
  let last = null; // { index, seconds, moved }
  let d = 0;
  return {
    get d() { return d; },
    see({ x, y, turn = 0, zoom = 1, cut = false }, info = {}, height = 1, width = (height * 16) / 9) {
      if (info?.repeat === true) return last ? { ...last.moved } : { ...STILL };
      const index = info?.index ?? 0;
      const seconds = info?.seconds ?? 0;
      const next = last && index === last.index + 1 && seconds >= last.seconds && seconds - last.seconds <= MAX_GAP;
      if (!next) kept = [];
      const map = mapOf({ x, y, turn, zoom });
      kept.push({ seconds, x, y, a: map.a, b: map.b });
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
      let speed = 0;
      if (span > 0 && height > 0) {
        const dx = x - then.x;
        const dy = y - then.y;
        const da = map.a - then.a;
        const db = map.b - then.b;
        const corner = (u, v) => Math.hypot(dx + (da * u - db * v), dy + (db * u + da * v));
        const hw = width / 2;
        const hh = height / 2;
        // Summed in pairs, so that four equal lengths give exactly their own.
        const mean = (corner(-hw, -hh) + corner(hw, -hh) + (corner(-hw, hh) + corner(hw, hh))) / 4;
        speed = plus(mean / span / height);
      }
      const dt = last ? Math.max(0, seconds - last.seconds) : 0;
      const target = moving(speed);
      d = target > d ? Math.min(target, d + dt / TAKE) : Math.max(target, d - dt / BACK);
      const moved = { x: plus(x), y: plus(y), speed, cut: Boolean(cut) };
      last = { index, seconds, moved };
      return { ...moved };
    },
  };
}
