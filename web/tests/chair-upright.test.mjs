// The chair that nobody put there, in an upright frame (DR-25): `chairNow` of web/effects/apparitions.js.
//   - At 390 by 844, 390 by 664 and 540 by 960 there is none, over versions 0 to 63 at 0.7 and at 1, with the draft's own people and share of things.
//   - A square frame has its chair.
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
import { draftAt } from './scenetools.mjs';
import { valuesOf } from '../lib/profile.js';
import { versionSeed } from '../lib/seed.js';
import { eyeLineOf } from '../effects/apparitions.js';
import { THINGS } from '../lib/things.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
const seedOf = (version, name) => versionSeed(version, DRAFT.effects.findIndex((e) => e.effect === name), name);
const PARSED = draftAt('deliriants');
/** The draft's own values of an effect at a level. */
const valuesAt = (name, level) => valuesOf(PARSED.effects.find((use) => use.effect.name === name), level, {}, 0, level);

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
    window.chairsOf = ({ seeds, lids, width, height, values }) => {
      const [effect, made] = [apparitions.create(gpu, { seed: seeds.people }), blinks.create(gpu, { seed: seeds.blinks })];
      const [input, output] = [{ width, height }, { width, height }];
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

/** Every chair of 64 versions in a frame at a level, with its version's eye line, how far it reaches and its own place. */
async function chairsIn(width, height, level, over = {}) {
  const [lids, values] = [valuesAt('blinks', level), { ...valuesAt('apparitions', level), ...over }];
  const jobs = Array.from({ length: 64 }, (_, version) => ({ seeds: { people: seedOf(version, 'apparitions'), blinks: seedOf(version, 'blinks') }, lids, width, height, values }));
  const got = await session.page.evaluate((all) => all.map((job) => window.chairsOf(job)), jobs);
  return got.flatMap((chairs, i) => chairs.map((chair) => {
    const { sides } = THINGS[chair.name];
    const [near, far] = chair.facing > 0 ? sides : [sides[1], sides[0]];
    return { ...chair, words: `version ${i} at ${width} by ${height}, from ${chair.from}`, line: eyeLineOf(jobs[i].seeds.people), reach: [near * chair.size, far * chair.size], own: chair.left ? chair.in : 1 - chair.in };
  }));
}
const close = (a, b, words) => assert.ok(Math.abs(a - b) < 1e-6, `${words}: ${a} and not ${b}`);

test('in a frame narrower than it is high there is no chair, at 0.7 and at 1, where a square one has some', async () => {
  for (const level of [0.7, 1]) {
    for (const [width, height] of [[390, 844], [390, 664], [540, 960]]) assert.deepEqual((await chairsIn(width, height, level)).map((c) => c.words), []);
    const square = await chairsIn(540, 540, level);
    assert.ok(square.length >= 20, `${square.length} chairs in a square frame at ${level}`);
  }
});

test('at 640 by 360 and 960 by 540 every chair has the place and size it had', async () => {
  for (const [width, height] of [[640, 360], [960, 540]]) for (const people of [0, 1]) {
    const chairs = await chairsIn(width, height, 1, { people });
    assert.ok(chairs.length >= 40, `${chairs.length} chairs`);
    for (const c of chairs) {
      close(c.y, 1.1 * height, `${c.words}: its feet`);
      close(c.size, (((1.1 - c.line) / (0.975 * 0.932)) * 1.1 * height) / 1.75, `${c.words}: its size`);
      if (!people) close(c.x, Math.min(Math.max(c.own * width, c.reach[0]), width - c.reach[1]), `${c.words}: its place`);
    }
  }
});
