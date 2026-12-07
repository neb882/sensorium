// FX-51: a profile's `settle` in the page's saved video (lib/save-video.js, `drawAll`), which the page's live play shares
// (app.js, `renderClipFrame`). A short clip made here (a lit pattern drawn in code that pans for 6 frames and then rests, 160
// by 90, 24 frames) goes through `saveVideo`, and the frames handed to its `onFrame` are compared. Nothing here is shown to a
// person. The arithmetic of the settle is held in settle.test.mjs, and the loaders' refusals in profile.test.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { encodeClip } from './savetools.mjs';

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
