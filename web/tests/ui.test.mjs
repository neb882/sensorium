// The page's own controls: choosing a picture and a profile, the sliders, the flash box, the refusals as
// messages, saving, and nothing leaving the page.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT, WEB } from './support.mjs';
import { shownPicture } from './videotools.mjs';
import { compare, pageRender, samePixels, differentPixels } from './pagetools.mjs';
import { NOT_IN_THE_PAGE, needsNotInThePage, opener } from './extratools.mjs';
import { draws, drawnAfter, openAndWait, lastPicture, chooseProfile, choosePicture, setSlider, messageOf, registerFlasher, registerGrid } from './uitools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const FLASH_WORDS = 'This can flash. Flashing pictures can trigger seizures in people with photosensitive epilepsy.';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'";

let site, browser, folder, scene, chart;
before(async () => {
  folder = tempFolder('ui');
  site = await serve();
  browser = await launch();
  for (const name of ['scene', 'chart']) uv(['sensorium', 'synth', name, path.join(folder, `${name}.png`)]);
  scene = { file: path.join(folder, 'scene.png'), ...readPng(path.join(folder, 'scene.png')) };
  chart = { file: path.join(folder, 'chart.png'), ...readPng(path.join(folder, 'chart.png')) };
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, options?.opener ?? openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

pageTest('the page says near the top what the output is, and that it gives no information on taking anything', async (page) => {
  const notice = await page.locator('#notice').innerText();
  assert.match(notice, /approximation/);
  assert.match(notice, /built from .*reports/);
  assert.match(notice, /nobody has rated/i);
  assert.match(notice, /no information on taking anything/);
  // WB-36 shortened the cautions on the page to one line under the two controls, and moved the rest into About, which the
  // button at the top opens.
  const caution = await page.locator('#caution').innerText();
  assert.match(caution, /approximation/);
  assert.match(caution, /nobody has rated/);
  assert.match(caution, /Nothing leaves your device unless you share it\./);
  assert.equal(await page.locator('#caution').isVisible(), true);
  await page.locator('#about-open').click();
  assert.equal(await page.locator('#notice').isVisible(), true, 'About shows the rest');
});

pageTest('it starts with the sample picture, so that it is never empty, and with no profile it offers an effect list and no intensity slider', async (page) => {
  assert.ok((await draws(page)) >= 1);
  assert.equal(await page.locator('#intensity-group').isVisible(), false, 'no intensity slider without a profile');
  assert.equal(await page.locator('#single').isVisible(), true);
  const options = await page.locator('#effect-list option').allTextContents();
  assert.deepEqual(options, ['blinks', 'brightness-alteration', 'chromatic-aberration', 'colour-enhancement', 'colour-shifting', 'colour-suppression', 'contrast', 'dark-edge', 'double-vision', 'drifting', 'environmental-patterning', 'external-hallucination', 'frame-rate-suppression', 'jolts', 'magnification', 'nystagmus', 'perspective-distortion', 'recursion', 'scene-mirroring', 'scenery-slicing', 'stepped-copies', 'symmetrical-texture-repetition', 'texture-liquidation', 'tracers', 'visual-acuity-enhancement', 'visual-acuity-suppression', 'visual-disconnection', 'visual-haze', 'visual-noise', ...JSON.parse(fs.readFileSync(path.join(WEB, 'prototypes.json'), 'utf8'))], 'the effects the page has modules for: the built ones, then the prototypes (HK-02)');
  await page.locator('#effect-list').selectOption('colour-enhancement');
  assert.equal(await page.locator('#param-0-vividness').inputValue(), '0', 'sliders start at their defaults');
  const sample = readPng(path.join(WEB, 'sample.png'));
  const shown = await lastPicture(page);
  samePixels(shown, sample, 'with every effect at its default the picture is the sample as it is');
});

pageTest('without a profile, an effect\'s sliders act directly', async (page) => {
  await page.locator('#effect-list').selectOption('colour-enhancement');
  const before = await draws(page);
  await page.locator('#param-0-vividness').fill('0.8');
  await drawnAfter(page, before);
  const got = await lastPicture(page);
  const wanted = await pageRender(page, scene, example, 0.5, { 0: { vividness: Number(await page.locator('#param-0-vividness').inputValue()) } });
  assert.ok(compare(got, wanted).max <= 2);
  differentPixels(got, scene);
  await page.locator('#effect-list').selectOption('visual-acuity-suppression');
  assert.equal(await page.locator('#param-0-blur').count(), 1, 'the other effect has its own slider');
});

pageTest('a file from the device: a PNG of the chart, which is not the sample, renders the same pixels as the chart as raw pixels', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 0.5);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // so that the photo waits at second 0 (WB-66)
  const count = await draws(page);
  await choosePicture(page, chart.file);
  await drawnAfter(page, count);
  const fromFile = await shownPicture(page);
  assert.deepEqual([fromFile.width, fromFile.height], [chart.width, chart.height]);
  const rawChart = await pageRender(page, chart, example, 0.5);
  const rawSample = await pageRender(page, scene, example, 0.5); // the sample is the scene
  samePixels(fromFile, rawChart, 'the same pixels as the chart given as raw pixels, not only close ones');
  differentPixels(fromFile, rawSample, 'and not the sample\'s render');
  const reference = path.join(folder, 'chart-reference.png');
  uv(['sensorium', 'render', chart.file, '-p', path.join(ROOT, 'tests/profiles/example.json'), '-i', '0.5', '-o', reference]);
  assert.ok(compare(fromFile, readPng(reference)).max <= 2);
});

pageTest('sliders: the intensity slider changes the picture, a parameter slider holds its value at every intensity, and Reset restores the profile', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  const shownAt = async (intensity) => {
    const before = await draws(page);
    await setSlider(page, '#intensity', intensity);
    await drawnAfter(page, before);
    return lastPicture(page);
  };
  const low = await shownAt(0.2);
  const high = await shownAt(0.9);
  differentPixels(low, high, 'moving the intensity slider changes the picture');
  const sliderValue = async () => Number(await page.locator('#param-0-vividness').inputValue());
  const profilesValue = await sliderValue();
  assert.ok(profilesValue > 0.3, 'the slider shows what the profile gives at 0.9');

  // Move the parameter slider: the profile's curve for it is replaced by that value at every intensity.
  let before = await draws(page);
  await page.locator('#param-0-vividness').fill('0.4');
  await drawnAfter(page, before);
  const held = Number(await page.locator('#param-0-vividness').inputValue());
  const heldAtHigh = await lastPicture(page);
  assert.ok(Math.abs(held - 0.4) < 0.02, `the slider holds ${held}`);
  assert.equal(await page.locator('.param.fixed').count(), 1, 'the row says it is held');
  const lowHeld = await shownAt(0.2);
  const highHeld = await shownAt(0.9);
  samePixels(lowHeld, highHeld, 'a held parameter gives the same picture at every intensity');
  samePixels(highHeld, heldAtHigh);
  const wanted = await pageRender(page, scene, example, 0.9, { 0: { vividness: held } });
  assert.ok(compare(highHeld, wanted).max <= 0, 'the picture is the effect at the held value');
  assert.equal(Number(await page.locator('#param-0-vividness').inputValue()), held, 'the slider stays at the held value as the intensity moves');

  // Reset puts the profile's curve back.
  before = await draws(page);
  await page.locator('#reset').click();
  await drawnAfter(page, before);
  assert.equal(await page.locator('.param.fixed').count(), 0);
  const restored = await lastPicture(page);
  samePixels(restored, high, 'Reset restores the profile\'s picture at this intensity');
  assert.ok(Math.abs((await sliderValue()) - profilesValue) < 1e-9, 'and the slider shows the profile\'s value again');
});

pageTest('the flash box: an effect that can flash draws nothing until the box is ticked, beside exactly the warning', async (page) => {
  await registerFlasher(page);
  const flashing = { format: 1, name: 'flasher', class: 'test', about: 'A made-up profile for a test.', effects: [{ effect: 'test-flash', standing: 'guessed', source: 'For a test.', params: { depth: [[0, 0], [1, 0.6]] } }] };
  const before = await draws(page);
  const sample = await lastPicture(page);
  assert.equal(await page.locator('#save').isDisabled(), false, 'with the sample drawn, Save picture is on');
  await chooseProfile(page, flashing, 'flasher.json');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#flash-warning').textContent(), FLASH_WORDS, 'the warning is exactly these words');
  assert.equal(await page.locator('#flash-ok').isChecked(), false);
  await setSlider(page, '#intensity', 1);
  await page.waitForFunction(() => document.getElementById('param-0-depth').nextElementSibling.textContent === '0.6');
  assert.equal(await draws(page), before, 'nothing is drawn until the box is ticked');
  samePixels((await lastPicture(page)), sample);
  assert.match(await messageOf(page), /can flash/);
  // What is on the screen is not what these settings give, so Save picture is off and says why, and the
  // sliders show the profile that is blocked, not the one before it.
  assert.equal(await page.locator('#save').isDisabled(), true);
  assert.match(await page.locator('#save-note').innerText(), /Save picture is off/);
  assert.equal(await page.locator('#param-0-depth + output').textContent(), '0.6', 'the slider shows the blocked profile at intensity 1');
  await assert.rejects(pageRender(page, scene, flashing, 1), /can flash/, 'the script route refuses too');
  await page.locator('#flash-ok').check();
  await drawnAfter(page, before);
  const drawn = await lastPicture(page);
  differentPixels(drawn, sample, 'ticking the box draws the picture');
  assert.equal(await page.locator('#save').isDisabled(), false, 'and Save picture is on again');
  assert.equal(await page.locator('#save-note').isVisible(), false);
  const allowed = await pageRender(page, scene, flashing, 1, undefined, { allowFlicker: true });
  assert.ok(allowed.rgb.some((v, i) => v !== scene.rgb[i]), 'and the script route draws when told the warning was seen');
  await page.locator('#flash-ok').uncheck();
  await page.waitForFunction(() => document.getElementById('save').disabled);
  // A new profile that can flash needs the box again.
  await page.locator('#flash-ok').check();
  await chooseProfile(page, flashing, 'flasher.json');
  await page.waitForFunction(() => !document.getElementById('flash-ok').checked);
});

pageTest('the flash box without a profile: an effect picked from the list that can flash draws nothing until the box is ticked', async (page) => {
  await registerFlasher(page);
  const before = await draws(page);
  const sample = await lastPicture(page);
  await page.locator('#effect-list').selectOption('test-flash');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#flash-warning').textContent(), FLASH_WORDS);
  await page.locator('#param-0-depth').fill('0.8');
  await page.waitForFunction(() => document.getElementById('param-0-depth').nextElementSibling.textContent === '0.8');
  assert.equal(await draws(page), before, 'nothing is drawn while the box is not ticked');
  samePixels((await lastPicture(page)), sample);
  assert.match(await messageOf(page), /can flash/);
  assert.equal(await page.locator('#save').isDisabled(), true);
  await page.locator('#flash-ok').check();
  await drawnAfter(page, before);
  differentPixels((await lastPicture(page)), sample);
});

pageTest('a slider can come back to a default that is off its grid, and to both ends of its range', async (page) => {
  await registerGrid(page);
  await page.locator('#effect-list').selectOption('test-grid');
  const wantedFor = async (level) => {
    const profile = { format: 1, name: 'gridded', class: 'test', about: 'For a test.', effects: [{ effect: 'test-grid', standing: 'guessed', source: 'For a test.', params: {} }] };
    return pageRender(page, scene, profile, 0, { 0: { amount: 1, level } });
  };
  const drawnWith = async (action) => {
    const before = await draws(page);
    await action();
    await drawnAfter(page, before);
    return lastPicture(page);
  };
  await drawnWith(() => page.locator('#param-0-amount').fill('1'));
  const text = () => page.locator('#param-0-level + output').textContent();
  assert.equal(await text(), '0.5', 'it starts at its default');
  await drawnWith(() => setSlider(page, '#param-0-level', 0.9));
  assert.ok(Math.abs(Number(await text()) - 0.9) < 0.005, 'a value between the default and the top');
  // 0.5 is off the grid of hundredths of the span (0.496, 0.505). A slider within half a hundredth of it is at exactly 0.5.
  const back = await drawnWith(() => setSlider(page, '#param-0-level', 0.497));
  assert.equal(await text(), '0.5');
  assert.equal(await page.locator('.param.fixed').count(), 2);
  samePixels(back, (await wantedFor(0.5)), 'the picture is the effect at exactly 0.5');
  const top = await drawnWith(() => setSlider(page, '#param-0-level', 0.9985));
  assert.equal(await text(), '1');
  samePixels(top, (await wantedFor(1)));
  const bottom = await drawnWith(() => setSlider(page, '#param-0-level', 0.1));
  assert.equal(await text(), '0.1');
  samePixels(bottom, (await wantedFor(0.1)));
});

// What each refusal looks like to a visitor: a message on the page, and nothing drawn.
const REFUSALS = [
  ['a format that is not 1', (p) => { p.format = 2; }, 'format is 2'],
  ['an unknown key', (p) => { p.colour = 'red'; }, "unknown key 'colour'"],
  ['effects that are not a list', (p) => { p.effects = {}; }, 'effects must be a list'],
  ['an unknown effect', (p) => { p.effects[0].effect = 'sparkle'; }, "no effect named 'sparkle'"],
  ['an unknown parameter', (p) => { p.effects[0].params.brightness = [[0, 0]]; }, "no parameter named 'brightness'"],
  ['a curve that is not a list of pairs of numbers', (p) => { p.effects[0].params.vividness = [[0, 0], ['a', 1]]; }, 'is not an [intensity, value] pair of numbers'],
  ['an intensity outside 0 to 1', (p) => { p.effects[0].params.vividness = [[0, 0], [2, 1]]; }, 'intensities run from 0 to 1'],
  ['intensities that do not rise', (p) => { p.effects[0].params.vividness = [[0, 0], [0.6, 0.1], [0.5, 0.2]]; }, 'intensities must rise from point to point'],
  ['a value outside the range', (p) => { p.effects[0].params.vividness = [[0, 0], [1, 3]]; }, '3 is outside 0 to 2'],
  ['a strength parameter that does not start at its default', (p) => { p.effects[0].params.vividness = [[0, 0.5], [1, 1]]; }, 'a strength parameter starts at its default (0)'],
  // A made-up effect that the served effects.json lists and no module draws (extratools.mjs), so that this holds
  // however many real effects the page can draw.
  ['an effect the page has no module for', (p) => { p.effects[0].effect = NOT_IN_THE_PAGE.name; p.effects[0].params = { amount: [[0, 0], [1, 1]] }; }, `the page does not have ${NOT_IN_THE_PAGE.name} yet`],
];
pageTest('refusals: each shows its message on the page, draws nothing new and leaves the console clean', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  const before = await draws(page);
  await page.waitForTimeout(200);
  const settled = await draws(page);
  const picture = await lastPicture(page);
  for (const [what, break_, words] of REFUSALS) {
    const profile = clone(example);
    break_(profile);
    await chooseProfile(page, profile, 'example.json');
    await page.waitForFunction((w) => document.getElementById('message').textContent.includes(w), words);
    const message = await messageOf(page);
    assert.ok(message.includes(words), `${what}: the page says "${message}", wanted "${words}"`);
    assert.equal(await draws(page), settled, `${what}: nothing new is drawn`);
    samePixels((await lastPicture(page)), picture, `${what}: the picture is as it was`);
    assert.equal(await page.locator('#param-0-vividness').count(), 1, `${what}: the profile in use is kept`);
  }
  assert.ok(settled >= before);
  await chooseProfile(page, '{ not json', 'broken.json');
  await page.waitForFunction(() => /not JSON/.test(document.getElementById('message').textContent));
  assert.equal(await draws(page), settled);
}, { opener: opener({ extraEffects: [NOT_IN_THE_PAGE] }) });

pageTest('Save picture writes the render as a PNG', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  const before = await draws(page);
  await setSlider(page, '#intensity', 0.7);
  await drawnAfter(page, before);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  assert.equal(download.suggestedFilename(), 'sensorium.png');
  const file = path.join(folder, 'saved.png');
  await download.saveAs(file);
  const saved = readPng(file);
  const shown = await lastPicture(page);
  samePixels(saved, shown);
});

pageTest('no request leaves the page: with a picture loaded and rendered, every request is for a file under the site\'s root', async (page, opened) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  let count = await draws(page);
  await choosePicture(page, chart.file);
  count = await drawnAfter(page, count);
  await setSlider(page, '#intensity', 0.8);
  await drawnAfter(page, count);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  await download.path();
  assert.ok(opened.requests.length > 5, 'requests were recorded');
  for (const url of opened.requests) {
    if (url.startsWith('blob:') || url.startsWith('data:')) continue; // not requests: they name bytes already on the device
    assert.ok(url.startsWith(site.url), `a request for ${url}, which is not under ${site.url}`);
  }
  assert.ok(site.requests.every((r) => r.startsWith('/')), 'the server saw only paths under its root');
});

test('a profile in the list is fetched from profiles/<name>.json and drawn', async () => {
  // A copy of the site with a profile list of its own, so that this holds however many real profiles there are.
  const copy = fs.mkdtempSync(path.join(folder, 'site-'));
  fs.cpSync(WEB, copy, { recursive: true, filter: (source) => !source.includes(`${path.sep}tests`) });
  fs.writeFileSync(path.join(copy, 'profiles/index.json'), JSON.stringify(['example', 'other']));
  fs.writeFileSync(path.join(copy, 'profiles/example.json'), JSON.stringify(example));
  fs.writeFileSync(path.join(copy, 'profiles/other.json'), JSON.stringify({ ...example, name: 'not-other' }));
  const own = await serve(copy);
  const opened = await openAndWait(browser, own, openPage);
  try {
    const { page } = opened;
    assert.deepEqual(await page.locator('#profile-list option').allTextContents(), ['No profile', 'example', 'other']);
    const count = await draws(page);
    await page.locator('#profile-list').selectOption('example');
    await drawnAfter(page, count);
    assert.equal(await page.locator('#intensity-group').isVisible(), true, 'with a profile there is an intensity slider');
    assert.equal(await page.locator('#single').isVisible(), false);
    const wanted = await pageRender(page, scene, example, 0.5);
    samePixels((await lastPicture(page)), wanted, 'the sample is drawn through the listed profile at 0.5');
    // A listed profile whose name is not its file's name is refused, as the Python loader refuses it.
    await page.locator('#profile-list').selectOption('other');
    await page.waitForFunction(() => /does not match the file/.test(document.getElementById('message').textContent));
    assert.ok(own.requests.includes('/profiles/example.json') && own.requests.includes('/profiles/other.json'));
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
    await own.close();
  }
});

// A copy of the site with a profile list of its own, so that these hold however many real profiles there are.
function siteWith(listed) {
  const copy = fs.mkdtempSync(path.join(folder, 'site-'));
  fs.cpSync(WEB, copy, { recursive: true, filter: (source) => !source.includes(`${path.sep}tests`) });
  fs.writeFileSync(path.join(copy, 'profiles/index.json'), JSON.stringify(Object.keys(listed)));
  for (const [name, data] of Object.entries(listed)) fs.writeFileSync(path.join(copy, `profiles/${name}.json`), JSON.stringify(data));
  return copy;
}
// A profile that names the made-up effect (extratools.mjs), which the pages here are served in their effects.json.
const needing = (name) => needsNotInThePage(name);
const withMadeUpEffect = opener({ extraEffects: [NOT_IN_THE_PAGE] });

pageTest('the profile list offers each profile in profiles/ that the page can draw: ketamine-draft is listed and the first ketamine version is not (HK-07)', async (page) => {
  // What the page can draw is the modules in web/effects/. A listed profile that names an effect with none is marked.
  const modules = fs.readdirSync(path.join(WEB, 'effects')).filter((f) => f.endsWith('.js') && f !== 'index.js').map((f) => f.slice(0, -3));
  const names = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/index.json'), 'utf8'));
  assert.ok(names.includes('ketamine-draft'), 'ketamine-draft is listed today');
  assert.ok(!names.includes('ketamine'), 'the first ketamine version is not listed (HK-07)');
  assert.equal(await page.locator('#profile-list option[value="ketamine"]').count(), 0, 'and the page has no entry for it');
  for (const name of names) {
    const data = JSON.parse(fs.readFileSync(path.join(WEB, `profiles/${name}.json`), 'utf8'));
    const missing = data.effects.map((use) => use.effect).filter((effect) => !modules.includes(effect));
    const option = page.locator(`#profile-list option[value="${name}"]`);
    assert.equal(await option.isDisabled(), missing.length > 0, `${name}: offered for selection only if the page can draw it`);
    const text = await option.textContent();
    assert.equal(text.includes('needs effects this page does not have yet'), missing.length > 0, `${name}: marked in plain words (${text})`);
  }
  // The ketamine draft names only effects the page can draw: it is listed by its name alone, can be chosen, and is drawn.
  const ketamine = page.locator('#profile-list option[value="ketamine-draft"]');
  assert.equal(await ketamine.textContent(), 'ketamine-draft');
  assert.equal(await ketamine.isDisabled(), false);
  assert.equal(await ketamine.getAttribute('title'), '');
  const before = await draws(page);
  await page.locator('#profile-list').selectOption('ketamine-draft');
  await drawnAfter(page, before);
  assert.equal(await page.locator('#profile-list').inputValue(), 'ketamine-draft');
  assert.equal(await page.locator('#intensity-group').isVisible(), true);
  assert.equal(await messageOf(page), '', 'no refusal');
});

pageTest('the profile list marks a profile that needs an effect the page has no module for, and does not offer it', async (page) => {
  // The effect and the profile are made up at test time and served through `page.route` (extratools.mjs).
  const option = page.locator('#profile-list option[value="waiting"]');
  assert.equal(await option.isDisabled(), true);
  assert.equal(await option.textContent(), 'waiting (needs effects this page does not have yet)');
  assert.equal(await option.getAttribute('title'), `Not in the page yet: ${NOT_IN_THE_PAGE.name}`);
  assert.equal(await page.locator('#profile-list option[value="ketamine-draft"]').isDisabled(), false, 'a profile the page can draw next to it is not marked');
}, { opener: opener({ extraEffects: [NOT_IN_THE_PAGE], extraProfiles: { waiting: needsNotInThePage('waiting') } }) });

test('selecting a profile the page cannot draw stays refused by name, and the list goes back to the entry in use', async () => {
  const copy = siteWith({
    example: clone(example),
    wanting: needing('wanting'),
    renamed: { ...clone(example), name: 'not-renamed' },
  });
  const own = await serve(copy);
  const opened = await openAndWait(browser, own, withMadeUpEffect);
  try {
    const { page } = opened;
    const list = page.locator('#profile-list');
    assert.equal(await page.locator('#profile-list option[value="wanting"]').isDisabled(), true);
    assert.equal(await page.locator('#profile-list option[value="example"]').isDisabled(), false);
    assert.equal(await page.locator('#profile-list option[value="renamed"]').isDisabled(), false, 'a profile that is merely wrong is not marked as missing effects');
    let count = await draws(page);
    await list.selectOption('example');
    count = await drawnAfter(page, count);
    const picture = await lastPicture(page);
    const controls = await page.locator('#effect-controls').innerHTML();
    // A disabled entry cannot be picked by a visitor. A script can, and the refusal names the effect.
    await list.evaluate((select) => { select.value = 'wanting'; select.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForFunction(() => /does not have not-in-the-page yet/.test(document.getElementById('message').textContent));
    assert.equal(await list.inputValue(), 'example', 'the list is back at the profile in use');
    assert.equal(await page.locator('#effect-controls').innerHTML(), controls, 'and the controls are that profile\'s');
    // A profile that is refused for another reason does the same.
    await list.selectOption('renamed');
    await page.waitForFunction(() => /does not match the file's name 'renamed'/.test(document.getElementById('message').textContent));
    assert.equal(await list.inputValue(), 'example');
    await page.waitForTimeout(200);
    assert.equal(await draws(page), count, 'nothing new was drawn');
    samePixels((await lastPicture(page)), picture);
    // With a profile from a file in use, the list goes back to that entry.
    await chooseProfile(page, { ...clone(example), name: 'late' }, 'late.json');
    await page.waitForFunction(() => document.getElementById('profile-list').value === '#file');
    await list.evaluate((select) => { select.value = 'wanting'; select.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForFunction(() => /does not have not-in-the-page yet/.test(document.getElementById('message').textContent));
    assert.equal(await list.inputValue(), '#file');
    // A draw that works afterwards does not wipe the refusal.
    const before = await draws(page);
    await setSlider(page, '#intensity', 0.9);
    await drawnAfter(page, before);
    assert.match(await messageOf(page), /does not have not-in-the-page yet/);
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
    await own.close();
  }
});

pageTest('a profile loaded from the device is checked against its file\'s name, as sensorium check does', async (page) => {
  const before = await draws(page);
  await chooseProfile(page, example, 'wrongname.json');
  await page.waitForFunction(() => /does not match the file's name 'wrongname'/.test(document.getElementById('message').textContent));
  assert.equal(await page.locator('#intensity-group').isVisible(), false, 'nothing was adopted');
  await page.waitForTimeout(200);
  assert.equal(await draws(page), before);
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  assert.equal(await messageOf(page), '', 'the same profile under its own name is taken');
});

pageTest('a slow decode of an earlier picture does not replace a later one', async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // so that the photo waits at second 0 (WB-66)
  await page.evaluate(() => { window.__hold = true; });
  await choosePicture(page, scene.file); // its decode is held back
  await page.waitForFunction(() => typeof window.__release === 'function');
  const count = await draws(page);
  await choosePicture(page, chart.file);
  await drawnAfter(page, count);
  samePixels((await shownPicture(page)), chart, 'the chart, chosen last, is on the screen');
  const settled = await draws(page);
  await page.evaluate(() => window.__release());
  await page.waitForTimeout(500);
  assert.equal(await draws(page), settled, 'the held decode finishing draws nothing');
  samePixels((await shownPicture(page)), chart);
}, {
  init: () => {
    const original = window.createImageBitmap.bind(window);
    window.createImageBitmap = (blob, options) => {
      if (!window.__hold) return original(blob, options);
      window.__hold = false;
      const started = original(blob, options);
      return new Promise((resolve) => { window.__release = () => started.then(resolve); });
    };
  },
});

test('a profile fetched from the list does not replace a file chosen while it was on its way', async () => {
  const copy = siteWith({ example: clone(example) });
  const own = await serve(copy);
  const opened = await openAndWait(browser, own, openPage);
  try {
    const { page } = opened;
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route('**/profiles/example.json', async (route) => { await gate; await route.continue(); });
    await page.locator('#profile-list').selectOption('example'); // its fetch is held back
    const late = { ...clone(example), name: 'late', about: 'The profile chosen from a file.' };
    await chooseProfile(page, late, 'late.json');
    await page.waitForFunction(() => document.getElementById('profile-list').value === '#file');
    release();
    await page.waitForTimeout(500);
    assert.equal(await page.locator('#profile-list').inputValue(), '#file', 'the file, chosen last, is the profile in use');
    assert.equal(await page.locator('#about').textContent(), 'The profile chosen from a file.');
    assert.deepEqual(opened.problems, []);
  } finally {
    await opened.page.close();
    await own.close();
  }
});

test('when effects.json cannot be fetched the page says so in plain words and throws nothing', async () => {
  const page = await browser.newPage();
  const thrown = [];
  page.on('pageerror', (error) => thrown.push(error.message));
  await page.route('**/effects.json', (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' }));
  try {
    await page.goto(site.url);
    await page.waitForSelector('#status[data-state]', { state: 'attached' });
    assert.equal(await page.locator('#status').getAttribute('data-state'), 'failed');
    assert.match(await page.locator('#status').innerText(), /could not start: its list of effects \(effects\.json\) could not be read/);
    assert.equal(await page.locator('#app').isVisible(), false);
    assert.equal(await page.evaluate(() => typeof window.sensorium), 'undefined');
    await page.waitForTimeout(300);
    assert.deepEqual(thrown, [], 'no error thrown and no rejection left unhandled');
  } finally {
    await page.close();
  }
});

// GP-12 (2026-12-03): on the owner's computer every load of the page asked for /favicon.ico and got a 404, since the page
// named no icon. Since 2026-12-04 each document names the page's own icon (the owner asked for one), so no browser asks
// for /favicon.ico. The test browser does not ask for an icon by itself, so these two tests hold the lines and the files.
const ICON_LINKS = [
  '<link rel="icon" href="icon-32.png" sizes="32x32" type="image/png">',
  '<link rel="icon" href="icon.svg" type="image/svg+xml">',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
];
test('each of the page\'s two documents names the page\'s three icon files in its head, so no browser asks for /favicon.ico', () => {
  for (const name of ['index.html', 'rate.html']) {
    const html = fs.readFileSync(path.join(WEB, name), 'utf8');
    const head = html.slice(0, html.indexOf('</head>'));
    for (const line of ICON_LINKS) assert.ok(head.includes(line), `${name} does not name ${line}`);
  }
  // The icon is drawn by hand: shapes only, no text, no script, and nothing read from outside the file (its gradient is
  // named inside it, as url(#iris)).
  const svg = fs.readFileSync(path.join(WEB, 'icon.svg'), 'utf8');
  assert.equal(/<script|<text|<image|href=|url\((?!#)/i.test(svg), false);
});

pageTest('the page\'s icons are its own files, and the browser draws each at the size its link gives', async (page) => {
  const icons = await page.evaluate(() => Promise.all([...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map(async (link) => {
    const picture = new Image();
    picture.src = link.href;
    // decode() fails on a file the browser cannot draw: a missing file, or an SVG that is not well-formed XML.
    const drawn = await picture.decode().then(() => true, () => false);
    return { href: link.getAttribute('href'), drawn, width: picture.naturalWidth, height: picture.naturalHeight };
  })));
  assert.deepEqual(icons.map(({ href, drawn }) => [href, drawn]), [['icon-32.png', true], ['icon.svg', true], ['apple-touch-icon.png', true]]);
  assert.deepEqual([icons[0].width, icons[0].height], [32, 32]);
  assert.deepEqual([icons[2].width, icons[2].height], [180, 180], 'the size a phone asks for its home screen');
});

test('the page\'s files carry the rules: the policy, no inline script or style, no address of another site', () => {
  const html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`), 'the content security policy is in a meta tag, word for word');
  assert.equal(/<script(?![^>]*\bsrc=)/.test(html), false, 'no inline script');
  assert.equal(/\sstyle\s*=/.test(html), false, 'no style attribute');
  assert.equal(/<style/.test(html), false, 'no style element');
  assert.deepEqual([...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]), ['<script src="first.js">', '<script nomodule src="no-modules.js">', '<script type="module" src="app.js">']);
  assert.equal(/\b(?:src|href)="(?:https?:)?\/\//.test(html), false, 'no address of another site');
  const sources = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'tests' && entry.name !== 'profiles') walk(file); }
      else if (/\.(html|css|js)$/.test(entry.name)) sources.push(file);
    }
  };
  walk(WEB);
  assert.ok(sources.length >= 10);
  for (const file of sources) {
    const text = fs.readFileSync(file, 'utf8');
    // WB-45: a plain link to an Effect Index entry (a prototype's `index`) is the one address allowed; nothing is loaded from it.
    // And the page's own address in the tags a shared link's card is made from, which have to be whole (tests/test_share_card.py).
    const own = text.replace(/<meta property="og:(?:url|image)" content="https:\/\/neb882\.github\.io\/sensorium\/[a-z.]*">/g, '');
    assert.equal(/https?:\/\//.test(own.replaceAll('https://effectindex.com/effects/', '')), false, `${path.relative(WEB, file)} names another site`);
    assert.equal(/\.setAttribute\(\s*['"]style['"]/.test(text) || /\.cssText/.test(text) || /innerHTML\s*=/.test(text), false, `${path.relative(WEB, file)} sets a style attribute or HTML as a string`);
    assert.equal(/(?:src|href|url\()\s*=?\s*['"(]\//.test(text), false, `${path.relative(WEB, file)} has an absolute URL`);
  }
});

async function cannotDraw(init) {
  const opened = await openPage(browser, site, { init });
  try {
    await opened.page.waitForSelector('#status[data-state]', { state: 'attached' });
    assert.equal(await opened.page.locator('#status').getAttribute('data-state'), 'cannot-draw');
    const words = await opened.page.locator('#status').innerText();
    assert.match(words, /cannot draw/);
    assert.equal(await opened.page.locator('#app').isVisible(), false, 'the controls are not shown');
    assert.equal(await opened.page.evaluate(() => typeof window.sensorium), 'undefined', 'and nothing else is done');
    assert.deepEqual(opened.problems, []);
    return words;
  } finally {
    await opened.page.close();
  }
}

test('without WebGL 2 the page says so in plain words and does nothing else', async () => {
  await cannotDraw(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : original.call(this, kind, ...rest); };
  });
});

test('without drawing into floating-point textures the page says so too', async () => {
  const words = await cannotDraw(() => {
    const original = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function (name) { return name === 'EXT_color_buffer_float' ? null : original.call(this, name); };
  });
  assert.match(words, /floating-point/);
});
