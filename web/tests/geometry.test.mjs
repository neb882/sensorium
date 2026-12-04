// Geometry (FX-36), a page prototype: the arithmetic of its speeds, beside the checks every prototype gets
// (prototype.test.mjs). Its flash test (a crossing count at every pixel, then at 5 seconds, then at 2) was deleted by
// HK-03 when the owner lifted the flash cap (CLAUDE.md, "Flashing is warned of, not capped").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import geometry, { speeds, MAX_SWINGS, HELD_SWINGS, lookOf, looksAt, LOOK_FADE, MORPH_RATES, cellThreshold, turnOf } from '../effects/geometry.js';

test('the speeds are slowed together so that no point swings more than 1.5 times a second, whatever is asked', () => {
  assert.ok(HELD_SWINGS <= MAX_SWINGS);
  const at = (values) => speeds({ form: 1, folds: 16, inward: 0, turn: 0, hue: 0, ...values });
  assert.equal(at({ inward: 0.5 }).inward, 0.5, 'a slow travel is left as it is');
  assert.equal(at({ inward: 4 }).inward, 1.5, 'the tunnel has one ring a cell: at most 1.5 cells a second');
  assert.equal(at({ form: 0, inward: -4 }).inward, -0.75, 'the honeycomb has two lines a cell: at most 0.75 cells a second, either way');
  const both = at({ form: 3, inward: 4, turn: 90 });
  assert.ok(Math.abs(both.swings - HELD_SWINGS) < 1e-12, `travel and turn together swing ${both.swings} times a second`);
  assert.ok(Math.abs(both.inward / both.turn - 4 / ((90 / 360) * 16)) < 1e-12, 'both are slowed by one factor');
  assert.equal(at({ form: 2.5, inward: 0.5 }).inward, 0.5, 'a blend of the spiral and the cobweb counts both: 2 lines a cell');
  assert.equal(at({ form: 2.5, inward: 2 }).inward, 0.75);
  assert.equal(at({ hue: 1 }).hue, 1);
});

test('FX-42: a look comes from the seed and the count of changes alone, with three hues well apart, and one colour is rare', () => {
  assert.deepEqual(lookOf(7, 40), lookOf(7, 40), 'the same seed and count give the same look');
  const hueOf = ([r, g, b]) => {
    const [R, G, B] = [r, g, b].map((c) => c ** (1 / 2.2));
    const top = Math.max(R, G, B), low = Math.min(R, G, B), d = top - low;
    const h = top === R ? ((G - B) / d) % 6 : top === G ? (B - R) / d + 2 : (R - G) / d + 4;
    return ((h / 6) % 1 + 1) % 1;
  };
  const apart = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
  let gold = 0;
  let one = 0;
  let changed = 0;
  const N = 600;
  for (let n = 0; n < N; n++) {
    const look = lookOf(7, n);
    assert.equal(look.colours.length, 3);
    if (look.gold) gold += 1;
    else {
      const hues = look.colours.map(hueOf);
      for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) assert.ok(apart(hues[i], hues[j]) > 0.22, `look ${n}: hues ${hues[i].toFixed(2)} and ${hues[j].toFixed(2)} are near each other`);
    }
    if (look.style === 2) one += 1;
    if (n > 0 && JSON.stringify(look) !== JSON.stringify(lookOf(7, n - 1))) changed += 1;
  }
  assert.ok(gold > 0.1 * N && gold < 0.25 * N, `${gold} of ${N} looks are gold on black`);
  assert.ok(one > 0.1 * N && one < 0.23 * N, `${one} of ${N} looks are one colour`);
  assert.equal(changed, N - 1, 'every change brings a new look');
  assert.notDeepEqual(lookOf(7, 5), lookOf(8, 5), 'another seed gives other looks');
});

test('FX-42: within a change the look holds, a change takes LOOK_FADE seconds, and at restyle 0 the first look holds', () => {
  const a = looksAt(2, 0.62, 3);
  const b = looksAt(2, 0.97, 3);
  assert.equal(a.count, 1);
  assert.deepEqual([a.after, a.mix], [b.after, b.mix]);
  assert.ok(Math.abs(looksAt(2, 1.0 + LOOK_FADE / 2, 3).mix - 0.5) < 1e-9, 'half way through a change the looks are mixed half and half');
  assert.equal(looksAt(2, 1.0 + LOOK_FADE / 2, 3).count, 2);
  assert.deepEqual(looksAt(0, 9.3, 3), looksAt(0, 0, 3));
  // The being's phases: no two rates in a whole-number ratio of small numbers, so the whole does not come back.
  for (let i = 0; i < MORPH_RATES.length; i++) {
    for (let j = 0; j < i; j++) {
      for (let p = 1; p <= 12; p++) {
        for (let q = 1; q <= 12; q++) assert.ok(Math.abs(p * MORPH_RATES[i] - q * MORPH_RATES[j]) > 1e-3, `rates ${i} and ${j} line up as ${q} to ${p}`);
      }
    }
  }
});

test('FX-43: fine, rooted and piecemeal default to 0, and a cell\'s threshold is even between 0 and 1 and comes from the seed and its place', () => {
  const param = (name) => geometry.params.find((p) => p.name === name);
  for (const name of ['fine', 'rooted', 'piecemeal']) assert.equal(param(name).default, 0, `${name} is 0 by default`);
  for (const name of ['fine', 'cell', 'rooted', 'piecemeal']) assert.ok(!param(name).strength, `${name} is not a strength`);
  assert.deepEqual([param('cell').low, param('cell').high], [0.02, 0.2]);
  const counts = new Array(10).fill(0);
  let differ = 0;
  for (let x = -40; x < 40; x++) {
    for (let y = -30; y < 30; y++) {
      const t = cellThreshold(7, x, y);
      assert.ok(t >= 0 && t < 1);
      assert.equal(t, cellThreshold(7, x, y));
      counts[Math.floor(t * 10)] += 1;
      if (Math.abs(t - cellThreshold(8, x, y)) > 1e-9) differ += 1;
    }
  }
  for (const c of counts) assert.ok(Math.abs(c - 480) < 80, `tenths of the thresholds: ${counts}`);
  assert.ok(differ > 4700, `another seed changed ${differ} of 4800 thresholds`);
});

test('FX-44: visits and burst default to 0, visits is steady, and at visits 0 the being is there whatever the info holds', () => {
  const param = (name) => geometry.params.find((p) => p.name === name);
  assert.deepEqual([param('visits').low, param('visits').high, param('visits').default, param('visits').steady], [0, 120, 0, true]);
  assert.deepEqual([param('burst').low, param('burst').high, param('burst').default], [0, 1, 0]);
  assert.ok(!param('burst').steady && !param('burst').strength && !param('visits').strength);
  for (const info of [{}, { seconds: 13 }, { seconds: 3, sinceTop: -3 }, { sinceTop: 10.6, topLasts: 20 }, undefined]) {
    assert.deepEqual(turnOf({ visits: 0, burst: 1 }, info), { presence: 1, burst: 0 });
  }
});

const near = (got, want, what) => assert.ok(Math.abs(got - want) < 1e-9, `${what}: ${got}, not ${want}`);

test('FX-44: with no sinceTop a stay of the being is first, its middle at 0 seconds, then the wheel, then the being again', () => {
  const at = (seconds) => turnOf({ visits: 10, burst: 0 }, { seconds }).presence;
  for (const s of [0, 2, 4.9]) near(at(s), 1, `at ${s} seconds`);
  for (const s of [7, 13]) near(at(s), 0, `at ${s} seconds`);
  near(at(17), 1, 'at 17 seconds');
});

test('FX-44: with sinceTop the wheel is first, the being eases in over 1.2 seconds, and the wheel comes back', () => {
  const at = (sinceTop) => turnOf({ visits: 10, burst: 0 }, { seconds: 99, sinceTop }).presence;
  for (const s of [-3, 0, 3]) near(at(s), 0, `at sinceTop ${s}`);
  near(at(10.6), 0.5, 'half way through the arrival');
  for (const s of [11.5, 13]) near(at(s), 1, `at sinceTop ${s}`);
  near(at(23), 0, 'at sinceTop 23');
});

test('FX-44: with topLasts the hold is cut into a whole number of stays, and the end of the hold keeps the last stay whole', () => {
  const at = (sinceTop, topLasts) => turnOf({ visits: 14, burst: 1 }, { sinceTop, topLasts });
  near(at(2, 10).presence, 0, 'a stay of 5: the wheel at 2');
  for (const s of [8, 10, 12, 14]) near(at(s, 10).presence, 1, `a stay of 5: the being at ${s}`);
  for (const s of [42.5, 50, 1000]) {
    near(at(s, 42.5).presence, 0, `three stays: the wheel at ${s}`);
    assert.equal(at(s, 42.5).burst, 0);
  }
});

test('FX-44: the burst rises and falls as the being arrives, and is 0 as it leaves and with no sinceTop', () => {
  const at = (info) => turnOf({ visits: 10, burst: 1 }, info).burst;
  near(at({ sinceTop: 10.6 }), 1, 'the middle of the arrival');
  near(at({ sinceTop: 11.5 }), 0, 'the being whole');
  near(at({ sinceTop: 20.6 }), 0, 'the being leaving');
  for (let s = 0; s < 15; s += 0.05) assert.equal(at({ seconds: s }), 0, `at ${s} seconds with no sinceTop`);
  near(turnOf({ visits: 10, burst: 0.6 }, { sinceTop: 10.6 }).burst, 0.6, 'burst 0.6');
});

test('FX-44: a topLasts of 0 or under 0.1, a NaN and an infinite sinceTop are taken as not given', () => {
  const values = { visits: 10, burst: 1 };
  assert.deepEqual(turnOf(values, { seconds: 7, sinceTop: 3, topLasts: 0 }), turnOf(values, { seconds: 7, sinceTop: 3 }));
  assert.deepEqual(turnOf(values, { seconds: 7, sinceTop: 3, topLasts: 0.05 }), turnOf(values, { seconds: 7, sinceTop: 3 }));
  assert.deepEqual(turnOf(values, { seconds: 7, sinceTop: 23, topLasts: NaN }), turnOf(values, { seconds: 7, sinceTop: 23 }));
  for (const sinceTop of [NaN, Infinity, -Infinity, '3']) assert.deepEqual(turnOf(values, { seconds: 7, sinceTop }), turnOf(values, { seconds: 7 }));
  near(turnOf(values, { seconds: 7, sinceTop: NaN }).presence, 0, 'with no sinceTop, 7 seconds is the wheel');
});
