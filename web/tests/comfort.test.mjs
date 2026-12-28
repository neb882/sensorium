// WB-31: compare with the original, keys, what the page remembers, full screen. Compare shows the input and plays its own
// sound while held, and leaves what the flash guard has counted and softened as it was, with no new render of the sound.
// Each key does its action and none does while a field is typed in. A reload restores what was remembered, and never the
// boxes that let flashing through; a link wins over what was remembered. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { openAndWait, setSlider, draws, drawnAfter, messageOf, pauseDrawn, soon } from './uitools.mjs';
import { loadClip, canvasPixels } from './videotools.mjs';
import { soundClip, soundMark, soundSettled, soundState, pageTrack, largestDifference } from './soundtools.mjs';
import { registerSquare, greyClip } from './guardtools.mjs';

const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/index.json'), 'utf8'));
const SOUND_PROFILE = 'ketamine-draft'; // has sound effects, and none of its picture effects can flash

let site, browser, sound, quiet, grey;
before(async () => {
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    sound = await soundClip(maker.page, { seconds: 12 });
    quiet = await soundClip(maker.page, { seconds: 4, gain: 10 ** (-30 / 20) }); // levelling raises it
  } finally {
    await maker.page.close();
  }
  grey = await greyClip(browser, 0.5, { seconds: 11 });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A test with its own page (its own storage), closed afterwards, that must end with no console errors. */
function pageTest(name, body, options = {}) {
  test(name, { timeout: 300000 }, async () => {
    const opened = await openAndWait(browser, options.url ? { url: options.url(site) } : site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

const same = (a, b, message) => assert.equal(Buffer.compare(Buffer.from(a.rgba), Buffer.from(b.rgba)), 0, message);
const different = (a, b, message) => assert.notEqual(Buffer.compare(Buffer.from(a.rgba), Buffer.from(b.rgba)), 0, message);
const loose = (page) => page.evaluate(() => document.activeElement?.blur()); // so that a key goes to the page, not to a control
const compareDraws = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.compareDraws || 0));
const draws0 = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0)); // no wait for a frame
const chooseProfileByList = async (page, name) => {
  const before = await draws(page);
  await page.locator('#profile-list').selectOption(name);
  await drawnAfter(page, before);
};

// ---- compare ----

pageTest('holding C shows the frame intensity 0 draws, and letting go brings the effects back, for a picture; the button does the same', async (page) => {
  await chooseProfileByList(page, SOUND_PROFILE);
  let before = await draws(page);
  await setSlider(page, '#intensity', 0);
  await drawnAfter(page, before);
  await page.waitForTimeout(200);
  const zero = await canvasPixels(page);
  before = await draws(page);
  await setSlider(page, '#intensity', 0.6);
  await drawnAfter(page, before);
  await page.waitForTimeout(200);
  const effects = await canvasPixels(page);
  different(zero, effects, 'the effects change the picture');
  await loose(page);

  await page.keyboard.down('c');
  assert.equal(await page.locator('#compare').getAttribute('aria-pressed'), 'true');
  same(zero, await canvasPixels(page), 'C held: the frame intensity 0 draws');
  await page.keyboard.up('c');
  assert.equal(await page.locator('#compare').getAttribute('aria-pressed'), 'false');
  same(effects, await canvasPixels(page), 'C let go: the effects are back, at once');

  // The button: a mouse press holds it, and letting go ends it.
  const box = await page.locator('#compare').boundingBox();
  assert.ok(box.height >= 40, `the compare button is ${box.height} pixels high`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  same(zero, await canvasPixels(page), 'the button held: the frame intensity 0 draws');
  await page.mouse.up();
  same(effects, await canvasPixels(page), 'the button let go: the effects are back');
  assert.equal(await page.locator('#intensity').inputValue(), '0.6', 'the intensity was not moved');
});

pageTest('compare on a video draws no frame through the effects or the guard, and the guard is as it was on release; the sound is the clip\'s own and is not made again', async (page) => {
  await chooseProfileByList(page, SOUND_PROFILE);
  await setSlider(page, '#intensity', 0.6);
  let mark = await soundMark(page);
  await loadClip(page, sound, 'sound.webm');
  await soundSettled(page, mark);
  await page.waitForTimeout(300);
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  assert.ok(largestDifference(input.channels, made.channels) > 0, 'the profile changes the sound');
  let state = await soundState(page);
  assert.equal(state.hearing, 'made', 'the changed sound is heard');
  const heardBefore = await pageTrack(page, 'playing');
  const { asked, made: track } = state;

  // Paused: the frame is drawn through the effects, then compare is held and let go.
  await page.locator('#intensity').evaluate((box) => box.blur());
  const effects = await canvasPixels(page);
  const drawsBefore = await draws(page);
  await page.keyboard.down('c');
  const original = await canvasPixels(page);
  different(effects, original, 'the original is not the effects');
  assert.equal(await draws0(page), drawsBefore, 'no draw through the effects or the guard while held');
  assert.ok(await compareDraws(page) >= 1);
  state = await soundState(page);
  assert.equal(state.comparing, true);
  assert.equal(state.hearing, 'start', 'the sound the effects start from is heard');
  assert.equal(largestDifference((await pageTrack(page, 'playing')).channels, input.channels), 0, 'and it is the input\'s, sample for sample');
  await page.keyboard.up('c');
  await drawnAfter(page, drawsBefore);
  same(effects, await canvasPixels(page), 'let go: the effects frame is back');
  state = await soundState(page);
  assert.equal(state.comparing, false);
  assert.equal(state.hearing, 'made');
  assert.equal(largestDifference((await pageTrack(page, 'playing')).channels, heardBefore.channels), 0, 'the sound heard is the one heard before');
  assert.equal(state.asked, asked, 'the sound was not asked for again');
  assert.equal(state.made.serial, track.serial, 'and no new track was made');
});

pageTest('compare while a flashing video plays leaves the guard as it was: no frame is fed to it while held, and its words stay', async (page) => {
  await registerSquare(page);
  await loadClip(page, grey);
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', 1);
  await page.locator('#play').click();
  await page.waitForFunction(() => document.getElementById('picture').dataset.damp !== '1' && !document.getElementById('guard-note').hidden);
  await loose(page);
  const note = () => page.locator('#guard-note').isVisible();
  assert.equal(await note(), true);

  // Playing: held for half a second, the page draws the original, and the guard is not fed.
  await page.keyboard.down('c');
  await page.waitForTimeout(150); // a draw that was already on its way when the key went down may still land
  const before = await draws0(page);
  const compared = await compareDraws(page);
  await page.waitForTimeout(500);
  await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.compareDraws || 0) > n + 3, compared); // a slow page draws fewer than four in half a second
  assert.equal(await draws0(page), before, 'no frame was drawn through the effects or counted while held');
  assert.ok(await compareDraws(page) > compared + 3, 'the original was drawn on frames as the video played');
  assert.equal(await note(), true, 'the guard\'s words are as they were');
  await page.keyboard.up('c');
  await soon(page, (n) => Number(document.getElementById('picture').dataset.draws || 0) > n + 5, before, { within: 3 });
  assert.notEqual(await page.locator('#picture').getAttribute('data-damp'), '1', 'still softened after the release');
  assert.equal(await note(), true);

  // Paused: the same frame is drawn again on release, with `d` where it was.
  await pauseDrawn(page);
  const damp = await page.locator('#picture').getAttribute('data-damp');
  const effects = await canvasPixels(page);
  await page.keyboard.down('c');
  assert.equal(await page.locator('#picture').getAttribute('data-damp'), damp);
  await page.keyboard.up('c');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#picture').getAttribute('data-damp'), damp, 'd is as it was');
  same(effects, await canvasPixels(page), 'the same frame is drawn again');
  assert.equal(await note(), true);
});

pageTest('with the sound box unticked, compare plays the same sound the page plays with it unticked', async (page) => {
  await chooseProfileByList(page, SOUND_PROFILE);
  await setSlider(page, '#intensity', 0.6);
  let mark = await soundMark(page);
  await loadClip(page, sound, 'sound.webm');
  await soundSettled(page, mark);
  mark = await soundMark(page);
  await page.locator('#sound-on').uncheck();
  await soundSettled(page, mark);
  await page.waitForTimeout(300);
  const off = await pageTrack(page, 'playing');
  await loose(page);
  await page.keyboard.down('c');
  const held = await pageTrack(page, 'playing');
  await page.keyboard.up('c');
  const input = await pageTrack(page, 'input');
  assert.equal(largestDifference(held.channels, input.channels), 0, 'held: the input\'s own sound');
  // Away from the place where the changed track gave way to the unchanged one (a crossfade at the start, where the page was
  // playing), the page with the box unticked plays the input's sound sample for sample.
  const from = Math.round(2 * input.rate);
  const tail = (t) => t.channels.map((x) => x.subarray(from));
  assert.equal(largestDifference(tail(off), tail(input)), 0, 'with the box unticked the page plays the input\'s sound');
});

// ---- compare and levelling (AU-16) ----

pageTest('compare plays the levelled input while "Level the sound" is ticked, the clip\'s own sound while it is not, and a change of the box during a hold is heard at once', async (page) => {
  await chooseProfileByList(page, SOUND_PROFILE);
  await setSlider(page, '#intensity', 0.6);
  let mark = await soundMark(page);
  await loadClip(page, quiet, 'quiet.webm');
  let state = await soundSettled(page, mark);
  assert.equal(await page.locator('#sound-level').isChecked(), true, 'levelling is on by default');
  assert.ok(state.levelling > 10, `levelling raises the quiet clip (gain ${state.levelling})`);
  await page.waitForTimeout(300);
  const own = await pageTrack(page, 'own');
  const input = await pageTrack(page, 'input');
  assert.ok(largestDifference(input.channels, own.channels) > 1e-3, 'the levelled input is not the clip\'s own sound');
  const heardBefore = await pageTrack(page, 'playing');
  await loose(page);

  // Ticked: the levelled input.
  await page.keyboard.down('c');
  state = await soundState(page);
  assert.equal(state.hearing, 'start');
  assert.equal(largestDifference((await pageTrack(page, 'playing')).channels, input.channels), 0, 'held, ticked: the levelled input, sample for sample');
  await page.keyboard.up('c');
  assert.equal(largestDifference((await pageTrack(page, 'playing')).channels, heardBefore.channels), 0, 'let go: the sound heard before');

  // Unticked while held: the clip's own sound, at once, and the track comes back on release.
  await page.keyboard.down('c');
  mark = await soundMark(page);
  await page.locator('#sound-level').uncheck();
  state = await soundSettled(page, mark);
  assert.equal(state.levelled, false);
  assert.equal(state.hearing, 'start');
  assert.equal(largestDifference((await pageTrack(page, 'playing')).channels, own.channels), 0, 'held, unticked: the clip\'s own sound, sample for sample');
  assert.equal(largestDifference((await pageTrack(page, 'input')).channels, own.channels), 0, 'and the effects start from it');
  await page.keyboard.up('c');
  state = await soundState(page);
  assert.equal(state.hearing, 'made');
  assert.equal(largestDifference((await pageTrack(page, 'playing')).channels, (await pageTrack(page, 'made')).channels), 0, 'let go: the track made from the clip\'s own sound');

  // Unticked and not held: compare plays the clip's own sound.
  await loose(page);
  await page.keyboard.down('c');
  assert.equal(largestDifference((await pageTrack(page, 'playing')).channels, own.channels), 0, 'held, unticked: the clip\'s own sound');
  await page.keyboard.up('c');
});

// ---- keys ----

pageTest('each key does its action, and none does while a field is typed in', async (page) => {
  await loadClip(page, sound, 'sound.webm');
  await loose(page);
  const video = () => page.evaluate(() => { const v = window.sensorium.videoElement(); return { paused: v.paused, time: v.currentTime }; });
  assert.equal((await video()).paused, true);

  await page.keyboard.press(' ');
  await page.waitForFunction(() => !window.sensorium.videoElement().paused);
  await page.keyboard.press(' ');
  await page.waitForFunction(() => window.sensorium.videoElement().paused);
  assert.equal(await page.locator('#play').textContent(), 'Play');

  const at = (await video()).time;
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((t) => Math.abs(window.sensorium.videoElement().currentTime - (t + 5)) < 0.3, at);
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction((t) => Math.abs(window.sensorium.videoElement().currentTime - t) < 0.3, at);

  // 1 to 9: the list's order. The list's own entries are the ones the page offers.
  const names = LIST;
  await page.keyboard.press('5');
  await page.waitForFunction((name) => document.getElementById('profile-list').value === name, names[4]);
  await page.keyboard.press('1');
  await page.waitForFunction((name) => document.getElementById('profile-list').value === name, names[0]);
  await page.keyboard.press('5');
  await page.waitForFunction((name) => document.getElementById('profile-list').value === name, names[4]);
  // The list says the name at the press, and the profile is there when its file has been read: a busy machine was still at the first one's 0.5 here.
  await page.waitForFunction(() => document.getElementById('intensity').value === '0.7', null, { timeout: 60000 }); // where the fifth profile opens (WB-69)
  await page.locator('#sound-gate').waitFor({ state: 'visible', timeout: 60000 });
  await loose(page);

  // Up and Down: 0.05 each, held to 0 and 1.
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.locator('#intensity').inputValue(), '0.75');
  assert.equal(await page.locator('#intensity-value').textContent(), '0.75');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('#intensity').inputValue(), '0.65');
  await setSlider(page, '#intensity', 0.98);
  await loose(page);
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.locator('#intensity').inputValue(), '1');

  // M: the sound box, as a click on it.
  assert.equal(await page.locator('#sound-on').isChecked(), true);
  await page.keyboard.press('m');
  assert.equal(await page.locator('#sound-on').isChecked(), false);
  assert.equal(await page.locator('#sound-level').isChecked(), true);
  await page.keyboard.press('m');
  assert.equal(await page.locator('#sound-level').isChecked(), true, 'M leaves the levelling box alone');
  assert.equal(await page.locator('#sound-on').isChecked(), true);

  // F: the full view, with the browser's full screen, and out again (WB-71).
  await page.keyboard.press('f');
  await soon(page, () => document.fullscreenElement === document.documentElement, null, { within: 3 });
  // The label follows the `fullscreenchange` event, which comes after `fullscreenElement` is set: on a slow runner the label
  // was read in between (deploy run 47246686044 read 'Full screen'). Wait for it, then say what it is.
  await page.waitForFunction(() => document.getElementById('full-screen').textContent === 'Leave full screen').catch(() => {});
  assert.equal(await page.locator('#full-screen').textContent(), 'Leave full screen');
  await page.keyboard.press('f');
  await soon(page, () => !document.fullscreenElement, null, { within: 3 });
  // Typing in a field: the keys do nothing.
  await page.evaluate(() => {
    const field = document.createElement('input');
    field.type = 'text';
    field.id = 'typing';
    document.body.append(field);
    field.focus();
  });
  const profile = await page.locator('#profile-list').inputValue();
  const where = await video();
  for (const key of ['c', 'm', 'f', '2', ' ', 'ArrowUp', 'ArrowRight']) await page.keyboard.press(key);
  assert.equal(await page.locator('#typing').inputValue(), 'cmf2 ', 'the field got the letters');
  assert.equal(await page.locator('#compare').getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('#sound-on').isChecked(), true);
  assert.equal(await page.locator('#profile-list').inputValue(), profile);
  assert.equal(await page.locator('#intensity').inputValue(), '1');
  assert.equal(await page.evaluate(() => Boolean(document.fullscreenElement)), false);
  assert.deepEqual(await video(), where, 'the video was not touched');
});

// WB-36 moved the Keys line from under the transport into the About panel, which the "About" button at the top opens.
pageTest('the Keys line lists the keys, in the About panel that the top\'s "About" opens', async (page) => {
  const text = await page.locator('#keys').textContent();
  for (const word of ['Space', 'Left', 'Right', 'Up', 'Down', 'C', 'F', 'M', '1', '9']) assert.ok(text.includes(word), `the Keys line names ${word}`);
  assert.equal(await page.locator('#keys').isVisible(), false, 'closed at first');
  await page.locator('#about-open').click();
  assert.equal(await page.locator('#keys').isVisible(), true);
  assert.equal(await page.locator('#about-open').getAttribute('aria-expanded'), 'true');
});

// ---- what the page remembers ----

const KEPT = 'sensorium.settings';
const stored = (page) => page.evaluate((key) => localStorage.getItem(key), KEPT);

pageTest('a reload restores the profile, intensity, come-up, sound box, draw size and the answer about flashing, and never the box that lets a flashing effect be drawn; a link wins', async (page) => {
  const second = LIST[1];
  await chooseProfileByList(page, second);
  await setSlider(page, '#intensity', 0.7);
  await page.locator('#rise').evaluate((list) => { list.value = 'third'; list.dispatchEvent(new Event('change')); });
  await page.locator('#fall').evaluate((list) => { list.value = 'half'; list.dispatchEvent(new Event('change')); });
  await page.locator('#sound-on').evaluate((box) => { box.checked = false; box.dispatchEvent(new Event('change')); });
  await page.locator('#sound-level').evaluate((box) => { box.checked = false; box.dispatchEvent(new Event('change')); });
  await page.locator('#draw-size').evaluate((list) => { list.value = '640'; list.dispatchEvent(new Event('change')); });
  // The box that lets a flashing effect be drawn is ticked, and the answer about flashing changed (FL-07: it replaced WB-26's box,
  // which was never kept; the answer is kept under its own key).
  await page.locator('#flash-ok').evaluate((box) => { box.checked = true; box.dispatchEvent(new Event('change')); });
  await page.locator('#flash-mode').selectOption('made');
  const text = await stored(page);
  assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['byHand', 'course', 'drawSize', 'fall', 'intensity', 'level', 'profile', 'rise', 'soundOn'], 'only these are kept (WB-51: the draw size under `drawSize`, and no `size`)');
  assert.equal(JSON.parse(text).course, 2, 'with the mark of the course\'s version (WB-39)');
  assert.ok(!/flash|guard/i.test(text), 'no word of the flashing boxes is kept');

  await page.reload();
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  assert.equal(await page.locator('#app').getAttribute('data-memory'), 'applied');
  assert.equal(await messageOf(page), '', 'and nothing is said of it');
  assert.equal(await page.locator('#profile-list').inputValue(), second);
  assert.equal(await page.locator('#intensity').inputValue(), '0.7');
  assert.equal(await page.locator('#rise').inputValue(), 'third');
  assert.equal(await page.locator('#fall').inputValue(), 'half', 'the come-down is kept (WB-38)');
  assert.equal(await page.locator('#sound-on').isChecked(), false);
  assert.equal(await page.locator('#sound-level').isChecked(), false);
  assert.equal(await page.locator('#draw-size').inputValue(), '640');
  assert.equal(await page.locator('#flash-ok').isChecked(), false, 'the flash box is asked again');
  assert.equal(await page.locator('#flash-mode').inputValue(), 'made', 'and the answer about flashing is kept');

  // A link and what was remembered disagree: the link wins in what it carries, and the draw size, which it does not carry, stays.
  await page.goto('about:blank');
  await page.goto(`${site.url}#p=${LIST[0]}&i=0.2`);
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  assert.equal(await page.locator('#app').getAttribute('data-link'), 'applied');
  assert.equal(await page.locator('#profile-list').inputValue(), LIST[0]);
  assert.equal(await page.locator('#intensity').inputValue(), '0.2');
  assert.equal(await page.locator('#rise').inputValue(), 'none');
  assert.equal(await page.locator('#fall').inputValue(), 'none', 'a link with no `down` has no come-down');
  assert.equal(await page.locator('#sound-on').isChecked(), true);
  assert.equal(await page.locator('#sound-level').isChecked(), false, 'the levelling box, which a link does not carry, stays as it was left');
  assert.equal(await page.locator('#draw-size').inputValue(), '640');
});

pageTest('a link that is refused says so in a visit with something remembered, which is put back and does not take the line away', async (page) => {
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEPT, JSON.stringify({ profile: LIST[1], intensity: 0.7, course: 2 })]);
  await page.goto('about:blank');
  await page.goto(`${site.url}#p=${LIST[0]}&i=7`);
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  assert.equal(await page.locator('#app').getAttribute('data-link'), 'ignored');
  assert.equal(await page.locator('#app').getAttribute('data-memory'), 'applied');
  assert.equal(await page.locator('#profile-list').inputValue(), LIST[1]);
  assert.equal(await page.locator('#intensity').inputValue(), '0.7');
  assert.equal(await messageOf(page), 'The settings in this page\'s address were not used: the intensity 7 is outside 0 to 1.');
});

pageTest('AU-16\'s own key is read once into the page\'s one memory and dropped, and the memory wins where both hold a value', async (page) => {
  await page.evaluate(() => localStorage.setItem('sensorium.level-sound', 'off'));
  await page.reload();
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  assert.equal(await page.locator('#sound-level').isChecked(), false, 'the old key is read');
  assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.level-sound')), null, 'and dropped');
  assert.equal(JSON.parse(await stored(page)).level, false, 'it is in the one memory now');
  await page.evaluate(([key, value]) => { localStorage.setItem(key, value); localStorage.setItem('sensorium.level-sound', 'off'); }, [KEPT, JSON.stringify({ level: true })]);
  await page.reload();
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  assert.equal(await page.locator('#sound-level').isChecked(), true, 'the memory wins');
  assert.equal(await page.evaluate(() => localStorage.getItem('sensorium.level-sound')), null);
});

pageTest('a draw size kept under `size`, before Auto, is not read; one kept under `drawSize` is (WB-51)', async (page) => {
  for (const [kept, wanted] of [[{ size: '640' }, 'auto'], [{ drawSize: '640' }, '640'], [{ size: '0', drawSize: 'auto' }, 'auto']]) {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEPT, JSON.stringify({ course: 2, ...kept })]);
    await page.reload();
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
    assert.equal(await page.locator('#draw-size').inputValue(), wanted, JSON.stringify(kept));
  }
});

/** Notes every line `#message` holds from the start of each load, one that is soon taken away among them: a screen reader says it. */
const noteMessages = (page) => page.addInitScript(() => {
  window.saidLines = [];
  new MutationObserver(() => {
    const text = document.getElementById('message')?.textContent;
    if (text) window.saidLines.push(text);
  }).observe(document, { subtree: true, childList: true, characterData: true });
});

pageTest('a remembered state that cannot be read, or names a profile the page does not have, is passed over without a word', async (page) => {
  await noteMessages(page);
  for (const bad of ['{', '[1]', '"x"', JSON.stringify({ profile: 'no-such-profile', intensity: 0.3 }), JSON.stringify({ profile: LIST[0], intensity: 9, rise: 'forever', drawSize: '5' })]) {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEPT, bad]);
    await page.reload();
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
    assert.equal(await page.locator('#message').isVisible(), false, `no message for ${bad}`);
    assert.deepEqual(await page.evaluate(() => window.saidLines), [], `nor one that was taken away, for ${bad}`);
    // A memory that cannot be read, or has no mark of the course's version (one kept before WB-39), gives the course's defaults.
    assert.equal(await page.locator('#rise').inputValue(), 'third', bad);
    assert.equal(await page.locator('#fall').inputValue(), 'third', bad);
    assert.equal(await page.locator('#draw-size').inputValue(), 'auto', bad);
    assert.ok(Number(await page.locator('#intensity').inputValue()) <= 1, bad);
  }
});

pageTest('a visitor who chose ketamine before it left the list (HK-07), or any name the list does not have, comes back to the first listed profile at their intensity, with no message', async (page) => {
  assert.ok(!LIST.includes('ketamine'), 'ketamine is not listed since HK-07');
  assert.ok(LIST.includes('ketamine-draft'), 'the ketamine draft is');
  for (const name of ['ketamine', 'no-such-profile']) {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEPT, JSON.stringify({ profile: name, intensity: 0.3, course: 2 })]);
    await page.reload();
    await page.waitForFunction((first) => document.getElementById('profile-list').value === first, LIST[0]);
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
    assert.equal(await page.locator('#profile-list').inputValue(), LIST[0], `${name}: the first listed profile is chosen`);
    assert.equal(await page.locator('#intensity').inputValue(), '0.3', `${name}: at the intensity that was remembered`);
    assert.equal(await page.locator('#message').isVisible(), false, `${name}: no message`);
  }
});

pageTest('where storage is blocked the page still works, and nothing is thrown', async (page) => {
  await chooseProfileByList(page, LIST[1]);
  await setSlider(page, '#intensity', 0.4);
  assert.equal(await page.locator('#profile-list').inputValue(), LIST[1]);
}, {
  init: () => {
    const refuse = () => { throw new Error('storage is blocked'); };
    Object.defineProperty(window, 'localStorage', { get: refuse, configurable: true });
  },
});

// ---- full screen ----

pageTest('the full-screen button fills the screen with the picture and its bar comes up with the pointer', async (page) => {
  await loadClip(page, sound, 'sound.webm');
  assert.equal(await page.locator('#full-screen').isVisible(), true);
  const box = await page.locator('#full-screen').boundingBox();
  assert.ok(box.height >= 40, `the full-screen button is ${box.height} pixels high`);
  await page.locator('#full-screen').click();
  await soon(page, () => document.fullscreenElement === document.documentElement, null, { within: 3 });
  await page.mouse.move(5, 5);
  await soon(page, () => ['stage-bar', 'stage-tools'].every((id) => Number(getComputedStyle(document.getElementById(id)).opacity) === 0), null, { within: 6 });
  // Both are looked for from before the pointer moves: they stay for 2.5 seconds after it. The button is asked in the same look whether a press at
  // its middle would reach it.
  await page.evaluate(() => {
    window.bothUp = false;
    const look = () => {
      window.bothUp = ['stage-bar', 'stage-tools'].every((id) => Number(getComputedStyle(document.getElementById(id)).opacity) === 1);
      if (!window.bothUp) { setTimeout(look, 20); return; }
      const button = document.getElementById('full-screen');
      const at = button.getBoundingClientRect();
      window.pressable = button.contains(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2));
    };
    look();
  });
  assert.equal(await page.evaluate(() => window.bothUp), false);
  await page.mouse.move(300, 300);
  await page.mouse.move(320, 320);
  await soon(page, () => window.bothUp, null, { within: 3 });
  assert.equal(await page.evaluate(() => window.pressable), true, 'the button to leave takes a press while the bars are up');
  const picture = await page.locator('#picture').boundingBox();
  const screen = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  assert.ok(picture.width <= screen.width + 1 && picture.height <= screen.height + 1 && picture.width >= screen.width * 0.5, 'the picture fills the screen');
  await page.evaluate(() => document.getElementById('full-screen').click()); // not by the pointer: the bars may be gone again
  await soon(page, () => !document.fullscreenElement, null, { within: 3 });
});

// ---- a phone ----

for (const [width, height] of [[360, 640], [320, 568]]) {
  // WB-36: the Keys line is in the About panel, opened here before it is looked for.
  pageTest(`at ${width} by ${height} the compare and full-screen buttons are at least 40 pixels high, the Keys line shows in About, and nothing scrolls sideways`, async (page) => {
    await loadClip(page, sound, 'sound.webm');
    for (const id of ['compare', 'full-screen']) {
      const box = await page.locator(`#${id}`).boundingBox();
      assert.ok(box.height >= 40, `#${id} is ${box.height} pixels high`);
      assert.ok(box.x >= 0 && box.x + box.width <= width, `#${id} is on the screen`);
    }
    await page.locator('#about-open').click();
    assert.equal(await page.locator('#keys').isVisible(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'nothing scrolls sideways');
    await page.evaluate(() => window.scrollTo(0, 0));
    const stage = await page.locator('#stage').boundingBox();
    assert.ok(stage.height <= height * 0.75, `the held stage is ${stage.height} pixels of ${height}`);
    const picture = await page.locator('#picture').boundingBox();
    const hold = await page.locator('#compare').boundingBox();
    assert.ok(hold.y >= picture.y && hold.y + hold.height <= picture.y + picture.height + 1, 'the buttons sit on the picture and add nothing to the stage\'s height');
  }, { width, height });
}
