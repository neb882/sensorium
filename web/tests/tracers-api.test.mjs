// The two additions to the page's own machinery that tracers needed: `window.sensorium.clip` (a clip of frames
// through one session) and the `observe` hook (an effect that is off still sees the frame).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { registerCounter, counterProfile, registerFlashCounter, flashProfile } from './videotools.mjs';
import { makeClips, giveFrames } from './tracertools.mjs';
import { tempFolder } from './support.mjs';

const tracersProfile = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/tracers.json'), 'utf8'));

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('tracers-api');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await giveFrames(session.page, 'disc', makeClips(folder).disc);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;

test('clip hands the effects their index, their time and whether the frame is a redraw', async () => {
  await registerCounter(page());
  const seen = await page().evaluate(({ profile }) => {
    window.__frames = [];
    const made = window.sensorium.clip(profile);
    const image = window.__pictures.disc[0];
    made.frame(image, 1, {}, { seconds: 0 });
    made.frame(image, 1, {}, { seconds: 0.5 });
    made.frame(image, 1, {}, { seconds: 0.5, repeat: true });
    made.frame(image, 1, {}, { seconds: 1.25 });
    made.frame(image, 1, {}, { seconds: 1.25, repeat: true });
    made.dispose();
    return window.__frames.map(({ index, seconds, repeat }) => ({ index, seconds, repeat }));
  }, { profile: counterProfile() });
  assert.deepEqual(seen, [
    { index: 0, seconds: 0, repeat: false },
    { index: 1, seconds: 0.5, repeat: false },
    { index: 1, seconds: 0.5, repeat: true },
    { index: 2, seconds: 1.25, repeat: false },
    { index: 2, seconds: 1.25, repeat: true },
  ]);
});

test('clip returns an ImageData, serves every frame with one session, and the frame has no trail on its first call', async () => {
  const got = await page().evaluate(({ profile }) => {
    window.__creates = 0;
    const made = window.sensorium.clip(profile);
    const image = window.__pictures.disc[3];
    const first = made.frame(image, 1, {}, { seconds: 0 });
    made.frame(window.__pictures.disc[4], 1, {}, { seconds: 1 / 24 });
    made.frame(window.__pictures.disc[5], 1, {}, { seconds: 2 / 24 });
    made.dispose();
    return { isImageData: first instanceof ImageData, size: [first.width, first.height], creates: window.__creates, same: first.data.every((v, i) => v === image.data[i]) };
  }, { profile: counterProfile() });
  assert.deepEqual(got, { isImageData: true, size: [160, 120], creates: 1, same: false /* the counting effect darkens, so the frame is not the input */ });
});

test('clip refuses what render refuses, with the same messages, and a frame of another size', async () => {
  await registerFlashCounter(page());
  const got = await page().evaluate(async ({ flash, tracers }) => {
    const said = async (call) => { try { await call(); return null; } catch (error) { return error.message; } };
    const image = window.__pictures.disc[0];
    const small = new ImageData(8, 8);
    const out = {};
    out.renderFlash = await said(() => window.sensorium.render(image, flash, 1));
    out.clipFlash = await said(() => window.sensorium.clip(flash));
    out.clipFlashAllowed = await said(() => window.sensorium.clip(flash, { allowFlicker: true }).dispose());
    out.renderUnknown = await said(() => window.sensorium.render(image, { ...tracers, format: 2 }, 1));
    out.clipUnknown = await said(() => window.sensorium.clip({ ...tracers, format: 2 }));
    out.renderSeeds = await said(() => window.sensorium.render(image, tracers, 1, {}, { seeds: [1.5] }));
    out.clipSeeds = await said(() => window.sensorium.clip(tracers, { seeds: [1.5] }));
    out.renderSeconds = await said(() => window.sensorium.render(image, tracers, 1, {}, { seconds: -1 }));
    const made = window.sensorium.clip(tracers);
    out.clipSeconds = await said(() => made.frame(image, 1, {}, { seconds: -1 }));
    out.clipNotAPicture = await said(() => made.frame({ width: 2 }, 1, {}, { seconds: 0 }));
    made.frame(image, 1, {}, { seconds: 0 });
    out.clipOtherSize = await said(() => made.frame(small, 1, {}, { seconds: 1 }));
    out.clipIntensity = await said(() => made.frame(image, 1.5, {}, { seconds: 1 }));
    out.clipOverride = await said(() => made.frame(image, 1, { 0: { gloss: 1 } }, { seconds: 1 }));
    made.dispose();
    out.clipDisposed = await said(() => made.frame(image, 1, {}, { seconds: 2 }));
    return out;
  }, { flash: flashProfile(), tracers: tracersProfile });
  assert.match(got.renderFlash, /can flash/);
  assert.equal(got.clipFlash, got.renderFlash, 'the same words for a profile that can flash');
  assert.equal(got.clipFlashAllowed, null, 'allowFlicker lets it through');
  assert.match(got.renderUnknown, /format is 2/);
  assert.equal(got.clipUnknown, got.renderUnknown);
  assert.match(got.renderSeeds, /seeds\[0\]/);
  assert.equal(got.clipSeeds, got.renderSeeds);
  assert.match(got.renderSeconds, /seconds is the frame's time/);
  assert.equal(got.clipSeconds, got.renderSeconds);
  assert.match(got.clipNotAPicture, /must be an ImageData/);
  assert.match(got.clipOtherSize, /this clip's frames are 160 by 120, and this one is 8 by 8/);
  assert.match(got.clipIntensity, /intensity runs from 0 to 1/);
  assert.match(got.clipOverride, /no parameter named 'gloss'/);
  assert.match(got.clipDisposed, /disposed/);
});

// ---- the observe hook ----

/** Two made-up effects: one with `observe` and one without. Each records what it was handed and the first pixel its input holds. */
function registerWatchers(target) {
  return target.evaluate(() => {
    window.__seen = [];
    const COPY = 'uniform sampler2D uImage; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }';
    const DARKEN = 'uniform sampler2D uImage; uniform float uAmount; out vec4 outColour; void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - uAmount), 1.0); }';
    const entry = (name) => ({ name, summary: 'Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'How much.', strength: true }] });
    const firstPixel = (gpu, input, width, height) => {
      const copy = gpu.acquire(width, height, 'rgba8');
      gpu.pass({ program: gpu.program('test-watch/copy', COPY), inputs: { uImage: input }, target: copy });
      const bytes = gpu.readback(copy);
      gpu.release(copy);
      return bytes[0];
    };
    window.sensorium.register(entry('test-darken'), {
      create: (gpu) => ({ apply({ input, output, values }) { gpu.pass({ program: gpu.program('test-watch/darken', DARKEN), inputs: { uImage: input }, uniforms: { uAmount: values.amount }, target: output }); }, dispose() {} }),
    });
    for (const name of ['test-with', 'test-without']) {
      window.sensorium.register(entry(name), {
        create: (gpu) => ({
          apply({ input, output, width, height }) { window.__seen.push({ name, call: 'apply', pixel: firstPixel(gpu, input, width, height) }); gpu.pass({ program: gpu.program('test-watch/copy', COPY), inputs: { uImage: input }, target: output }); },
          ...(name === 'test-with' ? { observe({ input, width, height, info }) { window.__seen.push({ name, call: 'observe', pixel: firstPixel(gpu, input, width, height), index: info.index }); } } : {}),
          dispose() {},
        }),
      });
    }
  });
}

const use = (effect, amount) => ({ effect, standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [0.1, amount], [1, amount]] } });
const watchProfile = (...effects) => ({ format: 1, name: 'watchers', class: 'test', about: 'Made up, for a test.', effects });

/** Runs a profile on the 160 by 120 disc frame 0, whose first pixel is not black, and says what the made-up effects were handed. */
function watch(profile, intensity = 1) {
  return page().evaluate(async ({ profile, intensity }) => {
    window.__seen = [];
    const made = window.sensorium.clip(profile);
    const image = window.__pictures.disc[0];
    const out = made.frame(image, intensity, {}, { seconds: 0 });
    made.dispose();
    return { seen: window.__seen, input: image.data[0], output: out.data[0] };
  }, { profile, intensity });
}

test('an effect with `observe` that is off is handed the frame at its place in the chain, in place of apply; one without is skipped', async () => {
  await registerWatchers(page());
  // Chain: darken on (0.5), then both made-up effects off. `test-with` sees what darken made.
  const got = await watch(watchProfile(use('test-darken', 0.5), use('test-with', 0), use('test-without', 0)));
  assert.deepEqual(got.seen.map((s) => [s.name, s.call]), [['test-with', 'observe']], 'only the effect with observe is handed the frame, and it is not applied');
  assert.ok(got.input > 8, 'the first pixel of the picture is not black');
  assert.ok(Math.abs(got.seen[0].pixel - got.input * 0.5) <= 1, `it saw what the effect before it made (${got.seen[0].pixel}, the input being ${got.input})`);
  assert.equal(got.seen[0].index, 0);
});

test('an effect with `observe` that is on is applied and not observed', async () => {
  const got = await watch(watchProfile(use('test-with', 0.5), use('test-without', 0.5)), 1);
  assert.deepEqual(got.seen.map((s) => [s.name, s.call]), [['test-with', 'apply'], ['test-without', 'apply']]);
});

test('when every effect is off the output is still the input, and the effect with `observe` still sees the frame (the input itself)', async () => {
  const got = await watch(watchProfile(use('test-darken', 0), use('test-with', 0), use('test-without', 0)));
  assert.deepEqual(got.seen.map((s) => [s.name, s.call]), [['test-with', 'observe']]);
  assert.equal(got.seen[0].pixel, got.input, 'it saw the uploaded picture');
  assert.equal(got.output, got.input, 'and the output is the input');
  const alone = await watch(watchProfile(use('test-with', 0)), 0);
  assert.deepEqual(alone.seen.map((s) => [s.name, s.call]), [['test-with', 'observe']], 'at intensity 0 as well');
});

test('no console errors or failed requests during the tests of the clip and the hook', () => {
  assert.deepEqual(session.problems, []);
});
