// WB-76: ten seconds of the camera. This file proves: a press of the round button records the camera, shown plain meanwhile with no
// effect drawn, and after ten seconds the recording opens by itself as a video, plays (or waits, with reduced motion) in the same
// substance, strength and version, and the camera is off; "Save video" keeps every frame of it, two a millisecond apart too, decoded from the
// file while the tab counts as hidden (WB-77), and says that it has no sound; the
// recorder is given one track, a picture, with the microphone's box ticked too, and its bits a second; "Save picture" keeps the plain frame
// while it records; the seconds and the notes are true; a file with no length is given one or let go of; where the button is not shown; that
// it does not fade on the page and that one tap stops a recording at 390 and 320 wide and in the full view; that a recording is let go of when
// something else is chosen; and that the page's words on recording are true. What ends a recording early: camera-record-ends.test.mjs.
//
// Chromium's made-up cameras, two of them, asked for at 320 by 240 so that little is drawn, or a canvas in the camera's place. One test
// records its ten seconds; in the others the page's limit is taken away and the test ends the recording, so that a slow machine is never
// cut off by it. Not checked: a phone, Safari, Firefox. Nothing here is shown to a person. What was broken to prove each:
// docs/reports/WB-76.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { useOwn, pressControl, ROOT, ONE_STEP } from './support.mjs';
import { choosePicture, draws, drawnAfter } from './uitools.mjs';
import { sceneShown } from './pagetools.mjs';
import { useSuite, suite, spy, savedHidden, pageTest, cameraOn, record, twoSeconds, opened, look, lookNow, whileWarming, goesOn, turning, PICTURE, WHILE, FAILED, HOLDS, OPENED } from './recordtools.mjs';

useSuite();

/** The times of the picture's frames in a file, in seconds in their order, as ffprobe reads them once decoded. */
function timesOf(file) {
  const done = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  assert.equal(done.status, 0, done.stderr);
  return done.stdout.trim().split('\n').map((line) => Number.parseFloat(line));
}

/**
 * When each frame of a recording starts, in seconds in the file's order, added up from the lengths in its fragments: `mdhd` has the ticks in a
 * second, `tfdt` a fragment's start and `trun` each frame's length. [ffmpeg 8 and later give a wrong time where three frames stand at the
 * file's very start: the second is said to be shown when the fourth is. ffmpeg 6 does not. So ffprobe is not asked for these.]
 */
function timesInFile(bytes) {
  const inside = function* (path, from = 0, to = bytes.length) {
    for (let at = from; at + 8 <= to; at += bytes.readUInt32BE(at)) {
      assert.ok(bytes.readUInt32BE(at) >= 8, 'every box says its length');
      if (bytes.toString('latin1', at + 4, at + 8) !== path[0]) continue;
      const end = at + bytes.readUInt32BE(at);
      if (path.length > 1) yield* inside(path.slice(1), at + 8, end); else yield at + 8;
    }
  };
  const [clock, other] = inside(['moov', 'trak', 'mdia', 'mdhd']);
  assert.equal(other, undefined, 'the recording has one track');
  const second = bytes.readUInt32BE(clock + (bytes[clock] ? 20 : 12));
  const starts = [...inside(['moof', 'traf', 'tfdt'])].map((at) => (bytes[at] ? Number(bytes.readBigUInt64BE(at + 4)) : bytes.readUInt32BE(at + 4)));
  return [...inside(['moof', 'traf', 'trun'])].flatMap((at, i) => {
    const flags = bytes.readUInt32BE(at) & 0xffffff;
    assert.ok(flags & 0x100 && !(flags & 0x800), 'a run gives each frame its length, and shows none later than it is decoded');
    const [first, step] = [at + 8 + 4 * (flags & 1) + (flags & 4), 4 * (1 + !!(flags & 0x200) + !!(flags & 0x400))];
    let time = starts[i];
    return Array.from({ length: bytes.readUInt32BE(at + 4) }, (_, k) => { const own = time; time += bytes.readUInt32BE(first + k * step); return own / second; });
  });
}

pageTest('ten seconds of the camera open by themselves and play, in the same substance, strength and version, and no effect is drawn meanwhile', async (page) => {
  await page.evaluate(() => { window.limit = 10000; });
  await cameraOn(page);
  await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2 && document.getElementById('picture').dataset.warm === 'done');
  assert.equal(await page.locator('#flip-camera').isVisible(), true);
  assert.equal(await page.locator('#record-length').textContent(), '10 s');
  assert.equal(await page.locator('#record-length').isVisible(), true, 'the length stands beside the button');
  assert.equal(await page.locator('#record-length').getAttribute('aria-hidden'), 'true');
  await pressControl(page, '#closed-eyes');
  const was = await look(page);
  assert.notEqual(was.version, '0', 'a version of its own');
  // A watch from before the press, since the recording ends by itself after ten seconds: the counts of both kinds of draw as it begins, and once
  // the camera has been drawn plain five times more. In that same step all that is judged of it is read, and the key is pressed.
  await page.evaluate(`(() => {
    const one = (id) => document.getElementById(id);
    const { dataset } = one('picture');
    const counts = () => ({ effects: Number(dataset.draws), plain: Number(dataset.compareDraws ?? 0), seeing: one('seeing-line').textContent });
    const pressed = () => one('closed-eyes').getAttribute('aria-pressed');
    let from = null;
    window.during = null;
    const observer = new MutationObserver(() => {
      if (one('stage').dataset.recording !== 'true') return;
      from ??= counts();
      const plain = counts();
      if (plain.plain < from.plain + 5) return;
      observer.disconnect();
      const seen = Object.fromEntries(['flip-camera', 'record-length', 'closed-eyes'].map((id) => [id, one(id).checkVisibility()]));
      const read = { from, plain, seen, look: (${lookNow})(), hidden: one('record-count').getAttribute('aria-hidden'), eyes: pressed() };
      for (const type of ['keydown', 'keyup']) document.activeElement.dispatchEvent(new KeyboardEvent(type, { key: 'e', code: 'KeyE', bubbles: true, cancelable: true }));
      window.during = { ...read, eyesAfterKey: pressed() };
    });
    observer.observe(one('stage'), { attributes: true, attributeFilter: ['data-recording'] });
    observer.observe(one('picture'), { attributes: true, attributeFilter: ['data-compare-draws'] });
  })()`);
  await pressControl(page, '#record');
  const { from, plain, seen: shown, look: during, hidden, eyes, eyesAfterKey } = await (await page.waitForFunction(() => window.during)).jsonValue();
  assert.equal(plain.effects, from.effects, 'no effect is drawn while it records');
  assert.equal(plain.seeing, 'What am I seeing: nothing is changed');
  assert.deepEqual([during.button, during.note, during.recording], ['Stop recording', WHILE, 'true']);
  assert.match(during.count, /^\d+ of 10$/);
  assert.equal(hidden, 'true');
  assert.equal(shown['flip-camera'], false, 'no flip while it records');
  assert.equal(eyes, 'false', 'the press opened the eyes');
  assert.equal(shown['record-length'], false);
  assert.equal(shown['closed-eyes'], false, 'no closing of the eyes while it records');
  assert.equal(eyesAfterKey, 'false', 'nor by its key');
  assert.deepEqual(await page.evaluate(() => window.recorders.map((one) => one.bits)), [8e6]);
  await opened(page);
  assert.equal(await page.locator('#closed-eyes').isVisible(), true, 'the button is back');
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 0.2 && !window.sensorium.videoElement().paused);
  const now = await look(page);
  assert.ok(now.length >= 9 && now.length < 60, `the clip is ${now.length} seconds long`);
  assert.deepEqual(now.tracks, ['ended'], 'the camera is off');
  assert.match(now.note, OPENED);
  assert.ok(now.note.startsWith(`Your recording: ${Math.round(now.length)} seconds`), now.note);
  for (const key of ['version', 'profile', 'intensity']) assert.equal(now[key], was[key], `the ${key} stays`);
  assert.equal(now.button, null);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'play', 'the focus is on Play');
  await drawnAfter(page, await draws(page));
});

pageTest('with reduced motion the recording waits for Play', async (page) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  await page.waitForFunction(() => document.activeElement.id === 'play'); // the last thing the end does
  const now = await look(page);
  assert.equal(now.paused, true);
  assert.match(now.note, OPENED, 'a second press says nothing of an early end');
});

pageTest('a save holds every frame of the recording, two a millisecond apart too, and says it has no sound, also after the camera was on again; it is decoded and not played (WB-77): the tab counts as hidden from the press to the end', async (page) => {
  await page.evaluate(turning, { pairs: true });
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  await cameraOn(page);
  assert.equal((await look(page)).note, '', 'no note on a recording while the camera is on');
  await pressControl(page, '#camera');
  await opened(page);
  assert.match((await look(page)).note, OPENED, 'the recording is back');
  const saved = await savedHidden(page);
  const own = path.join(suite.folder, 'own');
  const film = path.join(suite.folder, 'film');
  fs.writeFileSync(own, saved.own);
  fs.writeFileSync(film, saved.film);
  const [recorded, kept] = [timesInFile(saved.own), timesOf(film)];
  assert.equal(timesOf(own).length, recorded.length, 'ffprobe finds as many frames in the recording');
  const pairs = recorded.filter((time, i) => i > 0 && time - recorded[i - 1] < 0.002).length;
  const twins = recorded.filter((time, i) => i > 0 && time === recorded[i - 1]).length;
  console.log(`# the recording has ${recorded.length} frames, ${pairs} of them within 2 ms of the one before, ${twins} of those at the very same time; the saved film has ${kept.length}`);
  assert.ok(recorded.length >= 5, `${recorded.length} frames recorded`);
  assert.ok(pairs > 0, 'some are two at once');
  assert.ok(twins > 0, 'and some stand at the very same time');
  assert.equal(kept.length, recorded.length, 'the same frames');
  recorded.forEach((time, i) => assert.ok(Math.abs(kept[i] - kept[0] - (time - recorded[0])) < 0.0001, `frame ${i} at ${time} is at ${kept[i]} in the film`));
  assert.match(saved.words, /Without sound: a recording of the camera has none\./);
});

pageTest('a browser that does not take avc3, as Safari does not by its source, records avc1 (WB-77)', async (page) => {
  await page.evaluate(() => {
    const own = MediaRecorder.isTypeSupported.bind(MediaRecorder);
    MediaRecorder.isTypeSupported = (kind) => !kind.includes('avc3') && own(kind);
  });
  await cameraOn(page);
  await record(page);
  assert.match(await page.evaluate(() => window.recorders[0].mimeType), /avc1/);
  await pressControl(page, '#record');
  await opened(page);
  assert.match((await look(page)).note, OPENED);
});

pageTest('no sound is recorded, with the microphone\'s box ticked', async (page) => {
  await cameraOn(page);
  await pressControl(page, '#hear-room');
  await page.waitForFunction(() => window.sensorium.cameraState().heard?.samples > 0);
  await pressControl(page, '#record');
  assert.deepEqual(await page.evaluate(() => window.recorders.map((one) => one.kinds)), [['video']]);
  await twoSeconds(page);
  await pressControl(page, '#record');
  await opened(page);
  assert.deepEqual((await look(page)).tracks, ['ended', 'ended'], 'the camera and the microphone are off');
});

pageTest('"Save picture" while it records keeps the plain frame, beside itself', async (page) => {
  await cameraOn(page);
  await page.waitForFunction(() => document.getElementById('picture').dataset.warm === 'done');
  await drawnAfter(page, await draws(page)); // a frame drawn with the effects is held too, and is not the one to save
  await pressControl(page, '#save-open');
  await page.evaluate(() => { document.getElementById('save-beside').checked = true; });
  await record(page);
  const download = page.waitForEvent('download');
  await pressControl(page, '#save');
  await download;
  const halves = await page.evaluate(async () => {
    const file = window.made.map((one) => one.deref()).filter((one) => one?.type === 'image/png').at(-1);
    const bitmap = await createImageBitmap(file);
    const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height });
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0);
    const [left, right] = [0, bitmap.width / 2].map((x) => context.getImageData(x, 0, bitmap.width / 2, bitmap.height).data);
    let differ = 0;
    for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) differ += 1;
    return { differ, width: bitmap.width };
  });
  assert.deepEqual(halves, { differ: 0, width: 640 });
});

pageTest('the seconds beside the button are those that have passed, and while the camera warms its note does not speak of that', async (page) => {
  const note = await whileWarming(page, () => { document.getElementById('record').click(); return document.getElementById('camera-note').textContent; });
  assert.match(note, /^The camera's picture is drawn on this device/);
  await page.waitForFunction(() => window.recorders.at(-1).startedAt);
  // The page's clock stands at each time, and the number is waited for until it is another than the last. So a slow machine has
  // the time it needs, and a wrong number is seen as soon as it comes. [A wait of 0.3 seconds was too short on CI.]
  await page.evaluate(() => window.stopAt(0.2));
  await page.waitForFunction(() => document.getElementById('record-seconds').textContent === '0');
  let last = '0';
  for (const [at, shown] of [[3.9, '3'], [4.1, '4'], [10.4, '10']]) {
    await page.evaluate((seconds) => window.stopAt(seconds), at);
    await page.waitForFunction((before) => document.getElementById('record-seconds').textContent !== before, last);
    assert.equal(await page.locator('#record-seconds').textContent(), shown, `${at} seconds in`);
    last = shown;
  }
});

pageTest('a file that gives no length is moved to its far end once; one that still has none is let go of with a line', async (page) => {
  // Every video says that it is endless until it has been moved to its far end so many times, or for good. [`openVideo` moves it once.]
  await page.evaluate(() => {
    const { prototype } = HTMLMediaElement;
    const [length, time] = ['duration', 'currentTime'].map((name) => Object.getOwnPropertyDescriptor(prototype, name));
    window.moves = 2;
    Object.defineProperty(prototype, 'duration', { ...length, get() { const real = length.get.call(this); return real > 0 && this.src && (this.far ?? 0) < window.moves ? Infinity : real; } });
    Object.defineProperty(prototype, 'currentTime', { ...time, set(value) { if (value > 1e6) this.far = (this.far ?? 0) + 1; time.set.call(this, value); } });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  const now = await look(page);
  assert.ok(now.length >= 1.5 && now.length < 60, `${now.length} seconds`);
  assert.match(now.note, new RegExp(`^Your recording: ${Math.round(now.length)} seconds, `));
  const video = await page.evaluate(() => { const one = window.sensorium.videoElement(); return { far: one.far, at: one.currentTime, loop: one.loop }; });
  assert.deepEqual(video, { far: 2, at: 0, loop: true });
  await cameraOn(page);
  await page.evaluate(() => { window.moves = Infinity; });
  await record(page);
  await pressControl(page, '#record');
  await goesOn(page, FAILED);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'record', 'the focus is on the button again');
});

pageTest('no button over a picture, a photo, a scene or a video', async (page) => {
  assert.equal(await page.locator('#record').isVisible(), false, 'the sample picture');
  await choosePicture(page, PICTURE);
  await page.waitForFunction(() => document.getElementById('picture').width === 32);
  assert.equal(await page.locator('#record').isVisible(), false, 'a photo');
  await useOwn(page, '#test-video');
  await sceneShown(page);
  assert.equal(await page.locator('#record').isVisible(), false, 'a scene');
  await cameraOn(page);
  assert.equal(await page.locator('#record').isVisible(), true, 'the camera');
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  assert.equal(await page.locator('#record').isVisible(), false, 'a video');
});

for (const name of ['MediaRecorder', 'VideoEncoder']) {
  pageTest(`no button where the browser has no ${name}`, async (page) => {
    await cameraOn(page);
    assert.equal(await page.locator('#record').isVisible(), false);
  }, { init: `(${spy})(); delete window.${name};` });
}

pageTest('no button and no error where the browser cannot say what it records', async (page) => {
  await cameraOn(page);
  assert.equal(await page.locator('#record').isVisible(), false);
}, { init: `(${spy})(); window.MediaRecorder = class {};` });

/** The things on the bar that are seen, with the count at its widest, and the pairs of them that overlap. */
const bar = (page) => page.evaluate(() => {
  const seconds = document.getElementById('record-seconds');
  const was = seconds.textContent;
  seconds.textContent = '10';
  const seen = [...document.querySelectorAll('#transport > *, #stage-tools > *')].filter((one) => one.checkVisibility());
  const boxes = seen.map((one) => ({ id: one.id, box: one.getBoundingClientRect() }));
  seconds.textContent = was;
  const over = [];
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const wide = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
    const high = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
    if (wide > 0.5 && high > 0.5) over.push(`${a.id} and ${b.id}`);
  }));
  const picture = document.getElementById('frame').getBoundingClientRect();
  const out = boxes.filter(({ box }) => box.left < picture.left - 0.5 || box.right > picture.right + 0.5).map(({ id }) => id);
  return { ids: boxes.map(({ id }) => id), over, out, side: boxes.find(({ id }) => id === 'record')?.box.width };
});

/** The opacity a visitor sees the button and the picture's own buttons at: their own and that of all they lie in. */
const seen = (most = null) => {
  const at = ['record', 'compare'].map((id) => { let seen = 1; for (let one = document.getElementById(id); one; one = one.parentElement) seen *= Number(getComputedStyle(one).opacity); return seen; });
  return most === null ? at : at[1] <= most;
};
const opacity = (page) => page.evaluate(seen);

/** A finger's tap, by the browser's own input. */
async function tap(page, selector) {
  const box = await page.locator(selector).boundingBox();
  const input = await page.context().newCDPSession(page);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await input.detach();
}

for (const [width, height] of [[390, 844], [320, 568]]) {
  for (const full of [false, true]) {
    pageTest(`at ${width} wide${full ? ' in the full view' : ''} nothing on the bar overlaps, the button stays in sight while it records, and one tap stops it`, async (page) => {
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await cameraOn(page);
      await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2);
      if (full) {
        await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.reject(new Error('not in a test')); });
        await pressControl(page, '#full-screen');
      }
      const before = await bar(page);
      assert.ok(before.ids.includes('record') && before.ids.includes('flip-camera'), before.ids.join(' '));
      assert.deepEqual([before.over, before.out, before.side], [[], [], 40]);
      assert.equal(before.ids.includes('record-length'), full || width === 390, 'the length stands beside it where it fits');
      // The steps after which the bar fades: a touch, and no focus and no pointer on the picture. Then the page's own 2.5 seconds run out.
      const quiet = async () => {
        const rested = await page.evaluate(() => {
          document.getElementById('picture').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
          document.activeElement.blur();
          return window.rested;
        });
        await page.waitForFunction((n) => window.rested > n, rested);
      };
      await quiet();
      await page.waitForFunction(seen, full ? 0 : 0.3); // the fade is over
      const faded = await opacity(page);
      // On the page the button to record stays, so that it can be found. In the full view it goes with the rest.
      assert.equal(faded[0], full ? 0 : 1, `without a recording: ${faded}`);
      // A touch brings the controls back, and the button is pressed in the turn in which they take presses again: by a watch set up before the
      // touch, since in the full view they take them for 2.5 seconds.
      if (full) await page.evaluate(() => {
        const app = document.getElementById('app');
        const observer = new MutationObserver(() => {
          if (app.dataset.live !== 'true') return;
          observer.disconnect();
          document.getElementById('record').click();
        });
        observer.observe(app, { attributes: true, attributeFilter: ['data-live'] });
      });
      await tap(page, '#picture');
      if (!full) await page.evaluate(() => document.getElementById('record').click());
      await twoSeconds(page);
      const during = await bar(page);
      assert.ok(during.ids.includes('record-count') && !during.ids.includes('flip-camera'), during.ids.join(' '));
      assert.deepEqual([during.over, during.out, during.side], [[], [], 40]);
      await quiet();
      await page.waitForTimeout(600); // twice what a fade takes: none may come
      assert.deepEqual(await opacity(page), [1, 1], 'while it records the button stays, and the bar with it');
      assert.equal(await page.locator('#recording-note').isVisible(), true);
      await tap(page, '#record');
      await opened(page);
      if (!full) return;
      assert.match((await look(page)).note, new RegExp(`To keep or share it, leave full screen, press "Save", then "Save video"\\.${HOLDS}$`));
      // The note goes with the controls once the recording plays, and says the other words on the page.
      await page.waitForFunction(() => getComputedStyle(document.getElementById('recording-note')).opacity === '0');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.getElementById('app').dataset.full === 'false');
      assert.match((await look(page)).note, OPENED);
    }, { width, height });
  }
}

pageTest('at 320 wide in the full view, held upright with an upright picture, nothing overlaps, and the length and "of 10" give way where they do not fit', async (page) => {
  await page.evaluate(turning);
  await page.evaluate(() => { window.turn(); document.documentElement.requestFullscreen = () => Promise.reject(new Error('not in a test')); });
  await cameraOn(page);
  await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2);
  await pressControl(page, '#full-screen');
  const before = await bar(page);
  assert.deepEqual([before.over, before.out, before.ids.includes('flip-camera'), before.ids.includes('record-length')], [[], [], true, false]);
  await page.evaluate(() => document.getElementById('record').click());
  await twoSeconds(page);
  const during = await bar(page);
  assert.deepEqual([during.over, during.out, during.side], [[], [], 40]);
  assert.match(await page.locator('#record-count').innerText(), /^\d+ of 10$/);
  await page.setViewportSize({ width: 240, height: 568 }); // as narrow as larger text makes a phone
  const narrow = await bar(page);
  assert.deepEqual([narrow.over, narrow.out, narrow.side], [[], [], 40]);
  assert.match(await page.locator('#record-count').innerText(), /^\d+$/);
}, { width: 320, height: 568 });

pageTest('a recording is let go of when something else is chosen', async (page) => {
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record');
  await opened(page);
  const held = () => page.evaluate(() => window.made.filter((one) => one.deref()?.name?.startsWith('recording.')).length);
  assert.equal(await held(), 1);
  await choosePicture(page, PICTURE);
  await page.waitForFunction(() => document.getElementById('picture').width === 32);
  await page.evaluate(() => { window.recorders = []; });
  await page.waitForFunction(() => { window.gc(); return window.made.every((one) => !one.deref()?.name?.startsWith('recording.')); }, null, { polling: 200, timeout: ONE_STEP });
});

test('the page never says that nothing is recorded without "unless you press Record"', () => {
  for (const file of ['web/app.js', 'web/index.html']) {
    const words = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const [, after_] of words.matchAll(/nothing is recorded([^.]*)/gi)) assert.match(after_, /^ unless you press Record/, file);
  }
  const page = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  assert.match(page, /If you press Record, up to ten seconds are kept in this page until you close it or open another picture or video\./);
  assert.match(fs.readFileSync(path.join(ROOT, 'web/app.js'), 'utf8'), /Nothing is recorded unless you press Record, and nothing is sent\./);
});
