// The page on a phone and on a desk: no sideways scroll at 360 and 320 pixels wide, controls a finger can press,
// the picture held in view while the controls scroll, two columns at 1280, enough contrast in light and in
// dark, and "Reset" only where there is something to go back to. The name on each small picture is whole at eight widths,
// with Tune open and closed, in two fonts and with the text twice as large. On a screen wide and low the play button is in view.
// WB-71: Tune, its parts, About, "Use your own" and "Save" open where they can be read, and a phone held sideways has a larger picture.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, WEB } from './support.mjs';
import { openingVideo } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, choosePicture, setSlider, registerFlasher, messageOf } from './uitools.mjs';
import { makeClip, loadClip } from './videotools.mjs';
import { opener, NOT_IN_THE_PAGE, needsNotInThePage } from './extratools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const LONG = 'a-profile-with-a-very-long-name-that-goes-on-and-on-and-on-and-on';

let site, browser, folder, clip, tall;
before(async () => {
  folder = tempFolder('phone');
  site = await serve();
  browser = await launch();
  clip = await makeClip(browser);
  tall = await makeClip(browser, { width: 90, height: 160, seconds: 1 }); // a phone's own shape: taller than the column is wide
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A copy of the site with a profile list of its own. */
function siteWith(listed) {
  const copy = fs.mkdtempSync(path.join(folder, 'site-'));
  fs.cpSync(WEB, copy, { recursive: true, filter: (source) => !source.includes(`${path.sep}tests`) });
  fs.writeFileSync(path.join(copy, 'profiles/index.json'), JSON.stringify(Object.keys(listed)));
  for (const [name, data] of Object.entries(listed)) fs.writeFileSync(path.join(copy, `profiles/${name}.json`), JSON.stringify(data));
  return copy;
}

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, async () => {
    const opened = await openAndWait(browser, options?.site ?? site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

const sideways = (page) => page.evaluate(() => ({
  page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  body: document.body.scrollWidth - document.documentElement.clientWidth,
  wide: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5 && e.getBoundingClientRect().width > 0 && !e.closest('.visually-hidden') && !e.classList.contains('visually-hidden')).map((e) => `${e.tagName}#${e.id}.${e.className}`),
}));

async function assertNoSideways(page, what) {
  const found = await sideways(page);
  assert.ok(found.page <= 0 && found.body <= 0, `${what}: the page scrolls sideways by ${found.page} pixels`);
  assert.deepEqual(found.wide, [], `${what}: these reach past the screen's right edge`);
}

for (const [width, height] of [[360, 640], [320, 568]]) {
  pageTest(`no sideways scroll at ${width} by ${height}: with the published profile list, with a long entry in it, and with a profile loaded from a file`, async (page, opened) => {
    await assertNoSideways(page, 'the published list');
    const names = await page.locator('#profile-list option').allTextContents();
    assert.ok(names.length >= 2, 'the published profile list has an entry besides "No profile"');
    await chooseProfile(page, { ...clone(example), name: 'a-file-with-a-very-long-name-that-keeps-on-going-and-going' }, 'a-file-with-a-very-long-name-that-keeps-on-going-and-going.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await assertNoSideways(page, 'a profile loaded from a file, with its long name in the list');
    await loadClip(page, clip);
    await assertNoSideways(page, 'a video loaded');
    await registerFlasher(page);
    const flashing = { format: 1, name: 'flasher', class: 'test', about: 'A made-up profile for a test.', effects: [{ effect: 'test-flash', standing: 'guessed', source: 'For a test. '.repeat(12), params: { depth: [[0, 0], [1, 0.6]] } }] };
    await chooseProfile(page, flashing, 'flasher.json');
    await page.locator('#flash-gate').waitFor({ state: 'visible' });
    await assertNoSideways(page, 'a profile that can flash');
    await page.locator('#picture-file').setInputFiles({ name: `${LONG}.txt`, mimeType: 'text/plain', buffer: Buffer.from('words') });
    await page.waitForFunction(() => !document.getElementById('message').hidden);
    await assertNoSideways(page, 'a refusal message');
  }, { width, height });

  test(`no sideways scroll at ${width} by ${height}: with a long profile name in the list, one the page cannot draw yet, and one it can`, async () => {
    const copy = siteWith({ example: clone(example), [LONG]: { ...clone(example), name: LONG } });
    const own = await serve(copy);
    const opened = await openAndWait(browser, own, openPage, { width, height });
    try {
      assert.ok((await opened.page.locator('#profile-list option').allTextContents()).includes(LONG));
      await assertNoSideways(opened.page, 'the long name in the list');
      await opened.page.locator('#profile-list').selectOption(LONG);
      await opened.page.waitForFunction(() => document.getElementById('profile-list').value !== '');
      await assertNoSideways(opened.page, 'the long name chosen');
    } finally {
      await opened.page.close();
      await own.close();
    }
  });
}

test('no sideways scroll at 360 by 640 with the entry that names effects the page does not have yet', async () => {
  // The published list's long entry reads "<name> (needs effects this page does not have yet)". Every real
  // effect has a module, so the entry is made here: the page is served one more effect with no module and a
  // profile that names it (extratools.mjs), and the test holds however many effects the page can draw.
  const opened = await openAndWait(browser, site, opener({ extraEffects: [NOT_IN_THE_PAGE], extraProfiles: { waiting: needsNotInThePage() } }), { width: 360, height: 640 });
  try {
    await opened.page.waitForFunction(() => /needs effects/.test(document.querySelector('#profile-list option[value="waiting"]')?.textContent ?? ''));
    const text = (await opened.page.locator('#profile-list option').allTextContents()).join('|');
    assert.match(text, /waiting \(needs effects this page does not have yet\)/);
    await assertNoSideways(opened.page, 'the entry that needs effects');
  } finally {
    await opened.page.close();
  }
});

/** Every button, slider, list and tick box on the page that can be seen, with the box a finger presses. */
function pressables(page) {
  return page.evaluate(() => {
    const out = [];
    const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    for (const e of document.querySelectorAll('button, select, input[type="range"], input[type="checkbox"], label.button')) {
      if (!visible(e)) continue;
      // A tick box is pressed through its label, which is the larger box.
      const box = (e.type === 'checkbox' ? e.closest('label') ?? e : e).getBoundingClientRect();
      const kind = e.tagName === 'BUTTON' || e.classList.contains('button') ? 'button' : e.tagName === 'SELECT' ? 'list' : e.type === 'range' ? 'slider' : 'tick box';
      out.push({ kind, what: `${e.tagName.toLowerCase()}#${e.id || e.htmlFor || ''} ${(e.textContent || '').trim().slice(0, 30)}`, height: box.height });
    }
    return out;
  });
}

pageTest('controls are large enough at 360 by 640: each button, slider, list and tick box is at least 40 pixels high', async (page) => {
  const seen = new Set();
  const check = async (what) => {
    const found = await pressables(page);
    for (const item of found) {
      seen.add(item.kind);
      assert.ok(item.height >= 40 - 0.01, `${what}: ${item.kind} ${item.what} is ${item.height} pixels high`);
    }
    return found;
  };
  await check('with no profile'); // the effect list and an effect's sliders
  await registerFlasher(page);
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, clip);
  const withVideo = await check('with a profile and a video');
  assert.ok(withVideo.some((i) => i.what.includes('play')), 'the play button was measured');
  assert.ok(withVideo.some((i) => i.what.includes('position')), 'the position slider was measured');
  const flashing = { format: 1, name: 'flasher', class: 'test', about: 'A made-up profile for a test.', effects: [{ effect: 'test-flash', standing: 'guessed', source: 'For a test.', params: { depth: [[0, 0], [1, 0.6]] } }] };
  await chooseProfile(page, flashing, 'flasher.json');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await check('with the flash box');
  assert.deepEqual([...seen].sort(), ['button', 'list', 'slider', 'tick box']);
}, { width: 360, height: 640 });

// FL-07 replaced WB-26's tick box with the "Flashing" list, which shows once the flash notice is answered.
for (const [width, height] of [[320, 568], [360, 640], [390, 844]]) {
  pageTest(`the "Flashing" list (FL-07) at ${width} by ${height}: with a video it shows, nothing scrolls sideways, and it is at least 40 pixels high`, async (page) => {
    await loadClip(page, clip);
    await page.locator('#flash-mode-group').waitFor({ state: 'visible' });
    await assertNoSideways(page, 'the list showing');
    const found = await pressables(page);
    const box = found.find((item) => item.what.includes('flash-mode'));
    assert.ok(box, 'the list was measured');
    assert.ok(box.height >= 40 - 0.01, `the list is ${box.height} pixels high`);
  }, { width, height });
}

pageTest('the picture stays in view at 360 by 640: with the page scrolled to its last control the canvas is on the screen and no taller than half of it', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  // With `toEnd` the page is scrolled to its end in the same call as the measure, so that it cannot change between them (HK-29).
  const measure = (toEnd = false) => page.evaluate((end) => {
    if (end) window.scrollTo(0, document.documentElement.scrollHeight);
    const canvas = document.getElementById('picture').getBoundingClientRect();
    // Since WB-36 the last control is Tune's last one on show (an effect's sliders are in rows that open, and Tune has parts after them).
    const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const last = [...document.querySelectorAll('#tune :is(input:not([type="file"]), select, button, textarea, label.btn)')].filter(shown).pop().getBoundingClientRect();
    const centre = document.elementFromPoint(canvas.left + canvas.width / 2, canvas.top + canvas.height / 2);
    return { onTop: centre === document.getElementById('picture'), top: canvas.top, bottom: canvas.bottom, height: canvas.height, screen: window.innerHeight, scrollable: document.documentElement.scrollHeight - window.innerHeight, scrolled: window.scrollY, lastTop: last.top, lastBottom: last.bottom };
  }, toEnd);
  const top = await measure();
  assert.ok(top.scrollable > 100, `the page is long enough to scroll (${top.scrollable})`);
  assert.ok(top.height <= top.screen / 2 + 0.5, `the canvas is ${top.height} high on a screen ${top.screen} high`);
  await page.waitForTimeout(200);
  const end = await measure(true);
  assert.ok(end.scrolled >= end.scrollable - 1, 'scrolled to the end');
  assert.ok(end.top >= 0 && end.bottom <= end.screen, `the canvas is within the screen (${end.top} to ${end.bottom} of ${end.screen})`);
  assert.equal(end.onTop, true, 'the picture is on top: what is at its centre is the picture, so the controls do not scroll over it');
  assert.ok(end.height <= end.screen / 2 + 0.5, `and no taller than half of it (${end.height} of ${end.screen})`);
  assert.ok(end.lastTop >= end.bottom - 0.5 && end.lastBottom <= end.screen + 0.5, 'the last control is on the screen, below the picture and not under it');
  // A tall picture, as a phone films one, is held to half the screen too.
  await page.evaluate(() => window.scrollTo(0, 0));
  await loadClip(page, tall);
  await page.waitForTimeout(200);
  const portrait = await measure(true);
  assert.ok(portrait.height <= portrait.screen / 2 + 0.5, `a tall video's canvas is ${portrait.height} high on a screen ${portrait.screen} high`);
  assert.ok(portrait.top >= 0 && portrait.bottom <= portrait.screen);
  assert.equal(portrait.onTop, true, 'and on top');
  // The picture is the profile's: moving the last control changes it, with both in view.
  const count = await draws(page);
  await setSlider(page, '#param-0-vividness', 1.1);
  await drawnAfter(page, count);
}, { width: 360, height: 640 });

// WB-36 changed the desktop layout: the controls are one band under the picture, and Tune, open, is a column beside it.
pageTest('the picture is first on a phone, and on a desktop the controls are under it and Tune is a column beside it at 1280 by 800', async (page) => {
  const boxes = () => page.evaluate(() => {
    const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
    return { controls: r('controls'), picture: r('picture'), tune: r('tune') };
  });
  const wide = await boxes();
  assert.ok(wide.controls.top >= wide.picture.bottom - 0.5, 'the controls are under the picture');
  assert.ok(wide.tune.left >= wide.picture.right, 'Tune is right of the picture');
  assert.ok(Math.abs(wide.tune.top - wide.picture.top) < 2, 'and starts level with it');
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(200);
  const narrow = await boxes();
  assert.ok(narrow.picture.bottom <= narrow.controls.top + 0.5, 'on a phone the picture is above the controls');
  assert.ok(narrow.controls.left < 40 && narrow.picture.left < 40, 'in one column');
}, { width: 1280, height: 800 });

// WB-59: with Tune closed the strip of substances is a column beside the picture, and the slider and the buttons are under
// both, all in the first screenful. With Tune open the strip is one row under the picture.
const boxes = (page) => page.evaluate(() => {
  const box = (element) => { const { left, right, top, bottom, width, height } = element.getBoundingClientRect(); return { left, right, top, bottom, width, height }; };
  return {
    picture: box(document.getElementById('picture')),
    controls: box(document.getElementById('controls')),
    actions: box(document.querySelector('.actions')),
    chips: [...document.querySelectorAll('#substances .chip')].map(box),
  };
});
for (const [width, height, widest] of [[1440, 900, 1440], [1920, 1080, 1560]]) {
  pageTest(`at ${width} by ${height} with Tune closed the substances are a column beside the picture, no taller than it, the slider and the buttons are in view under it, and the page does not scroll sideways`, async (page) => {
    await page.locator('#tune-close').click();
    const { picture, controls, actions, chips } = await boxes(page);
    assert.ok(picture.width >= 1100, `the picture is ${picture.width} wide`);
    assert.equal(chips.length, 6, 'five drafts and None');
    for (const chip of chips) {
      assert.ok(chip.left >= picture.right && Math.abs(chip.left - chips[0].left) < 1, 'each button is in one column right of the picture');
      assert.ok(chip.top >= picture.top - 1 && chip.bottom <= picture.bottom + 1, `a button from ${chip.top} to ${chip.bottom} beside a picture from ${picture.top} to ${picture.bottom}`);
      assert.ok(Math.abs(chip.width / chip.height - 16 / 9) < 0.02, 'as wide as its picture');
    }
    assert.ok(Math.abs(picture.left - (width - chips[0].right)) < 2 && chips[0].right - picture.left <= widest, 'the two together are centred');
    assert.ok(controls.top >= picture.bottom && Math.abs(controls.left - picture.left) < 2 && Math.abs(controls.right - chips[0].right) < 2, 'the controls are a band under both');
    assert.ok(actions.bottom <= height, `the buttons end at ${actions.bottom} of ${height}`);
    await assertNoSideways(page, `${width} by ${height}`);
  }, { width, height });
}

pageTest('at 1440 by 900 with Tune open the substances are one row under the picture', async (page) => {
  const { picture, controls, chips } = await boxes(page);
  assert.ok(chips.every((chip) => Math.abs(chip.top - chips[0].top) < 1 && chip.top >= picture.bottom && chip.bottom <= controls.top + 0.5));
  await assertNoSideways(page, '1440 by 900, Tune open');
}, { width: 1440, height: 900 });

// ---- the names on the small pictures ----

/** Sets every text on the page to `scale` times the size the style gives it at this width, in `font` where one is given. */
const setText = (page, scale, font) => page.evaluate(([scale, font]) => {
  document.body.style.fontFamily = font ?? '';
  const all = [document.body, ...document.body.querySelectorAll('*')];
  for (const element of all) element.style.fontSize = '';
  if (scale === 1) return;
  const sizes = all.map((element) => parseFloat(getComputedStyle(element).fontSize));
  all.forEach((element, k) => { element.style.fontSize = `${sizes[k] * scale}px`; });
}, [scale, font]);

/**
 * What is wrong with the names on the small pictures and with the height of the buttons, as a list of words. A name is whole
 * when no word of it is broken over two lines, but for a file's name, which may be longer than any line, and unclipped when
 * every line of it is inside its button. A button is inside the page's own column, not under Tune or off the screen.
 */
const namesAt = (page) => page.evaluate(() => {
  const wrong = [];
  const chips = [...document.querySelectorAll('.chip')];
  const tune = document.getElementById('tune').getBoundingClientRect(); // nothing by nothing while it is closed
  // Tune's column begins where the page's own ends, but on a phone Tune is over the page from edge to edge.
  const edge = tune.left > 0 ? tune.left : document.documentElement.clientWidth;
  for (const chip of chips) {
    const box = chip.getBoundingClientRect();
    if (box.left < 0 || box.right > edge) wrong.push(`the button "${chip.textContent}" is from ${box.left.toFixed(1)} to ${box.right.toFixed(1)}, past the edge at ${edge}`);
    const walker = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT);
    const text = walker.nextNode();
    for (const { 0: word, index } of text.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      const lines = [...range.getClientRects()];
      const at = `"${word}" of "${text.data}" in a button of ${box.width.toFixed(1)} by ${box.height.toFixed(1)}`;
      if (lines.length !== 1 && chip.dataset.profile !== '#file') wrong.push(`${at} is on ${lines.length} lines`);
      for (const line of lines) {
        if (line.top < box.top || line.bottom > box.bottom || line.left < box.left || line.right > box.right) wrong.push(`${at} is cut: ${line.left.toFixed(1)} to ${line.right.toFixed(1)} across, ${(line.top - box.top).toFixed(1)} to ${(line.bottom - box.top).toFixed(1)} down`);
      }
    }
  }
  for (const button of document.querySelectorAll('button, label.btn')) {
    const box = button.getBoundingClientRect();
    if (box.width > 0 && box.height < 40 - 0.01) wrong.push(`the button "${button.textContent.trim()}" is ${box.height.toFixed(1)} high`);
  }
  return { wrong, names: chips.map((chip) => chip.textContent) };
});

for (const [size, scale] of [['', 1], [' with its text twice as large', 2]]) {
  pageTest(`the name on each small picture is whole and unclipped, and each button at least 40 pixels high, from 320 to 1600 wide${size}, with Tune open and closed, in two fonts`, async (page) => {
    // A profile from a file is a button too, and its name is long: the one "Save settings" gives a file of the psilocybin draft.
    await chooseProfile(page, { ...clone(example), name: 'psilocybin-draft-matched' }, 'psilocybin-draft-matched.json');
    await page.locator('#substances .chip[data-profile="#file"]').waitFor();
    await page.locator('#own-open').click(); // the page's three scenes
    const wrong = [];
    for (const width of [320, 390, 900, 960, 1024, 1100, 1280, 1600]) {
      await page.setViewportSize({ width, height: 800 });
      for (const tune of [true, false]) {
        await page.evaluate((open) => { if (open === document.getElementById('tune').hidden) document.getElementById('tune-open').click(); }, tune);
        assert.equal(await page.locator('#tune').isVisible(), tune);
        for (const font of [null, '"DejaVu Sans"']) {
          await setText(page, scale, font);
          const found = await namesAt(page);
          assert.equal(found.names.length, 10, `five drafts, the file, None and three scenes: ${found.names}`);
          wrong.push(...found.wrong.map((words) => `${width} wide, Tune ${tune ? 'open' : 'closed'}, ${font ?? 'the browser\'s font'}: ${words}`));
        }
        await setText(page, 1, null);
      }
    }
    assert.equal(wrong.length, 0, `${wrong.length} faults, of which the first:\n${wrong.slice(0, 12).join('\n')}`);
  });
}

for (const [width, height] of [[945, 396], [900, 375]]) {
  pageTest(`on a screen of ${width} by ${height}, a large phone held sideways, the play button is in view, with Tune closed and open`, async (page) => {
    await loadClip(page, clip);
    for (const tune of ['open', 'closed']) {
      if (tune === 'closed') await page.locator('#tune-close').click();
      const { top, bottom } = await page.evaluate(() => {
        window.scrollTo(0, 0); // as the page opens
        const { top, bottom } = document.getElementById('play').getBoundingClientRect();
        return { top, bottom };
      });
      assert.ok(top >= 0 && bottom <= height, `with Tune ${tune} the play button is from ${top} to ${bottom} of ${height}`);
    }
  }, { width, height });
}

// ---- what a press opens is seen (WB-71) ----

/** Waits until nothing on the page has scrolled for half a second. */
const settled = (page) => page.evaluate(() => new Promise((resolve) => {
  let at = scrollY;
  let since = performance.now();
  const look = () => {
    if (scrollY !== at) { at = scrollY; since = performance.now(); }
    if (performance.now() - since > 500) resolve(); else requestAnimationFrame(look);
  };
  look();
}));

/** What is at the middle of each of these on the screen that is not the thing itself, as a list of words. `#notice` is judged by its first line. */
const unseen = (page, ...selectors) => page.evaluate((all) => all.flatMap((selector) => {
  const element = document.querySelector(selector);
  const box = element.getBoundingClientRect();
  const y = selector === '#notice' ? box.top + 10 : box.top + box.height / 2;
  const hit = document.elementFromPoint(box.left + box.width / 2, y);
  return hit && element.contains(hit) ? [] : [`${selector} at ${Math.round(y)} of ${innerHeight}: ${hit ? hit.id || hit.className || hit.tagName : 'off the screen'}`];
}), selectors);

const reload = async (page) => { // the page as a visitor finds it: scrolled to its top, with every panel closed
  await page.evaluate(() => { for (const id of ['tune', 'about-panel', 'own', 'saving']) if (!document.getElementById(id).hidden) document.querySelector(`[aria-controls="${id}"]`).click(); });
  await settled(page);
  await page.evaluate(() => window.scrollTo(0, 0));
};

for (const [width, height] of [[390, 844], [844, 390], [768, 1024], [1440, 900]]) {
  pageTest(`WB-71: at ${width} by ${height} Tune, About, "Use your own" and "Save" each open where their first words and buttons are seen`, async (page) => {
    await openingVideo(page);
    await reload(page);
    await page.locator('#tune-open').click();
    await settled(page);
    assert.deepEqual(await unseen(page, '#tune-title', '#tune-close', '#profile-list'), [], 'after "Tune"');
    if (width < 900) {
      for (const part of ['tune-sound', 'tune-effects']) {
        await page.locator(`#tune .tabs button[data-part="${part}"]`).click();
        await settled(page);
        assert.deepEqual(await unseen(page, '#tune .tabs'), [], `the row of names stays in view at ${part}`);
        const { top, row } = await page.evaluate((id) => ({ top: document.getElementById(id).getBoundingClientRect().top, row: document.querySelector('#tune .tabs').getBoundingClientRect().bottom }), part);
        assert.ok(top >= row - 1, `${part} starts at ${top}, and the row ends at ${row}`);
      }
    }
    await reload(page);
    await page.locator('#about-open').click();
    await settled(page);
    assert.deepEqual(await unseen(page, '#about-title', '#about-close', '#notice'), [], 'after "About"');
    await reload(page);
    await page.locator('#own-open').click();
    await settled(page);
    assert.deepEqual(await unseen(page, 'label[for="picture-file"]'), [], 'after "Use your own"');
    await page.locator('#save-open').click();
    await settled(page);
    assert.deepEqual(await unseen(page, '#save-video'), [], 'after "Save", with "Use your own" open');
    assert.equal(await page.locator('#own').isVisible(), true, 'which stays open');
    await assertNoSideways(page, 'with both open');
  }, { width, height, start: null });
}

pageTest('WB-71: on a phone "Use your own" closes once a photo is on show and "Save picture" is then seen after "Save"; it stays for the page\'s scenes', async (page) => {
  await reload(page);
  await page.locator('#own-open').click();
  await page.locator('#places [data-place="room"]').click();
  await page.waitForFunction(() => document.querySelector('#places [data-place="room"]').getAttribute('aria-pressed') === 'true');
  assert.equal(await page.locator('#own').isVisible(), true, 'a scene leaves it open');
  await page.locator('#picture-file').focus();
  await choosePicture(page, path.join(WEB, 'sample.png'));
  await page.locator('#own').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'own-open', 'the focus of the chooser goes to its button and is not lost');
  assert.equal(await page.locator('#own-open').getAttribute('aria-expanded'), 'false');
  await page.locator('#save-open').click();
  await settled(page);
  assert.deepEqual(await unseen(page, '#save'), []);
}, { width: 390, height: 844, start: null });

pageTest('WB-71: on a phone held sideways, 844 by 390, the picture has three quarters of the height, 520 by 293, and scrolls away with the page', async (page) => {
  const picture = () => page.evaluate(() => {
    const canvas = document.getElementById('picture');
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / canvas.width, box.height / canvas.height);
    return { width: canvas.width * scale, height: canvas.height * scale, bottom: box.bottom };
  });
  const got = await picture();
  assert.ok(Math.abs(got.width - 520) <= 1 && Math.abs(got.height - 293) <= 1, `${got.width} by ${got.height}`);
  await page.evaluate(() => window.scrollTo(0, 600));
  assert.ok((await picture()).bottom < 0, 'it is not held');
}, { width: 844, height: 390, start: null });

// ---- contrast ----

function channels(text) {
  const m = text.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/) ?? text.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/);
  if (!m) throw new Error(`cannot read the colour ${text}`);
  const scale = text.startsWith('color(') ? 255 : 1;
  const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : Number(m[4]);
  return { rgb: [m[1], m[2], m[3]].map((v) => Number(v) * scale), alpha };
}
function luminance([r, g, b]) {
  const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
const ratio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

/** The colours the browser reports for an element's text and for what is behind it (the nearest ancestor that paints one). */
function coloursOf(page, selector) {
  return page.locator(selector).first().evaluate((element) => {
    const text = getComputedStyle(element).color;
    let ground = null;
    for (let e = element; e; e = e.parentElement) {
      const bg = getComputedStyle(e).backgroundColor;
      if (!/rgba\(.*,\s*0\)$|transparent/.test(bg)) { ground = bg; break; }
    }
    return { text, ground: ground ?? getComputedStyle(document.body).backgroundColor };
  });
}

// WB-36: the page is dark whatever the device's setting (as in a cinema), so both settings are held to the dark set; the selectors
// follow the controls into Tune and the caution line under the controls.
for (const scheme of ['light', 'dark']) {
  pageTest(`contrast in ${scheme}: body text, a button, a muted line and the caution are at least 4.5 to 1 against their ground`, async (page) => {
    await page.emulateMedia({ colorScheme: scheme });
    await chooseProfile(page, example, 'example.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await page.locator('#picture-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('words') });
    await page.waitForFunction(() => !document.getElementById('message').hidden); // the message that a refusal puts on the page
    assert.ok((await messageOf(page)).length > 0);
    const checked = {
      'body text': '#tune .group label[for="profile-list"]',
      'the caution under the controls': '#caution',
      'a substance button': '#substances .chip[aria-pressed="false"]',
      'the intensity\'s name': 'label[for="intensity"]',
      'a button': '#save',
      'a button that is a label': 'label[for="picture-file"]',
      'a muted line': '.summary',
      'the page\'s message': '#message',
      'a list': '#profile-list',
    };
    for (const [what, selector] of Object.entries(checked)) {
      const { text, ground } = await coloursOf(page, selector);
      const t = channels(text);
      const g = channels(ground);
      assert.equal(g.alpha, 1, `${what}: its ground is opaque`);
      const got = ratio(t.rgb, g.rgb);
      assert.ok(got >= 4.5, `${scheme}, ${what}: ${text} on ${ground} is ${got.toFixed(2)} to 1`);
    }
    const body = channels((await coloursOf(page, 'body')).ground);
    assert.ok(luminance(body.rgb) < 0.05, `the page is dark in the ${scheme} setting`);
  });
}

pageTest('"Reset" and its note are shown only with a profile, since with none there is nothing to go back to', async (page) => {
  assert.equal(await page.locator('#reset').isVisible(), false);
  assert.equal(await page.locator('#reset-note').isVisible(), false);
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#reset').isVisible(), true);
  assert.equal(await page.locator('#reset-note').isVisible(), true);
  await page.locator('#profile-list').selectOption('');
  await page.locator('#single').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#reset').isVisible(), false);
  assert.equal(await page.locator('#reset-note').isVisible(), false);
});

pageTest('the page asks for a video as well as a picture', async (page) => {
  assert.equal((await page.locator('label[for="picture-file"]').textContent()).trim(), 'Choose a picture or a video');
  const accept = await page.locator('#picture-file').getAttribute('accept');
  assert.match(accept, /image\//);
  assert.match(accept, /video\//);
});

pageTest('a file button shows a visible outline when it is tabbed to, and not otherwise', async (page) => {
  const outline = (id) => page.evaluate((forId) => {
    const style = getComputedStyle(document.querySelector(`label[for="${forId}"]`));
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  }, id);
  const tabTo = async (id) => {
    for (let i = 0; i < 80; i++) { // WB-36 put the file buttons under "Use your own" and Tune, with more controls before them
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement.id) === id) return;
    }
    assert.fail(`Tab did not reach ${id}`);
  };
  for (const id of ['picture-file', 'profile-file']) {
    const quiet = await outline(id);
    assert.ok(quiet.style === 'none' || quiet.width === 0, `${id}: no outline before it is focused`);
  }
  await page.locator('#own-open').click(); // "Choose a picture or a video" is one of the three choices of "Use your own" (WB-36)
  await page.locator('body').click({ position: { x: 1, y: 1 } });
  await tabTo('picture-file');
  const first = await outline('picture-file');
  assert.ok(first.style !== 'none' && first.width >= 2, `"Choose a picture or a video" has an outline when tabbed to (${first.style} ${first.width})`);
  await tabTo('profile-file');
  const second = await outline('profile-file');
  assert.ok(second.style !== 'none' && second.width >= 2, `"Load a profile file" has an outline when tabbed to (${second.style} ${second.width})`);
  const left = await outline('picture-file');
  assert.ok(left.style === 'none' || left.width === 0, 'and the first loses it when the focus moves on');
}, { width: 360, height: 640 });
