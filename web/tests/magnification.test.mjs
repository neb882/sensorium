// Magnification in the page, held to the Python renderer: the test profile on both pictures at three intensities,
// each value of its one parameter, pictures of odd and thin shapes, a flat frame that stays flat to the last bit, and
// a read that lands on a pixel and gives that pixel back. The bound is the same as everywhere: 2 levels at most in any
// channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture } from './effecttools.mjs';
import { runEffectOnFloats, randomFloats, flatFloats, enlargedPicture } from './floattools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(new URL('../..', import.meta.url).pathname, 'tests/profiles/magnification.json');

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('magnification');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));
const zoomed = (zoom) => profileOf('magnification', { zoom: [[0, 0], [1, zoom]] });

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: magnification on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `magnification ${pictureName} ${intensity}`, got, wanted);
      // The comparison is of a picture the effect changed: at intensity 1 the page's picture is not the input.
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `magnification left ${pictureName} as it was`);
    });
  }
}

for (const zoom of [0.05, 0.5]) {
  test(`a value of zoom matches the reference: ${zoom}`, async () => {
    const data = zoomed(zoom);
    const file = writeProfile(folder, data, `zoom-${zoom}`);
    for (const pictureName of PICTURES) {
      const wanted = referenceRender(pictures[pictureName].file, file, 1, folder, `zoom-${zoom}-${pictureName}`);
      const got = await pageRender(session.page, pictures[pictureName], data, 1);
      holdsBound(assert, `magnification zoom ${zoom} ${pictureName}`, got, wanted);
      // The parameter moves the picture: the same profile with zoom at its default (0) is the input.
      assert.ok(compare(got, pictures[pictureName]).max > 2, `zoom ${zoom} left ${pictureName} as it was`);
      const unmoved = await pageRender(session.page, pictures[pictureName], profileOf('magnification', { zoom: [[0, 0], [1, 0]] }), 1);
      samePixels(unmoved, pictures[pictureName], 'zoom 0 is not the input');
    }
  });
}

test('a larger zoom gives a larger change', async () => {
  const small = await pageRender(session.page, pictures.scene, zoomed(0.05), 1);
  const large = await pageRender(session.page, pictures.scene, zoomed(0.5), 1);
  assert.ok(compare(large, pictures.scene).mean > compare(small, pictures.scene).mean);
});

// ---- pictures of odd shapes ----

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.equal(picture.width, width);
    assert.equal(picture.height, height);
    const wanted = referenceRender(picture.file, PROFILE, 1, folder, `odd-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, profile, 1);
    holdsBound(assert, `magnification ${width}x${height}`, got, wanted);
  });
}

test('a picture 1920 by 1080 matches the reference', async () => {
  const picture = enlargedPicture(folder, pictures.scene.file, 1920, 1080, 'scene-1080p');
  const wanted = referenceRender(picture.file, PROFILE, 1, folder, 'big-ref');
  const got = await pageRender(session.page, picture, profile, 1);
  holdsBound(assert, 'magnification 1920x1080', got, wanted);
  assert.ok(compare(got, picture).max > 2);
});

// ---- the hold between the input's own pixels ----

/** A picture of one colour, as the page takes pictures (raw RGB), and as a file for the Python. */
function flatPicture(width, height, colour) {
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) rgb.set(colour, i * 3);
  const file = path.join(folder, `flat-${width}x${height}-${colour.join('-')}.png`);
  uv(['web/tests/tiny_png.py', file, String(width), ...Array.from({ length: width * height }, () => colour.join(','))]);
  return { file, width, height, rgb };
}

for (const [zoom, colour] of [[0.3, [123, 45, 200]], [0.5, [17, 17, 17]], [0.07, [255, 254, 1]], [0.5, [0, 0, 0]]]) {
  test(`a flat frame stays flat to the last bit: zoom ${zoom}, colour ${colour}`, async () => {
    const picture = flatPicture(40, 30, colour);
    const got = await pageRender(session.page, picture, zoomed(zoom), 1);
    samePixels(got, picture, `a flat frame of ${colour} changed`);
    const wanted = referenceRender(picture.file, writeProfile(folder, zoomed(zoom), `flat-${zoom}`), 1, folder, `flat-${zoom}-${colour.join('-')}-ref`);
    samePixels(wanted, picture, 'the reference changed a flat frame');
  });
}

test('a read that lands on a pixel gives that pixel back: zoom 0.5 on a picture 7 by 7', async () => {
  const picture = noisyPicture(folder, 'lands-7x7', 7, 7);
  const got = await pageRender(session.page, picture, zoomed(0.5), 1);
  // The centre is (3, 3) and a read is at 3 + (x - 3) / 1.5, so the pixels 0, 3 and 6 read the pixels 1, 3 and 5.
  const reads = { 0: 1, 3: 3, 6: 5 };
  for (const [y, sy] of Object.entries(reads)) {
    for (const [x, sx] of Object.entries(reads)) {
      for (let c = 0; c < 3; c++) {
        assert.equal(got.rgb[(y * 7 + Number(x)) * 3 + c], picture.rgb[(sy * 7 + sx) * 3 + c], `pixel (${x}, ${y}) channel ${c} is not the pixel (${sx}, ${sy})`);
      }
    }
  }
});

// ---- the same, in 32-bit floats ----
// In an 8-bit picture the rounding hides what the hold between the input's pixels is for. Here the effect's output is
// read as floats, so a flat frame must be the very same numbers, and a read that lands on a pixel must give that
// pixel's numbers back, bit for bit.

for (const [zoom, colour] of [[0.3, [0.1234567, 0.5, 0.7777777]], [0.5, [0.01, 0.2, 0.999]], [0.07, [0.31, 0.62, 0.93]], [0.45, [0.0031, 0.04, 0.9999]]]) {
  test(`a flat frame of floats comes out the same bit for bit: zoom ${zoom}, colour ${colour}`, async () => {
    const floats = flatFloats(24, 18, colour);
    const out = await runEffectOnFloats(session.page, 'magnification', 24, 18, floats, { zoom, widen: 1 });
    assert.deepEqual(Array.from(out), Array.from(floats));
  });
}

test("a read that lands on a pixel gives that pixel's floats back, bit for bit: zoom 0.5 on a picture 31 by 31", async () => {
  const floats = randomFloats(31, 31, 7);
  const out = await runEffectOnFloats(session.page, 'magnification', 31, 31, floats, { zoom: 0.5, widen: 1 });
  let exact = 0;
  // The centre is (15, 15) and a read is at 15 + (x - 15) / 1.5: whole where x - 15 is a multiple of 3.
  for (let y = 0; y < 31; y += 3) {
    for (let x = 0; x < 31; x += 3) {
      const sx = 15 + (x - 15) / 1.5, sy = 15 + (y - 15) / 1.5;
      for (let c = 0; c < 3; c++) {
        assert.equal(out[(y * 31 + x) * 4 + c], floats[(sy * 31 + sx) * 4 + c], `pixel (${x}, ${y}) channel ${c} is not the pixel (${sx}, ${sy})`);
      }
      exact++;
    }
  }
  assert.equal(exact, 121);
});

test('every number of the result lies between the lowest and the highest of the four pixels it was read from', async () => {
  const [width, height, zoom] = [41, 33, 0.3];
  const floats = randomFloats(width, height, 11, 0.02, 0.98);
  const out = await runEffectOnFloats(session.page, 'magnification', width, height, floats, { zoom, widen: 1 });
  const cx = (width - 1) / 2, cy = (height - 1) / 2;
  let checked = 0, strictlyInside = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = Math.min(Math.max(cx + (x - cx) / (1 + zoom), 0), width - 1), py = Math.min(Math.max(cy + (y - cy) / (1 + zoom), 0), height - 1);
      // A read within a hair of a whole number could fall either side of it in 32 bits, so it is left out.
      const nearWhole = (v) => Math.abs(v - Math.round(v)) < 1e-4;
      if (nearWhole(px) || nearWhole(py)) continue;
      const x0 = Math.floor(px), y0 = Math.floor(py);
      const x1 = Math.min(x0 + 1, width - 1), y1 = Math.min(y0 + 1, height - 1);
      for (let c = 0; c < 3; c++) {
        const four = [floats[(y0 * width + x0) * 4 + c], floats[(y0 * width + x1) * 4 + c], floats[(y1 * width + x0) * 4 + c], floats[(y1 * width + x1) * 4 + c]];
        const value = out[(y * width + x) * 4 + c];
        assert.ok(value >= Math.min(...four) && value <= Math.max(...four), `(${x}, ${y}) channel ${c}: ${value} outside ${four}`);
        if (value > Math.min(...four) && value < Math.max(...four)) strictlyInside++;
        checked++;
      }
    }
  }
  assert.ok(checked > 3000 && strictlyInside > checked / 2, 'most reads are mixes that lie strictly between their pixels');
});

test('no console errors or failed requests while magnification was rendered', () => {
  assert.deepEqual(session.problems, []);
});
