// The Save panel of the main row (the owner's asks of 2026-12-04): "Save" stands beside "Use your own" and "Tune", and opens
// a panel with "Save picture", "Save video", a size and a file choice, without Tune being opened. A picture is saved as a PNG,
// or as a JPEG at a smaller size; a video at a smaller size and as a smaller file has every frame of the full save. A save
// goes on with the panel closed, the button says so, and the panel opens when it ends. The clip and the picture are made
// at test time in the test browser. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, setSlider } from './uitools.mjs';
import { makeClip, loadClip } from './videotools.mjs';
import { findFfmpeg, decodeWebm, saveAndWait, download } from './savetools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser, folder, ffmpeg, clip, picture;

before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('save-panel');
  site = await serve();
  browser = await launch();
  clip = await makeClip(browser, { width: 640, height: 480, seconds: 1 });
  // A picture of 800 by 600, bands of colour, as a PNG.
  const page = await browser.newPage();
  try {
    await page.goto('about:blank');
    const base64 = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 600;
      const context = canvas.getContext('2d');
      for (let i = 0; i < 40; i++) {
        context.fillStyle = `hsl(${i * 9}, 60%, ${30 + (i % 5) * 10}%)`;
        context.fillRect(i * 20, 0, 20, 600);
      }
      return canvas.toDataURL('image/png').split(',')[1];
    });
    picture = Buffer.from(base64, 'base64');
  } finally {
    await page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, Tune and the Save panel closed as a visitor finds them, that must end with no console errors. */
function pageTest(name, body, timeout = 240000) {
  test(name, { timeout }, async () => {
    const opened = await openAndWait(browser, site, openPage, { tune: false });
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** Presses `selector` and gives the file the page then hands over: its suggested name and its bytes. */
async function saved(page, selector, file) {
  const [got] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  await got.saveAs(file);
  return { name: got.suggestedFilename(), bytes: fs.readFileSync(file) };
}

/** The size of a picture file, as the browser reads it. */
function sizeOf(page, bytes, type) {
  return page.evaluate(async ({ base64, type }) => {
    const blob = new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type });
    const bitmap = await createImageBitmap(blob);
    return [bitmap.width, bitmap.height];
  }, { base64: bytes.toString('base64'), type });
}

pageTest('"Save" stands in the main row: it opens a panel with "Save picture" while Tune stays closed, the picture is saved as a PNG, and a second press closes the panel', async (page) => {
  assert.equal(await page.locator('#tune').isVisible(), false, 'Tune is closed');
  const row = page.locator('.actions button');
  assert.deepEqual((await row.allTextContents()).map((words) => words.trim()), ['Use your own', 'Save', 'Tune']);
  assert.equal(await page.locator('#saving').isVisible(), false, 'the panel is closed until it is asked for');
  await page.locator('#save-open').click();
  assert.equal(await page.locator('#save-open').getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#save').isVisible(), true, '"Save picture" is on show');
  assert.equal(await page.locator('#save-video').isVisible(), false, 'a picture has no "Save video"');
  assert.equal(await page.locator('#tune').isVisible(), false, 'and Tune is still closed');
  assert.equal(await page.locator('#save-size').isVisible(), false, 'the sample picture, 192 high, has no smaller size');
  const got = await saved(page, '#save', path.join(folder, 'sample-saved'));
  assert.equal(got.name, 'sensorium.png');
  assert.deepEqual([...got.bytes.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], 'a PNG');
  assert.deepEqual(await sizeOf(page, got.bytes, 'image/png'), [256, 192]);
  await page.locator('#own-open').click();
  assert.equal(await page.locator('#own').isVisible(), true);
  assert.equal(await page.locator('#saving').isVisible(), true, '"Use your own" opens beside the Save panel');
  await page.locator('#save-open').click();
  assert.equal(await page.locator('#saving').isVisible(), false, 'a second press closes the panel');
  assert.equal(await page.locator('#save-open').getAttribute('aria-expanded'), 'false');
  // Tune keeps the settings and the link under "Share", and no second "Save".
  await page.locator('#tune-open').click();
  assert.deepEqual(await page.locator('#tune .tabs button').allTextContents(), ['Effects', 'Sound', 'Playback', 'Share']);
  assert.equal(await page.locator('#tune #save, #tune #save-video').count(), 0);
});

pageTest('a picture of 800 by 600 is offered at 480 and 360 pixels high: at 480 as a smaller file it is saved as a JPEG of 640 by 480, smaller than the PNG at full size', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  const before = Number(await page.locator('#picture').getAttribute('data-draws'));
  await page.locator('#picture-file').setInputFiles({ name: 'bands.png', mimeType: 'image/png', buffer: picture });
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n && document.getElementById('picture').width === 800, before, { timeout: 20000 });
  await page.locator('#save-open').click();
  assert.deepEqual(await page.locator('#save-size option').allTextContents(), ['Full size', '480 pixels high', '360 pixels high']);
  const full = await saved(page, '#save', path.join(folder, 'bands-full'));
  assert.equal(full.name, 'sensorium.png');
  assert.deepEqual(await sizeOf(page, full.bytes, 'image/png'), [800, 600]);
  await page.locator('#save-size').selectOption('480');
  await page.locator('#save-file').selectOption('smaller');
  const small = await saved(page, '#save', path.join(folder, 'bands-small'));
  assert.equal(small.name, 'sensorium.jpg');
  assert.deepEqual([...small.bytes.subarray(0, 2)], [0xff, 0xd8], 'a JPEG');
  assert.deepEqual(await sizeOf(page, small.bytes, 'image/jpeg'), [640, 480]);
  assert.ok(small.bytes.length < full.bytes.length, `the smaller file is ${small.bytes.length} bytes against ${full.bytes.length}`);
});

pageTest('a video of 640 by 480 saved at 360 pixels high as a smaller file: 480 by 360, with every frame of the save at full size, in fewer bytes; closed while it saves, the button says "Saving" and the panel opens when the save ends', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await page.locator('#save-open').click();
  await loadClip(page, clip, 'clip.webm');
  assert.equal(await page.locator('#save-video').isVisible(), true);
  assert.deepEqual(await page.locator('#save-size option').allTextContents(), ['Full size', '360 pixels high']);
  const whole = await saveAndWait(page);
  assert.equal(whole.state, 'done', whole.words);
  assert.match(whole.words, /640 by 480/);
  const fullFile = path.join(folder, 'clip-full.webm');
  const fullBytes = await download(page, fullFile);
  const full = decodeWebm(ffmpeg, fullFile, path.join(folder, 'clip-full'));
  assert.deepEqual([full.width, full.height], [640, 480]);
  // The clip is recorded at real time, so a loaded runner gives it fewer frames (5 or 6 in one sighting, 15 or 16 in another):
  // each save is held to the clip's own count, from the file's bytes, and not only to the other save's (HK-06).
  const clipFile = path.join(folder, 'clip-own.webm');
  fs.writeFileSync(clipFile, clip);
  const own = decodeWebm(ffmpeg, clipFile, path.join(folder, 'clip-own'));
  assert.equal(full.count, own.count, `the full save has ${full.count} frames, the clip itself ${own.count}`);

  await page.locator('#save-size').selectOption('360');
  await page.locator('#save-file').selectOption('smaller');
  await page.locator('#save-video').click();
  await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state === 'saving');
  await page.locator('#save-open').click(); // closed while it saves
  assert.equal(await page.locator('#saving').isVisible(), false);
  assert.equal((await page.locator('#save-open').textContent()).trim(), 'Saving');
  await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state !== 'saving', null, { timeout: 120000 });
  assert.equal(await page.locator('#saving').isVisible(), true, 'the panel opens when the save ends');
  assert.equal((await page.locator('#save-open').textContent()).trim(), 'Save');
  const words = await page.locator('#save-video-status').textContent();
  assert.match(words, /480 by 360/, words);
  const smallFile = path.join(folder, 'clip-small.webm');
  const smallBytes = await download(page, smallFile);
  const small = decodeWebm(ffmpeg, smallFile, path.join(folder, 'clip-small'));
  assert.deepEqual([small.width, small.height], [480, 360]);
  assert.equal(small.count, own.count, `the smaller save has ${small.count} frames, the clip itself ${own.count} (the full one ${full.count})`);
  assert.ok(smallBytes.length < fullBytes.length, `the smaller file is ${smallBytes.length} bytes against ${fullBytes.length}`);
});
