// Ordinary things that were not there (FX-99): lib/things.js, `things` of apparitions (the chair) and of internal-hallucination.
//   - With `things` at 0 both effects give the bytes of the modules as they were before, over 40 frames each, blinks included, but for the frames in a change of place,
//     which is another since DR-25 (dream-change.test.mjs), and those with somebody who had been carried over one, whom nobody is now.
//   - Eyes open, over 100 versions of 60 seconds in the room behind the draft's own blinks: at 1 the share of the stretches that begin at a
//     full shut and have a chair is 0.35 to within a quarter of it. A chair is there on every frame of a stretch or on none, and comes and goes only between two
//     frames that are both fully shut, also while `things` rises, and while the blinks' own times move. None before the first shut, on a still, or where the view is never fully shut.
//   - At 0 it goes at once, and does not come back in that stretch.
//   - 0.36 to 0.46 of the height shows, at eye lines near 0.30 and 0.42, down to the lower edge. Where a person crosses it the person shows. It is on the other side from one who stands.
//   - Behind closed eyes, over 100 versions, 0.4 to within a quarter of it of the places with a spot have a thing, each wholly in the frame on
//     every frame, upright too, clear of whoever is there, where STRAYS has it and never in the viewer's own scene; and everything STRAYS has comes.
//   - The floor just under a thing is darker than without it.
//   - The light: at half the room's light the chair's own pixels are at most 0.7 of their level.
//   - The same frame, version and second give the same bytes, out of order too, and after a loss of the graphics.
//   - A picture that never comes leaves the scene without the thing, live and in a saved file. One that comes late is not drawn before the next shut or place.
//   - A render that waited for the pictures has the thing that a live frame before it missed, and leaves alone what the live frames keep.
//   - The chair stands where whoever is there covers it least, and its feet stay under the frame when the scene moves up.
//   - It is lit from the side the light is on, whichever way it faces; in a mirrored place the thing is the other way round, as drawn.
//   - No thing stands in the part of a place that is drawn too large or twice.
//   - The store keeps the things beside MANY people, lets both go after KEPT_FOR, and the things push nobody off the card.
//   - Nobody's picture waits behind a thing's.
//   - A first visit on another draft fetches none of them.
//   - Every picture of the table is there, under 90,000 bytes, all under 500,000, with its source written down.
//
// Broken to prove it: the table in docs/reports/FX-99.md.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { versionSeed } from '../lib/seed.js';
import { eyeLineOf, chairAcross, SHOULDERS } from '../effects/apparitions.js';
import { PLACES, STRAYS, CHANGE, planOf, changeAt, changeLasts, stretchAt, standsAt, viewOf, thingAt, thingOf } from '../effects/internal-hallucination.js';
import { THINGS } from '../lib/things.js';
import { reachOf, sheetName } from '../lib/people.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
const AT = DRAFT.effects.findIndex((e) => e.effect === 'apparitions');
const BLINKS = DRAFT.effects.findIndex((e) => e.effect === 'blinks');
/** The draft's own blinks at the top of the slider (DR-25). */
const LIDS = Object.fromEntries(Object.entries(DRAFT.effects[BLINKS].params).map(([name, written]) => [name, (written.curve ?? written).at(-1)[1]]));
const VERSIONS = Array.from({ length: 100 }, (_, i) => i);
const seedsOf = (version) => ({ seed: versionSeed(version, AT, 'apparitions'), blinks: versionSeed(version, BLINKS, 'blinks') });
const closedSeed = (version) => versionSeed(version, 0, 'closed internal-hallucination');
const PRESSED = 1000000;
/** Left over right on the chair's back with the light at the left, over the same with it at the right, at the least: 4.6 and 4.8 as it is, 2.2 and 2.3 with the light's sides or the facing the wrong way round, which leaves only the light's own slope. */
const LIT_SIDE = 3.5;
/** A place's stretches met behind the draft's blinks and with the button held: [spell, stretch]. */
const MET = [...[0, 1, 2, 3, 4, 5].flatMap((spell) => [[spell, 0], [spell, 1]]), ...Array.from({ length: 12 }, (_, n) => [PRESSED, n])];

let site, browser, session;

/** Puts `window.things` on a page, which draws one of the two effects over a scene, and what goes with it. */
async function giveThings(page) {
  await page.evaluate(async (draftLids) => {
    const { createGpu } = await import('./lib/gpu.js');
    const people = await import('./lib/people.js');
    const blinks = (await import('./effects/blinks.js')).default;
    const modules = { open: await import('./effects/apparitions.js'), closed: await import('./effects/internal-hallucination.js') };
    const pictures = new Map();
    const pictureOf = async (scene, width, height, dim) => {
      const key = [scene, width, height, dim].join(' ');
      if (!pictures.has(key)) {
        const context = new OffscreenCanvas(width, height).getContext('2d');
        context.drawImage(await createImageBitmap(await (await fetch(`./scenes/${scene}.jpg`)).blob()), 0, 0, width, height);
        const { data } = context.getImageData(0, 0, width, height);
        for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] *= dim;
        pictures.set(key, data);
      }
      return pictures.get(key);
    };
    const hashOf = (bytes) => { let h = 2166136261; for (const b of bytes) h = Math.imul(h ^ b, 16777619) >>> 0; return h; };
    /** The blinks of the draft at the top, or `values` of them. */
    const lidsOf = (gpu, seed, values = {}) => {
      const made = blinks.create(gpu, { seed });
      const all = { ...draftLids, ...values };
      return (info, over = {}) => { const v = { ...all, ...over }; return { ...made.shutOf(v, info), shuts: (from, to) => made.shutsOf(v, info, from, to) }; };
    };
    /**
     * Draws `frames` in order with one instance of `eyes` ('open' or 'closed') or of a `module` of the tests. A frame is { at, spell, set, lids, moved }: `at` its second, or the seconds the
     * eyes have been shut. `keep` is 'bytes', 'hash' or nothing. Gives of each { out, thing, people, person, shut, place }.
     */
    window.things = async ({ eyes = 'open', module = null, seed = 0, blinks: lidSeed = 0, lids = {}, scene = 'room', dim = 1, width = 640, height = 360, values = {}, frames, keep = null, wait = true, waited = true, fresh = false, still = false }) => {
      const gpu = fresh ? createGpu(document.createElement('canvas')) : (window.oneCard ??= createGpu(document.createElement('canvas')));
      const tools = module ? await import(module) : modules[eyes];
      if (wait) await tools.ready();
      const [input, output] = [0, 1].map(() => gpu.acquire(width, height, 'rgba8'));
      gpu.upload(input, width, height, await pictureOf(scene, width, height, dim));
      const effect = tools.default.create(gpu, { seed });
      const shutAt = lidsOf(gpu, lidSeed, lids);
      const open = { figures: 0, walkers: 0, spiders: 0, insects: 0, people: 0, ordinary: 1, busy: 1, blur: 0.004, dark: 0.2, stir: 0.5, cross: 0, scuttle: 0, against: 0 };
      const out = frames.map((frame) => {
        const f = typeof frame === 'number' ? { at: frame } : frame;
        const base = still ? {} : { seconds: f.at, repeat: false };
        const info = eyes === 'open' ? { ...base, ...(still ? {} : shutAt(base, f.lids)), ...(f.moved ? { moved: f.moved } : {}) } : { ...base, spell: f.spell, shutFor: f.at, scene: input, waited };
        effect.apply({ input, output, values: { ...(eyes === 'open' ? open : { amount: 1 }), ...values, ...f.set }, info, width, height });
        const { seen } = tools;
        return {
          out: keep === 'bytes' ? Array.from(gpu.readback(output)) : keep === 'hash' ? hashOf(gpu.readback(output)) : null,
          thing: structuredClone(eyes === 'open' ? seen.chair : seen.thing) ?? null, shut: info.shut,
          people: eyes === 'open' ? seen.people.map((p) => ({ key: p.key, x: p.x, size: p.size, walks: p.walks, share: p.share, build: p.e.build, slim: p.slim })) : null, person: eyes === 'closed' ? seen.person : null, place: seen.place, stretch: seen.stretch,
        };
      });
      effect.dispose();
      if (wait) people.letGo();
      for (const t of [input, output]) gpu.release(t);
      if (fresh) gpu.gl.getExtension('WEBGL_lose_context')?.loseContext();
      return out;
    };
    /** The middles of the full shuts up to `until`. */
    window.shutsUntil = (lidSeed, until, lids = {}) => lidsOf(window.oneCard ??= createGpu(document.createElement('canvas')), lidSeed, lids)({ seconds: 0, repeat: false }).shuts(-Infinity, until);
  }, LIDS);
}

const draw = (given, on = session.page) => on.evaluate((g) => window.things(g), given);

before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(120000);
  await ready(session.page);
  await giveThings(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** Whether a place is changing at a frame behind closed eyes, now or as it was. */
const changing = (seed, { spell, at }) => { const n = stretchAt(seed, spell, at); return n > 0 && at - changeAt(seed, spell, n) <= Math.max(changeLasts(spell), CHANGE); };

test('with `things` at 0 both effects give the bytes of the modules as they were', async () => {
  // A card for each: shaders are kept by their names, which both modules use, so that on one card the second would be drawn by the first's (DR-25).
  const size = { width: 320, height: 180, keep: 'hash', fresh: true };
  const jobs = [
    { ...size, ...seedsOf(3), values: { people: 1, ordinary: 0.5, cross: 0.4, insects: 1, spiders: 0.6, figures: 0.5, things: 0 }, frames: Array.from({ length: 40 }, (_, i) => 1.5 * i) },
    { ...size, eyes: 'closed', seed: closedSeed(1), values: { things: 0 }, frames: Array.from({ length: 40 }, (_, i) => ({ spell: i < 20 ? 1 : PRESSED, at: i < 20 ? 0.6 * i : 1.3 * (i - 20) })) },
  ];
  for (const job of jobs) {
    const now = await draw(job);
    const then = await draw({ ...job, module: job.eyes ? './tests/things-before-closed.mjs' : './tests/things-before.mjs' });
    const still = job.frames.map((f, i) => i).filter((i) => !job.eyes || !(changing(job.seed, job.frames[i]) || then[i].person?.carried));
    assert.ok(still.length >= 25, `${still.length} frames outside of a change`);
    assert.deepEqual(still.map((i) => now[i].out), still.map((i) => then[i].out));
    assert.ok(new Set(now.map((f) => f.out)).size > 20);
    // The comparison sees a thing where there is one.
    const on = await draw({ ...job, values: { ...job.values, things: 1 } });
    assert.ok(on.some((f, i) => f.thing && f.out !== now[i].out));
  }
});

/** The seconds a version is looked at: every 0.4, and close to either side of the middle of each shut and of its ends. */
const looksOf = (shuts, until = 60) => [...new Set([...Array.from({ length: Math.ceil(until / 0.4) }, (_, i) => 0.4 * i), ...shuts.flatMap(([a, b]) => [a - 0.04, a + 0.01, (a + b) / 2 - 0.02, (a + b) / 2 + 0.02, b - 0.01, b + 0.04])])].filter((t) => t >= 0 && t < until).sort((a, b) => a - b);

/** Nothing comes, goes or becomes another between two frames unless the view is fully shut at both. */
function onlyBehindLids(frames, words) {
  for (let i = 1; i < frames.length; i++) {
    const [a, b] = [frames[i - 1], frames[i]];
    const same = a.thing?.from === b.thing?.from && a.thing?.name === b.thing?.name;
    assert.ok(same || (a.shut >= 0.999 && b.shut >= 0.999), `${words}: ${a.thing?.name} became ${b.thing?.name} with the lids ${a.shut} and ${b.shut} shut`);
  }
}

for (const half of [0, 1]) test(`eyes open, over 100 versions: a third of the stretches have a chair, wholly or not at all (${half + 1} of 2)`, async () => {
  let [all, having] = [0, 0];
  const names = new Set();
  for (const version of VERSIONS.filter((v) => v % 2 === half)) {
    const { seed, blinks } = seedsOf(version);
    const shuts = await session.page.evaluate(([b]) => window.shutsUntil(b, 60), [blinks]);
    const middles = shuts.map(([a, b]) => (a + b) / 2).filter((m) => m < 59.9);
    const looks = looksOf(shuts);
    const frames = await draw({ seed, blinks, width: 64, height: 36, values: { things: 1 }, frames: looks });
    onlyBehindLids(frames, `version ${version}`);
    const byStretch = middles.map(() => []);
    frames.forEach((f, i) => {
      const n = middles.filter((m) => m <= looks[i]).length;
      if (n === 0) assert.equal(f.thing, null, `version ${version}: before the first shut`);
      else byStretch[n - 1].push(f.thing);
    });
    for (const there of byStretch) {
      assert.ok(there.length && (there.every(Boolean) || !there.some(Boolean)), `version ${version}: a stretch in which it is there and not there`);
      all += 1;
      having += there[0] ? 1 : 0;
      if (there[0]) names.add(there[0].name);
    }
  }
  assert.ok(all >= 100, `${all} stretches`);
  // Half the versions each: the bound of the whole, 0.35 to within a quarter of it.
  assert.ok(Math.abs(having / all - 0.35) < 0.35 / 4, `${having} of ${all} stretches have one`);
  assert.deepEqual([...names].sort(), ['chair-behind', 'chair-turned']);
});

test('while `things` rises, and while the blinks\' own times move with it, a chair still comes and goes only behind the lids; at 0 it goes at once and for that stretch', async () => {
  let met = 0;
  for (const moving of [false, true]) for (let version = 0; version < 20; version++) {
    const { seed, blinks } = seedsOf(version);
    const frames = Array.from({ length: 600 }, (_, i) => ({ at: 0.1 * i, set: { things: i / 599 }, lids: moving ? { shut: 3 + (3 * i) / 599, every: 14 + (6 * i) / 599 } : {} }));
    const got = await draw({ seed, blinks, width: 64, height: 36, frames });
    onlyBehindLids(got, `version ${version}${moving ? ', the blinks moving' : ''}`);
    met += got.some((f) => f.thing) ? 1 : 0;
  }
  assert.ok(met > 10, `${met} met one`);
  // Down to 0 in the middle of a stretch, and up again.
  const { seed, blinks, from, next } = await withChair();
  const off = await draw({ seed, blinks, width: 64, height: 36, values: { things: 1 }, frames: [from + 0.1, from + 5, { at: from + 5.1, set: { things: 0 } }, from + 5.2, next - 0.1] });
  assert.deepEqual(off.map((f) => Boolean(f.thing)), [true, true, false, false, false]);
});

/** A version with a chair in the stretch after shut `n`, and whose eye line and neighbours are as `also` has them. */
async function withChair(also = () => true, count = 100) {
  for (let version = 0; version < count; version++) {
    const { seed, blinks } = seedsOf(version);
    const middles = (await session.page.evaluate(([b]) => window.shutsUntil(b, 100), [blinks])).map(([a, b]) => (a + b) / 2);
    const got = await draw({ seed, blinks, width: 64, height: 36, values: { things: 1 }, frames: middles.slice(0, -1).map((m) => m + 4) });
    const n = got.findIndex((f, i) => f.thing && also({ version, seed, got, i }));
    if (n >= 0) return { version, seed, blinks, from: middles[n], next: middles[n + 1], after: middles[n + 2], chair: got[n].thing };
  }
  throw new Error('no version has one');
}

test('there is none on a still, nor where the blinks do not shut the view', async () => {
  const { seed, blinks, from } = await withChair();
  assert.equal((await draw({ seed, blinks, width: 64, height: 36, values: { things: 1 }, still: true, frames: [from + 4] }))[0].thing, null);
  const open = await draw({ seed, blinks, width: 64, height: 36, values: { things: 1 }, lids: { closed: 0.9 }, frames: looksOf([], 40) });
  assert.ok(open.every((f) => f.thing === null));
});

/** The pixels two pictures differ in by more than `by` levels. */
const differs = (a, b, by = 6) => { const out = []; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > by) out.push(i / 4); return out; };

// A man there is (1.1 - line) / (0.975 * 0.932) of the height tall and the chair 1.1 / 1.75 of that, so 0.553 at a line of 0.30 and 0.470 at 0.42. The feet are 0.1 under the frame: 0.453 and 0.370 show.
test('0.36 to 0.46 of the height of the chair shows, down to the lower edge, at both ends of the eye lines', async () => {
  for (const [low, high] of [[0.3, 0.31], [0.41, 0.42]]) {
    const { seed, blinks, from } = await withChair(({ seed: s }) => eyeLineOf(s) >= low && eyeLineOf(s) <= high);
    const [on] = await draw({ seed, blinks, keep: 'bytes', values: { things: 1 }, frames: [from + 4] });
    const [off] = await draw({ seed, blinks, keep: 'bytes', values: { things: 0 }, frames: [from + 4] });
    const rows = differs(on.out, off.out).map((i) => Math.floor(i / 640));
    const shows = 1 - rows.reduce((a, b) => Math.min(a, b), Infinity) / 360;
    assert.ok(shows >= 0.36 && shows <= 0.46, `${shows} shows at an eye line of ${eyeLineOf(seed)}`);
    assert.equal(rows.reduce((a, b) => Math.max(a, b), 0), 359, 'it goes on to the lower edge');
    assert.ok(on.thing.y > 360 && on.thing.y + THINGS[on.thing.name].under * on.thing.size > 360, 'its feet are under it');
  }
});

test('where somebody crosses the chair they show and not it', async () => {
  let crossed = 0;
  for (let version = 0; version < 40 && crossed < 3; version++) {
    const { seed, blinks } = seedsOf(version);
    const times = Array.from({ length: 160 }, (_, i) => 10 + 0.25 * i);
    const set = { people: 1, cross: 1 };
    const got = await draw({ seed, blinks, width: 64, height: 36, values: { ...set, things: 1 }, frames: times });
    const i = got.findIndex((f) => f.thing && f.shut === 0 && f.people.some((p) => p.walks && p.share > 0.99 && Math.abs(p.x - f.thing.x) < 0.04 * 36));
    if (i < 0) continue;
    const at = { seed, blinks, keep: 'bytes', frames: [times[i]] };
    const [both, person, chair, none] = await Promise.all([{ ...set, things: 1 }, set, { things: 1 }, {}].map(async (values) => (await draw({ ...at, values }))[0].out));
    const inChair = new Set(differs(chair, none, 25));
    const shared = differs(person, none, 25).filter((k) => inChair.has(k));
    if (shared.length < 500) continue;
    crossed += 1;
    const far = (a, k) => Math.abs(both[4 * k] - a[4 * k]) + Math.abs(both[4 * k + 1] - a[4 * k + 1]) + Math.abs(both[4 * k + 2] - a[4 * k + 2]);
    const theirs = shared.filter((k) => far(person, k) <= 6).length;
    assert.ok(theirs > 0.9 * shared.length, `version ${version}: ${theirs} of ${shared.length} pixels are the person's`);
  }
  assert.equal(crossed, 3);
});

test('the chair is on the other side from somebody who stands there', async () => {
  let met = 0;
  for (let version = 0; version < 60; version++) {
    const { seed, blinks } = seedsOf(version);
    const got = await draw({ seed, blinks, width: 64, height: 36, values: { people: 1, things: 1 }, frames: Array.from({ length: 100 }, (_, i) => 10 + i) });
    const byChair = Map.groupBy(got.filter((f) => f.thing && f.thing.from < 55), (f) => f.thing.from); // seen to the end of its stay
    for (const frames of byChair.values()) {
      const stand = new Set(frames.flatMap((f) => f.people.filter((p) => !p.walks && p.share > 0).map((p) => p.x)));
      // Nobody, or some at both sides or in the middle, tells nothing.
      if (!stand.size || ![-1, 1].some((side) => [...stand].every((at) => side * (at / 64 - 0.5) > 0.03))) continue;
      const [x] = stand;
      met += 1;
      assert.ok((x - 32) * (frames[0].thing.x - 32) < 0, `version ${version}: a person at ${x} and the chair at ${frames[0].thing.x} of 64`);
    }
  }
  assert.ok(met >= 5, `${met} met`);
});

test('the chair moves with a scene that moves, as somebody who stands does', async () => {
  const { seed, blinks, from } = await withChair();
  const moved = { x: 12, y: 0, turn: 0.02, zoom: 1.1, speed: 0, cuts: 0 };
  const still = { x: 0, y: 0, turn: 0, zoom: 1, speed: 0, cuts: 0 };
  const [a, b] = await draw({ seed, blinks, values: { things: 1 }, frames: [{ at: from + 4, moved: still }, { at: from + 4.1, moved }] });
  assert.ok(Math.abs(b.thing.size / a.thing.size - 1.1) < 1e-6 && Math.abs(b.thing.turn - 0.02) < 1e-9);
  // About the middle of the frame, turned clockwise.
  const [u, v] = [a.thing.x - 320, a.thing.y - 180];
  assert.ok(Math.abs(b.thing.x - (320 + 1.1 * (Math.cos(0.02) * u - Math.sin(0.02) * v) + 12)) < 1e-6);
});

test('behind closed eyes, over 100 versions: how often, which, where, wholly in the frame and clear of whoever is there', () => {
  const allowed = new Map(PLACES.map((p) => [p.name, STRAYS.filter((s) => s.places.includes(p.name))]));
  assert.deepEqual(PLACES.filter((p) => p.spots).map((p) => p.name).sort(), ['car-park', 'corridor', 'living-room', 'stairs', 'street']);
  for (const [width, height] of [[640, 360], [360, 640]]) {
    let [all, having] = [0, 0];
    const came = new Set();
    for (const version of VERSIONS) for (const [spell, n] of MET) {
      const seed = closedSeed(version);
      const from = changeAt(seed, spell, n);
      const until = changeAt(seed, spell, n + 1) + changeLasts(spell);
      const planAt = (t) => planOf(seed, spell, t, width, height, undefined, undefined, () => 0.4);
      const plan = planAt(from + 2.5);
      if (plan.now.n !== n) continue;
      const { now } = plan;
      if (now.i < 0) { assert.equal(now.thing, null, 'one in the viewer\'s own scene'); continue; }
      const place = PLACES[now.i];
      if (!place.spots) { assert.equal(now.thing, null, `one in the ${place.name}`); continue; }
      all += 1;
      if (!now.thing) continue;
      having += 1;
      const { name, spot, facing } = now.thing;
      const stray = allowed.get(place.name).find((s) => s.views.includes(name));
      assert.ok(stray, `${name} in the ${place.name}`);
      came.add(`${place.name} ${stray.name}`);
      for (let t = from; t < until; t += 0.5) {
        const p = planAt(t);
        const [s, who] = p.now.n === n ? [p.now, p.who] : [p.last, p.whoLast];
        assert.deepEqual([s.thing?.name, s.thing?.spot], [name, spot], 'the same for all of the stretch');
        const { box } = thingAt(s, name, spot, facing, viewOf(seed, spell, n, s.t), width, height);
        assert.ok(box[0] >= 0 && box[1] >= 0 && box[2] <= width && box[3] <= height, `version ${version}, ${spell} ${n}: ${name} in the ${place.name} at ${box.map(Math.round)} of ${width} by ${height}`);
        if (!who) continue;
        assert.notEqual(who.person.act, 'walks');
        const at = standsAt(seed, spell, s, who.person, s.t, width, height);
        const reach = reachOf(sheetName(who.person.who, who.person.act === 'sits' ? 'sit' : 'stand')) * at.size;
        assert.ok(box[2] < at.x - reach || box[0] > at.x + reach || box[3] < at.y - at.size || box[1] > at.y, `version ${version}, ${spell} ${n}: ${name} and somebody in the ${place.name}`);
      }
    }
    if (width > height) assert.ok(Math.abs(having / all - 0.4) < 0.1, `${having} of ${all} have one`);
    const every = [...allowed].filter(([place]) => PLACES.find((p) => p.name === place).spots).flatMap(([place, strays]) => strays.map((s) => `${place} ${s.name}`));
    if (width > height) assert.deepEqual([...came].sort(), every.sort());
    else for (const [place, strays] of allowed) if (strays.length) assert.ok([...came].some((c) => c.startsWith(`${place} `)), `upright, none in the ${place}`);
  }
});

/** The first stretch with a thing for each place and thing, as [{ seed, spell, n, at, name, place }], at 640 by 360. */
function eachThing() {
  const found = new Map();
  for (const version of VERSIONS) for (const [spell, n] of MET) {
    const seed = closedSeed(version);
    const at = changeAt(seed, spell, n) + 3.5;
    const { now } = planOf(seed, spell, at, 640, 360, undefined, undefined, () => 0.4);
    if (now.n !== n || !now.thing) continue;
    const key = `${PLACES[now.i].name} ${now.thing.name}`;
    if (!found.has(key)) found.set(key, { seed, spell, n, at, name: now.thing.name, place: PLACES[now.i].name });
  }
  return [...found.values()];
}

test('the floor just under each thing is darker than without it', async () => {
  const all = eachThing();
  assert.ok(all.length >= 15, `${all.length} kinds`);
  const got = await session.page.evaluate(async (jobs) => {
    const out = [];
    for (const { seed, spell, at } of jobs) {
      const pair = [];
      // From the start of the spell each time: a stretch keeps the share it was first drawn with.
      for (const things of [0.4, 0]) pair.push((await window.things({ eyes: 'closed', seed, values: { things }, frames: [{ spell, at: 0 }, { spell, at }], keep: 'bytes' }))[1]);
      const [{ thing, out: a }, { out: b }] = pair;
      // Right under its lowest edge. A chair touches the floor with its feet alone: there it is the floor between them, to both sides of its middle.
      const chair = thing.name.startsWith('chair');
      const [left, , right, low] = thing.box;
      const bottom = chair ? thing.y - 0.04 * thing.size : low;
      const under = (x) => !chair || (Math.abs(x - thing.x) > 0.08 * thing.size && Math.abs(x - thing.x) < 0.18 * thing.size);
      const sums = [0, 0];
      const end = chair ? thing.y + 0.04 * thing.size : Math.ceil(low + Math.max(2, 0.05 * thing.size));
      for (let y = Math.floor(bottom); y <= end; y++) for (let x = Math.floor(left); x <= right; x++) if (under(x)) for (let c = 0; c < 3; c++) { sums[0] += a[4 * (y * 640 + x) + c]; sums[1] += b[4 * (y * 640 + x) + c]; }
      out.push({ name: thing.name, ratio: sums[0] / sums[1] });
    }
    return out;
  }, all);
  got.forEach((g, i) => assert.ok(g.ratio < 0.985, `${g.name} in the ${all[i].place}: the floor under it is at ${g.ratio.toFixed(3)} of its level`));
});

test('the chair is in the light of the room: at half the light it is at most 0.7 as light', async () => {
  const { seed, blinks, from } = await withChair();
  const levels = [];
  for (const dim of [1, 0.5]) {
    const [on] = await draw({ seed, blinks, dim, keep: 'bytes', values: { things: 1 }, frames: [from + 4] });
    const { name, x, y, size, facing } = on.thing;
    // Well within its back.
    const { sides } = THINGS[name];
    let [sum, n] = [0, 0];
    for (let v = Math.round(y - 0.85 * size); v < y - 0.5 * size; v++) for (let k = 0; k < 0.4 * sides[0] * size; k++) { const i = 4 * (v * 640 + Math.round(x - facing * k)); sum += on.out[i] + on.out[i + 1] + on.out[i + 2]; n += 3; }
    assert.ok(n > 500);
    levels.push(sum / n);
  }
  assert.ok(levels[1] / levels[0] <= 0.7, `${levels}`);
});

test('the same frame, version and second give the same bytes, out of order and after a loss of the graphics', async () => {
  const { seed, blinks, from, next } = await withChair();
  const open = [from + 0.5, from + 3.5, from + 6, from + 9, next - 0.2, next + 0.2].map((at) => ({ at }));
  const dream = eachThing()[0];
  const jobs = [
    { seed, blinks, values: { people: 1, things: 1 }, frames: open },
    { eyes: 'closed', seed: dream.seed, values: { things: 0.4 }, frames: [-3, -1, 0, 1, 2].map((d) => ({ spell: dream.spell, at: Math.max(dream.at + d, 0) })) },
  ];
  for (const job of jobs) {
    const given = { ...job, width: 320, height: 180, keep: 'hash' };
    const inOrder = await draw(given);
    assert.ok(inOrder.some((f) => f.thing));
    const order = [...given.frames.keys()].sort((a, b) => ((a * 7) % 5) - ((b * 7) % 5) || b - a);
    const mixed = await draw({ ...given, frames: order.map((i) => given.frames[i]) });
    order.forEach((i, k) => assert.equal(mixed[k].out, inOrder[i].out, `frame ${i} out of order`));
    const [one] = await draw({ ...given, frames: [given.frames[2]] });
    assert.equal(one.out, inOrder[2].out, 'reached directly');
    await session.page.evaluate(async () => {
      const gpu = window.oneCard;
      const ext = gpu.gl.getExtension('WEBGL_lose_context');
      const back = new Promise((done) => { const off = gpu.onBack(() => { off(); setTimeout(done, 0); }); });
      ext.loseContext();
      await new Promise((done) => { setTimeout(done, 50); });
      ext.restoreContext();
      await back;
    });
    const again = await draw({ ...given, frames: [given.frames[2]] });
    assert.deepEqual([again[0].out, again[0].thing], [inOrder[2].out, inOrder[2].thing], 'the first frame after a loss');
  }
});

test('the chair takes the place that whoever stands there covers least', async () => {
  const chair = { in: 0.25, left: true };
  const at = (people) => chairAcross(chair, people, [12, 12], 100);
  assert.equal(at([]), 25, 'its own place with nobody there');
  assert.equal(at([{ x: 25, half: 10 }]), 75, 'the other side from one person');
  const between = at([{ x: 35, half: 11 }, { x: 72, half: 16 }]);
  assert.ok(between <= 12, `${between}: the edge neither covers`);
  // Two who overlap hide what they hide once: 35 of its 50 at the left, 40 at the right. Counted twice the left would be 55.
  assert.equal(chairAcross({ in: 0.2, left: false }, [{ x: 60, half: 30 }, { x: 35, half: 20 }], [25, 25], 100), 25, 'two who overlap');
  // Of places as clear, the nearest its own: 0.24, 0.18 and 0.12 are clear of this person, and its own 0.3 is not.
  assert.equal(chairAcross({ in: 0.3, left: true }, [{ x: 55, half: 15 }], [12, 12], 100), 24, 'the nearest of those as clear');
  // One who stands there for the first fifth of its stay counts less than one there for all of it, though both are in the way.
  const brief = [{ x: 85, half: 20, on: [0, 0.2] }, { x: 30, half: 10, on: [0, 1] }];
  assert.equal(chairAcross({ in: 0.22, left: true }, brief, [12, 12], 100), 65, 'weighed by how long each is there');
});

test('the whole of the chair is in the frame, in every shape of frame and whichever way it faces', async () => {
  // Pure: a reach of 0.36 and 0.35 of a height of 0.55 of the frame's, and an uneven one.
  for (const [width, height] of [[1280, 720], [640, 640], [360, 640]]) for (const reach of [[0.2 * height, 0.19 * height], [0.13 * height, 0.24 * height], [0.24 * height, 0.13 * height]]) {
    for (const left of [true, false]) for (const own of [0.2, 0.25, 0.3]) for (const x of [null, 0.1, 0.3, 0.5, 0.7, 0.9]) {
      const at = chairAcross({ in: own, left }, x === null ? [] : [{ x: x * width, half: 0.15 * height }], reach, width);
      assert.ok(at >= reach[0] - 1e-9 && at <= width - reach[1] + 1e-9, `at ${at} of ${width}, reaching ${reach}`);
    }
  }
  assert.equal(chairAcross({ in: 0.2, left: true }, [], [30, 10], 100), 30);
  assert.equal(chairAcross({ in: 0.2, left: false }, [], [10, 30], 100), 70);
  assert.equal(chairAcross({ in: 0.2, left: true }, [{ x: 10, half: 10 }], [70, 50], 100), 60, 'too narrow for it: its middle in the middle');
  // As it is drawn, its reach turned with it, in the narrowest frame that has one (DR-25).
  const met = new Map();
  for (let version = 0; version < 40; version++) {
    const { seed, blinks } = seedsOf(version);
    const got = await draw({ seed, blinks, width: 160, height: 160, values: { people: 1, ordinary: 0.5, cross: 0.4, things: 1 }, frames: Array.from({ length: 23 }, (_, i) => 4 * i) });
    for (const { thing } of got.filter((f) => f.thing)) {
      const { sides } = THINGS[thing.name];
      const [near, far] = thing.facing > 0 ? sides : [sides[1], sides[0]];
      const [l, r] = [thing.x - near * thing.size, thing.x + far * thing.size];
      assert.ok(l >= -1e-3 && r <= 160 + 1e-3, `version ${version}: from ${l} to ${r} of 160, facing ${thing.facing}`);
      if (Math.min(l, 160 - r) < 1e-3) met.set(`${l < 1e-3 ? 'left' : 'right'} ${thing.name} ${thing.facing}`, true);
    }
  }
  const ways = [...met.keys()].map((k) => k.split(' '));
  assert.ok(met.size >= 4 && ['1', '-1'].every((facing) => ways.some((way) => way[2] === facing)), `held at the frame's edge: ${[...met.keys()]}`);
});

test('somebody who comes only in the second stretch of its stay has a say in where the chair stands from the start', async () => {
  let met = 0;
  for (let version = 0; version < 100 && met < 2; version++) {
    const { seed, blinks } = seedsOf(version);
    const middles = (await session.page.evaluate(([b]) => window.shutsUntil(b, 120), [blinks])).map(([a, b]) => (a + b) / 2);
    const got = await draw({ seed, blinks, width: 128, height: 72, values: { people: 1, ordinary: 0.5, things: 1 }, frames: Array.from({ length: 100 }, (_, i) => i) });
    for (const from of new Set(got.filter((f) => f.thing?.stays).map((f) => f.thing.from))) {
      const thing = got.find((f) => f.thing?.from === from).thing;
      const [half, ends] = [middles[thing.home], middles[thing.home + 1]];
      if (!(ends < 99)) continue;
      // Everybody seen standing during its stay, as `chairAcross` is given them.
      const people = new Map();
      got.forEach((f, i) => { if (i > from && i < ends) for (const p of f.people) if (!p.walks && p.share > 0) people.set(p.key, { x: p.x, half: 1.15 * 0.5 * SHOULDERS[p.build] * p.size * p.slim, on: [people.get(p.key)?.on[0] ?? i, i + 1] }); });
      const within = (to) => [...people.values()].filter(({ on }) => on[0] < to).map((p) => ({ ...p, on: p.on.map((t) => Math.min(Math.max((t - from) / (to - from), 0), 1)) }));
      const { sides } = THINGS[thing.name];
      const reach = (thing.facing > 0 ? sides : [sides[1], sides[0]]).map((r) => r * thing.size);
      const [whole, first] = [ends, half].map((to) => chairAcross(thing, within(to), reach, 128));
      if (Math.abs(whole - first) < 0.15 * 128) continue; // whoever is to come changes nothing here
      met += 1;
      assert.ok(Math.abs(thing.x - whole) < 0.05 * 128, `version ${version}: it stands at ${thing.x}; by all who come ${whole}, by those of the first stretch alone ${first}`);
      assert.ok(got.every((f) => f.thing?.from !== from || f.thing.x === thing.x), 'and keeps its place');
    }
  }
  assert.ok(met >= 1, 'no version has one');
});

test('two people, who hid the chair for a whole stretch from its own place, leave most of it to be seen', async () => {
  const { seed, blinks } = seedsOf(0); // one of two who stand has the chair's own place, by the draft's blinks since DR-25
  const set = { people: 1, ordinary: 0.5, cross: 0.4 };
  const given = { seed, blinks, scene: 'hillside', keep: 'bytes', lids: { first: 6 }, frames: Array.from({ length: 30 }, (_, i) => 10 + 2 * i) };
  const probe = await draw({ ...given, keep: null, width: 64, height: 36, values: { ...set, things: 1 } });
  const i = probe.findIndex((f) => f.thing && f.shut === 0 && f.people.filter((p) => !p.walks && p.share > 0.99).length === 2);
  assert.ok(i >= 0, 'two stand beside a chair');
  const frames = [given.frames[i]];
  const shots = [];
  for (const values of [{ ...set, things: 1 }, set, { things: 1 }, {}]) shots.push((await draw({ ...given, frames, values }))[0].out);
  const [seen, whole] = [differs(shots[0], shots[1]).length, differs(shots[2], shots[3]).length];
  assert.ok(whole > 0 && seen > 0.6 * whole, `${seen} of ${whole} pixels show`);
});

test('its feet stay under the frame when the scene moves up', async () => {
  const { seed, blinks, from } = await withChair();
  const moved = (y) => ({ x: 0, y, turn: 0, zoom: 1, speed: 0, cuts: 0 });
  const frames = [{ at: from + 4, moved: moved(0) }, { at: from + 4.1, moved: moved(-90) }];
  const [, on] = await draw({ seed, blinks, keep: 'bytes', values: { things: 1 }, frames });
  const [, off] = await draw({ seed, blinks, keep: 'bytes', values: {}, frames });
  assert.ok(on.thing.y >= 1.06 * 360 - 1e-6, `its feet are at ${on.thing.y} of 360`);
  assert.equal(differs(on.out, off.out).reduce((a, k) => Math.max(a, Math.floor(k / 640)), 0), 359);
});

test('the chair is lit from the side the light is on, whichever way it faces', async () => {
  const got = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const people = await import('./lib/people.js');
    const { createThings } = await import('./lib/things.js');
    const gpu = (window.oneCard ??= createGpu(document.createElement('canvas')));
    await people.want(['chair-behind']);
    const crowd = people.createPeople(gpu);
    const things = createThings(gpu, { exposure: people.EXPOSURE, texturesOf: crowd.texturesOf });
    const [W, H] = [640, 360];
    const drawn = (levelAt, facing) => {
      const bytes = new Uint8Array(4 * W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = levelAt(x / W); bytes.set([v, v, v, 255], 4 * (y * W + x)); }
      const [input, output] = [0, 1].map(() => gpu.create(W, H, 'rgba8'));
      gpu.upload(input, W, H, bytes);
      const lit = crowd.lightOf(input);
      things.draw({ image: input, ground: input, target: output, lit, name: 'chair-behind', x: W / 2, y: 0.9 * H, size: 0.75 * H, facing, shadow: false });
      lit.release();
      // The mean light of the back to the left and to the right of its middle.
      const out = gpu.readback(output);
      const lin = (v) => (v / 255) ** 2.2;
      return [-1, 1].map((side) => { let sum = 0; for (let y = 0.32; y < 0.55; y += 0.01) for (let k = 30; k < 62; k++) sum += lin(out[4 * (Math.round(y * H) * W + W / 2 + side * k)]); return sum; });
    };
    // Against the same chair in an even light, so that its own shape and colour do not count.
    return [1, -1].map((facing) => {
      const even = drawn(() => 128, facing);
      // Light far to one side and even where the chair is, so that it is the way a point faces that tells and not where it is.
      return [(u) => (u < 0.34 ? 250 : 120), (u) => (u > 0.66 ? 250 : 120)].map((picture) => { const s = drawn(picture, facing); return (s[0] / even[0]) / (s[1] / even[1]); });
    });
  });
  for (const [k, facing] of [1, -1].entries()) {
    const [left, right] = got[k];
    assert.ok(left > 1 && right < 1 && left / right > LIT_SIDE, `facing ${facing}: left over right is ${left} with the light at the left and ${right} at the right`);
  }
});

test('in a mirrored place a thing is the other way round and reaches as far as its box, as drawn', async () => {
  const [width, height] = [1920, 1080];
  let met = 0;
  for (const wanted of [{ name: 'chair-turned', facing: 1 }, { name: 'chair-turned', facing: -1 }, { name: 'chair-behind' }]) {
    let job = null;
    for (const version of VERSIONS) for (const [spell, n] of MET) {
      if (job) break;
      const seed = closedSeed(version);
      const at = changeAt(seed, spell, n) + 3.5;
      const { now, who } = planOf(seed, spell, at, width, height, undefined, undefined, () => 0.4);
      if (now.n === n && !who && now.wrong === 'mirrored' && now.thing?.name === wanted.name && (wanted.facing ?? now.thing.facing) === now.thing.facing) job = { seed, spell, at, facing: now.thing.facing };
    }
    if (!job) continue;
    met += 1;
    const got = await session.page.evaluate(async ({ seed, spell, at, width: w, height: h }) => {
      const pair = [];
      for (const things of [0.4, 0]) pair.push((await window.things({ eyes: 'closed', seed, width: w, height: h, values: { things }, frames: [{ spell, at }], keep: 'bytes' }))[0]);
      const [{ thing, out: a }, { out: b }] = pair;
      // How far it reaches at each side, in its upper part, and in its seat's, where no shadow is.
      const reach = (from, to) => {
        const out = [Infinity, -Infinity];
        for (let y = Math.round(thing.y - from * thing.size); y < thing.y - to * thing.size; y++) for (let x = 0; x < w; x++) {
          const i = 4 * (y * w + x);
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) { out[0] = Math.min(out[0], x); out[1] = Math.max(out[1], x); }
        }
        return out;
      };
      return { thing, whole: reach(1, 0.35), seat: reach(0.6, 0.35) };
    }, { ...job, width, height });
    const { thing, whole, seat } = got;
    const { box: [left, , right] } = thing;
    assert.ok(Math.abs(whole[0] - left) < 5 && Math.abs(whole[1] - right) < 5, `${wanted.name}: drawn from ${whole}, its box from ${left} to ${right}`);
    if (wanted.name === 'chair-turned') {
      // At `facing` 1 the seat is to the right of the back; in a mirrored place it is to the left.
      const side = Math.sign(seat[0] + seat[1] - 2 * thing.x);
      assert.equal(side, -job.facing, `planned facing ${job.facing}, the seat is at ${side}`);
    }
  }
  assert.equal(met, 3);
});

test('no thing stands in the part of a place that is drawn too large or twice', () => {
  let near = 0;
  const [width, height] = [640, 360];
  const off = (spot, middle) => Math.hypot(((spot[0] - middle[0]) * 16) / 9, spot[1] - middle[1]);
  const place = PLACES.find((p) => p.name === 'car-park');
  const twice = place.twice;
  const met = { large: 0, twice: 0 };
  try {
    // The car park's second pillar is put over one of its spots: as the places are, none is near one.
    place.twice = [twice[0], twice[1], [place.spots[0][0], place.spots[0][1] - twice[1][1] + 0.02], twice[3]];
    for (const version of VERSIONS) for (const [spell, n] of MET) {
      const seed = closedSeed(version);
      const { now, who } = planOf(seed, spell, changeAt(seed, spell, n) + 2.5, width, height, undefined, undefined, () => 1);
      if (now.n !== n || now.i < 0 || !PLACES[now.i].spots) continue;
      const thing = thingOf(seed, spell, now, who, 1, width, height);
      const { part, twice: [, reach, second] = [] } = PLACES[now.i];
      if (now.wrong === 'large') { near += PLACES[now.i].spots.some((s) => off(s, part) < part[2]) ? 1 : 0; if (thing) { met.large += 1; assert.ok(off(thing.spot, part) >= part[2], `${thing.name} in the large part of the ${PLACES[now.i].name}`); } }
      if (now.wrong === 'twice' && thing) { met.twice += 1; assert.ok(Math.abs(thing.spot[0] - second[0]) >= reach[0] || Math.abs(thing.spot[1] - second[1]) >= reach[1], `${thing.name} in the doubled part`); }
    }
  } finally { place.twice = twice; }
  assert.ok(near > 20 && met.large > 5 && met.twice > 5, JSON.stringify({ near, ...met }));
  // As the places are.
  for (const { name, spots, twice: t } of PLACES) if (spots && t) for (const s of spots) assert.ok(Math.abs(s[0] - t[2][0]) >= t[1][0] || Math.abs(s[1] - t[2][1]) >= t[1][1], `a spot of the ${name}`);
});

describe('on fresh pages', { concurrency: 2 }, () => {
  test('a render that waited has the thing a live frame missed, and neither reads nor changes what the live frames keep', async () => {
    const { page } = await openPage(browser, site);
    page.setDefaultTimeout(100000);
    let go;
    const held = new Promise((done) => { go = done; });
    await page.route('**/scenes/things/**', async (route) => { await held; await route.continue(); });
    await ready(page);
    await giveThings(page);
    await page.evaluate(async () => { const closed = await import('./effects/internal-hallucination.js'); await closed.ready({ curves: {} }); (await import('./lib/people.js')).letGo(); }); // the photographs
    const dream = eachThing()[0];
    const { seed, blinks, from, chair } = await withChair();
    page.waitForFunction(() => window.drawnFirst).then(() => go());
    const got = await page.evaluate(async ({ dream, chair, set }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const people = await import('./lib/people.js');
      const { THINGS } = await import('./lib/things.js');
      const { default: lids } = await import('./effects/blinks.js');
      const tools = { open: await import('./effects/apparitions.js'), closed: await import('./effects/internal-hallucination.js') };
      const gpu = createGpu(document.createElement('canvas'));
      const [input, output] = [0, 1].map(() => gpu.create(64, 36, 'rgba8'));
      gpu.upload(input, 64, 36, new Uint8Array(4 * 64 * 36).fill(150));
      const blinks = lids.create(gpu, { seed: chair.blinks });
      const made = (eyes) => tools[eyes].default.create(gpu, { seed: eyes === 'open' ? chair.seed : dream.seed });
      const frame = (effect, eyes, later, waited, things) => {
        const base = { seconds: (eyes === 'open' ? chair.from + 4 : dream.at) + later, repeat: false };
        const info = eyes === 'open' ? { ...base, ...blinks.shutOf(set, base), shuts: (a, b) => blinks.shutsOf(set, base, a, b) } : { ...base, spell: dream.spell, shutFor: base.seconds, scene: input, waited };
        const values = eyes === 'open' ? { figures: 0, walkers: 0, spiders: 0, insects: 0, people: 0, busy: 1, blur: 0, dark: 0, things: things > 0 ? 1 : 0 } : { amount: 1, things };
        effect.apply({ input, output, values, info, width: 64, height: 36 });
        return (eyes === 'open' ? tools.open.seen.chair : tools.closed.seen.thing)?.name ?? null;
      };
      // The live ones stay as they are through all of the saves, each of which is a new one.
      const live = { open: made('open'), closed: made('closed') };
      const both = (go) => ['open', 'closed'].map(go);
      const out = { before: both((eyes) => frame(live[eyes], eyes, 0, false, 0.4)) };
      window.drawnFirst = true;
      while (!Object.keys(THINGS).every(people.has)) await new Promise((next) => { setTimeout(next, 20); });
      out.save = both((eyes) => frame(made(eyes), eyes, 0.1, true, 0.4));
      out.live = both((eyes) => frame(live[eyes], eyes, 0.2, false, 0.4));
      out.none = both((eyes) => frame(made(eyes), eyes, 0, true, 0)); // a save with none, back in time
      out.again = both((eyes) => frame(made(eyes), eyes, 0, true, 0.4));
      out.stillLive = both((eyes) => frame(live[eyes], eyes, 0.3, false, 0.4));
      return out;
    }, { dream, chair: { seed, blinks, from }, set: LIDS });
    const there = [chair.name, dream.name];
    assert.deepEqual(got, { before: [null, null], save: there, live: [null, null], none: [null, null], again: there, stillLive: [null, null] });
    await page.close();
  });

  test('the store keeps the things beside MANY people, lets both go, and the things push nobody off the card', async () => {
    const { page } = await openPage(browser, site);
    page.setDefaultTimeout(100000);
    await ready(page);
    const got = await page.evaluate(async () => {
      const people = await import('./lib/people.js');
      const { THINGS } = await import('./lib/things.js');
      const { createGpu } = await import('./lib/gpu.js');
      const [names, things] = [Object.keys(people.SHEETS).slice(0, people.MANY), Object.keys(THINGS)];
      const now = performance.now();
      await Promise.all([people.want(names, now), people.want(things, now)]);
      const count = () => [names, things].map((all) => all.filter(people.has).length);
      const out = { first: count() };
      // Two lists that take turns, three seconds on.
      people.want(things, now + 3000);
      people.want(names, now + 3000);
      out.again = count();
      // With one person more than MANY kept, and the things asked for three seconds before.
      const more = [...names, Object.keys(people.SHEETS)[people.MANY]];
      await people.want(more, now + 6000);
      people.want(more, now + 6000);
      out.more = count();
      const crowd = people.createPeople(createGpu(document.createElement('canvas')));
      const four = names.slice(0, 4);
      const before = four.map(crowd.texturesOf);
      things.forEach(crowd.texturesOf);
      out.held = four.filter((name, i) => crowd.texturesOf(name) === before[i]).length;
      people.want([], now + 6000 + people.KEPT_FOR + 1000);
      out.later = count();
      return out;
    });
    assert.deepEqual(got, { first: [5, 5], again: [5, 5], more: [5, 5], held: 4, later: [0, 0] });
    await page.close();
  });

  test('a picture that comes while the view is open is not drawn before the next shut, nor behind closed eyes before the next place', async () => {
    // A chair that stays for a second stretch, and two places one after the other that have a thing.
    const { seed, blinks, from, next, after: last } = await withChair(({ got, i }) => got[i].thing.stays && got[i + 1]?.thing?.from === got[i].thing.from);
    const pair = VERSIONS.map(closedSeed).flatMap((s) => Array.from({ length: 11 }, (_, n) => [s, n + 1])).find(([s, n]) => [n, n + 1].every((m) => { const p = planOf(s, PRESSED, changeAt(s, PRESSED, m) + 3, 640, 360, undefined, undefined, () => 1); return p.now.n === m && p.now.thing; }));
    const { page } = await openPage(browser, site);
    page.setDefaultTimeout(100000);
    await ready(page);
    let go;
    const held = new Promise((done) => { go = done; });
    await page.route('**/scenes/things/**', async (route) => { await held; await route.continue(); });
    await giveThings(page);
    // One instance each for all the frames: the pictures come between the second frame and the third.
    const drawing = page.evaluate(async ({ open, closed, lids }) => {
      const { createGpu } = await import('./lib/gpu.js');
      const people = await import('./lib/people.js');
      const { THINGS } = await import('./lib/things.js');
      const tools = [await import('./effects/apparitions.js'), await import('./effects/internal-hallucination.js')];
      const gpu = createGpu(document.createElement('canvas'));
      const [input, output] = [0, 1].map(() => gpu.create(64, 36, 'rgba8'));
      gpu.upload(input, 64, 36, new Uint8Array(4 * 64 * 36).fill(150));
      const made = tools.map((t, i) => t.default.create(gpu, { seed: i ? closed.seed : open.seed }));
      const blinks = (await import('./effects/blinks.js')).default.create(gpu, { seed: open.blinks });
      const frame = (i, at) => {
        const base = { seconds: at, repeat: false };
        const info = i ? { ...base, spell: 1000000, shutFor: at, scene: input } : { ...base, ...blinks.shutOf(lids, base), shuts: (a, b) => blinks.shutsOf(lids, base, a, b) };
        const values = i ? { amount: 1, things: 1 } : { figures: 0, walkers: 0, spiders: 0, insects: 0, people: 0, busy: 1, blur: 0, dark: 0, things: 1 };
        made[i].apply({ input, output, values, info, width: 64, height: 36 });
        return Boolean(i ? tools[1].seen.thing : tools[0].seen.chair);
      };
      // The photographs and the people first: a stretch without its photograph stays in the place before.
      await tools[1].ready({ curves: {} });
      people.letGo();
      const before = [open.times.slice(0, 2).map((t) => frame(0, t)), closed.times.slice(0, 2).map((t) => frame(1, t))];
      window.drawnFirst = true;
      while (!Object.keys(THINGS).every(people.has)) await new Promise((next) => { setTimeout(next, 20); });
      const later = [open.times.slice(2).map((t) => frame(0, t)), closed.times.slice(2).map((t) => frame(1, t))];
      return { before, later };
    }, {
      open: { seed, blinks, times: [from + 0.5, from + 5, from + 6, next - 0.1, next + 0.1, last - 1] },
      closed: { seed: pair[0], times: [changeAt(pair[0], PRESSED, pair[1]) + 0.5, changeAt(pair[0], PRESSED, pair[1]) + 3, changeAt(pair[0], PRESSED, pair[1]) + 4, changeAt(pair[0], PRESSED, pair[1] + 1) - 0.1, changeAt(pair[0], PRESSED, pair[1] + 1) + 3] },
      lids: LIDS,
    });
    await page.waitForFunction(() => window.drawnFirst);
    go();
    const { before: first, later } = await drawing;
    assert.deepEqual(first, [[false, false], [false, false]]);
    assert.deepEqual(later[0], [false, false, true, true], 'eyes open: from the next shut on');
    assert.deepEqual(later[1], [false, false, true], 'eyes closed: from the next place on');
    await page.close();
  });

  test('nobody waits behind a thing: somebody\'s picture comes while the things\' hang', async () => {
    const { page } = await openPage(browser, site);
    await page.route('**/scenes/things/**', () => {});
    await ready(page);
    const came = await page.evaluate(async () => {
      const people = await import('./lib/people.js');
      people.want(['chair-behind', 'boots']);
      people.want(['man-shirt-stand']);
      const until = performance.now() + 15000; // a thing that hangs is given up after 20
      while (!people.has('man-shirt-stand') && performance.now() < until) await new Promise((next) => { setTimeout(next, 50); });
      return [people.has('man-shirt-stand'), people.has('boots')];
    });
    assert.deepEqual(came, [true, false]);
    await page.close();
  });

  test('pictures that never come leave the scene without the thing, live and in a saved file, and nothing throws', async () => {
    const { seed, blinks, from } = await withChair();
    const { page } = await openPage(browser, site);
    page.setDefaultTimeout(100000);
    await page.route('**/scenes/things/**', (route) => route.abort());
    await ready(page);
    await giveThings(page);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const dream = eachThing()[0];
    for (const wait of [true, false]) {
      const [got] = await draw({ seed, blinks, wait, keep: 'hash', values: { things: 1 }, frames: [from + 4] }, page);
      const [none] = await draw({ seed, blinks, wait, keep: 'hash', values: { things: 0 }, frames: [from + 4] }, page);
      assert.deepEqual([got.thing, got.out], [null, none.out]);
      const [closed] = await draw({ eyes: 'closed', seed: dream.seed, wait, waited: wait, keep: 'hash', values: { things: 0.4 }, frames: [{ spell: dream.spell, at: dream.at }] }, page);
      assert.equal(closed.thing, null);
    }
    // A video saved by the page's own saver, through the draft's first two shuts at a small size.
    const met = await page.evaluate(async (draft) => {
      const { saveVideo } = await import('./lib/save-video.js');
      const { seen: open } = await import('./effects/apparitions.js');
      const { seen: closed } = await import('./effects/internal-hallucination.js');
      const { createGpu } = await import('./lib/gpu.js');
      const { createRenderer } = await import('./lib/render.js');
      const { parseProfile } = await import('./lib/profile.js');
      const { prototypeEntries } = await import('./lib/prototypes.js');
      const { decodePicture } = await import('./lib/image.js');
      const modules = (await import('./effects/index.js')).default;
      const list = await (await fetch('./effects.json')).json();
      const effects = draft.effects.filter((e) => ['apparitions', 'blinks'].includes(e.effect));
      const closing = draft.closed.effects.filter((e) => e.effect === 'internal-hallucination').map((e) => ({ ...e, params: { ...e.params, things: [[0, 1]] } }));
      const profile = parseProfile({ ...draft, effects, closed: { ...draft.closed, effects: closing }, sound: [] }, [...list, ...prototypeEntries(modules, list)]);
      const renderer = createRenderer(createGpu(document.createElement('canvas')), (name) => modules.find((m) => m.name === name));
      const context = new OffscreenCanvas(160, 90).getContext('2d');
      context.drawImage(await createImageBitmap(await (await fetch('./scenes/room.jpg')).blob()), 0, 0, 160, 90);
      const photo = await decodePicture(await context.canvas.convertToBlob({ type: 'image/png' }));
      let frames = 0;
      const things = [];
      const saved = await saveVideo({ source: { photo, lights: [] }, renderer, profile, intensity: 1, overrides: {}, onFrame: () => { frames += 1; if (open.chair || closed.thing) things.push(frames); } });
      return { frames, things, bytes: saved?.blob?.size ?? saved?.size ?? null };
    }, DRAFT);
    assert.ok(met.frames >= 100, `${met.frames} frames`);
    assert.deepEqual(met.things, []);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('a first visit on any other draft fetches no thing, the making ready of every draft included; the deliriant draft does', async () => {
    const names = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', 'index.json'), 'utf8'));
    const { page, requests } = await openPage(browser, site, { flashing: null, tune: false, course: 'none', start: null });
    page.setDefaultTimeout(100000);
    await ready(page);
    await page.locator('#flash-notice').waitFor({ state: 'visible' });
    const things = () => requests.filter((url) => url.includes('/scenes/things/'));
    const choose = (name) => page.evaluate((k) => {
      document.querySelectorAll('#substances .chip')[k].click();
      const slider = document.getElementById('intensity');
      slider.value = slider.max;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }, names.indexOf(name));
    const sizeOf = (name) => { const p = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8')); return p.effects.length + (p.closed?.effects?.length ?? 0); };
    const others = names.filter((name) => !name.startsWith('deliriants'));
    await choose(others[0]);
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.prepared || 0) >= n, names.reduce((sum, name) => sum + sizeOf(name), 0));
    assert.deepEqual(things(), [], 'behind the notice');
    await page.evaluate(() => document.getElementById('flash-made').click());
    for (const name of [...others, names.find((n) => n.startsWith('deliriants'))]) {
      await choose(name);
      const from = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));
      await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.draws || 0) >= n + 5, from);
      if (others.includes(name)) assert.deepEqual(things(), [], name);
    }
    const deadline = Date.now() + 60000;
    while (!things().length && Date.now() < deadline) await page.waitForTimeout(100);
    assert.ok(things().length >= 1, 'the deliriant draft fetches the chair');
    await page.close();
  });
});

test('every picture of the table is there and small enough, nothing else is, and each source is written down', () => {
  const folder = path.join(WEB, 'scenes/things');
  assert.deepEqual(fs.readdirSync(folder).sort(), Object.keys(THINGS).map((name) => `${name}.webp`).sort());
  const sizes = Object.keys(THINGS).map((name) => fs.statSync(path.join(folder, `${name}.webp`)).size);
  assert.ok(sizes.every((size) => size < 90000) && sizes.reduce((a, b) => a + b, 0) < 500000, `${sizes}`);
  const sources = fs.readFileSync(path.join(ROOT, 'web/scenes/SOURCES.md'), 'utf8').split('\n').filter((line) => line.startsWith('| `things/'));
  for (const name of Object.keys(THINGS)) {
    const row = sources.find((line) => line.includes(`\`things/${name}.webp\``));
    assert.ok(row, `${name} has a row`);
    assert.match(row, /<https:\/\/polyhaven\.com\/a\/\w+>[^|]*\|[^|]+\| CC0/);
  }
});

test('no console errors or failed requests while the things were drawn', () => {
  assert.deepEqual(session.problems, []);
});
