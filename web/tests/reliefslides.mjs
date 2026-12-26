// The slides of relief-slide.test.mjs and relief-slide-large.test.mjs: the straight ridges of `surface-relief` on photographs that slide under
// them, at the LSD draft's own values. Two files, since the one took 15 minutes on GitHub's machine and its job was cut off (2026-12-26).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { slide, installMoves } from './slidetools.mjs';
import { draftValues } from './draftvalues.mjs';
import { versionSeed } from '../lib/seed.js';
import relief from '../effects/surface-relief.js';

const DRAFT = JSON.parse(fs.readFileSync(new URL('../profiles/lsd-draft.json', import.meta.url), 'utf8'));
const PLACE = DRAFT.effects.findIndex(({ effect }) => effect === 'surface-relief');
const DEFAULTS = Object.fromEntries(relief.params.map((param) => [param.name, param.default]));
// The bars, by picture: each lay between what the ridges did and what they did with no shrink before a change (0.59, 0.49 and 2.53 percent).
const BARS = [['scenes/room.jpg', 0.003], ['scenes/hillside.jpg', 0.002], ['photo.png', 0.008]];
const page = (version) => ({ seed: versionSeed(version, PLACE, 'surface-relief'), shared: versionSeed(version, 0, 'surfaces'), called: `version ${version}` });
const SEVEN = { seed: 7, shared: 7, called: 'seed 7' };

/** A test for each level and the seeds with it: `frames` frames on `height` rows. By seed 7 at each of three levels, and by versions 0 to 5 at `level`. */
export function slides(height, frames, level) {
  let site, browser, session;
  before(async () => { site = await serve(); browser = await launch(); session = await openPage(browser, site); await ready(session.page); await installMoves(session.page); });
  after(async () => { await browser?.close(); await site?.close(); });
  for (const [at, seeds] of [...[0.5, 0.75, 1].map((each) => [each, [SEVEN]]), ...[[0, 1, 2], [3, 4, 5]].map((versions) => [level, versions.map(page)])]) {
    test(`nothing changes at once on a photograph that slides, on ${height} rows, at ${at}, by ${seeds.map(({ called }) => called).join(', ')}`, async () => {
      const values = { ...DEFAULTS, ...draftValues('lsd', at) };
      assert.equal(values.corners, 1, 'the draft has straight ridges');
      for (const { seed, shared, called } of seeds) for (const [picture, bar] of BARS) {
        const { share, most } = await slide(session.page, { effect: 'surface-relief', values, picture, seed, shared, frames, width: (height * 16) / 9, height });
        console.log(`${picture}, ${height} rows, at ${at}, ${called}: ${(100 * share).toFixed(2)} percent of the blocks change by over 10 levels in a frame; the most ${most.toFixed(1)}`);
        assert.ok(share < bar, `${picture}, ${called}: ${(100 * share).toFixed(2)} percent of the blocks`);
      }
    });
  }
  test('no console errors while the pictures slid', () => assert.deepEqual(session.problems, []));
}
