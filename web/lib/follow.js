// How far the scene has moved on the screen (FX-45): the one shift of the whole picture from one frame to the next,
// summed over a clip, so that a thing put on a wall (apparitions, projections) can move with the wall when the camera
// moves. Every figure here is guessed.
//
// - `stepBetween(before, now)` is a pure function of two small pictures of light ({ w, h, lum }, rows from the top),
//   for Node as well as the page. It returns { x, y, cut }: the shift, in small pixels, x to the right and y down, that
//   carries `before` onto `now` (a point of the scene at p in `before` is at p + (x, y) in `now`).
//   - Each picture is taken as the square root of its light (so that a lit window does not drown a dim wall), less the
//     two pictures' mean, over their spread (the mean distance from the mean).
//   - A search by whole small pixels from coarse to fine: the pictures are halved until they are under 24 rows, every
//     shift out to 0.1 of the height (and one more) is tried on the smallest, and each finer level tries the shifts
//     one either side of twice the one found. A shift costs the mean over the overlap of each pixel's difference, held
//     to at most HELD, so that a part that moves on its own adds at most its share and does not drag the answer.
//   - Then REFINE steps of Lucas-Kanade on the full small picture: the shift that best explains the differences by the
//     picture's own gradients, each pixel weighed down by its difference (a Cauchy weight, at CAUCHY times the median
//     difference), held within 1.5 small pixels of the whole shift.
//   - A cut: the mean difference at the shift found is over CUT of the spread; the step is then 0.
//   - A picture under 16 small pixels either way, or with almost no contrast (a spread under FLAT), gives a step of 0
//     and is not a cut. No answer is NaN, and a zero is +0.
// - `createFollow(gpu)` keeps the clip's total: `at(input, width, height, info)` returns { x, y }, in pixels, how far
//   the scene has moved since the first frame it was handed. A camera that pans right moves the scene left: x falls.
//   The small picture is the frame's linear light, box-averaged over `round(height / 96)` pixels, drawn in one pass and
//   read back once a frame. A step is 0 on the first frame, on a frame that is not the next one (an index that is not
//   the last plus 1, or a time behind the last frame's or more than MAX_GAP seconds after it) and on a cut. A redraw
//   (`info.repeat` true) returns what the frame returned before and keeps nothing new. It uses no random number.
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

/** The whole shift of least held cost among those from (cx, cy) out to `r` either way; ties go to the smaller shift. */
function search(a, b, cx, cy, r) {
  let best = null;
  for (let dy = cy - r; dy <= cy + r; dy++) {
    for (let dx = cx - r; dx <= cx + r; dx++) {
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

/** Steps of Lucas-Kanade from the whole shift (dx, dy): the shift that explains the differences by the gradients of
 *  `b`, each pixel weighed down by its difference. */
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
        const r = bilinear(b, X, Y) - a.v[y * w + x];
        residuals[count++] = Math.abs(r);
        at.push(x, y, r);
      }
    }
    if (count < 16) break;
    const sorted = residuals.subarray(0, count).slice().sort();
    const scale = Math.max(CAUCHY * sorted[count >> 1], 1e-3);
    let xx = 0;
    let xy = 0;
    let yy = 0;
    let bx = 0;
    let by = 0;
    for (let k = 0; k < at.length; k += 3) {
      const X = at[k] + sx;
      const Y = at[k + 1] + sy;
      const r = at[k + 2];
      const u = bilinear(gx, X, Y);
      const v = bilinear(gy, X, Y);
      const q = r / scale;
      const weight = 1 / (1 + q * q);
      xx += weight * u * u;
      xy += weight * u * v;
      yy += weight * v * v;
      bx += weight * u * r;
      by += weight * v * r;
    }
    const det = xx * yy - xy * xy;
    if (!(det > 1e-9 * (xx + yy) * (xx + yy)) || !(det > 0)) break;
    const ux = -(yy * bx - xy * by) / det;
    const uy = -(xx * by - xy * bx) / det;
    if (!Number.isFinite(ux) || !Number.isFinite(uy)) break;
    sx = Math.min(Math.max(sx + ux, dx - 1.5), dx + 1.5);
    sy = Math.min(Math.max(sy + uy, dy - 1.5), dy + 1.5);
    if (Math.abs(ux) < 1e-4 && Math.abs(uy) < 1e-4) break;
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
  const a = scaled(ra, (ra.mean + rb.mean) / 2, (ra.spread + rb.spread) / 2);
  const b = scaled(rb, (ra.mean + rb.mean) / 2, (ra.spread + rb.spread) / 2);
  // The levels, from the full small picture to the smallest of under 24 rows (and at least 8 either way).
  const levels = [[a, b]];
  while (levels[levels.length - 1][0].h >= 24 && levels[levels.length - 1][0].w >= 16) {
    const [p, q] = levels[levels.length - 1];
    levels.push([halve(p), halve(q)]);
  }
  const top = levels.length - 1;
  const reach = Math.max(1, Math.round(REACH * h));
  let found = search(levels[top][0], levels[top][1], 0, 0, Math.ceil(reach / 2 ** top) + 1);
  for (let l = top - 1; l >= 0; l--) found = search(levels[l][0], levels[l][1], 2 * found.dx, 2 * found.dy, 1);
  if (!(found.plain <= CUT)) return { x: 0, y: 0, cut: true };
  const { x, y } = refine(soften(a), soften(b), found.dx, found.dy);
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

/** A follow for one effect: `at(input, width, height, info)` returns { x, y }, the scene's total move in pixels. */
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
