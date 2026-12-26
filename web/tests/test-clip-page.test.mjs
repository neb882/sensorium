// WB-15: the test video in the page, through the page's own controls. The button loads it as a chosen video is loaded,
// and it plays through the code a video plays through: whole frames at their own seconds, redraws, the loop as a jump, the
// flash guard, loading and letting go, and the words beside the picture. The test video shows only a CC0 photograph and a
// yellow disc. The made-up flashing effect of the guard's tests (guardtools.mjs) flashes by design: it is only counted, and
// watched by the test through one pixel of the canvas, and never shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT, WEB, useOwn } from './support.mjs';
import { compare, rgbaToRgb } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, choosePicture, setSlider, loadTestVideo, pauseDrawn, soon } from './uitools.mjs';
import { canvasPixels, registerCounter, counterProfile, makeClip, loadClip } from './videotools.mjs';
import { registerSquare, traceDraws, traced } from './guardtools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';

const WAVES = path.join(ROOT, 'tests/profiles/waves.json');
const waves = JSON.parse(fs.readFileSync(WAVES, 'utf8'));
const ketamine = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/ketamine.json'), 'utf8'));
const SAMPLE = path.join(WEB, 'sample.png');
const FPS = 24;
// The address is written without its scheme: no file of the page may name another site with one (ui.test.mjs).
const ADDRESS = 'commons.wikimedia.org/wiki/File:Path_through_moss_into_Gullmarsskogen_ravine.jpg';

let site, browser, folder, recorded;
before(async () => {
  folder = tempFolder('test-clip-page');
  site = await serve();
  browser = await launch();
  recorded = await makeClip(browser); // a visitor's video: 160 by 90, 2 seconds, recorded at test time (videotools.mjs)
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors and no request outside the site. */
function pageTest(name, body, options) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      if (options?.route) await options.route(opened.page);
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
      for (const url of opened.requests) {
        if (url.startsWith('blob:') || url.startsWith('data:')) continue; // not requests: they name bytes already on the device
        assert.ok(url.startsWith(site.url), `a request for ${url}, which is not under ${site.url}`);
      }
    } finally {
      await opened.page.close();
    }
  });
}

/**
 * Notes, in the page, every test video that is being watched (one the page plays) and has not been let go of, in
 * `window.__live`, and the clips let go of in `window.__disposed`. The module is the page's own (one URL, one module).
 */
const noteClips = (page) => page.evaluate(async () => {
  const { TestClip } = await import('./lib/test-clip.js');
  window.__live = new Set();
  window.__disposed = 0;
  const watch = TestClip.prototype.watch;
  const dispose = TestClip.prototype.dispose;
  TestClip.prototype.watch = function (callback) { window.__live.add(this); return watch.call(this, callback); };
  TestClip.prototype.dispose = function () { window.__live.delete(this); window.__disposed += 1; return dispose.call(this); };
});
const liveClips = (page) => page.evaluate(() => window.__live.size);

const play = (page) => page.locator('#play').click();
const pause = pauseDrawn;
const rgbOf = (pixels) => ({ width: pixels.width, height: pixels.height, rgb: rgbaToRgb(pixels.rgba) });
const wholeFrame = (s) => Math.abs(s * FPS - Math.round(s * FPS)) < 1e-9;

/** The Python's frame i of the test video, written by testclip.py: its file. */
function pythonFrame(i) {
  const out = path.join(folder, `frame-${i}`);
  if (!fs.existsSync(out)) uv(['web/tests/testclip.py', out, String(i), '1']);
  return path.join(out, '0000.png');
}

/** The Python's render of frame i of the test video through a profile at 1, at i / 24 seconds (render_at.py). */
function pythonAt(i, profile) {
  const out = path.join(folder, `at-${path.basename(profile, '.json')}-${i}.png`);
  uv(['web/tests/render_at.py', pythonFrame(i), profile, '1', String(i / FPS), out]);
  return readPng(out);
}

// ---- through the page's own controls, held to the Python ----

pageTest('through the page\'s own controls: the test video with waves.json at intensity 1, paused and moved by the position slider to frames 0, 60 and 119, draws the Python\'s render of that frame', async (page) => {
  await chooseProfile(page, waves, 'waves.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadTestVideo(page);
  assert.equal(await page.locator('#play').textContent(), 'Play', 'it starts paused');
  for (const i of [0, 60, 119]) {
    const before = await draws(page);
    await setSlider(page, '#position', i / FPS);
    await drawnAfter(page, before);
    await page.waitForTimeout(400); // nothing more is drawn: the move brings one frame
    const position = Number(await page.locator('#position').inputValue());
    assert.equal(Math.round(position * FPS), i, `the slider shows frame ${i}'s second (${position})`);
    // A seek of the test video lands on its frame exactly, so the canvas is held to that frame's render alone: no
    // neighbouring frame is accepted (a recorded video is held to the very frame the page drew, `drawnFrame`).
    const shown = rgbOf(await canvasPixels(page));
    const difference = compare(shown, pythonAt(i, WAVES));
    console.log(`# the page's controls, waves.json at 1, frame ${i}: largest ${difference.max} levels, mean ${difference.mean.toFixed(4)}`);
    assert.ok(difference.max <= MAX_LEVELS && difference.mean < MEAN_LEVELS, `frame ${i}: largest ${difference.max} at ${JSON.stringify(difference.at)}, mean ${difference.mean}`);
    if (i === 60) {
      const neighbour = compare(shown, pythonAt(61, WAVES)).max;
      assert.ok(neighbour > MAX_LEVELS, `the next frame's render is not within the bound (${neighbour}), so the check can tell a frame from its neighbour`);
    }
  }
});

// ---- the same path as a video ----

pageTest('played for 3 seconds through the counting effect, frames are drawn with rising seconds, each a whole multiple of 1 / 24; a pause and a slider moved twice redraw the frame on show at its own second', async (page) => {
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  // The play and the pause are pressed inside the page, where the moment of each is read from the page's own clock.
  const playAt = await page.evaluate(() => { window.__frames = [];
    window.__creates = 0;
    window.__drawnAt = []; // when each draw ended, and the clip's second it showed
    new MutationObserver(() => window.__drawnAt.push([performance.now(), window.sensorium.shownSeconds()])).observe(document.getElementById('picture'), { attributes: true, attributeFilter: ['data-draws'] });
    const at = performance.now();
    document.getElementById('play').click();
    return at;
  });
  await page.waitForTimeout(3000);
  await page.waitForFunction(() => window.__frames.length >= 10); // as many as are judged below, on a slow machine too
  const pauseAt = await page.evaluate(() => { const at = performance.now(); document.getElementById('play').click(); return at; });
  await draws(page); // the pause has asked for its redraw by now, and this waits for it
  const frames = await page.evaluate(() => window.__frames);
  const fresh = frames.filter((f) => !f.repeat);
  console.log(`# 3 seconds of play: ${fresh.length} new frames drawn, last at ${fresh.at(-1)?.seconds}`);
  assert.ok(fresh.length >= 10, `${fresh.length} new frames were drawn`);
  assert.ok(frames.every((f) => wholeFrame(f.seconds)), `every second is a whole frame's (${JSON.stringify(frames.map((f) => f.seconds))})`);
  assert.ok(fresh.every((f, k) => k === 0 || (f.seconds > fresh[k - 1].seconds && f.index === fresh[k - 1].index + 1)), 'the new frames\' seconds rise and their numbers count up');
  assert.equal(await page.evaluate(() => window.__creates), 0, 'one session for the whole play');
  const last = fresh.at(-1);
  // The clip plays at 24 frames a second of the page's clock, from frame 0 at the press of Play. Each draw shows a second that is no more
  // than had passed when it ended, and no less than had passed when the draw before it ended, two frames aside: however long a draw takes.
  const wall = (pauseAt - playAt) / 1000;
  console.log(`# played ${wall.toFixed(3)} s of the page's clock; the last frame drawn is at ${last.seconds.toFixed(3)} s`);
  const drawn = (await page.evaluate(() => window.__drawnAt)).map(([at, shown]) => [(at - playAt) / 1000, shown]).filter(([at]) => at < wall);
  drawn.forEach(([at, shown], k) => assert.ok(shown <= at + 1e-9 && (k === 0 || shown >= drawn[k - 1][0] - 2 / FPS), `draw ${k} showed second ${shown}, ${at} s after the press${k ? ` and with the draw before it done at ${drawn[k - 1][0]}` : ''}`));
  const gaps = drawn.slice(1).map(([at], k) => at - drawn[k][0]);
  assert.ok(wall - drawn.at(-1)[0] <= Math.max(...gaps) + 0.25, `it was drawn on to the pause: the last draw was done at ${drawn.at(-1)[0]} of ${wall} s, the longest wait between two was ${Math.max(...gaps)}`);
  // While it plays, each frame is drawn once: the test video calls back once for each frame on show, so no redraw comes
  // between two new frames.
  assert.ok(frames.slice(0, frames.indexOf(last) + 1).every((f) => !f.repeat), 'no frame was drawn twice while playing');
  // Every draw after the last new frame is a redraw of it, and there is one: the pause's own.
  const after = frames.slice(frames.indexOf(last) + 1);
  assert.ok(after.length >= 1, 'the pause redrew the frame on show');
  assert.ok(after.every((f) => f.repeat && f.index === last.index && f.seconds === last.seconds), `the draws after the last new frame are redraws of it (${JSON.stringify(after)})`);

  await page.evaluate(() => { window.__frames = []; });
  let count = await draws(page);
  await setSlider(page, '#param-0-amount', 0.6);
  count = await drawnAfter(page, count);
  await setSlider(page, '#param-0-amount', 0.1);
  await drawnAfter(page, count);
  await page.waitForTimeout(300);
  const redraws = await page.evaluate(() => window.__frames);
  const shownAt = Number(await page.locator('#position').inputValue());
  assert.equal(redraws.length, 2, `two redraws (${JSON.stringify(redraws)})`);
  for (const f of redraws) {
    assert.equal(f.repeat, true, 'a redraw');
    assert.equal(f.index, last.index, 'of the frame on show');
    assert.equal(f.seconds, last.seconds, 'at its own second');
  }
  // The slider keeps 15 digits of what it is given (3.0416666666666665 reads back as 3.04166666666667).
  assert.ok(Math.abs(shownAt - last.seconds) < 1e-9, `the slider shows the second of the frame on show (${shownAt}, ${last.seconds})`);

  // A move of the position slider to the frame already on show is a jump all the same: the test video calls back for the
  // frame after the seek, so it is drawn at once as the first frame of a new session, and not 300 ms later by the page's
  // wait for a frame that does not come.
  await page.evaluate(() => { window.__frames = []; });
  const delay = await page.evaluate(() => new Promise((resolve) => {
    const canvas = document.getElementById('picture');
    const began = performance.now();
    new MutationObserver((_, watcher) => { watcher.disconnect(); resolve(performance.now() - began); }).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
    document.getElementById('position').dispatchEvent(new Event('input', { bubbles: true }));
  }));
  await page.waitForTimeout(400);
  const jumped = await page.evaluate(() => window.__frames);
  console.log(`# a move to the frame on show was drawn ${delay.toFixed(1)} ms after the slider's input`);
  assert.ok(delay < 200, `drawn ${delay} ms after the move: the 300 ms wait did it, not the test video's call`);
  assert.ok(jumped.length >= 1 && jumped[0].repeat === false && jumped[0].index === 0 && jumped[0].seconds === last.seconds, `the frame on show is the first of a new session (${JSON.stringify(jumped)})`);
});

pageTest('a move of the position slider while it plays: the next new frames are near the slider\'s second, and the session is made again once', async (page) => {
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  await play(page);
  await page.waitForTimeout(1000);
  const movedAt = await page.evaluate(() => {
    window.__frames = [];
    window.__creates = 0;
    const position = document.getElementById('position');
    position.value = '7';
    position.dispatchEvent(new Event('input', { bubbles: true }));
    return performance.now();
  });
  await page.waitForTimeout(1000);
  await page.waitForFunction(() => window.__frames.length >= 5); // as many as are judged below
  const pausedAt = await page.evaluate(() => { const at = performance.now(); document.getElementById('play').click(); return at; });
  await page.waitForTimeout(400);
  const fresh = (await page.evaluate(() => window.__frames)).filter((f) => !f.repeat);
  const span = (pausedAt - movedAt) / 1000;
  console.log(`# moved to 7 s while playing: new frames from ${fresh[0]?.seconds} to ${fresh.at(-1)?.seconds} in ${span.toFixed(3)} s`);
  assert.ok(fresh.length >= 5, `${fresh.length} new frames after the move`);
  assert.ok(fresh[0].seconds >= 7 && fresh[0].seconds < 7.3, `the first new frame is near the slider's second (${fresh[0].seconds})`);
  // Every new frame is from 7 s on and none is after the frame the pause froze on; and the clip kept the clock's pace: the
  // frozen frame's second is no more than 7 plus the wall time between the move and the pause, give or take a frame for
  // the two readings of the wall clock (a clip that ran at 30 a second would be 0.27 seconds ahead here), and no more
  // than 0.3 seconds behind it: a frame is shown only when the page gets to draw it, so on a slow runner the frame on
  // show before a pause lags the clock by up to a draw (CI on dbce885: 0.131 seconds behind). (Before, a bound of no
  // frame past 7 plus that wall time failed by one frame under the whole suite's load, 2026-12-02.)
  const frozen = Number(await page.locator('#position').inputValue());
  assert.ok(fresh.every((f) => f.seconds >= 7 && f.seconds <= frozen + 1e-9), `every new frame after the move is from 7 s to the frozen ${frozen} (${JSON.stringify(fresh.map((f) => f.seconds))})`);
  assert.ok(frozen <= 7 + span + 1 / 24 && frozen >= 7 + span - 0.3, `the clip kept the clock's pace: frozen at ${frozen} after ${span.toFixed(3)} s`);
  assert.equal(fresh[0].index, 0, 'numbered from 0');
  assert.ok(fresh.every((f, k) => k === 0 || (f.seconds > fresh[k - 1].seconds && f.index === k)), 'and on from there, the seconds rising');
  assert.equal(await page.evaluate(() => window.__creates), 1, 'the session was made again once');
});

pageTest('played with ketamine, the trails of tracers are drawn: the picture differs from the render of the same frame without tracers', async (page) => {
  await chooseProfile(page, ketamine, 'ketamine.json'); // the first version is not in the page's list (HK-07): a chosen file
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  await play(page);
  await page.waitForTimeout(2500);
  await pause(page);
  const index = Math.round(Number(await page.locator('#position').inputValue()) * FPS);
  const shown = rgbOf(await canvasPixels(page));
  const without = await page.evaluate(async ({ profile, index }) => {
    const image = await window.sensorium.render(await window.sensorium.testFrame(index), profile, 0.5, { 0: { opacity: 0 } }, { seconds: index / 24 });
    let text = '';
    for (let k = 0; k < image.data.length; k += 8192) text += String.fromCharCode(...image.data.subarray(k, k + 8192));
    return { width: image.width, height: image.height, base64: btoa(text) };
  }, { profile: ketamine, index });
  const plain = { width: without.width, height: without.height, rgb: rgbaToRgb(new Uint8Array(Buffer.from(without.base64, 'base64'))) };
  const difference = compare(shown, plain);
  console.log(`# ketamine at 0.5, frame ${index} on show: the trail moves it by up to ${difference.max} levels, ${difference.mean.toFixed(4)} on average`);
  assert.ok(index > 12, `the clip played (${index})`);
  assert.ok(difference.max > MAX_LEVELS, `the trails show (${difference.max} levels)`);
});

pageTest('played across the loop: the first second drawn after the wrap is below the one before it, a new session is made, and its first frame has index 0', async (page) => {
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadTestVideo(page);
  const count = await draws(page);
  await setSlider(page, '#position', 9.5);
  await drawnAfter(page, count);
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__frames = []; window.__creates = 0; });
  await play(page);
  // A slow page skips frames, so no particular frame is asked for: only that the second goes back.
  await page.waitForFunction(() => {
    const fresh = window.__frames.filter((f) => !f.repeat);
    return fresh.some((f, k) => k > 0 && f.seconds < fresh[k - 1].seconds) && fresh.at(-1).index >= 2;
  });
  await pause(page);
  const fresh = (await page.evaluate(() => window.__frames)).filter((f) => !f.repeat);
  const wrap = fresh.findIndex((f, k) => k > 0 && f.seconds < fresh[k - 1].seconds);
  console.log(`# across the loop: ${fresh[wrap - 1].seconds} then ${fresh[wrap].seconds}`);
  assert.ok(fresh[wrap - 1].seconds > 9, `the second before the wrap is near the end (${fresh[wrap - 1].seconds})`);
  assert.ok(fresh[wrap].seconds < 1, `the one after is near the start (${fresh[wrap].seconds})`);
  assert.equal(fresh[wrap].index, 0, 'the new session\'s first frame has index 0');
  assert.ok(fresh.slice(wrap).every((f, k) => f.index === k), 'and the frames after it count up from there');
  assert.ok(fresh.slice(0, wrap).every((f, k) => k === 0 || f.index === fresh[k - 1].index + 1), 'before the wrap one session counted up');
  assert.equal(await page.evaluate(() => window.__creates), 1, 'the wrap made one new session');
});

pageTest('the guard: the made-up flashing effect (4 flashes a second, its box ticked) through the test video shows #guard-note and data-damp falls below 1', async (page) => {
  await registerSquare(page);
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', 1);
  await loadTestVideo(page);
  await traceDraws(page);
  await play(page);
  await soon(page, () => !document.getElementById('guard-note').hidden && Number(document.getElementById('picture').dataset.damp) < 1, null, { within: 5 });
  await pause(page);
  const trace = await traced(page);
  assert.ok(trace.some((r) => r.note && r.damp < 1), 'a draw with the words shown and d below 1');
  assert.ok(trace.every((r) => !r.video), 'the test video itself is not named as flashing');
});

pageTest('the test video with no effect never shows #video-flash-note or #guard-note, over 5 seconds of play', async (page) => {
  await loadTestVideo(page);
  await traceDraws(page);
  await play(page);
  await page.waitForTimeout(5000);
  await page.waitForFunction(() => window.__trace.length >= 10);
  await pause(page);
  const trace = await traced(page);
  assert.ok(trace.length >= 10, `${trace.length} draws were traced`);
  assert.ok(trace.every((r) => !r.video && !r.note && r.damp === 1), 'no draw named the video as flashing or was softened');
  assert.equal(await page.locator('#video-flash-note').isVisible(), false);
});

// ---- loading ----

pageTest('loading: the test video after a picture, a picture after the test video, and the test video twice each leave one clip, the transport shown or hidden as for a video, and the guard started afresh', async (page) => {
  await noteClips(page);
  await registerSquare(page);
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', 1);

  // After the sample picture.
  assert.equal(await page.locator('#transport').isVisible(), false);
  await loadTestVideo(page);
  assert.equal(await liveClips(page), 1, 'one clip');
  assert.equal(await page.locator('#transport').isVisible(), true, 'the transport is shown');
  assert.equal(await page.locator('#save-video-note').isVisible(), true, 'the note about saving a video is shown');
  assert.equal(await page.locator('#time').textContent(), '0:00 / 0:10');

  // Softened, then the test video again: the guard starts afresh.
  await play(page);
  await page.waitForFunction(() => !document.getElementById('guard-note').hidden);
  await page.evaluate(() => document.getElementById('test-video').click());
  await soon(page, () => document.getElementById('guard-note').hidden, null, { within: 3 });
  await page.waitForFunction(() => document.getElementById('picture').dataset.damp === '1' && document.getElementById('play').textContent === 'Play');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#play').textContent(), 'Play', 'the new clip starts paused');
  assert.equal(await page.locator('#position').inputValue(), '0', 'at frame 0');
  assert.equal(await page.evaluate(() => document.getElementById('picture').dataset.damp), '1', 'drawn with d at 1');
  assert.equal(await liveClips(page), 1, 'one clip');

  // Twice in one moment: one clip, the newest.
  const disposed = await page.evaluate(() => window.__disposed);
  await page.evaluate(() => { document.getElementById('test-video').click(); document.getElementById('test-video').click(); });
  await page.waitForFunction((n) => window.__disposed >= n + 2, disposed);
  await page.waitForTimeout(500);
  assert.equal(await liveClips(page), 1, 'one clip after two presses');
  assert.equal(await page.evaluate(() => window.__disposed), disposed + 2, 'the clip before and the first press\'s clip were let go of');

  // A picture after the test video. It plays by itself once it is chosen (WB-66), so it is given an effect that does not flash: with the
  // square the guard softened it a second later, and on a slow machine that was before the look at its note.
  await page.locator('#effect-list').selectOption('colour-enhancement');
  await choosePicture(page, SAMPLE);
  await page.locator('#position').waitFor({ state: 'hidden' });
  assert.equal(await liveClips(page), 0, 'no clip of a scene');
  assert.equal(await page.locator('#position').isVisible(), false, 'the photo has no position to move to (it has a play button, WB-66)');
  assert.equal(await page.locator('#save-video-note').isVisible(), false);
  assert.equal(await page.locator('#test-video-note').isVisible(), false);
  assert.equal(await page.locator('#guard-note').isVisible(), false);

  // The test video after a picture.
  await loadTestVideo(page);
  assert.equal(await liveClips(page), 1);
  assert.equal(await page.locator('#transport').isVisible(), true);
});

pageTest('loading: a picture chosen while the photograph is still being read is the newest choice, and the test video is not shown', async (page) => {
  await noteClips(page);
  await useOwn(page, '#test-video');
  const count = await draws(page);
  await choosePicture(page, SAMPLE);
  await drawnAfter(page, count);
  await page.waitForTimeout(2500); // the photograph has come by now
  assert.equal(await liveClips(page), 0, 'no clip of a scene is played');
  assert.equal(await page.locator('#position').isVisible(), false, 'the photo is on show');
  assert.equal(await page.locator('#test-video-note').isVisible(), false);
  assert.equal(await page.evaluate(() => window.__disposed), 1, 'the test video that came late was let go of');
  await loadTestVideo(page); // and the button still works
  assert.equal(await liveClips(page), 1);
}, { route: (page) => page.route('**/photo.png', async (route) => { await new Promise((resolve) => setTimeout(resolve, 1500)); await route.continue(); }) });

// ---- the words ----

pageTest('the words: #test-video-note shows the title, the author, CC0 1.0 while the test video is loaded, and is hidden otherwise, and About holds the source address too; the photograph is read on the first press, not at the start', async (page, opened) => {
  const photo = () => opened.requests.filter((url) => url.endsWith('/photo.png')).length;
  await page.waitForTimeout(500);
  assert.equal(photo(), 0, 'the page started without reading the photograph');
  const note = page.locator('#test-video-note');
  assert.equal(await note.isVisible(), false, 'hidden with the sample picture');
  await loadTestVideo(page);
  assert.equal(await note.isVisible(), true);
  const text = await note.textContent();
  const about = await page.locator('#sources').textContent();
  for (const words of ['Path through moss into Gullmarsskogen ravine', 'W.carter', 'CC0 1.0']) {
    assert.ok(text.includes(words), `the note says ${words}: ${text}`);
    assert.ok(about.includes(words), `About says ${words}: ${about}`);
  }
  assert.ok(about.includes(ADDRESS), `About holds the address: ${about}`);
  assert.equal(await page.locator('#sources .address a').count(), 0, 'the address is text, not a link');
  assert.equal(photo(), 1, 'the photograph was read once');
  await choosePicture(page, SAMPLE);
  await note.waitFor({ state: 'hidden' });
  assert.equal(await note.isVisible(), false, 'hidden once a picture is chosen');
  await loadTestVideo(page);
  assert.equal(photo(), 1, 'and not read again on a second press');
  // The three choices of "Use your own" open first (WB-36).
  if ((await page.locator('#own-open').getAttribute('aria-expanded')) !== 'true') await page.locator('#own-open').click();
  const button = await page.locator('#test-video').boundingBox();
  assert.ok(button.height >= 40, `the button is ${button.height} pixels high`);
});

pageTest('the words are not shown beside a visitor\'s video: a recorded clip alone, and a recorded clip after the test video, leave #test-video-note hidden', async (page) => {
  const note = page.locator('#test-video-note');
  await loadClip(page, recorded);
  assert.equal(await page.locator('#transport').isVisible(), true, 'the recorded clip is loaded');
  assert.equal(await note.isVisible(), false, 'hidden beside a visitor\'s video alone');
  await loadTestVideo(page);
  assert.equal(await note.isVisible(), true, 'shown with the test video');
  await loadClip(page, recorded);
  assert.equal(await note.isVisible(), false, 'hidden beside a visitor\'s video after the test video');
});

/** The lines of each address of About, from the page: its text, the last character of each line, and how far it reaches. */
const lineEnds = (page) => page.evaluate(() => [...document.querySelectorAll('#sources .address')].map((span) => {
  const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
  const lines = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < node.length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      const top = Math.round(rect.top);
      if (!lines.length || lines[lines.length - 1].top !== top) lines.push({ top, last: '' });
      lines[lines.length - 1].last = node.data[i];
    }
  }
  return { text: span.textContent, ends: lines.map((line) => line.last), count: lines.length, right: span.getBoundingClientRect().right, width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth };
}));

// WB-49: a long address breaks only after a slash, a colon, an underscore or a hyphen, as far as the line allows. Every address of
// About is read, in the browser's font and in DejaVu Sans, a wide one: whether a short address wraps hangs on where it starts (CI,
// 2026-12-22), and only the moss path's is too long for any line of these widths.
for (const width of [430, 320]) {
  pageTest(`WB-49: at ${width} wide every line of each scene's address ends after a slash, a colon, an underscore or a hyphen, or is the address's last, and the credit fits the page`, async (page) => {
    await loadTestVideo(page);
    await page.locator('#about-open').click(); // the address stands in About since WB-58
    const note = await page.locator('#sources').textContent();
    assert.ok(note.includes(ADDRESS), 'the credit still holds the address as it was');
    for (const font of ['', '"DejaVu Sans"']) {
      await page.evaluate((name) => { document.body.style.fontFamily = name; }, font);
      const all = await lineEnds(page);
      assert.equal(all.length, 3, 'one address a scene');
      const moss = all.find(({ text }) => text === ADDRESS);
      assert.ok(moss.count >= 2, `the moss path's address takes ${moss.count} lines at this width${font && ` in ${font}`}`);
      for (const got of all) {
        got.ends.slice(0, -1).forEach((end, n) => assert.match(end, /[\/:_-]/, `line ${n + 1} of ${got.text} ends with "${end}": ${JSON.stringify(got.ends)}`));
        assert.ok(got.right <= got.width + 0.5, `${got.text} reaches ${got.right} in a page ${got.width} wide`);
        assert.ok(got.scroll <= got.width, 'the page does not scroll sideways');
      }
    }
  }, { width, height: 800 });
}

pageTest('WB-49: with the test video loaded no size is offered, and under Save the second sentence of the note is hidden while the first stays', async (page) => {
  await loadTestVideo(page);
  // Pressing "Use your own" opened the three panels (WB-36), the Save panel with them.
  if ((await page.locator('#save-open').getAttribute('aria-expanded')) !== 'true') await page.locator('#save-open').click();
  assert.equal(await page.locator('#save-size').isVisible(), false, 'no size is offered for the 640 by 360 test video');
  assert.equal(await page.locator('#save-choices-note').isVisible(), true);
  assert.equal(await page.locator('#save-choices-note').textContent().then((t) => t.includes('"Smaller file" saves a picture as a JPEG and a video with coarser detail.')), true);
  assert.equal(await page.locator('#save-size-sentence').count(), 1, 'the second sentence has an element of its own');
  assert.equal(await page.locator('#save-size-sentence').isVisible(), false);
  assert.equal((await page.locator('#save-choices-note').innerText()).includes('A smaller size'), false, 'and is not in the words shown');
});
