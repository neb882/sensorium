// The waking dream behind closed eyes (FX-91): `internal-hallucination`, a page prototype, and the deliriant draft's `closed` list.
//   - Spell 0 is drawn from the viewer's own scene: another scene gives another picture, and one all of a colour gives that colour.
//   - The schedule, from the module's own functions: every place is reached, no stretch has the place of the one before it within
//     a spell or from one spell to the next, the first change begins 2 to 3 seconds in, the next ones 6 to 9 seconds apart.
//   - Choosing what is drawn costs the same at an hour and at ten as at 8 seconds, counted in numbers drawn from the hash.
//   - Somebody stands on a floor of the place, mirrored with it, and is carried over a change only onto another floor; in a frame of 4 to
//     1 nobody loses their head. These hold where a person is and nothing of how they look.
//   - What is there twice is where it was read to be, and is the same as the first; "mirrored" and "light" move the light of a scene
//     that is bright at one side; the view wanders; `amount` 0.5 is half and half.
//   - The light of the whole list at 1, on the hillside and the room: a mean of 55 to 90 of 255 in every place drawn.
//   - It is vivid: before any change, in the middle half of the frame, the spread of the colours and the mean step from a pixel to its
//     neighbour, each over the mean light, are at least 0.85 of the scene's own.
//   - No place is folded: at no second drawn, before, in and after a change, for every place with every wrong thing it can have, is the
//     frame symmetric about a vertical line. The fine detail to the left of each column is held against the detail to its right,
//     read backwards: 1 is a mirror. Real places come to 0.72 (a corridor's door frames), so the bound is 0.8.
//   - It moves on without a cut, a change included (what a change is made of: dream-change.test.mjs), in a wide, an upright and a 4 to 1 frame, with somebody carried over a change and with somebody who
//     walks through the shop: no step between frames 1/24 of a second apart is over 1.6 times the larger of the two beside it, and
//     outside of a change none is over 4 levels in a wide frame or 6 in an upright one, where a near walker fills most of it. In a
//     change the view goes past something near (DR-25), and a step is what that takes: at most 30.
//   - Somebody carried over a change goes out of sight and is there again; in a phone held upright they stand inside the frame.
//   - The page's own button pressed and let go during a blink carries on what the blink shows, over a photo and a video.
//   - The same frame, seed, spell and second give the same bytes twice and out of order, and `amount` 0 gives the input back.
//   - Every photograph failing leaves the viewer's own scene, with no page error and no message.
//   - Two presses of the page's own button in a row give another place or another person, by the module's record.
//   - The session hands the closed list `scene`, `spell` and `shutFor`, for a blink and for the button.
//   - A photograph that comes late is not cut into a stretch that began without it, a session a draw or not. One that never answers
//     has failed after 20 seconds, and Stop ends a save's wait for them; a save does wait.
//   - A clip's `ready` waits for the photographs, and the rating page's count (`countClip`) and its play wait for it before a frame.
//   - The photographs are not fetched by a visit that closes no eyes, `render` with closed eyes waits for them, and each is on
//     the size the module reads.
//
// Broken to prove it: the table in docs/reports/FX-91.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider } from './uitools.mjs';
import { encodeClip } from './savetools.mjs';
import { loadClip } from './videotools.mjs';
import { versionSeed } from '../lib/seed.js';
import { PLACES, WRONGS, CHANGE, work, changeAt, changeLasts, pastAt, pastOf, OUTDOORS, WAVE, stretchAt, placeOf, wrongOf, personOf, planOf, standsAt, viewOf, windowOf, toFrame, STAGE } from '../effects/internal-hallucination.js';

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
        if (name === 'ramp') { // bright at the left, dark at the right
          const ramp = context.createLinearGradient(0, 0, W, 0);
          ramp.addColorStop(0, '#f0f0f0'); ramp.addColorStop(1, '#202020');
          context.fillStyle = ramp; context.fillRect(0, 0, W, H);
        } else if (name.startsWith('#')) { context.fillStyle = name; context.fillRect(0, 0, W, H); } else {
          const bitmap = await createImageBitmap(await (await fetch(`./scenes/${name}.jpg`)).blob());
          context.drawImage(bitmap, 0, 0, W, H);
        }
        scenes.set(key, context.getImageData(0, 0, W, H).data);
      }
      return scenes.get(key);
    };
    /** One frame: { bytes, seen, scene }. */
    const draw = async ({ scene = 'hillside', version = 0, spell = 0, t = 1, W = 896, H = 504, amount = null, fresh = false, waited = false }) => {
      const bytes = await sceneOf(scene, W, H);
      const source = gpu.acquire(W, H, 'rgba8');
      gpu.upload(source, W, H, bytes);
      const key = `${version} ${W} ${H}`;
      if (fresh || !sessions.has(key)) sessions.set(key, new Session(renderer, W, H, [], [], parsed.closed, version));
      sessions.get(key).waited = waited;
      const values = closedValues(parsed, 1, t);
      if (amount !== null) values.forEach((v) => { for (const name of ['amount', 'insects']) if (name in v) v[name] = name === 'amount' ? amount : 0; });
      const drawn = sessions.get(key).closedPicture(20, values, { index: 0, seconds: 20 * (spell % 1000) + 6 + t, repeat: false }, null, { scene: source, spell, shutFor: t, waited });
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

test('the dream\'s own page is drawn by the text it had before its paper was shared with projections (FX-109)', () => {
  // The shader of a place, its page included, as at f6c44ea. A change of its text may move pixels of the dream: look at them, then write the new hash here.
  assert.equal(crypto.createHash('sha256').update(STAGE).digest('hex'), 'a409617d57e2f11c34d98d7af767a5d190c0e71c894453c4971451e3d378a351');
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

test('the choosing costs the same however long the button is held', () => {
  // Counted in numbers drawn from the hash, and not in milliseconds. Each seed is new to the module, so that nothing is kept.
  const cost = (seed, t, has) => { work.hashes = 0; const plan = planOf(seed, 1000000, t, 640, 360, has); return { hashes: work.hashes, n: plan.n }; };
  const most = [0, 0, 0];
  for (let k = 0; k < 40; k++) {
    const at = (t, i) => cost(70001 + 10 * k + i, t);
    const [short, hour, ten] = [at(8, 0), at(3600, 1), at(36000, 2)];
    assert.ok(hour.n > 400 && ten.n > 4000, `an hour is stretch ${hour.n}, ten hours ${ten.n}`);
    [short, hour, ten].forEach(({ hashes }, i) => { most[i] = Math.max(most[i], hashes); });
  }
  // One stretch costs more than another, by the places on the floor weighed for somebody's head: the dearest of 40 are held against each other.
  for (const long of most.slice(1)) assert.ok(long < 1.6 * most[0], `at the most ${most.join(', ')} at 8 seconds, an hour and ten hours`);
  // With no photograph to be had at all it looks further back, and not to the start.
  assert.ok(cost(5, 36000, () => false).hashes < 1000);
});

/** Where a point of the frame is in the place of a plan's stretch, parts of its picture, worked out here and not by the module. */
function backTo(x, y, s, view, W, H) {
  let across = (x / W - 0.5) / view.zoom + view.x + 0.5;
  const down = (y / H - 0.5) / view.zoom + view.y + 0.5;
  if (s.wrong === 'mirrored') across = 1 - across;
  return [s.win.u + (across - 0.5) * s.win.wide, s.win.v + (down - 0.5) * s.win.high];
}

/** Every plan of versions 0 to 59 in their first spells, at the middle of a change and before one, in a frame of W by H. */
function* plans(W, H, times = [0.2, 1.8, 'change', 'after']) {
  for (let version = 0; version < 60; version++) for (let spell = 0; spell < 6; spell++) {
    const seed = seedOf(version);
    for (const time of times) {
      const t = time === 'change' ? changeAt(seed, spell, 1) + 1 : time === 'after' ? changeAt(seed, spell, 1) + 2.5 : time;
      yield { seed, version, spell, t, plan: planOf(seed, spell, t, W, H) };
    }
  }
}

test('somebody stands on the floor of the place, mirrored with it, and is carried over only onto another floor', () => {
  const [W, H] = [896, 504];
  const count = { carried: 0, mirrored: 0 };
  for (const { seed, version, spell, t, plan } of plans(W, H)) {
    const { now, who } = plan;
    if (!who || who.person.act === 'walks') continue;
    const spot = standsAt(seed, spell, who.home, who.person, t - changeAt(seed, spell, who.home.n), W, H);
    const [u, v] = backTo(spot.x, spot.y, now, viewOf(seed, spell, now.n, now.t), W, H);
    if (who.person.act === 'sits') { // FX-93: on the seat, and not on the floor
      const [su, sv] = PLACES[now.i].seat;
      assert.ok(Math.abs(u - su) < 0.001 && Math.abs(v - sv) < 0.001, `version ${version}, spell ${spell}: seated at ${u.toFixed(2)}, ${v.toFixed(2)}`);
      continue;
    }
    if (now.i < 0) continue; // FX-93: near, with the feet under the frame (ordinary-people.test.mjs)
    const slack = who.carried ? 0.09 : 0.001;
    const floors = PLACES[now.i].floor;
    assert.ok(floors.some(([a, b, c, d]) => u > a - slack && u < b + slack && v > c - slack && v < d + slack),
      `version ${version}, spell ${spell}, ${t.toFixed(1)} s: feet at ${u.toFixed(2)}, ${v.toFixed(2)} of ${now.i < 0 ? 'the scene' : PLACES[now.i].name} (${now.wrong}${who.carried ? ', carried over' : ''}) are on no floor`);
    if (who.carried) count.carried += 1;
    if (now.wrong === 'mirrored') count.mirrored += 1;
  }
  assert.ok(count.carried > 10 && count.mirrored > 50, `${JSON.stringify(count)} were looked at`);
});

test('in a low frame, 4 to 1, nobody loses their head, and in one of 16 to 9 nothing is cropped', () => {
  const [W, H] = [800, 200];
  let people = 0;
  for (const { seed, version, spell, t, plan: { now, who } } of plans(W, H, [0.2, 1.8])) {
    if (!who) continue;
    const spot = standsAt(seed, spell, who.home, who.person, t, W, H);
    if (!spot) continue;
    people += 1;
    const head = spot.y - spot.size;
    assert.ok(head >= 0 && head < 0.8 * H, `version ${version}, spell ${spell}, ${t} s, ${now.i < 0 ? 'own' : PLACES[now.i].name}, who ${who.person.act}: the top of the head is at ${head.toFixed(0)} of ${H}`);
  }
  assert.ok(people > 200, `${people} were looked at`);
  assert.deepEqual(windowOf(0, null, 896, 504), { u: 0.5, v: 0.5, wide: 1, high: 1 });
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

/** The steps between frames 1/24 of a second apart from `from` to `to` seconds of a spell: { t, apart, place }. */
const stepsOf = (job) => session.page.evaluate(async ({ from, to, ...j }) => {
  let last = null;
  const out = [];
  for (let n = Math.round(from * 24); n <= to * 24; n++) {
    const { bytes, seen } = await window.dream.draw({ ...j, t: n / 24 });
    if (last) out.push({ t: n / 24, apart: window.dream.apart(last, bytes), place: seen.place });
    last = bytes;
  }
  return out;
}, job);

// A step stands out where it is over 1.6 times the larger of the two beside it. Steps under a third of a level count as that.
const standsOut = (steps) => steps.slice(1, -1).map((s, i) => ({ t: s.t, apart: s.apart, times: s.apart / Math.max(steps[i].apart, steps[i + 2].apart, 1 / 3) })).reduce((a, b) => (b.times > a.times ? b : a));

const WIDE = [448, 252];
const TALL = [252, 546];
for (const [scene, version, spell, [W, H], what, change = 1] of [
  ['hillside', 0, 0, WIDE, ''], ['room', 1, 0, WIDE, ''], ['hillside', 2, 1, WIDE, ''], ['room', 5, 0, WIDE, ''], ['room', 7, 1, WIDE, ''], ['room', 4, 2, WIDE, ''], ['room', 2, 3, WIDE, ''], ['room', 5, 1, WIDE, ''], ['room', 8, 2, WIDE, ''],
  ['room', 27, 1, TALL, 'somebody carried'], ['room', 8, 1, TALL, 'somebody carried'], ['room', 5, 1000003, TALL, 'somebody carried, the button held', 3], ['room', 3, 3, TALL, 'somebody carried'], ['room', 9, 2, TALL, 'somebody carried, in the shade'], ['room', 10, 1000003, WIDE, 'somebody carried, the button held'],
  ['room', 4360198, 1000003, WIDE, 'a walker crosses the middle of the shop'], ['room', 96, 0, WIDE, 'a walker crosses the middle of the shop'], ['room', 12, 3, WIDE, 'a walker crosses the middle of the shop'], ['room', 147, 2, WIDE, 'a walker crosses the middle of the shop'],
  ['room', 4, 2, TALL, 'a near walker'], ['room', 4, 2, [800, 200], 'a near walker'],
]) {
  test(`no cut: spell ${spell} of version ${version} on the ${scene}, ${W} by ${H}${what ? `, ${what}` : ''}`, async () => {
    const begins = changeAt(seedOf(version), spell, change);
    const got = await stepsOf({ scene, version, spell, W, H, ...(change === 1 ? { from: 0, to: 7 } : { from: begins - 1, to: begins + 4 }) });
    const plan = planOf(seedOf(version), spell, begins + 1, W, H);
    if (what.startsWith('somebody carried')) assert.ok(plan.who.carried, 'somebody is carried over the change');
    if (what.includes('walker')) assert.ok([plan.who, plan.whoLast].some((w) => w?.person.act === 'walks'), 'somebody walks');
    const least = { apart: 0, t: 0 };
    const mostOf = (all) => all.reduce((a, b) => (b.apart > a.apart ? b : a), least);
    const moves = ({ t }) => t > begins && t - 1 / 24 < begins + changeLasts(spell);
    const [most, moving] = [mostOf(got.filter((g) => !moves(g))), mostOf(got.filter(moves))];
    const jump = standsOut(got);
    console.log(`# steps ${W}x${H}: most ${most.apart.toFixed(2)} at ${most.t.toFixed(2)} s, in the change ${moving.apart.toFixed(2)}, ${jump.times.toFixed(2)} times its neighbours at ${jump.t.toFixed(2)} s`);
    assert.ok(new Set(got.map((g) => g.place)).size === 2, 'the place changes in the spell');
    assert.ok(jump.times <= 1.6, `the step at ${jump.t.toFixed(2)} seconds is ${jump.apart.toFixed(2)} levels, ${jump.times.toFixed(2)} times those beside it`);
    assert.ok(most.apart <= (H > W ? 6 : 4), `${most.apart.toFixed(2)} levels at ${most.t.toFixed(2)} seconds`);
    assert.ok(moving.apart <= 30, `${moving.apart.toFixed(2)} levels at ${moving.t.toFixed(2)} seconds, in the change`);
  });
}

test('somebody carried over a change goes out of sight with the one place, whole, and stands in the next', async () => {
  const [W, H] = [448, 252];
  let [looked, passing] = [0, 0];
  for (let version = 0; version < 400 && looked < 5; version++) for (let spell = 0; spell < 4 && looked < 5; spell++) {
    const seed = seedOf(version);
    const c = changeAt(seed, spell, 1);
    const { who, last } = planOf(seed, spell, c + 1, W, H);
    if (!who?.carried) continue;
    // Where the view has moved each picture to, as far as they are in it and clear of what it goes past.
    const by = pastOf(seed, spell, 1);
    const moved = (gone) => { const at = pastAt(by, gone, OUTDOORS.includes(PLACES[last.i].name) ? WAVE : 0); return { ...at, shift: gone < 0.5 ? -at.before : at.after, clear: (p) => p > 0.05 && p < 0.95 && (gone < 0.5 ? p < at.left - at.soft - 0.1 : p > at.right + at.soft + 0.1) }; };
    const times = [[c - 0.1, 0], ...[0.05, 0.15, 0.25, 0.35, 0.65, 0.75, 0.85, 0.95].map((g) => [c + g * CHANGE, g]), [c + CHANGE + 0.2, 1]];
    const chests = times.flatMap(([t, gone]) => { const s = standsAt(seed, spell, who.home, who.person, t, W, H); const m = moved(gone); const p = (by.side > 0 ? s.x / W : 1 - s.x / W) + m.shift; if (gone > 0 && gone < 1 && !m.clear(p)) return []; return { t, x: Math.round(W * (by.side > 0 ? p : 1 - p)), y: Math.round(s.y - 0.62 * s.size), aside: Math.round(0.24 * s.size) }; });
    const got = await session.page.evaluate(async ({ chests, ...job }) => {
      const out = [];
      for (const { t, x, y, aside } of chests) {
        const { bytes } = await window.dream.draw({ ...job, scene: 'room', t, amount: 1 });
        const light = (at) => { let sum = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) sum += bytes[4 * ((y + j) * job.W + Math.min(Math.max(at + i, 0), job.W - 1)) + 1]; return sum / 49; };
        out.push({ t, chest: light(x), beside: Math.min(light(x - aside), light(x + aside)) });
      }
      return out;
    }, { chests, version, spell, W, H });
    const ends = Math.max(got[0].chest, got.at(-1).chest);
    if (got.some((g) => g.beside < 2.2 * ends)) continue; // only where the place behind them is plainly brighter than they are
    looked += 1;
    passing += got.length - 2;
    for (const g of got) assert.ok(g.chest < 1.5 * ends, `version ${version}, spell ${spell}, ${(g.t - c).toFixed(2)} s into the change: the chest is at ${g.chest.toFixed(0)}, ${ends.toFixed(0)} before and after it`);
  }
  assert.ok(looked >= 3 && passing >= 6, `${looked} were looked at, ${passing} times in a change`);
});

test('in a phone held upright, 390 by 844, somebody who stands is inside the frame', () => {
  const [W, H] = [390, 844];
  let people = 0;
  for (const { seed, version, spell, t, plan: { now, who } } of plans(W, H, [0.2, 1.8, 'after'])) {
    if (!who || who.person.act === 'walks') continue;
    people += 1;
    const spot = standsAt(seed, spell, who.home, who.person, t - changeAt(seed, spell, who.home.n), W, H);
    assert.ok(spot.x > 0.12 * W && spot.x < 0.88 * W && spot.y - spot.size > 0 && spot.y - 0.5 * spot.size < H, `version ${version}, spell ${spell}, ${t.toFixed(1)} s, ${now.i < 0 ? 'own' : PLACES[now.i].name}: they stand at ${(spot.x / W).toFixed(2)} of the width, their head at ${((spot.y - spot.size) / H).toFixed(2)} of the height`);
  }
  assert.ok(people > 300, `${people} were looked at`);
});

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
    const { renderer, Session, parsed } = window.dream;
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
      press: frame(1, { p: 1, since: 2, seconds: 500, press: 0 }), later: frame(1, { p: 1, since: 3.5, seconds: 501.5, press: 0 }),
      gone: frame(1, { p: 0.5, since: 4, seconds: 502.1, press: 0, from: 1, gone: 0.1 }), again: frame(1, { p: 1, since: 1, seconds: 510, press: 1 }), untold: frame(1, { p: 1, since: 1, seconds: 520 }),
    };
    // The button during the second blink: the frame's time stands still for a second (a paused video), then the button is let go
    // while the lids are shut, and once they are open the next press is its own.
    frame(1);
    const at = second + v.close + 1.5;
    out.during = [frame(at), frame(at + 0.04, { p: 0.2, since: 0, seconds: 800, press: 5 }), frame(at + 0.04, { p: 1, since: 0.75, seconds: 801, press: 5 }),
      frame(at + 0.08, { p: 0.9, since: 0.8, seconds: 801.1, press: 5, from: 1, gone: 0.02 }), frame(at + 0.28), frame(at + 0.32, { p: 0.1, since: 0, seconds: 802, press: 6 }), frame(at + 0.4)];
    // Held from before the blink, and let go in it: the press's own dream goes on.
    frame(1);
    out.before = [frame(second - 0.2, { p: 1, since: 2, seconds: 900, press: 7 }), frame(at, { p: 1, since: 4, seconds: 902, press: 7 }), frame(at + 0.04), frame(at + 0.54)];
    made.dispose();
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
  assert.equal(got.untold.spell, got.press.spell, 'a caller that counts no presses gets the first, whatever was drawn before');
  assert.ok(got.press.spell >= 1000000, 'a press is never taken for a blink');
  assert.deepEqual(got.during.map((d) => d.spell), Array(7).fill(1), 'a press during a blink carries on its spell');
  [1.5, 1.54, 2.54, 2.64, 2.64, 2.68, 2.76].forEach((wanted, i) => assert.ok(Math.abs(got.during[i].shutFor - wanted) < 0.06 || (i > 3 && Math.abs(got.during[i].shutFor - got.during[i - 1].shutFor) < 0.25), `${i}: ${got.during[i].shutFor}, not about ${wanted}`));
  got.during.slice(1).forEach((d, i) => assert.ok(d.shutFor >= got.during[i].shutFor, 'its seconds never go back'));
  assert.deepEqual(got.before.map((d) => d.spell), Array(4).fill(1000007), 'a press held from before a blink keeps its own, let go in it too');
  near(got.before[3].shutFor - got.before[2].shutFor, 0.5, 'by the frame\'s clock');
  near(got.press.shutFor, 2, 'a press'); near(got.later.shutFor, 3.5, 'held'); near(got.gone.shutFor, 4.1, 'let go');
});

test('two presses of the page\'s own button in a row are another place or another person, and the photographs come at the first', async () => {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    const fetched = () => site.requests.filter((name) => name.startsWith('/scenes/dream/')).length;
    const before = fetched();
    await page.evaluate(async () => { window.dream = await import('./effects/internal-hallucination.js'); window.record = window.dream.seen; });
    await chooseDraft(page);
    await page.waitForTimeout(1500);
    assert.equal(fetched(), before, 'choosing the draft fetches none');
    const press = () => page.evaluate(() => document.getElementById('closed-eyes').click());
    const looks = [];
    let last = null;
    for (let i = 0; i < 4; i++) {
      await press();
      await page.waitForFunction((was) => window.record.spell !== null && window.record.spell !== was, last, { timeout: 60000 });
      const now = await page.evaluate(() => structuredClone(window.record));
      last = now.spell;
      looks.push(now);
      if (i === 0) {
        // The press itself asks for the photographs. Until they have come a press can only go on in the viewer's own scene, so the next waits for them.
        for (let wait = 0; wait < 1200 && fetched() === before; wait++) await page.waitForTimeout(50);
        assert.ok(fetched() > before, 'the first press asks for the photographs');
        await page.evaluate(() => window.dream.ready());
      }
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
    assert.equal(fetched() - before, PLACES.length, 'each photograph is fetched once');
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
});

for (const kind of ['a photo', 'a video']) {
  test(`the page's own button pressed and let go during a blink, over ${kind}, cuts nowhere`, async () => {
    const opened = await openAndWait(browser, site, openPage);
    const { page } = opened;
    const file = path.join(os.tmpdir(), `dream-${process.pid}.png`);
    try {
      await page.evaluate(async () => { const { ready, seen } = await import('./effects/internal-hallucination.js'); window.record = seen; await ready(); });
      // The draft with nothing but blinks before the eyelids: shut from 0.65 seconds for 9.
      const flat = (v) => [[0, v]];
      const blinks = { effect: 'blinks', standing: 'guessed', source: 'For a test.', params: { closed: [[0, 0], [0.01, 1]], every: flat(20), uneven: flat(0), close: flat(0.6), shut: flat(9), lids: flat(1), first: flat(0.05) } };
      await chooseProfile(page, { ...DRAFT, sound: [], effects: [blinks] }, 'deliriants-draft.json');
      await page.locator('#intensity').waitFor({ state: 'visible' });
      await setSlider(page, '#intensity', 1);
      if (kind === 'a photo') {
        const png = await page.evaluate(async () => { const b = await createImageBitmap(await (await fetch('./scenes/room.jpg')).blob()); const c = new OffscreenCanvas(256, 144); c.getContext('2d').drawImage(b, 0, 0, 256, 144); return Array.from(new Uint8Array(await (await c.convertToBlob()).arrayBuffer())); });
        fs.writeFileSync(file, Buffer.from(png));
        await choosePicture(page, file);
      } else {
        const rgb = await page.evaluate(async () => { const b = await createImageBitmap(await (await fetch('./scenes/room.jpg')).blob()); const c = new OffscreenCanvas(256, 144).getContext('2d'); c.drawImage(b, 0, 0, 256, 144); return Array.from(c.getImageData(0, 0, 256, 144).data).filter((_, i) => i % 4 !== 3); });
        await loadClip(page, await encodeClip(page, { count: 1, width: 256, height: 144, rgb: [Uint8Array.from(rgb)] }, { fps: 24, repeat: 288 }), 'room.webm');
        await page.locator('#play').click();
      }
      const steps = await page.evaluate(() => new Promise((resolve, reject) => {
        const canvas = document.querySelector('#picture canvas') ?? document.querySelector('canvas');
        const small = new OffscreenCanvas(64, 36).getContext('2d', { willReadFrequently: true });
        const button = document.getElementById('closed-eyes');
        const out = [];
        let last = null;
        let pressed = null;
        let let_go = null;
        const began = performance.now();
        const look = () => {
          const now = performance.now();
          if (now - began > 40000) { reject(new Error(`no blink: ${JSON.stringify(window.record)}`)); return; }
          const { spell, shutFor } = window.record;
          if (spell === null || (pressed === null && shutFor < 0.9)) { requestAnimationFrame(look); return; }
          if (last === null || shutFor !== out.at(-1).shutFor) {
            small.drawImage(canvas, 0, 0, 64, 36);
            const { data } = small.getImageData(0, 0, 64, 36);
            let apart = 0;
            if (last) for (let i = 0; i < data.length; i += 4) apart += (Math.abs(data[i] - last[i]) + Math.abs(data[i + 1] - last[i + 1]) + Math.abs(data[i + 2] - last[i + 2])) / 3 / 2304;
            last = data;
            out.push({ spell, shutFor, apart, moves: window.record.change < 1, held: pressed !== null && let_go === null, after: let_go !== null });
          }
          // Held, and let go, for 1.2 seconds each and until four frames of it were seen: a slow machine draws three in that time.
          const seen = (part) => out.filter((s) => s[part]).length > 3;
          if (pressed === null && out.length > 2) { pressed = now; button.click(); } else if (pressed !== null && let_go === null && now - pressed > 1200 && seen('held')) { let_go = now; button.click(); }
          if (let_go !== null && now - let_go > 1200 && seen('after')) resolve(out);
          else requestAnimationFrame(look);
        };
        look();
      }));
      assert.ok(steps.filter((s) => s.held).length > 3 && steps.filter((s) => s.after).length > 3, `${steps.length} frames were looked at`);
      assert.ok(steps.at(-1).shutFor < 9, 'all of it while the lids were shut');
      assert.deepEqual([...new Set(steps.map((s) => s.spell))], [0], 'the blink\'s spell all along');
      steps.slice(1).forEach((s, i) => assert.ok(s.shutFor > steps[i].shutFor && s.shutFor - steps[i].shutFor < 1.2, `from ${steps[i].shutFor.toFixed(2)} to ${s.shutFor.toFixed(2)} seconds`));
      // A change of place moves the whole view (DR-25), and on a slow machine by much from one frame shown to the next: the button is what is looked at here.
      const most = Math.max(...steps.filter((s, i) => !s.moves && !steps[i - 1]?.moves).map((s) => s.apart));
      console.log(`# button over ${kind}: ${most.toFixed(1)} levels at most, ${steps.length} frames`);
      assert.ok(most < 25, `${most.toFixed(1)} levels between two frames shown`);
      assert.deepEqual(opened.problems, []);
    } finally {
      fs.rmSync(file, { force: true });
      await page.close();
    }
  });
}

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
    // The same call gives the same picture whatever was drawn before it, and another press another.
    const again = await page.evaluate(async (draft) => {
      const image = new ImageData(new Uint8ClampedArray(160 * 90 * 4).fill(140), 160, 90);
      const at = async (eyes) => Array.from((await window.sensorium.render(image, draft, 1, {}, { allowFlicker: true, eyes: { p: 1, ...eyes } })).data).join();
      const first = await at({ since: 1, seconds: 101 });
      const other = await at({ since: 1, seconds: 301, press: 3 });
      await at({ since: 2, seconds: 402, press: 4 });
      return { same: first === await at({ since: 1, seconds: 101 }), other: other !== first };
    }, DRAFT);
    assert.deepEqual(again, { same: true, other: true });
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
  // Each way the rating page draws a clip, read as text: none asks for a frame before it has waited (the pairs and, since WB-74,
  // one clip at a time in rate.js; the count in lib/sitting.js).
  for (const [file, ways] of [['rate.js', 2], ['lib/sitting.js', 1]]) {
    const parts = fs.readFileSync(path.join(WEB, file), 'utf8').split(/api\.clip\(/).slice(1);
    assert.equal(parts.length, ways, `${file} makes a clip in ${ways} places`);
    for (const [n, part] of parts.entries()) {
      const wait = part.search(/await (made\.ready\(|Promise\.all\(clips\.map\(\(made\) => made\.ready\()/);
      assert.ok(wait > 0 && wait < part.search(/made\.frame\(/), `${file} waits between making clip ${n + 1} and its first frame`);
    }
  }
});

test('the second one is beside the first, the same way round: the picture, the crates and the pillar', async () => {
  // Where each thing is and where its second is, parts of the photograph, read off the photographs by eye: written out here too.
  const things = { 'waiting-room': [[0.533, 0.08], [0.1, 0.22], [0.305, 0.08]], shop: [[0.491, 0.6], [0.058, 0.118], [0.24, 0.8]], 'car-park': [[0.87, 0.3], [0.036, 0.4], [0.655, 0.3]] };
  const [W, H] = [896, 504];
  assert.deepEqual(PLACES.filter((p) => p.twice).map((p) => p.name).sort(), Object.keys(things).sort());
  for (const [name, [thing, reach, second]] of Object.entries(things)) {
    let job = null;
    for (let version = 0; version < 2000 && !job; version++) for (let spell = 1; spell < 8 && !job; spell++) {
      const { now, who } = planOf(seedOf(version), spell, 1, W, H);
      if (now.i >= 0 && PLACES[now.i].name === name && now.wrong === 'twice' && !who) job = { version, spell, view: viewOf(seedOf(version), spell, 0, 1), win: now.win };
    }
    assert.ok(job, `${name} with something twice and nobody in it`);
    // The same 15 by 15 points of each, inside its rim, that are in the frame.
    const points = [];
    for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
      const at = [thing, second].map(([u, v]) => toFrame(u + (reach[0] * i) / 8, v + (reach[1] * j) / 8, job.win, job.view, false, W, H).map(Math.floor));
      if (at.every(([x, y]) => x >= 0 && x < W && y >= 0 && y < H)) points.push(at);
    }
    assert.ok(points.length > 60, `${points.length} points`);
    const got = await session.page.evaluate(async ({ job, points, name, W, H }) => {
      const { bytes } = await window.dream.draw({ version: job.version, spell: job.spell, t: 1, W, H, scene: 'room', amount: 1 });
      const bitmap = await createImageBitmap(await (await fetch(`./scenes/dream/${name}.jpg`)).blob());
      const context = new OffscreenCanvas(W, H).getContext('2d');
      context.drawImage(bitmap, 0, 0);
      const photo = context.getImageData(0, 0, W, H).data;
      const apart = (b) => points.reduce((sum, [p, q]) => sum + [0, 1, 2].reduce((d, c) => d + Math.abs(b[4 * (p[1] * W + p[0]) + c] - b[4 * (q[1] * W + q[0]) + c]) / 3, 0), 0) / points.length;
      return { drawn: apart(bytes), photo: apart(photo) };
    }, { job, points, name, W, H });
    assert.ok(got.photo > 25, `${name}: the photograph has no second one (${got.photo.toFixed(1)} levels apart)`);
    assert.ok(got.drawn < 9, `${name}: the second is the first (${got.drawn.toFixed(1)} levels apart)`);
  }
});

test('the place the other way round, and the light from the other side, over a scene that is bright at the left', async () => {
  const versionWith = (wrong) => Array.from({ length: 60 }, (_, v) => v).find((v) => wrongOf(seedOf(v), 0, 0) === wrong);
  const got = await session.page.evaluate(async (jobs) => {
    const out = {};
    const [W, H] = [320, 180];
    for (const [wrong, version] of jobs) {
      const { bytes, seen } = await window.dream.draw({ scene: 'ramp', version, W, H, amount: 1, t: 1 });
      // The top tenth of the frame, over anybody's head: the left fifth of it and the right.
      const mean = (x0) => { let sum = 0; for (let y = 0; y < H / 10; y++) for (let x = x0; x < x0 + W / 5; x++) sum += bytes[4 * (y * W + x) + 1]; return sum / ((H / 10) * (W / 5)); };
      out[wrong] = { wrong: seen.wrong, left: mean(0), right: mean((4 * W) / 5) };
    }
    return out;
  }, ['large', 'mirrored', 'light'].map((wrong) => [wrong, versionWith(wrong)]));
  for (const [wrong, g] of Object.entries(got)) assert.equal(g.wrong, wrong);
  assert.ok(got.large.left > got.large.right + 40, `as it is, the left is bright: ${JSON.stringify(got.large)}`);
  assert.ok(got.mirrored.right > got.mirrored.left + 40, `the other way round, the right: ${JSON.stringify(got.mirrored)}`);
  assert.ok(got.light.right - got.light.left > got.large.right - got.large.left + 60, `lit from the other side, the light has moved over: ${JSON.stringify(got.light)}`);
});

test('the view wanders, and amount 0.5 is half the input and half the dream', async () => {
  let job = null;
  for (let version = 0; version < 200 && !job; version++) for (let spell = 1; spell < 8 && !job; spell++) {
    const { now, who } = planOf(seedOf(version), spell, 1, 320, 180);
    if (now.i >= 0 && !who) job = { version, spell, W: 320, H: 180, scene: 'room' };
  }
  const got = await session.page.evaluate(async (j) => {
    const { draw, apart } = window.dream;
    const [start, later, half] = [await draw({ ...j, t: 0.1, amount: 1 }), await draw({ ...j, t: 1.9, amount: 1 }), await draw({ ...j, t: 0.1, amount: 0.5 })];
    const wanted = start.bytes.map((v, i) => (i % 4 === 3 ? 255 : Math.round((v + 20) / 2))); // the input is a flat 20
    return { moved: apart(start.bytes, later.bytes), half: apart(half.bytes, wanted) };
  }, job);
  assert.ok(got.moved > 1.5, `with nobody in it, the picture has moved by ${got.moved.toFixed(2)} levels in 1.8 seconds`);
  assert.ok(got.half < 1, `half and half is ${got.half.toFixed(2)} levels off`);
});

/** A page of its own whose requests for the photographs are held until `gate` is opened. */
async function heldPage() {
  const opened = await openPage(browser, site);
  let open;
  const gate = new Promise((resolve) => { open = resolve; });
  await opened.page.route('**/scenes/dream/**', async (route) => { await gate; await route.continue().catch(() => {}); });
  await ready(opened.page);
  await giveDream(opened.page);
  return { ...opened, open };
}

test('a photograph that comes late is not cut in on a still picture, which has a session for every draw', async () => {
  const { page, open } = await heldPage();
  try {
    const at = changeAt(seedOf(1), 0, 1);
    const look = (spell, t) => page.evaluate(async (job) => (await window.dream.draw({ ...job, version: 1, W: 160, H: 90, fresh: true })).seen.place, { spell, t });
    assert.equal(await look(0, 1), 'own');
    assert.equal(await look(0, at + 0.1), 'own', 'the change should have begun, and there is nothing to change to');
    open();
    await page.evaluate(() => window.dream.effect.ready());
    assert.equal(await look(0, at + 0.4), 'own', 'they have come, and this stretch goes on without');
    assert.notEqual(await page.evaluate(async (t) => (await window.dream.draw({ version: 1, spell: 0, t, W: 160, H: 90, fresh: true, waited: true })).seen.place, at + 0.5), 'own', 'a draw that waited for them has them');
    assert.notEqual(await look(1, 1), 'own', 'the next spell has them');
    assert.notEqual(await look(0, 6), 'own', 'and so has another look at the first');
  } finally {
    open();
    await page.close();
  }
});

/** Saves 5.5 seconds of a flat clip at 8 frames a second through the draft's closed list, the eyes shut from 0.15 seconds. Runs in the page. */
const SAVE = async ({ draft, bytes, stopAfter }) => {
  const { saveVideo } = await import('./lib/save-video.js');
  const { parseProfile } = await import('./lib/profile.js');
  const { effect, renderer } = window.dream;
  const flat = (v) => [[0, v]];
  const blinks = { effect: 'blinks', standing: 'guessed', source: 'For a test.', params: { closed: [[0, 0], [0.01, 1]], every: flat(20), uneven: flat(0), close: flat(0.1), shut: flat(8), lids: flat(1), first: flat(0.05) } };
  const profile = parseProfile({ ...draft, sound: [], effects: [blinks] }, window.sensorium.effects);
  const file = new File([Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))], 'clip.webm', { type: 'video/webm' });
  const stop = new AbortController();
  const began = performance.now();
  if (stopAfter) setTimeout(() => stop.abort(), stopAfter);
  const places = new Set();
  try {
    await saveVideo({ source: { file, width: 160, height: 90, duration: 5.5 }, renderer, profile, intensity: 1, overrides: {}, signal: stop.signal, onFrame: () => { if (effect.seen.spell !== null) places.add(effect.seen.place); } });
    return { places: [...places] };
  } catch (error) {
    return { error: error.name, after: performance.now() - began, places: [...places] };
  }
};
const flatClip = async (page) => Buffer.from(await encodeClip(page, { count: 1, width: 160, height: 90, rgb: [new Uint8Array(160 * 90 * 3).fill(140)] }, { fps: 8, repeat: 44 })).toString('base64');

test('a saved video waits for the photographs, and Stop ends the wait', { timeout: 60000 }, async () => {
  const { page, open } = await heldPage();
  try {
    const bytes = await flatClip(page);
    const stopped = await page.evaluate(SAVE, { draft: DRAFT, bytes, stopAfter: 600 });
    assert.equal(stopped.error, 'Stopped');
    assert.ok(stopped.after < 5000, `stopped ${stopped.after.toFixed(0)} ms after it began`);
    assert.deepEqual(stopped.places, [], 'no frame was drawn meanwhile');
    const clip = await page.evaluate(async (draft) => {
      const made = window.sensorium.clip(draft, { allowFlicker: true });
      const stop = new AbortController();
      setTimeout(() => stop.abort(), 300);
      const began = performance.now();
      await made.ready({ signal: stop.signal });
      made.dispose();
      return performance.now() - began;
    }, DRAFT);
    assert.ok(clip >= 250 && clip < 5000, `a clip's wait ended ${clip.toFixed(0)} ms after it began, by its signal`);
    setTimeout(open, 1500);
    const saved = await page.evaluate(SAVE, { draft: DRAFT, bytes });
    assert.equal(saved.error, undefined);
    assert.equal(saved.places.length, 2, `the save goes from the scene to a place, though the photographs came 1.5 seconds after it began: ${saved.places}`);
  } finally {
    open();
    await page.close();
  }
});

test('a photograph that never answers has failed after 20 seconds: a save and a clip go on without', { timeout: 40000 }, async () => {
  const { page, open } = await heldPage();
  try {
    const bytes = await flatClip(page);
    const asked = await page.evaluate(async (draft) => {
      // The limit asked for is noted, and made short.
      const limit = AbortSignal.timeout.bind(AbortSignal);
      const list = [];
      AbortSignal.timeout = (ms) => { list.push(ms); return limit(400); };
      const made = window.sensorium.clip(draft, { allowFlicker: true });
      await made.ready();
      made.dispose();
      return list;
    }, DRAFT);
    assert.deepEqual(asked, PLACES.map(() => 20000));
    assert.deepEqual((await page.evaluate(SAVE, { draft: DRAFT, bytes })), { places: ['own'] });
  } finally {
    open();
    await page.close();
  }
});

test('no console errors or failed requests during these tests', () => {
  assert.deepEqual(session.problems, []);
});
