// DR-23: `lead` keeps the straight ridges of `surface-relief` and the tiles of `surface-geometry` to patches of their own. With it at 1
// few pixels are changed by both (2 to 3 percent, where one takes over from the other), and each covers a good part of the picture; with it at 0 they lie over one another, and the
// seed the two share changes nothing. Each effect is drawn alone over the same rough grey picture, in four versions. Nothing is shown to a person.
// No more of the hill is bare above 0.5 than at 0.5, by the LSD draft's own values (step 4).
// Broken to prove it (docs/reports/DR-23.md): the ridges' share taken out of STANDING, and the tiles' out of `figure`, and the bare border
// between the two put back.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { draftAt } from './scenetools.mjs';
import { valuesOf } from '../lib/profile.js';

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
