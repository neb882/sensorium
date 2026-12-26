// The straight ridges of `surface-relief` on photographs that slide under them, at the LSD draft's own values (DR-15, DR-23): nothing changes at
// once. By the seeds and the fields of patches that the page gives the effect in versions 0 to 5, and by seed 7. Each block of 20 pixels is
// compared with the same place of the scene a frame ago (slidetools.mjs). Nothing here is shown to a person.
//
// Broken to prove it (docs/reports/DR-23.md): nests that take their direction from the grain under them again. A list of values had gone stale once
// and one seed had hidden a nest that came and went, so the values are the draft's, `lead` with them, and the seeds are the page's.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { slide, installMoves } from './slidetools.mjs';
import { draftValues } from './draftvalues.mjs';
import { versionSeed } from '../lib/seed.js';
import relief from '../effects/surface-relief.js';

let site, browser, session;
before(async () => { site = await serve(); browser = await launch(); session = await openPage(browser, site); await ready(session.page); await installMoves(session.page); });
after(async () => { await browser?.close(); await site?.close(); });

const DRAFT = JSON.parse(fs.readFileSync(new URL('../profiles/lsd-draft.json', import.meta.url), 'utf8'));
const PLACE = DRAFT.effects.findIndex(({ effect }) => effect === 'surface-relief');
const DEFAULTS = Object.fromEntries(relief.params.map((param) => [param.name, param.default]));
// The bars, by picture: each lay between what the ridges did and what they did with no shrink before a change (0.59, 0.49 and 2.53 percent).
const BARS = [['scenes/room.jpg', 0.003], ['scenes/hillside.jpg', 0.002], ['photo.png', 0.008]];
const page = (version) => ({ seed: versionSeed(version, PLACE, 'surface-relief'), shared: versionSeed(version, 0, 'surfaces'), called: `version ${version}` });
const SEVEN = { seed: 7, shared: 7, called: 'seed 7' };

/** The sizes, the levels and the seeds of each test: 16 frames on 360 rows, as when the bars were set, and 6 on 720. */
const RUNS = [
  ...[0.5, 0.75, 1].map((level) => [360, 16, level, [SEVEN]]), ...[0.5, 0.75, 1].map((level) => [720, 6, level, [SEVEN]]),
  ...[[0, 1, 2], [3, 4, 5]].flatMap((versions) => [[360, 16, 0.5, versions.map(page)], [720, 6, 1, versions.map(page)]]),
];
for (const [height, frames, level, seeds] of RUNS) {
  test(`nothing changes at once on a photograph that slides, on ${height} rows, at ${level}, by ${seeds.map(({ called }) => called).join(', ')}`, async () => {
    const values = { ...DEFAULTS, ...draftValues('lsd', level) };
    assert.equal(values.corners, 1, 'the draft has straight ridges');
    for (const { seed, shared, called } of seeds) for (const [picture, bar] of BARS) {
      const { share, most } = await slide(session.page, { effect: 'surface-relief', values, picture, seed, shared, frames, width: (height * 16) / 9, height });
      console.log(`${picture}, ${height} rows, at ${level}, ${called}: ${(100 * share).toFixed(2)} percent of the blocks change by over 10 levels in a frame; the most ${most.toFixed(1)}`);
      assert.ok(share < bar, `${picture}, ${called}: ${(100 * share).toFixed(2)} percent of the blocks`);
    }
  });
}

test('no console errors while the pictures slid', () => assert.deepEqual(session.problems, []));
