// WB-10: the guard on the frames of `clip(profile, { guard: true })`, counted by the package (`sensorium.flash.count`,
// through guardcount.py) on the block luminance the page returned. The made-up effect (guardtools.mjs) flashes by design:
// a flat grey is multiplied by 0.5 and by 1 in turn. These clips are only counted. No frame of them is shown to a person,
// and the page here draws them on a canvas that nobody looks at.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { registerSquare, squareProfile, installGuarded, pythonCount, secondsOf } from './guardtools.mjs';

const ketamine = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/ketamine.json'), 'utf8'));
const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('guard-clip');
  site = await serve();
  browser = await launch();
  // The init script counts the blend pass: the shader that has `uDamp` is the guard's blend, and each pass sets that uniform once.
  session = await openPage(browser, site, {
    init: () => {
      const locations = new WeakSet();
      window.__blendPasses = 0;
      const find = WebGL2RenderingContext.prototype.getUniformLocation;
      WebGL2RenderingContext.prototype.getUniformLocation = function (program, name) {
        const found = find.call(this, program, name);
        if (found && name === 'uDamp') locations.add(found);
        return found;
      };
      const set = WebGL2RenderingContext.prototype.uniform1f;
      WebGL2RenderingContext.prototype.uniform1f = function (location, value) {
        if (location && locations.has(location)) window.__blendPasses += 1;
        return set.call(this, location, value);
      };
    },
  });
  await ready(session.page);
  await registerSquare(session.page);
  await installGuarded(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const drive = (args) => session.page.evaluate((a) => window.__guarded(a), args);
const counted = (got) => pythonCount(folder, got.frames.map((f) => f.blocks), got.frames.map((f) => f.seconds));
const wave = (hz) => squareProfile(`wave${hz}`, { hz });
const TEN = secondsOf(300); // 10 seconds at 30 frames a second

test('4 flashes a second: without the guard the count is 3.5 or more, with it under 3 over the whole clip of 10 seconds', async () => {
  const without = counted(await drive({ profile: wave(4), times: TEN, guard: false }));
  const guarded = await drive({ profile: wave(4), times: TEN, guard: true });
  const gotWith = counted(guarded);
  console.log(`# 4 a second: without ${without.worst_block} (at ${without.worst_block_at.toFixed(2)}), with ${gotWith.worst_block} (at ${gotWith.worst_block_at.toFixed(2)}), acts ${guarded.acts.map((a) => a.toFixed(2))}, stay ${guarded.stay}`);
  assert.ok(without.worst_block >= 3.5, `without the guard: ${without.worst_block}`);
  assert.ok(without.over && without.over_area);
  assert.ok(gotWith.worst_block < 3, `with the guard: ${gotWith.worst_block}`);
  assert.equal(gotWith.over, false);
  assert.equal(guarded.frames.length, 300);
});

test('2 flashes a second: d drops below 1 at least once, and the clip stays below 3', async () => {
  const got = await drive({ profile: wave(2), times: TEN, guard: true });
  const count = counted(got);
  console.log(`# 2 a second: with the guard ${count.worst_block}, lowest d ${Math.min(...got.frames.map((f) => f.damp))}, acts ${got.acts.map((a) => a.toFixed(2))}`);
  assert.ok(got.frames.some((f) => f.damp < 1), 'the guard acts');
  assert.ok(count.worst_block < 3, `the clip stays below 3: ${count.worst_block}`);
});

test('10 and 15 flashes a second (15 is the most a clip of 30 frames a second carries): the clip stays below 3 with the guard', async () => {
  for (const hz of [10, 15]) {
    const without = counted(await drive({ profile: wave(hz), times: TEN, guard: false }));
    const got = await drive({ profile: wave(hz), times: TEN, guard: true });
    const count = counted(got);
    console.log(`# ${hz} a second: without ${without.worst_block}, with ${count.worst_block} (at ${count.worst_block_at.toFixed(2)}), acts ${got.acts.map((a) => a.toFixed(2))}`);
    assert.ok(without.worst_block >= hz - 0.5, `without the guard: ${without.worst_block}`);
    assert.ok(count.worst_block < 3, `${hz} a second with the guard: ${count.worst_block}`);
  }
});

test('8 flashes a second: measured, and not asserted', async () => {
  const without = counted(await drive({ profile: wave(8), times: TEN, guard: false }));
  const got = await drive({ profile: wave(8), times: TEN, guard: true });
  const count = counted(got);
  console.log(`# 8 a second: without ${without.worst_block}, with ${count.worst_block} (at ${count.worst_block_at.toFixed(2)}), over ${count.over}, acts ${got.acts.map((a) => a.toFixed(2))}`);
  assert.ok(Number.isFinite(count.worst_block));
});

test('what is drawn is the input mixed with the render by d: input + d * (render - input), at every frame, on the sRGB numbers', async () => {
  const plain = await drive({ profile: wave(4), times: TEN, guard: false });
  const guarded = await drive({ profile: wave(4), times: TEN, guard: true });
  const input = 128;
  let part = 0;
  let worst = 0;
  guarded.frames.forEach((frame, i) => {
    const render = plain.frames[i].pixel; // the render of the same frame, drawn with no guard: 64 or 128
    const wanted = input + frame.damp * (render - input);
    worst = Math.max(worst, Math.abs(frame.pixel - wanted));
    if (frame.damp > 0 && frame.damp < 1 && render !== input) part += 1;
    if (frame.damp === 0) assert.equal(frame.pixel, input, 'at d 0 the input is what is drawn');
    assert.equal(frame.inputBlock > 0, true);
  });
  console.log(`# blend: largest difference from the formula ${worst} levels, over ${part} frames drawn part-way`);
  assert.ok(part >= 10, `${part} frames drawn part-way in a dark phase`);
  assert.ok(worst <= 1, `the largest difference from the formula is ${worst} levels`);
  assert.ok(guarded.frames.some((f) => f.damp === 0));
  assert.ok(guarded.frames.every((f) => typeof f.damp === 'number' && f.hasBlocks), 'each frame carries d beside blocks');
});

test('the output\'s blocks are taken from the blended picture and the input\'s are the frame\'s own', async () => {
  const guarded = await drive({ profile: wave(4), times: TEN, guard: true });
  const grey = guarded.frames[0].inputBlock;
  assert.ok(guarded.frames.every((f) => f.inputBlock === grey), 'the input is one flat grey in every frame');
  const atZero = guarded.frames.filter((f) => f.damp === 0);
  assert.ok(atZero.length > 30);
  for (const f of atZero) assert.ok(Math.abs(f.blocks[0] - grey) < 1e-6, 'at d 0 the output is the input\'s blocks');
});

test('a profile that does not flash, on a video that does not flash: the same pixels with the guard on and off, bit for bit, and d stays 1', async () => {
  for (const [name, profile] of [['ketamine', ketamine], ['example', example]]) {
    const times = secondsOf(24);
    const off = await drive({ profile, times, guard: false, moving: true, intensity: 0.7 });
    const on = await drive({ profile, times, guard: true, moving: true, intensity: 0.7 });
    assert.equal(off.frames.length, 24);
    off.frames.forEach((frame, i) => {
      assert.deepEqual(on.frames[i].data, frame.data, `${name}: frame ${i} has the same bytes`);
      assert.deepEqual(on.frames[i].blocks, frame.blocks, `${name}: frame ${i} has the same blocks`);
      assert.equal(on.frames[i].damp, 1);
    });
    assert.deepEqual(on.acts, []);
    assert.equal(on.stay, false);
  }
});

test('a video that flashes by itself with nothing acting on it: the guard says so and does not act, and the pixels are the input\'s', async () => {
  // Greys of 0.25 and 0.75 in sRGB, 4 cycles a second, through a profile at intensity 0.
  const greys = TEN.map((t) => (Math.floor(t * 2 * 4 + 1e-9) % 2 ? 191 : 64));
  const got = await drive({ profile: example, times: TEN, greys, guard: true, intensity: 0 });
  assert.ok(got.frames.some((f) => f.videoFlash), 'the guard knows the video itself flashes');
  assert.ok(got.frames.every((f) => f.damp === 1), 'and does not act');
  assert.deepEqual(got.acts, []);
  const count = counted(got);
  assert.ok(count.worst_block >= 3.5, `the clip flashes by itself: ${count.worst_block}`);
  // A steady video does not say so.
  const steady = await drive({ profile: example, times: TEN, guard: true, intensity: 0 });
  assert.ok(steady.frames.every((f) => !f.videoFlash));
});

test('clip is the reference path: without `guard` its frames have no d, and nothing changes; `guard: true` turns blocks on', async () => {
  const plain = await drive({ profile: wave(4), times: secondsOf(10), guard: false, blocks: false });
  assert.ok(plain.frames.every((f) => f.damp === 1 && !f.hasBlocks), 'no d and no blocks without the options');
  const guarded = await drive({ profile: wave(4), times: secondsOf(10), guard: true, blocks: false });
  assert.ok(guarded.frames.every((f) => f.hasBlocks && f.blocks.length === 576), 'the guard turns blocks on');
  // The same render with and without the guard before it acts: the same bytes.
  assert.deepEqual(guarded.frames.map((f) => f.pixel), plain.frames.map((f) => f.pixel));
});

const countedAt = (got, times) => pythonCount(folder, got.frames.map((f) => f.blocks), times);
const drawnSeconds = (frames) => Array.from({ length: frames }, (_, i) => i / 30);

// The reviewer's four cases: a visitor drags the position slider, and the page tells the guard (`jump`) at each landed move, which
// is a new frame whose second is not the last one's plus a frame. Counted on the drawn frames in the order they were drawn.
for (const [hz, by] of [[4, 0.5], [8, 0.5], [4, -0.4], [8, -0.4]]) {
  test(`scrubbing does not get round the guard: ${hz} a second, the position moved by ${by} seconds every 6 drawn frames: it acts, and the count of the drawn frames is under 3`, async () => {
    const start = by < 0 ? 100 : 0;
    const times = [];
    const jumps = [];
    for (let i = 0, t = start; i < 300; i++) {
      if (i > 0 && i % 6 === 0) { t += by; jumps.push(i); } else if (i > 0) t += 1 / 30;
      times.push(t);
    }
    // The made-up effect's wave runs on the drawn frames here (`drawn`), so that it flashes `hz` times a second of drawn time
    // whatever the video's seconds do.
    const profile = squareProfile(`scrub${hz}`, { hz, drawn: 1 });
    const got = await drive({ profile, times, jumps, guard: true });
    const without = countedAt(await drive({ profile, times, jumps, guard: false }), drawnSeconds(300));
    const count = countedAt(got, drawnSeconds(300));
    console.log(`# scrub ${hz} a second by ${by}: without ${without.worst_block}, with ${count.worst_block}, acts ${got.acts.length}`);
    assert.ok(without.worst_block >= hz - 0.5, 'the source flashes');
    assert.ok(got.acts.length >= 1, `${got.acts.length} acts`);
    assert.ok(count.worst_block < 3, `the count of the drawn frames is ${count.worst_block}`);
  });
}

test('an effect that flashes only in a fifth of the frame, 4 times a second, is softened too, and the clip is counted below 3', async () => {
  const profile = squareProfile('fifth', { hz: 4, part: 0.2 });
  const without = counted(await drive({ profile, times: TEN, guard: false }));
  const got = await drive({ profile, times: TEN, guard: true });
  const count = counted(got);
  console.log(`# a fifth of the frame at 4 a second: without ${without.worst_block} (share ${without.worst_share}), with ${count.worst_block}, acts ${got.acts.map((a) => a.toFixed(2))}`);
  assert.ok(without.worst_block >= 3.5, 'a block flashes 4 times a second');
  assert.ok(without.worst_share < 0.25 && without.worst_share > 0.1, `about a fifth of the blocks: ${without.worst_share}`);
  assert.ok(got.acts.length >= 1, 'it acts, though the area rule is not met');
  assert.ok(count.worst_block < 3, `with the guard ${count.worst_block}`);
});

for (const size of [[64, 36], [17, 61], [1, 9], [33, 1]]) {
  test(`the blend, every byte, on a moving gradient of ${size.join(' by ')}: input + d * (render - input) within a level`, async () => {
    const [width, height] = size;
    const args = { profile: wave(4), times: secondsOf(120), moving: true, size };
    const plain = await drive({ ...args, guard: false });
    const guarded = await drive({ ...args, guard: true });
    let worst = 0;
    let part = 0;
    guarded.frames.forEach((f, i) => {
      if (f.damp > 0 && f.damp < 1) part += 1;
      for (let p = 0; p < width * height; p++) {
        const x = p % width;
        const y = Math.floor(p / width);
        for (let c = 0; c < 3; c++) {
          const input = (x * 3 + y * 2 + i * 5 + c * 40) % 256;
          const render = plain.frames[i].data[p * 4 + c];
          worst = Math.max(worst, Math.abs(f.data[p * 4 + c] - (input + f.damp * (render - input))));
        }
      }
    });
    console.log(`# blend ${size}: largest difference ${worst.toFixed(3)} levels over ${part} part-way frames`);
    assert.ok(part >= 10, `${part} frames part-way`);
    assert.ok(worst <= 1, `the largest difference from the formula is ${worst}`);
  });
}

test('with d at 1 the blend pass is not run, and with d below 1 it is run once a frame', async () => {
  const passes = () => session.page.evaluate(() => window.__blendPasses);
  const before = await passes();
  const quiet = await drive({ profile: ketamine, times: secondsOf(12), guard: true, moving: true, intensity: 0.7 });
  assert.ok(quiet.frames.every((f) => f.damp === 1));
  assert.equal(await passes(), before, 'a guard that never acts runs no blend pass');
  const noGuard = await drive({ profile: wave(4), times: secondsOf(60), guard: false });
  assert.equal(await passes(), before, 'with no guard, none');
  assert.ok(noGuard.frames.length === 60);
  const acting = await drive({ profile: wave(4), times: secondsOf(60), guard: true });
  const part = acting.frames.filter((f) => f.damp < 1).length;
  assert.ok(part > 10, `${part} frames drawn with d below 1`);
  assert.equal(await passes() - before, part, 'one blend pass for each frame drawn with d below 1, and none for the others');
});

test('a time that is no time is refused by clip before the guard sees it: the guard\'s clock stays a number', async () => {
  const got = await session.page.evaluate((profile) => {
    const made = window.sensorium.clip(profile, { allowFlicker: true, guard: true });
    const image = () => { const b = new Uint8ClampedArray(8 * 8 * 4).fill(128); return new ImageData(b, 8, 8); };
    const out = { refused: [] };
    try {
      made.frame(image(), 1, {}, { seconds: 0 });
      for (const bad of [NaN, -1, Infinity]) {
        try { made.frame(image(), 1, {}, { seconds: bad }); out.refused.push(false); } catch (error) { out.refused.push(/seconds/.test(error.message)); }
      }
      out.clock = made.guard.clock;
      const next = made.frame(image(), 1, {}, { seconds: 1 / 30 });
      out.clockAfter = made.guard.clock;
      out.damp = next.damp;
    } finally {
      made.dispose();
    }
    return out;
  }, wave(4));
  assert.deepEqual(got.refused, [true, true, true]);
  assert.equal(got.clock, 0);
  assert.ok(Number.isFinite(got.clockAfter) && got.damp === 1);
});

test('no console errors, and no request leaves the page', async () => {
  assert.deepEqual(session.problems, []);
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
});
