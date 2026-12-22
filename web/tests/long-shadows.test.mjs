// Long shadows (FX-52), a page prototype: its own checks, beside those every prototype gets (prototype.test.mjs: unchanged
// at 0, the same twice, changed at 1).
// - The cycle: the phase is 0 at 0 seconds, grows over `grow`, holds 4, draws back over 3, rests 5, and the next cycle
//   begins at 26 seconds at the defaults (a pure check).
// - On a made-up wall of grey with a lattice of small dark squares (a shadow at every one), at every second of the cycle no
//   pixel is brighter than the input's, and at 14 seconds more pixels are darker than at 1 second.
// - Each seed's direction is one of the five, and the shadow is cast that way: pixels beyond a square in the direction
//   are darker, and those on the other side are not.
// - A still picture is drawn at the hold, darker than the input in some pixels and brighter in none.
// - With no candidate place under the grid's 30th percentile (a flat grey picture) nothing is drawn.
// - At the default `dark`, on the test video's frame 60 the shadow mask has pixels (the figure is printed).
// - The same seed and seconds give the same pixels on two fresh clips.
// - The camera (FX-45), on windows of the forest that move: the disc's place moves with the scene.
// No flash test: flashing is warned of, not capped (the owner's word of 2026-12-04).
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the growth removed, a pixel brightened, and the direction reversed each fail it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { phaseOf, cycleOf, periodOf, directionOf, DIRECTIONS, placeOf, CANDIDATES, HOLD, BACK, REST } from '../effects/long-shadows.js';

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await installForest(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('the cycle grows over `grow`, holds 4, draws back over 3, rests 5 and begins again', () => {
  assert.equal(periodOf(14), 26);
  assert.equal(phaseOf(0, 14), 0);
  assert.equal(phaseOf(7, 14), 0.5);
  assert.equal(phaseOf(14, 14), 1);
  assert.equal(phaseOf(17.9, 14), 1);
  assert.equal(phaseOf(14 + HOLD + BACK / 2, 14), 0.5);
  assert.equal(phaseOf(14 + HOLD + BACK + 0.1, 14), 0);
  assert.equal(phaseOf(26 - 0.1, 14), 0);
  assert.equal(phaseOf(26, 14), 0);
  assert.equal(phaseOf(26 + 7, 14), 0.5);
  assert.equal(REST, 5);
  assert.equal(cycleOf(25.9, 14), 0);
  assert.equal(cycleOf(26, 14), 1);
  assert.equal(cycleOf(-3, 14), 0);
  for (const seed of [0, 7, 99, 4242]) {
    const seen = new Set();
    for (let n = 0; n < 40; n++) {
      const d = directionOf(seed, n);
      assert.ok(DIRECTIONS.includes(d), 'one of the five directions');
      seen.add(DIRECTIONS.indexOf(d));
    }
    assert.ok(seen.size >= 3, `seed ${seed} gives ${seen.size} of the five directions over 40 cycles`);
  }
});

test('the place is the darkest of the hashed candidates under the 30th percentile, and none where no cell is under it', () => {
  const grid = { w: 40, h: 24, step: 15, lum: new Float64Array(40 * 24) };
  for (let y = 0; y < 24; y++) for (let x = 0; x < 40; x++) grid.lum[y * 40 + x] = 0.05 + 0.4 * (x / 39);
  const flat = { w: 40, h: 24, step: 15, lum: new Float64Array(40 * 24).fill(0.2) };
  for (const seed of [0, 7, 99]) {
    for (let n = 0; n < 6; n++) {
      const place = placeOf(grid, n, seed, 600, 360);
      // The 30th percentile of columns 0..39 lies at column 12, a light of 0.05 + 0.4 * 12 / 39.
      if (place) assert.ok(place.light < 0.05 + (0.4 * 12.5) / 39, `a place with light ${place.light}`);
      assert.equal(placeOf(flat, n, seed, 600, 360), null, 'a flat grey has no place under its own 30th percentile');
    }
  }
  assert.ok(CANDIDATES >= 16);
});

const PROFILE = { format: 1, name: 'long-shadows-check', class: 'test', about: 'Made by a test.', effects: [{ effect: 'long-shadows', standing: 'guessed', source: 'For a test.', params: { amount: [[0, 0], [1, 1]] } }] };

/** Draws the picture ('lattice', 'test' or 'flat') through fresh clips of PROFILE, one clip a time, and returns for each
 *  time: { brighter, darker, sum (the darkening, summed over the pixels), seen }. */
function drawn(page, { times, seed = 7, image = 'lattice', intensity = 1, still = false }) {
  return page.evaluate(async ({ times, seed, image, intensity, still, profile }) => {
    const tools = await import('./effects/long-shadows.js');
    tools.seen.watch = true;
    let picture;
    if (image === 'test') picture = await window.sensorium.testFrame(60);
    else if (image === 'flat') {
      const data = new Uint8ClampedArray(640 * 360 * 4).fill(120);
      for (let i = 3; i < data.length; i += 4) data[i] = 255;
      picture = new ImageData(data, 640, 360);
    } else {
      // A wall of grey 150 with a lattice of dark squares (grey 12), 10 pixels across every 40: 640 by 360.
      const width = 640, height = 360;
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        const dark = (x % 40 >= 15 && x % 40 < 25) && (y % 40 >= 15 && y % 40 < 25);
        data[i] = data[i + 1] = data[i + 2] = dark ? 12 : 150;
        data[i + 3] = 255;
      }
      picture = new ImageData(data, width, height);
    }
    const out = [];
    const score = (frame) => {
      let brighter = 0, darker = 0, sum = 0;
      for (let i = 0; i < frame.data.length; i += 4) {
        const d = frame.data[i] + frame.data[i + 1] + frame.data[i + 2] - picture.data[i] - picture.data[i + 1] - picture.data[i + 2];
        if (d > 0) brighter += 1;
        else if (d < 0) { darker += 1; sum -= d; }
      }
      // On the lattice, for each darkened pixel of the wall: how far it lies from the nearest square's middle along the
      // shadow's direction (the squares are 40 apart, so at a short length the nearest square is the one that casts it).
      let along = 0, positive = 0, wall = 0;
      const direction = tools.seen.drawn?.direction;
      if (direction && image === 'lattice') {
        for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) {
          const i = 4 * (y * picture.width + x);
          if (picture.data[i] !== 150 || frame.data[i] >= 150) continue;
          const dx = x + 0.5 - (Math.round((x - 20) / 40) * 40 + 20);
          const dy = y + 0.5 - (Math.round((y - 20) / 40) * 40 + 20);
          const dot = dx * direction[0] + dy * direction[1];
          along += dot; wall += 1; if (dot > 0) positive += 1;
        }
      }
      return { brighter, darker, sum, along: wall ? along / wall : 0, positive: wall ? positive / wall : 0, seen: tools.seen.drawn && { ...tools.seen.drawn, direction: [...tools.seen.drawn.direction] } };
    };
    try {
      if (still) {
        out.push(score(await window.sensorium.render(picture, profile, intensity, {}, { allowFlicker: true, seeds: [seed] })));
      } else {
        for (const seconds of times) {
          const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [seed] });
          try { out.push(score(clip.frame(picture, intensity, {}, { seconds }))); } finally { clip.dispose(); }
        }
      }
    } finally {
      tools.seen.watch = false;
    }
    return out;
  }, { times, seed, image, intensity, still, profile: PROFILE });
}

test('no pixel is brighter than the input at any second of the cycle, and at 14 seconds more are darker than at 1', async () => {
  const times = [0, 1, 4, 7, 10, 14, 16, 19, 20.5, 22, 25, 26.5, 30, 40];
  const got = await drawn(session.page, { times });
  const by = Object.fromEntries(times.map((t, i) => [t, got[i]]));
  for (const t of times) assert.equal(by[t].brighter, 0, `${by[t].brighter} pixels are brighter at ${t} seconds`);
  console.log(`# darker pixels of the lattice at 1 second ${by[1].darker}, at 14 seconds ${by[14].darker} (direction ${by[14].seen?.direction})`);
  assert.equal(by[0].darker, 0, 'a shadow of no length at 0 seconds');
  assert.ok(by[1].darker > 0, 'a short shadow at 1 second');
  assert.ok(by[14].darker > by[1].darker, `${by[14].darker} darker at 14 seconds, ${by[1].darker} at 1`);
  assert.ok(by[7].darker > by[1].darker && by[14].darker > by[7].darker, 'it grows on the way');
  assert.equal(by[14].darker, by[16].darker, 'it holds');
  assert.ok(by[20.5].darker < by[16].darker && by[20.5].darker > by[25].darker || by[25].darker === 0, 'it draws back');
  assert.equal(by[25].darker, 0, 'it rests');
  assert.equal(by[26.5].darker > 0, true, 'and begins again');
});

test('the shadow is cast in the cycle\'s direction: the darkened pixels lie beyond a square on that side, for every direction', async () => {
  const got = [];
  // At 3 seconds the length is 0.21 of 0.18 of the height, 14 pixels, well inside the 40 between squares.
  for (const seed of [7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) got.push((await drawn(session.page, { times: [3], seed }))[0]);
  const directions = new Set(got.map((g) => g.seen?.direction.join(',')));
  console.log(`# ${directions.size} directions over ten seeds; the mean distance of a darkened pixel beyond its square's middle: ${got.map((g) => g.along.toFixed(1)).join(' ')}`);
  assert.ok(directions.size >= 3, `the seeds give ${directions.size} directions`);
  for (const g of got) {
    assert.equal(g.brighter, 0);
    assert.ok(g.seen && g.darker > 0, 'a shadow was cast');
    assert.ok(g.along > 4, `the darkened pixels lie ${g.along} pixels beyond their squares along the direction`);
    assert.ok(g.positive > 0.97, `${g.positive} of the darkened pixels lie on the direction's side`);
  }
});

test('a still picture is drawn at the hold: darker in some pixels and brighter in none; a flat grey is left as it is', async () => {
  const [still] = await drawn(session.page, { times: [], still: true });
  assert.ok(still.darker > 0 && still.brighter === 0, `a still picture: ${still.darker} darker, ${still.brighter} brighter`);
  const [flat] = await drawn(session.page, { times: [14], image: 'flat' });
  assert.equal(flat.darker + flat.brighter, 0, 'no place is under the grid\'s 30th percentile of a flat grey: nothing is drawn');
});

test('at the default `dark` the test video\'s frame 60 has shadow pixels', async () => {
  const [at] = await drawn(session.page, { times: [14], image: 'test' });
  console.log(`# the test video's frame 60 at 14 seconds: ${at.seen?.shadow} half-size pixels of shadow, ${at.darker} pixels darker`);
  assert.ok(at.seen && at.seen.shadow > 0, 'the mask has pixels');
  assert.equal(at.brighter, 0);
});

test('the same seed and seconds give the same pixels on two fresh clips', async () => {
  const a = await drawn(session.page, { times: [9], image: 'test' });
  const b = await drawn(session.page, { times: [9], image: 'test' });
  assert.deepEqual(a, b);
});

test('on windows of the forest that move, the disc\'s place moves with the scene', async () => {
  const got = await session.page.evaluate(async (profile) => {
    const tools = await import('./effects/long-shadows.js');
    const { windowAt } = window.forestWindows;
    const clip = window.sensorium.clip(profile, { allowFlicker: true, seeds: [7] });
    const out = [];
    try {
      // The window moves by (12, 5) a frame, so the scene by (-12, -5); 14 seconds into the cycle, the shadow at its longest.
      for (let i = 0; i < 4; i++) {
        clip.frame(windowAt(100 + 12 * i, 100 + 5 * i), 1, {}, { seconds: 14 + i / 24 });
        out.push(tools.seen.drawn && { x: tools.seen.drawn.x, y: tools.seen.drawn.y, cycle: tools.seen.drawn.cycle });
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, PROFILE);
  assert.ok(got.every((g) => g), 'a place was found');
  const dx = got[3].x - got[0].x;
  const dy = got[3].y - got[0].y;
  console.log(`# the place moved by (${dx.toFixed(1)}, ${dy.toFixed(1)}) over three frames in which the scene moved by (-36, -15)`);
  assert.ok(Math.abs(dx + 36) < 5 && Math.abs(dy + 15) < 5, `the place moved by (${dx}, ${dy})`);
});

test('no console errors or failed requests while the long shadows were drawn', () => {
  assert.deepEqual(session.problems, []);
});
