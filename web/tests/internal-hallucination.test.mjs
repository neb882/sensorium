// The waking dream behind closed eyes (FX-91): `internal-hallucination`, a page prototype, and the deliriant draft's `closed` list.
//   - Spell 0 is drawn from the viewer's own scene: another scene gives another picture, and one all of a colour gives that colour.
//   - The schedule, from the module's own functions: every place is reached, no stretch has the place of the one before it within
//     a spell or from one spell to the next, the first change begins 2 to 3 seconds in, the next ones 6 to 9 seconds apart.
//   - The light of the whole list at 1, on the hillside and the room: a mean of 55 to 90 of 255 in every place drawn.
//   - It is vivid: before any change, in the middle half of the frame, the spread of the colours and the mean step from a pixel to its
//     neighbour, each over the mean light, are at least 0.85 of the scene's own.
//   - No place is folded: at no second drawn, before, in and after a change, for every place with every wrong thing it can have, is the
//     frame symmetric about a vertical line. The fine detail to the left of each column is held against the detail to its right,
//     read backwards: 1 is a mirror. Real places come to 0.72 (a corridor's door frames), so the bound is 0.8.
//   - It moves on without a cut: two frames 1/24 of a second apart differ by a mean of 4 levels at most through a whole spell.
//   - The same frame, seed, spell and second give the same bytes twice and out of order, and `amount` 0 gives the input back.
//   - Every photograph failing leaves the viewer's own scene, with no page error and no message.
//   - Two presses of the page's own button in a row give another place or another person, by the module's record.
//   - The session hands the closed list `scene`, `spell` and `shutFor`, for a blink and for the button.
//   - A clip's `ready` waits for the photographs, and the rating page's count (`countClip`) and its play wait for it before a frame.
//   - The photographs are not fetched by a visit that closes no eyes, `render` with closed eyes waits for them, and each is on
//     the size the module reads.
//
// Broken to prove it: the table in docs/reports/FX-91.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { openAndWait, chooseProfile, setSlider } from './uitools.mjs';
import { versionSeed } from '../lib/seed.js';
import { PLACES, WRONGS, CHANGE, changeAt, stretchAt, placeOf, wrongOf, personOf } from '../effects/internal-hallucination.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
const seedOf = (version) => versionSeed(version, 0, 'closed internal-hallucination');

let site, browser, session, fetchedAtStart;

/** Puts `window.dream` on a page: draws the draft's closed list at 1 over a scene, and measures. */
async function giveDream(page) {
  await page.evaluate(async (draft) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, closedValues } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const effect = await import('./effects/internal-hallucination.js');
    const list = await (await fetch('./effects.json')).json();
    const catalogue = [...list, ...prototypeEntries(modules, list)];
    const parsed = parseProfile({ ...draft, sound: [] }, catalogue);
    const gpu = createGpu(document.createElement('canvas'));
    const renderer = createRenderer(gpu, (name) => modules.find((m) => m.name === name));
    const sessions = new Map();
    const scenes = new Map();
    const sceneOf = async (name, W, H) => {
      const key = `${name} ${W} ${H}`;
      if (!scenes.has(key)) {
        const canvas = new OffscreenCanvas(W, H);
        const context = canvas.getContext('2d');
        if (name.startsWith('#')) { context.fillStyle = name; context.fillRect(0, 0, W, H); } else {
          const bitmap = await createImageBitmap(await (await fetch(`./scenes/${name}.jpg`)).blob());
          context.drawImage(bitmap, 0, 0, W, H);
        }
        scenes.set(key, context.getImageData(0, 0, W, H).data);
      }
      return scenes.get(key);
    };
    /** One frame: { bytes, seen, scene }. */
    const draw = async ({ scene = 'hillside', version = 0, spell = 0, t = 1, W = 896, H = 504, amount = null, fresh = false }) => {
      const bytes = await sceneOf(scene, W, H);
      const source = gpu.acquire(W, H, 'rgba8');
      gpu.upload(source, W, H, bytes);
      const key = `${version} ${W} ${H}`;
      if (fresh || !sessions.has(key)) sessions.set(key, new Session(renderer, W, H, [], [], parsed.closed, version));
      const values = closedValues(parsed, 1, t);
      if (amount !== null) values.forEach((v) => { for (const name of ['amount', 'insects']) if (name in v) v[name] = name === 'amount' ? amount : 0; });
      const drawn = sessions.get(key).closedPicture(20, values, { index: 0, seconds: 20 * spell + 6 + t, repeat: false }, null, { scene: source, spell, shutFor: t });
      const result = gpu.acquire(W, H, 'rgba8');
      gpu.pass({ program: renderer.present, inputs: { uImage: drawn }, uniforms: { uFlip: false, uDark: 0 }, target: result });
      const out = gpu.readback(result);
      for (const texture of [result, drawn, source]) gpu.release(texture);
      return { bytes: out, seen: structuredClone(effect.seen), scene: bytes };
    };
    const lum = (b, i) => 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2];
    /** Of the middle half of a picture, or all of it: its mean, the spread of its colours and the mean step, the last two over the mean. */
    const measure = (b, W, H, middle = false) => {
      const [x0, x1, y0, y1] = middle ? [W / 4, (3 * W) / 4, H / 4, (3 * H) / 4] : [0, W, 0, H];
      let mean = 0; let plain = 0; let spread = 0; let step = 0; let n = 0;
      for (let y = y0; y < y1 - 1; y++) for (let x = x0; x < x1 - 1; x++) {
        const i = 4 * (y * W + x);
        const l = lum(b, i);
        mean += l;
        plain += (b[i] + b[i + 1] + b[i + 2]) / 3;
        spread += Math.max(b[i], b[i + 1], b[i + 2]) - Math.min(b[i], b[i + 1], b[i + 2]);
        step += (Math.abs(lum(b, i + 4) - l) + Math.abs(lum(b, i + 4 * W) - l)) / 2;
        n += 1;
      }
      return { mean: plain / n, spread: spread / mean, step: step / mean };
    };
    const apart = (a, b) => {
      let sum = 0;
      for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      return sum / (0.75 * a.length);
    };
    const hash = (b) => { let h = 2166136261; for (const v of b) h = Math.imul(h ^ v, 16777619) >>> 0; return h; };
    window.dream = { draw, measure, apart, hash, effect, gpu, renderer, Session, parsed };
  }, DRAFT);
}

before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  fetchedAtStart = site.requests.filter((name) => name.startsWith('/scenes/dream/')).length;
  await giveDream(session.page);
  await session.page.evaluate(() => window.dream.effect.ready());
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('the schedule: every place is reached, and no stretch has the place of the one before it', () => {
  const reached = new Set();
  const wrongAtHome = new Set();
  const wrongElsewhere = new Set();
  for (let version = 0; version < 10; version++) {
    const seed = seedOf(version);
    let before = null;
    for (let spell = 0; spell < 12; spell++) {
      // A blink holds two stretches, or one where it is short; the button held, more.
      for (let n = 0; n < 2; n++) {
        const place = placeOf(seed, spell, n);
        assert.notEqual(place, before, `version ${version}, spell ${spell}, stretch ${n} has the place of the one before`);
        before = place;
        if (place >= 0) reached.add(place);
        (place < 0 ? wrongAtHome : wrongElsewhere).add(wrongOf(seed, spell, n));
        if (wrongOf(seed, spell, n) === 'twice') assert.ok(PLACES[place]?.twice, 'something is there twice only where a thing is known');
      }
      assert.notEqual(placeOf(seed, spell, 0), placeOf(seed, spell + 1, 0), `spells ${spell} and ${spell + 1} of version ${version} start in the same place`);
      for (let n = 1; n < 9; n++) {
        assert.notEqual(placeOf(seed, spell, n), placeOf(seed, spell, n - 1), `version ${version}, spell ${spell}, stretch ${n}, the button held`);
        if (n > 1) assert.notEqual(placeOf(seed, spell, n), placeOf(seed, spell + 1, 0), 'nor the place the next spell starts in');
      }
      const first = changeAt(seed, spell, 1);
      assert.ok(first >= 2 && first <= 3, `the first change at ${first}`);
      for (let n = 2; n < 6; n++) {
        const gap = changeAt(seed, spell, n) - changeAt(seed, spell, n - 1);
        assert.ok(gap >= 6 && gap <= 9, `a change ${gap} seconds after the last`);
        assert.equal(stretchAt(seed, spell, changeAt(seed, spell, n) + 0.01), n);
        assert.equal(stretchAt(seed, spell, changeAt(seed, spell, n) - 0.01), n - 1);
      }
    }
    assert.equal(placeOf(seed, 0, 0), -1, 'spell 0 starts in the viewer\'s own scene');
    assert.equal(placeOf(seed, 1000000, 0), -1, 'and so does the first press');
    assert.notEqual(personOf(seed, 0, 0), null, 'with somebody in it');
  }
  assert.equal(reached.size, PLACES.length, 'every place is reached');
  assert.deepEqual([...wrongAtHome].sort(), ['large', 'light', 'mirrored'], 'and at home each wrong thing that needs no thing known in the scene');
  assert.deepEqual([...wrongElsewhere].sort(), [...WRONGS].sort(), 'and elsewhere each of them');
  assert.equal(CHANGE, 2);
});

test('the photographs: 896 by 504, each under 120,000 bytes, and none fetched by opening the page', async () => {
  assert.equal(fetchedAtStart, 0, 'the page opens on another draft and fetches none');
  for (const { name } of PLACES) {
    const file = path.join(WEB, 'scenes/dream', `${name}.jpg`);
    assert.ok(fs.statSync(file).size < 120000, `${name} is ${fs.statSync(file).size} bytes`);
    const size = await session.page.evaluate(async (address) => { const b = await createImageBitmap(await (await fetch(address)).blob()); return [b.width, b.height]; }, `./scenes/dream/${name}.jpg`);
    assert.deepEqual(size, [896, 504], name);
  }
});

test('spell 0 is drawn from the viewer\'s scene: its light and colours come from it', async () => {
  const got = await session.page.evaluate(async () => {
    const { draw, apart } = window.dream;
    const at = (scene) => draw({ scene, version: 4, W: 448, H: 252 });
    const [hill, room, red, blue] = [await at('hillside'), await at('room'), await at('#c03030'), await at('#3040c0')];
    const mean = (b) => [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < b.length; i += 4) s += b[i]; return (4 * s) / b.length; });
    return { place: hill.seen.place, apart: apart(hill.bytes, room.bytes), red: mean(red.bytes), blue: mean(blue.bytes) };
  });
  assert.equal(got.place, 'own');
  assert.ok(got.apart > 25, `another scene gives another picture: ${got.apart.toFixed(1)} levels apart`);
  assert.ok(got.red[0] > 2 * got.red[2], `a red scene is red: ${got.red.map(Math.round)}`);
  assert.ok(got.blue[2] > 2 * got.blue[0], `and a blue one blue: ${got.blue.map(Math.round)}`);
});

test('the light: a mean of 55 to 90 in the viewer\'s scene and in every place, on the hillside and the room', async () => {
  const jobs = [];
  for (const scene of ['hillside', 'room']) for (let version = 0; version < 6; version++) jobs.push({ scene, version, spell: 0, t: 1 });
  const wanted = new Set(PLACES.map((_, i) => i));
  for (let version = 0; version < 10 && wanted.size; version++) for (let spell = 0; spell < 6; spell++) {
    const place = placeOf(seedOf(version), spell, 1);
    if (wanted.delete(place)) jobs.push({ scene: 'room', version, spell, t: 5.5 });
  }
  const got = await session.page.evaluate(async (list) => {
    const out = [];
    for (const job of list) {
      const { bytes, seen } = await window.dream.draw({ ...job, W: 448, H: 252 });
      out.push({ ...job, place: seen.place, wrong: seen.wrong, mean: window.dream.measure(bytes, 448, 252).mean });
    }
    return out;
  }, jobs);
  assert.equal(new Set(got.map((g) => g.place)).size, PLACES.length + 1, 'every place and the viewer\'s own scene are drawn');
  for (const g of got) assert.ok(g.mean >= 55 && g.mean <= 90, `${g.scene}, version ${g.version}, spell ${g.spell}, ${g.place} (${g.wrong}): ${g.mean.toFixed(1)}`);
  console.log(`# light: ${Math.min(...got.map((g) => g.mean)).toFixed(1)} to ${Math.max(...got.map((g) => g.mean)).toFixed(1)}`);
});

/** Puts `window.mirrored(bytes, W, H)` on a page: how near a picture is to its own mirror image about its best column, 0 to 1: the middle
 *  value over bands of 8 rows, so that somebody who stands on one side of a line does not hide it. */
async function giveMirror(page) {
  await page.evaluate(() => {
    window.mirrored = (b, W, H) => {
      // The detail: each pixel less the mean of the 9 across it, so that light that falls off evenly to both sides counts for nothing.
      const l = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) l[i] = 0.2126 * b[4 * i] + 0.7152 * b[4 * i + 1] + 0.0722 * b[4 * i + 2];
      const d = new Float32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 4; x < W - 4; x++) {
        let sum = 0;
        for (let k = -4; k <= 4; k++) sum += l[y * W + x + k];
        d[y * W + x] = l[y * W + x] - sum / 9;
      }
      const reach = Math.floor(0.15 * W);
      let best = { share: -1, at: 0 };
      // A line may fall on a column or between two: 2c is a whole number.
      for (let c2 = 2 * (reach + 5); c2 <= 2 * (W - reach - 6); c2++) {
        const bands = [];
        for (let top = 0; top + 8 <= H; top += 8) {
          let ab = 0; let aa = 0; let bb = 0;
          for (let k = 1; k <= reach; k++) {
            const left = Math.ceil(c2 / 2) - k;
            const right = c2 - left;
            for (let y = top; y < top + 8; y += 2) {
              const p = d[y * W + left]; const q = d[y * W + right];
              ab += p * q; aa += p * p; bb += q * q;
            }
          }
          bands.push(ab / Math.sqrt(aa * bb + 1e-6));
        }
        const share = bands.sort((p, q) => p - q)[bands.length >> 1];
        if (share > best.share) best = { share, at: c2 / 2 / W };
      }
      return best;
    };
  });
}

test('no place is folded: at no second is the frame symmetric about a vertical line', async () => {
  // Every place with every wrong thing found for it, as the first of a spell, and whole spells through their change of place.
  const jobs = [];
  const found = new Set();
  for (let version = 0; version < 40; version++) for (let spell = 0; spell < 10; spell++) {
    const seed = seedOf(version);
    const key = `${placeOf(seed, spell, 0)} ${wrongOf(seed, spell, 0)}`;
    if (found.has(key)) continue;
    found.add(key);
    for (const scene of placeOf(seed, spell, 0) < 0 ? ['hillside', 'room'] : ['room']) jobs.push({ scene, version, spell, t: 1 });
  }
  for (const [scene, version, spell] of [['hillside', 0, 0], ['room', 2, 0], ['room', 1, 1]]) for (let t = 0; t <= 7; t += 0.5) jobs.push({ scene, version, spell, t });
  await giveMirror(session.page);
  const got = await session.page.evaluate(async (list) => {
    const [W, H] = [240, 136];
    const out = [];
    for (const job of list) {
      const { bytes, seen } = await window.dream.draw({ ...job, W, H });
      out.push({ ...job, place: seen.place, wrong: seen.wrong, ...window.mirrored(bytes, W, H) });
    }
    // The measure sees a fold: the scene turned back on itself at 0.6 of the width.
    const { scene } = await window.dream.draw({ scene: 'hillside', W, H });
    const folded = new Uint8Array(scene);
    const at = Math.round(0.6 * W);
    for (let y = 0; y < H; y++) for (let x = at + 1; x < W; x++) for (let c = 0; c < 3; c++) folded[4 * (y * W + x) + c] = scene[4 * (y * W + 2 * at - x) + c];
    return { out, folded: window.mirrored(folded, W, H) };
  }, jobs);
  assert.ok(got.folded.share > 0.95 && Math.abs(got.folded.at - 0.6) < 0.01, `the measure finds a fold: ${JSON.stringify(got.folded)}`);
  assert.equal(new Set(got.out.map((g) => g.place)).size, PLACES.length + 1, 'every place and the viewer\'s own scene were looked at');
  const most = got.out.reduce((a, b) => (b.share > a.share ? b : a));
  console.log(`# mirror: ${most.share.toFixed(2)} at most (${most.place}, ${most.wrong}), over ${got.out.length} frames`);
  for (const g of got.out) assert.ok(g.share < 0.8, `${g.place} (${g.wrong}), version ${g.version}, spell ${g.spell}, ${g.t} s, is ${g.share.toFixed(2)} its own mirror image about ${g.at.toFixed(2)} of the width`);
});

test('it is vivid: the spread of the colours and the step from pixel to pixel keep 0.85 of the scene\'s own', async () => {
  const got = await session.page.evaluate(async () => {
    const out = [];
    for (const scene of ['hillside', 'room']) for (let version = 0; version < 6; version++) {
      const { bytes, seen, scene: own } = await window.dream.draw({ scene, version, t: 1.4 });
      const [now, was] = [window.dream.measure(bytes, 896, 504, true), window.dream.measure(own, 896, 504, true)];
      out.push({ scene, version, wrong: seen.wrong, spread: now.spread / was.spread, step: now.step / was.step });
    }
    return out;
  });
  for (const g of got) {
    console.log(`# ${g.scene} ${g.version} ${g.wrong}: spread ${g.spread.toFixed(2)}, step ${g.step.toFixed(2)}`);
    assert.ok(g.spread >= 0.85, `${g.scene}, version ${g.version} (${g.wrong}): the spread of the colours is ${g.spread.toFixed(2)} of the scene's`);
    assert.ok(g.step >= 0.85, `${g.scene}, version ${g.version} (${g.wrong}): the step is ${g.step.toFixed(2)} of the scene's`);
  }
});

for (const [scene, version, spell] of [['hillside', 0, 0], ['room', 1, 0], ['hillside', 2, 1], ['room', 5, 0]]) {
  test(`no cut: frames 1/24 of a second apart are a mean of 4 levels apart at most through spell ${spell} of version ${version} on the ${scene}`, async () => {
    const got = await session.page.evaluate(async (job) => {
      let last = null;
      const out = [];
      for (let n = 0; n <= 7 * 24; n++) {
        const { bytes, seen } = await window.dream.draw({ ...job, t: n / 24, W: 448, H: 252 });
        if (last) out.push({ t: n / 24, apart: window.dream.apart(last, bytes), place: seen.place });
        last = bytes;
      }
      return out;
    }, { scene, version, spell });
    const most = got.reduce((a, b) => (b.apart > a.apart ? b : a));
    assert.ok(new Set(got.map((g) => g.place)).size === 2, 'the place changes in the spell');
    console.log(`# most ${most.apart.toFixed(2)} at ${most.t.toFixed(2)} s`);
    assert.ok(most.apart <= 4, `${most.apart.toFixed(2)} levels at ${most.t.toFixed(2)} seconds`);
  });
}

test('the same frame, seed, spell and second give the same bytes, twice and out of order, and at amount 0 the input comes back', async () => {
  const got = await session.page.evaluate(async () => {
    const { draw, hash } = window.dream;
    const size = { W: 320, H: 180, version: 3 };
    const times = [[0, 0.5], [0, 2.9], [0, 6], [1, 1], [1, 3.2], [1000002, 20.5]];
    const inOrder = [];
    for (const [spell, t] of times) inOrder.push(hash((await draw({ ...size, spell, t, fresh: true })).bytes));
    const back = [];
    for (const [spell, t] of [...times].reverse()) back.unshift(hash((await draw({ ...size, spell, t })).bytes));
    const off = await draw({ ...size, t: 3, amount: 0 });
    return { inOrder, back, off: [...new Set(off.bytes)].sort((a, b) => a - b) };
  });
  assert.deepEqual(got.back, got.inOrder);
  assert.equal(new Set(got.inOrder).size, got.inOrder.length, 'and the six are six pictures');
  assert.deepEqual(got.off, [20, 255], 'the input, a flat grey of 20 (and its alpha)');
});

test('the session tells the closed list the scene, the spell and how long the eyes have been shut', async () => {
  const got = await session.page.evaluate(async () => {
    const { renderer, Session, parsed, effect } = window.dream;
    const { profileValues, closedValues } = await import('./lib/profile.js');
    const { Schedule, floorGap, firstStart } = await import('./effects/blinks.js');
    const { versionSeed } = await import('./lib/seed.js');
    const W = 160; const H = 90;
    const image = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4).fill(150) };
    const use = parsed.effects.findIndex((u) => u.effect.name === 'blinks');
    const values = (t) => [profileValues(parsed, 1, {}, t)[use]];
    const made = new Session(renderer, W, H, [parsed.effects[use].effect], [versionSeed(0, use, 'blinks')], parsed.closed, 0);
    const told = [];
    const picture = made.closedPicture.bind(made);
    made.closedPicture = (level, v, info, eyes, behind) => { told.push({ scene: Boolean(behind.scene), spell: behind.spell, shutFor: behind.shutFor }); return picture(level, v, info, eyes, behind); };
    let index = 0;
    const frame = (t, eyes = null) => { told.length = 0; made.frame(image, values(t), { index: index++, seconds: t, repeat: false }, { closedValues: closedValues(parsed, 1, t), eyes, show: false }); return told[0] ?? null; };
    const v = values(0)[0];
    const schedule = new Schedule(versionSeed(0, use, 'blinks'));
    schedule.event(100, v.every, v.uneven, floorGap(v.close, v.shut), firstStart(v.close, v.shut, v.first));
    const [first, second] = schedule.starts;
    const out = {
      open: frame(1), blink: frame(first + v.close + 2), next: frame(second + v.close + 3), opening: frame(first + v.close + v.shut + 0.2), shut: v.shut, first,
      // The button: at a wall time of its own; held, let go, and pressed again.
      press: frame(1, { p: 1, since: 2, seconds: 500 }), later: frame(1, { p: 1, since: 3.5, seconds: 501.5 }),
      gone: frame(1, { p: 0.5, since: 4, seconds: 502.1, from: 1, gone: 0.1 }), again: frame(1, { p: 1, since: 1, seconds: 510 }),
    };
    made.dispose();
    // A still picture makes a session for every draw: the count is the renderer's.
    const still = new Session(renderer, W, H, [], [], parsed.closed, 0);
    still.frame(image, [], { index: 0, seconds: 0 }, { closedValues: closedValues(parsed, 1, 0), eyes: { p: 1, since: 1, seconds: 600 }, show: false });
    out.still = effect.seen.spell;
    still.dispose();
    return out;
  });
  assert.equal(got.open, null, 'the eyes are open for the first seconds');
  assert.ok(got.first > 5 && got.first < 7, `the first blink begins at ${got.first}`);
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a}, not ${b}`);
  assert.equal(got.blink.scene, true);
  assert.deepEqual([got.blink.spell, got.next.spell, got.opening.spell], [0, 1, 0]);
  near(got.blink.shutFor, 2, 'a blink'); near(got.next.shutFor, 3, 'the next'); near(got.opening.shutFor, got.shut + 0.2, 'as it opens the dream goes on');
  assert.equal(got.press.spell, got.later.spell);
  assert.equal(got.gone.spell, got.press.spell);
  assert.equal(got.again.spell, got.press.spell + 1);
  assert.equal(got.still, got.again.spell + 1);
  assert.ok(got.press.spell >= 1000000, 'a press is never taken for a blink');
  near(got.press.shutFor, 2, 'a press'); near(got.later.shutFor, 3.5, 'held'); near(got.gone.shutFor, 4.1, 'let go');
});

test('two presses of the page\'s own button in a row are another place or another person, and the photographs come at the first', async () => {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    const before = site.requests.filter((name) => name.startsWith('/scenes/dream/')).length;
    await page.evaluate(async () => { window.record = (await import('./effects/internal-hallucination.js')).seen; });
    await chooseDraft(page);
    const press = () => page.evaluate(() => document.getElementById('closed-eyes').click());
    const looks = [];
    let last = null;
    for (let i = 0; i < 4; i++) {
      await press();
      await page.waitForFunction((was) => window.record.spell !== null && window.record.spell !== was, last, { timeout: 60000 });
      const now = await page.evaluate(() => structuredClone(window.record));
      last = now.spell;
      looks.push(now);
      await press();
      await page.waitForTimeout(700);
    }
    looks.slice(1).forEach((now, i) => {
      const was = looks[i];
      const same = now.place === was.place && now.person?.build === was.person?.build && now.person?.act === was.person?.act;
      assert.equal(now.spell, was.spell + 1);
      assert.ok(!same, `press ${i + 1} shows ${JSON.stringify(now)} after ${JSON.stringify(was)}`);
    });
    assert.equal(looks[0].place, 'own', 'the first goes on in the viewer\'s own scene');
    assert.equal(site.requests.filter((name) => name.startsWith('/scenes/dream/')).length - before, PLACES.length, 'each photograph is fetched once');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

/** The deliriant draft at the top of the slider, on the page's own controls. */
async function chooseDraft(page) {
  await chooseProfile(page, { ...DRAFT, sound: [] }, 'deliriants-draft.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await setSlider(page, '#intensity', 1);
}

test('photographs that fail leave the viewer\'s own scene, with no page error and no message', async () => {
  const opened = await openPage(browser, site);
  const { page } = opened;
  try {
    await page.route('**/scenes/dream/**', (route) => route.abort());
    await ready(page);
    await giveDream(page);
    const words = await page.locator('body').innerText();
    const got = await page.evaluate(async () => {
      await window.dream.effect.ready();
      const out = [];
      for (const [spell, t] of [[0, 1], [0, 6], [1, 1], [1, 5.5], [3, 9]]) out.push((await window.dream.draw({ version: 1, spell, t, W: 320, H: 180 })).seen.place);
      return out;
    });
    assert.deepEqual(got, ['own', 'own', 'own', 'own', 'own']);
    assert.equal(await page.locator('body').innerText(), words, 'the page says nothing');
    const others = opened.problems.filter((line) => !/scenes\/dream|ERR_FAILED/.test(line));
    assert.deepEqual(others, [], 'nothing but the browser\'s own lines about the addresses');
  } finally {
    await page.close();
  }
});

test('a render with closed eyes waits for the photographs', async () => {
  const opened = await openPage(browser, site);
  const { page } = opened;
  try {
    await ready(page);
    const got = await page.evaluate(async (draft) => {
      const { seen } = await import('./effects/internal-hallucination.js');
      const image = new ImageData(new Uint8ClampedArray(160 * 90 * 4).fill(140), 160, 90);
      const at = async (since) => { await window.sensorium.render(image, draft, 1, {}, { allowFlicker: true, eyes: { p: 1, since, seconds: 100 + since } }); return seen.place; };
      return [await at(6), await at(1)];
    }, DRAFT);
    assert.notEqual(got[0], 'own', 'six seconds in it is somewhere else, on the very first render');
    assert.equal(got[1], 'own');
  } finally {
    await page.close();
  }
});

test('a clip waits: `ready` is done once the photographs have come, and the rating page asks for no frame before it', async () => {
  const opened = await openPage(browser, site);
  const { page } = opened;
  try {
    await page.route('**/scenes/dream/**', async (route) => { await new Promise((done) => { setTimeout(done, 1500); }); await route.continue(); });
    await ready(page);
    const got = await page.evaluate(async (draft) => {
      const { seen } = await import('./effects/internal-hallucination.js');
      const image = new ImageData(new Uint8ClampedArray(160 * 90 * 4).fill(140), 160, 90);
      const clip = window.sensorium.clip(draft, { allowFlicker: true });
      await clip.ready();
      // Through the first blink: it begins 5.1 to 6.9 seconds in, and its place has changed 5 seconds after that.
      const places = [];
      for (let t = 0; t < 14; t += 0.25) { clip.frame(image, 1, {}, { seconds: t }); places.push(seen.place); }
      clip.dispose();
      return { places: [...new Set(places.filter(Boolean))] };
    }, DRAFT);
    assert.ok(got.places.includes('own') && got.places.length === 2, `the first blink goes from the viewer's scene to a place: ${got.places}`);
  } finally {
    await page.close();
  }
  // The two ways the rating page draws a clip, read as text: neither asks for a frame before it has waited.
  for (const file of ['rate.js', 'lib/sitting.js']) {
    const code = fs.readFileSync(path.join(WEB, file), 'utf8');
    const wait = code.search(/await (made\.ready\(\)|Promise\.all\(clips\.map\(\(made\) => made\.ready\(\)\)\))/);
    assert.ok(wait > 0 && wait < code.search(/made\.frame\(/) && wait > code.search(/api\.clip\(/), `${file} waits between making a clip and its first frame`);
  }
});

test('no console errors or failed requests during these tests', () => {
  assert.deepEqual(session.problems, []);
});
