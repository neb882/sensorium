// The rhythm of the deliriants' blinks (DR-25): `every` and `uneven` of `blinks` in web/profiles/deliriants-draft.json, for a second dream in most courses.
//   - Over the page's own course at 0.7, where it opens the draft, the lids of the second blink have begun to close by second 24 in at least 230 of versions 0 to 255.
//   - In none of them are the eyes shut for more than half of seconds 10 to 20.
//   - Somebody is there with the eyes open: in at most 16 of the 256 is nobody there for 6 seconds or more on end, in at most 2 nobody after the first
//     blink, and never more than two at once, nor two for more of the time than before (0.171 of it).
//
// No browser: the page's own `Schedule` and `People`, by the draft's figures. Broken to prove it: docs/reports/DR-25.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draftAt } from './scenetools.mjs';
import { valuesOf } from '../lib/profile.js';
import { versionSeed } from '../lib/seed.js';
import blinks from '../effects/blinks.js';
import { People, stayOf, walksAcross, weightOf } from '../effects/apparitions.js';

const LEVEL = 0.7;
const gpu = { program: () => null };
const VERSIONS = Array.from({ length: 256 }, (_, version) => {
  const { effects } = draftAt('deliriants', version);
  const of = (name) => { const i = effects.findIndex((e) => e.effect.name === name); return { use: effects[i], seed: versionSeed(version, i, name) }; };
  return { version, lids: of('blinks'), people: of('apparitions') };
});
/** The course's level at a second: 10 seconds up, 10 at the top, 10 down. */
const levelAt = (t) => LEVEL * Math.min(1, t / 10, (30 - t) / 10);

test('the second blink has begun by second 24 in at least 230 of 256 versions, and in none are the eyes shut for more than half of seconds 10 to 20', () => {
  let second = 0;
  let longest = 0;
  for (const { version, lids } of VERSIONS) {
    const made = blinks.create(gpu, { seed: lids.seed });
    const values = valuesOf(lids.use, LEVEL, {}, 15, LEVEL);
    const at = (seconds) => made.shutOf(values, { seconds, repeat: false });
    if (at(24).spell >= 1) second += 1;
    const shut = Array.from({ length: 200 }, (_, k) => at(10 + k / 20).shut).filter((s) => s > 0.5).length / 20;
    longest = Math.max(longest, shut);
    assert.ok(shut <= 5, `version ${version}: shut for ${shut} s of seconds 10 to 20`);
  }
  console.log(`# a second blink by second 24 in ${second} of 256; shut for ${longest} s of seconds 10 to 20 at the most`);
  assert.ok(second >= 230, `${second} of 256`);
});

test('the people follow the blinks: somebody is there when the lids open again, and no more at once than before', () => {
  let [alone, never, open, two] = [0, 0, 0, 0];
  for (const { lids, people } of VERSIONS) {
    const made = blinks.create(gpu, { seed: lids.seed });
    const crowd = new People(people.seed, 0.5);
    let [run, longest, after] = [0, 0, 0];
    for (let k = 72; k <= 229; k++) {
      const seconds = k / 10;
      const info = { seconds, repeat: false };
      const values = valuesOf(people.use, levelAt(seconds), {}, seconds, LEVEL);
      const shutting = valuesOf(lids.use, levelAt(seconds), {}, seconds, LEVEL);
      if (made.shutOf(shutting, info).shut >= 0.5) continue;
      const shuts = (from, to) => made.shutsOf(shutting, info, from, to);
      const there = crowd.at(seconds, values.ordinary, 5).filter((e) => {
        if (!(weightOf(values.people, e.p) > 0)) return false;
        const stay = stayOf(e, shuts);
        // A walker is in the frame from about 0.4 seconds after they set out to 0.4 before they are gone.
        if (walksAcross(e, values.cross) || stay.walks) return seconds > e.start + 0.4 && seconds < e.start + Math.min(e.lasts, e.fin + e.hold + e.fout - 0.1) - 0.4;
        return stay.from <= seconds && stay.to > seconds;
      }).length;
      assert.ok(there <= 2);
      open += 1;
      two += there === 2 ? 1 : 0;
      run = there ? 0 : run + 1;
      longest = Math.max(longest, run / 10);
      if (seconds > 11 && there) after += 0.1;
    }
    if (longest > 6) alone += 1;
    if (after < 0.5) never += 1;
  }
  console.log(`# nobody for 6 s on end in ${alone} of 256, nobody after the first blink in ${never}, two at once for ${(two / open).toFixed(3)} of the open time`);
  assert.ok(alone <= 16, `nobody for 6 seconds on end in ${alone} of 256`);
  assert.ok(never <= 2, `nobody after the first blink in ${never} of 256`);
  assert.ok(two / open <= 0.171, `two at once for ${two / open} of the open time`);
});
