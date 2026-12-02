// WB-16: the words the page shows a visitor. `title()` and `putText()` of web/lib/words.js on their own, and in the page: an
// effect's title from web/effects.json (or one made from its name) wherever a visitor sees a name, the names still the
// values and ids, and no backtick in any description, with `code` where the text had a pair of them.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { openFirstLoad, openAndWait, chooseProfile, drawnAfter, draws } from './uitools.mjs';
import { title } from '../lib/words.js';

const effects = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

// ---- title() on its own ----

test('title: the entry\'s own title when it has one, otherwise its name with the hyphens as spaces and a capital first letter', () => {
  assert.equal(title({ name: 'colour-suppression', title: 'Faded colour' }), 'Faded colour');
  assert.equal(title({ name: 'colour-suppression' }), 'Colour suppression');
  assert.equal(title({ name: 'symmetrical-texture-repetition' }), 'Symmetrical texture repetition');
  assert.equal(title({ name: 'contrast' }), 'Contrast');
  assert.equal(title({ name: 'stops', title: undefined }), 'Stops');
  assert.equal(title({ name: 'stops', title: '' }), 'Stops', 'an empty title is no title');
  assert.equal(title({ name: 'stops', title: '   ' }), 'Stops', 'and neither is one of spaces');
  assert.equal(title({ name: 'stops', title: 7 }), 'Stops', 'nor one that is not text');
});

// ---- putText() ----

/** What `putText` makes of `text` in the page: each child as [node name, its text]. */
const made = (page, text) => page.evaluate(async (words) => {
  const { putText } = await import('./lib/words.js');
  const element = document.createElement('p');
  element.append('old words');
  putText(element, words);
  return { children: [...element.childNodes].map((n) => [n.nodeName, n.textContent]), elements: element.querySelectorAll('*').length, html: element.innerHTML };
}, text);

test('putText: a pair of backticks becomes a <code> element, the rest text; an unclosed or empty one, and markup, stay text', async () => {
  const opened = await openFirstLoad(browser, site, openPage);
  const { page } = opened;
  try {
    assert.deepEqual((await made(page, 'once every `period` seconds')).children, [['#text', 'once every '], ['CODE', 'period'], ['#text', ' seconds']]);
    assert.deepEqual((await made(page, '`a` and `b`')).children, [['CODE', 'a'], ['#text', ' and '], ['CODE', 'b']], 'two pairs, and the old content is replaced');
    assert.deepEqual((await made(page, '`whole`')).children, [['CODE', 'whole']]);
    assert.deepEqual((await made(page, 'plain')).children, [['#text', 'plain']]);
    assert.deepEqual((await made(page, '')).children, [], 'no text, no children');
    const unclosed = await made(page, 'an `unclosed backtick');
    assert.deepEqual(unclosed.children, [['#text', 'an `unclosed backtick']], 'an unclosed backtick stays text, backtick and all');
    assert.equal(unclosed.elements, 0);
    assert.deepEqual((await made(page, 'a `` b')).children, [['#text', 'a `` b']], 'an empty pair is text');
    const markup = await made(page, '<img src=x onerror="window.__ran = 1"> and `<b>bold</b>`');
    assert.equal(markup.elements, 1, 'only the one <code>; the markup is not read');
    assert.deepEqual(markup.children, [['#text', '<img src=x onerror="window.__ran = 1"> and '], ['CODE', '<b>bold</b>']]);
    assert.ok(!markup.html.includes('<img'), 'the text is escaped, not an element');
    assert.equal(await page.evaluate(() => window.__ran), undefined);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('words.js builds with createElement and textContent only, never innerHTML', () => {
  const source = fs.readFileSync(path.join(WEB, 'lib/words.js'), 'utf8');
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(source.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
  const app = fs.readFileSync(path.join(WEB, 'app.js'), 'utf8');
  assert.ok(!/innerHTML/.test(app.replace(/\/\/.*$/gm, '')), 'nor does the page');
});

// ---- in the page ----

/** Opens the page with `effects.json` rewritten by `change`, through `page.route`, and waits for the first draw. */
async function openRewritten(change, size = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800, ...size } });
  page.setDefaultTimeout(15000);
  const problems = [];
  page.on('console', (message) => { if (message.type() === 'error') problems.push(`console error: ${message.text()}`); });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  await page.route('**/effects.json', async (route) => {
    const list = await (await route.fetch()).json();
    change(list);
    await route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(list) });
  });
  await page.goto(site.url);
  await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  return { page, problems };
}

test('the effect list shows each effect\'s title and keeps its name as the value; one given through effects.json is shown, and one without a title is made from its name', async () => {
  const { page, problems } = await openRewritten((list) => {
    list.find((e) => e.name === 'colour-suppression').title = 'A title given by a test';
    delete list.find((e) => e.name === 'dark-edge').title;
    list.find((e) => e.name === 'dark-edge').params.find((p) => p.name === 'darkness').title = 'How dark, by a test';
  });
  try {
    const options = await page.locator('#effect-list option').evaluateAll((all) => all.map((o) => [o.value, o.textContent]));
    assert.deepEqual(options.find(([value]) => value === 'colour-suppression'), ['colour-suppression', 'A title given by a test']);
    assert.deepEqual(options.find(([value]) => value === 'dark-edge'), ['dark-edge', 'Dark edge'], 'made from the name');
    for (const [value] of options) assert.match(value, /^[a-z]+(-[a-z]+)*$/, 'every value is a name');
    // The page's own list is the file's titles, for each effect it lists (an effect of `effects.json` with no module yet,
    // such as one a builder is still porting, is not in the list).
    for (const [value, text] of options.filter(([value]) => value !== 'colour-suppression' && value !== 'dark-edge')) {
      const entry = effects.find((e) => e.name === value);
      assert.ok(entry, `${value} is an effect of effects.json`);
      assert.equal(text, entry.title ?? title(entry), value);
    }
    assert.ok(options.length >= 15, `the list holds the effects the page draws (${options.length})`);
    // Chosen alone, an effect's heading and its sliders' labels are titles; the ids are names.
    await page.locator('#profile-list').selectOption('');
    await page.locator('#effect-list').selectOption('dark-edge');
    await page.waitForFunction(() => document.querySelector('#effect-controls summary')?.textContent === 'Dark edge');
    assert.equal(await page.locator('label[for="param-0-darkness"]').textContent(), 'How dark, by a test');
    assert.equal(await page.locator('label[for="param-0-reach"]').textContent(), 'Reach', 'a parameter without a title: its name, capitalised');
    // In a profile, the headings are the titles, in the profile's order.
    await page.locator('#profile-list').selectOption('ketamine');
    await page.waitForFunction(() => document.getElementById('controls').dataset.mode === 'profile' && document.querySelectorAll('details.effect').length > 0);
    const headings = await page.locator('details.effect > summary').allTextContents();
    const profile = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/ketamine.json'), 'utf8'));
    assert.deepEqual(headings, profile.effects.map((use) => {
      if (use.effect === 'colour-suppression') return 'A title given by a test';
      if (use.effect === 'dark-edge') return 'Dark edge';
      const entry = effects.find((e) => e.name === use.effect);
      return entry.title ?? title(entry);
    }));
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

test('no description shows a backtick: every effect chosen in turn, and a profile, show their words with <code> in its place', async () => {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    const names = await page.locator('#effect-list option').evaluateAll((all) => all.map((o) => o.value));
    assert.ok(names.length >= 16);
    let codes = 0;
    for (const name of names) {
      const before = await draws(page);
      await page.locator('#effect-list').selectOption(name);
      await drawnAfter(page, before);
      const text = await page.locator('#app').innerText();
      assert.ok(!text.includes('`'), `${name}: a backtick is on the page`);
      codes += await page.locator('#effect-controls code').count();
    }
    assert.ok(codes >= 4, `the descriptions that held backticks show <code> (${codes})`);
    await page.locator('#effect-list').selectOption('brightness-alteration');
    assert.ok((await page.locator('#effect-controls code').allTextContents()).includes('period'), 'brightness alteration shows a <code> holding period');
    assert.equal(await page.locator('#effect-controls .does code').first().evaluate((e) => e.tagName), 'CODE');
    // A profile's `about` and the source of its figures are put in the same way, and markup in them stays text.
    await chooseProfile(page, {
      format: 1, name: 'ticks', class: 'test',
      about: 'About `ticks` and <b>markup</b>.',
      effects: [{ effect: 'colour-enhancement', standing: 'guessed', source: 'Source `word` <i>here</i>.', params: { vividness: [[0, 0], [1, 1]] } }],
    }, 'ticks.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    assert.deepEqual(await page.locator('#about code').allTextContents(), ['ticks']);
    assert.equal(await page.locator('#about b').count(), 0);
    assert.equal(await page.locator('#about').textContent(), 'About ticks and <b>markup</b>.');
    assert.deepEqual(await page.locator('.figures code').allTextContents(), ['word']);
    assert.equal(await page.locator('.figures i').count(), 0);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
