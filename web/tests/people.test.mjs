// People who are not there (FX-90): `people` of apparitions, a page prototype.
//   - `people` 0 is the module as it was before FX-90 (apparitions-before.mjs), byte for byte, over a clip and a still, but for the small
//     walkers' neck (FX-93), and with them on nothing differs but about their necks; and what
//     the other kinds show, and when, is the same at `people` 0, 0.5 and 1, but for the figures a person takes the place of.
//   - The schedule: its times hold the order's figures, at most two are on (one in a frame narrower than it is tall), and a
//     time reached directly holds what it holds in order.
//   - The shape, on a plain light ground: on show over 0.55 of the height or more, 0.8 of the light taken at the chest, no
//     lit gap between the arms and the body, and three builds that differ (FX-93 took the hood and the hat out). The shoulders stay under 0.4 of the width.
//   - The place: before the one bright window of a drawn room, or at a side; two people stand in two thirds of the frame.
//   - It comes over 2 seconds or more with no share growing by over 0.15 a frame; its lower end stays under the frame's
//     lower edge when the scene is carried up; nobody has eyes that glow (FX-93).
//   - Those who walk (`cross`): from outside one edge to outside the other within 8 seconds, whole wherever they are in the
//     frame, legs under the coat, a planted foot still on the floor, some stopping once and turning to the viewer; one who passes before another
//     hides them. In the deliriant draft at 1 a person walks in the first 15 seconds of most versions.
//     In a tall frame a walker comes within 24 seconds as well.
//   - Its head turns, it breathes and leans with `stir`, its folds are just told, it is slimmer where `buildOf` says, it grows
//     with the scene's zoom, and other things keep clear of it.
//   - Where the camera goes close, a person whose head has left the frame or who has grown by half is gone within a second.
//   - No frame of a clip after the first works out more than ROWS_A_FRAME rows of shapes, and `dispose` gives every texture back.
//   - Since FX-93 these are the drawn figures that stand in for people whose pictures have not come: here none ever does. The pictures
//     have a file of their own, ordinary-people.test.mjs.
//   - A still picture shows a person who has wholly come; a frame reached directly is the frame reached in order; the same
//     seed gives the same picture and another seed another.
//
// Pictures are drawn by the module's own instance, which is handed the scene's move as the session hands it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import {
  People, personOf, ROWS_A_FRAME, SHAPE_H, crossingOf, walksAcross, footOf, shapeOf, buildOf, standOf, hazeShare, arrivedOf, weightOf, SHOULDERS, LIT, STILL_AT,
} from '../effects/apparitions.js';

const SEEDS = Array.from({ length: 10 }, (_, i) => i);
const mostOf = (values) => values.reduce((a, b) => Math.max(a, b), -Infinity);

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await session.page.route('**/scenes/people/**', (route) => route.abort());
  await ready(session.page);
  await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const now = await import('./effects/apparitions.js');
    const old = await import('./tests/apparitions-before.mjs');
    const hooded = await import('./tests/people-before.mjs');
    const values = { figures: 0, walkers: 0, spiders: 0, insects: 0, people: 0, busy: 1, blur: 0.004, dark: 0.2, stir: 0.5, cross: 0, scuttle: 0.5, against: 0.7 };
    /** A picture of `width` by `height`: 'plain' (level 214), 'room' (level 60 with a window of 235 at `at` of the width, 0.3
     *  of the height wide, down to 0.7 of it) or 'mottle' (levels 40 to 200 in blobs). */
    const paint = (kind, width, height, at = 0.7) => {
      const data = new Uint8Array(4 * width * height);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        let v = 214;
        if (kind === 'room') v = Math.abs(x - at * width) < 0.15 * height && y < 0.7 * height ? 235 : 60;
        if (kind === 'mottle') v = Math.round(120 + 50 * Math.sin(x / 23) * Math.cos(y / 31) + 30 * Math.sin((x + 2 * y) / 11));
        data.set([v, v, v, 255], 4 * (y * width + x));
      }
      return data;
    };
    /** Draws `times` (or a still picture where it is null) in order with one instance; `each(bytes, seen, i)` is what is kept of a frame. */
    window.drawPeople = ({ module = 'now', kind = 'plain', at, width = 480, height = 270, seed = 0, set = {}, times, moved = () => undefined }, each) => {
      const tools = module === 'now' ? now : module === 'before' ? old : module === 'hooded' ? hooded : module;
      const gpu = createGpu(document.createElement('canvas'));
      const out = new Set(); // the pool's textures the module holds
      const { acquire, release } = gpu;
      gpu.acquire = (...a) => { const t = acquire(...a); out.add(t); return t; };
      gpu.release = (t) => { out.delete(t); return release(t); };
      // The kinds of picture the people's shader has read and drawn into, by the frame it first did.
      const kinds = new Map();
      const { pass } = gpu;
      gpu.pass = (p) => {
        if (p.inputs?.uShape) {
          const kind = [p.inputs.uImage.format, p.inputs.uGround.format, p.target.format].join(' ');
          if (!kinds.has(kind)) kinds.set(kind, window.frameNow);
        }
        return pass(p);
      };
      window.kindsFrom = kinds;
      const effect = tools.default.create(gpu, { seed });
      const input = gpu.create(width, height, 'rgba8');
      const output = gpu.create(width, height, 'rgba8');
      gpu.upload(input, width, height, paint(kind, width, height, at));
      const kept = (times ?? [null]).map((seconds, i) => {
        window.frameNow = i;
        const info = seconds === null ? {} : { seconds, repeat: false, moved: moved(i) };
        effect.apply({ input, output, values: { ...values, ...set }, info, width, height });
        return each(gpu.readback(output), tools.seen, i);
      });
      effect.dispose();
      window.stillHeld = out.size;
      gpu.gl.getExtension('WEBGL_lose_context')?.loseContext();
      return kept;
    };
    const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    /** The share of a level-214 ground's light taken at a pixel. */
    window.takenAt = (bytes, width, x, y) => 1 - lin(bytes[4 * (Math.round(y) * width + Math.round(x)) + 1]) / lin(214);
    /** A person as plain numbers. */
    window.plainPerson = (p) => ({ key: p.key, build: p.e.build, solid: p.e.solid, x: p.x, y: p.y, top: p.top, size: p.size, share: p.share, come: p.come, lit: p.lit, longer: p.longer, facing: p.facing, walks: p.walks });
    window.hashOfBytes = (bytes) => { let h = 2166136261; for (const b of bytes) h = Math.imul(h ^ b, 16777619) >>> 0; return h; };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const EVERY = { figures: 1, walkers: 1, spiders: 1, insects: 1, cross: 0.4 };

test('people 0 is the module as it was before, byte for byte, over a clip that moves and a still', async () => {
  const got = await session.page.evaluate(({ set }) => {
    const same = [];
    for (const seed of [1, 2, 3]) {
      for (const times of [null, Array.from({ length: 30 }, (_, i) => i * 0.7)]) {
        const run = (module) => window.drawPeople({ module, kind: 'mottle', seed, set, times, moved: (i) => ({ x: 2 * i, y: -i, turn: 0.002 * i, zoom: 1 }) }, (bytes) => window.hashOfBytes(bytes));
        const now = run('now');
        const then = run('before');
        same.push(...now.map((h, i) => h === then[i]));
      }
    }
    return same;
  }, { set: { ...EVERY, walkers: 0, people: 0 } });
  assert.equal(got.length, 93);
  assert.ok(got.every(Boolean), `${got.filter((s) => !s).length} of 93 frames differ`);
});

test('a small walker\'s head sits on a neck, and nothing else of the picture differs from before', async () => {
  const got = await session.page.evaluate(({ set }) => [1, 2, 3].map((seed) => {
    const options = { kind: 'mottle', seed, width: 640, height: 360, set, times: Array.from({ length: 40 }, (_, i) => i / 2) };
    const then = window.drawPeople({ ...options, module: 'before' }, (bytes) => bytes);
    return window.drawPeople(options, (bytes, seen, i) => {
      // The neck of a walker 0.14 to 0.2 of the height tall is 0.32 of its own height over its middle.
      const necks = seen.placed.filter((p) => p.kind === 'walkers').map((p) => ({ x: p.middle.x, y: p.middle.y - 0.32 * 0.17 * 360 }));
      let [about, elsewhere] = [0, 0];
      for (let k = 0; k < bytes.length; k += 4) if (bytes[k] !== then[i][k]) {
        const [x, y] = [(k / 4) % 640, Math.floor(k / 4 / 640)];
        if (necks.some((n) => Math.hypot(n.x - x, n.y - y) < 14)) { if (bytes[k] < then[i][k]) about++; } else elsewhere++;
      }
      return { walks: necks.length, about, elsewhere };
    });
  }).flat(), { set: { walkers: 1 } });
  assert.ok(got.filter((f) => f.walks && f.about >= 3).length >= 8, `${got.filter((f) => f.about >= 3).length} frames have a darker neck`);
  assert.equal(got.reduce((sum, f) => sum + f.elsewhere, 0), 0);
});

test('what the other kinds show, and when, is the same at people 0, 0.5 and 1, and at 1 no figure stands', async () => {
  const got = await session.page.evaluate(({ set }) => [1, 2, 3].map((seed) => [0, 0.5, 1].map((people) => window.drawPeople(
    { kind: 'mottle', seed, set: { ...set, people }, times: Array.from({ length: 80 }, (_, i) => i / 4), width: 320, height: 180 },
    (_, seen) => seen.placed.map((p) => ({ key: p.key, kind: p.kind, share: p.share })),
  ))), { set: EVERY });
  let others = 0;
  const figures = [0, 0, 0];
  for (const runs of got) {
    const rest = runs.map((frames) => frames.map((f) => f.filter((p) => p.kind !== 'figures')));
    assert.deepEqual(rest[1], rest[0]);
    assert.deepEqual(rest[2], rest[0]);
    others += rest[0].flat().length;
    runs.forEach((frames, i) => { figures[i] += frames.flat().filter((p) => p.kind === 'figures').length; });
  }
  assert.ok(others > 200, `${others} other things were seen`);
  assert.ok(figures[0] > 100 && figures[1] < figures[0], `figures seen at 0, 0.5 and 1: ${figures}`);
  assert.equal(figures[2], 0, 'at 1 only people stand');
});

test('the schedule: its times, at most two on, and one of them early enough for a visit to see', () => {
  for (const seed of SEEDS) {
    const people = new People(seed);
    const on = [];
    for (let i = 0; i < 240; i++) on.push(people.at(i / 2).map((e) => `${e.s} ${e.n}`));
    assert.ok(mostOf(on.map((o) => o.length)) <= 2);
    const early = people.events.find((e) => e.s === 1);
    assert.ok(early.start >= 1 && early.start <= 6);
    for (const e of people.events) {
      assert.ok(e.fin >= 2 && e.fin <= 4 && e.hold >= 4 && e.hold <= 9 && e.fout >= 1.5 && e.fout <= 3 && e.gap >= 1 && e.gap <= 5);
      const next = people.events.find((o) => o.s === e.s && o.n === e.n + 1);
      if (next) assert.ok(Math.abs(next.start - e.end - e.gap) < 1e-9);
    }
    for (const i of [200, 31, 7]) assert.deepEqual(new People(seed).at(i / 2).map((e) => `${e.s} ${e.n}`), on[i]);
    // Alone: no two of those shown in a narrow frame are ever on together.
    const alone = people.events.filter((e) => e.alone);
    alone.forEach((e, i) => { if (i) assert.ok(e.start >= alone[i - 1].end); });
  }
});

test('no person in any build or view has a lit gap between arm and body, and the three builds differ', () => {
  const inside = ['front', 'turned'].map((view) => SHOULDERS.map((_, build) => {
    const shape = shapeOf(build, view);
    const rows = [];
    for (let y = 0.02; y < 1.02; y += 0.01) rows.push(Array.from({ length: 100 }, (_, i) => shape.distance((i - 49.5) / 200, y) < 0));
    // From the shoulders to under the hands there is one run of body in every row.
    for (let j = 38; j < 78; j++) {
      const runs = rows[j].filter((here, i) => here && !rows[j][i - 1]).length;
      assert.equal(runs, 1, `build ${build}, ${view}: ${runs} runs at ${(0.02 + j / 100).toFixed(2)} of its height`);
    }
    assert.ok(rows[95].some(Boolean) && rows[2].some(Boolean), `build ${build}, ${view} goes from the floor to the top`);
    return rows.flat();
  }));
  for (const builds of inside) builds.forEach((a, i) => builds.slice(i + 1).forEach((b, k) => {
    const apart = a.filter((v, j) => v !== b[j]).length / Math.min(a.filter(Boolean).length, b.filter(Boolean).length);
    assert.ok(apart > 0.08, `builds ${i} and ${i + 1 + k} differ over ${(100 * apart).toFixed(1)} percent of the smaller`);
  }));
});

test('on a plain ground a person is on show over 0.55 of the height, takes 0.8 of the light at the chest, and has no lit gap', async () => {
  const got = await session.page.evaluate(({ seeds }) => seeds.map((seed) => window.drawPeople({ seed, set: { people: 1, stir: 0 }, times: [5] }, (bytes, seen) => {
    const [width, height] = [480, 270];
    const p = seen.people.find((q) => q.come === 1);
    const column = Array.from({ length: height }, (_, y) => mostTaken(bytes, p, y));
    function mostTaken(b, q, y) {
      let most = 0;
      for (let x = Math.max(0, Math.round(q.x - 0.1 * q.size)); x < Math.min(width, q.x + 0.1 * q.size); x++) most = Math.max(most, window.takenAt(b, width, x, y));
      return most;
    }
    const shown = column.filter((t) => t > 0.6).length / height;
    // The rows from under the shoulders to the hands: from the first dark pixel to the last, all are dark.
    let gaps = 0;
    for (let y = Math.round(p.y + 0.03 * p.size); y < Math.min(height, p.y + 0.36 * p.size); y++) {
      const dark = [];
      for (let x = Math.max(0, Math.round(p.x - 0.25 * p.size)); x < Math.min(width, p.x + 0.25 * p.size); x++) dark.push(window.takenAt(bytes, width, x, y) > 0.5);
      gaps += dark.slice(dark.indexOf(true), dark.lastIndexOf(true) + 1).filter((d) => !d).length;
    }
    return { ...window.plainPerson(p), shown, gaps, chest: window.takenAt(bytes, width, p.x, p.y + 0.1 * p.size) };
  })[0]), { seeds: Array.from({ length: 24 }, (_, i) => i) });
  assert.equal(new Set(got.map((p) => p.build)).size, SHOULDERS.length, 'every build was drawn');
  assert.equal(SHOULDERS.length, 3);
  for (const p of got) {
    assert.ok(p.shown >= 0.55, `person ${p.key} of build ${p.build} is on show over ${p.shown}`);
    assert.ok(p.chest >= 0.8 && p.chest <= 0.96, `it takes ${p.chest} of the light at its chest`);
    assert.equal(p.gaps, 0, `build ${p.build} has ${p.gaps} lit pixels between its sides`);
  }
});

test('the head is 0.12 to 0.4 of the way down, the whole 0.9 to 1.5 of the height and out of the frame, the shoulders within 0.4 of the width', () => {
  for (const seed of SEEDS) for (let n = 0; n < 40; n++) {
    const e = personOf(seed, n % 2, n);
    const wide = buildOf(e, 960, 540);
    assert.equal(wide.slim, 1);
    assert.ok(wide.size >= 0.9 * 540 && wide.size <= 1.5 * 540 && wide.top >= 0.12 * 540 && wide.top <= 0.4 * 540 && wide.top + wide.size > 1.1 * 540);
    for (const [w, h] of [[960, 540], [540, 960], [720, 720], [400, 900]]) {
      const b = buildOf(e, w, h);
      assert.ok(SHOULDERS[e.build] * b.size * b.slim <= 0.4 * w + 1e-9 && b.slim >= 0.85 - 1e-9);
    }
  }
});

test('in a drawn room with one bright window the head and shoulders are before the window', async () => {
  const got = await session.page.evaluate(({ seeds }) => [0.3, 0.68].flatMap((at) => seeds.map((seed) => ({ at, ...window.drawPeople(
    { kind: 'room', at, seed, set: { people: 1 }, times: [5] }, (_, seen) => window.plainPerson(seen.people.find((p) => p.key === '0 0')),
  )[0] }))), { seeds: SEEDS });
  assert.equal(got.length, 20);
  for (const p of got) assert.ok(p.lit && Math.abs(p.x - p.at * 480) < 0.1 * 270, `a person stands at ${p.x / 480} with the window at ${p.at}`);
});

test('where no place is lighter it stands at a side, and a second person stands in another third, clear of the first', () => {
  const [width, height] = [960, 540];
  const step = 15;
  const flat = { w: 64, h: 36, step, lum: new Float64Array(64 * 36).fill(0.2) };
  const windows = (...at) => ({ ...flat, lum: flat.lum.map((v, i) => (at.some((a) => Math.abs((i % 64) / 64 - a) < 0.1) ? 0.9 : 0.1)) });
  let middles = 0;
  for (let n = 0; n < 200; n++) {
    const e = personOf(3, n % 2, n);
    const alone = standOf(e, flat, width, height);
    const inside = Math.min(alone.x, width - alone.x) / width;
    assert.ok(!alone.lit && inside >= 0.2 && inside <= 0.3);
    const second = standOf(e, flat, width, height, { x: 0.25 * width, half: 60 });
    assert.ok(second.x > width / 2);
    const third = standOf(e, windows(0.25, 0.72), width, height, { x: 0.25 * width, half: 60 });
    assert.ok(third.lit && Math.abs(third.x / width - 0.72) < 0.1);
    const central = standOf(e, windows(0.5), width, height);
    if (Math.abs(central.x / width - 0.5) < 0.05) {
      middles++;
      assert.ok(e.middle < 1 / 3);
    }
  }
  // In a very wide frame there is room beside the first person in its own third, with a lighter window: it is not taken.
  const wide = { w: 200, h: 36, step, lum: Float64Array.from({ length: 200 * 36 }, (_, i) => { const x = (i % 200) / 200; return Math.abs(x - 0.3) < 0.03 ? 0.95 : Math.abs(x - 0.8) < 0.03 ? 0.8 : 0.1; }) };
  const beside = standOf(personOf(3, 0, 1), wide, 3000, height, { x: 0.12 * 3000, half: 60 });
  assert.ok(beside.lit && Math.abs(beside.x / 3000 - 0.8) < 0.04, `it stands at ${beside.x / 3000}`);
  assert.ok(middles > 40 && middles < 95, `${middles} of 200 stand in the middle tenth`);
  assert.equal(LIT, 1.3);
});

test('a person comes over 2 seconds or more, with no share growing by more than 0.15 a frame, and goes back the same way', async () => {
  for (let n = 0; n < 60; n++) {
    const e = personOf(5, n % 2, n);
    e.start = 0;
    e.end = e.fin + e.hold + e.fout;
    let last = 0;
    let whole = null;
    for (let i = 0; i / 24 <= e.end; i++) {
      const share = hazeShare(arrivedOf(e, i / 24)) * e.solid;
      assert.ok(Math.abs(share - last) <= 0.15);
      if (whole === null && share >= 0.999 * e.solid) whole = i / 24;
      last = share;
    }
    assert.ok(whole >= 1.9, `whole after ${whole} s`);
    assert.ok(last < 0.05);
  }
  // As drawn: the chest darkens step by step, soft at first.
  const chest = await session.page.evaluate(() => window.drawPeople({ seed: 2, set: { people: 1, stir: 0 }, times: Array.from({ length: 150 }, (_, i) => i / 24) }, (bytes, seen) => {
      const p = seen.people.find((q) => q.key === '1 0');
      return p ? { come: p.come, taken: window.takenAt(bytes, 480, p.x, p.y + 0.1 * p.size), soft: p.soft } : { come: 0, taken: 0 };
    }));
  const steps = chest.slice(1).map((c, i) => c.taken - chest[i].taken);
  assert.ok(mostOf(steps) <= 0.15 && chest.at(-1).taken > 0.8, `the largest step is ${mostOf(steps)}, the last frame takes ${chest.at(-1).taken}`);
  assert.ok(chest.filter((c) => c.taken > 0.02 && c.come < 1).length >= 30, 'it is on its way for over a second');
});

test('its lower end stays under the frame when the scene is carried up, by a tenth of the height and by a third', async () => {
  const got = await session.page.evaluate(({ seeds }) => [0.1, 0.34].flatMap((up) => seeds.map((seed) => window.drawPeople(
    { seed, set: { people: 1, stir: 0 }, times: [5, 5 + 1 / 24], moved: (i) => ({ x: 0, y: -up * 270 * i, turn: 0, zoom: 1 }) },
    (bytes, seen) => {
      const p = seen.people.find((q) => q.key === '0 0');
      const across = Array.from({ length: Math.round(0.4 * p.size) }, (_, i) => Math.round(p.x - 0.2 * p.size) + i).filter((x) => x >= 0 && x < 480);
      const rows = [264, 269].map((y) => across.filter((x) => window.takenAt(bytes, 480, x, y) > 0.7).length / p.size);
      return { top: p.top, build: p.e.build, rows };
    },
  )).map((frames) => ({ up, frames }))), { seeds: SEEDS });
  for (const { up, frames } of got) {
    assert.ok(Math.abs(frames[0].top - frames[1].top - up * 270) < 1e-6, 'it is carried with the scene');
    for (const row of frames[1].rows) assert.ok(row > 0.1, `build ${frames[1].build}, carried up ${up}: ${row} of its height is dark across the lowest rows`);
  }
});

test('nobody\'s eyes glow: over a grey room every pixel stays grey', async () => {
  const seeds = Array.from({ length: 16 }, (_, i) => i);
  const coloured = (module) => session.page.evaluate(({ module, seeds }) => seeds.map((seed) => window.drawPeople(
    { module, kind: 'room', seed, set: { people: 1 }, times: [5, 6.5, 8, 9.5, 11, 14, 17, 20] },
    (bytes) => { let n = 0; for (let k = 0; k < bytes.length; k += 4) if (Math.abs(bytes[k] - bytes[k + 1]) > 6) n++; return n; },
  )).flat(), { module, seeds });
  const [now, then] = [await coloured('now'), await coloured('hooded')];
  assert.ok(then.filter((n) => n > 0).length >= 8, 'the eyes of before are seen by this');
  assert.equal(mostOf(now), 0);
});

test('the dark people of FX-90 with a collar, a dress or a jacket are the same bytes as before FX-93', async () => {
  const got = await session.page.evaluate(({ seeds }) => seeds.map((seed) => {
    const options = { kind: 'mottle', seed, width: 320, height: 180, set: { people: 1, cross: 0.4, figures: 1, spiders: 1, insects: 1 }, times: Array.from({ length: 40 }, (_, i) => i / 2) };
    const keep = (bytes, seen) => ({ hash: window.hashOfBytes(bytes), people: seen.people.map((p) => ({ key: p.key, build: p.e.build, eyes: p.eyes ?? 0 })) });
    return { now: window.drawPeople(options, keep), then: window.drawPeople({ ...options, module: 'hooded' }, keep) };
  }), { seeds: Array.from({ length: 12 }, (_, i) => i) });
  const builds = new Set();
  let compared = 0;
  for (const { now, then } of got) {
    // Whoever took the place of a hat or a hood is as broad as another, and moves whoever comes while they are on.
    const touched = new Set();
    then.forEach((frame, i) => {
      if (frame.people.some((p) => p.build < 2 || touched.has(p.key))) frame.people.forEach((p) => touched.add(p.key));
      if (!frame.people.length || frame.people.some((p) => touched.has(p.key) || p.eyes > 0)) return;
      frame.people.forEach((p, k) => {
        builds.add(p.build);
        assert.equal(now[i].people[k].build, p.build - 2); // the hat and the hood were the first of the list
      });
      assert.equal(now[i].hash, frame.hash, `the frame at ${i / 2} s`);
      compared++;
    });
  }
  assert.ok(compared >= 60 && builds.size === 3, `${compared} frames of builds ${[...builds]}`);
});

test('a still picture shows a person who has wholly come, in a wide frame and in a narrow one, where only one is on', async () => {
  const got = await session.page.evaluate(({ seeds }) => [[480, 270], [270, 480]].map(([width, height]) => seeds.map((seed) => window.drawPeople(
    { seed, width, height, set: { people: 1 }, times: null }, (_, seen) => seen.people.map(window.plainPerson),
  )[0])), { seeds: SEEDS });
  for (const shown of got.flat()) assert.ok(shown.some((p) => p.come === 1 && p.share >= 0.85));
  assert.ok(got[1].every((shown) => shown.length === 1));
  assert.ok(weightOf(1, 0.999) === 1);
});

test('on a picture that does not move a frame reached directly is the frame reached in order; one seed gives one picture, two seeds two', async () => {
  const got = await session.page.evaluate(() => {
    const run = (seed, times) => window.drawPeople({ kind: 'room', seed, set: { people: 1 }, times }, (bytes) => window.hashOfBytes(bytes));
    const times = Array.from({ length: 100 }, (_, i) => i / 2);
    return [4, 5].map((seed) => ({ played: run(seed, times), again: run(seed, times), sought: [90, 61, 24, 9].map((i) => [i, run(seed, [times[i]])[0]]) }));
  });
  for (const { played, again, sought } of got) {
    assert.deepEqual(played, again);
    for (const [i, hash] of sought) assert.equal(hash, played[i], `the frame at ${i / 2} s`);
  }
  assert.ok(got[0].played.filter((h, i) => h !== got[1].played[i]).length > 90);
});

/** Person `n` of stream `s`, from 0 seconds. */
function begun(seed, s, n) {
  const e = personOf(seed, s, n);
  e.start = 0;
  e.end = e.fin + e.hold + e.fout;
  return e;
}

test('a walker goes from outside one edge to outside the other within 8 seconds and its event, whole in the frame, and some stop once and turn', () => {
  const [width, height] = [960, 540];
  let stopped = 0;
  for (let n = 0; n < 120; n++) {
    const e = begun(7, n % 2, n);
    const { size } = buildOf(e, width, height);
    const path = [];
    for (let i = 0; ; i++) {
      const at = crossingOf(e, i / 60, width, size);
      if (!at) break;
      path.push(at);
    }
    const lasts = path.length / 60;
    assert.ok(lasts <= 8.02 && lasts <= e.end && lasts >= 4.9, `it takes ${lasts} s`);
    const way = e.side;
    assert.ok(way > 0 ? path[0].x < 0 && path.at(-1).x > width : path[0].x > width && path.at(-1).x < 0);
    path.forEach((at, i) => {
      if (i) assert.ok(way * (at.x - path[i - 1].x) >= -1e-9, 'it never goes back');
      if (at.x > -0.2 * size && at.x < width + 0.2 * size) assert.ok(at.share > 0.999, `it shows ${at.share} at ${at.x}`);
    });
    const still = path.filter((at) => at.ease === 0).length / 60;
    if (e.stops) {
      stopped++;
      assert.ok(still >= 1 && still <= 2.05 && Math.max(...path.map((at) => at.front)) > 0.99, `it stops for ${still} s`);
      assert.ok(path.every((at) => at.front === 0 || at.ease === 0), 'it turns only while it stands');
    } else assert.ok(still < 0.1 && path.every((at) => at.front === 0));
  }
  assert.ok(stopped > 30 && stopped < 80, `${stopped} of 120 stop`);
});

test('a walker\'s planted foot keeps still on the floor', () => {
  let checked = 0;
  for (let n = 0; n < 60; n++) {
    const e = begun(9, n % 2, n);
    const { size } = buildOf(e, 960, 540);
    for (const leg of [0, 3]) {
      let from = null;
      for (let i = 0; i < 60 * e.lasts; i++) {
        const at = crossingOf(e, i / 60, 960, size);
        if (!at) break;
        const planted = at.ease === 1 && at.stride[leg + 1] === 0;
        const foot = (e.side > 0 ? at.x : 960 - at.x) / size + footOf(at.stride[leg], at.stride[leg + 1]);
        if (!planted) from = null;
        else if (from === null) from = foot;
        else {
          checked++;
          assert.ok(Math.abs(foot - from) < 0.02, `a planted foot slides ${foot - from} of its height`);
        }
      }
    }
  }
  assert.ok(checked > 5000);
});

test('who walks: nobody at cross 0, the second stream\'s first wherever it is above 0, the first stream\'s first never, and the share of the rest', () => {
  let walk = 0;
  for (let n = 1; n <= 400; n++) {
    const e = personOf(n % 5, n % 2, n);
    assert.equal(walksAcross(e, 0), false);
    if (walksAcross(e, 0.4)) walk++;
  }
  assert.ok(walk > 125 && walk < 195, `${walk} of 400 at 0.4`);
  for (const seed of SEEDS) {
    assert.equal(walksAcross(personOf(seed, 1, 0), 0.01), true);
    assert.equal(walksAcross(personOf(seed, 0, 0), 1), false);
  }
});

test('as drawn, a walker\'s middle goes from one side of the frame to the other within 9 seconds, and one who passes before another hides them', async () => {
  const got = await session.page.evaluate(({ seeds }) => seeds.map((seed) => window.drawPeople(
    { seed, width: 320, height: 180, set: { people: 1, cross: 0.01 }, times: Array.from({ length: 75 }, (_, i) => 1 + i / 5) },
    (bytes, seen) => {
      const p = seen.people.find((q) => q.key === '1 0');
      let across = 0;
      let count = 0;
      let most = 0;
      if (p) for (let x = Math.max(0, Math.round(p.x - 0.2 * p.size)); x < Math.min(320, p.x + 0.2 * p.size); x++) {
        const taken = window.takenAt(bytes, 320, x, Math.min(178, p.y + 0.05 * p.size));
        if (taken > 0.6) { across += x; count++; }
      }
      for (let k = 0; k < 320 * 180; k += 7) most = Math.max(most, window.takenAt(bytes, 320, k % 320, Math.floor(k / 320)));
      return p ? { x: p.x, drawn: count ? across / count : null, walks: p.walks, most } : { x: null, most };
    },
  )), { seeds: SEEDS });
  got.forEach((frames, seed) => {
    const on = frames.map((f, i) => ({ ...f, t: i / 5 })).filter((f) => f.x !== null && f.drawn !== null);
    assert.ok(on.every((f) => f.walks));
    const ends = [on[0], on.at(-1)];
    assert.ok(Math.min(...ends.map((f) => f.drawn)) < 0.25 * 320 && Math.max(...ends.map((f) => f.drawn)) > 0.75 * 320, `seed ${seed}: drawn from ${ends[0].drawn} to ${ends[1].drawn}`);
    assert.ok(ends[1].t - ends[0].t < 9);
    assert.ok(mostOf(frames.map((f) => f.most)) < 0.97, `seed ${seed}: two people over one another take ${mostOf(frames.map((f) => f.most))} of the light`);
  });
});

test('a walker\'s head stays 0.12 to 0.4 of the way down however far the scene is carried up or down', async () => {
  const tops = await session.page.evaluate(({ seeds }) => seeds.flatMap((seed) => [-1, 1].flatMap((way) => window.drawPeople(
    { seed, width: 320, height: 180, set: { people: 1, cross: 0.01 }, times: Array.from({ length: 12 }, (_, i) => 1 + i), moved: (i) => ({ x: 0, y: way * 20 * i, turn: 0, zoom: 1 }) },
    (_, seen) => seen.people.filter((p) => p.walks).map((p) => p.top / 180),
  ).flat())), { seeds: SEEDS });
  assert.ok(tops.length > 60 && tops.every((t) => t >= 0.12 - 1e-9 && t <= 0.4 + 1e-9), `from ${Math.min(...tops)} to ${Math.max(...tops)}`);
});

test('a walker has legs under its coat', async () => {
  // Those whose hem (0.36 or 0.45 of the height up) is well on show, looked at half way across.
  const runs = Array.from({ length: 200 }, (_, seed) => {
    const e = new People(seed).at(6.01).find((o) => o.s === 1);
    const { top, size } = buildOf(e, 480, 270);
    const under = (e.build === 2 ? 0.45 : 0.36) - 0.05;
    return { seed, e, y: Math.round(top + (1 - under) * size) };
  }).filter(({ e, y }) => [0, 2].includes(e.build) && y < 266).slice(0, 8).map(({ seed, e, y }) => ({ seed, y, times: [0.2, 0.3, 0.7, 0.8].map((f) => e.start + f * e.lasts) }));
  assert.equal(runs.length, 8);
  const got = await session.page.evaluate((runs) => runs.flatMap(({ seed, y, times }) => window.drawPeople(
    { seed, set: { people: 1, cross: 0.01 }, times }, (bytes, seen) => {
      const p = seen.people.find((q) => q.key === '1 0');
      if (seen.people.some((q) => q !== p && Math.abs(q.x - p.x) < 0.4 * q.size)) return null;
      let dark = 0;
      for (let x = Math.max(0, Math.round(p.x - 0.2 * p.size)); x < Math.min(480, p.x + 0.2 * p.size); x++) if (window.takenAt(bytes, 480, x, y) > 0.6) dark++;
      return dark / p.size;
    },
  ).filter((d) => d !== null)), runs);
  assert.ok(got.length >= 8, `${got.length} were looked at`);
  assert.ok(got.every((d) => d > 0.05), `the least is ${Math.min(...got)} of its height`);
});

test('in a tall frame at least nine versions in ten show a walker within 24 seconds', () => {
  let walked = 0;
  for (let seed = 0; seed < 1000; seed++) {
    const people = new People(seed);
    people.at(24);
    if (people.events.some((e) => e.alone && walksAcross(e, 0.4, true) && [1, 2, 3, 4].some((t) => {
      const { size } = buildOf(e, 360, 640);
      const at = crossingOf(e, t, 360, size);
      return e.start + t <= 24 && at && at.share > 0.99 && at.x > 0 && at.x < 360;
    }))) walked++;
    assert.ok(!people.events.some((e) => e.shown === 0 && e.s === 0 && walksAcross(e, 1, true)), 'the still\'s person stands');
  }
  assert.ok(walked >= 900, `${walked} of 1000`);
});

test('no frame of a clip but the first works out more than a few rows of a shape, and the first one shape at the most', async () => {
  const got = await session.page.evaluate(async (runs) => {
    const { shapeRows } = await import('./effects/apparitions.js');
    // A copy of the module of its own for each run, so that no shape is there from another.
    const kept = [];
    for (const { seed, width, height } of runs) {
      const tools = await import(`./effects/apparitions.js?rows=${seed}-${width}`);
      kept.push(window.drawPeople({ module: tools, seed, width, height, set: { people: 1, cross: 0.4 }, times: Array.from({ length: 24 * 24 }, (_, i) => i / 24) }, () => tools.shapeRows.made));
    }
    return { kept, shared: shapeRows.made };
  }, [[0, 96, 54], [1, 96, 54], [2, 96, 54], [3, 54, 96], [4, 54, 96]].map(([seed, width, height]) => ({ seed, width, height })));
  for (const made of got.kept) {
    const each = made.map((m, i) => m - (made[i - 1] ?? 0));
    assert.ok(each[0] <= SHAPE_H + ROWS_A_FRAME, `the first frame works out ${each[0]} rows`);
    assert.ok(mostOf(each.slice(1)) <= ROWS_A_FRAME, `frame ${each.indexOf(mostOf(each.slice(1)))} works out ${mostOf(each.slice(1))}`);
    assert.ok(made.at(-1) >= 3 * SHAPE_H);
  }
});

test('where the scene zooms in to 2 times, nobody is seen for longer than a second with their head out of the frame or far larger than they came', async () => {
  const got = await session.page.evaluate(({ seeds }) => [[270, 480], [480, 270]].flatMap(([width, height]) => seeds.map((seed) => {
    const times = Array.from({ length: 24 * 8 }, (_, i) => 3 + i / 24);
    return window.drawPeople({ seed, width, height, set: { people: 1, cross: 0.4 }, times, moved: (i) => ({ x: 0, y: 0, turn: 0, zoom: 1 + Math.min(i / 72, 1) }) },
      (_, seen) => seen.people.filter((p) => !p.walks).map((p) => ({ key: p.key, headless: p.top < -0.01 * height, grown: p.size, share: p.share })));
  })), { seeds: SEEDS });
  let headless = 0;
  let large = 0;
  let steepest = 0;
  for (const frames of got) {
    const track = new Map();
    for (const f of frames) for (const p of f) {
      const t = track.get(p.key) ?? track.set(p.key, { came: p.grown, headless: 0, large: 0, last: p.share }).get(p.key);
      if (p.headless) t.headless++;
      if (p.grown > 1.5 * t.came) t.large++;
      steepest = Math.max(steepest, Math.abs(p.share - t.last));
      t.last = p.share;
    }
    for (const t of track.values()) {
      headless = Math.max(headless, t.headless / 24);
      large = Math.max(large, t.large / 24);
    }
  }
  assert.ok(headless <= 1.05 && large <= 1.05, `headless for ${headless} s, over half as large again for ${large} s`);
  assert.ok(headless > 0.3, 'some head did leave the frame');
  assert.ok(steepest <= 0.15, `a share changes by ${steepest} in a frame`);
});

test('with a still camera nobody goes before their time', async () => {
  const got = await session.page.evaluate(({ seeds }) => [[270, 480], [480, 270]].flatMap(([width, height]) => seeds.flatMap((seed) => window.drawPeople(
    { seed, width, height, set: { people: 1 }, times: Array.from({ length: 48 }, (_, i) => i / 2) },
    (_, seen) => seen.people.map((p) => ({ come: p.come, time: p.time, fin: p.e.fin, hold: p.e.hold, fout: p.e.fout })),
  ).flat())), { seeds: SEEDS });
  assert.ok(got.length > 500);
  for (const { come, time, fin, hold, fout } of got) {
    const own = arrivedOf({ start: 0, fin, end: fin + hold + fout, fout }, time);
    assert.ok(Math.abs(come - own) < 1e-9, `${time} s in it has come ${come}, not ${own}`);
  }
});

test('the people\'s shader has read and drawn into every kind of picture it will by the end of the first frame', async () => {
  const got = await session.page.evaluate(() => {
    let two = 0;
    window.drawPeople({ seed: 1, width: 96, height: 54, set: { people: 1 }, times: Array.from({ length: 24 }, (_, i) => i / 2) }, (_, seen) => { if (seen.people.length === 2) two++; });
    return { two, kinds: [...window.kindsFrom] };
  });
  assert.ok(got.two > 0 && got.kinds.length >= 3);
  for (const [kind, frame] of got.kinds) assert.equal(frame, 0, `${kind} first on frame ${frame}`);
});

test('dispose gives back every texture the module took', async () => {
  const held = await session.page.evaluate(() => { window.drawPeople({ seed: 1, set: { people: 1 }, times: [5, 6] }, () => 0); return window.stillHeld; });
  assert.equal(held, 0);
});

test('other things stand clear of a person where they can', async () => {
  const got = await session.page.evaluate(({ set, seeds }) => seeds.map((seed) => [1, 0].map((people) => window.drawPeople(
    { kind: 'mottle', seed, width: 320, height: 180, set: { ...set, people }, times: Array.from({ length: 72 }, (_, i) => i / 3) },
    (_, seen) => ({ people: seen.people.map((p) => ({ x: p.x, half: p.size / 8, top: p.top })), placed: seen.placed.filter((p) => p.kind !== 'figures').map((p) => ({ key: p.key, x: p.x, y: p.y })) }),
  ))), { set: EVERY, seeds: SEEDS });
  const inside = [0, 0];
  for (const [on, off] of got) {
    const known = new Set();
    on.forEach((frame, i) => {
      for (const p of frame.placed) {
        if (known.has(p.key)) continue;
        known.add(p.key);
        const before = off[i].placed.find((q) => q.key === p.key);
        [p, before].forEach((q, k) => { if (q && frame.people.some((b) => Math.abs(q.x - b.x) < b.half && q.y > b.top)) inside[k]++; });
      }
    });
  }
  assert.ok(inside[1] >= 10 && inside[0] < 0.4 * inside[1], `${inside[0]} begin behind a person, ${inside[1]} would with no regard for them`);
});

/** Draws the person of the first stream alone on a plain ground, 960 by 540, at `times`, and measures it: `head` and `chest` the
 *  middle of its dark there, `wide` its breadth under the shoulders, `levels` the lightest and darkest of its middle. */
function measured(options) {
  return session.page.evaluate((options) => {
    const [width, height] = [options.width ?? 960, options.height ?? 540];
    return window.drawPeople({ ...options, width, height, set: { people: 1, stir: 0, ...options.set }, moved: options.zooms ? (i) => ({ x: 0, y: 0, turn: 0, zoom: options.zooms[i] }) : undefined }, (bytes, seen) => {
      const p = seen.people.find((q) => q.key === '0 0');
      const row = (up) => {
        const y = Math.round(p.y + (0.8 - up) * p.size);
        let sum = 0;
        let of = 0;
        for (let x = Math.max(0, Math.round(p.x - 0.25 * p.size)); x < Math.min(width, p.x + 0.25 * p.size); x++) {
          const taken = Math.max(window.takenAt(bytes, width, x, y), 0);
          sum += taken * x;
          of += taken;
        }
        return { middle: sum / of, wide: of / p.e.solid };
      };
      // How much of the column over its middle is dark, down to its shoulders: how high its head is.
      let up = 0;
      for (let y = Math.max(0, Math.round(p.y - 0.25 * p.size)); y < p.y; y++) up += window.takenAt(bytes, width, p.x, y) / p.e.solid;
      const levels = [];
      for (let up = 0.6; up < 0.8; up += 0.005) for (let across = -0.08; across <= 0.08; across += 0.004) levels.push(bytes[4 * (Math.round(p.y + (0.8 - up) * p.size) * width + Math.round(p.x + across * p.size)) + 1]);
      return { head: row(0.93).middle, chest: row(0.65).middle, wide: row(0.65).wide, up, size: p.size, slim: p.slim, build: p.e.build, facing: p.facing, view: p.view, levels: [Math.min(...levels), Math.max(...levels)] };
    });
  }, options);
}
/** A seed whose first person is as `like` says, and that person. */
const firstLike = (like) => {
  const seed = Array.from({ length: 400 }, (_, i) => i).find((s) => like(new People(s).at(STILL_AT).find((e) => e.s === 0)));
  return { seed, e: new People(seed).at(STILL_AT).find((o) => o.s === 0) };
};

test('it turns its head once, leans and breathes with stir, and its folds are just told from the rest', async () => {
  const { seed, e } = firstLike((o) => o.looks && !o.turned && o.build === 2 && o.start > 0 && o.in > 0);
  const whole = [e.start + e.fin + 0.2, e.start + e.fin + e.hold - 0.1];
  const [before, after] = await measured({ seed, times: whole });
  const turned = (before.head - before.chest - after.head + after.chest) / before.size;
  assert.ok(Math.abs(turned) > 0.009 && Math.abs(turned) < 0.02, `its head moves ${turned} of its height`);
  const many = Array.from({ length: 12 }, (_, i) => whole[0] + (i * (whole[1] - whole[0])) / 11);
  const at = (frames) => frames.map((f) => (f.head - f.chest) / f.size);
  const swaying = await measured({ seed, times: many, set: { stir: 1 } });
  const calm = await measured({ seed, times: many });
  const stirred = at(swaying);
  const still = at(calm);
  const apart = stirred.map((v, i) => Math.abs(v - still[i]));
  assert.ok(mostOf(apart) > 0.0008 && mostOf(apart) < 0.01, `it leans by ${mostOf(apart)}`);
  const highs = (frames) => frames.map((f) => f.up / f.size);
  const breaths = highs(swaying).map((v, i) => Math.abs(v - highs(calm)[i]));
  assert.ok(mostOf(breaths) > 0.002 && mostOf(breaths) < 0.01, `it rises by ${mostOf(breaths)}`);
  const [low, high] = before.levels;
  assert.ok(high - low >= 4 && high - low <= 30, `its middle runs from level ${low} to ${high}`);
});

test('it is drawn as slim as buildOf says in a narrow frame, and grows with the scene\'s zoom', async () => {
  const { seed } = firstLike((o) => o.build === 2 && !o.turned && o.top < 0.3);
  const [wide] = await measured({ seed, times: [5] });
  const [narrow] = await measured({ seed, times: [5], width: 360, height: 640 });
  assert.ok(wide.slim === 1 && narrow.slim < 0.9);
  const ratio = narrow.wide / narrow.size / (wide.wide / wide.size);
  assert.ok(Math.abs(ratio - narrow.slim) < 0.02, `it is ${ratio} as wide for its height, not ${narrow.slim}`);
  const [first, zoomed] = await measured({ seed, times: [5, 5 + 1 / 24], zooms: [1, 1.12] });
  assert.ok(Math.abs(zoomed.wide / first.wide - 1.12) < 0.02, `it grew by ${zoomed.wide / first.wide}`);
});

test('the deliriant draft at 1: in at least eight of versions 0 to 9 a person walks in the frame in the first 15 seconds', async () => {
  const profile = JSON.parse(fs.readFileSync(new URL('../profiles/deliriants-draft.json', import.meta.url), 'utf8'));
  const walked = await session.page.evaluate(async (profile) => {
    const { seen } = await import('./effects/apparitions.js');
    const image = await window.sensorium.testFrame(0);
    const small = new OffscreenCanvas(320, 180).getContext('2d');
    small.drawImage(await createImageBitmap(image), 0, 0, 320, 180);
    const picture = small.getImageData(0, 0, 320, 180);
    const when = [];
    for (let version = 0; version < 10; version++) {
      const clip = window.sensorium.clip(profile, { allowFlicker: true, version });
      await clip.ready();
      let first = null;
      for (let t = 0; t <= 15 && first === null; t++) {
        clip.frame(picture, 1, {}, { seconds: t });
        if (seen.people.some((p) => p.walks && p.share > 0.5 && p.x > 0 && p.x < 320)) first = t;
      }
      when.push(first);
      clip.dispose();
    }
    return when;
  }, profile);
  assert.ok(walked.filter((t) => t !== null).length >= 8, `seconds at which a person walks, by version: ${walked}`);
});

test('no console errors or failed requests while the people were drawn', () => {
  assert.deepEqual(session.problems.filter((p) => !/ERR_FAILED|scenes\/people/.test(p)), []);
});
