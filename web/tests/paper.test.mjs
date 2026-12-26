// A page on a wall is paper (FX-109): `projections` with `paper` 1. Every figure is guessed.
// 1. Where the sheets go, for the draft's `projections` in versions 0 to 31, two sheets each, by `barePlace` over the cells the
//    effect reads from each picture: on the page's room and the dream's waiting room, living room and stairs each sheet lies
//    wholly in one of the rectangles of bare wall written here by hand, and at least 24 versions have one. The dim room (the
//    room at 0.12 of its light) is held to the same rectangles, and so keeps clear of its armchair. Two sheets never overlap. None hangs on the moss path,
//    the street, the hillside, on the upper half of the last two, which is mostly sky, nor on the lower half of the street, mostly road, nor on an
//    oval of one tone, the chest of a shirt and a deep blue sky over snow, drawn here. When they come and go is in paper-moments.test.mjs.
// 2. The effect hangs them there, and each is lit as its wall is: the mean level of the whole sheet, its marks included, is
//    1.0 to 1.5 times that of a ring of the picture outside it, and no level of it is over 0.9. On those five pictures.
// 3. Through `object-alteration`, `projections` and `blinks` on a still scene that plays: the open frames between two blinks are
//    the same to the byte, and across every blink, the first included, each sheet says something else. The first blink's
//    number is 0 before it as well as after it.
// 4. A sheet comes and goes only at a fully shut frame, or at once where `panels` falls to 0; two draws are the same.
// 5. With the camera moving, a sheet moves with its wall and holds still in what it says; carried off the frame, it is placed
//    again at the next fully shut frame and not before.
// 6. At a cut a page is let go in that frame, and hung on the wall of the new picture where it has a bare one. On the way down a page thins out with its shadow and
//    marks. A page turned by the camera is drawn turned. At another size of the drawing it hangs in the same place, in all but 3 versions of 32.
// 7. With `paper` 0 the effect draws the bytes it drew before, on a wall (projections-before.mjs, of before FX-75: one page, since FX-105 leaves out rough places).
// Broken to prove it: the bar on the mean of a place's cells, and the rule for a sky taken out, each fail 1; the paper's light
// a constant fails 2; what it says drawn from the second fails the first half of 3, and numbered by `info.spell` alone, from the first frame on, the second. Sheets
// kept over a cut, `uThere` always 1, the turn left out of the drawing and cells of whole pixels each fail their part of 6; `taken` ignored, `reaches` left out and BLUE_LIGHT 0.85 each fail 1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { barePlace } from '../effects/projections.js';
import { versionSeed } from '../lib/seed.js';

const DREAM = './scenes/dream/';
/** name, address, the share of its height that is taken (from, to), the share of its light, and the bare wall by hand: [x0, y0, x1, y1] at 960 by 540. */
const PICTURES = {
  room: ['./scenes/room.jpg', 0, 1, 1, [[4, 0, 302, 170]]],
  'waiting room': [`${DREAM}waiting-room.jpg`, 0, 1, 1, [[92, 0, 168, 300], [168, 0, 412, 288], [612, 0, 822, 288], [168, 172, 822, 288]]],
  'living room': [`${DREAM}living-room.jpg`, 0, 1, 1, [[500, 58, 955, 270], [600, 42, 955, 270], [660, 28, 955, 270], [735, 12, 955, 270]]],
  stairs: [`${DREAM}stairs.jpg`, 0, 1, 1, [[795, 10, 958, 330]]],
  'dim room': ['./scenes/room.jpg', 0, 1, 0.12, [[4, 0, 302, 170]]],
  'moss path': ['./photo.png', 0, 1, 1, null],
  street: [`${DREAM}street.jpg`, 0, 1, 1, null],
  hillside: ['./scenes/hillside.jpg', 0, 1, 1, null],
  'the sky over the hillside': ['./scenes/hillside.jpg', 0, 0.5, 1, null],
  'the sky over the street': [`${DREAM}street.jpg`, 0, 0.5, 1, null],
  'the road': [`${DREAM}street.jpg`, 0.5, 1, 1, null],
};
/** Three pictures drawn here that have an even surface and no wall (`drawn` in the page): nothing hangs in them. */
const MADE = ['an oval', 'a shirt', 'a blue sky over snow'];
const [W, H] = [960, 540];
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
const place = draft.effects.findIndex((e) => e.effect === 'projections');
const seedOf = (version) => versionSeed(version, place, 'projections');
const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
const PAPER = { panels: [[0, 0], [1, 2]], lean: [[0, 0.15]], paper: [[0, 1]] };
const BLINKS = use('blinks', { closed: [[0, 0], [1, 1]], every: [[0, 4]], uneven: [[0, 0]], close: [[0, 0.3]], shut: [[0, 0.5]], lids: [[0, 1]] });
const profileOf = (effects) => ({ format: 1, name: 'paper-check', class: 'test', about: 'Made by a test.', effects });

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(600000);
  await ready(session.page);
  await session.page.evaluate(async ({ pictures, W, H }) => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const tools = await import('./effects/projections.js');
    const others = await Promise.all(['object-alteration', 'blinks'].map(async (name) => (await import(`./effects/${name}.js`)).default));
    const old = await import('./tests/projections-before.mjs');
    const effects = await (await fetch('effects.json')).json();
    const gpu = createGpu(document.createElement('canvas'));
    const kept = [];
    const kind = (module) => ({ ...module, create(g, options) { const made = module.create(g, options); kept.push(made); return made; } });
    const apiOf = (module) => createApi({ effects, modules: [kind(module), ...others], gpu }).public;
    const images = {};
    for (const [name, [url, from, to, share]] of Object.entries(pictures)) {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      const context = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
      const high = (to - from) * bitmap.height;
      const scale = Math.max(W / bitmap.width, H / high);
      context.drawImage(bitmap, (bitmap.width - W / scale) / 2, from * bitmap.height + (high - H / scale) / 2, W / scale, H / scale, 0, 0, W, H);
      const image = context.getImageData(0, 0, W, H);
      const level = (v) => { const s = v / 255; const l = share * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4); return Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055)); };
      if (share < 1) for (let i = 0; i < image.data.length; i++) if (i % 4 < 3) image.data[i] = level(image.data[i]);
      images[name] = image;
    }
    // Speckled ground, as rough as leaves, with an even thing on it; or a deep blue sky over bright snow.
    const drawn = (levelOf) => {
      const image = new ImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) image.data.set([...levelOf(x, y), 255], 4 * (y * W + x));
      return image;
    };
    const speck = (x, y) => { const h = Math.imul((x >> 2) * 374761393 + (y >> 2) * 668265263, 1274126177) >>> 0; return 60 + 130 * ((h ^ (h >>> 15)) % 1000) / 1000; };
    const grey = (v) => [v, v, v];
    images['an oval'] = drawn((x, y) => (((x - 480) / 230) ** 2 + ((y - 250) / 200) ** 2 < 1 ? [196, 188, 176] : grey(speck(x, y))));
    images['a shirt'] = drawn((x, y) => {
      if (((x - 480) / 60) ** 2 + ((y - 90) / 75) ** 2 < 1) return grey(110 + 0.3 * speck(x, y)); // a head, with hair and a face's detail
      const half = 60 + Math.min(Math.max(y - 160, 0) * 1.6, 130);
      return y > 160 && y < 480 && Math.abs(x - 480) < half ? [84 + y / 40, 128 + y / 40, 150 + y / 40] : grey(speck(x, y));
    });
    images['a blue sky over snow'] = drawn((x, y) => (y < 300 ? [40 + y / 12, 95 + y / 10, 175 + y / 20] : grey(222 + 0.12 * speck(x, y))));
    const sheetMap = tools.sheetMapOf(gpu);
    window.paper = {
      kept, images, now: apiOf(tools.default), before: apiOf(old.default),
      cellsOf(name) {
        const texture = gpu.acquire(W, H, 'rgba8');
        gpu.upload(texture, W, H, images[name].data);
        const cells = sheetMap(texture, W, H);
        gpu.release(texture);
        return { ...cells, rough: [...cells.rough], bare: [...cells.bare], light: [...cells.light] };
      },
      /** A picture of the room's size cut from a larger, faintly marked wall at (x, y), so that a camera can move over it. */
      wallAt(x, y) {
        const data = new Uint8ClampedArray(4 * 480 * 270);
        for (let v = 0; v < 270; v++) for (let u = 0; u < 480; u++) {
          const [a, b] = [u + x, v + y];
          const k = 4 * (v * 480 + u);
          data[k] = data[k + 1] = data[k + 2] = 150 + 4 * Math.sin(a / 23 + Math.sin(b / 31)) * Math.sin(b / 19 + 2 * Math.sin(a / 47)) + 2 * Math.sin(a / 9 + b / 13);
          data[k + 3] = 255;
        }
        return new ImageData(data, 480, 270);
      },
    };
  }, { pictures: PICTURES, W, H });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const within = (r, walls) => walls.some(([x0, y0, x1, y1]) => r.x0 >= x0 && r.y0 >= y0 && r.x1 <= x1 && r.y1 <= y1);

test('a sheet hangs on bare wall or not at all: four rooms and a dim one, open ground, sky and road, versions 0 to 31', async () => {
  for (const [name, [, , , , walls]] of [...Object.entries(PICTURES), ...MADE.map((name) => [name, []])]) {
    const cells = await session.page.evaluate((n) => window.paper.cellsOf(n), name);
    let hung = 0;
    let two = 0;
    for (let version = 0; version < 32; version++) {
      const first = barePlace(seedOf(version), 0, cells, W, H);
      const second = barePlace(seedOf(version), 1, cells, W, H, first ? [first] : []);
      hung += Boolean(first);
      two += Boolean(second);
      if (second) assert.ok(second.x0 >= first.x1 || second.x1 <= first.x0 || second.y0 >= first.y1 || second.y1 <= first.y0, `${name}, version ${version}: two sheets overlap`);
      for (const rect of [first, second].filter(Boolean)) {
        const where = `${name}, version ${version}: a sheet at ${rect.x0}, ${rect.y0} to ${rect.x1}, ${rect.y1}`;
        assert.ok(walls, where);
        assert.ok(within(rect, walls), `${where} is not wholly on bare wall`);
        const tall = (rect.y1 - rect.y0) / H;
        assert.ok(tall > 0.18 && tall < 0.36, `${where} is ${tall} of the height tall`);
      }
    }
    console.log(`# ${name}: ${hung} of 32 versions have a sheet, ${two} a second`);
    if (walls) assert.ok(hung >= 24, `${name}: only ${hung} versions have a sheet`);
  }
});

test('a sheet is lit as its wall is: 1.0 to 1.5 times as light as the wall round it, and never over 0.9', async () => {
  for (const [name, [, , , , walls]] of Object.entries(PICTURES)) {
    if (!walls) continue;
    const got = await session.page.evaluate(({ name, profile, seeds, W, H }) => {
      const { kept, images, now } = window.paper;
      const image = images[name];
      const light = (d, k) => (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
      return seeds.map((seed) => {
        const clip = now.clip(profile, { seeds: [seed] });
        let drawn;
        try { drawn = clip.frame(image, 1, {}, { seconds: 0 }).data; } finally { clip.dispose(); }
        return kept.at(-1).sheets.map((s) => {
          let [sum, n, ring, m, most] = [0, 0, 0, 0, 0];
          // The sheet leans by up to 0.15 of its height, half of that at each end of a side.
          const slack = 0.075 * (s.y1 - s.y0) + 1;
          for (let y = Math.max(s.y0 - 15, 0); y < Math.min(s.y1 + 15, H); y++) for (let x = Math.max(s.x0 - 15, 0); x < Math.min(s.x1 + 15, W); x++) {
            const k = 4 * (y * W + x);
            const out = Math.max(s.x0 - x, x + 1 - s.x1, s.y0 - y, y + 1 - s.y1);
            if (out > 6) { ring += light(image.data, k); m++; } else if (Math.max(s.x0 + 1 - x, x + 2 - s.x1, s.y0 + slack - y, y + 1 + slack - s.y1) <= 0) {
              sum += light(drawn, k);
              n++;
              most = Math.max(most, drawn[k], drawn[k + 1], drawn[k + 2]);
            }
          }
          return { ratio: sum / n / (ring / m), wall: ring / m, most: most / 255, days: s.days, box: { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 } };
        });
      });
    }, { name, profile: profileOf([use('projections', PAPER)]), seeds: Array.from({ length: 6 }, (_, v) => seedOf(v)), W, H });
    const all = got.flat();
    console.log(`# ${name}: ${all.map((s) => `${s.ratio.toFixed(2)}${s.days ? ' (days)' : ''}`).join(', ')} times the wall's ${all.map((s) => s.wall.toFixed(2)).join(', ')}; the lightest level ${Math.max(...all.map((s) => s.most)).toFixed(3)}`);
    assert.ok(got.every((sheets) => sheets.length >= 1), `${name}: a version has no sheet`);
    for (const s of all) {
      assert.ok(within(s.box, walls), `${name}: the effect hangs a sheet off the wall`);
      assert.ok(s.ratio >= 1 && s.ratio <= 1.5, `${name}: a sheet is ${s.ratio} times as light as its wall`);
      assert.ok(s.most <= 0.9 + 0.5 / 255, `${name}: a level of ${s.most}`);
    }
  }
});

/** Plays `seconds` of the room, half its size, at 12 frames a second through object-alteration, projections and blinks: for each frame a hash of all of it,
 *  one of the first sheet's own square, the sheets, and `shut` and `spell`. `panelsAt` gives the slider at a frame. */
function played(profile, { frames = 156, levels = [] } = {}) {
  return session.page.evaluate(async ({ profile, frames, levels }) => {
    const { kept, images, now } = window.paper;
    const state = (await import('./effects/object-alteration.js')).seen;
    const context = new OffscreenCanvas(480, 270).getContext('2d', { willReadFrequently: true });
    const whole = new OffscreenCanvas(960, 540);
    whole.getContext('2d').putImageData(images.room, 0, 0);
    context.drawImage(whole, 0, 0, 480, 270);
    const image = context.getImageData(0, 0, 480, 270);
    const clip = now.clip(profile, { allowFlicker: true, seeds: [3, 5, 7] });
    const out = [];
    try {
      for (let i = 0; i < frames; i++) {
        const { data } = clip.frame(image, levels[i] ?? 1, {}, { seconds: i / 12 });
        const hash = (x0, y0, x1, y1) => { let h = 7; for (let y = y0; y < y1; y++) for (let k = 4 * (y * 480 + x0); k < 4 * (y * 480 + x1); k++) h = (Math.imul(h, 31) + data[k]) | 0; return h; };
        const { sheets } = kept.at(-1); // a clip makes its effects at its first frame
        out.push({ all: hash(0, 0, 480, 270), each: sheets.map((s) => hash(Math.ceil(s.x0) + 2, Math.ceil(s.y0) + 10, Math.floor(s.x1) - 2, Math.floor(s.y1) - 10)), says: sheets.map((s) => s.says), shut: state.shut, spell: state.spell });
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, { profile, frames, levels });
}

const CHANGED = use('object-alteration', { amount: [[0, 0], [1, 1]], tilt: [[0, 12]], shift: [[0, 0.05]], smallest: [[0, 0.24]], largest: [[0, 0.3]], keep: [[0, 0]] });

test('what a sheet says holds still between two blinks and is new after each, the first too', async () => {
  const frames = await played(profileOf([CHANGED, use('projections', PAPER), { ...BLINKS, params: { ...BLINKS.params, first: [[0, 2.5]] } }]));
  // The open stretches: runs of frames with the lids fully open.
  const spans = [];
  frames.forEach((f, i) => { if (f.shut === 0) { if (i && frames[i - 1].shut === 0) spans.at(-1).push(i); else spans.push([i]); } });
  console.log(`# open from ${spans.map((s) => `${(s[0] / 12).toFixed(1)} to ${(s.at(-1) / 12).toFixed(1)} s (spell ${frames[s[0]].spell})`).join(', ')}; ${frames[0].each.length} sheets`);
  assert.ok(spans.length >= 3, `${spans.length} open stretches`);
  for (const span of spans) {
    assert.ok(frames[span[0]].each.length >= 1, 'a sheet is on show');
    assert.ok(span.every((i) => frames[i].all === frames[span[0]].all), `the open frames from ${span[0]} to ${span.at(-1)} are not the same`);
  }
  for (let k = 1; k < spans.length; k++) {
    const [was, is] = [frames[spans[k - 1].at(-1)], frames[spans[k][0]]];
    assert.equal(was.each.length, is.each.length);
    was.each.forEach((sum, i) => assert.notEqual(sum, is.each[i], `sheet ${i} is the same after blink ${k}`));
    // The light of the wall moves too at a blink, so the marks are asked for by themselves.
    was.says.forEach((says, i) => assert.notEqual(says, is.says[i], `sheet ${i} says the same after blink ${k}`));
  }
});

test('a sheet comes and goes at a shut frame, and at once where panels falls to 0; two draws are the same', async () => {
  const profile = profileOf([CHANGED, use('projections', { ...PAPER, panels: [[0, 0], [0.4, 0], [0.5, 1], [1, 2]] }), { ...BLINKS, params: { ...BLINKS.params, closed: [[0, 0], [0.2, 1]] } }]);
  // Without a sheet to 5 s, two from there on by the slider, one from 9 s on, none from 12.7 s on, the eyes open. Blinks start at 3.2, 7.2 and 11.2 s.
  const levels = Array.from({ length: 160 }, (_, i) => (i < 60 ? 0.3 : i < 108 ? 1 : i < 152 ? 0.5 : 0.3));
  const [a, b] = [await played(profile, { frames: 160, levels }), await played(profile, { frames: 160, levels })];
  assert.deepEqual(a, b, 'two draws differ');
  const count = a.map((f) => f.says.length);
  const steps = count.flatMap((n, i) => (i && n !== count[i - 1] ? [{ at: i, from: count[i - 1], to: n, shut: a[i].shut }] : []));
  console.log(`# ${steps.map((s) => `${s.from} to ${s.to} sheets at ${(s.at / 12).toFixed(2)} s, shut ${s.shut}`).join('; ')}`);
  assert.equal(count[0], 0);
  const came = steps[0];
  assert.ok(came.from === 0 && came.to >= 1 && came.at > 60 && came.shut >= 0.999, 'the sheets come at the first shut frame after the slider is raised');
  assert.ok(steps.some((s) => s.from === 2 && s.to === 1), 'one of two goes where panels falls to 1');
  assert.equal(count.at(-1), 0);
  const gone = steps.find((s) => s.to === 0);
  assert.ok(gone.at === 152 && gone.shut < 0.5, 'they are gone at once where panels is 0');
  for (const s of steps) if (s !== gone) assert.ok(s.shut >= 0.999, `the sheets change in number at ${s.at / 12} s with the eyes open`);
});

test('a sheet moves with its wall, keeps what it says, and once off the frame is hung again at the next shut frame', async () => {
  const got = await session.page.evaluate(async (profile) => {
    const { kept, now, wallAt } = window.paper;
    const { seen } = await import('./effects/object-alteration.js');
    const clip = now.clip(profile, { allowFlicker: true, seeds: [3, 5, 7] });
    const out = [];
    try {
      for (let i = 0; i < 24 * 5; i++) {
        const x = 8 * Math.min(Math.max(i - 24, 0), 60);
        clip.frame(wallAt(x, 40), 1, {}, { seconds: i / 24 });
        const [s] = kept.at(-1).sheets;
        out.push({ x, at: s && s.x0, right: s && s.x1, says: s?.says, shut: seen.shut });
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, profileOf([CHANGED, use('projections', { ...PAPER, panels: [[0, 0], [1, 1]] }), { ...BLINKS, params: { ...BLINKS.params, every: [[0, 5]] } }]));
  const start = got.findIndex((f, i) => i > 20 && f.at !== undefined);
  assert.equal(start, 21, 'a sheet hangs from the first frames');
  const off = got.findIndex((f, i) => i > 24 && f.right < 0);
  assert.ok(off > 24, 'the camera carries the sheet off the frame');
  const again = got.findIndex((f, i) => i > off && f.right > 0);
  const slip = Math.max(...got.slice(21, off).map((f) => Math.abs(f.at + f.x - got[21].at)));
  console.log(`# it slips ${slip.toFixed(2)} pixels at most over ${got[off].x} pixels; off the frame at ${(off / 24).toFixed(2)} s, hung again at ${(again / 24).toFixed(2)} s, shut ${got[again]?.shut}`);
  assert.ok(slip <= 4, `the sheet slips ${slip} pixels against the wall`);
  assert.ok(got.slice(21, off).every((f) => f.says === got[21].says), 'it says something else while the eyes are open');
  assert.ok(again > off && got[again].shut >= 0.999, 'it is hung again at a shut frame');
  assert.ok(got[again].at >= 0 && got[again].right <= 480, 'and wholly in the frame');
});

test('at a cut a page is let go in that frame, and hung on the new wall if there is one', async () => {
  const got = await session.page.evaluate((profile) => {
    const { kept, images, now } = window.paper;
    const clip = now.clip(profile, { allowFlicker: true, seeds: [3, 5] });
    const out = [];
    const names = [...Array(6).fill('room'), ...Array(6).fill('hillside'), ...Array(6).fill('waiting room')];
    try {
      names.forEach((name, i) => {
        const { data, moved } = clip.frame(images[name], 1, {}, { seconds: 0.5 + i / 24 });
        const { sheets } = kept.at(-1);
        out.push({ name, cut: moved.cut, sheets, same: data.every((v, k) => v === images[name].data[k]) });
      });
    } finally {
      clip.dispose();
    }
    return out;
  }, profileOf([use('projections', PAPER), { ...BLINKS, params: { ...BLINKS.params, first: [[0, 20]] } }]));
  assert.deepEqual(got.map((f) => f.cut), got.map((_, i) => i === 6 || i === 12), 'the follow sees the two cuts');
  got.forEach((f, i) => {
    if (f.name === 'hillside') assert.ok(!f.sheets.length && f.same, `frame ${i}: a page of the room hangs over the hillside`);
    else assert.ok(f.sheets.length >= 1 && f.sheets.every((s) => within(s, PICTURES[f.name][4])), `frame ${i}: no page on the wall of the ${f.name}`);
  });
});

test('on the way down a page thins out with its shadow and its marks, evenly', async () => {
  const got = await session.page.evaluate(({ profile, W }) => {
    const { kept, images, now } = window.paper;
    const image = images['waiting room'];
    const clip = now.clip(profile, { allowFlicker: true, seeds: [3, 5] });
    const out = [];
    try {
      for (let i = 0; i <= 28; i++) {
        const { data } = clip.frame(image, i < 4 ? 0.5 : 0.5 - (i - 4) / 48, {}, { seconds: 1 + i / 24 });
        const [s] = kept.at(-1).sheets;
        let sum = 0;
        if (s) for (let y = Math.floor(s.y0); y < s.y1 + 6; y++) for (let k = 4 * (y * W + Math.floor(s.x0)); k < 4 * (y * W + Math.ceil(s.x1) + 6); k++) sum += Math.abs(data[k] - image.data[k]);
        out.push(sum);
      }
    } finally {
      clip.dispose();
    }
    return out;
  }, { profile: profileOf([use('projections', { ...PAPER, panels: [[0, 0], [1, 1]] }), { ...BLINKS, params: { ...BLINKS.params, first: [[0, 20]] } }]), W });
  const share = got.map((v) => v / got[0]);
  console.log(`# of the page there is ${share.map((v) => v.toFixed(2)).join(' ')}`);
  assert.ok(got[0] > 1e5 && share.slice(0, 5).every((v) => v === 1), 'at a half it is whole');
  for (let i = 5; i < share.length; i++) assert.ok(share[i] < share[i - 1] && share[i - 1] - share[i] < 0.08, `frame ${i}: from ${share[i - 1]} to ${share[i]}`);
  assert.ok(Math.abs(share[16] - 0.5) < 0.05, `half way down ${share[16]} of it is there`);
  assert.ok(share.at(-1) < 0.02, `${share.at(-1)} is left at the end`);
});

test('a page turned by the camera is drawn turned, and hangs in the same place at every size of the drawing', async () => {
  const got = await session.page.evaluate(async ({ seeds, W, H }) => {
    const tools = await import('./effects/projections.js');
    const { createGpu } = await import('./lib/gpu.js');
    const { images } = window.paper;
    const gpu = createGpu(document.createElement('canvas'));
    const map = tools.sheetMapOf(gpu);
    const whole = new OffscreenCanvas(W, H);
    whole.getContext('2d').putImageData(images['waiting room'], 0, 0);
    const texture = gpu.acquire(W, H, 'rgba8');
    gpu.upload(texture, W, H, images['waiting room'].data);
    const [output, bytes] = [gpu.acquire(W, H, 'rgba32f'), gpu.acquire(W, H, 'rgba8')];
    const copy = gpu.program('test/copy', 'uniform sampler2D uImage;\nout vec4 outColour;\nvoid main() { outColour = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0); }');
    const made = tools.default.create(gpu, { seed: seeds[0] });
    const values = { panels: 1, drawing: 0, frames: 0, paper: 1, lean: 0, solid: 0.4, scroll: 0 };
    for (const [i, turn] of [0, 0.3].entries()) made.apply({ input: texture, output, values, info: { seconds: i / 24, repeat: false, shut: 0, spell: 0, moved: { x: 0, y: 0, turn, zoom: 1, cuts: 0 } }, width: W, height: H });
    gpu.pass({ program: copy, inputs: { uImage: output }, target: bytes });
    const drawn = gpu.readback(bytes);
    const [s] = made.sheets;
    // Where the paper's own pale yellow is: in the turned frame of the sheet, and out of it.
    let [inside, missed, outside] = [0, 0, 0];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = 4 * (y * W + x);
      const [dx, dy] = [x + 0.5 - (s.x0 + s.x1) / 2, y + 0.5 - (s.y0 + s.y1) / 2];
      const [u, v] = [Math.abs(Math.cos(s.turn) * dx + Math.sin(s.turn) * dy) - (s.x1 - s.x0) / 2, Math.abs(-Math.sin(s.turn) * dx + Math.cos(s.turn) * dy) - (s.y1 - s.y0) / 2];
      const lighter = drawn[k] - images['waiting room'].data[k] > 8;
      if (Math.max(u, v) < -2 && Math.max(u, v) > -7) { inside++; missed += !lighter; } else if (Math.max(u, v) > 2) outside += lighter;
    }
    const spots = [[1280, 720], [960, 540], [854, 480], [640, 360]].map(([w, h]) => {
      const context = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
      context.imageSmoothingQuality = 'high';
      context.drawImage(whole, 0, 0, w, h);
      const small = gpu.acquire(w, h, 'rgba8');
      gpu.upload(small, w, h, context.getImageData(0, 0, w, h).data);
      const cells = map(small, w, h);
      gpu.release(small);
      return seeds.map((seed) => { const r = tools.barePlace(seed, 0, cells, w, h); return r && [r.x0 / w, r.y0 / h, r.x1 / w, r.y1 / h].map((v) => Math.round(v * 200)).join(' '); });
    });
    return { turn: s.turn, inside, missed, outside, moved: spots.map((spot) => spot.filter((at, i) => at !== spots[1][i]).length) };
  }, { seeds: Array.from({ length: 32 }, (_, v) => seedOf(v)), W, H });
  console.log(`# turned by ${got.turn}: of ${got.inside} points just inside its edge ${got.missed} are bare, and ${got.outside} outside it are not; at 1280, 960, 854 and 640 wide ${got.moved.join(', ')} of 32 versions hang elsewhere than at 960`);
  assert.equal(got.turn, 0.3);
  assert.ok(got.inside > 500 && got.missed < 0.05 * got.inside && got.outside === 0, 'the page is not drawn where it is turned to');
  assert.ok(got.moved.every((n) => n <= 3), `${got.moved} versions hang elsewhere at another size`);
});

test('with paper 0 the effect draws what it drew before, to the byte', async () => {
  const params = { panels: [[0, 0], [1, 1]], solid: [[0, 0.5]], lean: [[0, 0.15]], scroll: [[0, 0.01]] };
  const got = await session.page.evaluate((profiles) => {
    const { kept, images, now, before } = window.paper;
    return ['waiting room', 'room'].map((name) => {
      const draw = (api, profile) => {
        const clip = api.clip(profile, { seeds: [11] });
        try { return [0, 7.3].map((seconds) => clip.frame(images[name], 1, {}, { seconds }).data); } finally { clip.dispose(); }
      };
      const a = draw(now, profiles.now);
      const rough = kept.at(-1).places.panels.slice(0, 1).map((p) => p?.rough ?? null);
      const b = draw(before, profiles.before);
      return { name, rough, same: a.every((d, i) => d.every((v, k) => v === b[i][k])), drawn: a[0].some((v, k) => v !== images[name].data[k]) };
    });
  }, { now: profileOf([use('projections', { ...params, paper: [[0, 0]] })]), before: profileOf([use('projections', params)]) });
  for (const { name, rough, same, drawn } of got) {
    console.log(`# ${name}: places ${rough.map((r) => r?.toFixed(2)).join(', ')} rough`);
    assert.ok(drawn, `${name}: nothing is drawn`);
    assert.ok(same, `${name}: other bytes than before`);
  }
});

test('no console errors or failed requests', () => {
  assert.deepEqual(session.problems, []);
});
