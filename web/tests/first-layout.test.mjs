// WB-16: the layout a first-time visitor meets, on a phone and on a desk: the intensity directly under the picture and its
// transport and above everything else, the controls under the held part, folded effects and "About these figures", the
// "(held)" mark only beside a profile, and an effect chosen alone doing something at once.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, ROOT, WEB } from './support.mjs';
import { pageRender, samePixels, differentPixels } from './pagetools.mjs';
import { draws, drawnAfter, openFirstLoad, openAndWait, lastPicture, chooseProfile, setSlider, registerFlasher } from './uitools.mjs';
import { makeClip, loadClip } from './videotools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const photo = () => readPng(path.join(WEB, 'photo.png'));

let site, browser;
before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const box = (page, selector) => page.locator(selector).first().evaluate((e) => {
  const r = e.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, width: r.width };
});
const view = (page) => page.evaluate(() => ({ width: document.documentElement.clientWidth, height: window.innerHeight }));

// ---- layout ----

for (const [width, height] of [[390, 844], [360, 640], [320, 568]]) {
  test(`at ${width} by ${height} with the first load: the intensity is in the first screen, above the profile's words and the controls, and the test video button is a short scroll away`, async () => {
    const opened = await openFirstLoad(browser, site, openPage, { width, height });
    const { page } = opened;
    try {
      const screen = await view(page);
      const intensity = await box(page, '#intensity');
      assert.ok(intensity.top >= 0 && intensity.bottom <= screen.height, `the intensity is ${intensity.top} to ${intensity.bottom} of ${screen.height}`);
      const picture = await box(page, '#picture');
      const transport = await page.locator('#transport').isVisible();
      assert.equal(transport, false, 'a still picture has no transport');
      assert.ok(intensity.top >= picture.bottom - 0.5, 'the intensity is under the picture');
      assert.equal(await page.locator('#intensity').evaluate((e) => Boolean(e.closest('#stage'))), true, 'inside the held part');
      assert.equal(await page.locator('#original').evaluate((e) => e.parentElement === document.getElementById('intensity-row') && document.getElementById('intensity').closest('#intensity-row') === e.parentElement), true, 'and the button is in its row');
      const about = await box(page, '#about');
      const controls = await box(page, '#effect-controls');
      const buttons = await box(page, '#test-video');
      assert.ok(intensity.bottom <= about.top, 'the intensity is above the profile\'s words');
      assert.ok(intensity.bottom <= controls.top, 'and above the effects\' controls');
      assert.ok(intensity.bottom <= buttons.top, 'and above the buttons');
      assert.ok(about.top >= controls.bottom - 0.5, 'the profile\'s words come last on a phone');
      // The notes row sits right under the held part, and above the controls.
      const stageBox = await box(page, '#stage');
      const notesBox = await box(page, '#notes');
      assert.ok(notesBox.height > 0, 'the notes row shows (the credit and the motion notice)');
      assert.ok(Math.abs(notesBox.top - stageBox.bottom) <= 8, `the notes row starts ${notesBox.top - stageBox.bottom} pixels under the held part`);
      assert.ok(notesBox.bottom <= (await box(page, '#controls')).top + 0.5, 'and ends above the controls');
      // The notes are under the held part, not in it.
      for (const id of ['photo-credit', 'motion-note']) {
        assert.equal(await page.locator(`#${id}`).evaluate((e) => Boolean(e.closest('#stage'))), false, `${id} is not in the held part`);
        assert.ok((await box(page, `#${id}`)).top >= (await box(page, '#stage')).bottom - 0.5, `${id} is under it`);
      }
      // The test video button: on the screen after a scroll of at most 300 pixels, and not under the held part.
      let found = null;
      for (let y = 0; y <= 300 && found === null; y += 25) {
        await page.evaluate((to) => window.scrollTo(0, to), y);
        await page.waitForTimeout(60);
        const b = await box(page, '#test-video');
        const stage = await box(page, '#stage');
        if (b.top >= stage.bottom - 0.5 && b.bottom <= screen.height) found = y;
      }
      assert.notEqual(found, null, 'the button is in view, below the held part, within a scroll of 300 pixels');
      console.log(`# ${width} by ${height}: intensity ${Math.round(intensity.top)} to ${Math.round(intensity.bottom)}; the test video button is in view at a scroll of ${found}`);
      assert.deepEqual(opened.problems, []);
    } finally {
      await page.close();
    }
  });
}

test('at 1280 by 800 the intensity is under the picture, and the test video button is in view', async () => {
  const opened = await openFirstLoad(browser, site, openPage, { width: 1280, height: 800 });
  const { page } = opened;
  try {
    const picture = await box(page, '#picture');
    const intensity = await box(page, '#intensity');
    const button = await box(page, '#test-video');
    const screen = await view(page);
    assert.ok(intensity.top >= picture.bottom - 0.5, 'under the picture');
    assert.ok(Math.abs(intensity.left - picture.left) < 200 && intensity.left >= picture.left - 0.5, 'in the picture\'s column');
    assert.ok(intensity.bottom <= screen.height, 'in view');
    const row = await box(page, '#intensity-row');
    const notes = await box(page, '#notes');
    assert.ok(notes.top >= row.bottom - 0.5 && notes.top - row.bottom <= 16, `the notes row is under the intensity row (${notes.top - row.bottom} pixels)`);
    assert.ok(button.top >= 0 && button.bottom <= screen.height, 'the test video button is in view');
    const original = await box(page, '#original');
    assert.ok(Math.abs((original.top + original.bottom) / 2 - (intensity.top + intensity.bottom) / 2) < 30, 'the button is in the intensity\'s row');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('a tall video, as a phone films one, keeps the held part small: the picture takes at most 32 percent of the screen and the intensity row stays on it', async () => {
  const tall = await makeClip(browser, { width: 90, height: 160, seconds: 1 });
  const opened = await openFirstLoad(browser, site, openPage, { width: 360, height: 640 });
  const { page } = opened;
  try {
    await loadClip(page, tall);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(200);
    const picture = await box(page, '#picture');
    const intensity = await box(page, '#intensity');
    const screen = await view(page);
    assert.ok(picture.height <= 0.32 * screen.height + 0.5, `the picture is ${picture.height} high on a screen ${screen.height} high`);
    assert.ok(intensity.top >= picture.bottom - 0.5 && intensity.bottom <= screen.height, 'and the intensity is under it, in view, however far the page is scrolled');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

// ---- folding ----

test('"About these figures" starts closed and opens on a click; a profile\'s effects start folded and open on a click; an effect chosen alone shows its sliders', async () => {
  const opened = await openFirstLoad(browser, site, openPage, { width: 1280, height: 800 });
  const { page } = opened;
  try {
    const effects = page.locator('details.effect');
    const figures = page.locator('details.figures');
    const count = await effects.count();
    assert.ok(count >= 3, `the first profile has several effects (${count})`);
    assert.equal(await figures.count(), count, 'each effect has one');
    assert.deepEqual(await effects.evaluateAll((all) => all.map((d) => d.open)), Array(count).fill(false), 'the effects start folded');
    assert.deepEqual(await figures.evaluateAll((all) => all.map((d) => d.open)), Array(count).fill(false), 'and so do the figures');
    assert.equal(await page.locator('.param input').first().isVisible(), false, 'no slider is shown while folded');
    assert.equal(await page.locator('details.figures > summary').first().textContent(), 'About these figures');
    // Open the first effect by a click on its summary.
    await effects.first().locator('> summary').click();
    assert.equal(await effects.first().evaluate((d) => d.open), true);
    assert.equal(await effects.first().locator('.param input').first().isVisible(), true, 'its sliders show');
    assert.equal(await figures.first().locator('p').isVisible(), false, 'but its figures are still closed');
    await figures.first().locator('> summary').click();
    assert.equal(await figures.first().locator('p').isVisible(), true);
    assert.match(await figures.first().locator('p').textContent(), /^Standing of these figures: [a-z]+\. Source: /);
    // Another effect is still folded.
    assert.equal(await effects.nth(1).evaluate((d) => d.open), false);
    // A new profile folds everything again.
    await chooseProfile(page, example, 'example.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    assert.deepEqual(await page.locator('details.effect').evaluateAll((all) => all.map((d) => d.open)), [false]);
    // No profile: the one effect, open, with no "About these figures".
    await page.locator('#profile-list').selectOption('');
    await page.locator('#single').waitFor({ state: 'visible' });
    assert.deepEqual(await page.locator('details.effect').evaluateAll((all) => all.map((d) => d.open)), [true]);
    assert.equal(await page.locator('details.figures').count(), 0, 'with no profile there are no figures to be about');
    assert.equal(await page.locator('.param input').first().isVisible(), true);
    await page.locator('#effect-list').selectOption('visual-haze');
    assert.deepEqual(await page.locator('details.effect').evaluateAll((all) => all.map((d) => d.open)), [true], 'each effect chosen alone');
    assert.equal(await page.locator('#param-0-density').isVisible(), true);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('every summary is at least 40 pixels high, closed and open', async () => {
  const opened = await openFirstLoad(browser, site, openPage, { width: 360, height: 640 });
  const { page } = opened;
  try {
    const heights = () => page.locator('summary').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height > 0).map((e) => [e.textContent, e.getBoundingClientRect().height]));
    let found = await heights();
    assert.ok(found.length >= 3);
    await page.locator('details.effect > summary').first().click();
    await page.locator('details.figures > summary').first().click();
    found = await heights();
    assert.ok(found.length >= 5, 'the open ones too');
    for (const [text, height] of found) assert.ok(height >= 40 - 0.01, `${text} is ${height} pixels high`);
  } finally {
    await page.close();
  }
});

// ---- "(held)" and an effect chosen alone ----

/** What a label shows after its text: the ::after content, `none` when nothing is added. */
const mark = (page, selector) => page.locator(selector).evaluate((e) => getComputedStyle(e, '::after').content);

test('"(held)" shows beside a profile and not without one', async () => {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    // No profile: a slider moved by hand is held, and shows no mark.
    let count = await draws(page);
    await setSlider(page, '#param-0-stops', 1);
    count = await drawnAfter(page, count);
    assert.equal(await page.locator('.param.fixed').count(), 1, 'the row is held');
    assert.equal(await mark(page, 'label[for="param-0-stops"]'), 'none', 'and says nothing of it');
    // A profile: the same move shows the mark.
    await chooseProfile(page, example, 'example.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    assert.equal(await mark(page, 'label[for="param-0-vividness"]'), 'none', 'not held yet');
    count = await draws(page);
    await setSlider(page, '#param-0-vividness', 0.7);
    await drawnAfter(page, count);
    assert.match(await mark(page, 'label[for="param-0-vividness"]'), /\(held\)/);
    await page.locator('#reset').click();
    await page.waitForFunction(() => document.querySelectorAll('.param.fixed').length === 0);
    assert.equal(await mark(page, 'label[for="param-0-vividness"]'), 'none');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('an effect chosen alone has each of its strengths at the middle of its range and changes the picture at once; the others keep their defaults', async () => {
  const opened = await openFirstLoad(browser, site, openPage);
  const { page } = opened;
  try {
    await page.locator('#profile-list').selectOption('');
    const names = await page.locator('#effect-list option').evaluateAll((all) => all.map((o) => o.value));
    const effects = await page.evaluate(() => window.sensorium.effects.map((e) => ({ name: e.name, params: e.params })));
    const original = photo();
    for (const name of ['colour-suppression', 'brightness-alteration', 'visual-haze', 'magnification']) {
      assert.ok(names.includes(name));
      const effect = effects.find((e) => e.name === name);
      const count = await draws(page);
      await page.locator('#effect-list').selectOption(name);
      await drawnAfter(page, count);
      const overrides = {};
      for (const p of effect.params) {
        const value = Number(await page.locator(`#param-0-${p.name}`).inputValue());
        if (p.strength) {
          overrides[p.name] = (p.low + p.high) / 2;
          assert.equal(value, overrides[p.name], `${name} ${p.name} is at the middle`);
        } else {
          assert.equal(value, p.default, `${name} ${p.name} keeps its default`);
        }
      }
      const shown = await lastPicture(page);
      differentPixels(shown, original, `${name}: the picture changes at once`);
      const wanted = await pageRender(page, original, { format: 1, name: 'one', class: 'test', about: 'Written by a test.', effects: [{ effect: name, standing: 'guessed', source: 'For a test.', params: {} }] }, 0, { 0: overrides });
      samePixels(shown, wanted, `${name}: it is the effect at those values`);
    }
    await page.locator('#effect-list').selectOption('brightness-alteration');
    assert.equal(await page.locator('#param-0-stops').inputValue(), '-0.5');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

test('an effect that can flash and is chosen alone keeps its strength at the default until its box is ticked, and then goes to the middle; a value the visitor set is kept', async () => {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    await registerFlasher(page);
    await page.locator('#effect-list').selectOption('test-flash');
    await page.locator('#flash-gate').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#param-0-depth').inputValue(), '0', 'at the default before the box is ticked');
    const count = await draws(page);
    await page.locator('#flash-ok').check();
    await drawnAfter(page, count);
    assert.equal(await page.locator('#param-0-depth').inputValue(), '0.5', 'the middle once it is ticked');
    // Unticking and ticking again does not move a value.
    await setSlider(page, '#param-0-depth', 0.8);
    await page.locator('#flash-ok').uncheck();
    await page.locator('#flash-ok').check();
    await page.waitForTimeout(200);
    assert.ok(Math.abs(Number(await page.locator('#param-0-depth').inputValue()) - 0.8) < 0.01);
    // A different effect and back starts again.
    await page.locator('#effect-list').selectOption('colour-suppression');
    await page.locator('#effect-list').selectOption('test-flash');
    assert.equal(await page.locator('#param-0-depth').inputValue(), '0');
    // A value the visitor set before ticking the box is kept when the box is ticked.
    await setSlider(page, '#param-0-depth', 0.9);
    await page.locator('#flash-ok').check();
    await page.waitForTimeout(200);
    assert.ok(Math.abs(Number(await page.locator('#param-0-depth').inputValue()) - 0.9) < 0.01, 'the value set before ticking is kept');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});
