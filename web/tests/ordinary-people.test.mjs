// Ordinary people (FX-93): lib/people.js, `ordinary` of apparitions and the people of internal-hallucination.
//   - Over 100 versions: half of the near people are ordinary at `ordinary` 0.5, and behind closed eyes two in three; one dark person in
//     ten has a hat and never two dark ones in a row of a stream; the same person is never on twice at once, as laid and as drawn.
//   - The light of the place: the mean level of a person over the mean level of the same pixels with nobody there is 0.4 to 1.1, in
//     the room, in the room at half its light, on the hillside, and on the stairs and in the car park behind closed eyes; and a
//     person is lit from the brighter side.
//   - Where the effects before have greyed the frame, a person is greyed as much.
//   - The same frame, version and second give the same bytes, and out of order too.
//   - With no sheet to be had the dark kind is drawn, eyes open and closed, and nothing throws.
//   - `render`, a saved video and a clip's `ready` wait for the sheets. A person whose sheet comes late stays dark for as long as they are on.
//   - A first visit fetches nothing under scenes/people/ on any of the other four drafts, the making ready behind the notice included,
//     which draws the deliriant draft too; and on the deliriant draft it does.
//   - A walker who stops stays side-on with the legs still. Behind closed eyes a walker goes one stride's length for each stride.
//   - Nobody is seated in the waiting room. Every sheet of the table is there, under 400,000 bytes, and all under 2,500,000.
//
// Broken to prove it: the table in docs/reports/FX-93.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { versionSeed } from '../lib/seed.js';
import { People, buildOf, crossingOf, walksAcross, SHOULDERS } from '../effects/apparitions.js';
import { personOf, placeOf, PLACES } from '../effects/internal-hallucination.js';
import { SHEETS, WHO, SEATED } from '../lib/people.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
const AT = DRAFT.effects.findIndex((e) => e.effect === 'apparitions');
const VERSIONS = Array.from({ length: 100 }, (_, i) => i);
const openSeed = (version) => versionSeed(version, AT, 'apparitions');
const closedSeed = (version) => versionSeed(version, 0, 'closed internal-hallucination');
const PRESSED = 1000000;

let site, browser, session;

/** Puts `window.crowd` on a page: draws one of the two effects over a scene and keeps what is asked of each frame. */
async function giveCrowd(page) {
  await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const people = await import('./lib/people.js');
    const open = await import('./effects/apparitions.js');
    const closed = await import('./effects/internal-hallucination.js');
    const values = { figures: 0, walkers: 0, spiders: 0, insects: 0, people: 1, ordinary: 1, busy: 1, blur: 0.004, dark: 0.2, stir: 0.5, cross: 0.4, scuttle: 0, against: 0 };
    const scenes = new Map();
    const pictureOf = async (scene, width, height, dim) => {
      const key = [scene, width, height, dim].join(' ');
      if (!scenes.has(key)) {
        const context = new OffscreenCanvas(width, height).getContext('2d');
        if (scene === 'left' || scene === 'right') { // light at that side and dark at the other
          const across = context.createLinearGradient(scene === 'left' ? 0 : width, 0, scene === 'left' ? width : 0, 0);
          across.addColorStop(0, '#fff');
          across.addColorStop(1, '#111');
          context.fillStyle = across;
          context.fillRect(0, 0, width, height);
        } else context.drawImage(await createImageBitmap(await (await fetch(`./scenes/${scene}.jpg`)).blob()), 0, 0, width, height);
        const { data } = context.getImageData(0, 0, width, height);
        for (let i = 0; i < data.length; i++) if (i % 4 < 3) data[i] *= dim;
        scenes.set(key, data);
      }
      return scenes.get(key);
    };
    window.hashOfBytes = (bytes) => { let h = 2166136261; for (const b of bytes) h = Math.imul(h ^ b, 16777619) >>> 0; return h; };
    /**
     * Draws `times` in order with one instance. `eyes` 'open' draws apparitions with `set`; 'closed' the waking dream, each time a [spell, shutFor].
     * With `measure` each ordinary person drawn is measured: `ratio`, the mean level of their pixels over that of the same pixels
     * with nobody there, and `sides`, the mean levels of their left and right halves.
     */
    window.crowd = async ({ eyes = 'open', scene = 'room', dim = 1, seed = 0, width = 480, height = 270, set = {}, times, wait = true, measure = false, moved = null }) => {
      if (wait) await (eyes === 'open' ? open.ready() : closed.ready());
      const gpu = createGpu(document.createElement('canvas'));
      const input = gpu.create(width, height, 'rgba8');
      const output = gpu.create(width, height, 'rgba8');
      gpu.upload(input, width, height, await pictureOf(scene, width, height, dim));
      const effect = (eyes === 'open' ? open : closed).default.create(gpu, { seed });
      const { pass } = gpu;
      const [flat, bytes] = [gpu.create(width, height, 'rgba8'), gpu.create(width, height, 'rgba8')];
      const copy = gpu.program('test/copy', 'uniform sampler2D uImage; out vec4 o; void main() { o = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }');
      let found = [];
      gpu.pass = (p) => {
        pass(p);
        if (!measure || !p.inputs?.uColour || p.target.width !== width) return;
        const read = (texture) => { pass({ program: copy, inputs: { uImage: texture }, target: bytes }); return gpu.readback(bytes); };
        // Laid on black and on white the person covers what is alike.
        const on = [0, 255].map((level) => {
          gpu.upload(flat, width, height, new Uint8Array(4 * width * height).fill(level));
          pass({ ...p, inputs: { ...p.inputs, uImage: flat }, target: bytes });
          return gpu.readback(bytes);
        });
        const [before, after] = [read(p.inputs.uGround), read(p.target)];
        const sums = { before: 0, after: 0, pixels: 0, left: [0, 0], right: [0, 0] };
        for (let i = 0; i < before.length; i += 4) {
          if (on[1][i + 1] - on[0][i + 1] > 40) continue;
          const level = (b) => (b[i] + b[i + 1] + b[i + 2]) / 3;
          sums.before += level(before);
          sums.after += level(after);
          sums.pixels += 1;
          const side = (i / 4) % width < p.uniforms.uAnchor[0] ? sums.left : sums.right;
          side[0] += level(after);
          side[1] += 1;
        }
        found.push({ pixels: sums.pixels, ratio: sums.after / sums.before, sides: [sums.left[0] / sums.left[1], sums.right[0] / sums.right[1]] });
      };
      const kept = times.map((time, i) => {
        found = [];
        const info = eyes === 'open'
          ? { seconds: time, repeat: false, ...(moved ? { moved: moved[i] } : {}) }
          : { seconds: time[1], repeat: false, spell: time[0], shutFor: time[1], scene: input };
        effect.apply({ input, output, values: eyes === 'open' ? { ...values, ...set } : { amount: 1 }, info, width, height });
        const seen = eyes === 'open'
          ? open.seen.people.map((d) => ({ key: d.key, sheet: d.sheet, who: d.e.who, ordinary: d.e.ordinary, share: d.share, x: d.x, size: d.size, walks: d.walks, loop: d.loop, stops: d.e.stops, ease: d.crossing?.ease ?? null, facing: d.facing }))
          : structuredClone(closed.seen);
        return { hash: window.hashOfBytes(gpu.readback(output)), seen, found };
      });
      effect.dispose();
      gpu.gl.getExtension('WEBGL_lose_context')?.loseContext();
      return kept;
    };
    window.askedFor = () => [...people.asked];
  });
}

before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(120000);
  await ready(session.page);
  await giveCrowd(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('eyes open, over 100 versions: half are ordinary, one dark one in ten has a hat and never two in a row, and nobody is on twice at once', () => {
  let [all, ordinary, dark, hats] = [0, 0, 0, 0];
  const met = new Set();
  for (const version of VERSIONS) {
    const people = new People(openSeed(version), 0.5);
    people.at(300);
    const { events } = people;
    all += events.length;
    ordinary += events.filter((e) => e.ordinary).length;
    for (const s of [0, 1]) {
      const row = events.filter((e) => e.s === s && !e.ordinary);
      dark += row.length;
      hats += row.filter((e) => e.build === 0).length;
      row.forEach((e, i) => assert.ok(!(i && e.build === 0 && row[i - 1].build === 0), `version ${version}: two hats in a row`));
    }
    for (const e of events) {
      met.add(e.who);
      assert.ok(e.build >= 0 && e.build < SHOULDERS.length);
      for (const o of events) if (o !== e && o.start < e.end && e.start < o.end) assert.notEqual(o.who, e.who, `version ${version}: ${WHO[e.who]} twice`);
    }
  }
  assert.ok(all > 3000 && met.size === WHO.length);
  assert.ok(Math.abs(ordinary / all - 0.5) < 0.03, `${ordinary} of ${all} are ordinary`);
  assert.ok(Math.abs(hats / dark - 0.1) < 0.025, `${hats} of ${dark} dark ones have a hat`);
  for (const share of [0, 1]) {
    const people = new People(3, share);
    people.at(200);
    assert.ok(people.events.every((e) => e.ordinary === (share === 1)));
  }
});

test('the times of the people do not depend on how many of them are ordinary, and another share is taken up at once', () => {
  const timesOf = (people) => people.events.map((e) => [e.s, e.n, e.start, e.end, e.side]);
  const [none, some] = [new People(5, 0), new People(5, 0.5)];
  none.at(200);
  some.at(200);
  assert.deepEqual(timesOf(none), timesOf(some));
  none.at(200, 0.5);
  assert.deepEqual(none.events, some.events);
});

test('behind closed eyes, over 100 versions: two in three are ordinary, one dark one in ten has a hat and never two in a row, and nobody sits but in the living room', () => {
  let [all, ordinary, dark, hats, seated] = [0, 0, 0, 0, 0];
  for (const version of VERSIONS) {
    const seed = closedSeed(version);
    let last = null;
    const row = [];
    for (let spell = 0; spell < 10; spell++) for (let n = 0; n < 4; n++) row.push([spell, n]);
    for (const [spell, n] of row) {
      const p = personOf(seed, spell, n);
      if (!p) continue;
      all++;
      if (p.act === 'sits') {
        seated++;
        assert.ok(p.ordinary && SEATED.includes(p.who));
        assert.equal(PLACES[placeOf(seed, spell, n)].name, 'living-room');
      }
      if (p.ordinary) { ordinary++; continue; }
      dark++;
      if (p.build === 0) { hats++; assert.notEqual(last, 0, `version ${version}: two hats in a row`); }
      last = p.build;
    }
  }
  assert.ok(Math.abs(ordinary / all - 2 / 3) < 0.03, `${ordinary} of ${all} are ordinary`);
  assert.ok(Math.abs(hats / dark - 0.1) < 0.025, `${hats} of ${dark} dark ones have a hat`);
  assert.ok(seated > 30, `${seated} sit`);
  assert.deepEqual(PLACES.filter((p) => p.seat).map((p) => p.name), ['living-room']);
});

test('as drawn, nobody is there twice through a change of place, with the button held for a minute', async () => {
  const got = await session.page.evaluate(async ({ seeds, spell }) => {
    const all = [];
    for (const seed of seeds) all.push(...(await window.crowd({ eyes: 'closed', seed, width: 96, height: 54, times: Array.from({ length: 80 }, (_, i) => [spell, 0.4 + i * 0.75]) })).map((f) => f.seen));
    return all;
  }, { seeds: VERSIONS.slice(0, 12).map(closedSeed), spell: PRESSED });
  const both = got.filter((f) => f.leaving && f.leaving.who !== null && f.person?.who !== undefined && f.person?.who !== null);
  assert.ok(both.length > 20, `${both.length} frames hold two ordinary people`);
  for (const f of both) assert.notEqual(f.person.who, f.leaving.who);
  // Versions 22, 590 and 1065 carry somebody over so many changes that whoever comes would have been the same person again: a dark one comes.
  const rare = await session.page.evaluate(async ({ all, spell }) => {
    const { changeAt } = await import('./effects/internal-hallucination.js');
    const seen = [];
    for (const [seed, n] of all) seen.push((await window.crowd({ eyes: 'closed', seed, width: 96, height: 54, times: [[spell, changeAt(seed, spell, n) + 1]] }))[0].seen);
    return seen;
  }, { all: [[22, 7], [590, 5], [1065, 3]].map(([version, n]) => [closedSeed(version), n]), spell: PRESSED });
  for (const f of rare) assert.ok(f.leaving.who !== null && f.person && f.person.who === null, JSON.stringify([f.person, f.leaving]));
});

test('a person is in the light of the place: 0.4 to 1.1 of the level with nobody there, in the room, the room at half its light and on the hillside', async () => {
  for (const [scene, dim] of [['room', 1], ['room', 0.5], ['hillside', 1]]) {
    const got = await session.page.evaluate(async ({ scene, dim, seeds }) => {
      const all = [];
      for (const seed of seeds) all.push(...(await window.crowd({ scene, dim, seed, times: [5, 7, 9, 11, 13], measure: true })).flatMap((f) => f.seen.filter((p) => p.sheet).map((p, i) => ({ ...p, ...f.found[i] }))));
      return all;
    }, { scene, dim, seeds: VERSIONS.slice(0, 14).map(openSeed) });
    const big = got.filter((p) => p.pixels > 3000 && p.x > 24 && p.x < 456); // at least half of them in the frame
    assert.ok(big.length > 25 && new Set(big.map((p) => p.sheet)).size >= 9, `${big.length} people of ${new Set(big.map((p) => p.sheet)).size} sheets`);
    const wrong = big.filter((p) => !(p.ratio >= 0.4 && p.ratio <= 1.1)).map((p) => `${p.sheet} at ${Math.round(p.x)}: ${p.ratio.toFixed(2)}`);
    assert.deepEqual(wrong, [], `${scene} at ${dim}, of ${big.length}`);
  }
});

test('the same on the stairs and in the car park behind closed eyes', async () => {
  const wanted = [];
  for (let version = 0; wanted.length < 24; version++) for (let n = 0; n < 4; n++) {
    const seed = closedSeed(version);
    const i = placeOf(seed, PRESSED, n);
    const name = PLACES[i]?.name;
    if (['stairs', 'car-park'].includes(name) && personOf(seed, PRESSED, n)?.ordinary && wanted.filter((w) => w.name === name).length < 12) wanted.push({ seed, n, name });
  }
  const got = await session.page.evaluate(async ({ wanted, spell }) => {
    const { changeAt } = await import('./effects/internal-hallucination.js');
    const all = [];
    for (const { seed, n, name } of wanted) {
      const [f] = await window.crowd({ eyes: 'closed', seed, times: [[spell, changeAt(seed, spell, n) + 3]], measure: true });
      if (f.seen.place === name && f.found.length) all.push({ name, sheet: f.seen.person.sheet, wrong: f.seen.wrong, ...f.found[0] });
    }
    return all;
  }, { wanted, spell: PRESSED });
  const big = got.filter((p) => p.pixels > 250);
  for (const name of ['stairs', 'car-park']) assert.ok(big.filter((p) => p.name === name).length >= 6, `${big.filter((p) => p.name === name).length} on the ${name}`);
  assert.deepEqual(big.filter((p) => !(p.ratio >= 0.4 && p.ratio <= 1.1)).map((p) => `${p.name} ${p.sheet} ${p.wrong}: ${p.ratio.toFixed(2)}`), []);
});

test('a person is lit from the brighter side, whichever way they face', async () => {
  // The first person of a version, `cross` 0, stands where the light is, so far from the middle that each side has its own.
  const got = await session.page.evaluate(async (seeds) => {
    const all = [];
    for (const seed of seeds) for (const scene of ['left', 'right']) {
      const [f] = await window.crowd({ scene, seed, times: [5], set: { cross: 0 }, measure: true });
      const i = f.seen.findIndex((p) => p.key === '0 0');
      all.push({ scene, seed, facing: f.seen[i].facing, more: f.found[i].sides[0] / f.found[i].sides[1] });
    }
    return all;
  }, VERSIONS.slice(0, 12));
  assert.equal(new Set(got.map((p) => p.facing)).size, 2);
  for (let i = 0; i < got.length; i += 2) assert.ok(got[i].more > 1.2 * got[i + 1].more, `seed ${got[i].seed}: left over right is ${got[i].more} lit from the left and ${got[i + 1].more} from the right`);
});

test('a person has as much less colour as the effects before have left the frame', async () => {
  const [plain, greyed] = await session.page.evaluate(async (draft) => {
    const picture = new OffscreenCanvas(480, 270).getContext('2d');
    picture.drawImage(await createImageBitmap(await (await fetch('./scenes/room.jpg')).blob()), 0, 0, 480, 270);
    const { seen } = await import('./effects/apparitions.js');
    const apparitions = draft.effects.find((e) => e.effect === 'apparitions');
    const people = { ...apparitions, params: { people: [[0, 0], [1, 1]], ordinary: [[0, 1]] } };
    const grey = { effect: 'colour-suppression', standing: 'guessed', source: 'a test', params: { greyness: [[0, 0], [1, 1]] } };
    const out = [];
    for (const effects of [[people], [grey, people]]) {
      let colour = 0;
      for (let version = 0; version < 8; version++) {
        const drawn = await window.sensorium.render(picture.getImageData(0, 0, 480, 270), { ...draft, effects, closed: { ...draft.closed, effects: [] }, sound: [] }, 1, {}, { allowFlicker: true, seconds: 5, version, seeds: [version + 1, version + 1].slice(0, effects.length) });
        const p = seen.people[0];
        for (let y = Math.round(p.y + 0.05 * p.size); y < p.y + 0.2 * p.size; y++) for (let x = Math.round(p.x - 0.05 * p.size); x < p.x + 0.05 * p.size; x++) {
          const c = drawn.data.subarray(4 * (y * 480 + x), 4 * (y * 480 + x) + 3);
          colour += (Math.max(...c) - Math.min(...c)) / p.size ** 2;
        }
      }
      out.push(colour);
    }
    return out;
  }, DRAFT);
  assert.ok(plain > 0 && greyed < 0.15 * plain, `the colour of their backs is ${plain}, and ${greyed} in a grey room`);
});

test('the same frame, version and second give the same bytes, and out of order too', async () => {
  const got = await session.page.evaluate(async (spell) => {
    const out = [];
    for (const [eyes, times] of [['open', Array.from({ length: 40 }, (_, i) => i / 2)], ['closed', Array.from({ length: 30 }, (_, i) => [spell, i * 0.7])]]) {
      const hashes = async (list) => (await window.crowd({ eyes, seed: 4, times: list, width: 320, height: 180 })).map((f) => f.hash);
      const played = await hashes(times);
      const picks = [27, 13, 21, 4];
      const sought = [];
      for (const i of picks) sought.push((await hashes([times[i]]))[0]);
      out.push({ played, again: await hashes(times), back: await hashes(picks.map((i) => times[i])), sought, picks });
    }
    return out;
  }, PRESSED);
  for (const { played, again, back, sought, picks } of got) {
    assert.deepEqual(again, played);
    assert.deepEqual(back, picks.map((i) => played[i]));
    assert.deepEqual(sought, picks.map((i) => played[i]));
    assert.ok(new Set(played).size > 0.6 * played.length, 'the frames differ from one another');
  }
});

test('one who stops stays side-on, with the legs still and nobody turned to the viewer', async () => {
  const wanted = [];
  for (let seed = 0; wanted.length < 4; seed++) {
    const e = new People(seed, 1).at(6.01).find((o) => o.s === 1);
    if (e.stops && walksAcross(e, 0.4)) wanted.push({ seed, start: e.start, e });
  }
  for (const { seed, start, e } of wanted) {
    const frames = await session.page.evaluate(({ seed, start }) => window.crowd({ seed, width: 192, height: 108, times: Array.from({ length: 85 }, (_, i) => start + i / 10) }), { seed, start });
    const on = frames.map((f) => f.seen.find((p) => p.key === '1 0')).filter(Boolean);
    assert.ok(on.every((p) => p.walks && p.sheet?.endsWith('-walk')));
    const still = on.filter((p) => p.ease === 0);
    assert.ok(still.length >= 10, `${still.length} frames of ${WHO[e.who]} standing`);
    const { still: legs, frames: count } = SHEETS[still[0].sheet];
    for (const p of still) assert.ok(Math.abs(p.loop * count - Math.round(p.loop) * count - legs + (Math.round(p.loop) > p.loop && legs > 0 ? count : 0)) < 1e-6 || Math.abs((((p.loop % 1) + 1) % 1) * count - legs) < 1e-6, `it stops at frame ${p.loop * count}, not ${legs}`);
    const ways = on.map((p) => p.loop);
    ways.forEach((l, i) => assert.ok(i === 0 || l >= ways[i - 1] - 1e-9, 'the legs never go back'));
    assert.ok(crossingOf(e, 1, 192, buildOf(e, 192, 108).size));
  }
});

test('behind closed eyes a walker goes the length of a stride for each stride', async () => {
  const wanted = [];
  for (let version = 0; wanted.length < 5; version++) {
    const p = personOf(closedSeed(version), PRESSED, 0);
    if (p.ordinary && p.act === 'walks') wanted.push(closedSeed(version));
  }
  for (const seed of wanted) {
    const frames = await session.page.evaluate(({ seed, spell }) => window.crowd({ eyes: 'closed', seed, times: [[spell, 0.5], [spell, 1.0]] }), { seed, spell: PRESSED });
    const [a, b] = frames.map((f) => f.seen.person);
    const { stride, feet, head } = SHEETS[a.sheet];
    const heights = Math.abs(b.x - a.x) / ((a.size + b.size) / 2);
    const strides = b.loop - a.loop;
    // The view itself wanders a little meanwhile.
    assert.ok(strides > 0.2 && Math.abs(heights / strides / (stride / (feet - head)) - 1) < 0.12, `${heights} heights in ${strides} strides of ${stride / (feet - head)}`);
  }
});

test('with no sheet to be had the dark kind is drawn, eyes open and closed, and one whose sheet comes late stays dark', async () => {
  const opened = await openPage(browser, site);
  const { page } = opened;
  await page.route('**/scenes/people/**', (route) => route.abort());
  await ready(page);
  await giveCrowd(page);
  const got = await page.evaluate(async (spell) => ({
    open: (await window.crowd({ seed: 1, times: [5, 8, 11] })).map((f) => f.seen),
    closed: (await window.crowd({ eyes: 'closed', seed: 1, times: Array.from({ length: 24 }, (_, i) => [spell + (i % 6), 1 + 6 * Math.floor(i / 6)]) })).map((f) => f.seen.person).filter(Boolean),
    asked: window.askedFor().length,
  }), PRESSED);
  assert.ok(got.asked >= 6);
  assert.ok(got.open.flat().length >= 3 && got.open.flat().every((p) => p.ordinary && p.sheet === null && p.share > 0));
  assert.ok(got.closed.length >= 5 && got.closed.every((p) => p.sheet === null));
  await page.close();

  // The sheets come once the first person is on.
  const late = await openPage(browser, site);
  let go;
  const held = new Promise((done) => { go = done; });
  await late.page.route('**/scenes/people/**', async (route) => { await held; await route.continue(); });
  await ready(late.page);
  await giveCrowd(late.page);
  await late.page.evaluate(async () => {
    const gate = await window.crowd({ seed: 1, times: [5], wait: false });
    window.first = gate[0].seen;
    const { default: effect, ready: all, seen } = await import('./effects/apparitions.js');
    const { createGpu } = await import('./lib/gpu.js');
    const gpu = createGpu(document.createElement('canvas'));
    const [input, output] = [gpu.create(96, 54, 'rgba8'), gpu.create(96, 54, 'rgba8')];
    gpu.upload(input, 96, 54, new Uint8Array(4 * 96 * 54).fill(200));
    const one = effect.create(gpu, { seed: 1 });
    const draw = (seconds) => { one.apply({ input, output, values: { figures: 0, walkers: 0, spiders: 0, insects: 0, people: 1, ordinary: 1, busy: 1, blur: 0.004, dark: 0.2, stir: 0, cross: 0, scuttle: 0, against: 0 }, info: { seconds, repeat: false }, width: 96, height: 54 }); return seen.people.map((p) => ({ key: p.key, sheet: p.sheet })); };
    window.steps = [draw(5)];
    window.goOn = async () => { await all(); window.steps.push(draw(5.1)); for (let t = 6; t < 24; t++) window.steps.push(draw(t)); return window.steps; };
  });
  go();
  const steps = await late.page.evaluate(() => window.goOn());
  const first = steps[0].find((p) => p.key === '0 0');
  assert.equal(first.sheet, null);
  assert.equal(steps[1].find((p) => p.key === '0 0').sheet, null, 'the same person, once the sheet is there');
  assert.ok(steps.flat().some((p) => p.key !== '0 0' && p.sheet), 'whoever comes later is ordinary');
  await late.page.close();
});

test('render, and a clip once it is ready, draw ordinary people from the first frame of a fresh page', async () => {
  for (const way of ['render', 'clip', 'closed']) {
    const { page, problems } = await openPage(browser, site);
    await ready(page);
    const sheets = await page.evaluate(async ({ draft, way }) => {
      const open = await import('./effects/apparitions.js');
      const closed = await import('./effects/internal-hallucination.js');
      const profile = structuredClone(draft);
      profile.sound = [];
      for (const e of profile.effects) if (e.effect === 'apparitions') e.params.ordinary = [[0, 1]];
      const picture = new ImageData(new Uint8ClampedArray(4 * 160 * 90).fill(180), 160, 90);
      if (way === 'render') await window.sensorium.render(picture, profile, 1, {}, { allowFlicker: true, seconds: 5 });
      else if (way === 'clip') {
        const clip = window.sensorium.clip(profile, { allowFlicker: true });
        await clip.ready();
        clip.frame(picture, 1, {}, { seconds: 5 });
      } else {
        const found = [];
        for (let version = 0; version < 5; version++) {
          await window.sensorium.render(picture, profile, 1, {}, { allowFlicker: true, seconds: 5, version, eyes: { p: 1, since: 1, seconds: 6 } });
          if (closed.seen.person) found.push(closed.seen.person.sheet);
        }
        return found.filter(Boolean);
      }
      return open.seen.people.map((p) => p.sheet);
    }, { draft: DRAFT, way });
    assert.ok(sheets.length >= 1 && sheets.every(Boolean), `${way}: ${sheets}`);
    assert.deepEqual(problems, []);
    await page.close();
  }
});

test('a saved video waits for the sheets, however late they come', async () => {
  const { page, problems } = await openPage(browser, site);
  await page.route('**/scenes/people/**', async (route) => { await new Promise((done) => { setTimeout(done, 200); }); await route.continue(); });
  await ready(page);
  const sheets = await page.evaluate(async (draft) => {
    const { saveVideo } = await import('./lib/save-video.js');
    const { SHEETS, has } = await import('./lib/people.js');
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer } = await import('./lib/render.js');
    const { parseProfile } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const list = await (await fetch('./effects.json')).json();
    const effects = draft.effects.filter((e) => e.effect === 'apparitions').map((e) => ({ ...e, params: { ...e.params, ordinary: [[0, 1]] } }));
    const profile = parseProfile({ ...draft, effects, closed: { ...draft.closed, effects: [] }, sound: [] }, [...list, ...prototypeEntries(modules, list)]);
    const renderer = createRenderer(createGpu(document.createElement('canvas')), (name) => modules.find((m) => m.name === name));
    const stop = new AbortController();
    const met = [];
    const { decodePicture } = await import('./lib/image.js');
    const photo = await decodePicture(await (await fetch('./scenes/room.jpg')).blob());
    await saveVideo({
      source: { photo, lights: [] }, renderer, profile, intensity: 1, overrides: {}, signal: stop.signal,
      onFrame: () => { met.push(Object.keys(SHEETS).filter((name) => !name.endsWith('-sit') && !has(name))); stop.abort(); },
    }).catch((error) => { if (!met.length) throw error; });
    return met;
  }, DRAFT);
  assert.deepEqual(sheets[0], [], 'the sheets still to come at the first frame');
  assert.deepEqual(problems, []);
  await page.close();
});

test('a first visit on any of the other four drafts fetches no person, the making ready of every draft behind the notice included; on the deliriant draft it does', async () => {
  const names = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', 'index.json'), 'utf8'));
  const sizeOf = (name) => { const p = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8')); return p.effects.length + (p.closed?.effects?.length ?? 0); };
  const total = names.reduce((sum, name) => sum + sizeOf(name), 0);
  const persons = (requests) => requests.filter((url) => url.includes('/scenes/people/'));
  assert.equal(names.length, 5);
  const visit = async (name) => {
    const opened = await openPage(browser, site, { flashing: null, tune: false, course: 'none', start: null });
    const { page, requests } = opened;
    page.setDefaultTimeout(100000);
    await ready(page);
    await page.locator('#flash-notice').waitFor({ state: 'visible' });
    // Pressed from inside the page: the notice lies over the choices.
    await page.evaluate((k) => document.querySelectorAll('#substances .chip')[k].click(), names.indexOf(name));
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.prepared || 0) >= n, total);
    assert.deepEqual(persons(requests), [], `${name}: behind the notice, with every draft made ready`);
    await page.evaluate(() => { const slider = document.getElementById('intensity'); slider.value = slider.max; slider.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('flash-made').click(); });
    await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 5);
    if (name.startsWith('deliriants')) {
      const deadline = Date.now() + 20000;
      while (!persons(requests).length && Date.now() < deadline) await page.waitForTimeout(100);
      assert.ok(persons(requests).length >= 1, 'the deliriant draft fetches them once it is drawn for the visitor');
    } else assert.deepEqual(persons(requests), [], `${name}: once it plays`);
    await page.close();
  };
  await Promise.all([0, 1].map(async (k) => { for (let i = k; i < names.length; i += 2) await visit(names[i]); }));
});

test('every sheet of the table is there and small enough, and nothing else is', () => {
  const folder = path.join(WEB, 'scenes/people');
  const files = fs.readdirSync(folder).filter((name) => name !== 'LICENSE.txt').sort();
  assert.deepEqual(files, Object.keys(SHEETS).map((name) => `${name}.webp`).sort());
  const sizes = files.map((name) => fs.statSync(path.join(folder, name)).size);
  assert.ok(Math.max(...sizes) < 400000 && sizes.reduce((a, b) => a + b, 0) < 2500000, `${sizes}`);
  for (const who of WHO) assert.ok(SHEETS[`${who}-walk`].frames === 12 && SHEETS[`${who}-stand`].frames === 8);
  assert.deepEqual(SEATED.map((i) => SHEETS[`${WHO[i]}-sit`].frames), [8, 8]);
});

test('no console errors or failed requests while the people were drawn', () => {
  assert.deepEqual(session.problems, []);
});
