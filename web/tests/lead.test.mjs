// DR-23: `lead` keeps the straight ridges of `surface-relief` and the tiles of `surface-geometry` to patches of their own. With it at 1
// few pixels are changed by both (2 to 3 percent, where one takes over from the other), and each covers a good part of the picture; with it at 0 they lie over one another, and the
// seed the two share changes nothing. Each effect is drawn alone over the same rough grey picture, in four versions. Nothing is shown to a person.
// No more of the hill is bare above 0.5 than at 0.5, by the LSD draft's own values (step 4).
// The tiles change by degrees as `lead` rises and leave a narrow seam, a black frame keeps its ridges, and the page hands both effects one field (step 5).
// Where the tiles lead, those of two patches meet with no bare strip between them (step 6).
// Broken to prove it (docs/reports/DR-23.md): the ridges' share taken out of STANDING, and the tiles' out of `figure`, and the bare border
// between the two put back. For step 6: figures held whole at a border as before, and the tiles cut there from `lead` 0 up.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { draftAt } from './scenetools.mjs';
import { valuesOf } from '../lib/profile.js';
import { grainHash } from '../lib/hash.js';
import { versionSeed } from '../lib/seed.js';
import { CELL } from '../lib/lead.js';
import { PATCH } from '../effects/surface-geometry.js';

let site, browser, session;
before(async () => { site = await serve(); browser = await launch(); session = await openPage(browser, site); await ready(session.page); });
after(async () => { await browser?.close(); await site?.close(); });

test('with the LSD draft no more of the hill is bare further up the slider than at 0.5, in versions 0 and 2 (step 4)', async () => {
  const levels = [0.5, 0.6, 0.75, 1], profiles = [0, 2].map((version) => draftAt('lsd', version));
  const places = ['surface-relief', 'surface-geometry'].map((name) => profiles[0].effects.findIndex((use) => use.effect.name === name));
  const runs = profiles.flatMap((profile, i) => levels.map((level) => ({ version: [0, 2][i], values: places.map((place) => valuesOf(profile.effects[place], level, {}, 10, level)) })));
  const covered = await session.page.evaluate(async ({ runs, places }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { versionSeed } = await import('./lib/seed.js');
    const modules = await Promise.all(['surface-relief', 'surface-geometry'].map(async (name) => (await import(`./effects/${name}.js`)).default));
    const [width, height] = [640, 360], gpu = createGpu(document.createElement('canvas')), image = new Image();
    image.src = './scenes/hillside.jpg';
    await image.decode();
    const canvas = new OffscreenCanvas(width, height).getContext('2d');
    canvas.imageSmoothingQuality = 'high';
    canvas.drawImage(image, 0, 0, width, height);
    const own = new Uint8Array(canvas.getImageData(0, 0, width, height).data.buffer);
    const [input, between, output] = [0, 1, 2].map(() => gpu.acquire(width, height, 'rgba8'));
    gpu.upload(input, width, height, own);
    // The mean of each block of 20 by 20 of what `at` gives for a pixel.
    const blocks = (at) => Array.from({ length: 18 * 32 }, (_, b) => { let sum = 0; for (let k = 0; k < 400; k++) sum += at(4 * (((b / 32 | 0) * 20 + (k / 20 | 0)) * width + (b % 32) * 20 + k % 20)); return sum / 400; });
    const light = blocks((k) => (own[k] + own[k + 1] + own[k + 2]) / 3), ground = light.map((_, b) => { for (let a = b - 32; a >= 0; a -= 32) if (light[a] < 120) return true; return false; });
    return runs.map(({ version, values }) => {
      const shared = versionSeed(version, 0, 'surfaces');
      modules.forEach((module, i) => module.create(gpu, { width, height, seed: versionSeed(version, places[i], module.name), shared }).apply({ input: i ? between : input, output: i ? output : between, values: values[i], info: { seconds: 10 }, width, height }));
      const out = gpu.readback(output), change = blocks((k) => (Math.abs(out[k] - own[k]) + Math.abs(out[k + 1] - own[k + 1]) + Math.abs(out[k + 2] - own[k + 2])) / 3);
      return change.filter((v, b) => ground[b] && v > 3).length / ground.filter(Boolean).length;
    });
  }, { runs, places });
  for (const [i, version] of [0, 2].entries()) {
    const [half, ...above] = covered.slice(4 * i, 4 * i + 4);
    console.log(`# version ${version}: ${[half, ...above].map((v) => (100 * v).toFixed(1)).join(', ')} percent of the ground has a pattern at ${levels}`);
    // Four points for the seam where a patch of tiles changes its tiling, a block wide: figures are never cut there. With a bare border it was 10 points in version 0.
    for (const [k, share] of above.entries()) assert.ok(share >= half - 0.04, `version ${version} at ${levels[k + 1]}: ${share}, and ${half} at 0.5`);
  }
});

/** The share of the pixels that the ridges, the tiles and both change by over 3 levels, for each `[lead, version]`; and a sum of the bytes of each. */
const shares = (cases) => session.page.evaluate(async (cases) => {
  const { createGpu } = await import('./lib/gpu.js');
  const { versionSeed } = await import('./lib/seed.js');
  const [width, height] = [480, 270], gpu = createGpu(document.createElement('canvas'));
  const input = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba8');
  let n = 7;
  const own = new Uint8Array(width * height * 4).fill(255);
  for (let k = 0; k < own.length; k += 4) { n = (n * 16807) % 2147483647; own.fill(90 + (n % 50), k, k + 3); }
  gpu.upload(input, width, height, own);
  const draw = async (name, values, version, shared) => {
    const module = (await import(`./effects/${name}.js`)).default;
    const all = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), ...values };
    module.create(gpu, { width, height, seed: versionSeed(version, 3, name), shared }).apply({ input, output, values: all, info: { seconds: 10 }, width, height });
    return gpu.readback(output).slice();
  };
  const out = [];
  for (const [lead, version, shared] of cases) {
    const ridges = await draw('surface-relief', { amount: 0.8, size: 0.026, corners: 1, paint: 0.002, texture: 0, lead }, version, shared);
    const tiles = await draw('surface-geometry', { amount: 1, size: 0.062, line: 0.0022, depth: 0, texture: 0, lead }, version, shared);
    const count = [0, 0, 0], sums = [0, 0];
    for (let k = 0; k < own.length; k += 4) {
      const [r, t] = [ridges, tiles].map((drawn) => Math.abs(drawn[k] - own[k]) > 3);
      count[0] += r; count[1] += t; count[2] += r && t;
      sums[0] = (sums[0] * 31 + ridges[k]) % 1000003; sums[1] = (sums[1] * 31 + tiles[k]) % 1000003;
    }
    out.push({ share: count.map((c) => c / (width * height)), sums });
  }
  return out;
}, cases);

test('with lead 1 hardly a pixel has both patterns and each has its part of the picture; with lead 0 they lie over one another', async () => {
  const seeds = [11, 12, 13, 14];
  const apart = await shares(seeds.map((shared, version) => [1, version, shared]));
  const [one, other] = await shares([[0, 0, 11], [0, 0, 12]]);
  for (const { share } of [...apart, one]) console.log(`# ridges ${share[0].toFixed(3)}, tiles ${share[1].toFixed(3)}, both ${share[2].toFixed(4)}`);
  for (const { share: [ridges, tiles, both] } of apart) {
    assert.ok(both < 0.04, `both in ${both} of the picture`);
    assert.ok(ridges > 0.15 && tiles > 0.1, `ridges in ${ridges} and tiles in ${tiles}`);
  }
  assert.ok(one.share[2] > 0.25, `at 0 both in only ${one.share[2]}`);
  assert.deepEqual(one.sums, other.sums, 'at 0 the shared seed moves nothing');
  assert.deepEqual(session.problems, []);
});

/** Puts `window.tilesOn(stripes)` into the page: the tiles alone on stripes (a strong grain) or on a plain grey, as `{ draw(values, seconds, seed), own, width, height }`. */
const installTiles = () => session.page.evaluate(() => { window.tilesOn = async (stripes) => {
  const { createGpu } = await import('./lib/gpu.js');
  const module = (await import('./effects/surface-geometry.js')).default;
  const [width, height] = [640, 360], gpu = createGpu(document.createElement('canvas'));
  const [input, output] = [0, 1].map(() => gpu.acquire(width, height, 'rgba8')), own = new Uint8Array(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) own.fill(stripes ? 120 + 40 * Math.sin((y * Math.cos(0.5) - x * Math.sin(0.5)) / 2.5) : 120, 4 * (y * width + x), 4 * (y * width + x) + 3);
  gpu.upload(input, width, height, own);
  const plain = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), amount: 1, size: 0.062, line: 0.0022, depth: 0, texture: 0 };
  const draw = (values, seconds, seed, shared = 5) => { module.create(gpu, { width, height, seed, shared }).apply({ input, output, values: { ...plain, ...values }, info: { seconds }, width, height }); return gpu.readback(output).slice(); };
  return { draw, own, width, height };
}; });

test('the tiles change by degrees as lead rises from 0 to 1: a patch that lets go of the grain turns while it is gone, and none switches', async () => {
  await installTiles();
  const { steps, whole, most } = await session.page.evaluate(async () => {
    const { draw, own } = await window.tilesOn(true);
    const apart = (a, b) => { let sum = 0; for (let k = 0; k < a.length; k += 4) sum += Math.abs(a[k] - b[k]); return sum / (a.length / 4); };
    const all = Array.from({ length: 21 }, (_, i) => draw({ lead: i / 20 }, 10, 11));
    // By steps of 0.01, the most that any block of 20 by 20 changes by.
    const most = [];
    for (let i = 0, last = null; i <= 100; i++) {
      const now = draw({ lead: i / 100 }, 10, 11), sums = new Float64Array(18 * 32);
      if (last) { for (let k = 0; k < now.length; k += 4) sums[(k / 4 / 640 / 20 | 0) * 32 + ((k / 4 % 640) / 20 | 0)] += Math.abs(now[k] - last[k]) / 400; most.push(Math.max(...sums)); }
      last = now;
    }
    return { steps: all.slice(1).map((now, i) => apart(now, all[i])), whole: apart(all[0], own), most };
  });
  console.log(`# in a step of 0.01 a block changes by ${Math.max(...most).toFixed(1)} levels at most, from ${most.indexOf(Math.max(...most)) / 100}`);
  console.log(`# by step ${steps.map((v) => v.toFixed(2)).join(', ')} levels; the tiles themselves ${whole.toFixed(2)}`);
  // 9.5 levels at most, of 17.3. A patch that turns with no fade gives 19.0, and `lead` rounded to 0 or 1 gives 18.6 at one step and nothing at the others.
  assert.ok(Math.max(...steps) < 0.75 * whole, `a step of ${Math.max(...steps)} levels, of ${whole}`);
  assert.ok(Math.min(...steps) > 0.01 * whole, `a step of ${Math.min(...steps)} levels: nothing changes there`);
  // Tiles that are cut at a border from `lead` 0 up, and not from where each is gone, switch there: 36.3 levels, for 3.9.
  assert.ok(Math.max(...most) < 8, `a block changes by ${Math.max(...most)} levels in a step of 0.01`);
});

test('where the tiles lead, no bare strip stands between two patches of them (step 6)', async () => {
  await installTiles();
  // The page's own seeds. By others it is 0.90 in one version, since a front that turns a patch's tiling stands where it stands.
  const place = draftAt('lsd', 0).effects.findIndex((use) => use.effect.name === 'surface-geometry');
  const [width, height] = [640, 360], versions = [0, 1, 2, 3, 4, 5].map((version) => ({ seed: versionSeed(version, place, 'surface-geometry'), shared: versionSeed(version, 0, 'surfaces') }));
  const changed = await session.page.evaluate(async (versions) => {
    const { draw, own } = await window.tilesOn(false);
    return versions.map(({ seed, shared }) => { const out = draw({ lead: 1 }, 10, seed, shared); return Array.from({ length: own.length / 4 }, (_, k) => +(Math.abs(out[4 * k] - own[4 * k]) > 3)).join(''); });
  }, versions);
  const found = versions.map(({ seed, shared }, i) => {
    const chance = (x, y, of, k) => grainHash(x, y, 0, of, k) / 4294967296, middles = new Map();
    const middle = (x, y) => { const key = `${x} ${y}`; if (!middles.has(key)) middles.set(key, [x + 0.5 + 0.5 * (chance(x, y, seed, 0) - 0.5), y + 0.5 + 0.5 * (chance(x, y, seed, 1) - 0.5)]); return middles.get(key); };
    /** `leadAt` of lib/lead.js. */
    const lead = (sx, sy) => {
      const [x, y] = [sx / CELL, sy / CELL].map(Math.floor), [u, v] = [sx / CELL - x, sy / CELL - y].map((f) => f * f * (3 - 2 * f));
      const at = (i, j) => 0.6 * chance(x + i, y + j, shared, 40) + (((x + i + y + j) & 1) === 0 ? 0.4 : 0);
      const t = Math.max(0, Math.min(1, ((at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v - 0.32) / 0.36));
      return t * t * (3 - 2 * t);
    };
    const near = [0, 0], far = [0, 0];
    for (let py = 0; py < height; py += 1) for (let px = 0; px < width; px += 1) {
      const [sx, sy] = [px / height, py / height];
      if (lead(sx, sy) < 0.55) continue;
      const q = [sx / PATCH, sy / PATCH], all = [];
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const m = middle(Math.floor(q[0]) + a, Math.floor(q[1]) + b); all.push({ m, r: (q[0] - m[0]) ** 2 + (q[1] - m[1]) ** 2 }); }
      all.sort((a, b) => a.r - b.r);
      // To the nearest border: of the patches round it, the one whose border with its own is least far.
      const off = PATCH * Math.min(...all.slice(1).map(({ m, r }) => (r - all[0].r) / (2 * Math.hypot(m[0] - all[0].m[0], m[1] - all[0].m[1]))));
      const into = off < 0.05 ? near : off > 0.1 ? far : null;
      if (into) { into[0] += Number(changed[i][py * width + px]); into[1] += 1; }
    }
    assert.ok(near[1] > 1000 && far[1] > 1000, `version ${i}: ${near[1]} pixels by a border and ${far[1]} away from one`);
    return near[0] / near[1] / (far[0] / far[1]);
  });
  console.log(`# by a border as much is tiled as elsewhere, times ${found.map((v) => v.toFixed(2)).join(', ')}`);
  for (const [version, share] of found.entries()) assert.ok(share >= 0.9, `version ${version}: ${share}`);
});

test('where the tiles lead, the seam of a patch that changes its tiling is narrow', async () => {
  // Blocks of 10 on a plain grey, at 16 moments over half a minute: of those with a tile at 10 moments or more, how many have none, in the mean.
  await installTiles();
  const bare = await session.page.evaluate(async () => { const { draw, own, width, height } = await window.tilesOn(false); return [11, 12].map((seed) => {
    const across = width / 10, all = Array.from({ length: 16 }, (_, i) => {
      const out = draw({ lead: 1 }, 2 * i, seed);
      return Array.from({ length: (height / 10) * across }, (_, b) => { let sum = 0; for (let k = 0; k < 100; k++) { const at = 4 * (((b / across | 0) * 10 + (k / 10 | 0)) * width + (b % across) * 10 + k % 10); sum += Math.abs(out[at] - own[at]); } return sum > 100; });
    });
    const led = all[0].map((_, b) => b).filter((b) => all.filter((one) => one[b]).length >= 10);
    return all.reduce((sum, one) => sum + led.filter((b) => !one[b]).length, 0) / 16 / led.length;
  }); });
  console.log(`# bare: ${bare.map((v) => (100 * v).toFixed(2)).join(' and ')} percent`);
  // 2.6 and 2.1 percent; with the front as wide as it is without `lead`, 3.9 and 3.2.
  assert.ok(bare.reduce((a, b) => a + b) / bare.length < 0.03, `${bare}`);
});

test('a black frame keeps its ridges at 1, since a tile draws nothing there', async () => {
  const profile = draftAt('lsd', 0), places = ['surface-relief', 'surface-geometry'].map((name) => profile.effects.findIndex((use) => use.effect.name === name));
  const shares = await session.page.evaluate(async ({ values, places }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { versionSeed } = await import('./lib/seed.js');
    const [width, height] = [640, 360], gpu = createGpu(document.createElement('canvas')), shared = versionSeed(0, 0, 'surfaces');
    const [input, between, output] = [0, 1, 2].map(() => gpu.acquire(width, height, 'rgba8'));
    gpu.upload(input, width, height, new Uint8Array(width * height * 4).map((_, k) => (k % 4 === 3 ? 255 : 0)));
    const out = [];
    for (const both of values) {
      for (const [i, name] of ['surface-relief', 'surface-geometry'].entries()) {
        const module = (await import(`./effects/${name}.js`)).default;
        module.create(gpu, { width, height, seed: versionSeed(0, places[i], name), shared }).apply({ input: i ? between : input, output: i ? output : between, values: both[i], info: { seconds: 10 }, width, height });
      }
      const got = gpu.readback(output);
      let drawn = 0;
      for (let b = 0; b < 18 * 32; b++) { let sum = 0; for (let k = 0; k < 400; k++) { const at = 4 * (((b / 32 | 0) * 20 + (k / 20 | 0)) * width + (b % 32) * 20 + k % 20); sum += (got[at] + got[at + 1] + got[at + 2]) / 3; } drawn += sum / 400 > 3; }
      out.push(drawn / (18 * 32));
    }
    return out;
  }, { places, values: [0.5, 1].map((level) => places.map((place) => valuesOf(profile.effects[place], level, {}, 10, level))) });
  console.log(`# of a black frame ${shares.map((v) => (100 * v).toFixed(1)).join(' and ')} percent has a pattern at 0.5 and 1`);
  assert.ok(shares[1] >= shares[0] - 0.02 && shares[1] > 0.9, `${shares}`);
});

test('the page hands the two effects one field in a version, and another in the next', async () => {
  const given = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const told = [], gpu = createGpu(document.createElement('canvas'));
    const effects = ['one', 'two'].map((name) => ({ name, params: [], create: (_, options) => { told.push(options.shared); return { apply() {}, dispose() {} }; } }));
    const renderer = createRenderer(gpu, (name) => effects.find((effect) => effect.name === name));
    for (const version of [0, 1, 2]) new Session(renderer, 32, 32, effects, [], null, version).dispose();
    return told.map((shared) => shared ?? null);
  });
  assert.ok(given.every(Number.isInteger), `each is told: ${given}`);
  assert.deepEqual([given[0], given[2], given[4]], [given[1], given[3], given[5]], 'the same for both');
  assert.equal(new Set(given).size, 3, `another in each version: ${given}`);
});
