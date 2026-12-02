// The page on a phone and on a desk: no sideways scroll at 360 and 320 pixels wide, controls a finger can press,
// the picture held in view while the controls scroll, two columns at 1280, enough contrast in light and in
// dark, and "Reset" only where there is something to go back to.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, WEB } from './support.mjs';
import { draws, drawnAfter, openAndWait, openFirstLoad, openEffects, chooseProfile, choosePicture, setSlider, registerFlasher, messageOf } from './uitools.mjs';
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

/** Every button, slider, list, tick box and summary (a folded part's heading, WB-16) on the page that can be seen, with the box a finger presses. */
function pressables(page) {
  return page.evaluate(() => {
    const out = [];
    // A closed <details> keeps its content's boxes but shows none of it (only its own summary): such an element is not seen.
    const folded = (e) => { for (let d = e.parentElement?.closest('details'); d; d = d.parentElement?.closest('details')) { if (!d.open && !(e.tagName === 'SUMMARY' && e.parentElement === d)) return true; } return false; };
    const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !folded(e); };
    for (const e of document.querySelectorAll('button, select, input[type="range"], input[type="checkbox"], label.button, summary')) {
      if (!visible(e)) continue;
      // A tick box is pressed through its label, which is the larger box.
      const box = (e.type === 'checkbox' ? e.closest('label') ?? e : e).getBoundingClientRect();
      const kind = e.tagName === 'BUTTON' || e.classList.contains('button') ? 'button' : e.tagName === 'SELECT' ? 'list' : e.tagName === 'SUMMARY' ? 'summary' : e.type === 'range' ? 'slider' : 'tick box';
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
  assert.deepEqual([...seen].sort(), ['button', 'list', 'slider', 'summary', 'tick box']);
}, { width: 360, height: 640 });

pageTest('the picture stays in view at 360 by 640: with the page scrolled to its last control the canvas is on the screen and no taller than half of it', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await openEffects(page); // a profile's effects start folded, and the last control is a slider in one
  const measure = () => page.evaluate(() => {
    const canvas = document.getElementById('picture').getBoundingClientRect();
    const last = [...document.querySelectorAll('#effect-controls input')].pop().getBoundingClientRect();
    const centre = document.elementFromPoint(canvas.left + canvas.width / 2, canvas.top + canvas.height / 2);
    return { onTop: centre === document.getElementById('picture'), top: canvas.top, bottom: canvas.bottom, height: canvas.height, screen: window.innerHeight, scrollable: document.documentElement.scrollHeight - window.innerHeight, scrolled: window.scrollY, lastTop: last.top, lastBottom: last.bottom };
  });
  const top = await measure();
  assert.ok(top.scrollable > 100, `the page is long enough to scroll (${top.scrollable})`);
  assert.ok(top.height <= top.screen / 2 + 0.5, `the canvas is ${top.height} high on a screen ${top.screen} high`);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(200);
  const end = await measure();
  assert.ok(end.scrolled >= end.scrollable - 1, 'scrolled to the end');
  assert.ok(end.top >= 0 && end.bottom <= end.screen, `the canvas is within the screen (${end.top} to ${end.bottom} of ${end.screen})`);
  assert.equal(end.onTop, true, 'the picture is on top: what is at its centre is the picture, so the controls do not scroll over it');
  assert.ok(end.height <= end.screen / 2 + 0.5, `and no taller than half of it (${end.height} of ${end.screen})`);
  assert.ok(end.lastTop >= end.bottom - 0.5 && end.lastBottom <= end.screen + 0.5, 'the last control is on the screen, below the picture and not under it');
  // A tall picture, as a phone films one, is held to half the screen too.
  await page.evaluate(() => window.scrollTo(0, 0));
  await loadClip(page, tall);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(200);
  const portrait = await measure();
  assert.ok(portrait.height <= portrait.screen / 2 + 0.5, `a tall video's canvas is ${portrait.height} high on a screen ${portrait.screen} high`);
  assert.ok(portrait.top >= 0 && portrait.bottom <= portrait.screen);
  assert.equal(portrait.onTop, true, 'and on top');
  // The picture is the profile's: moving the last control changes it, with both in view.
  const count = await draws(page);
  await setSlider(page, '#param-0-vividness', 1.1);
  await drawnAfter(page, count);
}, { width: 360, height: 640 });

pageTest('the picture is first on a phone, and the controls are in a column beside it at 1280 by 800', async (page) => {
  const boxes = () => page.evaluate(() => {
    const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
    return { controls: r('controls'), picture: r('picture') };
  });
  const wide = await boxes();
  assert.ok(wide.controls.right <= wide.picture.left, 'the controls are left of the picture');
  assert.ok(Math.abs(wide.controls.top - wide.picture.top) < 2, 'and they start level with it');
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(200);
  const narrow = await boxes();
  assert.ok(narrow.picture.bottom <= narrow.controls.top + 0.5, 'on a phone the picture is above the controls');
  assert.ok(narrow.controls.left < 40 && narrow.picture.left < 40, 'in one column');
}, { width: 1280, height: 800 });

pageTest('two columns at 1280 by 800: the controls on the left, the picture on the right, and the page does not scroll sideways', async (page) => {
  const found = await page.evaluate(() => {
    const c = document.getElementById('controls').getBoundingClientRect();
    const p = document.getElementById('picture').getBoundingClientRect();
    return { controlsRight: c.right, pictureLeft: p.left, pictureWidth: p.width, controlsWidth: c.width, controlsTop: c.top, pictureTop: p.top };
  });
  assert.ok(found.controlsRight <= found.pictureLeft);
  assert.ok(found.pictureWidth > found.controlsWidth, 'the picture has the wider column');
  assert.ok(Math.abs(found.controlsTop - found.pictureTop) < 2);
  await assertNoSideways(page, '1280 by 800');
}, { width: 1280, height: 800 });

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

for (const scheme of ['light', 'dark']) {
  pageTest(`contrast in ${scheme}: body text, a button, a muted line and the notice are at least 4.5 to 1 against their ground`, async (page) => {
    await page.emulateMedia({ colorScheme: scheme });
    await chooseProfile(page, example, 'example.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await page.locator('#picture-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('words') });
    await page.waitForFunction(() => !document.getElementById('message').hidden); // the message that a refusal puts on the page
    assert.ok((await messageOf(page)).length > 0);
    const checked = {
      'body text': 'main #controls .group label[for="profile-list"]',
      'the notice at the top': '#notice',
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
    assert.equal(luminance(body.rgb) > 0.5, scheme === 'light', `the ${scheme} set is the one in use`);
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
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement.id) === id) return;
    }
    assert.fail(`Tab did not reach ${id}`);
  };
  for (const id of ['picture-file', 'profile-file']) {
    const quiet = await outline(id);
    assert.ok(quiet.style === 'none' || quiet.width === 0, `${id}: no outline before it is focused`);
  }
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

// ---- the first load (WB-16) ----

for (const [width, height] of [[390, 844], [360, 640], [320, 568]]) {
  test(`the first load at ${width} by ${height}: nothing scrolls sideways, every control and summary is at least 40 pixels high (effects folded and open), and the picture stays in view and on top`, async () => {
    const opened = await openFirstLoad(browser, site, openPage, { width, height });
    const { page } = opened;
    try {
      await assertNoSideways(page, 'the first load');
      const check = async (what) => {
        const found = await pressables(page);
        for (const item of found) assert.ok(item.height >= 40 - 0.01, `${what}: ${item.kind} ${item.what} is ${item.height} pixels high`);
        return found;
      };
      const folded = await check('folded');
      assert.ok(folded.some((i) => i.kind === 'summary'), 'summaries were measured');
      assert.ok(folded.some((i) => i.what.includes('original')), 'and the button that shows the original');
      await openEffects(page);
      await page.locator('details.figures > summary').evaluateAll((all) => all.forEach((e) => e.click()));
      const open = await check('open');
      assert.ok(open.filter((i) => i.kind === 'slider').length > folded.filter((i) => i.kind === 'slider').length, 'sliders were measured once open');
      await assertNoSideways(page, 'the first load with every effect open');
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(200);
      const end = await page.evaluate(() => {
        const canvas = document.getElementById('picture').getBoundingClientRect();
        const centre = document.elementFromPoint(canvas.left + canvas.width / 2, canvas.top + canvas.height / 2);
        return { top: canvas.top, bottom: canvas.bottom, height: canvas.height, screen: window.innerHeight, onTop: centre === document.getElementById('picture') };
      });
      assert.ok(end.top >= 0 && end.bottom <= end.screen, `the canvas is within the screen (${end.top} to ${end.bottom} of ${end.screen})`);
      assert.equal(end.onTop, true, 'on top');
      assert.ok(end.height <= end.screen / 2 + 0.5, `and no taller than half of it (${end.height} of ${end.screen})`);
      assert.deepEqual(opened.problems, []);
    } finally {
      await page.close();
    }
  });
}
