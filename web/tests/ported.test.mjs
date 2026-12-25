// The seven effects ported in WB-03, each held to the Python renderer, and drifting on an upright picture (FX-108): the pictures through their test profiles,
// every parameter the test profiles leave alone, time, pictures of odd shapes and the mirrored edge. The bound is
// the same as everywhere: 2 levels at most in any channel of any pixel, and under 0.5 on average.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { TEST_PROFILES, testProfile, profileOf, writeProfile, pythonSeeds, referenceClip, holdsBound, noisyPicture } from './effecttools.mjs';

const PICTURES = ['chart', 'scene'];
const INTENSITIES = [0.25, 0.5, 1];
const EFFECTS = Object.keys(TEST_PROFILES);

let site, browser, session, folder;
const pictures = {};
const seedOf = {}; // the seed the Python's visual noise drew, by profile file

before(async () => {
  folder = tempFolder('ported');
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

/** The options a render of this profile file needs: the Python's seeds, so that visual noise draws the same grain. */
function seedsFor(profileFile, data) {
  if (!data.effects.some((use) => use.effect === 'visual-noise')) return {};
  seedOf[profileFile] ??= pythonSeeds(profileFile);
  return { seeds: seedOf[profileFile] };
}

// ---- the test profiles, on both pictures, at three intensities ----

for (const effect of EFFECTS) {
  for (const pictureName of PICTURES) {
    for (const intensity of INTENSITIES) {
      test(`same as the reference: ${effect} on ${pictureName} at ${intensity}`, async () => {
        const picture = pictures[pictureName];
        const profile = testProfile(effect);
        const wanted = referenceRender(picture.file, profile.file, intensity, folder, `${effect}-${pictureName}-${intensity}`);
        const got = await pageRender(session.page, picture, profile.data, intensity, undefined, seedsFor(profile.file, profile.data));
        holdsBound(assert, `${effect} ${pictureName} ${intensity}`, got, wanted);
        // The comparison is of a picture the effect changed: at intensity 1 the page's picture is not the input.
        if (intensity === 1) assert.ok(compare(got, picture).max > 2, `${effect} left ${pictureName} as it was`);
      });
    }
  }
}

// ---- every parameter, one more comparison with a profile that sets it away from its default ----

const strong = {
  'colour-suppression': { greyness: [[0, 0], [1, 0.4]], darkening: [[0, 0], [1, 0.3]] },
  'visual-haze': { density: [[0, 0], [1, 0.6]] },
  'dark-edge': { darkness: [[0, 0], [1, 0.9]] },
  'brightness-alteration': { stops: [[0, 0], [1, -1.5]] },
  'double-vision': { separation: [[0, 0], [1, 0.06]] },
  'chromatic-aberration': { spread: [[0, 0], [1, 0.02]] },
  'visual-noise': { amount: [[0, 0], [1, 0.2]] },
};
// [effect, the parameters set (a constant, or a curve for a strength parameter)]. Each of these is a parameter
// that the test profile above leaves at its default, or (darkening and greyness) moves together with another.
const PARAMETERS = [
  ['colour-suppression', 'darkening alone', { greyness: undefined, darkening: [[0, 0], [1, 0.6]] }],
  ['colour-suppression', 'greyness alone', { greyness: [[0, 0], [1, 0.8]], darkening: undefined }],
  ['visual-haze', 'lightness 0.1', { lightness: [[0, 0.1]] }],
  ['visual-haze', 'lightness 0.95', { lightness: [[0, 0.95]] }],
  ['dark-edge', 'reach 0.15', { reach: [[0, 0.15]] }],
  ['dark-edge', 'reach 1', { reach: [[0, 1]] }],
  ['brightness-alteration', 'swell 0.6 (at 0 seconds)', { swell: [[0, 0.6]] }],
  ['brightness-alteration', 'stops +1.5, swell 0.3 (at 0 seconds)', { stops: [[0, 0], [1, 1.5]], swell: [[0, 0.3]] }],
  // DR-08: the colour of the light, warm with the light dimmed, cool with it raised (the roll-off from three gains), and
  // warm alone (red's gain passes 1 with no stops).
  ['brightness-alteration', 'warmth 0.8 (dimmed)', { warmth: [[0, 0], [1, 0.8]] }],
  ['brightness-alteration', 'warmth -0.7, stops +1', { stops: [[0, 0], [1, 1]], warmth: [[0, 0], [1, -0.7]] }],
  ['brightness-alteration', 'warmth 1 alone', { stops: undefined, warmth: [[0, 0], [1, 1]] }],
  // FX-108: the bright places spared a brightening.
  ['brightness-alteration', 'spare 0.5, stops +0.5', { stops: [[0, 0], [1, 0.5]], spare: [[0, 0.5]] }],
  ['brightness-alteration', 'spare 1, stops +0.5', { stops: [[0, 0], [1, 0.5]], spare: [[0, 1]] }],
  ['brightness-alteration', 'spare 0.5, stops +2', { stops: [[0, 0], [1, 2]], spare: [[0, 0.5]] }],
  ['brightness-alteration', 'spare 1, stops +2', { stops: [[0, 0], [1, 2]], spare: [[0, 1]] }],
  ['double-vision', 'angle 35', { angle: [[0, 35]] }],
  ['double-vision', 'angle -70', { angle: [[0, -70]] }],
  ['double-vision', 'balance 0.2', { balance: [[0, 0.2]] }],
  ['double-vision', 'balance 0', { balance: [[0, 0]], separation: [[0, 0], [1, 0.1]] }],
  ['chromatic-aberration', 'outward 0', { outward: [[0, 0]], spread: [[0, 0], [1, 0.03]] }],
  ['chromatic-aberration', 'outward 0.4', { outward: [[0, 0.4]] }],
  ['chromatic-aberration', 'angle 40', { angle: [[0, 40]], outward: [[0, 0.5]] }],
  ['chromatic-aberration', 'angle -90', { angle: [[0, -90]], outward: [[0, 0]], spread: [[0, 0], [1, 0.03]] }],
  ['visual-noise', 'colour 0.6', { colour: [[0, 0.6]] }],
  ['visual-noise', 'colour 1', { colour: [[0, 1]] }],
];

for (const [effect, label, change] of PARAMETERS) {
  test(`a parameter set away from its default matches the reference: ${effect}, ${label}`, async () => {
    const params = { ...strong[effect], ...change };
    for (const key of Object.keys(params)) if (params[key] === undefined) delete params[key];
    // The same profile without the parameters that are set to one value (the ones left at their defaults).
    const base = { ...params };
    for (const key of Object.keys(change)) if (change[key]?.length === 1) delete base[key];
    const data = profileOf(effect, params);
    const slug = `param-${effect}-${label.replace(/[^a-z0-9]+/gi, '-')}`;
    const file = writeProfile(folder, data, slug);
    for (const pictureName of PICTURES) {
      const wanted = referenceRender(pictures[pictureName].file, file, 1, folder, `${slug}-${pictureName}`);
      const options = seedsFor(file, data);
      const got = await pageRender(session.page, pictures[pictureName], data, 1, undefined, options);
      holdsBound(assert, `${effect} ${label} ${pictureName}`, got, wanted);
      assert.ok(compare(got, pictures[pictureName]).max > 2, `${effect} (${label}) left ${pictureName} as it was`);
      // The parameter moves the page's picture, as it moves the Python's: without it the picture is another one.
      if (Object.keys(base).length < Object.keys(params).length) {
        const baseFile = writeProfile(folder, profileOf(effect, base), `${slug}-default`);
        const unmoved = await pageRender(session.page, pictures[pictureName], profileOf(effect, base), 1, undefined, seedsFor(baseFile, profileOf(effect, base)));
        assert.ok(compare(got, unmoved).max > 2, `${effect} (${label}) gave the same picture as the parameter's default on ${pictureName}`);
      }
    }
  });
}

// The grain's size is a share of the picture's fitted height (FL-03: the height of the largest 16 by 9 frame inside it),
// and the two test pictures are too short for it to change the cell (at 192 pixels high, every size the effect allows
// rounds to one pixel). So the size is tried on large wide pictures, whose fitted height is their height: 600 high
// gives cells of 1, 2 and 3 pixels at 0.002, 0.004 and 0.005, and at 500 high 0.005 is 2.5 pixels, which Python's
// `round` takes to 2 and `Math.round` would take to 3. (Pictures 40 wide, as before FL-03, have a fitted height of 22.5
// and a cell of 1 at every size.)
for (const [size, height] of [[0.002, 600], [0.004, 600], [0.005, 600], [0.005, 500], [0.003, 500]]) {
  test(`the grain's size matches the reference: size ${size} on a wide picture ${height} high`, async () => {
    const picture = noisyPicture(folder, `wide-${height}`, Math.ceil((height * 16) / 9), height);
    const data = profileOf('visual-noise', { ...strong['visual-noise'], size: [[0, size]] });
    const file = writeProfile(folder, data, `size-${size}-${height}`);
    const wanted = referenceRender(picture.file, file, 1, folder, `size-${size}-${height}-ref`);
    const got = await pageRender(session.page, picture, data, 1, undefined, seedsFor(file, data));
    holdsBound(assert, `visual-noise size ${size} height ${height}`, got, wanted);
    const other = profileOf('visual-noise', { ...strong['visual-noise'], size: [[0, size === 0.002 ? 0.005 : 0.002]] });
    const unlike = await pageRender(session.page, picture, other, 1, undefined, seedsFor(file, data));
    assert.ok(compare(got, unlike).max > 2, 'another size gives the same picture');
  });
}

// ---- time ----

const CLIPS = [
  // effect, label, parameters, frames per second. Frame n is at n / fps seconds.
  ['brightness-alteration', 'swell 1, period 4, at 0, 1 and 2 seconds', { stops: [[0, 0], [1, -1.5]], swell: [[0, 1]], period: [[0, 4]] }, 1],
  ['brightness-alteration', 'stops +1.5, swell 0.7, period 7, at 0, 2.5 and 5 seconds', { stops: [[0, 0], [1, 1.5]], swell: [[0, 0.7]], period: [[0, 7]] }, 0.4],
  ['visual-noise', 'rate 2, at 0, 1 and 2 seconds', { amount: [[0, 0], [1, 0.2]], rate: [[0, 2]] }, 1],
  ['visual-noise', 'rate 7, colour 0.5, at 0, 2.5 and 5 seconds', { amount: [[0, 0], [1, 0.2]], rate: [[0, 7]], colour: [[0, 0.5]] }, 0.4],
];

for (const [effect, label, params, fps] of CLIPS) {
  test(`the frames of a clip match the reference: ${effect}, ${label}`, async () => {
    const data = profileOf(effect, params);
    const file = writeProfile(folder, data, `clip-${effect}-${fps}-${Object.keys(params).join('-')}`);
    const wanted = referenceClip(pictures.scene.file, file, fps, folder, `clip-${effect}-${fps}-${params.rate?.[0][1] ?? params.period[0][1]}`);
    const options = seedsFor(file, data);
    const got = [];
    for (let i = 0; i < wanted.length; i++) {
      got.push(await pageRender(session.page, pictures.scene, data, 1, undefined, { ...options, seconds: i / fps }));
      holdsBound(assert, `${effect} ${label}, frame ${i}`, got[i], wanted[i]);
    }
    // The frames differ from one another, so that the comparison is of a picture that moves with the time.
    assert.ok(compare(got[0], got[1]).max > 2 && compare(got[1], got[2]).max > 2, `${effect}: the frames of the clip do not differ`);
  });
}

test('seconds changes nothing for an effect that does not use it, and the default is 0', async () => {
  const data = testProfile('double-vision').data;
  const a = await pageRender(session.page, pictures.scene, data, 1);
  const b = await pageRender(session.page, pictures.scene, data, 1, undefined, { seconds: 3.7 });
  assert.deepEqual(a.rgb, b.rgb);
  const brightness = testProfile('brightness-alteration').data;
  const c = await pageRender(session.page, pictures.scene, brightness, 1);
  const d = await pageRender(session.page, pictures.scene, brightness, 1, undefined, { seconds: 0 });
  assert.deepEqual(c.rgb, d.rgb);
});

// ---- pictures of odd shapes ----

for (const effect of EFFECTS) {
  for (const [width, height] of [[53, 41], [41, 53]]) {
    test(`an odd shape matches the reference: ${effect}, ${width} by ${height}`, async () => {
      const picture = noisyPicture(folder, `odd-${effect}-${width}x${height}`, width, height);
      assert.equal(picture.width, width);
      assert.equal(picture.height, height);
      const profile = testProfile(effect);
      const wanted = referenceRender(picture.file, profile.file, 1, folder, `odd-${effect}-${width}x${height}-ref`);
      const got = await pageRender(session.page, picture, profile.data, 1, undefined, seedsFor(profile.file, profile.data));
      holdsBound(assert, `${effect} ${width}x${height}`, got, wanted);
    });
  }
}

// A picture taken upright (FX-108): the lengths of these two are parts of its shorter side, on the page as in the Python.
for (const [effect, label, params] of [
  ['chromatic-aberration', 'even', { spread: [[0, 0], [1, 0.03]], outward: [[0, 0]], angle: [[0, 30]] }],
  ['chromatic-aberration', 'outward with a clear middle', { spread: [[0, 0], [1, 0.03]], outward: [[0, 1]], clear: [[0, 0.33]] }],
  ['drifting', 'carried', { amount: [[0, 0], [1, 0.03]], size: [[0, 0.2]], reach: [[0, 0.5]] }],
  ['drifting', 'carried and smeared', { amount: [[0, 0], [1, 0.03]], smear: [[0, 0], [1, 0.02]], size: [[0, 0.2]], reach: [[0, 0.6]], breathe: [[0, 0.5]] }],
]) {
  test(`an upright picture matches the reference: ${effect}, ${label}`, async () => {
    const picture = noisyPicture(folder, 'upright', 135, 240);
    const data = profileOf(effect, params);
    const name = `upright-${effect}-${label.replaceAll(' ', '-')}`;
    const file = writeProfile(folder, data, name);
    const wanted = referenceRender(picture.file, file, 1, folder, `${name}-ref`);
    const got = await pageRender(session.page, picture, data, 1, undefined, effect === 'drifting' ? { seeds: pythonSeeds(file) } : {});
    holdsBound(assert, name, got, wanted);
    assert.ok(compare(got, picture).max > 20, 'the effect changed the picture');
  });
}

// A one-pixel-wide and a one-pixel-tall picture have a mirror of no length. The Python reads the one pixel there.
for (const effect of ['double-vision', 'chromatic-aberration', 'dark-edge']) {
  for (const [width, height] of [[1, 9], [9, 1], [1, 1]]) {
    test(`a thin picture matches the reference: ${effect}, ${width} by ${height}`, async () => {
      const picture = noisyPicture(folder, `thin-${effect}-${width}x${height}`, width, height);
      const profile = testProfile(effect);
      const wanted = referenceRender(picture.file, profile.file, 1, folder, `thin-${effect}-${width}x${height}-ref`);
      const got = await pageRender(session.page, picture, profile.data, 1);
      holdsBound(assert, `${effect} ${width}x${height}`, got, wanted);
    });
  }
}

// A shift of several picture widths. Until FX-38 such a read folded back more than once in the mirror; since FX-38 a
// read beyond the frame drops out (insideWeight, lib/warp-glsl.js). Where every read of the shift lies beyond the
// frame (`changes` false) the input comes back; where some lie inside, the picture changes. Either way the page
// matches the reference.
for (const [effect, params, width, height, changes] of [
  ['double-vision', { separation: [[0, 0], [1, 0.15]], angle: [[0, 0]] }, 3, 80, false],
  ['double-vision', { separation: [[0, 0], [1, 0.15]], angle: [[0, 90]], balance: [[0, 0.3]] }, 80, 3, true],
  ['double-vision', { separation: [[0, 0], [1, 0.15]], angle: [[0, 20]] }, 5, 120, false],
  ['chromatic-aberration', { spread: [[0, 0], [1, 0.05]], outward: [[0, 0]], angle: [[0, 0]] }, 3, 120, true], // the shift is a part of the shorter side since FX-108: 0.15 of a pixel
  ['chromatic-aberration', { spread: [[0, 0], [1, 0.05]], outward: [[0, 0.5]], angle: [[0, -60]] }, 4, 140, true],
]) {
  test(`a shift of several picture widths matches the reference: ${effect}, ${width} by ${height}`, async () => {
    const picture = noisyPicture(folder, `folds-${effect}-${width}x${height}`, width, height);
    const data = profileOf(effect, params);
    const file = writeProfile(folder, data, `folds-${effect}-${width}x${height}`);
    const wanted = referenceRender(picture.file, file, 1, folder, `folds-${effect}-${width}x${height}-ref`);
    const got = await pageRender(session.page, picture, data, 1);
    holdsBound(assert, `${effect} ${width}x${height} folded`, got, wanted);
    if (changes) assert.ok(compare(got, picture).max > 2, 'the effect changed the picture');
    else assert.ok(compare(got, picture).max <= 1, 'every read lies beyond the frame, so the input comes back');
  });
}

// ---- visual noise in the profile's later places: the seeds are given by place ----

for (const [label, order] of [['second', ['dark-edge', 'visual-noise']], ['first and third', ['visual-noise', 'colour-suppression', 'visual-noise']], ['third, after two others', ['dark-edge', 'visual-haze', 'visual-noise']]]) {
  test(`visual noise in the ${label} place of a profile matches the reference`, async () => {
    const use = (effect) => profileOf(effect, strong[effect]).effects[0];
    const data = { ...profileOf('visual-noise', {}), effects: order.map(use) };
    const file = writeProfile(folder, data, `places-${order.join('-')}`);
    const seeds = pythonSeeds(file);
    assert.equal(seeds.length, order.length);
    assert.deepEqual(seeds.map((seed) => seed !== null), order.map((effect) => effect === 'visual-noise' || effect === 'visual-haze' || effect === 'dark-edge'), 'a seed for each visual noise, haze (FX-23) and dark edge (FX-31) and nothing for the others');
    const wanted = referenceRender(pictures.scene.file, file, 1, folder, `places-${order.join('-')}-ref`);
    const got = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds });
    holdsBound(assert, `visual noise in the ${label} place`, got, wanted);
    // A seed given in the first place instead (the list of one that the helper used to make) is another grain.
    if (order[0] !== 'visual-noise') {
      const wrong = await pageRender(session.page, pictures.scene, data, 1, undefined, { seeds: [seeds[order.indexOf('visual-noise')]] });
      assert.ok(compare(got, wrong).max > 2, 'a seed in the wrong place gives another grain');
    }
  });
}

// ---- the mirrored edge ----

function edgePicture(width, height) {
  const file = path.join(folder, `edge-${width}x${height}.png`);
  uv(['web/tests/edge_picture.py', file, String(width), String(height)]);
  return { file, ...readPng(file) };
}

const column = (picture, x, channel) => Array.from({ length: picture.height }, (_, y) => picture.rgb[(y * picture.width + x) * 3 + channel]);

test('double vision: a bright line at each edge is not smeared into a band', async () => {
  const picture = edgePicture(240, 120);
  const data = profileOf('double-vision', { separation: [[0, 0], [1, 0.15]], angle: [[0, 0]], balance: [[0, 0.5]] });
  const file = writeProfile(folder, data, 'edge-double');
  const got = await pageRender(session.page, picture, data, 1);
  holdsBound(assert, 'double-vision edge lines', got, referenceRender(picture.file, file, 1, folder, 'edge-double'));
  const half = Math.floor(0.5 * 0.15 * 120); // 9 pixels each way
  for (let x = 2; x <= half - 2; x++) assert.ok(Math.max(...column(got, x, 0)) <= 1, `column ${x} on the left is not black`);
  for (let x = 240 - half + 1; x <= 240 - 3; x++) assert.ok(Math.max(...column(got, x, 0)) <= 1, `column ${x} on the right is not black`);
  assert.ok(Math.max(...column(got, half, 0)) > 0.3 * 255, 'the shifted copy of the left line is where it should be');
  assert.ok(Math.max(...column(got, 240 - 1 - half, 0)) > 0.3 * 255, 'the shifted copy of the right line is where it should be');
});

test('chromatic aberration: a bright line at the edge is not smeared into a band', async () => {
  const picture = edgePicture(200, 120);
  const data = profileOf('chromatic-aberration', { spread: [[0, 0], [1, 0.05]], outward: [[0, 0]], angle: [[0, 0]] });
  const file = writeProfile(folder, data, 'edge-fringes');
  const got = await pageRender(session.page, picture, data, 1);
  holdsBound(assert, 'chromatic-aberration edge lines', got, referenceRender(picture.file, file, 1, folder, 'edge-fringes'));
  const shift = Math.floor(0.05 * 120); // 6 pixels
  for (let x = 1; x < shift; x++) {
    assert.equal(Math.max(...column(got, x, 0)), 0, `red in column ${x} is smeared in from the edge`);
    assert.equal(Math.max(...column(got, 200 - 1 - x, 2)), 0, `blue in column ${200 - 1 - x} is smeared in from the edge`);
  }
  assert.ok(Math.max(...column(got, shift, 0)) > 0.9 * 255, 'the red copy of the left line is where it should be');
  assert.ok(Math.max(...column(got, 200 - 1 - shift, 2)) > 0.9 * 255, 'the blue copy of the right line is where it should be');
});

test('the list has the ketamine draft and not the first version (HK-07), and the page does not mark the draft as lacking an effect', async () => {
  const names = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/index.json'), 'utf8'));
  assert.ok(names.includes('ketamine-draft'), 'the ketamine draft is listed');
  assert.ok(!names.includes('ketamine'), 'the first version is not');
  const option = session.page.locator('#profile-list option[value="ketamine-draft"]');
  await session.page.waitForFunction(() => document.querySelector('#profile-list option[value="ketamine-draft"]')?.textContent === 'ketamine-draft');
  assert.equal(await session.page.locator('#profile-list option[value="ketamine"]').count(), 0);
  assert.equal(await option.getAttribute('title'), '');
  assert.ok(!(await option.isDisabled()));
});

test('no console errors or failed requests while the ported effects were rendered', () => {
  assert.deepEqual(session.problems, []);
});
