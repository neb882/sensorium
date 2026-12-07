// FX-54, change 5: the mean and the most things on screen by the schedule alone, over 3 minutes at 24 frames a second, for
// four seeds, at 0.4, 0.6, 0.8 and 1 of the deliriant draft's apparitions curves, and for insects alone at `busy` 0.5
// and 1. Run from the repository's top folder, with the module to measure:
//   node docs/reports/FX-54/counts.mjs web/effects/apparitions.js
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const file = path.resolve(process.argv[2] ?? 'web/effects/apparitions.js');
const { Schedule, onScreen } = await import(pathToFileURL(file).href);
const draft = JSON.parse(fs.readFileSync('web/profiles/deliriants-draft.json', 'utf8'));
const params = draft.effects.find((x) => x.effect === 'apparitions').params;
const curve = (points, x) => {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points.at(-1)[1];
};
const valuesAt = (x) => Object.fromEntries(Object.entries(params).map(([k, p]) => [k, curve(p, x)]));
const SEEDS = [0, 1, 7, 12345];

function measure(values) {
  let sum = 0;
  let frames = 0;
  let most = 0;
  for (const seed of SEEDS) {
    const schedule = new Schedule(seed);
    for (let i = 0; i < 24 * 180; i++) {
      const n = onScreen(schedule, i / 24, values).length;
      sum += n;
      frames++;
      most = Math.max(most, n);
    }
  }
  return { mean: sum / frames, most };
}

const rows = [];
for (const x of [0.4, 0.6, 0.8, 1]) rows.push([`draft at ${x}`, measure(valuesAt(x))]);
for (const busy of [0.5, 1]) rows.push([`insects alone, busy ${busy}`, measure({ figures: 0, walkers: 0, spiders: 0, insects: 1, busy, blur: 0.004, dark: 0.5 })]);
for (const [label, { mean, most }] of rows) console.log(`| ${label} | ${mean.toFixed(2)} | ${most} |`);
