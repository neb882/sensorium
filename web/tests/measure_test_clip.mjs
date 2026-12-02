// Not a test: WB-15's measurements of the test video. The milliseconds to make one frame in script (the median of 20,
// after 5 that warm up), and, with no effect chosen, the frames drawn a second while the test video plays for 5 seconds
// through the page's own button. The browser is the tests' Chromium, drawing WebGL 2 in software (SwiftShader).
//   node web/tests/measure_test_clip.mjs
import { serve, launch, openPage } from './support.mjs';
import { openAndWait, draws, drawnAfter } from './uitools.mjs';

const site = await serve();
const browser = await launch();
const { page } = await openAndWait(browser, site, openPage);
const made = await page.evaluate(async () => {
  const { makeFrame, readPhoto } = await import('./lib/test-clip.js');
  const photo = await readPhoto();
  for (let i = 0; i < 5; i++) makeFrame(photo, i * 40);
  const times = [];
  for (let i = 0; i < 20; i++) {
    const began = performance.now();
    makeFrame(photo, (i * 12) % 240);
    times.push(performance.now() - began);
  }
  times.sort((a, b) => a - b);
  return { median: (times[9] + times[10]) / 2, low: times[0], high: times.at(-1) };
});
console.log(`browser: Chromium ${browser.version()}, WebGL 2 drawn in software (SwiftShader through ANGLE)`);
console.log(`one frame made in script: median ${made.median.toFixed(2)} ms of 20 (from ${made.low.toFixed(2)} to ${made.high.toFixed(2)})`);

const before = await draws(page);
await page.locator('#test-video').click();
await drawnAfter(page, before);
const start = await draws(page);
const began = Date.now();
await page.locator('#play').click();
await page.waitForTimeout(5000);
await page.locator('#play').click();
const seconds = (Date.now() - began) / 1000;
const drawn = (await draws(page)) - start;
console.log(`with no effect chosen, playing for ${seconds.toFixed(2)} s: ${drawn} draws, ${(drawn / seconds).toFixed(1)} a second (the clip has 24)`);
await browser.close();
await site.close();
process.exit(0);
