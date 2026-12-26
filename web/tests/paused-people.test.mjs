// FX-93: people who are not there, on a photo that is paused. This file proves: whoever is on stays on however long the photo stands
// paused, for the next draw, for "Save picture" and under Auto, and so does whoever is in a blink; a picture of a person that comes
// draws the paused photo again only where somebody was missing for want of it; after another substance for longer than the pictures
// are kept nobody is on before their picture has come, and then without a touch; pictures that failed for minutes are asked for again;
// and through a loss of the graphics (WEBGL_lose_context) the paused photo has the same people as before, eyes open and held shut.
// Taken out of lost-graphics.test.mjs, which had grown to 22 minutes on GitHub's machines. Broken to prove it: docs/reports/FX-93.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, pressControl, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, draws } from './uitools.mjs';
import { canvasPixels } from './videotools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

function pageTest(name, body, options) {
  test(name, { timeout: 240000 }, async (t) => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, t);
      assert.deepEqual(opened.problems, [], 'no console errors');
    } finally {
      await opened.page.close();
    }
  });
}

/** Waits up to 100 seconds until the picture has been drawn more times than `before`: after a loss every shader of a substance is made anew, which has
 *  taken a busy machine more than 20 seconds. */
const drawnAfter = (page, before) => page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n, before, { timeout: 100000 });

/** The page's clock stands still from 20 seconds on: a slow machine's page was past a moment one or two seconds ahead before it could be stopped there. */
const standStill = async (page) => page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 20000));

/** The page's photograph of a room, chosen as a visitor chooses a photo, with the deliriant draft at 1, played until everybody on is wholly there, and paused (FX-93). */
async function somebodyPaused(page) {
  page.setDefaultTimeout(60000); // the heaviest draft: a click can wait for its first frames
  await page.evaluate(async () => { const people = await import('./lib/people.js'); await people.ready(); people.letGo(); });
  await choosePicture(page, path.join(ROOT, 'web/scenes/room.jpg'));
  await page.waitForFunction(() => document.getElementById('play').offsetParent !== null);
  // One size, chosen by hand: Auto would draw the paused photo again, larger (WB-70).
  // Before the draft is on: its first frames at Auto's size held a slow machine's page for more than 15 seconds.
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
  // Somebody else may have come on whose sheet is still on its way. [They are not in `seen` before it comes, and the page then draws the
  // paused photo again with them in it, as it should: on a slow machine that was after a test had counted the draws, 2026-12-26.]
  await nothingComing(page);
  await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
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
  await page.waitForFunction(() => document.getElementById('picture').width > 320);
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
  if (shut) await pressControl(page, '#closed-eyes');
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
    if (size === 'auto') await page.waitForFunction(() => document.getElementById('picture').width === 896); // the photo's own size, the sharper picture
    await page.waitForTimeout(1500);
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
  await page.waitForFunction(() => window.met.length > 0);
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
  await pressControl(page, '#closed-eyes');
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
  await pressControl(page, '#closed-eyes');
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
  // The blink it is in is told by its number and how long the lids had been shut as the button was pressed. The number alone may be the same in both: a blink of each draft can come at the same time (DR-25).
  const blinkOf = ({ look }) => ({ spell: look?.spell, shutFor: look?.shutFor });
  assert.notDeepEqual(blinkOf(second), blinkOf(first), JSON.stringify({ first: first.look, second: second.look }));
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
    await pressControl(page, '#closed-eyes');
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
