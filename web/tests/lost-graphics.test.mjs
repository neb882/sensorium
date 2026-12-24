// WB-68: the browser takes the page's graphics away (WEBGL_lose_context) and the page recovers. This file proves: lost and given
// back while a chosen video plays, on a still picture, over a chosen photo, with the eyes held shut (psilocybin's draft) and with
// the DMT draft at 1, the page says so in a line, holds the place in the video, and draws again with the same file, profile,
// version and slider; twice in a row too; never given back, "Start again" shows after three seconds and draws on a new canvas,
// and where the browser refuses one the line and the button stay; lost during a save, the save says it stopped, offers no file,
// and a second save works; lost between two calls of the API, a call says the graphics were taken away, the first after the
// restore gives the pixels it gave before, a clip from before is refused, and with no restore a second call makes a new canvas;
// the flash guard keeps its state and is fed nothing meanwhile; on the rating page, lost while a clip is counted and while one
// plays, the counts in the saved file are those with no loss.
// Broken to prove it: docs/reports/WB-68.md. SENSORIUM_SHOT=FILE writes the picture of the message at phone size.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, uv, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, draws, messageOf } from './uitools.mjs';
import { makeClip, loadClip, canvasPixels } from './videotools.mjs';
import { saveAndWait } from './savetools.mjs';
import * as rating from './ratepagetools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
let site, browser, folder, clip, photo;
before(async () => {
  site = await serve();
  browser = await launch();
  await rating.start();
  folder = tempFolder('lost-graphics');
  clip = await makeClip(browser, { seconds: 4 });
  photo = path.join(folder, 'chart.png');
  uv(['sensorium', 'synth', 'chart', photo]);
});
after(async () => {
  await browser?.close();
  await site?.close();
  await rating.stop();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

function pageTest(name, body, options) {
  test(name, { timeout: 240000 }, async (t) => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, t);
      // Chrome itself warns of a lost context, as a warning; an error would be the page's.
      assert.deepEqual(opened.problems, [], 'no console errors');
    } finally {
      await opened.page.close();
    }
  });
}

/** Takes the graphics of the canvas on show away, and waits until the browser has told the page. */
const lose = (page) => page.evaluate(() => new Promise((resolve) => {
  const canvas = document.getElementById('picture');
  window.__ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
  canvas.addEventListener('webglcontextlost', () => setTimeout(resolve, 0), { once: true });
  window.__ext.loseContext();
}));
const giveBack = (page) => page.evaluate(() => window.__ext.restoreContext());

/** What must be the same after the loss. The file is told by its <video> element, or by the canvas's size for a picture. */
const kept = (page) => page.evaluate(() => {
  const video = window.sensorium.videoElement();
  if (video) video.__mine ??= Math.random();
  return {
    file: video?.__mine ?? null,
    size: [document.getElementById('picture').width, document.getElementById('picture').height],
    profile: document.getElementById('profile-list').value,
    version: document.getElementById('app').dataset.version,
    intensity: document.getElementById('intensity').value,
    rise: document.getElementById('rise').value,
    flashing: document.getElementById('flash-mode').value,
  };
});
const noteShown = (page) => page.locator('#graphics-note').isVisible();
const buttonShown = (page) => page.locator('#graphics-again').isVisible();

/** Waits up to 30 seconds for a draw after `count` draws, prints how long it took, and holds that the picture is not all zero. */
async function drawsAgain(page, t, count, what) {
  const began = performance.now();
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, count, { timeout: 30000 });
  t.diagnostic(`${what}: drawn again after ${((performance.now() - began) / 1000).toFixed(2)} seconds`);
  const { rgba } = await canvasPixels(page);
  let sum = 0;
  for (let i = 0; i < rgba.length; i += 4) sum += rgba[i] + rgba[i + 1] + rgba[i + 2];
  assert.ok(sum > rgba.length / 4, `the picture is not all zero (${sum})`);
  assert.equal(await noteShown(page), false, 'the line goes');
  assert.equal(await messageOf(page), '');
}

/** Lost, said in the line and not drawn meanwhile, given back, drawn, and all kept. */
async function loseAndBack(page, t, what) {
  const was = await kept(page);
  await lose(page);
  assert.equal(await noteShown(page), true, 'the line shows');
  assert.equal(await buttonShown(page), false, 'and no button yet');
  const count = await draws(page);
  await page.waitForTimeout(300);
  assert.equal(await draws(page), count, 'nothing is drawn meanwhile');
  assert.equal(await messageOf(page), '', 'and no other line comes');
  await giveBack(page);
  await drawsAgain(page, t, count, what);
  assert.deepEqual(await kept(page), was);
}

async function pickDraft(page, name, intensity) {
  await page.locator('#profile-list').selectOption(name);
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', intensity);
}
const videoAt = (page) => page.evaluate(() => { const v = window.sensorium.videoElement(); return { time: v.currentTime, paused: v.paused }; });
const guardOf = (page) => page.evaluate(() => { const { guardDrawn, counted, guardClock } = window.sensorium.cameraState(); return { guardDrawn, counted, guardClock }; });

pageTest('while a chosen video plays: it stops where it is, the guard is fed nothing and keeps its count, and it plays on', async (page, t) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, clip);
  await page.locator('#another').click(); // a version other than the first
  if ((await videoAt(page)).paused) await page.locator('#play').click();
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 0.4);
  await lose(page);
  await page.waitForFunction(() => window.sensorium.videoElement().paused);
  const [place, guard] = [await videoAt(page), await guardOf(page)];
  await page.waitForTimeout(500);
  assert.deepEqual(await videoAt(page), place, 'the place is held');
  assert.deepEqual(await guardOf(page), guard, 'no frame of the lost context is counted');
  const was = await kept(page);
  const count = await draws(page);
  await giveBack(page);
  await drawsAgain(page, t, count, 'a video that plays');
  assert.deepEqual(await kept(page), was);
  assert.ok((await guardOf(page)).counted > guard.counted, 'the guard goes on from its count');
  await page.waitForFunction((at) => { const v = window.sensorium.videoElement(); return !v.paused && v.currentTime !== at; }, place.time, { timeout: 30000 });
});

pageTest('on the still picture, twice in a row', async (page, t) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await draws(page); // waits for the draw the profile asked for
  const before = await canvasPixels(page);
  await loseAndBack(page, t, 'a still picture');
  assert.equal((await canvasPixels(page)).hash, before.hash, 'the same picture');
  await loseAndBack(page, t, 'a still picture, the second time');
  assert.equal((await canvasPixels(page)).hash, before.hash, 'and again');
});

pageTest('over a chosen photo, which moves on', async (page, t) => {
  await pickDraft(page, 'psilocybin-draft', 0.5);
  await choosePicture(page, photo);
  await page.waitForFunction(() => window.sensorium.shownSeconds() > 0.2);
  await loseAndBack(page, t, 'a chosen photo');
  const at = await page.evaluate(() => window.sensorium.shownSeconds());
  await page.waitForFunction((s) => window.sensorium.shownSeconds() > s, at, { timeout: 30000 });
});

pageTest('with the eyes held shut, psilocybin\'s draft', async (page, t) => {
  await pickDraft(page, 'psilocybin-draft', 1);
  await page.locator('#closed-eyes').click();
  await page.waitForTimeout(1000);
  await loseAndBack(page, t, 'eyes shut');
  assert.equal(await page.locator('#closed-eyes').getAttribute('aria-pressed'), 'true');
});

pageTest('the DMT draft at 1', async (page, t) => {
  await pickDraft(page, 'dmt-draft', 1);
  await draws(page);
  await loseAndBack(page, t, 'the DMT draft');
});

pageTest('lost and never given back: "Start again" shows after three seconds, stays where the browser refuses, and draws on a new canvas', async (page, t) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  const count = await draws(page); // first: it waits for the draw the profile asked for
  const [was, before] = [await kept(page), await canvasPixels(page)];
  const address = page.url();
  await page.evaluate(() => { window.__same = true; });
  await lose(page);
  await page.waitForTimeout(1500);
  assert.equal(await buttonShown(page), false, 'not yet');
  assert.equal(await page.locator('#picture').isVisible(), false, 'the browser\'s own white box for a lost canvas is not shown');
  await page.locator('#graphics-again').waitFor({ state: 'visible', timeout: 5000 });
  if (process.env.SENSORIUM_SHOT) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: process.env.SENSORIUM_SHOT });
  }
  await page.evaluate(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    window.__allow = () => { HTMLCanvasElement.prototype.getContext = real; };
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : real.call(this, kind, ...rest); };
  });
  await page.locator('#graphics-again').click();
  assert.deepEqual([await noteShown(page), await buttonShown(page), await draws(page)], [true, true, count], 'refused: both stay');
  await page.evaluate(() => { window.__allow(); window.__old = document.getElementById('picture'); });
  await page.locator('#graphics-again').click();
  await drawsAgain(page, t, count, 'a new canvas');
  assert.equal(await page.evaluate(() => window.__old !== document.getElementById('picture') && !window.__old.isConnected && document.querySelectorAll('#picture').length === 1), true);
  assert.deepEqual(await kept(page), was);
  assert.equal((await canvasPixels(page)).hash, before.hash);
  assert.deepEqual([page.url(), await page.evaluate(() => window.__same)], [address, true], 'the page was not reloaded');
  await loseAndBack(page, t, 'the new canvas, lost in its turn');
});

pageTest('lost during a save: it says it stopped, offers no file, and a second save works', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, clip);
  await page.evaluate(() => {
    const status = document.getElementById('save-video-status');
    const watch = new MutationObserver(() => {
      if (!/frame [3-9]/.test(status.textContent)) return;
      watch.disconnect();
      const ext = document.getElementById('picture').getContext('webgl2').getExtension('WEBGL_lose_context');
      ext.loseContext();
      setTimeout(() => ext.restoreContext(), 1000);
    });
    watch.observe(status, { childList: true, characterData: true, subtree: true });
  });
  const first = await saveAndWait(page);
  assert.equal(first.state, 'stopped', first.words);
  assert.match(first.words, /took the graphics back\. No file was made/);
  assert.equal(await page.locator('#save-video-link').isVisible(), false);
  assert.equal(await page.locator('#save-video-link').getAttribute('href'), null);
  await page.locator('#graphics-note').waitFor({ state: 'hidden', timeout: 30000 });
  const second = await saveAndWait(page);
  assert.equal(second.state, 'done', second.words);
  assert.equal(await page.locator('#save-video-link').isVisible(), true);
});

pageTest('lost between two calls of the API', async (page) => {
  const got = await page.evaluate(async (profile) => {
    const { render, clip } = window.sensorium;
    const image = new ImageData(64, 48);
    for (let i = 0; i < image.data.length; i++) image.data[i] = i % 4 === 3 ? 255 : (i * 37) % 251;
    const call = () => render(image, profile, 1).then((out) => out.data.join(), (error) => `${error.name}: ${error.message}`);
    const frame = (made) => { try { return made.frame(image, 1).data.join(); } catch (error) { return error.name; } };
    const ext = () => document.getElementById('picture').getContext('webgl2').getExtension('WEBGL_lose_context');
    const turn = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
    const out = { first: await call() };
    const old = clip(profile);
    out.oldFirst = frame(old);
    let taken = ext();
    taken.loseContext();
    out.oldLost = frame(old);
    await turn(100);
    taken.restoreContext();
    await turn(500);
    out.afterRestore = await call();
    out.oldAfter = frame(old);
    out.newAfter = frame(clip(profile));
    ext().loseContext();
    out.lost = await call();
    out.next = await call(); // no restore has come: it makes a new canvas itself
    return out;
  }, example);
  assert.ok(got.first.length > 1000, got.first);
  assert.equal(got.afterRestore === got.first, true, 'the first call after the restore gives the pixels from before');
  assert.equal(got.oldLost, 'GraphicsLost');
  assert.equal(got.oldAfter, 'GraphicsLost', 'a clip begun before the loss has to begin again');
  assert.equal(got.newAfter === got.oldFirst, true);
  assert.match(got.lost, /graphics were taken away/);
  assert.doesNotMatch(got.lost, /null/);
  assert.equal(got.next === got.first, true, 'the next call works with no restore');
});

test('the rating page: lost while a clip is counted and while one plays, the counts are those with no loss', { timeout: 400000 }, async () => {
  const { context, page, set, look } = await rating.openFlashing();
  try {
    // Lost at a read in the middle of the first clip's count and given back; then lost in the first play and never given back.
    await page.evaluate(() => {
      window.__losses = [];
      const read = WebGL2RenderingContext.prototype.readPixels;
      let playing = 0;
      let reads = 0;
      WebGL2RenderingContext.prototype.readPixels = function (...args) {
        reads += 1;
        if (!document.getElementById('trial').hidden) playing += 1;
        const count = reads === 60;
        if (count || playing === 10) {
          playing += 1;
          window.__losses.push(count ? 'count' : 'play');
          const ext = this.getExtension('WEBGL_lose_context');
          ext.loseContext();
          if (count) setTimeout(() => ext.restoreContext(), 300);
        }
        return read.apply(this, args);
      };
    });
    await rating.beginSitting(page, look, 'as-made', rating.FLASH_TOTAL);
    await rating.waitForAnswers(page);
    await rating.answerAll(page, look);
    await rating.comment(page);
    const { data } = await rating.saveFile(page);
    assert.deepEqual(await page.evaluate(() => window.__losses), ['count', 'play'], 'both losses happened');
    const [entry] = data.sets;
    assert.deepEqual(entry.refused, []);
    assert.equal(entry.trials.length, 4);
    for (const trial of entry.trials) {
      assert.deepEqual(trial.counted, [trial.left, trial.right].map((side) => set.made.python[trial.scene][side].output));
    }
    assert.ok(entry.trials.some((trial) => Math.max(...trial.counted) >= 3), 'and the flashing side was counted as flashing');
  } finally {
    await context.close();
  }
});
