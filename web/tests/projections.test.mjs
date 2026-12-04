// Projections (FX-41), a page prototype: its own checks, beside those every prototype gets (prototype.test.mjs: unchanged
// at 0, the same twice, under the flash limit on the test video at its defaults).
// - With every strength at 0 but `panels`, every pixel outside the panels' leaning outlines is the input's, bit for bit,
//   and the panels change what is inside them.
// - The panels go on the dim, even part of a picture: on a frame whose left third is bright and busy and whose rest is
//   a flat dim grey, the first panel and the drawing stand wholly in the dim part.
// - The top of every range (all three things, `solid` 0.65, `lean` 0.3, `scroll` 0.05, which the module holds) over the
//   240 frames of the test video: the page's flash counter finds no block at 3 flashes a second.
// - The scroll is held so that rows go past a point at most HELD_SWINGS / ROW_SWINGS times a second.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { heldScroll, HELD_SWINGS, ROW_SWINGS, contentAt, FADE_SECONDS } from '../effects/projections.js';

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
 *  { api, kept, tools, profile(values), FlashCounter }. Each test starts with a fresh one. */
function fresh(page) {
  return page.evaluate(async () => {
    const { createApi } = await import('./lib/api.js');
    const { createGpu } = await import('./lib/gpu.js');
    const { FlashCounter } = await import('./lib/flash.js');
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
    window.projectionsCheck = { api, kept, tools, profile, FlashCounter };
  });
}

test('with only panels on, every pixel outside the panels is the input\'s, and the panels change what is inside', async () => {
  const got = (await fresh(session.page), await session.page.evaluate(async () => {
    const { api, kept, tools, profile, FlashCounter } = window.projectionsCheck;
    const image = await api.testFrame(60);
    const clip = api.clip(profile({ panels: 3, solid: 0.65, lean: 0.3, scroll: 0.05 }), { seeds: [7] });
    let drawn;
    try { drawn = clip.frame(image, 1, {}, { seconds: 7.5 }); } finally { clip.dispose(); }
    const { width, height } = image;
    const quads = kept[0].places.panels.map((rect) => tools.leaningQuad(rect, 0.3 * rect.lean, width));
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
    const { api, kept, tools, profile, FlashCounter } = window.projectionsCheck;
    const width = 320, height = 180;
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
    return { width, centres: [panels[0], drawing].map((r) => (r.x0 + r.x1) / 2), lefts: [panels[0], drawing].map((r) => r.x0) };
  }));
  for (const left of got.lefts) assert.ok(left >= got.width / 3 - 1, `a place whose left side is at ${left} of ${got.width}`);
});

test('the top of every range on the test video: no block of the page\'s flash count reaches 3 flashes a second', async () => {
  const worst = (await fresh(session.page), await session.page.evaluate(async () => {
    const { api, kept, tools, profile, FlashCounter } = window.projectionsCheck;
    const clip = api.clip(profile({ panels: 3, drawing: 1, frames: 1, solid: 0.65, lean: 0.3, scroll: 0.05 }), { blocks: true, seeds: [7] });
    const counter = new FlashCounter();
    let latest;
    try {
      for (let i = 0; i < 240; i++) {
        const frame = await api.testFrame(i);
        latest = counter.push(clip.frame(frame, 1, {}, { seconds: i / 24 }).blocks, i / 24).worst;
      }
    } finally { clip.dispose(); }
    return latest.output.worstBlock;
  }));
  console.log(`# projections at the top of every range on the test video: worst block ${worst} flashes a second`);
  assert.ok(worst < 3, `the worst block flashes ${worst} times a second`);
});

test('the scroll is held so that rows go past a point at most HELD_SWINGS / ROW_SWINGS times a second', () => {
  for (const pitch of [0.01, 0.02, 0.05, 0.2]) {
    for (const scroll of [0, 0.01, 0.05]) {
      const held = heldScroll(scroll, pitch);
      assert.ok(held <= scroll + 1e-12 && (held / pitch) * ROW_SWINGS <= HELD_SWINGS + 1e-9, `${scroll} at a pitch of ${pitch}`);
    }
  }
  assert.ok(HELD_SWINGS < 2);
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
