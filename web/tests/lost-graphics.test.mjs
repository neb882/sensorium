// WB-68: the browser takes the page's graphics away (WEBGL_lose_context) and the page recovers. This file proves: lost and given
// back while a chosen video plays, on a still picture, over a chosen photo, with the eyes held shut (psilocybin's draft) and with
// the DMT draft at 1, the page says so in a line, holds the place in the video, and draws again with the same file, profile,
// version and slider; twice in a row too; never given back, "Start again" shows after three seconds and draws on a new canvas,
// and where the browser refuses one the line and the button stay; lost during a save, the save says it stopped, offers no file,
// and a second save works; lost between two calls of the API, a call says the graphics were taken away, the first after the
// restore gives the pixels it gave before, a clip from before is refused, and with no restore a second call makes a new canvas;
// the flash guard keeps its state and is fed nothing meanwhile; on the rating page, lost while a clip is counted and while one
// plays, the counts in the saved file are those with no loss.
// Round 2: lost while the page starts, the line and the button come; a photo's save that is lost and soon given back leaves a line
// that says so; the play button does what it says while the graphics are lost; a context that comes back without what the page
// needs is replaced; a camera's warm-up that was cut short starts again, and to the guard the time without graphics is a move
// (`jump()`); a save that waits in a hidden tab stops at the loss; a call the graphics were lost under is made good by the next;
// the keyboard's focus stays on the picture's buttons; and a rater whose browser gives no graphics can save the answers so far.
// Round 3: that rater sees why on the closing screen and keeps every answer, in a sitting of several sets and under "Play again"; a
// photo's save lost as the largest texture is asked for does not blame the photo; the focus goes to the flash notice while it is
// open; a loss while a program's uniforms are read is a GraphicsLost.
// Broken to prove it: docs/reports/WB-68.md. SENSORIUM_SHOT=FILE writes the picture of the message at phone size.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ready } from './pagetools.mjs';
import { serve, launch, openPage, tempFolder, uv, useOwn, ROOT, BROWSER_FLAGS } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, draws, messageOf } from './uitools.mjs';
import { makeClip, loadClip, canvasPixels } from './videotools.mjs';
import { saveAndWait } from './savetools.mjs';
import { createHash } from 'node:crypto';
import { playedOnly } from './decodetools.mjs';
import { registerSquare } from './guardtools.mjs';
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
const focused = (page) => page.evaluate(() => document.activeElement.id);
const playWords = (page) => page.locator('#play').getAttribute('aria-label');
const press = (page, id) => page.evaluate((name) => document.getElementById(name).click(), id);
const noteShown = (page) => page.locator('#graphics-note').isVisible();
const buttonShown = (page) => page.locator('#graphics-again').isVisible();

/** Waits up to 100 seconds until the picture has been drawn more times than `before`: after a loss every shader of a substance is made anew, which has
 *  taken a busy machine more than the 20 seconds that uitools.mjs gives a draw. */
const drawnAfter = (page, before) => page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: 100000 });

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

/** The page's clock stands still from 20 seconds on: a slow machine's page was past a moment one or two seconds ahead before it could be stopped there. */
const standStill = async (page) => page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 20000));

/** The page's photograph of a room, chosen as a visitor chooses a photo, with the deliriant draft at 1, played until everybody on is wholly there, and paused (FX-93). */
async function somebodyPaused(page) {
  page.setDefaultTimeout(60000); // the heaviest draft: a click can wait for its first frames
  await page.evaluate(async () => { const people = await import('./lib/people.js'); await people.ready(); people.letGo(); });
  await choosePicture(page, path.join(ROOT, 'web/scenes/room.jpg'));
  await page.waitForFunction(() => document.getElementById('play').offsetParent !== null);
  // One size, chosen by hand: Auto would draw the paused photo again, larger (WB-70).
  // Before the draft is on: its first frames at Auto's size held a slow machine's page past the 15 seconds a step has.
  await page.locator('#draw-size').evaluate((select) => { select.value = '640'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await page.evaluate(() => { if (document.getElementById('play').getAttribute('aria-label') === 'Play') document.getElementById('play').click(); });
  // Watched as each frame is drawn, since a person is on for some seconds alone.
  await page.evaluate(async () => {
    const { seen } = await import('./effects/apparitions.js');
    await new Promise((done) => {
      const canvas = document.getElementById('picture');
      new MutationObserver((_, watch) => {
        if (!seen.people.length || !seen.people.every((p) => p.sheet && p.share === 1) || document.getElementById('play').getAttribute('aria-label') !== 'Pause') return;
        watch.disconnect();
        document.getElementById('play').click();
        done();
      }).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
    });
  });
  await page.waitForTimeout(800);
}
/** Five times 16 seconds of a faked clock: its timers run as they would. */
const wait80 = async (page) => { for (let i = 0; i < 5; i++) await page.clock.fastForward(16000); };
/** Until no sheet is on its way: one asked for while the draft was on may come seconds later on a slow machine, and `bytesKept` does not count it before. */
const nothingComing = (page) => page.evaluate(async () => { await (await import('./lib/people.js')).want([]); });

/** Another substance for longer than the sheets are kept: none is there then, none is on its way and none has been asked for since. */
async function letAllGo(page) {
  const n = await draws(page);
  await page.locator('#profile-list').selectOption('lsd-draft');
  await setSlider(page, '#intensity', 1);
  await drawnAfter(page, n);
  await nothingComing(page);
  const state = () => page.evaluate(async () => { const people = await import('./lib/people.js'); return { bytes: people.bytesKept(), asked: people.asked.length }; });
  const { asked } = await state();
  for (let i = 0; i < 2; i++) await wait80(page);
  assert.deepEqual(await state(), { bytes: 0, asked }, 'they were let go of');
}

pageTest('a paused photo keeps its people however long it is left, for the next draw and for "Save picture", and a profile with nobody lets them go (FX-93)', async (page) => {
  await page.clock.install();
  await somebodyPaused(page);
  const sheets = await page.evaluate(async () => (await import('./effects/apparitions.js')).seen.people.map((p) => p.sheet));
  assert.ok(sheets.length >= 1 && sheets.every(Boolean), `${sheets}`);
  const saved = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('save').click())]);
    return createHash('sha256').update(fs.readFileSync(await file.path())).digest('hex');
  };
  // Moved to where it is, the slider asks for a draw of the same frame.
  const again = async () => { const n = await draws(page); await setSlider(page, '#intensity', 1); await drawnAfter(page, n); return (await canvasPixels(page)).hash; };
  const before = { drawn: await again(), saved: await saved() };
  await wait80(page);
  await wait80(page);
  assert.equal(await again(), before.drawn, 'the next draw');
  await wait80(page);
  assert.equal(await saved(), before.saved, 'the saved picture');
  await chooseProfile(page, example, 'example.json');
  while ((await canvasPixels(page)).hash === before.drawn) await page.waitForTimeout(100); // until it is the one on show
  await nothingComing(page);
  await wait80(page);
  assert.deepEqual(await page.evaluate(async () => { const people = await import('./lib/people.js'); return [people.heldBy(), Object.keys(people.SHEETS).filter(people.has)]; }), [0, []], 'a profile with nobody in it');
}, { flashing: 'made' });

// WB-70 draws the paused photo off the screen and shows the picture it got, which was taken for a frame with nobody in it.
pageTest('the same under Auto, which draws a paused photo once more, larger: whoever is on is in a picture saved minutes later (FX-93, WB-70)', async (page) => {
  await page.clock.install();
  await page.evaluate(async () => {
    const { StillClip } = await import('./lib/still-clip.js');
    const { watch } = StillClip.prototype;
    StillClip.prototype.watch = function (callback) { window.__still = this; return watch.call(this, callback); };
  });
  await somebodyPaused(page);
  const wide = () => page.locator('#picture').evaluate((canvas) => canvas.width);
  // Auto, as it is once it has made the picture smaller; then a draw at that size, and half a second later the larger one.
  await page.locator('#draw-size').evaluate((select) => { select.value = 'auto'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.evaluate(() => window.__still.limit(320));
  const count = await draws(page);
  await setSlider(page, '#intensity', 1);
  await drawnAfter(page, count);
  await page.waitForFunction(() => document.getElementById('picture').width > 320, null, { timeout: 30000 });
  assert.equal(await draws(page), count + 1, 'shown larger with no draw of the play\'s own');
  const saved = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('save').click())]);
    return createHash('sha256').update(fs.readFileSync(await file.path())).digest('hex');
  };
  const [before, size] = [await saved(), await wide()];
  await wait80(page);
  await wait80(page);
  assert.equal(await wide(), size);
  assert.equal(await saved(), before);
  assert.ok(await page.evaluate(async () => (await import('./effects/apparitions.js')).seen.people.every((p) => p.sheet)), 'nobody is the drawn stand-in');
}, { flashing: 'made' });

/** The same photo played on and paused again in the middle of a blink with somebody in it. */
async function pausedInBlink(page) {
  await somebodyPaused(page);
  await page.evaluate(async () => { await (await import('./lib/people.js')).ready(); });
  await page.evaluate(async () => {
    const { seen } = await import('./effects/internal-hallucination.js');
    await new Promise((done) => {
      let last = `${seen.spell} ${seen.shutFor}`;
      new MutationObserver((_, watch) => {
        const now = `${seen.spell} ${seen.shutFor}`;
        if (now === last) return; // the lids are open: nothing was drawn behind them
        last = now;
        if (!seen.person?.sheet || seen.change !== 1) return;
        watch.disconnect();
        document.getElementById('play').click();
        done();
      }).observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-draws'] });
      document.getElementById('play').click();
    });
    (await import('./lib/people.js')).letGo();
  });
  await page.waitForTimeout(800);
}

pageTest('a photo paused in the middle of a blink with somebody in it has them still when it is drawn again minutes later (FX-93)', async (page) => {
  await page.clock.install();
  await pausedInBlink(page);
  const again = async () => {
    const n = await draws(page);
    await setSlider(page, '#intensity', 1);
    await drawnAfter(page, n);
    return [(await canvasPixels(page)).hash, await page.evaluate(async () => (await import('./effects/internal-hallucination.js')).seen.person?.sheet)];
  };
  const before = await again();
  assert.ok(before[1], 'somebody is in the blink');
  await wait80(page);
  await wait80(page);
  assert.deepEqual(await again(), before);
}, { flashing: 'made' });

pageTest('on a paused photo a sheet that comes draws the picture again only where the picture lacks somebody for want of it (FX-93)', async (page) => {
  await page.clock.install();
  await somebodyPaused(page);
  for (let i = 0; i < 2; i++) await wait80(page); // all but those on show are let go of
  const n = await draws(page);
  const came = await page.evaluate(async () => {
    const people = await import('./lib/people.js');
    const others = Object.keys(people.SHEETS).filter((name) => !people.has(name)).slice(0, 4);
    await people.want(others);
    return others.filter(people.has).length;
  });
  assert.equal(came, 4);
  await page.waitForTimeout(500);
  assert.equal(await draws(page), n);
}, { flashing: 'made' });

/** Notes, of every frame drawn, who was on, eyes open and shut: `window.met` is a list of [who, whether by a sheet, how much of them is there]. */
const noteWho = (page) => page.evaluate(async () => {
  const [{ seen: open }, { seen: closed }] = await Promise.all([import('./effects/apparitions.js'), import('./effects/internal-hallucination.js')]);
  window.met = [];
  open.people = []; closed.person = null; // those of an earlier draw, and of a blink before it
  let last = '';
  new MutationObserver(() => {
    for (const p of open.people) window.met.push([p.key, Boolean(p.sheet), p.share]);
    const now = `${closed.spell} ${closed.shutFor}`;
    if (now !== last && closed.person) window.met.push([`shut ${closed.person.from}`, Boolean(closed.person.sheet), closed.person.here]);
    last = now;
  }).observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-draws'] });
});

for (const [name, size, shut] of [['at a size chosen by hand', '640', false], ['under Auto', 'auto', false], ['with the eyes held shut', '640', true]]) pageTest(`another substance for longer than the sheets are kept and back, on a paused photo, ${name}: nobody is on without their sheet, and once it has come the picture on show has who the saved one has (FX-93)`, async (page) => {
  await page.clock.install();
  await somebodyPaused(page);
  await letAllGo(page);
  let go;
  const held = new Promise((done) => { go = done; });
  await page.route('**/scenes/people/**', async (route) => { await held; await route.continue(); });
  if (size === 'auto') await page.locator('#draw-size').evaluate((select) => { select.value = 'auto'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  await noteWho(page);
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await setSlider(page, '#intensity', 1);
  if (shut) await page.locator('#closed-eyes').click();
  await drawnAfter(page, await draws(page) - 1);
  await page.waitForTimeout(1500);
  assert.deepEqual(await page.evaluate(() => window.met.filter(([, , share]) => share > 0)), [], 'nobody before their sheet');
  go();
  const who = () => page.evaluate(async (closed) => {
    const { seen } = await import(closed ? './effects/internal-hallucination.js' : './effects/apparitions.js');
    return closed ? seen.person && [[String(seen.person.from), seen.person.sheet, seen.person.here]] : seen.people.map((p) => [p.key, p.sheet, p.share]);
  }, shut);
  // Nothing is touched: the sheet's coming draws the picture once more.
  const whole = () => window.met.some(([, , share]) => share > 0.8);
  if (shut) {
    // The eyes' own seconds by steps of a frame each: by the wall clock a slow machine's people had gone before their sheets were there.
    await standStill(page);
    for (let i = 0; i < 200 && !(await page.evaluate(whole)); i++) await page.clock.fastForward(250);
    const met = await page.evaluate(() => [...new Set(window.met.map(([key, sheet, share]) => `${key}${sheet ? '' : ', the dark kind'}, ${share.toFixed(1)} there`))]);
    assert.ok(await page.evaluate(whole), `nobody wholly there in 200 frames of a quarter of a second; met: ${met.join('; ') || 'nobody'}`);
  } else await page.waitForFunction(whole, null, { timeout: 100000 });
  if (!shut) {
    await page.waitForTimeout(1500); // under Auto the sharper picture has come by then
    const on = [await who(), (await canvasPixels(page)).hash];
    const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('save').click())]);
    await file.path();
    assert.deepEqual(await who(), on[0], 'the saved picture has the same people');
    const n = await draws(page);
    await setSlider(page, '#intensity', 1);
    await drawnAfter(page, n);
    assert.deepEqual(await who(), on[0], 'and so has the next draw');
    await page.waitForTimeout(1500);
    assert.equal((await canvasPixels(page)).hash, on[1], 'nothing changes places when a slider is touched');
  }
  assert.ok((await page.evaluate(() => window.met)).every(([, sheet]) => sheet), 'the dark kind is on no frame');
}, { flashing: 'made' });

test('on a paused photo whose sheets fail for minutes they are asked for again by themselves, and then there with nothing touched (FX-93)', { timeout: 240000 }, async () => {
  const { page } = await openAndWait(browser, site, openPage, { flashing: 'made' }); // the failed requests are the test's own
  await page.clock.install();
  await somebodyPaused(page);
  await letAllGo(page);
  let fails = true;
  await page.route('**/scenes/people/**', (route) => (fails ? route.abort() : route.continue()));
  await noteWho(page);
  await page.locator('#profile-list').selectOption('deliriants-draft');
  await setSlider(page, '#intensity', 1);
  await page.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) await wait80(page); // the line is down for longer than a minute, and for the first of those asks too
  fails = false;
  assert.deepEqual(await page.evaluate(() => window.met), [], 'nobody');
  await wait80(page);
  await page.waitForFunction(() => window.met.length > 0, null, { timeout: 30000 });
  assert.ok((await page.evaluate(() => window.met)).every(([, sheet, share]) => sheet && share > 0));
  await page.close();
});

/** Lost and given back at once, with no timer of the page's, since the clock may stand still. */
async function loseAndGiveBack(page) {
  await page.evaluate(() => new Promise((resolve) => {
    const canvas = document.getElementById('picture');
    const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const next = (go) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = go; port2.postMessage(0); };
    canvas.addEventListener('webglcontextrestored', () => next(resolve), { once: true });
    canvas.addEventListener('webglcontextlost', () => next(() => ext.restoreContext()), { once: true });
    ext.loseContext();
  }));
}

pageTest('eyes shut in the middle of a blink go on with what the blink showed, through a loss of the graphics and another size (FX-93)', async (page) => {
  await page.clock.install();
  await pausedInBlink(page);
  await page.evaluate(async () => { await (await import('./lib/people.js')).ready(); });
  const behind = () => page.evaluate(async () => { const { seen } = await import('./effects/internal-hallucination.js'); return { spell: seen.spell, shutFor: seen.shutFor, stretch: seen.stretch, sheet: seen.person?.sheet, whole: seen.change === 1 }; });
  const { spell } = await behind();
  assert.ok(spell < 1000000, 'a blink of the photo\'s own');
  await page.locator('#closed-eyes').click();
  await standStill(page);
  // On past the blink's own length, until somebody of a later stretch is there.
  const there = async () => { const now = await behind(); return now.stretch > 0 && now.whole && now.sheet; };
  for (let i = 0; i < 200 && !(await there()); i++) await page.clock.fastForward(500);
  const drawn = () => page.locator('#picture').getAttribute('data-draws');
  for (const from = await drawn(); await drawn() === from;) await page.clock.runFor(1);
  const before = { ...await behind(), hash: (await canvasPixels(page)).hash };
  assert.ok(before.spell === spell && before.sheet, JSON.stringify(before));
  await loseAndGiveBack(page);
  assert.deepEqual({ ...await behind(), hash: (await canvasPixels(page)).hash }, before);
  await page.locator('#draw-size').evaluate((select) => { select.value = '0'; select.dispatchEvent(new Event('change', { bubbles: true })); });
  for (const from = await drawn(); await drawn() === from;) await page.clock.runFor(1);
  const after = await behind();
  assert.ok(after.spell === spell && after.shutFor >= before.shutFor && after.shutFor < before.shutFor + 1, JSON.stringify(after));
}, { flashing: 'made' });

pageTest('another substance chosen while the graphics are lost does not go on with the first one\'s blink (FX-93)', async (page) => {
  await page.clock.install();
  await pausedInBlink(page);
  await page.locator('#closed-eyes').click();
  // What the page's own session holds behind the eyelids, at each frame.
  await page.evaluate(async () => {
    const { Session } = await import('./lib/render.js');
    const { frame } = Session.prototype;
    Session.prototype.frame = function (...args) { const out = frame.apply(this, args); if (args[3]?.damp !== undefined) window.behind = { effects: this.effects.length, look: structuredClone(this.look) }; return out; };
  });
  const drawnBy = async (go) => { const n = await draws(page); await go(); await drawnAfter(page, n); return page.evaluate(() => window.behind); };
  const first = await drawnBy(() => setSlider(page, '#intensity', 0.99));
  assert.ok(first.look?.last.spell < 1000000, `a blink of the photo's own: ${JSON.stringify(first)}`);
  await page.evaluate(() => new Promise((resolve) => {
    const canvas = document.getElementById('picture');
    window.graphics = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    const next = (go) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = go; port2.postMessage(0); };
    canvas.addEventListener('webglcontextlost', () => next(resolve), { once: true });
    window.graphics.loseContext();
  }));
  await page.locator('#profile-list').selectOption('psilocybin-draft');
  await page.waitForTimeout(500);
  const second = await drawnBy(() => page.evaluate(() => window.graphics.restoreContext()));
  assert.notEqual(second.effects, first.effects, 'the other substance is on');
  assert.ok(second.look?.last.spell !== first.look.last.spell, JSON.stringify({ first: first.look, second: second.look }));
}, { flashing: 'made' });

for (const shut of [false, true]) pageTest(`a paused photo with somebody on, eyes ${shut ? 'held shut' : 'open'}: the first frame after the loss has them as before (FX-93)`, async (page) => {
  await page.clock.install();
  await somebodyPaused(page);
  const seen = () => page.evaluate(async (closed) => {
    const { seen: now } = await import(closed ? './effects/internal-hallucination.js' : './effects/apparitions.js');
    return closed ? now.person?.sheet : now.people.map((p) => p.sheet).join();
  }, shut);
  if (shut) {
    // Every sheet held until somebody is on: one whose sheet is late, as on a slow machine, comes later than their time.
    await page.evaluate(async () => { await (await import('./lib/people.js')).ready(); });
    await page.locator('#closed-eyes').click();
    // The eyes' own seconds stand still, so that two frames can be held against each other, and go on by steps until somebody is there from their sheet, in a photograph, which is a texture that goes with the loss too.
    await standStill(page);
    const there = () => page.evaluate(async () => { const { seen: now } = await import('./effects/internal-hallucination.js'); return Boolean(now.person?.sheet) && now.place !== 'own' && now.change === 1; });
    // One frame a step (`runFor` draws every one, which took a slow machine the test's four minutes).
    for (let i = 0; i < 200 && !(await there()); i++) await page.clock.fastForward(500);
    // And stop at the very moment a frame is drawn, a millisecond at a time.
    const drawn = () => page.locator('#picture').getAttribute('data-draws');
    for (const from = await drawn(); await drawn() === from;) await page.clock.runFor(1);
    await page.evaluate(async () => { (await import('./lib/people.js')).letGo(); });
  } else {
    // What an effect keeps from frame to frame goes with the loss, so the frame before it is the first of a session as well: another size, and back.
    for (const size of ['0', '640']) {
      const n = await draws(page);
      await page.locator('#draw-size').evaluate((select, to) => { select.value = to; select.dispatchEvent(new Event('change', { bubbles: true })); }, size);
      await drawnAfter(page, n);
    }
  }
  const before = { hash: (await canvasPixels(page)).hash, sheet: await seen() };
  assert.ok(before.sheet, 'somebody is on, from their sheet');
  const count = Number(await page.locator('#picture').getAttribute('data-draws'));
  await loseAndGiveBack(page);
  assert.ok(Number(await page.locator('#picture').getAttribute('data-draws')) > count, 'it is drawn as the graphics come back');
  assert.deepEqual({ hash: (await canvasPixels(page)).hash, sheet: await seen() }, before);
  assert.equal(await page.evaluate(() => document.getElementById('picture').getContext('webgl2').getError()), 0);
}, { flashing: 'made' });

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
  assert.equal(await focused(page), 'compare', 'the focus goes to a button of the picture: a still picture has no Play');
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
  assert.equal(await page.locator('#save-video-status').isVisible(), true);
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
    // Lost under a call, a render's and then a frame's: the call says so, and the next one works.
    const { readPixels } = WebGL2RenderingContext.prototype;
    const loseAtRead = () => {
      WebGL2RenderingContext.prototype.readPixels = function (...args) {
        WebGL2RenderingContext.prototype.readPixels = readPixels;
        this.getExtension('WEBGL_lose_context').loseContext();
        return readPixels.apply(this, args);
      };
    };
    loseAtRead();
    out.under = await call();
    out.afterUnder = await call();
    const running = clip(profile);
    frame(running);
    loseAtRead();
    out.frameUnder = frame(running);
    out.afterFrame = frame(clip(profile));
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
  assert.match(got.under, /graphics were taken away/);
  assert.equal(got.afterUnder === got.first, true, 'the next call after one the graphics were lost under');
  assert.equal(got.frameUnder, 'GraphicsLost');
  assert.equal(got.afterFrame === got.oldFirst, true, 'and the next clip after a frame they were lost under');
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
      // The first two new canvases asked for are refused: the page waits and asks again.
      const get = HTMLCanvasElement.prototype.getContext;
      window.__refused = 0;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        if (kind === 'webgl2' && window.__refused < 2) { window.__refused += 1; return null; }
        return get.call(this, kind, ...rest);
      };
    });
    await rating.beginSitting(page, look, 'as-made', rating.FLASH_TOTAL);
    await rating.waitForAnswers(page);
    await rating.answerAll(page, look);
    await rating.comment(page);
    const { data } = await rating.saveFile(page);
    assert.deepEqual(await page.evaluate(() => window.__losses), ['count', 'play'], 'both losses happened');
    assert.equal(await page.evaluate(() => window.__refused), 2, 'and two canvases were refused');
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

/**
 * From now on every read loses the graphics and every new canvas is refused, until `window.__give()`. The waits of the page for
 * them take 50 milliseconds, or, `held`, are kept in `window.__waits` until the test lets them end.
 */
const takeForGood = (page, held = false) => page.evaluate((hold) => {
  let gone = true;
  window.__give = () => { gone = false; };
  window.__waits = [];
  const later = window.setTimeout.bind(window);
  window.setTimeout = (call, ms, ...rest) => {
    if (ms !== 3000) return later(call, ms, ...rest);
    if (!hold) return later(call, 50);
    window.__waits.push(call);
    return 0;
  };
  const read = WebGL2RenderingContext.prototype.readPixels;
  WebGL2RenderingContext.prototype.readPixels = function (...args) { if (gone) this.getExtension('WEBGL_lose_context')?.loseContext(); return read.apply(this, args); };
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return gone && kind === 'webgl2' ? null : get.call(this, kind, ...rest); };
}, held);

/** The closing screen of a sitting the graphics ended: it says why, where the rater can see it. Gives the saved file's sets. */
async function endedEarly(page) {
  await page.locator('#done').waitFor({ state: 'visible', timeout: 30000 });
  assert.equal(await page.locator('#ended-early').isVisible(), true, 'the rater sees why');
  assert.match(await page.locator('#ended-early').innerText(), /gives no others.*answers so far can be saved/);
  assert.equal(await page.locator('#trial').isVisible(), false);
  assert.equal(await page.locator('#counting').isVisible(), false);
  return (await rating.saveFile(page)).data.sets;
}

test('the rating page: a later substance whose count loses the graphics for good leaves the answers before it, and the rest not reached', { timeout: 400000 }, async () => {
  const set = await rating.agreeing();
  const flashing = { name: 'flashing-1', bytes: set.bytes, files: { 'squarewave.json': set.profileBytes } };
  const { context, page, look } = await rating.openRating({ sets: [flashing, rating.SECOND, rating.KETAMINE] });
  try {
    await page.evaluate(() => { window.sensorium = { register: window.rating.register }; });
    await registerSquare(page);
    await rating.beginSitting(page, look, 'as-made', rating.FLASH_TOTAL);
    await rating.answerAll(page, look);
    await rating.comment(page, 'kept');
    await takeForGood(page);
    await page.locator('#between-start').click();
    const sets = await endedEarly(page);
    assert.deepEqual(sets.map((one) => one.basis), ['rather-not-say', 'not-reached', 'not-reached']);
    assert.deepEqual([sets[0].trials.length, sets[0].comment], [4, 'kept']);
  } finally {
    await context.close();
  }
});

test('the rating page: an answered pair whose "Play again" loses the graphics for good is in the file', { timeout: 400000 }, async () => {
  const { context, page, look } = await rating.openFlashing();
  try {
    await rating.beginSitting(page, look, 'as-made', rating.FLASH_TOTAL);
    await rating.waitForAnswers(page);
    await page.locator('#answer-left').click();
    await takeForGood(page);
    await page.locator('#play-again').click();
    const [entry] = await endedEarly(page);
    assert.deepEqual(entry.trials.map((one) => one.answer), ['left']);
  } finally {
    await context.close();
  }
});

test('the rating page: a "Play again" that gives up after the rater went on does not end or stop the next pair', { timeout: 400000 }, async () => {
  const { context, page, look } = await rating.openFlashing();
  try {
    await rating.beginSitting(page, look, 'as-made', rating.FLASH_TOTAL);
    await rating.waitForAnswers(page);
    await page.locator('#answer-left').click();
    await takeForGood(page, true);
    await page.locator('#play-again').click();
    const waits = (n) => page.waitForFunction((count) => window.__waits.length === count, n);
    const endWaits = () => page.evaluate(() => { for (const end of window.__waits.splice(0)) end(); });
    for (let n = 1; n <= 8; n++) { await waits(1); await endWaits(); }
    await waits(1); // the ninth: the tenth try is the last
    await page.locator('#next').click();
    await waits(2); // and the next pair's first
    await endWaits();
    await waits(1); // the old play has given up, and the next pair waits on
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#done').isVisible(), false, 'the sitting goes on');
    await page.evaluate(() => window.__give());
    await endWaits();
    await rating.answerAll(page, look);
    await rating.comment(page);
    const { data } = await rating.saveFile(page);
    assert.equal(data.sets[0].trials.length, 4);
    assert.equal(await page.locator('#ended-early').isVisible(), false);
  } finally {
    await context.close();
  }
});

test('the rating page: with no graphics to be had after an answer, the sitting ends and the answer can be saved', { timeout: 400000 }, async () => {
  const { context, page, look } = await rating.openFlashing();
  try {
    await rating.beginSitting(page, look, 'as-made', rating.FLASH_TOTAL);
    await rating.waitForAnswers(page);
    await takeForGood(page);
    await page.locator('#answer-none').click();
    await page.locator('#next').click();
    const [entry] = await endedEarly(page);
    assert.deepEqual([entry.basis, entry.trials.map((one) => one.answer)], ['rather-not-say', ['none']]);
  } finally {
    await context.close();
  }
});

test('lost while the page starts, before its lists are read: the line and the button come, and "Start again" draws', { timeout: 120000 }, async (t) => {
  const { page, problems } = await openPage(browser, site, {
    init: () => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        const gl = get.call(this, kind, ...rest);
        if (kind === 'webgl2') { HTMLCanvasElement.prototype.getContext = get; setTimeout(() => gl.getExtension('WEBGL_lose_context').loseContext(), 50); }
        return gl;
      };
      const read = window.fetch.bind(window);
      window.fetch = async (address, ...rest) => { if (address === 'effects.json') await new Promise((resolve) => { setTimeout(resolve, 700); }); return read(address, ...rest); };
    },
  });
  try {
    await page.locator('#graphics-note').waitFor({ state: 'visible' });
    await page.locator('#graphics-again').click();
    await drawsAgain(page, t, 0, 'a loss at the start');
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

pageTest('a photo\'s "Save picture", lost and given back after 300 ms: a line says it was not saved and stays, and a second save works', async (page) => {
  await pickDraft(page, 'psilocybin-draft', 0.5);
  await choosePicture(page, photo);
  await page.waitForFunction(() => window.sensorium.shownSeconds() > 0.2);
  await page.evaluate(() => {
    const { readPixels } = WebGL2RenderingContext.prototype;
    const { width, height } = document.getElementById('picture');
    WebGL2RenderingContext.prototype.readPixels = function (...args) {
      if (args[2] === width && args[3] === height) { // the read of the whole picture, which only a save makes
        WebGL2RenderingContext.prototype.readPixels = readPixels;
        const ext = this.getExtension('WEBGL_lose_context');
        ext.loseContext();
        setTimeout(() => ext.restoreContext(), 300);
        window.__lost = true;
      }
      return readPixels.apply(this, args);
    };
  });
  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  await press(page, 'save');
  // The save says that it saves, has a frame painted and only then draws (WB-70), so its outcome comes later than the press.
  await page.waitForFunction(() => !document.getElementById('message').hidden, null, { timeout: 30000 });
  assert.equal(await page.evaluate(() => window.__lost), true);
  const words = 'The picture was not saved, because this device took the graphics back. Choose a smaller size and save again.';
  assert.equal(await messageOf(page), words);
  const count = await draws(page);
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws) > n + 1, count, { timeout: 30000 });
  assert.equal(await noteShown(page), false, 'the graphics are back');
  assert.equal(await messageOf(page), words, 'and the line has stayed');
  assert.equal(downloads, 0);
  await Promise.all([page.waitForEvent('download', { timeout: 60000 }), press(page, 'save')]);
  assert.equal(await messageOf(page), '');
});

pageTest('a photo\'s "Save picture", lost as the largest texture is asked for: the line blames the graphics and not the photo\'s size', async (page) => {
  await pickDraft(page, 'psilocybin-draft', 0.5);
  await choosePicture(page, photo);
  await page.waitForFunction(() => window.sensorium.shownSeconds() > 0.2);
  const size = await page.locator('#save-size').inputValue();
  const count = await draws(page);
  // The playing photo's own draws ask for the largest texture too. The save waits for a painted frame and draws in a task after it, so the
  // trap is set in a frame asked for after the press, and only the save's own question sets it off.
  await page.evaluate(() => {
    document.getElementById('save').click();
    const { getParameter } = WebGL2RenderingContext.prototype;
    const trap = function (name) {
      if (name === this.MAX_TEXTURE_SIZE && /drawPhoto/.test(new Error().stack)) {
        window.__asked = true;
        WebGL2RenderingContext.prototype.getParameter = getParameter;
        const ext = this.getExtension('WEBGL_lose_context');
        ext.loseContext();
        setTimeout(() => ext.restoreContext(), 300);
      }
      return getParameter.call(this, name);
    };
    requestAnimationFrame(() => { WebGL2RenderingContext.prototype.getParameter = trap; });
  });
  await page.waitForFunction(() => !document.getElementById('message').hidden, null, { timeout: 30000 }); // the save draws after a painted frame (WB-70)
  const words = 'The picture was not saved, because this device took the graphics back. Choose a smaller size and save again.';
  assert.equal(await messageOf(page), words);
  assert.equal(await page.evaluate(() => window.__asked), true, 'they went at the save\'s own question');
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws) > n + 1, count, { timeout: 30000 });
  assert.equal(await messageOf(page), words);
  assert.equal(await page.locator('#save-size').inputValue(), size, 'the size chosen is left alone');
});

test('with the flash notice open, the focus of "Start again" goes to the notice', { timeout: 120000 }, async () => {
  const { page, problems } = await openPage(browser, site, { flashing: null });
  try {
    await ready(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.unanswered || 0) > 0);
    await lose(page);
    await page.locator('#graphics-again').click();
    await page.locator('#graphics-note').waitFor({ state: 'hidden' });
    assert.equal(await focused(page), 'flash-notice-title');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await lose(page);
    await page.locator('#graphics-again').waitFor({ state: 'visible' });
    await page.locator('#graphics-again').focus();
    await giveBack(page);
    await page.locator('#graphics-note').waitFor({ state: 'hidden' });
    assert.equal(await focused(page), 'flash-reduce', 'given back by the browser, with reduced motion asked for');
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

pageTest('lost between a program\'s link and the reading of its uniforms: GraphicsLost, and no other error', async (page) => {
  const names = await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const out = [];
    for (const [call, when] of [['getActiveUniform', () => true], ['getProgramParameter', (gl, args) => args[1] === gl.ACTIVE_UNIFORMS]]) {
      const gpu = createGpu(document.createElement('canvas'));
      const real = gpu.gl[call];
      gpu.gl[call] = function (...args) { if (when(this, args)) this.getExtension('WEBGL_lose_context')?.loseContext(); return real.apply(this, args); };
      try { gpu.program('one', 'uniform float uA; out vec4 o; void main() { o = vec4(uA); }'); out.push('none'); } catch (error) { out.push(error.name); }
    }
    return out;
  });
  assert.deepEqual(names, ['GraphicsLost', 'GraphicsLost']);
});

pageTest('the play button does what it says while the graphics are lost, over a video that played', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await loadClip(page, clip);
  if ((await videoAt(page)).paused) await press(page, 'play');
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 0.2);
  await lose(page);
  assert.equal(await playWords(page), 'Pause', 'it is to play on');
  await press(page, 'play');
  assert.equal(await playWords(page), 'Play');
  await giveBack(page);
  await page.locator('#graphics-note').waitFor({ state: 'hidden' });
  await page.waitForTimeout(2500); // past the time the effects are made ready in
  assert.deepEqual([(await videoAt(page)).paused, await playWords(page)], [true, 'Play'], '"Pause" kept it paused');
  await lose(page);
  await press(page, 'play');
  assert.deepEqual([(await videoAt(page)).paused, await playWords(page)], [true, 'Pause']);
  await giveBack(page);
  await page.waitForFunction(() => !window.sensorium.videoElement().paused);
  assert.equal(await playWords(page), 'Pause', '"Play" played it');
  await press(page, 'play');
  assert.deepEqual([(await videoAt(page)).paused, await playWords(page)], [true, 'Play'], 'and the button is as it was');
});

pageTest('a photo chosen while the graphics are lost waits for them, and the play button does what it says', async (page) => {
  await pickDraft(page, 'psilocybin-draft', 0.5);
  await draws(page);
  await lose(page);
  await choosePicture(page, photo);
  await page.waitForFunction(() => document.getElementById('play').getAttribute('aria-label') === 'Pause');
  await page.waitForTimeout(500);
  const at = () => page.evaluate(() => window.sensorium.shownSeconds());
  assert.equal(await at(), 0, 'it does not play unseen');
  await press(page, 'play');
  assert.equal(await playWords(page), 'Play');
  await press(page, 'play');
  assert.equal(await playWords(page), 'Pause');
  await giveBack(page);
  await page.waitForFunction(() => window.sensorium.shownSeconds() > 0.2, null, { timeout: 30000 });
});

pageTest('a context given back without floating-point textures counts as lost: "Start again" makes another, and the focus goes to Play', async (page, t) => {
  await chooseProfile(page, example, 'example.json');
  await loadClip(page, clip);
  await lose(page);
  await page.evaluate(() => {
    const { getExtension } = WebGL2RenderingContext.prototype;
    const old = document.getElementById('picture').getContext('webgl2');
    WebGL2RenderingContext.prototype.getExtension = function (name) { return this === old && name === 'EXT_color_buffer_float' ? null : getExtension.call(this, name); };
  });
  const count = await draws(page);
  await giveBack(page);
  await page.locator('#graphics-again').waitFor({ state: 'visible' });
  assert.equal(await draws(page), count);
  await page.locator('#graphics-again').click();
  assert.equal(await focused(page), 'play');
  await drawsAgain(page, t, count, 'after a context without the extension');
});

pageTest('a listener for the graphics coming back can be taken off', async (page) => {
  const heard = await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const gpu = createGpu(document.createElement('canvas'));
    const out = [];
    const off = gpu.onBack(() => out.push('taken off'));
    gpu.onBack(() => out.push('kept'));
    off();
    gpu.gl.getExtension('WEBGL_lose_context').loseContext();
    gpu.restart();
    return out;
  });
  assert.deepEqual(heard, ['kept']);
});

pageTest('the rating page\'s count is done again where the graphics were lost at its very end, with nothing after it to notice', async (page) => {
  const runs = await page.evaluate(async () => {
    const [{ createGpu }, { onWholeGraphics }] = await Promise.all([import('./lib/gpu.js'), import('./lib/sitting.js')]);
    const gpu = createGpu(document.createElement('canvas'));
    let count = 0;
    return onWholeGraphics(gpu, async () => {
      count += 1;
      if (count === 1) {
        const ext = gpu.gl.getExtension('WEBGL_lose_context');
        ext.loseContext();
        setTimeout(() => ext.restoreContext(), 100);
      }
      return count;
    });
  });
  assert.equal(runs, 2);
});

pageTest('lost while a save waits in a hidden tab: it stops at once, with its own words', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await loadClip(page, clip);
  await page.evaluate(() => {
    const status = document.getElementById('save-video-status');
    new MutationObserver(() => {
      if (window.__hid || !/frame [3-9]/.test(status.textContent)) return;
      window.__hid = true;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    }).observe(status, { childList: true, characterData: true, subtree: true });
  });
  await press(page, 'save-video');
  await page.waitForFunction(() => /waits while this tab/.test(document.getElementById('save-video-status').textContent));
  await page.waitForTimeout(500); // what was on its way is done: the save only waits
  await lose(page);
  await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state !== 'saving', null, { timeout: 5000 });
  assert.equal(await page.locator('#save-video-status').isVisible(), true);
  assert.match(await page.locator('#save-video-status').textContent(), /took the graphics back\. No file was made/);
}, { init: playedOnly() });

test('the camera: a warm-up cut short starts again, and the time without graphics is a move to the flash guard', { timeout: 180000 }, async () => {
  const eye = await chromium.launch({ args: [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  try {
    const { page, problems } = await openAndWait(eye, site, openPage);
    await page.locator('#profile-list').selectOption('ketamine-draft');
    // Lost in the very turn of the warm-up's first frame. [Lost from here after a wait, it came after the 3 seconds on a slow
    // runner: run 51586884816.]
    await page.evaluate(() => {
      const canvas = document.getElementById('picture');
      window.__early = new Promise((resolve) => {
        const watch = new MutationObserver(() => {
          if (canvas.dataset.warm !== 'counting') return;
          watch.disconnect();
          window.__ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
          canvas.addEventListener('webglcontextlost', () => setTimeout(resolve, 0), { once: true });
          window.__ext.loseContext();
        });
        watch.observe(canvas, { attributes: true, attributeFilter: ['data-warm'] });
      });
    });
    await useOwn(page, '#camera');
    // What the page has at the first draw after the loss, read in the turn of that draw.
    const firstDraw = () => page.evaluate(() => {
      const canvas = document.getElementById('picture');
      window.__first = new Promise((resolve) => {
        const watch = new MutationObserver(() => { watch.disconnect(); resolve(window.sensorium.cameraState()); });
        watch.observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
      });
    });
    await page.evaluate(() => window.__early);
    assert.equal(await page.evaluate(() => window.sensorium.cameraState().warm.done), false, 'lost during the warm-up');
    await page.waitForFunction(() => window.sensorium.cameraState().seconds > 3.5);
    await firstDraw();
    await giveBack(page);
    const first = await page.evaluate(() => window.__first);
    assert.deepEqual([first.warm.done, first.damp], [false, 0], 'the room is shown as it is and counted from the start');
    await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'done', null, { timeout: 30000 });
    const done = await page.evaluate(() => window.sensorium.cameraState().seconds);
    assert.ok(done >= first.seconds + 2.9, `three seconds more: ${first.seconds} to ${done}`);

    await lose(page);
    const { guardClock } = await guardOf(page);
    await page.waitForTimeout(1500);
    await firstDraw();
    await giveBack(page);
    assert.equal((await page.evaluate(() => window.__first)).guardClock, guardClock, 'the guard\'s clock does not take in the time without graphics');
    assert.equal(await page.evaluate(() => window.__first.then((s) => s.warm.done)), true, 'a warm-up that was done is not made again');

    // Stopped and started: the new camera's warm-up is timed from its own start. The button is pressed from inside the page. [A click
    // from outside waits for the page to be free, and one that draws a camera in software on a busy machine kept it over 15 seconds.]
    const press = () => page.evaluate(() => document.getElementById('camera').click());
    await press();
    await page.waitForFunction(() => !window.sensorium.cameraState().on);
    await page.evaluate(() => {
      const canvas = document.getElementById('picture');
      window.__done = new Promise((resolve) => {
        new MutationObserver(() => { if (canvas.dataset.warm === 'done') resolve(window.sensorium.cameraState().seconds); }).observe(canvas, { attributes: true, attributeFilter: ['data-warm'] });
      });
    });
    await press();
    const again = await page.evaluate(() => window.__done);
    assert.ok(again < first.seconds + 2.9, `3 seconds and not ${first.seconds} more: ${again}`);
    assert.deepEqual(problems, []);
  } finally {
    await eye.close();
  }
});
