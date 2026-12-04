// Geometry (FX-36), a page prototype: the arithmetic of its speeds, beside the checks every prototype gets
// (prototype.test.mjs). Its flash test (a crossing count at every pixel, then at 5 seconds, then at 2) was deleted by
// HK-03 when the owner lifted the flash cap (CLAUDE.md, "Flashing is warned of, not capped").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speeds, MAX_SWINGS, HELD_SWINGS } from '../effects/geometry.js';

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
