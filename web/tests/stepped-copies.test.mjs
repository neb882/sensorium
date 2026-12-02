// Stepped copies in the page (WB-11), held to the Python renderer: the test profile on both pictures at three
// intensities, each value of each parameter, pictures of odd and thin shapes (one a tall, thin frame whose edge
// folds the read about two and a half times), a wave cut off at 0 that swells the copies out and clears them back,
// the list of effects the page has modules for, and the script's own arithmetic (the count and the weights). The
// bound is the same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels, differentPixels } from './pagetools.mjs';
import { profileOf, writeProfile, holdsBound, noisyPicture, referenceClip } from './effecttools.mjs';
import { opener } from './extratools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';
import { REACH, copiesProfile, bothRenders } from './copiestools.mjs';
import { copyCount, copyWeights } from '../effects/stepped-copies.js';
import { runEffectOnFloats, randomFloats } from './floattools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/copies.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('stepped-copies');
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

// ---- the test profile ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: stepped-copies on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity);
      holdsBound(assert, `stepped-copies ${pictureName} ${intensity}`, got, wanted);
      // The comparison is of a picture the effect changed: at intensity 1 the page's picture is not the input.
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `stepped-copies left ${pictureName} as it was`);
    });
  }
}

// ---- every parameter ----

// Each case is a parameter, a value of it, and the parameter's default (the profile without the parameter holds it).
// `reach` is [[0, 0], [1, 0.1]] in every profile, so that the effect is on at intensity 1.
const CASES = [
  ...[1, 2, 2.5, 3.49, 6].map((v) => ['copies', v, 4]),
  ...[-180, 90, 135].map((v) => ['angle', v, 0]),
  ...[0, 0.2, 0.8].map((v) => ['solidity', v, 0.4]),
  ...[0, 1].map((v) => ['fade', v, 0.5]),
  ...[-1, -0.4, 0.5, 1].map((v) => ['place', v, 0]),
];

const rendered = {}; // the page's render of each case, for the comparisons after the loop

for (const pictureName of PICTURES) {
  for (const [param, value, fallback] of CASES) {
    test(`a value of ${param} matches the reference and moves the picture: ${param} ${value} on ${pictureName}`, async () => {
      const picture = pictures[pictureName];
      const { got } = await bothRenders(assert, session, folder, picture, copiesProfile({ [param]: value }), `${param}-${value}-${pictureName}`);
      rendered[`${param}-${value}-${pictureName}`] = got;
      if (param === 'solidity' && value === 0) {
        // No light from the copies: the input back, bit for bit, in the page and in the Python.
        samePixels(got, picture, 'solidity 0 is not the input');
        samePixels(referenceRender(picture.file, writeProfile(folder, copiesProfile({ solidity: 0 }), 'solidity-0-again'), 1, folder, `solidity-0-again-${pictureName}`), picture, 'the reference changed the input at solidity 0');
      } else {
        assert.ok(compare(got, picture).max > 2, `${param} ${value} left ${pictureName} as it was`);
      }
      // The parameter has an effect: the same profile with the parameter at its default is another picture.
      const unmoved = await pageRender(session.page, picture, copiesProfile({ [param]: fallback }), 1);
      differentPixels(got, unmoved, `${param} ${value} gives what ${param} ${fallback} (its default) gives`);
      // Left out, the parameter is at its default, and that is the same picture.
      samePixels(await pageRender(session.page, picture, copiesProfile({}), 1), unmoved, `${param} left out is not ${param} at ${fallback}`);
    });
  }
}

test('2.5 and 3.49 copies are both three copies: the same picture as each other, and not the picture of two or four', async () => {
  for (const pictureName of PICTURES) {
    samePixels(rendered[`copies-2.5-${pictureName}`], rendered[`copies-3.49-${pictureName}`], 'copies 2.5 and 3.49 differ');
    differentPixels(rendered[`copies-2.5-${pictureName}`], rendered[`copies-2-${pictureName}`], 'copies 2.5 is the picture of 2');
    differentPixels(rendered[`copies-3.49-${pictureName}`], rendered[`copies-2-${pictureName}`], 'copies 3.49 is the picture of 2');
  }
});

test('a fade of 1 shows only the first copy: it is the picture of one copy at the same reach, on a reach that is a third as far', async () => {
  // One copy reaches the whole of `reach`; at fade 1 the first of three reaches a third of it and takes all the weight.
  const three = await pageRender(session.page, pictures.scene, copiesProfile({ copies: 3, fade: 1 }), 1);
  const one = await pageRender(session.page, pictures.scene, copiesProfile({ copies: 1, fade: 1 }, [[0, 0], [1, 0.1 / 3]]), 1);
  const { max, mean } = compare(three, one);
  assert.ok(max <= 1 && mean < 0.1, `three copies at fade 1 differ from one copy a third as far by ${max} levels (mean ${mean})`);
});

test('a frame where place is 1 keeps the input\'s own pixels on its edge, bit for bit, in the page and in the Python', async () => {
  const picture = pictures.scene;
  const { got, wanted } = await bothRenders(assert, session, folder, picture, copiesProfile({ place: 1 }), 'place-edge');
  for (const render of [got, wanted]) {
    const { width, height } = picture;
    const pixel = (image, x, y) => Array.from(image.rgb.subarray((y * width + x) * 3, (y * width + x) * 3 + 3));
    for (let x = 0; x < width; x++) for (const y of [0, height - 1]) assert.deepEqual(pixel(render, x, y), pixel(picture, x, y), `edge pixel (${x}, ${y})`);
    for (let y = 0; y < height; y++) for (const x of [0, width - 1]) assert.deepEqual(pixel(render, x, y), pixel(picture, x, y), `edge pixel (${x}, ${y})`);
  }
});

// ---- pictures of odd shapes ----

// Written width by height. Each is held to the Python with `place` 0.5, so that an axis one pixel long counts as the centre.
for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.equal(picture.width, width);
    assert.equal(picture.height, height);
    const { got } = await bothRenders(assert, session, folder, picture, copiesProfile({ place: 0.5, angle: [[0, 30]] }), `odd-${width}x${height}`);
    if (width * height > 1) assert.ok(compare(got, picture).max > 2, `${width} by ${height} was not changed`);
  });
}

// A frame 3 by 53 at angle 0 and reach 0.2 shifts the last copy 10.6 pixels against a last column of 2: the read folds
// about two and a half times at the edge. At angle 180 it folds the other way, and at 30 it folds in x and not in y.
for (const [angle, place] of [[0, 0], [0, 0.5], [180, 0], [30, 0], [-120, 0.5]]) {
  test(`a read that folds at the edge matches the reference: 3 by 53, angle ${angle}, reach 0.2, place ${place}`, async () => {
    const picture = noisyPicture(folder, 'thin-3x53', 3, 53);
    const reach = [[0, 0], [1, 0.2]];
    const { got } = await bothRenders(assert, session, folder, picture, copiesProfile({ angle, place }, reach), `thin-${angle}-${place}`);
    assert.ok(compare(got, picture).max > 2);
  });
}

// ---- a wave cut off at 0: the copies swell out and clear back ----

test('a wave on reach cut off at 0: each frame of a clip holds the bound, and the copies show only while reach is above 0', async () => {
  const wave = { curve: [[0, 0]], waves: [{ period: 2, depth: [[0, 0], [1, 0.1]], phase: 0 }] };
  const waving = profileOf('stepped-copies', { reach: wave, place: [[0, 0.5]] });
  const file = writeProfile(folder, waving, 'waving-copies');
  const picture = pictures.scene;
  // The Python's frames 0 to 3 at 2 frames a second are at 0, 0.5, 1 and 1.5 seconds.
  const wanted = referenceClip(picture.file, file, 2, folder, 'waving-copies-clip', 4);
  const seconds = [0, 0.5, 1, 1.5];
  for (let n = 0; n < 4; n++) {
    const got = await pageRender(session.page, picture, waving, 1, undefined, { seconds: seconds[n] });
    holdsBound(assert, `waving frame ${n} (${seconds[n]} s)`, got, wanted[n]);
    if (n === 1) assert.ok(compare(got, picture).max > 2, 'frame 1 (the top of the wave, reach 0.1) is the input');
    else holdsBound(assert, `waving frame ${n} against the input`, got, picture);
    if (n === 1) assert.ok(compare(wanted[n], picture).max > 2, 'the reference\'s frame 1 is the input');
  }
});

// ---- the script's own arithmetic ----

test('the count is the nearest whole number, a half rounding up', () => {
  const got = [1, 1.49, 1.5, 2, 2.5, 3.49, 3.5, 5.5, 6].map(copyCount);
  assert.deepEqual(got, [1, 1, 2, 2, 3, 3, 4, 6, 6]);
});

test('the weights fall by 1 - fade, add up to 1, and the unused ones are 0', () => {
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  assert.equal(copyWeights(3, 0).length, 8);
  assert.deepEqual(copyWeights(3, 1), [1, 0, 0, 0, 0, 0, 0, 0], 'at a fade of 1 the first takes it all');
  const equal = copyWeights(4, 0);
  assert.deepEqual(equal.slice(0, 4), [0.25, 0.25, 0.25, 0.25]);
  assert.deepEqual(equal.slice(4), [0, 0, 0, 0]);
  const half = copyWeights(4, 0.5);
  assert.ok(Math.abs(sum(half) - 1) < 1e-15);
  assert.ok(Math.abs(half[0] / half[1] - 2) < 1e-12 && Math.abs(half[2] / half[3] - 2) < 1e-12);
  assert.ok(Math.abs(half[0] - 8 / 15) < 1e-15, `the first of four at fade 0.5 is 8/15, not ${half[0]}`);
  for (const copies of [1, 2, 2.5, 6, 8]) assert.ok(Math.abs(sum(copyWeights(copies, 0.3)) - 1) < 1e-15);
  assert.deepEqual(copyWeights(1, 0.7), [1, 0, 0, 0, 0, 0, 0, 0]);
});

// ---- the pixels the effect leaves as they are, in 32-bit floats ----
// In an 8-bit picture the round trip through linear light gives the input's own numbers back, so a pixel that is
// meant to keep its own numbers cannot be told from one that went the round trip. In floats it can, bit for bit.

const ALL = { reach: 0.1, copies: 4, angle: 30, solidity: 0.4, fade: 0.5, place: 0, rays: 0 };

test('solidity 0 gives the input\'s floats back, bit for bit, at place 0 and at place 0.5', async () => {
  const floats = randomFloats(23, 17, 5, 0.01, 0.99);
  for (const place of [0, 0.5]) {
    const out = await runEffectOnFloats(session.page, 'stepped-copies', 23, 17, floats, { ...ALL, solidity: 0, place });
    assert.deepEqual(Array.from(out), Array.from(floats), `place ${place}`);
  }
  const changed = await runEffectOnFloats(session.page, 'stepped-copies', 23, 17, floats, ALL);
  assert.notDeepEqual(Array.from(changed), Array.from(floats), 'the same floats at solidity 0.4 are not the input');
});

test('where place is 1 the pixels on the frame\'s edge keep their own floats, bit for bit, and the middle is changed', async () => {
  const [width, height] = [31, 21];
  const floats = randomFloats(width, height, 9, 0.01, 0.99);
  const out = await runEffectOnFloats(session.page, 'stepped-copies', width, height, floats, { ...ALL, place: 1 });
  let kept = 0, changed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const same = [0, 1, 2].every((c) => out[(y * width + x) * 4 + c] === floats[(y * width + x) * 4 + c]);
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) { assert.ok(same, `edge pixel (${x}, ${y}) has changed`); kept++; } else if (!same) changed++;
    }
  }
  assert.equal(kept, 2 * width + 2 * (height - 2));
  assert.ok(changed > 0.9 * (width - 2) * (height - 2), `only ${changed} pixels inside the edge changed`);
});

test('a frame one pixel wide or high is never divided by its width less one: the shader guards each division', () => {
  // The pixels cannot show it where the card gives the other of two numbers for a minimum with a NaN in it, so the
  // guard is read from the source as well as run on the one-pixel shapes above.
  const source = fs.readFileSync(path.join(ROOT, 'web/effects/stepped-copies.js'), 'utf8');
  assert.match(source, /if \(size\.x > 1\.0\) mx = [^;]*\(size\.x - 1\.0\)/);
  assert.match(source, /if \(size\.y > 1\.0\) my = [^;]*\(size\.y - 1\.0\)/);
});

// ---- the list of effects the page has modules for ----

test('a profile that names stepped-copies can be chosen, and is drawn', async () => {
  const served = opener({ extraProfiles: { copies: profile } });
  const opened = await openAndWait(browser, site, served);
  try {
    const { page } = opened;
    const option = page.locator('#profile-list option[value="copies"]');
    assert.equal(await option.isDisabled(), false, 'the page offers it');
    assert.equal(await option.textContent(), 'copies', 'and does not say it needs effects the page lacks');
    const before = await draws(page);
    await page.locator('#profile-list').selectOption('copies');
    await drawnAfter(page, before);
    assert.equal(await page.locator('#profile-list').inputValue(), 'copies');
    assert.equal(await page.locator('#intensity-group').isVisible(), true);
    assert.equal(await page.locator('#message').evaluate((box) => (box.hidden ? '' : box.textContent)), '', 'no refusal');
    const shown = await lastPicture(page);
    const sample = readPng(path.join(ROOT, 'web/sample.png'));
    assert.ok(compare(shown, sample).max > 2, 'the picture on show is not the sample as it is');
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
  }
});

test('no console errors or failed requests while stepped copies was rendered', () => {
  assert.deepEqual(session.problems, []);
});
