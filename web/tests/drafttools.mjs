// The tests of a substance draft in the page (WB-25), for the LSD and psilocybin drafts, which need shifting colour
// and, for LSD, patterns on surfaces: the draft can be chosen and is drawn at intensity 1 without a console error, and
// the page's flash counter, fed the 240 frames of the page's test video drawn through it at intensity 1 at 24 frames
// a second, finds no block that flashes 3 times or more in a second. Each draft has a file of its own
// (draft-lsd.test.mjs, draft-psilocybin.test.mjs), so that the two run side by side. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, ROOT } from './support.mjs';
import { ready, compare } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';

const FPS = 24;

export function draftTests(name) {
  let site, browser, session;
  before(async () => {
    site = await serve();
    browser = await launch();
    session = await openPage(browser, site);
    await ready(session.page);
  });
  after(async () => {
    await browser?.close();
    await site?.close();
  });

  test(`${name} can be chosen in the page, and is drawn at intensity 1`, async () => {
    const opened = await openAndWait(browser, site, openPage);
    try {
      const { page } = opened;
      const option = page.locator(`#profile-list option[value="${name}"]`);
      assert.equal(await option.isDisabled(), false, 'the page offers it');
      assert.equal(await option.textContent(), name, 'and does not say it needs effects the page lacks');
      let before = await draws(page);
      await page.locator('#profile-list').selectOption(name);
      await drawnAfter(page, before);
      before = await draws(page);
      await page.locator('#intensity').fill('1');
      await drawnAfter(page, before);
      assert.equal(await page.locator('#profile-list').inputValue(), name);
      assert.equal(await page.locator('#message').evaluate((box) => (box.hidden ? '' : box.textContent)), '', 'no refusal');
      const shown = await lastPicture(page);
      const sample = readPng(path.join(ROOT, 'web/sample.png'));
      assert.ok(compare(shown, sample).max > 2, 'the picture on show is not the sample as it is');
      assert.deepEqual(opened.problems, []);
    } finally {
      await opened.page.close();
    }
  });

  test(`${name} at intensity 1 on the test video: the page's counter finds no block at 3 flashes a second`, async () => {
    const profile = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles', `${name}.json`), 'utf8'));
    const worst = await session.page.evaluate(async ({ profile, fps }) => {
      const { FlashCounter } = await import('./lib/flash.js');
      const made = window.sensorium.clip(profile, { blocks: true });
      const counter = new FlashCounter();
      let figures;
      try {
        for (let i = 0; i < 240; i++) {
          const drawn = made.frame(await window.sensorium.testFrame(i), 1, {}, { seconds: i / fps });
          figures = counter.push(drawn.blocks, i / fps);
        }
      } finally {
        made.dispose();
      }
      return figures.worst;
    }, { profile, fps: FPS });
    console.log(`# ${name} on the test video at 1: output ${JSON.stringify(worst.output)}, added by the effects ${JSON.stringify(worst.added)}`);
    assert.ok(worst.output.worstBlock < 3, `the worst block flashes ${worst.output.worstBlock} times in a second`);
    assert.equal(worst.output.over, false);
  });

  test(`no console errors or failed requests while ${name} was drawn`, () => {
    assert.deepEqual(session.problems, []);
  });
}
