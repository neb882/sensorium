// Not a test: FL-06's measure of what the fine count costs the page a frame, in the tests' Chromium (WebGL 2 in software,
// SwiftShader), at 1920 by 1080: the block means (`blockLuminance`) and the fine cells (`fineCells`) of one picture on the
// card, each with its read-back, and the counter's push with and without cells. Means of 20 runs after 3 to warm up; the
// machine is shared, so the figures move from run to run.
//   node web/tests/measure_fine.mjs
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
const result = await page.evaluate(async () => {
  const { createGpu } = await import('./lib/gpu.js');
  const { blockLuminance, fineCells } = await import('./lib/blocks-glsl.js');
  const { FlashCounter } = await import('./lib/flash.js');
  const canvas = document.createElement('canvas');
  const gpu = createGpu(canvas);
  const [w, h] = [1920, 1080];
  const bytes = new Uint8Array(w * h * 4).map((_, i) => (i * 2654435761) >>> 24);
  const texture = gpu.acquire(w, h, 'rgba8');
  gpu.upload(texture, w, h, bytes);
  const time = (f) => {
    for (let i = 0; i < 3; i++) f();
    const t = performance.now();
    for (let i = 0; i < 20; i++) f();
    return (performance.now() - t) / 20;
  };
  const blocks = blockLuminance(gpu, texture);
  const cells = fineCells(gpu, texture);
  const plain = new FlashCounter();
  const fine = new FlashCounter();
  let s = 0;
  let u = 0;
  return {
    blocks: time(() => blockLuminance(gpu, texture)),
    cells: time(() => fineCells(gpu, texture)),
    pushPlain: time(() => plain.push({ input: blocks, output: blocks }, (s += 1 / 30))),
    pushFine: time(() => fine.push({ input: blocks, output: blocks, fine: { input: cells, output: cells } }, (u += 1 / 30))),
  };
});
console.log(`1920 by 1080, ms: blocks and read ${result.blocks.toFixed(1)}, fine cells and read ${result.cells.toFixed(1)}, push without cells ${result.pushPlain.toFixed(2)}, push with cells ${result.pushFine.toFixed(1)}`);
await browser.close();
await site.close();
