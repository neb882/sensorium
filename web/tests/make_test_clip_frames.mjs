// Not a test: writes the pictures for WB-15's look check under docs/reports/WB-15/. Frames 0, 60, 120 and 180 of the test
// video as the page makes them, and the same frames through tests/profiles/ketamine.json at 0.5 from the page beside the
// Python's (the clip drawn from frame 0 in order at 24 a second, since tracers remembers). They show only the CC0
// photograph and the yellow disc.
//   node web/tests/make_test_clip_frames.mjs
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, tempFolder, ROOT } from './support.mjs';
import { ready, rgbaToRgb } from './pagetools.mjs';
import { readFolder } from './tracertools.mjs';

const SHOWN = [0, 60, 120, 180];
const KETAMINE = path.join(ROOT, 'tests/profiles/ketamine.json');
const ketamine = JSON.parse(fs.readFileSync(KETAMINE, 'utf8'));
const folder = tempFolder('test-clip-frames');
const target = path.join(ROOT, 'docs/reports/WB-15');
fs.mkdirSync(target, { recursive: true });
const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);

const name = (i) => String(i).padStart(3, '0');
const rawOf = (label, rgb) => {
  const file = path.join(folder, `${label}.raw`);
  fs.writeFileSync(file, Buffer.from(rgb));
  return file;
};
const bytesOf = (base64) => rgbaToRgb(new Uint8Array(Buffer.from(base64, 'base64')));

// The page's frames, as made.
for (const i of SHOWN) {
  const base64 = await page.evaluate(async (i) => {
    const image = await window.sensorium.testFrame(i);
    let text = '';
    for (let k = 0; k < image.data.length; k += 8192) text += String.fromCharCode(...image.data.subarray(k, k + 8192));
    return btoa(text);
  }, i);
  const raw = rawOf(`frame-${i}`, bytesOf(base64));
  uv(['web/tests/testclip_sheet.py', path.join(target, `frame-${name(i)}.jpg`), '640', '360', `The test video, frame ${i} (${(i / 24).toFixed(3)} s), as the page makes it`, 'page', raw]);
}

// Through ketamine at 0.5, frames 0 to 180 in order, the page beside the Python.
const frames = path.join(folder, 'frames');
uv(['web/tests/testclip.py', frames, '0', String(SHOWN.at(-1) + 1)]);
const rendered = path.join(folder, 'ketamine');
uv(['sensorium', 'render', frames, '-p', KETAMINE, '-i', '0.5', '--fps', '24', '-o', rendered]);
const python = readFolder(rendered);
await page.evaluate((profile) => { window.__made = window.sensorium.clip(profile); }, ketamine);
for (let i = 0; i <= SHOWN.at(-1); i++) {
  const base64 = await page.evaluate(async (i) => {
    const drawn = window.__made.frame(await window.sensorium.testFrame(i), 0.5, {}, { seconds: i / 24 });
    let text = '';
    for (let k = 0; k < drawn.data.length; k += 8192) text += String.fromCharCode(...drawn.data.subarray(k, k + 8192));
    return btoa(text);
  }, i);
  if (!SHOWN.includes(i)) continue;
  const mine = rawOf(`page-ketamine-${i}`, bytesOf(base64));
  const theirs = rawOf(`python-ketamine-${i}`, python.rgb[i]);
  uv(['web/tests/testclip_sheet.py', path.join(target, `ketamine-0.5-frame-${name(i)}.jpg`), '640', '360',
    `The test video through tests/profiles/ketamine.json at 0.5, frame ${i} (${(i / 24).toFixed(3)} s), drawn in order from frame 0`,
    'page (window.sensorium.clip)', mine, 'Python (sensorium render FOLDER --fps 24)', theirs]);
}
await page.evaluate(() => window.__made.dispose());
for (const file of fs.readdirSync(target)) console.log(`${file}: ${fs.statSync(path.join(target, file)).size} bytes`);
await browser.close();
await site.close();
fs.rmSync(folder, { recursive: true, force: true });
process.exit(0);
