// FX-102: `geometry`'s `beings`, somebody who comes out of the place at the top (lib/being.js), looks for the viewer and goes back in.
// What this file holds. The first eight work figures out and draw nothing; the seconds are the course's (up 10, top 10, down 10):
//   1. in 600 to 760 of 1,000 versions of the draft somebody is there at half presence, and in 400 to 510 for 1.5 seconds or more while
//      the lids are open, by the blinks' own schedule; version 0 has somebody in its second stay;
//   2. its first eyes are open and on the viewer for 1.5 seconds or more in the mean of the stays that have one;
//   3. nobody is there before a stay is whole on show nor at its end, and nobody comes before the flight is level and upright whole
//      and a place round the middle, of any number of parts, stands so that left and right match;
//   4. no dome moves or swells more than 0.2 between two frames at 24 a second, over versions 0 to 31, and none comes within 0.5 of
//      the view;
//   5. the share that makes the flight level never cuts: over a whole visit, and over the slider at any moment of it, the way, the roll
//      and the turn of the place go on evenly, and so does the being; at `places` 0 and off the visit the space is today's;
//   6. a stay with somebody in it has the place's own figures, but for the bend, the lean, the bank, the roll, the sway and the way's ends;
//   7. in an upright frame the pupils of its first eyes are whole in the picture, in six versions;
//   8. the faces differ from one version to the next;
//   9. the draft drawn just under and just over the intensity where the places begin is the same picture to under 1 level;
//  10. somebody is drawn: the picture differs from the same stay without, and is the same left and right by the order's figure;
//  11. `beings` 0 gives the bytes that `beings` left out gives, and so does a stay with nobody in it at 0.45;
//  12. a frame drawn twice, and out of order, gives the same bytes;
//  13. at intensity 0 the draft is the input in the middle of a visit.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, differentPixels, compare, pageRender, pictureArgs } from './pagetools.mjs';
import { DOMES, levelOf, presenceOf } from '../lib/being.js';
import { hasBeing, spaceOf } from '../lib/fractal-space.js';
import { versionSeed } from '../lib/seed.js';
import { spaceStayOf, stayCountOf, visitOf, worldOf } from '../effects/geometry.js';
import blinks from '../effects/blinks.js';

const PROFILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8'));
const placeIn = (name) => PROFILE.effects.findIndex((use) => use.effect === name);
/** What a curve of the draft gives at its right end, which is the top. */
const atTop = (params) => Object.fromEntries(Object.entries(params).map(([name, curve]) => [name, (curve.curve ?? curve).at(-1)[1]]));
const VALUES = atTop(PROFILE.effects[placeIn('geometry')].params);
const LIDS = { first: 0, ...atTop(PROFILE.effects[placeIn('blinks')].params) };
const TOP = 10; // the second the course reaches its top, and how long that lasts
const seedOf = (version) => versionSeed(version, placeIn('geometry'), 'geometry');

/** The visits of a version that have somebody in them: the stay, when it comes on show (on the course's clock) and for how long. */
function visitsOf(version, wanted = true) {
  const seed = seedOf(version);
  const found = new Map();
  for (let n = 0; n < stayCountOf(VALUES.visits, TOP, worldOf(seed)); n++) {
    const number = spaceStayOf(seed, VALUES.places, VALUES.rooms, n);
    if (found.has(number) || hasBeing(seed, number, VALUES.beings) !== wanted) continue;
    const { into, length } = visitOf(VALUES, { seconds: TOP, sinceTop: 0, topLasts: TOP }, seed, n);
    found.set(number, { version, seed, number, from: TOP - into, length });
  }
  return [...found.values()];
}
/** The space of a visit `into` seconds into it. */
const spaceIn = ({ seed, number, from, length }, into, over = {}, places = 1) =>
  spaceOf({ seed, number, folds: VALUES.folds, world: worldOf(seed).name, seconds: from + into, morph: VALUES.morph, beings: VALUES.beings, visit: { into, length, places }, ...over });
const VISITS = Array.from({ length: 32 }, (_, version) => visitsOf(version)).flat();
const TICK = 1 / 24;
/** The gaze is on the viewer and the first eyes are open. */
const looks = (space) => space.uLid0?.[1] > 0.15 && Math.abs(space.uGaze[0]) < 0.1 && Math.abs(space.uGaze[1]) < 0.1 && space.uDome0[3] > 0;
/** The middle of the longest time a visit looks at the viewer, in seconds from its beginning. */
function lookedAt(visit) {
  let best = [0, 0], run = null;
  for (let into = 0; into <= visit.length; into += TICK) {
    if (!looks(spaceIn(visit, into))) { run = null; continue; }
    run = [run?.[0] ?? into, into];
    if (run[1] - run[0] > best[1] - best[0]) best = run;
  }
  return (best[0] + best[1]) / 2;
}

test('1. somebody comes in about two versions in three, and in 400 to 510 of 1,000 is seen for 1.5 seconds with the lids open', () => {
  let some = 0, seen = 0;
  for (let version = 0; version < 1000; version++) {
    const lids = blinks.create({ program: () => null }, { seed: versionSeed(version, placeIn('blinks'), 'blinks') });
    let there = 0, open = 0;
    for (const { from, length } of visitsOf(version)) {
      for (let into = 0; into < length; into += TICK) {
        if (presenceOf({ into, length }) < 0.5) continue;
        there += TICK;
        if (lids.shutOf(LIDS, { seconds: from + into, repeat: false }).shut < 0.5) open += TICK;
      }
    }
    if (there > 0) some += 1;
    if (open >= 1.5) seen += 1;
  }
  assert.ok(some >= 600 && some <= 760, `somebody in ${some} versions of 1,000`);
  assert.ok(seen >= 400 && seen <= 510, `seen for 1.5 seconds with the lids open in ${seen} of 1,000`);
  assert.deepEqual(visitsOf(0).map(({ number }) => number), [1], 'version 0 has somebody in its second stay');
});

test('2. its first eyes are open and on the viewer for 1.5 seconds or more, in the mean of its stays', () => {
  const times = VISITS.map((visit) => {
    let time = 0;
    for (let into = 0; into < visit.length; into += TICK) if (looks(spaceIn(visit, into))) time += TICK;
    return time;
  });
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  assert.ok(mean >= 1.5, `${mean.toFixed(2)} seconds in the mean, ${Math.min(...times).toFixed(2)} the least`);
});

test('3. nobody is there before a stay is on show nor at its end, and nobody comes before the flight is level', () => {
  for (const visit of VISITS) {
    for (const into of [-1, -0.01, 0, visit.length, visit.length + 0.01, visit.length + 3]) {
      assert.equal(levelOf({ into, length: visit.length }), 0);
      assert.equal('uDome0' in spaceIn(visit, into), false, `version ${visit.version}: the space ${into} seconds in is not the place alone`);
    }
    for (let into = 0; into < visit.length / 2; into += TICK) {
      const { length } = visit;
      if (levelOf({ into, length }) < 1) assert.equal(presenceOf({ into, length }), 0, `version ${visit.version}: somebody before the flight is level`);
      const space = spaceIn(visit, into);
      if (space.uDome0 && presenceOf({ into, length }) === 0) for (let i = 0; i < DOMES; i++) assert.equal(space[`uDome${i}`][3], 0);
    }
    const whole = spaceIn(visit, visit.length / 2);
    assert.equal(Math.abs(whole.uBend) + Math.hypot(...whole.uLean) + Math.abs(whole.uBank) + Math.abs(whole.uSway[0]), 0);
    assert.ok(Math.abs(Math.sin(whole.uRoll)) < 1e-9 && Math.cos(whole.uRoll) > 0, 'upright');
    // A place round the middle is mirrored about each of its parts' middles: whatever their number, one of those stands upright.
    for (const folds of [10, 12, 14]) {
      const round = spaceIn(visit, visit.length / 2, { folds });
      const parts = ((2 * round.uTurned + Math.PI) * round.uAround) / (2 * Math.PI);
      if (round.uMirror === 0) assert.ok(Math.abs(parts - Math.round(parts)) < 1e-9, `version ${visit.version}: ${round.uAround} parts are not the same left and right`);
    }
  }
});

test('4. no dome moves or swells more than 0.2 in a frame, and none comes within 0.5 of the view', () => {
  let most = 0, nearest = Infinity;
  for (const visit of VISITS) {
    let last = null;
    for (let into = 0; into <= visit.length; into += TICK) {
      const space = spaceIn(visit, into);
      for (let i = 0; i < DOMES && space.uDome0; i++) {
        const now = space[`uDome${i}`], then = last?.uDome0 ? last[`uDome${i}`] : null;
        if (then && (now[3] > 0 || then[3] > 0)) most = Math.max(most, Math.hypot(...now.slice(0, 3).map((v, k) => v - then[k])), Math.abs(now[3] - then[3]));
        if (now[3] > 0) nearest = Math.min(nearest, space.uBeingAt[2] + space.uBeingAt[3] * (now[2] - now[3] * space[`uLid${i}`][3]));
      }
      last = space;
    }
  }
  assert.ok(most <= 0.2, `a dome moved ${most.toFixed(3)} in a frame`);
  assert.ok(nearest >= 0.5, `somebody came within ${nearest.toFixed(2)} of the view`);
});

test('5. the share that makes the flight level never cuts, in time nor under the slider, and is nothing at places 0 and off the visit', () => {
  // The way ahead as it is seen, the turn of what is seen (a place round the middle is the same after each of its parts) and the being.
  const TAU = 2 * Math.PI;
  const far = (a, b, whole) => Math.abs(a - b - whole * Math.round((a - b) / whole));
  const step = (a, b) => Math.max(
    Math.abs(a.uBend - b.uBend),
    Math.hypot(a.uLean[0] - b.uLean[0], a.uLean[1] - b.uLean[1]),
    Math.abs(a.uBank - b.uBank),
    far(a.uRoll, b.uRoll, TAU) / 2,
    a.uMirror === 0 ? far((a.uTurned ?? 0) - a.uRoll, (b.uTurned ?? 0) - b.uRoll, TAU / a.uAround) : 0,
    Math.abs((a.uRoom?.[0] ?? 0) - (b.uRoom?.[0] ?? 0)),
    ...Array.from({ length: DOMES }, (_, i) => Math.abs((a[`uDome${i}`]?.[3] ?? 0) - (b[`uDome${i}`]?.[3] ?? 0))),
  );
  // The seconds and the slider are stepped finely, so that only a cut makes a large step.
  for (const visit of VISITS) {
    for (let into = -0.2; into < visit.length + 0.2; into += 0.01) {
      const most = step(spaceIn(visit, into), spaceIn(visit, into + 0.01));
      assert.ok(most < 0.08, `version ${visit.version}, ${into.toFixed(2)} seconds in: a step of ${most.toFixed(3)} in a hundredth of a second`);
    }
    for (const share of [0.05, 0.2, 0.5, 0.8, 0.95]) {
      const into = share * visit.length;
      for (let places = 0; places < 1; places += 0.01) {
        const most = step(spaceIn(visit, into, {}, places), spaceIn(visit, into, {}, Math.min(1, places + 0.01)));
        assert.ok(most < 0.12, `version ${visit.version}, ${into.toFixed(2)} seconds in, places ${places.toFixed(2)}: a step of ${most.toFixed(3)}`);
      }
    }
    for (const [into, places] of [[visit.length / 2, 0], [-0.5, 1], [visit.length + 0.5, 1]]) assert.deepEqual(spaceIn(visit, into, {}, places), spaceIn(visit, into, { beings: 0 }, places));
  }
});

test('6. a stay with somebody in it keeps every figure of its place but the way\'s and the roll\'s', () => {
  const MOVED = ['uBend', 'uLean', 'uBank', 'uRoll', 'uSway', 'uEnd', 'uFar'];
  for (const visit of VISITS) {
    for (const share of [0.1, 0.5, 0.9]) {
      const [met, alone] = [{}, { beings: 0 }].map((over) => spaceIn(visit, share * visit.length, over));
      assert.ok(met.uDome0 && !alone.uDome0);
      for (const name of Object.keys(alone)) if (!MOVED.includes(name)) assert.deepEqual(met[name], alone[name], `version ${visit.version}: ${name}`);
    }
  }
});

test('7. in an upright frame the pupils of its first eyes are whole in the picture', () => {
  const aspect = 390 / 844;
  for (const version of [0, 4, 10, 17, 27, 30]) {
    const visit = visitsOf(version)[0];
    for (let into = 0; into < visit.length; into += TICK) {
      const space = spaceIn(visit, into, { aspect });
      if (!looks(space)) continue;
      const [[x, y, z, size], [dx, dy, dz, r], lid] = [space.uBeingAt, space.uDome0, space.uLid0];
      // The front of the eye's dome and the pupil's own half width, seen by the page's own rays, which are bent outward at the edges.
      const ahead = z + size * (dz - lid[3] * r), pupil = size * 1.3 * lid[0] * r * space.uGaze[2];
      const reach = [Math.abs(x) + size * dx + pupil, Math.abs(y + size * dy) + pupil].map((v) => (1.25 * v) / ahead);
      const wide = Math.hypot(...reach);
      let seen = wide;
      for (let i = 0; i < 20; i++) seen = wide / (1 + 0.12 * Math.min(seen * seen, 4));
      const [side, above] = reach.map((v) => (v * seen) / wide);
      assert.ok(side < aspect && above < 1, `version ${version}, ${into.toFixed(2)} seconds in: a pupil reaches ${side.toFixed(2)} of ${aspect.toFixed(2)} to the side and ${above.toFixed(2)} up`);
    }
  }
});

test('8. no two of the first versions show the same face', () => {
  const faces = VISITS.map((visit) => spaceIn(visit, lookedAt(visit))).map((space) => Array.from({ length: DOMES }, (_, i) => space[`uDome${i}`]).flat().concat(space.uBeads));
  for (let i = 0; i < faces.length; i++) for (let j = 0; j < i; j++) {
    const apart = Math.max(...faces[i].map((v, k) => Math.abs(v - faces[j][k])));
    assert.ok(apart > 0.05, `stays ${i} and ${j} show faces ${apart.toFixed(3)} apart`);
  }
});

// ---- what is drawn ----

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A picture made here: a slope of light with soft bands. */
function scene(width, height) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const light = (0.3 + (0.5 * y) / height) * (0.75 + 0.25 * Math.sin((9 * x) / width));
    [190, 220, 150].forEach((v, c) => { rgb[3 * (y * width + x) + c] = Math.round(v * light); });
  }
  return { width, height, rgb };
}
const SMALL = scene(160, 90);
/** The draft with its `geometry` changed by `over`: a value held at every intensity, or null to leave the parameter out. */
function draftWith(over = {}, alone = false) {
  const draft = structuredClone(PROFILE);
  const { params } = draft.effects[placeIn('geometry')];
  for (const [name, value] of Object.entries(over)) if (value === null) delete params[name]; else params[name] = [[0, value]];
  if (alone) {
    draft.effects = [draft.effects[placeIn('geometry')]];
    for (const name of ['choices', 'closed', 'sound']) delete draft[name];
  }
  return draft;
}
/** The draft at `seconds` of the course, drawn at once. `geometry` alone keeps the seed it has in the draft. */
const drawn = (version, seconds, { intensity = 0.95, picture = SMALL, over = {}, alone = false } = {}) =>
  pageRender(session.page, picture, draftWith(over, alone), intensity, undefined, { seconds, sinceTop: seconds - TOP, topLasts: TOP, version, ...(alone ? { seeds: [seedOf(version)] } : {}) });

test('9. the draft just under and just over the intensity where the places begin is one picture', async () => {
  // Both versions have somebody in the first stay, and are of the world whose places keep their colours as they begin.
  for (const version of [10, 17]) {
    assert.equal(visitsOf(version)[0].number, 0);
    const [under, over] = [await drawn(version, 8.4, { intensity: 0.7999 }), await drawn(version, 8.4, { intensity: 0.8001 })];
    const { mean } = compare(under, over);
    assert.ok(mean < 1, `version ${version}: ${mean.toFixed(2)} levels between 0.7999 and 0.8001`);
  }
});

/** The order's figure for left and right: 0 is the same, about 1 no likeness. In blocks of 1/80 of the width. */
function uneven({ width, height, rgb }) {
  const size = Math.round(width / 80), w = Math.floor(width / size), h = Math.floor(height / size);
  const blocks = new Float64Array(w * h * 3);
  for (let y = 0; y < h * size; y++) for (let x = 0; x < w * size; x++) for (let c = 0; c < 3; c++) blocks[3 * (Math.floor(y / size) * w + Math.floor(x / size)) + c] += rgb[3 * (y * width + x) + c] / size ** 2;
  const apart = (to) => {
    let sum = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) sum += Math.abs(blocks[3 * (y * w + x) + c] - blocks[3 * (y * w + to(x)) + c]);
    return sum;
  };
  return apart((x) => w - 1 - x) / apart((x) => (x + Math.round(w / 7)) % w);
}

test('10. somebody is drawn, and the picture is the same left and right while they are there', async () => {
  const picture = scene(320, 180);
  for (const version of [0, 3, 10, 16]) {
    const visit = visitsOf(version)[0];
    const seconds = visit.from + lookedAt(visit);
    const [met, alone] = [await drawn(version, seconds, { picture, alone: true }), await drawn(version, seconds, { picture, alone: true, over: { beings: 0 } })];
    assert.ok(compare(met, alone).mean > 10, `version ${version}: nobody is drawn`);
    assert.ok(uneven(met) < 0.6, `version ${version}: left and right are ${uneven(met).toFixed(2)} apart`);
  }
});

test('11. beings 0 draws what beings left out draws, and a stay with nobody in it is the same with beings as without', async () => {
  const met = visitsOf(10)[0], empty = visitsOf(16, false)[0] ?? visitsOf(5, false)[0];
  const seconds = met.from + lookedAt(met);
  samePixels(await drawn(10, seconds, { over: { beings: 0 } }), await drawn(10, seconds, { over: { beings: null } }), 'beings 0 is not beings left out');
  differentPixels(await drawn(10, seconds), await drawn(10, seconds, { over: { beings: 0 } }));
  const middle = empty.from + empty.length / 2;
  samePixels(await drawn(empty.version, middle), await drawn(empty.version, middle, { over: { beings: null } }), 'a stay with nobody in it moved');
});

test('12. a frame is the same drawn twice, and reached at once or after others', async () => {
  const visit = visitsOf(10)[0];
  const at = [0.1, 0.35, 0.6, 0.95].map((share) => visit.from + share * visit.length);
  const once = [];
  for (const seconds of at) once.push(await drawn(10, seconds, { alone: true }));
  // One session draws them backwards, then forwards.
  const { base64 } = pictureArgs(SMALL);
  const order = [3, 2, 1, 0, 0, 1, 2, 3];
  const again = await session.page.evaluate(async ({ base64, width, height, values, seed, order, at, top }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/geometry.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const effect = module.create(gpu, { seed });
    const input = gpu.create(width, height, 'rgba8'), output = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    const all = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), ...values };
    return order.map((i) => {
      effect.apply({ input, output, values: all, info: { index: 0, seconds: at[i], repeat: false, sinceTop: at[i] - top, topLasts: top }, width, height });
      return Array.from(gpu.readback(output)).filter((_, k) => k % 4 !== 3);
    });
  }, { base64, width: SMALL.width, height: SMALL.height, values: VALUES, seed: seedOf(10), order, at, top: TOP });
  const of = (rgb) => ({ width: SMALL.width, height: SMALL.height, rgb });
  order.forEach((i, k) => samePixels(of(again[k]), of(again[order.indexOf(i)]), `frame ${i} drawn again`));
  differentPixels(of(again[1]), of(again[2]));
  for (let i = 0; i < at.length; i++) samePixels(await drawn(10, at[i], { alone: true }), once[i], `frame ${i} drawn afresh`);
});

test('13. at intensity 0 the draft is the input in the middle of a visit', async () => {
  const visit = visitsOf(10)[0];
  samePixels(await drawn(10, visit.from + lookedAt(visit), { intensity: 0 }), SMALL, 'the draft at 0 changed the picture');
});

test('no console errors or failed requests while somebody was drawn', () => {
  assert.deepEqual(session.problems, []);
});
