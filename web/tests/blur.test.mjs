// The blur beyond the two test pictures: its kernel as the Python works it out, pictures of other sizes
// and shapes (a radius longer than the picture included), and the 1920 by 1080 frame.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, compare, pageRender, ready } from './pagetools.mjs';

const acuity = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/acuity.json'), 'utf8'));
let site, browser, session, folder;
before(async () => {
  folder = tempFolder('blur');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

test('the kernel has the sigma, radius and sum that the Python works out, at several picture heights', async () => {
  const cases = [[0.0001, 100], [0.001, 192], [0.01, 192], [0.03, 192], [0.05, 192], [0.01, 1080], [0.05, 1080], [0.02, 7], [0.05, 1]];
  const keys = cases.map(([blur, height]) => `${blur}:${height}`);
  const wanted = JSON.parse(uv(['web/tests/kernel.py', ...keys]));
  const got = await session.page.evaluate(async (cases) => {
    const { kernel } = await import('./effects/visual-acuity-suppression.js');
    return cases.map(([blur, height]) => kernel(blur, height));
  }, cases);
  cases.forEach(([blur, height], i) => {
    const expected = wanted[keys[i]];
    assert.equal(got[i].radius, expected.radius, `radius at blur ${blur}, height ${height}`);
    assert.ok(Math.abs(got[i].sigma - expected.sigma) < 1e-12, `sigma at blur ${blur}, height ${height}`);
    assert.ok(Math.abs(got[i].norm - expected.norm) < 1e-9 * expected.norm, `norm at blur ${blur}, height ${height}: ${got[i].norm} against ${expected.norm}`);
  });
  assert.equal(got[4].radius, 39, 'at 192 and 0.05 the radius is 39 (ceil of 4 times 9.6)');
});

// A picture made of pseudo-random pixels, written as a PNG by the Python tools so that the reference reads it.
function noisyPicture(name, width, height) {
  let h = width * 7919 + height;
  const pixels = [];
  for (let i = 0; i < width * height; i++) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    pixels.push(`${(h >>> 8) & 255},${(h >>> 16) & 255},${(h >>> 24) & 255}`);
  }
  const file = path.join(folder, `${name}.png`);
  uv(['web/tests/tiny_png.py', file, String(width), ...pixels]);
  return { file, ...readPng(file) };
}

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [3, 3]]) {
  for (const intensity of [0.5, 1]) {
    test(`pictures of other shapes match the reference: ${width} by ${height} at ${intensity}`, async () => {
      const picture = noisyPicture(`noise-${width}x${height}`, width, height);
      assert.equal(picture.width, width);
      const profile = path.join(ROOT, 'tests/profiles/acuity.json');
      const wanted = referenceRender(picture.file, profile, intensity, folder, `noise-${width}x${height}-${intensity}`);
      const got = await pageRender(session.page, picture, acuity, intensity);
      const { max, mean, at } = compare(got, wanted);
      console.log(`difference noise ${width}x${height} ${intensity}: largest ${max} levels (x ${at.x}, y ${at.y}), mean ${mean.toFixed(4)}`);
      assert.ok(max <= 2, `the largest difference is ${max} levels at x ${at.x}, y ${at.y}`);
      assert.ok(mean < 0.5);
    });
  }
}

test('colour enhancement on pictures of other shapes matches the reference', async () => {
  const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
  for (const [width, height] of [[53, 41], [1, 9], [9, 1]]) {
    const picture = noisyPicture(`ce-${width}x${height}`, width, height);
    const wanted = referenceRender(picture.file, path.join(ROOT, 'tests/profiles/example.json'), 1, folder, `ce-${width}x${height}`);
    const got = await pageRender(session.page, picture, example, 1);
    const { max, mean } = compare(got, wanted);
    assert.ok(max <= 2 && mean < 0.5, `${width} by ${height}: largest ${max}, mean ${mean}`);
  }
});

test('a 1920 by 1080 frame goes through the blur and comes back the same size, with its brightness kept', async () => {
  const result = await session.page.evaluate(async (acuity) => {
    const width = 1920, height = 1080;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        data[i] = (x * 255) / width; data[i + 1] = (y * 255) / height; data[i + 2] = ((x ^ y) & 255); data[i + 3] = 255;
      }
    }
    const out = await window.sensorium.render(new ImageData(data, width, height), acuity, 0.2);
    // The blur mixes light, so it keeps the picture's brightness to within a few levels. (It is mixed in linear
    // light, so a picture of fine contrast comes out a little brighter when read as sRGB values.) At this size the
    // render is only measured, not compared with the Python render, which takes several seconds a frame.
    const mean = (array) => { let total = 0; for (let i = 0; i < array.length; i += 4) total += array[i] + array[i + 1] + array[i + 2]; return total / (array.length / 4 * 3); };
    return { width: out.width, height: out.height, before: mean(data), after: mean(out.data) };
  }, acuity);
  assert.deepEqual([result.width, result.height], [1920, 1080]);
  assert.ok(Math.abs(result.before - result.after) < 6, `mean ${result.before} then ${result.after}`);
});

test('no console errors during the blur tests', () => {
  assert.deepEqual(session.problems, []);
});
