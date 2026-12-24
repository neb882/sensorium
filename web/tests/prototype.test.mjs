// The page's prototypes (HK-02): web/prototypes.json is the list of the page's own modules that export `prototype = true`,
// every one of them is held by prototypetools.mjs, and the machinery is proved on a made-up prototype
// (prototype-fixture.js) that is in neither list.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { prototypeTests } from './prototypetools.mjs';
import { prototypeEntries } from '../lib/prototypes.js';
import fixture from './prototype-fixture.js';
import modules from '../effects/index.js';

const listed = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/prototypes.json'), 'utf8'));

test('web/prototypes.json is the page\'s modules that are prototypes, and each has its own file', () => {
  const flagged = modules.filter((m) => m.prototype === true).map((m) => m.name).sort();
  assert.deepEqual(flagged, [...listed].sort());
  for (const name of listed) assert.ok(fs.existsSync(path.join(ROOT, 'web/effects', `${name}.js`)), `${name}.js`);
});

test('a prototype\'s module brings its own entry, and is refused when the entry is not whole or the effect is built', () => {
  const effects = [{ name: 'contrast', params: [] }];
  const [entry] = prototypeEntries([fixture], effects);
  assert.equal(entry.name, 'test-prototype');
  assert.equal(entry.prototype, true);
  assert.deepEqual(entry.params[1], { does: 'How blue the dark is.', strength: false, steady: false, name: 'tint', low: 0, high: 1, default: 0.5 });
  assert.deepEqual(prototypeEntries([{ name: 'contrast', create() {} }], effects), [], 'a module without the flag has no entry of its own');
  assert.throws(() => prototypeEntries([{ ...fixture, params: undefined }], effects), /must list its params/);
  assert.throws(() => prototypeEntries([{ ...fixture, create: undefined }], effects), /create/);
  assert.throws(() => prototypeEntries([{ ...fixture, name: 'contrast' }], effects), /ported/);
});

// object-alteration changes nothing unless the profile's blinks shut the view (FX-62): with no blinks it is the input.
const NEEDS_BLINKS = new Set(['object-alteration']);

// insects stand on calm surfaces alone (FX-95), and the moss has none.
const SCENES = { insects: 'room' };

prototypeTests([...listed.map((name) => ({ name, modulePath: null, needsBlinks: NEEDS_BLINKS.has(name), scene: SCENES[name] })), { name: 'test-prototype', modulePath: './tests/prototype-fixture.js' }]);

// The tests above prove the checks pass for a good prototype; these prove the page holds one to its own entry and the
// counter can fail it.
let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('a profile that names a prototype is checked against the ranges its module gives', async () => {
  const result = await session.page.evaluate(async () => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./tests/prototype-fixture.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: [module], gpu: createGpu(document.createElement('canvas')) });
    const profile = (amount) => ({ format: 1, name: 'made-up', class: 'test', about: 'x', effects: [{ effect: 'test-prototype', standing: 'guessed', source: 'x', params: { amount } }] });
    let refused = '';
    try { api.parse(profile([[0, 0], [1, 5]])); } catch (error) { refused = error.message; }
    let startsWrong = '';
    try { api.parse(profile([[0, 0.3], [1, 1]])); } catch (error) { startsWrong = error.message; }
    const accepted = api.parse(profile([[0, 0], [1, 1]])).effects.length;
    return { refused, startsWrong, accepted, added: api.catalogue.length - effects.length, pagesOwn: window.sensorium.effects.some((e) => e.name === 'test-prototype') };
  });
  assert.match(result.refused, /outside 0 to 1/, 'the page holds a prototype\'s parameters to the range its module gives');
  assert.match(result.startsWrong, /strength parameter starts at its default/);
  assert.equal(result.accepted, 1);
  assert.equal(result.added, 1, 'one entry is added to the list of built effects');
  assert.equal(result.pagesOwn, false, 'and only the api made from the module has it');
});

test('a prototype that flashes is caught by the counter: a stand-in dark on every second frame has its worst block over the limit', async () => {
  const worst = await session.page.evaluate(async () => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const { FlashCounter } = await import('./lib/flash.js');
    const base = (await import('./tests/prototype-fixture.js')).default;
    // The stand-in darkens by `amount` on every second frame: 12 flashes a second at 24 frames a second.
    const module = {
      ...base,
      name: 'test-prototype-flasher',
      flicker: true,
      create(gpu) {
        const inner = base.create(gpu);
        return { apply(args) { inner.apply({ ...args, values: { ...args.values, amount: args.info.index % 2 ? args.values.amount : 0 } }); }, dispose() {} };
      },
    };
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: [module], gpu: createGpu(document.createElement('canvas')) }).public;
    const profile = { format: 1, name: 'flasher', class: 'test', about: 'x', effects: [{ effect: 'test-prototype-flasher', standing: 'guessed', source: 'x', params: { amount: [[0, 0], [1, 1]] } }] };
    const clip = api.clip(profile, { allowFlicker: true, blocks: true });
    const counter = new FlashCounter();
    let latest;
    try {
      for (let i = 0; i < 240; i++) latest = counter.push(clip.frame(await api.testFrame(i), 1, {}, { seconds: i / 24 }).blocks, i / 24).worst;
    } finally {
      clip.dispose();
    }
    return latest.output.worstBlock;
  });
  assert.ok(worst >= 3, `the counter finds ${worst} flashes a second in a stand-in that flashes 12 times a second`);
});

test('no console errors or failed requests while the made-up prototypes were drawn', () => {
  assert.deepEqual(session.problems, []);
});
