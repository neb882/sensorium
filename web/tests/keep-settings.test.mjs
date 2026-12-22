// WB-32: the page keeps what a visitor set, as a profile and as a link. Two picture sliders and a sound slider of a
// listed profile are moved; the settings copied and loaded back as a file draw the same frame and make the same sound,
// pass `sensorium check`, and are what "Save settings" downloads; a link opened in a new page gives the same state and
// the same frame; a malformed or unknown state after `#` changes nothing. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, uv } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, lastPicture, draws, drawnAfter, messageOf } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { soundClip, soundMark, soundSettled, pageTrack, largestDifference } from './soundtools.mjs';
import { interpolate } from '../lib/profile.js';

const PROFILE = 'ketamine-draft'; // listed, with picture and sound effects, and none that can flash
const INTENSITY = 0.63; // off the curves' points, so that a curve is scaled between them
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles', `${PROFILE}.json`), 'utf8'));
const EFFECTS = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/effects.json'), 'utf8')).map((e) => [e.name, e]));
const SOUND_EFFECTS = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/sound-effects.json'), 'utf8')).map((e) => [e.name, e]));
const curveOf = (entry) => (Array.isArray(entry) ? entry : entry.curve);

/**
 * The sliders moved: a strength parameter whose curve is away from its default at INTENSITY (its curve is scaled), a
 * strength parameter the profile leaves at its default (its curve rises from nothing), and a sound parameter.
 */
function chooseMoves() {
  let scaled = null;
  let risen = null;
  data.effects.forEach((use, place) => {
    // A page prototype is not in effects.json, and is left out.
    for (const param of (EFFECTS.get(use.effect)?.params ?? []).filter((p) => p.strength)) {
      const curve = use.params[param.name];
      if (!scaled && curve && interpolate(INTENSITY, curveOf(curve)) !== param.default) scaled = { place, param, value: param.low + 0.7 * (param.high - param.low) };
      if (!risen && !curve) risen = { place, param, value: param.low + 0.3 * (param.high - param.low) };
    }
  });
  const use = data.sound[0];
  const param = SOUND_EFFECTS.get(use.effect).params.find((p) => p.strength && use.params[p.name]);
  return { scaled, risen, heard: { place: 0, param, value: param.low + 0.4 * (param.high - param.low) } };
}
const MOVES = chooseMoves();

let site, browser, folder, clip;
before(async () => {
  folder = tempFolder('keep-settings');
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    clip = await soundClip(maker.page, { seconds: 3 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page at `address` (the site's own by default), closed afterwards, that must end with no console errors. */
function pageTest(name, body, address = null) {
  test(name, { timeout: 300000 }, async () => {
    const opened = await openAndWait(browser, address ? { url: address(site) } : site, openPage);
    try {
      await opened.page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(site.url).origin });
      await body(opened.page);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

/** Chooses the profile from the list, sets the intensity and moves the three sliders; gives the picture drawn. */
async function setUp(page) {
  let before = await draws(page);
  await page.locator('#profile-list').selectOption(PROFILE);
  await drawnAfter(page, before);
  const plain = await lastPicture(page);
  before = await draws(page);
  await setSlider(page, '#intensity', INTENSITY);
  for (const { place, param, value } of [MOVES.scaled, MOVES.risen]) await setSlider(page, `#param-${place}-${param.name}`, value);
  await setSlider(page, `#sound-${MOVES.heard.place}-${MOVES.heard.param.name}`, MOVES.heard.value);
  await drawnAfter(page, before);
  await page.waitForTimeout(300); // the sliders each asked for a draw; the last of them is the one read
  const moved = await lastPicture(page);
  assert.ok(Buffer.compare(Buffer.from(plain.rgba), Buffer.from(moved.rgba)) !== 0, 'the moved sliders change the picture');
  assert.equal(await page.locator('.param.fixed, .sound-param.fixed').count(), 3, 'three sliders are held');
  return moved;
}

/** Each slider's value as the page shows it, by its id. */
const sliderValues = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.param input, .sound-param input')].map((s) => [s.id, Number(s.value)])));

pageTest('settings copied and loaded back draw the same frame, make the same sound, pass sensorium check, and are what Save downloads', async (page) => {
  const moved = await setUp(page);
  const shown = await sliderValues(page);
  await page.locator('#copy-settings').click();
  await page.waitForFunction(() => /Copied/.test(document.getElementById('keep-note').textContent));
  const text = await clipboard(page);
  const copy = JSON.parse(text);
  assert.equal(copy.name, `${PROFILE}-matched`);
  for (const { place, param } of [MOVES.scaled, MOVES.risen]) {
    assert.equal(copy.effects[place].standing, 'matched');
    assert.match(copy.effects[place].source, new RegExp(`^Set in the page by a rater at intensity ${INTENSITY}, \\d{4}-\\d\\d-\\d\\d \\(.*${param.name}`));
    const curve = copy.effects[place].params[param.name];
    assert.ok(Array.isArray(curve), `${param.name} is a plain curve, with no wave`);
    assert.equal(curve[0][1], param.default, `${param.name} still starts at its default`);
  }
  assert.match(copy.about, /Matched in the page by a rater at intensity 0\.63/);
  const unmoved = data.effects.findIndex((_, place) => ![MOVES.scaled.place, MOVES.risen.place].includes(place));
  assert.deepEqual(copy.effects[unmoved], data.effects[unmoved], 'an entry with nothing moved is as it was');

  // "Save settings" downloads the same text as NAME-matched.json.
  const [got] = await Promise.all([page.waitForEvent('download'), page.locator('#save-settings').click()]);
  assert.equal(got.suggestedFilename(), `${PROFILE}-matched.json`);
  const saved = path.join(folder, got.suggestedFilename());
  await got.saveAs(saved);
  assert.equal(fs.readFileSync(saved, 'utf8'), text, 'the saved file is the copied text');
  uv(['sensorium', 'check', saved]); // fails with the loader's own words if the copy does not hold its shape

  // The sound of a clip with these settings, and with the copy loaded as a file in their place.
  await loadClip(page, clip, 'sound.webm');
  let mark = await soundMark(page);
  await setSlider(page, '#intensity', INTENSITY); // asks for the sound afresh, with the clip's sound read
  await soundSettled(page, mark);
  const heard = await pageTrack(page, 'made');
  mark = await soundMark(page);
  await chooseProfile(page, text, `${copy.name}.json`);
  await soundSettled(page, mark);
  assert.equal(await page.locator('#profile-list').inputValue(), '#file');
  assert.equal(await page.locator('.param.fixed, .sound-param.fixed').count(), 0, 'nothing is held: the copy gives the values');
  const again = await pageTrack(page, 'made');
  assert.equal(largestDifference(heard.channels, again.channels), 0, 'the same sound, sample for sample');

  // And the frame: the sample picture again, through the copy.
  const before = await draws(page);
  await choosePicture(page, path.join(ROOT, 'web/sample.png'));
  await drawnAfter(page, before);
  const drawn = await lastPicture(page);
  assert.equal(Buffer.compare(Buffer.from(moved.rgba), Buffer.from(drawn.rgba)), 0, 'the copy draws the frame the moved sliders drew');
  assert.deepEqual(await sliderValues(page), shown, 'every slider shows what it showed');
});

let link = null;
pageTest('Copy link gives a link that a new page opens to the same state and the same frame', async (page) => {
  const moved = await setUp(page);
  const shown = await sliderValues(page);
  await page.locator('#rise').evaluate((list) => { list.value = 'third'; list.dispatchEvent(new Event('change')); });
  await page.locator('#fall').evaluate((list) => { list.value = 'fifth'; list.dispatchEvent(new Event('change')); });
  await page.locator('#sound-on').evaluate((box) => { box.checked = false; box.dispatchEvent(new Event('change')); });
  await page.locator('#copy-link').click();
  await page.waitForFunction(() => /Copied a link/.test(document.getElementById('keep-note').textContent));
  link = await clipboard(page);
  assert.ok(link.startsWith(site.url), link);
  const opened = await openAndWait(browser, { url: link }, openPage);
  try {
    const other = opened.page;
    assert.equal(await other.locator('#app').getAttribute('data-link'), 'applied');
    assert.equal(await other.locator('#profile-list').inputValue(), PROFILE);
    assert.equal(Number(await other.locator('#intensity').inputValue()), INTENSITY);
    assert.equal(await other.locator('#rise').inputValue(), 'third');
    assert.equal(await other.locator('#fall').inputValue(), 'fifth', 'the come-down is in the link (WB-38)');
    assert.match(link, /&down=fifth/);
    assert.equal(await other.locator('#sound-on').isChecked(), false);
    assert.equal(await other.locator('.param.fixed, .sound-param.fixed').count(), 3, 'the three sliders are held');
    assert.deepEqual(await sliderValues(other), shown, 'every slider shows what it showed');
    assert.equal(await messageOf(other), '');
    const drawn = await lastPicture(other);
    assert.equal(Buffer.compare(Buffer.from(moved.rgba), Buffer.from(drawn.rgba)), 0, 'the link draws the same frame');
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
  }
  // A profile from a file has no link: the page says so and copies nothing.
  await chooseProfile(page, data, `${PROFILE}.json`);
  await page.waitForFunction(() => document.getElementById('profile-list').value === '#file');
  await page.evaluate(() => navigator.clipboard.writeText('untouched'));
  await page.locator('#copy-link').click();
  assert.match(await page.locator('#keep-note').textContent(), /only a profile from the list/);
  assert.equal(await clipboard(page), 'untouched');
});

const BAD = [
  ['cannot be read', '#%zz'],
  ['an unknown profile', `#p=no-such-profile&i=0.5`],
  ['an unknown parameter', `#p=${PROFILE}&i=0.5&e1.nope=1`],
  ['an effect at a place the profile has not', `#p=${PROFILE}&i=0.5&e99.zoom=0.1`],
  ['a value outside the range', `#p=${PROFILE}&i=0.5&e1.zoom=99`],
  ['an intensity outside 0 to 1', `#p=${PROFILE}&i=7`],
  ['a value that is not a number', `#p=${PROFILE}&i=0.5&e1.zoom=lots`],
  ['an unknown part', `#p=${PROFILE}&i=0.5&what=1`],
  ['no intensity', `#p=${PROFILE}`],
  ['an unknown come-down', `#p=${PROFILE}&i=0.5&down=forever`], // WB-38
];
pageTest('a malformed state after # changes nothing and is said in a line', async (page) => {
  const plain = await lastPicture(page);
  assert.equal(await page.locator('#app').getAttribute('data-link'), 'none');
  for (const [what, hash] of BAD) {
    const opened = await openAndWait(browser, { url: `${site.url}${hash}` }, openPage);
    try {
      const other = opened.page;
      assert.equal(await other.locator('#app').getAttribute('data-link'), 'ignored', what);
      assert.match(await messageOf(other), /^The settings in this page's address were not used: /, what);
      assert.equal(await other.locator('#profile-list').inputValue(), '', what);
      assert.equal(await other.locator('#intensity').inputValue(), '0.5', what);
      assert.equal(await other.locator('.param.fixed').count(), 0, what);
      const drawn = await lastPicture(other);
      assert.equal(Buffer.compare(Buffer.from(plain.rgba), Buffer.from(drawn.rgba)), 0, `${what}: the page draws as it does with no state`);
      assert.deepEqual(opened.problems, [], what);
    } finally {
      await opened.page.close();
    }
  }
});
