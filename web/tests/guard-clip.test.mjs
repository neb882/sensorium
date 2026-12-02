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

const ketamine = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/ketamine.json'), 'utf8'));
const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('guard-clip');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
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

test('8 flashes a second: measured, and not asserted: a fall over a quarter of a second does not hold fast sources', async () => {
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

test('no console errors, and no request leaves the page', async () => {
  assert.deepEqual(session.problems, []);
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
});
