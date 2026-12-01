// A Session built directly (as the video path builds one) guards the frame's time and the seeds itself, since it
// does not go through window.sensorium.render. A time that is no time must not reach an effect: brightness
// alteration would work out a gain of NaN, and the card's clamp of NaN gives pixels that depend on the card.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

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

const BRIGHTNESS = { name: 'brightness-alteration', values: { stops: -1.5, swell: 0.5, period: 4 } };
const NOISE = { name: 'visual-noise', values: { amount: 0.2, size: 0.004, rate: 24, colour: 0 } };

/** Builds a Session in the page for one effect, draws one flat grey picture through it, and returns the pixels or the refusal. */
async function frameThrough(effectCase, { info, seeds, useInfo = true, useSeeds = true }) {
  return session.page.evaluate(async ({ effectCase, info, seeds, useInfo, useSeeds }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const modules = (await import('./effects/index.js')).default;
    const catalogue = await (await fetch('./effects.json')).json();
    const gpu = createGpu(document.createElement('canvas'));
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const effect = catalogue.find((e) => e.name === effectCase.name);
    const data = new Uint8ClampedArray(8 * 8 * 4).fill(128);
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    const made = useSeeds ? new Session(renderer, 8, 8, [effect], seeds) : new Session(renderer, 8, 8, [effect]);
    try {
      const out = useInfo ? made.frame({ width: 8, height: 8, data }, [effectCase.values], info) : made.frame({ width: 8, height: 8, data }, [effectCase.values]);
      return { pixels: Array.from(out.data) };
    } catch (error) {
      return { error: error.message };
    } finally {
      made.dispose();
    }
  }, { effectCase, info, seeds, useInfo, useSeeds });
}

test('an info with no seconds means 0 seconds, and no index means 0', async () => {
  const wanted = await frameThrough(BRIGHTNESS, { info: { index: 0, seconds: 0 } });
  assert.equal(wanted.error, undefined);
  assert.notEqual(wanted.pixels[0], 128, 'the effect changed the picture');
  for (const [what, options] of [['no info at all', { useInfo: false }], ['undefined', { info: undefined }], ['null', { info: null }], ['{}', { info: {} }], ['an index only', { info: { index: 3 } }]]) {
    const got = await frameThrough(BRIGHTNESS, options);
    assert.deepEqual(got, wanted, `${what} gives the frame at 0 seconds`);
  }
  // The same for the grain: a missing time is step 0, not a quiet step of some other number.
  const grain = await frameThrough(NOISE, { info: { index: 0, seconds: 0 }, seeds: [5] });
  assert.deepEqual(await frameThrough(NOISE, { info: {}, seeds: [5] }), grain);
});

for (const [what, seconds] of [['not a number', Number.NaN], ['infinite', Infinity], ['negative', -0.5], ['a string', '1'], ['null', null]]) {
  test(`a Session refuses seconds that are ${what}, saying so`, async () => {
    for (const effectCase of [BRIGHTNESS, NOISE]) {
      const got = await frameThrough(effectCase, { info: { index: 0, seconds } });
      assert.match(got.error ?? '', /seconds is the frame's time, a number from 0 up/, `${effectCase.name}: ${JSON.stringify(got).slice(0, 80)}`);
    }
  });
}

test('seeds of null mean no seeds given, as undefined does', async () => {
  const none = await frameThrough(NOISE, { info: { seconds: 0 }, useSeeds: false });
  assert.equal(none.error, undefined);
  assert.deepEqual(await frameThrough(NOISE, { info: { seconds: 0 }, seeds: undefined }), none);
  assert.deepEqual(await frameThrough(NOISE, { info: { seconds: 0 }, seeds: null }), none);
  assert.deepEqual(await frameThrough(NOISE, { info: { seconds: 0 }, seeds: [null] }), none);
  const given = await frameThrough(NOISE, { info: { seconds: 0 }, seeds: [7] });
  assert.notDeepEqual(given, none, 'a seed that is given is used');
});

test('the effect gets an index of 0 and 0 seconds when the info has none, and keeps what it has', async () => {
  const seen = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const gpu = createGpu(document.createElement('canvas'));
    const infos = [];
    const COPY = 'uniform sampler2D uImage; out vec4 o; void main() { o = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }';
    const probe = {
      name: 'probe',
      create: () => ({
        apply: ({ input, output, info }) => {
          infos.push(info);
          gpu.pass({ program: gpu.program('probe', COPY), inputs: { uImage: input }, target: output });
        },
      }),
    };
    const renderer = createRenderer(gpu, () => probe);
    const effect = { name: 'probe', params: [{ name: 'x', low: 0, high: 1, default: 0, strength: true }] };
    const made = new Session(renderer, 2, 2, [effect]);
    const picture = { width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) };
    for (const info of [undefined, null, {}, { seconds: 2.5 }, { index: 4, seconds: 1 }]) made.frame(picture, [{ x: 1 }], info);
    made.dispose();
    return infos.map(({ index, seconds }) => [index, seconds]);
  });
  assert.deepEqual(seen, [[0, 0], [0, 0], [0, 0], [0, 2.5], [4, 1]]);
});

test('no console errors or failed requests while a Session was built directly', () => {
  assert.deepEqual(session.problems, []);
});
