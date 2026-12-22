// The awkward colours of colour enhancement: the Python divides by zero on purpose and lets inf sort it out.
// A shader must not, so these are pixels where the guards matter, held to the same bound as the pictures.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, compare, pageRender, ready } from './pagetools.mjs';

const PIXELS = [
  [128, 128, 128], // a grey: no move at all, every division is by zero
  [0, 0, 0], [255, 255, 255], [1, 1, 1], [254, 254, 254],
  [255, 0, 0], [0, 255, 0], [0, 0, 255], // the six pure colours
  [0, 255, 255], [255, 0, 255], [255, 255, 0],
  [0, 255, 100], [255, 100, 0], [100, 0, 255], // one channel exactly at 0 and one at 1
  [255, 0, 128], [255, 255, 254], // a channel at 1 beside others, one nearly grey
  // Colours that do move, near grey and far from it. A colour with a channel at 0 or 1 has no room to move.
  [200, 100, 100], [100, 150, 200], [50, 60, 70], [130, 128, 127], [129, 128, 128], [255, 128, 128], [250, 5, 5], [20, 30, 10],
];
const WIDTH = 8;

let site, browser, session, folder, picture, strongest, spared;
before(async () => {
  folder = tempFolder('colour');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  const file = path.join(folder, 'awkward.png');
  uv(['web/tests/tiny_png.py', file, String(WIDTH), ...PIXELS.map((p) => p.join(','))]);
  picture = { file, ...readPng(file) };
  assert.deepEqual([...picture.rgb], PIXELS.flat(), 'the made picture holds the pixels asked for');
  // The strongest vividness the effect allows (the example profile stops at 1.2).
  strongest = { file: path.join(folder, 'strongest.json'), data: { format: 1, name: 'strongest', class: 'test', about: 'For a test.', effects: [{ effect: 'colour-enhancement', standing: 'guessed', source: 'For a test.', params: { vividness: [[0, 0], [1, 2]] } }] } };
  fs.writeFileSync(strongest.file, JSON.stringify(strongest.data));
  // The same with faint colours spared in full (FX-76).
  spared = { file: path.join(folder, 'spared.json'), data: { ...strongest.data, name: 'spared', effects: [{ ...strongest.data.effects[0], params: { vividness: [[0, 0], [1, 2]], spare: [[0, 1]] } }] } };
  fs.writeFileSync(spared.file, JSON.stringify(spared.data));
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const [name, intensity] of [['example', 0.5], ['example', 1], ['strongest', 0.1], ['strongest', 1], ['spared', 1]]) {
  test(`the awkward colours match the reference: ${name} at ${intensity}`, async () => {
    const profile = name === 'example'
      ? { file: path.join(ROOT, 'tests/profiles/example.json'), data: JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8')) }
      : name === 'spared' ? spared : strongest;
    const wanted = referenceRender(picture.file, profile.file, intensity, folder, `awkward-${name}-${intensity}`);
    const got = await pageRender(session.page, picture, profile.data, intensity);
    const { max, mean, at } = compare(got, wanted);
    console.log(`difference awkward ${name} ${intensity}: largest ${max} levels (pixel ${at.x + at.y * WIDTH}, channel ${at.channel}), mean ${mean.toFixed(4)}`);
    assert.ok(max <= 2, `the largest difference is ${max} levels, at pixel ${at.x + at.y * WIDTH} (${PIXELS[at.x + at.y * WIDTH]}), channel ${at.channel}`);
    assert.ok(mean < 0.5, `the mean difference is ${mean}`);
    const moved = PIXELS.filter((_, i) => got.rgb[i * 3] !== picture.rgb[i * 3] || got.rgb[i * 3 + 1] !== picture.rgb[i * 3 + 1] || got.rgb[i * 3 + 2] !== picture.rgb[i * 3 + 2]).length;
    assert.ok(moved >= 3, `the effect moved ${moved} of the pixels, so the comparison is of a changed picture`);
    // Nothing is NaN or out of range: every byte is a number from 0 to 255 by construction, so check against black.
    const blackened = [...got.rgb].filter((v, i) => v === 0 && picture.rgb[i] !== 0 && wanted.rgb[i] !== 0);
    assert.equal(blackened.length, 0, 'no channel was lost to a NaN');
  });
}

test('a grey stays exactly grey, and a colour at the limit does not move', async () => {
  const got = await pageRender(session.page, picture, strongest.data, 1);
  const grey = got.rgb.slice(0, 3);
  assert.deepEqual([...grey], [128, 128, 128]);
  assert.deepEqual([...got.rgb.slice(15, 18)], [255, 0, 0], 'pure red is already as vivid as the screen can show');
});

test('no console errors while the awkward colours were rendered', () => {
  assert.deepEqual(session.problems, []);
});
