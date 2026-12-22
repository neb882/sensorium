// Profiles: the values a curve gives, the refusals, and the overrides, through window.sensorium.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): The nine refusals of
// `comeup` are among them (WB-47).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, compare, pageRender, ready, samePixels } from './pagetools.mjs';
import { NOT_IN_THE_PAGE, opener } from './extratools.mjs';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';

const INTENSITIES = [0, 0.1, 0.5, 0.75, 1];
const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const withParams = (params, extra = {}) => ({ ...clone(example), ...extra, effects: [{ ...clone(example.effects[0]), params }] });

let site, browser, session, folder, scene;
let extra; // a page served an effects.json with one more entry, an effect that exists nowhere and so has no module
before(async () => {
  folder = tempFolder('profile');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  extra = await opener({ extraEffects: [NOT_IN_THE_PAGE] })(browser, site);
  await ready(extra.page);
  const file = path.join(folder, 'scene.png');
  uv(['sensorium', 'synth', 'scene', file]);
  scene = { file, ...readPng(file) };
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const pageValues = (profile, intensity) => session.page.evaluate(({ profile, intensity }) => window.sensorium.values(profile, intensity), { profile, intensity });

test('the page reads its effects from web/effects.json and defines none itself', async () => {
  const listed = await session.page.evaluate(() => window.sensorium.effects);
  // The built effects are effects.json's; after them come the prototypes, whose entries their own modules bring (HK-02).
  const built = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8'));
  assert.deepEqual(listed, [...built, ...prototypeEntries(modules, built)]);
  assert.deepEqual(listed.filter((e) => e.prototype).map((e) => e.name).sort(), JSON.parse(fs.readFileSync(path.join(ROOT, 'web/prototypes.json'), 'utf8')).sort());
  const fetched = site.requests.filter((r) => r === '/effects.json');
  assert.ok(fetched.length >= 1, 'the page asked for effects.json');
});

test('curves: the page gives the values of EffectUse.values to within 1e-9', async () => {
  const profiles = {
    example: clone(example),
    late: withParams({ vividness: [[0.4, 0], [1, 0.8]] }, { name: 'late' }),
    bare: withParams({}, { name: 'bare' }),
  };
  for (const [name, profile] of Object.entries(profiles)) {
    const file = path.join(folder, `${name}.json`);
    fs.writeFileSync(file, JSON.stringify(profile));
    const wanted = JSON.parse(uv(['web/tests/values.py', file, ...INTENSITIES.map(String)]));
    for (const intensity of INTENSITIES) {
      const got = await pageValues(profile, intensity);
      const expected = wanted[String(intensity)];
      assert.equal(got.length, expected.length, `${name} at ${intensity}: one object for each effect`);
      got.forEach((effect, place) => {
        assert.deepEqual(Object.keys(effect), Object.keys(expected[place]), `${name} at ${intensity}: the parameters, in order`);
        for (const [param, value] of Object.entries(effect)) {
          assert.ok(Math.abs(value - expected[place][param]) <= 1e-9, `${name} at ${intensity}: ${param} is ${value}, the reference says ${expected[place][param]}`);
        }
      });
    }
  }
  // The late curve really is late, and the bare profile really is at the default, so the comparison above is not of zeros.
  assert.equal((await pageValues(profiles.late, 0.3))[0].vividness, 0);
  assert.ok((await pageValues(profiles.late, 0.75))[0].vividness > 0.4);
  assert.equal((await pageValues(profiles.bare, 1))[0].vividness, 0);
});

test('curves of effects the page has no module for: a character parameter with one point, one that starts above 0, a strength parameter that starts late', async () => {
  // window.sensorium.values needs no shader, so it works for every effect in web/effects.json. Checked here
  // against EffectUse.values for effects the page cannot draw yet, and for parameters that are not strength parameters.
  const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
  const profiles = {
    doubled: { ...clone(example), name: 'doubled', effects: [use('double-vision', { separation: [[0.4, 0], [1, 0.1]], balance: [[0, 0.35]], angle: [[0.3, -20], [1, 45]] })] },
    traced: { ...clone(example), name: 'traced', effects: [use('tracers', { opacity: [[0, 0], [1, 0.8]], persistence: [[0.3, 0.2], [1, 0.9]] })] },
    edged: { ...clone(example), name: 'edged', effects: [use('dark-edge', { darkness: [[0.2, 0], [0.8, 0.6]], reach: [[0.3, 0.2], [1, 0.9]] })] },
    several: { ...clone(example), name: 'several', effects: [use('tracers', { persistence: [[0, 2]] }), use('colour-enhancement', {}), use('dark-edge', { reach: [[0.5, 0.7]] })] },
  };
  const intensities = [0, 0.1, 0.3, 0.5, 0.75, 1];
  for (const [name, profile] of Object.entries(profiles)) {
    const file = path.join(folder, `${name}.json`);
    fs.writeFileSync(file, JSON.stringify(profile));
    const wanted = JSON.parse(uv(['web/tests/values.py', file, ...intensities.map(String)]));
    for (const intensity of intensities) {
      const got = await pageValues(profile, intensity);
      const expected = wanted[String(intensity)];
      assert.equal(got.length, expected.length, `${name} at ${intensity}: one object for each effect`);
      got.forEach((effect, place) => {
        assert.deepEqual(Object.keys(effect), Object.keys(expected[place]), `${name} at ${intensity}: the parameters, in order`);
        for (const [param, value] of Object.entries(effect)) {
          assert.ok(Math.abs(value - expected[place][param]) <= 1e-9, `${name} at ${intensity}, ${param}: ${value} against the reference's ${expected[place][param]}`);
        }
      });
    }
  }
  // Values the reference gives that a wrong reading would not: below the first point a curve holds its first value,
  // and a character parameter follows its curve like any other.
  assert.equal((await pageValues(profiles.traced, 0))[0].persistence, 0.2);
  assert.equal((await pageValues(profiles.traced, 0.1))[0].persistence, 0.2);
  assert.ok(Math.abs((await pageValues(profiles.traced, 0.65))[0].persistence - 0.55) < 1e-12);
  assert.equal((await pageValues(profiles.doubled, 0.5))[0].balance, 0.35, 'a curve of one point is that value everywhere');
  assert.equal((await pageValues(profiles.doubled, 0))[0].separation, 0, 'a strength parameter that starts late is at its default before that');
  assert.equal((await pageValues(profiles.edged, 0))[0].reach, 0.2);
  assert.equal((await pageValues(profiles.several, 0.1))[2].reach, 0.7);
  assert.equal((await pageValues(profiles.several, 0.1))[1].vividness, 0, 'a parameter the profile leaves out is at its default');
});

const REFUSALS = [
  ['a format that is not 1', (p) => { p.format = 2; }, "format is 2"],
  ['an unknown key', (p) => { p.colour = 'red'; }, "unknown key 'colour'"],
  ['effects that are not a list', (p) => { p.effects = {}; }, 'effects must be a list'],
  ['an unknown effect', (p) => { p.effects[0].effect = 'sparkle'; }, "no effect named 'sparkle'"],
  ['an unknown parameter', (p) => { p.effects[0].params.brightness = [[0, 0]]; }, "no parameter named 'brightness'"],
  ['a curve that is not a list', (p) => { p.effects[0].params.vividness = 'high'; }, 'a curve is a list of [intensity, value] points'],
  ['a curve of something other than pairs of numbers', (p) => { p.effects[0].params.vividness = [[0, 0], [1]]; }, 'is not an [intensity, value] pair of numbers'],
  ['an intensity outside 0 to 1', (p) => { p.effects[0].params.vividness = [[0, 0], [1.5, 1]]; }, 'intensities run from 0 to 1'],
  ['intensities that do not rise', (p) => { p.effects[0].params.vividness = [[0, 0], [0.5, 0.1], [0.5, 0.2]]; }, 'intensities must rise from point to point'],
  ['a value outside the range', (p) => { p.effects[0].params.vividness = [[0, 0], [1, 5]]; }, '5 is outside 0 to 2'],
  ['a strength parameter that does not start at its default', (p) => { p.effects[0].params.vividness = [[0, 0.1], [1, 1]]; }, 'a strength parameter starts at its default (0)'],
  // The effect is made up and listed by the page's served effects.json only (`extra` below), so that this holds
  // however many real effects the page can draw.
  ['an effect the page does not have yet', (p) => { p.effects[0].effect = NOT_IN_THE_PAGE.name; p.effects[0].params = { amount: [[0, 0], [1, 1]] }; }, `the page does not have ${NOT_IN_THE_PAGE.name} yet`],
  ['a missing key', (p) => { delete p.about; }, "missing key 'about'"],
  ['a standing that is not one of the four', (p) => { p.effects[0].standing = 'certain'; }, 'standing must be one of'],
  // WB-40: a come-down by way of black, `comedown`.
  ['a comedown that is not an object with from and dip', (p) => { p.comedown = { from: 0.25 }; }, 'comedown: must be an object with "from" and "dip"'],
  ['a comedown with an unknown key', (p) => { p.comedown = { from: 0.25, dip: 0.1, to: 0 }; }, "comedown: unknown key 'to'"],
  ['a comedown from that is not above 0 and under 1', (p) => { p.comedown = { from: 1, dip: 0.1 }; }, 'comedown.from: must be a number above 0 and under 1'],
  ['a comedown dip that is not above 0 and at most 0.5', (p) => { p.comedown = { from: 0.25, dip: 0.6 }; }, 'comedown.dip: must be a number above 0 and at most 0.5'],
  // WB-47: a come-up that slows over a stretch of the slider, `comeup`.
  ['a comeup that is not an object', (p) => { p.comeup = 0.5; }, 'comeup: must be an object with "from", "to" and "share"'],
  ['a comeup with a key missing', (p) => { p.comeup = { from: 0.5, to: 0.8 }; }, 'comeup: must be an object with "from", "to" and "share"'],
  ['a comeup with an unknown key', (p) => { p.comeup = { from: 0.5, to: 0.8, share: 0.5, by: 1 }; }, "comeup: unknown key 'by'"],
  ['a comeup from that is not above 0', (p) => { p.comeup = { from: 0, to: 0.8, share: 0.5 }; }, 'comeup.from: must be a number above 0 and under "to"'],
  ['a comeup from that is at or above to', (p) => { p.comeup = { from: 0.8, to: 0.5, share: 0.5 }; }, 'comeup.from: must be a number above 0 and under "to"'],
  ['a comeup to that is at or under from', (p) => { p.comeup = { from: 0.8, to: 0.5, share: 0.5 }; }, 'comeup.to: must be a number above "from" and at most 1'],
  ['a comeup to over 1', (p) => { p.comeup = { from: 0.5, to: 1.2, share: 0.5 }; }, 'comeup.to: must be a number above "from" and at most 1'],
  ['a comeup share that is not above 0 and under 1', (p) => { p.comeup = { from: 0.5, to: 0.8, share: 1 }; }, 'comeup.share: must be a number above 0 and under 1'],
  ['a comeup from that is true', (p) => { p.comeup = { from: true, to: 0.8, share: 0.5 }; }, 'comeup.from: must be a number above 0 and under "to"'],
  // FX-51: a view that builds at rest and one swell for picture and sound, `settle`.
  ['a settle that is not an object', (p) => { p.settle = [7]; }, 'settle: must be an object'],
  ['a settle with a key missing', (p) => { p.settle = { build: 7, floor: 0.8, swell: 0.12 }; }, "settle: missing key 'period'"],
  ['a settle with an unknown key', (p) => { p.settle = { build: 7, floor: 0.8, swell: 0.12, period: 5, depth: 1 }; }, "settle: unknown key 'depth'"],
  ['a settle build under 1', (p) => { p.settle = { build: 0.5, floor: 0.8, swell: 0.12, period: 5 }; }, 'settle.build: must be a number from 1 to 60'],
  ['a settle floor under 0.3', (p) => { p.settle = { build: 7, floor: 0.2, swell: 0.12, period: 5 }; }, 'settle.floor: must be a number from 0.3 to 1'],
  ['a settle swell over 0.5', (p) => { p.settle = { build: 7, floor: 0.8, swell: 0.6, period: 5 }; }, 'settle.swell: must be a number from 0 to 0.5'],
  ['a settle period over 30', (p) => { p.settle = { build: 7, floor: 0.8, swell: 0.12, period: 31 }; }, 'settle.period: must be a number from 1 to 30'],
  ['a settle period that is true', (p) => { p.settle = { build: 7, floor: 0.8, swell: 0.12, period: true }; }, 'settle.period: must be a number from 1 to 30'],
];

for (const [what, break_, message] of REFUSALS) {
  test(`refusal through the API: ${what}`, async () => {
    const profile = clone(example);
    break_(profile);
    const where = what.includes('does not have yet') ? extra.page : session.page;
    await assert.rejects(pageRender(where, scene, profile, 0.5), (error) => {
      assert.ok(error.isError, 'the rejection is an Error');
      assert.ok(error.message.includes(message), `the message "${error.message}" says "${message}"`);
      return true;
    });
  });
}

test('the Python loader refuses the same profiles, so the port holds the same line', () => {
  for (const [what, break_] of REFUSALS) {
    if (what.includes('does not have yet')) continue; // the effect is made up for the page alone: Python has no such effect either, and refuses for that
    const profile = clone(example);
    break_(profile);
    const directory = fs.mkdtempSync(path.join(folder, 'refused-'));
    const file = path.join(directory, 'example.json');
    fs.writeFileSync(file, JSON.stringify(profile));
    assert.throws(() => uv(['sensorium', 'check', file]), /failed with status 2/, `Python accepted ${what}`);
  }
});

// Three profiles the Python loader accepted or crashed on when the reviewer tried them (the orchestrator is fixing
// them in sensorium/profile.py). The page refuses them, and this test keeps it so. It is not in the list above
// because that list is also held against the Python loader.
for (const [what, break_, message] of [
  ['"format": true', (p) => { p.format = true; }, 'format is true'],
  ['a name that ends in a newline', (p) => { p.name = 'example\n'; }, 'name must be lower-case words joined by hyphens'],
  ['an effect that is a list', (p) => { p.effects[0].effect = ['colour-enhancement']; }, 'no effect named'],
]) {
  test(`refusal through the API, page only: ${what}`, async () => {
    const profile = clone(example);
    break_(profile);
    await assert.rejects(pageRender(session.page, scene, profile, 0.5), (error) => {
      assert.ok(error.isError && error.message.includes(message), `the message "${error.message}" says "${message}"`);
      return true;
    });
  });
}

test('an intensity outside 0 to 1 is refused', async () => {
  await assert.rejects(pageRender(session.page, scene, example, 1.5), /intensity runs from 0 to 1/);
  await assert.rejects(session.page.evaluate((profile) => window.sensorium.values(profile, -0.1).length, example), /intensity runs from 0 to 1/);
});

test('a refusal lists every problem it finds, as the Python loader does', async () => {
  const profile = clone(example);
  profile.format = 3;
  profile.effects[0].standing = 'certain';
  profile.effects[0].params.vividness = [[0, 0], [1, 9]];
  await assert.rejects(pageRender(session.page, scene, profile, 0.5), (error) => {
    for (const part of ['format is 3', 'standing must be one of', '9 is outside 0 to 2']) assert.ok(error.message.includes(part), `${part} in ${error.message}`);
    return true;
  });
});

test('overrides: a parameter held at one value at every intensity, as the reference gives it', async () => {
  const held = withParams({ vividness: [[0, 0], [0.01, 0.4], [1, 0.4]] }, { name: 'held' });
  const file = path.join(folder, 'held.json');
  fs.writeFileSync(file, JSON.stringify(held));
  const wanted = referenceRender(scene.file, file, 1, folder, 'held');
  for (const intensity of [0, 0.5, 1]) {
    const got = await pageRender(session.page, scene, example, intensity, { 0: { vividness: 0.4 } });
    const { max, mean } = compare(got, wanted);
    assert.ok(max <= 2 && mean < 0.5, `override at intensity ${intensity}: largest ${max}, mean ${mean}`);
  }
  const without = await pageRender(session.page, scene, example, 0);
  samePixels(without, scene, 'with no override, intensity 0 is still the input');
});

test('overrides naming a place, a parameter or a value that does not exist are refused', async () => {
  await assert.rejects(pageRender(session.page, scene, example, 0.5, { 3: { vividness: 0.4 } }), /no effect at place 3/);
  await assert.rejects(pageRender(session.page, scene, example, 0.5, { 0: { gloss: 0.4 } }), /no parameter named 'gloss'/);
  await assert.rejects(pageRender(session.page, scene, example, 0.5, { 0: { vividness: 9 } }), /9 is outside 0 to 2/);
});

test('an effect that every parameter leaves at its default is skipped, and the output is the input', async () => {
  // A strength parameter at exactly its default: nothing is drawn by the card and the pixels come back as they went in.
  const got = await pageRender(session.page, scene, withParams({ vividness: [[0, 0], [1, 0]] }, { name: 'flat' }), 1);
  samePixels(got, scene);
});

test('an effect whose strength parameters are all at their defaults is not run, whatever its shader would do', async () => {
  // A made-up effect that paints the whole picture magenta whenever it is run. At its default it must not be.
  await session.page.evaluate(() => {
    window.sensorium.register(
      { name: 'test-paint', summary: 'Paints the picture magenta. Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'Nothing.', strength: true }] },
      {
        create(gpu) {
          const program = gpu.program('test-paint', 'out vec4 outColour; void main() { outColour = vec4(1.0, 0.0, 1.0, 1.0); }');
          return { apply({ output }) { gpu.pass({ program, target: output }); }, dispose() {} };
        },
      },
    );
  });
  const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
  const make = (...effects) => ({ ...clone(example), name: 'painted', effects });
  const painter = use('test-paint', { amount: [[0, 0], [1, 1]] });
  const colour = use('colour-enhancement', { vividness: [[0, 0], [1, 1.2]] });

  const off = await pageRender(session.page, scene, make(painter, colour), 0);
  samePixels(off, scene, 'every effect at its default: the input comes back');
  const on = await pageRender(session.page, scene, make(painter), 1);
  assert.ok(on.rgb.every((v, i) => v === [255, 0, 255][i % 3]), 'switched on, the made-up effect does paint');
  const painterOffColourOn = await pageRender(session.page, scene, make({ ...painter, params: { amount: [[0, 0], [1, 0]] } }, colour), 1);
  const colourOnly = await pageRender(session.page, scene, make(colour), 1);
  samePixels(painterOffColourOn, colourOnly, 'an effect that is off is skipped while the ones after it run');
});

test('no console errors during the profile tests, the refusals included', () => {
  assert.deepEqual(session.problems, []);
  assert.deepEqual(extra.problems, []);
});
