// Peripheral information misinterpretation (FX-61), a page prototype (HK-02): now and then a dark thing at the edge of the
// view is taken for something else, a head and shoulders or a spider, and turns back into what it is. Built to the Effect
// Index's entry (https://effectindex.com/effects/peripheral-information-misinterpretation): things at the edge of sight
// read as something else until they are looked at. Designed from a second model's design 2A (docs/exchange/
// 044-tune-and-design-the-five-drafts.reply.md, part D). Every figure here is guessed; nobody has rated it.
//
// When: a `Schedule` of blinks.js with this effect's own seed, gaps of `every` seconds made up to UNEVEN of itself longer
// or shorter, never under `1 + hold + snap + 0.5` seconds (so that one misreading ends before the next starts), the first
// at `min(every / 2, 1.5)` seconds (`startsOf` gives the starts).
//
// Where: on the first frame drawn in a misreading the module reads the scene's coarse light (`coarseLightOf` of
// apparitions.js) and looks at every window of k by k whole cells (k from the cells in 0.08 of the height to those in 0.25
// of it) that lies wholly in the frame with every cell's middle outside the clear ellipse (`clear` of the half-width across
// and of the half-height down, round the middle). A window's score is its mean light over the mean of its ring (the one-cell
// border round it, clipped at the frame's edge), each with FLOOR added. A window qualifies when its score is at most RATIO,
// and not within AWAY of the height of the middle of the misreading drawn before it in this clip. The hash chooses among the
// qualifying windows of the largest side among those whose score is at most NEAR times the lowest (`windowOf`). [Until
// 2026-12-07 it ranked them by the mean, and then by the score alone; the grid's blur makes windows of every side over a
// dark thing score alike, and an inner window won, drawing the shape on black.] None qualifies: no misreading this time.
// FX-67: with `sharp` above 0 a window qualifies only if the frame, read finely round it (the window and its ring), has an
// edge on three of the four sides of its middle (SIDES). On each side, among the steps of light that are lighter away
// from the middle, the greatest over its cells of the lesser of a cell's step over FINE of the height and its step over
// BROAD is at least `sharp` of the side's greatest step over BROAD (`stepsOf`, `sharpnessOf`). The dark edge's smoke is
// soft and does not pass, nor do the thin lines of a floor in it; a thing in the scene with an edge does. With `sharp`
// above 0 a window whose ring does not lie wholly in the frame is left out as well: the smoke is thickest at the borders. With `margin`
// above 0 a spider is held off all four borders, not only the top and bottom, its longest legs drawn shorter, to no less
// than SHORTEST of the
// side, where that lets it stand (`capOf`); a head and shoulders is held off the top and bottom only, as FX-65 left it.
//
// What: by the hash, a spider (share `legs`), else a figure (`shapeOf`), drawn as a shape of coverage 0 to 1 over the window:
// - a figure: shoulders across the window's width at its top, a neck, and a head of 0.35 of the side across, its middle 0.3
//   of the side above the shoulders: someone crouched or half behind the thing. The shoulders fade into the thing below.
// - a spider: 4 to 8 legs from the window's middle, each bent once at a knee, reaching 0.6 to 1.2 of the side, tapering,
//   and (FX-69) a body of two round parts in a line along the spider's own vertical, a smaller front up the frame and a
//   larger back down it, sized from the window's side and the legs' width so that it shows past the legs' hips (`bodyOf`).
//   It holds still while a leg twitches.
// It darkens the scene: out = scene * (1 - 0.9 * amount * shape * envelope * mask) in linear light, where mask is 0 on and
// inside the clear ellipse and rises to 1 over 0.06 / clear of the ellipse's own units outside it. No pixel is moved, and a
// pixel where the product is 0 keeps the input's own numbers.
//
// How long: the envelope rises over RISE seconds (a smooth step), holds `hold` seconds and falls over `snap` (`envelopeOf`).
// While it holds the figure's head shifts once, or one of the spider's legs twitches, by at most MOVE of the height. The
// shape rides with the scene by the session's one follow (`info.moved`, lib/follow.js, WB-52), handed on every frame. Once its middle is carried on
// or inside the clear ellipse it falls at once over `snap` from the level it has then, and never comes back.
//
// A still picture (a render whose info has no `repeat`) draws the misreading on at its seconds, if any, from its own light.
// A frame that is not the next one (a seek, or a fresh clip) forgets the misreading drawn before.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { grainHash } from '../lib/hash.js';
import { movedOf, MAX_GAP } from '../lib/follow.js';
import { Schedule, smooth } from './blinks.js';
import { coarseLightOf } from './apparitions.js';

export const prototype = true;

/** The hash's stream number for this effect's numbers. */
const K = 61;

/** How uneven the gaps are. */
export const UNEVEN = 0.5;
/** The seconds the shape takes to come. */
export const RISE = 1;
/** A window's score is (mean + FLOOR) / (ring + FLOOR): FLOOR keeps a black region from scoring by its noise. */
export const FLOOR = 0.005;
/** A window qualifies when its score is at most this. */
export const RATIO = 0.8;
/** The hash chooses among the qualifying windows whose score is at most this times the lowest. */
export const NEAR = 1.1;
/** A window this near the middle of the misreading before (a part of the height) is left out. */
export const AWAY = 0.2;
/** The smallest and largest window, a part of the height. */
export const SMALLEST = 0.08;
export const LARGEST = 0.25;
/** How far the head shifts or a leg's tip twitches while it holds, a part of the height. */
export const MOVE = 0.01;
/** How much of the scene's light the shape takes at `amount` 1. */
export const DARKEST = 0.9;
/** The most legs a spider has. */
export const LEGS = 8;
/** FX-69: a spider's body. The front's radius is the larger of FRONT_SIDE of the window's side and FRONT_HIP of the hip's
 *  radius (a leg's half-width at the middle), the back's the larger of BACK_SIDE and BACK_HIP; the front's centre is
 *  FRONT_AT of its radius up the spider's vertical from the middle, the back's BACK_AT_FRONT of the front's radius and
 *  BACK_AT_BACK of its own down it. No pixel of the body, its soft edge counted, lies farther from the middle than
 *  BODY_MOST of the side or than `reachOf` counts: where it would, the whole body is drawn smaller to fit. */
export const FRONT_SIDE = 0.06;
export const FRONT_HIP = 1.5;
export const BACK_SIDE = 0.1;
export const BACK_HIP = 2.4;
export const FRONT_AT = 0.2;
export const BACK_AT_FRONT = 0.6;
export const BACK_AT_BACK = 0.6;
export const BODY_MOST = 0.4;
/** A leg's half-width at the middle (the hip's radius) and at the tip, and its soft edge, parts of the height at `thick` 1. */
export const HIP = 0.006;
export const TIP = 0.003;
export const LEG_SOFT = 0.004;
/** FX-67: the fine and broad distances of `stepsOf`, parts of the height, and the least broad step (levels) that counts. */
export const FINE = 0.006;
export const BROAD = 0.03;
export const LEAST_STEP = 4;
/** FX-67: the most lines of the copy the edge read is made from; a larger frame is read from a smaller copy of itself. */
export const READ_LINES = 360;
/** FX-67: on how many of the four sides of a window's middle the frame must have an edge. */
export const SIDES = 3;

/** A number from 0 up to 1 for field `f` of misreading `n`. */
const hashOf = (seed, n, f) => grainHash(n, f, 1, seed, K) / 2 ** 32;

/** The shortest gap from one start to the next: one misreading ends before the next starts. */
export const leastOf = (hold, snap) => RISE + hold + snap + 0.5;

/** The first start. */
export const firstOf = (every) => Math.min(every / 2, 1.5);

/** The starts of the misreadings up to `until` seconds, for seed `seed` and the values { every, hold, snap }. */
export function startsOf(seed, { every, hold, snap }, until) {
  const schedule = new Schedule(seed, K);
  schedule.event(until, every, UNEVEN, leastOf(hold, snap), firstOf(every));
  return schedule.starts.filter((s) => s <= until);
}

/** How much the misreading shows `since` seconds after its start, 0 to 1, as the schedule has it. */
export function envelopeOf(since, hold, snap) {
  if (since < 0 || since >= RISE + hold + snap) return 0;
  if (since < RISE) return smooth(since / RISE);
  if (since <= RISE + hold) return 1;
  return 1 - smooth((since - RISE - hold) / snap);
}

/** Where a point is in the clear ellipse's own units: 1 on its edge. */
export function ellipseAt(x, y, width, height, clear) {
  const a = (clear * width) / 2;
  const b = (clear * height) / 2;
  return Math.hypot((x - width / 2) / a, (y - height / 2) / b);
}

/**
 * The window of misreading `n` over the coarse light `grid` ({ w, h, step, lum }, rows from the top) of a frame of `width`
 * by `height`: { x, y, s, mean, ring, score, cap, sharpness } (its middle and side in pixels; `cap`, a spider's longest
 * reach in sides where its legs are drawn shorter, and `sharpness`, since FX-67, null where none or not asked for), or
 * null where none qualifies. `before` is the middle of the misreading drawn before it in this clip ({ x, y } in pixels), or
 * null. The last argument places it (FX-65, FX-67): `ground`, `margin`, `shape`, `thick`, `sharp`, and `steps`, the
 * frame's `stepsOf`, which `sharp` needs.
 */
export function windowOf(grid, n, seed, width, height, clear, before = null, { ground = 0, margin = 0, shape = null, thick = 1, sharp = 0, steps = null } = {}) {
  const { w, h, step, lum } = grid;
  const kMin = Math.max(1, Math.ceil((SMALLEST * height) / step - 1e-9));
  const kMax = Math.floor((LARGEST * height) / step + 1e-9);
  // Each cell's middle outside the ellipse, and sums for the windows' means.
  const outside = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) outside[j * w + i] = ellipseAt((i + 0.5) * step, (j + 0.5) * step, width, height, clear) > 1 ? 1 : 0;
  const sum = new Float64Array((w + 1) * (h + 1)); // sums of light over [0, i) by [0, j)
  const out = new Int32Array((w + 1) * (h + 1)); // and of cells inside the ellipse
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const at = (j + 1) * (w + 1) + (i + 1);
    sum[at] = lum[j * w + i] + sum[at - 1] + sum[at - (w + 1)] - sum[at - (w + 2)];
    out[at] = (1 - outside[j * w + i]) + out[at - 1] + out[at - (w + 1)] - out[at - (w + 2)];
  }
  const box = (table, i0, j0, i1, j1) => table[j1 * (w + 1) + i1] - table[j0 * (w + 1) + i1] - table[j1 * (w + 1) + i0] + table[j0 * (w + 1) + i0];
  const found = [];
  for (let k = kMin; k <= kMax; k++) {
    for (let j = 0; j + k <= h && (j + k) * step <= height; j++) {
      for (let i = 0; i + k <= w && (i + k) * step <= width; i++) {
        if (box(out, i, j, i + k, j + k) > 0) continue;
        const mean = box(sum, i, j, i + k, j + k) / (k * k);
        const i0 = Math.max(i - 1, 0), j0 = Math.max(j - 1, 0), i1 = Math.min(i + k + 1, w), j1 = Math.min(j + k + 1, h);
        const cells = (i1 - i0) * (j1 - j0) - k * k;
        if (cells <= 0) continue;
        const ring = (box(sum, i0, j0, i1, j1) - box(sum, i, j, i + k, j + k)) / cells;
        const score = (mean + FLOOR) / (ring + FLOOR);
        if (!(score <= RATIO)) continue;
        const x = (i + k / 2) * step;
        const y = (j + k / 2) * step;
        if (before && Math.hypot(x - before.x, y - before.y) <= AWAY * height) continue;
        // FX-65: no part of the shape, its reach counted, within `margin` of the height of the top or bottom border. FX-67: a
        // spider's within it of any of the four borders, its longest legs drawn shorter where that lets it stand (`cap`).
        let cap = null;
        if (margin > 0 && shape) {
          if (shape.kind === 'spider') {
            cap = capOf(shape, x, y, k * step, width, height, margin, thick);
            if (cap === false) continue;
          } else {
            const [up, down] = reachOf(shape, k * step, height, thick);
            if (y - up < margin * height || y + down > height - margin * height) continue;
          }
        }
        // FX-67: the edge of a thing, not the edge's smoke: the sharpest step round the window (`steps`, `stepsOf`) is at
        // least `sharp` of its broad step.
        // and its ring lies wholly in the frame: the edge's smoke is thickest at the borders, and a thing cut by one shows no
        // edge on that side.
        if (sharp > 0 && steps && (i < 1 || j < 1 || i + k + 1 > w || j + k + 1 > h || (i + k + 1) * step > width || (j + k + 1) * step > height)) continue;
        const sharpness = sharp > 0 && steps ? sharpnessOf(steps, i - 1, j - 1, i + k + 1, j + k + 1, i + k / 2, j + k / 2) : null;
        if (sharpness !== null && sharpness < sharp) continue;
        // FX-65: the ground the shape grows into is at least `ground` (linear light): the cells it reaches, the window left out.
        if (ground > 0 && shape) {
          const g = groundOf(cap === null ? shape : capped(shape, cap), i, j, k);
          const gi0 = Math.max(g[0], 0), gj0 = Math.max(g[1], 0), gi1 = Math.min(g[2], w), gj1 = Math.min(g[3], h);
          const inner = Math.max(0, Math.min(i + k, gi1) - Math.max(i, gi0)) * Math.max(0, Math.min(j + k, gj1) - Math.max(j, gj0));
          const area = Math.max(0, gi1 - gi0) * Math.max(0, gj1 - gj0) - inner;
          if (area <= 0) continue;
          const own = inner > 0 ? box(sum, Math.max(i, gi0), Math.max(j, gj0), Math.min(i + k, gi1), Math.min(j + k, gj1)) : 0;
          if ((box(sum, gi0, gj0, gi1, gj1) - own) / area < ground) continue;
        }
        found.push({ x, y, s: k * step, mean, ring, score, cap, sharpness });
      }
    }
  }
  if (found.length === 0) return null;
  const lowest = Math.min(...found.map((f) => f.score));
  const band = found.filter((f) => f.score <= NEAR * lowest);
  const largest = Math.max(...band.map((f) => f.s));
  const near = band.filter((f) => f.s === largest);
  return near[Math.min(Math.floor(hashOf(seed, n, 0) * near.length), near.length - 1)];
}

/** Shape `shape` with no leg reaching more than `cap` sides from the middle (FX-67). */
export function capped(shape, cap) {
  return { ...shape, legs: shape.legs.map((l) => ({ ...l, reach: Math.min(l.reach, cap) })) };
}

/** The shortest reach of a spider's leg that `shapeOf` gives, in sides: legs are shortened no further (FX-67). */
export const SHORTEST = 0.6;

/**
 * FX-67: for a spider of shape `shape` round (x, y) in a window of side `s`, held `margin` of the height off all four
 * borders: null where its legs reach no nearer than that, the longest reach in sides its legs may keep where shortening
 * the longest of them to no less than SHORTEST lets it stand, and false where even that does not.
 */
export function capOf(shape, x, y, s, width, height, margin, thick = 1) {
  const [out] = reachOf(shape, s, height, thick);
  const longest = Math.max(...shape.legs.map((l) => l.reach));
  const extra = out - longest * s; // the leg's width, its soft edge and one move
  const room = Math.min(x, width - x, y, height - y) - margin * height - extra;
  if (room >= longest * s) return null;
  return room >= SHORTEST * s ? room / s : false;
}

/**
 * FX-67: the steps of the frame's light (`lum`, levels 0 to 255, `w` by `h`, rows from the top) as the coarse grid's cells
 * of `step` pixels hold them. At each pixel the mean light of a box of FINE of the height a side is taken FINE of the
 * height to either side of it, across and down, and the difference is a step; the same with boxes BROAD of the height to
 * either side is a broad step. Each cell keeps its greatest step of each of four kinds, lighter to the right, to the
 * left, below and above, fine and broad (`fine` and `broad`, each { right, left, below, above }). A soft ramp, as the edge's
 * smoke has, gives a fine step well under its broad one; an edge gives the two alike. `cw` by `ch` cells (by default as
 * many as `step` makes of the picture): a picture read smaller than the frame keeps the frame's grid, its step scaled.
 */
export function stepsOf(lum, w, h, step, cw = Math.ceil(w / step), ch = Math.ceil(h / step)) {
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (y + 1) * (w + 1) + x + 1;
    sum[at] = lum[y * w + x] + sum[at - 1] + sum[at - (w + 1)] - sum[at - (w + 2)];
  }
  const r = Math.max(1, Math.round((FINE * h) / 2));
  const meanAt = (x, y) => {
    const x0 = x - r, y0 = y - r, x1 = x + r + 1, y1 = y + r + 1;
    return (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((2 * r + 1) * (2 * r + 1));
  };
  const fine = Math.max(1, Math.round(FINE * h));
  const broad = Math.max(fine + 1, Math.round(BROAD * h));
  const steps = (d) => {
    const most = { right: new Float64Array(cw * ch), left: new Float64Array(cw * ch), below: new Float64Array(cw * ch), above: new Float64Array(cw * ch) };
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
      const c = Math.min(Math.floor(y / step), ch - 1) * cw + Math.min(Math.floor(x / step), cw - 1);
      if (x - d - r >= 0 && x + d + r < w) {
        const v = meanAt(x + d, y) - meanAt(x - d, y);
        if (v > most.right[c]) most.right[c] = v;
        if (-v > most.left[c]) most.left[c] = -v;
      }
      if (y - d - r >= 0 && y + d + r < h) {
        const v = meanAt(x, y + d) - meanAt(x, y - d);
        if (v > most.below[c]) most.below[c] = v;
        if (-v > most.above[c]) most.above[c] = -v;
      }
    }
    return most;
  };
  return { w: cw, h: ch, fine: steps(fine), broad: steps(broad) };
}

/**
 * FX-67: how sharp the edge of a dark thing round the middle (mi, mj) (in cells) is, over the cells [i0, i1) by [j0, j1) of
 * `steps` (`stepsOf`), on its sharpest side. Each of its four sides is read alone: to its left, the cells left of the
 * middle and the steps lighter to the left; to its right, above and below the same way. A side's sharpness is the greatest,
 * over its cells, of the lesser of a cell's fine and broad step, as a part of the side's greatest broad step (0 where that
 * is under LEAST_STEP levels): an edge gives a fine step as large as the broad step in its own cell, a soft ramp gives a
 * smaller one, and a thin line, which has a fine step and next to no broad one, gives little. The
 * SIDES-th sharpest of the four is returned: a dark thing in the window has an edge on all four sides or runs on past it on
 * one (a door, a post), and something darker beside the window, whose own edges reach the window's ring at its corners,
 * gives two.
 */
export function sharpnessOf(steps, i0, j0, i1, j1, mi, mj) {
  const ways = { left: [0, 0], right: [0, 0], above: [0, 0], below: [0, 0] };
  for (let j = Math.max(j0, 0); j < Math.min(j1, steps.h); j++) for (let i = Math.max(i0, 0); i < Math.min(i1, steps.w); i++) {
    const c = j * steps.w + i;
    const here = [];
    if (i + 0.5 <= mi) here.push('left');
    if (i + 0.5 >= mi) here.push('right');
    if (j + 0.5 <= mj) here.push('above');
    if (j + 0.5 >= mj) here.push('below');
    for (const way of here) {
      ways[way][0] = Math.max(ways[way][0], Math.min(steps.fine[way][c], steps.broad[way][c]));
      ways[way][1] = Math.max(ways[way][1], steps.broad[way][c]);
    }
  }
  const each = Object.values(ways).map(([fine, broad]) => (broad > LEAST_STEP ? fine / broad : 0)).sort((a, b) => b - a);
  return each[SIDES - 1];
}

/**
 * How far shape `shape` (`shapeOf`) reaches above and below its window's middle, in pixels, for a window of side `s` in a
 * frame `height` high whose legs are `thick` times today's (FX-65): its outline, its soft edge and its one move counted.
 * A figure's head stands 0.3 of the side above the window's top and is 0.155 / 0.85 of the side high either side of its
 * middle; its body fades out by the window's middle. A spider's legs reach their longest `reach` of the side from the middle.
 */
export function reachOf(shape, s, height, thick = 1) {
  const moved = MOVE * height;
  if (shape.kind === 'figure') return [0.5 * s + 0.3 * s + (0.155 / 0.85) * s + 0.5 * moved + 0.02 * height, 0];
  const longest = Math.max(...shape.legs.map((l) => l.reach));
  const out = longest * s + HIP * height * thick + 0.008 * height + moved;
  return [out, out];
}

/**
 * FX-69: a spider's body round its middle (x, y), in a window of side `s` (pixels) in a frame `height` high, its legs
 * `thick` times today's: { front: { x, y, r }, back: { x, y, r }, scale } in pixels, rows from the top. Its axis is the
 * spider's own vertical, (-sin turn, cos turn), the front up the frame and the back down it. `scale` is 1, or less where
 * the body was drawn smaller to stay within BODY_MOST of the side and `reachOf` of the middle. A pure function.
 */
export function bodyOf(shape, x, y, s, height, thick = 1) {
  const hip = HIP * height * thick;
  const soft = LEG_SOFT * height;
  const rf = Math.max(FRONT_SIDE * s, FRONT_HIP * hip);
  const rb = Math.max(BACK_SIDE * s, BACK_HIP * hip);
  const up = FRONT_AT * rf;
  const down = BACK_AT_FRONT * rf + BACK_AT_BACK * rb;
  const extent = Math.max(up + rf, down + rb);
  const limit = Math.min(BODY_MOST * s, reachOf(shape, s, height, thick)[1]);
  const scale = extent + soft > limit ? Math.max(0, (limit - soft) / extent) : 1;
  const turn = shape.turn ?? 0;
  const ax = -Math.sin(turn);
  const ay = Math.cos(turn);
  return {
    front: { x: x - ax * up * scale, y: y - ay * up * scale, r: rf * scale },
    back: { x: x + ax * down * scale, y: y + ay * down * scale, r: rb * scale },
    scale,
  };
}

/**
 * The cells (i0, j0, i1, j1, ends left out) of the ground that shape `shape` grows into from the window of k by k cells at
 * (i, j): for a figure, the cells above the window up to its head's top, as wide as the window; for a spider, the square its
 * longest leg reaches round the middle (FX-65). The caller leaves the window's own cells out.
 */
export function groundOf(shape, i, j, k) {
  if (shape.kind === 'figure') return [i, j - Math.ceil(0.5 * k), i + k, j];
  const grow = Math.ceil((Math.max(...shape.legs.map((l) => l.reach)) - 0.5) * k);
  return [i - grow, j - grow, i + k + grow, j + k + grow];
}

/**
 * What misreading `n` is taken for: { kind: 'spider' | 'figure', legs: [{ angle, reach, knee, bend }] (a spider's, reach in
 * sides), twitch: { at, leg, sign } (seconds into the hold), head: { at, dx, dy } (a figure's shift, parts of MOVE) }.
 */
export function shapeOf(seed, n, legs) {
  const kind = hashOf(seed, n, 1) < legs ? 'spider' : 'figure';
  const count = 4 + Math.min(Math.floor(hashOf(seed, n, 2) * 5), 4);
  const turn = 0.5 * (hashOf(seed, n, 3) - 0.5); // a small turn of the whole spider (radians)
  const list = [];
  for (let l = 0; l < count; l++) {
    // Half the legs to each side, spread from 55 degrees above the level to 55 below; each knee bends toward the floor of
    // its side (the tip turns down and outward), as a spider's legs do.
    const right = l % 2 === 0;
    const onSide = Math.floor(l / 2);
    const perSide = right ? Math.ceil(count / 2) : Math.floor(count / 2);
    const spread = perSide > 1 ? onSide / (perSide - 1) : 0.5;
    const lift = ((-55 + 110 * spread + 12 * (hashOf(seed, n, 10 + l) - 0.5)) * Math.PI) / 180;
    const base = right ? lift : Math.PI - lift;
    list.push({
      angle: base + turn,
      reach: 0.6 + 0.6 * hashOf(seed, n, 20 + l),
      knee: 0.4 + 0.2 * hashOf(seed, n, 30 + l),
      bend: (right ? 1 : -1) * (0.45 + 0.35 * hashOf(seed, n, 50 + l)),
    });
  }
  const headAngle = Math.PI * (0.15 + 0.7 * hashOf(seed, n, 5)); // a shift aside and a little down
  return {
    kind,
    legs: list,
    turn,
    twitch: { at: 0.2 + 0.5 * hashOf(seed, n, 6), leg: Math.min(Math.floor(hashOf(seed, n, 7) * count), count - 1), sign: hashOf(seed, n, 8) < 0.5 ? -1 : 1 },
    head: { at: 0.2 + 0.5 * hashOf(seed, n, 6), dx: Math.cos(headAngle) * (hashOf(seed, n, 9) < 0.5 ? -1 : 1), dy: Math.sin(headAngle) * 0.5 },
  };
}

/** The head's shift (pixels) `t` seconds into the hold: it moves once, over 0.15 seconds, and stays. */
export function headShift(shape, t, height) {
  const p = smooth((t - shape.head.at) / 0.15);
  return [MOVE * height * shape.head.dx * p, MOVE * height * shape.head.dy * p];
}

/** The twitching leg's turn (radians) `t` seconds into the hold: out and back over 0.2 seconds, its tip at most MOVE of the
 *  height from where it was. */
export function legTurn(shape, t, height, side) {
  const u = (t - shape.twitch.at) / 0.2;
  if (u <= 0 || u >= 1) return 0;
  const leg = shape.legs[shape.twitch.leg];
  return (shape.twitch.sign * Math.sin(Math.PI * u) * MOVE * height) / (leg.reach * side);
}

/** For the tests: the misreading drawn in the last frame, { number, start, x, y, s, kind, envelope, sharpness (FX-67, its
 *  window's `sharpnessOf`, null without `sharp`), body (FX-69, a spider's `bodyOf`, null for a figure) }, or null; and `decided` (HK-22), the misreading decided in the last
 *  frame, { number, found } (`found` true where a window was found), or null where the frame decided none. */
export const seen = { drawn: null, timing: null, decided: null };

const FRAGMENT = `
uniform sampler2D uImage;
uniform vec3 uMiddle;     // the window's middle (pixels, rows from the top) and its side (pixels)
uniform int uKind;        // 0 a figure, 1 a spider
uniform vec2 uHead;       // the head's shift (pixels)
uniform vec2 uCentre;     // the clear ellipse's middle (pixels)
uniform vec2 uAxes;       // and its half-axes (pixels)
uniform float uOuter;     // where the mask reaches 1, in the ellipse's units
uniform float uStrength;  // DARKEST * amount * envelope
uniform float uSoft;      // the figure's soft edge (pixels)
uniform float uLegSoft;   // a leg's soft edge (pixels)
uniform vec2 uLegWidth;   // a leg's half-width at the body and at the tip (pixels)
uniform int uLegCount;
uniform vec3 uFront;      // FX-69: a spider's body, its front's and back's centres and radii (pixels)
uniform vec3 uBack;
${Array.from({ length: LEGS }, (_, l) => `uniform vec2 uKnee${l};\nuniform vec2 uFoot${l};`).join('\n')}
out vec4 outColour;
${COLOUR_GLSL}

float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float cover(float d, float e) {
  return 1.0 - smoothstep(-e, e, d);
}
float leg(vec2 p, vec2 hip, vec2 knee, vec2 foot) {
  float upper = length(knee - hip);
  float lower = length(foot - knee);
  float mid = mix(uLegWidth.x, uLegWidth.y, upper / max(upper + lower, 1e-3));
  return min(sdTaper(p, hip, knee, uLegWidth.x, mid), sdTaper(p, knee, foot, mid, uLegWidth.y));
}

void main() {
  vec3 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec2 p = gl_FragCoord.xy;
  float r = length((p - uCentre) / uAxes);
  float mask = smoothstep(1.0, uOuter, r);
  if (mask <= 0.0) {
    outColour = vec4(texel, 1.0);
    return;
  }
  vec2 m = uMiddle.xy;
  float s = uMiddle.z;
  float shape = 0.0;
  if (uKind == 0) {
    // Rows count down: the top of the window is m.y - s / 2.
    float top = m.y - 0.5 * s;
    // Shoulders that slope from the neck's foot to the window's sides, rounded at their ends.
    float d = sdTaper(p, vec2(m.x - 0.4 * s, top + 0.14 * s), vec2(m.x, top + 0.05 * s), 0.1 * s, 0.08 * s);
    d = min(d, sdTaper(p, vec2(m.x + 0.4 * s, top + 0.14 * s), vec2(m.x, top + 0.05 * s), 0.1 * s, 0.08 * s));
    // The body under the shoulders, which fades into the thing below.
    d = smin(d, sdTaper(p, vec2(m.x, top + 0.12 * s), vec2(m.x, top + 0.5 * s), 0.44 * s, 0.4 * s), 0.03 * s);
    vec2 head = vec2(m.x, top - 0.3 * s) + uHead;
    d = smin(d, sdTaper(p, vec2(m.x, top), head + vec2(0.0, 0.12 * s), 0.05 * s, 0.045 * s), 0.01 * s);
    d = smin(d, length((p - head) / vec2(0.85, 1.0)) * 0.85 - 0.155 * s, 0.012 * s);
    shape = cover(d, uSoft) * (1.0 - smoothstep(top + 0.2 * s, top + 0.5 * s, p.y));
  } else {
    float d = 1e6;
    ${Array.from({ length: LEGS }, (_, l) => `if (uLegCount > ${l}) d = min(d, leg(p, m, uKnee${l}, uFoot${l}));`).join('\n    ')}
    d = min(d, length(p - uFront.xy) - uFront.z);
    d = min(d, length(p - uBack.xy) - uBack.z);
    shape = cover(d, uLegSoft);
  }
  float take = uStrength * shape * mask;
  if (take <= 0.0) {
    outColour = vec4(texel, 1.0);
    return;
  }
  vec3 lin = srgbToLinear(texel) * (1.0 - take);
  outColour = vec4(clamp(linearToSrgb(lin), 0.0, 1.0), 1.0);
}`;

// FX-67: a smaller copy of the frame, each pixel the mean of the block of the frame it covers (`uScale` frame pixels a
// pixel, at most SHRINK_MOST across), for the edge read.
const SHRINK_MOST = 8;
const SHRINK = `
uniform sampler2D uImage;
uniform vec2 uScale;
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uImage, 0);
  vec2 from = floor((gl_FragCoord.xy - 0.5) * uScale);
  vec2 to = max(floor((gl_FragCoord.xy + 0.5) * uScale), from + 1.0);
  vec3 sum = vec3(0.0);
  float n = 0.0;
  for (int j = 0; j < ${SHRINK_MOST}; j++) {
    for (int i = 0; i < ${SHRINK_MOST}; i++) {
      vec2 at = from + vec2(float(i), float(j));
      if (at.x < to.x && at.y < to.y) {
        sum += texelFetch(uImage, clamp(ivec2(at), ivec2(0), size - 1), 0).rgb;
        n += 1.0;
      }
    }
  }
  outColour = vec4(sum / max(n, 1.0), 1.0);
}`;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0);
}`;

export default {
  name: 'peripheral-information-misinterpretation',
  // WB-52: it takes the session's one follow (lib/render.js), as `info.moved`.
  follows: true,
  prototype,
  index: 'https://effectindex.com/effects/peripheral-information-misinterpretation',
  title: 'Peripheral information misinterpretation',
  summary:
    'Now and then a dark thing at the edge of the view is taken for something else for a few seconds: a head and shoulders behind it, or a spider on it, a dark body and its legs. The scene shows through, nothing is moved, and the middle of the view is never touched; a thing carried toward the middle turns back at once. Drawn by the page\'s own code; every figure is guessed.',
  flicker: false,
  built_to: 'the Effect Index\'s entry: things at the edge of sight taken for something else until they are looked at',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How dark the shape is: at 1 it takes nine tenths of the light where it is whole. 0 draws nothing.', strength: true },
    { name: 'clear', low: 0.25, high: 0.75, default: 0.5, does: 'The size of the middle of the view where nothing is misread, an ellipse this part of the width across and of the height down.', steady: true },
    { name: 'every', low: 3, high: 30, default: 9, does: 'The seconds from one misreading to the next, made up to half of itself longer or shorter.', steady: true },
    { name: 'hold', low: 0.5, high: 4, default: 1.8, does: 'How long a misreading holds once it has come, in seconds.', steady: true },
    { name: 'snap', low: 0.08, high: 0.5, default: 0.2, does: 'How quickly a misreading turns back into what it is, in seconds.', steady: true },
    { name: 'legs', low: 0, high: 1, default: 0.4, does: 'The share of misreadings that are a spider; the rest are a head and shoulders.', steady: true },
    { name: 'ground', low: 0, high: 0.2, default: 0, does: 'The least light (linear) of the ground a shape grows into, the window left out: a dark thing on ground darker than this is not misread. 0 asks for none (FX-65).', steady: true },
    { name: 'margin', low: 0, high: 0.1, default: 0, does: 'How near the top or bottom border a shape may reach, a part of the height (FX-65), and a spider any of the four borders, its longest legs drawn shorter, to no less than 0.6 of the window\'s side, where that lets it stand (FX-67). 0 asks for none.', steady: true },
    { name: 'thick', low: 1, high: 4, default: 1, does: 'How thick a spider\'s legs are, times their width at 1 (0.006 of the height at the body, 0.003 at the tip) (FX-65).', steady: true },
    { name: 'sharp', low: 0, high: 1, default: 0, does: 'How sharp the edge round a dark thing must be for it to be misread (and, above 0, the window\'s ring lies wholly in the frame), on three of the four sides of the window\'s middle: among the steps of light within the window and its ring on that side that are lighter away from the middle, the greatest, cell by cell, of the lesser of the step over 0.006 of the height and the step over 0.03 of it, as a part of the side\'s greatest step over 0.03 of it. Over an even wall the dark edge\'s smoke stayed under 0.4; a hard edge comes near 1. 0 asks for none (FX-67).', steady: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const draw = gpu.program('peripheral-information-misinterpretation/draw', FRAGMENT);
    const copy = gpu.program('peripheral-information-misinterpretation/copy', COPY);
    const shrink = gpu.program('peripheral-information-misinterpretation/shrink', SHRINK);
    const coarseLight = coarseLightOf(gpu);
    const schedule = new Schedule(seed, K);
    let moved = { x: 0, y: 0 }; // the scene's move of the last frame, the session's follow's (`info.moved`)
    let last = null; // { index, seconds } of the last new frame
    let kept = null; // { number, window, at, falling: { from, level } | null } of the misreading being drawn
    let before = null; // { x, y, at } of the misreading drawn before it, where it was last drawn

    /** FX-67: the steps of the frame's light (`stepsOf`), read from `input` (copied first, since an uploaded picture has no
     *  framebuffer to read). Only on the first frame of a misreading, and only with `sharp` above 0. */
    function stepsOfInput(input, width, height, step) {
      const t0 = performance.now();
      // A frame over READ_LINES lines is read as a copy READ_LINES high, each pixel the mean of the block it covers, its
      // shape kept; the grid's step is scaled to match. FINE and BROAD are parts of the height, so the reading is of the
      // same kind (a frame of READ_LINES lines or fewer is read as it is).
      const scale = height > READ_LINES ? READ_LINES / height : 1;
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      const copied = gpu.acquire(w, h, 'rgba8');
      if (scale === 1) gpu.pass({ program: copy, inputs: { uImage: input }, target: copied });
      else gpu.pass({ program: shrink, inputs: { uImage: input }, uniforms: { uScale: [width / w, height / h] }, target: copied });
      const bytes = gpu.readback(copied);
      gpu.release(copied);
      const t1 = performance.now();
      const lum = new Float32Array(w * h);
      for (let k = 0; k < lum.length; k++) lum[k] = 0.2126 * bytes[4 * k] + 0.7152 * bytes[4 * k + 1] + 0.0722 * bytes[4 * k + 2];
      const steps = stepsOf(lum, w, h, step * (h / height), Math.ceil(width / step), Math.ceil(height / step));
      seen.timing = { read: t1 - t0, pass: performance.now() - t1, width: w, height: h };
      return steps;
    }

    /** Keeps track of whether this frame follows the last; a frame that does not forgets what was drawn. */
    function see(info) {
      if (info?.repeat === true) return;
      const index = info?.index ?? 0;
      const seconds = info?.seconds ?? 0;
      const next = last && index === last.index + 1 && seconds >= last.seconds && seconds - last.seconds <= MAX_GAP;
      if (!next) {
        kept = null;
        before = null;
      }
      last = { index, seconds };
    }

    return {
      /** For a frame where the effect is off: the scene's move is still kept. */
      observe({ input, info, width, height }) {
        moved = movedOf(info);
        see(info);
      },
      apply({ input, output, values, info, width, height }) {
        moved = movedOf(info);
        seen.drawn = null;
        seen.decided = null;
        const still = info?.repeat === undefined;
        if (!still) see(info);
        const seconds = info?.seconds ?? 0;
        let number = null;
        let start = 0;
        if (values.amount > 0) {
          [number, start] = schedule.event(seconds, values.every, UNEVEN, leastOf(values.hold, values.snap), firstOf(values.every));
          if (envelopeOf(seconds - start, values.hold, values.snap) <= 0) number = null;
        }
        if (number === null) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        let current = still ? null : kept;
        if (current === null || current.number !== number) {
          // A new misreading: the one drawn before it is where it was last drawn, moved with the scene since.
          if (!still && kept && kept.window) before = { x: kept.window.x + moved.x - kept.at.x, y: kept.window.y + moved.y - kept.at.y };
          const grid = coarseLight(input, width, height);
          const near = still || !before ? null : before;
          const sharp = values.sharp ?? 0;
          const placing = { ground: values.ground ?? 0, margin: values.margin ?? 0, shape: shapeOf(seed, number, values.legs), thick: values.thick ?? 1, sharp, steps: sharp > 0 ? stepsOfInput(input, width, height, grid.step) : null };
          current = { number, window: windowOf(grid, number, seed, width, height, values.clear, near, placing), at: moved, falling: null };
          if (!still) kept = current;
          seen.decided = { number, found: current.window !== null };
        }
        const w = current.window;
        if (!w) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const x = w.x + moved.x - current.at.x;
        const y = w.y + moved.y - current.at.y;
        let envelope = envelopeOf(seconds - start, values.hold, values.snap);
        if (!still) {
          if (!current.falling && ellipseAt(x, y, width, height, values.clear) <= 1) current.falling = { from: seconds, level: envelope };
          if (current.falling) envelope = Math.min(envelope, current.falling.level * (1 - smooth((seconds - current.falling.from) / values.snap)));
        }
        const shape = w.cap ? capped(shapeOf(seed, number, values.legs), w.cap) : shapeOf(seed, number, values.legs);
        const thick = values.thick ?? 1;
        const body = shape.kind === 'spider' ? bodyOf(shape, x, y, w.s, height, thick) : null;
        seen.drawn = { number, start, x, y, s: w.s, kind: shape.kind, envelope, sharpness: w.sharpness, body };
        if (!(envelope > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        const held = Math.max(seconds - start - RISE, 0);
        const head = shape.kind === 'figure' ? headShift(shape, held, height) : [0, 0];
        const legs = {};
        shape.legs.forEach((l, i) => {
          const angle = l.angle + (i === shape.twitch.leg ? legTurn(shape, held, height, w.s) : 0);
          const reach = l.reach * w.s;
          const kx = x + Math.cos(angle) * reach * l.knee;
          const ky = y + Math.sin(angle) * reach * l.knee;
          // The foot: the rest of the reach, bent at the knee, so the tip ends `reach` from the middle along a bent leg.
          const fx = kx + Math.cos(angle + l.bend) * reach * (1 - l.knee);
          const fy = ky + Math.sin(angle + l.bend) * reach * (1 - l.knee);
          legs[`uKnee${i}`] = [kx, ky];
          legs[`uFoot${i}`] = [fx, fy];
        });
        gpu.pass({
          program: draw,
          inputs: { uImage: input },
          uniforms: {
            uMiddle: [x, y, w.s],
            uKind: shape.kind === 'spider' ? 1 : 0,
            uHead: head,
            uCentre: [width / 2, height / 2],
            uAxes: [(values.clear * width) / 2, (values.clear * height) / 2],
            uOuter: 1 + 0.06 / values.clear,
            uStrength: DARKEST * values.amount * envelope,
            uSoft: 0.01 * height,
            uLegSoft: LEG_SOFT * height,
            uLegWidth: [HIP * height * thick, TIP * height * thick],
            uLegCount: shape.legs.length,
            uFront: body ? [body.front.x, body.front.y, body.front.r] : [0, 0, -1],
            uBack: body ? [body.back.x, body.back.y, body.back.r] : [0, 0, -1],
            ...legs,
          },
          target: output,
        });
      },
      dispose() {},
    };
  },
};
