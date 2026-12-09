// Not a test (its name does not end in .test.mjs, so `npm test` does not run it): FX-75's step 6, the time to draw. For
// `drifting` alone and for `symmetrical-texture-repetition` alone (the profiles of stick.test.mjs), the turning run of
// followtools.mjs (`turnedAt`, 960 by 540, turned 0.5 degree a frame) is drawn through two Sessions in one page, one with
// today's module (web/tests/*-before.mjs) and one with the new, taking turns frame by frame (which goes first alternates).
// Each Session has its own follow. Frame 0 is left out; the median of the next 39 frames' milliseconds of `Session.frame`
// (the call, with its read back) is printed for each, with their ratio, and the median of `timing.draw` (the draw alone,
// without the follow's read and the count).
//   node web/tests/measure_turn_zoom.mjs
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';

const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
await installForest(page);
const result = await page.evaluate(async () => {
  const { createGpu } = await import('./lib/gpu.js');
  const { createRenderer, Session } = await import('./lib/render.js');
  const { parseProfile, profileValues } = await import('./lib/profile.js');
  const modules = (await import('./effects/index.js')).default;
  const before = {
    drifting: (await import('./tests/drifting-before.mjs')).default,
    'symmetrical-texture-repetition': (await import('./tests/symmetry-before.mjs')).default,
  };
  const effects = await (await fetch('effects.json')).json();
  const { turnedAt, W, H } = window.forestWindows;
  const nowMap = new Map(modules.map((m) => [m.name, m]));
  const beforeMap = new Map(modules.map((m) => [m.name, before[m.name] ?? m]));
  const gpu = createGpu(document.createElement('canvas'));
  const renderers = { now: createRenderer(gpu, (n) => nowMap.get(n)), before: createRenderer(gpu, (n) => beforeMap.get(n)) };
  const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a measurement.', params });
  const profiles = {
    drifting: use('drifting', { amount: [[0, 0], [1, 0.04]], smear: [[0, 0], [1, 0.01]], speed: [[0, 0]], reach: [[0, 1]] }),
    symmetry: use('symmetrical-texture-repetition', { solidity: [[0, 0], [1, 1]], share: [[0, 0.8]], texture: [[0, 0]], outward: [[0, 0]] }),
  };
  const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
  const out = {};
  for (const [name, entry] of Object.entries(profiles)) {
    const profile = parseProfile({ format: 1, name, class: 'test', about: 'For a measurement.', effects: [entry] }, effects);
    const sessions = Object.fromEntries(Object.keys(renderers).map((k) => [k, new Session(renderers[k], W, H, profile.effects.map((u) => u.effect), [], null, 0)]));
    const times = { now: [], before: [] };
    const draws = { now: [], before: [] };
    for (let k = 0; k < 40; k++) {
      const image = turnedAt({ turn: (0.5 * k * Math.PI) / 180 });
      const values = profileValues(profile, 1, {}, k / 24);
      const order = k % 2 ? ['now', 'before'] : ['before', 'now'];
      for (const which of order) {
        const timing = {};
        const began = performance.now();
        sessions[which].frame(image, values, { index: k, seconds: k / 24 }, { show: false, timing });
        const took = performance.now() - began;
        if (k > 0) { times[which].push(took); draws[which].push(timing.draw); }
      }
    }
    Object.values(sessions).forEach((s) => s.dispose());
    out[name] = { before: median(times.before), now: median(times.now), drawBefore: median(draws.before), drawNow: median(draws.now), frames: times.now.length };
  }
  return out;
});
for (const [name, r] of Object.entries(result)) {
  console.log(`${name}: Session.frame median of ${r.frames} frames, today ${r.before.toFixed(2)} ms, new ${r.now.toFixed(2)} ms, ratio ${(r.now / r.before).toFixed(3)}; the draw alone ${r.drawBefore.toFixed(2)} and ${r.drawNow.toFixed(2)} ms, ratio ${(r.drawNow / r.drawBefore).toFixed(3)}`);
}
await browser.close();
await site.close();
