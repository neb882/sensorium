// The chair that nobody put there, in an upright frame (DR-25): `chairSize`, `chairAcross` and `chairNow` of web/effects/apparitions.js.
//   - At 390 by 844, 390 by 664 and 540 by 960, over 64 versions, with people and without: the whole chair is in the frame, takes at most a third of its
//     width, and is clear of the middle fifth.
//   - It stands where its size says: its feet are where the people's camera puts a chair of that size.
//   - At 640 by 360 and 960 by 540 every chair has the size and the feet it had, and with nobody there its place.
//
// The effect runs with a stand-in for the graphics card and the real pictures, and what it would draw is read: nothing is drawn. Broken to prove it:
// docs/reports/DR-25.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { versionSeed } from '../lib/seed.js';
import { eyeLineOf } from '../effects/apparitions.js';
import { THINGS } from '../lib/things.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
const seedOf = (version, name) => versionSeed(version, DRAFT.effects.findIndex((e) => e.effect === name), name);
const top = (written) => (written.curve ?? written).at(-1)[1];
const LIDS = Object.fromEntries(Object.entries(DRAFT.effects.find((e) => e.effect === 'blinks').params).map(([name, written]) => [name, top(written)]));

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(60000);
  await ready(session.page);
  await session.page.evaluate(async () => {
    const { default: apparitions, seen, ready: pictures } = await import('./effects/apparitions.js');
    const { default: blinks } = await import('./effects/blinks.js');
    await pictures();
    const gpu = {
      gl: { texParameteri() {}, deleteTexture() {} }, generation: 0, lost: false, frame: 1, shown: 0,
      program: (name) => name, pass() {}, release() {}, upload() {},
      create: (width, height) => ({ width, height }), acquire: (width, height) => ({ width, height }),
      readFloats: (t) => new Float32Array(4 * t.width * t.height).fill(0.4), readback: (t) => new Uint8Array(4 * t.width * t.height).fill(170),
    };
    /** The chairs of a version's first 60 seconds, one for each time one comes. */
    window.chairsOf = ({ seeds, lids, width, height, people }) => {
      const [effect, made] = [apparitions.create(gpu, { seed: seeds.people }), blinks.create(gpu, { seed: seeds.blinks })];
      const [input, output] = [{ width, height }, { width, height }];
      const values = { figures: 0, walkers: 0, spiders: 0, insects: 0, busy: 1, blur: 0, dark: 0, stir: 0, cross: 0.4, scuttle: 0, against: 0, ordinary: 0.5, people, things: 1 };
      const found = new Map();
      for (let seconds = 0; seconds < 60; seconds += 1) {
        const info = { seconds, repeat: false };
        const shuts = (from, to) => made.shutsOf(lids, info, from, to);
        effect.apply({ input, source: input, output, values, info: { ...info, ...made.shutOf(lids, info), shuts }, width, height });
        if (seen.chair && !found.has(seen.chair.from)) found.set(seen.chair.from, structuredClone(seen.chair));
      }
      effect.dispose();
      return [...found.values()];
    };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** Every chair of 64 versions in a frame, with its version's eye line and where its sides are. */
async function chairsIn(width, height, people) {
  const jobs = Array.from({ length: 64 }, (_, version) => ({ version, seeds: { people: seedOf(version, 'apparitions'), blinks: seedOf(version, 'blinks') }, lids: LIDS, width, height, people }));
  const got = await session.page.evaluate((all) => all.map((job) => window.chairsOf(job)), jobs);
  return got.flatMap((chairs, i) => chairs.map((chair) => {
    const { sides } = THINGS[chair.name];
    const [near, far] = chair.facing > 0 ? sides : [sides[1], sides[0]];
    return { ...chair, words: `version ${i} at ${width} by ${height}, from ${chair.from}`, line: eyeLineOf(jobs[i].seeds.people), reach: [near * chair.size, far * chair.size], left: chair.x - near * chair.size, right: chair.x + far * chair.size, own: chair.left ? chair.in : 1 - chair.in };
  }));
}
const close = (a, b, words) => assert.ok(Math.abs(a - b) < 1e-6, `${words}: ${a} and not ${b}`);

for (const [width, height] of [[390, 844], [390, 664], [540, 960]]) test(`at ${width} by ${height} the chair takes a third of the width at most, to one side, on the floor its size says`, async () => {
  for (const people of [0, 1]) {
    const chairs = await chairsIn(width, height, people);
    assert.ok(chairs.length >= 40, `${chairs.length} chairs`);
    assert.equal(new Set(chairs.map((c) => c.name)).size, 2);
    for (const c of chairs) {
      assert.ok(c.left >= -1e-6 && c.right <= width + 1e-6, `${c.words}: from ${c.left} to ${c.right}`);
      assert.ok(c.right - c.left <= width / 3 + 1e-6, `${c.words}: ${c.right - c.left} wide`);
      assert.ok(c.right <= 0.4 * width + 1e-6 || c.left >= 0.6 * width - 1e-6, `${c.words}: from ${c.left} to ${c.right}, in the middle fifth`);
      close(c.y, c.line * height + ((0.975 * 0.932 * 1.75) / 1.1) * c.size, `${c.words}: its feet`);
    }
  }
});

test('at 640 by 360 and 960 by 540 every chair has the place and size it had', async () => {
  for (const [width, height] of [[640, 360], [960, 540]]) for (const people of [0, 1]) {
    const chairs = await chairsIn(width, height, people);
    assert.ok(chairs.length >= 40, `${chairs.length} chairs`);
    for (const c of chairs) {
      close(c.y, 1.1 * height, `${c.words}: its feet`);
      close(c.size, (((1.1 - c.line) / (0.975 * 0.932)) * 1.1 * height) / 1.75, `${c.words}: its size`);
      if (!people) close(c.x, Math.min(Math.max(c.own * width, c.reach[0]), width - c.reach[1]), `${c.words}: its place`);
    }
  }
});
