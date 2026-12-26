// Projections (FX-41), a page prototype: its own checks, beside those every prototype gets (prototype.test.mjs: unchanged
// at 0, the same twice).
// - With every strength at 0 but `panels`, on a made-up wall over a floor, every pixel outside the panels' leaning
//   outlines is the input's, bit for bit, and the panels change what is inside them.
// - On that wall and floor, for five seeds, no place crosses the line between them and no two places overlap.
// - A page leans none at the middle of the frame across and in full from 0.3 of the width off it.
// - The panels go on the dim, even part of a picture: on a frame whose left third is bright and busy and whose rest is
//   a flat dim grey, the first panel and the drawing stand wholly in the dim part.
// - A panel's content turns no faster than every 6 seconds and fades over FADE_SECONDS.
// - The camera (FX-45), on windows of the forest that move (web/tests/followtools.mjs): a page's drawn rectangle moves with
//   the scene, within 2 pixels over twelve frames moving by (12, 5); after a move that carries the page wholly off the
//   frame it is placed again inside it and comes in over FADE_IN seconds; with every strength at 0 the effect is off and
//   still feeds its follow each frame (`observe`).
// - Round 2 of FX-45: half a second after a page is placed again, a redraw (`repeat` true) gives the same pixels as the
//   frame, and the frame half a second later shows the page whole; a page that the scene has carried from near the middle
//   to a side leans by `leanOf` of where it is drawn: no pixel outside that outline changes.
// - DR-11: at the deliriant draft's values on the test video's frame 96 (no wall) the first panel and the drawing are placed
//   and no two places overlap (nothing is drawn there since FX-105); on a dark mottle (levels 20 to 30) a pale page's median light is 22 levels over the ground's.
// - FX-105: nothing is drawn where a place is rougher than MOST_ROUGH: on the forest, the moss and frame 96 no pixel changes, and of the page's
//   scenes the room and the dim room have a page in every version of the draft, and the hillside, the moss path and the street none. Until then
//   FX-71 held that a page on the forest and the moss was its marks alone. The pages that follow a camera are on a faint copy of the forest since.
// - FX-71: on broad boards, which are even and leave a page no room between two seams, a page changes no
//   pixel along a band just inside its outline, its marks' cores (a mask from `testing.cover`) are 12 levels or more from
//   a ring round them, and its ink is pale on dark boards and dark on light ones; the room is a wall; in
//   the whole draft over the forest the first page has the place projections alone gives it; the whole draft at 0
//   is the forest unchanged.
// - FX-109: the draft's values are read with `paper` 0, which is what these tests judge; paper.test.mjs holds `paper` 1.
// No flash test: flashing is warned of, not capped (the owner's word of 2026-12-04).
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// the outside darkened by 1 percent, the placement made to prefer light and busy cells, the overlap rule taken out,
// the seam limit raised, and the lean made the same everywhere each fail their test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, readPng, tempFolder, uv, ROOT } from './support.mjs';
import { ready, pictureArgs } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { contentAt, FADE_SECONDS, FADE_IN, MOST_ROUGH, leanOf } from '../effects/projections.js';
import { defaultSeed, versionSeed } from '../lib/seed.js';

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await installForest(session.page);
  // FX-105: nothing is drawn on ground as rough as the forest's, so the pages that follow are on a wall that moves: the forest at an eighth of its contrast, as a faint paper has it.
  await session.page.evaluate(() => {
    const { windowAt } = window.forestWindows;
    window.forestWindows.wallAt = (x, y) => { const image = windowAt(x, y); for (let i = 0; i < image.data.length; i++) if (i % 4 < 3) image.data[i] = 110 + 0.125 * (image.data[i] - 110); return image; };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** Makes, in the page, an api whose projections module keeps its instances, as `window.projectionsCheck`:
 *  { api, kept, tools, profile(values) }. Each test starts with a fresh one. */
function fresh(page) {
  return page.evaluate(async () => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const tools = await import('./effects/projections.js');
    const kept = [];
    const module = { ...tools.default, create(gpu, options) { const instance = tools.default.create(gpu, options); kept.push(instance); return instance; } };
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: [module], gpu: createGpu(document.createElement('canvas')) }).public;
    const profile = (values) => {
      const entry = api.effects.find((e) => e.name === 'projections');
      const params = {};
      for (const [name, value] of Object.entries(values)) {
        const p = entry.params.find((q) => q.name === name);
        params[name] = p.strength ? [[0, p.default], [1, value]] : [[0, value]];
      }
      return { format: 1, name: 'projections-check', class: 'test', about: 'Made by a test.', effects: [{ effect: 'projections', standing: 'guessed', source: 'For a test.', params }] };
    };
    window.projectionsCheck = { api, kept, tools, profile };
  });
}

test('with only panels on, every pixel outside the panels is the input\'s, and the panels change what is inside', async () => {
  const got = (await fresh(session.page), await session.page.evaluate(async () => {
    const { api, kept, tools, profile } = window.projectionsCheck;
    // A wall of grey 90 with a faint mottle over a floor of grey 45: the test video's moss has no surface to hold a page.
    const width = 640, height = 360;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        data[i] = data[i + 1] = data[i + 2] = y < 230 ? 90 + ((x * 7 + y * 13) % 5) : 45;
        data[i + 3] = 255;
      }
    }
    const image = new ImageData(data, width, height);
    const clip = api.clip(profile({ panels: 3, solid: 0.65, lean: 0.3, scroll: 0.05 }), { seeds: [7] });
    let drawn;
    try { drawn = clip.frame(image, 1, {}, { seconds: 7.5 }); } finally { clip.dispose(); }
    const quads = kept[0].places.panels.filter(Boolean).map((rect) => tools.leaningQuad(rect, tools.leanOf(rect, 0.3, width), width));
    // A pixel is inside a quad when its centre is on the inner side of all four edges, with a pixel to spare.
    const near = (quad, x, y) => quad.every((a, i) => {
      const b = quad[(i + 1) % 4];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      return (ex * (y - a[1]) - ey * (x - a[0])) / Math.hypot(ex, ey) >= -1.5;
    });
    let outside = 0, outsideChanged = 0, inside = 0, insideChanged = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        const changed = [0, 1, 2].some((c) => drawn.data[i + c] !== image.data[i + c]);
        if (quads.some((q) => near(q, x + 0.5, y + 0.5))) { inside += 1; if (changed) insideChanged += 1; }
        else { outside += 1; if (changed) outsideChanged += 1; }
      }
    }
    return { outside, outsideChanged, inside, insideChanged };
  }));
  assert.ok(got.outside > 1000, `only ${got.outside} pixels are outside the panels`);
  assert.equal(got.outsideChanged, 0, `${got.outsideChanged} pixels outside the panels changed`);
  assert.ok(got.insideChanged > 0.5 * got.inside, `only ${got.insideChanged} of ${got.inside} pixels inside the panels changed`);
});

test('the first panel and the drawing go on the dim, even part of a frame and not on its bright, busy third', async () => {
  const got = (await fresh(session.page), await session.page.evaluate(async () => {
    const { api, kept, tools, profile } = window.projectionsCheck;
    const width = 480, height = 180;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        // The left third: bright, with a fine checker of light and dark; the rest: a flat dim grey.
        const v = x < width / 3 ? ((x >> 1) + (y >> 1)) % 2 ? 250 : 120 : 40;
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
    }
    const image = new ImageData(data, width, height);
    const clip = api.clip(profile({ panels: 1, drawing: 1, solid: 0.65 }), { seeds: [7] });
    try { clip.frame(image, 1, {}, { seconds: 1 }); } finally { clip.dispose(); }
    const { panels, drawing } = kept[0].places;
    return { width, placed: Boolean(panels[0] && drawing), lefts: [panels[0], drawing].filter(Boolean).map((r) => r.x0) };
  }));
  assert.ok(got.placed, 'the first panel and the drawing were placed');
  for (const left of got.lefts) assert.ok(left >= got.width / 3 - 1, `a place whose left side is at ${left} of ${got.width}`);
});

test('pages lie on one surface each and never overlap: on a wall over a floor, no panel crosses the line between them', async () => {
  await fresh(session.page);
  const got = await session.page.evaluate(async () => {
    const { api, kept } = window.projectionsCheck;
    const width = 640, height = 360, seam = 230;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        // A wall of grey 90 with a faint mottle down to row `seam`, a floor of grey 45 below it.
        const v = y < seam ? 90 + ((x * 7 + y * 13) % 5) : 45;
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
    }
    const results = [];
    for (const seed of [1, 2, 3, 7, 11]) {
      const clip = api.clip({ format: 1, name: 'seam', class: 'test', about: 'x', effects: [{ effect: 'projections', standing: 'guessed', source: 'x', params: { panels: [[0, 0], [1, 3]], drawing: [[0, 0], [1, 1]] } }] }, { seeds: [seed] });
      try { clip.frame(new ImageData(new Uint8ClampedArray(data), width, height), 1, {}, { seconds: 1 }); } finally { clip.dispose(); }
      const { panels, drawing } = kept[kept.length - 1].places;
      results.push([...panels, drawing].filter(Boolean).map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 })));
    }
    return { seam, results };
  });
  for (const rects of got.results) {
    assert.ok(rects.length >= 1, 'something was placed');
    for (const r of rects) assert.ok(r.y1 <= got.seam + 1 || r.y0 >= got.seam - 1, `a place from row ${r.y0} to ${r.y1} crosses the line at ${got.seam}`);
    for (let i = 0; i < rects.length; i++) {
      for (let j = 0; j < i; j++) {
        const [a, b] = [rects[i], rects[j]];
        const crossed = Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0);
        assert.ok(!crossed, 'two places overlap');
      }
    }
  }
});

test('a page leans none at the middle of the frame across and in full at the sides', () => {
  const width = 1000;
  const at = (x0, x1) => leanOf({ x0, x1, y0: 0, y1: 500, lean: 1 }, 0.3, width);
  assert.equal(at(400, 600), 0);
  assert.equal(at(0, 300), 0.3);
  assert.equal(at(700, 1000), 0.3);
  assert.ok(at(500, 800) > 0 && at(500, 800) < 0.3);
});

test('no diagram on a page is a circle with lines across it, which read as a pentagram', () => {
  const code = fs.readFileSync(path.join(ROOT, 'web', 'effects', 'projections.js'), 'utf8');
  const start = code.indexOf('float diagram(');
  assert.ok(start > 0, 'the shader has its diagrams in one function');
  const body = code.slice(start, code.indexOf('\n}\n', start));
  assert.match(body, /writing\(/, 'the slice holds the table');
  assert.doesNotMatch(body, /ring\(|cos\(|sin\(/, 'nothing round is drawn in it');
});

test('a panel\'s content changes no faster than every 6 seconds and fades over FADE_SECONDS', () => {
  for (const item of [0, 1, 2]) {
    let last = contentAt(7, item, 0);
    let changedAt = null;
    for (let t = 0.05; t < 40; t += 0.05) {
      const now = contentAt(7, item, t);
      assert.ok(now.period >= 6 && now.period <= 12);
      if (now.epoch !== last.epoch) {
        assert.ok(last.fade > 0.99 && now.fade < 0.01, 'a turn ends faded whole into the next');
        if (changedAt !== null) assert.ok(t - changedAt >= 6 - 1e-9);
        changedAt = t;
      }
      last = now;
    }
  }
  assert.ok(FADE_SECONDS >= 1);
});


/** Draws windows of the forest's faint copy (`wallAt`) through a fresh api: frame i is the window at `path[i]`, at i / 24 seconds. Returns, a
 *  frame each, the first panel's drawn rectangle, the follow's answer, and the mean change of the pixels inside the
 *  rectangle (the part inside the frame). */
function moving(page, { path, values, intensity = 1, seed }) {
  return page.evaluate(async ({ path, values, intensity, seed }) => {
    const { api, kept, profile } = window.projectionsCheck;
    const { wallAt, W, H } = window.forestWindows;
    const clip = api.clip(profile(values), { seeds: [seed] });
    const out = [];
    try {
      path.forEach(([x, y], i) => {
        const image = wallAt(x, y);
        const drawn = clip.frame(image, intensity, {}, { seconds: i / 24 });
        const instance = kept.at(-1);
        const rect = instance.places?.panels[0] ?? null;
        let change = null;
        if (rect) {
          let sum = 0;
          let n = 0;
          for (let row = Math.max(0, Math.ceil(rect.y0)); row < Math.min(H, Math.floor(rect.y1)); row++) {
            for (let col = Math.max(0, Math.ceil(rect.x0)); col < Math.min(W, Math.floor(rect.x1)); col++) {
              const k = 4 * (row * W + col);
              sum += Math.abs(drawn.data[k] - image.data[k]) + Math.abs(drawn.data[k + 1] - image.data[k + 1]) + Math.abs(drawn.data[k + 2] - image.data[k + 2]);
              n += 3;
            }
          }
          change = n ? sum / n : null;
        }
        out.push({ rect: rect && { x0: rect.x0, y0: rect.y0, x1: rect.x1, y1: rect.y1 }, moved: instance.moved, change });
      });
    } finally {
      clip.dispose();
    }
    return out;
  }, { path, values, intensity, seed });
}

const PAGE = { panels: 1, solid: 0.65, lean: 0.15, scroll: 0 };

test('a page drawn on a window moving by (12, 5) a frame moves with the scene, within 2 pixels', async () => {
  await fresh(session.page);
  const got = await moving(session.page, { path: Array.from({ length: 12 }, (_, i) => [300 + 12 * i, 200 + 5 * i]), values: PAGE, seed: 7 });
  assert.ok(got.every((f) => f.rect), 'the first panel was placed and kept');
  const most = Math.max(...got.map((f, i) => Math.hypot(f.rect.x0 + 12 * i - got[0].rect.x0, f.rect.y0 + 5 * i - got[0].rect.y0)));
  console.log(`# the page moved at most ${most.toFixed(2)} pixels against the scene; first at (${got[0].rect.x0}, ${got[0].rect.y0})`);
  assert.ok(most <= 2, `the page moved ${most} pixels against the scene`);
});

test('a page carried wholly off the frame is placed again inside it and comes in over FADE_IN seconds', async () => {
  await fresh(session.page);
  // 24 frames that move the window 40 pixels right a frame, then 40 frames held still.
  const path = [...Array.from({ length: 25 }, (_, i) => [40 * i, 200]), ...Array.from({ length: 40 }, () => [960, 200])];
  const got = await moving(session.page, { path, values: PAGE, seed: 7 });
  const width = 960;
  const height = 540;
  const inside = (r) => r.x1 > 0 && r.x0 < width && r.y1 > 0 && r.y0 < height;
  // The frame it was placed again in: its rectangle jumps (it no longer moves with the scene).
  const jump = got.findIndex((f, i) => i > 0 && Math.abs(f.rect.x0 - got[i - 1].rect.x0) > 60);
  console.log(`# first at x ${got[0].rect.x0} to ${got[0].rect.x1}; placed again at frame ${jump}, at x ${got[jump]?.rect.x0} to ${got[jump]?.rect.x1}; the change inside it ${got.slice(jump, jump + 30).map((f) => f.change.toFixed(1)).join(' ')}`);
  assert.ok(jump > 0, 'the page was placed again');
  assert.ok(got[jump - 1].rect.x1 < 40, 'it was placed again only once it had gone (or was going) off the frame');
  for (let i = jump; i < got.length; i++) assert.ok(inside(got[i].rect), `frame ${i}: the page is placed outside the frame`);
  // It comes in over FADE_IN seconds from the frame it was placed in: hardly any change there, more half way, all of it
  // from FADE_IN on (the window held still, so what is under it is the same).
  const at = (seconds) => got[jump + Math.round(seconds * 24)].change;
  const full = got.at(-1).change;
  assert.ok(full > 5, `the page, once in, changes the pixels under it by ${full} levels`);
  assert.ok(got[jump].change < 0.1 * full, `the first frame drawn changes ${got[jump].change}, against ${full} once in`);
  assert.ok(at(FADE_IN / 2) > 0.2 * full && at(FADE_IN / 2) < 0.8 * full, `half way in it changes ${at(FADE_IN / 2)}, against ${full}`);
  assert.ok(Math.abs(at(FADE_IN + 0.25) - full) < 0.1 * full, `after FADE_IN it changes ${at(FADE_IN + 0.25)}, against ${full}`);
});

test('with every strength at 0 the effect is off and still follows the scene through observe', async () => {
  await fresh(session.page);
  const got = await moving(session.page, { path: Array.from({ length: 12 }, (_, i) => [300 + 12 * i, 200 + 5 * i]), values: PAGE, intensity: 0, seed: 7 });
  const end = got.at(-1).moved;
  assert.ok(Math.abs(end.x + 132) <= 2 && Math.abs(end.y + 55) <= 2, `the follow's total is (${end.x}, ${end.y})`);
});

test('a redraw half a second after a page is placed again gives the same pixels, and does not start its second again', async () => {
  await fresh(session.page);
  const got = await session.page.evaluate(async ({ values }) => {
    const { api, kept, profile } = window.projectionsCheck;
    const { wallAt, W, H } = window.forestWindows;
    const clip = api.clip(profile(values), { seeds: [7] });
    const path = [...Array.from({ length: 25 }, (_, i) => [40 * i, 200]), ...Array.from({ length: 40 }, () => [960, 200])];
    const change = (drawn, image, r) => {
      let sum = 0, n = 0;
      for (let row = Math.max(0, Math.ceil(r.y0)); row < Math.min(H, Math.floor(r.y1)); row++) {
        for (let col = Math.max(0, Math.ceil(r.x0)); col < Math.min(W, Math.floor(r.x1)); col++) {
          const k = 4 * (row * W + col);
          for (let c = 0; c < 3; c++) sum += Math.abs(drawn.data[k + c] - image.data[k + c]);
          n += 3;
        }
      }
      return sum / n;
    };
    let jump = -1, prev = null, same = null, half = null, whole = null, last = null;
    try {
      path.forEach(([x, y], i) => {
        const image = wallAt(x, y);
        const seconds = i / 24;
        const drawn = clip.frame(image, 1, {}, { seconds });
        const rect = kept.at(-1).places.panels[0];
        if (jump < 0 && prev && Math.abs(rect.x0 - prev.x0) > 60) jump = i;
        prev = rect;
        if (jump >= 0 && i === jump + 12) {
          const again = clip.frame(image, 1, {}, { seconds, repeat: true });
          same = drawn.data.every((v, k) => v === again.data[k]);
          half = change(drawn, image, rect);
        }
        if (jump >= 0 && i === jump + 24) whole = change(drawn, image, rect);
        if (i === path.length - 1) last = change(drawn, image, rect);
      });
    } finally {
      clip.dispose();
    }
    return { jump, same, half, whole, last };
  }, { values: PAGE });
  console.log(`# placed again at frame ${got.jump}; the change under it half a second on ${got.half?.toFixed(1)}, a second on ${got.whole?.toFixed(1)}, at the end ${got.last?.toFixed(1)}`);
  assert.ok(got.jump > 0 && got.jump + 24 < 65, 'the page was placed again early enough');
  assert.equal(got.same, true, 'the redraw gives the same pixels as the frame');
  assert.ok(got.half < 0.8 * got.last, 'half a second on, the page is still coming in');
  assert.ok(Math.abs(got.whole - got.last) < 0.05 * got.last, `a second on, the page is whole: ${got.whole} against ${got.last}`);
});

test('a followed page leans as the wall does where it is drawn, not where it was placed', async () => {
  await fresh(session.page);
  const got = await session.page.evaluate(async ({ values }) => {
    const { api, kept, tools, profile } = window.projectionsCheck;
    const { wallAt, W, H } = window.forestWindows;
    const clip = api.clip(profile(values), { seeds: [7] });
    let first = null, image = null, drawn = null, rect = null;
    try {
      // The window moves right 20 pixels a frame for 10 frames: the page goes from near the middle toward the left side.
      for (let i = 0; i <= 10; i++) {
        image = wallAt(20 * i, 200);
        drawn = clip.frame(image, 1, {}, { seconds: i / 24 });
        rect = kept.at(-1).places.panels[0];
        first ??= rect;
      }
    } finally {
      clip.dispose();
    }
    const quad = tools.leaningQuad(rect, tools.leanOf(rect, values.lean, W), W);
    const near = (q, x, y) => q.every((a, i) => {
      const b = q[(i + 1) % 4];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      return (ex * (y - a[1]) - ey * (x - a[0])) / Math.hypot(ex, ey) >= -1.5;
    });
    let outside = 0, inside = 0, insideChanged = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = 4 * (y * W + x);
        const changed = [0, 1, 2].some((c) => drawn.data[k + c] !== image.data[k + c]);
        if (near(quad, x + 0.5, y + 0.5)) { inside++; if (changed) insideChanged++; } else if (changed) outside++;
      }
    }
    return { leanFirst: tools.leanOf(first, values.lean, W), leanNow: tools.leanOf(rect, values.lean, W), outside, inside, insideChanged };
  }, { values: { ...PAGE, lean: 0.3 } });
  console.log(`# lean where it was placed ${got.leanFirst.toFixed(3)}, where it is drawn ${got.leanNow.toFixed(3)}; ${got.outside} pixels changed outside the drawn outline`);
  assert.ok(Math.abs(got.leanNow - got.leanFirst) > 0.02, 'the two leans differ, so the test can tell them apart');
  assert.equal(got.outside, 0, `${got.outside} pixels changed outside the outline leaning as the wall does where the page is drawn`);
  assert.ok(got.insideChanged > 0.5 * got.inside);
});

// DR-11: a page with no wall, and a page on busy or dark ground.

/** Draws `image` (the test video's frame `frame` when `image` is null) once through projections alone at `values`, seed
 *  `seed`, at 2 seconds. Returns the places and, for the first panel, the input's and the output's luminance (sRGB levels)
 *  and the mean change of the channels, over the pixels inside its leaning outline by 3 pixels. */
function drawnOnce(page, { values, frame = null, mottle = null, seed = 7 }) {
  return page.evaluate(async ({ values, frame, mottle, seed }) => {
    const { api, kept, tools, profile } = window.projectionsCheck;
    let image;
    if (frame !== null) image = await window.sensorium.testFrame(frame);
    else {
      // A mottle of levels mottle[0] to mottle[1] with no hard edge: smooth value noise from a fixed hash, summed over
      // three scales.
      const width = 640, height = 360;
      const data = new Uint8ClampedArray(width * height * 4);
      const h = (x, y, k) => { let v = Math.imul(x * 374761393 + y * 668265263 + k * 2246822519, 1) >>> 0; v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0; return ((v ^ (v >>> 16)) >>> 0) / 2 ** 32; };
      const noise = (x, y, k) => {
        const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const a = h(xi, yi, k), b = h(xi + 1, yi, k), c = h(xi, yi + 1, k), d = h(xi + 1, yi + 1, k);
        return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
      };
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const n = 0.5 * noise(x / 60, y / 60, 1) + 0.3 * noise(x / 25, y / 25, 2) + 0.2 * noise(x / 11, y / 11, 3);
          const i = 4 * (y * width + x);
          data[i] = data[i + 1] = data[i + 2] = Math.round(mottle[0] + (mottle[1] - mottle[0]) * n);
          data[i + 3] = 255;
        }
      }
      image = new ImageData(data, width, height);
    }
    const { width, height } = image;
    const clip = api.clip(profile(values), { seeds: [seed] });
    let drawn;
    try { drawn = clip.frame(image, 1, {}, { seconds: 2 }); } finally { clip.dispose(); }
    const places = kept.at(-1).places;
    const all = [...places.panels, places.drawing].filter(Boolean).map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1 }));
    const rect = places.panels[0];
    if (!rect) return { placed: false, drawing: Boolean(places.drawing), all };
    const quad = tools.leaningQuad(rect, tools.leanOf(rect, values.lean ?? 0.15, width), width);
    const within = (x, y) => quad.every((a, i) => {
      const b = quad[(i + 1) % 4];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      return (ex * (y - a[1]) - ey * (x - a[0])) / Math.hypot(ex, ey) >= 3;
    });
    const lumIn = [], lumOut = [];
    let change = 0, n = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!within(x + 0.5, y + 0.5)) continue;
        const i = 4 * (y * width + x);
        const l = (d) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        lumIn.push(l(image.data));
        lumOut.push(l(drawn.data));
        for (let c = 0; c < 3; c++) change += Math.abs(drawn.data[i + c] - image.data[i + c]);
        n += 3;
      }
    }
    return { placed: true, drawing: Boolean(places.drawing), all, lumIn, lumOut, change: change / Math.max(n, 1) };
  }, { values, frame, mottle, seed });
}

const quantile = (values, q) => Float64Array.from(values).sort()[Math.min(values.length - 1, Math.floor(q * values.length))];

/** The draft's projections at intensity 1 as they were at DR-11. */
const DRAFT = { panels: 1.5, drawing: 0.9, frames: 0.8, solid: 0.35, lean: 0.15, scroll: 0.01 };

test('with no wall (the test video\'s frame 96), the first panel and the drawing have places that do not overlap, and nothing is drawn on them', async () => {
  await fresh(session.page);
  const got = await drawnOnce(session.page, { values: { ...DRAFT, frames: 0 }, frame: 96 });
  console.log(`# frame 96: first panel ${got.placed ? 'placed' : 'not placed'}, drawing ${got.drawing ? 'placed' : 'not placed'}, ${got.all.length} places`);
  assert.ok(got.placed, 'the first panel was not placed');
  assert.ok(got.drawing, 'the drawing was not placed');
  assert.equal(got.change, 0, 'something is drawn on the first panel\'s place (FX-105)');
  for (let i = 0; i < got.all.length; i++) {
    for (let j = 0; j < i; j++) {
      const [a, b] = [got.all[i], got.all[j]];
      assert.ok(!(Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0)), 'two places overlap');
    }
  }
});

test('a page can be read on dark ground: on a mottle of levels 20 to 30 its median light is 22 levels over the ground\'s', async () => {
  await fresh(session.page);
  // Seed 1: its first panel at 2 seconds is a pale page with dark marks. (Seed 7's is one of the dark pages with pale
  // marks, a fourth of them by design, whose median is under the ground's on any floor.)
  const got = await drawnOnce(session.page, { values: { panels: 1, solid: 0.65, lean: 0.15, scroll: 0.01 }, mottle: [20, 30], seed: 1 });
  assert.ok(got.placed, 'the first panel was not placed');
  const lift = quantile(got.lumOut, 0.5) - quantile(got.lumIn, 0.5);
  console.log(`# a mottle of 20 to 30: the first panel's median light is ${lift.toFixed(1)} levels over the ground's`);
  assert.ok(lift >= 22, `the median light inside the panel is only ${lift.toFixed(1)} levels over the ground's`);
});

// FX-71: a page with no wall is its marks alone, laid in the ground.

/** The pictures of FX-71's checks, as { name: { base64, width, height } }: the forest (docs/images/forest.png), the moss
 *  (docs/images/source.png), and the `room` scene of tools/scenes.py, written by it into a temporary folder. */
function fx71Pictures() {
  const folder = tempFolder('fx71');
  try {
    uv(['python', '-c', `import sys; sys.path.insert(0, 'tools'); import scenes; from PIL import Image; Image.fromarray(scenes.room()).save(sys.argv[1])`, path.join(folder, 'room.png')]);
    return {
      forest: pictureArgs(readPng(path.join(ROOT, 'docs', 'images', 'forest.png'))),
      moss: pictureArgs(readPng(path.join(ROOT, 'docs', 'images', 'source.png'))),
      room: pictureArgs(readPng(path.join(folder, 'room.png'))),
    };
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

/** The deliriant draft's projections at intensity 1, read from web/profiles/deliriants-draft.json, and its seed there
 *  (`defaultSeed` of its place in the list). */
function draftValues() {
  const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'profiles', 'deliriants-draft.json'), 'utf8'));
  const position = draft.effects.findIndex((e) => e.effect === 'projections');
  const values = {};
  for (const [name, param] of Object.entries(draft.effects[position].params)) {
    const curve = Array.isArray(param) ? param : param.curve;
    values[name] = curve.at(-1)[1];
  }
  // FX-109: the draft's pages are paper now (paper.test.mjs). What is held here is the page the effect draws without it.
  values.paper = 0;
  return { values, seed: defaultSeed(position, 'projections') };
}

/** Draws `picture` (dimmed to `dim` of its linear light) through projections alone at `values` and `seed`, at 2 seconds,
 *  twice with the marks' cover switch (`testing.cover`, the first panel alone) for the mask, and once as it is (and a
 *  second time, to see that two draws are the same). Returns the first panel's place and, over the mask's pixels, the
 *  mean change from the input and the mean luminance before and after; along a band 0.02 of the height wide just inside
 *  the first panel's leaning outline, leaving the mask out, the mean change. Changes and light are in sRGB levels. */
function fx71Draw(page, { picture, values, seed, dim = 1 }) {
  return page.evaluate(async ({ picture, values, seed, dim }) => {
    const { api, kept, tools, profile } = window.projectionsCheck;
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    if (dim !== 1) {
      const toLinear = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      const toLevel = (l) => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055));
      for (let i = 0; i < bytes.length; i++) if (i % 4 !== 3) bytes[i] = toLevel(toLinear(bytes[i]) * dim);
    }
    const image = new ImageData(bytes, picture.width, picture.height);
    const { width, height } = image;
    const draw = (v) => {
      const clip = api.clip(profile(v), { seeds: [seed] });
      try { return clip.frame(image, 1, {}, { seconds: 2 }); } finally { clip.dispose(); }
    };
    let cover;
    tools.testing.cover = true;
    try { cover = draw({ ...values, panels: 1, drawing: 0, frames: 0 }); } finally { tools.testing.cover = false; }
    const drawn = draw(values);
    const again = draw(values);
    const place = kept.at(-1).places.panels[0];
    const quad = tools.leaningQuad(place, tools.leanOf(place, values.lean, width), width);
    const inside = (x, y) => Math.min(...quad.map((a, i) => {
      const b = quad[(i + 1) % 4];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      return (ex * (y - a[1]) - ey * (x - a[0])) / Math.hypot(ex, ey);
    }));
    const lum = (d, k) => 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];
    const change = (k) => (Math.abs(drawn.data[k] - image.data[k]) + Math.abs(drawn.data[k + 1] - image.data[k + 1]) + Math.abs(drawn.data[k + 2] - image.data[k + 2])) / 3;
    let band = 0, nBand = 0, marks = 0, nMarks = 0, before = 0, after = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const k = 4 * (y * width + x);
        if (cover.data[k] >= 2) {
          marks += change(k); before += lum(image.data, k); after += lum(drawn.data, k); nMarks++;
          continue;
        }
        const d = inside(x + 0.5, y + 0.5);
        if (d >= 0 && d < 0.02 * height) { band += change(k); nBand++; }
      }
    }
    // Check 2 (round 2): the output's mean light over the marks' cores (cover 0.5 or more) against its mean over a ring of
    // the pixels 2 to 4 pixels from the full mask, outside it and inside the drawn quad.
    let cores = 0, nCores = 0, ring = 0, nRing = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const k = 4 * (y * width + x);
        if (cover.data[k] >= 128) { cores += lum(drawn.data, k); nCores++; continue; }
        if (cover.data[k] >= 2 || inside(x + 0.5, y + 0.5) < 0) continue;
        let nearest = Infinity;
        for (let dy = -4; dy <= 4; dy++) {
          for (let dx = -4; dx <= 4; dx++) {
            const ax = x + dx, ay = y + dy;
            if (ax < 0 || ay < 0 || ax >= width || ay >= height || cover.data[4 * (ay * width + ax)] < 2) continue;
            nearest = Math.min(nearest, Math.hypot(dx, dy));
          }
        }
        if (nearest >= 2 && nearest <= 4) { ring += lum(drawn.data, k); nRing++; }
      }
    }
    return {
      contrast: Math.abs(cores / Math.max(nCores, 1) - ring / Math.max(nRing, 1)), nCores, nRing,
      place: { x0: place.x0, y0: place.y0, x1: place.x1, y1: place.y1, wall: place.wall, cost: place.cost, rough: place.rough, ground: place.ground },
      band: band / Math.max(nBand, 1), nBand, marks: marks / Math.max(nMarks, 1), nMarks,
      before: before / Math.max(nMarks, 1), after: after / Math.max(nMarks, 1),
      same: drawn.data.every((v, k) => v === again.data[k]), untouched: drawn.data.every((v, k) => v === image.data[k]),
    };
  }, { picture, values, seed, dim });
}

let fx71 = null;
const fx71Setup = () => (fx71 ??= { pictures: fx71Pictures(), ...draftValues() });
const fx71Label = (got) => `place (${got.place.x0}, ${got.place.y0}) to (${got.place.x1}, ${got.place.y1}), cost ${got.place.cost.toFixed(3)}, mean light ${got.place.ground.toFixed(4)}, wall ${got.place.wall}`;


for (const name of ['forest', 'moss']) {
  test(`on open ground (${name}) the draft draws no page and no marks (FX-105)`, async () => {
    const { pictures, values, seed } = fx71Setup();
    for (const s of [seed, 7]) for (const dim of [1, 0.5]) {
      await fresh(session.page);
      const got = await fx71Draw(session.page, { picture: pictures[name], values, seed: s, dim });
      console.log(`# ${name} at ${dim} of its light, seed ${s}: ${fx71Label(got)}, rough ${got.place.rough.toFixed(3)}`);
      assert.ok(got.place.rough > MOST_ROUGH, `${name}, seed ${s}: the first page's place is ${got.place.rough} rough`);
      assert.equal(got.untouched, true, `${name}, seed ${s}: something is drawn`);
    }
  });
}

/** Broad upright boards of two levels, 640 by 360: each cell is even, and no page has room between two seams. */
function boards(low, high) {
  const [width, height] = [640, 360];
  const bytes = Buffer.alloc(4 * width * height, 255);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) bytes.fill(Math.floor(x / 50) % 2 ? high : low, 4 * (y * width + x), 4 * (y * width + x) + 3);
  return { base64: bytes.toString('base64'), width, height };
}

test('on even ground crossed by seams a page is its marks alone: no outline, pale on dark ground and dark on lit ground', async () => {
  const { values, seed } = fx71Setup();
  for (const [name, picture, sign] of [['dark boards', boards(20, 38), 1], ['light boards', boards(150, 215), -1]]) {
    for (const s of [seed, 7]) {
      await fresh(session.page);
      const got = await fx71Draw(session.page, { picture, values, seed: s });
      const lift = got.after - got.before;
      console.log(`# ${name}, seed ${s}: ${fx71Label(got)}, rough ${got.place.rough.toFixed(3)}; the band inside the outline ${got.band.toFixed(3)} levels (${got.nBand} pixels); the marks' cores ${got.contrast.toFixed(1)} levels from the ring round them (${got.nCores} and ${got.nRing} pixels), ${lift.toFixed(1)} from the ground under them`);
      assert.ok(got.nBand > 1000 && got.nCores > 200 && got.nRing > 500, `${name}, seed ${s}: the band, the cores or the ring is too small to count`);
      assert.equal(got.place.wall, false, `${name}, seed ${s}: the place is taken to be a wall`);
      assert.ok(got.band < 1, `${name}, seed ${s}: the band just inside the outline changes by ${got.band.toFixed(3)} levels`);
      assert.ok(got.contrast >= 12, `${name}, seed ${s}: the marks' cores are ${got.contrast.toFixed(1)} levels from the ground round them`);
      assert.ok(sign * lift >= 3, `${name}, seed ${s}: the marks are ${lift.toFixed(1)} levels from the ground`);
      assert.equal(got.same, true, `${name}, seed ${s}: two draws differ`);
    }
  }
});

/** The pictures of FX-105's check: the page's own room, the dim room of tools/scenes.py at 0.12 of its light, the hillside, the moss path and the dream's street. */
const WALLS = [['room', './scenes/room.jpg', true], ['the dim room', null, true], ['hillside', './scenes/hillside.jpg', false], ['moss path', './photo.png', false], ['street', './scenes/dream/street.jpg', false]];

test('in the draft at 1 writing stands on a wall or is not there: over versions 0 to 7 a page in the room and the dim room, and none on the hillside, the moss path and the street (FX-105)', async () => {
  const { pictures, values } = fx71Setup();
  const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'profiles', 'deliriants-draft.json'), 'utf8'));
  const place = draft.effects.findIndex((e) => e.effect === 'projections');
  const seeds = Array.from({ length: 8 }, (_, version) => versionSeed(version, place, 'projections'));
  for (const [name, url, wall] of WALLS) {
    await fresh(session.page);
    const got = await session.page.evaluate(async ({ url, room, values, seeds }) => {
      const { api, kept, tools, profile } = window.projectionsCheck;
      const context = new OffscreenCanvas(960, 540).getContext('2d', { willReadFrequently: true });
      if (url) {
        const image = await createImageBitmap(await (await fetch(url)).blob());
        const scale = Math.max(960 / image.width, 540 / image.height);
        context.drawImage(image, (960 - image.width * scale) / 2, (540 - image.height * scale) / 2, image.width * scale, image.height * scale);
      } else {
        const bytes = Uint8ClampedArray.from(atob(room.base64), (c) => c.charCodeAt(0));
        const [linear, level] = [(v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }, (l) => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055))];
        for (let i = 0; i < bytes.length; i++) if (i % 4 !== 3) bytes[i] = level(0.12 * linear(bytes[i]));
        const small = new OffscreenCanvas(room.width, room.height);
        small.getContext('2d').putImageData(new ImageData(bytes, room.width, room.height), 0, 0);
        context.drawImage(small, 0, 0, 960, 540);
      }
      const image = context.getImageData(0, 0, 960, 540);
      return seeds.map((seed) => {
        const clip = api.clip(profile(values), { seeds: [seed] });
        let changed = 0;
        try { const { data } = clip.frame(image, 1, {}, { seconds: 2 }); for (let k = 0; k < data.length; k++) changed += data[k] !== image.data[k] ? 1 : 0; } finally { clip.dispose(); }
        return { changed, rough: kept.at(-1).places.panels.slice(0, 2).map((p) => (p ? p.rough : null)), most: tools.MOST_ROUGH };
      });
    }, { url, room: pictures.room, values, seeds });
    console.log(`# ${name}: ${got.map(({ rough, most }, version) => `${version}: ${rough.map((r) => (r === null ? 'no place' : `${r.toFixed(2)}${r > most ? '' : ' drawn'}`)).join(', ')}`).join('; ')}`);
    got.forEach(({ changed, rough }, version) => {
      if (wall) assert.ok(changed > 1000 && rough[0] <= 0.3, `${name}, version ${version}: ${changed} values changed`);
      else assert.equal(changed, 0, `${name}, version ${version}: ${changed} values changed`);
    });
  }
});

test('a page on a wall (the room) is placed on a wall and drawn as before, the same twice', async () => {
  const { pictures, values, seed } = fx71Setup();
  for (const s of [seed, 7]) {
    await fresh(session.page);
    const got = await fx71Draw(session.page, { picture: pictures.room, values, seed: s });
    console.log(`# the room, seed ${s}: ${fx71Label(got)}; the band inside the outline ${got.band.toFixed(2)} levels`);
    assert.equal(got.place.wall, true, `the room, seed ${s}: the place is taken to have no wall`);
    assert.ok(got.band > 1, `the room, seed ${s}: the page on the wall has no paper (the band changes by ${got.band.toFixed(3)})`);
    assert.equal(got.same, true);
  }
});

test('in the whole deliriant draft over the forest, the first page has the place projections alone gives it, too rough to be drawn on', async () => {
  const { pictures, values, seed } = fx71Setup();
  await fresh(session.page);
  const alone = (await fx71Draw(session.page, { picture: pictures.forest, values, seed })).place;
  const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'profiles', 'deliriants-draft.json'), 'utf8'));
  draft.effects.find((e) => e.effect === 'projections').params.paper = [[0, 0]]; // as `values`
  const whole = await session.page.evaluate(async ({ picture, draft }) => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const modules = (await import('./effects/index.js')).default;
    const kept = [];
    const wrapped = modules.map((m) => (m.name !== 'projections' ? m : { ...m, create(gpu, o) { const i = m.create(gpu, o); kept.push(i); return i; } }));
    const effects = await (await fetch('effects.json')).json();
    const api = createApi({ effects, modules: wrapped, gpu: createGpu(document.createElement('canvas')) }).public;
    const image = new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height);
    const clip = api.clip(draft, { allowFlicker: true });
    try { clip.frame(image, 1, {}, { seconds: 2 }); } finally { clip.dispose(); }
    // The closed eyes' session has an instance of its own that draws nothing here: the one that drew has places.
    const r = kept.filter((k) => k.places).at(-1).places.panels[0];
    return { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1, wall: r.wall, cost: r.cost, seam: r.seam, rough: r.rough };
  }, { picture: pictures.forest, draft });
  console.log(`# the whole draft over the forest: place (${whole.x0}, ${whole.y0}) to (${whole.x1}, ${whole.y1}), cost ${whole.cost.toFixed(3)}, seam ${whole.seam.toFixed(3)}, wall ${whole.wall}; alone (${alone.x0}, ${alone.y0}) to (${alone.x1}, ${alone.y1})`);
  assert.deepEqual([whole.x0, whole.y0, whole.x1, whole.y1], [alone.x0, alone.y0, alone.x1, alone.y1], 'the whole draft places the first page elsewhere');
  assert.ok(whole.wall === false && whole.rough > MOST_ROUGH, `the whole draft's first page is on a wall (cost ${whole.cost.toFixed(3)}, rough ${whole.rough.toFixed(3)})`);
});

test('the deliriant draft at intensity 0 is the forest unchanged', async () => {
  const { pictures } = fx71Setup();
  const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'profiles', 'deliriants-draft.json'), 'utf8'));
  const same = await session.page.evaluate(async ({ picture, draft }) => {
    const image = new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height);
    const drawn = await window.sensorium.render(image, draft, 0, {}, { allowFlicker: true, seconds: 2 });
    return drawn.data.every((v, k) => v === image.data[k]);
  }, { picture: pictures.forest, draft });
  assert.equal(same, true, 'the draft at 0 changed the forest');
});

test('no console errors or failed requests while the projections were drawn', () => {
  assert.deepEqual(session.problems, []);
});
