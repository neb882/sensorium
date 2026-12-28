// The rating page's two scenes (WB-17): the page's frames of `rise` and `across` (`frameAt` in lib/test-clip.js, through
// `sceneFrame` in lib/sitting.js) are the Python's (web/tests/make_set.py) byte for byte, at 0, 3, 6, 9 and 287 / 24
// seconds; and the set on record (every set of web/rate/sets/index.json) is read by the page, with each file's bytes matching the
// sha256 the set holds, while a set whose file has changed is refused. Nothing is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, tempFolder, uv, ROOT } from './support.mjs';
import { ready, samePixels, rgbaToRgb } from './pagetools.mjs';
import { readSet, SET_NAME, SET_NAMES, isPageOnly } from './ratetools.mjs';

const FRAMES = [0, 72, 144, 216, 287]; // 0, 3, 6, 9 and 287 / 24 seconds

let site, browser, session, folder;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  folder = tempFolder('rate-frames');
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

for (const scene of ['rise', 'across']) {
  test(`${scene}: the page's frames at 0, 3, 6, 9 and 287 / 24 seconds are the Python's, every byte`, async () => {
    uv(['web/tests/rate_frames.py', 'frames', scene, path.join(folder, scene), ...FRAMES]);
    const shown = await session.page.evaluate(async ({ scene, frames }) => {
      const sitting = await import('./lib/sitting.js');
      const { readPhoto } = await import('./lib/test-clip.js');
      const photo = await readPhoto();
      const set = { size: [480, 270], fps: 24 };
      const out = {};
      for (const i of frames) {
        const image = sitting.sceneFrame(photo, set, scene, i);
        let text = '';
        for (let k = 0; k < image.data.length; k += 8192) text += String.fromCharCode(...image.data.subarray(k, k + 8192));
        out[i] = btoa(text);
      }
      return out;
    }, { scene, frames: FRAMES });
    for (const i of FRAMES) {
      const python = readPng(path.join(folder, scene, `${String(i).padStart(4, '0')}.png`));
      const page = { width: 480, height: 270, rgb: rgbaToRgb(new Uint8Array(Buffer.from(shown[i], 'base64'))) };
      samePixels(page, python, `${scene} frame ${i}`);
    }
  });
}

test('the two scenes differ: rise moves the view up and across moves it to the right', async () => {
  const moved = await session.page.evaluate(async () => {
    const { frameAt, readPhoto } = await import('./lib/test-clip.js');
    const photo = await readPhoto();
    const same = (a, b) => a.every((v, k) => v === b[k]);
    return {
      startSame: same(frameAt(photo, 480, 270, 'rise', 6), frameAt(photo, 480, 270, 'across', 6)),
      riseMoves: !same(frameAt(photo, 480, 270, 'rise', 0), frameAt(photo, 480, 270, 'rise', 11.9)),
      acrossMoves: !same(frameAt(photo, 480, 270, 'across', 0), frameAt(photo, 480, 270, 'across', 11.9)),
    };
  });
  // At 6 seconds (u = 0.5) both views are centred, so the two frames are the same.
  assert.deepEqual(moved, { startSame: true, riseMoves: true, acrossMoves: true });
});

/** The sets of pairs that are kept, listed or not: every set of format 1 in web/rate/sets. */
const PAIRS = fs.readdirSync(path.join(ROOT, 'web/rate/sets')).filter((n) => n.endsWith('.json') && n !== 'index.json').map((n) => n.replace('.json', '')).filter((n) => readSet(path.join(ROOT, 'web/rate/sets', `${n}.json`)).format === 1);

for (const name of PAIRS) {
  test(`the page reads the set ${name}: every file matches its sha256, and the set names its sides by neutral ids`, async () => {
    const set = readSet(path.join(ROOT, 'web/rate/sets', `${name}.json`));
    const loaded = await session.page.evaluate(async (address) => {
      const sitting = await import('./lib/sitting.js');
      const loaded = await sitting.loadSet(address);
      return { name: loaded.set.name, sha256: loaded.sha256, profiles: Object.keys(loaded.profiles).sort(), photo: [loaded.photo.width, loaded.photo.height], parity: [loaded.parity.width, loaded.parity.height] };
    }, `rate/sets/${name}.json`);
    assert.equal(loaded.name, name);
    assert.deepEqual(loaded.profiles, Object.keys(set.profiles).sort());
    assert.deepEqual(loaded.photo, [512, 288]);
    assert.deepEqual(loaded.parity, [480, 270]);
    assert.equal(set.parity.file, `sets/${name}/parity.png`, 'the set has a parity frame of its own');
    assert.ok(fs.statSync(path.join(ROOT, 'web/rate', set.parity.file)).size < 400000);
    assert.deepEqual(Object.keys(set.sides), ['s1', 's2', 's3', 's4', 's5']);
    assert.equal(set.frames, 288);
    assert.equal(set.intensity, 1);
    assert.equal(set.sides.s4.intensity, 0.5);
    assert.equal(set.sides.s4.profile, set.sides.s1.profile, 's4 is the same profile as s1, on purpose');
    assert.equal(set.sides.s3.profile, null, 's3 is the unaltered clip');
    assert.deepEqual(set.comparisons.map((c) => [c.a, c.b]), [['s1', 's2'], ['s1', 's3'], ['s1', 's4'], ['s1', 's5']]);
    // Every side of every scene has a figure in `python` (the Python draws it) or in `page` (only the page draws it), not in both.
    for (const scene of set.scenes) {
      for (const side of Object.keys(set.sides)) {
        const record = isPageOnly(set, scene, side) ? set.page[scene][side] : set.python[scene][side];
        assert.equal(typeof record.output, 'number');
        assert.equal(typeof record.input, 'number');
      }
    }
  });
}

for (const name of [...new Set([...PAIRS, ...SET_NAMES])]) {
  test(`the parity frame of ${name}: the page's frame is within 2 levels of the Python's, 0.5 on average`, async () => {
    const parity = await session.page.evaluate(async (address) => {
      const sitting = await import('./lib/sitting.js');
      const counting = await sitting.createCounting();
      const loaded = await sitting.loadSet(address);
      return sitting.parityOf(counting.api, loaded);
    }, `rate/sets/${name}.json`);
    console.log(`# parity of ${name}: ${JSON.stringify(parity)}`);
    assert.ok(parity.max <= 2 && parity.mean <= 0.5, `${name}: ${JSON.stringify(parity)}`);
  });
}

test('five sets of pairs are kept, and one of them is the counts\'', () => {
  assert.equal(PAIRS.length, 5);
  assert.ok(PAIRS.includes(SET_NAME));
});

for (const name of SET_NAMES) {
  test(`the page reads the set ${name}: five drafts with the eyes open, its own first, each side draws in both scenes and in versions far apart`, async () => {
    const set = readSet(path.join(ROOT, 'web/rate/sets', `${name}.json`));
    assert.equal(set.format, 2);
    assert.equal(set.name, name);
    assert.deepEqual(set.size, [640, 360], 'the size the main page draws its scenes at');
    assert.equal(set.frames / set.fps, 7, 'the first screen says 7 seconds');
    assert.deepEqual(Object.keys(set.sides), ['s1', 's2', 's3', 's4', 's5']);
    assert.equal(new Set(Object.values(set.sides).map((side) => side.profile)).size, 5);
    assert.deepEqual(Object.keys(set.places), ['hillside', 'room']);
    for (const side of Object.values(set.sides)) {
      const copy = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/rate/sets', set.copies, `${side.profile}.json`), 'utf8'));
      assert.deepEqual(side.without, ['blinks']);
      assert.equal(side.intensity, copy.opens ?? 0.5, `${side.profile} at the level its slider opens at`);
    }
    const drawn = await session.page.evaluate(async ({ address, frames }) => {
      const sitting = await import('./lib/sitting.js');
      const counting = await sitting.createCounting();
      const { set, profiles, places } = await sitting.loadSet(address);
      const out = [];
      for (const [side, place, version] of frames) {
        const clip = counting.api.clip(sitting.sideProfile(set, side, profiles), { version, settle: true, eyesOpen: true, allowFlicker: true });
        await clip.ready();
        const image = sitting.placeFrame(places[place], set, 0);
        const before = image.data.slice();
        const got = clip.frame(image, sitting.sideIntensity(set, side), {}, { seconds: 0 });
        clip.dispose();
        let changed = 0;
        for (let k = 0; k < before.length; k += 4) if (Math.abs(before[k] - got.data[k]) > 8) changed += 1;
        out.push([side, place, changed]);
      }
      return out;
    }, { address: `rate/sets/${name}.json`, frames: name === SET_NAMES[0] ? Object.keys(set.sides).flatMap((side) => [[side, 'hillside', 1], [side, 'room', 2 ** 31 - 1]]) : [['s1', 'room', 12345]] });
    for (const [side, place, changed] of drawn) assert.ok(changed > 0.02 * 640 * 360, `${name} ${side} ${place}: ${changed} pixels changed`);
  });
}

test('in a clip whose eyes stay open nobody is half there for longer than on the main page, a third of a second (DR-30)', async () => {
  const got = await session.page.evaluate(async (address) => {
    const sitting = await import('./lib/sitting.js');
    const { seen } = await import('./effects/apparitions.js');
    const counting = await sitting.createCounting();
    const { set, profiles, places } = await sitting.loadSet(address);
    const whole = sitting.openEyed(sitting.sideProfile(set, 's1', profiles));
    const at = whole.effects.findIndex((e) => e.effect === 'apparitions');
    const { versionSeed } = await import('./lib/seed.js');
    const out = [];
    // The first of them comes at 0.3, 1.4 and 0.2 seconds, and stands there from the first frame. The last is a clip that is not said to keep its eyes open.
    for (const [version, eyesOpen] of [[5, true], [8, true], [11, true], [13, true], [5, false]]) {
      const clip = counting.api.clip({ ...whole, effects: [whole.effects[at]] }, { version, seeds: [versionSeed(version, at, 'apparitions')], settle: true, eyesOpen, allowFlicker: true });
      await clip.ready();
      const people = [];
      for (let i = 0; i < 60; i++) { // two and a half seconds
        clip.frame(sitting.placeFrame(places.room, set, i), sitting.sideIntensity(set, 's1'), {}, { seconds: i / set.fps });
        people.push(seen.people.filter((p) => !p.walks).map((p) => [p.key, p.share]));
      }
      clip.dispose();
      out.push({ version, eyesOpen, people });
    }
    return out;
  }, 'rate/sets/deliriants-2.json');
  let came = 0;
  for (const { version, eyesOpen, people } of got) {
    const half = people.filter((on) => on.some(([, share]) => share > 0.02 && share < 0.98)).length;
    if (!eyesOpen) { assert.ok(half > 8, `version ${version}, not said to keep its eyes open: they fade as they did (${half} frames)`); continue; }
    assert.ok(half <= 8, `version ${version}: somebody is half there in ${half} frames of a 24th of a second`);
    assert.ok(people.at(-1).some(([, share]) => share === 1), `version ${version}: somebody stands there, wholly`);
    if (half > 0) came += 1;
  }
  assert.equal(came, 3, 'three of the four came while it was looked at');
});

test('a change to a page profile does not touch the set, which rates its own copies of the profiles (WB-35)', async () => {
  const set = readSet();
  const page = await browser.newPage();
  try {
    await page.goto(site.url);
    await page.route('**/profiles/psilocybin-draft.json', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/}\s*$/, '} ');
      await route.fulfill({ response, body });
    });
    const served = await page.evaluate(async () => (await (await fetch('profiles/psilocybin-draft.json')).text()).endsWith('} '));
    assert.equal(served, true, 'the served page profile has a byte changed');
    const loaded = await page.evaluate(async () => {
      const sitting = await import('./lib/sitting.js');
      const loaded = await sitting.loadSet('rate/sets/ketamine-2.json');
      return { profiles: loaded.profiles, sides: Object.keys(loaded.set.sides) };
    });
    assert.deepEqual(Object.keys(loaded.profiles).sort(), Object.keys(set.profiles).sort());
    const copy = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/rate/sets/ketamine-2/psilocybin-draft.json'), 'utf8'));
    assert.deepEqual(loaded.profiles['psilocybin-draft'], copy, 'the set shows its own copy');
    assert.deepEqual(loaded.sides, Object.keys(set.sides));
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.close();
  }
});

test('a set is refused when its own copy of a profile has changed by one byte, with words that name nothing', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(site.url);
    await page.route('**/rate/sets/ketamine-2/psilocybin-draft.json', async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/}\s*$/, '} ');
      await route.fulfill({ response, body });
    });
    const message = await page.evaluate(async () => {
      const sitting = await import('./lib/sitting.js');
      try {
        await sitting.loadSet('rate/sets/ketamine-2.json');
        return null;
      } catch (error) {
        return { message: error.message, generic: error instanceof sitting.SittingError };
      }
    });
    assert.ok(message, 'the set was refused');
    assert.equal(message.generic, true);
    assert.match(message.message, /must be made again/);
    assert.doesNotMatch(message.message, /ketamine|draft|profile file|s[1-5]\b/);
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.close();
  }
});

test('no console errors or failed requests', () => {
  assert.deepEqual(session.problems, []);
});
