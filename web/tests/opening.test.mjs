// WB-39: what the page opens on. Every visit opens on the test video, which plays at once where the answer to the flash notice
// was kept, and waits on its first frame, drawn, where the device asks for reduced motion. The sound starts with the visitor's
// first press anywhere on the page. The course is on by default for everyone, once: a memory without the mark of the course's
// version gives a third up and a third down, and one with the mark keeps what was chosen, None included. Nothing here is shown
// to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): A memory without the
// mark `course: 2` gives a third up and a third down whatever it holds; one with the mark keeps None and other
// choices; a change of a setting writes the mark. Each was checked by breaking the page: without the press listener,
// with reduced motion ignored, without the mark rule, and with a later visit on the still picture, a test here
// fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage, useOwn } from './support.mjs';
import { ready } from './pagetools.mjs';

let site, browser;

before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const KEPT = 'sensorium.settings';
const playing = (page) => page.waitForFunction(() => document.getElementById('play').textContent === 'Pause', null, { timeout: 20000 });

/** A visit after the first: the answer to the flash notice kept, the page as a visitor sees it. */
async function later(body, { reduced = false, init = null, course = 'none' } = {}) {
  const opened = await openPage(browser, site, { start: null, tune: false, course, init });
  const { page } = opened;
  try {
    if (reduced) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.reload();
    }
    await ready(page);
    await page.locator('#test-video-note').waitFor({ state: 'visible', timeout: 30000 });
    await body(page, opened);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
}

test('a later visit opens on the test video and plays it at once, drawn through the effects; the sample picture is not fetched', async () => {
  await later(async (page, { requests }) => {
    assert.equal(await page.locator('#flash-notice').isVisible(), false, 'the answer was kept: nothing is asked');
    await playing(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 3, null, { timeout: 20000 });
    assert.ok(!requests.some((url) => url.endsWith('/sample.png')), 'the sample picture is not asked for');
    assert.equal(await page.locator('#transport').isVisible(), true);
  });
});

test('a tab that asks for the still picture opens on the sample picture, as the tests written for it do', async () => {
  const opened = await openPage(browser, site, { tune: false });
  const { page } = opened;
  try {
    await ready(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    assert.equal(await page.locator('#test-video-note').isVisible(), false);
    assert.equal(await page.locator('#transport').isVisible(), false);
    assert.ok(opened.requests.some((url) => url.endsWith('/sample.png')));
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('a choice made while the sample picture is still being fetched is kept: the sample picture does not replace it (HK-09)', async () => {
  // The opening load of the sample picture took its number only after its fetch, so the test video pressed meanwhile was
  // replaced by the picture, or dropped in silence where the picture came first. CI met it on a loaded runner (run 47571959234).
  const opened = await openPage(browser, site, { tune: false });
  const { page } = opened;
  try {
    await ready(page);
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    let asked = 0;
    await page.route('**/sample.png', async (route) => { asked += 1; await held; await route.continue(); });
    await page.goto('about:blank');
    await page.goto(site.url);
    await ready(page);
    await useOwn(page, '#test-video');
    await page.locator('#transport').waitFor({ state: 'visible' });
    assert.equal(asked, 1, 'the sample picture was asked for and is still on its way');
    const answered = page.waitForResponse((response) => response.url().endsWith('/sample.png'));
    release();
    await (await answered).finished();
    await page.waitForTimeout(1500); // time for the picture to be decoded and shown, were it still to be
    assert.equal(await page.locator('#transport').isVisible(), true, 'the test video is still on show');
    assert.equal(await page.locator('#test-video-note').isVisible(), true);
    assert.equal(await page.locator('#message').isVisible(), false, 'and nothing is said');
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});

test('with reduced motion a later visit\'s test video waits on its first frame, drawn, until Play is pressed', async () => {
  await later(async (page) => {
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    await page.waitForTimeout(800);
    assert.equal(await page.locator('#play').textContent(), 'Play', 'it waits for a press');
    assert.equal(await page.evaluate(() => window.sensorium.shownSeconds()), 0, 'on its first frame');
    await page.locator('#play').click();
    await playing(page);
  }, { reduced: true });
});

// As a browser that holds sound back until a press (Safari's rule, the strictest): the page's sound starts suspended, and a resume
// does anything only when it is asked for from inside the handler of a press the visitor made. A worker's message is trusted
// too, so the event's kind is what counts. The test browser itself lets sound start without a press.
function holdSoundBack() {
  const Real = window.AudioContext;
  const resume = Real.prototype.resume;
  const presses = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchend', 'keydown'];
  class Held extends Real {
    constructor(...args) {
      super(...args);
      this.suspend();
    }

    resume() {
      const event = window.event;
      return event?.isTrusted && presses.includes(event.type) ? resume.call(this) : Promise.resolve();
    }
  }
  window.AudioContext = Held;
}

test('the sound starts with the visitor\'s first press anywhere on the page, not only on Play', async () => {
  await later(async (page) => {
    await playing(page);
    await page.waitForFunction(() => window.sensorium.soundState().context === 'suspended', null, { timeout: 20000 });
    await page.waitForTimeout(1500); // the player's own restarts, which ask for the sound outside a press, are held back
    assert.equal(await page.evaluate(() => window.sensorium.soundState().context), 'suspended', 'no sound before a press');
    await page.locator('h1.mark').click(); // the page's name: a press that does nothing else
    await page.waitForFunction(() => window.sensorium.soundState().context === 'running', null, { timeout: 10000 });
    assert.equal(await page.locator('#play').textContent(), 'Pause', 'the press did not stop the video');
  }, { init: holdSoundBack });
});

test('the course is on by default for everyone once: a memory without the mark gives a third up and a third down, whatever it holds; one with the mark keeps what was chosen, None included', async () => {
  const opened = await openPage(browser, site, { tune: false, course: null });
  const { page } = opened;
  const visit = async (memory) => {
    await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [KEPT, memory]);
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    return [await page.locator('#rise').inputValue(), await page.locator('#fall').inputValue()];
  };
  try {
    await ready(page);
    // Memories kept before WB-39: a come-up chosen and no come-down (before WB-38), None for both, and a choice of each.
    assert.deepEqual(await visit({ intensity: 0.4, rise: 'half' }), ['third', 'third']);
    assert.deepEqual(await visit({ intensity: 0.4, rise: 'none', fall: 'none' }), ['third', 'third']);
    assert.deepEqual(await visit({ intensity: 0.4, rise: 'fifth', fall: 'half' }), ['third', 'third']);
    // Memories kept since: what was chosen, None included.
    assert.deepEqual(await visit({ intensity: 0.4, rise: 'none', fall: 'none', course: 2 }), ['none', 'none']);
    assert.deepEqual(await visit({ intensity: 0.4, rise: 'fifth', fall: 'half', course: 2 }), ['fifth', 'half']);
    // A change of a setting writes the mark with the course on show.
    await visit({ intensity: 0.4, rise: 'none', fall: 'none' });
    await page.locator('#intensity').evaluate((slider) => { slider.value = '0.6'; slider.dispatchEvent(new Event('input', { bubbles: true })); slider.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).intensity === 0.6, KEPT);
    const kept = JSON.parse(await page.evaluate((key) => localStorage.getItem(key), KEPT));
    assert.deepEqual([kept.rise, kept.fall, kept.course], ['third', 'third', 2]);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
