// The heart of the page: its pixels held to the Python renderer's. `uv run sensorium render` makes the
// reference, `window.sensorium.render` the page's, and they may differ by 2 levels at most in any channel of
// any pixel, and by under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, compare, pageRender, ready, rgbaToRgb } from './pagetools.mjs';

const MAX_LEVELS = 2;
const MEAN_LEVELS = 0.5;
const PROFILES = ['example', 'acuity'];
const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];

let site, browser, session, folder;
const pictures = {};
const profiles = {};

before(async () => {
  folder = tempFolder('reference');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  for (const name of PROFILES) {
    const file = path.join(ROOT, 'tests/profiles', `${name}.json`);
    profiles[name] = { file, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const pictureName of PICTURES) {
  for (const profileName of PROFILES) {
    for (const intensity of INTENSITIES) {
      test(`same as the reference: ${pictureName} through ${profileName} at ${intensity}`, async () => {
        const picture = pictures[pictureName];
        const wanted = referenceRender(picture.file, profiles[profileName].file, intensity, folder, `${pictureName}-${profileName}-${intensity}`);
        const got = await pageRender(session.page, picture, profiles[profileName].data, intensity);
        const { max, mean, at } = compare(got, wanted);
        console.log(`difference ${pictureName} ${profileName} ${intensity}: largest ${max} levels (at x ${at.x}, y ${at.y}, channel ${at.channel}), mean ${mean.toFixed(4)}`);
        assert.ok(max <= MAX_LEVELS, `the largest difference is ${max} levels, at x ${at.x}, y ${at.y}, channel ${at.channel}`);
        assert.ok(mean < MEAN_LEVELS, `the mean difference is ${mean}`);
      });
    }
  }
}

test('intensity 0 gives the input back exactly, for both profiles and both pictures', async () => {
  for (const pictureName of PICTURES) {
    for (const profileName of PROFILES) {
      const picture = pictures[pictureName];
      const got = await pageRender(session.page, picture, profiles[profileName].data, 0);
      assert.deepEqual(got.rgb, picture.rgb, `${pictureName} through ${profileName} at 0 is not the input`);
      assert.ok(got.rgba.every((v, i) => i % 4 !== 3 || v === 255), 'alpha is 255 everywhere');
    }
  }
});

test('alpha in the input is ignored', async () => {
  const picture = pictures.scene;
  const { page } = session;
  const result = await page.evaluate(async ({ picture, profile }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const opaque = await window.sensorium.render(new ImageData(bytes.slice(), picture.width, picture.height), profile, 1);
    const opaqueOff = await window.sensorium.render(new ImageData(bytes.slice(), picture.width, picture.height), profile, 0);
    for (let i = 3; i < bytes.length; i += 4) bytes[i] = 17;
    const clear = await window.sensorium.render(new ImageData(bytes.slice(), picture.width, picture.height), profile, 1);
    const clearOff = await window.sensorium.render(new ImageData(bytes.slice(), picture.width, picture.height), profile, 0);
    return {
      same: opaque.data.every((v, i) => v === clear.data[i]),
      sameOff: opaqueOff.data.every((v, i) => v === clearOff.data[i]),
      alpha: [...clear.data].filter((v, i) => i % 4 === 3).every((v) => v === 255),
      alphaOff: [...clearOff.data].filter((v, i) => i % 4 === 3).every((v) => v === 255),
    };
  }, { picture: (await import('./pagetools.mjs')).pictureArgs(picture), profile: profiles.example.data });
  assert.ok(result.same, 'a picture whose alpha is 17 renders as one whose alpha is 255');
  assert.ok(result.sameOff && result.alphaOff, 'and at intensity 0, where the pixels are copied without the card');
  assert.ok(result.alpha, 'the output is opaque');
});

test('no console errors or failed requests while the pictures were rendered', () => {
  assert.deepEqual(session.problems, []);
});
