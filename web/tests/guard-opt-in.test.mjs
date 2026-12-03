// WB-26: the visitor's opt-in that stops the page softening flashing, on a recorded video played through the made-up
// flashing effect (guardtools.mjs). The effect flashes by design. The clips of these tests are only watched by the test,
// which reads one pixel of the canvas and the page's words at each draw, and are never shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { openAndWait, setSlider } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { registerSquare, greyClip, flashingClip, traceDraws, traced } from './guardtools.mjs';
import { ready } from './pagetools.mjs';

let site, browser, grey, flashingLight;

before(async () => {
  site = await serve();
  browser = await launch();
  grey = await greyClip(browser, 0.5, { seconds: 11 });
  flashingLight = await flashingClip(browser, 4, { seconds: 3 }, [0.5, 0.75]);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/**
 * The made-up effect, a clip and the trace of each draw (`traceDraws`), with `off`: whether the opt-in was ticked when the
 * frame was drawn. The second observer is made after the trace's, so it runs after that draw's record is pushed.
 */
async function withClip(page, bytes = grey) {
  await registerSquare(page);
  await loadClip(page, bytes);
  await traceDraws(page);
  await page.evaluate(() => {
    const canvas = document.getElementById('picture');
    new MutationObserver(() => { window.__trace.at(-1).off = document.getElementById('guard-off').checked; })
      .observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  });
}

/** Picks the made-up effect with no profile, ticks the flash box, and sets its strength to its end. */
async function pickSquare(page) {
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', 1);
}

const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout });
const pause = async (page) => {
  if ((await page.locator('#play').textContent()) === 'Pause') await page.locator('#play').click();
  await page.waitForTimeout(400);
};

/**
 * Clicks the opt-in in the page, in the same task as the first draw for which `when(record, all)` holds (the pattern of
 * `guard-page.test.mjs`: seen by a round trip, frames drawn in the meantime would have moved the guard on).
 */
function clickOnDraw(page, when) {
  return page.evaluate((source) => new Promise((resolve) => {
    const holds = new Function('return ' + source)();
    const canvas = document.getElementById('picture');
    const watch = new MutationObserver(() => {
      const all = window.__trace;
      if (holds(all.at(-1), all)) {
        watch.disconnect();
        document.getElementById('guard-off').click();
        resolve(all.length);
      }
    });
    watch.observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  }), when.toString());
}

pageTest('the opt-in: off, the flashing effect is softened; ticked while d is 0, every draw has d 1 and no guard words; unticked, the guard starts afresh at d 1 and acts again', async (page) => {
  await withClip(page);
  assert.equal(await page.locator('#guard-off-gate').isVisible(), true, 'the box shows with a video');
  assert.equal(await page.locator('#guard-off').isChecked(), false, 'and is off');
  assert.match(await page.locator('#guard-off-gate').textContent(), /Flashing pictures can trigger seizures in people with photosensitive epilepsy/);
  await pickSquare(page);
  await page.locator('#play').click();
  // Box off: the guard acts as it does without the box. Ticked in the draw that is down at 0 with the words showing.
  const ticked = await clickOnDraw(page, (r) => r.damp === 0 && r.note);
  assert.equal(await page.locator('#guard-off').isChecked(), true);
  await waitFor(page, (n) => window.__trace.length >= n + 40, ticked);
  // Unticked in a draw while ticked: the next draws are the guard's afresh.
  const unticked = await clickOnDraw(page, (r) => r.off);
  await waitFor(page, (n) => window.__trace.slice(n).some((r) => r.damp < 1), unticked);
  await pause(page);
  const trace = await traced(page);
  const before = trace.slice(0, ticked);
  assert.ok(before.some((r) => r.damp === 0 && r.note), 'with the box off the guard softened the effect to d 0, with its words');
  const on = trace.slice(ticked, unticked);
  assert.ok(on.length >= 40, `${on.length} draws while ticked`);
  assert.ok(on.every((r) => r.off), 'each of those draws was made with the box ticked');
  for (const r of on) assert.ok(r.damp === 1 && !r.note && !r.retry, `ticked: draw ${r.draws} has d ${r.damp}, words ${r.note}, button ${r.retry}`);
  const levels = on.map((r) => r.centre[0]);
  assert.ok(Math.max(...levels) - Math.min(...levels) >= 40, `ticked, the effect is drawn in full: the centre swings from ${Math.min(...levels)} to ${Math.max(...levels)}`);
  assert.equal(await page.locator('#flash-ok').isChecked(), true, 'the flash box is left as it was');
  const after = trace.slice(unticked);
  assert.ok(after.every((r) => !r.off));
  assert.equal(after[0].damp, 1, `the first draw after the box is unticked has d 1 (the guard afresh), not ${after[0].damp}`);
  assert.ok(after.some((r) => r.damp < 1 && r.note), 'and the guard acts again, with its words');
});

pageTest('ticked, a video that flashes by itself through the flashing effect is not softened and the guard says nothing, and the note that the video itself flashes still shows', async (page) => {
  await withClip(page, flashingLight);
  await pickSquare(page);
  await setSlider(page, '#param-0-hz', 7);
  await page.locator('#guard-off').check();
  const start = (await traced(page)).length;
  await page.locator('#play').click();
  await waitFor(page, (n) => window.__trace.slice(n).some((r) => r.video), start, 15000);
  await page.waitForTimeout(800);
  await pause(page);
  const trace = (await traced(page)).slice(start);
  assert.ok(trace.length >= 10);
  assert.ok(trace.every((r) => r.damp === 1 && !r.note && !r.retry), 'nothing is softened and the guard shows no words');
  assert.equal(await page.locator('#video-flash-note').isVisible(), true);
});

pageTest('the box is off at every load of the page: ticked, then the page reloaded, it is off', async (page) => {
  await withClip(page);
  await page.locator('#guard-off').check();
  assert.equal(await page.locator('#guard-off').isChecked(), true);
  await page.reload();
  await ready(page);
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
  assert.equal(await page.locator('#guard-off').isChecked(), false, 'off after the reload');
  assert.equal(await page.locator('#guard-off-gate').isVisible(), false, 'and hidden beside a still picture, which the guard does not act on');
  await loadClip(page, grey);
  assert.equal(await page.locator('#guard-off-gate').isVisible(), true);
  assert.equal(await page.locator('#guard-off').isChecked(), false, 'still off with a video loaded');
  const stored = await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]);
  assert.deepEqual(stored, [0, 0, ''], 'nothing is stored');
});
