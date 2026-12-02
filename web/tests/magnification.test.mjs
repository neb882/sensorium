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

test('no console errors or failed requests while magnification was rendered', () => {
  assert.deepEqual(session.problems, []);
});
