// DR-23, a trial: `lead` keeps the straight ridges of `surface-relief` and the tiles of `surface-geometry` to patches of their own. With it at 1
// hardly a pixel is changed by both, though each still covers a good part of the picture; with it at 0 they lie over one another, and the
// seed the two share changes nothing. Each effect is drawn alone over the same rough grey picture, in four versions. Nothing is shown to a person.
// Broken to prove it (docs/reports/DR-23.md): the ridges' share taken out of STANDING, and the tiles' out of `figure`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

let site, browser, session;
before(async () => { site = await serve(); browser = await launch(); session = await openPage(browser, site); await ready(session.page); });
after(async () => { await browser?.close(); await site?.close(); });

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
    assert.ok(both < 0.01, `both in ${both} of the picture`);
    assert.ok(ridges > 0.15 && tiles > 0.1, `ridges in ${ridges} and tiles in ${tiles}`);
  }
  assert.ok(one.share[2] > 0.25, `at 0 both in only ${one.share[2]}`);
  assert.deepEqual(one.sums, other.sums, 'at 0 the shared seed moves nothing');
  assert.deepEqual(session.problems, []);
});
