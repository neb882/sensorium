// FX-75: the pages of `projections`, the eddies of `drifting` and the rosettes of `symmetrical-texture-repetition` turn and
// zoom with the scene, by the follow's total map (`info.moved` = { x, y, turn, zoom }, lib/follow.js, FX-72). Today's three
// modules are kept as test files (projections-before.mjs, drifting-before.mjs, symmetry-before.mjs, from the commit before
// FX-75) so that the case of no turn and no zoom can be held to them byte for byte. The moving windows are those of
// web/tests/followtools.mjs (960 by 540, of the forest), at 24 frames a second:
//   - the pan: the window moving by (2, 1) a frame;
//   - the turning run: `turnedAt` turned 0.5 degree a frame, 0 to 10 degrees over frames 0 to 20;
//   - the zoom run: `turnedAt` zoomed 1.15^(k / 20) at frame k.
// The profiles: `drifting` and symmetry as in stick.test.mjs; `projections` with the first panel plain (`panels` 1,
// `solid` 0.65, `lean` 0.15, `scroll` 0), and with every item on for the byte-for-byte check.
// The checks (the order's step 4 and step 5):
//   4. On the pan, each effect alone, with `info.moved` fed by the test as { x, y, turn: 0, zoom: 1 } (the follow's own answer
//      is not exactly 0 and 1 on a pan), the new module draws today's pixels on each of 24 frames.
//   a. `projections` alone, seed 1, through a Session with its own follow: on each run, frame 20's first page has its middle
//      within 3 pixels of where the run's map carries the middle it was placed at, its width and height within 3 percent of
//      the zoom times frame 0's, and its `turn` within 1 degree of the run's turn.
//   b. `drifting` alone and symmetry alone: frame 0's change, read bilinearly at M^-1 (q - c) + c for each pixel q of frame
//      20's middle half (M the run's map at frame 20, c the frame's middle), correlates with frame 20's change at 0.85 or
//      more; the same window drawn as the first frame of a new run, at 0.6 or less.
//   c. `drifting` alone on the zoom run: the longest stroke the card finds at frame 20 is within 5 percent of the zoom times
//      frame 0's (guessed). Drawn as the page draws it, that times what the run's dimming leaves (DR-28).
//   d. Intensity 0 is the input unchanged on the turning run, for a profile of the three; a redraw gives the frame before's
//      pixels; two runs of the same frames give the same pixels.
// Since DR-28 a fast move lowers how far `drifting` carries the picture, where it was mixed with its input before. A mix leaves the
// shape of the change as it is; a shorter carry does not. So 4, b and c draw it with its `carries` taken off, as strong at frame
// 20 as at frame 0, and are held to the bounds they had.
// The truth of (a), (b) and (c) is the run's own map, not the follow's answer. Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// `projections` carried by the shift alone fails the page's check on both runs (14.78 and 12.75 pixels off);
// `drifting` and symmetry with the turn and zoom ignored and the shift kept each fail their correlation on both runs
// (drifting 0.518 and 0.538, symmetry 0.366 and 0.414); `drifting`'s flow turned and not scaled fails the stroke
// (0.8700); symmetry with no branch for the identity map fails the byte-for-byte check (`drifting`'s and
// `projections`' branches taken out pass it on this pan).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { keepOf } from '../lib/follow.js';

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
const profileOf = (name, effects) => ({ format: 1, name, class: 'test', about: 'For a test of FX-75. It stands for no substance.', effects });
const SYMMETRY = use('symmetrical-texture-repetition', { solidity: [[0, 0], [1, 1]], share: [[0, 0.8]], texture: [[0, 0]], outward: [[0, 0]] });
const DRIFTING = use('drifting', { amount: [[0, 0], [1, 0.04]], smear: [[0, 0], [1, 0.01]], speed: [[0, 0]], reach: [[0, 1]] });
const PAGE = use('projections', { panels: [[0, 0], [1, 1]], solid: [[0, 0.65]], lean: [[0, 0.15]], scroll: [[0, 0]] });
const EVERY = use('projections', { panels: [[0, 0], [1, 3]], drawing: [[0, 0], [1, 1]], frames: [[0, 0], [1, 1]], solid: [[0, 0.5]], lean: [[0, 0.3]], scroll: [[0, 0.01]] });
const THREE = profileOf('three', [PAGE, DRIFTING, SYMMETRY]);
const FPS = 24;
const DEGREE = Math.PI / 180;
/** The turning run's and the zoom run's map at frame k: { turn, zoom }. */
const TURNING = (k) => ({ turn: 0.5 * DEGREE * Math.min(k, 20), zoom: 1 });
const ZOOMING = (k) => ({ turn: 0, zoom: 1.15 ** (Math.min(k, 20) / 20) });
const RUNS = [['turning', TURNING], ['zoom', ZOOMING]];

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await installForest(session.page);
  await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { parseProfile, profileValues } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const drifting = await import('./effects/drifting.js');
    const driftingBefore = await import('./tests/drifting-before.mjs');
    const beforeModules = {
      projections: (await import('./tests/projections-before.mjs')).default,
      drifting: driftingBefore.default,
      'symmetrical-texture-repetition': (await import('./tests/symmetry-before.mjs')).default,
    };
    const effects = await (await fetch('effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const { windowAt, turnedAt, W, H } = window.forestWindows;
    // `feeding.moved`, where it is set, stands for the follow's answer in every effect's `info.moved` (step 4).
    const feeding = { moved: null };
    const fed = (a) => (feeding.moved ? { ...a, info: { ...a.info, moved: { ...a.info.moved, ...feeding.moved } } } : a);
    const kept = [];
    const wrap = (m) => ({
      ...m,
      create(gpu, options) {
        const instance = m.create(gpu, options);
        kept.push(instance);
        const wrapped = Object.create(instance);
        wrapped.apply = (a) => instance.apply(fed(a));
        if (instance.observe) wrapped.observe = (a) => instance.observe(fed(a));
        return wrapped;
      },
    });
    const gpu = createGpu(document.createElement('canvas'));
    const nowMap = new Map(modules.map((m) => [m.name, wrap({ ...m, carries: undefined })]));
    const pageMap = new Map(modules.map((m) => [m.name, wrap(m)]));
    const beforeMap = new Map(modules.map((m) => [m.name, wrap(beforeModules[m.name] ?? m)]));
    const renderers = { now: createRenderer(gpu, (name) => nowMap.get(name)), before: createRenderer(gpu, (name) => beforeMap.get(name)), page: createRenderer(gpu, (name) => pageMap.get(name)) };
    const strokeOf = { now: drifting.lastStroke, before: driftingBefore.lastStroke, page: drifting.lastStroke };

    const digest = (data) => {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i], 16777619) >>> 0;
      return h;
    };
    const changeOf = (input, output) => {
      const out = new Float32Array((input.length / 4) * 3);
      for (let i = 0, j = 0; i < input.length; i += 4, j += 3) for (let c = 0; c < 3; c++) out[j + c] = output[i + c] - input[i + c];
      return out;
    };
    const changes = new Map();

    /**
     * Draws `frames` through one new Session of `renderer` ('now', 'before' or 'page'). A frame is { index, seconds, repeat } with
     * `faint` where the window is drawn at an eighth of its contrast, and either `window` ([x, y], `windowAt`) or `turned` ({ turn, zoom }, `turnedAt`), and `fed` ({ x, y, turn, zoom }) where
     * the test stands for the follow. Returns for each { digest, equal, moved, place, stroke, d }; `keep` names a frame's change.
     */
    const run = ({ data, frames, renderer = 'now', intensity = 1, seeds = [] }) => {
      const profile = parseProfile(data, catalogue, (name) => nowMap.has(name));
      const first = kept.length;
      const made = new Session(renderers[renderer], W, H, profile.effects.map((u) => u.effect), seeds, null, 0);
      try {
        return frames.map((f) => {
          const image = f.window ? windowAt(f.window[0], f.window[1]) : turnedAt(f.turned);
          if (f.faint) for (let i = 0; i < image.data.length; i++) if (i % 4 < 3) image.data[i] = 110 + 0.125 * (image.data[i] - 110);
          const values = profileValues(profile, f.intensity ?? intensity, {}, f.seconds);
          feeding.moved = f.fed ?? null;
          const out = made.frame(image, values, { index: f.index, seconds: f.seconds, repeat: f.repeat ?? false }, { show: false });
          feeding.moved = null;
          if (f.keep) changes.set(f.keep, changeOf(image.data, out.data));
          let equal = true;
          for (let i = 0; i < out.data.length && equal; i++) equal = out.data[i] === image.data[i];
          const pages = kept.slice(first).find((k) => k.places !== undefined);
          const panel = pages?.places?.panels[0] ?? null;
          return {
            digest: digest(out.data),
            equal,
            moved: out.moved,
            place: panel && { x0: panel.x0, y0: panel.y0, x1: panel.x1, y1: panel.y1, turn: panel.turn },
            stroke: strokeOf[renderer].longest,
            d: made.motion?.d ?? 0,
          };
        });
      } finally {
        made.dispose();
      }
    };

    /** Change `a` read bilinearly at M^-1 (q - c) + c against change `b` at q, over the middle half of the frame, M being
     *  { turn, zoom } about c = (W / 2, H / 2): their correlation. */
    const mappedCorrelation = (a, b, { turn, zoom }) => {
      const A = changes.get(a);
      const B = changes.get(b);
      const cx = W / 2;
      const cy = H / 2;
      const cos = Math.cos(turn) / zoom;
      const sin = Math.sin(turn) / zoom;
      const xs = [];
      const ys = [];
      for (let y = H / 4; y < (3 * H) / 4; y++) {
        for (let x = W / 4; x < (3 * W) / 4; x++) {
          const dx = x - cx;
          const dy = y - cy;
          const px = cx + cos * dx + sin * dy;
          const py = cy - sin * dx + cos * dy;
          const x0 = Math.floor(px);
          const y0 = Math.floor(py);
          const fx = px - x0;
          const fy = py - y0;
          const at = (i, j, c) => A[3 * (Math.min(Math.max(j, 0), H - 1) * W + Math.min(Math.max(i, 0), W - 1)) + c];
          for (let c = 0; c < 3; c++) {
            const top = at(x0, y0, c) * (1 - fx) + at(x0 + 1, y0, c) * fx;
            const bottom = at(x0, y0 + 1, c) * (1 - fx) + at(x0 + 1, y0 + 1, c) * fx;
            xs.push(top * (1 - fy) + bottom * fy);
            ys.push(B[3 * (y * W + x) + c]);
          }
        }
      }
      let ma = 0, mb = 0;
      for (let k = 0; k < xs.length; k++) { ma += xs[k]; mb += ys[k]; }
      ma /= xs.length;
      mb /= ys.length;
      let ab = 0, aa = 0, bb = 0;
      for (let k = 0; k < xs.length; k++) {
        const p = xs[k] - ma;
        const q = ys[k] - mb;
        ab += p * q;
        aa += p * p;
        bb += q * q;
      }
      return ab / Math.sqrt(aa * bb);
    };
    window.stickTurn = { run, mappedCorrelation, W, H };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const run = (options) => session.page.evaluate((o) => window.stickTurn.run(o), options);
const correlate = (a, b, map) => session.page.evaluate(([a, b, m]) => window.stickTurn.mappedCorrelation(a, b, m), [a, b, map]);
/** The frames 0 to `last` of a run whose map at frame k is `mapAt(k)`. */
const turnedFrames = (mapAt, last = 20, extra = () => ({})) => Array.from({ length: last + 1 }, (_, k) => ({ turned: mapAt(k), index: k, seconds: k / FPS, ...extra(k) }));

test('4. with no turn and no zoom fed, each of the three draws today\'s pixels on a pan of (2, 1) a frame, byte for byte', { timeout: 900000 }, async () => {
  const frames = Array.from({ length: 24 }, (_, i) => ({ window: [400 + 2 * i, 250 + i], index: i, seconds: i / FPS, fed: { x: -2 * i, y: -i, turn: 0, zoom: 1 } }));
  for (const [name, effect] of [['projections', EVERY], ['drifting', DRIFTING], ['symmetry', SYMMETRY]]) {
    const data = profileOf(name, [effect]);
    // Since FX-105 no page is drawn on ground as rough as the forest: the pages are on a faint copy of it, as smooth as a papered wall.
    for (const f of frames) f.faint = name === 'projections';
    const now = await run({ data, frames });
    const was = await run({ data, frames, renderer: 'before' });
    assert.ok(now.every((f) => !f.equal), `${name}: every frame is changed`);
    assert.deepEqual(now.map((f) => f.digest), was.map((f) => f.digest), `${name}: the pixels of today's module`);
  }
});

for (const [runName, mapAt] of RUNS) {
  test(`a. on the ${runName} run, frame 20's first page is carried by the run's map: its middle within 3 pixels, its size within 3 percent, its turn within 1 degree`, { timeout: 600000 }, async () => {
    const got = await run({ data: profileOf('page', [PAGE]), frames: turnedFrames(mapAt), seeds: [1] });
    const p0 = got[0].place;
    const p20 = got[20].place;
    assert.ok(p0 && p20, `the first page is placed (${JSON.stringify(p0)}, ${JSON.stringify(p20)})`);
    const { turn, zoom } = mapAt(20);
    const { W, H } = { W: 960, H: 540 };
    const [cx, cy] = [W / 2, H / 2];
    const [mx, my] = [(p0.x0 + p0.x1) / 2 - cx, (p0.y0 + p0.y1) / 2 - cy];
    const want = [cx + zoom * (Math.cos(turn) * mx - Math.sin(turn) * my), cy + zoom * (Math.sin(turn) * mx + Math.cos(turn) * my)];
    const at = [(p20.x0 + p20.x1) / 2, (p20.y0 + p20.y1) / 2];
    const off = Math.hypot(at[0] - want[0], at[1] - want[1]);
    const wide = (p20.x1 - p20.x0) / (zoom * (p0.x1 - p0.x0));
    const tall = (p20.y1 - p20.y0) / (zoom * (p0.y1 - p0.y0));
    const turned = (p20.turn - turn) / DEGREE;
    const m = got[20].moved;
    console.log(`# a, ${runName}: placed at (${p0.x0.toFixed(1)}, ${p0.y0.toFixed(1)}) to (${p0.x1.toFixed(1)}, ${p0.y1.toFixed(1)}); frame 20's middle (${at.map((v) => v.toFixed(2)).join(', ')}) against (${want.map((v) => v.toFixed(2)).join(', ')}), off by ${off.toFixed(2)} px; width ${wide.toFixed(4)} and height ${tall.toFixed(4)} of the zoom times frame 0's; turn ${(p20.turn / DEGREE).toFixed(3)} degrees against ${(turn / DEGREE).toFixed(3)}; the follow's shift (${m.x.toFixed(2)}, ${m.y.toFixed(2)})`);
    assert.ok(off <= 3, `the middle is ${off.toFixed(2)} pixels off where the run's map carries it`);
    assert.ok(Math.abs(wide - 1) <= 0.03 && Math.abs(tall - 1) <= 0.03, `the size is ${wide.toFixed(4)} and ${tall.toFixed(4)} of the zoom times frame 0's`);
    assert.ok(Math.abs(turned) <= 1, `the page is turned ${(p20.turn / DEGREE).toFixed(3)} degrees against the run's ${(turn / DEGREE).toFixed(3)}`);
  });
}

for (const [runName, mapAt] of RUNS) {
  for (const [name, effect] of [['drifting', DRIFTING], ['symmetry', SYMMETRY]]) {
    test(`b. ${name} on the ${runName} run: frame 0's change carried by the run's map correlates with frame 20's at 0.85 or more, and the same window drawn as a new run's first frame at 0.6 or less`, { timeout: 600000 }, async () => {
      const data = profileOf(name, [effect]);
      const key = `${name}-${runName}`;
      await run({ data, frames: turnedFrames(mapAt, 20, (k) => (k === 0 ? { keep: `${key}0` } : k === 20 ? { keep: `${key}20` } : {})) });
      await run({ data, frames: [{ turned: mapAt(20), index: 0, seconds: 0, keep: `${key}new` }] });
      const stuck = await correlate(`${key}0`, `${key}20`, mapAt(20));
      const screen = await correlate(`${key}0`, `${key}new`, mapAt(20));
      console.log(`# b, ${name}, ${runName}: correlation carried ${stuck.toFixed(3)}, a new run's first frame ${screen.toFixed(3)}`);
      assert.ok(stuck >= 0.85, `the carried change correlates at ${stuck}`);
      assert.ok(screen <= 0.6, `a new run's first frame correlates at ${screen}`);
    });
  }
}

test('c. drifting on the zoom run: the longest stroke at frame 20 is within 5 percent of the zoom times frame 0\'s', { timeout: 600000 }, async () => {
  const got = await run({ data: profileOf('drifting', [DRIFTING]), frames: turnedFrames(ZOOMING) });
  const ratio = got[20].stroke / (ZOOMING(20).zoom * got[0].stroke);
  console.log(`# c: the longest stroke ${got[0].stroke.toFixed(3)} px at frame 0, ${got[20].stroke.toFixed(3)} at frame 20; ${ratio.toFixed(4)} of the zoom (${ZOOMING(20).zoom.toFixed(4)}) times frame 0's`);
  assert.ok(Math.abs(ratio - 1) <= 0.05, `the stroke at frame 20 is ${ratio.toFixed(4)} of the zoom times frame 0's`);
  const page = await run({ data: profileOf('drifting', [DRIFTING]), frames: turnedFrames(ZOOMING), renderer: 'page' });
  const [kept, left] = [page[20].stroke / (ZOOMING(20).zoom * page[0].stroke), keepOf(page[20].d)];
  assert.ok(left < 0.7, `the zoom dims the run (${left} is left)`);
  assert.ok(Math.abs(kept / left - 1) <= 0.05, `as the page draws it the stroke is ${kept.toFixed(4)} of that, and ${left.toFixed(4)} is left`);
});

test('d. intensity 0 is the input on the turning run for a profile of the three, a redraw gives the frame before\'s pixels, and two runs give the same pixels', { timeout: 900000 }, async () => {
  const zero = await run({ data: THREE, intensity: 0, frames: turnedFrames(TURNING) });
  assert.ok(zero.every((f) => f.equal), `every frame is the input (${zero.map((f) => f.equal).join(' ')})`);
  const frames = [];
  for (const f of turnedFrames(TURNING)) {
    frames.push(f);
    if (f.index === 6 || f.index === 14) frames.push({ ...f, repeat: true });
  }
  const one = await run({ data: THREE, frames });
  const two = await run({ data: THREE, frames });
  assert.ok(one.every((f) => !f.equal), 'every frame at 1 is changed');
  for (const k of frames.keys()) {
    if (frames[k].repeat) assert.equal(one[k].digest, one[k - 1].digest, `the redraw of frame ${frames[k].index} gives its pixels`);
  }
  assert.deepEqual(one.map((f) => f.digest), two.map((f) => f.digest), 'two runs give the same pixels');
});
