// Not a test: writes the strip for the look at nystagmus under docs/reports/WB-13/, the page's frames above the Python's
// and below them each frame's difference from the input multiplied by 8, for frames 5, 6, 11 and 17 of a clip of the
// synthetic scene at 24 a second through tests/profiles/nystagmus.json at 1. Only a synthetic picture is drawn.
//   node web/tests/make_nystagmus_strip.mjs
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { ready, pictureArgs } from './pagetools.mjs';
import { pythonSeeds } from './effecttools.mjs';

const FRAMES = [5, 6, 11, 17];
const PROFILE = path.join(ROOT, 'tests/profiles/nystagmus.json');
const folder = tempFolder('nystagmus-strip');
const target = path.join(ROOT, 'docs/reports/WB-13');
fs.mkdirSync(target, { recursive: true });
const scene = path.join(folder, 'scene.png');
uv(['sensorium', 'synth', 'scene', scene]);
const picture = { file: scene, ...readPng(scene) };

// The Python's frames: a folder of copies of the scene at 24 a second.
const input = path.join(folder, 'in');
const output = path.join(folder, 'out');
fs.mkdirSync(input);
for (let n = 0; n <= 17; n++) fs.copyFileSync(scene, path.join(input, `${String(n).padStart(4, '0')}.png`));
uv(['sensorium', 'render', input, '-p', PROFILE, '-i', '1', '--fps', '24', '-o', output]);

const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
const frames = await page.evaluate(({ picture, profile, seeds, wanted }) => {
  const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
  const made = window.sensorium.clip(profile, { seeds });
  const out = [];
  try {
    for (const n of wanted) {
      const drawn = made.frame(new ImageData(bytes.slice(), picture.width, picture.height), 1, {}, { seconds: n / 24 });
      let text = '';
      for (let i = 0; i < drawn.data.length; i += 8192) text += String.fromCharCode(...drawn.data.subarray(i, i + 8192));
      out.push(btoa(text));
    }
  } finally {
    made.dispose();
  }
  return out;
}, { picture: pictureArgs(picture), profile: JSON.parse(fs.readFileSync(PROFILE, 'utf8')), seeds: pythonSeeds(PROFILE), wanted: FRAMES });
const raw = path.join(folder, 'page.raw');
fs.writeFileSync(raw, Buffer.concat(frames.map((text) => {
  const rgba = Buffer.from(text, 'base64');
  const rgb = Buffer.alloc((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]; }
  return rgb;
})));
uv(['web/tests/nystagmus_strip.py', path.join(target, 'nystagmus-scene.png'), 'the scene through tests/profiles/nystagmus.json at 1, 24 a second', scene, raw, output, ...FRAMES.map(String)]);
console.log('written nystagmus-scene.png');
await browser.close();
await site.close();
fs.rmSync(folder, { recursive: true, force: true });
