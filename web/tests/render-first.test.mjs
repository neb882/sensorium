// WB-29: render-first play. For a video the visitor chose, Play runs Save video's pass into memory, counts the whole clip,
// then plays the rendered file at its own rate; a change of settings makes it out of date and the next Play renders again.
// The made-up flashing effect (guardtools.mjs) flashes by design: its clips are only counted, never shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, setSlider, draws, drawnAfter } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { registerSquare, greyClip } from './guardtools.mjs';
import { findFfmpeg, decodeWebm, saveAndWait, download, meanLevels } from './savetools.mjs';
import { encodedClip, passes, view, playAndWait, presentedRate } from './playtools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const FPS = 24;

let site, browser, folder, ffmpeg, clip, long, grey;
before(async () => {
  ffmpeg = findFfmpeg();
  folder = tempFolder('render-first');
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    clip = await encodedClip(maker.page, { width: 160, height: 90, seconds: 3, fps: FPS });
    long = await encodedClip(maker.page, { width: 320, height: 180, seconds: 20, fps: FPS }); // long enough to be seen rendering
  } finally {
    await maker.page.close();
  }
  grey = await greyClip(browser, 0.5, { seconds: 3 });
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, { timeout: 300000 }, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/** The example profile at 1 and the clip, loaded for render-first play ("Play live" unticked). */
async function withExample(page, bytes = clip) {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, bytes, 'clip.webm', { live: false });
  assert.equal(await page.locator('#play-live').isChecked(), false, '"Play live" is off by default');
}

const pause = (page) => page.evaluate(() => document.getElementById('rendered').pause());

pageTest('Play renders the clip first, then plays it at its own rate; the file it played is the file Save video makes', async (page) => {
  await withExample(page);
  const played = await playAndWait(page);
  assert.equal(played.view, 'rendered', `the rendered video is on show (${played.state}: ${played.words})`);
  assert.equal(played.playing, true);
  assert.equal(await page.locator('#picture').isVisible(), false, 'the canvas gives its place to the video');
  assert.equal(await passes(page), 1);
  const rate = await presentedRate(page, 2000);
  console.log(`# presented ${rate.frames} frames in ${rate.seconds.toFixed(2)} s: ${rate.rate.toFixed(2)} a second (the clip has ${FPS})`);
  assert.ok(Math.abs(rate.rate - FPS) <= 0.1 * FPS, `the rendered video plays at ${rate.rate.toFixed(2)} frames a second, within 10% of ${FPS}`);
  assert.equal(await page.locator('#play').textContent(), 'Pause');
  await page.locator('#play').click();
  await page.waitForFunction(() => document.getElementById('rendered').paused);
  assert.equal(await page.locator('#play').textContent(), 'Play', 'Pause acts on the rendered video');
  await setSlider(page, '#position', 1.5);
  await page.waitForFunction(() => Math.abs(document.getElementById('rendered').currentTime - 1.5) < 0.05);
  assert.equal(await view(page), 'rendered', 'the position slider moves the rendered video and leaves it on show');

  // Save video offers the kept video at once, with no second pass.
  const saved = await saveAndWait(page);
  assert.equal(saved.state, 'done', saved.words);
  assert.equal(await passes(page), 1, 'Save video made no second pass');
  const first = path.join(folder, 'played.webm');
  await download(page, first);

  // A fresh page saves the same clip at the same settings with Save video alone.
  const other = await openAndWait(browser, site, openPage);
  try {
    await withExample(other.page);
    const alone = await saveAndWait(other.page);
    assert.equal(alone.state, 'done', alone.words);
    const second = path.join(folder, 'saved.webm');
    await download(other.page, second);
    assert.deepEqual(other.problems, []);
    const a = decodeWebm(ffmpeg, first, path.join(folder, 'played'));
    const b = decodeWebm(ffmpeg, second, path.join(folder, 'saved'));
    assert.equal(a.count, 3 * FPS, `the played file has every frame (${a.count})`);
    assert.equal(a.count, b.count);
    const means = a.rgb.map((rgb, i) => meanLevels(rgb, b.rgb[i]));
    console.log(`# played against saved: worst frame ${Math.max(...means).toFixed(3)} levels off on average`);
    means.forEach((mean, i) => assert.ok(mean <= 0.5, `frame ${i}: the played file is ${mean.toFixed(2)} levels off Save video's on average`));
  } finally {
    await other.page.close();
  }
});

pageTest('a clip that flashes over the limit is not played with the opt-in off, and the words say why; ticked, it plays with the warning and no second pass', async (page) => {
  await registerSquare(page);
  await loadClip(page, grey, 'grey.webm', { live: false });
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', 1);
  const ended = await playAndWait(page);
  assert.equal(ended.state, 'flashing', ended.words);
  assert.equal(ended.view, 'live', 'the rendered video is not shown');
  assert.equal(await page.evaluate(() => document.getElementById('rendered').paused), true, 'and it does not play');
  assert.match(ended.words, /flashes more than three times in a second/);
  assert.match(ended.words, /tick "Don't turn the effects down when the picture flashes"/);
  await page.locator('#guard-off').check();
  const played = await playAndWait(page);
  assert.equal(played.view, 'rendered', played.words);
  assert.equal(played.playing, true);
  assert.equal(played.state, 'warned');
  assert.match(played.words, /seizures in people with photosensitive epilepsy/);
  assert.equal(await passes(page), 1, 'the counted clip was played with no second pass');
  await page.locator('#guard-off').uncheck();
  await page.waitForFunction(() => document.getElementById('stage').dataset.view === 'live');
  assert.equal(await page.evaluate(() => document.getElementById('rendered').paused), true, 'unticked, it stops and gives its place back');
});

pageTest('a slider change marks the rendered video out of date and draws the paused frame at once; the next Play renders again, and with nothing changed Play renders nothing', async (page) => {
  await withExample(page);
  await playAndWait(page);
  assert.equal(await passes(page), 1);
  assert.equal(await page.evaluate(() => document.getElementById('stage').dataset.fresh), 'true');
  await pause(page);
  const before = await draws(page);
  await setSlider(page, '#intensity', 0.4);
  await page.waitForFunction(() => document.getElementById('stage').dataset.view === 'live');
  await drawnAfter(page, before);
  assert.equal(await page.evaluate(() => document.getElementById('stage').dataset.fresh), 'false', 'the change marks it out of date');
  assert.equal(await page.locator('#picture').isVisible(), true, 'the canvas shows the frame, drawn with the change');
  const again = await playAndWait(page);
  assert.equal(again.view, 'rendered', again.words);
  assert.equal(await passes(page), 2, 'Play renders again');
  // "Play live" ticked and unticked gives the canvas its place; with nothing changed, Play plays the kept video at once.
  await page.locator('#play-live').check();
  await page.waitForFunction(() => document.getElementById('stage').dataset.view === 'live');
  await page.locator('#play-live').uncheck();
  const kept = await playAndWait(page);
  assert.equal(kept.view, 'rendered', kept.words);
  assert.equal(await passes(page), 2, 'no second pass with nothing changed');
});

for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
  pageTest(`at ${width} by ${height} nothing scrolls sideways while a clip renders, and the bar, "Stop" and "Play live" are at least 40 pixels high`, async (page) => {
    await withExample(page, long);
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(await sideways() <= 0, 'no sideways scroll with the clip loaded');
    const box = async (selector) => (await page.locator(selector).boundingBox())?.height ?? 0;
    assert.ok(await box('#play-live-gate label') >= 40, `"Play live" is ${await box('#play-live-gate label')} pixels high`);
    await page.locator('#play').click();
    await page.waitForFunction(() => document.getElementById('render-bar').dataset.state === 'rendering' && /frame \d/.test(document.getElementById('render-words').textContent), null, { timeout: 60000 });
    assert.ok(await sideways() <= 0, 'no sideways scroll while it renders');
    for (const selector of ['#render-progress', '#render-stop']) {
      assert.equal(await page.locator(selector).isVisible(), true, `${selector} shows`);
      assert.ok(await box(selector) >= 40, `${selector} is ${await box(selector)} pixels high`);
    }
    assert.ok(await page.locator('#render-stop').evaluate((button) => button.getBoundingClientRect().bottom <= window.innerHeight), '"Stop" is in the screen');
    await page.locator('#render-stop').click();
    await page.waitForFunction(() => document.getElementById('render-bar').dataset.state === 'stopped', null, { timeout: 30000 });
    assert.match(await page.locator('#render-words').textContent(), /stopped/);
    assert.equal(await view(page), 'live');
  }, { width, height });
}
