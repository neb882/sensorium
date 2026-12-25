// PF-05: the page is there from the first paint. With `app.js` held back for 3 seconds, as a slow line holds it:
//   - The flash notice is up over the opening video's first frame, with the focus it has always had, and every part of the page is at the
//     place it has once the page can act, to a pixel, on a phone and on a desktop. What cannot be used yet is inert.
//   - An answer given then is kept: the notice goes, the plain picture stands, a line says what is awaited, and the page plays as soon as it
//     can, with no other press, as a first visit. A later visit sees no notice.
//   - Where the page cannot draw, all but its top is hidden again and the line says why.
//   - `first.jpg` is the hillside's first frame, and `first.js` asks for the modules `app.js` imports, no more and no less.
// Every draft is answered with a light profile: nothing here judges one. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { listedModules, moduleGraph } from '../../tools/first_visit.mjs';

const LIGHT = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A visit whose `app.js` comes only once `arrive()` is called. `flashing` is an answer kept from an earlier visit, null for a first one. */
async function held(body, { width = 390, height = 844, flashing = null, reduced = false, memory = null, init = null } = {}) {
  let arrive;
  const waits = new Promise((resolve) => { arrive = resolve; });
  const wrapped = {
    async newPage(options) {
      const page = await browser.newPage(options);
      await page.route('**/profiles/*-draft.json', (route) => route.fulfill({ json: { ...LIGHT, name: path.basename(new URL(route.request().url()).pathname, '.json') } }));
      await page.route('**/app.js', async (route) => { await waits; await route.continue(); });
      if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
      if (memory) await page.addInitScript((kept) => { localStorage.setItem('sensorium.settings', JSON.stringify(kept)); }, memory);
      const go = page.goto.bind(page);
      page.goto = (url) => go(url, { waitUntil: 'commit' }); // the page's own load waits for app.js
      return page;
    },
  };
  const opened = await openPage(wrapped, site, { width, height, flashing, tune: false, course: null, start: null, init });
  const { page } = opened;
  try {
    await page.waitForFunction(() => { const first = document.getElementById('first'); return first?.complete && first.naturalWidth > 0 && document.readyState !== 'loading'; });
    await body(page, arrive, opened);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    arrive();
    await page.close();
  }
}

const PARTS = ['#first', '#frame', '#flash-made', '#flash-reduce', '#preview-note', '#test-video-note', '#substances', '#substances .chip:last-child', '#intensity', '#own-open', '#save-open', '#tune-open', '#about-open'];
/** Where the parts of the page are, in pixels of the page; `#first` is the canvas once it is gone. */
const places = (page) => page.evaluate((parts) => {
  window.__places ??= () => Object.fromEntries(parts.map((selector) => {
    const box = document.querySelector(selector === '#first' ? '#first, #picture:not(:has(~ #first))' : selector).getBoundingClientRect();
    return [selector, [box.left, box.top + scrollY, box.width, box.height]];
  }));
  return window.__places();
}, PARTS);
const names = (page) => page.evaluate(() => [...document.querySelectorAll('#substances .chip')].map((chip) => [chip.dataset.profile, chip.textContent, chip.getAttribute('aria-pressed')]));
/** The opening video is on the canvas and the profile is chosen. */
const opened = (page) => page.waitForFunction(() => Number(document.getElementById('picture').dataset.unanswered || document.getElementById('picture').dataset.draws) >= 1 && !document.getElementById('app').dataset.starting, null, { timeout: 45000 });

for (const [width, height] of [[390, 844], [1280, 800]]) {
  test(`at ${width} by ${height} the notice and the first picture are there while app.js is on its way, and nothing moves as it comes`, { timeout: 90000 }, async () => {
    await held(async (page, arrive) => {
      const seen = await page.evaluate(() => {
        const on = (id) => { const box = document.getElementById(id).getBoundingClientRect(); return box.width > 0 && box.height > 0; };
        return { sensorium: typeof window.sensorium, notice: on('flash-notice'), first: on('first'), focus: document.activeElement?.id, inert: ['about-open', 'substances', 'intensity', 'own-open', 'compare'].map((id) => Boolean(document.getElementById(id).closest('[inert]'))), free: Boolean(document.getElementById('flash-made').closest('[inert]')) };
      });
      assert.deepEqual(seen, { sensorium: 'undefined', notice: true, first: true, focus: 'flash-notice-title', inert: [true, true, true, true, true], free: false });
      const [was, called] = [await places(page), await names(page)];
      await page.locator('#flash-reduce').focus(); // where the visitor is as the page comes
      // Every frame from here on is looked at, so that a part that goes and comes back is seen too.
      await page.evaluate((first) => {
        window.__moved = {};
        const step = () => {
          for (const [selector, box] of Object.entries(window.__places())) window.__moved[selector] = Math.max(window.__moved[selector] ?? 0, ...box.map((v, k) => Math.abs(v - first[selector][k])));
          requestAnimationFrame(step);
        };
        step();
      }, was);
      // The profile the visit opens with is held back for a moment once the page can act, as a slow line holds it.
      await page.route('**/profiles/psilocybin-draft.json', async (route) => {
        if (await page.locator('#status').getAttribute('data-state')) await page.waitForTimeout(500);
        await route.fallback();
      });
      await page.waitForTimeout(500);
      arrive();
      await ready(page);
      await opened(page);
      await page.waitForTimeout(100);
      const moved = await page.evaluate(() => window.__moved);
      assert.deepEqual(Object.keys(moved), PARTS);
      assert.deepEqual(Object.entries(moved).filter(([, off]) => off > 1), [], 'the parts that moved, and by how many pixels');
      assert.deepEqual(await names(page), called, 'the names on the buttons are those the page gives them');
      assert.deepEqual(called.map(([, name]) => name), ['Psilocybin', 'LSD', 'DMT', 'Deliriants', 'Ketamine', 'None']);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'flash-reduce', 'the page did not take the focus a second time');
      assert.equal(await page.locator('#first').count(), 0, 'the canvas shows the picture now');
      assert.equal(await page.evaluate(() => document.querySelectorAll('[inert]').length), 0, 'everything can be used');
      await page.locator('#flash-made').click();
      await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws) >= 3);
    }, { width, height });
  });
}

test('an answer given before the page can act is kept: the notice goes, the plain picture stands, and the video plays with no other press; a later visit sees no notice', { timeout: 90000 }, async () => {
  await held(async (page, arrive) => {
    await page.locator('#flash-made').click();
    const stands = await page.evaluate(() => ({ notice: document.getElementById('flash-notice').hidden, first: document.getElementById('first').getBoundingClientRect().height > 0, line: document.getElementById('status').textContent, seen: document.getElementById('status').getBoundingClientRect().height > 0 }));
    assert.deepEqual(stands, { notice: true, first: true, line: 'Getting the effects ready.', seen: true });
    const was = await places(page);
    arrive();
    await ready(page);
    await page.waitForFunction(() => document.getElementById('play').dataset.playing === 'true', null, { timeout: 45000 });
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws) >= 3);
    const now = await places(page);
    for (const selector of ['#frame', '#substances', '#intensity', '#own-open']) assert.ok(was[selector].every((v, k) => Math.abs(v - now[selector][k]) <= 1), `${selector}: ${was[selector]} and ${now[selector]}`);
    assert.deepEqual(await page.evaluate(() => [localStorage.getItem('sensorium.flashing'), document.getElementById('app').dataset.flashMode, document.getElementById('profile-list').value, localStorage.getItem('sensorium.settings')]), ['made', 'made', 'psilocybin-draft', null], 'it is a first visit, answered');
    assert.equal(await page.locator('#status').isVisible(), false);
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => document.getElementById('play').dataset.playing === 'true', null, { timeout: 45000 });
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
  });
});

test('with reduced motion "Reduce flashing" has the focus and Escape answers before the page can act; without, Escape does not', { timeout: 90000 }, async () => {
  await held(async (page, arrive) => {
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'flash-reduce');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
    arrive();
    await ready(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws) >= 1, null, { timeout: 45000 });
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'reduce');
    assert.equal(await page.locator('#play').textContent(), 'Play', 'it waits for Play');
  }, { reduced: true });
  await held(async (page) => {
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#flash-notice').isVisible(), true);
  });
});

test('a later visit has no notice from the first paint, and one that chose "None" has its layout from there too', { timeout: 90000 }, async () => {
  await held(async (page, arrive) => {
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
    assert.equal(await page.locator('#status').textContent(), 'Starting.');
    const was = await places(page);
    assert.equal(await page.locator('#intensity').isVisible(), false);
    arrive();
    await ready(page);
    await opened(page);
    const now = await places(page);
    for (const selector of ['#frame', '#substances', '#own-open']) assert.ok(was[selector].every((v, k) => Math.abs(v - now[selector][k]) <= 1), `${selector}: ${was[selector]} and ${now[selector]}`);
    assert.equal(await page.locator('#substances .chip[aria-pressed="true"]').textContent(), 'None');
  }, { flashing: 'made', memory: { profile: '', intensity: 0.5, rise: 'third', fall: 'third', course: 2 } });
});

test('where the page cannot draw, everything but its top goes and the line says why', { timeout: 60000 }, async () => {
  await held(async (page, arrive) => {
    await page.locator('#flash-made').click();
    arrive();
    await page.waitForSelector('#status[data-state="cannot-draw"]');
    assert.deepEqual([await page.locator('#app').isVisible(), await page.locator('#status').isVisible()], [false, true]);
    assert.match(await page.locator('#status').innerText(), /This browser cannot draw this page/);
  }, { init: () => { HTMLCanvasElement.prototype.getContext = () => null; } });
});

test('first.jpg is the first frame of the hillside\'s video, and small', { timeout: 60000 }, async () => {
  assert.ok(fs.statSync(path.join(WEB, 'first.jpg')).size < 40000);
  const { page } = await openPage(browser, site);
  try {
    await ready(page);
    const worst = await page.evaluate(async () => {
      const picture = new Image();
      picture.src = 'first.jpg';
      await picture.decode();
      const context = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }).getContext('2d');
      context.drawImage(picture, 0, 0);
      const mine = context.getImageData(0, 0, 640, 360).data;
      const means = (data) => {
        const sums = new Map();
        for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) for (let k = 0; k < 3; k++) { // blocks of 64 by 64 pixels, the lowest of 64 by 40
          const key = `${y >> 6} ${x >> 6} ${k}`;
          const [sum, count] = sums.get(key) ?? [0, 0];
          sums.set(key, [sum + data[(y * 640 + x) * 4 + k], count + 1]);
        }
        return new Map([...sums].map(([key, [sum, count]]) => [key, sum / count]));
      };
      const [a, b, moss] = [mine, (await window.sensorium.testFrame(0, 'hillside')).data, (await window.sensorium.testFrame(0)).data].map(means);
      const most = (other) => Math.max(...[...a].map(([key, mean]) => Math.abs(mean - other.get(key))));
      return { size: [picture.naturalWidth, picture.naturalHeight], hillside: most(b), moss: most(moss) };
    });
    assert.deepEqual(worst.size, [640, 360]);
    assert.ok(worst.hillside <= 4, `a block is ${worst.hillside} levels off: node tools/page_previews.mjs first`);
    assert.ok(worst.moss > 30, 'the check tells the moss from it');
  } finally {
    await page.close();
  }
});

test('first.js asks for every module that app.js imports and theirs, and for no other', () => {
  const [listed, graph] = [listedModules(), moduleGraph()];
  const missing = graph.filter((file) => !listed.includes(file));
  const extra = listed.filter((file) => !graph.includes(file));
  assert.deepEqual({ missing, extra }, { missing: [], extra: [] }, 'the list in web/first.js is out of date. Run: node tools/first_visit.mjs --modules');
  assert.deepEqual(listed, graph);
  assert.ok(graph.length > 100 && graph.includes('lib/seed.js') && graph.includes('effects/geometry.js'), `${graph.length} modules`);
});

test('every module the browser reads at the start is in the list', { timeout: 60000 }, async () => {
  const { page, requests } = await openPage(browser, site);
  try {
    await ready(page);
    const read = new Set(requests.map((url) => new URL(url).pathname.slice(1)).filter((file) => file.endsWith('.js')));
    for (const file of ['app.js', 'first.js']) read.delete(file);
    const worker = [...read].filter((file) => !listedModules().includes(file));
    assert.deepEqual(worker.filter((file) => file !== 'lib/sound/worker.js'), []);
    assert.deepEqual(listedModules().filter((file) => !read.has(file)), []);
  } finally {
    await page.close();
  }
});
