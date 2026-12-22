// WB-60: the page's own scenes. "Use your own" also offers three to start from: a burnt hillside (what
// every visit opens on, WB-62: `opening.test.mjs`), the moss path (the test video as it was before) and a bedroom. Proved here: each loads by its button, says where it comes from, is marked as the one on
// show, and draws its own photograph; a scene chosen while another plays goes on playing; only the moss has the lights; the two pictures are fetched only when they are needed;
// stopping the camera goes back to the scene that was on show; a saved video is of the scene on show; `web/scenes/SOURCES.md`
// and About name each picture's source.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve, launch, openPage, useOwn, BROWSER_FLAGS, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { findFfmpeg, decodeWebm, saveAndWait, download } from './savetools.mjs';

let site, browser, folder;

before(async () => {
  site = await serve();
  browser = await launch();
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'places-'));
});
after(async () => {
  await browser?.close();
  await site?.close();
  fs.rmSync(folder, { recursive: true, force: true });
});

const OTHERS = { room: /National Park Service.*public domain/, hillside: /archive\.org, CC0 1\.0/ };

/** Opens the page with no profile, and closes it with no console error. */
async function visit(body, options = {}) {
  const opened = await openPage(options.browser ?? browser, site, { tune: false });
  try {
    await ready(opened.page);
    await body(opened.page, opened);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await opened.page.close();
  }
}

/** The mean red, green and blue of frame `i` of a place's clip, by the page's own module, and whether the lights are in it. */
const frameOf = (page, place, i) => page.evaluate(async ([place, i]) => {
  const clip = await import('./lib/test-clip.js');
  const photo = await clip.readPhoto(place);
  const made = new clip.FrameMaker(photo, clip.PLACES[place].lights).bytes(i);
  const bare = clip.frameAt(photo, clip.WIDTH, clip.HEIGHT, 'test-video', i / clip.FPS);
  const mean = [0, 0, 0];
  let lit = 0;
  for (let o = 0; o < made.length; o += 4) for (let k = 0; k < 3; k++) { mean[k] += made[o + k]; if (made[o + k] !== bare[o + k]) lit += 1; }
  return { mean: mean.map((v) => v / (made.length / 4)), lit };
}, [place, i]);

/** The mean colour of the picture on show, with no profile. */
const shown = (page) => page.evaluate(() => {
  const small = document.createElement('canvas');
  small.width = 64;
  small.height = 36;
  const context = small.getContext('2d');
  context.drawImage(document.getElementById('picture'), 0, 0, 64, 36);
  const data = context.getImageData(0, 0, 64, 36).data;
  const mean = [0, 0, 0];
  for (let o = 0; o < data.length; o += 4) for (let k = 0; k < 3; k++) mean[k] += data[o + k] / (64 * 36);
  return mean;
});

const near = (a, b, within) => a.every((v, k) => Math.abs(v - b[k]) <= within);

test('each scene loads by its button, is marked, says its source and is the picture on show; its file is fetched only when the choices are open', async () => {
  await visit(async (page, { requests }) => {
    await page.locator('#substances .chip', { hasText: /^None$/ }).click();
    assert.ok(!requests.some((url) => url.includes('/scenes/')), 'the scenes are not fetched before "Use your own" is opened');
    for (const [place, source] of Object.entries(OTHERS)) {
      const button = page.locator(`#places [data-place="${place}"]`);
      await useOwn(page, `#places [data-place="${place}"]`);
      await page.waitForFunction((name) => document.querySelector(`#places [data-place="${name}"]`).getAttribute('aria-pressed') === 'true', place);
      assert.equal(await page.locator('#places [aria-pressed="true"]').count(), 1, 'one scene is marked');
      assert.match(await page.locator('#test-video-note').textContent(), source);
      assert.ok((await button.boundingBox()).height >= 40);
      const { mean, lit } = await frameOf(page, place, 0);
      assert.equal(lit, 0, `${place} has no lights`);
      const deadline = Date.now() + 15000;
      let on = await shown(page);
      while (!near(on, mean, 6) && Date.now() < deadline) { await page.waitForTimeout(100); on = await shown(page); }
      assert.ok(near(on, mean, 6), `${place}: on show ${on.map(Math.round)}, its frame ${mean.map(Math.round)}`);
    }
    assert.ok((await frameOf(page, 'moss', 0)).lit > 1000, 'the moss path keeps its lights');
    assert.equal(await page.locator('#play').textContent(), 'Play', 'a scene chosen while nothing plays waits on its first frame');
    await page.locator('#play').click();
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
    await useOwn(page, '#test-video');
    await page.waitForFunction(() => /W\.carter/.test(document.getElementById('test-video-note').textContent));
    assert.equal(await page.locator('#places [aria-pressed="true"]').getAttribute('data-place'), 'moss');
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause' && Number(document.getElementById('position').value) > 0.2, null, { timeout: 15000 });
  });
});

test('stopping the camera goes back to the scene that was on show', async () => {
  const withCamera = await chromium.launch({ args: [...BROWSER_FLAGS, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  try {
    await visit(async (page) => {
      await useOwn(page, '#places [data-place="room"]');
      await page.waitForFunction(() => document.querySelector('#places [data-place="room"]').getAttribute('aria-pressed') === 'true');
      await useOwn(page, '#camera');
      await page.waitForFunction(() => document.getElementById('camera').getAttribute('aria-pressed') === 'true', null, { timeout: 20000 });
      assert.equal(await page.locator('#places [aria-pressed="true"]').count(), 0, 'no scene is marked while the camera shows');
      await page.locator('#camera').click();
      await page.waitForFunction(() => document.querySelector('#places [data-place="room"]').getAttribute('aria-pressed') === 'true', null, { timeout: 20000 });
      assert.match(await page.locator('#test-video-note').textContent(), OTHERS.room);
    }, { browser: withCamera });
  } finally {
    await withCamera.close();
  }
});

test('a saved video is of the scene on show', async () => {
  await visit(async (page) => {
    await page.locator('#substances .chip', { hasText: /^None$/ }).click();
    await useOwn(page, '#places [data-place="room"]');
    await page.waitForFunction(() => document.querySelector('#places [data-place="room"]').getAttribute('aria-pressed') === 'true');
    await page.locator('#save-open').click();
    const ended = await saveAndWait(page);
    assert.equal(ended.state, 'done', ended.words);
    const file = path.join(folder, 'room.webm');
    await download(page, file);
    const saved = decodeWebm(findFfmpeg(), file, path.join(folder, 'room'));
    assert.equal(saved.count, 240);
    const { mean } = await frameOf(page, 'room', 0);
    const first = [0, 0, 0];
    saved.rgb[0].forEach((v, at) => { first[at % 3] += v / (saved.rgb[0].length / 3); });
    assert.ok(near(first, mean, 6), `the first saved frame's mean is ${first.map(Math.round)}, the room's ${mean.map(Math.round)}`);
  });
});

test('each scene\'s source is written down: SOURCES.md has its file, address and licence, and About has its address', () => {
  const sources = fs.readFileSync(path.join(ROOT, 'web/scenes/SOURCES.md'), 'utf8');
  const about = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  const files = fs.readdirSync(path.join(ROOT, 'web/scenes')).filter((name) => name !== 'SOURCES.md').sort();
  assert.deepEqual(files, ['hillside.jpg', 'room.jpg']);
  for (const name of files) {
    const row = sources.split('\n').find((line) => line.startsWith(`| \`${name}\``));
    assert.ok(row, `${name} has a row`);
    const address = /https:\/\/archive\.org\/details\/[\w-]+/.exec(row);
    assert.ok(address, `${name}'s row has its address`);
    assert.match(row, /creativecommons\.org\/publicdomain/);
    assert.ok(about.replaceAll('<wbr>', '').includes(address[0].replace('https://', '')), `About has ${address[0]}`);
  }
});
