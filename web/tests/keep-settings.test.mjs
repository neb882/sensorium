// WB-32: the page keeps what a visitor set, as a profile and as a link. Two picture sliders and a sound slider of a
// listed profile are moved; the settings copied and loaded back as a file draw the same frame and make the same sound,
// pass `sensorium check`, and are what "Save settings" downloads; a link opened in a new page gives the same state and
// the same frame; a malformed or unknown state after `#` changes nothing. A link names a slider by its effect: it moves the
// same effects' sliders after the draft's list has changed, says which no longer fit, and one from before links named them
// moves none. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, uv } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, lastPicture, draws, drawnAfter, messageOf } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { soundClip, soundMark, soundSettled, pageTrack, largestDifference } from './soundtools.mjs';
import { interpolate } from '../lib/profile.js';
import { writeLink, readLink, placeSliders } from '../lib/settings.js';
import { prototypeEntries } from '../lib/prototypes.js';
import modules from '../effects/index.js';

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
  await page.emulateMedia({ reducedMotion: 'reduce' }); // so that the photo waits at second 0 (WB-66)
  const before = await draws(page);
  await choosePicture(page, path.join(ROOT, 'web/sample.png'));
  await drawnAfter(page, before);
  // `moved` was drawn as one picture alone, with the profile's blinks open. A photo's frames are a clip's, and second 0 of a clip
  // is a blink of this profile, so the photo is read as "Save picture" draws it: one picture alone at the second on show (WB-66).
  await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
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

// ---- how a link names a slider ----

test('a link names each moved slider by its effect, counting a second one, in characters that no program changes, and reads back as it was', () => {
  const few = (...names) => names.map((name) => ({ effect: EFFECTS.get(name) ?? SOUND_EFFECTS.get(name) }));
  assert.equal(
    writeLink({ profile: PROFILE, intensity: 0.5, effects: few('drifting', 'contrast', 'drifting'), sound: few('tinnitus'), overrides: { 0: { amount: 0.06 }, 2: { amount: 0.1 } }, soundOverrides: { 0: { drone: 0.2 } } }),
    `p=${PROFILE}&i=0.5&e.drifting.amount=0.06&e.drifting%7E2.amount=0.1&s.tinnitus.drone=0.2`,
  );
  // Every slider of every effect the page has, with each effect three times in its list.
  const thrice = (entries) => [...entries, ...entries, ...entries].map((effect) => ({ effect }));
  const effects = thrice([...EFFECTS.values(), ...prototypeEntries(modules, [...EFFECTS.values()])]);
  const sound = thrice([...SOUND_EFFECTS.values()]);
  const third = (uses) => Object.fromEntries(uses.map((use, place) => [place, Object.fromEntries(use.effect.params.map((p) => [p.name, p.low + (p.high - p.low) / 3]))]));
  const overrides = third(effects);
  const soundOverrides = third(sound);
  const text = writeLink({ profile: PROFILE, intensity: 0.5, effects, sound, overrides, soundOverrides });
  // A program that looks for links in a message ends one at a mark such as `.` or `)`, and may read `_`, `*` and `~` as styling.
  assert.match(text, /^[A-Za-z0-9.=&%-]+$/);
  assert.match(text, /[A-Za-z0-9]$/);
  const hash = new URL(`https://example.org/sensorium/#${text}`).hash;
  assert.equal(hash, `#${text}`, 'an address keeps it as it is');
  // Some programs write `%7E` as the `~` it stands for, or in small letters.
  for (const way of [hash, hash.replaceAll('%7E', '~'), hash.replaceAll('%7E', '%7e')]) {
    const read = readLink(way, ['none']);
    assert.deepEqual(read.problems, []);
    assert.equal(read.placed, false);
    assert.deepEqual(placeSliders(read.sliders, { effects, sound }), { overrides, soundOverrides, left: [] });
  }
});

test('a value at either end of a slider\'s range fits, and one just past it is left out', () => {
  const effects = [...EFFECTS.values()].map((effect) => ({ effect }));
  const sound = [...SOUND_EFFECTS.values()].map((effect) => ({ effect }));
  for (const [heard, uses] of [[false, effects], [true, sound]]) {
    for (const [place, { effect }] of uses.entries()) {
      for (const { name, low, high } of effect.params) {
        const placed = (value) => placeSliders([{ sound: heard, effect: effect.name, nth: 1, param: name, value }], { effects, sound });
        const past = (high - low) / 100; // one step of the slider
        for (const value of [low, high]) assert.deepEqual(placed(value)[heard ? 'soundOverrides' : 'overrides'], { [place]: { [name]: value } }, `${effect.name}.${name} at ${value}`);
        for (const value of [low - past, high + past]) assert.equal(placed(value).left.length, 1, `${effect.name}.${name} at ${value}`);
      }
    }
  }
});

/**
 * A new page at the site's address with `hash` after it, `draft` (raw data) served as the profile where one is given. Gives
 * what `body` gives, and closes the page, which must end with no console errors.
 */
async function visit(hash, body, draft = null) {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    if (draft) await page.route(`**/profiles/${PROFILE}.json`, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(draft) }));
    await page.goto('about:blank');
    await page.goto(`${site.url}${hash}`);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1, null, { timeout: 20000 });
    const got = await body(page);
    assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    return got;
  } finally {
    await page.close();
  }
}

/** The sliders the page holds, as {'place effect.parameter': value}: a sound effect's place has an `s` before it. */
const heldSliders = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.param.fixed, .sound-param.fixed')].map((row) => {
  const kind = row.classList.contains('sound-param') ? 's' : '';
  return [`${kind}${row.dataset.place} ${row.closest('.fx').dataset.effect}.${row.dataset.param}`, Number(row.querySelector('input').value)];
})));

/** What a link carries beside its sliders, as the page shows it. */
const carried = (page) => page.evaluate(() => ({
  link: document.getElementById('app').dataset.link,
  profile: document.getElementById('profile-list').value,
  intensity: document.getElementById('intensity').value,
  rise: document.getElementById('rise').value,
  fall: document.getElementById('fall').value,
  sound: document.getElementById('sound-on').checked,
  version: document.getElementById('app').dataset.version,
}));
const REST = `p=${PROFILE}&i=0.63&up=third&down=fifth&sound=off&v=5`;
const CARRIED = { link: 'applied', profile: PROFILE, intensity: '0.63', rise: 'third', fall: 'fifth', sound: false, version: '5' };

pageTest('a link copied before the draft\'s lists changed moves the same effects\' sliders after, and says which effect is gone', async (page) => {
  const before = await draws(page);
  await page.locator('#profile-list').selectOption(PROFILE);
  await drawnAfter(page, before);
  const placeOf = (list, name) => list.findIndex((use) => use.effect === name);
  await setSlider(page, `#param-${placeOf(data.effects, 'magnification')}-zoom`, 0.3);
  await setSlider(page, `#param-${placeOf(data.effects, 'contrast')}-amount`, 0.4);
  await setSlider(page, `#sound-${placeOf(data.sound, 'pulse')}-pulse`, 0.5);
  await page.locator('#copy-link').click();
  await page.waitForFunction(() => /Copied a link/.test(document.getElementById('keep-note').textContent));
  const copied = await clipboard(page);
  // The draft as a later one might be: the last effect first, the contrast gone, and the sounds the other way round.
  const later = structuredClone(data);
  later.effects.unshift(later.effects.pop());
  later.effects.splice(placeOf(later.effects, 'contrast'), 1);
  later.sound.reverse();
  await visit(copied.slice(copied.indexOf('#')), async (other) => {
    assert.equal(await other.locator('#app').getAttribute('data-link'), 'applied');
    assert.deepEqual(await heldSliders(other), {
      [`${placeOf(later.effects, 'magnification')} magnification.zoom`]: 0.3,
      [`s${placeOf(later.sound, 'pulse')} pulse.pulse`]: 0.5,
    });
    assert.equal(await messageOf(other), 'The settings in this page\'s address were used, but the sliders that do not fit this profile as it is now were left out: amount of contrast.');
  }, later);
});

pageTest('a link with sliders that do not fit the draft is applied without them, and one line says which', async (page) => {
  const odd = '&e.drifting.amount=0.06&e.magnification.nope=1&e.contrast.amount=99&e.contrast.pivot=0.1&e.magnification~2.zoom=0.1&s.auditory-enhancement.amount=0.2';
  await visit(`#${REST}&e.magnification.zoom=0.3${odd}&s.tinnitus.drone=0.4`, async (other) => {
    assert.deepEqual(await carried(other), CARRIED);
    const fits = { '1 magnification.zoom': 0.3, 's3 tinnitus.drone': 0.4 };
    assert.deepEqual(await heldSliders(other), fits);
    assert.equal(await messageOf(other), 'The settings in this page\'s address were used, but the sliders that do not fit this profile as it is now were left out: '
      + 'amount of drifting, nope of magnification, amount of contrast, pivot of contrast, zoom of magnification (number 2), amount of "Clearer, warmer, wider sound".');
    // A link that fits, pasted into the same page, takes the line away.
    await other.evaluate((hash) => { location.hash = hash; }, `#${REST}&e.magnification.zoom=0.2`);
    await other.waitForFunction(() => document.getElementById('message').hidden, null, { timeout: 20000 });
    assert.deepEqual(await heldSliders(other), { '1 magnification.zoom': 0.2 });
  });
  // Where the draft holds an effect twice, the line gives a row's number as its heading under Tune does.
  const twice = structuredClone(data);
  twice.effects.push(structuredClone(twice.effects.find((use) => use.effect === 'magnification')));
  twice.sound.push(structuredClone(twice.sound.find((use) => use.effect === 'auditory-distortion')));
  await visit(`#${REST}&e.magnification.zoom=9&e.magnification~2.nope=1&e.magnification~3.zoom=0.1&s.auditory-distortion.mix=9&s.auditory-distortion~2.mix=0.5`, async (other) => {
    assert.deepEqual(await carried(other), CARRIED);
    assert.deepEqual(await heldSliders(other), { [`s${twice.sound.length - 1} auditory-distortion.mix`]: 0.5 });
    assert.equal(await messageOf(other), 'The settings in this page\'s address were used, but the sliders that do not fit this profile as it is now were left out: '
      + 'zoom of magnification (1 of 2), nope of magnification (2 of 2), zoom of magnification (number 3), mix of "Sound warps and echoes" (1 of 2).');
    const headings = await other.locator('.fx:is([data-effect="magnification"], [data-effect="auditory-distortion"]) .fx-head > span:first-child').allTextContents();
    assert.deepEqual(headings, ['magnification, 1 of 2', 'magnification, 2 of 2', 'Sound warps and echoes, 1 of 2', 'Sound warps and echoes, 2 of 2']);
  }, twice);
  assert.equal(await messageOf(page), '');
});

test('a link of before, which gives a slider\'s place and no effect, is applied without its sliders, and one line says so', { timeout: 300000 }, async () => {
  const picture = async (other) => Buffer.from((await lastPicture(other)).rgba).toString('base64');
  const plain = await visit(`#${REST}`, async (other) => {
    assert.deepEqual(await carried(other), CARRIED);
    assert.equal(await messageOf(other), '', 'a link with no moved sliders is the same in both forms');
    return picture(other);
  });
  // The last three were refused with the whole link: a place, a parameter and a value the draft does not have.
  for (const sliders of ['&e1.zoom=0.3&s0.muffling=0.5', '&e99.zoom=0.1', '&e1.nope=1', '&e1.zoom=99']) {
    await visit(`#${REST}${sliders}`, async (other) => {
      assert.deepEqual(await carried(other), CARRIED, sliders);
      assert.deepEqual(await heldSliders(other), {}, sliders);
      assert.equal(await messageOf(other), 'This link is from an earlier version of the page: its moved sliders were left out, and the rest of it was used.', sliders);
      assert.equal(await picture(other), plain, `${sliders}: the picture is the one with no slider moved`);
    });
  }
});

const BAD = [
  ['cannot be read', '#%zz'],
  ['an unknown profile', `#p=no-such-profile&i=0.5`],
  ['no profile', '#i=0.5&e.magnification.zoom=0.3'],
  ['an intensity outside 0 to 1', `#p=${PROFILE}&i=7`],
  ['a value that is not a number', `#p=${PROFILE}&i=0.5&e.magnification.zoom=lots`],
  ['a value that is not a number, in the form of before', `#p=${PROFILE}&i=0.5&e1.zoom=lots`],
  ['a count that starts at 1', `#p=${PROFILE}&i=0.5&e.magnification~1.zoom=0.3`],
  ['a slider with no effect', `#p=${PROFILE}&i=0.5&e.zoom=0.3`],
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
