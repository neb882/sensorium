// WB-76: what ends a recording of the camera early, and what comes of it, as docs/page/camera.md says. This file proves: a second press, the
// camera stopped or ending by itself, the page left, the track muted and a picture of another size each end it, and it opens and says why;
// under one second nothing is kept, and the camera goes on or goes; a file or a scene chosen before the press or after it wins, also one
// still being read, for which the recording waits and says so; "Stop the camera" turns the microphone off too; settings changed and
// graphics lost do not end it; a flip under way, a recorder that fails or is late, a recording that breaks, and a page left as it opens.
//
// The cameras and what is not checked are those of camera-record.test.mjs. A page that is left is faked, and so are a muted track and a
// camera unplugged: their events are sent by the test. What was broken to prove each: docs/reports/WB-76.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useOwn, pressControl } from './support.mjs';
import { chooseProfile, choosePicture, setSlider, draws, drawnAfter, messageOf } from './uitools.mjs';
import { sceneShown } from './pagetools.mjs';
import { run } from './decodetools.mjs';
import { readContainer } from '../lib/demux.js';
import { suite, savedHidden, useSuite, pageTest, cameraOn, record, twoSeconds, opened, look, whileWarming, goesOn, turning, chooseSlowly, photoShown, light, PICTURE, WHILE, SHORT, WAITS, FAILED, OPENED } from './recordtools.mjs';

useSuite();

/** The camera's track ends as an unplugged camera's does. */
const unplug = () => { const { stream } = window.recorders.at(-1); const [track] = stream.getTracks(); track.stop(); track.dispatchEvent(new Event('ended')); };

pageTest('a second press within the first second keeps nothing, and the camera goes on with its warm-up started again', async (page) => {
  // Half a second in, so that a warm-up which only goes on is over too soon. Its end is noted by the page as it comes.
  const warm = await whileWarming(page, () => {
    document.getElementById('record').click();
    const pressed = window.recorders.length;
    document.getElementById('record').click();
    const picture = document.getElementById('picture');
    window.warmOver = null;
    const observer = new MutationObserver(() => {
      if (picture.dataset.warm !== 'done') return;
      observer.disconnect();
      window.warmOver = window.sensorium.cameraState().seconds;
    });
    observer.observe(picture, { attributes: true, attributeFilter: ['data-warm'] });
    return { pressed, before: window.sensorium.cameraState().seconds };
  }, 0.5);
  assert.equal(warm.pressed, 1, 'Record can be pressed in the camera\'s first three seconds');
  await goesOn(page, SHORT);
  const until = await (await page.waitForFunction(() => window.warmOver)).jsonValue();
  assert.ok(until >= warm.before + 3, `the warm-up is counted afresh: over at ${until}, from ${warm.before}`);
});

pageTest('"Stop the camera" ends the recording and opens it; under a second the page goes back as it does without one', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => { document.getElementById('record').click(); document.getElementById('camera').click(); });
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  let now = await look(page);
  assert.deepEqual([now.note, now.length, now.tracks, await messageOf(page)], ['', null, ['ended'], '']);
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#camera');
  await opened(page);
  now = await look(page);
  assert.deepEqual(now.tracks, ['ended']);
  assert.match(now.note, /^The recording ended when the camera stopped\. Your recording: /);
});

pageTest('a camera that ends by itself ends the recording and opens it; under a second the page goes back with the line it has today', async (page) => {
  await cameraOn(page);
  await page.evaluate(`document.getElementById('record').click(); (${unplug})();`);
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  await page.waitForFunction(() => document.getElementById('message').textContent === 'The camera stopped.');
  assert.equal((await look(page)).note, '');
  await cameraOn(page);
  await record(page);
  await page.evaluate(`(${unplug})()`);
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when the camera stopped\. Your recording: /);
});

pageTest('a page that is left ends the recording, which opens once the page is shown; under a second the camera goes on', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => { document.getElementById('record').click(); window.leave(true); });
  await page.evaluate(() => window.leave(false));
  await goesOn(page, SHORT);
  await record(page);
  await page.evaluate(() => window.leave(true));
  await page.waitForFunction(() => window.recorders.at(-1).state === 'inactive', null, { polling: 50 });
  await page.waitForTimeout(1000); // time in which it would open
  assert.equal((await look(page)).camera, true, 'nothing opens behind the visitor\'s back');
  await page.evaluate(() => window.leave(false));
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when you left the page\. Your recording: /);
  await page.waitForFunction(() => !window.sensorium.videoElement().paused);
});

pageTest('a muted track ends the recording and opens it; under a second the camera goes on', async (page) => {
  const mute = () => window.recorders.at(-1).stream.getTracks()[0].dispatchEvent(new Event('mute'));
  await cameraOn(page);
  await page.evaluate(`document.getElementById('record').click(); (${mute})();`);
  await goesOn(page, SHORT);
  await record(page);
  await page.evaluate(`(${mute})()`);
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when the camera stopped\. Your recording: /);
});

pageTest('a picture that changes shape ends the recording at once, and what opens plays to its end with no error', async (page) => {
  await page.evaluate(turning);
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => window.turn());
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when the picture changed shape\. Your recording: /);
  assert.match(await page.evaluate(() => window.recorders[0].mimeType), /avc3/, 'H.264, the kind asked for first');
  const end = await page.evaluate(() => new Promise((resolve) => {
    const video = window.sensorium.videoElement();
    video.loop = false;
    const over = () => resolve({ error: video.error?.message ?? null, ended: video.ended });
    for (const name of ['ended', 'error']) video.addEventListener(name, over);
    if (video.error || video.ended) over();
    video.play().catch(() => {});
  }));
  assert.deepEqual(end, { error: null, ended: true }); // its last picture can be of either shape: one of the new can be in it already
  await page.emulateMedia({ reducedMotion: 'reduce' }); // it waits where it opens: at the start, and not at the last frame, which was looked at
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => window.turn());
  await opened(page);
  assert.equal(await page.evaluate(() => window.sensorium.videoElement().currentTime), 0);
});

pageTest('a picture that changes shape a few frames before the page has ended the recording: the recording is kept, plays to its end, and is saved whole (WB-77)', async (page) => {
  await page.evaluate(turning);
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => { window.slowRecorder = true; window.turn(); }); // the recorder goes on until `giveFile`
  await page.waitForFunction(() => window.giveFile);
  await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 300); }));
  await page.evaluate(() => { window.slowRecorder = false; window.giveFile(); });
  await opened(page);
  assert.match((await look(page)).note, /^The recording ended when the picture changed shape\. Your recording: /);
  const end = await page.evaluate(() => new Promise((resolve) => {
    const video = window.sensorium.videoElement();
    video.loop = false;
    const over = () => resolve({ error: video.error?.message ?? null, ended: video.ended, size: [video.videoWidth, video.videoHeight] });
    for (const name of ['ended', 'error']) video.addEventListener(name, over);
    if (video.error || video.ended) over();
    video.play().catch(() => {});
  }));
  assert.deepEqual(end, { error: null, ended: true, size: [180, 320] }, 'its last pictures are of the new shape');
  const { own, film } = await savedHidden(page);
  const [recorded, kept] = (await Promise.all([own, film].map((bytes) => readContainer(new Blob([bytes]))))).map((track) => track.frames.length);
  console.log(`# the recording has ${recorded} frames, the saved film ${kept}`);
  assert.equal(kept, recorded, 'every frame is saved, those of the new shape too');
  const file = path.join(suite.folder, 'turned.mp4');
  fs.writeFileSync(file, film);
  run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-fps_mode', 'passthrough', '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'gray', `${file}.gray`]);
  const levels = [...fs.readFileSync(`${file}.gray`)]; // the mean lightness of each picture: the test's camera gives none under 60
  assert.equal(levels.length, kept);
  assert.ok(Math.min(...levels) > 40, `no picture is left empty: ${levels.join(' ')}`);
});

pageTest('a recording that breaks before its last frame is dropped with a line', async (page) => {
  await page.evaluate(turning);
  await cameraOn(page);
  await pressControl(page, '#record');
  // The video says it broke once it has been moved to its last frame.
  await page.evaluate(() => {
    const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
    window.toEnd = 0;
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { ...time, set(value) { if (value > 1 && value < 1e6) { this.broke = true; window.toEnd += 1; } time.set.call(this, value); } });
    Object.defineProperty(HTMLMediaElement.prototype, 'error', { configurable: true, get() { return this.broke ? { message: 'made up' } : null; } });
  });
  await twoSeconds(page);
  await page.evaluate(() => window.turn());
  await goesOn(page, FAILED);
  assert.equal(await page.evaluate(() => window.toEnd), 1, 'the page looked at the last frame');
});

pageTest('a file or a scene chosen after the press wins, and the recording is let go of', async (page) => {
  await cameraOn(page);
  await record(page);
  await choosePicture(page, PICTURE);
  await page.waitForFunction(() => !window.sensorium.cameraState().on);
  let now = await look(page);
  assert.deepEqual([now.recorders, now.tracks, now.note, now.recording], [['inactive'], ['ended'], '', 'false']);
  assert.equal(await page.evaluate(() => window.made.length), 0, 'no recording was opened');
  await cameraOn(page);
  await record(page);
  await useOwn(page, '#test-video');
  await sceneShown(page);
  now = await look(page);
  assert.deepEqual([now.recorders, now.tracks, now.note], [['inactive', 'inactive'], ['ended'], '']);
});

pageTest('a file chosen before the press and still being read wins as it comes, while the camera records', async (page) => {
  await cameraOn(page);
  await chooseSlowly(page);
  await record(page);
  await page.evaluate(() => window.open());
  await photoShown(page);
  const now = await look(page);
  assert.deepEqual([now.recorders, now.note, now.recording], [['inactive'], '', 'false']);
});

for (const when of ['before', 'after']) {
  pageTest(`a file chosen ${when} the press and still being read as the recording ends wins, and one that cannot be read leaves the recording`, async (page) => {
    for (const [round, broken] of [[1, null], [2, 'broken by the test']]) {
      await cameraOn(page);
      if (when === 'before') await chooseSlowly(page);
      await record(page);
      if (when === 'after') await chooseSlowly(page);
      await pressControl(page, '#record');
      await page.waitForFunction((n) => window.recorders.length === n && window.recorders.at(-1).state === 'inactive', round);
      await page.waitForTimeout(500); // time in which the recording would open
      const waiting = await look(page);
      assert.deepEqual([waiting.camera, waiting.note, waiting.button], [true, WAITS, null], 'the recording waits for the file, and says so');
      await page.evaluate((error) => window.open(error), broken);
      if (!broken) {
        await photoShown(page);
        await page.waitForTimeout(500); // time in which the recording would come over it
        const now = await look(page);
        assert.deepEqual([now.length, now.note], [null, '']);
      } else {
        await opened(page);
        assert.match((await look(page)).note, OPENED);
        assert.equal(await messageOf(page), 'This file could not be read as a picture.', 'why the file did not come is still said');
      }
    }
  });
}

pageTest('a scene still being read as the recording ends wins', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => window.shut('gate'));
  await useOwn(page, '[data-place="moss"]');
  await record(page);
  await pressControl(page, '#record');
  await page.waitForFunction(() => window.recorders.at(-1).state === 'inactive');
  await page.evaluate(() => window.open());
  await sceneShown(page);
  await page.waitForTimeout(500); // time in which the recording would come over it
  assert.deepEqual([await page.locator('#test-video-note').isVisible(), (await look(page)).note], [true, '']);
});

for (const when of ['as it ends', 'while it waits']) {
  pageTest(`"Stop the camera" with a file still being read, pressed ${when}, turns the camera and the microphone off at once`, async (page) => {
    await cameraOn(page);
    await pressControl(page, '#hear-room');
    await page.waitForFunction(() => window.sensorium.cameraState().heard?.samples > 0);
    await record(page);
    await chooseSlowly(page);
    if (when === 'while it waits') {
      await pressControl(page, '#record');
      await page.waitForFunction((words) => document.getElementById('recording-note').textContent === words, WAITS);
    }
    await pressControl(page, '#camera');
    await page.waitForFunction(() => window.sensorium.cameraState().tracks.every((track) => track.state === 'ended'), null, { timeout: 10000 });
    assert.equal(await page.locator('#hear-room').isChecked(), false);
    await page.evaluate(() => window.open('broken by the test'));
    await opened(page);
  });
}

pageTest('a recording too short to keep, stopped with the camera, is not said to go on while the picture before it is read again', async (page) => {
  await choosePicture(page, PICTURE);
  await page.waitForFunction(() => document.getElementById('picture').width === 32);
  await cameraOn(page);
  await page.evaluate(() => { window.shut('gate'); document.getElementById('record').click(); document.getElementById('camera').click(); });
  const now = await look(page);
  assert.deepEqual([now.camera, now.recorders, now.note, now.button], [true, ['inactive'], '', 'Record 10 seconds']);
  await page.evaluate(() => window.open());
  await photoShown(page);
});

pageTest('substance, strength and version changed while it records: it goes on, and opens with what is set then', async (page) => {
  await cameraOn(page);
  await record(page);
  const before = await look(page);
  await chooseProfile(page, light('other', 2), 'other.json');
  await page.waitForFunction(() => document.getElementById('profile-title').textContent.includes('other'));
  await setSlider(page, '#intensity', 0.9);
  await pressControl(page, '#another');
  const during = await look(page);
  assert.deepEqual([during.recorders, during.recording], [['recording'], 'true']);
  assert.notEqual(during.version, before.version);
  await pressControl(page, '#record');
  await opened(page);
  const now = await look(page);
  assert.deepEqual([now.profile, now.intensity, now.version], [during.profile, '0.9', during.version]);
});

pageTest('the graphics lost while it records: the recording goes on, and opens and plays once they are back', async (page) => {
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => new Promise((resolve) => {
    const canvas = document.getElementById('picture');
    window.graphics = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    canvas.addEventListener('webglcontextlost', () => setTimeout(resolve, 0), { once: true });
    window.graphics.loseContext();
  }));
  assert.deepEqual((await look(page)).recorders, ['recording']);
  await pressControl(page, '#record');
  await opened(page);
  assert.equal((await look(page)).paused, true, 'it does not run on unseen');
  await page.evaluate(() => window.graphics.restoreContext());
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 0.1 && !window.sensorium.videoElement().paused);
  await drawnAfter(page, await draws(page));
});

pageTest('a press during a flip does nothing', async (page) => {
  await cameraOn(page);
  await page.waitForFunction(() => window.sensorium.cameraState().cameras === 2);
  await page.evaluate(() => window.shut('cameraGate'));
  await pressControl(page, '#flip-camera');
  await pressControl(page, '#record');
  const now = await look(page);
  assert.deepEqual([now.recorders, now.recording, now.note], [[], 'false', '']);
  await page.evaluate(() => window.open());
  await page.waitForFunction(() => !window.sensorium.cameraState().flipping);
  // Once it is over the other camera is recorded, and a camera joined meanwhile does not bring "Flip camera" back.
  await record(page);
  const shown = await page.evaluate(async () => {
    const button = document.getElementById('flip-camera');
    let seen = false;
    const observer = new MutationObserver(() => { seen ||= !button.hidden; });
    observer.observe(button, { attributes: true });
    navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
    await navigator.mediaDevices.enumerateDevices(); // the page's own list was asked for before this one
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    return seen;
  });
  assert.equal(shown, false);
});

pageTest('a recorder that cannot start or fails leaves a line, and the camera goes on', async (page) => {
  await cameraOn(page);
  await page.evaluate(() => { window.refuseRecorder = true; });
  await pressControl(page, '#record');
  await goesOn(page, FAILED);
  await page.evaluate(() => { window.refuseRecorder = false; });
  await record(page);
  await page.evaluate(() => window.recorders.at(-1).dispatchEvent(new Event('error')));
  await goesOn(page, FAILED);
  await record(page); // it can be tried again, and the line is gone
  assert.equal((await look(page)).note, WHILE);
});

pageTest('a recording of 0.9 seconds is not kept, and the camera goes on as after a move; one of 1.1 seconds is, and is called 1 second', async (page) => {
  // An effect of the test's own counts the sessions made with it.
  await page.evaluate(() => {
    window.sessions = 0;
    window.sensorium.register(
      { name: 'test-session', summary: 'Changes nothing. Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'amount', low: 0, high: 1, default: 0, does: 'Nothing.', strength: true }] },
      { create() { window.sessions += 1; return { apply() {}, dispose() {} }; } },
    );
  });
  const data = light('counted', 1);
  data.effects.push({ effect: 'test-session', standing: 'guessed', source: 'For a test.', params: { amount: { curve: [[0, 0], [1, 0]] } } });
  await chooseProfile(page, data, 'counted.json');
  await page.waitForFunction(() => document.getElementById('profile-title').textContent.includes('counted'));
  await cameraOn(page);
  await drawnAfter(page, await draws(page));
  await record(page);
  const short = await page.evaluate(() => {
    const read = () => ({ sessions: window.sessions, clock: window.sensorium.cameraState().guardClock, draws: Number(document.getElementById('picture').dataset.draws) });
    const before_ = read();
    window.stopAt(0.9);
    document.getElementById('record').click(); // the camera is drawn again within the press
    window.stopped = null;
    return { before: before_, after: read() };
  });
  assert.equal(short.after.draws, short.before.draws + 1);
  assert.equal(short.after.sessions, short.before.sessions + 1, 'a new session, with nothing of the picture from before');
  assert.equal(short.after.clock, short.before.clock, 'to the guard it is a move: its clock takes no step');
  await goesOn(page, SHORT);
  await record(page);
  await page.evaluate(() => {
    const length = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'duration');
    Object.defineProperty(HTMLMediaElement.prototype, 'duration', { ...length, get() { const real = length.get.call(this); return Number.isFinite(real) && real > 0 ? 1.1 : real; } });
    window.stopAt(1.1);
    document.getElementById('record').click();
    window.stopped = null;
  });
  await opened(page);
  assert.match((await look(page)).note, /^Your recording: 1 second, without sound\./);
});

pageTest('a page left in the moment the recording opens does not play it unseen, and plays it once it is shown', async (page) => {
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => {
    // The page is left in the same turn as the camera goes off the screen: what was read is on show, and has not begun to play.
    new MutationObserver((changes, observer) => { observer.disconnect(); window.leave(true); }).observe(document.getElementById('camera'), { attributes: true, attributeFilter: ['aria-pressed'] });
    document.getElementById('record').click();
  });
  await opened(page, { polling: 50 }); // a page that is left has no animation frames to look in
  await page.waitForTimeout(500); // time in which it would play
  assert.equal((await look(page)).paused, true);
  await page.evaluate(() => window.leave(false));
  await page.waitForFunction(() => window.sensorium.videoElement().currentTime > 0 && !window.sensorium.videoElement().paused);
});

pageTest('the wait for a recorder\'s file is counted only while the page is shown, and has an end', async (page) => {
  await cameraOn(page);
  await record(page);
  await page.evaluate(() => { window.quick = true; window.slowRecorder = true; window.leave(true); });
  await page.waitForFunction(() => window.waits > 40, null, { polling: 50 }); // twice the turns after which it is given up
  await page.evaluate(() => { window.giveFile(); window.leave(false); });
  await opened(page);
  await cameraOn(page);
  await record(page);
  await pressControl(page, '#record'); // the page is shown, and no file comes
  await goesOn(page, FAILED);
});
