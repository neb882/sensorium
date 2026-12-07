// Check 2 of FX-53: 12 frames (the chart, the test video's frame 60, a forest window; 4 times each), every kind at 1,
// seed 5, dark 0. argv[2]: the JSON file to write; argv[3] 'extra' passes stir, cross and scuttle at 0. Needs
// out/fx53/chart.png (uv run sensorium synth chart out/fx53/chart.png). Run from the repository's top folder.
import fs from 'node:fs';
import { serve, launch, openPage, readPng, rgbToRgba } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';
import { installForest } from '../../../web/tests/followtools.mjs';
const out = process.argv[2];
const extra = process.argv[3] === 'extra';
const site = await serve();
const browser = await launch();
const session = await openPage(browser, site);
await ready(session.page);
await installForest(session.page);
const { width, height, rgb } = readPng('out/fx53/chart.png');
const chart = { width, height, b64: Buffer.from(rgbToRgba(rgb)).toString('base64') };
const frames = await session.page.evaluate(async ({ chart, extra }) => {
  const api = window.sensorium;
  const values = { figures: 1, walkers: 1, spiders: 1, insects: 1, busy: 1, blur: 0.004, dark: 0 };
  if (extra) Object.assign(values, { stir: 0, cross: 0, scuttle: 0 });
  const kinds = ['figures', 'walkers', 'spiders', 'insects'];
  const params = Object.fromEntries(Object.entries(values).map(([n, v]) => [n, kinds.includes(n) ? [[0, 0], [1, v]] : [[0, v]]]));
  const profile = { format: 1, name: 'fx53-base', class: 'test', about: 'Made by a test.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a test.', params }] };
  const pictures = [
    new ImageData(Uint8ClampedArray.from(atob(chart.b64), (c) => c.charCodeAt(0)), chart.width, chart.height),
    await api.testFrame(60),
    window.forestWindows.windowAt(300, 200),
  ];
  const got = [];
  for (const image of pictures) {
    const clip = api.clip(profile, { seeds: [5] });
    try {
      for (const t of [3, 7.5, 12.25, 20]) {
        const d = clip.frame(image, 1, {}, { seconds: t });
        got.push(Array.from(d.data).join(','));
      }
    } finally { clip.dispose(); }
  }
  return got;
}, { chart, extra });
fs.writeFileSync(out, JSON.stringify(frames));
console.log(`${frames.length} frames written to ${out}`);
await browser.close();
await site.close();
