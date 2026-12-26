// WB-61: effects made ready before they are drawn (lib/prepare.js). Proved here: behind the flash notice every effect of the
// opening profile is drawn once out of sight, then those of the other profiles, while the canvas stays the video's own first
// frame and nothing counts as drawn; made ready means that the play after it draws with no effect's program for the first time; a
// substance pressed behind the notice is made ready next, and none twice; answering stops it; a later visit prepares for a moment
// and then plays, however slow each effect is; a save pressed in that moment stops it, and the video stays where it is; and a
// render on a page that has prepared is the same bytes as on one that has not. How much sooner the page answers is not judged.
//
// The programs drawn with are gathered at WebGL's own calls, which a test can also make slow. Before that the tests counted only
// what the page said of itself, and passed with nothing drawn at all, with every effect drawn at 0, and with no limit on a later
// visit's wait.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, pressControl, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { setSlider } from './uitools.mjs';

let site, browser;

before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const profileOf = (name) => JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8'));
const sizeOf = (profile) => profile.effects.length + (profile.closed?.effects?.length ?? 0);
const prepared = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.prepared || 0));

/** Gathers the programs the page has drawn with in `__drawn`, and holds the page for `__slow` milliseconds at each draw. */
function watchPrograms() {
  window.__drawn = new Set();
  window.__slow = 0;
  const { useProgram, drawArrays } = WebGL2RenderingContext.prototype;
  let used = null;
  // The programs drawn with for each effect counted as ready, in the order they were counted.
  window.__each = [];
  let since = new Set();
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(() => { window.__each.push(since); since = new Set(); })
      .observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-prepared'] });
  });
  WebGL2RenderingContext.prototype.useProgram = function use(program) { used = program; return useProgram.call(this, program); };
  WebGL2RenderingContext.prototype.drawArrays = function draw(...args) {
    window.__drawn.add(used);
    since.add(used);
    const until = performance.now() + window.__slow;
    while (performance.now() < until) { /* as a slow graphics card does */ }
    return drawArrays.call(this, ...args);
  };
}

// The two passes that lay the closed eyes' picture over the open one are the renderer's own and no effect's: they are small, and
// first drawn in the play.
const RENDERERS_OWN = 2;

/** Answers the notice, and gives how many programs had been drawn with at that moment: one more is one the play had to wait for. */
const answerNow = (page) => page.evaluate(() => { document.getElementById('flash-made').click(); return window.__drawn.size; });

/** How many programs have been drawn with once `count` frames have been drawn through the effects. */
async function programsAfter(page, count) {
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) >= n, count);
  return page.evaluate(() => window.__drawn.size);
}

/** A first visit, its notice up and its video's first frame shown. */
async function firstVisit(body, options = {}) {
  const opened = await openPage(browser, site, { flashing: null, tune: false, course: null, start: null, init: watchPrograms, ...options });
  const { page } = opened;
  page.setDefaultTimeout(60000);
  try {
    await ready(page);
    await page.locator('#flash-notice').waitFor({ state: 'visible' });
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.unanswered || 0) >= 1);
    await body(page);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
}

/** A number made from the bytes of a render of the sample picture through a listed draft. */
const renderOf = (page, name) => page.evaluate(async (name) => {
  const profile = await (await fetch(`profiles/${name}.json`)).json();
  const bitmap = await createImageBitmap(await (await fetch('sample.png')).blob(), { resizeWidth: 320, resizeHeight: 180 });
  const small = new OffscreenCanvas(320, 180).getContext('2d');
  small.drawImage(bitmap, 0, 0);
  const out = await window.sensorium.render(small.getImageData(0, 0, 320, 180), profile, 1, {}, { allowFlicker: true, seconds: 2 });
  let hash = 2166136261;
  for (const v of out.data) hash = Math.imul(hash ^ v, 16777619) >>> 0;
  return hash;
}, name);

test('behind the notice the opening profile is made ready and then the others, out of sight: the canvas stays the video\'s first frame, and nothing counts as drawn', async () => {
  await firstVisit(async (page) => {
    const first = profileOf(await page.locator('#profile-list').inputValue());
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.prepared || 0) > n, sizeOf(first));
    const differ = await page.evaluate(async () => {
      const { OPENING } = await import('./lib/test-clip.js');
      const wanted = await window.sensorium.testFrame(0, OPENING);
      const canvas = document.getElementById('picture');
      const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d');
      copy.drawImage(canvas, 0, 0);
      const got = copy.getImageData(0, 0, canvas.width, canvas.height);
      if (got.width !== wanted.width || got.height !== wanted.height) return `${got.width} by ${got.height}`;
      let most = 0;
      for (let i = 0; i < got.data.length; i++) most = Math.max(most, Math.abs(got.data[i] - wanted.data[i]));
      return most;
    });
    assert.equal(differ, 0, 'the canvas is the first frame, exactly');
    assert.equal(await page.locator('#picture').getAttribute('data-draws'), null, 'nothing was drawn through the effects');
  });
});

/** Waits until `count` effects are made ready. Each next one has a step's time, not all of them together: how long the whole list takes is the machine's affair. */
async function readyTo(page, count) {
  for (let have = await prepared(page); have < count; have = await prepared(page)) {
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.prepared || 0) > n, have);
  }
}

test('an effect made ready has been drawn: with the opening profile ready, its video plays at the top of the slider and then with the eyes closed, and draws with no new program', async () => {
  await firstVisit(async (page) => {
    await setSlider(page, '#intensity', 1);
    const opening = profileOf(await page.locator('#profile-list').inputValue());
    const uses = [...opening.effects, ...opening.closed.effects].map((use) => use.effect);
    await readyTo(page, uses.length);
    const answered = await answerNow(page);
    // Counted as ready is not enough: each was drawn with a program that not every one of them is drawn with, so one of its own.
    const own = await page.evaluate((n) => {
      const each = window.__each.slice(0, n);
      return each.map((set) => [...set].filter((one) => !each.every((other) => other.has(one))).length);
    }, uses.length);
    assert.equal(own.length, uses.length);
    assert.deepEqual(uses.filter((_, i) => own[i] === 0), [], 'counted as ready with no program of its own drawn');
    const met = await programsAfter(page, 3) - answered;
    assert.ok(met <= RENDERERS_OWN, `with every effect of the list in play, it met ${met} programs for the first time`);
    // Pressed from inside the page: a press from outside waits for the button to hold still over two drawn frames, which on a slow
    // machine at the top of the slider ran past its minute (CI, 2026-12-24).
    await page.evaluate(() => document.getElementById('closed-eyes').click());
    assert.equal(await page.locator('#closed-eyes').getAttribute('aria-pressed'), 'true', 'the press closed the eyes');
    const drawn = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws));
    const closed = await programsAfter(page, drawn + 2) - answered;
    assert.ok(closed <= RENDERERS_OWN, `with the eyes closed, ${closed}`);
  }, { course: 'none' });
});

test('a substance pressed behind the notice is made ready next, and none is made ready twice', async () => {
  const names = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', 'index.json'), 'utf8'));
  const total = names.reduce((sum, name) => sum + sizeOf(profileOf(name)), 0);
  const press = async (page) => {
    // The last of the list, which the list alone would leave for last. It is pressed from inside the page, as soon as an effect
    // has been made ready: a press from outside comes seconds later on a slow machine, after the opening profile.
    const [opening, last] = [await page.locator('#profile-list').inputValue(), names.at(-1)];
    const at = await page.evaluate((k) => new Promise((resolve) => {
      const step = () => {
        const ready = Number(document.getElementById('picture').dataset.prepared || 0);
        if (ready >= 1) { document.querySelectorAll('#substances .chip')[k].click(); resolve(ready); } else setTimeout(step, 0);
      };
      step();
    }), names.indexOf(last));
    assert.ok(at < sizeOf(profileOf(opening)), `${at} were ready at the press: the opening profile was under way`);
    // Only now: moving the slider takes a while, in which the page could come to the end of a short opening profile.
    await setSlider(page, '#intensity', 1);
    return sizeOf(profileOf(opening)) + sizeOf(profileOf(last));
  };
  await firstVisit(async (page) => {
    await readyTo(page, await press(page));
    const answered = await answerNow(page);
    const met = await programsAfter(page, 3) - answered;
    assert.ok(met <= RENDERERS_OWN, `the substance pressed plays, and met ${met} programs for the first time`);
  }, { course: 'none' });
  await firstVisit(async (page) => {
    await press(page);
    await readyTo(page, total);
    await page.waitForTimeout(1000); // time for one more, were there one
    assert.equal(await prepared(page), total, 'every effect of every profile, once');
  }, { course: 'none' });
});

test('answering the notice stops it, and the video plays', async () => {
  await firstVisit(async (page) => {
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.prepared || 0) >= 1);
    await page.locator('#flash-made').click();
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
    const then = await prepared(page);
    const total = fs.readdirSync(path.join(WEB, 'profiles')).filter((name) => name.endsWith('-draft.json')).reduce((sum, name) => sum + sizeOf(profileOf(name.slice(0, -5))), 0);
    assert.ok(then < total, `${then} of ${total} were ready at the answer`);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 3);
    assert.equal(await prepared(page), then, 'none was made ready while the video played');
  });
});

test('a later visit makes a few ready, and then plays; a render there is the same bytes as on a page that made none ready', async () => {
  const init = () => { try { localStorage.setItem('sensorium.settings', JSON.stringify({ profile: 'psilocybin-draft', intensity: 0.5, course: 2 })); } catch { /* blocked */ } };
  const later = await openPage(browser, site, { flashing: 'made', tune: false, start: null, course: null, init });
  later.page.setDefaultTimeout(60000);
  await ready(later.page);
  await later.page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
  assert.ok(await prepared(later.page) >= 1, 'at least one was made ready before the video played');
  await pressControl(later.page, '#play'); // a heavy draft plays (docs/page/tests.md)
  const still = await openPage(browser, site, { tune: false });
  await ready(still.page);
  assert.equal(await prepared(still.page), 0, 'a page that opens on the still picture makes none ready');
  for (const name of ['psilocybin-draft', 'ketamine-draft']) assert.equal(await renderOf(later.page, name), await renderOf(still.page, name), name);
  assert.deepEqual([...later.problems, ...still.problems], []);
  await later.page.close();
  await still.page.close();
});

/**
 * A later visit with a profile remembered, on a page where each draw of a pass takes `slow` milliseconds once the first frame is
 * drawn: from then on only effects being made ready are drawn, until something plays. `init` runs in the page before it starts.
 */
async function laterVisit(body, { slow = 0, init = () => {} } = {}) {
  const opened = await openPage(browser, site, { flashing: 'made', tune: false, start: null, course: null, init: watchPrograms });
  const { page } = opened;
  page.setDefaultTimeout(60000);
  try {
    await page.addInitScript((slow) => {
      document.addEventListener('DOMContentLoaded', () => {
        const drawn = new MutationObserver(() => { window.__slow = slow; drawn.disconnect(); });
        drawn.observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-draws'] });
      });
      try {
        localStorage.setItem('sensorium.settings', JSON.stringify({ profile: 'psilocybin-draft', intensity: 0.5, course: 2 }));
      } catch { /* blocked */ }
    }, slow);
    await page.addInitScript(init);
    await page.goto('about:blank');
    opened.problems.length = 0; // a request of the first load ended by leaving it
    await page.goto(site.url);
    await ready(page);
    await body(page);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
}

test('a later visit\'s video plays after its moment, however long the effects take: the rest of the profile is not waited for', async () => {
  await laterVisit(async (page) => {
    // Each effect is drawn in 4 frames, so it takes a quarter of a second or more, and the profile's 19 far more than the 1.5
    // seconds the page may take.
    const most = await page.evaluate(() => new Promise((resolve) => {
      const step = () => {
        if (document.getElementById('play').textContent === 'Pause') { window.__slow = 0; resolve(Number(document.getElementById('picture').dataset.prepared || 0)); } else requestAnimationFrame(step);
      };
      step();
    }));
    const size = sizeOf(profileOf('psilocybin-draft'));
    assert.ok(size * 0.26 > 3, 'the whole profile takes longer than the page may');
    assert.ok(most <= 7, `${most} of ${size} were made ready before the video played`);
  }, { slow: 65 });
});

/**
 * Presses "Save video" once, when the page says that an effect has been made ready: an observer's turn comes before the page can
 * do anything more. From the moment the opening video is on show until then and after, the page's clock stands still, so the
 * 1.5 seconds it may take are never over by themselves: what ends the preparing is the save. `__clock()` lets the clock go on.
 */
function saveAtTheFirstEffect() {
  try { sessionStorage.setItem('sensorium.saving', 'open'); } catch { /* blocked */ }
  document.addEventListener('DOMContentLoaded', () => {
    const picture = document.getElementById('picture');
    const shown = new MutationObserver(() => {
      const at = performance.now();
      performance.now = () => at;
      window.__clock = () => { delete performance.now; };
      shown.disconnect();
    });
    shown.observe(document.getElementById('transport'), { attributes: true, attributeFilter: ['hidden'] });
    const ready = new MutationObserver(() => {
      window.__pressed = { ready: Number(picture.dataset.prepared), play: document.getElementById('play').textContent };
      document.getElementById('save-video').click();
      ready.disconnect();
    });
    ready.observe(picture, { attributes: true, attributeFilter: ['data-prepared'] });
  });
}

test('a save pressed while a later visit makes effects ready stops that, and the video stays paused at its start while the save runs', async () => {
  await laterVisit(async (page) => {
    await page.waitForFunction(() => Boolean(window.__pressed));
    assert.deepEqual(await page.evaluate(() => window.__pressed), { ready: 1, play: 'Play' }, 'the save was pressed after the first effect and before the video had started');
    await page.waitForTimeout(3000);
    assert.equal(await page.locator('#save-video-box').getAttribute('data-state'), 'saving');
    assert.equal(await prepared(page), 1, 'no more effects were made ready');
    assert.equal(await page.locator('#play').textContent(), 'Play', 'the video was not started behind the save');
    assert.equal(await page.evaluate(() => window.sensorium.shownSeconds()), 0);
    await page.evaluate(() => window.__clock());
    await page.locator('#save-video-stop').click();
    await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state === 'stopped');
  }, { init: saveAtTheFirstEffect });
});
