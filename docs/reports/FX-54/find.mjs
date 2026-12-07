// FX-54's look: finds the moments of the strip's three rows and prints them as jobs for FX-53's draw.mjs. Row 1, a figure
// walking across over one leg cycle; row 2, a standing figure at rest and at the peak of a lean, an arm and a glide; row
// 3, a scuttling spider found on dark ground that runs onto lit ground, over 3 seconds. Row 3 reads the room at 960 by 540
// (ROOM, a PNG) and works out its coarse light here as the module does (boxes of a thirty-sixth of the height, a Gaussian
// of a twentieth of it), to find a spider whose place is dark and whose run takes it where the light is 3 times as much.
// Run from the repository's top folder:
//   node docs/reports/FX-54/find.mjs ROOM > jobs.json
import { readPng } from '../../../web/tests/support.mjs';
import { Schedule, onScreen, envelope, movesOf, walkOf, scuttleOf, placeOf, lightAt, shownOf } from '../../../web/effects/apparitions.js';

const base = { figures: 0, walkers: 0, spiders: 0, insects: 0, busy: 1, blur: 0.004, dark: 0.5, stir: 0, cross: 0, scuttle: 0 };
const jobs = [];

// Row 1: a walking figure, fully shown for one leg cycle.
const walk = { ...base, figures: 1, cross: 1 };
outer: for (let seed = 1; seed < 60; seed++) {
  const sch = new Schedule(seed);
  for (let t = 3; t < 90; t += 0.25) {
    const th = onScreen(sch, t, walk);
    if (th.length !== 1) continue;
    const e = th[0].e;
    const cycle = 2 / walkOf(e, { found: { x: 300, y: 0 }, cross: 1 }, 960, 540).steps;
    if (envelope(e, t) === 1 && envelope(e, t + cycle) === 1 && e.look[1] > 0.5) {
      jobs.push({ name: 'walk', seed, values: walk, times: Array.from({ length: 8 }, (_, i) => t + (i * cycle) / 8), note: { s: e.s, n: e.n } });
      break outer;
    }
  }
}

// Row 2: a standing figure at rest, then at the peak of each movement.
const stand = { ...base, figures: 1, stir: 1 };
const peaks = {};
for (let seed = 1; seed < 120 && Object.keys(peaks).length < 3; seed++) {
  const sch = new Schedule(seed);
  for (let t = 3; t < 120; t += 0.5) {
    const th = onScreen(sch, t, stand);
    if (th.length !== 1) continue;
    const e = th[0].e;
    for (const b of movesOf(e, 1)) {
      if (!b.moving || peaks[b.kind]) continue;
      const peak = b.start + b.rise;
      if (envelope(e, peak) === 1 && b.start > e.start + 0.5 && (b.kind !== 'arm' || b.amount > 1.0)) {
        peaks[b.kind] = { seed, t0: Math.max(0, e.start + e.fin + 0.01), peak, kind: b.kind, side: b.side, amount: b.amount };
      }
    }
  }
}
for (const k of ['lean', 'arm', 'glide']) {
  const p = peaks[k];
  jobs.push({ name: `stand-${k}`, seed: p.seed, values: stand, times: [p.t0, p.peak], note: p });
}

// Row 3: a scuttling spider found on dark ground whose run takes it onto lit ground.
const { width, height, rgb } = readPng(process.argv[2]);
const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const step = Math.max(1, Math.round(height / 36));
const w = Math.ceil(width / step);
const h = Math.ceil(height / step);
const boxes = new Float64Array(w * h);
for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
  let sum = 0;
  let count = 0;
  for (let y = by * step; y < Math.min(height, by * step + step); y++) for (let x = bx * step; x < Math.min(width, bx * step + step); x++) {
    const k = 3 * (y * width + x);
    sum += 0.2126 * lin(rgb[k]) + 0.7152 * lin(rgb[k + 1]) + 0.0722 * lin(rgb[k + 2]);
    count++;
  }
  boxes[by * w + bx] = sum / count;
}
const sigma = (0.05 * height) / step;
const radius = Math.max(1, Math.ceil(3 * sigma));
const weights = Array.from({ length: 2 * radius + 1 }, (_, i) => Math.exp(-0.5 * ((i - radius) / sigma) ** 2));
const total = weights.reduce((a, b) => a + b, 0);
const held = (i, n) => Math.min(Math.max(i, 0), n - 1);
const pass = (src, dx, dy) => src.map((_, i) => {
  const x = i % w;
  const y = Math.floor(i / w);
  let sum = 0;
  for (let o = -radius; o <= radius; o++) sum += weights[o + radius] * src[held(y + dy * o, h) * w + held(x + dx * o, w)];
  return sum / total;
});
const grid = { w, h, step, lum: pass(pass(boxes, 1, 0), 0, 1) };
const spid = { ...base, spiders: 1, scuttle: 1, dark: 0.5 };
outer3: for (let seed = 1; seed < 200; seed++) {
  const sch = new Schedule(seed);
  for (let t = 3; t < 120; t += 0.25) {
    const th = onScreen(sch, t, spid);
    if (th.length !== 1 || th[0].e.start <= t - 0.25) continue;
    const e = th[0].e;
    const found = placeOf(e, grid, width, height, spid.dark, [], seed);
    if (!found) continue;
    const kept = { scuttle: 1, found: { x: found.x, y: found.y }, foundAt: t };
    // A 3-second window, while it is shown, in which it runs from where the light is its place's onto light 3 times it (and
    // over 0.05), there for 3 of its 8 frames or more.
    for (let a = t; a < t + 5; a += 0.25) {
      const times = Array.from({ length: 8 }, (_, i) => a + (3 * i) / 7);
      if (times.some((x) => shownOf(e, kept, x) < 1)) continue;
      const lights = times.map((x) => {
        const at = scuttleOf(e, found, x - e.start, width, height);
        return lightAt(grid, at.x, at.y);
      });
      if (lights[0] < 1.5 * found.light && lights.filter((l) => l > 3 * found.light && l > 0.05).length >= 3) {
        jobs.push({ name: 'spider', seed, values: spid, times: [t, ...times], note: { s: e.s, n: e.n, found: found.light, lights } });
        break outer3;
      }
    }
  }
}
console.log(JSON.stringify(jobs, null, 1));
