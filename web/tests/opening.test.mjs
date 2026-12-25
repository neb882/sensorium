// WB-39: what the page opens on. Every visit opens on the test video, of the burnt hillside since WB-62, which plays at once where the answer to the flash notice
// was kept, and waits on its first frame, drawn, where the device asks for reduced motion. The sound starts with the visitor's
// first press anywhere on the page. The course is on by default for everyone, once: a memory without the mark of the course's
// version gives a third up and a third down, and one with the mark keeps what was chosen, None included. A picture, a video or the
// camera chosen before the opening photograph has come is kept, with nothing said; one that comes to nothing leaves the visit to
// open as it would have, with the line that says why. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): A memory without the
// mark `course: 2` gives a third up and a third down whatever it holds; one with the mark keeps None and other
// choices; a change of a setting writes the mark. Each was checked by breaking the page: without the press listener,
// with reduced motion ignored, without the mark rule, and with a later visit on the still picture, a test here
// fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, launch, openPage, useOwn, BROWSER_FLAGS, WEB } from './support.mjs';
import { ready, openingVideo, sceneShown } from './pagetools.mjs';
import { makeClip, chooseClip } from './videotools.mjs';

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
    await openingVideo(page);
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

test('WB-62: a visit opens on the burnt hillside, says so, marks its button and is the first scene offered; the moss is not fetched', async () => {
  await later(async (page, { requests }) => {
    assert.match(await page.locator('#test-video-note').textContent(), /burnt hillside, from archive\.org, CC0 1\.0/);
    assert.deepEqual(await page.locator('#places [data-place]').evaluateAll((all) => all.map((b) => [b.dataset.place, b.getAttribute('aria-pressed')])),
      [['hillside', 'true'], ['moss', 'false'], ['room', 'false']]);
    assert.ok(requests.some((url) => url.endsWith('/scenes/hillside.jpg')), 'the hillside is read');
    assert.ok(!requests.some((url) => url.endsWith('/photo.png')), 'the moss photograph is not');
    await page.locator('#substances .chip', { hasText: /^None$/ }).click();
    // The picture on show is the hillside, and so is the small picture on "None", by their mean colour in quarters.
    const quarters = (from) => page.evaluate(async (from) => {
      let source = document.getElementById('picture');
      if (from) { source = new Image(); source.src = from; await source.decode(); }
      const small = document.createElement('canvas');
      small.width = 2;
      small.height = 2;
      const context = small.getContext('2d');
      context.imageSmoothingQuality = 'high';
      const middle = document.createElement('canvas'); // down in two steps, so that every pixel counts
      middle.width = 64;
      middle.height = 36;
      middle.getContext('2d').drawImage(source, 0, 0, 64, 36);
      context.drawImage(middle, 0, 0, 2, 2);
      return [...context.getImageData(0, 0, 2, 2).data].filter((_, k) => k % 4 !== 3);
    }, from);
    const hillside = await quarters('scenes/hillside.jpg');
    const off = (a) => Math.max(...a.map((v, k) => Math.abs(v - hillside[k])));
    const deadline = Date.now() + 15000;
    let on = await quarters(null);
    while (off(on) > 16 && Date.now() < deadline) { await page.waitForTimeout(100); on = await quarters(null); }
    assert.ok(off(on) <= 16, `on show ${on}, the hillside ${hillside}`);
    const button = await quarters('profiles/previews/none.jpg');
    assert.ok(off(button) <= 6, `the picture on "None" is ${button}, the hillside ${hillside}`);
    assert.ok(off(await quarters('profiles/previews/moss.jpg')) > 30, 'the check tells the moss from the hillside');
  });
});

test('a first visit by a link that cannot be used opens as a first visit does, with the line that says why', async () => {
  const opened = await openPage(browser, { url: `${site.url}#p=no-such-profile&i=0.5` }, { start: null, tune: false, course: null, flashing: null });
  const { page } = opened;
  try {
    await ready(page);
    await openingVideo(page);
    assert.equal(await page.locator('#app').getAttribute('data-link'), 'ignored');
    assert.equal(await page.locator('#profile-list').inputValue(), 'psilocybin-draft', 'the first profile was chosen for the visitor');
    assert.match(await page.locator('#message').textContent(), /^The settings in this page's address were not used: /);
    await page.locator('#flash-reduce').click();
    await playing(page);
    assert.equal(await page.locator('#message').isVisible(), true, 'the line is there once the notice is gone');
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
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

/**
 * A visit whose opening photograph is held back until `arrive()`, or answered with an error then: a slow connection. `later`
 * gives a visit with the answer to the notice and a profile kept, and a first visit otherwise. The profile is kept at 0, where
 * nothing is drawn over the picture: these tests ask what is on show, and a frame of the profile from a live camera, drawn in
 * software on a slow runner, kept a press on "Stop the camera" waiting past its 15 seconds (CI, 2026-12-23). With `early` the profile that the
 * visit opens with is held back too, so that the page has not come to its opening video yet. (It has asked for the photograph: since PF-05 it does so
 * as it starts.) `body` is given the page, once
 * its buttons are there, and `arrive()`, which lets what was held come and waits for what the page does with it. At the end the
 * line on show is `said`, or there is none, and the hillside is on show only with `scene`.
 */
async function slowVisit(body, { on = browser, later = false, broken = false, early = false, slow = false, init = null, said = null, scene = false } = {}) {
  const memory = () => { try { localStorage.setItem('sensorium.settings', JSON.stringify({ profile: 'psilocybin-draft', intensity: 0, course: 2 })); } catch { /* blocked */ } };
  const opened = await openPage(on, site, { start: null, tune: false, course: null, flashing: later ? 'reduce' : null, init: later ? memory : null });
  const { page } = opened;
  try {
    await ready(page);
    if (init) await page.addInitScript(init);
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    let asked = 0;
    let counting = false; // from the visit itself on
    await page.route('**/scenes/hillside.jpg', async (route) => { asked += 1; await held; if (broken) await route.fulfill({ status: 503, body: 'no' }); else await route.continue(); });
    const profiles = [];
    let readAgain;
    const secondRead = new Promise((resolve) => { readAgain = resolve; });
    if (slow) await page.route('**/profiles/*-draft.json', async (route) => { await new Promise((next) => { setTimeout(next, 1500); }); await route.continue(); });
    if (early) {
      await page.route('**/profiles/*-draft.json', async (route) => { // each is read once for the list, and one a second time to open with
        const again = profiles.includes(route.request().url());
        profiles.push(route.request().url());
        if (again) { if (counting) readAgain(); await held; }
        await route.continue();
      });
    }
    await page.goto('about:blank');
    opened.problems.length = 0; // a request of the first load ended by leaving it
    profiles.length = 0;
    counting = true;
    await page.goto(site.url);
    await ready(page);
    assert.equal(await page.locator('#flash-notice').isVisible(), !later);
    await body(page, async () => {
      while (!asked) await page.waitForTimeout(50);
      if (early) await secondRead; // the profile the visit opens with is asked for, however late the first reading of the list came, and still on its way
      const answered = page.waitForResponse((response) => response.url().endsWith('/scenes/hillside.jpg'));
      release();
      await (await answered).finished();
      await page.waitForTimeout(early ? 2000 : 1200); // time for the photograph to be decoded and shown, were it still to be
    });
    assert.deepEqual([await page.locator('#status').getAttribute('data-state'), await page.locator('#status').isVisible()], ['ready', false], await page.locator('#status').textContent());
    const line = page.locator('#message');
    assert.equal(await line.isVisible() ? await line.textContent() : null, said, 'the line on show');
    assert.equal(await page.locator('#test-video-note').isVisible(), scene, scene ? 'the hillside is on show' : 'the hillside is not what is on show');
    assert.deepEqual(opened.problems.filter((line) => !(broken && line.includes('503'))), [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
}

const sizeOnShow = (page) => page.evaluate(() => { const canvas = document.getElementById('picture'); return [canvas.width, canvas.height]; });
/** Waits until something is drawn on the canvas. */
const showsSomething = (page) => page.waitForFunction(() => {
  const small = new OffscreenCanvas(8, 8).getContext('2d');
  small.drawImage(document.getElementById('picture'), 0, 0, 8, 8);
  return small.getImageData(0, 0, 8, 8).data.some((v, k) => k % 4 !== 3 && v > 20);
});

/** Leaves the browser's own question about the camera open until the test answers it, with `__allow()` or `__refuse()`. */
function question() {
  const real = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
  if (!real) return;
  navigator.mediaDevices.getUserMedia = (wish) => new Promise((resolve, reject) => {
    window.__allow = () => real(wish).then(resolve, reject);
    window.__refuse = () => reject(new DOMException('refused for a test', 'NotAllowedError'));
  });
}
const cameraOn = (page) => page.waitForFunction(() => document.getElementById('camera').getAttribute('aria-pressed') === 'true', null, { timeout: 20000 });

/** Runs `body` with a browser whose camera is the browser's own test picture. */
async function withCamera(body) {
  const on = await chromium.launch({ args: [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  try {
    await body(on);
  } finally {
    await on.close();
  }
}

for (const later of [false, true]) {
  const visit = later ? 'a later visit' : 'a first visit';

  test(`${visit}: a picture chosen while the opening photograph is on its way is kept, and nothing is said`, async () => {
    for (const broken of [false, true]) { // the photograph comes, or cannot be read
      await slowVisit(async (page, arrive) => {
        await page.locator('#picture-file').setInputFiles(path.join(WEB, 'tests/rate-set-24/parity.png'));
        await showsSomething(page);
        const own = await sizeOnShow(page);
        await arrive();
        assert.deepEqual(await sizeOnShow(page), own, 'the picture chosen is still on show');
        assert.equal(await page.locator('#position').isVisible(), false, 'a photo has no position (it has a play button, WB-66)');
      }, { later, broken });
    }
  });

  test(`${visit}: a video chosen while the opening photograph is on its way is kept, waiting on its first frame`, async () => {
    const clip = await makeClip(browser, { seconds: 1 });
    await slowVisit(async (page, arrive) => {
      await chooseClip(page, clip);
      await page.locator('#preview-size').waitFor({ state: 'attached' });
      await page.waitForFunction(() => Boolean(window.sensorium.videoElement()));
      await arrive();
      assert.deepEqual(await sizeOnShow(page), [160, 90], 'the video chosen is still on show');
      assert.equal(await page.locator('#play').textContent(), 'Play', 'and it was not started for the visitor');
    }, { later });
  });

  test(`${visit}: the camera asked for while the opening photograph is on its way comes once it is allowed, and what it is stopped for is the hillside`, async () => {
    await withCamera(async (on) => {
      await slowVisit(async (page, arrive) => {
        await useOwn(page, '#camera');
        await page.waitForFunction(() => Boolean(window.__allow));
        await arrive();
        assert.equal(await page.locator('#camera').getAttribute('aria-pressed'), 'false');
        assert.equal(await page.locator('#status').getAttribute('data-state'), 'ready', await page.locator('#status').textContent());
        await page.evaluate(() => window.__allow());
        await cameraOn(page);
      }, { on, later, init: question });
      // Allowed before the photograph comes, it is what was on show first: there is no picture from before it to go back to.
      await slowVisit(async (page, arrive) => {
        await useOwn(page, '#camera');
        await page.waitForFunction(() => Boolean(window.__allow));
        await page.evaluate(() => window.__allow());
        await cameraOn(page);
        await arrive();
        assert.equal(await page.locator('#camera').getAttribute('aria-pressed'), 'true', 'the photograph did not take its place');
        await useOwn(page, '#camera');
        await sceneShown(page, 'hillside');
        await showsSomething(page);
      }, { on, later, init: question, scene: true });
    });
  });

  test(`${visit}: a file that cannot be read, chosen while the opening photograph is on its way, leaves the visit to open as it would have`, async () => {
    for (const broken of [false, true]) { // on the hillside, or on the sample picture where the photograph cannot be read
      await slowVisit(async (page, arrive) => {
        await page.locator('#picture-file').setInputFiles({ name: 'mine.heic', mimeType: 'image/heic', buffer: Buffer.from('not a picture this browser reads') });
        await page.locator('#message').waitFor({ state: 'visible' });
        await arrive();
        await showsSomething(page);
        if (!broken && later) await playing(page);
        else if (!broken) assert.equal(await page.locator('#play').textContent(), 'Play', 'it waits for the answer to the notice');
      }, { later, broken, said: 'This file could not be read as a picture.', scene: !broken, slow: true }); // the profile the visit opens with comes after the line, and does not take it away
    }
  });

  test(`${visit}: a camera refused after the opening photograph came leaves the hillside, or the sample picture, on show`, async () => {
    for (const broken of [false, true]) {
      await slowVisit(async (page, arrive) => {
        await useOwn(page, '#camera');
        await page.waitForFunction(() => Boolean(window.__refuse));
        await arrive();
        await showsSomething(page); // while the browser still asks
        await page.evaluate(() => window.__refuse());
        await page.locator('#message').waitFor({ state: 'visible' });
        await showsSomething(page);
      }, { later, broken, init: question, said: 'The camera was not allowed, so the picture is as it was.', scene: !broken });
    }
  });

  test(`${visit}: a picture or the camera chosen before the page comes to its opening video is kept, and nothing is said`, async () => {
    await slowVisit(async (page, arrive) => {
      await page.locator('#picture-file').setInputFiles(path.join(WEB, 'tests/rate-set-24/parity.png'));
      await showsSomething(page);
      const own = await sizeOnShow(page);
      await arrive();
      assert.deepEqual(await sizeOnShow(page), own, 'the picture chosen is still on show');
      assert.equal(await page.locator('#position').isVisible(), false);
    }, { later, early: true });
    await withCamera(async (on) => {
      await slowVisit(async (page, arrive) => {
        await useOwn(page, '#camera');
        await page.waitForFunction(() => Boolean(window.__allow));
        await arrive();
        await page.evaluate(() => window.__allow());
        await cameraOn(page);
      }, { on, later, early: true, init: question });
    });
  });
}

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
