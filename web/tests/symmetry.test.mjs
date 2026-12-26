// Symmetrical texture repetition in the page (WB-12), held to the Python renderer: the test profile on both pictures at
// three intensities, each value of each parameter, the texture gate (a picture half flat and half rough), the centre
// pixel, pictures of odd shapes and a large one, seeds, and the list of effects the page has modules for. The bound is
// the same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average, with the Python's own
// seed given to the page. Nothing in the effect depends on time.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare, samePixels, differentPixels } from './pagetools.mjs';
import { profileOf, writeProfile, pythonSeeds, holdsBound, noisyPicture } from './effecttools.mjs';
import { opener } from './extratools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';
import { EFFECT, SOLIDITY, symmetryProfile, bothRenders, madePicture, changedColumns, changedShare, pageGate } from './symmetrytools.mjs';
import { runEffectOnFloats, randomFloats } from './floattools.mjs';
import { foldCount, fineBox, coarseBox } from '../effects/symmetrical-texture-repetition.js';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const PROFILE = path.join(ROOT, 'tests/profiles/symmetry.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder, seed;
const pictures = {};

before(async () => {
  folder = tempFolder('symmetry');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of PICTURES) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
  [seed] = pythonSeeds(PROFILE); // the seed the Python's effect drew, which the page is given
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const withSeed = (extra = {}) => ({ seeds: [seed], ...extra });

// ---- the test profile, on both pictures, at three intensities ----

for (const pictureName of PICTURES) {
  for (const intensity of INTENSITIES) {
    test(`same as the reference: symmetrical-texture-repetition on ${pictureName} at ${intensity}`, async () => {
      const picture = pictures[pictureName];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${pictureName}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity, undefined, withSeed());
      const { max, mean } = holdsBound(assert, `symmetry ${pictureName} ${intensity}`, got, wanted);
      const moved = compare(got, picture);
      console.log(`symmetry ${pictureName} ${intensity}: the page's picture differs from the input by at most ${moved.max} levels, mean ${moved.mean.toFixed(4)}; from the Python's by ${max}, mean ${mean.toFixed(4)}`);
      // The comparison is of a picture the effect changed: on `scene` at intensity 1 the page's picture is not the input.
      if (pictureName === 'scene' && intensity === 1) assert.ok(moved.max > 2, 'symmetry left scene as it was');
    });
  }
}

// ---- every parameter ----

// Each case is a parameter, a value of it, and another value of it to be told apart from (the parameter's default, or
// 0.2 where the value is the default of `scatter`, 0.4).
const CASES = [
  ...[0.04, 0.6].map((v) => ['cell', v, 0.15]),
  ...[2, 2.5, 7, 16].map((v) => ['folds', v, 6]),
  ...[0, 0.3, 1].map((v) => ['share', v, 0.5]),
  ...[0, 0.4].map((v) => ['scatter', v, v === 0 ? 0.4 : 0.2]),
  ...[0, 0.5].map((v) => ['spin', v, 1]),
  ...[0, 0.5].map((v) => ['texture', v, 1]),
  ...[0.5, 1].map((v) => ['outward', v, 0]),
  ...[0, 0.5, 1].map((v) => ['alike', v, v === 0 ? 1 : 0]),
];
// The page's render of each case, for the comparisons after the loop.
const rendered = {};

for (const pictureName of PICTURES) {
  for (const [param, value, other] of CASES) {
    test(`a value of ${param} matches the reference: ${param} ${value} on ${pictureName}`, async () => {
      const picture = pictures[pictureName];
      const { got } = await bothRenders(assert, session, folder, picture, symmetryProfile({ [param]: value }), `${param}-${value}-${pictureName}`);
      rendered[`${param}-${value}-${pictureName}`] = got;
      if (pictureName === 'chart') return; // the gate may leave the chart's plain areas alone, so only the bound is asked of it
      if (param === 'share' && value === 0) {
        samePixels(got, picture, 'share 0 is not the input'); // no cell mirrors
      } else {
        assert.ok(compare(got, picture).max > 2, `${param} ${value} left ${pictureName} as it was`);
      }
      // The parameter has an effect: the same profile with the parameter at another value is another picture.
      const unmoved = await pageRender(session.page, picture, symmetryProfile({ [param]: other }), 1, undefined, withSeed());
      differentPixels(got, unmoved, `${param} ${value} gives what ${param} ${other} gives`);
    });
  }
}

test('2.5 folds are three: the same picture as 3, and not the picture of 2', async () => {
  const picture = pictures.scene;
  const three = await pageRender(session.page, picture, symmetryProfile({ folds: 3 }), 1, undefined, withSeed());
  samePixels(rendered['folds-2.5-scene'], three, 'folds 2.5 is not folds 3');
  differentPixels(rendered['folds-2.5-scene'], rendered['folds-2-scene'], 'folds 2.5 is the picture of 2');
  assert.deepEqual([1.49, 1.5, 2, 2.49, 2.5, 6.5, 16].map(foldCount), [1, 2, 2, 2, 3, 7, 16]);
});

// ---- the page's shader and the script's own arithmetic ----

test('the texture gate\'s boxes are the Python\'s: kf and kc are max(1, round(part * height)), a half going to the even number', () => {
  // 0.004 * 250 = 1.0, 0.03 * 150 = 4.5 (to 4, even), 0.03 * 250 = 7.5 (to 8, even), 0.03 * 50 = 1.5 (to 2)
  assert.deepEqual([1, 100, 250, 1080].map(fineBox), [1, 1, 1, 4]);
  assert.deepEqual([1, 50, 150, 250, 1080].map(coarseBox), [1, 2, 4, 8, 32]);
});

test('a frame one pixel wide or high is never divided by its width less one: the place weight guards each division', () => {
  // On a frame one pixel high the pixels do show it (the 9 by 1 shape below fails without the y guard). On a frame one
  // pixel wide they cannot on the software renderer the tests run on, whose `min(NaN, x)` gives x, so the x guard is
  // held by the source alone; both are read here (WB-12's review).
  const source = fs.readFileSync(path.join(ROOT, 'web/lib/place-glsl.js'), 'utf8');
  assert.match(source, /if \(size\.x > 1\.0\) mx = [^;]*\(size\.x - 1\.0\)/);
  assert.match(source, /if \(size\.y > 1\.0\) my = [^;]*\(size\.y - 1\.0\)/);
});

test('a row\'s parity is `j & 1`, not `j % 2`: the source holds it, since this card\'s `%` happens to agree', () => {
  // GLSL leaves `%` of a negative number undefined. The software renderer the tests run on gives -1 % 2 as 1, as the
  // Python does, so `j % 2` passes every pixel test here; a card that gives -1 would put every odd negative row half a
  // cell out. So the text is read (found by WB-12's review).
  const source = fs.readFileSync(path.join(ROOT, 'web/lib/cells-glsl.js'), 'utf8');
  assert.match(source, /float parity = float\(j & 1\);/);
  const code = source.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n'); // the comments may name it
  assert.doesNotMatch(code, /j\s*%\s*2/);
});

// ---- the pixels the effect leaves as they are, in 32-bit floats ----
// In an 8-bit picture the round trip through linear light gives the input's own numbers back, so a pixel that is
// meant to keep its own numbers cannot be told from one that went the round trip. In floats it can, bit for bit.

const ALL = { solidity: 0.9, cell: 0.15, folds: 6, share: 0.5, scatter: 0.4, spin: 1, texture: 0, outward: 0 };

test('solidity 0, and share 0 where no cell mirrors, give the input\'s floats back, bit for bit', async () => {
  const floats = randomFloats(61, 37, 5, 0.01, 0.99);
  for (const off of [{ solidity: 0 }, { share: 0 }]) {
    const out = await runEffectOnFloats(session.page, EFFECT, 61, 37, floats, { ...ALL, ...off });
    assert.deepEqual(Array.from(out), Array.from(floats), JSON.stringify(off));
  }
  const changed = await runEffectOnFloats(session.page, EFFECT, 61, 37, floats, ALL);
  assert.notDeepEqual(Array.from(changed), Array.from(floats), 'the same floats at solidity 0.9 are not the input');
});

test('the pixels of the cells that are off keep their own floats and those of the cells that are on are changed: about half of each at share 0.5', async () => {
  const [width, height] = [61, 37];
  const floats = randomFloats(width, height, 9, 0.01, 0.99);
  const out = await runEffectOnFloats(session.page, EFFECT, width, height, floats, ALL);
  let same = 0;
  for (let k = 0; k < width * height; k++) if ([0, 1, 2].every((c) => out[k * 4 + c] === floats[k * 4 + c])) same++;
  const part = same / (width * height);
  console.log(`in floats, ${(part * 100).toFixed(1)} percent of the pixels of a noisy 61 by 37 keep their own numbers at share 0.5`);
  assert.ok(part > 0.3 && part < 0.9, `${part} of the pixels kept their numbers`);
});

// ---- the texture gate ----

test('the gate keeps the effect to the rough half: a picture half flat grey and half noise, the flat half is the input bit for bit', async () => {
  const [width, height] = [256, 128];
  const picture = madePicture(folder, 'halves', 'halves', width, height);
  const data = symmetryProfile({ share: 1, texture: 1 });
  const { got, wanted } = await bothRenders(assert, session, folder, picture, data, 'halves');
  // The larger box reaches across the join: the flat half's last kf + kc columns beside the noise may change (the
  // Python's own test leaves them out the same way).
  const reach = fineBox(height) + coarseBox(height);
  const half = width / 2;
  for (const [name, render] of [['page', got], ['Python', wanted]]) {
    assert.deepEqual(changedColumns(render, picture, 0, half - reach), [], `the ${name}'s flat half changed, left of its last ${reach} columns`);
    const share = changedShare(render, picture, half, width);
    console.log(`halves: the ${name}'s noisy half has ${(share * 100).toFixed(1)} percent of its pixels changed by more than 2 levels`);
    assert.ok(share > 0.3, `only ${share} of the noisy half changed in the ${name}`);
  }
  // With the gate off (texture 0) the flat half changes as well, so the flat half above was held by the gate.
  const open = await pageRender(session.page, picture, symmetryProfile({ share: 1, texture: 0 }), 1, undefined, withSeed());
  assert.ok(changedColumns(open, picture, 0, half - reach).length > 0, 'at texture 0 the flat half does not change either, so the test shows nothing of the gate');
});

// ---- the centre pixel, where a point is its cell's centre ----

for (const [width, height] of [[53, 41], [1, 1]]) {
  test(`with scatter 0 the pixel at a cell's centre is its own: ${width} by ${height}, no NaN, the bound held`, async () => {
    const picture = noisyPicture(folder, `centre-${width}x${height}`, width, height);
    const data = symmetryProfile({ scatter: 0, share: 1, texture: 0 });
    const { got, wanted } = await bothRenders(assert, session, folder, picture, data, `centre-${width}x${height}`);
    const at = ((Math.floor(height / 2)) * width + Math.floor(width / 2)) * 3;
    // The centre of the frame is the centre of the cell (0, 0): its folded point is itself, so the pixel is its own mix with itself.
    const own = Array.from(picture.rgb.subarray(at, at + 3));
    for (const [name, render] of [['page', got], ['Python', wanted]]) {
      const there = Array.from(render.rgb.subarray(at, at + 3));
      console.log(`centre ${width}x${height}: the ${name}'s pixel ${there}, the input's ${own}`);
      there.forEach((value, c) => assert.ok(Math.abs(value - own[c]) <= 1, `the ${name}'s centre pixel is ${there}, the input's ${own}`));
    }
    assert.ok(Math.max(...own) > 20, 'the centre pixel of the input is dark, so a NaN read as black would not show');
    if (width * height > 1) assert.ok(compare(got, picture).max > 2, 'the picture was not changed');
  });
}

// ---- pictures of odd shapes ----

for (const [width, height] of [[53, 41], [41, 53], [1, 9], [9, 1], [1, 1]]) {
  test(`an odd shape matches the reference: ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `odd-${width}x${height}`, width, height);
    assert.equal(picture.width, width);
    assert.equal(picture.height, height);
    const { got, wanted } = await bothRenders(assert, session, folder, picture, symmetryProfile({ outward: 0.5 }), `odd-${width}x${height}`);
    const moved = [compare(got, picture).max, compare(wanted, picture).max];
    console.log(`odd ${width}x${height}: the page's picture differs from the input by at most ${moved[0]} levels, the Python's by ${moved[1]}`);
    if (width * height > 100) assert.ok(moved[0] > 2 && moved[1] > 2, `${width} by ${height} was not changed`);
  });
}

test('a picture of 1920 by 1080, rough along its right and bottom edges, matches the reference: the gate\'s boxes reach the frame\'s edges', async () => {
  const picture = madePicture(folder, 'big', 'big', 1920, 1080);
  const { got } = await bothRenders(assert, session, folder, picture, symmetryProfile({}), 'big');
  assert.ok(compare(got, picture).max > 2, 'the picture was not changed');
});

// ---- seeds ----

test('without a seed the page makes one from the effect\'s place and name, the same on every run', async () => {
  const picture = pictures.scene;
  const data = symmetryProfile({});
  const a = await pageRender(session.page, picture, data, 1);
  const b = await pageRender(session.page, picture, data, 1);
  samePixels(a, b, 'two renders with no seed differ');
  const made = await session.page.evaluate(async (name) => (await import('./lib/seed.js')).defaultSeed(0, name), EFFECT);
  const given = await pageRender(session.page, picture, data, 1, undefined, { seeds: [made] });
  samePixels(given, a, 'the default seed is not the one the page makes from the place and name');
  const none = await pageRender(session.page, picture, data, 1, undefined, { seeds: [null] });
  samePixels(none, a, 'null is not the same as no seed');
});

test('two seeds give two sets of cells, and a seed given to the page gives the Python\'s cells', async () => {
  const data = symmetryProfile({});
  const one = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [1] });
  const two = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [2] });
  assert.ok(compare(one, two).max > 2, 'two seeds give the same picture');
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 31, 'the Python draws a whole number below 2**31');
  assert.notEqual(pythonSeeds(PROFILE, 5)[0], seed, 'the Python draws another seed for another render seed');
  // The Python's seed at another render seed is another set of cells in the Python and in the page.
  const other = pythonSeeds(PROFILE, 5);
  const file = path.join(ROOT, 'tests/profiles/symmetry.json');
  const wanted = uv(['sensorium', 'render', pictures.scene.file, '-p', file, '-i', '1', '--seed', '5', '-o', path.join(folder, 'seed-5.png')]);
  assert.equal(typeof wanted, 'string');
  const got = await pageRender(session.page, pictures.scene, profile, 1, undefined, { seeds: other });
  holdsBound(assert, 'symmetry with the render seed 5', got, readPng(path.join(folder, 'seed-5.png')));
});

for (const [label, order] of [['second, after an effect that is off', ['dark-edge', EFFECT]], ['third, after two that are off', ['dark-edge', 'visual-haze', EFFECT]]]) {
  test(`symmetrical texture repetition in the ${label} place of a profile matches the reference, with a seed in its place`, async () => {
    const off = { 'dark-edge': { darkness: [[0, 0]] }, 'visual-haze': { density: [[0, 0]] } };
    const use = (effect) => profileOf(effect, effect === EFFECT ? symmetryProfile({}).effects[0].params : off[effect]).effects[0];
    const data = { ...symmetryProfile({}), effects: order.map(use) };
    const file = writeProfile(folder, data, `places-${order.join('-')}`);
    const seeds = pythonSeeds(file);
    const place = order.indexOf(EFFECT);
    assert.equal(seeds.length, order.length);
    assert.ok(Number.isInteger(seeds[place]), 'a seed for the effect');
    assert.deepEqual(seeds.map((value) => value !== null), order.map((effect) => effect === EFFECT || effect === 'visual-haze' || effect === 'dark-edge'), 'a seed for each effect that draws one (haze since FX-23, dark edge since FX-31) and nothing for the others');
    const wanted = referenceRender(pictures.scene.file, file, 1, folder, `places-${order.join('-')}-ref`);
    // The seed given for each place before the effect's is null.
    const got = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds });
    holdsBound(assert, `symmetry in the ${label} place`, got, wanted);
    assert.ok(compare(got, pictures.scene).max > 2, 'the picture was not changed');
    // A seed in the first place instead is a seed for another effect, and the effect makes its own: other cells.
    const wrong = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [seeds[place]] });
    assert.ok(compare(got, wrong).max > 2, 'a seed in the wrong place gives the same cells');
  });
}

// ---- the list of effects the page has modules for ----

test('a profile that names symmetrical-texture-repetition can be chosen, and is drawn', async () => {
  const served = opener({ extraProfiles: { symmetry: profile } });
  const opened = await openAndWait(browser, site, served);
  try {
    const { page } = opened;
    const option = page.locator('#profile-list option[value="symmetry"]');
    assert.equal(await option.isDisabled(), false, 'the page offers it');
    assert.equal(await option.textContent(), 'symmetry', 'and does not say it needs effects the page lacks');
    const before = await draws(page);
    await page.locator('#profile-list').selectOption('symmetry');
    await drawnAfter(page, before);
    assert.equal(await page.locator('#profile-list').inputValue(), 'symmetry');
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

test('no console errors or failed requests while symmetrical texture repetition was rendered', () => {
  assert.deepEqual(session.problems, []);
});
