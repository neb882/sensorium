// Video in the page: a recorded clip plays through the render, the settings act on the next frame, the
// position slider moves it, a file that is neither a picture nor a video is refused, an address made for a
// file is released when another replaces it, and nothing leaves the page. The clips are recorded at test
// time in the test browser (videotools.mjs). A video's frames come through the browser's own colour handling,
// so they are not compared with the Python render pixel for pixel: where a render is compared, the other side
// is the same frame read by a second <video>, and rendered by the page's own API.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { compare, pageRender } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, choosePicture, setSlider, messageOf, pauseDrawn, registerFlasher, soon } from './uitools.mjs';
import { makeClip, chooseClip, loadClip, canvasPixels, pixelAt, frameOf, registerCounter, counterProfile, notePresented, registerFlashCounter, flashProfile } from './videotools.mjs';
import { throttle } from './guardtools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const MESSAGE = /MP4 with H\.264.*WebM/;

let site, browser, folder, clip, other, scene;
before(async () => {
  folder = tempFolder('video');
  site = await serve();
  browser = await launch();
  clip = await makeClip(browser); // 160 by 90, 2 seconds
  other = await makeClip(browser, { width: 96, height: 54, seconds: 1 });
  uv(['sensorium', 'synth', 'scene', path.join(folder, 'scene.png')]);
  scene = path.join(folder, 'scene.png');
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

const playButton = (page) => page.locator('#play');
const position = (page) => page.locator('#position');
const durationOf = async (page) => Number(await position(page).getAttribute('max'));
/**
 * Waits until the video time that the page reports, which is the time of a frame it has drawn, has gone on by `seconds` from now. A chosen clip
 * loops, and what it goes on after the loop counts too: a time to wait for that lies past the clip's end never comes.
 */
async function advance(page, seconds = 0.1) {
  const from = Number(await position(page).inputValue());
  await page.waitForFunction(([start, wanted]) => {
    const at = Number(document.getElementById('position').value);
    const gone = window.__gone?.start === start ? window.__gone : (window.__gone = { start, last: start, sum: 0 });
    gone.sum += at >= gone.last ? at - gone.last : at;
    gone.last = at;
    return gone.sum >= wanted;
  }, [from, seconds]);
  await page.evaluate(() => { window.__gone = null; });
}

/**
 * Presses Play, waits until the counting effect has been handed `count` new frames (not redraws) since the press, and
 * presses it again to pause (HK-25). A play of so many frames, and not of so many seconds of clip, draws as many frames
 * however slowly the page draws them.
 */
async function playFrames(page, count) {
  const before = await page.evaluate(() => window.__frames.filter((f) => !f.repeat).length);
  await playButton(page).click();
  await page.waitForFunction((n) => window.__frames.filter((f) => !f.repeat).length >= n, before + count);
  await playButton(page).click();
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Play');
}

/** Moves the position slider as a drag does, and waits for the frame there to be drawn. */
async function seekTo(page, seconds) {
  const before = await draws(page);
  await setSlider(page, '#position', seconds);
  await drawnAfter(page, before);
  await draws(page); // every draw that is waiting for its frame has been made
}

pageTest('a clip chosen through the page is shown, with play, pause and a position slider, and the clip is not a picture', async (page) => {
  await loadClip(page, clip);
  const shown = await canvasPixels(page);
  assert.deepEqual([shown.width, shown.height], [160, 90], 'the canvas has the clip\'s size');
  assert.equal(await playButton(page).textContent(), 'Play');
  assert.ok((await durationOf(page)) > 1.5, 'the slider runs over the clip\'s length');
  assert.match(await page.locator('#time').textContent(), /^0:00 \/ 0:0[12]$/);
  assert.equal(await page.locator('#save-video-note').isVisible(), true, 'beside Save picture');
  assert.match(await page.locator('#save-video-note').textContent(), /"Save video" draws every frame/);
  assert.equal(await page.locator('#save-video').isVisible(), true, '"Save video" beside "Save picture" (WB-27)');
  assert.equal(await page.locator('#save').isDisabled(), false);
});

pageTest('a video plays through the render: the canvas differs between two moments a second apart while playing, and stays the same while paused', async (page) => {
  await loadClip(page, clip);
  const atStart = await canvasPixels(page);
  await playButton(page).click();
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
  await advance(page, 0.1); // frames are being drawn, one after another
  const first = await canvasPixels(page);
  const t1 = Number(await position(page).inputValue());
  // The clip loops: how far it has gone on is summed, and not read from where it stands.
  await soon(page, (t) => {
    const at = Number(document.getElementById('position').value);
    const run = window.__run ??= { last: t, sum: 0, moves: 0 };
    if (at !== run.last) { run.sum += at > run.last ? at - run.last : at; run.last = at; run.moves += 1; }
    return run.moves > 4 && run.sum > 0.5;
  }, t1, { within: 3 });
  const second = await canvasPixels(page);
  assert.notEqual(second.hash, first.hash, 'the canvas moved on in a second');
  assert.notEqual(first.hash, atStart.hash);
  await playButton(page).click(); // pause
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Play');
  // A pause can still present a frame at the pause's place a little later, and the page draws it, as it should: on a
  // loaded runner that came after a snapshot taken at once (CI, FX-18's branch). So the test asks that the page goes
  // quiet: within 10 seconds of the pause there is a stretch of 600 ms in which nothing is drawn and the canvas stays
  // the same. A page that went on drawing while paused never gets one.
  await draws(page); // every draw that is waiting for its frame has been made
  let quiet = false;
  for (let tries = 0; tries < 15 && !quiet; tries++) {
    const paused = await canvasPixels(page);
    const drawn = await draws(page);
    await page.waitForTimeout(600);
    quiet = (await canvasPixels(page)).hash === paused.hash && (await draws(page)) === drawn;
  }
  assert.ok(quiet, 'paused, the canvas stays the same and nothing is drawn');
});

pageTest('the frame on show is drawn through the effect: with a profile it equals the page\'s own render of that frame', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await draws(page); // every draw that is waiting for its frame has been made
  const shown = await canvasPixels(page);
  const frame = await frameOf(page, clip, 0);
  const wanted = await pageRender(page, { width: frame.width, height: frame.height, rgb: rgbOf(frame) }, example, 1);
  assert.equal(compare({ width: shown.width, height: shown.height, rgb: rgbOfBytes(shown.rgba) }, wanted).max, 0, 'the same pixels as the render of the same frame');
  const plain = rgbOf(frame);
  assert.ok(compare({ width: shown.width, height: shown.height, rgb: rgbOfBytes(shown.rgba) }, { width: frame.width, height: frame.height, rgb: plain }).max > 3, 'and not the frame as it was');
});

function rgbOf(frame) {
  return rgbOfBytes(new Uint8Array(Buffer.from(frame.base64, 'base64')));
}
function rgbOfBytes(rgba) {
  const out = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { out[j] = rgba[i]; out[j + 1] = rgba[i + 1]; out[j + 2] = rgba[i + 2]; }
  return out;
}

pageTest('the settings act on the next frame: raising vividness while paused changes the canvas, to what the effect gives', async (page) => {
  await loadClip(page, clip);
  // The effect is picked by name: the list is in the order of `effects.json`, and colour enhancement is not first.
  await page.locator('#effect-list').selectOption('colour-enhancement');
  await draws(page); // every draw that is waiting for its frame has been made
  const plain = await canvasPixels(page);
  const before = await draws(page);
  await page.locator('#param-0-vividness').fill('0.9');
  await drawnAfter(page, before);
  await draws(page); // every draw that is waiting for its frame has been made
  const raised = await canvasPixels(page);
  assert.notEqual(raised.hash, plain.hash, 'the canvas changed');
  const held = Number(await page.locator('#param-0-vividness').inputValue());
  const frame = await frameOf(page, clip, 0);
  const wanted = await pageRender(page, { width: frame.width, height: frame.height, rgb: rgbOf(frame) }, example, 0.5, { 0: { vividness: held } });
  assert.equal(compare({ width: raised.width, height: raised.height, rgb: rgbOfBytes(raised.rgba) }, wanted).max, 0, 'it is the effect at that value');
});

pageTest('the settings act on the next frame while it plays: a slider moved during play changes the very next frames', async (page) => {
  await loadClip(page, clip);
  await page.locator('#effect-list').selectOption('colour-enhancement');
  await playButton(page).click();
  await advance(page, 0.1);
  const before = await canvasPixels(page);
  await page.locator('#param-0-vividness').fill('1.4');
  await advance(page, 0.1);
  const after = await canvasPixels(page);
  // The ground, at the bottom left, never has the square on it, so a change there is the effect's.
  assert.notEqual(pixelAt(after, 2, 87), pixelAt(before, 2, 87), 'the ground is drawn through the new setting');
  await playButton(page).click();
});

pageTest('the position slider moves the video: the canvas at the start and near the end differ, with the video paused', async (page) => {
  await loadClip(page, clip);
  const duration = await durationOf(page);
  await draws(page); // every draw that is waiting for its frame has been made
  const start = await canvasPixels(page);
  await seekTo(page, duration - 0.15);
  const end = await canvasPixels(page);
  assert.notEqual(end.hash, start.hash, 'near the end is not the start');
  assert.match(await page.locator('#time').textContent(), /^0:0[12] \/ 0:0[12]$/);
  assert.equal(await playButton(page).textContent(), 'Play', 'it stayed paused');
  await seekTo(page, 0);
  assert.equal((await canvasPixels(page)).hash, start.hash, 'back at the start it is the start again');
  const settled = await draws(page);
  await page.waitForTimeout(500);
  assert.equal(await draws(page), settled, 'nothing is drawn while it is paused');
});

pageTest('one Session serves a video while the video, its size and the profile stay the same, and each frame is handed its number and its time', async (page) => {
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await draws(page); // every draw that is waiting for its frame has been made
  await page.evaluate(() => { window.__creates = 0; window.__frames = []; }); // the sample picture's own render made one: count from here
  await loadClip(page, clip);
  // Plays until the effect has been handed five frames, and not for a length of time: a slow machine draws fewer frames
  // in 0.2 seconds of the video (CI's runner drew under five once, 2026-12-04), and the page is right to skip them.
  // The page itself pauses at the fifth, by a watch from before Play: the clip is 2 seconds long, and a new session begins as it goes round.
  await page.evaluate(() => {
    window.__paused = false;
    const look = () => {
      const play = document.getElementById('play');
      if (play.dataset.playing !== 'true' || window.__frames.length < 5) { requestAnimationFrame(look); return; }
      play.click();
      window.__paused = true;
    };
    requestAnimationFrame(look);
  });
  await playButton(page).click();
  await page.waitForFunction(() => window.__paused);
  await draws(page); // every draw that is waiting for its frame has been made
  const frames = await page.evaluate(() => window.__frames);
  assert.ok(frames.length >= 5);
  assert.equal(await page.evaluate(() => window.__creates), 1, 'one instance of the effect for the whole play');
  const indexes = frames.map((f) => f.index);
  assert.equal(indexes[0], 0, `the first frame of the session is number 0: ${indexes}`);
  const fresh = frames.filter((f) => !f.repeat).map((f) => f.index);
  assert.ok(fresh.every((n, i) => Number.isInteger(n) && n === i), `the new frames are numbered 0, 1, 2 and so on: ${fresh}`);
  const seconds = frames.map((f) => f.seconds);
  assert.ok(seconds.every((s, i) => Number.isFinite(s) && (i === 0 || s >= seconds[i - 1])), `the times do not go back: ${seconds}`);
  assert.ok(seconds[seconds.length - 1] > seconds[0] + 0.05, 'and they move on');
  // A slider and the intensity do not make a new one.
  await setSlider(page, '#intensity', 0.9);
  await page.locator('#param-0-amount').fill('0.5');
  await draws(page); // every draw that is waiting for its frame has been made
  assert.equal(await page.evaluate(() => window.__creates), 1, 'moving the settings keeps the session');
  // A jump of the position slider does (WB-04: an effect that keeps earlier frames starts again), numbered from 0.
  await page.evaluate(() => { window.__frames = []; });
  await seekTo(page, 1);
  await page.waitForFunction(() => window.__creates === 2 && window.__frames.length > 0);
  assert.equal(await page.evaluate(() => window.__frames[0].index), 0, 'the first frame after a jump is number 0');
  // A new profile does, and so does a clip of another size, and the numbering starts again at 0 each time.
  await page.evaluate(() => { window.__frames = []; });
  await chooseProfile(page, counterProfile('counter'), 'counter.json');
  await soon(page, () => window.__creates === 3, null, { within: 3 });
  await page.waitForFunction(() => window.__frames.length > 0);
  assert.equal(await page.evaluate(() => window.__frames[0].index), 0, 'the first frame after a new profile is number 0');
  assert.equal(await page.evaluate(() => window.__frames[0].repeat), false);
  await page.evaluate(() => { window.__frames = []; });
  await loadClip(page, other, 'other.webm');
  await page.waitForFunction(() => window.__creates === 4);
  await page.waitForFunction(() => window.__frames.length > 0);
  assert.equal(await page.evaluate(() => window.__frames[0].index), 0, 'the first frame of a new clip is number 0');
});

pageTest('a page that cannot keep up shows the newest frame and skips the rest: no queue builds up', async (page) => {
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await page.evaluate(() => { window.__slow = 200; window.__frames = []; }); // each frame takes 0.2 s, against 1/30 s of a frame
  await playButton(page).click();
  // A chosen video loops (WB-53) and so never stops by itself: it is paused once a few frames have been drawn.
  await page.waitForFunction(() => window.__frames.length >= 4);
  await pauseDrawn(page);
  const played = await page.evaluate(() => window.sensorium.videoElement().currentTime);
  const done = await page.evaluate(() => window.__frames.slice());
  const length = await durationOf(page);
  assert.ok(done.length < (played + length) * 15, `far fewer frames were drawn (${done.length}) than the clip played (about ${Math.round(played * 30)}, or a loop more)`);
  assert.ok(done.length >= 3);
  const gaps = done.slice(1).map((f, i) => f.seconds - done[i].seconds);
  assert.ok(Math.max(...gaps) > 0.1, 'frames were passed over');
  let apart = Math.abs(done[done.length - 1].seconds - played);
  apart = Math.min(apart, length - apart); // across the loop's end, 1.98 and 0.02 are near
  assert.ok(apart < 0.6, `it kept up with the clip's time: the last frame drawn was at ${done[done.length - 1].seconds}, the video paused at ${played}`);
  const settled = await draws(page);
  await page.waitForTimeout(800);
  assert.equal(await draws(page), settled, 'once the clip is paused nothing is still being drawn from a queue');
});

pageTest('Save picture saves the frame on show, as a PNG', async (page) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, clip);
  await seekTo(page, 1);
  const shown = await canvasPixels(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  assert.equal(download.suggestedFilename(), 'sensorium.png');
  const file = path.join(folder, 'frame.png');
  await download.saveAs(file);
  const saved = readPng(file);
  assert.deepEqual([saved.width, saved.height], [shown.width, shown.height]);
  assert.equal(compare({ width: shown.width, height: shown.height, rgb: rgbOfBytes(shown.rgba) }, saved).max, 0, 'the saved picture is the frame on show');
});

/** The page gives up by itself on a file that neither loads nor fails after 20 seconds (WAIT in lib/video.js). A file that the browser
 *  refuses must be told of before that, or the test could not tell a page that hears the browser's error from one that does not. */
const REFUSED_BY = 15000;

pageTest('a file that is not a picture or a video is refused with a message that names what to try, and nothing is thrown', async (page) => {
  const count = await draws(page);
  const kept = await canvasPixels(page);
  const text = Buffer.from('this is not a picture\n');
  await page.locator('#picture-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: text });
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  assert.match(await messageOf(page), MESSAGE);
  assert.match(await messageOf(page), /not a picture or a video/);
  // A file called a video that is not one, a file called a picture that is not one, and one with no type at all.
  await page.locator('#picture-file').setInputFiles({ name: 'broken.webm', mimeType: 'video/webm', buffer: Buffer.from('not a video at all, only words') });
  await page.waitForFunction(() => /could not play/.test(document.getElementById('message').textContent), null, { timeout: REFUSED_BY });
  assert.match(await messageOf(page), MESSAGE);
  await page.locator('#picture-file').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await page.waitForFunction(() => /as a picture/.test(document.getElementById('message').textContent));
  await page.locator('#picture-file').setInputFiles({ name: 'mystery', mimeType: 'application/octet-stream', buffer: Buffer.from('nothing') });
  await page.waitForFunction(() => /not a picture or a video/.test(document.getElementById('message').textContent));
  assert.match(await messageOf(page), MESSAGE);
  assert.equal(await draws(page), count, 'nothing new was drawn');
  assert.equal((await canvasPixels(page)).hash, kept.hash, 'the picture that was there stays');
  assert.equal(await page.locator('#transport').isVisible(), false);
  // The page still works: a clip is taken afterwards, and the message goes.
  await loadClip(page, clip);
  assert.equal(await messageOf(page), '');
});

pageTest('a file that is refused leaves the video that was playing as it was', async (page) => {
  await loadClip(page, clip);
  await playButton(page).click();
  await advance(page, 0.1);
  await page.locator('#picture-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('words') });
  await page.waitForFunction(() => !document.getElementById('message').hidden);
  assert.equal(await playButton(page).textContent(), 'Pause', 'it is still playing');
  await advance(page, 0.1);
  await playButton(page).click();
});

const addressLog = () => {
  window.__made = [];
  window.__released = [];
  const make = URL.createObjectURL.bind(URL);
  const release = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (blob) => { const url = make(blob); window.__made.push({ url, type: blob.type, size: blob.size }); return url; };
  URL.revokeObjectURL = (url) => { window.__released.push(url); return release(url); };
};

pageTest('replacing a file releases the old one\'s address, and so does a file that could not be played', async (page) => {
  const made = () => page.evaluate(() => window.__made.map((m) => m.url));
  const released = () => page.evaluate(() => window.__released.slice());
  await loadClip(page, clip, 'first.webm');
  const [first] = (await made()).filter((url) => url.startsWith('blob:'));
  assert.ok(first);
  assert.equal((await released()).includes(first), false, 'in use, it is not released');
  // Another video replaces it.
  await loadClip(page, other, 'second.webm');
  assert.ok((await released()).includes(first), 'the first clip\'s address was released');
  const second = (await made()).filter((url) => !url.endsWith(first)).pop();
  assert.equal((await released()).includes(second), false, 'the second is in use');
  // A picture replaces that.
  let count = await draws(page);
  await choosePicture(page, scene);
  await drawnAfter(page, count);
  assert.ok((await released()).includes(second), 'the second clip\'s address was released');
  assert.equal(await page.locator('#position').isVisible(), false, 'a picture has no position');
  assert.equal(await page.evaluate(() => window.sensorium.videoElement()), null, 'nor a <video>');
  // A video that cannot be played leaves no address behind.
  const before = (await made()).length;
  await page.locator('#picture-file').setInputFiles({ name: 'broken.webm', mimeType: 'video/webm', buffer: Buffer.from('not a video') });
  await page.waitForFunction(() => /could not play/.test(document.getElementById('message').textContent), null, { timeout: REFUSED_BY });
  const tried = (await made()).slice(before);
  assert.ok(tried.length >= 1);
  for (const url of tried) assert.ok((await released()).includes(url), 'the refused file\'s address was released');
  // The balance: every address made, but the one in use (none now), has been released.
  const gone = new Set(await released());
  assert.deepEqual((await made()).filter((url) => !gone.has(url)), [], 'no address is left');
}, { init: addressLog });

pageTest('the playing video stops when another file replaces it', async (page) => {
  await loadClip(page, clip);
  await playButton(page).click();
  await advance(page, 0.1);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // so that the photo waits at second 0 (WB-66)
  const count = await draws(page);
  await choosePicture(page, scene);
  await drawnAfter(page, count);
  await page.waitForTimeout(400);
  const settled = await draws(page);
  await page.waitForTimeout(600);
  assert.equal(await draws(page), settled, 'the old clip draws nothing more');
});

const drop = (page, name, type, buffer) => page.evaluate(async ({ name, type, base64 }) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], name, { type }));
    document.body.dispatchEvent(new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
  }, { name, type, base64: buffer.toString('base64') });

pageTest('a file dropped on the page is taken the same way: a video, then a picture', async (page) => {
  await drop(page, 'dropped.webm', 'video/webm', clip);
  await page.locator('#transport').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.getElementById('picture').width === 160);
  await drop(page, 'dropped.png', 'image/png', fs.readFileSync(scene));
  await page.locator('#position').waitFor({ state: 'hidden' }); // a photo has a play button and no position (WB-66)
  await page.waitForFunction(() => document.getElementById('picture').width !== 160);
  await drop(page, 'dropped.txt', 'text/plain', Buffer.from('words'));
  await page.waitForFunction(() => /not a picture or a video/.test(document.getElementById('message').textContent));
});

pageTest('no request leaves the page with a video loaded, played, drawn through a profile and saved', async (page, opened) => {
  await chooseProfile(page, example, 'example.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, clip);
  await playButton(page).click();
  await advance(page, 0.1);
  await playButton(page).click();
  await seekTo(page, 1);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save').click()]);
  await download.path();
  assert.ok(opened.requests.length > 5, 'requests were recorded');
  assert.ok(opened.requests.some((url) => url.startsWith('blob:')), 'the video was read from an address on the device');
  for (const url of opened.requests) {
    if (url.startsWith('blob:') || url.startsWith('data:')) continue; // not requests: they name bytes already on the device
    assert.ok(url.startsWith(site.url), `a request for ${url}, which is not under ${site.url}`);
  }
  assert.ok(site.requests.every((r) => r.startsWith('/')), 'the server saw only paths under its root');
});

pageTest('the flash box holds a video back too: nothing is drawn from a clip until the box is ticked', async (page) => {
  await registerFlasher(page);
  await loadClip(page, clip);
  const flashing = { format: 1, name: 'flasher', class: 'test', about: 'A made-up profile for a test.', effects: [{ effect: 'test-flash', standing: 'guessed', source: 'For a test.', params: { depth: [[0, 0], [1, 0.6]] } }] };
  await chooseProfile(page, flashing, 'flasher.json');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  await playButton(page).click();
  await page.waitForTimeout(500);
  assert.match(await messageOf(page), /can flash/);
  assert.equal(await page.locator('#save').isDisabled(), true, 'there is no frame to save');
  await page.locator('#flash-ok').check();
  await soon(page, () => document.getElementById('message').hidden, null, { within: 3 });
  assert.equal(await page.locator('#save').isDisabled(), false);
  await playButton(page).click();
});

// ---- round 2 ----

const framesOf = (page) => page.evaluate(() => window.__frames.slice());

/** The invariants of what an effect is handed, whatever the video did: see docs/page/video.md, "Video". */
function assertHanded(frames, what) {
  assert.ok(frames.length > 0, `${what}: frames were drawn`);
  let last = null; // the last frame that was new
  for (const [i, f] of frames.entries()) {
    assert.ok(Number.isFinite(f.seconds) && Number.isInteger(f.index) && typeof f.repeat === 'boolean', `${what}: frame ${i} is handed an index, a time and a repeat flag: ${JSON.stringify(f)}`);
    if (f.repeat) {
      assert.ok(last, `${what}: a repeat has a frame to repeat`);
      assert.equal(f.index, last.index, `${what}: a redraw has the index of the frame it redraws`);
      assert.equal(f.seconds, last.seconds, `${what}: and its time`);
    } else {
      assert.equal(f.index, last ? last.index + 1 : 0, `${what}: a new frame is the next number`);
      if (last) assert.ok(f.seconds > last.seconds, `${what}: a new frame is later than the one before (${last.seconds} then ${f.seconds})`);
      assert.equal(f.seconds, f.presented ?? 0, `${what}: the time handed is the frame's own presented time (the first frame, shown before the browser has presented one, is at 0)`);
      last = f;
    }
  }
  const times = frames.map((f) => f.seconds);
  assert.ok(times.every((t, i) => i === 0 || t >= times[i - 1]), `${what}: the times never go back: ${times}`);
}

pageTest('times never go back across play, pause, a slider moved while paused and play again, and a redraw is told apart from a new frame', async (page) => {
  // Each play lasts until PLAY_FRAMES new frames have been drawn, on a clip of 10 seconds of its own (HK-25). Until HK-25 each
  // play lasted until `advance(page, 0.3)` saw 0.3 s more of the 2 second clip, and a busy runner failed it both ways. The page
  // drew too many seconds of clip in the time `advance` waited: the deploy of bdec320 paused at 1.57 and 1.34 s, the second
  // play passed 2 s, and the clip began again at frame 0, which is right for a clip that loops (docs/page/video.md, "Video") and not
  // what this test is about. And it drew too few frames in 0.6 s of clip: the deploy of 3d92442 had fewer than the 8 new frames
  // the end of this test asks for.
  const long = await makeClip(browser, { seconds: 10 });
  const PLAY_FRAMES = 5;
  await throttle(page);
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await draws(page); // every draw that is waiting for its frame has been made
  await page.evaluate(() => { window.__frames = []; });
  await loadClip(page, long);
  const length = await durationOf(page);
  await playFrames(page, PLAY_FRAMES); // play, then pause
  await draws(page); // every draw that is waiting for its frame has been made
  assertHanded(await framesOf(page), 'after the first play and a pause');
  // A slider moved while paused redraws the frame on show: the same index and time, flagged as a repeat.
  const before = await framesOf(page);
  const shown = before.filter((f) => !f.repeat).pop();
  await page.locator('#param-0-amount').fill('0.5');
  await page.waitForFunction((n) => window.__frames.length > n, before.length);
  await draws(page); // every draw that is waiting for its frame has been made
  const moved = (await framesOf(page)).slice(before.length);
  assert.ok(moved.length >= 1);
  assert.ok(moved.every((f) => f.repeat && f.index === shown.index && f.seconds === shown.seconds), `the redraw is the same frame: ${JSON.stringify(moved)} against ${JSON.stringify(shown)}`);
  await page.locator('#param-0-amount').fill('0.2');
  await draws(page); // every draw that is waiting for its frame has been made
  assertHanded(await framesOf(page), 'after sliders moved while paused');
  // Play again, from where it stopped.
  await playFrames(page, PLAY_FRAMES);
  await draws(page); // every draw that is waiting for its frame has been made
  const all = await framesOf(page);
  const reached = Math.max(...all.map((f) => f.seconds));
  console.log(`the plays reached ${reached} s of ${length}, with ${all.filter((f) => !f.repeat).length} new frames drawn`);
  assert.ok(reached < length - 1, `the plays stayed short of the clip's end, where it would begin again (${reached} s of ${length})`);
  assertHanded(all, 'after playing again');
  assert.ok(all.filter((f) => !f.repeat).length >= 8, 'a good number of new frames were drawn');
  assert.ok(all.some((f) => f.repeat), 'redraws were seen');
}, { init: notePresented });

pageTest('a seek while paused draws exactly one frame, with the time of the frame it lands on', async (page) => {
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await draws(page); // every draw that is waiting for its frame has been made
  await loadClip(page, clip);
  await draws(page); // every draw that is waiting for its frame has been made
  for (const t of [0.5, 1.0, 1.5, 0.25]) {
    const count = await draws(page);
    const length = (await framesOf(page)).length;
    await setSlider(page, '#position', t);
    await drawnAfter(page, count);
    await page.waitForTimeout(600);
    assert.equal(await draws(page), count + 1, `one draw for the seek to ${t}`);
    const made = (await framesOf(page)).slice(length);
    assert.equal(made.length, 1, 'and the effect was run once');
    assert.equal(made[0].repeat, false);
    assert.equal(made[0].seconds, made[0].presented, 'with the frame\'s own time');
    assert.ok(Math.abs(made[0].seconds - t) < 0.15, `near where the slider went (${made[0].seconds} for ${t})`);
  }
}, { init: notePresented });

pageTest('a video loaded while a profile that can flash is already chosen draws no frame until the box is ticked', async (page) => {
  await registerFlashCounter(page);
  await chooseProfile(page, flashProfile(), 'flashcount.json');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  const width = await page.evaluate(() => document.getElementById('picture').width);
  await chooseClip(page, clip);
  await page.locator('#transport').waitFor({ state: 'visible' });
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__applied), 0, 'the effect that can flash was not run for any frame of the clip');
  assert.equal(await page.evaluate(() => document.getElementById('picture').width), width, 'the canvas is still what it was: no frame of the clip was drawn');
  assert.match(await messageOf(page), /can flash/);
  await playButton(page).click();
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__applied), 0, 'nor while it plays');
  await page.locator('#flash-ok').check();
  await page.waitForFunction(() => window.__applied > 0);
  assert.equal(await page.evaluate(() => document.getElementById('picture').width), 160, 'ticked, the clip is drawn');
  await playButton(page).click();
});

pageTest('a clip dropped on the page while a profile that can flash is chosen draws no frame until the box is ticked', async (page) => {
  await registerFlashCounter(page);
  await chooseProfile(page, flashProfile(), 'flashcount.json');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await drop(page, 'dropped.webm', 'video/webm', clip);
  await page.locator('#transport').waitFor({ state: 'visible' });
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__applied), 0, 'nothing of the dropped clip went through the effect');
  assert.notEqual(await page.evaluate(() => document.getElementById('picture').width), 160);
  await page.locator('#flash-ok').check();
  await page.waitForFunction(() => window.__applied > 0);
});

pageTest('a seek while paused does not draw a frame through a profile that can flash once the box is unticked', async (page) => {
  await registerFlashCounter(page);
  await chooseProfile(page, flashProfile(), 'flashcount.json');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await loadClip(page, clip);
  await page.waitForTimeout(300);
  await page.locator('#flash-ok').uncheck();
  await page.waitForFunction(() => /can flash/.test(document.getElementById('message').textContent));
  const applied = await page.evaluate(() => window.__applied);
  await setSlider(page, '#position', 1.2);
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => window.__applied), applied, 'the seek drew nothing through the effect');
  assert.equal(await page.locator('#save').isDisabled(), true, 'and there is no frame to save');
});

pageTest('an error while a frame is read is a message on the page, and the next frames are still drawn', async (page) => {
  await loadClip(page, clip);
  await playButton(page).click();
  await advance(page, 0.1);
  // The next frame that is drawn takes the message away, so it is noted inside the page as it is written: a look from outside came after it (run 52190686462).
  await page.evaluate(() => {
    const message = document.getElementById('message');
    window.__said = [];
    new MutationObserver(() => { if (!message.hidden) window.__said.push(message.textContent); }).observe(message, { attributes: true, childList: true, characterData: true, subtree: true });
    window.__failOnce = true;
  });
  await soon(page, () => window.__said.some((text) => /made up for a test/.test(text)), null, { within: 3 });
  assert.equal(await page.evaluate(() => window.__failOnce), false, 'the frame that failed was the one that was made to');
  await advance(page, 0.2); // frames keep coming
  await soon(page, () => document.getElementById('message').hidden, null, { within: 3 });
  await playButton(page).click();
}, {
  init: () => {
    const original = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (...args) {
      if (window.__failOnce) { window.__failOnce = false; throw new Error('a frame could not be read, made up for a test'); }
      return original.apply(this, args);
    };
  },
});

pageTest('the listeners on a video are removed when it is replaced', async (page) => {
  await loadClip(page, clip);
  const live = () => page.evaluate(() => window.__added.filter((r) => !r.removed && !(r.signal && r.signal.aborted)).map((r) => r.type));
  const types = await live();
  for (const type of ['play', 'pause', 'ended', 'seeked']) assert.ok(types.includes(type), `a ${type} listener is on the clip in use`);
  const count = await draws(page);
  await choosePicture(page, scene);
  await drawnAfter(page, count);
  assert.deepEqual(await live(), [], 'no listener is left on the video that was replaced');
  await loadClip(page, other, 'other.webm');
  assert.ok((await live()).length >= 4);
  await loadClip(page, clip);
  assert.ok((await live()).length >= 4 && (await live()).length < 8, 'one clip\'s listeners at a time');
}, {
  init: () => {
    window.__added = [];
    const add = HTMLMediaElement.prototype.addEventListener;
    const remove = HTMLMediaElement.prototype.removeEventListener;
    HTMLMediaElement.prototype.addEventListener = function (type, fn, options) {
      window.__added.push({ el: this, type, fn, signal: options && typeof options === 'object' ? options.signal : undefined, removed: false });
      return add.call(this, type, fn, options);
    };
    HTMLMediaElement.prototype.removeEventListener = function (type, fn, options) {
      for (const r of window.__added) if (r.el === this && r.type === type && r.fn === fn) r.removed = true;
      return remove.call(this, type, fn, options);
    };
  },
});

// ---- a frame that is not ready to be drawn yet ----
// Just after a video says it has moved, drawing it can still give transparent pixels (measured: about 2 to 7 in 100
// fresh videos on a busy machine, at the time the video was already at). The hook makes the next few draws of a
// video do exactly that.
const notReady = () => {
  const original = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (source, ...rest) {
    if (source instanceof HTMLVideoElement && window.__notReady > 0) { window.__notReady -= 1; return undefined; }
    return original.call(this, source, ...rest);
  };
};

pageTest('the test\'s own reading of a frame waits for the frame: it never returns a blank one', async (page) => {
  await page.evaluate(() => { window.__notReady = 5; });
  const frame = await frameOf(page, clip, 0);
  const rgba = new Uint8Array(Buffer.from(frame.base64, 'base64'));
  assert.equal(rgba[3], 255, 'the frame is opaque, so it was drawn');
  assert.ok(rgba.some((v, i) => i % 4 !== 3 && v !== 0), 'and not black');
  assert.equal(await page.evaluate(() => window.__notReady), 0, 'the draws that were not ready were made, and waited out');
}, { init: notReady });

pageTest('the first frame of a clip is never shown blank, however long the browser takes to be ready to draw it', async (page) => {
  await page.evaluate(() => { window.__notReady = 5; });
  await loadClip(page, clip);
  await draws(page);
  const shown = await canvasPixels(page);
  assert.notEqual(pixelAt(shown, 2, 2), '0,0,0', 'the first frame is the clip\'s sky, not black');
  assert.notEqual(pixelAt(shown, 80, 70), '0,0,0');
  assert.equal(await page.evaluate(() => window.__notReady), 0);
}, { init: notReady });
