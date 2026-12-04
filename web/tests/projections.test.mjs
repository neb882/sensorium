// Projections (FX-41), a page prototype: its own checks, beside those every prototype gets (prototype.test.mjs: unchanged
// at 0, the same twice).
// - With every strength at 0 but `panels`, on a made-up wall over a floor, every pixel outside the panels' leaning
//   outlines is the input's, bit for bit, and the panels change what is inside them.
// - On that wall and floor, for five seeds, no place crosses the line between them and no two places overlap.
// - A page leans none at the middle of the frame across and in full from 0.3 of the width off it.
// - The panels go on the dim, even part of a picture: on a frame whose left third is bright and busy and whose rest is
//   a flat dim grey, the first panel and the drawing stand wholly in the dim part.
// - A panel's content turns no faster than every 6 seconds and fades over FADE_SECONDS.
// No flash test: flashing is warned of, not capped (the owner's word of 2026-12-04).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { contentAt, FADE_SECONDS, leanOf } from '../effects/projections.js';

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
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

test('no console errors or failed requests while the projections were drawn', () => {
  assert.deepEqual(session.problems, []);
});
