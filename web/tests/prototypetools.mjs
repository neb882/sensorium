// The tests of a prototype in the page (HK-02): what a prototype must hold before the owner is shown it. For each name
// (a module of web/effects/ that exports `prototype = true`, or a module given by its address):
//   - it has an entry in the page's catalogue, marked `prototype`;
//   - at intensity 0 the picture comes back as it went in;
//   - two renders of the same frame, by two clips of one profile, are the same pixels;
//   - at intensity 1 it changes the picture, and the page's flash counter, fed the first 48 frames of the test video (2 seconds, HK-03) drawn
//     through it at 24 frames a second, finds no block at 3 flashes a second (the page's rule, FL-05).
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
export function measurePrototype(page, name, modulePath) {
  return page.evaluate(async ({ name, modulePath, fps }) => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const { FlashCounter } = await import('./lib/flash.js');
    const modules = modulePath ? [(await import(modulePath)).default] : (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) }).public;
    const entry = api.effects.find((e) => e.name === name);
    if (!entry) return { error: `the catalogue has no effect named ${name}` };
    const curves = {};
    for (const p of entry.params) if (p.strength) curves[p.name] = [[0, p.default], [1, p.high]];
    const profile = { format: 1, name: 'prototype-check', class: 'test', about: 'Made by the prototype tests.', effects: [{ effect: name, standing: 'guessed', source: 'For a test.', params: curves }] };
    const first = await api.testFrame(60);
    const same = (a, b) => a.width === b.width && a.height === b.height && a.data.every((v, i) => v === b.data[i]);
    const diff = (a, b) => { let max = 0; a.data.forEach((v, i) => { max = Math.max(max, Math.abs(v - b.data[i])); }); return max; };
    const drawOnce = (intensity, seconds = 2.5) => {
      const clip = api.clip(profile, { allowFlicker: true, seeds: [7] });
      try { return clip.frame(first, intensity, {}, { seconds }); } finally { clip.dispose(); }
    };
    const atZero = drawOnce(0);
    const one = drawOnce(1);
    const again = drawOnce(1);
    const counter = new FlashCounter();
    const clip = api.clip(profile, { allowFlicker: true, blocks: true, seeds: [7] });
    let worst;
    try {
      for (let i = 0; i < 48; i++) {
        const drawn = clip.frame(await api.testFrame(i), 1, {}, { seconds: i / fps });
        worst = counter.push(drawn.blocks, i / fps).worst;
      }
    } finally {
      clip.dispose();
    }
    return {
      entry: { prototype: entry.prototype, flicker: entry.flicker, params: entry.params.length },
      unchangedAtZero: diff(atZero, first),
      repeatable: same(one, again),
      changedAtOne: diff(one, first),
      worstBlock: worst.output.worstBlock,
      over: worst.output.over,
    };
  }, { name, modulePath, fps: FPS });
}

/** The tests, for a list of `{ name, modulePath }`. */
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
  for (const { name, modulePath } of list) {
    test(`prototype ${name}: unchanged at 0, the same twice, under the flash limit at 1`, async () => {
      const got = await measurePrototype(session.page, name, modulePath);
      assert.equal(got.error, undefined, got.error);
      assert.equal(got.entry.prototype, true, 'the catalogue marks it a prototype');
      assert.equal(got.unchangedAtZero, 0, 'at intensity 0 the picture is the input');
      assert.ok(got.repeatable, 'two renders of the same frame differ');
      assert.ok(got.changedAtOne > 2, 'at intensity 1 it changes the picture');
      console.log(`# ${name} on the test video at 1: worst block ${got.worstBlock} flashes a second`);
      assert.ok(got.worstBlock < 3, `the worst block flashes ${got.worstBlock} times in a second`);
      assert.equal(got.over, false);
    });
  }
  test('no console errors or failed requests while the prototypes were drawn', () => {
    assert.deepEqual(session.problems, []);
  });
}
