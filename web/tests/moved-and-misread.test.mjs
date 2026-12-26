// Things moved and things misread are seen (FX-65), in the deliriant draft (web/profiles/deliriants-draft.json), read from
// the draft's own entries so that the test follows the draft, but for the misreading's `amount`, which is 0 in the draft since FX-105 and is set
// here to the 0.8 at intensity 1 it had until then. Every figure here is guessed.
// 1. Moved, measured. Over a made wall with a framed picture, a door and a rail at its foot, 640 by 360 and 1280 by 720,
//    through the draft's drifting, its blur, `object-alteration` and `blinks` (the draft's values and order), a still clip
//    at 24 frames a second with seeds 3, 5, 7 and 9: a second after the first blink reopens, the frame differs from the same
//    frame drawn with `object-alteration`'s `amount` at 0 by at least LEAST_MOVED levels on average over the zone (1.6
//    half-sides, `seen.patches`) of at least one patch, and is the same outside every zone. With the draft's values of
//    2026-12-07 (tilt 6, stretch 0.08, shift 0.03, a third at least, squares up to 0.22, the score of FX-62) the most was
//    about 3.4 levels.
// 2. Misread, measured. Over a made scene with a near-black doorway in a dark wall and a dark box on a lighter wall (48
//    pixels a side, 96 to 144 across and 138 to 186 down since FX-67; before it 64 a side at 60 to 124 and 130 to 194, where,
//    with the smoke left out, the spider stood on the box over ground the edge had made near-black, 4 levels darker), 640 by
//    360, through the draft's dimming (`brightness-alteration`), its dark edge and the misreading, in the draft's order (the misreading after the dark edge since FX-65), a
//    still clip with seeds 3, 5 and 7, at 3 seconds (the first misreading whole), once as a head and shoulders (`legs` 0) and
//    once as a spider (`legs` 1): the shape's pixels are those that differ from the same frame drawn with the misreading's
//    `amount` at 0. Their median light (Rec. 709 weights over the 0 to 255 levels) is below that of the same pixels in the
//    frame at `amount` 0 by at least DARKER levels; none is in the doorway or within MARGIN of the height of the top or bottom
//    border. With the draft's placing of 2026-12-07 the head and shoulders stood on the top border over the dark wall, 8
//    levels darker. FX-67: the spider (`legs` 1) is also held off the left and right borders by MARGIN of the height; with
//    the draft of FX-65 it stood at the left border, much of it outside the frame. Its middle is at least SHORTEST of its
//    side (the shortest a leg is drawn) and MARGIN of the height from every border: with the draft of FX-65 it was 30
//    pixels from the left border with a side of 60.
// 3. Not over smoke (FX-67). The draft's dimming, its dark edge and the misreading, in the draft's order and at its values,
//    over an even wall at level 150 with nothing on it, at intensity 1, with the seeds of versions 0 and 1 and two made sets:
//    every misreading decided in 41 seconds finds no window (`seen.decided.found` false, `seen.drawn` null). With the draft
//    of FX-65 the reader of FX-67 saw 8 to 11 drawn, all at the side borders over the edge's smoke, and these runs drew 6 or
//    7 each. Over the same wall with one dark box with a sharp edge outside the clear middle, each run draws a misreading,
//    every one drawn has its window's middle on the box, and the next two decisions find no window (the one drawn before
//    keeps them off it). The same at 1280 by 720 (the box scaled), versions 0 and seeds 3, 5, 7, where the edge is read from
//    a copy of the frame 360 lines high (FX-67's second round). HK-22: the frames drawn are chosen from the schedule
//    (`startsOf`), not all 41 seconds at 24 frames a second (984 a run, about 500 seconds here and 1,560 on CI): over the
//    wall the frame of 24 a second that decides each misreading and the one before it, since nothing is kept from frame to
//    frame where no window is found; over the box every fifth frame from 0 and the deciding frames, to the third decision,
//    so that no gap passes the follow's MAX_GAP and the misreading drawn before is kept as in play. Each decision falls on
//    the frame it falls on at every frame (measured, HK-22).
// 4. A spider with a body (FX-69). A spider's shape has a dark body of two round parts at its legs' middle (`bodyOf`,
//    `seen.drawn.body`). Over the scene of 2 with `legs` 1, the box is found and then taken out of the frame (the wall's
//    150 in its place) from the frame after the first frame drawn, so that the window, kept, stands on plain wall: at least
//    BODY_DARK of the back part's pixels outside the hips' caps are darkened to at most 0.7 of their linear light at
//    `amount` 0 (pixels under level 20 there left out). Against the module as it was (peripheral-information-
//    misinterpretation-before.mjs, held by its hash): a head and shoulders draws the same frames at three times of the hold,
//    and a spider stands at the same place with the same side and draws the same pixels outside its body (grown by the soft
//    edge and 2 pixels). The body is the same before, during and after the leg's twitch, and two runs draw the same frame.
//    Every frame but those of the twitch is taken at a time when no leg twitches.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it: a
// random draw of the least share and a random leg width each fail the repeatability test; a misreading drawn at
// `amount` 0 fails the intensity 0 test only with `isOff` broken too, and `object-alteration` drawn at `amount` 0
// passes it, since the draft's blinks do not shut the view at intensity 0. Broken to prove it (HK-22): `steps` set
// to null at the top of `windowOf` fails it, as it failed the test of every frame; over the wall at 360 lines the
// new sampling draws 10, 10, 11 and 9 in the four runs against 10, 10, 10 and 9 at every frame, the one more where
// every frame's run kept the misreading before it, which the sampling's gaps forget. Broken to prove it (FX-67): a
// misreading drawn at `amount` 0 when `sharp` is set fails the intensity 0 test with `isOff` broken too (with
// `isOff` alone broken it passes); a random factor on a spider's shortened reach (`capOf`) fails the repeatability
// test; a random factor on a window's sharpness passes the repeatability test of the draws (the made scene's choice
// does not change) and fails the new edge test at its direct check of `sharpnessOf`, not at its check of `windowOf`;
// a random factor on a step of `stepsOf` fails the new edge test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { ZONE } from '../effects/object-alteration.js';
import crypto from 'node:crypto';
import { SHORTEST, stepsOf, sharpnessOf, windowOf, shapeOf, bodyOf, RISE, HIP, LEG_SOFT, BODY_MOST, reachOf } from '../effects/peripheral-information-misinterpretation.js';

/** The least mean difference over one patch's zone, in levels (guessed). */
const LEAST_MOVED = 10;
/** How much darker the shape's median is than its ground's, in levels (guessed; the order asks no less than 10). */
const DARKER = 12;
/** No pixel of a shape this near the top or bottom border, a part of the height (guessed; the draft's `margin` is 0.03). */
const MARGIN = 0.025;

const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
// The draft draws no misreading since FX-105. The effect stays for other profiles, and is held here at the 0.8 the draft had at 1.
draft.effects.find((e) => e.effect === 'peripheral-information-misinterpretation').params.amount = [[0, 0], [1, 0.8]];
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
    // FX-67: a small box farther in (it stood at 60 to 124 across and 130 to 194 down until FX-67): a spider held off the
    // side borders stands on it, and its legs reach onto the lighter wall round it.
    const THING = [96, 138, 144, 186];
    const got = await session.page.evaluate(async ({ a, b, W, H, DOOR, THING }) => {
      const tools = await import('./effects/peripheral-information-misinterpretation.js');
      const data = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = y >= 236 ? 70 : x < 400 ? 150 : 40; // a lighter wall, a dark wall and a floor
        if (x >= DOOR[0] && x < DOOR[2] && y >= DOOR[1] && y < DOOR[3]) v = 6; // a near-black doorway in the dark wall
        if (x >= THING[0] && x < THING[2] && y >= THING[1] && y < THING[3]) v = 22; // a dark box on the lighter wall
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
    }, { a: profileOf(list), b: profileOf(zero), W, H, DOOR, THING });
    const on = bytesOf(got.on);
    const off = bytesOf(got.off);
    const light = (bytes, k) => 0.2126 * bytes[k] + 0.7152 * bytes[k + 1] + 0.0722 * bytes[k + 2];
    const drawn = [];
    const ground = [];
    let top = H;
    let bottom = -1;
    let left = W;
    let right = -1;
    let door = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = 4 * (y * W + x);
      if (on[k] === off[k] && on[k + 1] === off[k + 1] && on[k + 2] === off[k + 2]) continue;
      // FX-69: a spider's legs are measured here, its body left out (grown by the soft edge and 2 pixels). The body stands
      // on the dark box, and its pixels there tipped the medians, which split between box and wall, to 11.2 against 12.4.
      // The body is measured over plain wall below ('a spider with a body').
      if (got.drawn?.body && [got.drawn.body.front, got.drawn.body.back].some((c) => Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) <= c.r + 0.004 * H + 2)) continue;
      drawn.push(light(on, k));
      ground.push(light(off, k));
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      left = Math.min(left, x);
      right = Math.max(right, x);
      if (x >= DOOR[0] && x < DOOR[2] && y >= DOOR[1] && y < DOOR[3]) door += 1;
    }
    const median = (v) => [...v].sort((p, q) => p - q)[Math.floor(v.length / 2)];
    console.log(`# ${got.drawn?.kind} at ${got.drawn?.x}, ${got.drawn?.y}, side ${got.drawn?.s}: ${drawn.length} pixels, rows ${top} to ${bottom}, columns ${left} to ${right}; median ${median(drawn)?.toFixed(1)} against ${median(ground)?.toFixed(1)}`);
    assert.equal(got.drawn?.kind, legs ? 'spider' : 'figure');
    assert.ok(drawn.length >= 400, `${drawn.length} pixels of the shape`);
    assert.ok(median(ground) - median(drawn) >= DARKER, `the shape's median is ${(median(ground) - median(drawn)).toFixed(1)} levels below its ground's`);
    assert.equal(door, 0, `${door} pixels of the shape in the doorway`);
    assert.ok(top >= MARGIN * H && bottom < H - MARGIN * H, `the shape reaches rows ${top} to ${bottom}`);
    if (legs) {
      assert.ok(left >= MARGIN * H && right < W - MARGIN * H, `the spider reaches columns ${left} to ${right}`);
      // Its legs are at least SHORTEST of the side long, so a middle nearer a border than that has legs out of the frame.
      const room = Math.min(got.drawn.x, W - got.drawn.x, got.drawn.y, H - got.drawn.y) - SHORTEST * got.drawn.s;
      assert.ok(room >= MARGIN * H, `the spider's middle ${got.drawn.x}, ${got.drawn.y} leaves its shortest legs ${room.toFixed(1)} pixels from a border`);
    }
  });
}

test('not over smoke: over an even wall the draft decides every misreading of 41 seconds and finds no window; over a dark box it draws one on the box', async () => {
  const list = inOrder(['brightness-alteration', 'dark-edge', 'peripheral-information-misinterpretation']);
  assert.equal(list.length, 3);
  const NAME = 'peripheral-information-misinterpretation';
  const place = list.findIndex((e) => e.effect === NAME);
  // HK-22: the frames are chosen from the schedule, so the values it reads are taken from the entry and the module's
  // defaults: `every` at intensity 1 with no spread, and `hold` and `snap` left at their defaults.
  const every = list[place].params.every;
  assert.ok(Array.isArray(every) && every.at(-1)[0] === 1, 'the entry\'s `every` is a plain curve to intensity 1');
  assert.ok(!('hold' in list[place].params) && !('snap' in list[place].params), 'the entry leaves `hold` and `snap` at their defaults');
  // FX-67, second round: at 720 lines too, where the edge is read from a copy 360 lines high.
  for (const [H, runs] of [[360, [{ version: 0 }, { version: 1 }, { seeds: [3, 5, 7] }, { seeds: [11, 13, 17] }]], [720, [{ version: 0 }, { seeds: [3, 5, 7] }]]]) {
  const W = Math.round((H * 16) / 9);
  const BOX = [40, 150, 100, 210].map((v) => (v * H) / 360); // x0, y0, x1, y1: outside the clear middle
  for (const box of [false, true]) {
    const got = await session.page.evaluate(async ({ profile, box, BOX, runs, W, H, NAME, place, every, FRAMES, STRIDE, BOX_DECISIONS }) => {
      const tools = await import('./effects/peripheral-information-misinterpretation.js');
      const { versionSeed } = await import('./lib/seed.js');
      const param = (name) => tools.default.params.find((p) => p.name === name).default;
      const values = { every, hold: param('hold'), snap: param('snap') };
      const data = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = 150;
        if (box && x >= BOX[0] && x < BOX[2] && y >= BOX[1] && y < BOX[3]) v = 30;
        v += ((x * 7 + y * 13) % 5) - 2;
        const i = 4 * (y * W + x);
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      const image = new ImageData(data, W, H);
      const result = [];
      for (const run of runs) {
        // The frame of 24 a second on which each misreading is decided: the first after its start where it shows.
        const seed = run.seeds?.[place] ?? versionSeed(run.version ?? 0, place, NAME);
        const deciding = [];
        for (const s of tools.startsOf(seed, values, FRAMES / 24)) {
          let i = Math.floor(s * 24) + 1;
          while (tools.envelopeOf(i / 24 - s, values.hold, values.snap) <= 0) i++;
          if (i < FRAMES) deciding.push(i);
        }
        // Over the wall, each deciding frame and the one before it (nothing carries between frames: no window is kept).
        // Over the box, every STRIDE-th frame from 0 and the deciding frames, to the third decision, so that `before`
        // is kept as play keeps it (no gap over MAX_GAP).
        let frames;
        if (!box) frames = deciding.flatMap((i) => [i - 1, i]);
        else {
          const last = deciding[BOX_DECISIONS - 1];
          const set = new Set(deciding.slice(0, BOX_DECISIONS));
          for (let i = 0; i <= last; i += STRIDE) set.add(i);
          frames = [...set].sort((a, b) => a - b);
        }
        const clip = window.sensorium.clip(profile, { allowFlicker: true, ...run });
        const drawn = new Map();
        const decided = [];
        try {
          for (const i of frames) {
            clip.frame(image, 1, {}, { seconds: i / 24 });
            const d = tools.seen.drawn;
            if (d && !drawn.has(d.number)) drawn.set(d.number, { number: d.number, kind: d.kind, x: d.x, y: d.y, s: d.s, frame: i });
            if (tools.seen.decided) decided.push({ frame: i, ...tools.seen.decided });
          }
        } finally {
          clip.dispose();
        }
        result.push({ deciding, frames: frames.length, decided, drawn: [...drawn.values()] });
      }
      return result;
    }, { profile: profileOf(list), box, BOX, runs, W, H, NAME, place, every: every.at(-1)[1], FRAMES: 24 * 41, STRIDE: 5, BOX_DECISIONS: 3 });
    for (const [r, { deciding, frames, decided, drawn }] of got.entries()) {
      const where = `${H} lines, ${box ? 'a dark box' : 'an even wall'}, run ${JSON.stringify(runs[r])}`;
      console.log(`# ${where}: ${frames} frames; decided ${decided.map((d) => `${d.number} at ${d.frame} ${d.found ? 'found' : 'none'}`).join(', ')}; ${drawn.length} drawn ${drawn.map((d) => `${d.number} ${d.kind} at ${d.x.toFixed(0)}, ${d.y.toFixed(0)} side ${d.s} from ${d.frame}`).join('; ')}`);
      const want = box ? deciding.slice(0, 3) : deciding;
      // Every decision is read, on the frame chosen for it, in order from the first.
      assert.deepEqual(decided.map((d) => [d.number, d.frame]), want.map((i, n) => [n, i]), `${where}: the decisions read`);
      if (!box) {
        assert.ok(deciding.length >= 9, `${where}: ${deciding.length} decisions in 41 seconds`);
        assert.deepEqual(decided.filter((d) => d.found), [], `${where}: a window was found`);
        assert.deepEqual(drawn, [], `${where} drew ${drawn.length}`);
      } else {
        assert.deepEqual(decided.map((d) => d.found), [true, false, false], `${where}: the first decision finds the box and the next two, kept off it by the one before, find none`);
        assert.ok(drawn.length >= 1, `${where} drew none`);
        for (const d of drawn) assert.ok(d.x >= BOX[0] && d.x < BOX[2] && d.y >= BOX[1] && d.y < BOX[3], `${where}: a misreading's middle ${d.x}, ${d.y} is off the box`);
      }
    }
  }
  }
});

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

test('the edge test is repeatable: the same picture gives the same steps, sharpness and window, with `sharp` at the median of its windows', () => {
  // A made picture in levels: a wall with soft dark patches (ramps over 0.1 of the height) and two dark boxes with sharp
  // edges, so that windows score both high and low; `sharp` is set at the median sharpness of the windows that score, so
  // that a sharpness that varied from call to call would change which windows qualify.
  const W = 320;
  const H = 180;
  const step = Math.max(1, Math.round(H / 36));
  const lum = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 150 - 90 * Math.exp(-((x - 40) ** 2 + (y - 50) ** 2) / (2 * 18 ** 2)) - 80 * Math.exp(-((x - 280) ** 2 + (y - 140) ** 2) / (2 * 14 ** 2));
    if (x >= 20 && x < 50 && y >= 110 && y < 140) v = 25;
    if (x >= 270 && x < 296 && y >= 20 && y < 46) v = 30;
    lum[y * W + x] = v + ((x * 7 + y * 13) % 5) - 2;
  }
  const lin = (v) => ((v / 255) <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const w = Math.ceil(W / step);
  const h = Math.ceil(H / step);
  const cells = new Float64Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let sum = 0;
    let n = 0;
    for (let y = j * step; y < Math.min((j + 1) * step, H); y++) for (let x = i * step; x < Math.min((i + 1) * step, W); x++) { sum += lin(lum[y * W + x]); n += 1; }
    cells[j * w + i] = sum / n;
  }
  const grid = { w, h, step, lum: cells };
  const a = stepsOf(lum, W, H, step);
  const b = stepsOf(lum, W, H, step);
  assert.deepEqual(a, b, 'two reads of the same picture give other steps');
  const values = [];
  for (let k = 3; k <= 9; k++) for (let j = 0; j + k <= h; j++) for (let i = 0; i + k <= w; i++) {
    const one = sharpnessOf(a, i - 1, j - 1, i + k + 1, j + k + 1, i + k / 2, j + k / 2);
    assert.equal(one, sharpnessOf(a, i - 1, j - 1, i + k + 1, j + k + 1, i + k / 2, j + k / 2), 'the same window gives another sharpness');
    if (one > 0) values.push(one);
  }
  values.sort((p, q) => p - q);
  const sharp = values[Math.floor(values.length / 2)];
  assert.ok(values.length >= 20 && sharp > 0, `${values.length} windows with a sharpness`);
  for (const n of [0, 1, 2, 3]) {
    const placing = () => ({ margin: 0.03, shape: shapeOf(7, n, 0.5), thick: 2.5, sharp, steps: a });
    const first = windowOf(grid, n, 7, W, H, 0.5, null, placing());
    for (let r = 0; r < 3; r++) assert.deepEqual(windowOf(grid, n, 7, W, H, 0.5, null, placing()), first, `misreading ${n}: another window`);
  }
});

// ---- FX-69: a spider with a body ----

const BEFORE_FILE = path.join(ROOT, 'web/tests/peripheral-information-misinterpretation-before.mjs');
// The text of web/effects/peripheral-information-misinterpretation.js at 8a286eb, before FX-69, with its imports of
// ./blinks.js and ./apparitions.js made ../effects/blinks.js and ../effects/apparitions.js.
const BEFORE_SHA256 = 'c4aa161451cdf8109c50f7283dd59e0106c0b2476e4bceed323230fe2ce63ac8';
const NOW = './effects/peripheral-information-misinterpretation.js';
const THEN = './tests/peripheral-information-misinterpretation-before.mjs';
/** The least share of the back part's pixels outside the hips' caps that the body darkens (the order's 80 percent). */
const BODY_DARK = 0.8;
/** At most this part of its linear light at `amount` 0 is a darkened pixel's. */
const BODY_RATIO = 0.7;

test('the misreading as it was is the text the hash names', () => {
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(BEFORE_FILE)).digest('hex'), BEFORE_SHA256);
});

/**
 * The scene of the misread test (its doorway and box, 640 by 360) drawn through the draft's dimming, dark edge and
 * misreading (`legs` as given) with `moduleFile` as the misreading, in an API of its own, and the same with `amount` 0. With
 * `swap` the box is taken out (the wall's 150 in its place) from the frame after the first frame a misreading is drawn.
 * Returns the seed the misreading took, what was first drawn, and for each frame index of `at` both frames (base64) and
 * `seen.drawn`. Without `at`, only the first.
 */
function misreadScene(page, { moduleFile, legs, swap, at = [], last = 72 }) {
  const list = withValues(inOrder(['brightness-alteration', 'peripheral-information-misinterpretation', 'dark-edge']), 'peripheral-information-misinterpretation', { legs });
  const zero = withValues(list, 'peripheral-information-misinterpretation', { amount: 0 });
  const seeds = [3, 5, 7];
  const seed = seeds[list.findIndex((e) => e.effect === 'peripheral-information-misinterpretation')];
  return page.evaluate(async ({ moduleFile, a, b, seeds, swap, at, last }) => {
    window.fx69apis ??= {};
    if (!window.fx69apis[moduleFile]) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const own = (await import(moduleFile)).default;
      const modules = (await import('./effects/index.js')).default.map((m) => (m.name === own.name ? own : m));
      const effects = await (await fetch('effects.json')).json();
      window.fx69apis[moduleFile] = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) }).public;
    }
    const api = window.fx69apis[moduleFile];
    const { seen } = await import(moduleFile);
    const W = 640;
    const H = 360;
    const make = (box) => {
      const data = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let v = y >= 236 ? 70 : x < 400 ? 150 : 40;
        if (x >= 520 && x < 590 && y >= 70 && y < 236) v = 6;
        if (box && x >= 96 && x < 144 && y >= 138 && y < 186) v = 22;
        v += ((x * 7 + y * 13) % 5) - 2;
        const i = 4 * (y * W + x);
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
      return new ImageData(data, W, H);
    };
    const boxed = make(true);
    const plain = make(false);
    const on = api.clip(a, { allowFlicker: true, seeds });
    const off = api.clip(b, { allowFlicker: true, seeds });
    const text = (bytes) => {
      let s = '';
      for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192));
      return btoa(s);
    };
    const copy = (d) => d && JSON.parse(JSON.stringify(d));
    try {
      let first = null;
      const frames = {};
      for (let i = 0; i <= last; i++) {
        const image = swap && first ? plain : boxed;
        const x = on.frame(image, 1, {}, { seconds: i / 24 });
        const drawn = copy(seen.drawn);
        if (!first && drawn) first = { ...drawn, index: i };
        const y = off.frame(image, 1, {}, { seconds: i / 24 });
        if (at.includes(i)) frames[i] = { drawn, on: text(x.data), off: text(y.data) };
      }
      return { first, frames };
    } finally {
      on.dispose();
      off.dispose();
    }
  }, { moduleFile, a: profileOf(list), b: profileOf(zero), seeds, swap, at, last }).then((got) => ({ ...got, seed }));
}

/** Frame indices (24 a second) `held` seconds into the hold of the misreading that started at `start`. */
const indexAt = (start, held) => Math.round((start + RISE + held) * 24);
/** Whether a leg of `shape` twitches at frame `i` of a misreading that started at `start` (with a frame either side). */
const twitching = (shape, start, i) => {
  const held = i / 24 - start - RISE;
  return held > shape.twitch.at - 1 / 24 && held < shape.twitch.at + 0.2 + 1 / 24;
};
/** `n` frame indices in the hold (the draft's `hold` is the default 1.8) at which no leg twitches. */
function stillIndices(shape, start, n) {
  const out = [];
  for (const held of [0.05, 0.15, 0.95, 1.2, 1.5, 1.7]) {
    const i = indexAt(start, held);
    if (!twitching(shape, start, i) && !out.includes(i)) out.push(i);
  }
  return out.slice(0, n);
}
const linear = (v) => ((v / 255) <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const linearLight = (bytes, k) => 0.2126 * linear(bytes[k]) + 0.7152 * linear(bytes[k + 1]) + 0.0722 * linear(bytes[k + 2]);
const levelLight = (bytes, k) => 0.2126 * bytes[k] + 0.7152 * bytes[k + 1] + 0.0722 * bytes[k + 2];

/** Of the back part's pixels farther than the hip's radius and 2 from the middle (`drawn`), lit at least 20 at `amount`
 *  0: how many, and the share whose linear light is at most BODY_RATIO of their light at `amount` 0. */
function backDarkened(on, off, drawn, body, thick, W = 640, H = 360) {
  const hip = HIP * H * thick + 2;
  let n = 0;
  let dark = 0;
  for (let y = Math.floor(body.back.y - body.back.r); y <= Math.ceil(body.back.y + body.back.r); y++) {
    for (let x = Math.floor(body.back.x - body.back.r); x <= Math.ceil(body.back.x + body.back.r); x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      // A pixel's middle is half a pixel in from its corner, as the shader has it.
      if (Math.hypot(x + 0.5 - body.back.x, y + 0.5 - body.back.y) > body.back.r) continue;
      if (Math.hypot(x + 0.5 - drawn.x, y + 0.5 - drawn.y) <= hip) continue;
      const k = 4 * (y * W + x);
      if (levelLight(off, k) < 20) continue;
      n += 1;
      if (linearLight(on, k) <= BODY_RATIO * linearLight(off, k)) dark += 1;
    }
  }
  return { n, share: n ? dark / n : 0 };
}

test('a spider with a body (FX-69): over plain wall the back part is darkened past the hips, as it was not before; two runs draw the same', async () => {
  const thick = draft.effects.find((e) => e.effect === 'peripheral-information-misinterpretation').params.thick[0][1];
  const found = await misreadScene(session.page, { moduleFile: NOW, legs: 1, swap: true });
  assert.equal(found.first?.kind, 'spider');
  const shape = shapeOf(found.seed, found.first.number, 1);
  const [i] = stillIndices(shape, found.first.start, 1);
  const now = await misreadScene(session.page, { moduleFile: NOW, legs: 1, swap: true, at: [i], last: i });
  const again = await misreadScene(session.page, { moduleFile: NOW, legs: 1, swap: true, at: [i], last: i });
  const then = await misreadScene(session.page, { moduleFile: THEN, legs: 1, swap: true, at: [i], last: i });
  const frame = now.frames[i];
  const d = frame.drawn;
  assert.ok(d && d.kind === 'spider' && d.envelope === 1, `at frame ${i} the spider is whole: ${JSON.stringify(d)}`);
  // The window was kept where it was found: taking the box out moved it by less than a hundredth of a pixel (the follow).
  assert.ok(Math.hypot(d.x - now.first.x, d.y - now.first.y) < 0.01 && d.s === now.first.s, `the spider moved from ${now.first.x}, ${now.first.y} to ${d.x}, ${d.y}`);
  // The body is `bodyOf` at the drawn place, for the shape of the seed the misreading took.
  const body = bodyOf(shape, d.x, d.y, d.s, 360, thick);
  for (const part of ['front', 'back']) for (const key of ['x', 'y', 'r']) assert.ok(Math.abs(d.body[part][key] - body[part][key]) < 1e-9, `the body's ${part} ${key}`);
  const got = backDarkened(bytesOf(frame.on), bytesOf(frame.off), d, d.body, thick);
  const was = backDarkened(bytesOf(then.frames[i].on), bytesOf(then.frames[i].off), then.frames[i].drawn, d.body, thick);
  console.log(`# spider ${d.number} at ${d.x}, ${d.y}, side ${d.s}, frame ${i}; front ${d.body.front.x.toFixed(1)}, ${d.body.front.y.toFixed(1)} r ${d.body.front.r.toFixed(1)}; back ${d.body.back.x.toFixed(1)}, ${d.body.back.y.toFixed(1)} r ${d.body.back.r.toFixed(1)}; scale ${d.body.scale.toFixed(3)}; back past the hips: ${got.n} pixels, ${(100 * got.share).toFixed(1)}% darkened (before FX-69: ${(100 * was.share).toFixed(1)}% of ${was.n})`);
  assert.ok(got.n >= 50, `${got.n} pixels of the back part past the hips on lit wall`);
  assert.ok(got.share >= BODY_DARK, `${(100 * got.share).toFixed(1)}% of the back part's pixels past the hips are darkened`);
  // Its bound: no part farther from the middle than BODY_MOST of the side, its soft edge counted.
  for (const part of [d.body.front, d.body.back]) {
    const far = Math.hypot(part.x - d.x, part.y - d.y) + part.r + LEG_SOFT * 360;
    assert.ok(far <= BODY_MOST * d.s + 1e-9 && far <= reachOf(shape, d.s, 360, thick)[1] + 1e-9, `a part of the body reaches ${far.toFixed(2)} from the middle`);
  }
  assert.equal(again.frames[i].on, frame.on, 'two runs of the same version and time drew other frames');
});

test('a spider with a body (FX-69): the body holds still while a leg twitches', async () => {
  const found = await misreadScene(session.page, { moduleFile: NOW, legs: 1, swap: true });
  const shape = shapeOf(found.seed, found.first.number, 1);
  const start = found.first.start;
  const at = [indexAt(start, shape.twitch.at - 0.1), indexAt(start, shape.twitch.at + 0.1), indexAt(start, shape.twitch.at + 0.3)];
  assert.ok(!twitching(shape, start, at[0]) && twitching(shape, start, at[1]) && !twitching(shape, start, at[2]));
  const got = await misreadScene(session.page, { moduleFile: NOW, legs: 1, swap: true, at, last: at[2] });
  const bodies = at.map((i) => got.frames[i].drawn.body);
  console.log(`# frames ${at.join(', ')} (twitch at ${shape.twitch.at.toFixed(2)} s into the hold): ${bodies.map((b) => `${b.back.x.toFixed(2)}, ${b.back.y.toFixed(2)}`).join('; ')}`);
  assert.ok(bodies[0]);
  assert.deepEqual(bodies[1], bodies[0], 'the body moved during the twitch');
  assert.deepEqual(bodies[2], bodies[0], 'the body moved after the twitch');
  assert.notEqual(got.frames[at[1]].on, got.frames[at[0]].on);
});

test('a spider with a body (FX-69): a head and shoulders draws the frames it drew before; a spider stands where it stood and draws the same outside its body', async () => {
  const thick = draft.effects.find((e) => e.effect === 'peripheral-information-misinterpretation').params.thick[0][1];
  for (const legs of [0, 1]) {
    const found = await misreadScene(session.page, { moduleFile: THEN, legs, swap: false });
    assert.equal(found.first?.kind, legs ? 'spider' : 'figure');
    const shape = shapeOf(found.seed, found.first.number, 1);
    const at = stillIndices(shape, found.first.start, 3);
    assert.equal(at.length, 3);
    const now = await misreadScene(session.page, { moduleFile: NOW, legs, swap: false, at, last: Math.max(...at) });
    const then = await misreadScene(session.page, { moduleFile: THEN, legs, swap: false, at, last: Math.max(...at) });
    for (const i of at) {
      const a = now.frames[i];
      const b = then.frames[i];
      assert.ok(a.drawn && b.drawn, `frame ${i}: drawn`);
      assert.deepEqual([a.drawn.x, a.drawn.y, a.drawn.s], [b.drawn.x, b.drawn.y, b.drawn.s], `frame ${i}: another place`);
      assert.equal(a.off, b.off, `frame ${i}: the frames at amount 0 differ`);
      if (!legs) {
        assert.equal(a.drawn.body, null);
        assert.equal(a.on, b.on, `frame ${i}: a head and shoulders draws other pixels`);
        continue;
      }
      const x = bytesOf(a.on);
      const y = bytesOf(b.on);
      const grow = LEG_SOFT * 360 + 2;
      let outside = 0;
      let inside = 0;
      for (let row = 0; row < 360; row++) for (let col = 0; col < 640; col++) {
        const k = 4 * (row * 640 + col);
        if (x[k] === y[k] && x[k + 1] === y[k + 1] && x[k + 2] === y[k + 2]) continue;
        const p = [col + 0.5, row + 0.5];
        const near = [a.drawn.body.front, a.drawn.body.back].some((c) => Math.hypot(p[0] - c.x, p[1] - c.y) <= c.r + grow);
        if (near) inside += 1;
        else outside += 1;
      }
      console.log(`# spider, frame ${i}: ${inside} pixels differ within the body, ${outside} outside it`);
      assert.equal(outside, 0, `frame ${i}: ${outside} pixels outside the body differ`);
      assert.ok(inside > 0, `frame ${i}: the body changed nothing`);
    }
  }
});

test('no console errors or failed requests while things were moved and misread', () => {
  assert.deepEqual(session.problems, []);
});
