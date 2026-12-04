// Geometry (FX-36), a page prototype: the arithmetic of its speeds, beside the checks every prototype gets
// (prototype.test.mjs). Its flash test (a crossing count at every pixel, then at 5 seconds, then at 2) was deleted by
// HK-03 when the owner lifted the flash cap (CLAUDE.md, "Flashing is warned of, not capped").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import geometry, { speeds, MAX_SWINGS, HELD_SWINGS, lookOf, looksAt, LOOK_FADE, MORPH_RATES, cellThreshold } from '../effects/geometry.js';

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
