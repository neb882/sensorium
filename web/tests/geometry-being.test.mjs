// FX-102: `geometry`'s `beings`, somebody who comes out of the place at the top (lib/being.js), looks for the viewer and goes back in.
// What this file holds. The first eight work figures out and draw nothing; the seconds are the course's (up 10, top 10, down 10):
//   1. in 600 to 760 of 1,000 versions of the draft somebody is there at half presence, and in 400 to 510 for 1.5 seconds or more while
//      the lids are open, by the blinks' own schedule; version 0 has somebody in its second stay;
//   2. its first eyes are open and on the viewer for 1.5 seconds or more in the mean of the stays that have one;
//   3. nobody is there before a stay is whole on show nor at its end, nobody comes before the flight is level and upright whole
//      and a place round the middle, of any number of parts, stands so that left and right match; nobody comes to a stay under 2 seconds;
//   4. from one frame to the next at 24 a second no dome moves or swells more than 0.2, no eye turns more than 0.16 radians, none opens
//      or shuts by more than 0.15 of its dome, in tops of 5 and 10 seconds; and nobody comes within 0.5 of the view;
//   5. the share that makes the flight level never cuts: over a whole visit, at `places` 1 and where it is not whole, and over the slider
//      at any moment of it, the way, the roll and the turn of the place go on evenly, and so does the being; at `places` 0 and off the
//      visit the space is today's;
//   6. a stay with somebody in it has the place's own figures, but for the bend, the lean, the bank, the roll, the sway and the way's ends;
//   7. in an upright frame the pupils of its first eyes are whole in the picture, in six versions;
//   8. no two of the first versions show the same face, and all five faces are met;
//   9. the course as the page draws it, with the intensity set at 0.95, is one picture where a frame's own intensity crosses 0.8;
//  10. somebody is drawn: the picture differs from the same stay without, and is the same left and right by the order's figure;
//  11. `beings` 0 gives the bytes that `beings` left out gives, and so does a stay with nobody in it at 0.45;
//  12. a frame drawn twice, and out of order, gives the same bytes;
//  13. at intensity 0 the draft is the input in the middle of a visit;
//  14. in a visit the eyes are shut at first, look aside when they open, then find the viewer; the feelers are out as they open; in a
//      long stay they blink;
//  15. a smaller eye stands clear of every neighbour while it is open, and some are made smaller for it;
//  16. `visitOf` has a stay on show when `placeAt` shows it, by a cover, by a dissolve and for a row of equal stays;
//  17. the intensity set by hand across 0.8 inside a visit changes the place no more than with nobody there;
//  18. the shader: both eyes look to the same side, the rings about two pupils that part have no seam, and a dome with no eye is drawn
//      from no number divided by 0;
//  19. the pupil is dark and a collar of light stands about it;
//  20. the program with somebody in it is drawn with in the first place, before anybody comes; where it cannot be made the places are
//      drawn with nobody in them, and lost graphics are still told.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, differentPixels, compare, pageRender, pictureArgs } from './pagetools.mjs';
import { DOMES, FACES, LEAST_STAY, levelOf, presenceOf } from '../lib/being.js';
import { hasBeing, spaceOf } from '../lib/fractal-space.js';
import { versionSeed } from '../lib/seed.js';
import { placeAt, spaceStayOf, staysOf, stayCountOf, visitOf, worldOf } from '../effects/geometry.js';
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
function visitsOf(version, wanted = true, top = TOP) {
  const seed = seedOf(version);
  const found = new Map();
  for (let n = 0; n < stayCountOf(VALUES.visits, top, worldOf(seed)); n++) {
    const number = spaceStayOf(seed, VALUES.places, VALUES.rooms, n);
    if (found.has(number) || hasBeing(seed, number, VALUES.beings) !== wanted) continue;
    const { into, length } = visitOf(VALUES, { seconds: TOP, sinceTop: 0, topLasts: top }, seed, n);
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
    const short = { ...visit, length: LEAST_STAY - 0.01 };
    for (let into = 0; into < short.length; into += TICK) assert.equal('uDome0' in spaceIn(short, into), false, 'somebody in a stay under two seconds');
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

test('4. no dome or eye jumps from one frame to the next, and nobody comes within 0.5 of the view', () => {
  let most = 0, turned = 0, opened = 0, nearest = Infinity;
  const shorter = Array.from({ length: 64 }, (_, version) => visitsOf(version, true, 5)).flat().filter(({ length }) => length >= LEAST_STAY);
  assert.ok(shorter.length > 20);
  for (const visit of [...VISITS, ...shorter]) {
    let last = null;
    for (let into = 0; into <= visit.length; into += TICK) {
      const space = spaceIn(visit, into);
      for (let i = 0; i < DOMES && space.uDome0; i++) {
        const now = space[`uDome${i}`], then = last?.uDome0 ? last[`uDome${i}`] : null;
        const [lid, was] = [space, last].map((one) => one?.[`uLid${i}`]);
        if (then && (now[3] > 0 || then[3] > 0)) {
          turned = Math.max(turned, Math.abs(lid[2] - was[2]));
          opened = Math.max(opened, Math.abs(lid[0] * lid[1] - was[0] * was[1]));
        }
        if (then && (now[3] > 0 || then[3] > 0)) most = Math.max(most, Math.hypot(...now.slice(0, 3).map((v, k) => v - then[k])), Math.abs(now[3] - then[3]));
        if (now[3] > 0) nearest = Math.min(nearest, space.uBeingAt[2] + space.uBeingAt[3] * (now[2] - now[3] * space[`uLid${i}`][3]));
      }
      last = space;
    }
  }
  assert.ok(most <= 0.2, `a dome moved ${most.toFixed(3)} in a frame`);
  assert.ok(turned <= 0.16, `an eye turned ${turned.toFixed(3)} radians in a frame`);
  assert.ok(opened <= 0.15, `an eye opened or shut by ${opened.toFixed(3)} of its dome in a frame`);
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
    for (const places of [1, 0.1, 0.25, 0.4, 0.6]) for (let into = -0.2; into < visit.length + 0.2; into += 0.01) {
      const most = step(spaceIn(visit, into, {}, places), spaceIn(visit, into + 0.01, {}, places));
      assert.ok(most < 0.08, `version ${visit.version}, places ${places}, ${into.toFixed(2)} seconds in: a step of ${most.toFixed(3)} in a hundredth of a second`);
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
  // Which of the five a stay shows, by the heights of its domes' eyes, which nothing else moves.
  const heights = Object.values(FACES).map((face) => face.map(([, lid]) => lid[3]));
  const met = new Set(VISITS.flatMap((visit) => Array.from({ length: 40 }, (_, k) => spaceIn(visit, (k / 40) * visit.length)).filter(({ uDome0 }) => uDome0)
    .map((space) => heights.findIndex((face) => face.every((v, i) => Math.abs(v - space[`uLid${i}`][3]) < 1e-9)))));
  met.delete(-1);
  assert.equal(met.size, heights.length, 'a face is never met');
});

/** A stay of 14 seconds, as with no course, of a version whose third stay has somebody in it. */
const LONG = { ...VISITS[0], from: 7, length: 13 };

test('14. the eyes are shut at first, look aside as they open and then find the viewer, with the feelers out; in a long stay they blink', () => {
  for (const visit of [...VISITS, LONG]) {
    const spaces = [];
    for (let into = 0; into < visit.length; into += TICK) spaces.push(spaceIn(visit, into));
    const there = spaces.filter(({ uDome0 }) => uDome0?.[3] > 0);
    const named = `version ${visit.version}, stay ${visit.number}`;
    assert.ok(there[0].uLid0[1] < 0.03 && there.at(-1).uLid0[1] < 0.03, `${named}: the eyes are open as it comes or goes`);
    const opens = there.findIndex(({ uLid0 }) => uLid0[1] > 0.12);
    assert.ok(opens > 0 && Math.abs(there[opens].uGaze[0]) > 0.4, `${named}: the eyes open on the viewer`);
    assert.ok(there.findIndex(looks) > opens, `${named}: it never finds the viewer`);
    const reach = Math.max(...there.map(({ uArms }) => uArms[0]));
    assert.ok(there[opens].uArms[0] > 0.8 * reach, `${named}: the feelers are ${there[opens].uArms[0].toFixed(2)} of ${reach.toFixed(2)} out as the eyes open`);
  }
  let blinks = 0, open = false;
  for (let into = 3; into < LONG.length - 2; into += TICK) {
    const [, high] = spaceIn(LONG, into).uLid0;
    if (high > 0.2) open = true;
    if (open && high < 0.08) { blinks += 1; open = false; }
  }
  assert.ok(blinks >= 2, `${blinks} blinks in a stay of ${LONG.length} seconds`);
});

test('15. an open smaller eye stands clear of its neighbours, and some are made smaller for it', () => {
  let met = 0, smaller = 0;
  const most = Array.from({ length: DOMES }, (_, i) => Math.min(...Object.values(FACES).map((face) => face[i][1][0]).filter((v) => v > 0)));
  for (const visit of VISITS) for (let into = 0; into < visit.length; into += TICK) {
    const space = spaceIn(visit, into);
    if (!space.uDome0) continue;
    for (let i = 1; i < DOMES; i++) {
      const [[x, y, z, r], [share, open, , high]] = [space[`uDome${i}`], space[`uLid${i}`]];
      if (!(r > 0) || !(share > 0) || open < 0.12) continue;
      met += 1;
      if (share < 0.9 * most[i]) smaller += 1;
      for (let j = 0; j < DOMES; j++) for (const side of [1, -1]) {
        const [ox, oy, oz, or] = space[`uDome${j}`];
        if (!(or > 0) || (j === i && (side > 0 || x < 0.25))) continue;
        for (let k = 0; k < 8; k++) {
          const at = [x + share * r * Math.cos((k * Math.PI) / 4) - side * ox, y + share * r * Math.sin((k * Math.PI) / 4) - oy, z - high * r - oz];
          const inside = Math.hypot(at[0] / (1.06 * or), at[1] / (0.9 * or), at[2] / (space[`uLid${j}`][3] * or));
          assert.ok(inside > 1, `version ${visit.version}, ${into.toFixed(2)} seconds in: dome ${j} covers a part of the eye of dome ${i}`);
        }
      }
    }
  }
  assert.ok(met > 1000 && smaller > 50, `${met} open eyes, ${smaller} of them made smaller`);
});

test('16. visitOf has a stay on show when placeAt shows it, by a cover, by a dissolve and for a row of equal stays', () => {
  const kinds = { cover: 0, dissolve: 0, row: 0 };
  for (let version = 0; version < 400; version++) {
    const seed = seedOf(version);
    // The course's stays, and those of a top with no end, where fewer places are drawn and a row of equal ones is met.
    for (const [places, ends] of [[1, true], [0.4, false]]) {
      const values = { ...VALUES, places };
      const count = ends ? stayCountOf(VALUES.visits, TOP, worldOf(seed)) : 8;
      const lengths = ends ? staysOf(seed, places, count, TOP) : Array(count).fill(VALUES.visits);
      const infoAt = (sinceTop) => ({ seconds: TOP + sinceTop, sinceTop, ...(ends ? { topLasts: TOP } : {}) });
      const at = (sinceTop) => placeAt(values, infoAt(sinceTop), seed);
      for (let n = 0; n < count; n++) {
        const visit = visitOf(values, infoAt(0), seed, n);
        const from = -visit.into, to = from + visit.length;
        const first = spaceStayOf(seed, places, VALUES.rooms, n);
        const same = (number) => spaceStayOf(seed, places, VALUES.rooms, number) === first;
        const named = `version ${version}, places ${places}, stay ${n}`;
        // How much of the picture is this stay's: in a dissolve by its mix, under a cover by the place that `placeAt` names, what is
        // covered counted for neither. A stay is counted from the middle of a cover, though FX-111 shows the new place from 0.35 of it.
        const share = (sinceTop) => {
          const shown = at(sinceTop);
          if (shown.kind !== 'dissolve' || !shown.numbers) return same(shown.number) ? 1 - shown.cover : 0;
          return (same(shown.numbers[0]) ? 1 - shown.mix : 0) + (same(shown.numbers[1]) ? shown.mix : 0);
        };
        if (n !== first) {
          kinds.row += 1;
          assert.deepEqual(visitOf(values, infoAt(0), seed, first), visit, `${named}: a row of equal stays has two visits`);
        }
        if (first > 0) {
          const turn = lengths.slice(0, first).reduce((a, b) => a + b, 0);
          const dissolves = at(turn + 1e-3).kind === 'dissolve';
          kinds[dissolves ? 'dissolve' : 'cover'] += 1;
          assert.ok(from > turn && from < turn + 1.4, `${named}: on show ${(from - turn).toFixed(2)} seconds after its turn comes`);
          if (dissolves) assert.ok(share(from) > 0.5 && share(from) < 0.65, `${named}: ${share(from).toFixed(2)} of a dissolve is over as it comes`);
          else assert.ok(share(from - 1e-3) === 0 && at(from + 1e-3).cover > 0.99 && same(at(from + 1e-3).number), `${named}: it does not come under its cover`);
        }
        for (let since = from + 1.3; since < to; since += 0.05) assert.ok(share(since) > 0.65, `${named}: ${share(since).toFixed(2)} of it is seen inside its visit`);
        if (ends && to >= TOP) assert.ok(Math.abs(to - TOP) < 1e-9, `${named}: it lasts past the top`);
      }
    }
  }
  assert.ok(kinds.cover > 20 && kinds.dissolve > 20 && kinds.row > 3, JSON.stringify(kinds));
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
const drawn = (version, seconds, { intensity = 0.95, picture = SMALL, over = {}, alone = false, hold = null } = {}) =>
  pageRender(session.page, picture, draftWith(over, alone), intensity, undefined, { seconds, sinceTop: seconds - TOP, topLasts: TOP, version, hold, ...(alone ? { seeds: [seedOf(version)] } : {}) });

/** The mean colour of each block of `size` pixels, in levels. */
function blocksOf({ width, height, rgb }, size) {
  const w = Math.floor(width / size), h = Math.floor(height / size);
  const blocks = new Float64Array(w * h * 3);
  for (let y = 0; y < h * size; y++) for (let x = 0; x < w * size; x++) for (let c = 0; c < 3; c++) blocks[3 * (Math.floor(y / size) * w + Math.floor(x / size)) + c] += rgb[3 * (y * width + x) + c] / size ** 2;
  return { blocks, w, h };
}

test('9. the course, its intensity set at 0.95, is one picture where a frame\'s own intensity crosses 0.8', async () => {
  for (const version of [0, 10, 12, 17]) {
    const [under, over] = [await drawn(version, 8.4, { intensity: 0.7999, hold: 0.95 }), await drawn(version, 8.4, { intensity: 0.8001, hold: 0.95 })];
    const { mean } = compare(under, over);
    assert.ok(mean < 1, `version ${version}: ${mean.toFixed(2)} levels between 0.7999 and 0.8001`);
  }
});

test('17. the intensity set by hand across 0.8 inside a visit changes the place no more than with nobody there', async () => {
  // Below the first places the draft draws the first stay, in the world's own colours since FX-112. Versions of the rainbow's world, whose
  // looks are the ones drawn with no places, and a moment in their first stay leave nothing else to change. In blocks of 8 pixels: the view does tip by a hair, and with it the speckle
  // of forms finer than a pixel, which is no cut.
  for (const version of [10, 17]) {
    const [visit] = visitsOf(version);
    assert.equal(visit.number, 0);
    assert.equal(worldOf(visit.seed).name, 'rainbow');
    const seconds = visit.from + visit.length / 2;
    const cut = async (over) => {
      const [a, b] = [await drawn(version, seconds, { intensity: 0.7999, over }), await drawn(version, seconds, { intensity: 0.8001, over })].map((one) => blocksOf(one, 8).blocks);
      return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    };
    const [met, alone] = [await cut({}), await cut({ beings: 0 })];
    console.log(`version ${version}: ${met.toFixed(2)} levels across 0.8, and ${alone.toFixed(2)} with nobody there`);
    assert.ok(met < alone + 1, `version ${version}: ${met.toFixed(2)} levels between 0.7999 and 0.8001, and ${alone.toFixed(2)} with nobody there`);
  }
});

/** The order's figure for left and right: 0 is the same, about 1 no likeness. In blocks of 1/80 of the width. */
function uneven(picture) {
  const { width } = picture;
  const { blocks, w, h } = blocksOf(picture, Math.round(width / 80));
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

/** What the shader of a place with somebody in it finds along the ray of each pixel: whether an eye is met, how far from the way it
 *  looks, the finished distance, and whether the being is. Its first row is the first of the picture as it is drawn.
 *  Only the `rows` between two are looked at. */
function met(space, [width, height] = [320, 180], rows = [0, height]) {
  return session.page.evaluate(async ({ space, width, height, rows }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { BEING_DISTANCE } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const program = gpu.program('made-for-a-test/met', `${BEING_DISTANCE}
      out vec4 c;
      void main() {
        c = vec4(0.0);
        if (gl_FragCoord.y < float(${rows[0]}) || gl_FragCoord.y > float(${rows[1]})) return;
        vec3 from = vec3(uSway, uAhead), along = rayAt(2.0 * (gl_FragCoord.xy - uCentre) / uSize.y);
        float t = 0.02;
        for (int i = 0; i < uSteps; i++) { float d = distanceAt(from + along * t); if (d < 0.0006 * t) break; t += uStride * d; }
        float d = distanceAt(from + along * t);
        c = vec4(onBeing && isEye ? 1.0 : 0.0, eyeAt.x, d, onBeing ? 1.0 : 0.0);
      }`);
    const target = gpu.acquire(width, height, 'rgba32f');
    gpu.pass({ program, uniforms: { ...space, uSize: [width, height], uCentre: [width / 2, height / 2], uPainted: 0 }, target });
    return Array.from(gpu.readFloats(target));
  }, { space, width, height, rows });
}
/** The pixel of each half in which the eye looks straight along the ray, [left, right], and how near it does. */
function pupils(found, [width, height] = [320, 180]) {
  return [0, 1].map((half) => {
    let best = null;
    for (let y = 0; y < height; y++) for (let x = (half * width) / 2; x < ((half + 1) * width) / 2; x++) {
      const k = 4 * (y * width + x);
      if (found[k] && (!best || found[k + 1] < best.a)) best = { x, y, a: found[k + 1] };
    }
    return best;
  });
}

test('18. both eyes look to the same side, and the rings about two pupils that part have no seam', async () => {
  // A held face with two eyes, looking to one side and to the other.
  const visit = VISITS.find((one) => { const space = spaceIn(one, lookedAt(one)); return space.uDome0[0] > 0.35 && space.uLid0[1] > 0.3; });
  const face = { ...spaceIn(visit, lookedAt(visit)) };
  const [left, right] = [pupils(await met({ ...face, uGaze: [-0.35, 0, 0.2] })), pupils(await met({ ...face, uGaze: [0.35, 0, 0.2] }))];
  [0, 1].forEach((half) => assert.ok(right[half].x - left[half].x > 4, `eye ${half} goes from ${left[half].x} to ${right[half].x} as the gaze goes from left to right`));
  // One great eye on its way to two: along the row of the pupils, the rings go flat in the middle and do not meet in a corner.
  let seen = 0;
  for (const one of VISITS) for (let into = 0; into < one.length; into += TICK) {
    const space = spaceIn(one, into);
    const apart = space.uDome0 ? space.uDome0[0] / (space.uLid0[0] * space.uDome0[3]) : 0;
    if (!(apart > 0.2 && apart < 0.4 && space.uLid0[1] > 0.3) || seen === 2) continue;
    seen += 1;
    const size = [640, 360];
    const found = await met({ ...space, uGaze: [0, 0, 0.23] }, size, [150, 210]);
    const [l, r] = pupils(found, size);
    const a = (x) => found[4 * (l.y * size[0] + x) + 1];
    const middle = size[0] / 2;
    const slope = Math.abs(a(middle - 12) - a(middle - 20)) / 8;
    const corner = Math.abs(a(middle + 1) + a(middle - 3) - a(middle) - a(middle - 2)) / 2;
    assert.ok(r.x - l.x > 4 && a(middle) > a(l.x), 'two pupils');
    assert.ok(corner < 0.6 * slope, `version ${one.version}: the rings turn by ${corner.toFixed(4)} in the middle, and rise by ${slope.toFixed(4)} a pixel beside it`);
    break;
  }
  assert.ok(seen > 0, 'no eye was seen to split');
});

test('18. a dome with no eye is drawn from no number divided by 0', async () => {
  // Its eye is taken away and then made next to nothing: the same surface, but where the first divides by 0.
  const visit = VISITS[0];
  const space = spaceIn(visit, lookedAt(visit));
  const bare = Object.fromEntries(Array.from({ length: DOMES }, (_, i) => [`uLid${i}`, [0, ...space[`uLid${i}`].slice(1)]]));
  const faint = Object.fromEntries(Array.from({ length: DOMES }, (_, i) => [`uLid${i}`, [1e-4, ...space[`uLid${i}`].slice(1)]]));
  const [none, least] = [await met({ ...space, ...bare }), await met({ ...space, ...faint })];
  assert.ok(none.every(Number.isFinite), 'a distance is no number');
  const count = (found) => found.filter((v, k) => k % 4 === 3 && v === 1).length;
  assert.ok(count(none) > 5000 && Math.abs(count(none) - count(least)) < 0.02 * count(least), `the being covers ${count(none)} pixels with no eyes and ${count(least)} with the least of eyes`);
});

test('19. the pupil is dark, and a collar of light stands about it', async () => {
  const [width, height] = [320, 180];
  for (const version of [10, 16]) {
    const visit = visitsOf(version)[0];
    const into = lookedAt(visit);
    const seconds = visit.from + into;
    const space = spaceIn(visit, into);
    const found = await met(space);
    const { rgb } = await drawn(version, seconds, { picture: scene(width, height), alone: true });
    const light = (low, high) => {
      let sum = 0, count = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const k = 4 * (y * width + x);
        const far = found[k + 1] / space.uGaze[2];
        if (!found[k] || far < low || far >= high) continue;
        sum += rgb[3 * (y * width + x)] + rgb[3 * (y * width + x) + 1] + rgb[3 * (y * width + x) + 2];
        count += 3;
      }
      return [sum / count, count / 3];
    };
    const [[inside, dark], [collar, lit], [beyond]] = [light(0, 0.6), light(1.2, 1.9), light(1.9, 2.6)];
    assert.ok(dark > 10 && lit > 10);
    assert.ok(inside < 0.4 * collar, `version ${version}: ${inside.toFixed(0)} levels in the pupil and ${collar.toFixed(0)} about it`);
    assert.ok(collar > beyond, `version ${version}: the collar has ${collar.toFixed(0)} levels and what is beyond it ${beyond.toFixed(0)}`);
  }
});

/** `geometry` drawn by a gpu whose programs with somebody in them go through `how`: which programs drew into what size, and the frame. */
function watched(how, seconds, version = 10, beings = VALUES.beings) {
  return session.page.evaluate(async ({ how, picture, values, seed, seconds, top }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/geometry.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const names = new Map(), passes = [];
    let asked = 0;
    const effect = module.create({
      ...gpu,
      program: (key, body) => {
        if (key === 'geometry/space-being') {
          asked += 1;
          if (how === 'broken') return gpu.program(key, `${body}\nthis is no shader`);
          if (how === 'lost') throw Object.assign(new Error('lost'), { name: 'GraphicsLost' });
        }
        const made = gpu.program(key, body);
        names.set(made, key);
        return made;
      },
      pass: (one) => { passes.push([names.get(one.program), one.target?.width ?? 0]); return gpu.pass(one); },
    }, { seed });
    const input = gpu.create(picture.width, picture.height, 'rgba8'), output = gpu.create(picture.width, picture.height, 'rgba8');
    gpu.upload(input, picture.width, picture.height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const all = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), ...values };
    try {
      const frames = seconds.map((at) => {
        effect.apply({ input, output, values: all, info: { index: 0, seconds: at, repeat: false, sinceTop: at - top, topLasts: top }, width: picture.width, height: picture.height });
        return { width: picture.width, height: picture.height, rgb: Array.from(gpu.readback(output)).filter((_, k) => k % 4 !== 3) };
      });
      return { frames, passes, asked };
    } catch (error) { return { error: error.name }; }
  }, { how, picture: pictureArgs(SMALL), values: { ...VALUES, beings }, seed: seedOf(version), seconds, top: TOP });
}

test('20. its program is drawn with in the first place, and where it cannot be made the places have nobody in them', async () => {
  const visit = visitsOf(10)[0];
  const early = visit.from - 1, looking = visit.from + lookedAt(visit);
  const first = await watched('as it is', [early]);
  const with0 = first.passes.filter(([name]) => name === 'geometry/space-being');
  assert.ok(with0.length === 1 && with0[0][1] < 8, `before anybody comes its program drew ${JSON.stringify(with0)}`);
  assert.ok(first.passes.some(([name, width]) => name === 'geometry/space' && width >= SMALL.width), 'the place is drawn by its own program');
  const broken = await watched('broken', [early, looking]);
  assert.equal(broken.error, undefined, 'a program that cannot be made stopped the drawing');
  assert.equal(broken.asked, 1, 'it is asked for at every frame');
  const nobody = await watched('as it is', [early, looking], 10, 0);
  broken.frames.forEach((frame, i) => samePixels(frame, nobody.frames[i], `frame ${i} is not the place with nobody in it`));
  assert.equal((await watched('lost', [early])).error, 'GraphicsLost');
});

test('no console errors or failed requests while somebody was drawn', () => {
  assert.deepEqual(session.problems, []);
});
