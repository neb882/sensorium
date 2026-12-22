// FL-07, the paths a first visit's own tests do not walk (flash-notice.test.mjs): a visitor who loads their own video, or
// drops one on the page, before answering the flash notice. Behind the notice the video is shown as it is, with no effect,
// and nothing plays, whatever is pressed; the answer then draws it through the effects. The clip is recorded at test time
// in the test browser (videotools.mjs). Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): A video chosen before
// the notice is answered is shown as it is, with no draw through the effects; the space key, the K key, a profile's
// number key, a press of Play by script and a move of the intensity slider leave it paused and undrawn, and keep no
// answer; "Reduce flashing" then draws it. Checked by breaking the code: with the gate out of `togglePlay`, or out
// of `draw`, it fails. Since 2026-12-08 it also checks the preview note (`#preview-note`): shown for the test video
// without its size sentence, and with it for the visitor's own video.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { makeClip, chooseClip } from './videotools.mjs';

let site, browser, clip;

before(async () => {
  site = await serve();
  browser = await launch();
  clip = await makeClip(browser, { width: 96, height: 54, seconds: 1 });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const unanswered = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.unanswered || 0));
const drawn = (page) => page.locator('#picture').getAttribute('data-draws');

test('a video of the visitor\'s own, chosen behind the notice, is shown as it is and does not play until the notice is answered', async () => {
  const opened = await openPage(browser, site, { flashing: null, tune: false, start: null });
  const { page } = opened;
  try {
    await ready(page);
    await page.locator('#flash-notice').waitFor({ state: 'visible' });
    await page.locator('#test-video-note').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.unanswered || 0) >= 1, null, { timeout: 30000 });
    // The note that the preview skips frames and "Save video" draws every one: on the test video, with no word of the size.
    assert.deepEqual(await page.evaluate(() => [document.getElementById('preview-note').hidden, document.getElementById('preview-size').hidden]), [false, true], 'the test video has the preview note, not its size sentence');

    const before = await unanswered(page);
    await chooseClip(page, clip, 'own.webm');
    await page.waitForFunction(() => document.getElementById('test-video-note').hidden, null, { timeout: 20000 });
    assert.deepEqual(await page.evaluate(() => [document.getElementById('preview-note').hidden, document.getElementById('preview-size').hidden]), [false, false], 'the visitor\'s own video has the preview note and its size sentence');
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.unanswered || 0) > n, before, { timeout: 20000 });
    assert.equal(await page.locator('#flash-notice').isVisible(), true, 'the notice stays up over the visitor\'s own video');
    assert.equal(await drawn(page), null, 'nothing of the visitor\'s video is drawn through the effects');

    // Every way the page has of starting a video, and of changing what is drawn, behind the notice.
    await page.keyboard.press('Space');
    await page.keyboard.press('k');
    await page.keyboard.press('2');
    await page.evaluate(() => document.getElementById('play').click()); // the button is out of sight behind the notice: a script's press, as a stray one
    await page.evaluate(() => {
      const slider = document.getElementById('intensity');
      slider.value = '1';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => document.getElementById('play').textContent), 'Play', 'the video stays paused behind the notice');
    assert.equal(await drawn(page), null, 'and still nothing is drawn through the effects');
    assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.flashing')), null, 'no answer is kept that the visitor did not give');

    await page.locator('#flash-reduce').click();
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    assert.equal(await page.locator('#flash-notice').isVisible(), false);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});
