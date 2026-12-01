// The tests' own tools. A tool that reads the page too early makes a test pass or fail by luck.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { draws, openAndWait, chooseProfile, setSlider } from './uitools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('the draw count includes a draw that is still waiting for its frame', async () => {
  const opened = await openAndWait(browser, site, openPage);
  const page = opened.page;
  try {
    await chooseProfile(page, example, 'example.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    // Let the draw that choosing the profile asked for happen, without leaning on the tool under test.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const settled = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws));
    // Hold every frame callback back by a fifth of a second, in the order they were asked for, as a busy
    // machine does. The slider's draw is then still waiting when the count is read.
    await page.evaluate(() => {
      const real = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => setTimeout(() => real(callback), 200);
    });
    await setSlider(page, '#intensity', 0.5);
    assert.equal(await draws(page), settled + 1, 'the count read after moving a slider includes that slider\'s draw');
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});
