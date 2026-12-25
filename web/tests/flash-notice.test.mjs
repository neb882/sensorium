// FL-07: the flash notice of a first visit, and its two modes, and the first visit of WB-36's step 4. A fresh visit shows the
// notice over the test video, with the first profile chosen, and draws the input unchanged behind it until it is answered; "Show as made" draws a profile as it is tuned, within 2 levels of the Python render; "Reduce
// flashing" softens as the guard does (guard-opt-in.test.mjs holds the softening itself); a second visit asks nothing. With
// reduced motion set, "Reduce flashing" has the focus and Escape answers it; without, Escape leaves the notice up.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { serve, launch, openPage, ROOT, tempFolder, uv, readPng } from './support.mjs';
import { ready, compare } from './pagetools.mjs';
import { chooseProfile } from './uitools.mjs';
import { shownPicture } from './videotools.mjs';

const KETAMINE = path.join(ROOT, 'tests', 'profiles', 'ketamine.json');

let site, browser, folder;

before(async () => {
  site = await serve();
  browser = await launch();
  folder = tempFolder('flash-notice');
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * A fresh visit, the notice unanswered. `reduced` emulates a device that asks for reduced motion. `course` is what `openPage`
 * puts in the page's memory of the course (WB-38): 'none' for the tests written before it, null for a first visit itself.
 */
async function fresh(body, { reduced = false, course = 'none' } = {}) {
  const opened = await openPage(browser, site, { flashing: null, tune: false, course, start: null });
  const { page } = opened;
  // A first visit plays the test video once the notice is answered, and without a graphics card each of its frames holds the
  // page for a large part of a second. On a slow runner the page then answers an action late: on 2026-12-06 a run whose
  // tests took one and a half times their usual time (run 47594197921) waited more than the usual 15 seconds for a file to
  // be chosen while the video played. So every action of a first visit is given 45 seconds. No picture is judged by a time.
  page.setDefaultTimeout(45000);
  try {
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    if (reduced) await page.reload();
    await ready(page);
    await page.locator('#flash-notice').waitFor({ state: 'visible' });
    // The first visit has made its test video behind the notice before anything is pressed: on CI's slower runner a press
    // while the page was still starting waited on it past the click's time.
    await page.locator('#test-video-note').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.unanswered || 0) >= 1, null, { timeout: 30000 });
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

/** The test video's frame `i`, as the page makes it, in RGB. */
async function testFrame(page, i) {
  const got = await page.evaluate(async (n) => {
    const { OPENING } = await import('./lib/test-clip.js');
    const frame = await window.sensorium.testFrame(n, OPENING);
    const rgb = new Uint8Array(frame.width * frame.height * 3);
    for (let p = 0, q = 0; p < frame.data.length; p += 4, q += 3) { rgb[q] = frame.data[p]; rgb[q + 1] = frame.data[p + 1]; rgb[q + 2] = frame.data[p + 2]; }
    let text = '';
    for (let p = 0; p < rgb.length; p += 8192) text += String.fromCharCode(...rgb.subarray(p, p + 8192));
    return { width: frame.width, height: frame.height, base64: btoa(text) };
  }, i);
  return { width: got.width, height: got.height, rgb: new Uint8Array(Buffer.from(got.base64, 'base64')) };
}

test('a fresh visit shows the notice, with two buttons, over the test video\'s first frame as it is, with no effect drawn', async () => {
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
    await page.locator('#test-video-note').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#picture').getAttribute('data-draws'), null, 'nothing is drawn through the effects');
    const behind = await canvasRgb(page);
    const difference = compare(behind, await testFrame(page, 0));
    assert.equal(difference.max, 0, `behind the notice the picture is the test video's first frame as it is (largest difference ${difference.max})`);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), null, 'nothing is kept before an answer');
  });
});

test('the first visit: the first profile at the middle of the slider, paused behind the notice, and playing once it is answered; nothing chosen for the visitor is remembered', async () => {
  await fresh(async (page) => {
    await page.locator('#test-video-note').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.getElementById('profile-list').value !== '');
    assert.equal(await page.locator('#profile-list').inputValue(), 'psilocybin-draft');
    assert.equal(await page.locator('#intensity').inputValue(), '0.5');
    assert.equal(await page.locator('#substances .chip[aria-pressed="true"]').textContent(), 'Psilocybin');
    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
    assert.equal(await page.locator('#play').textContent(), 'Play', 'the space key leaves it paused behind the notice');
    assert.equal(await page.locator('#picture').getAttribute('data-draws'), null, 'and nothing is drawn through the effects');
    await page.locator('#flash-reduce').click();
    // Given the 45 seconds of every other wait of a first visit (`fresh`). It was 10 and 20 until 2026-12-22, when a runner that took
    // 1.8 times as long as the one before over the same files (run 51172012219) had not played within the 10.
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 3);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.settings')), null, 'the profile and intensity chosen for the visitor are not written to memory');
    // WB-38: the test video's course is on, a third up and a third down, and is not written to memory either.
    assert.equal(await page.locator('#rise').inputValue(), 'third');
    assert.equal(await page.locator('#fall').inputValue(), 'third');
  }, { course: null });
});

test('"Show as made" draws a profile within 2 levels of the Python render, keeps the answer and does not ask again', async () => {
  await fresh(async (page) => {
    await page.locator('#flash-made').click();
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
    assert.equal(await page.locator('#flash-mode').inputValue(), 'made');
    const before = Number(await page.locator('#picture').getAttribute('data-draws') || 0);
    await page.emulateMedia({ reducedMotion: 'reduce' }); // so that the photo waits at second 0 (WB-66)
    await page.locator('#picture-file').setInputFiles(path.join(ROOT, 'web', 'sample.png'));
    await page.locator('#position').waitFor({ state: 'hidden' });
    await page.locator('#tune-open').click(); // the list of every profile, and "Flashing", are under Tune (WB-36)
    // The first ketamine version is not in the page's list (HK-07), so the page is given it through its file chooser, as the
    // Python render below is given the same file. A profile chosen from a file is remembered as no profile, so
    // the remembered choice is held by the next test, with a listed draft.
    await chooseProfile(page, fs.readFileSync(KETAMINE, 'utf8'), 'ketamine.json');
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) >= n + 2, before, { timeout: 20000 });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#intensity').inputValue(), '0.5');
    const drawn = await shownPicture(page);
    const out = path.join(folder, 'made.png');
    uv(['sensorium', 'render', path.join(ROOT, 'web', 'sample.png'), '-p', KETAMINE, '-i', '0.5', '-o', out]);
    const difference = compare(drawn, readPng(out));
    assert.ok(difference.max <= 2, `the page is within 2 levels of the Python render (largest ${difference.max})`);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'made');
    await page.emulateMedia({ reducedMotion: null }); // the second visit plays
    await page.reload();
    await ready(page);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    assert.equal(await page.locator('#flash-notice').isVisible(), false, 'a second visit asks nothing');
    assert.equal(await page.locator('#flash-mode').inputValue(), 'made');
    // WB-39: a second visit opens on the test video too, with what was remembered, and plays it at once.
    await page.locator('#test-video-note').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause', null, { timeout: 20000 });
  });
});

test('a second visit puts back the listed profile that was chosen on the first', async () => {
  await fresh(async (page) => {
    await page.locator('#flash-made').click();
    await holdStill(page); // the test video plays once the notice is answered; a slow runner then times out a press on Tune
    await page.locator('#tune-open').click();
    await page.locator('#profile-list').selectOption('ketamine-draft');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sensorium.settings') || '{}').profile === 'ketamine-draft', null, { timeout: 20000 }); // written once the draft is adopted
    await page.reload();
    await ready(page);
    await page.locator('#test-video-note').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => document.getElementById('profile-list').value === 'ketamine-draft', null, { timeout: 20000 }); // a draft is read and adopted before the list shows it
    assert.equal(await page.locator('#profile-list').inputValue(), 'ketamine-draft', 'what was remembered is put back');
  });
});

test('WB-71: a second visit of a visitor who only answered the notice opens on the first profile at 0.50 as the first did, with nothing written; one who chose "None" finds "None"', async () => {
  await fresh(async (page) => {
    const again = async () => {
      await page.reload();
      await ready(page);
      await page.locator('#test-video-note').waitFor({ state: 'visible' });
      await holdStill(page); // it plays, as on any later visit
      return page.evaluate(() => ({ title: document.getElementById('profile-title').textContent, slider: document.getElementById('intensity').offsetWidth > 0, intensity: document.getElementById('intensity-value').textContent, kept: localStorage.getItem('sensorium.settings') }));
    };
    await page.locator('#flash-reduce').click();
    await page.waitForFunction(() => localStorage.getItem('sensorium.flashing') !== null);
    assert.deepEqual(await again(), { title: 'Psilocybin, a draft.', slider: true, intensity: '0.50', kept: null });
    await page.locator('#substances .chip[data-profile=""]').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sensorium.settings') || '{}').profile === '');
    const none = await again();
    assert.deepEqual([none.title, none.slider], ['No profile.', false]);
  }, { course: null });
});

test('WB-71: a visitor with the levelling key AU-16 kept opens on the first profile on the next visits too, with the box as they left it', async () => {
  await fresh(async (page) => {
    await page.evaluate(() => { localStorage.setItem('sensorium.flashing', 'reduce'); localStorage.setItem('sensorium.level-sound', 'off'); });
    for (const visit of ['the second visit', 'the third']) {
      await page.reload();
      await ready(page);
      await page.locator('#test-video-note').waitFor({ state: 'visible' });
      const got = await page.evaluate(() => ({ title: document.getElementById('profile-title').textContent, level: document.getElementById('sound-level').checked, kept: localStorage.getItem('sensorium.settings'), old: localStorage.getItem('sensorium.level-sound') }));
      assert.deepEqual(got, { title: 'Psilocybin, a draft.', level: false, kept: '{"level":false}', old: null }, visit);
    }
  }, { course: null });
});

/**
 * Pauses the first visit's test video, which plays once the notice is answered. A test that does not need it playing pauses it,
 * so that the drawing of each frame in software (the psilocybin draft, on CI's shared runner) does not hold up the presses that
 * follow: CI saw a press on "Tune" time out while it played. Its waits have the 45 seconds of every action of a first visit: on
 * 2026-12-24 a run whose tests took nearly twice their usual time (run 51626846398) was 20 seconds without the video playing.
 */
async function holdStill(page) {
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause', null, { timeout: 45000 });
  await page.evaluate(() => document.getElementById('play').click());
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Play', null, { timeout: 45000 });
}

test('"Reduce flashing" runs the guard: the answer is kept, and the list changes it', async () => {
  await fresh(async (page) => {
    await page.locator('#flash-reduce').click();
    await holdStill(page);
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'reduce');
    assert.equal(await page.locator('#app').getAttribute('data-flash-mode'), 'reduce');
    await page.locator('#tune-open').click();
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

test('with reduced motion, "Reduce flashing" has the focus and Escape answers it; the test video then waits on its first frame, drawn, for Play', async () => {
  await fresh(async (page) => {
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'flash-reduce');
    await page.keyboard.press('Escape');
    await page.locator('#flash-notice').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), 'reduce');
    assert.equal(await page.locator('#flash-mode').inputValue(), 'reduce');
    // WB-39: with reduced motion the answer does not start the video. Its first frame is drawn through the effects.
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    await page.waitForTimeout(600);
    assert.equal(await page.locator('#play').textContent(), 'Play', 'the video waits for a press of Play');
    assert.equal(await page.evaluate(() => window.sensorium.shownSeconds()), 0, 'on its first frame');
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
