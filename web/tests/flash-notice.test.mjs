// FL-07: the flash notice of a first visit, and its two modes. A fresh visit shows the notice over the picture and draws the
// input unchanged behind it; "Show as made" draws a profile as it is tuned, within 2 levels of the Python render; "Reduce
// flashing" softens as the guard does (guard-opt-in.test.mjs holds the softening itself); a second visit asks nothing. With
// reduced motion set, "Reduce flashing" has the focus and Escape answers it; without, Escape leaves the notice up.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { serve, launch, openPage, ROOT, tempFolder, uv, readPng } from './support.mjs';
import { ready, compare } from './pagetools.mjs';
import { lastPicture } from './uitools.mjs';
import { chooseClip } from './videotools.mjs';
import { greyClip } from './guardtools.mjs';

let site, browser, folder, grey;

before(async () => {
  site = await serve();
  browser = await launch();
  folder = tempFolder('flash-notice');
  grey = await greyClip(browser, 0.5, { seconds: 3 });
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A fresh visit, the notice unanswered. `reduced` emulates a device that asks for reduced motion. */
async function fresh(body, { reduced = false } = {}) {
  const opened = await openPage(browser, site, { flashing: null });
  const { page } = opened;
  try {
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    if (reduced) await page.reload();
    await ready(page);
    await page.locator('#flash-notice').waitFor({ state: 'visible' });
    await body(page);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
}

/** The picture on the canvas, read back as RGB. */
async function canvasRgb(page) {
  const got = await page.evaluate(() => {
    const canvas = document.getElementById('picture');
    const reader = document.createElement('canvas');
    reader.width = canvas.width;
    reader.height = canvas.height;
    const context = reader.getContext('2d', { willReadFrequently: true });
    context.drawImage(canvas, 0, 0);
    const data = context.getImageData(0, 0, reader.width, reader.height).data;
    const rgb = new Uint8Array(reader.width * reader.height * 3);
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3) { rgb[j] = data[i]; rgb[j + 1] = data[i + 1]; rgb[j + 2] = data[i + 2]; }
    let text = '';
    for (let i = 0; i < rgb.length; i += 8192) text += String.fromCharCode(...rgb.subarray(i, i + 8192));
    return { width: reader.width, height: reader.height, base64: btoa(text) };
  });
  return { width: got.width, height: got.height, rgb: new Uint8Array(Buffer.from(got.base64, 'base64')) };
}

const sample = () => readPng(path.join(ROOT, 'web', 'sample.png'));

test('a fresh visit shows the notice, with two buttons, and draws the input unchanged behind it, with no effect drawn', async () => {
  await fresh(async (page) => {
    assert.equal(await page.locator('#flash-notice h2').textContent(), 'This can flash');
    assert.match(await page.locator('#flash-notice').textContent(), /flash and flicker.*photosensitive epilepsy.*reduced flashing/s);
    assert.equal(await page.locator('#flash-made').isVisible(), true);
    assert.equal(await page.locator('#flash-reduce').isVisible(), true);
    const made = await page.locator('#flash-made').boundingBox();
    const reduce = await page.locator('#flash-reduce').boundingBox();
    assert.ok(Math.abs(made.width - reduce.width) < 1 && Math.abs(made.height - reduce.height) < 1, 'the two buttons are of one size');
    assert.equal(await page.locator('#flash-mode-group').isVisible(), false, 'the list shows once the notice is answered');
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.unanswered || 0) >= 1, null, { timeout: 20000 });
    assert.equal(await page.locator('#picture').getAttribute('data-draws'), null, 'nothing is drawn through the effects');
    const behind = await canvasRgb(page);
    const input = sample();
    const difference = compare(behind, input);
    assert.equal(difference.max, 0, `behind the notice the picture is the input as it is (largest difference ${difference.max})`);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), null, 'nothing is kept before an answer');
  });
});

test('nothing plays behind the notice: the play button and the space key leave a video paused', async () => {
  await fresh(async (page) => {
    await chooseClip(page, grey, 'grey.webm');
    await page.locator('#transport').waitFor({ state: 'visible' });
    await page.locator('#play').click({ force: true });
    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
    assert.equal(await page.locator('#play').textContent(), 'Play', 'still paused');
    assert.equal(await page.locator('#picture').getAttribute('data-draws'), null, 'and nothing drawn through the effects');
  });
});

test('"Show as made" draws a profile within 2 levels of the Python render, keeps the answer and does not ask again', async () => {
  await fresh(async (page) => {
    await page.locator('#flash-made').click();
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
    assert.equal(await page.locator('#flash-mode').inputValue(), 'made');
    await page.locator('#profile-list').selectOption('ketamine');
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 2, null, { timeout: 20000 });
    await page.waitForFunction(() => document.getElementById('intensity-value').textContent === '0.50');
    await page.waitForTimeout(300);
    const drawn = await lastPicture(page);
    const out = path.join(folder, 'made.png');
    uv(['sensorium', 'render', path.join(ROOT, 'web', 'sample.png'), '-p', path.join(ROOT, 'web', 'profiles', 'ketamine.json'), '-i', '0.5', '-o', out]);
    const difference = compare(drawn, readPng(out));
    assert.ok(difference.max <= 2, `the page is within 2 levels of the Python render (largest ${difference.max})`);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'made');
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    assert.equal(await page.locator('#flash-notice').isVisible(), false, 'a second visit asks nothing');
    assert.equal(await page.locator('#flash-mode').inputValue(), 'made');
  });
});

test('"Reduce flashing" runs the guard: the answer is kept, and the list changes it', async () => {
  await fresh(async (page) => {
    await page.locator('#flash-reduce').click();
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'reduce');
    assert.equal(await page.locator('#app').getAttribute('data-flash-mode'), 'reduce');
    await page.locator('#flash-mode').selectOption('made');
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'made');
    assert.equal(await page.locator('#app').getAttribute('data-flash-mode'), 'made');
  });
});

test('without reduced motion, Escape leaves the notice up', async () => {
  await fresh(async (page) => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#flash-notice').isVisible(), true);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), null);
  });
});

test('with reduced motion, "Reduce flashing" has the focus and Escape answers it', async () => {
  await fresh(async (page) => {
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'flash-reduce');
    await page.keyboard.press('Escape');
    await page.locator('#flash-notice').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'reduce');
    assert.equal(await page.locator('#flash-mode').inputValue(), 'reduce');
  }, { reduced: true });
});

test('the notice can be answered by keyboard: Tab reaches both buttons and Enter answers', async () => {
  await fresh(async (page) => {
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => document.activeElement?.id);
    assert.equal(first, 'flash-made', `Tab from the notice's heading reaches "Show as made" (it reached ${first})`);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'flash-reduce');
    await page.keyboard.press('Enter');
    await page.locator('#flash-notice').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#flash-mode').inputValue(), 'reduce');
  });
});
