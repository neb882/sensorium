// Profiles: the values a curve gives, the refusals, and the overrides, through window.sensorium.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, compare, pageRender, ready } from './pagetools.mjs';

const INTENSITIES = [0, 0.1, 0.5, 0.75, 1];
const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const withParams = (params, extra = {}) => ({ ...clone(example), ...extra, effects: [{ ...clone(example.effects[0]), params }] });

let site, browser, session, folder, scene;
before(async () => {
  folder = tempFolder('profile');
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
});

const pageValues = (profile, intensity) => session.page.evaluate(({ profile, intensity }) => window.sensorium.values(profile, intensity), { profile, intensity });

test('the page reads its effects from web/effects.json and defines none itself', async () => {
  const listed = await session.page.evaluate(() => window.sensorium.effects);
  assert.deepEqual(listed, JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8')));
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
  ['an effect the page does not have yet', (p) => { p.effects[0].effect = 'tracers'; p.effects[0].params = { opacity: [[0, 0], [1, 1]] }; }, 'the page does not have tracers yet'],
  ['a missing key', (p) => { delete p.about; }, "missing key 'about'"],
  ['a standing that is not one of the four', (p) => { p.effects[0].standing = 'certain'; }, 'standing must be one of'],
];

for (const [what, break_, message] of REFUSALS) {
  test(`refusal through the API: ${what}`, async () => {
    const profile = clone(example);
    break_(profile);
    await assert.rejects(pageRender(session.page, scene, profile, 0.5), (error) => {
      assert.ok(error.isError, 'the rejection is an Error');
      assert.ok(error.message.includes(message), `the message "${error.message}" says "${message}"`);
      return true;
    });
  });
}

test('the Python loader refuses the same profiles, so the port holds the same line', () => {
  for (const [what, break_] of REFUSALS) {
    if (what.includes('does not have yet')) continue; // Python has tracers; only the page lacks it
    const profile = clone(example);
    break_(profile);
    const directory = fs.mkdtempSync(path.join(folder, 'refused-'));
    const file = path.join(directory, 'example.json');
    fs.writeFileSync(file, JSON.stringify(profile));
    assert.throws(() => uv(['sensorium', 'check', file]), /failed with status 2/, `Python accepted ${what}`);
  }
});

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
  assert.deepEqual(without.rgb, scene.rgb, 'with no override, intensity 0 is still the input');
});

test('overrides naming a place, a parameter or a value that does not exist are refused', async () => {
  await assert.rejects(pageRender(session.page, scene, example, 0.5, { 3: { vividness: 0.4 } }), /no effect at place 3/);
  await assert.rejects(pageRender(session.page, scene, example, 0.5, { 0: { gloss: 0.4 } }), /no parameter named 'gloss'/);
  await assert.rejects(pageRender(session.page, scene, example, 0.5, { 0: { vividness: 9 } }), /9 is outside 0 to 2/);
});

test('an effect that every parameter leaves at its default is skipped, and the output is the input', async () => {
  // A strength parameter at exactly its default: nothing is drawn by the card and the pixels come back as they went in.
  const got = await pageRender(session.page, scene, withParams({ vividness: [[0, 0], [1, 0]] }, { name: 'flat' }), 1);
  assert.deepEqual(got.rgb, scene.rgb);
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
  assert.deepEqual(off.rgb, scene.rgb, 'every effect at its default: the input comes back');
  const on = await pageRender(session.page, scene, make(painter), 1);
  assert.ok(on.rgb.every((v, i) => v === [255, 0, 255][i % 3]), 'switched on, the made-up effect does paint');
  const painterOffColourOn = await pageRender(session.page, scene, make({ ...painter, params: { amount: [[0, 0], [1, 0]] } }, colour), 1);
  const colourOnly = await pageRender(session.page, scene, make(colour), 1);
  assert.deepEqual(painterOffColourOn.rgb, colourOnly.rgb, 'an effect that is off is skipped while the ones after it run');
});

test('no console errors during the profile tests, the refusals included', () => {
  assert.deepEqual(session.problems, []);
});
