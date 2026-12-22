// FX-51: a profile's `settle` in the page's saved video (lib/save-video.js, `drawAll`), which the page's live play shares
// (app.js, `renderClipFrame`). A short clip made here (a lit pattern drawn in code that pans for 6 frames and then rests, 160
// by 90, 24 frames) goes through `saveVideo`, and the frames handed to its `onFrame` are compared. Nothing here is shown to a
// person. The arithmetic of the settle is held in settle.test.mjs, and the loaders' refusals in profile.test.mjs.
// FX-55: the settle takes its move from the follow of the session (`out.moved`). On windows of the forest picture (960 by 540,
// followtools.mjs) at 24 frames a second, through a Session with no effect that is asked for the follow: after a second of a
// fast pan, 4 seconds of a jitter within 2 pixels of one place let `rest` climb as 4 seconds held still do, within 0.05; and a
// cut (the window, then the same window upside down) leaves `rest` at 0.4 of itself.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the save reading the effects at `now` times the factor plus 0.05 fails both tests. Broken to prove it: `blocks:
// null` to the settle's `step` in `save-video.js` fails the save test, and the same in `api.js` fails the clip test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { serve, launch, openPage, ROOT, tempFolder } from './support.mjs';
import { encodeClip, findFfmpeg } from './savetools.mjs';
import { installForest } from './followtools.mjs';

const LSD = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/lsd-draft.json'), 'utf8'));
const WIDTH = 160;
const HEIGHT = 90;
const COUNT = 24;
const FPS = 24;
const PAN = 6; // frames 1 to 6 move, 7 pixels each; the rest hold still

/** The clip's frames: a lit pattern seen from `x` pixels across, with `x` moving for PAN frames. */
function panClip() {
  const rgb = [];
  for (let n = 0; n < COUNT; n++) {
    const x0 = 7 * Math.min(n, PAN);
    const frame = new Uint8Array(WIDTH * HEIGHT * 3);
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const u = x + x0;
        const v = 120 + 60 * Math.sin(u / 9 + y / 13) + 40 * Math.cos(u / 23 - y / 7);
        const i = (y * WIDTH + x) * 3;
        frame[i] = Math.max(0, Math.min(255, Math.round(v * 0.9)));
        frame[i + 1] = Math.max(0, Math.min(255, Math.round(v)));
        frame[i + 2] = Math.max(0, Math.min(255, Math.round(v * 0.7 + 30 * Math.sin(u / 17))));
      }
    }
    rgb.push(frame);
  }
  return { count: COUNT, width: WIDTH, height: HEIGHT, rgb };
}

let site, browser, page, clip;
before(async () => {
  site = await serve();
  browser = await launch();
  page = (await openPage(browser, site)).page;
  clip = (await encodeClip(page, panClip(), { fps: FPS })).toString('base64');
  await installForest(page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/**
 * Saves the clip through each of `runs` ({ profile, intensity }) and gives back, for each pair of `pairs` ([a, b]), the
 * largest difference of any byte of each frame handed to `onFrame`, frame by frame. The frames stay in the page.
 */
function compareSaves(runs, pairs) {
  return page.evaluate(async ({ runs, pairs, text, width, height, seconds }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer } = await import('./lib/render.js');
    const { parseProfile } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { saveVideo } = await import('./lib/save-video.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const soundEffects = await (await fetch('sound-effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const moduleMap = new Map(modules.map((m) => [m.name, m]));
    const renderer = createRenderer(createGpu(document.createElement('canvas')), (name) => moduleMap.get(name));
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    const drawn = [];
    for (const { profile: data, intensity } of runs) {
      const profile = parseProfile(data, catalogue, (name) => moduleMap.has(name), null, soundEffects);
      const file = new File([bytes], 'input.webm', { type: 'video/webm' });
      const frames = [];
      await saveVideo({ source: { file, width, height, duration: seconds }, renderer, profile, intensity, overrides: {}, onFrame: (out) => frames.push(Uint8ClampedArray.from(out.data)) });
      drawn.push(frames);
    }
    return pairs.map(([a, b]) => {
      if (drawn[a].length !== drawn[b].length) return { frames: [drawn[a].length, drawn[b].length], worst: null };
      const worst = drawn[a].map((frame, n) => {
        let most = 0;
        for (let i = 0; i < frame.length; i++) most = Math.max(most, Math.abs(frame[i] - drawn[b][n][i]));
        return most;
      });
      return { frames: [drawn[a].length, drawn[b].length], worst };
    });
  }, { runs, pairs, text: clip, width: WIDTH, height: HEIGHT, seconds: COUNT / FPS });
}

const without = (data) => {
  const copy = structuredClone(data);
  delete copy.settle;
  return copy;
};

test('the LSD draft at 0.6: settle of floor 1 and swell 0 is no settle to the last level, and the drafts\' settle changes the frames after a pan', { timeout: 600000 }, async () => {
  assert.deepEqual(LSD.settle, { build: 3.5, floor: 0.8, swell: 0.12, period: 5 }, 'the draft\'s settle');
  const runs = [
    { profile: without(LSD), intensity: 0.6 },
    { profile: { ...LSD, settle: { build: 3.5, floor: 1, swell: 0, period: 5 } }, intensity: 0.6 },
    { profile: LSD, intensity: 0.6 },
  ];
  const [same, settled] = await compareSaves(runs, [[0, 1], [0, 2]]);
  assert.deepEqual(same.frames, [COUNT, COUNT], 'every frame of both saves');
  assert.deepEqual(same.worst, Array(COUNT).fill(0), 'floor 1 and swell 0 draw what no settle draws, frame for frame');
  const after = settled.worst.slice(PAN + 1);
  assert.ok(after.every((d) => d > 0), `every frame after the pan differs from no settle (${settled.worst.join(' ')})`);
});

test('at intensity 0 with the drafts\' settle every frame is the input', { timeout: 600000 }, async () => {
  // A profile with no effect draws the input as the save reads it, pixel for pixel: the frames are held to it.
  const bare = { ...without(LSD), effects: [], sound: [], closed: undefined };
  delete bare.closed;
  const runs = [{ profile: LSD, intensity: 0 }, { profile: bare, intensity: 0.6 }];
  const [zero] = await compareSaves(runs, [[0, 1]]);
  assert.deepEqual(zero.frames, [COUNT, COUNT], 'every frame of both saves');
  assert.deepEqual(zero.worst, Array(COUNT).fill(0), 'every frame at intensity 0 is the input');
});

// Round 3 (FX-51): motion reaches the settle. A clip that pans out and back is held to the same clip held still, with `swell` 0,
// so that only the motion can tell them apart; both open from closed (the profile's blinks), so the opening blink is in both.

const MOVES = 48; // two seconds at 24 a second
const OUT = 18; // frames 18 to 23 pan out by 7 pixels each, 24 to 29 back; from 29 on both clips show the same picture
const x0At = (n) => (n < OUT ? 0 : n < OUT + 6 ? 7 * (n - OUT + 1) : Math.max(0, 42 - 7 * (n - OUT - 5)));
const SAME_BEFORE = OUT; // frames 0 to 17 are the same picture in both
const SAME_AFTER = 29; // and so are frames 29 to 47

/** The pattern of `panClip` at `x0` for each frame, as RGB bytes: `moving` pans out and back, otherwise it holds still. */
function rgbFrames(moving) {
  return Array.from({ length: MOVES }, (_, n) => {
    const x0 = moving ? x0At(n) : 0;
    const frame = new Uint8Array(WIDTH * HEIGHT * 3);
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const u = x + x0;
        const v = 120 + 60 * Math.sin(u / 9 + y / 13) + 40 * Math.cos(u / 23 - y / 7);
        const i = (y * WIDTH + x) * 3;
        frame[i] = Math.max(0, Math.min(255, Math.round(v * 0.9)));
        frame[i + 1] = Math.max(0, Math.min(255, Math.round(v)));
        frame[i + 2] = Math.max(0, Math.min(255, Math.round(v * 0.7 + 30 * Math.sin(u / 17))));
      }
    }
    return frame;
  });
}

/** The frames as a lossless VP9 file by ffmpeg (as savetools.mjs's `dimWall`), so that the same picture decodes to the same pixels. */
function losslessClip(frames, file) {
  const done = spawnSync(findFfmpeg(), ['-hide_banner', '-nostdin', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${WIDTH}x${HEIGHT}`, '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libvpx-vp9', '-lossless', '1', '-color_range', 'tv', '-colorspace', 'smpte170m', file], { input: Buffer.concat(frames.map((f) => Buffer.from(f))), maxBuffer: 1 << 26 });
  if (done.status !== 0) throw new Error(`ffmpeg could not write ${file}: ${done.stderr}`);
  return fs.readFileSync(file).toString('base64');
}

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
/** A profile with no memory: colour and blinks that open the clip from closed, with a settle that has no swell. */
const MOVING = {
  format: 1, name: 'moving', class: 'test', about: 'For a test of the settle. It stands for no substance.',
  effects: [use('colour-enhancement', { vividness: [[0, 0], [1, 2]] }), use('blinks', { closed: [[0, 0], [1, 1]], every: [[0, 20]], close: [[0, 0.1]], shut: [[0, 0.2]] })],
  settle: { build: 3.5, floor: 0.3, swell: 0, period: 5 },
};

function assertMotionReached(settled, plain, how) {
  const before = settled.slice(0, SAME_BEFORE);
  const after = settled.slice(SAME_AFTER);
  assert.deepEqual(plain.slice(0, SAME_BEFORE), Array(SAME_BEFORE).fill(0), `${how}, no settle: the same picture before the pan is the same frame`);
  assert.deepEqual(plain.slice(SAME_AFTER), Array(MOVES - SAME_AFTER).fill(0), `${how}, no settle: the same picture after the pan is the same frame`);
  assert.deepEqual(before, Array(SAME_BEFORE).fill(0), `${how}: the frames before the pan are equal (${settled.join(' ')})`);
  assert.ok(after.every((d) => d > 2), `${how}: every frame after the pan differs from the clip held still (${settled.join(' ')})`);
}

test('the save: with swell 0, a clip that pans out and back is drawn as the clip held still before the pan and weaker after it', { timeout: 600000 }, async () => {
  const folder = tempFolder('settle-motion');
  try {
    const texts = [losslessClip(rgbFrames(true), path.join(folder, 'moving.webm')), losslessClip(rgbFrames(false), path.join(folder, 'still.webm'))];
    const plainProfile = { ...MOVING };
    delete plainProfile.settle;
    const got = await page.evaluate(async ({ texts, profiles, width, height, seconds }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const { createRenderer } = await import('./lib/render.js');
      const { parseProfile } = await import('./lib/profile.js');
      const { saveVideo } = await import('./lib/save-video.js');
      const modules = (await import('./effects/index.js')).default;
      const effects = await (await fetch('effects.json')).json();
      const moduleMap = new Map(modules.map((m) => [m.name, m]));
      const renderer = createRenderer(createGpu(document.createElement('canvas')), (name) => moduleMap.get(name));
      const out = {};
      for (const [key, data] of Object.entries(profiles)) {
        const profile = parseProfile(data, effects, (name) => moduleMap.has(name));
        out[key] = [];
        for (const text of texts) {
          const file = new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], 'input.webm', { type: 'video/webm' });
          const frames = [];
          await saveVideo({ source: { file, width, height, duration: seconds }, renderer, profile, intensity: 0.8, overrides: {}, onFrame: (o) => frames.push(Uint8ClampedArray.from(o.data)) });
          out[key].push(frames);
        }
      }
      const worst = ([a, b]) => ({ counts: [a.length, b.length], worst: a.map((frame, n) => {
        let most = 0;
        for (let i = 0; i < frame.length; i++) most = Math.max(most, Math.abs(frame[i] - b[n][i]));
        return most;
      }) });
      return { settled: worst(out.settled), plain: worst(out.plain) };
    }, { texts, profiles: { settled: MOVING, plain: plainProfile }, width: WIDTH, height: HEIGHT, seconds: MOVES / FPS });
    for (const run of Object.values(got)) assert.deepEqual(run.counts, [MOVES, MOVES], 'every frame of both saves');
    assertMotionReached(got.settled.worst, got.plain.worst, 'the save');
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('window.sensorium.clip with settle: true: the same, frame for frame from ImageData', { timeout: 600000 }, async () => {
  const toBase64 = (frames) => frames.map((f) => Buffer.from(f).toString('base64'));
  const got = await page.evaluate(({ clips, profile, width, height, fps }) => {
    const draw = (frames, settle) => {
      const made = window.sensorium.clip(profile, { settle });
      try {
        return frames.map((text, n) => {
          const rgb = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
          const rgba = new Uint8ClampedArray(width * height * 4);
          for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { rgba[j] = rgb[i]; rgba[j + 1] = rgb[i + 1]; rgba[j + 2] = rgb[i + 2]; rgba[j + 3] = 255; }
          return Uint8ClampedArray.from(made.frame(new ImageData(rgba, width, height), 0.8, {}, { seconds: n / fps }).data);
        });
      } finally {
        made.dispose();
      }
    };
    const worst = ([a, b]) => a.map((frame, n) => {
      let most = 0;
      for (let i = 0; i < frame.length; i++) most = Math.max(most, Math.abs(frame[i] - b[n][i]));
      return most;
    });
    return { settled: worst(clips.map((frames) => draw(frames, true))), plain: worst(clips.map((frames) => draw(frames, false))) };
  }, { clips: [toBase64(rgbFrames(true)), toBase64(rgbFrames(false))], profile: MOVING, width: WIDTH, height: HEIGHT, fps: FPS });
  assertMotionReached(got.settled, got.plain, 'clip');
});

// FX-55: the settle's move is the follow's speed over about half a second.

/**
 * Runs `frames` ({ x, y, flip }) of forest windows at 24 a second through a Session with no effect, asked for the follow, and a
 * settle of the drafts' figures; returns each frame's `rest` and `moved`.
 */
function settleOnForest(frames) {
  return page.evaluate(async (frames) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { createSettle } = await import('./lib/settle.js');
    const { windowAt, W, H } = window.forestWindows;
    const renderer = createRenderer(createGpu(document.createElement('canvas')), () => null);
    const session = new Session(renderer, W, H, [], [], null, 0);
    const settle = createSettle({ build: 3.5, floor: 0.8, swell: 0.12, period: 5 });
    try {
      return frames.map((f, index) => {
        const image = windowAt(f.x, f.y);
        if (f.flip) {
          // The window upside down: its pixels in the other order.
          const turned = new Uint8ClampedArray(image.data.length);
          for (let i = 0; i < image.data.length; i += 4) turned.set(image.data.subarray(i, i + 4), image.data.length - 4 - i);
          image.data.set(turned);
        }
        const seconds = index / 24;
        const out = session.frame(image, [], { index, seconds }, { show: false, follow: true });
        settle.step({ seconds, speed: out.moved.speed, cut: out.moved.cut });
        return { rest: settle.rest, moved: out.moved };
      });
    } finally {
      session.dispose();
    }
  }, frames);
}

test('after a second of a fast pan, 4 seconds of a jitter within 2 pixels of one place let rest climb as 4 seconds held still do, within 0.05', { timeout: 600000 }, async () => {
  // A pan of 22 pixels a frame (about 1 height a second) for a second takes rest to 0; then the window jitters, or holds still.
  let seed = 5;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const pan = Array.from({ length: 25 }, (_, i) => ({ x: 300 + 22 * i, y: 250 }));
  const end = pan.at(-1);
  const jitter = [];
  while (jitter.length < 96) {
    const dx = Math.round(4 * random() - 2);
    const dy = Math.round(4 * random() - 2);
    if (dx * dx + dy * dy <= 4) jitter.push({ x: end.x + dx, y: end.y + dy });
  }
  const shaken = await settleOnForest([...pan, ...jitter]);
  const still = await settleOnForest([...pan, ...jitter.map(() => end)]);
  const from = shaken[24].rest;
  const apart = Math.max(...shaken.map((f, i) => Math.abs(f.rest - still[i].rest)));
  console.log(`# rest at the pan's end ${from.toFixed(3)}; the most the shaken rest differs from the still one ${apart.toFixed(4)}; after 4 seconds ${shaken.at(-1).rest.toFixed(3)} shaken, ${still.at(-1).rest.toFixed(3)} still; the largest speed of the shake from half a second after the pan ${Math.max(...shaken.slice(37).map((f) => f.moved.speed)).toFixed(4)}`);
  assert.ok(from < 0.05, `the pan took rest to ${from}`);
  const worst = Math.max(...shaken.map((f, i) => Math.abs(f.rest - still[i].rest)));
  assert.ok(worst <= 0.05, `the shaken rest differs from the still one by ${worst}`);
  assert.ok(still.at(-1).rest > 0.8, `and both climb (${still.at(-1).rest})`);
});

test('a cut (the window, then the same window upside down) leaves rest at 0.4 of itself', { timeout: 600000 }, async () => {
  const frames = [...Array.from({ length: 12 }, () => ({ x: 500, y: 300 })), { x: 500, y: 300, flip: true }];
  const got = await settleOnForest(frames);
  assert.equal(got[11].rest, 1, 'rest is 1 on a still view');
  assert.equal(got[12].moved.cut, true, 'the follow sees a cut');
  assert.ok(Math.abs(got[12].rest - 0.4) < 1e-12, `rest after the cut is ${got[12].rest}`);
});
