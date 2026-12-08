// Things moved and things misread are seen (FX-65), in the deliriant draft (web/profiles/deliriants-draft.json), read from
// the draft's own entries so that the test follows the draft. Every figure here is guessed.
// 1. Moved, measured. Over a made wall with a framed picture, a door and a rail at its foot, 640 by 360 and 1280 by 720,
//    through the draft's drifting, its blur, `object-alteration` and `blinks` (the draft's values and order), a still clip
//    at 24 frames a second with seeds 3, 5, 7 and 9: a second after the first blink reopens, the frame differs from the same
//    frame drawn with `object-alteration`'s `amount` at 0 by at least LEAST_MOVED levels on average over the zone (1.6
//    half-sides, `seen.patches`) of at least one patch, and is the same outside every zone. With the draft's values of
//    2026-12-07 (tilt 6, stretch 0.08, shift 0.03, a third at least, squares up to 0.22, the score of FX-62) the most was
//    about 3.4 levels.
// 2. Misread, measured. Over a made scene with a near-black doorway in a dark wall and a dark box on a lighter wall, 640 by
//    360, through the draft's dimming (`brightness-alteration`), its dark edge and the misreading, in the draft's order (the misreading after the dark edge since FX-65), a
//    still clip with seeds 3, 5 and 7, at 3 seconds (the first misreading whole), once as a head and shoulders (`legs` 0) and
//    once as a spider (`legs` 1): the shape's pixels are those that differ from the same frame drawn with the misreading's
//    `amount` at 0. Their median light (Rec. 709 weights over the 0 to 255 levels) is below that of the same pixels in the
//    frame at `amount` 0 by at least DARKER levels; none is in the doorway or within MARGIN of the height of the top or bottom
//    border. With the draft's placing of 2026-12-07 the head and shoulders stood on the top border over the dark wall, 8
//    levels darker.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { ZONE } from '../effects/object-alteration.js';

/** The least mean difference over one patch's zone, in levels (guessed). */
const LEAST_MOVED = 10;
/** How much darker the shape's median is than its ground's, in levels (guessed; the order asks no less than 10). */
const DARKER = 12;
/** No pixel of a shape this near the top or bottom border, a part of the height (guessed; the draft's `margin` is 0.03). */
const MARGIN = 0.025;

const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
const entry = (name) => structuredClone(draft.effects.find((e) => e.effect === name));
const profileOf = (effects) => ({ format: 1, name: 'moved-and-misread-check', class: 'test', about: 'Made by a test.', effects });
/** `list` with `name`'s parameters `values` set to flat curves. */
const withValues = (list, name, values) => list.map((e) => (e.effect === name ? { ...e, params: { ...e.params, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [[0, v]]])) } } : e));
/** The effects in the draft's own order. */
const inOrder = (names) => draft.effects.filter((e) => names.includes(e.effect)).map((e) => entry(e.effect));

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(900000);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** Decodes a base64 string of RGBA bytes. */
const bytesOf = (text) => Buffer.from(text, 'base64');

test('moved, measured: a second after a blink one thing differs by 10 levels over its zone, at 360 and 720 lines, and nothing outside', async () => {
  const list = inOrder(['drifting', 'visual-acuity-suppression', 'object-alteration', 'blinks']);
  assert.equal(list.length, 4);
  const zero = withValues(list, 'object-alteration', { amount: 0 });
  for (const H of [360, 720]) {
    const W = Math.round((H * 16) / 9);
    const got = await session.page.evaluate(async ({ a, b, W, H }) => {
      const tools = await import('./effects/object-alteration.js');
      const u = H / 360;
      const data = new Uint8ClampedArray(W * H * 4);
      const ring = (x, y, x0, y0, x1, y1, t) => x >= x0 * u && x < x1 * u && y >= y0 * u && y < y1 * u && !(x >= (x0 + t) * u && x < (x1 - t) * u && y >= (y0 + t) * u && y < (y1 - t) * u);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = y >= 250 * u ? 90 : 160 - (0.08 * y) / u; // a wall, a little lighter toward the ceiling, and a floor
        if (x >= 90 * u && x < 190 * u && y >= 60 * u && y < 140 * u) v = 205; // a picture
        if (ring(x, y, 84, 54, 196, 146, 7)) v = 50; // its frame
        if (x >= 470 * u && x < 540 * u && y >= 70 * u && y < 250 * u) v = 110; // a door
        if (ring(x, y, 466, 66, 544, 250, 5)) v = 60; // its frame
        if (y >= 246 * u && y < 250 * u) v = 70; // a rail along the wall's foot
        v += ((x * 7 + y * 13) % 5) - 2;
        const i = 4 * (y * W + x);
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      const image = new ImageData(data, W, H);
      const seeds = [3, 5, 7, 9];
      const on = window.sensorium.clip(a, { allowFlicker: true, seeds });
      const off = window.sensorium.clip(b, { allowFlicker: true, seeds });
      const text = (bytes) => {
        let s = '';
        for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192));
        return btoa(s);
      };
      try {
        let shut = false;
        let open = null;
        for (let i = 0; i < 24 * 40; i++) {
          const seconds = i / 24;
          on.frame(image, 1, {}, { seconds });
          off.frame(image, 1, {}, { seconds });
          if (tools.seen.shut >= 0.999) shut = true;
          if (shut && tools.seen.shut === 0 && open === null) open = i;
          if (open !== null && i === open + 24) break;
        }
        const at = { seconds: (open + 25) / 24 };
        const x = on.frame(image, 1, {}, at);
        const patches = tools.seen.patches.map((p) => ({ ...p }));
        const y = off.frame(image, 1, {}, at);
        return { open: open / 24, patches, on: text(x.data), off: text(y.data) };
      } finally {
        on.dispose();
        off.dispose();
      }
    }, { a: profileOf(list), b: profileOf(zero), W, H });
    const on = bytesOf(got.on);
    const off = bytesOf(got.off);
    assert.ok(got.patches.length >= 1, 'a blink took a patch');
    const means = got.patches.map((p) => {
      let sum = 0;
      let n = 0;
      for (let y = Math.max(0, Math.floor(p.y - ZONE * p.h)); y <= Math.min(H - 1, Math.ceil(p.y + ZONE * p.h)); y++) {
        for (let x = Math.max(0, Math.floor(p.x - ZONE * p.h)); x <= Math.min(W - 1, Math.ceil(p.x + ZONE * p.h)); x++) {
          if (Math.hypot(x - p.x, y - p.y) >= ZONE * p.h) continue;
          const k = 4 * (y * W + x);
          for (let c = 0; c < 3; c++) sum += Math.abs(on[k + c] - off[k + c]);
          n += 3;
        }
      }
      return sum / n;
    });
    console.log(`# ${H} lines: open at ${got.open.toFixed(2)} s; patches ${got.patches.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)} half-side ${p.h.toFixed(0)}`).join('; ')}; mean differences ${means.map((m) => m.toFixed(1)).join(', ')} levels`);
    assert.ok(Math.max(...means) >= LEAST_MOVED, `the most a zone differs on average is ${Math.max(...means).toFixed(2)} levels`);
    for (const p of got.patches) assert.ok(2 * p.h <= 0.3 * H + 1e-9, `a patch's side ${2 * p.h} is over 0.3 of the height`);
    let outside = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (got.patches.some((p) => Math.hypot(x - p.x, y - p.y) < ZONE * p.h + 1)) continue;
      const k = 4 * (y * W + x);
      if (on[k] !== off[k] || on[k + 1] !== off[k + 1] || on[k + 2] !== off[k + 2]) outside += 1;
    }
    assert.equal(outside, 0, `${outside} pixels outside the zones differ`);
  }
});

for (const legs of [0, 1]) {
  test(`misread, measured: ${legs ? 'a spider' : 'a head and shoulders'} is 12 levels darker than its ground, not in the doorway nor near the top or bottom`, async () => {
    const list = withValues(inOrder(['brightness-alteration', 'peripheral-information-misinterpretation', 'dark-edge']), 'peripheral-information-misinterpretation', { legs });
    assert.equal(list.length, 3);
    const zero = withValues(list, 'peripheral-information-misinterpretation', { amount: 0 });
    const W = 640;
    const H = 360;
    const DOOR = [520, 70, 590, 236]; // the doorway: x0, y0, x1, y1
    const got = await session.page.evaluate(async ({ a, b, W, H, DOOR }) => {
      const tools = await import('./effects/peripheral-information-misinterpretation.js');
      const data = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = y >= 236 ? 70 : x < 400 ? 150 : 40; // a lighter wall, a dark wall and a floor
        if (x >= DOOR[0] && x < DOOR[2] && y >= DOOR[1] && y < DOOR[3]) v = 6; // a near-black doorway in the dark wall
        if (x >= 60 && x < 124 && y >= 130 && y < 194) v = 22; // a dark box on the lighter wall
        v += ((x * 7 + y * 13) % 5) - 2;
        const i = 4 * (y * W + x);
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      const image = new ImageData(data, W, H);
      const seeds = [3, 5, 7];
      const on = window.sensorium.clip(a, { allowFlicker: true, seeds });
      const off = window.sensorium.clip(b, { allowFlicker: true, seeds });
      const text = (bytes) => {
        let s = '';
        for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192));
        return btoa(s);
      };
      try {
        let x = null;
        let y = null;
        let drawn = null;
        for (let i = 0; i <= 72; i++) {
          x = on.frame(image, 1, {}, { seconds: i / 24 });
          drawn = tools.seen.drawn && { ...tools.seen.drawn };
          y = off.frame(image, 1, {}, { seconds: i / 24 });
        }
        return { drawn, on: text(x.data), off: text(y.data) };
      } finally {
        on.dispose();
        off.dispose();
      }
    }, { a: profileOf(list), b: profileOf(zero), W, H, DOOR });
    const on = bytesOf(got.on);
    const off = bytesOf(got.off);
    const light = (bytes, k) => 0.2126 * bytes[k] + 0.7152 * bytes[k + 1] + 0.0722 * bytes[k + 2];
    const drawn = [];
    const ground = [];
    let top = H;
    let bottom = -1;
    let door = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = 4 * (y * W + x);
      if (on[k] === off[k] && on[k + 1] === off[k + 1] && on[k + 2] === off[k + 2]) continue;
      drawn.push(light(on, k));
      ground.push(light(off, k));
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x >= DOOR[0] && x < DOOR[2] && y >= DOOR[1] && y < DOOR[3]) door += 1;
    }
    const median = (v) => [...v].sort((p, q) => p - q)[Math.floor(v.length / 2)];
    console.log(`# ${got.drawn?.kind} at ${got.drawn?.x}, ${got.drawn?.y}, side ${got.drawn?.s}: ${drawn.length} pixels, rows ${top} to ${bottom}; median ${median(drawn)?.toFixed(1)} against ${median(ground)?.toFixed(1)}`);
    assert.equal(got.drawn?.kind, legs ? 'spider' : 'figure');
    assert.ok(drawn.length >= 400, `${drawn.length} pixels of the shape`);
    assert.ok(median(ground) - median(drawn) >= DARKER, `the shape's median is ${(median(ground) - median(drawn)).toFixed(1)} levels below its ground's`);
    assert.equal(door, 0, `${door} pixels of the shape in the doorway`);
    assert.ok(top >= MARGIN * H && bottom < H - MARGIN * H, `the shape reaches rows ${top} to ${bottom}`);
  });
}

test('at the draft\'s new values, intensity 0 is the input and two draws of the same frames and seeds are the same', async () => {
  const moved = profileOf(inOrder(['drifting', 'visual-acuity-suppression', 'object-alteration', 'blinks']));
  const misread = profileOf(withValues(inOrder(['brightness-alteration', 'peripheral-information-misinterpretation', 'dark-edge']), 'peripheral-information-misinterpretation', { legs: 1 }));
  for (const [profile, frames] of [[moved, 72], [misread, 76]]) {
    const got = await session.page.evaluate(async ({ profile, frames }) => {
      const W = 640;
      const H = 360;
      const data = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = y >= 236 ? 70 : x < 400 ? 150 : 40;
        if (x >= 60 && x < 124 && y >= 130 && y < 194) v = 22; // a dark box, which is also a thing set apart on the wall
        v += ((x * 7 + y * 13) % 5) - 2;
        const i = 4 * (y * W + x);
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      const image = new ImageData(data, W, H);
      const run = (intensity) => {
        const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [3, 5, 7, 9].slice(0, profile.effects.length) });
        const sums = [];
        let input = true;
        try {
          for (let i = 0; i < frames; i++) {
            const frame = clip.frame(image, intensity, {}, { seconds: i / 24 });
            let sum = 0;
            for (let k = 0; k < frame.data.length; k++) {
              sum = (Math.imul(sum, 31) + frame.data[k]) | 0;
              if (frame.data[k] !== data[k]) input = false;
            }
            sums.push(sum);
          }
        } finally {
          clip.dispose();
        }
        return { sums, input };
      };
      return { a: run(1), b: run(1), zero: run(0) };
    }, { profile, frames });
    assert.ok(got.zero.input, `${profile.effects.map((e) => e.effect).join(', ')}: intensity 0 is not the input`);
    assert.ok(!got.a.input, 'intensity 1 changes something');
    assert.deepEqual(got.a.sums, got.b.sums, `${profile.effects.map((e) => e.effect).join(', ')}: two draws differ`);
  }
});

test('no console errors or failed requests while things were moved and misread', () => {
  assert.deepEqual(session.problems, []);
});
