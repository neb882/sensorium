// FX-55: surface effects that stick to the scene, dim on a fast move and come back at rest. One follow per `Session`
// (web/lib/render.js) gives each frame `info.moved`; `symmetrical-texture-repetition` and `drifting` read their cells and
// eddies at the scene's point. The first and `environmental-patterning` are mixed back toward their input by `1 - MOST * d`
// (web/lib/follow.js), and `drifting` is told that much of its strengths (DR-28). Every moving clip here is a run of windows of the forest picture (960 by 540,
// web/tests/followtools.mjs) at 24 frames a second. A value that varies over time (`drifting`'s and the patterning's `speed`)
// is 0. The profiles are made here, each effect alone or the three together, at values that show them plainly:
//   - symmetry: `solidity` 1 at intensity 1, `share` 0.8, `texture` 0 (no gate), `outward` 0;
//   - drifting: `amount` 0.04 and `smear` 0.01 at intensity 1, `speed` 0, `reach` 1;
//   - patterning: `depth` 0.5 at intensity 1, `speed` 0.
// The checks:
//   1. One window held still for 12 frames gives, frame for frame, the pixels of the same run drawn with the three modules
//      wrapped to say `follows: false` and `dims: false` (through `createRenderer`'s `moduleFor`). A session keeps a follow
//      only where a module follows or dims: none for the wrapped modules, and none for a profile of colour alone.
//   2. Stick: on a window moving by (2, 1) a frame for 24 frames, frame 23's change (output less input), shifted back by its
//      `moved`, correlates with frame 0's over the middle half of the frame at 0.9 or more, for symmetry and drifting; the same
//      window drawn as the first frame of a new run (on the screen) correlates at 0.6 or less.
//   3. Dim and back, for symmetry: 1 second still, 1 second panning at 0.4 heights a second (9 pixels a frame), 4 seconds still.
//      The mean of |output - input| over that of the same window drawn as the first frame of a new run is 0.4 or less at the
//      end of the pan and 0.9 or more from 3 seconds after it. A jitter (each frame the window at a seeded place within 2
//      pixels of where it started) keeps it at 0.9 or more throughout.
//   4. Intensity 0 is the input unchanged on a panning run, for a profile of the three.
//   5. A redraw gives the frame before's pixels on a panning run, the new frames are drawn as in the same run with no redraw,
//      and two runs of the same frames give the same pixels.
//   6. An effect that comes on after two seconds of a pan with every effect off gets the scene's whole move (the follow is fed
//      before the early return of a frame whose effects are all off).
//   7. DR-28: an effect that moves the picture is told less of its strengths on a pan and nothing is mixed, so dark bars panned under
//      `drifting` stay as dark as they came: at the pan's fastest half of the pixels that were full dark are so still. Mixed with
//      its input, as before, few are. That frame is what a quarter of the amount draws undimmed, byte for byte. What names
//      `carries` names every strength it has.
// Nothing here is shown to a person.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Broken to prove it:
// no shift for symmetry, and for drifting, each fails its stick test (correlation 0.207, 0.351); `MOST` 0 fails the
// pan (0.965); the speed from the frame before fails the jitter (0.637); `d` advanced on a redraw, a redraw taken as
// a new frame and a random pixel added to the move each fail the redraw test; the follow fed only when an effect is
// on fails the last test (a total of 0); dimmed effects drawn while off pass intensity 0 (each of the three gives
// its input exactly at its zero), and with symmetry's own texel also read at the moved point the intensity-0 test
// fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'For a test.', params });
const profileOf = (name, effects) => ({ format: 1, name, class: 'test', about: 'For a test of FX-55. It stands for no substance.', effects });
const SYMMETRY = use('symmetrical-texture-repetition', { solidity: [[0, 0], [1, 1]], share: [[0, 0.8]], texture: [[0, 0]], outward: [[0, 0]] });
const DRIFTING = use('drifting', { amount: [[0, 0], [1, 0.04]], smear: [[0, 0], [1, 0.01]], speed: [[0, 0]], reach: [[0, 1]] });
const PATTERNING = use('environmental-patterning', { depth: [[0, 0], [1, 0.5]], speed: [[0, 0]] });
const THREE = profileOf('three', [SYMMETRY, DRIFTING, PATTERNING]);
const FPS = 24;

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
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const { windowAt, W, H } = window.forestWindows;
    const moduleMap = new Map(modules.map((m) => [m.name, m]));
    const STUCK = ['symmetrical-texture-repetition', 'drifting', 'environmental-patterning'];
    // The three modules as they were before FX-55: neither following nor dimmed.
    const flatMap = new Map(modules.map((m) => [m.name, STUCK.includes(m.name) ? { ...m, follows: false, dims: false } : m]));
    const gpu = createGpu(document.createElement('canvas'));
    const renderers = { page: createRenderer(gpu, (name) => moduleMap.get(name)), flat: createRenderer(gpu, (name) => flatMap.get(name)) };

    /** A digest of the bytes, to compare frames without handing them over. */
    const digest = (data) => {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i], 16777619) >>> 0;
      return h;
    };
    /** The mean of |output - input| over the colour channels. */
    const meanChange = (input, output) => {
      let sum = 0;
      for (let i = 0; i < input.length; i += 4) sum += Math.abs(output[i] - input[i]) + Math.abs(output[i + 1] - input[i + 1]) + Math.abs(output[i + 2] - input[i + 2]);
      return sum / ((input.length / 4) * 3);
    };
    /** The change, output less input, as floats, three a pixel. */
    const changeOf = (input, output) => {
      const out = new Float32Array((input.length / 4) * 3);
      for (let i = 0, j = 0; i < input.length; i += 4, j += 3) for (let c = 0; c < 3; c++) out[j + c] = output[i + c] - input[i + c];
      return out;
    };
    const kept = new Map();

    /**
     * Draws `frames` ({ x, y, index, seconds, repeat, intensity, keep }) through one new Session of `renderer` ('page' or 'flat')
     * and the profile; returns for each { moved, change, digest, equal }, `equal` whether the output is the input to the last byte.
     * A frame with `keep` (a name) keeps its change here for `correlation`.
     */
    const run = ({ data, frames, renderer = 'page', intensity = 1 }) => {
      const profile = parseProfile(data, effects, (name) => moduleMap.has(name));
      const made = new Session(renderers[renderer], W, H, profile.effects.map((u) => u.effect), [], null, 0);
      try {
        return frames.map((f) => {
          const image = windowAt(f.x, f.y);
          const values = profileValues(profile, f.intensity ?? intensity, {}, f.seconds);
          const out = made.frame(image, values, { index: f.index, seconds: f.seconds, repeat: f.repeat ?? false }, { show: false });
          if (f.keep) kept.set(f.keep, changeOf(image.data, out.data));
          let equal = true;
          for (let i = 0; i < out.data.length && equal; i++) equal = out.data[i] === image.data[i];
          return { moved: out.moved, change: meanChange(image.data, out.data), digest: digest(out.data), equal, followed: made.follow !== null };
        });
      } finally {
        made.dispose();
      }
    };

    /** The correlation of kept change `a` at q with kept change `b` at q + shift, over the middle half of the frame. */
    const correlation = (a, b, [sx, sy]) => {
      const A = kept.get(a);
      const B = kept.get(b);
      let n = 0, ma = 0, mb = 0;
      const pairs = [];
      for (let y = H / 4; y < (3 * H) / 4; y++) {
        for (let x = W / 4; x < (3 * W) / 4; x++) {
          const i = 3 * (y * W + x);
          const j = 3 * ((y + sy) * W + x + sx);
          for (let c = 0; c < 3; c++) {
            pairs.push(A[i + c], B[j + c]);
            ma += A[i + c];
            mb += B[j + c];
            n += 1;
          }
        }
      }
      ma /= n;
      mb /= n;
      let ab = 0, aa = 0, bb = 0;
      for (let k = 0; k < pairs.length; k += 2) {
        const p = pairs[k] - ma;
        const q = pairs[k + 1] - mb;
        ab += p * q;
        aa += p * p;
        bb += q * q;
      }
      return ab / Math.sqrt(aa * bb);
    };
    window.stick = { run, correlation };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const run = (options) => session.page.evaluate((o) => window.stick.run(o), options);
/** Frames of a window that is at `place(i)` ([x, y]) at frame i, at 24 a second. */
const framesOf = (count, place, extra = () => ({})) => Array.from({ length: count }, (_, i) => ({ x: place(i)[0], y: place(i)[1], index: i, seconds: i / FPS, ...extra(i) }));

test('1. one window held still for 12 frames draws the three as they were before FX-55, frame for frame', { timeout: 600000 }, async () => {
  const frames = framesOf(12, () => [500, 300]);
  const now = await run({ data: THREE, frames });
  const was = await run({ data: THREE, frames, renderer: 'flat' });
  assert.ok(now.every((f) => f.change > 1), `every frame is changed (${now.map((f) => f.change.toFixed(2)).join(' ')})`);
  assert.deepEqual(now.map((f) => f.digest), was.map((f) => f.digest), 'the same pixels as modules that neither follow nor dim');
  assert.ok(now.every((f) => f.moved.speed < 1e-9 && Math.hypot(f.moved.x, f.moved.y) < 1e-6), `the scene did not move (${JSON.stringify(now.at(-1).moved)})`);
  assert.deepEqual(was.map((f) => f.moved), was.map(() => ({ x: 0, y: 0, speed: 0, cut: false })), 'modules that neither follow nor dim keep no follow');
  assert.ok(now.every((f) => f.followed) && was.every((f) => !f.followed), 'a session keeps a follow only for a module that follows or dims');
  // A profile with none of the three and no caller asking makes no follow and feeds none (FX-55: it costs nothing).
  const other = await run({ data: profileOf('colour', [use('colour-enhancement', { vividness: [[0, 0], [1, 1]] })]), frames: framesOf(3, (i) => [300 + 9 * i, 200]) });
  assert.ok(other.every((f) => !f.followed && f.moved.speed === 0 && f.moved.x === 0), `no follow for colour alone (${JSON.stringify(other.at(-1))})`);
});

for (const [name, effect] of [['symmetry', SYMMETRY], ['drifting', DRIFTING]]) {
  test(`2. ${name} sticks: a window moving by (2, 1) a frame, frame 23's change shifted back by its move correlates with frame 0's at 0.9 or more, and the same window drawn on the screen at 0.6 or less`, { timeout: 600000 }, async () => {
    const data = profileOf(name, [effect]);
    const place = (i) => [400 + 2 * i, 250 + i];
    const frames = framesOf(24, place, (i) => (i === 0 ? { keep: `${name}0` } : i === 23 ? { keep: `${name}23` } : {}));
    const got = await run({ data, frames });
    const fresh = await run({ data, frames: [{ x: place(23)[0], y: place(23)[1], index: 0, seconds: 0, keep: `${name}new` }] });
    const moved = got[23].moved;
    const shift = [Math.round(moved.x), Math.round(moved.y)];
    const stuck = await session.page.evaluate(([a, b, s]) => window.stick.correlation(a, b, s), [`${name}0`, `${name}23`, shift]);
    const screen = await session.page.evaluate(([a, b, s]) => window.stick.correlation(a, b, s), [`${name}0`, `${name}new`, shift]);
    console.log(`# ${name}: moved (${moved.x.toFixed(2)}, ${moved.y.toFixed(2)}), speed ${moved.speed.toFixed(4)}; correlation stuck ${stuck.toFixed(3)}, on the screen ${screen.toFixed(3)}; change ${got[0].change.toFixed(2)} at frame 0, ${got[23].change.toFixed(2)} at 23, ${fresh[0].change.toFixed(2)} new`);
    assert.ok(Math.abs(moved.x + 46) <= 2 && Math.abs(moved.y + 23) <= 2, `the follow's total (${moved.x}, ${moved.y}) against (-46, -23)`);
    assert.ok(stuck >= 0.9, `the stuck change correlates at ${stuck}`);
    assert.ok(screen <= 0.6, `the change drawn on the screen correlates at ${screen}`);
  });
}

/** The ratio of each frame's mean change to that of its window drawn as the first frame of a new run. */
async function ratios(data, place, count) {
  const got = await run({ data, frames: framesOf(count, place) });
  const fresh = new Map();
  for (let i = 0; i < count; i++) {
    const key = place(i).join(',');
    if (!fresh.has(key)) fresh.set(key, (await run({ data, frames: [{ x: place(i)[0], y: place(i)[1], index: 0, seconds: 0 }] }))[0].change);
  }
  return got.map((f, i) => ({ ratio: f.change / fresh.get(place(i).join(',')), speed: f.moved.speed }));
}

test('3. symmetry dims on a pan of 0.4 heights a second and comes back at rest: a ratio of 0.4 or less at the pan\'s end and 0.9 or more from 3 seconds after it', { timeout: 1200000 }, async () => {
  const data = profileOf('symmetry', [SYMMETRY]);
  // Frames 0 to 23 still, 24 to 47 panning by 9 pixels a frame, 48 to 143 still.
  const place = (i) => [300 + 9 * Math.min(Math.max(i - 23, 0), 24), 250];
  const got = await ratios(data, place, 144);
  console.log(`# pan: ratios ${got.map((f) => f.ratio.toFixed(2)).join(' ')}`);
  assert.ok(got.slice(0, 24).every((f) => f.ratio > 0.99), 'still before the pan: undimmed');
  assert.ok(got[47].ratio <= 0.4, `the end of the pan: ${got[47].ratio}`);
  assert.ok(got.slice(47 + 3 * FPS).every((f) => f.ratio >= 0.9), `from 3 seconds after the pan: ${got.slice(47 + 3 * FPS).map((f) => f.ratio.toFixed(3)).join(' ')}`);
});

test('3. symmetry under a jitter within 2 pixels of one place keeps a ratio of 0.9 or more throughout', { timeout: 1200000 }, async () => {
  const data = profileOf('symmetry', [SYMMETRY]);
  let seed = 11;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  const offsets = [];
  while (offsets.length < 96) {
    const dx = Math.round(4 * random() - 2);
    const dy = Math.round(4 * random() - 2);
    if (dx * dx + dy * dy <= 4) offsets.push([dx, dy]);
  }
  const got = await ratios(data, (i) => [400 + offsets[i][0], 250 + offsets[i][1]], 96);
  const least = Math.min(...got.map((f) => f.ratio));
  console.log(`# jitter: the least ratio ${least.toFixed(3)}, the largest speed ${Math.max(...got.map((f) => f.speed)).toFixed(4)} (after half a second ${Math.max(...got.slice(12).map((f) => f.speed)).toFixed(4)})`);
  assert.ok(least >= 0.9, `the ratio fell to ${least}: ${got.map((f) => f.ratio.toFixed(2)).join(' ')}`);
});

test('4. intensity 0 is the input unchanged on a panning run, for a profile of the three', { timeout: 600000 }, async () => {
  const got = await run({ data: THREE, intensity: 0, frames: framesOf(24, (i) => [300 + 9 * i, 200 + 3 * i]) });
  assert.ok(got.every((f) => f.equal), `every frame is the input (${got.map((f) => f.equal).join(' ')})`);
  assert.ok(got.at(-1).moved.speed > 0.3, `the scene moved (${JSON.stringify(got.at(-1).moved)})`);
});

test('5. a redraw on a panning run gives the frame before\'s pixels, and two runs of the same frames give the same pixels', { timeout: 900000 }, async () => {
  // A pan of 9 pixels a frame; frames 6 and 12 are drawn again, mid-way through the rise of the dimming.
  const frames = [];
  for (let i = 0; i < 16; i++) {
    const at = { x: 300 + 9 * i, y: 200, index: i, seconds: i / FPS };
    frames.push(at);
    if (i === 6 || i === 12) frames.push({ ...at, repeat: true });
  }
  const one = await run({ data: THREE, frames });
  const two = await run({ data: THREE, frames });
  const plain = await run({ data: THREE, frames: frames.filter((f) => !f.repeat) });
  assert.deepEqual(one.filter((_, k) => !frames[k].repeat).map((f) => f.digest), plain.map((f) => f.digest), 'the new frames are drawn as in a run with no redraw');
  for (const k of frames.keys()) {
    if (!frames[k].repeat) continue;
    assert.equal(one[k].digest, one[k - 1].digest, `the redraw of frame ${frames[k].index} gives its pixels`);
    assert.deepEqual(one[k].moved, one[k - 1].moved, `and its move`);
  }
  assert.deepEqual(one.map((f) => f.digest), two.map((f) => f.digest), 'two runs give the same pixels');
  assert.ok(one.at(-1).change < 0.9 * one[0].change, `the pan dims the three (${one[0].change} to ${one.at(-1).change})`);
});

test('6. an effect that comes on after two seconds of a pan with every effect off gets the scene\'s whole move', { timeout: 600000 }, async () => {
  const data = profileOf('symmetry', [SYMMETRY]);
  // 9 pixels a frame across for 49 frames; intensity 0 (every effect off) for the first 48.
  const got = await run({ data, frames: framesOf(49, (i) => [300 + 9 * i, 200], (i) => ({ intensity: i < 48 ? 0 : 1 })) });
  const moved = got.at(-1).moved;
  assert.ok(got.slice(0, 48).every((f) => f.equal), 'every effect is off for two seconds');
  assert.ok(got.at(-1).change > 1, 'and then symmetry is drawn');
  assert.ok(Math.abs(moved.x + 9 * 48) <= 3 && Math.abs(moved.y) <= 3, `the total when it comes on is (${moved.x}, ${moved.y}), not (${-9 * 48}, 0)`);
});

test('7. on a pan drifting carries the picture less far and shows no edge twice, and what carries is told less of every strength', { timeout: 600000 }, async () => {
  const { figures, named } = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const strengthsOf = (module) => (module.params ?? effects.find((one) => one.name === module.name).params).filter((p) => p.strength).map((p) => p.name);
    const named = modules.filter((module) => module.carries).map((module) => [module.name, [...module.carries].sort(), strengthsOf(module).sort(), Number(module.dims) > 0]);
    const drifting = modules.find((module) => module.name === 'drifting'), gpu = createGpu(document.createElement('canvas'));
    const [W, H] = [640, 360], SIDE = 1400, bars = new Uint8Array(SIDE);
    // Bars 5 pixels wide at uneven places, so that the follow finds one answer; the rows have them too, a third as deep.
    let n = 11;
    for (let at = 8; at < SIDE - 6; at += 22 + (n % 31)) { n = (n * 16807) % 2147483647; bars.fill(1, at, at + 5); }
    const windowOf = (x) => {
      const data = new Uint8ClampedArray(4 * W * H).fill(255);
      for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) data.fill(180 - Math.max(120 * bars[u + x], 40 * bars[v]), 4 * (v * W + u), 4 * (v * W + u) + 3);
      return new ImageData(data, W, H);
    };
    const values = { ...Object.fromEntries(effects.find((one) => one.name === 'drifting').params.map((p) => [p.name, p.default])), amount: 0.06, smear: 0, speed: 0, reach: 1 };
    const figures = {};
    const last20 = {};
    for (const [name, module, share] of [['now', drifting, 1], ['mixed', { ...drifting, carries: undefined }, 1], ['quarter', { ...drifting, dims: false }, 0.25]]) {
      let last = null;
      const spied = { ...module, create: (...given) => { const made = module.create(...given); return { ...made, apply(call) { last = call.values.amount; return made.apply(call); } }; } };
      const run = new Session(createRenderer(gpu, () => spied), W, H, [effects.find((one) => one.name === 'drifting')], [7], null, 0);
      const dark = (data) => { let count = 0; for (let k = 0; k < data.length; k += 4) count += data[k] < 72; return count; };
      for (let index = 0; index < 20; index++) {   // 6 pixels a frame, 0.4 of the height a second: the dimming is at its most
        const image = windowOf(6 * index), out = run.frame(image, [{ ...values, amount: share * values.amount }], { index, seconds: index / 24, repeat: false }, { show: false });
        last20[name] = out.data;
        figures[name] = { dark: dark(out.data) / dark(image.data), amount: last / values.amount, d: run.motion.d };
      }
      run.dispose();
    }
    figures.unlike = last20.now.reduce((count, v, k) => count + (v !== last20.quarter[k]), 0);
    return { figures, named };
  });
  console.log(`# still full dark on the pan: ${figures.now.dark.toFixed(3)} of the pixels, and mixed with the input ${figures.mixed.dark.toFixed(3)}`);
  assert.deepEqual(named.map(([name]) => name).sort(), ['drifting', 'melting']);
  for (const [name, carries, strengths, dims] of named) assert.ok(dims && String(carries) === String(strengths), `${name} carries ${carries} and has the strengths ${strengths}`);
  assert.equal(figures.now.d, 1);
  assert.ok(Math.abs(figures.now.amount - 0.25) < 1e-6, `told ${figures.now.amount} of its amount`);
  assert.ok(figures.now.dark > 0.5, `${figures.now.dark}`);
  assert.equal(figures.unlike, 0, 'it draws what a quarter of its amount draws undimmed, and nothing is mixed');
  assert.ok(figures.mixed.dark < 0.5 * figures.now.dark, `the check sees a mix: ${figures.mixed.dark}`);
});
