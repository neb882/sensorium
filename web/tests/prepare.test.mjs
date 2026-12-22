// WB-61: effects made ready before they are drawn (lib/prepare.js). Proved here: behind the flash notice every effect of the
// opening profile is drawn once out of sight, then those of the other profiles, while the canvas stays the video's own first
// frame and nothing counts as drawn; answering stops it; a later visit prepares for a moment and then plays; and a render on a
// page that has prepared is the same bytes as on one that has not. How much sooner the page answers is not judged: no test here
// reads a clock.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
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

const profileOf = (name) => JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8'));
const sizeOf = (profile) => profile.effects.length + (profile.closed?.effects?.length ?? 0);
const prepared = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.prepared || 0));

/** A first visit, its notice up and its video's first frame shown. */
async function firstVisit(body) {
  const opened = await openPage(browser, site, { flashing: null, tune: false, course: null, start: null });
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
  await later.page.locator('#play').click();
  const still = await openPage(browser, site, { tune: false });
  await ready(still.page);
  assert.equal(await prepared(still.page), 0, 'a page that opens on the still picture makes none ready');
  for (const name of ['psilocybin-draft', 'ketamine-draft']) assert.equal(await renderOf(later.page, name), await renderOf(still.page, name), name);
  assert.deepEqual([...later.problems, ...still.problems], []);
  await later.page.close();
  await still.page.close();
});
