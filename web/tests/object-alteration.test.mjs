// Object alteration (FX-62), a page prototype: things that change while the eyes are shut. Beside what every prototype gets
// (prototype.test.mjs, with `needsBlinks`: unchanged at 0, the same twice, the input at 1 with no blinks), over `room` of
// tools/scenes.py repeated as a still clip at 24 frames a second, seed 7, with blinks after the effect (`every` 4, `uneven`
// 0, `close` 0.3, `shut` 0.5, `closed` 1, `lids` 1), `amount` 1, `keep` 0, `patches` 2:
// 1. `amount` 0 gives the blinks alone, and intensity 0 and a profile with no `blinks` give the input, bit for bit, over
//    12 seconds.
// 2. From the second blink on, every two fully open frames between the same two blinks are the same; the first fully open
//    frame after a blink differs from the last before it by more than 8 levels on average over the square of at least one
//    patch of the new spell, and equals it, bit for bit, outside the zones of both spells' patches; it is the input outside
//    the zones of its own.
// 3. Two draws of the same frames and seed are the same; versions 0 and 1 give frames that differ, and `seen` differs.
// 4. `info.shut` and `info.spell`, read through `seen`: 0 and null with no blinks and for a still; 1 while the lids are fully
//    shut, the same with and without a `closed` list; `spell` one more at each blink.
// 5. A redraw of a spell's first fully shut frame leaves `seen.patches` as they were, and the next new frame takes new ones.
// The main session counts the flashing on its own clips (tools/page_clip.mjs): no test of it here.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Its FX-65 parameters
// (`least`, `smallest`, `largest`, `whole`, each today's at its default) are checked in
// `web/tests/moved-and-misread.test.mjs`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, uv, ROOT } from './support.mjs';
import { ready, pictureArgs } from './pagetools.mjs';
import { ZONE } from '../effects/object-alteration.js';

const BLINKS = { effect: 'blinks', standing: 'guessed', source: 'For a test.', params: { closed: [[0, 0], [1, 1]], every: [[0, 4]], uneven: [[0, 0]], close: [[0, 0.3]], shut: [[0, 0.5]], lids: [[0, 1]] } };
const effect = (amount = [[0, 0], [1, 1]]) => ({ effect: 'object-alteration', standing: 'guessed', source: 'For a test.', params: { amount, keep: [[0, 0]], patches: [[0, 2]] } });
const profileOf = (effects, extra = {}) => ({ format: 1, name: 'object-alteration-check', class: 'test', about: 'Made by a test.', effects, ...extra });
const PROFILE = profileOf([effect(), BLINKS]);
const CLOSED = { light: [[0, 0.03]], arrive: 0.6, effects: [{ effect: 'visual-haze', standing: 'guessed', source: 'For a test.', params: { density: [[0, 0], [1, 0.5]] } }] };

let site, browser, session, room;
before(async () => {
  // tools/scenes.py writes only into the repository: a folder under out/, which git ignores.
  fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
  const folder = fs.mkdtempSync(path.join(ROOT, 'out', 'fx62-test-'));
  try {
    uv(['python', 'tools/scenes.py', folder]);
    room = pictureArgs(readPng(path.join(folder, 'room.png')));
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(600000);
  await ready(session.page);
  await session.page.evaluate((picture) => {
    window.room = new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height);
  }, room);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/**
 * Draws the room as a still clip of `frames` frames at 24 a second through `profile` and returns, for each frame, `seen`
 * ({ shut, spell, patches }) and, where `keep(i, seen)` says so, a hash of its pixels (`sum`) or its pixels (`data`, a
 * base64 string) where `keepData` says so; `input` is true where the frame is the input bit for bit, `same` where it equals
 * `against` (a second profile drawn beside it, with `againstSeeds`).
 */
function drawn(page, { profile, frames, seeds = [7, 9], intensity = 1, version = 0, against = null, againstSeeds = null, data = [] }) {
  return page.evaluate(async ({ profile, frames, seeds, intensity, version, against, againstSeeds, data }) => {
    const tools = await import('./effects/object-alteration.js');
    const image = window.room;
    const options = { allowFlicker: true, version };
    if (seeds) options.seeds = seeds;
    const clip = window.sensorium.clip(profile, options);
    const other = against ? window.sensorium.clip(against, { allowFlicker: true, ...(againstSeeds ? { seeds: againstSeeds } : {}) }) : null;
    const out = [];
    const equal = (a, b) => {
      for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false;
      return true;
    };
    const text = (bytes) => {
      let s = '';
      for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192));
      return btoa(s);
    };
    try {
      for (let i = 0; i < frames; i++) {
        const frame = clip.frame(image, intensity, {}, { seconds: i / 24 });
        const seen = { shut: tools.seen.shut, spell: tools.seen.spell, patches: tools.seen.patches.map((p) => ({ ...p })) };
        let sum = 0;
        for (let k = 0; k < frame.data.length; k += 1) sum = (Math.imul(sum, 31) + frame.data[k]) | 0;
        const row = { seen, sum, input: equal(frame.data, image.data) };
        if (other) row.same = equal(frame.data, other.frame(image, intensity, {}, { seconds: i / 24 }).data);
        if (data.includes(i)) row.data = text(frame.data);
        out.push(row);
      }
    } finally {
      clip.dispose();
      other?.dispose();
    }
    return { width: image.width, height: image.height, frames: out };
  }, { profile, frames, seeds, intensity, version, against, againstSeeds, data });
}

/** The fully open stretches between blinks: for each spell, the frames with `shut` 0 after its lids opened. */
function openFrames(frames) {
  const spans = new Map();
  frames.forEach((f, i) => {
    if (f.seen.shut !== 0 || f.seen.spell === null) return;
    // A frame with shut 0 before its spell's lids began to close belongs to the spell before: the spell number changes at
    // the blink's start, where the view is still open, so take the open frames after the first shut frame of each spell.
    const shutBefore = frames.slice(0, i).some((g) => g.seen.spell === f.seen.spell && g.seen.shut > 0);
    if (!shutBefore) return;
    if (!spans.has(f.seen.spell)) spans.set(f.seen.spell, []);
    spans.get(f.seen.spell).push(i);
  });
  return spans;
}

test('amount 0 gives the blinks alone, and intensity 0 and a profile with no blinks give the input, bit for bit, over 12 seconds', async () => {
  const zero = await drawn(session.page, { profile: profileOf([effect([[0, 0], [1, 0]]), BLINKS]), frames: 288, against: profileOf([BLINKS]), againstSeeds: [9] });
  assert.ok(zero.frames.every((f) => f.same), 'at amount 0 every frame is the blinks\' alone');
  const off = await drawn(session.page, { profile: PROFILE, frames: 288, intensity: 0 });
  assert.ok(off.frames.every((f) => f.input), 'at intensity 0 every frame is the input');
  const alone = await drawn(session.page, { profile: profileOf([effect()]), frames: 288, seeds: [7] });
  assert.ok(alone.frames.every((f) => f.input), 'with no blinks every frame is the input');
  assert.ok(alone.frames.every((f) => f.seen.shut === 0 && f.seen.spell === null && f.seen.patches.length === 0), 'with no blinks shut is 0, spell null and nothing is changed');
});

test('between two blinks the open frames are the same; across a blink a patch changes and nothing outside the zones does', async () => {
  // Blinks start at -0.8, 3.2, 7.2 and 11.2 seconds. The frames up to 11.2 seconds hold spells 0 to 2.
  const frames = 268;
  const first = await drawn(session.page, { profile: PROFILE, frames });
  const spans = openFrames(first.frames);
  assert.ok(spans.has(1) && spans.has(2), `open stretches after spells ${[...spans.keys()]}`);
  for (const spell of [1, 2]) {
    const sums = spans.get(spell).map((i) => first.frames[i].sum);
    assert.ok(sums.length > 48, `${sums.length} open frames after spell ${spell}`);
    assert.ok(sums.every((s) => s === sums[0]), `the open frames after spell ${spell} are not all the same`);
  }
  // The last open frame of spell 0 against the first of spell 1, and the last of spell 1 against the first of spell 2.
  const pairs = [[spans.get(0).at(-1), spans.get(1)[0]], [spans.get(1).at(-1), spans.get(2)[0]]];
  const got = await drawn(session.page, { profile: PROFILE, frames, data: pairs.flat() });
  const { width, height } = got;
  for (const [a, b] of pairs) {
    const before = Buffer.from(got.frames[a].data, 'base64');
    const later = Buffer.from(got.frames[b].data, 'base64');
    const old = got.frames[a].seen.patches;
    const fresh = got.frames[b].seen.patches;
    assert.ok(fresh.length >= 1, 'a blink took a patch');
    // More than 8 levels on average over the square of at least one new patch.
    const means = fresh.map((p) => {
      let sum = 0;
      let n = 0;
      for (let y = Math.max(0, Math.ceil(p.y - p.h)); y <= Math.min(height - 1, Math.floor(p.y + p.h)); y++) {
        for (let x = Math.max(0, Math.ceil(p.x - p.h)); x <= Math.min(width - 1, Math.floor(p.x + p.h)); x++) {
          const k = 4 * (y * width + x);
          for (let c = 0; c < 3; c++) sum += Math.abs(later[k + c] - before[k + c]);
          n += 3;
        }
      }
      return sum / n;
    });
    console.log(`# frames ${a} and ${b}: the mean change over each new patch's square, ${means.map((m) => m.toFixed(1)).join(', ')} levels`);
    assert.ok(Math.max(...means) > 8, `the most a patch changed on average is ${Math.max(...means)} levels`);
    // Bit for bit outside the zones of both spells' patches.
    const zones = [...old, ...fresh];
    let outside = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (zones.some((p) => Math.hypot(x - p.x, y - p.y) < ZONE * p.h + 1)) continue;
        const k = 4 * (y * width + x);
        if (later[k] !== before[k] || later[k + 1] !== before[k + 1] || later[k + 2] !== before[k + 2]) outside += 1;
      }
    }
    assert.equal(outside, 0, `${outside} pixels outside the zones changed`);
    // And the open frame is the input itself outside the zones of its own patches.
    const input = Buffer.from(room.base64, 'base64');
    let changed = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (fresh.some((p) => Math.hypot(x - p.x, y - p.y) < ZONE * p.h + 1)) continue;
        const k = 4 * (y * width + x);
        if (later[k] !== input[k] || later[k + 1] !== input[k + 1] || later[k + 2] !== input[k + 2]) changed += 1;
      }
    }
    assert.equal(changed, 0, `${changed} pixels outside the patches' zones differ from the input`);
  }
});

test('two draws of the same frames and seed are the same; versions 0 and 1 differ', async () => {
  const frames = 110; // past the second blink's lids opening (3.2 + 1.1 seconds)
  const a = await drawn(session.page, { profile: PROFILE, frames });
  const b = await drawn(session.page, { profile: PROFILE, frames });
  assert.deepEqual(a.frames.map((f) => f.sum), b.frames.map((f) => f.sum));
  assert.deepEqual(a.frames.at(-1).seen, b.frames.at(-1).seen);
  const v0 = await drawn(session.page, { profile: PROFILE, frames, seeds: null, version: 0 });
  const v1 = await drawn(session.page, { profile: PROFILE, frames, seeds: null, version: 1 });
  assert.notEqual(v0.frames.at(-1).sum, v1.frames.at(-1).sum, 'versions 0 and 1 give the same frame');
  assert.notDeepEqual(v0.frames.at(-1).seen.patches, v1.frames.at(-1).seen.patches, 'versions 0 and 1 give the same patches');
});

test('info.shut and info.spell: 1 while fully shut, with and without a closed list, the spell one more at each blink, 0 and null for a still', async () => {
  const frames = 288;
  const plain = await drawn(session.page, { profile: PROFILE, frames });
  const closed = await drawn(session.page, { profile: profileOf([effect(), BLINKS], { closed: CLOSED }), frames });
  assert.deepEqual(closed.frames.map((f) => [f.seen.shut, f.seen.spell]), plain.frames.map((f) => [f.seen.shut, f.seen.spell]), 'a closed list changes shut or spell');
  // Fully shut from 0.3 to 0.8 seconds into each blink (starts at -0.8, 3.2, 7.2, 11.2).
  for (const start of [-0.8, 3.2, 7.2, 11.2]) {
    for (let i = Math.ceil((start + 0.32) * 24); i <= Math.floor((start + 0.78) * 24); i++) {
      if (i < 0) continue;
      assert.equal(plain.frames[i].seen.shut, 1, `frame ${i} is not fully shut`);
    }
  }
  assert.equal(plain.frames[0].seen.spell, 0, 'frame 0 is in the first blink');
  const spells = plain.frames.map((f) => f.seen.spell);
  for (let i = 1; i < spells.length; i++) assert.ok(spells[i] === spells[i - 1] || spells[i] === spells[i - 1] + 1, `the spell goes from ${spells[i - 1]} to ${spells[i]}`);
  assert.equal(spells.at(-1), 3, 'four blinks in 12 seconds');
  const still = await session.page.evaluate(async (profile) => {
    const tools = await import('./effects/object-alteration.js');
    const out = await window.sensorium.render(window.room, profile, 1, {}, { allowFlicker: true, seeds: [7, 9] });
    let changed = 0;
    for (let i = 0; i < out.data.length; i++) if (out.data[i] !== window.room.data[i]) changed += 1;
    return { shut: tools.seen.shut, spell: tools.seen.spell, changed };
  }, PROFILE);
  assert.deepEqual(still, { shut: 0, spell: null, changed: 0 });
});

test('a redraw of a spell\'s first fully shut frame keeps the patches, and the next new frame takes new ones', async () => {
  const got = await session.page.evaluate(async (profile) => {
    const tools = await import('./effects/object-alteration.js');
    const copy = () => tools.seen.patches.map((p) => ({ ...p }));
    const image = window.room;
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [7, 9] });
    try {
      let i = 0;
      let last = null;
      // Up to the frame before spell 1's first fully shut frame.
      for (;; i++) {
        const probe = { shut: 0, spell: null };
        clip.frame(image, 1, {}, { seconds: i / 24 });
        Object.assign(probe, { shut: tools.seen.shut, spell: tools.seen.spell });
        if (probe.spell === 1 && probe.shut >= 0.999) break;
        last = copy();
      }
      return { first: i, last };
    } finally {
      clip.dispose();
    }
  }, PROFILE);
  // A fresh clip drawn to the frame before, then that frame as a redraw, then as a new frame.
  const result = await session.page.evaluate(async ({ profile, first }) => {
    const tools = await import('./effects/object-alteration.js');
    const copy = () => tools.seen.patches.map((p) => ({ ...p }));
    const image = window.room;
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [7, 9] });
    try {
      for (let i = 0; i < first; i++) clip.frame(image, 1, {}, { seconds: i / 24 });
      const held = copy();
      clip.frame(image, 1, {}, { seconds: first / 24, repeat: true });
      const redrawn = { shut: tools.seen.shut, spell: tools.seen.spell, patches: copy() };
      clip.frame(image, 1, {}, { seconds: first / 24 });
      return { held, redrawn, taken: copy() };
    } finally {
      clip.dispose();
    }
  }, { profile: PROFILE, first: got.first });
  assert.equal(result.redrawn.shut, 1);
  assert.equal(result.redrawn.spell, 1);
  assert.deepEqual(result.redrawn.patches, result.held, 'the redraw changed the patches');
  assert.deepEqual(result.held, got.last, 'the frame before the spell held the patches of the spell before');
  assert.notDeepEqual(result.taken, result.held, 'the new frame took no new patches');
});

test('no console errors or failed requests while object alteration was drawn', () => {
  assert.deepEqual(session.problems, []);
});
