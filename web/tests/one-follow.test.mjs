// One follow a frame (WB-52). Every call of a follow's `at` (lib/follow.js) draws a small picture and reads it back, which
// holds the page for about 10 to 12 ms on the owner's card (reply 056). The session keeps one follow (lib/render.js), and
// the six effects that stick a thing to the scene take its answer, `info.moved`, and keep none of their own. Over windows of
// docs/images/forest.png that move by (8, 3) a frame (followtools.mjs), scaled to 480 by 270 for the drafts:
// 1. Over ten frames, each of the five drafts of web/profiles/ at intensity 1 adds at most one to `followReads` a frame,
//    `ketamine-draft` adds none, and the deliriant draft, which names all six and `drifting`, adds exactly one.
// 2. Behind closed eyes nothing follows: a profile whose `closed` list names `apparitions` and whose open list names no
//    effect that follows adds nothing to the count, while the closed picture is drawn.
// 3. The deliriant draft at 1 drawn twice over the same frames gives the same pixels.
// 4. The timing (`Session.frame`'s `timing`): `follow` above 0 on every frame of the deliriant draft, exactly 0 for
//    `ketamine-draft`.
// 5. `object-alteration` and `peripheral-information-misinterpretation` keep what they drew on the scene while the camera
//    pans, within 2 pixels, at 960 by 540: a bent thing taken at the second blink, over the second after it, and the first
//    misreading over its frames.
// 6. `info.moved.cuts` counts the cuts to another picture: 0 before one, 1 from its very frame on, the same at a redraw of that
//    frame, and counted for an effect that was off when the cut came.
// The pan tests of `apparitions`, `long-shadows`, `projections` and `twitches` are in their own files, through the session.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';

const DRAFTS = ['deliriants', 'dmt', 'lsd', 'psilocybin', 'ketamine'];
const draft = (name) => JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}-draft.json`), 'utf8'));

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(900000);
  await ready(session.page);
  await installForest(session.page);
  await session.page.evaluate(() => {
    // A window of the forest at (x, y), scaled to `width` by `height` (960 by 540 as it is).
    window.panAt = (x, y, width = 960, height = 540) => {
      const image = window.forestWindows.windowAt(x, y);
      if (width === image.width && height === image.height) return image;
      const from = document.createElement('canvas');
      from.width = image.width;
      from.height = image.height;
      from.getContext('2d').putImageData(image, 0, 0);
      const to = document.createElement('canvas');
      to.width = width;
      to.height = height;
      const context = to.getContext('2d', { willReadFrequently: true });
      context.imageSmoothingQuality = 'high';
      context.drawImage(from, 0, 0, width, height);
      return context.getImageData(0, 0, width, height);
    };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/**
 * Draws `frames` windows of the forest moving by (8, 3) a frame, at 480 by 270, through `profile` at `intensity`, at 24 a
 * second from `start` seconds. Returns the follow's reads each frame added, a hash of each frame's pixels, each frame's
 * timing (`Session.frame`'s, asked for by a wrapper of the session's `frame`) and the closed pictures drawn.
 */
function drawPan(page, profile, { frames = 10, intensity = 1, start = 5 } = {}) {
  return page.evaluate(async ({ profile, frames, intensity, start }) => {
    const { followReads } = await import('./lib/follow.js');
    const { Session, closedCounts } = await import('./lib/render.js');
    const original = Session.prototype.frame;
    const timings = [];
    Session.prototype.frame = function frame(image, values, info, options = {}) {
      const timing = {};
      const out = original.call(this, image, values, info, { ...options, timing });
      timings.push(timing);
      return out;
    };
    const clip = window.sensorium.clip(profile, { allowFlicker: true });
    const reads = [];
    const sums = [];
    const pictures = closedCounts.pictures;
    try {
      for (let i = 0; i < frames; i++) {
        const image = window.panAt(300 + 8 * i, 200 + 3 * i, 480, 270);
        const before = followReads.count;
        const out = clip.frame(image, intensity, {}, { seconds: start + i / 24 });
        reads.push(followReads.count - before);
        let sum = 0;
        for (let k = 0; k < out.data.length; k++) sum = (Math.imul(sum, 31) + out.data[k]) | 0;
        sums.push(sum);
      }
    } finally {
      clip.dispose();
      Session.prototype.frame = original;
    }
    return { reads, sums, timings, closedPictures: closedCounts.pictures - pictures };
  }, { profile, frames, intensity, start });
}

for (const name of DRAFTS) {
  test(`the ${name} draft at 1 reads the follow's small picture back at most once a frame`, async () => {
    const got = await drawPan(session.page, draft(name));
    console.log(`# ${name}-draft: reads a frame ${got.reads.join(' ')}; the follow's ms ${got.timings.map((t) => t.follow.toFixed(1)).join(' ')}`);
    assert.ok(got.reads.every((n) => n <= 1), `${name}: ${got.reads}`);
    if (name === 'ketamine') assert.ok(got.reads.every((n) => n === 0), `ketamine reads the follow: ${got.reads}`);
    if (name === 'deliriants') assert.ok(got.reads.every((n) => n === 1), `the deliriant draft, which names all six and drifting: ${got.reads}`);
    assert.equal(got.timings.length, 10, 'a timing each frame');
    for (const timing of got.timings) for (const key of ['draw', 'follow', 'count', 'read']) assert.ok(Number.isFinite(timing[key]), `${name}: the timing's ${key} is ${timing[key]}`);
    if (name === 'ketamine') assert.ok(got.timings.every((t) => t.follow === 0), 'ketamine: the follow\'s time is 0');
    if (name === 'deliriants') assert.ok(got.timings.every((t) => t.follow > 0), 'deliriants: the follow\'s time is above 0');
  });
}

test('the deliriant draft at 1 draws the same pixels twice over the same panning frames', async () => {
  const one = await drawPan(session.page, draft('deliriants'));
  const two = await drawPan(session.page, draft('deliriants'));
  assert.deepEqual(two.sums, one.sums);
  assert.ok(new Set(one.sums).size > 1, 'the frames differ from one another');
});

test('behind closed eyes nothing follows: a closed list of apparitions under an open list with no follower adds no read', async () => {
  const deliriants = draft('deliriants');
  const apparitions = deliriants.closed.effects.find((e) => e.effect === 'apparitions');
  assert.ok(apparitions, 'the deliriant draft\'s closed list has apparitions');
  const profile = {
    format: 1,
    name: 'one-follow-closed',
    class: 'test',
    about: 'Made by a test.',
    effects: [
      { effect: 'contrast', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 0.3]] } },
      { effect: 'blinks', standing: 'guessed', source: 'For a test.', params: { closed: [[0, 0], [1, 1]], every: [[0, 2]], uneven: [[0, 0]], close: [[0, 0.1]], shut: [[0, 12]], lids: [[0, 1]] } },
    ],
    closed: { light: [[0, 0.05]], arrive: 0.6, effects: [apparitions] },
  };
  const got = await drawPan(session.page, profile, { frames: 10, start: 2 });
  assert.ok(got.closedPictures >= 5, `the closed picture was drawn ${got.closedPictures} times`);
  assert.deepEqual(got.reads, Array(10).fill(0));
});

/** The six effects' own test profiles: one effect and, for `object-alteration`, the blinks after it. */
const OBJECT = {
  format: 1, name: 'one-follow-object', class: 'test', about: 'Made by a test.',
  effects: [
    { effect: 'object-alteration', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]], keep: [[0, 0]], patches: [[0, 2]] } },
    { effect: 'blinks', standing: 'guessed', source: 'For a test.', params: { closed: [[0, 0], [1, 1]], every: [[0, 4]], uneven: [[0, 0]], close: [[0, 0.3]], shut: [[0, 0.5]], lids: [[0, 1]] } },
  ],
};
const PERIPHERAL = {
  format: 1, name: 'one-follow-peripheral', class: 'test', about: 'Made by a test.',
  effects: [{ effect: 'peripheral-information-misinterpretation', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]], every: [[0, 3]], hold: [[0, 3]], clear: [[0, 0.25]] } }],
};

/** Draws `frames` windows of the forest at 960 by 540 moving by (a, b) a frame, at 24 a second from 0, and returns each
 *  frame's `seen` of `module` and the seconds. */
function seenOverPan(page, profile, module, { a, b, frames }) {
  return page.evaluate(async ({ profile, module, a, b, frames }) => {
    const tools = await import(`./effects/${module}.js`);
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: profile.effects.map((_, i) => 7 + i) });
    const out = [];
    try {
      for (let i = 0; i < frames; i++) {
        clip.frame(window.panAt(200 + a * i, 200 + b * i), 1, {}, { seconds: i / 24 });
        out.push(JSON.parse(JSON.stringify(tools.seen)));
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, { profile, module, a, b, frames });
}

test('object-alteration: a thing bent at a blink while the camera pans stays on the scene for a second after, within 2 pixels', async () => {
  const a = 5;
  const b = 2;
  const seen = await seenOverPan(session.page, OBJECT, 'object-alteration', { a, b, frames: 140 });
  // The second blink (spell 1, about 4 seconds in), taken while the window moves; the first is at the clip's first frame.
  const taken = seen.findIndex((s) => s.spell === 1 && s.shut >= 0.999 && s.patches.length > 0);
  assert.ok(taken > 0, 'no patch was taken at the second blink');
  const span = seen.slice(taken, taken + 24);
  assert.ok(span.every((s) => s.spell === 1 && s.patches.length === seen[taken].patches.length), 'the patches were kept a second');
  let most = 0;
  span.forEach((s, j) => {
    const i = taken + j;
    s.patches.forEach((p, k) => {
      const first = seen[taken].patches[k];
      most = Math.max(most, Math.hypot(p.x + a * i - (first.x + a * taken), p.y + b * i - (first.y + b * taken)));
    });
  });
  console.log(`# taken at frame ${taken}, ${seen[taken].patches.length} patches; over the next 24 frames moved at most ${most.toFixed(2)} pixels against the scene`);
  assert.ok(most <= 2, `a patch moved ${most} pixels against the scene`);
});

test('peripheral-information-misinterpretation: a misreading while the camera pans stays on the scene, within 2 pixels', async () => {
  const a = 6;
  const b = 2;
  const seen = await seenOverPan(session.page, PERIPHERAL, 'peripheral-information-misinterpretation', { a, b, frames: 96 });
  const drawn = seen.map((s, i) => ({ i, d: s.drawn })).filter((f) => f.d);
  assert.ok(drawn.length >= 12, `a misreading was drawn on ${drawn.length} frames`);
  const first = drawn[0];
  const same = drawn.filter((f) => f.d.number === first.d.number);
  assert.ok(same.length >= 12, `the first misreading was drawn on ${same.length} frames`);
  const most = Math.max(...same.map((f) => Math.hypot(f.d.x + a * f.i - (first.d.x + a * first.i), f.d.y + b * f.i - (first.d.y + b * first.i))));
  console.log(`# misreading ${first.d.number} drawn on ${same.length} frames from ${first.i}; moved at most ${most.toFixed(2)} pixels against the scene`);
  assert.ok(most <= 2, `the misreading moved ${most} pixels against the scene`);
});

// FX-71: `chain` (lib/render.js) hands each effect the frame as it came in, `source`, beside `input`.
test('each effect is given the frame as it came in, as source, beside what the effects before it made', async () => {
  const got = await session.page.evaluate(async () => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const contrast = (await import('./effects/contrast.js')).default;
    const projections = (await import('./effects/projections.js')).default;
    const seen = [];
    const spy = (module) => ({
      ...module,
      create(gpu, options) {
        const instance = module.create(gpu, options);
        return {
          observe: instance.observe ? (args) => instance.observe(args) : undefined,
          dispose: () => instance.dispose?.(),
          apply(args) { seen.push({ name: module.name, source: args.source, input: args.input }); return instance.apply(args); },
        };
      },
    });
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: [spy(contrast), spy(projections)], gpu: createGpu(document.createElement('canvas')) }).public;
    const profile = {
      format: 1, name: 'chain', class: 'test', about: 'Made by a test.',
      effects: [
        { effect: 'contrast', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 0.8]] } },
        { effect: 'projections', standing: 'guessed', source: 'For a test.', params: { panels: [[0, 0], [1, 1]] } },
      ],
    };
    const image = window.forestWindows.windowAt(0, 0);
    const clip = api.clip(profile, { seeds: [7, 7] });
    try { clip.frame(image, 1, {}, { seconds: 1 }); } finally { clip.dispose(); }
    const [first, second] = seen;
    return {
      names: seen.map((s) => s.name),
      firstSame: Boolean(first.source) && first.source === first.input,
      secondSource: Boolean(second.source) && second.source === first.source,
      secondInput: second.input !== second.source,
    };
  });
  assert.deepEqual(got.names, ['contrast', 'projections']);
  assert.ok(got.firstSame, 'the first effect\'s source is not its input');
  assert.ok(got.secondSource, 'the second effect\'s source is not the frame as it came in');
  assert.ok(got.secondInput, 'the second effect\'s input is the frame as it came in, and not what the first made');
});

test('no console errors or failed requests', () => {
  assert.deepEqual(session.problems, []);
});

test('6. an effect is told how many cuts the run has had, from the frame of the cut on, though it was off when the cut came', { timeout: 300000 }, async () => {
  const told = await session.page.evaluate(() => {
    const seen = [];
    window.sensorium.register(
      { name: 'test-cuts', params: [{ name: 'on', low: 0, high: 1, default: 0, strength: true }] },
      {
        follows: true,
        create(gpu) {
          const program = gpu.program('test-cuts', 'uniform sampler2D uImage; out vec4 outColour; void main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }');
          return { apply({ input, output, info }) { seen.push(info.moved.cuts); gpu.pass({ program, inputs: { uImage: input }, target: output }); }, dispose() {} };
        },
      },
    );
    const profile = { format: 1, name: 'cuts', class: 'test', about: 'Made by a test.', effects: [{ effect: 'test-cuts', standing: 'guessed', source: 'a test', params: { on: [[0, 0], [1, 1]] } }] };
    const upside = (image) => {
      const out = new ImageData(image.width, image.height);
      const row = image.width * 4;
      for (let y = 0; y < image.height; y++) out.data.set(image.data.subarray(y * row, (y + 1) * row), (image.height - 1 - y) * row);
      return out;
    };
    const one = window.panAt(500, 300);
    const other = upside(one);
    const runs = {};
    for (const [name, frames] of Object.entries({
      cut: [[one, 1], [one, 1], [other, 1], [other, 1, true], [other, 1], [one, 1]],
      away: [[one, 1], [other, 0], [other, 1]],
    })) {
      seen.length = 0;
      const clip = window.sensorium.clip(profile, { allowFlicker: true });
      let k = -1;
      for (const [image, level, repeat = false] of frames) {
        if (!repeat) k += 1;
        clip.frame(image, level, {}, { seconds: k / 24, repeat });
      }
      clip.dispose();
      runs[name] = [...seen];
    }
    return runs;
  });
  assert.deepEqual(told.cut, [0, 0, 1, 1, 1, 2], 'none before the cut, one from its frame on, and one more for the next');
  assert.deepEqual(told.away, [0, 1], 'an effect that was off at the cut is told of it when it comes on');
});
