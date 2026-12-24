// The tests of a prototype in the page (HK-02): what a prototype must hold before the owner is shown it. For each name
// (a module of web/effects/ that exports `prototype = true`, or a module given by its address):
//   - it has an entry in the page's catalogue, marked `prototype`;
//   - at intensity 0 the picture comes back as it went in;
//   - two renders of the same frame, by two clips of one profile, are the same pixels;
//   - at intensity 1 it changes the picture, or, for an entry with `needsBlinks: true` (an effect that changes nothing
//     unless the profile's blinks shut the view, FX-62), at intensity 1 with no blinks it is the input. (Its flash was counted on the test video until HK-03; that test went when the
//     owner lifted the flash cap.)
// The profile is made from the prototype's own list of parameters: each strength parameter climbs from its default to its
// top, the others stay at their defaults. The checks run in the page, in an api of its own made from the modules given,
// so they go through the same `createApi` that the page does. A prototype whose Python effect is built is held by the
// ported effect's tests (`ported.test.mjs`, `effecttools.mjs`), not by these.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

const FPS = 24;

/** Runs the checks in `page` for the prototype `name`. `modulePath` is the module's address from the page's folder
 *  (a fixture), or null for the page's own list of modules. Returns the figures. */
export function measurePrototype(page, name, modulePath, scene) {
  return page.evaluate(async ({ name, modulePath, fps, scene }) => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const modules = modulePath ? [(await import(modulePath)).default] : (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) }).public;
    const entry = api.effects.find((e) => e.name === name);
    if (!entry) return { error: `the catalogue has no effect named ${name}` };
    const curves = {};
    for (const p of entry.params) if (p.strength) curves[p.name] = [[0, p.default], [1, p.high]];
    const profile = { format: 1, name: 'prototype-check', class: 'test', about: 'Made by the prototype tests.', effects: [{ effect: name, standing: 'guessed', source: 'For a test.', params: curves }] };
    const first = await api.testFrame(60, scene);
    const same = (a, b) => a.width === b.width && a.height === b.height && a.data.every((v, i) => v === b.data[i]);
    const diff = (a, b) => { let max = 0; a.data.forEach((v, i) => { max = Math.max(max, Math.abs(v - b.data[i])); }); return max; };
    const drawOnce = (intensity, seconds = 2.5) => {
      const clip = api.clip(profile, { allowFlicker: true, seeds: [7] });
      try { return clip.frame(first, intensity, {}, { seconds }); } finally { clip.dispose(); }
    };
    const atZero = drawOnce(0);
    const one = drawOnce(1);
    const again = drawOnce(1);
    return {
      entry: { prototype: entry.prototype, flicker: entry.flicker, params: entry.params.length },
      unchangedAtZero: diff(atZero, first),
      repeatable: same(one, again),
      changedAtOne: diff(one, first),
    };
  }, { name, modulePath, fps: FPS, scene });
}

/** The tests, for a list of `{ name, modulePath, needsBlinks, scene }`, `scene` being the test video's (moss where it is not given). */
export function prototypeTests(list) {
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
  for (const { name, modulePath, needsBlinks = false, scene } of list) {
    test(`prototype ${name}: unchanged at 0, the same twice, ${needsBlinks ? 'unchanged at 1 with no blinks' : 'changed at 1'}`, async () => {
      const got = await measurePrototype(session.page, name, modulePath, scene);
      assert.equal(got.error, undefined, got.error);
      assert.equal(got.entry.prototype, true, 'the catalogue marks it a prototype');
      assert.equal(got.unchangedAtZero, 0, 'at intensity 0 the picture is the input');
      assert.ok(got.repeatable, 'two renders of the same frame differ');
      if (needsBlinks) assert.equal(got.changedAtOne, 0, 'at intensity 1 with no blinks the picture is the input');
      else assert.ok(got.changedAtOne > 2, 'at intensity 1 it changes the picture');
    });
  }
  test('no console errors or failed requests while the prototypes were drawn', () => {
    assert.deepEqual(session.problems, []);
  });
}
