// `insects` (FX-95), a page prototype, so nothing holds it to the Python; these hold it to its order and to what it says of itself.
//   1. the stays: 6 to 20 seconds, one at a time up to `amount` 0.5 and three above, half of them spiders, no kind three times in
//      a row, a spider 1.2 to 1.8 times `size` and the others 0.8 to 1.1, and none drawn smaller than its least;
//   2. the draft on the room over ten versions of 60 seconds, its blinks among them: none at 0.2 of the slider, never more than one
//      at 0.4 and three at 1, one there 35 to 65 percent of the time at 0.5 and 80 or more at 1, and still for 80 percent of a stay;
//   3. the room's light wall gets them, a dim room too, and seed 7 has one by 2.5 seconds;
//   4. on the hillside, sharp or softened, nothing is on the sky or among the twigs; with a plain board stood in it they are on the
//      board alone, the whole of each run (the skyline and the board are drawn here, and the effect's own rule is not asked);
//   5. a planted foot stays where it is on the surface, on a still picture and on one that pans, turns and nears, and what is drawn
//      moves with a pan;
//   6. `amount` 0 is the input to the byte; on a still picture a second is the same bytes in any order; on a video the same frames
//      in the same order are;
//   7. nothing pops: no block of 16 pixels changes more in a frame at a coming or a going than in a run; a blink takes one away
//      near its end, and finds one whole at its start;
//   8. on an upright picture it is no larger than on the same scene cut wide;
//   9. the trial's list drawn by `draw` on the room is the trial's picture (docs/research/deliriant/insects-try/room.jpg), nearly.
//  10. where a person or a figure stands in the draft is the same with insects and without;
//  11. a clip that plays has a stay's place before the stay begins, the same as one sought finds, a step of the look a frame.
// Broken to prove it: docs/reports/FX-95.md lists what was broken and which of these failed.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { Schedule, SIZES, shareOf } from '../effects/insects.js';
import { versionSeed } from '../lib/seed.js';

const read = (file) => fs.readFileSync(path.join(ROOT, file));
const DRAFT = JSON.parse(read('web/profiles/deliriants-draft.json'));
const TRIAL = 'docs/research/deliriant/insects-try';

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = await import('./effects/insects.js');
    const gpu = createGpu(document.createElement('canvas'));
    /** A photograph of web/scenes/ (or an address) at a size, with a canvas filter or a board { x, y, w, h, colour } on it. */
    const picture = async (name, width, height, { filter = 'none', board = null, cut = null } = {}) => {
      const photo = new Image();
      photo.src = name.includes(':') ? name : `./scenes/${name}.jpg`;
      await photo.decode();
      const g = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
      g.filter = filter;
      if (cut) g.drawImage(photo, cut[0] * photo.width, cut[1] * photo.height, cut[2] * photo.width, cut[3] * photo.height, 0, 0, width, height);
      else g.drawImage(photo, 0, 0, width, height);
      if (board) { g.fillStyle = board.colour; g.fillRect(board.x, board.y, board.w, board.h); }
      return g.getImageData(0, 0, width, height);
    };
    /** The effect alone on a picture: `at(seconds, info, amount)` gives { data, drawn }. */
    const on = (image, seed) => {
      const { width, height } = image;
      const input = gpu.create(width, height, 'rgba8');
      const output = gpu.create(width, height, 'rgba8');
      gpu.upload(input, width, height, image.data);
      const effect = module.default.create(gpu, { seed });
      return (seconds, info = {}, { amount = 1, pixels = true, image: other = null } = {}) => {
        if (other) gpu.upload(input, width, height, other.data);
        effect.apply({ input, output, values: { amount, size: 0.09 }, info: { seconds, repeat: false, ...info }, width, height });
        return { data: pixels ? gpu.readback(output) : null, drawn: module.seen.drawn };
      };
    };
    window.kit = { gpu, module, picture, on, blinks: (await import('./effects/blinks.js')).default };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** A curve of the draft read at `x`, in straight lines between its points. */
function curveAt(written, x) {
  const points = Array.isArray(written) ? written : written.curve;
  let last = points[0];
  for (const p of points) {
    if (x <= p[0]) return p[0] === last[0] ? p[1] : last[1] + ((p[1] - last[1]) * (x - last[0])) / (p[0] - last[0]);
    last = p;
  }
  return last[1];
}

test('1. the stays: their lengths, how many at once, their kinds and their sizes', () => {
  const kinds = { spider: 0, beetle: 0, roach: 0 };
  let count = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const all = new Schedule(seed * 7919).until(600);
    for (const e of all) {
      assert.ok(e.life >= 6 && e.life <= 20 && Math.abs(e.end - e.start - e.life) < 1e-9);
      const [least, most] = { spider: [1.2, 1.8], beetle: [0.8, 1.1], roach: [0.8, 1.1] }[e.kind];
      assert.ok(e.size >= least && e.size <= most, `a ${e.kind} of ${e.size}`);
      kinds[e.kind] += 1;
      count += 1;
    }
    for (const [amount, most] of [[0.3, 1], [0.5, 1], [1, 3]]) {
      const shown = all.filter((e) => shareOf(e, amount) > 0);
      for (const e of shown) {
        const there = shown.filter((o) => o.start <= e.start && o.end > e.start).length;
        assert.ok(there <= most, `${there} at once at ${amount}, seed ${seed}`);
      }
      for (let i = 2; i < shown.length && amount >= 0.5; i++) assert.ok(new Set([shown[i].kind, shown[i - 1].kind, shown[i - 2].kind]).size > 1, `three ${shown[i].kind}s in a row at ${amount}, seed ${seed}`);
    }
  }
  assert.ok(Math.abs(kinds.spider / count - 0.5) < 0.03, `${kinds.spider} spiders of ${count}`);
  assert.ok(Math.abs(kinds.beetle / count - 0.25) < 0.03 && Math.abs(kinds.roach / count - 0.25) < 0.03, JSON.stringify(kinds));
  assert.equal(SIZES.spider[2], 1, 'a spider is never made smaller than `size`');
});

test('2. the draft on the room, ten versions of 60 seconds: how many and how often by the slider, and still for most of a stay', async () => {
  const place = (name) => DRAFT.effects.findIndex((e) => e.effect === name);
  const [mine, lids] = [place('insects'), place('blinks')];
  const valuesAt = (i, slider) => Object.fromEntries(Object.entries(DRAFT.effects[i].params).map(([k, c]) => [k, curveAt(c, slider)]));
  assert.equal(valuesAt(mine, 0.2).amount, 0, 'at 0.2 of the slider the effect is off');
  const seeds = Array.from({ length: 10 }, (_, v) => [versionSeed(v, mine, 'insects'), versionSeed(v, lids, 'blinks')]);
  for (const [slider, most, least, top] of [[0.4, 1, 0, 1], [0.5, 1, 0.35, 0.65], [1, 3, 0.8, 1]]) {
    const got = await session.page.evaluate(async ({ seeds, amount, lids }) => {
      const { gpu, picture, on, blinks } = window.kit;
      const image = await picture('room', 640, 360);
      let there = 0, frames = 0, most = 0;
      const running = {};
      seeds.forEach(([seed, other], v) => {
        const draw = on(image, seed), lid = blinks.create(gpu, { seed: other });
        for (let i = 0; i < 120; i++) {
          const seconds = i / 2;
          const info = { index: i, ...lid.shutOf(lids, { seconds, repeat: false }) };
          if (i % 4 && info.shut < 0.999) continue;   // drawn every two seconds, and whenever the eyes are shut
          const { drawn } = draw(seconds, info, { amount, pixels: false });
          most = Math.max(most, drawn.length);
          if (i % 4 === 0) { frames += 1; there += drawn.length > 0; }
          for (const d of drawn) if (d.size < (d.kind === 'spider' ? 1 : 0.6) * 0.09 * 360 - 1e-6) throw new Error(`a ${d.kind} of ${d.size} pixels`);
          for (const d of drawn) running[`${v} ${d.s} ${d.n}`] = d.runs.filter((r) => r.t0 < d.end - d.start).reduce((sum, r) => sum + r.t1 - r.t0, 0) / (d.end - d.start);
        }
      });
      return { there: there / frames, most, running: Object.values(running) };
    }, { seeds, amount: valuesAt(mine, slider).amount, lids: valuesAt(lids, slider) });
    console.log(`# at ${slider}: one there ${(100 * got.there).toFixed(0)} percent of the time, ${got.most} at most, ${got.running.length} stays, running ${(100 * Math.max(...got.running)).toFixed(0)} percent of one at most`);
    assert.ok(got.most <= most, `${got.most} at once at ${slider}`);
    assert.ok(got.there >= least && got.there <= top, `one there ${got.there} of the time at ${slider}`);
    assert.ok(Math.max(...got.running) <= 0.2, 'a stay is spent still for 80 percent');
    assert.ok(got.running.filter((r) => r > 0).length > 0.7 * got.running.length, 'most run at least once');
  }
});

test('3. the light wall of the room gets them, a dim room has places too, and seed 7 has one by 2.5 seconds', async () => {
  const got = await session.page.evaluate(async () => {
    const { picture, on } = window.kit;
    const out = [];
    for (const filter of ['none', 'brightness(30%)']) {
      const image = await picture('room', 640, 360, { filter });
      const places = [];
      for (let seed = 1; seed <= 10; seed++) for (const d of on(image, seed)(5, {}, { pixels: false }).drawn) places.push([d.x, d.y]);
      out.push(places);
    }
    return { out, seven: on(await picture('room', 640, 360), 7)(2.5, {}, { pixels: false }).drawn.map((d) => d.share) };
  });
  for (const places of got.out) assert.ok(places.length >= 8, `${places.length} insects over ten versions`);
  assert.ok(got.out[0].filter(([x, y]) => x < 205 && y < 115).length >= 3, 'the wall left of the curtain has some');
  assert.ok(got.seven.some((share) => share > 0.9));
});

/** The hillside's skyline at 640 by 360, by eye from the photograph: above it is sky, with bare trunks; below it, twigs. */
const SKYLINE = [[0, 178], [100, 164], [200, 145], [300, 130], [360, 108], [440, 82], [520, 62], [600, 28], [640, 8]];

test('4. nothing on the hillside\'s sky or among its twigs, and with a plain board in it, on the board alone', async () => {
  const board = { x: 60, y: 205, w: 230, h: 130, colour: 'rgb(86, 80, 72)' };   // no lighter than the ground: a paler one is taken for a sky
  const got = await session.page.evaluate(async (board) => {
    const { picture, on } = window.kit;
    const out = {};
    for (const [name, options] of Object.entries({ sharp: {}, soft: { filter: 'blur(1.2px)' }, board: { board } })) {
      const image = await picture('hillside', 640, 360, options);
      const paths = [];
      // One of the ten versions at a time, looked at every six seconds: each stay is seen once at least.
      for (let v = 0; v < 10; v++) { const draw = on(image, 100 + v); for (let s = 3; s < 40; s += 5) for (const d of draw(s, {}, { pixels: false }).drawn) paths.push(d.path.map((p) => [p.x, p.y])); }
      out[name] = paths;
    }
    return out;
  }, board);
  const skyAt = (x) => { const i = Math.max(1, SKYLINE.findIndex(([a]) => a >= x)); const [[a, b], [c, d]] = [SKYLINE[i - 1], SKYLINE[i]]; return b + ((d - b) * (x - a)) / (c - a); };
  const onBoard = (x, y) => x > board.x && x < board.x + board.w && y > board.y && y < board.y + board.h;
  for (const [name, paths] of Object.entries(got)) {
    for (const p of paths) for (const [x, y] of p) {
      assert.ok(y > skyAt(Math.min(Math.max(x, 0), 640)), `${name}: ${x}, ${y} is on the sky`);
      assert.ok(name === 'board' && onBoard(x, y), `${name}: ${x}, ${y} is among the twigs`);
    }
  }
  assert.ok(got.board.length > 20, `${got.board.length} stays seen on the board`);
});

test('5. a planted foot keeps its place on the surface, still, panning, turning and nearing, and the drawing goes with a pan', async () => {
  const got = await session.page.evaluate(async () => {
    const { picture, on, module } = window.kit;
    const { carry } = await import('./lib/follow.js');
    const image = await picture('room', 640, 360);
    const out = { slid: 0, left: 0, planted: 0, steps: 0 };
    for (const seed of [3, 6, 31]) {
      // Each foot of each stay, looked at 480 times a second, far finer than a step: down in two looks, it has not moved.
      const draw = on(image, seed);
      const stays = new Map();
      for (let s = 2; s < 20; s += 3) for (const d of draw(s, {}, { pixels: false }).drawn) stays.set(d.seed, d);
      for (const d of stays.values()) for (const r of d.runs.slice(0, -1)) {
        let before = null;
        for (let t = r.t0 - 0.1; t < r.t1 + 0.1; t += 1 / 480) {
          const feet = module.feetOf(d, t);
          feet.forEach((f, k) => {
            if (f.up) out.steps += 1;
            else if (before && !before[k].up) { out.planted += 1; out.slid = Math.max(out.slid, Math.hypot(f.x - before[k].x, f.y - before[k].y)); }
          });
          before = feet;
        }
      }
      // While the camera pans, turns and nears, the feet of a frame are those of the frame before, carried as the scene is.
      const film = on(image, seed);
      let last = null;
      for (let i = 0; i < 40; i++) {
        const seconds = 2 + i / 24, moved = { x: 9 * seconds, y: -4 * seconds, turn: 0.03 * seconds, zoom: 1 + 0.02 * seconds };
        const { drawn } = film(seconds, { moved }, { pixels: false });
        for (const d of drawn) {
          const was = last?.drawn.find((o) => o.seed === d.seed);
          if (was) module.feetOf(was, d.at).forEach((f, k) => { const at = carry(last.moved, moved, f, 640, 360), now = module.feetOf(d, d.at)[k]; out.left = Math.max(out.left, Math.hypot(at.x - now.x, at.y - now.y)); });
        }
        last = { drawn, moved };
      }
      if (!last.drawn.length) out.left = Infinity;
    }
    // The drawing goes with a pan: what the effect adds on the picture moved by whole pixels is what it added, moved.
    const W = 640, H = 360, dx = 17, dy = 9;
    const panned = new ImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const from = 4 * (Math.min(Math.max(y - dy, 0), H - 1) * W + Math.min(Math.max(x - dx, 0), W - 1));
      for (let c = 0; c < 4; c++) panned.data[4 * (y * W + x) + c] = image.data[from + c];
    }
    const draw = on(image, 3);
    const first = draw(5).data;
    const then = draw(5, { moved: { x: dx, y: dy, turn: 0, zoom: 1 } }, { image: panned }).data;
    let added = 0, apart = 0;
    for (let y = 20; y < H - 20; y++) for (let x = 20; x < W - 20; x++) {
      const i = 4 * (y * W + x), j = 4 * ((y + dy) * W + x + dx);
      const a = first[i] - image.data[i], b = then[j] - panned.data[j];
      added += Math.abs(a);
      apart += Math.abs(a - b);
    }
    return { ...out, added, apart };
  });
  assert.ok(got.planted > 1000 && got.steps > 50, JSON.stringify(got));
  assert.ok(got.slid < 1e-6, `a planted foot slid ${got.slid} pixels`);
  assert.ok(got.left < 1e-6, `a foot left its place by ${got.left} pixels as the camera moved`);
  assert.ok(got.added > 1000 && got.apart < 0.25 * got.added, `${got.apart} of ${got.added} levels do not go with the pan`);
});

test('6. amount 0 is the input; a still picture\'s seconds are the same in any order, a video\'s frames in the same one', async () => {
  const got = await session.page.evaluate(async () => {
    const { picture, on } = window.kit;
    const image = await picture('room', 640, 360);
    const same = (a, b) => a.every((v, i) => v === b[i]);
    const none = on(image, 7)(5, {}, { amount: 0 });
    const times = [3, 9.5, 14, 21, 27.25, 33];
    const out = [];
    for (const seed of [7, 8]) {
      const forth = on(image, seed), back = on(image, seed);
      const a = times.map((t) => forth(t)), b = [...times].reverse().map((t) => back(t)).reverse();
      out.push(a.map((x, i) => [same(x.data, b[i].data), x.drawn.length]));
    }
    // A video: the light changes and the camera moves.
    const other = await picture('room', 640, 360, { filter: 'brightness(80%)' });
    const film = () => { const draw = on(image, 9); return Array.from({ length: 24 }, (_, i) => draw(2 + i / 6, { index: i, moved: { x: i, y: 0, turn: 0, zoom: 1 } }, { image: i % 2 ? other : image }).data); };
    const [p, q] = [film(), film()];
    return { zero: same(none.data, new Uint8Array(image.data.buffer)), out, film: p.every((x, i) => same(x, q[i])) };
  });
  assert.equal(got.zero, true, 'amount 0 is the input');
  for (const seconds of got.out) for (const [same] of seconds) assert.equal(same, true, JSON.stringify(got.out));
  assert.ok(got.out.flat().filter(([, n]) => n > 1).length >= 2, 'with two there at once among them');
  assert.equal(got.film, true, 'the same film twice');
});

test('7. nothing pops: a coming and a going change no block more in a frame than a run does; a blink takes one away and finds one whole', async () => {
  const got = await session.page.evaluate(async () => {
    const { picture, on, module, gpu } = window.kit;
    const W = 640, H = 360, image = await picture('room', W, H);
    const out = [];
    for (const [kind, leaves] of [['spider', 'mark'], ['spider', 'run'], ['roach', 'mark'], ['beetle', 'run']]) {
      for (let seed = 1; seed < 300; seed++) {
        const e = new module.Schedule(seed).until(3)[0];
        if (e.kind !== kind || e.leaves !== leaves || e.start > 1) continue;
        const draw = on(image, seed), amount = Math.min(1, e.least + 0.061);
        const mine = (t, info) => { const { data, drawn } = draw(e.start + t, info, { amount }); return { data, d: drawn.find((x) => x.s === e.s && x.n === e.n) }; };
        const { d } = mine(4);
        if (!d || d.leaves !== leaves || d.runs.length < 3 || d.runs[0].t1 > e.life - 3) continue;
        const input = gpu.create(W, H, 'rgba8'), output = gpu.create(W, H, 'rgba8');
        gpu.upload(input, W, H, image.data);
        // The same stay drawn whole all the time: its last run as a run, with no fade in it.
        const whole = (t) => { module.draw(gpu, input, output, [{ ...d, at: t, form: 1, mark: 0, share: 1 }]); return { data: gpu.readback(output) }; };
        const most = (from, to, of = mine) => {
          let before = null, worst = 0;
          for (let t = from; t <= to; t += 1 / 24) {
            const blocks = new Float64Array(40 * 23), { data } = of(t);
            if (before) {
              for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x); blocks[(y >> 4) * 40 + (x >> 4)] += Math.abs(data[i] - before[i]) + Math.abs(data[i + 1] - before[i + 1]) + Math.abs(data[i + 2] - before[i + 2]); }
              worst = Math.max(worst, ...blocks);
            }
            before = data;
          }
          return worst / 768;
        };
        const r = d.runs[0];
        const row = { kind, leaves, run: Math.max(...d.runs.slice(0, -1).map((q) => most(q.t0 - 0.05, q.t1 + 0.05, whole))), comes: most(-0.1, r.t0 - 0.1), goes: most(e.life - (leaves === 'run' ? 0.34 : 2.1), e.life + 0.1) };
        // A blink 2 seconds before the end; and, for one new to the frame, a blink as it comes.
        const late = on(image, seed), early = on(image, seed);
        const has = (drawIt, t, info) => drawIt(e.start + t, info, { amount }).drawn.find((x) => x.s === e.s && x.n === e.n);
        row.there = Boolean(has(late, e.life - 2.6, { shut: 0 }));
        has(late, e.life - 2.4, { shut: 1, spell: 3 });
        row.gone = has(late, e.life - 2.2, { shut: 0 }) === undefined;
        has(early, 0.2, { shut: 1, spell: 1 });
        row.whole = has(early, 0.5, { shut: 0 })?.form;
        out.push(row);
        break;
      }
    }
    return out;
  });
  assert.equal(got.length, 4, JSON.stringify(got));
  for (const row of got) {
    console.log(`# ${row.kind}, leaves by a ${row.leaves}: ${row.run.toFixed(1)} levels in a run, ${row.comes.toFixed(1)} coming, ${row.goes.toFixed(1)} going`);
    assert.ok(row.run > 2 && row.comes <= row.run && row.goes <= row.run, JSON.stringify(row));
    // What comes, and what goes as a mark, does not move: it changes far less.
    assert.ok(row.comes < row.run / 2 && (row.leaves === 'run' || row.goes < row.run / 2), JSON.stringify(row));
    assert.ok(row.there && row.gone, 'a blink near the end takes it away');
    assert.equal(row.whole, 1, 'a blink as it comes finds it whole');
  }
});

test('8. on an upright picture an insect is no larger than on the same scene cut wide', async () => {
  const [wide, upright] = await session.page.evaluate(async () => {
    const { picture, on } = window.kit;
    // The left 9 by 16 of the room, as a phone held upright sees it, and the whole of it, the scene as large in both.
    const images = [await picture('room', 1138, 640), await picture('room', 360, 640, { cut: [0, 0, 360 / 1138, 1] })];
    return images.map((image) => { const all = {}; for (let seed = 1; seed <= 12; seed++) for (const d of on(image, seed)(5, {}, { pixels: false }).drawn) all[`${seed} ${d.s} ${d.n}`] = d.size; return all; });
  });
  const both = Object.keys(wide).filter((key) => key in upright);
  assert.ok(both.length >= 6, `${both.length} in both`);
  // Of the shorter side, 360 of 640: a wide one made smaller for want of room aside.
  assert.ok(both.filter((key) => Math.abs(upright[key] / wide[key] - 360 / 640) < 0.01).length >= both.length / 2, 'its size goes with the shorter side');
  for (const key of both) assert.ok(upright[key] <= wide[key] + 1e-6, `${key}: ${upright[key]} upright, ${wide[key]} wide`);
});

test('9. the trial\'s list, drawn by `draw` on the room, is nearly the trial\'s own picture', async () => {
  const [job] = JSON.parse(read(`${TRIAL}/jobs-final.json`)).filter((j) => j.out === 'f-room.png');
  const got = await session.page.evaluate(async ({ job, jpeg }) => {
    const { picture, gpu, module } = window.kit;
    const W = 1280, H = 720;
    const [plain, theirs] = [await picture('room', W, H), await picture(`data:image/jpeg;base64,${jpeg}`, W, H)];
    const input = gpu.create(W, H, 'rgba8'), output = gpu.create(W, H, 'rgba8');
    gpu.upload(input, W, H, plain.data);
    module.draw(gpu, input, output, job.list, job.t);
    const mine = gpu.readback(output);
    return job.list.map((o) => {
      // Over the body, where the trial's own numbers do not move anything: its legs stand a little otherwise by another hash.
      const r = Math.round(0.2 * o.size);
      let added = 0, apart = 0;
      for (let y = o.y - r; y <= o.y + r; y++) for (let x = o.x - r; x <= o.x + r; x++) for (let c = 0; c < 3; c++) {
        const i = 4 * (y * W + x) + c;
        added += Math.abs(theirs.data[i] - plain.data[i]);
        apart += Math.abs(theirs.data[i] - mine[i]);
      }
      return { kind: o.kind, added: added / (3 * (2 * r + 1) ** 2), apart: apart / (3 * (2 * r + 1) ** 2) };
    });
  }, { job, jpeg: read(`${TRIAL}/room.jpg`).toString('base64') });
  for (const { kind, added, apart } of got) {
    console.log(`# ${kind}: ${added.toFixed(1)} levels added by the trial, ${apart.toFixed(1)} apart from it`);
    assert.ok(added > 5 && apart < 0.4 * added, `${kind}: ${apart} of ${added}`);
  }
});

test('10. a person or a figure stands in the draft where it does without the insects', async () => {
  const bare = structuredClone(DRAFT);
  bare.effects.find((e) => e.effect === 'insects').params.amount = [[0, 0]];
  const got = await session.page.evaluate(async ({ draft, bare }) => {
    const { picture, module } = window.kit;
    const { seen } = await import('./effects/apparitions.js');
    const image = await picture('room', 640, 360);
    const rows = [];
    // Three versions of which each had a person elsewhere while the places were found on the picture with the insects in it.
    for (const version of [2, 3, 18]) {
      const row = [];
      for (const profile of [draft, bare]) {
        module.seen.drawn = [];
        await window.sensorium.render(image, profile, 1, {}, { allowFlicker: true, seconds: 5, version });
        row.push({ insects: module.seen.drawn.length, places: [...seen.people, ...seen.placed].map((d) => [d.key, d.x, d.y]) });
      }
      rows.push(row);
    }
    return rows;
  }, { draft: DRAFT, bare });
  for (const [w, without] of got) {
    assert.ok(w.insects > 0 && without.insects === 0 && w.places.length > 0);
    assert.deepEqual(w.places, without.places);
  }
});

test('11. a clip that plays looks for a place before the stay begins, a step a frame, and finds the one a sought frame does', async () => {
  const got = await session.page.evaluate(async () => {
    const { picture, on, module } = window.kit;
    const image = await picture('room', 640, 360);
    const out = [];
    for (const seed of [2, 7, 11]) {
      const e = new module.Schedule(seed).until(60).find((x) => x.s === 0 && x.n === 1);
      const played = on(image, seed), sought = on(image, seed);
      const found = [];
      for (let i = -20; i <= 4; i++) { played(e.start + i / 24, {}, { pixels: false }); if (module.seen.ground) found.push(i); }
      const one = played(e.start + 1, {}, { pixels: false }).drawn.find((d) => d.n === 1 && d.s === 0);
      const other = sought(e.start + 1, {}, { pixels: false }).drawn.find((d) => d.n === 1 && d.s === 0);
      out.push({ found, one: one && [one.x, one.y, one.size], other: other && [other.x, other.y, other.size] });
    }
    return out;
  });
  for (const { found, one, other } of got) {
    assert.ok(found.length >= 1 && found.at(-1) < 0, `the ground was found on the frames ${found} from the stay's start`);
    assert.ok(one);
    assert.deepEqual(one, other);
  }
});

test('no console errors or failed requests while the insects were drawn', () => {
  assert.deepEqual(session.problems, []);
});
