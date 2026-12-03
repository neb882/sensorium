// The tests of a substance draft in the page (WB-25), for the LSD and psilocybin drafts, which need shifting colour
// and, for LSD, patterns on surfaces: the draft can be chosen and is drawn at intensity 1 without a console error.
// Until 2026-12-03 the page's flash counter was also fed 240 frames of the test video through each draft at 1. Those
// three tests took 29 of the browser tests' 49 summed minutes, and the owner chose that evening to keep the guards
// (the page's softening, the command line's count) and drop such tests. Each draft has a file of its own
// (draft-lsd.test.mjs, draft-psilocybin.test.mjs), so that the two run side by side. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { serve, launch, openPage, readPng, ROOT } from './support.mjs';
import { ready, compare } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture } from './uitools.mjs';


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

  test(`no console errors or failed requests while ${name} was drawn`, () => {
    assert.deepEqual(session.problems, []);
  });
}
