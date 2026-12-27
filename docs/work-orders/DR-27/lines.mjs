// How LSD's tiles cover a surface (DR-27). By the ridges and the tiles alone, with the draft's own values at second 10, 640 by 360:
//   node docs/work-orders/DR-27/lines.mjs ROOT
// ROOT is the checkout whose page is drawn: this one, or a worktree of the code before for its figures. It prints
//   weakest: how strong the pattern is in the weakest fifth of the blocks of 20 pixels (on the hillside those of the ground), in levels of light, by
//          the slider's level. A block's figure is how far the change of light strays from its own mean there;
//   all: the same in the mean of every block and of the four versions, on the room, the hillside and pale cloth;
//   body: on plain red, grey and pale cloth, by the tiles alone, how much of the change of light is left when it is blurred over 9 pixels, as
//         a share of all of it. A shape filled with a tone is left, a thin line is not. The mean over the blocks the tiles reach.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.argv[2] ?? '.'), from = (file) => import(pathToFileURL(path.join(root, file)));
const { launch, serve, openPage } = await from('web/tests/support.mjs');
const { ready } = await from('web/tests/pagetools.mjs');
const { draftAt } = await from('web/tests/scenetools.mjs');
const { valuesOf } = await from('web/lib/profile.js');
const LEVELS = [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.85, 1], VERSIONS = [0, 2, 3, 7];
const NAMES = ['surface-relief', 'surface-geometry'];
const runs = VERSIONS.flatMap((version) => {
  const draft = draftAt('lsd', version), places = NAMES.map((name) => draft.effects.findIndex((use) => use.effect.name === name));
  return LEVELS.map((level) => ({ version, level, places, values: places.map((place) => valuesOf(draft.effects[place], level, {}, 10, level)) }));
});
const site = await serve(path.join(root, 'web')), browser = await launch(), { page } = await openPage(browser, site);
page.setDefaultTimeout(0);
await ready(page);
const got = await page.evaluate(async ({ runs, names }) => {
  const { createGpu } = await import('./lib/gpu.js'), { versionSeed } = await import('./lib/seed.js');
  const modules = await Promise.all(names.map(async (name) => (await import(`./effects/${name}.js`)).default));
  const [W, H] = [640, 360], gpu = createGpu(document.createElement('canvas'));
  const [input, between, output] = [0, 1, 2].map(() => gpu.acquire(W, H, 'rgba8'));
  const pictures = {};
  for (const name of ['room', 'hillside']) {
    const image = new Image(); image.src = `./scenes/${name}.jpg`; await image.decode();
    const c = new OffscreenCanvas(W, H).getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(image, 0, 0, W, H);
    pictures[name] = new Uint8Array(c.getImageData(0, 0, W, H).data.buffer);
  }
  for (const [name, colour] of Object.entries({ red: [120, 20, 28], grey: [110, 110, 110], pale: [205, 200, 195] })) {
    let n = 7; const one = new Uint8Array(W * H * 4).fill(255);
    for (let k = 0; k < one.length; k += 4) { n = (n * 16807) % 2147483647; for (let j = 0; j < 3; j++) one[k + j] = colour[j] + (n % 7) - 3; }
    pictures[name] = one;
    if (name === 'pale') pictures.cloth = one;   // the same one under the ridges and the tiles together
  }
  const light = (a, k) => 0.2126 * a[k] + 0.7152 * a[k + 1] + 0.0722 * a[k + 2];
  const blocks = (at) => Array.from({ length: 576 }, (_, b) => { let sum = 0; for (let k = 0; k < 400; k++) sum += at(((b / 32 | 0) * 20 + (k / 20 | 0)) * W + (b % 32) * 20 + k % 20); return sum / 400; });
  const strays = (field) => { const mean = blocks((k) => field[k]), square = blocks((k) => field[k] * field[k]); return mean.map((m, b) => Math.sqrt(Math.max(0, square[b] - m * m))); };
  const blurred = (field) => {   // a square of 9 pixels, the edges held
    const across = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let sum = 0; for (let i = -4; i <= 4; i++) sum += field[y * W + Math.min(W - 1, Math.max(0, x + i))]; across[y * W + x] = sum / 9; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let sum = 0; for (let i = -4; i <= 4; i++) sum += across[Math.min(H - 1, Math.max(0, y + i)) * W + x]; out[y * W + x] = sum / 9; }
    return out;
  };
  return runs.map(({ version, places, values }) => {
    const shared = versionSeed(version, 0, 'surfaces'), out = {};
    for (const [name, own] of Object.entries(pictures)) {
      gpu.upload(input, W, H, own);
      const alone = !['room', 'hillside', 'cloth'].includes(name);
      modules.forEach((module, i) => { if (alone && !i) return; module.create(gpu, { width: W, height: H, seed: versionSeed(version, places[i], module.name), shared }).apply({ input: i && !alone ? between : input, source: input, output: i ? output : between, values: values[i], info: { seconds: 10 }, width: W, height: H }); });
      const drawn = gpu.readback(output);
      const change = Float32Array.from({ length: W * H }, (_, k) => light(drawn, 4 * k) - light(own, 4 * k)), all = strays(change);
      if (!alone) out[`all ${name}`] = all.reduce((sum, v) => sum + v, 0) / all.length;
      if (alone) {
        const left = strays(blurred(change)), reached = all.map((v, b) => b).filter((b) => all[b] > 1);
        out[name] = reached.reduce((sum, b) => sum + left[b] / all[b], 0) / Math.max(1, reached.length);
      } else {
        const ground = blocks((k) => light(own, 4 * k)), counts = ground.map((v, b) => { if (name !== 'hillside') return true; for (let a = b - 32; a >= 0; a -= 32) if (ground[a] < 120) return true; return false; });
        const of_ = all.filter((v, b) => counts[b]).sort((a, b) => a - b); out[name] = of_[Math.floor(of_.length / 5)] / 100;
      }
    }
    return out;
  });
}, { runs, names: NAMES });
const row = (name, only) => VERSIONS.map((version) => `v${version} ${runs.map((run, i) => (run.version === version && (!only || only.includes(run.level)) ? (100 * got[i][name]).toFixed(only ? 0 : 1) : null)).filter((v) => v !== null).join(' ')}`).join(' | ');
console.log(`levels of light, at ${LEVELS.join(' ')}`);
for (const name of ['room', 'hillside']) console.log(`weakest ${name}: ${row(name)}`);
const mean = (name) => LEVELS.map((level) => (got.reduce((sum, one, i) => sum + (runs[i].level === level ? one[name] : 0), 0) / VERSIONS.length).toFixed(2)).join(' ');
for (const name of ['room', 'hillside', 'cloth']) console.log(`all ${name}: ${mean(`all ${name}`)}`);
for (const name of ['red', 'grey', 'pale']) console.log(`body ${name}, percent at 0.75 and 1: ${row(name, [0.75, 1])}`);
await browser.close(); await site.close();
