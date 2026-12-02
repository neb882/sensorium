// Makes the data behind WB-10's figure and tables: the made-up flashing effect (web/tests/guardtools.mjs) on a flat grey
// of 0.5, 10 seconds at 30 frames a second, through `clip(profile, { guard })`, counted by the package and by the page's
// counter. These clips flash by design. They are only counted: nothing here is shown to a person.
//
//   node docs/reports/WB-10/figure.mjs        writes series.json and rates.json beside this file
//   uv run docs/reports/WB-10/draw.py         draws figure.png from series.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, openPage, tempFolder } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';
import { registerSquare, squareProfile, installGuarded, pythonCount, secondsOf } from '../../../web/tests/guardtools.mjs';
import { FlashCounter } from '../../../web/lib/flash.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = await serve();
const browser = await launch();
const { page, problems } = await openPage(browser, site);
await ready(page);
await registerSquare(page);
await installGuarded(page);
const folder = tempFolder('wb10-figure');
const times = secondsOf(300);
const run = (hz, guard, depth = [[0, 0], [1, 1]]) => page.evaluate((a) => window.__guarded(a), { profile: squareProfile(`wave${String(hz).replace('.', 'p')}`, { hz, depth }), times, guard });

/** The count over time: the flashes of the worst block in the one-second window that ends at each frame (the page's counter). */
function over(got) {
  const counter = new FlashCounter();
  return got.frames.map((frame, i) => {
    const figures = counter.push({ input: new Float32Array(576).fill(got.frames[0].inputBlock), output: Float32Array.from(frame.blocks) }, frame.seconds);
    return { t: frame.seconds, d: frame.damp, window: figures.window.output.worstBlock, drawn: frame.pixel, i };
  });
}

// The 4 a second source, with and without the guard.
const series = {};
for (const guard of [false, true]) {
  const got = await run(4, guard);
  series[guard ? 'with' : 'without'] = { acts: got.acts, stay: got.stay, count: pythonCount(folder, got.frames.map((f) => f.blocks), got.frames.map((f) => f.seconds)), frames: over(got) };
}
fs.writeFileSync(path.join(here, 'series.json'), JSON.stringify(series));

// Each rate, without and with the guard.
const rates = [];
for (const hz of [1, 2, 3, 4, 5, 6, 6.5, 7, 8, 10, 12, 15]) {
  const row = { hz };
  for (const guard of [false, true]) {
    const got = await run(hz, guard);
    const count = pythonCount(folder, got.frames.map((f) => f.blocks), got.frames.map((f) => f.seconds));
    row[guard ? 'with' : 'without'] = { worst_block: count.worst_block, at: count.worst_block_at, over: count.over, over_area: count.over_area, acts: got.acts.map((a) => Math.round(a * 100) / 100), stay: got.stay, lowest_d: Math.min(...got.frames.map((f) => f.damp)) };
  }
  rates.push(row);
}
fs.writeFileSync(path.join(here, 'rates.json'), JSON.stringify(rates, null, 1));
for (const row of rates) console.log(`${row.hz} a second: without ${row.without.worst_block}, with ${row.with.worst_block} (at ${row.with.at.toFixed(2)}), acts ${row.with.acts}, stay ${row.with.stay}`);
console.log('problems', problems);
fs.rmSync(folder, { recursive: true, force: true });
await browser.close();
await site.close();
