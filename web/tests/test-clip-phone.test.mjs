// WB-15: the test video on a phone. At 320 by 568, 360 by 640 and 390 by 844, with the test video loaded: nothing scrolls
// sideways, the picture stays in view and on top while the controls scroll, the button "Try the test video" is at least
// 40 pixels high, and the words about the test video (#test-video-note) are in the row under the held part (WB-16 moved them
// out of it: the held part is the picture, the transport, the intensity row and the guard's words), inside the page's width and
// not in the held part. The test video shows only a CC0 photograph and a yellow disc.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { draws, drawnAfter, openAndWait, openFirstLoad, chooseProfile, setSlider } from './uitools.mjs';
import { registerSquare, squareProfile } from './guardtools.mjs';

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
    stage: box('stage'),
    note: box('test-video-note'),
    button: box('test-video'),
    onTop: centre === document.getElementById('picture'),
    scrolled: window.scrollY,
    scrollable: document.documentElement.scrollHeight - window.innerHeight,
  };
});

const inside = (b, view) => b.top >= -0.5 && b.bottom <= view.height + 0.5 && b.left >= -0.5 && b.right <= view.width + 0.5;

for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
  test(`at ${width} by ${height} with the test video loaded: no sideways scroll, the picture in view and on top, the button at least 40 pixels high, and the note in the row under the held part`, async () => {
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
        // Playing and pressing may have scrolled the page, so each place is scrolled to before it is measured.
        await page.evaluate((to) => window.scrollTo(0, to === 'end' ? document.documentElement.scrollHeight : 0), where);
        await page.waitForTimeout(200);
        const got = await measure(page);
        const found = await sideways(page);
        assert.ok(found.page <= 0 && found.body <= 0, `${where}: the page scrolls sideways by ${found.page} pixels`);
        assert.deepEqual(found.wide, [], `${where}: these reach past the screen's right edge`);
        assert.ok(inside(got.picture, got.view), `${where}: the picture is inside the screen (${JSON.stringify(got.picture)} in ${JSON.stringify(got.view)})`);
        assert.ok(got.note.left >= -0.5 && got.note.right <= got.view.width + 0.5, `${where}: the note is inside the page's width (${JSON.stringify(got.note)})`);
        // At the top of the page the note is in the row right under the held part; scrolled to the end it has gone up behind it.
        if (where === 'top') assert.ok(got.note.top >= got.stage.bottom - 0.5, `${where}: the note is under the held part (${JSON.stringify(got.note)} under ${JSON.stringify(got.stage)})`);
        assert.equal(await page.locator('#test-video-note').evaluate((e) => Boolean(e.closest('#stage'))), false, `${where}: the note is not in the held part`);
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

// The page's font is the system's (`system-ui`), and the machines differ: here it is drawn in Inter, and on CI's runner in
// DejaVu Sans, which is wider and took the note from 5 lines to 7 (CI on 2026-12-02: the stage ended at 487 of 568). So the
// case is measured in the font the browser gives and again with DejaVu Sans set on the page, which reproduced CI's figures.
for (const font of [null, 'DejaVu Sans']) test(`at 320 by 568 with the guard's words showing (and the test video's note under the held part), the held stage leaves at least 120 pixels of the screen for the controls below it, in ${font ?? 'the system\'s font'}`, async () => {
  // The made-up flashing effect of the guard's tests flashes by design; it is played here only until the guard's words show,
  // in a browser nobody watches.
  const opened = await openAndWait(browser, site, openPage, { width: 320, height: 568 });
  const { page } = opened;
  try {
    if (font) await page.evaluate((name) => document.body.style.setProperty('font-family', `"${name}"`, 'important'), font);
    await registerSquare(page);
    await page.locator('#effect-list').selectOption('test-square');
    await page.locator('#flash-ok').check();
    await setSlider(page, '#param-0-depth', 1);
    const before = await draws(page);
    await page.locator('#test-video').click();
    await page.locator('#transport').waitFor({ state: 'visible' });
    await drawnAfter(page, before);
    await page.locator('#play').click();
    await page.waitForFunction(() => !document.getElementById('guard-note').hidden, null, { timeout: 20000 });
    await page.locator('#play').click(); // paused: the guard holds its words
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const got = await page.evaluate(() => {
      const box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height }; };
      return { stage: box('stage'), guard: box('guard-note'), note: box('test-video-note'), screen: window.innerHeight, guardShown: !document.getElementById('guard-note').hidden, noteShown: !document.getElementById('test-video-note').hidden };
    });
    console.log(`# 320 by 568, ${font ?? 'the system\'s font'}, both showing: stage ${Math.round(got.stage.top)} to ${Math.round(got.stage.bottom)} (guard's words ${Math.round(got.guard.height)} high, the note ${Math.round(got.note.height)}), ${Math.round(got.screen - got.stage.bottom)} pixels left below it`);
    assert.ok(got.guardShown && got.noteShown, 'both show');
    assert.ok(got.screen - got.stage.bottom >= 120, `the stage ends at ${got.stage.bottom} of ${got.screen}`);
    assert.equal(await page.locator('#test-video-note').evaluate((e) => Boolean(e.closest('#stage'))), false, 'the note is not in the held stage');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

// WB-16 round 2: the same 120 pixels with a profile chosen, as after the first load. Then the intensity row holds the slider and
// the button "Hold to see the original", which wrap to two lines at this width, so the held part is taller than with no profile.
for (const font of [null, 'DejaVu Sans']) test(`at 320 by 568 with a profile chosen, the test video loaded and the guard's words showing, the held stage leaves at least 120 pixels of the screen for the controls below it, in ${font ?? 'the system\'s font'}`, async () => {
  // The made-up flashing effect flashes by design; it is played only until the guard's words show, in a browser nobody watches.
  const opened = await openFirstLoad(browser, site, openPage, { width: 320, height: 568 });
  const { page } = opened;
  try {
    if (font) await page.evaluate((name) => document.body.style.setProperty('font-family', `"${name}"`, 'important'), font);
    await registerSquare(page);
    await chooseProfile(page, squareProfile('squarewave'), 'squarewave.json');
    await page.locator('#flash-gate').waitFor({ state: 'visible' });
    await page.locator('#flash-ok').check();
    await setSlider(page, '#intensity', 1);
    const before = await draws(page);
    await page.locator('#test-video').click();
    await page.locator('#transport').waitFor({ state: 'visible' });
    await drawnAfter(page, before);
    await page.locator('#play').click();
    await page.waitForFunction(() => !document.getElementById('guard-note').hidden, null, { timeout: 20000 });
    await page.locator('#play').click(); // paused: the guard holds its words
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const got = await page.evaluate(() => {
      const box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height }; };
      return { stage: box('stage'), row: box('intensity-row'), guard: box('guard-note'), screen: window.innerHeight, intensity: !document.getElementById('intensity-group').hidden, guardShown: !document.getElementById('guard-note').hidden };
    });
    console.log(`# 320 by 568, ${font ?? 'the system\'s font'}, with a profile: stage ${Math.round(got.stage.top)} to ${Math.round(got.stage.bottom)} (the intensity row ${Math.round(got.row.height)} high, the guard's words ${Math.round(got.guard.height)}), ${Math.round(got.screen - got.stage.bottom)} pixels left below it`);
    assert.ok(got.intensity && got.guardShown, 'the intensity and the guard\'s words show');
    assert.ok(got.row.height > 60, `the intensity row holds the slider and the button on two lines (${got.row.height} high)`);
    assert.ok(got.screen - got.stage.bottom >= 120, `the stage ends at ${got.stage.bottom} of ${got.screen}`);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
