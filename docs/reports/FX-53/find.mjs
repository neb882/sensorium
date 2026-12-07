// FX-53's look: finds the moments of the strip's three rows and prints them as jobs for draw.mjs.
import { Schedule, onScreen, envelope, movesOf, walkOf, postureOf, scuttleOf } from '../../../web/effects/apparitions.js';
const base = { figures: 0, walkers: 0, spiders: 0, insects: 0, busy: 0, blur: 0.004, dark: 0.5, stir: 0, cross: 0, scuttle: 0 };
const jobs = [];
// Row 1: a walking figure, fully shown for one leg cycle.
const walk = { ...base, figures: 1, cross: 1 };
outer: for (let seed = 1; seed < 40; seed++) {
  const sch = new Schedule(seed);
  for (let t = 3; t < 60; t += 0.25) {
    const th = onScreen(sch, t, walk);
    if (th.length !== 1) continue;
    const e = th[0].e;
    const cycle = 2 / walkOf(e, { found: { x: 300, y: 0 }, cross: 1 }, 960, 540).steps;
    if (envelope(e, t) === 1 && envelope(e, t + cycle) === 1 && e.hold > 4 && e.look[1] > 0.5) {
      const mid = e.start + e.fin + e.hold / 2;
      const t0 = Math.max(t, mid - cycle / 2);
      if (envelope(e, t0 + cycle) < 1) continue;
      jobs.push({ name: 'walk', seed, values: walk, times: Array.from({ length: 8 }, (_, i) => t0 + (i * cycle) / 8), note: { s: e.s, n: e.n } });
      break outer;
    }
  }
}
// Row 2: a standing figure at rest, then at the peak of each movement.
const stand = { ...base, figures: 1, stir: 1 };
const want = ['lean', 'head', 'arm', 'glide'];
const peaks = {};
for (let seed = 1; seed < 80 && Object.keys(peaks).length < 4; seed++) {
  const sch = new Schedule(seed);
  for (let t = 3; t < 90; t += 0.5) {
    const th = onScreen(sch, t, stand);
    if (th.length !== 1) continue;
    const e = th[0].e;
    for (const b of movesOf(e, 1)) {
      if (!b.moving || peaks[b.kind]) continue;
      const peak = b.start + b.rise;
      if (envelope(e, peak) === 1 && b.start > e.start + 1 && (b.kind !== 'arm' || b.amount > 1.0)) {
        // the at-rest frame: from the figure's first frame, just before this beat starts at stir 0
        peaks[b.kind] = { seed, t0: Math.max(0, e.start + e.fin + 0.01), peak, kind: b.kind, side: b.side, amount: b.amount };
      }
    }
  }
}
for (const k of want) {
  const p = peaks[k];
  jobs.push({ name: `stand-${k}`, seed: p.seed, values: stand, times: [p.t0, p.peak], note: p });
  jobs.push({ name: `rest-${k}`, seed: p.seed, values: { ...stand, stir: 0 }, times: [p.t0, p.peak], note: p });
}
// Row 3: a scuttling spider with runs in a 3 second window.
const spid = { ...base, spiders: 1, scuttle: 1 };
outer3: for (let seed = 1; seed < 60; seed++) {
  const sch = new Schedule(seed);
  for (let t = 3; t < 90; t += 0.25) {
    const th = onScreen(sch, t, spid);
    if (th.length !== 1) continue;
    const e = th[0].e;
    if (envelope(e, t) < 1 || envelope(e, t + 3) < 1) continue;
    let runs = 0;
    for (let i = 0; i < 8; i++) if (scuttleOf(e, { x: 100, y: 270 }, t - e.start + (3 * i) / 7, 960, 540).running) runs++;
    if (runs >= 2) {
      jobs.push({ name: 'spider', seed, values: spid, times: Array.from({ length: 8 }, (_, i) => t + (3 * i) / 7), note: { s: e.s, n: e.n } });
      break outer3;
    }
  }
}
console.log(JSON.stringify(jobs, null, 1));
