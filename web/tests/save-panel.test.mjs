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
import { findFfmpeg, decodeWebm, saveAndWait, download, frameTimes, missingFrames } from './savetools.mjs';
import { throttle } from './guardtools.mjs';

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
  await throttle(page);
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
  const ownTimes = frameTimes(ffmpeg, clipFile);
  assert.equal(full.count, own.count, `the full save has ${full.count} frames, the clip itself ${own.count}${missingFrames(ownTimes, frameTimes(ffmpeg, fullFile))}`);

  await page.locator('#save-size').selectOption('360');
  await page.locator('#save-file').selectOption('smaller');
  // Save, close the panel while it saves, and read the panel and the button, all in one task of the page's, so that the save
  // cannot end between the close and the read (HK-25). Read in separate calls, a save of the 1 second clip on CI's loaded
  // runner ended after the close and before the read, and the panel, opened again by the save's end, was read as open.
  // `startSave` says 'saving' before its first wait, and the button calls it at once.
  const during = await page.evaluate(() => {
    document.getElementById('save-video').click();
    const state = document.getElementById('save-video-box').dataset.state;
    document.getElementById('save-open').click(); // closed while it saves
    const panel = document.getElementById('saving');
    return { state, hidden: panel.hidden, visible: panel.checkVisibility(), words: document.getElementById('save-open').textContent.trim() };
  });
  assert.equal(during.state, 'saving', 'the save had begun when the panel was closed');
  assert.equal(during.hidden, true, 'closed while it saves, the panel is hidden');
  assert.equal(during.visible, false, 'and not seen');
  assert.equal(during.words, 'Saving');
  await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state !== 'saving', null, { timeout: 120000 });
  assert.equal(await page.locator('#saving').isVisible(), true, 'the panel opens when the save ends');
  assert.equal((await page.locator('#save-open').textContent()).trim(), 'Save');
  const words = await page.locator('#save-video-status').textContent();
  assert.match(words, /480 by 360/, words);
  const smallFile = path.join(folder, 'clip-small.webm');
  const smallBytes = await download(page, smallFile);
  const small = decodeWebm(ffmpeg, smallFile, path.join(folder, 'clip-small'));
  assert.deepEqual([small.width, small.height], [480, 360]);
  assert.equal(small.count, own.count, `the smaller save has ${small.count} frames, the clip itself ${own.count} (the full one ${full.count})${missingFrames(ownTimes, frameTimes(ffmpeg, smallFile))}`);
  assert.ok(smallBytes.length < fullBytes.length, `the smaller file is ${smallBytes.length} bytes against ${fullBytes.length}`);
});

/** A PNG file's pixels as the page reads a picture it is given: colours left alone, RGBA bytes in base64. */
function pixelsOf(page, bytes) {
  return page.evaluate(async (base64) => {
    const { decodePicture } = await import('./lib/image.js');
    const image = await decodePicture(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
    return { width: image.width, height: image.height, data: Array.from(image.data) };
  }, bytes.toString('base64'));
}

pageTest('WB-46: a picture saved with the original beside it is twice as wide: its left half is the picture as it was given, its right half exactly the picture saved without the box', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  const before = Number(await page.locator('#picture').getAttribute('data-draws'));
  await page.locator('#picture-file').setInputFiles({ name: 'bands.png', mimeType: 'image/png', buffer: picture });
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) > n && document.getElementById('picture').width === 800, before, { timeout: 20000 });
  await page.locator('#save-open').click();
  const plain = await saved(page, '#save', path.join(folder, 'beside-plain.png'));
  await page.locator('#save-beside').check();
  const wide = await saved(page, '#save', path.join(folder, 'beside-wide.png'));
  assert.deepEqual(await sizeOf(page, wide.bytes, 'image/png'), [1600, 600]);
  const input = await pixelsOf(page, picture);
  const alone = await pixelsOf(page, plain.bytes);
  const both = await pixelsOf(page, wide.bytes);
  let leftOff = 0;
  let rightOff = 0;
  let changed = 0;
  for (let y = 0; y < 600; y++) {
    for (let x = 0; x < 800; x++) {
      for (let c = 0; c < 4; c++) {
        const at = (y * 800 + x) * 4 + c;
        const wideAt = (y * 1600 + x) * 4 + c;
        if (both.data[wideAt] !== input.data[at]) leftOff++;
        if (both.data[wideAt + 800 * 4] !== alone.data[at]) rightOff++;
        if (c < 3 && alone.data[at] !== input.data[at]) changed++;
      }
    }
  }
  assert.equal(leftOff, 0, 'the left half is the input\'s pixels');
  assert.equal(rightOff, 0, 'the right half is the picture saved without the box');
  assert.ok(changed > 1000, `the profile changes the picture (${changed} values), so the halves are not the same picture twice`);
});

pageTest('WB-46: fitsBeside holds 1920 by 1080 and 2560 by 1440 and not 3840 by 2160 or 4200 by 400', async (page) => {
  const fits = await page.evaluate(async () => {
    const { fitsBeside } = await import('./lib/save-video.js');
    return [[1920, 1080], [2560, 1440], [3840, 2160], [4200, 400]].map(([w, h]) => fitsBeside(w, h));
  });
  assert.deepEqual(fits, [true, true, false, false]);
});

pageTest('WB-46: with a small limit a size whose doubled picture does not fit is not offered, the largest that fits is chosen and the line says so; unticking brings the sizes back; a video too wide for any size cannot be ticked', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await page.locator('#save-open').click();
  await loadClip(page, clip, 'clip.webm');
  assert.deepEqual(await page.locator('#save-size option').allTextContents(), ['Full size', '360 pixels high']);
  const limit = (value) => page.evaluate(async (v) => { (await import('./lib/save-video.js')).setBesideLimit(v); }, value);
  try {
    await limit({ pixels: 400000, width: 8192 }); // 640 by 480 doubled is 614,400; 480 by 360 doubled is 345,600
    assert.equal(await page.locator('#save-beside-note').isVisible(), false, 'no line before the box is ticked');
    await page.locator('#save-beside').check();
    assert.deepEqual(await page.locator('#save-size option').allTextContents(), ['360 pixels high']);
    assert.equal(await page.locator('#save-size').inputValue(), '360', 'the largest that fits is chosen');
    assert.equal((await page.locator('#save-beside-note').textContent()).trim(), 'With the original beside it, the largest size this video can be saved at is 360 pixels high.');
    await page.locator('#save-beside').uncheck();
    assert.deepEqual(await page.locator('#save-size option').allTextContents(), ['Full size', '360 pixels high']);
    assert.equal(await page.locator('#save-beside-note').isVisible(), false, 'unticking empties the line');
    assert.equal(await page.locator('#save-beside-note').textContent(), '');
    await limit({ pixels: 100000, width: 8192 });
    await page.locator('#save-beside').evaluate((box) => box.click()); // ticked, and the page unticks it again
    assert.equal(await page.locator('#save-beside').isChecked(), false, 'nothing fits: the box is unticked');
    assert.equal(await page.locator('#save-beside').isDisabled(), true, 'and cannot be ticked');
    assert.equal((await page.locator('#save-beside-note').textContent()).trim(), 'This video is too wide to save with the original beside it.');
  } finally {
    await limit(undefined);
  }
});

pageTest('WB-49: the second sentence of the note under the file choice, about a smaller size, is shown where sizes are offered and hidden where none is, the first sentence staying', async (page) => {
  await page.locator('#save-open').click();
  const first = '"Smaller file" saves a picture as a JPEG and a video with coarser detail.';
  const note = page.locator('#save-choices-note');
  const second = page.locator('#save-size-sentence');
  assert.equal(await page.locator('#save-size').isVisible(), false, 'the sample picture, 192 high, has no smaller size');
  assert.equal(await second.isVisible(), false, 'so the sentence about a size is hidden');
  assert.equal((await note.innerText()).includes('A smaller size'), false, 'in the words shown');
  assert.ok((await note.textContent()).startsWith(first), 'and the first stays');
  assert.equal(await note.isVisible(), true);
  await loadClip(page, clip, 'clip.webm');
  await page.locator('#save-size').waitFor({ state: 'visible' });
  assert.equal(await second.isVisible(), true, 'the 640 by 480 clip is offered sizes, and the sentence shows');
  assert.equal((await second.textContent()), 'A smaller size, where one is offered, is quicker to save.');
  assert.ok((await note.textContent()).startsWith(first));
});

pageTest('WB-66: the list opens on "Full size" up to 3.2 million pixels and on the tallest smaller height within them above', async (page) => {
  const opened = await page.evaluate(async () => {
    const { openingHeight } = await import('./lib/save-video.js');
    return [[1920, 1080], [1080, 1920], [1440, 1920], [3840, 2160], [2160, 3840], [4032, 3024]].map(([w, h]) => openingHeight(w, h));
  });
  assert.deepEqual(opened, [0, 0, 0, 1080, 1920, 1440]);
});

pageTest('WB-66: a large picture opens the list on a smaller size and a line says so; a size the visitor chose is kept while it is offered, over pictures without it too', async (page) => {
  const make = (width, height) => page.evaluate(([w, h]) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    context.fillStyle = 'teal';
    context.fillRect(0, 0, w, h);
    return canvas.toDataURL('image/png').split(',')[1];
  }, [width, height]);
  const choose = async (width, height) => {
    await page.locator('#picture-file').setInputFiles({ name: `${width}.png`, mimeType: 'image/png', buffer: Buffer.from(await make(width, height), 'base64') });
    await page.waitForFunction(([w, h]) => { const c = document.getElementById('picture'); return Math.abs(c.width / c.height - w / h) < 0.005; }, [width, height], { timeout: 20000 });
  };
  await page.locator('#save-open').click();
  const size = page.locator('#save-size');
  const line = page.locator('#save-large-note');
  await choose(2400, 1600);
  assert.deepEqual(await size.locator('option').allTextContents(), ['Full size', '1440 pixels high', '1080 pixels high', '720 pixels high', '480 pixels high', '360 pixels high']);
  assert.equal(await size.inputValue(), '1440');
  assert.equal(await line.isVisible(), true);
  assert.equal(await line.textContent(), 'This is large, so a smaller size is chosen. Full size takes a lot of memory.');
  await choose(800, 800);
  assert.equal(await size.inputValue(), '0', 'a small one opens on "Full size"');
  assert.equal(await line.isVisible(), false);
  await choose(2400, 1600);
  await size.selectOption('0');
  assert.equal(await line.isVisible(), false, 'the visitor chose, so there is nothing to say');
  await size.selectOption('1080');
  await choose(800, 800);
  assert.equal(await size.inputValue(), '0', '1080 is not offered here');
  await choose(2400, 1600);
  assert.equal(await size.inputValue(), '1080', 'and is chosen again where it is');
});

test('WB-71: on a phone a save of the opening scene is seen as it runs: its words and "Stop" are on the screen, straight under the two save buttons', { timeout: 240000 }, async () => {
  const opened = await openPage(browser, site, { width: 390, height: 844, tune: false, start: null });
  const { page } = opened;
  page.setDefaultTimeout(45000);
  try {
    await page.locator('#test-video-note').waitFor({ state: 'visible' });
    await page.locator('#own-open').click(); // open as well, the harder case
    await page.locator('#save-open').click();
    await page.locator('#save-video').click();
    await page.waitForFunction(() => /^Saving: frame/.test(document.getElementById('save-video-status').textContent));
    const seen = () => page.evaluate(() => ['save-video-status', 'save-video-stop'].map((id) => {
      const box = document.getElementById(id).getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit?.id === id && box.bottom <= innerHeight;
    }));
    await page.waitForFunction(() => { const box = document.getElementById('save-video-stop').getBoundingClientRect(); return box.bottom <= innerHeight; }).catch(() => {}); // the panel's scroll
    assert.deepEqual(await seen(), [true, true]);
    assert.equal(await page.evaluate(() => document.getElementById('save-video').nextElementSibling.id), 'save-video-box');
    await page.locator('#save-video-stop').click();
    await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state === 'stopped');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
