// Geometry (FX-36), a page prototype: the arithmetic of its speeds, beside the checks every prototype gets
// (prototype.test.mjs). Its flash test (a crossing count at every pixel, then at 5 seconds, then at 2) was deleted by
// HK-03 when the owner lifted the flash cap (CLAUDE.md, "Flashing is warned of, not capped").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import geometry, { speeds, MAX_SWINGS, HELD_SWINGS, lookOf, looksAt, LOOK_FADE, MORPH_RATES, cellThreshold, turnOf, placeAt, placesOf, staysOf, foldsOf, FOLD_FACTORS, WHOS, COVERS, worldOf, stayCountOf, changeKind, WORLDS, CHANGES } from '../effects/geometry.js';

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

test('FX-49: places runs 0 to 1 from 0 and is steady, and at places 0 or visits 0 there is no place to choose', () => {
  const param = geometry.params.find((p) => p.name === 'places');
  assert.deepEqual([param.low, param.high, param.default, param.steady, !!param.strength], [0, 1, 0, true, false]);
  for (const info of [{ sinceTop: 20, topLasts: 56 }, { seconds: 40 }, {}]) {
    assert.equal(placeAt({ places: 0, visits: 14 }, info, 7), null);
    assert.equal(placeAt({ visits: 14 }, info, 7), null);
    assert.equal(placeAt({ places: 1, visits: 0 }, info, 7), null);
  }
});

test('FX-49: over seeds 1 to 200 and a hold of 56 seconds in stays of 14, the seed chooses the places as the order asks', () => {
  // FX-57: the first stay is drawn too at places 1 (never the being over the hall), and the count of stays follows the
  // world's pace (stayCountOf).
  const values = { places: 1, visits: 14 };
  const whoCount = [0, 0, 0, 0];
  const familyCount = [0, 0, 0, 0];
  const orders = new Set();
  let after = 0;
  let halls = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const count = stayCountOf(14, 56, worldOf(seed));
    const list = placesOf(seed, 1, count);
    assert.notEqual(list[0].who, 3, `seed ${seed}: the first stay is the being over the hall`);
    if (list[0].who === 0) assert.equal(list[0].factor, 1, `seed ${seed}: a first stay of the wheel keeps the profile's folds`);
    for (let n = 1; n < count; n++) {
      assert.notEqual(list[n].who, list[n - 1].who, `seed ${seed}: stays ${n - 1} and ${n} have the same who`);
      // A being hides what is behind it, so a being after a being would be a cover over no change of place.
      assert.ok(!(list[n].who % 2 === 1 && list[n - 1].who % 2 === 1), `seed ${seed}: stays ${n - 1} and ${n} are both a being`);
      whoCount[list[n].who] += 1;
      after += 1;
      if (list[n].who >= 2) {
        familyCount[list[n].form] += 1;
        halls += 1;
      }
    }
    if (seed <= 20) orders.add(list.map((p) => p.who).join(''));
    const lengths = staysOf(seed, 1, count, 56);
    assert.ok(Math.abs(lengths.reduce((a, b) => a + b, 0) - 56) < 1e-3, `seed ${seed}: the stays add up to ${lengths.reduce((a, b) => a + b, 0)}`);
    for (const l of lengths) assert.ok(l >= 0.5 * (56 / count) && l <= 1.7 * (56 / count), `seed ${seed}: a stay of ${l} seconds of ${count}`);
    // The stays that placeAt walks are the ones placesOf and staysOf give.
    let start = 0;
    for (let n = 0; n < count; n++) {
      const middle = placeAt(values, { sinceTop: start + lengths[n] / 2, topLasts: 56 }, seed);
      assert.deepEqual(middle.place, list[n], `seed ${seed}: the middle of stay ${n}`);
      assert.equal(middle.cover, 0);
      start += lengths[n];
    }
  }
  for (const [i, c] of whoCount.entries()) assert.ok(c >= 0.1 * after, `${WHOS[i]} is in ${c} of ${after} stays`);
  for (const [i, c] of familyCount.entries()) assert.ok(c >= 0.1 * halls, `family ${i} is in ${c} of ${halls} hall stays`);
  assert.ok(orders.size >= 10, `seeds 1 to 20 give ${orders.size} orders of who: ${[...orders]}`);
});

test('FX-49: the cells round the centre are the profile\'s folds times a factor, to the nearest even number from 4 to 16, a tie going down', () => {
  assert.deepEqual(FOLD_FACTORS.map((f) => foldsOf(12, f)), [8, 12, 14, 16]);
  assert.deepEqual(FOLD_FACTORS.map((f) => foldsOf(6, f)), [4, 6, 8, 8]);
  assert.equal(foldsOf(7, 1), 7, 'a factor of 1 keeps the profile\'s own folds');
  assert.equal(foldsOf(16, 1.5), 16);
  assert.equal(foldsOf(4, 0.75), 4);
});

test('FX-49: below places 1 a stay keeps today\'s turn and factor more often, and the shares lean toward 1', () => {
  let kept = 0;
  let ones = 0;
  let total = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const list = placesOf(seed, 0.25, 6);
    for (let n = 1; n < 6; n++) {
      total += 1;
      if (list[n].who === n % 2) kept += 1;
      if (list[n].factor === 1) ones += 1;
    }
    for (const l of staysOf(seed, 0.25, 4, 56)) assert.ok(l > 0.85 * 14 && l < 1.15 * 14, `seed ${seed}: a stay of ${l} at places 0.25`);
    assert.deepEqual(staysOf(seed, 0, 4, 56), [14, 14, 14, 14]);
  }
  assert.ok(kept > 0.75 * total, `${kept} of ${total} stays kept today's turn`);
  assert.ok(ones > 0.75 * total, `${ones} of ${total} stays kept a factor of 1`);
});

test('FX-49: a flare or black change is covered from the start of a stay for min(1.2, a third of the stay), whole at its middle, where the place switches; FX-57: a dissolve takes twice that, with no cover; FX-111: both name the two places and their mix, a cover from 0.35 to 0.65 of it', () => {
  // FX-57 changed this test: the kinds are now drawn from the world's shares, a dissolve among them, and stay 0 opens with a
  // change from the wheel where it is not the wheel.
  const values = { places: 1, visits: 14 };
  const seen = { flare: 0, black: 0, dissolve: 0 };
  for (const seed of [3, 4, 5, 6, 7, 8, 9, 10]) {
    const world = worldOf(seed);
    const count = stayCountOf(14, 56, world);
    const lengths = staysOf(seed, 1, count, 56);
    const list = placesOf(seed, 1, count);
    const WHEEL = { who: 0, factor: 1, form: null, inwardSign: 1, turnSign: 1 };
    let start = 0;
    for (let n = 0; n < count; n++) {
      const before = n === 0 ? WHEEL : list[n - 1];
      const changes = JSON.stringify(before) !== JSON.stringify(list[n]);
      start += n === 0 ? 0 : lengths[n - 1];
      if (!changes) continue;
      const kind = changeKind(seed, n, world);
      assert.equal(kind, placeAt(values, { sinceTop: start + 0.05, topLasts: 56 }, seed).kind);
      seen[kind] += 1;
      const cover = Math.min(1.2, lengths[n] / 3);
      const ease = kind === 'dissolve' ? 2 * cover : cover;
      const at = (into) => placeAt(values, { sinceTop: start + into, topLasts: 56 }, seed);
      assert.deepEqual(at(ease / 2 - 0.01).place, before, `seed ${seed}, stay ${n}: before the middle the old place`);
      assert.deepEqual(at(ease / 2 + 0.01).place, list[n], `seed ${seed}, stay ${n}: after the middle the new place`);
      assert.equal(at(ease + 0.01).cover, 0, 'the change is over by the end of the ease');
      assert.equal(at(ease + 0.01).other, undefined, 'the dissolve is over by the end of the ease');
      assert.deepEqual(at(ease / 2 - 0.01).other, list[n], 'before the middle the other is the place after');
      assert.deepEqual(at(ease / 2 + 0.01).other, before, 'after the middle the other is the place before');
      assert.deepEqual(at(ease / 2).numbers, [Math.max(0, n - 1), n], 'the stays of the two places');
      if (kind === 'dissolve') {
        assert.equal(at(ease / 2).cover, 0, `seed ${seed}, stay ${n}: a dissolve has no cover`);
        near(at(ease / 2).mix, 0.5, `seed ${seed}, stay ${n}: the mix at the middle of a dissolve`);
        assert.ok(at(0.1 * ease).mix > 0 && at(0.1 * ease).mix < 0.1);
      } else {
        assert.equal(at(ease / 2).cover, 1, `seed ${seed}, stay ${n}: the middle of the change is not covered whole`);
        // FX-111: the two places are mixed in sight, over the middle three tenths alone.
        near(at(ease / 2).mix, 0.5, `seed ${seed}, stay ${n}: the mix at the middle of a ${kind}`);
        assert.equal(at(0.349 * ease).mix, 0, 'before 0.35 only the place before is drawn');
        assert.ok(at(0.36 * ease).mix > 0 && at(0.64 * ease).mix < 1, 'from 0.35 to 0.65 both are');
        assert.equal(at(0.651 * ease).mix, 1, 'after 0.65 only the place after is drawn');
        assert.ok(at(0.1 * ease).cover > 0 && at(0.1 * ease).cover < 1);
      }
    }
    // Before the hold the wheel, uncovered; from its end on the last stay holds.
    assert.deepEqual(placeAt(values, { sinceTop: -3, topLasts: 56 }, seed), { place: WHEEL, number: 0, cover: 0, coverColour: COVERS.black, world });
    assert.deepEqual(placeAt(values, { sinceTop: 80, topLasts: 56 }, seed).place, list[count - 1]);
    assert.equal(placeAt(values, { sinceTop: 80, topLasts: 56 }, seed).cover, 0);
  }
  for (const [kind, c] of Object.entries(seen)) assert.ok(c > 0, `no change of kind ${kind} in these seeds: ${JSON.stringify(seen)}`);
  // With no topLasts every stay is visits seconds long.
  const kinds = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const got = placeAt(values, { sinceTop: 14 + 0.6 }, seed);
    kinds.add(got.kind);
    if (got.kind === 'flare' || got.kind === 'black') assert.equal(got.cover, JSON.stringify(placesOf(seed, 1, 2)[0]) === JSON.stringify(placesOf(seed, 1, 2)[1]) ? 0 : 1);
    else assert.equal(got.cover, 0);
  }
  assert.deepEqual([...kinds].sort(), ['black', 'dissolve', 'flare']);
  // Pinned (as before FX-57, at the new clock): seed 9's change into stay 1 is a flare, whole at 0.6 seconds in, and its
  // change into stay 2 a dissolve, half way at 1.2 seconds in (the middle of its 2.4).
  assert.equal(placeAt(values, { sinceTop: 14 + 0.6 }, 9).kind, 'flare');
  assert.equal(placeAt(values, { sinceTop: 14 + 0.6 }, 9).cover, 1);
  const half = placeAt(values, { sinceTop: 28 + 1.2 }, 9);
  assert.deepEqual([half.kind, half.cover, Math.round(half.mix * 1e9) / 1e9], ['dissolve', 0, 0.5]);
  assert.ok(half.other, 'the middle of seed 9\'s dissolve has the other place beside it');
});

test('FX-57: the count of stays of each world at a hold of 120 seconds in stays of about 14, by its figures', () => {
  // max(2, round(120 / (14 * pace))): gold 1.4, ember 1.2, neon 0.8, cold 1.6, rainbow 1.
  const want = { gold: 6, ember: 7, neon: 11, cold: 5, rainbow: 9 };
  for (const world of WORLDS) assert.equal(stayCountOf(14, 120, world), want[world.name], `the ${world.name} world's count of stays`);
  assert.equal(stayCountOf(14, 120), 9, 'with no world the pace is 1');
  assert.equal(stayCountOf(14, 10, WORLDS[3]), 2, 'never under 2');
  // The count placeAt walks: the middle of the last stay of a cold seed and of a neon seed is that stay.
  for (const name of ['cold', 'neon']) {
    let seed = 1;
    while (worldOf(seed).name !== name) seed += 1;
    const lengths = staysOf(seed, 1, want[name], 120);
    const last = 120 - lengths.at(-1) / 2;
    assert.equal(placeAt({ places: 1, visits: 14 }, { sinceTop: last, topLasts: 120 }, seed).number, want[name] - 1, `seed ${seed} (${name}): the last stay's number`);
  }
});

test('FX-57: over seeds 1 to 200 each world\'s kinds of change follow its shares within 0.06', () => {
  // The order's table, written out here so that a change to WORLDS cannot carry the test with it.
  const SHARES = {
    gold: { flare: 0, black: 0.25, dissolve: 0.75 },
    ember: { flare: 0.25, black: 0, dissolve: 0.75 },
    neon: { flare: 0.5, black: 0, dissolve: 0.5 },
    cold: { flare: 0, black: 0.5, dissolve: 0.5 },
    rainbow: { flare: 0.5, black: 0.5, dissolve: 0 },
  };
  assert.deepEqual(WORLDS.map((w) => w.name), Object.keys(SHARES));
  const counts = Object.fromEntries(WORLDS.map((w) => [w.name, Object.fromEntries(CHANGES.map((k) => [k, 0]))]));
  for (let seed = 1; seed <= 200; seed++) {
    const world = worldOf(seed);
    for (let n = 0; n < 20; n++) counts[world.name][changeKind(seed, n, world)] += 1;
  }
  const report = [];
  for (const world of WORLDS) {
    const got = counts[world.name];
    const total = CHANGES.reduce((a, k) => a + got[k], 0);
    report.push(`${world.name}: ${CHANGES.map((k) => `${k} ${got[k]}`).join(', ')} of ${total}`);
    for (const kind of CHANGES) {
      const share = SHARES[world.name][kind];
      if (share === 0) assert.equal(got[kind], 0, `the ${world.name} world has a ${kind}`);
      else assert.ok(Math.abs(got[kind] / total - share) < 0.06, `the ${world.name} world: ${got[kind]} of ${total} changes are ${kind}, against a share of ${share}`);
    }
  }
  console.log(report.join('\n'));
  // With no world, a flare or black, half and half, as before FX-57.
  let flares = 0;
  for (let seed = 1; seed <= 200; seed++) for (let n = 0; n < 5; n++) if (changeKind(seed, n) === 'flare') flares += 1;
  assert.ok(Math.abs(flares / 1000 - 0.5) < 0.06, `${flares} of 1000 changes with no world are flares`);
});

test('FX-49: the same seed, values and info give the same place twice', () => {
  const values = { places: 1, visits: 14 };
  for (const info of [{ sinceTop: 20.3, topLasts: 56 }, { sinceTop: 14.6, topLasts: 56 }, { seconds: 33.3 }, { sinceTop: 400 }]) {
    assert.deepEqual(placeAt(values, info, 11), placeAt(values, info, 11), `at ${JSON.stringify(info)}`);
  }
  assert.deepEqual(placesOf(11, 1, 30), placesOf(11, 1, 30));
  assert.deepEqual(staysOf(11, 1, 4, 56), staysOf(11, 1, 4, 56));
});

test('FX-50: placeAt draws its places from info.placeSeed where it is a whole number, seed 0 among them, and from its own seed otherwise', () => {
  const values = { places: 1, visits: 14 };
  const info = { sinceTop: 30.2, topLasts: 56 };
  for (const placeSeed of [0, 5, 123456]) {
    assert.deepEqual(placeAt(values, { ...info, placeSeed }, 99), placeAt(values, info, placeSeed), `placeSeed ${placeSeed}`);
  }
  for (const placeSeed of [undefined, null, 'x', 1.5]) {
    assert.deepEqual(placeAt(values, { ...info, placeSeed }, 99), placeAt(values, info, 99), `placeSeed ${placeSeed} is not a seed`);
  }
  // Seed 0 and seed 99 choose different places over a long hold, so the first loop above can fail.
  const whos = (seed) => Array.from({ length: 30 }, (_, n) => placeAt(values, { sinceTop: 14 * n + 7 }, seed).place.who).join('');
  assert.notEqual(whos(0), whos(99));
});

test('FX-50: hall runs 0 to 1 from 0, is steady and is not a strength', () => {
  const hall = geometry.params.find((p) => p.name === 'hall');
  assert.ok(hall, 'geometry has hall');
  assert.deepEqual([hall.low, hall.high, hall.default, hall.steady, Boolean(hall.strength)], [0, 1, 0, true, false]);
});
