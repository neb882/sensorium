// WB-16: what a first-time visitor gets with no action: the photograph, still, through the first profile the list names at 0.5,
// drawn once, with its credit; the credit's going; the fallback when that profile cannot be had; and the favicon.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, tempFolder, WEB } from './support.mjs';
import { compare, pageRender, samePixels, differentPixels, rgbaToRgb } from './pagetools.mjs';
import { draws, drawnAfter, openFirstLoad, lastPicture, choosePicture } from './uitools.mjs';
import { makeClip, loadClip, canvasPixels } from './videotools.mjs';

const SAMPLE = path.join(WEB, 'sample.png');
const ADDRESS = 'commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg';
const listed = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/index.json'), 'utf8'));
const first = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${listed[0]}.json`), 'utf8'));
const photo = () => readPng(path.join(WEB, 'photo.png'));

let site, browser, folder, recorded;
before(async () => {
  folder = tempFolder('first-load');
  site = await serve();
  browser = await launch();
  recorded = await makeClip(browser);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const underSite = (opened, where = site) => {
  for (const url of opened.requests) {
    if (url.startsWith('blob:') || url.startsWith('data:')) continue;
    assert.ok(url.startsWith(where.url), `a request for ${url}, which is not under ${where.url}`);
  }
};

test('the first load: one draw, the photograph through the first listed profile at 0.5 exactly, read in the order profile then photograph, and nothing of sample.png', async () => {
  const opened = await openFirstLoad(browser, site, openPage);
  const { page } = opened;
  try {
    await page.waitForTimeout(700); // anything else the page meant to draw would have been drawn by now
    assert.equal(await draws(page), 1, 'drawn once');
    assert.equal(await page.locator('#profile-list').inputValue(), listed[0], 'the first listed profile is chosen');
    assert.equal(await page.locator('#intensity').inputValue(), '0.5');
    assert.equal(await page.locator('#intensity-group').isVisible(), true);
    assert.equal(await page.locator('#transport').isVisible(), false, 'a still picture');
    assert.equal(await page.locator('#message').isVisible(), false, 'and nothing to say');
    assert.ok((await page.locator('#about').textContent()).startsWith(first.about.slice(0, 40)), 'its about is shown');

    const shown = await lastPicture(page);
    const original = photo();
    assert.deepEqual([shown.width, shown.height], [original.width, original.height]);
    const wanted = await pageRender(page, original, first, 0.5);
    samePixels(shown, wanted, 'the canvas holds window.sensorium.render of the photograph through the first profile at 0.5 (0 levels)');
    const onCanvas = await canvasPixels(page);
    samePixels({ width: onCanvas.width, height: onCanvas.height, rgb: rgbaToRgb(onCanvas.rgba) }, shown, 'and the canvas on the screen is that render');
    const mean = compare(shown, original).mean;
    console.log(`# first load: mean difference from the photograph ${mean.toFixed(2)} levels (${listed[0]})`);
    assert.ok(mean >= 2.5, `the picture differs from the photograph by ${mean.toFixed(2)} levels on average`);

    const urls = opened.requests.map((u) => u.slice(site.url.length));
    assert.equal(urls.filter((u) => u === 'photo.png').length, 1, 'the photograph is read once');
    assert.ok(!urls.includes('sample.png'), 'sample.png is not asked for');
    // The profile is asked for twice: once by the list's check of what each entry needs (`readListed`), and once by the first
    // load itself. The first load's own read is the last one, and it comes before the photograph's.
    const profileReads = urls.flatMap((u, i) => (u === `profiles/${listed[0]}.json` ? [i] : []));
    assert.equal(profileReads.length, 2, 'the first profile was read by the list and by the first load');
    assert.ok(profileReads[1] < urls.indexOf('photo.png'), 'the first load reads the profile before the photograph');
    assert.deepEqual(opened.problems, []);
    underSite(opened);
  } finally {
    await page.close();
  }
});

test('the credit: the words and the address as text, shown with the photograph on show', async () => {
  const opened = await openFirstLoad(browser, site, openPage);
  const { page } = opened;
  try {
    const credit = page.locator('#photo-credit');
    assert.equal(await credit.isVisible(), true);
    const text = await credit.textContent();
    for (const words of ['A photograph', '"Path through moss into Gullmarsskogen ravine"', 'by W.carter', 'CC0 1.0', ADDRESS]) assert.ok(text.includes(words), `${words}: ${text}`);
    assert.ok(!text.includes('http'), 'no scheme');
    assert.equal(await page.locator('#photo-credit a').count(), 0, 'the address is text, not a link');
    // It is not in the held part of the screen.
    assert.equal(await credit.evaluate((e) => Boolean(e.closest('#stage'))), false);
  } finally {
    await page.close();
  }
});

test('the credit is hidden after a picture of the visitor\'s own, after a recorded video and after the test video, and comes back only with a new page load', async () => {
  const opened = await openFirstLoad(browser, site, openPage);
  const { page } = opened;
  try {
    const credit = page.locator('#photo-credit');
    assert.equal(await credit.isVisible(), true);
    // The visitor's own picture.
    let count = await draws(page);
    await choosePicture(page, SAMPLE);
    await drawnAfter(page, count);
    assert.equal(await credit.isVisible(), false, 'after the visitor\'s own picture');
    // Back to a picture again by the profile list and effect: the credit does not return.
    await page.locator('#profile-list').selectOption('');
    await page.locator('#profile-list').selectOption(listed[0]);
    await page.waitForTimeout(300);
    assert.equal(await credit.isVisible(), false, 'a profile chosen does not bring it back');
    // A recorded video.
    await loadClip(page, recorded);
    assert.equal(await credit.isVisible(), false, 'after a recorded video');
    // The test video.
    count = await draws(page);
    await page.locator('#test-video').click();
    await page.locator('#test-video-note').waitFor({ state: 'visible' });
    await drawnAfter(page, count);
    assert.equal(await credit.isVisible(), false, 'after the test video');
    assert.equal(await page.locator('#test-video-note').isVisible(), true, 'its own words are shown');
    // A picture again: still hidden.
    count = await draws(page);
    await choosePicture(page, SAMPLE);
    await drawnAfter(page, count);
    assert.equal(await credit.isVisible(), false, 'and after a picture once more');
    assert.deepEqual(opened.problems, []);
    // A new load shows it again.
    await page.reload();
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
    assert.equal(await page.locator('#photo-credit').isVisible(), true, 'a new page load shows it');
  } finally {
    await page.close();
  }
});

// ---- the fallback ----

/** A copy of the site with a profile list of its own, and changes to what it serves, for the cases the real list does not make. */
function siteWith({ index, profiles = {}, effects = null, drop = [] }) {
  const copy = fs.mkdtempSync(path.join(folder, 'site-'));
  fs.cpSync(WEB, copy, { recursive: true, filter: (source) => !source.includes(`${path.sep}tests`) });
  fs.writeFileSync(path.join(copy, 'profiles/index.json'), typeof index === 'string' ? index : JSON.stringify(index));
  for (const [name, data] of Object.entries(profiles)) fs.writeFileSync(path.join(copy, `profiles/${name}.json`), JSON.stringify(data));
  if (effects) fs.writeFileSync(path.join(copy, 'effects.json'), JSON.stringify(effects(JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8')))));
  for (const file of drop) fs.rmSync(path.join(copy, file), { force: true });
  return copy;
}

const MISSING = { name: 'not-in-the-page', title: 'Made up', summary: 'Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'Made up.', strength: true, steady: false }] };
const profileOf = (name, effect, params) => ({ format: 1, name, class: 'test', about: 'Written by a test.', effects: [{ effect, standing: 'guessed', source: 'For a test.', params }] });

const FALLBACKS = {
  'an index that lists only a profile needing an effect the page has no module for': {
    index: ['waiting'],
    profiles: { waiting: profileOf('waiting', MISSING.name, { amount: [[0, 0], [1, 1]] }) },
    effects: (list) => [...list, MISSING],
  },
  'an empty index': { index: [] },
  'an index that cannot be read': { index: 'this is not json' },
  'an index whose first profile is refused': {
    index: ['broken'],
    profiles: { broken: { ...profileOf('broken', 'colour-enhancement', { vividness: [[0, 0], [1, 1]] }), format: 9 } },
  },
  'an index whose first profile needs the flash tick box': {
    index: ['flashy'],
    profiles: { flashy: profileOf('flashy', 'brightness-alteration', { stops: [[0, 0], [1, -1]] }) },
    effects: (list) => { list.find((e) => e.name === 'brightness-alteration').flicker = true; return list; },
    first: 'chromatic-aberration', // the list's first effect is marked as able to flash, so the next one is chosen
  },
};

for (const [what, spec] of Object.entries(FALLBACKS)) {
  test(`the fallback with ${what}: the first effect of the list that cannot flash, at the middle of its strength, drawn once`, async () => {
    const own = await serve(siteWith(spec));
    let page = null;
    try {
      const opened = await openFirstLoad(browser, own, openPage);
      page = opened.page;
      await page.waitForTimeout(500);
      assert.equal(await draws(page), 1);
      assert.equal(await page.locator('#profile-list').inputValue(), '', 'no profile');
      assert.equal(await page.locator('#single').isVisible(), true);
      assert.equal(await page.locator('#intensity-group').isVisible(), false);
      const expectedFirst = spec.first ?? 'brightness-alteration';
      assert.equal(await page.locator('#effect-list').inputValue(), expectedFirst);
      const effect = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8')).find((e) => e.name === expectedFirst);
      const overrides = {};
      for (const p of effect.params.filter((q) => q.strength)) {
        overrides[p.name] = (p.low + p.high) / 2;
        assert.equal(Number(await page.locator(`#param-0-${p.name}`).inputValue()), overrides[p.name], `${p.name} is at the middle`);
      }
      assert.equal(await page.locator('#effect-controls details.effect').first().evaluate((d) => d.open), true, 'its sliders are open');
      const shown = await lastPicture(page);
      const original = photo();
      const wanted = await pageRender(page, original, profileOf('one', expectedFirst, {}), 0, { 0: overrides });
      samePixels(shown, wanted, 'the photograph through the effect at the middle');
      differentPixels(shown, original, 'and something happens');
      assert.equal(await page.locator('#photo-credit').isVisible(), true, 'the photograph is on show');
      if (what !== 'an index that cannot be read') assert.equal(await page.locator('#message').isVisible(), false, 'and nothing is said');
      assert.deepEqual(opened.problems.filter((p) => !/profiles\/index\.json|JSON/.test(p)), []);
      underSite(opened, own);
    } finally {
      await page?.close();
      await own.close();
    }
  });
}

test('the photograph cannot be read: the page says so and shows sample.png instead, with no credit', async () => {
  const own = await serve(siteWith({ index: listed, drop: ['photo.png'] }));
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  try {
    await page.goto(own.url);
    await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
    assert.equal(await page.locator('#photo-credit').isVisible(), false);
    assert.match(await page.locator('#message').textContent(), /photograph could not be read/);
    assert.equal(await page.locator('#message').isVisible(), true, 'and says so, once the sample is on show');
    assert.equal(await page.locator('#profile-list').inputValue(), listed[0]);
    const shown = await lastPicture(page);
    assert.deepEqual([shown.width, shown.height], [256, 192], 'the sample picture is what is drawn');
    // The visitor's own picture takes the message away, as it does a message about a picture.
    const count = await draws(page);
    await choosePicture(page, SAMPLE);
    await drawnAfter(page, count);
    assert.equal(await page.locator('#message').isVisible(), false);
  } finally {
    await page.close();
    await own.close();
  }
});

// ---- the favicon ----

test('the favicon: linked by a relative address, served as an SVG with no text in it', async () => {
  const opened = await openFirstLoad(browser, site, openPage);
  const { page } = opened;
  try {
    const href = await page.locator('link[rel~="icon"]').getAttribute('href');
    assert.ok(href && !/^([a-z]+:|\/)/i.test(href), `the address is relative: ${href}`);
    assert.equal(await page.locator('link[rel~="icon"]').getAttribute('type'), 'image/svg+xml');
    const got = await page.evaluate(async (address) => {
      const response = await fetch(address);
      return { status: response.status, type: response.headers.get('content-type'), body: await response.text() };
    }, href);
    assert.equal(got.status, 200);
    assert.match(got.type, /^image\/svg\+xml/);
    assert.match(got.body, /<svg[\s>]/);
    assert.ok(!/<text[\s>]/i.test(got.body), 'no <text>');
    assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(got.body), 'and it names no other site');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
