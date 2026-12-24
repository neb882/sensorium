// Climbing figures (FX-94), a page prototype: columns of stepped figures in saturated colours climb what stands upright in
// the scene, and bands of light travel along them. It has no Effect Index entry. It is built to a second model's description
// of "That moment when forest start to turn into DMT hyperspace" by Symmetric Vision (docs/exchange/047, part E.1). The
// drawings are made here, by script: nothing is copied from it or from any culture's work. Every figure is guessed; nobody
// has rated it.
//
// What stands upright (`findThings`, plain script over a small copy of `source`, the frame as it came in, since `input` has
// ridges all over it by then): the slopes of the log of the light, their products gathered over a tall, thin window; a place
// is upright by how much its slopes agree, how near their line is to upright and how strong they are for this picture. The
// crests of that are joined row by row into edges, two edges side by side into one thing with a foot, a top, a lean, a bow
// and a width. Where nothing stands upright the longest edges of any direction carry the figures (`searched`), and where
// there is no edge a few faint columns stand free. A version takes three to seven of the ten strongest (`pickedOf`).
//
// The drawings (`drawingsOf`): grids of GRID by GRID cells, the same left and right, a shape and a finer drawing inside it.
// One that holds four arms from one middle that all turn the same way is thrown out (`turning`), alone or stacked. They are
// handed to the card as distances from their lines, so that a line is thin and smooth at any size.
//
// The draw: one pass. A figure lies along its thing, bowed and narrowed as on a round post, cut into it (the edges of a
// shape toward the light are bright), darker where the thing is darker in `source`, and broken by its texture. Beside a
// trunk thinner than its band there is no ground, only the shapes. The bands of light, the hues and the loose figures come
// from `info.seconds` and the values alone.
//
// In a moving picture: things are kept as places of the scene and carried by `info.moved` (lib/follow.js). The picture is
// searched again every AGAIN seconds. A thing found again near where it was goes toward where it is now, its figures
// staying where they are along it; one that is found or lost comes or goes over COMING seconds. On a first frame, or a
// moment out of order, everything found is there whole.
//
// Flashing: a band passes a place every 5 to 8 seconds at `speed` 1, so nothing flashes; it sets no `flicker`.
import { COLOUR_GLSL } from '../lib/colour-glsl.js';
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { FIELD } from '../lib/textured.js';
import { movedOf, carry, carried } from '../lib/follow.js';

export const prototype = true;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** The hash's stream number for this effect's numbers. */
const K = 61;

/** The rows of the small copy that is searched, the least and most width of a band, the least way between two things, the
 *  shortest thing, all but the first as parts of the height, and how many of the strongest a version chooses among. */
export const ROWS = 192;
export const NARROW = 0.03;
export const WIDE = 0.12;
export const APART = 0.07;
export const LEAST_LONG = 0.13;
export const STRONGEST = 10;

/** A Gaussian blur, `sx` and `sy` its widths across and down in pixels, the ends repeated; `sy` 0 leaves the columns alone. */
function blurred(source, w, h, sx, sy) {
  const kernel = (s) => {
    const r = Math.max(1, Math.ceil(2.5 * s)), k = [];
    let t = 0;
    for (let i = -r; i <= r; i++) { const v = Math.exp(-0.5 * i * i / (s * s)); k.push(v); t += v; }
    return { r, k: k.map((v) => v / t) };
  };
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  const kx = kernel(sx), ky = kernel(sy || 1);
  const row = new Float32Array(w + 2 * kx.r), wide = 2 * kx.r;   // a row with its two ends repeated
  for (let y = 0; y < h; y++) {
    row.fill(source[y * w], 0, kx.r);
    row.set(source.subarray(y * w, y * w + w), kx.r);
    row.fill(source[y * w + w - 1], w + kx.r);
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = 0; i <= wide; i++) s += kx.k[i] * row[x + i];
      a[y * w + x] = s;
    }
  }
  if (!(sy > 0)) return a;
  for (let y = 0; y < h; y++) for (let i = -ky.r; i <= ky.r; i++) {
    const k = ky.k[i + ky.r], from = clamp(y + i, 0, h - 1) * w, to = y * w;
    for (let x = 0; x < w; x++) b[to + x] += k * a[from + x];
  }
  return b;
}

/** The mean of each place's column over 2 * reach + 1 rows, twice, the ends repeated: a tall window whatever its height costs. */
function tall(source, w, h, reach) {
  let from = source;
  for (let again = 0; again < 2; again++) {
    const to = new Float32Array(w * h), sum = new Float64Array(w);
    const row = (y) => clamp(y, 0, h - 1) * w;
    for (let j = -reach; j <= reach; j++) for (let x = 0, k = row(j); x < w; x++) sum[x] += from[k + x];
    for (let y = 0; y < h; y++) {
      const out = row(y - reach), into = row(y + reach + 1);
      for (let x = 0; x < w; x++) {
        to[y * w + x] = sum[x] / (2 * reach + 1);
        sum[x] += from[into + x] - from[out + x];
      }
    }
    from = to;
  }
  return from;
}

/** The edges of a small picture that run near upright, each { sign, top, xs: [x of each row from top], strength }. */
export function edgesOf({ w, h, lum }, any = false) {
  const log = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) log[i] = Math.log(lum[i] + 0.01);
  const near = blurred(log, w, h, 0.004 * h, 0.004 * h);
  const gx = new Float32Array(w * h), xx = new Float32Array(w * h), yy = new Float32Array(w * h), xy = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const u = 0.5 * (near[y * w + Math.min(w - 1, x + 1)] - near[y * w + Math.max(0, x - 1)]);
    const v = 0.5 * (near[Math.min(h - 1, y + 1) * w + x] - near[Math.max(0, y - 1) * w + x]);
    gx[i] = u; xx[i] = u * u; yy[i] = v * v; xy[i] = u * v;
  }
  const wide = 0.016 * h / Math.sqrt(12), reach = Math.max(1, Math.round(0.035 * h));   // a tall, thin window: 0.10 of the height by 0.016
  const [a, b, c] = [xx, yy, xy].map((m) => tall(blurred(m, w, h, wide, 0), w, h, reach));
  const force = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) force[i] = Math.sqrt(Math.max(0, a[i] + b[i]));
  // How strong the strongest twentieth of the picture's slopes are, from every seventh of them.
  const sample = force.filter((_, i) => i % 7 === 0).sort();
  const ref = Math.max(0.03, sample[Math.floor(0.95 * sample.length)]);
  const value = new Float32Array(w * h), slant = new Float32Array(w * h);
  const [low, high] = any ? [-0.15, 0.05] : [0.3, 0.75];
  for (let i = 0; i < w * h; i++) {
    const d = a[i] - b[i], e = 2 * c[i], long = Math.hypot(d, e), all = a[i] + b[i];
    if (all < 1e-7) continue;
    if (long < 0.3 * all || d < low * long || force[i] < 0.08 * ref) continue;
    const up = smooth(0.3, 0.65, long / all) * smooth(low, high, d / long) * smooth(0.08, 0.35, force[i] / ref);
    if (up < 0.02) continue;
    slant[i] = clamp(-Math.tan(0.5 * Math.atan2(e, d)), -1.2, 1.2);
    value[i] = up;
  }
  const signed = new Float32Array(w * h);
  const half = Math.max(1, Math.round(0.015 * h));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (value[i] === 0) continue;
    let s = 0, n = 0;
    for (let j = -half; j <= half; j++) {
      const row = y + j, at = x + j * slant[i], left = Math.floor(at);
      if (row < 0 || row >= h || left < 0 || left + 1 >= w) continue;
      s += gx[row * w + left] * (left + 1 - at) + gx[row * w + left + 1] * (at - left);
      n += 1;
    }
    signed[i] = n ? value[i] * s / n : 0;
  }
  // The crests of each row, which are where an edge crosses it.
  const crests = [], floor = 0.09 * ref, most = 0.35 * ref;
  for (let y = 0; y < h; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = Math.abs(signed[i]);
    if (v > floor && v >= Math.abs(signed[i - 1]) && v > Math.abs(signed[i + 1])) crests.push(i);
  }
  crests.sort((p, q) => Math.abs(signed[q]) - Math.abs(signed[p]) || p - q);
  const crest = new Uint8Array(w * h), used = new Uint8Array(w * h);
  for (const i of crests) crest[i] = 1;
  const gap = Math.max(2, Math.round(0.035 * h)), side = Math.max(1, Math.round(0.025 * h)), edges = [];
  for (const seed of crests) {
    if (used[seed]) continue;
    const sign = Math.sign(signed[seed]), y0 = Math.floor(seed / w), found = new Map([[y0, seed % w]]);
    let strength = Math.min(Math.abs(signed[seed]), most);
    for (const way of [-1, 1]) {
      let x = seed % w, y = y0, missed = 0, m = slant[seed];
      while (missed <= gap) {
        y += way;
        if (y < 0 || y >= h) break;
        x += way * m;
        let best = -1, off = 9;
        for (let q = Math.floor(x) - 1; q <= Math.ceil(x) + 1; q++) {
          if (q < 0 || q >= w) continue;
          const i = y * w + q;
          if (crest[i] && !used[i] && Math.sign(signed[i]) === sign && Math.abs(q - x) < off && Math.abs(q - x) <= 1.6) { best = q; off = Math.abs(q - x); }
        }
        if (best < 0) { missed += 1; continue; }
        missed = 0;
        const i = y * w + best, l = Math.abs(signed[i - 1]), r = Math.abs(signed[i + 1]), o = Math.abs(signed[i]);
        const fine = best + (l + r < 2 * o ? 0.5 * (l - r) / (l + r - 2 * o) : 0);
        found.set(y, fine);
        x += 0.5 * (fine - x);
        m += 0.12 * (slant[i] - m);
        strength += Math.min(o, most);
      }
    }
    for (const [y, x] of found) for (let q = Math.round(x) - 1; q <= Math.round(x) + 1; q++) if (q >= 0 && q < w && Math.sign(signed[y * w + q]) === sign) used[y * w + q] = 1;
    const rows = [...found.keys()].sort((p, q) => p - q), top = rows[0], foot = rows.at(-1);
    if (foot - top < 0.06 * h || rows.length < 0.5 * (foot - top)) continue;
    // How unlike its two sides are a little way out: a crack in the bark is dark between two like sides, a trunk's side is not.
    let step = 0;
    for (const y of rows) for (let k = 1; k <= side; k++) {
      const x = Math.round(found.get(y));
      step += near[y * w + Math.min(w - 1, x + k)] - near[y * w + Math.max(0, x - k)];
    }
    step = Math.max(0.02, (sign * step) / (rows.length * side));
    strength *= clamp(step / 0.4, 0.1, 1);
    edges.push({ step, sign, top, foot, points: rows.map((y) => [found.get(y), y]), strength });
  }
  return edges;
}

/** Pieces of one edge, one under another along one line, joined. */
function joined(edges, h) {
  const list = edges.map((e) => ({ ...e }));
  const slope = (points, end) => {
    const near = end ? points.slice(-Math.round(0.08 * h)) : points.slice(0, Math.round(0.08 * h));
    const a = near[0], b = near.at(-1);
    return b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
  };
  for (let again = true; again;) {
    again = false;
    for (const a of list) {
      let best = null, off = 0.012 * h;
      for (const b of list) {
        if (a === b || a.sign !== b.sign) continue;
        const gap = b.top - a.foot;
        if (gap < 1 || gap > 0.12 * h) continue;
        const p = a.points.at(-1), q = b.points[0];
        const miss = 0.5 * (Math.abs(p[0] + gap * slope(a.points, true) - q[0]) + Math.abs(q[0] - gap * slope(b.points, false) - p[0]));
        if (miss < off) { best = b; off = miss; }
      }
      if (best === null) continue;
      a.points = [...a.points, ...best.points];
      a.foot = best.foot;
      a.strength += best.strength;
      a.step = (a.step * a.points.length + best.step * best.points.length) / (a.points.length + best.points.length);
      list.splice(list.indexOf(best), 1);
      again = true;
      break;
    }
  }
  return list;
}

/** The least-squares curve c0 + c1 t + c2 t^2 through [t, v] pairs; a straight line or a level where they are too few. */
function fitted(pairs, order) {
  const n = order + 1, m = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  for (const [t, v] of pairs) for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) m[r][c] += t ** (r + c);
    m[r][n] += v * t ** r;
  }
  for (let r = 0; r < n; r++) {
    m[r][r] += 1e-6;
    for (let k = 0; k < n; k++) {
      if (k === r) continue;
      const f = m[k][r] / m[r][r];
      for (let c = r; c <= n; c++) m[k][c] -= f * m[r][c];
    }
  }
  return m.map((row, r) => row[n] / row[r]);
}

/** One thing from one edge or two, in frame heights, or null where it is too short or too crooked. */
function thingFrom(a, b, { w, h, lum }) {
  const left = new Map(a.points.map(([x, y]) => [y, x])), right = new Map((b ?? a).points.map(([x, y]) => [y, x]));
  const wide = [];
  if (b) for (const [y, x] of left) if (right.has(y)) wide.push([y, 0.5 * (right.get(y) - x)]);
  const half = wide.length ? wide.map((p) => p[1]).sort((p, q) => p - q)[wide.length >> 1] : 0;
  const top = Math.min(a.top, (b ?? a).top), foot = Math.max(a.foot, (b ?? a).foot);
  const long = foot - top;
  if (long < LEAST_LONG * h) return null;
  const mids = [];
  for (let y = top; y <= foot; y++) {
    const t = (foot - y) / long, l = left.get(y), r = right.get(y);
    if (l !== undefined && r !== undefined) mids.push([t, 0.5 * (l + r)], [t, 0.5 * (l + r)]);
    else if (l !== undefined) mids.push([t, l + half]);
    else if (r !== undefined) mids.push([t, r - half]);
  }
  // One edge alone is the side of something too wide or too faint across: the band lies beside it, on its darker side.
  const [level, c1, c2] = fitted(mids, 2), c0 = level - (b ? 0 : a.sign * 0.5 * NARROW * h);
  let miss = 0;
  for (const [t, x] of mids) miss += (level + c1 * t + c2 * t * t - x) ** 2;
  if (Math.sqrt(miss / mids.length) > 0.018 * h) return null;
  const lean = Math.atan2(Math.abs(c1 + c2), long);
  if (lean > (36 * Math.PI) / 180) return null;
  const across = Math.cos(lean);
  const [w0, w1] = wide.length > 0.3 * long ? fitted(wide.map(([y, v]) => [(foot - y) / long, v]), 1) : [half, 0];
  const held = (v) => clamp((v * across) / h, NARROW / 2, WIDE / 2);
  const light = (from, to) => {
    let s = 0, n = 0;
    for (let y = top; y <= foot; y++) {
      const t = (foot - y) / long;
      if (t < from || t > to) continue;
      const mid = c0 + c1 * t + c2 * t * t, r = Math.max(0.5, 0.6 * Math.max(0, w0 + w1 * t));
      for (let x = Math.max(0, Math.round(mid - r)); x <= Math.min(w - 1, Math.round(mid + r)); x++) { s += Math.log(lum[y * w + x] + 0.002); n += 1; }
    }
    return n ? s / n : Math.log(0.05);
  };
  const part = (from, to) => {   // the light of one side of the thing, by parts of its half width
    let s = 0, n = 0;
    for (let y = top; y <= foot; y++) {
      const t = (foot - y) / long, mid = c0 + c1 * t + c2 * t * t, r = Math.max(0, w0 + w1 * t);
      for (let x = Math.max(0, Math.round(mid + from * r)); x <= Math.min(w - 1, Math.round(mid + to * r)); x++) { s += Math.log(lum[y * w + x] + 0.002); n += 1; }
    }
    return n ? s / n : 0;
  };
  return {
    foot: [(c0 + 0.5) / h, (foot + 0.5) / h],
    top: [(c0 + c1 + c2 + 0.5) / h, (top + 0.5) / h],
    bow: (-0.25 * c2 * across) / h,
    w0: held(w0), w1: held(w0 + w1),
    own: half > 0 ? clamp((half * across) / h, 0.002, WIDE / 2) : 0,
    dark0: light(0, 0.5), dark1: light(0.5, 1),
    side: b ? clamp(0.8 * (part(0.15, 0.9) - part(-0.9, -0.15)), -1, 1) : 0,
    strength: (a.strength + (b ? b.strength : 0)) * Math.sqrt(clamp((half * 2) / h / NARROW, 0.3, 2)),
  };
}

/** Where a thing is at `t` from its foot (0) to its top (1), in frame heights. */
export function along(thing, t) {
  const dx = thing.top[0] - thing.foot[0], dy = thing.top[1] - thing.foot[1], long = Math.hypot(dx, dy);
  const off = 4 * t * (1 - t) * thing.bow;
  return [thing.foot[0] + dx * t - (dy / long) * off, thing.foot[1] + dy * t + (dx / long) * off];
}

/** The least distance between two things, in frame heights. */
export function apart(a, b) {
  const points = (thing) => Array.from({ length: 25 }, (_, i) => along(thing, i / 24)), on = points(b);
  let least = Infinity;
  for (const p of points(a)) for (const q of on) least = Math.min(least, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2);
  return Math.sqrt(least);
}

/** What stands upright in a small picture, strongest first, none within APART of another. */
export function findThings(picture, any = false) {
  const { h } = picture;
  const edges = joined(edgesOf(picture, any), h).sort((p, q) => q.strength - p.strength || p.top - q.top || p.points[0][0] - q.points[0][0]);
  const taken = new Set(), things = [];
  for (const a of edges) {
    if (taken.has(a)) continue;
    const rows = new Map(a.points.map(([x, y]) => [y, x]));
    let best = null, most = 0;
    for (const b of edges) {
      if (b === a || taken.has(b)) continue;
      let both = 0, sum = 0, least = Infinity, widest = -Infinity;
      for (const [x, y] of b.points) if (rows.has(y)) { const d = x - rows.get(y); both += 1; sum += d; least = Math.min(least, d); widest = Math.max(widest, d); }
      const shorter = Math.min(a.points.length, b.points.length);
      if (both < 0.4 * shorter || both < 0.05 * h || least * widest <= 0) continue;
      const d = Math.abs(sum / both) / h;
      if (d < 0.004 || d > WIDE || (d > 0.05 && both < 0.6 * Math.max(a.points.length, b.points.length))) continue;
      const worth = b.step * both * (a.sign === b.sign ? 0.35 : 1) * Math.exp(-d / 0.2) * ((sum > 0 ? a : b).sign < 0 ? 1 : 0.2);
      if (worth > most) { most = worth; best = b; }
    }
    taken.add(a);
    if (best && best.step < 0.2 * a.step) best = null;
    if (best) taken.add(best);
    const first = best && best.points.reduce((s, [x, y]) => s + (rows.has(y) ? x - rows.get(y) : 0), 0) < 0 ? [best, a] : [a, best];
    const thing = thingFrom(...first, picture);
    if (thing) things.push(thing);
  }
  things.sort((p, q) => q.strength - p.strength);
  const enough = things.filter((t) => t.strength > 0.12 * things[0].strength);
  const kept = [];
  for (const thing of enough) if (kept.every((other) => apart(thing, other) >= APART)) kept.push(thing);
  return kept;
}

// ---- the drawings ----

export const GRID = 16;
const SHAPES = 24;

/** Numbers from 0 up to 1, one after another, of a stream of a seed. */
function streamOf(seed, stream) {
  let n = 0;
  return () => grainHash(n++, stream, 0, seed, K) / 2 ** 32;
}

/** Kinds of silhouette: each takes a stream of numbers and gives whether a cell is in the shape, by how far it is from the
 *  middle across (x) and down (y), and, where up and down differ, the signed way down (v). All are the same left and right. */
const FAMILIES = [
  // Steps: a silhouette whose half width goes up and down by steps from its middle row.
  (r) => {
    const w = [], unit = 2;
    let at = 3 + Math.floor(r() * 2);
    for (let y = 0; y < GRID / 2 / unit; y++) { w.push(at); at = clamp(at + (r() < 0.75 ? -1 : 1), 1, 4); }
    return (x, y) => x < w[Math.floor(y / unit)] * unit;
  },
  // Squares one inside another.
  (r) => { const cut = r() < 0.5 ? 2 : 3, open = 2 + Math.floor(r() * 2); return (x, y) => { const d = Math.max(x, y); return (d < 7 && d >= 7 - cut) || d < open; }; },
  // Two brackets that face each other round a stepped core.
  (r) => { const lip = 3 + Math.floor(r() * 2), core = 2 + Math.floor(r() * 2); return (x, y) => (x >= 6 && y < 7) || (y >= 5 && y < 7 && x >= lip) || Math.floor(x) + Math.floor(y) < core + 1; },
  // A stepped lozenge with a stepped band round it.
  (r) => { const a = 4 + Math.floor(r() * 2), unit = r() < 0.5 ? 1 : 2; return (x, y) => { const d = unit * (Math.floor(x / unit) + Math.floor(y / unit)); return d < a || (d >= a + 2 && d < a + 5); }; },
  // Stepped chevrons, one above another.
  (r) => { const unit = 2, up = r() < 0.5 ? 1 : -1, wide = 6; return (x, y, v) => { const d = up * v + unit * Math.floor(x / unit); return (((d % wide) + wide) % wide) < 3 && x < 7; }; },
  // Frets: a square hook in each corner, turned in toward the middle, the same above as below so that none reads as a letter.
  (r) => {
    const gap = Math.floor(r() * 2), end = 2 + Math.floor(r() * 2), core = r() < 0.5 ? 2 : 0;
    return (x, y) => {
      const u = Math.floor(x), v = Math.floor(y);
      return v >= 6 || (u >= 6 && v >= gap) || (v >= gap && v < gap + 2 && u >= end + 1) || (u >= end && u < end + 2 && v >= gap && v < 4 + gap) || u + v < core;
    };
  },
  // A stepped cross with equal arms, its corners filled by smaller steps.
  (r) => { const a = 2 + Math.floor(r() * 2), b = a + 2; return (x, y) => (x < a && y < 7) || (y < a && x < 7) || (x < b && y < b) || (x >= 6 && y >= 6 && x < 8 && y < 8); },
];
/** Kinds of finer drawing inside a shape. */
const INSIDES = [
  () => (x, y, v, depth) => depth === 2,
  () => (x, y) => Math.floor(x) % 3 === 0 && Math.floor(y) % 3 === 0,
  (r) => { const o = Math.floor(r() * 2); return (x, y, v) => (Math.floor(v + 8) + o) % 3 === 0; },
  () => (x, y) => Math.floor(x) + Math.floor(y) === 2 || Math.floor(x) + Math.floor(y) === 5,
  () => (x, y, v) => (Math.floor(x) + Math.floor(v + 8)) % 4 === 0,
];

/** How many cells deep in its shape each cell lies (1 at the shape's rim, 0 outside it). */
function depthsOf(shape) {
  let now = Uint8Array.from(shape);
  const depth = new Uint8Array(shape.length);
  for (let d = 1; now.some(Boolean); d++) {
    const next = new Uint8Array(now.length);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      const i = y * GRID + x;
      if (!now[i]) continue;
      depth[i] = d;
      const at = (u, v) => (u < 0 || v < 0 || u >= GRID || v >= GRID ? 0 : now[v * GRID + u]);
      next[i] = at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1) ? 1 : 0;
    }
    now = next;
  }
  return depth;
}

/**
 * Whether a drawing of cells holds four arms from one middle that all turn the same way, in its marks or in the ground
 * between them, with lines of one, two or three cells.
 */
export function turning(cells, w, h) {
  const step = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (const thick of [1, 2, 3]) for (const want of [1, 0]) {
    // Of the block at each place, 1: all is of the wanted kind, 0: none of it, -1: some.
    const kind = new Int8Array(w * h).fill(-1);
    for (let y = 0; y + thick <= h; y++) for (let x = 0; x + thick <= w; x++) {
      let n = 0;
      for (let v = 0; v < thick; v++) for (let u = 0; u < thick; u++) n += (cells[(y + v) * w + x + u] ? 1 : 0) === want;
      kind[y * w + x] = n === thick * thick ? 1 : n === 0 ? 0 : -1;
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : kind[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (kind[y * w + x] !== 1 || step.some(([dx, dy]) => at(x + dx * thick, y + dy * thick) !== 1)) continue;
      for (const turn of [1, -1]) for (let long = 2; long <= 6; long++) {
        if (step.every(([dx, dy]) => {
          const px = -dy * turn, py = dx * turn;
          for (let k = 1; k <= long; k++) if (at(x + dx * k * thick, y + dy * k * thick) !== 1) return false;
          if (at(x + (dx + px) * thick, y + (dy + py) * thick) === 1) return false;
          const ex = x + dx * long * thick, ey = y + dy * long * thick;
          return at(ex + px * thick, ey + py * thick) === 1 && at(ex - px * thick, ey - py * thick) !== 1;
        })) return true;
      }
    }
  }
  return false;
}

// The answers so far: the seeds draw the same grids again and again.
const answers = new Map();
function turns(cells, h) {
  const key = cells.join('');
  if (!answers.has(key)) {
    if (answers.size > 4000) answers.clear();
    answers.set(key, turning(cells, GRID, h));
  }
  return answers.get(key);
}

const stacked = (a, b) => { const out = new Uint8Array(2 * a.length); out.set(a); out.set(b, a.length); return out; };

/** The drawings of one seed: SHAPES tried, those that differ and hold no turning arms kept, each { shape, inside }. */
export function drawingsOf(seed) {
  const kept = [];
  for (let n = 0; n < 60 && kept.length < SHAPES; n++) {
    const r = streamOf(seed, 100 + n);
    const inShape = FAMILIES[n % FAMILIES.length](r), inInside = INSIDES[Math.floor(r() * INSIDES.length)](r);
    const shape = new Uint8Array(GRID * GRID), inside = new Uint8Array(GRID * GRID);
    const each = (f) => { for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) f(y * GRID + x, Math.abs(x + 0.5 - GRID / 2), Math.abs(y + 0.5 - GRID / 2), y + 0.5 - GRID / 2); };
    each((i, x, y, v) => { shape[i] = inShape(x, y, v) ? 1 : 0; });
    const depth = depthsOf(shape);
    each((i, x, y, v) => { inside[i] = depth[i] >= 2 && inInside(x, y, v, depth[i]) ? 1 : 0; });
    if ([shape, inside].some((g) => turns(g, GRID) || turns(stacked(g, g), 2 * GRID))) continue;
    const text = shape.join('');
    if (kept.some((k) => k.shape.join('') === text)) continue;
    kept.push({ shape, inside });
  }
  return kept;
}

/** The three or four drawings a version uses, none of which makes turning arms with another above or below it. */
export function chosenOf(seed) {
  const all = drawingsOf(seed), r = streamOf(seed, 7), many = 3 + Math.floor(r() * 2), out = [];
  while (all.length && out.length < many) {
    const [one] = all.splice(Math.floor(r() * all.length), 1);
    if (out.every((o) => [[o, one], [one, o]].every(([a, b]) => ['shape', 'inside'].every((k) => !turns(stacked(a[k], b[k]), 2 * GRID))))) out.push(one);
  }
  return out;
}

const FINE = 8, CELL = GRID * FINE;

/** The drawings side by side as bytes: how far each place is from the shape's line (r) and the inside's (g), 0.5 on the line. */
export function atlasOf(drawings) {
  const width = CELL * drawings.length, bytes = new Uint8Array(4 * width * CELL);
  const far = 3;
  drawings.forEach(({ shape, inside }, n) => [shape, inside].forEach((cells, c) => {
    const at = (u, v) => (u < 0 || v < 0 || u >= GRID || v >= GRID ? 0 : cells[v * GRID + u]);
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const px = (x + 0.5) / FINE, py = (y + 0.5) / FINE, u = Math.floor(px), v = Math.floor(py), own = at(u, v);
      let d = far;
      for (let j = -far; j <= far; j++) for (let i = -far; i <= far; i++) {
        if (at(u + i, v + j) === own) continue;
        d = Math.min(d, Math.max(u + i - px, px - u - i - 1, v + j - py, py - v - j - 1));
      }
      bytes[4 * (y * width + n * CELL + x) + c] = Math.round(255 * (0.5 + (own ? 0.5 : -0.5) * (d / far)));
    }
  }));
  return { width, height: CELL, bytes };
}

// ---- what is drawn ----

/** The most things that carry figures at once, the most loose figures, the seconds between two searches of a moving picture,
 *  and the seconds a thing found or lost takes to come or go. */
export const SLOTS = 7;
const FLOATERS = 9;
export const AGAIN = 0.5;
export const COMING = 1;

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }`;

const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

const DRAW = `
uniform sampler2D uImage;
uniform sampler2D uSource;
uniform sampler2D uAtlas;
uniform int uSeed;
uniform float uKinds;
uniform float uHue;
${each(SLOTS, (i) => `uniform vec3 uFoot${i}, uTop${i}, uWide${i}, uLit${i}, uRun${i}, uSelf${i};\n`)}
${each(FLOATERS, (i) => `uniform vec3 uAt${i}, uLook${i};\n`)}
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}
float chance(int a, int b, int c) { return float(grainHash(a, b, c, uSeed, ${K}) >> 8) / 16777216.0; }
vec3 hueOf(float h) { vec3 c = 0.5 + 0.5 * cos(6.2831853 * (h + vec3(0.0, 0.3333, 0.6667))); return c * c * c + 0.004; }

// The drawing \`kind\` at \`at\` (0 to 1 each way): how deep in its shape and in its inside, in cells.
vec2 drawing(float kind, vec2 at) {
  vec2 size = vec2(textureSize(uAtlas, 0));
  vec2 p = clamp(at * ${CELL}.0, 0.5, ${CELL}.0 - 0.5);
  return 6.0 * (texture(uAtlas, vec2(p.x + kind * ${CELL}.0, p.y) / size).rg - 0.5);
}

// The colours of one figure, and how much each part covers: its ground, its shape, the drawing inside, and its line.
void figure(vec2 d, float cells, float hue, out vec3 body, out vec3 lines, out float line, out float shape) {
  float soft = 0.6 * cells, thin = max(0.3, 0.5 * cells);
  shape = smoothstep(-soft, soft, d.x);
  float inside = smoothstep(-soft, soft, d.y);
  line = 1.0 - smoothstep(thin, thin + 1.2 * cells, abs(d.x));
  float fine = (1.0 - smoothstep(0.6 * thin, 0.6 * thin + cells, abs(d.y))) * shape;
  body = mix(hueOf(hue + 0.55) * 0.035, hueOf(hue) * 0.2, shape);
  body = mix(body, hueOf(hue + 0.33) * 0.5, inside);
  lines = hueOf(hue + 0.18) * 0.8 * line + hueOf(hue + 0.45) * 0.3 * fine * (1.0 - line);
}

void thing(int slot, vec3 foot, vec3 top, vec3 wide, vec3 lit, vec3 run, vec3 self, vec2 p, inout vec3 colour) {
  if (self.x <= 0.0) return;
  vec2 way = top.xy - foot.xy;
  float len = length(way);
  way /= len;
  vec2 q = p - foot.xy;
  float s = dot(q, way), t = s / len;
  float half_ = mix(wide.x, wide.y, clamp(t, 0.0, 1.0));
  float x = dot(q, vec2(-way.y, way.x)) - 4.0 * t * (1.0 - t) * foot.z;
  float u = x / half_;
  if (abs(u) > 1.0 || t < -0.02 || t > 1.02) return;
  // Bent round the thing: narrower toward its two edges, and its level lines bowed.
  float bend = sqrt(max(0.0, 1.0 - u * u));
  float turned = mix(u, asin(clamp(u, -1.0, 1.0)) / 1.5707963, 0.6);
  // The bark pushes the drawing about a little, and lights and breaks it.
  ivec2 here = ivec2(gl_FragCoord.xy), last = textureSize(uSource, 0) - 1;
  int reach = max(1, int(0.12 * half_));
  #define LIGHT(a, b) log(dot(srgbToLinear(texelFetch(uSource, clamp(here + ivec2(a, b), ivec2(0), last), 0).rgb), LUMINANCE) + 0.004)
  float own = LIGHT(0, 0), left = LIGHT(-reach, 0), right = LIGHT(reach, 0), above = LIGHT(0, -reach), below = LIGHT(0, reach);
  vec2 slope = clamp(vec2(right - left, below - above), -1.5, 1.5);
  float pitch = run.z;
  float up = s - self.z + 0.3 * half_ * (1.0 - bend) + 0.02 * half_ * slope.y;
  float number = floor(up / pitch);
  float cells = ${GRID}.0 / (2.0 * half_);
  vec2 at = vec2(0.5 + 0.5 * turned + 0.01 * slope.x, 1.0 - (up / pitch - number));
  int n = int(number) + 4096;
  float kind = mod(number + 64.0 + floor(4.0 * chance(slot, 1, 0)), uKinds);
  float hue = uHue + 0.61 * chance(slot, 2, 0) + 0.75 * chance(n, slot, 3);
  vec3 body, lines;
  float line, shape;
  vec2 d = drawing(kind, at);
  figure(d, cells, hue, body, lines, line, shape);
  // Cut into the thing: the edges of a shape toward the light are bright and those away from it dark.
  float cut = clamp(drawing(kind, at + vec2(lit.z < 0.0 ? -1.0 : 1.0, -1.0) * 0.9 / ${GRID}.0).x - d.x, -1.0, 1.0);
  float mean = mix(lit.x, lit.y, smoothstep(0.2, 0.8, t));
  float on = 1.0 - smoothstep(0.85, 1.3, abs(x) / max(wide.z, 1.0));   // on the wood itself, which can be thinner than its band
  float tone = clamp(own - mean, -1.8, 1.2) * on;
  // Round: a side toward the light and a side away from it.
  float shade = clamp(0.25 + 0.75 * bend + 0.45 * u * lit.z, 0.12, 1.3) * exp(1.0 * tone) * (1.0 - 0.45 * cut);
  // The band of light.
  float far = (s - run.y) / (0.17 * len + 0.6 * pitch), wave = exp(-far * far);
  float come = smoothstep(0.0, 1.0, (run.x - number * pitch - self.z) / pitch) * smoothstep(-0.02, 0.01, t) * smoothstep(1.02, 0.97, t);
  float glow = mix(0.45, 1.35, wave);
  vec3 painted = (body * mix(0.9, 1.3, wave) + lines * glow) * shade;
  float solid = self.x * come;
  // Beside a thin trunk there is no ground to be painted: the shapes and their lines stand there alone.
  float cover = solid * mix(0.65 * max(shape, line), 1.0, on) * mix(0.72, 0.96, wave) * mix(0.5, 1.0, max(shape, line)) * (1.0 - smoothstep(0.9, 1.0, abs(u))) * mix(0.35, 1.0, smoothstep(-1.3, -0.1, tone + 0.4 * wave));
  colour = mix(colour, painted, cover);
}

// One that has come loose: its lines, and a little of its colour.
void loose(vec3 place, vec3 look, vec2 p, inout vec3 colour) {
  if (look.x <= 0.0) return;
  vec2 q = (p - place.xy) / place.z;
  float c = cos(look.z), s = sin(look.z);
  q = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  if (max(abs(q.x), abs(q.y)) >= 1.0) return;
  float hue = fract(look.y);
  vec3 body, lines;
  float line, shape;
  figure(drawing(floor(look.y), 0.5 + 0.5 * q), ${GRID}.0 / (2.0 * place.z), uHue + hue, body, lines, line, shape);
  float round_ = 1.0 - smoothstep(0.75, 1.0, max(abs(q.x), abs(q.y)));
  colour = mix(colour, body * 1.4 + lines, look.x * round_ * max(0.6 * shape, 0.95 * line));
}

void main() {
  vec4 texel = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0);
  vec2 p = gl_FragCoord.xy;
  vec3 before = srgbToLinear(texel.rgb), colour = before;
${each(SLOTS, (i) => `  thing(${i}, uFoot${i}, uTop${i}, uWide${i}, uLit${i}, uRun${i}, uSelf${i}, p, colour);\n`)}
${each(FLOATERS, (i) => `  loose(uAt${i}, uLook${i}, p, colour);\n`)}
  outColour = colour == before ? texel : vec4(clamp(linearToSrgb(clamp(colour, 0.0, 1.0)), 0.0, 1.0), 1.0);
}`;

/** For the tests: what the last frame drew, or null. */
export const seen = { drawn: null, searches: 0, things: null };

const hashed = (seed, a, b, c = 0) => grainHash(a, b, c, seed, K) / 2 ** 32;

/** The order in which a version takes its candidates: the stronger ones more often first. */
export function pickedOf(seed, found) {
  const many = 3 + Math.floor(hashed(seed, 0, 20) * 5);
  return found.slice(0, STRONGEST).map((thing, rank) => ({ thing, key: -Math.log(1 - hashed(seed, rank, 21) * 0.999999) / (thing.strength ** 1.6 + 1e-9) }))
    .sort((p, q) => p.key - q.key).slice(0, many).map((p) => p.thing);
}

const turnedOver = (thing) => {   // a thing found in the picture laid on its side
  const flip = ([x, y]) => [y, x];
  return { ...thing, foot: flip(thing.foot), top: flip(thing.top), bow: -thing.bow };
};

/** Free columns at places from the seed, for a picture with no edge in it. */
export function columnsOf(seed, wide) {
  const many = 2 + Math.floor(hashed(seed, 1, 30) * 2), out = [];
  for (let i = 0; i < many; i++) {
    const x = ((i + 0.2 + 0.6 * hashed(seed, i, 31)) / many) * wide, foot = 0.7 + 0.25 * hashed(seed, i, 32), long = 0.35 + 0.25 * hashed(seed, i, 33);
    const w = 0.02 + 0.02 * hashed(seed, i, 34);
    out.push({ foot: [x, foot], top: [x + 0.06 * (hashed(seed, i, 35) - 0.5), foot - long], bow: 0, w0: w, w1: w, own: 0, dark0: null, dark1: null, side: 0, strength: 0, free: true });
  }
  return out;
}

/** Everything the figures may stand on in a small picture, strongest first. */
export function searched(picture, seed) {
  const upright = findThings(picture);
  if (upright.length) return upright;
  const { w, h, lum } = picture, side = { w: h, h: w, lum: new Float32Array(w * h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) side.lum[x * h + y] = lum[y * w + x];
  const scale = w / h;
  const lying = findThings(side, true).map(turnedOver).map((t) => ({ ...t, foot: t.foot.map((v) => v * scale), top: t.top.map((v) => v * scale), bow: t.bow * scale, w0: clamp(t.w0 * scale, NARROW / 2, WIDE / 2), w1: clamp(t.w1 * scale, NARROW / 2, WIDE / 2), own: t.own * scale }));
  const all = [...findThings(picture, true), ...lying].sort((p, q) => q.strength - p.strength), kept = [];
  for (const thing of all) if (kept.every((other) => apart(thing, other) >= APART)) kept.push(thing);
  return kept.length ? kept : columnsOf(seed, w / h);
}

export default {
  name: 'climbing-figures',
  prototype,
  title: 'Climbing figures',
  index: null,
  flicker: false,
  follows: true,
  built_to: 'the description of "That moment when forest start to turn into DMT hyperspace" by Symmetric Vision, by a second model (docs/exchange/047, part E.1)',
  summary: 'Columns of stepped figures in saturated colours climb what stands upright in the scene, and bands of light travel along them.',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How many things carry figures, how high the figures have climbed and how solid they are. At 0 there are none.', strength: true },
    { name: 'size', low: 0.5, high: 2, default: 1, does: 'The width of a column of figures, times the width of the thing it is on.', strength: false },
    { name: 'spill', low: 0, high: 1, default: 0, does: 'How many figures come loose, float off beside their thing and go out. At 0 none do.', strength: true },
    { name: 'speed', low: 0.2, high: 3, default: 1, does: 'How fast the bands of light travel and the colours turn: at 1 a band passes every 5 to 8 seconds.', strength: false, steady: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const small = gpu.program('textured/field', FIELD);
    const copy = gpu.program('climbing-figures/copy', COPY);
    const draw = gpu.program('climbing-figures', DRAW);
    const chosen = chosenOf(seed), aspect = 0.85 + 0.45 * hashed(seed, 2, 20);
    let atlas = null;
    const slots = new Array(SLOTS).fill(null);
    let last = null;       // the seconds of the last frame drawn
    let looked = null;     // the seconds of the last search

    function atlasTexture() {
      if (atlas) return atlas;
      const { width, height, bytes } = atlasOf(chosen);
      const raw = gpu.acquire(width, height, 'rgba8');
      gpu.upload(raw, width, height, bytes);
      atlas = gpu.create(width, height, 'rgba16f');
      gpu.pass({ program: copy, inputs: { uImage: raw }, target: atlas });
      gpu.release(raw);
      return atlas;
    }

    function pictureOf(source, width, height) {
      const scale = Math.max(1, height / ROWS), w = Math.ceil(width / scale), h = Math.ceil(height / scale);
      const target = gpu.acquire(w, h, 'rgba32f');
      gpu.pass({ program: small, inputs: { uImage: source, uMean: source }, uniforms: { uAdapt: 0, uScale: scale }, target });
      const texels = gpu.readFloats(target), lum = new Float32Array(w * h);
      gpu.release(target);
      for (let i = 0; i < w * h; i++) lum[i] = 0.2126 * texels[4 * i] + 0.7152 * texels[4 * i + 1] + 0.0722 * texels[4 * i + 2];
      return { w, h, lum };
    }

    const START = { x: 0, y: 0, turn: 0, zoom: 1 };
    /** A thing found on the screen, as pixels of the scene as the run began. */
    function toScene(thing, moved, width, height) {
      const back = (p) => carry(moved, START, { x: p[0] * height, y: p[1] * height }, width, height);
      const zoom = height / moved.zoom;
      return { ...thing, foot: back(thing.foot), top: back(thing.top), bow: thing.bow * zoom, w0: thing.w0 * zoom, w1: thing.w1 * zoom, own: thing.own * zoom };
    }

    /** How far apart two things of the scene are where they run beside each other, in pixels, or Infinity. */
    function between(a, b) {
      const dx = a.top.x - a.foot.x, dy = a.top.y - a.foot.y, len = Math.hypot(dx, dy);
      const on = (p) => [((p.x - a.foot.x) * dx + (p.y - a.foot.y) * dy) / len, ((p.x - a.foot.x) * -dy + (p.y - a.foot.y) * dx) / len];
      const [s0, d0] = on(b.foot), [s1, d1] = on(b.top);
      const low = Math.max(0, Math.min(s0, s1)), high = Math.min(len, Math.max(s0, s1));
      if (high - low < 0.3 * Math.min(len, Math.abs(s1 - s0))) return Infinity;
      const at = (s) => d0 + ((s - s0) / (s1 - s0)) * (d1 - d0);
      return Math.max(Math.abs(at(low)), Math.abs(at(high)));
    }

    function look(source, moved, width, height, whole) {
      const picture = pictureOf(source, width, height);
      const found = searched(picture, seed).map((t) => toScene(t, moved, width, height));
      seen.searches += 1;
      const near = (0.035 * height) / moved.zoom, taken = new Set();
      for (const slot of slots) {
        if (!slot) continue;
        let best = null, off = near;
        for (const thing of found) {
          if (taken.has(thing) || Boolean(thing.free) !== Boolean(slot.now.free)) continue;
          const d = between(slot.now, thing);
          if (d < off) { off = d; best = thing; }
        }
        if (best) { taken.add(best); slot.goal = best; slot.here = true; } else slot.here = false;
      }
      const many = whole ? SLOTS : pickedOf(seed, found).length;
      for (const thing of pickedOf(seed, found)) {
        if (taken.has(thing)) continue;
        if (slots.filter((s) => s?.here).length >= many) break;
        const place = slots.indexOf(null);
        if (place < 0) break;
        if (slots.some((s) => s && between(s.now, thing) < (APART * height) / moved.zoom)) continue;
        slots[place] = { now: { ...thing }, goal: thing, here: true, present: whole ? 1 : 0, pitch: aspect * (thing.w0 + thing.w1), shift: 0 };
      }
    }

    /** The slot's thing goes toward where it was last found, its figures staying where they are along it. */
    function ease(slot, share) {
      const { now, goal } = slot, foot = now.foot, dx = now.top.x - foot.x, dy = now.top.y - foot.y, len = Math.hypot(dx, dy);
      const to = (a, b) => a + (b - a) * share;
      const next = { ...goal };
      for (const k of ['bow', 'w0', 'w1', 'own', 'dark0', 'dark1', 'side']) next[k] = now[k] === goal[k] ? goal[k] : to(now[k], goal[k]);
      for (const k of ['foot', 'top']) next[k] = { x: to(now[k].x, goal[k].x), y: to(now[k].y, goal[k].y) };
      slot.shift -= ((next.foot.x - foot.x) * dx + (next.foot.y - foot.y) * dy) / len;
      slot.now = next;
    }

    return {
      apply({ input, source = input, output, values, info, width, height }) {
        const seconds = info?.seconds ?? 0, moved = movedOf(info);
        if (!(values.amount > 0)) {
          gpu.pass({ program: copy, inputs: { uImage: input }, target: output });
          return;
        }
        if (info?.repeat !== true || last === null) {
          const dt = last === null ? Infinity : seconds - last;
          if (!(dt >= 0 && dt <= 1)) {   // a first frame, or a moment out of order: everything is there whole
            slots.fill(null);
            look(source, moved, width, height, true);
            looked = seconds;
          } else if (dt > 0) {
            if (seconds - looked >= AGAIN) {
              look(source, moved, width, height, false);
              looked = seconds;
            }
            const share = 1 - Math.exp(-dt / 0.4);
            slots.forEach((slot, i) => {
              if (!slot) return;
              ease(slot, share);
              slot.present = clamp(slot.present + (slot.here ? dt / COMING : -dt / COMING), 0, 1);
              if (!slot.here && slot.present === 0) slots[i] = null;
            });
          }
          last = seconds;
        }

        const uniforms = { uSeed: seed | 0, uKinds: chosen.length, uHue: (() => { const h = (seconds * values.speed) / 19; return h - Math.floor(h); })() };
        const { turn, zoom } = carried(START, moved);
        const drawn = [];
        const shown = slots.filter(Boolean).length;
        for (let i = 0; i < SLOTS; i++) {
          const slot = slots[i];
          uniforms[`uSelf${i}`] = [0, 0, 0];
          if (!slot) continue;
          const { now } = slot;
          const begins = i === 0 ? 0 : 0.1 + 0.55 * ((i - 1) / Math.max(1, shown - 1));
          const rise = smooth(begins, begins + 0.2, values.amount);
          if (!(rise > 0)) continue;
          const foot = carry(START, moved, now.foot, width, height), top = carry(START, moved, now.top, width, height);
          const len = Math.hypot(top.x - foot.x, top.y - foot.y), pitch = slot.pitch * zoom * values.size;
          const climbed = clamp((values.amount - begins) / (0.75 * (1 - begins)), 0, 1);
          const turns = (seconds * values.speed) / (5 + 3 * hashed(seed, i, 40)) + hashed(seed, i, 41), part = turns - Math.floor(turns);
          const passes = (hashed(seed, i, 42) < 0.7 ? part : 1 - part) * 1.5 - 0.25;
          const solid = slot.present * rise * (0.6 + 0.4 * values.amount) * (now.free ? 0.3 : 1);
          const half = [now.w0, now.w1].map((w) => w * zoom * values.size);
          const own = now.own > 0 ? now.own * zoom : half[0];
          uniforms[`uFoot${i}`] = [foot.x, foot.y, now.bow * zoom];
          uniforms[`uTop${i}`] = [top.x, top.y, 0];
          uniforms[`uWide${i}`] = [half[0], half[1], own];
          uniforms[`uLit${i}`] = [now.dark0 ?? -1.6, now.dark1 ?? -1.6, now.side ?? 0];
          uniforms[`uRun${i}`] = [(0.12 + 0.88 * climbed) * (len + pitch), passes * len, pitch];
          uniforms[`uSelf${i}`] = [solid, 0, slot.shift * zoom];
          drawn.push({ slot: i, foot, top, bow: now.bow * zoom, half, pitch, solid, present: slot.present, len });
        }
        // The loose ones: each thing lets one go at a time of its own.
        for (let k = 0; k < FLOATERS; k++) {
          uniforms[`uLook${k}`] = [0, 0, 0];
          const of = drawn.length ? drawn[k % drawn.length] : null;
          if (!of || !(values.spill > 0) || k >= FLOATERS * values.spill) continue;
          const turns = (seconds * values.speed) / (4 + 3 * hashed(seed, k, 51)) + hashed(seed, k, 52), cycle = Math.floor(turns), age = turns - cycle;
          const side = hashed(seed, k, 53, cycle) < 0.5 ? -1 : 1, t = 0.15 + 0.7 * hashed(seed, k, 54, cycle);
          const half = of.half[0] + (of.half[1] - of.half[0]) * t, size = Math.min(half * 0.95, 0.035 * height);
          const out = side * (half * 0.4 + (0.15 * height - size) * (1 - (1 - age) ** 2));
          const vx = (of.top.x - of.foot.x) / of.len, vy = (of.top.y - of.foot.y) / of.len, s = t * of.len + 0.05 * height * age, bow = 4 * t * (1 - t) * of.bow;
          uniforms[`uAt${k}`] = [of.foot.x + vx * s - vy * (out + bow), of.foot.y + vy * s + vx * (out + bow), size];
          uniforms[`uLook${k}`] = [of.solid * Math.min(1, 0.4 + values.spill) * smooth(0, 0.2, age) * (1 - smooth(0.55, 1, age)), Math.floor(hashed(seed, k, 55, cycle) * chosen.length) + 0.98 * hashed(seed, k, 56, cycle), side * 0.7 * age + Math.atan2(vx, -vy)];
        }
        seen.drawn = drawn;
        gpu.pass({ program: draw, inputs: { uImage: input, uSource: source, uAtlas: atlasTexture() }, uniforms, target: output });
      },
      dispose() {
        if (atlas) gpu.release(atlas);
        atlas = null;
      },
    };
  },
};
