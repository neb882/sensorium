// Where `insects` (FX-95) lets one stand, and in what light it is drawn there: round 3 of its order, most of it from what a reviewer
// broke and found no test for. insects.test.mjs holds the rest.
//   1. on a ground made here: none over clutter that is out of focus (`PLAIN`), none where it would not show (`SHOWS`), and each run
//      inside the frame, clear of the others, its feelers over nothing but calm ground;
//   2. how a surface leans, how solid one is near its threshold, how much of its legs' shadow a small one has, by the functions and in
//      the picture;
//   3. the grain on a still insect is another on the next frame;
//   4. on a wall with nothing dark in it, on a seat, on plain walls: nothing outside the insect is lighter than it was by more than 3
//      levels, and its body is as dark as in the whole room within 15; nor on ground darker than the picture's own black;
//   5. none on a sky: crops that are all sky, skies over snow, sand and a road; and plain walls, under a lamp or not, take one. The
//      sky of one even grey is the one known to be missed;
//   6. in the whole draft on a still picture a place is the same played, sought, and at another setting of the slider;
//   7. a cut to another picture ends every stay under way, and what comes after is placed in the new one;
//   8. a place looked for ahead keeps to the scene the look was taken of, while the camera moves;
//   9. a blink while the effect is off is seen;
//  10. a swinging leg smears evenly, and does not break into dots;
//  11. people and figures are placed by the frame as it came in, and lit by the picture they are drawn on.
// Broken to prove it: docs/reports/FX-95.md lists what was broken and which of these failed.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { Schedule, shareOf, thinOf, leanOf, surface, placeFor, groundFrom, REACHES } from '../effects/insects.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
const W = 640;
const H = 360;

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await session.page.evaluate(async ({ W, H }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = await import('./effects/insects.js');
    const { pictures } = await import('./tests/insects-pictures.js');
    const gpu = createGpu(document.createElement('canvas'));
    const photos = {};
    for (const [name, file] of Object.entries({ room: 'room', hillside: 'hillside', ...Object.fromEntries(['living-room', 'kitchen', 'waiting-room', 'stairs', 'shop', 'corridor', 'street', 'car-park'].map((n) => [n, `dream/${n}`])) })) {
      const photo = new Image();
      photo.src = `./scenes/${file}.jpg`;
      await photo.decode();
      photos[name] = photo;
    }
    const painted = (paint) => { const g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }); paint(g, photos); return g.getImageData(0, 0, W, H); };
    const crop = (name, [x, y, w, h]) => painted((g) => g.drawImage(photos[name], x * photos[name].width, y * photos[name].height, w * photos[name].width, h * photos[name].height, 0, 0, W, H));
    const flat = (colour) => painted((g) => { g.fillStyle = colour; g.fillRect(0, 0, W, H); });
    const input = gpu.create(W, H, 'rgba8'), output = gpu.create(W, H, 'rgba8');
    const drawn = (image, o, t = 1) => { gpu.upload(input, W, H, image.data); module.draw(gpu, input, output, [o], t); return gpu.readback(output); };
    const effect = (seed) => {
      const fx = module.default.create(gpu, { seed });
      const step = (what) => (image, seconds, info = {}) => { gpu.upload(input, W, H, image.data); module.seen.drawn = []; module.seen.ground = null; fx[what]({ input, output, values: { amount: 1, size: 0.09 }, info: { seconds, repeat: false, ...info }, width: W, height: H }); return { drawn: module.seen.drawn, ground: module.seen.ground }; };
      return { apply: step('apply'), observe: step('observe') };
    };
    window.kit = { gpu, module, pictures: pictures(W, H), painted, crop, flat, drawn, effect };
  }, { W, H });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A ground of cells of 6 pixels made from `at(x, y)`, in parts of the frame: { fine, broad (levels), light, lightness, cool, green }. */
function ground(at = () => ({})) {
  const cw = 107, ch = 60, read = new Float32Array(4 * cw * ch), look = new Float32Array(4 * cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const { fine = 0.5, broad = 0.6, light = 0.5, cool = -0.05, green = 0 } = at((x + 0.5) / cw, (y + 0.5) / ch) ?? {};
    read.set([fine * fine, light, broad * broad, 1], 4 * (y * cw + x));
    look.set([Math.cbrt(light), 0, cool, green], 4 * (y * cw + x));
  }
  return groundFrom({ read, look, cell: 6, cw, ch });
}
const farAt = (g, x, y) => { const i = Math.floor(x / g.cell), j = Math.floor(y / g.cell); return i < 0 || j < 0 || i >= g.cw || j >= g.ch ? 0 : g.far[j * g.cw + i]; };
const stays = (seeds, kind = null) => Array.from({ length: seeds }, (_, s) => new Schedule(s + 1).until(60)).flat().filter((e) => !kind || e.kind === kind);
/** Every place of a stay's way on the screen: { x, y, tip }, `tip` where its feelers end. */
function wayOf(e, place) {
  const s = surface(place.slant, place.toward), out = [];
  const on = (u, v) => ({ x: place.x + (u * s.e1[0] + v * s.e2[0]) * place.size, y: place.y - (u * s.e1[1] + v * s.e2[1]) * place.size });
  for (const r of place.course.runs) for (const p of r.path) out.push({ ...on(p.x, p.y), tip: on(p.x - Math.sin(p.a) * REACHES[e.kind][1], p.y + Math.cos(p.a) * REACHES[e.kind][1]) });
  return out;
}

test('1. on a ground made here: no clutter, nothing too dark, inside the frame, clear of the others, the feelers over calm ground', () => {
  // The left half as it is, the right one out of focus: little that is fine, much that is not.
  const blurred = ground((x) => (x > 0.5 ? { broad: 4 } : {}));
  assert.ok(farAt(blurred, 160, 180) > 0 && farAt(blurred, 480, 180) === 0, 'clutter out of focus is no place');
  const dark = ground((x) => (x > 0.5 ? { light: 0.012 } : {})), dim = ground((x) => (x > 0.5 ? { light: 0.03 } : {}));
  assert.equal(farAt(dark, 480, 180), 0, 'a surface so dark that an insect would not show is no place');
  assert.ok(farAt(dim, 480, 180) > 0, 'a dim one is');
  const plain = ground();
  let count = 0;
  for (const e of stays(12)) {
    const place = placeFor(e, plain, W, H, 0.09 * H);
    assert.ok(place, 'a plain wall has room');
    for (const p of wayOf(e, place)) {
      const room = 0.85 * REACHES[e.kind][0] * place.size;
      assert.ok(p.x > room && p.y > room && p.x < W - room && p.y < H - room, `a ${e.kind} of ${place.size} at ${p.x}, ${p.y} is cut by the frame`);
      count += 1;
    }
  }
  assert.ok(count > 1000);
  // A second one on a small board keeps clear of the first, wherever either goes.
  let both = 0;
  const board = ground((x, y) => (x > 0.25 && x < 0.8 && y > 0.2 && y < 0.85 ? {} : { fine: 9, broad: 12 }));
  const all = stays(24);
  for (let i = 1; i < all.length; i++) {
    const one = placeFor(all[i - 1], board, W, H, 0.09 * H);
    const two = one && placeFor(all[i], board, W, H, 0.09 * H, [{ size: one.size, path: one.path }]);
    if (!two) continue;
    both += 1;
    for (const p of one.path) for (const q of two.path) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > one.size + two.size, 'one stands on the other');
  }
  assert.ok(both > 20, `${both} pairs`);
  let tips = 0;
  for (const e of [...stays(30, 'roach'), ...stays(30, 'beetle')]) {
    const place = placeFor(e, board, W, H, 0.09 * H);
    if (!place) continue;
    for (const p of wayOf(e, place)) { tips += 1; assert.ok(farAt(board, p.tip.x, p.tip.y) > 0, `a ${e.kind}'s feelers at ${p.tip.x}, ${p.tip.y} are over clutter`); }
  }
  assert.ok(tips > 1000);
});

test('2. the lean of a surface, how solid one is near its threshold, and the legs\' shadow of a small one', async () => {
  const lean = (x, y) => { const l = leanOf(x * W, y * H, W, H); return surface(l.slant, l.toward).n; };
  assert.ok(lean(0.1, 0.2)[0] > 0.05 && lean(0.9, 0.2)[0] < -0.05, 'the walls at the sides face the middle');
  assert.ok(lean(0.5, 0.2)[1] > 0 && lean(0.5, 0.2)[2] > 0.99, 'high in the frame a wall faces the viewer');
  assert.ok(lean(0.5, 0.95)[1] > 0.7 && lean(0.5, 0.95)[2] > 0.5, 'low in it a floor faces up');
  const e = { least: 0.3 };
  assert.deepEqual([0.2, 0.3, 1].map((a) => shareOf(e, a)), [0, 0, 1]);
  const near = [0.31, 0.33, 0.35].map((a) => shareOf(e, a));
  assert.ok(near[0] > 0 && near[0] < 0.3 && near[1] > 0.3 && near[1] < 0.7 && near[2] > 0.7 && near[2] < 1, `${near} just above the threshold`);
  assert.equal(thinOf('spider', 115), 1, 'the trial\'s largest has all its shadow');
  assert.ok(thinOf('spider', 50) < 0.5 && thinOf('spider', 50) > 0.1);
  // What the shadow takes from a wall, for its size: with every leg's shadow whole it would be as much for a small one.
  const taken = await session.page.evaluate(() => {
    const { flat, drawn } = window.kit;
    const wall = flat('rgb(200,200,200)');
    return [115, 45].map((size) => {
      const o = { kind: 'spider', x: 320, y: 180, size: size / 2, slant: 5, heading: 20, seed: 21, soft: 1 };
      const [with_, without] = [drawn(wall, o), drawn(wall, { ...o, shadow: 0 })];
      let sum = 0;
      for (let i = 0; i < with_.length; i += 4) sum += without[i] - with_[i];
      return sum / o.size ** 2;
    });
  });
  assert.ok(taken[1] < 0.8 * taken[0] && taken[1] > 0.1 * taken[0], `${taken}: the small one's shadow is as dark as the large one's`);
});

test('3. the grain on a still insect is not the same on the next frame', async () => {
  const got = await session.page.evaluate(() => {
    const { flat, drawn } = window.kit;
    const o = { kind: 'beetle', x: 320, y: 180, size: 60, slant: 5, heading: 0, seed: 1234567, grain: 0.006, options: { first: 9 } };
    const [a, b, again] = [4, 4 + 1 / 30, 4].map((t) => drawn(flat('rgb(200,200,200)'), o, t));
    let other = 0, same = 0, all = 0;
    for (let y = 175; y < 200; y++) for (let x = 315; x < 326; x++) { const i = 4 * (y * 640 + x); all += 1; other += a[i] !== b[i]; same += a[i] === again[i]; }
    return { other, same, all };
  });
  assert.equal(got.same, got.all, 'the same second gives the same grain');
  assert.ok(got.other > 0.15 * got.all, `${got.other} of ${got.all} pixels of the body change from one frame to the next`);
});

test('4. on pictures with nothing dark in them nothing outside the insect is lighter, and it is as dark as in the whole room', async () => {
  const got = await session.page.evaluate(({ W, H }) => {
    const { crop, flat, drawn } = window.kit;
    const room = crop('room', [0, 0, 1, 1]);
    const cases = {
      'the wall': [crop('room', [0.02, 0.02, 0.28, 0.28]), [0.16, 0.16]],
      'the window': [crop('room', [0.41, 0.36, 0.17, 0.26]), [0.49, 0.5]],
      'the seat': [crop('room', [0.11, 0.62, 0.14, 0.1]), [0.18, 0.67]],
      yellow: [flat('rgb(214,190,96)'), [0.16, 0.16]], blue: [flat('rgb(120,150,196)'), [0.16, 0.16]], grey: [flat('rgb(150,150,150)'), [0.16, 0.16]],
    };
    const white = flat('rgb(255,255,255)'), out = [];
    for (const [name, [image, [rx, ry]]] of Object.entries(cases)) for (const kind of ['spider', 'beetle', 'roach']) {
      const at = (x, y) => ({ kind, x: Math.round(x * W), y: Math.round(y * H), size: 50, slant: 8, toward: 0, heading: -30, seed: 21 });
      // What the insect itself covers: drawn on white with no shadow and no smear of its colour, whatever is not white.
      const bodyOf = (o, on) => {
        const cover = drawn(white, { ...o, shadow: 0, smear: 0.01 }), px = drawn(on, o);
        let up = 0, sum = 0, n = 0;
        for (let i = 0; i < px.length; i += 4) {
          const least = Math.min(cover[i], cover[i + 1], cover[i + 2]);
          if (least > 251) for (let c = 0; c < 3; c++) up = Math.max(up, px[i + c] - on.data[i + c]);
          if (least < 110) { sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; n += 1; }
        }
        return { up, body: sum / n, n };
      };
      const here = bodyOf(at(0.5, 0.5), image), there = bodyOf(at(rx, ry), room);
      out.push({ name, kind, up: here.up, body: here.body, room: there.body, n: here.n });
    }
    return out;
  }, { W, H });
  for (const g of got) {
    console.log(`# ${g.kind} on ${g.name}: ${g.up} levels lighter at most outside it, its body ${g.body.toFixed(0)}, in the whole room ${g.room.toFixed(0)}`);
    assert.ok(g.n > 20, `${g.n} pixels of a body`);
    assert.ok(g.up <= 3, `${g.name}, ${g.kind}: ${g.up} levels lighter outside the insect`);
    assert.ok(Math.abs(g.body - g.room) <= 15, `${g.name}, ${g.kind}: a body of ${g.body}, in the whole room ${g.room}`);
  }
});

test('4. on ground darker than the rest of the picture\'s darkest, nothing outside the insect is lighter either', async () => {
  const got = await session.page.evaluate(() => {
    const { painted, crop, flat, drawn } = window.kit;
    // A dark place too small to be the picture's black: under one in two hundred of its pixels.
    const small = (under, colour) => painted((g) => { g.putImageData(under, 0, 0); g.fillStyle = colour; g.fillRect(298, 168, 44, 24); });
    const cases = {
      'black on a pale wall': small(flat('rgb(200,190,180)'), 'rgb(4,4,5)'), 'dark red on a pale wall': small(flat('rgb(200,190,180)'), 'rgb(34,2,3)'),
      'dark blue in the room': small(crop('room', [0, 0, 1, 1]), 'rgb(3,4,26)'), 'a dark red wall': flat('rgb(40,5,6)'), 'a dark green wall': flat('rgb(4,26,8)'),
    };
    const white = flat('rgb(255,255,255)'), out = [];
    for (const [name, image] of Object.entries(cases)) for (const kind of ['spider', 'beetle', 'roach']) {
      const o = { kind, x: 320, y: 180, size: 50, slant: 8, toward: 0, heading: -30, seed: 21 };
      // Outside is where white stays white: a leg that covers a twenty-fifth of a pixel is 4 levels on white and 10 on black.
      const cover = drawn(white, { ...o, shadow: 0, smear: 0.01 }), px = drawn(image, o);
      let up = 0;
      for (let i = 0; i < px.length; i += 4) if (Math.min(cover[i], cover[i + 1], cover[i + 2]) === 255) for (let c = 0; c < 3; c++) up = Math.max(up, px[i + c] - image.data[i + c]);
      out.push({ name, kind, up });
    }
    return out;
  });
  for (const { name, kind, up } of got) assert.ok(up <= 3, `${kind} on ${name}: ${up} levels lighter outside it`);
});

test('5. none on a sky, and plain walls take one', async () => {
  const got = await session.page.evaluate(() => {
    const { pictures, painted, effect } = window.kit;
    return Object.entries(pictures).map(([name, [sky, paint]]) => {
      const image = painted(paint);
      let on = 0, seen = 0;
      for (let seed = 1; seed <= 11; seed++) for (const d of effect(seed).apply(image, 5).drawn) { seen += 1; on += Math.min(...d.path.map((p) => p.y)) < sky; }
      return { name, sky, on, seen };
    });
  });
  for (const { name, sky, on, seen } of got) console.log(`# ${name}: ${sky ? `${on} on the sky of ` : ''}${seen}`);
  // One even grey over sand is a wall over a floor as far as a picture says: taken for a wall, and known to be wrong.
  const known = new Set(['sky: flat grey over sand']);
  for (const { name, sky, on } of got) if (sky && !known.has(name)) assert.equal(on, 0, `${name}: ${on} on the sky`);
  // A grey wall over a floor as rough as gravel is taken for a sky, and the concrete of the corridor is not calm.
  const bare = new Set(['wall: grey over a wooden floor', 'wall: corridor']);
  for (const { name, sky, seen } of got) if (name.startsWith('wall') && !sky && !bare.has(name)) assert.ok(seen >= 8, `${name}: ${seen} insects over eleven versions`);
});

for (const versions of [[0, 3], [5, 7]]) test(`6. the whole draft on a still picture: the same places played, sought and at another slider, versions ${versions.join(' and ')}`, async () => {
  const got = await session.page.evaluate(async ({ draft, versions }) => {
    const { crop, module } = window.kit;
    const image = crop('room', [0, 0, 1, 1]), out = [];
    const read = () => Object.fromEntries(module.seen.drawn.map((d) => [`${d.s} ${d.n}`, [d.x, d.y, d.size]]));
    for (const version of versions) {
      const times = [4, 9, 14], at = {};
      for (const slider of [0.5, 1]) {
        const played = window.sensorium.clip(draft, { allowFlicker: true, version });
        for (let s = 0; s <= 14; s++) { module.seen.drawn = []; played.frame(image, slider, {}, { seconds: s }); if (times.includes(s)) at[`played ${slider} ${s}`] = read(); }
        played.dispose();
        for (const s of times) { const sought = window.sensorium.clip(draft, { allowFlicker: true, version }); module.seen.drawn = []; sought.frame(image, slider, {}, { seconds: s }); at[`sought ${slider} ${s}`] = read(); sought.dispose(); }
      }
      out.push({ version, at });
    }
    return out;
  }, { draft: DRAFT, versions });
  for (const { version, at } of got) {
    // One a blink has taken in the clip that played is there in the one sought, which saw no blink: what both have is compared.
    const known = {};
    let agree = 0, more = 0;
    for (const [when, drawn] of Object.entries(at)) for (const [key, place] of Object.entries(drawn)) {
      if (known[key]) { more += 1; assert.deepEqual(place, known[key].place, `version ${version}: ${key} at ${when} and at ${known[key].when}`); agree += 1; } else known[key] = { place, when };
    }
    console.log(`# version ${version}: ${agree} of ${more} places seen again are the same`);
    assert.ok(more >= 4, `${more} seen more than once`);
  }
});

test('7. a cut ends every stay under way, and the next is placed in the new picture', async () => {
  const got = await session.page.evaluate(() => {
    const { crop, effect, pictures, painted } = window.kit;
    const room = crop('room', [0, 0, 1, 1]), snow = painted(pictures['sky: blue over snow'][1]);
    const out = [];
    for (const seed of [2, 7, 9, 12]) {
      const fx = effect(seed), moved = (cuts) => ({ moved: { x: 0, y: 0, turn: 0, zoom: 1, cuts } });
      const row = { seed, before: 0, after: [], late: [] };
      for (let i = 0; i <= 24 * 30; i += 4) {
        const seconds = i / 24, cut = seconds >= 5, { drawn } = fx.apply(cut ? snow : room, seconds, moved(cut ? 1 : 0));
        if (!cut) row.before = drawn.length;
        else for (const d of drawn) (d.start < 5 ? row.after : row.late).push([d.start, Math.min(...d.path.map((p) => p.y))]);
      }
      out.push(row);
    }
    return out;
  });
  assert.ok(got.every((g) => g.before > 0), 'one is there before the cut');
  for (const g of got) {
    assert.equal(g.after.length, 0, `seed ${g.seed}: one of the shot before is still there after the cut`);
    assert.ok(g.late.length > 0 && g.late.every(([, y]) => y > 190), `seed ${g.seed}: what comes after the cut stands on the snow`);
  }
});

test('8. a place looked for ahead stays where the scene has gone since', async () => {
  const got = await session.page.evaluate(() => {
    const { crop, effect, module } = window.kit;
    const image = crop('room', [0, 0, 1, 1]), out = [];
    for (const seed of [2, 7, 11]) {
      const e = new module.Schedule(seed).until(60).find((x) => x.s === 0 && x.n === 1);
      const still = effect(seed).apply(image, e.start + 0.1).drawn.find((d) => d.s === 0 && d.n === 1);
      const fx = effect(seed), move = (i) => ({ x: 5 * i, y: -2 * i, turn: 0, zoom: 1 });
      let first = null, last;
      // The frames are the same picture, so the place is that of the still, found on the frame the look began on.
      for (let i = 0; i <= 18; i++) { const seconds = e.start - 0.7 + i / 24; if (first === null && seconds > e.start - 0.6) first = i; last = fx.apply(image, seconds, { moved: move(i) }).drawn.find((d) => d.s === 0 && d.n === 1); }
      out.push({ off: last && [last.x - still.x - (move(18).x - move(first).x), last.y - still.y - (move(18).y - move(first).y)] });
    }
    return out;
  });
  for (const { off } of got) assert.ok(off && Math.hypot(...off) < 1e-6, `${off} pixels from where the scene has gone`);
});

test('9. a blink seen while the effect is off takes away what was near its end', async () => {
  const got = await session.page.evaluate(() => {
    const { crop, effect, module } = window.kit;
    const image = crop('room', [0, 0, 1, 1]);
    const e = new module.Schedule(7).until(3)[0];
    const has = (blink) => { const fx = effect(7); fx.observe(image, e.end - 2.5, { shut: blink ? 1 : 0, spell: 2 }); return fx.apply(image, e.end - 2.2, { shut: 0 }).drawn.some((d) => d.s === 0 && d.n === 0); };
    return [has(false), has(true)];
  });
  assert.deepEqual(got, [true, false]);
});

test('10. a swinging leg smears evenly: what is drawn of it is the same a pixel further on', async () => {
  const got = await session.page.evaluate(() => {
    const { flat, drawn } = window.kit;
    const wall = flat('rgb(190,190,190)'), out = [];
    // Moments thrown for each pixel, which broke the legs into dots, would fall otherwise at the next one.
    for (const [kind, size, t] of [['beetle', 60, 1.15], ['spider', 100, 1.12], ['roach', 60, 1.15]]) {
      const [a, b] = [320, 321].map((x) => drawn(wall, { kind, x, y: 180, size, slant: 8, toward: 0, heading: -120, seed: 41, grain: 0, options: { first: 1, lasts: 0.5, speed: 4, turn: -0.6 } }, t));
      let apart = 0, dark = 0;
      for (let y = 1; y < 359; y++) for (let x = 1; x < 638; x++) { const i = 4 * (y * 640 + x) + 1; dark += a[i] < 185; apart = Math.max(apart, Math.abs(a[i] - b[i + 4])); }
      out.push({ apart, dark });
    }
    return out;
  });
  for (const { apart, dark } of got) assert.ok(dark > 200 && apart <= 2, `${apart} levels apart at the most`);
});

test('11. a person and a figure are lit by the picture they are drawn on, and placed by the frame as it came in', async () => {
  const got = await session.page.evaluate(async ({ W, H }) => {
    const { gpu, crop } = window.kit;
    const { default: apparitions, seen } = await import('./effects/apparitions.js');
    await (await import('./lib/people.js')).ready(); // nobody is there before their picture is (FX-93)
    const [room, dim] = [crop('room', [0, 0, 1, 1]), crop('room', [0, 0, 1, 1])];
    for (let i = 0; i < dim.data.length; i++) if (i % 4 !== 3) dim.data[i] = Math.round(0.5 * dim.data[i]);
    const texture = (image) => { const t = gpu.create(W, H, 'rgba8'); gpu.upload(t, W, H, image.data); return t; };
    const [bright, dark, output] = [texture(room), texture(dim), gpu.create(W, H, 'rgba32f')];
    const values = { ...Object.fromEntries(apparitions.params.map((p) => [p.name, p.default])), figures: 1, walkers: 1 };
    const rows = [];
    for (const people of [0, 1]) for (let seed = 1; seed <= 12; seed++) {
      const at = (input, source) => {
        apparitions.create(gpu, { seed }).apply({ input, source, output, values: { ...values, people }, info: { seconds: 5, repeat: true }, width: W, height: H });
        return (people ? seen.people : seen.placed).map((d) => ({ x: d.x, y: d.y, light: people ? d.lum : d.light }));
      };
      rows.push({ people, there: at(dark, bright), alone: at(bright, bright) });
    }
    return rows;
  }, { W, H });
  for (const people of [0, 1]) {
    const pairs = got.filter((r) => r.people === people).flatMap((r) => r.there.map((d, i) => [d, r.alone[i]]));
    assert.ok(pairs.length >= 8, `${pairs.length} seen`);
    for (const [there, alone] of pairs) {
      assert.deepEqual([there.x, there.y], [alone.x, alone.y], 'the place is that of the frame as it came in');
      // Half the level on the screen is about a fifth of the light.
      assert.ok(there.light < 0.4 * alone.light, `a light of ${there.light} where the picture drawn on is dim, ${alone.light} where it is not`);
    }
  }
});

test('no console errors or failed requests while they were drawn', () => {
  assert.deepEqual(session.problems, []);
});
