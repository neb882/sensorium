// Tracers in the page's video: ketamine can be chosen and draws, trails are drawn while a clip plays, a redraw takes
// nothing in, and a jump of the position (the slider, or playing on from the end) starts the memory again with no
// frame from before the jump taken into the new one. The clips are recorded at test time in the test browser
// (videotools.mjs). A video's frames come through the browser's own colour handling, so a canvas is compared with
// the very frame the page drew it from (`drawnFrame`), and not with the Python render.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { compare } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, setSlider, messageOf, soon } from './uitools.mjs';
import { makeClip, loadClip, canvasPixels, drawnFrame, notePresented, registerCounter, counterProfile } from './videotools.mjs';
import { encodeClip } from './savetools.mjs';
import { profileOf } from './effecttools.mjs';
import { fromBefore } from '../lib/video.js';

let site, browser, clip;
before(async () => {
  site = await serve();
  browser = await launch();
  clip = await makeClip(browser); // 160 by 90, 2 seconds
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A test with its own page, closed afterwards, that must end with no console errors and no request outside the site. */
function pageTest(name, body, options = { init: notePresented }) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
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

const playButton = (page) => page.locator('#play');
const position = (page) => page.locator('#position');
const TRAILS = profileOf('tracers', { opacity: [[0, 0], [1, 1]], persistence: [[0, 5]] }, 'trails-for-a-test');

const rgbOf = (pixels) => {
  const out = new Uint8Array((pixels.rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < pixels.rgba.length; i += 4, j += 3) { out[j] = pixels.rgba[i]; out[j + 1] = pixels.rgba[i + 1]; out[j + 2] = pixels.rgba[i + 2]; }
  return { width: pixels.width, height: pixels.height, rgb: out };
};

/**
 * The canvas against the clip's own frame on show: the largest difference in levels from the very frame the page drew
 * its canvas from (`drawnFrame`). Before WB-23 the frame was read again by seeking a second <video> to `seconds`, which
 * on CI's loaded runners now and then gave another frame. `seconds` is kept for the messages that name it.
 */
async function againstFrame(page, seconds) { // eslint-disable-line no-unused-vars -- named in the callers' messages
  const shown = await canvasPixels(page);
  return compare(rgbOf(shown), await drawnFrame(page)).max;
}

/** Starts the video and waits until it has shown `seconds` more, then pauses it and waits for every draw to be made. */
async function playFor(page, seconds) {
  const start = Number(await position(page).inputValue());
  await playButton(page).click();
  // Paused in the very look that finds it there: a chosen video loops (WB-53), and a press from here came after its end on a sixth of a core.
  // And once three frames in a row have been seen since the start, or since the clip went round: one alone leaves no trail.
  await page.evaluate(() => { window.__run = { last: -1, frames: 0 }; });
  await page.waitForFunction((t) => {
    const at = Number(document.getElementById('position').value);
    const run = window.__run;
    if (at < run.last) run.frames = 0;
    if (at !== run.last) run.frames += 1;
    run.last = at;
    if (at < t || run.frames < 3) return false;
    if (document.getElementById('play').textContent === 'Pause') document.getElementById('play').click();
    return true;
  }, start + seconds);
  await page.waitForFunction(() => document.getElementById('play').textContent === 'Play');
  await draws(page);
}

/** Moves the position slider as a drag does, and waits for the frame there to be drawn. Returns the time it landed on. */
async function jumpTo(page, seconds) {
  const before = await draws(page);
  await setSlider(page, '#position', seconds);
  await drawnAfter(page, before);
  await draws(page); // every draw that is waiting for its frame has been made
  return Number(await position(page).inputValue());
}

pageTest('ketamine can be chosen from a file (it is not in the list since HK-07), and a clip plays through it', async (page) => {
  const option = page.locator('#profile-list option[value="ketamine"]');
  assert.equal(await option.count(), 0, 'the first version is not listed');
  await loadClip(page, clip);
  const before = await draws(page);
  await chooseProfile(page, fs.readFileSync(path.join(ROOT, 'tests/profiles/ketamine.json'), 'utf8'), 'ketamine.json');
  await drawnAfter(page, before);
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  assert.equal(await messageOf(page), '', 'no refusal');
  await playFor(page, 0.4);
  const shown = await canvasPixels(page);
  assert.deepEqual([shown.width, shown.height], [160, 90]);
  assert.ok(await againstFrame(page, Number(await position(page).inputValue())) > 2, 'the canvas is not the clip\'s frame as it was');
});

pageTest('trails are drawn while a clip plays, and a jump of the position slider, paused, gives the frame as it is', async (page) => {
  await chooseProfile(page, TRAILS, 'trails-for-a-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await draws(page);
  assert.ok((await againstFrame(page, 0)) <= 2, 'the first frame of the clip comes back unchanged');
  await playFor(page, 1);
  const played = Number(await position(page).inputValue());
  assert.ok(await againstFrame(page, played) > 2, `after playing for a second the canvas differs from the same frame drawn with no profile (time ${played})`);
  // A jump forward, paused: the first frame drawn after it comes out of tracers unchanged.
  const forward = await jumpTo(page, 1.3);
  assert.ok((await againstFrame(page, forward)) <= 2, `after a jump forward to ${forward} the canvas is the frame, with no trail`);
  // Trails build from there.
  await playFor(page, 0.2);
  const further = Number(await position(page).inputValue());
  assert.ok((await againstFrame(page, further)) > 2, `and trails build again from the jump (time ${further})`);
  // A jump back, paused.
  const back = await jumpTo(page, 0.4);
  assert.ok((await againstFrame(page, back)) <= 2, `after a jump back to ${back} the canvas is the frame, with no trail`);
});

pageTest('paused part-way with a trail on show: moving persistence away and back ten times leaves the canvas as it was (a redraw takes nothing in)', async (page) => {
  await chooseProfile(page, TRAILS, 'trails-for-a-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await playFor(page, 0.8);
  const time = Number(await position(page).inputValue());
  assert.ok((await againstFrame(page, time)) > 2, 'a trail is on show');
  const before = await canvasPixels(page);
  for (let i = 0; i < 10; i++) {
    for (const value of [0.1, 5]) {
      const count = await draws(page);
      await setSlider(page, '#param-0-persistence', value);
      await drawnAfter(page, count);
    }
  }
  await draws(page);
  const after = await canvasPixels(page);
  assert.ok(compare(rgbOf(after), rgbOf(before)).max <= 2, 'the canvas is as it was');
  // A stronger or weaker opacity is drawn over the same frame: a redraw does take the new setting.
  const count = await draws(page);
  await setSlider(page, '#param-0-opacity', 0.3);
  await drawnAfter(page, count);
  await draws(page);
  assert.ok(compare(rgbOf(await canvasPixels(page)), rgbOf(before)).max > 2, 'opacity changes the picture');
});

pageTest('paused with a trail on show: opacity to 0 and back leaves the canvas as it was (a redraw at opacity 0 takes nothing in either)', async (page) => {
  await chooseProfile(page, TRAILS, 'trails-for-a-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await playFor(page, 0.8);
  const time = Number(await position(page).inputValue());
  assert.ok((await againstFrame(page, time)) > 2, 'a trail is on show');
  const before = await canvasPixels(page);
  for (let i = 0; i < 3; i++) {
    for (const value of [0, 1]) {
      const count = await draws(page);
      await setSlider(page, '#param-0-opacity', value);
      await drawnAfter(page, count);
      await draws(page);
      if (value === 0) assert.ok(compare(rgbOf(await canvasPixels(page)), rgbOf(before)).max > 2, 'at opacity 0 the trail is not drawn');
    }
  }
  assert.ok(compare(rgbOf(await canvasPixels(page)), rgbOf(before)).max <= 2, 'back at opacity 1 the canvas is as it was before: the trail was not wiped');
});

// ---- the memory is given back ----

/** An init script that counts the page's live textures in `window.__live`: each `createTexture` adds one, each `deleteTexture` takes one off. */
function countTextures() {
  const proto = WebGL2RenderingContext.prototype;
  const create = proto.createTexture;
  const remove = proto.deleteTexture;
  window.__live = 0;
  proto.createTexture = function () { window.__live += 1; return create.call(this); };
  proto.deleteTexture = function (texture) { if (texture) window.__live -= 1; return remove.call(this, texture); };
}

pageTest('eight paused jumps do not make the number of live textures climb: a session gives its textures back', async (page) => {
  await chooseProfile(page, TRAILS, 'trails-for-a-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await draws(page);
  const counts = [];
  for (let i = 0; i < 10; i++) {
    await jumpTo(page, i % 2 === 0 ? 1.4 : 0.3 + i * 0.05);
    counts.push(await page.evaluate(() => window.__live));
  }
  // The first two jumps fill the pool; after that a jump gives up one session and makes another, so the count stays.
  assert.ok(counts.slice(2).every((n) => n <= counts[1]), `the number of live textures after each jump: ${counts}`);
}, { init: countTextures });

// ---- a jump to where the video already is ----

pageTest('a jump to the time the video is already on, paused, ends: a slider moved afterwards is drawn', async (page) => {
  await chooseProfile(page, TRAILS, 'trails-for-a-test.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await draws(page);
  // The move lands on the frame on show, so the browser may present no new frame: the page draws it itself, 300 ms
  // after `seeked`. A few tries, since a frame is sometimes presented anyway.
  for (let i = 0; i < 4; i++) {
    const time = Number(await position(page).inputValue());
    await setSlider(page, '#position', time);
    const count = await draws(page);
    await setSlider(page, '#intensity', 0.5 + i * 0.1);
    await soon(page, (n) => Number(document.getElementById('picture').dataset.draws || 0) > n, count, { within: 3 });
  }
});

// ---- the page does not take a frame from before a jump into the memory after it ----

/**
 * An init script that makes the video start moving 250 ms after the page asks it to (the setting of `currentTime` is
 * late). A draw that was already asked for then comes round while the video still shows the frame from before the
 * jump: the case the page holds back. Without it the seek is quicker than an animation frame and the case never arises.
 */
function slowSeeked() {
  const original = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    configurable: true,
    get() { return original.get.call(this); },
    set(value) { setTimeout(() => original.set.call(this, value), 250); },
  });
}

async function countedPage(page) {
  await registerCounter(page);
  await chooseProfile(page, counterProfile(), 'counter.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
  await loadClip(page, clip);
  await draws(page);
  await page.evaluate(() => { window.__creates = 0; window.__frames = []; });
}

pageTest('a jump gives up the session, and a draw that was already asked for does not take the frame from before the jump into the new one', async (page) => {
  await countedPage(page);
  // A slider moved and the position moved in the same moment: the draw the slider asked for is scheduled when the
  // jump starts, and the video still shows the frame from before it.
  await page.evaluate(() => {
    const amount = document.getElementById('param-0-amount');
    amount.value = '0.5';
    amount.dispatchEvent(new Event('input', { bubbles: true }));
    const position = document.getElementById('position');
    position.value = '1.5';
    position.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await soon(page, () => window.__frames.length > 0, null, { within: 3 });
  await page.waitForTimeout(600);
  const frames = await page.evaluate(() => window.__frames);
  assert.equal(await page.evaluate(() => window.__creates), 1, 'the jump made one new session');
  assert.equal(frames[0].index, 0, 'it starts at 0');
  assert.equal(frames[0].repeat, false);
  assert.ok(Math.abs(frames[0].seconds - 1.5) < 0.2, `and its first frame is the frame at the jump's place, not the one from before it (${frames[0].seconds})`);
  // A second draw of the same frame may follow (the move's end asks for one), and it is a redraw. No other frame was taken in.
  assert.ok(frames.every((f, i) => i === 0 || (f.repeat && f.index === 0 && f.seconds === frames[0].seconds)), `no other frame was taken in (${JSON.stringify(frames)})`);
}, { init: slowSeeked });

pageTest('a jump in the moment of a pause, with the pause\'s own redraw waiting, does not take the old frame in either', async (page) => {
  await countedPage(page);
  await playButton(page).click();
  await page.waitForFunction(() => Number(document.getElementById('position').value) > 0.4);
  // Pausing asks for a redraw of the frame on show, which comes in an animation frame; the position is moved in the
  // same moment. The record of frames is cleared in that same step: the video is playing, and a frame drawn between a
  // clearing and the jump would be a frame from before the jump in the record (it failed so once in CI, index 7).
  await page.evaluate(() => {
    window.__creates = 0;
    window.__frames = [];
    document.getElementById('play').click();
    const position = document.getElementById('position');
    position.value = '1.6';
    position.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await soon(page, () => window.__frames.length > 0, null, { within: 3 });
  await page.waitForTimeout(600);
  const frames = await page.evaluate(() => window.__frames);
  assert.equal(frames[0].index, 0);
  assert.ok(Math.abs(frames[0].seconds - 1.6) < 0.2, `the first frame after the jump is at the jump's place, not the one from before it (${frames[0].seconds})`);
}, { init: slowSeeked });

/**
 * An init script for a jump whose frames are told of late, as a loaded machine does. `window.__jump(target, order)` pauses the video and moves it to
 * `target` once a frame past 0.4 is on show and before the page is told of it. What the browser then says is kept back until all of it is there (that
 * old frame, the end of the move, the new frame), and the page hears it in `order`, a step each: no clock decides which comes first. A `draw` in it is
 * an animation frame, in which the page makes the draws it has asked for.
 */
function lateFrames() {
  const later = window.setTimeout;
  window.setTimeout = (callback, ms, ...rest) => later(callback, ms === 300 ? 10000 : ms, ...rest); // the page's own wait for a frame, which a slow step here would outlast
  const ask = HTMLVideoElement.prototype.requestVideoFrameCallback;
  const waiting = new WeakMap(); // each video's callback of the page, until a frame is told to it
  let jump = null;
  window.__told = [];
  window.__jump = (target, order) => new Promise((done) => { jump = { target, order, done, kept: null }; });
  const tell = (video, now, meta) => {
    const callback = waiting.get(video);
    waiting.delete(video);
    window.__told.push(meta.mediaTime);
    callback?.(now, meta);
  };
  const begin = (video, now, meta) => {
    jump.kept = { old: () => tell(video, now, meta) };
    window.__told = [];
    window.__frames = [];
    if (jump.target === 'near') { // a step of a drag, while the video plays
      jump.near = true;
      jump.target = meta.mediaTime + 0.09;
    } else document.getElementById('play').click();
    const position = document.getElementById('position');
    position.value = String(jump.target);
    position.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const goOn = async () => {
    const { kept, order, done, target } = jump;
    if (!kept.seeked || !kept.new) return;
    jump = null;
    for (const what of order) {
      if (what === 'draw') await new Promise(requestAnimationFrame);
      else kept[what]();
      await new Promise((later) => { setTimeout(later, 0); });
    }
    done(target);
  };
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
    const known = waiting.has(this) || this.__told;
    waiting.set(this, callback);
    if (known) return 0;
    this.__told = true;
    this.addEventListener('seeked', (event) => {
      if (!jump?.kept || jump.kept.seeked) return;
      event.stopImmediatePropagation();
      jump.kept.seeked = () => this.dispatchEvent(new Event('seeked'));
      goOn();
    }, { capture: true });
    const step = (now, meta) => {
      ask.call(this, step);
      if (jump?.kept) {
        const isNew = jump.near ? jump.kept.seeked && meta.mediaTime > jump.target - 0.04 : Math.abs(meta.mediaTime - jump.target) < 0.2;
        if (isNew) { jump.kept.new = () => tell(this, now, meta); goOn(); }
      } else if (jump && !this.paused && meta.mediaTime > 0.4 && meta.mediaTime < 1.5) begin(this, now, meta);
      else tell(this, now, meta);
    };
    return ask.call(this, step);
  };
}

for (const order of [['old', 'seeked', 'draw', 'new'], ['seeked', 'old', 'new']]) {
  pageTest(`a frame from before a jump that the browser tells of after it is not taken for the frame the jump brought (${order.join(', ')})`, async (page) => {
    await countedPage(page);
    for (const target of [1.8, 0]) {
      const jumped = page.evaluate(([t, o]) => window.__jump(t, o), [target, order]);
      await playButton(page).click();
      await jumped;
      await soon(page, () => window.__frames.length > 0, null, { within: 3 });
      const { frames, told } = await page.evaluate(() => ({ frames: window.__frames, told: window.__told }));
      assert.ok(told.length > 1 && Math.abs(told[0] - target) > 0.2 && Math.abs(told[1] - target) < 0.2, `the page was told of a frame from before the jump, and then of its own (${told})`); // or the case has not been met
      assert.equal(frames[0].index, 0);
      assert.ok(Math.abs(frames[0].seconds - target) < 0.2, `the first frame after the jump to ${target} is at its place, not the one from before it (${frames[0].seconds}; told of ${told})`);
    }
  }, { init: lateFrames });
}

pageTest('a step of a drag while the video plays, the last step\'s frame told of before the step has ended: the next draw is not that picture\'s time', async (page) => {
  await countedPage(page);
  const jumped = page.evaluate(() => window.__jump('near', ['old', 'seeked', 'draw', 'new']));
  await playButton(page).click();
  const target = await jumped;
  await soon(page, () => window.__frames.length > 0, null, { within: 3 });
  const [first] = await page.evaluate(() => window.__frames);
  const told = await page.evaluate(() => window.__told);
  assert.ok(told[0] < target - 0.08, `the frame before the step was told of first (${told})`); // or the case has not been met
  assert.ok(first.seconds > target - 0.05, `the first frame after the step to ${target} has its time, not the last step's (${first.seconds}; told of ${told})`);
}, { init: lateFrames });

test('which frames are taken for one from before a jump (fromBefore)', () => {
  for (const [at, from, target, before, why] of [
    [0.44, 0.4, 1.8, true, 'on from the old place'],
    [1.75, 0.4, 1.8, false, 'at the new place'],
    [1.53, 1.5, 0, true, 'back: on from the old place'],
    [0, 1.5, 0, false, 'back: at the new place'],
    [1.02, 1, 1.1, false, 'a slow drag: within a tenth of a second of the new place, though nearer to the old one'],
    [1.02, 1, 1.2, true, 'further than that'],
    [0.03, 2, 12, false, 'moved to the end of a video that loops: it goes on from its start'],
    [2.4, 2.4, 6, false, 'a drag over a frame that stands for seconds, and has been told of already'],
  ]) assert.equal(fromBefore(at, { from, target }), before, why);
});

/** Loads a clip of ten frames a second up to 2.4 seconds, with the next frame at 10, as in a recording of a screen on which nothing moves. */
async function loadGapClip(page) {
  const times = [...Array.from({ length: 25 }, (_, i) => i / 10), 10, 10.1];
  const rgb = times.map((_, i) => new Uint8Array(160 * 90 * 3).fill(60 + 5 * i));
  await loadClip(page, await encodeClip(page, { count: times.length, width: 160, height: 90, rgb }, { fps: 10, times, length: 10.2 }), 'still.webm');
}

pageTest('a jump while the video plays, into a frame that stands for seconds: it is drawn soon after the move, and not when the next frame comes', async (page) => {
  await countedPage(page);
  await loadGapClip(page);
  await playButton(page).click();
  const drawnAt = await page.evaluate(async () => {
    const position = document.getElementById('position');
    const next = () => new Promise(requestAnimationFrame);
    while (!(Number(position.value) > 0.3)) await next();
    position.value = '6';
    position.dispatchEvent(new Event('input', { bubbles: true }));
    window.__frames = [];
    while (!window.__frames.length) await next();
    return window.sensorium.videoElement().currentTime;
  });
  assert.equal(await playButton(page).getAttribute('data-playing'), 'true');
  assert.ok(drawnAt > 5.9 && drawnAt < 9.5, `the frame at 6 seconds was first drawn when the video stood at ${drawnAt}: its next frame is at 10`);
});

pageTest('the same, where the frame is told of before the move has finished', async (page) => {
  await countedPage(page);
  await loadGapClip(page);
  await playButton(page).click();
  const drawnAt = await page.evaluate(async () => {
    const position = document.getElementById('position');
    const video = window.sensorium.videoElement();
    const next = () => new Promise(requestAnimationFrame);
    while (!(Number(position.value) > 0.3)) await next();
    let told = false;
    let ended = false;
    video.addEventListener('seeked', async (event) => { // the end of the move is kept back until the frame has been told of
      if (told || ended) return;
      event.stopImmediatePropagation();
      ended = true;
      while (!told) await next();
      video.dispatchEvent(new Event('seeked'));
    }, { capture: true });
    const step = (_, meta) => { if (meta.mediaTime > 2.35) told = true; else video.requestVideoFrameCallback(step); };
    video.requestVideoFrameCallback(step);
    position.value = '3.5';
    position.dispatchEvent(new Event('input', { bubbles: true }));
    window.__frames = [];
    while (!window.__frames.length) await next();
    return video.currentTime;
  });
  assert.ok(drawnAt > 3.4 && drawnAt < 9.5, `the frame at 3.5 seconds was first drawn when the video stood at ${drawnAt}: its next frame is at 10`);
});

pageTest('a drag, paused, over a frame that stands for seconds is drawn as it goes: from the second step on nothing waits for the page\'s 300 ms', async (page) => {
  await countedPage(page);
  await loadGapClip(page);
  await page.evaluate(async () => {
    const position = document.getElementById('position');
    const video = window.sensorium.videoElement();
    const move = (to) => { position.value = String(to); position.dispatchEvent(new Event('input', { bubbles: true })); };
    const told = new Promise((resolve) => { const step = (_, meta) => (meta.mediaTime > 2.35 ? resolve() : video.requestVideoFrameCallback(step)); video.requestVideoFrameCallback(step); });
    move(6);
    await told;
    await new Promise((later) => { setTimeout(later, 0); }); // the page has been told too
    window.__frames = [];
    move(7);
  });
  await soon(page, () => window.__frames.length > 0, null, { within: 3 });
}, { init: () => {
  const later = window.setTimeout;
  window.setTimeout = (callback, ms, ...rest) => later(callback, ms === 300 ? 60000 : ms, ...rest);
} });

pageTest('a jump while the video plays, of which no frame is told for longer than 300 ms: the first draw has the new place\'s time', async (page) => {
  await countedPage(page);
  await playButton(page).click();
  await page.waitForFunction(() => window.__jumped);
  await soon(page, () => window.__frames.length > 0, null, { within: 3 });
  const [first] = await page.evaluate(() => window.__frames);
  assert.ok(await page.evaluate(() => window.__waited), 'the 300 ms had run out before the page was told of a frame'); // or the case has not been met
  assert.ok(first.seconds > 1.4, `the first frame after the jump to 1.5 is at its place (${first.seconds})`);
}, { init: () => {
  const later = window.setTimeout;
  const kept = [];
  window.setTimeout = (callback, ms, ...rest) => later(ms !== 300 ? callback : (...given) => {
    callback(...given);
    if (!window.__jumped) return;
    window.__waited = true;
    later(() => { for (const tell of kept.splice(0)) tell(); }, 0);
  }, ms, ...rest);
  const ask = HTMLVideoElement.prototype.requestVideoFrameCallback;
  HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
    return ask.call(this, (now, meta) => {
      if (window.__jumped && !window.__waited) { kept.push(() => callback(now, meta)); return; }
      callback(now, meta);
      if (window.__jumped || this.paused || !(meta.mediaTime > 0.3 && meta.mediaTime < 0.9)) return;
      window.__jumped = true;
      const position = document.getElementById('position');
      position.value = '1.5';
      position.dispatchEvent(new Event('input', { bubbles: true }));
      window.__frames = [];
    });
  };
} });

pageTest('a jump to the end while the video plays: it goes on from its start, and the first frames of the new loop are drawn', async (page) => {
  await countedPage(page);
  await playButton(page).click();
  const heard = await page.evaluate(async () => {
    const position = document.getElementById('position');
    const video = window.sensorium.videoElement();
    const next = () => new Promise(requestAnimationFrame);
    while (!(Number(position.value) > 0.3 && Number(position.value) < 0.9)) await next();
    const list = [];
    let moved = false;
    video.addEventListener('seeked', () => { moved = true; });
    const step = (_, meta) => { if (moved && !window.__frames.length) list.push(meta.mediaTime); video.requestVideoFrameCallback(step); };
    video.requestVideoFrameCallback(step);
    position.value = position.max;
    position.dispatchEvent(new Event('input', { bubbles: true }));
    window.__frames = [];
    while (!window.__frames.length) await next();
    return list;
  });
  // One frame can be told of before the move has finished, and one while the draw is asked for. Refused, some nine go by.
  assert.ok(heard.length <= 3, `${heard.length} frames were told of after the move and before the first draw (${heard})`);
}, { init: null });

pageTest('playing on from the end starts the video again from 0, which is a jump', async (page) => {
  // A chosen video loops by itself (WB-53): it plays on from its end with no press, and the frames after the wrap are taken.
  await countedPage(page);
  await playButton(page).click();
  await page.waitForFunction(() => Number(document.getElementById('position').value) > 1.7);
  // The page looks for the wrap itself from here on, and pauses in the look that finds it: the clip is 2 seconds long, and goes round again.
  const creates = await page.evaluate(() => {
    window.__frames = [];
    window.__wrapped = false;
    const look = () => {
      const all = window.__frames;
      const at = all.findIndex((f, i) => i > 0 && f.seconds < all[i - 1].seconds);
      if (at < 0 || all.length - at <= 2) { requestAnimationFrame(look); return; }
      document.getElementById('play').click();
      window.__wrapped = true;
    };
    requestAnimationFrame(look);
    return window.__creates;
  });
  await page.waitForFunction(() => window.__wrapped);
  const all = await page.evaluate(() => window.__frames);
  const frames = all.slice(all.findIndex((f, i) => i > 0 && f.seconds < all[i - 1].seconds));
  assert.equal(await page.evaluate(() => window.__creates), creates + 1, 'a new session');
  assert.equal(frames[0].index, 0, 'numbered from 0');
  assert.ok(frames[0].seconds < 0.5, `from the start (${frames[0].seconds})`);
  const fresh = frames.filter((f) => !f.repeat);
  assert.ok(fresh.every((f, i) => f.index === i && (i === 0 || f.seconds > fresh[i - 1].seconds)), `the new frames are numbered 0, 1, 2 and their times rise (${JSON.stringify(fresh)})`);
});
