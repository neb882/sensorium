// WB-15: the test video on a phone. At 320 by 568, 360 by 640 and 390 by 844, with the test video loaded: nothing scrolls
// sideways, the picture stays in view and on top while the controls scroll, the button "Try the test video" is at least
// 40 pixels high, and the words about the test video (#test-video-note) are inside the screen with the picture. The test
// video shows only a CC0 photograph and a yellow disc.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { draws, drawnAfter, openAndWait } from './uitools.mjs';

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** What lies past the screen's right edge, as phone.test.mjs reads it. */
const sideways = (page) => page.evaluate(() => ({
  page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  body: document.body.scrollWidth - document.documentElement.clientWidth,
  wide: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5 && e.getBoundingClientRect().width > 0 && !e.closest('.visually-hidden') && !e.classList.contains('visually-hidden')).map((e) => `${e.tagName}#${e.id}.${e.className}`),
}));

/** The boxes of the picture, the note and the button, and what is at the picture's centre. */
const measure = (page) => page.evaluate(() => {
  const box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }; };
  const picture = box('picture');
  const centre = document.elementFromPoint(picture.left + (picture.right - picture.left) / 2, picture.top + picture.height / 2);
  return {
    view: { width: document.documentElement.clientWidth, height: window.innerHeight },
    picture,
    note: box('test-video-note'),
    button: box('test-video'),
    onTop: centre === document.getElementById('picture'),
    scrolled: window.scrollY,
    scrollable: document.documentElement.scrollHeight - window.innerHeight,
  };
});

const inside = (b, view) => b.top >= -0.5 && b.bottom <= view.height + 0.5 && b.left >= -0.5 && b.right <= view.width + 0.5;

for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
  test(`at ${width} by ${height} with the test video loaded: no sideways scroll, the picture in view and on top, the button at least 40 pixels high, and the note inside the screen with the picture`, async () => {
    const opened = await openAndWait(browser, site, openPage, { width, height });
    const { page } = opened;
    try {
      const button = await measure(page);
      assert.ok(button.button.height >= 40 - 0.01, `the button is ${button.button.height} pixels high`);
      const before = await draws(page);
      await page.locator('#test-video').click();
      await page.locator('#transport').waitFor({ state: 'visible' });
      await drawnAfter(page, before);
      await page.locator('#play').click();
      await page.waitForTimeout(500);
      for (const where of ['top', 'end']) {
        if (where === 'end') {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.waitForTimeout(200);
        }
        const got = await measure(page);
        const found = await sideways(page);
        assert.ok(found.page <= 0 && found.body <= 0, `${where}: the page scrolls sideways by ${found.page} pixels`);
        assert.deepEqual(found.wide, [], `${where}: these reach past the screen's right edge`);
        assert.ok(inside(got.picture, got.view), `${where}: the picture is inside the screen (${JSON.stringify(got.picture)} in ${JSON.stringify(got.view)})`);
        assert.ok(inside(got.note, got.view), `${where}: the note is inside the screen (${JSON.stringify(got.note)} in ${JSON.stringify(got.view)})`);
        assert.equal(got.onTop, true, `${where}: the picture is on top`);
        assert.ok(got.note.height > 0, 'the note shows');
        if (where === 'end') assert.ok(got.scrolled > 0 && got.scrolled >= got.scrollable - 1, `scrolled to the end (${got.scrolled} of ${got.scrollable})`);
        console.log(`# ${width} by ${height}, ${where}: picture ${Math.round(got.picture.top)} to ${Math.round(got.picture.bottom)}, note ${Math.round(got.note.top)} to ${Math.round(got.note.bottom)}`);
      }
      await page.locator('#play').click();
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
      for (const url of opened.requests) {
        if (url.startsWith('blob:') || url.startsWith('data:')) continue;
        assert.ok(url.startsWith(site.url), `a request for ${url}, which is not under ${site.url}`);
      }
    } finally {
      await page.close();
    }
  });
}
