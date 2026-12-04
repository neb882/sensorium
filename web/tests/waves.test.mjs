// WB-06: the page reads waves. The values a profile gives at a time, the refusals (each held against the Python
// loader's), what is still accepted, the pixels at a time, overrides, and the `sound` key. The page's video is in
// waves-video.test.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { compare, pageRender, ready, samePixels, differentPixels, pictureArgs, rgbaToRgb } from './pagetools.mjs';
import { readFolder } from './tracertools.mjs';
import { clone, use, profileOf, writeProfile, pythonValues, pythonRefusal, alike, largestDifference } from './wavetools.mjs';

const PROTOTYPES = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/prototypes.json'), 'utf8'));

const INTENSITIES = [0, 0.3, 0.75, 1];
const SECONDS = [0, 0.4, 1.7, 2, 59.3, 3600];
const wavesFile = path.join(ROOT, 'tests/profiles/waves.json');
const wavesProfile = JSON.parse(fs.readFileSync(wavesFile, 'utf8'));

/** A wave, with anything changed that a case wants changed. */
const wave = (over = {}) => ({ period: 4, depth: [[0, 0], [1, 1]], phase: 0.25, ...over });
/** A wave with one key taken away. */
const without = (key) => { const w = wave(); delete w[key]; return w; };

let site, browser, session, folder, scene;
let largest = 0; // the largest difference of a value from the Python's, over every comparison below
before(async () => {
  folder = tempFolder('waves');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  const file = path.join(folder, 'scene.png');
  uv(['sensorium', 'synth', 'scene', file]);
  scene = { file, ...readPng(file) };
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
  console.log(`# the largest difference of a value from the Python's: ${largest}`);
});

/** The page's values for every intensity and every time, keyed as web/tests/values.py keys them. */
const pageValues = (profile, intensities = INTENSITIES, seconds = SECONDS) => session.page.evaluate(({ profile, intensities, seconds }) => {
  const out = {};
  for (const intensity of intensities) for (const second of seconds) out[`${intensity}@${second}`] = window.sensorium.values(profile, intensity, second);
  return out;
}, { profile, intensities, seconds });

// ---- the profiles the values are held to ----

const PROFILES = {
  // the file in tests/profiles: waves on `stops` and on `greyness`, and no other parameter
  waves: wavesProfile,
  // two waves on one parameter, with a depth that has a bend in it
  'two-waves': profileOf('two-waves', use('brightness-alteration', {
    stops: { curve: [[0, 0], [1, 0.5]], waves: [wave({ period: 2.5, depth: [[0, 0], [0.5, 0.4], [1, 1]], phase: 0.1 }), wave({ period: 7.3, depth: [[0, 0], [1, 0.8]], phase: 0.6 })] },
  })),
  // four waves on one parameter, the longest period the format allows among them
  'four-waves': profileOf('four-waves', use('colour-suppression', {
    greyness: { curve: [[0, 0], [1, 0.4]], waves: [
      wave({ period: 2, depth: [[0, 0], [1, 0.1]], phase: 0 }),
      wave({ period: 3.1, depth: [[0, 0], [1, 0.1]], phase: 0.25 }),
      wave({ period: 11, depth: [[0, 0], [1, 0.1]], phase: 0.5 }),
      wave({ period: 600, depth: [[0, 0], [1, 0.1]], phase: 0.75 }),
    ] },
  })),
  // a wave whose low half is cut off at the range's edge (`density` runs from 0 up), and another cut at both edges (`stops` from -3 to 2)
  cut: profileOf('cut', use('visual-haze', { density: { curve: [[0, 0]], waves: [wave({ period: 3, depth: [[0, 0], [1, 0.45]], phase: 0 })] } }), use('brightness-alteration', {
    stops: { curve: [[0, 0]], waves: [wave({ period: 5, depth: [[0, 0], [1, 5]], phase: 0 })] },
  })),
  // waves on character parameters (`strength` false), whose depth need not start at 0
  character: profileOf('character', use('visual-haze', {
    density: [[0, 0], [1, 0.6]],
    lightness: { curve: [[0, 0.7], [1, 0.4]], waves: [wave({ period: 6, depth: [[0, 0.1], [1, 0.4]], phase: 0.3 })] },
  }), use('brightness-alteration', {
    stops: [[0, 0], [1, 1]],
    swell: { curve: [[0, 0.3], [1, 0.6]], waves: [wave({ period: 9, depth: [[0, 0.2], [1, 0.3]], phase: 0.8 })] },
  })),
  // a wave next to a steady parameter's plain curve, in both effects that have one
  steady: profileOf('steady', use('brightness-alteration', {
    stops: { curve: [[0, 0], [1, 0.5]], waves: [wave({ period: 2, depth: [[0, 0], [1, 1]], phase: 0 })] },
    swell: [[0, 0.5]],
    period: [[0, 6], [1, 12]],
  }), use('visual-noise', {
    amount: { curve: [[0, 0], [1, 0.2]], waves: [wave({ period: 4, depth: [[0, 0], [1, 0.1]], phase: 0.5 })] },
    rate: [[0, 10], [1, 30]],
  })),
};

test('values: the page gives the Python\'s EffectUse.values to within 1e-9 for each profile, intensity and time', async () => {
  for (const [name, profile] of Object.entries(PROFILES)) {
    const file = writeProfile(folder, profile);
    const wanted = pythonValues(file, INTENSITIES, SECONDS);
    const got = await pageValues(profile);
    assert.deepEqual(Object.keys(got), Object.keys(wanted), `${name}: the keys, in order`);
    let most = 0;
    for (const key of Object.keys(wanted)) {
      const difference = largestDifference(got[key], wanted[key], `${name} at ${key}`);
      assert.ok(difference <= 1e-9, `${name} at ${key}: the page differs from the Python by ${difference}`);
      most = Math.max(most, difference);
    }
    largest = Math.max(largest, most);
    console.log(`# ${name}: the largest difference from the Python's values is ${most}`);
  }
});

test('values: the waves do something (the comparison above is not of constants)', async () => {
  const swing = (name, place, param) => pageValues(PROFILES[name], [1], SECONDS).then((got) => new Set(SECONDS.map((s) => got[`1@${s}`][place][param])).size);
  assert.ok((await swing('waves', 0, 'stops')) >= 4, 'stops of waves.json takes four values over the six times (0, 2 and 3600 seconds are the same point of its swing)');
  assert.ok((await swing('two-waves', 0, 'stops')) >= 5);
  assert.ok((await swing('four-waves', 0, 'greyness')) >= 5);
  assert.ok((await swing('character', 0, 'lightness')) >= 5, 'a character parameter swings');
  assert.ok((await swing('character', 1, 'swell')) >= 5);
  // At intensity 0 a strength parameter's depth is 0, so nothing swings.
  const zero = await pageValues(PROFILES.waves, [0], SECONDS);
  assert.deepEqual([...new Set(SECONDS.map((s) => zero[`0@${s}`][0].stops))], [0]);
});

test('values: a wave cut off at the range\'s edge sits on the edge for part of its swing', async () => {
  const got = await pageValues(PROFILES.cut, [1], [0, 0.75, 2.25, 3, 3.75, 4.5, 5.5]);
  // `density` runs from 0 to 0.9, its curve is 0 and its wave swings 0.45 to each side: the low half is cut at 0.
  const density = [0, 0.75, 2.25, 3, 3.75, 4.5, 5.5].map((s) => got[`1@${s}`][0].density);
  assert.ok(density.every((v) => v >= 0 && v <= 0.9));
  assert.ok(density.includes(0), 'density is held at 0 for part of the swing');
  assert.ok(density.some((v) => v > 0.4), 'and reaches the swing\'s top');
  // `stops` runs from -3 to 2 and the wave swings 5 to each side: both edges are reached.
  const stops = [0, 0.75, 2.25, 3, 3.75, 4.5, 5.5].map((s) => got[`1@${s}`][1].stops);
  assert.ok(stops.includes(2) && stops.includes(-3), `stops reaches both edges (${stops})`);
});

test('values: a parameter with no wave is its curve\'s value to the last bit, at every time', async () => {
  for (const name of ['waves', 'character', 'steady']) {
    const profile = PROFILES[name];
    // The same profile with each wave taken away and each entry left as it was written: every parameter that had
    // no wave is a bare curve, and one that had is its curve alone.
    const bare = clone(profile);
    bare.name = name;
    const withoutWaves = clone(profile);
    for (const effect of withoutWaves.effects) {
      for (const [key, entry] of Object.entries(effect.params)) if (!Array.isArray(entry)) effect.params[key] = entry.curve;
    }
    const got = await pageValues(bare);
    const curves = await pageValues(withoutWaves);
    let checked = 0;
    for (const key of Object.keys(got)) {
      profile.effects.forEach((effect, place) => {
        for (const [param, entry] of Object.entries(effect.params)) {
          if (!Array.isArray(entry) && entry.waves) continue;
          assert.ok(got[key][place][param] === curves[key][place][param], `${name} ${key} ${param}: ${got[key][place][param]} is not ${curves[key][place][param]}`);
          checked += 1;
        }
      });
    }
    if (name !== 'waves') assert.ok(checked > 0, `${name} has parameters with no wave`);
  }
  // A parameter the profile leaves out is at its default at every time, and a plain curve does not move with time.
  const got = await pageValues(PROFILES.steady, [0.5], SECONDS);
  assert.deepEqual([...new Set(SECONDS.map((s) => got[`0.5@${s}`][0].period))], [9], 'a steady parameter\'s plain curve, read at the intensity');
  assert.deepEqual([...new Set(SECONDS.map((s) => got[`0.5@${s}`][1].rate))], [20]);
  assert.deepEqual([...new Set(SECONDS.map((s) => got[`0.5@${s}`][1].colour))], [0], 'a parameter left out is at its default');
});

test('values: seconds default to 0, and a time that is not a finite number from 0 up is refused with the words render uses', async () => {
  const same = await session.page.evaluate((profile) => [window.sensorium.values(profile, 0.75), window.sensorium.values(profile, 0.75, 0)], PROFILES.waves);
  assert.deepEqual(same[0], same[1]);
  for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, 'soon']) {
    const text = `seconds is the frame's time, a number from 0 up, not ${bad}`;
    await assert.rejects(session.page.evaluate(({ profile, bad }) => window.sensorium.values(profile, 0.5, bad), { profile: PROFILES.waves, bad }), (error) => error.message.includes(text), `values refuses ${bad}`);
    await assert.rejects(pageRender(session.page, scene, PROFILES.waves, 0.5, undefined, { seconds: bad }), (error) => error.message.includes(text), `render refuses ${bad}`);
  }
});

// ---- the refusals, through the page and through `sensorium check` ----

const NAMES = { stops: 'brightness-alteration', period: 'brightness-alteration', rate: 'visual-noise', greyness: 'colour-suppression' };
/** A profile of one parameter's entry, or of the entries `effects` gives. */
const one = (param, entry) => profileOf('wavy', use(NAMES[param], { [param]: entry }));
const stops = (waves, curve = [[0, 0]]) => one('stops', { curve, waves });
const REFUSED = [
  ['a wave on a steady parameter (period of brightness-alteration)', one('period', { curve: [[0, 4]], waves: [wave({ depth: [[0, 0], [1, 1]] })] }), 'takes no wave'],
  ['a wave on a steady parameter (rate of visual-noise)', one('rate', { curve: [[0, 10]], waves: [wave()] }), 'rate is steady'],
  ['a steady parameter\'s waves are still checked one by one', one('period', { curve: [[0, 4]], waves: [wave({ period: 1.99 }), wave({ depth: [[0, 0], [1, 99]] })] }), 'waves[1].depth: 99 is outside 0 to 28'],
  ['waves that are not a list', stops({}), 'waves is a list of one to 4 waves'],
  ['waves that are a string', stops('slow'), 'waves is a list of one to 4 waves'],
  ['waves that are empty', stops([]), 'waves is a list of one to 4 waves'],
  ['five waves', stops([wave(), wave(), wave(), wave(), wave()]), '5 waves; at most 4'],
  ['a wave that is not an object', stops([5]), 'a wave is an object with period, depth and optionally phase'],
  ['a wave with an unknown key', stops([wave({ colour: 'red' })]), "unknown key 'colour'"],
  ['a wave without period', stops([without('period')]), "missing key 'period'"],
  ['a wave without depth', stops([without('depth')]), "missing key 'depth'"],
  ['a wave without period or depth', stops([{ phase: 0.5 }]), "missing key 'depth'"],
  ['a period that is not a number', stops([wave({ period: 'fast' })]), 'is not a number'],
  ['a period that is true', stops([wave({ period: true })]), 'is not a number'],
  ['a period of 1.99', stops([wave({ period: 1.99 })]), '1.99 is outside 2 to 600 seconds'],
  ['a period of 600.01', stops([wave({ period: 600.01 })]), '600.01 is outside 2 to 600 seconds'],
  ['a depth that is not a curve', stops([wave({ depth: 'deep' })]), 'a curve is a list of [intensity, value] points'],
  ['a depth with a value below 0', stops([wave({ depth: [[0, 0], [1, -0.1]] })]), '-0.1 is outside 0 to 5, the width of the parameter\'s range'],
  ['a depth with a value above the range\'s width', stops([wave({ depth: [[0, 0], [1, 5.1]] })]), '5.1 is outside 0 to 5'],
  ['a depth with two values out of range', stops([wave({ depth: [[0, 0], [0.5, -1], [1, 6]] })]), '6 is outside 0 to 5'],
  ['a depth whose intensities do not rise', stops([wave({ depth: [[0, 0], [0.5, 0.2], [0.5, 0.3]] })]), 'intensities must rise from point to point'],
  ['a strength parameter\'s depth that does not start at 0', stops([wave({ depth: [[0, 0.2], [1, 1]] })]), "a strength parameter's depth starts at 0"],
  ['a phase that is not a number', stops([wave({ phase: 'late' })]), 'phase: \'late\' is not a number'],
  ['a phase of -0.1', stops([wave({ phase: -0.1 })]), '-0.1 is outside 0 up to but not including 1'],
  ['a phase of 1', stops([wave({ phase: 1 })]), '1 is outside 0 up to but not including 1'],
  ['an entry with an unknown key beside curve', one('stops', { curve: [[0, 0]], shape: 1 }), "unknown key 'shape'"],
  ['an entry without curve', one('stops', { waves: [wave()] }), "missing key 'curve'"],
  ['an entry without curve whose waves are broken too', one('stops', { waves: [wave({ period: 1.99 })] }), '1.99 is outside 2 to 600'],
  ['a curve inside the object that breaks a curve\'s rules', one('stops', { curve: [[0, 0], [1.5, 1]], waves: [wave()] }), 'intensities run from 0 to 1'],
  ['a curve inside the object that is not a curve, beside waves that are broken', one('stops', { curve: 'flat', waves: [wave({ phase: 1 })] }), 'a curve is a list of [intensity, value] points'],
  ['a strength parameter\'s curve inside the object that does not start at its default', one('stops', { curve: [[0, 0.5], [1, 1]], waves: [wave()] }), 'a strength parameter starts at its default (0)'],
  ['a wave on a character parameter that is out of the width', profileOf('wavy', use('visual-haze', { lightness: { curve: [[0, 0.7]], waves: [wave({ depth: [[0, 0], [1, 1.5]] })] } })), '1.5 is outside 0 to 1'],
  ['three of these at once',
    profileOf('wavy', use('visual-noise', { rate: { curve: [[0, 10]], waves: [wave()] } }), use('brightness-alteration', { stops: { curve: [[0, 0]], waves: [wave({ period: 1.99, phase: 1 })] } })),
    'rate is steady'],
];

for (const [what, profile, snippet] of REFUSED) {
  test(`refusal, the page and the Python alike: ${what}`, async () => {
    const directory = fs.mkdtempSync(path.join(folder, 'refused-'));
    const file = writeProfile(directory, profile);
    const python = pythonRefusal(file);
    assert.notEqual(python, null, 'the Python loader refuses it');
    let page = null;
    await assert.rejects(pageRender(session.page, scene, profile, 0.5), (error) => { page = error.message; return error.isError; });
    assert.ok(alike(page).includes(alike(snippet)), `the page says "${snippet}": ${page}`);
    assert.equal(alike(page), alike(python), 'the same problems, in the same order');
    console.log(`# ${what}\n#   page:   ${page}\n#   Python: ${python}`);
  });
}

test('refusal: three problems at once are three, listed in the Python\'s order', async () => {
  const [, profile] = REFUSED.find(([what]) => what === 'three of these at once');
  const file = writeProfile(fs.mkdtempSync(path.join(folder, 'three-')), profile);
  const python = pythonRefusal(file);
  let page = null;
  await assert.rejects(pageRender(session.page, scene, profile, 0.5), (error) => { page = error.message; return true; });
  // rate is steady; the period is out of range; the phase is out of range.
  const order = ['rate is steady', '.period: 1.99 is outside', '.phase: 1 is outside'].map((part) => page.indexOf(part));
  assert.ok(order.every((at) => at >= 0), `all three are listed: ${page}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'in the order of the profile');
  assert.equal(alike(page), alike(python));
});

// ---- what is still accepted ----

test('an object with only curve gives the values and the pixels of the bare curve', async () => {
  const bareProfile = profileOf('bare', use('brightness-alteration', { stops: [[0, 0], [1, 1]], swell: [[0, 0.3], [1, 0.6]] }), use('colour-suppression', { greyness: [[0, 0], [1, 0.4]] }));
  const wrapped = clone(bareProfile);
  wrapped.name = 'wrapped';
  for (const effect of wrapped.effects) for (const key of Object.keys(effect.params)) effect.params[key] = { curve: effect.params[key] };
  const a = await pageValues(bareProfile);
  const b = await pageValues(wrapped);
  for (const key of Object.keys(a)) assert.deepEqual(b[key], a[key], `values at ${key}`);
  for (const seconds of [0, 1.3]) {
    const x = await pageRender(session.page, scene, bareProfile, 0.8, undefined, { seconds });
    const y = await pageRender(session.page, scene, wrapped, 0.8, undefined, { seconds });
    samePixels(y, x, `the same pixels at ${seconds} seconds`);
  }
  // An object of a curve and an empty-looking wave list is not the same thing: it is refused (see the refusals).
});

test('every profile in web/profiles/ and tests/profiles/ loads in the page', async () => {
  const files = ['web/profiles', 'tests/profiles'].flatMap((directory) => fs.readdirSync(path.join(ROOT, directory)).filter((n) => n.endsWith('.json') && n !== 'index.json').map((n) => path.join(ROOT, directory, n)));
  assert.ok(files.length >= 14, `${files.length} profiles found`);
  for (const file of files) {
    const profile = JSON.parse(fs.readFileSync(file, 'utf8'));
    const got = await pageValues(profile, [0.5], [0, 1]);
    assert.equal(got['0.5@0'].length, profile.effects.length, `${path.basename(file)} loads`);
    // and its values are the Python's. A prototype (web/prototypes.json, HK-02) has no Python effect, and the Python's
    // loader keeps it out of its effects (DR-07, the first page profile to hold one), so it is left out here too.
    const built = profile.effects.map((e, i) => (PROTOTYPES.includes(e.effect) ? -1 : i)).filter((i) => i >= 0);
    const wanted = pythonValues(file, [0.5], [0, 1]);
    for (const key of Object.keys(wanted)) assert.ok(largestDifference(built.map((i) => got[key][i]), wanted[key], file) <= 1e-9, `${path.basename(file)} at ${key}`);
  }
});

// ---- pixels at a time ----

test('pixels at a time: waves.json on the scene at intensity 1 at 0, 0.5, 1 and 1.5 seconds is the Python\'s frames 0 to 3 at 2 frames a second', async () => {
  const input = path.join(folder, 'copies');
  fs.mkdirSync(input, { recursive: true });
  for (let n = 0; n < 4; n++) fs.copyFileSync(scene.file, path.join(input, `${String(n).padStart(4, '0')}.png`));
  const output = path.join(folder, 'copies-out');
  uv(['sensorium', 'render', input, '-p', wavesFile, '-i', '1', '--fps', '2', '-o', output]);
  const reference = readFolder(output);
  assert.equal(reference.count, 4);
  const frames = [];
  for (let n = 0; n < 4; n++) {
    const got = await pageRender(session.page, scene, wavesProfile, 1, undefined, { seconds: n / 2 });
    const wanted = { width: reference.width, height: reference.height, rgb: reference.rgb[n] };
    const { max, mean } = compare(got, wanted);
    console.log(`# waves.json, frame ${n} (${n / 2} seconds): largest difference ${max}, mean ${mean}`);
    assert.ok(max <= 2 && mean < 0.5, `frame ${n}: largest ${max}, mean ${mean}`);
    frames.push(got);
  }
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) differentPixels(frames[a], frames[b], `frames ${a} and ${b} are the same`);
});

test('pixels at a time through clip: each frame is the render at the frame\'s seconds, and an override holds', async () => {
  const frames = await session.page.evaluate(({ picture, profile, times }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const clip = window.sensorium.clip(profile);
    const out = [];
    const grab = (image) => { let text = ''; for (let i = 0; i < image.data.length; i += 8192) text += String.fromCharCode(...image.data.subarray(i, i + 8192)); return btoa(text); };
    try {
      for (const seconds of times) out.push(grab(clip.frame(new ImageData(bytes.slice(), picture.width, picture.height), 1, {}, { seconds })));
      out.push(grab(clip.frame(new ImageData(bytes.slice(), picture.width, picture.height), 1, { 0: { stops: 0.3 } }, { seconds: 1.5 })));
    } finally {
      clip.dispose();
    }
    return out;
  }, { picture: pictureArgs(scene), profile: wavesProfile, times: [0, 0.5, 1, 1.5] });
  const asPicture = (base64) => ({ width: scene.width, height: scene.height, rgb: rgbaToRgb(new Uint8Array(Buffer.from(base64, 'base64'))) });
  for (const [n, seconds] of [0, 0.5, 1, 1.5].entries()) {
    samePixels(asPicture(frames[n]), await pageRender(session.page, scene, wavesProfile, 1, undefined, { seconds }), `the clip's frame at ${seconds} seconds is the render at ${seconds}`);
  }
  samePixels(asPicture(frames[4]), await pageRender(session.page, scene, wavesProfile, 1, { 0: { stops: 0.3 } }, { seconds: 1.5 }), 'with an override');
  differentPixels(asPicture(frames[0]), asPicture(frames[3]), 'the clip\'s frames differ');
});

// ---- overrides ----

test('an override holds a wave\'s parameter at its value at every time, and the other waves still move', async () => {
  const held = { 0: { stops: 0.3 } };
  const times = [0, 0.5, 1, 1.5, 2.7];
  const pictures = [];
  for (const seconds of times) pictures.push(await pageRender(session.page, scene, wavesProfile, 1, held, { seconds }));
  // `stops` is held and `greyness` still swings, so the pictures differ; with greyness held as well none does.
  const bothHeld = { 0: { stops: 0.3 }, 1: { greyness: 0.2 } };
  const first = await pageRender(session.page, scene, wavesProfile, 1, bothHeld, { seconds: 0 });
  for (const seconds of times.slice(1)) samePixels(await pageRender(session.page, scene, wavesProfile, 1, bothHeld, { seconds }), first, `held at ${seconds} seconds`);
  differentPixels(pictures[0], pictures[1], 'with only stops held, greyness still swings');
  // Held, it is the value a profile of that one value gives, whatever the wave would have said.
  // (a curve that is 0 at intensity 0 and the value from 0.01 on, read at intensity 1)
  const flatHeld = profileOf('flat', use('brightness-alteration', { stops: [[0, 0], [0.01, 0.3], [1, 0.3]] }), use('colour-suppression', { greyness: [[0, 0], [0.01, 0.2], [1, 0.2]] }));
  for (const seconds of [0, 1.5]) {
    samePixels(await pageRender(session.page, scene, wavesProfile, 1, bothHeld, { seconds }), await pageRender(session.page, scene, flatHeld, 1, undefined, { seconds }), `held is the one value at ${seconds}`);
  }
  // Not held, the wave moves it.
  differentPixels(await pageRender(session.page, scene, wavesProfile, 1, undefined, { seconds: 0 }), await pageRender(session.page, scene, wavesProfile, 1, undefined, { seconds: 1.5 }), 'unheld, the waves move the picture');
});

// ---- the sound key ----

const SOUND_ENTRY = {
  effect: 'auditory-suppression',
  standing: 'guessed',
  source: 'docs/REFERENCES.md, the ketamine state\'s sound, as a second model described it.',
  params: { muffling: [[0, 0], [1, 0.8]] },
};

test('a profile with a sound list loads and draws exactly as the same profile without it: the sound changes no pixel', async () => {
  for (const sound of [[SOUND_ENTRY], []]) {
    const withSound = { ...clone(wavesProfile), sound: clone(sound) };
    const a = await pageValues(wavesProfile, [0.3, 1], [0, 1.7]);
    const b = await pageValues(withSound, [0.3, 1], [0, 1.7]);
    assert.deepEqual(b, a, 'the same values');
    for (const seconds of [0, 1.5]) samePixels(await pageRender(session.page, scene, withSound, 1, undefined, { seconds }), await pageRender(session.page, scene, wavesProfile, 1, undefined, { seconds }), `the same pixels at ${seconds}`);
  }
});

test('"sound" that is not a list is refused with sound must be a list, and a profile without it gets no new message', async () => {
  for (const sound of [{}, 'quiet', 5, null]) {
    const profile = { ...clone(wavesProfile), sound };
    await assert.rejects(pageRender(session.page, scene, profile, 1), (error) => error.isError && error.message === 'sound must be a list', `sound ${JSON.stringify(sound)}`);
  }
  // Nothing else of the profile is hidden by it: another problem is listed with it.
  const both = { ...clone(wavesProfile), sound: {}, class: 'weather' };
  await assert.rejects(pageRender(session.page, scene, both, 1), (error) => error.message.includes('class must be one of') && error.message.includes('sound must be a list'));
  // A profile with another unknown key is still refused by name, and `sound` is not among the keys it lists as missing.
  const unknown = { ...clone(wavesProfile), volume: 1 };
  await assert.rejects(pageRender(session.page, scene, unknown, 1), (error) => error.message === "unknown key 'volume'");
  const missing = clone(wavesProfile);
  delete missing.about;
  await assert.rejects(pageRender(session.page, scene, missing, 1), (error) => error.message === "missing key 'about'");
});

test('effects that are not a list do not hide a sound that is not a list: both are listed, in the Python loader\'s order', async () => {
  // The Python loader (AU-02a) goes on to `sound` after "effects must be a list"; the page stopped at the first.
  const directory = fs.mkdtempSync(path.join(folder, 'both-lists-'));
  const profile = { ...clone(wavesProfile), name: 'both-lists', effects: {}, sound: {} };
  const python = pythonRefusal(writeProfile(directory, profile));
  assert.ok(python, 'the Python loader refuses it');
  await assert.rejects(pageRender(session.page, scene, profile, 1), (error) => {
    assert.equal(alike(error.message), alike(python), 'the same problems, in the same order');
    assert.ok(error.message.includes('effects must be a list') && error.message.includes('sound must be a list'), error.message);
    return true;
  });
});

test('the sound list is held against the Python loader (AU-02a, WB-28): taken and refused by both alike', async () => {
  // Since WB-28 the page checks a sound list's entries against web/sound-effects.json, as the Python checks them.
  const directory = fs.mkdtempSync(path.join(folder, 'sound-'));
  const empty = { ...clone(wavesProfile), sound: [] };
  assert.equal(pythonRefusal(writeProfile(directory, empty)), null, 'the Python takes an empty sound list');
  await pageRender(session.page, scene, empty, 1);
  const broken = writeProfile(fs.mkdtempSync(path.join(folder, 'sound-')), { ...clone(wavesProfile), sound: {} });
  const refusal = pythonRefusal(broken);
  assert.notEqual(refusal, null, 'the Python refuses sound that is not a list');
  await assert.rejects(pageRender(session.page, scene, { ...clone(wavesProfile), sound: {} }, 1), (error) => alike(error.message) === alike(refusal));
  const taken = writeProfile(fs.mkdtempSync(path.join(folder, 'sound-')), { ...clone(wavesProfile), sound: [SOUND_ENTRY] });
  assert.equal(pythonRefusal(taken), null, 'the Python takes an entry that names a sound effect');
  await pageRender(session.page, scene, { ...clone(wavesProfile), sound: [SOUND_ENTRY] }, 1);
  for (const sound of [[5, 'x', { effect: 'tracers' }], [{ ...SOUND_ENTRY, params: { muffling: [[0, 0.5], [1, 0.8]] } }], [{ ...SOUND_ENTRY, standing: 'heard' }]]) {
    const wrong = writeProfile(fs.mkdtempSync(path.join(folder, 'sound-')), { ...clone(wavesProfile), sound });
    const python = pythonRefusal(wrong);
    assert.notEqual(python, null, `the Python refuses ${JSON.stringify(sound)}`);
    await assert.rejects(pageRender(session.page, scene, { ...clone(wavesProfile), sound }, 1), (error) => alike(error.message) === alike(python), `the page refuses ${JSON.stringify(sound)} with the Python's words`);
  }
});

test('no console errors, and no request leaves the page', () => {
  assert.deepEqual(session.problems, []);
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
});
