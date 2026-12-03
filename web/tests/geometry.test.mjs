// Geometry (FX-36), a page prototype: its own flash test, beside the checks every prototype gets (prototype.test.mjs).
// The page's flash count cannot see stripes finer than its blocks (CLAUDE.md, "No render reaches a person"), so the order
// adds a count at every pixel: over 5 seconds of the test video at intensity 1, with every speed at the top of its range,
// no pixel's light may cross its own mean more than 6 times in any second (24 frames). The light is a pixel's linear
// luminance; a crossing is counted when the light goes from under its 5-second mean times 0.95 to over its mean times
// 1.05, or back (and at least 0.002 either side), so that a swing is counted when its contrast ((high - low) / (high +
// low)) is 0.05 or more, half the 0.1 of the rule (docs/PLAN.md), and a wobble of the scene's own light at its mean is not. It is run for each family, two blends, and
// the honeycomb travelling outward with the turn the other way. The page's flash counter is fed the same frames.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { speeds, MAX_SWINGS, HELD_SWINGS } from '../effects/geometry.js';

const FPS = 24;
const SECONDS = 5;
const MOST = 6;
const BAND = 0.05;
const FLOOR = 0.002;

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

/** Draws the test video for SECONDS through geometry with every speed at its top and `params`, and returns the share of
 *  pixels whose light crosses its mean more than MOST times in a second, the most crossings any pixel makes in a second,
 *  and the page's flash counter's worst block. */
function crossings(page, params) {
  return page.evaluate(async ({ params, fps, seconds, most, band, floor }) => {
    const { FlashCounter } = await import('./lib/flash.js');
    const api = window.sensorium;
    const entry = api.effects.find((e) => e.name === 'geometry');
    const tops = { amount: 1, takeover: 1, glow: 2, folds: 16 };
    for (const p of entry.params) if (['inward', 'turn', 'hue'].includes(p.name)) tops[p.name] = p.high;
    const values = { ...tops, ...params };
    const curves = {};
    for (const [name, value] of Object.entries(values)) {
      const p = entry.params.find((q) => q.name === name);
      curves[name] = p.strength ? [[0, p.default], [1, value]] : [[0, value]];
    }
    const profile = { format: 1, name: 'geometry-crossings', class: 'test', about: 'Made by a test.', effects: [{ effect: 'geometry', standing: 'guessed', source: 'For a test.', params: curves }] };
    const linear = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const c = i / 255; linear[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
    const frames = fps * seconds;
    const clip = api.clip(profile, { allowFlicker: true, blocks: true, seeds: [7] });
    const counter = new FlashCounter();
    let light = null;
    let n = 0;
    let worst;
    try {
      for (let i = 0; i < frames; i++) {
        const drawn = clip.frame(await api.testFrame(i), 1, {}, { seconds: i / fps });
        worst = counter.push(drawn.blocks, i / fps).worst;
        n = drawn.width * drawn.height;
        light ??= new Float32Array(n * frames);
        const d = drawn.data;
        for (let k = 0; k < n; k++) light[i * n + k] = 0.2126 * linear[d[4 * k]] + 0.7152 * linear[d[4 * k + 1]] + 0.0722 * linear[d[4 * k + 2]];
      }
    } finally {
      clip.dispose();
    }
    let over = 0;
    let highest = 0;
    const times = new Int32Array(frames);
    for (let k = 0; k < n; k++) {
      let mean = 0;
      for (let i = 0; i < frames; i++) mean += light[i * n + k];
      mean /= frames;
      let side = 0;
      let count = 0;
      for (let i = 0; i < frames; i++) {
        const v = light[i * n + k];
        const reach = Math.max(floor, band * mean);
        const now = v > mean + reach ? 1 : v < mean - reach ? -1 : 0;
        if (now !== 0 && now !== side) {
          if (side !== 0) times[count++] = i;
          side = now;
        }
      }
      // The most crossings in any 24 frames in a row.
      let most1 = 0;
      for (let a = 0, b = 0; b < count; b++) {
        while (times[b] - times[a] >= fps) a++;
        most1 = Math.max(most1, b - a + 1);
      }
      highest = Math.max(highest, most1);
      if (most1 > most) over++;
    }
    return { share: over / n, highest, worstBlock: worst.output.worstBlock, flashing: worst.output.over };
  }, { params, fps: FPS, seconds: SECONDS, most: MOST, band: BAND, floor: FLOOR });
}

test('the speeds are slowed together so that no point swings more than 1.5 times a second, whatever is asked', () => {
  assert.ok(HELD_SWINGS <= MAX_SWINGS);
  const at = (values) => speeds({ form: 1, folds: 16, inward: 0, turn: 0, hue: 0, ...values });
  assert.equal(at({ inward: 0.5 }).inward, 0.5, 'a slow travel is left as it is');
  assert.equal(at({ inward: 4 }).inward, 1.5, 'the tunnel has one ring a cell: at most 1.5 cells a second');
  assert.equal(at({ form: 0, inward: -4 }).inward, -0.75, 'the honeycomb has two lines a cell: at most 0.75 cells a second, either way');
  const both = at({ form: 3, inward: 4, turn: 90 });
  assert.ok(Math.abs(both.swings - HELD_SWINGS) < 1e-12, `travel and turn together swing ${both.swings} times a second`);
  assert.ok(Math.abs(both.inward / both.turn - 4 / ((90 / 360) * 16)) < 1e-12, 'both are slowed by one factor');
  assert.equal(at({ form: 2.5, inward: 0.5 }).inward, 0.5, 'a blend of the spiral and the cobweb counts both: 2 lines a cell');
  assert.equal(at({ form: 2.5, inward: 2 }).inward, 0.75);
  assert.equal(at({ hue: 1 }).hue, 1);
});

for (const [label, params] of [
  ['the honeycomb', { form: 0 }],
  ['the tunnel', { form: 1 }],
  ['the spiral', { form: 2 }],
  ['the cobweb', { form: 3 }],
  ['a blend of the honeycomb and the tunnel', { form: 0.5 }],
  ['a blend of the spiral and the cobweb', { form: 2.5 }],
  ['the honeycomb going out and turning back, at the smallest scale', { form: 0, inward: -4, turn: -90, hue: -1, scale: 0.5 }],
]) {
  test(`geometry, ${label}, every speed at its top: no pixel's light crosses its mean more than ${MOST} times in a second, and no block flashes`, async () => {
    const got = await crossings(session.page, params);
    console.log(`# ${label}: ${got.highest} crossings a second at the worst pixel; share over ${got.share}; worst block ${got.worstBlock} flashes a second`);
    assert.equal(got.share, 0, `${got.share} of the pixels cross their mean more than ${MOST} times in a second (the worst ${got.highest})`);
    assert.ok(got.worstBlock < 3, `the worst block flashes ${got.worstBlock} times in a second`);
    assert.equal(got.flashing, false);
  });
}

test('no console errors or failed requests while geometry was drawn', () => {
  assert.deepEqual(session.problems, []);
});
