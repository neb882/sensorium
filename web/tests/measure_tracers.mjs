// Not a test (its name does not end in .test.mjs, so `npm test` does not run it): the milliseconds one 1920 by 1080
// frame takes through tracers in the page, as the median of five after two warm-ups, timed to the end of
// `readPixels` (the clip's `frame` returns after it), and the bytes of textures tracers holds at that size.
//   node web/tests/measure_tracers.mjs
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
const result = await page.evaluate(() => {
  const width = 1920;
  const height = 1080;
  const profile = {
    format: 1, name: 'measured', class: 'test', about: 'Written by a measurement. It means nothing.',
    effects: [{ effect: 'tracers', standing: 'guessed', source: 'For a measurement.', params: { opacity: [[0, 0], [1, 0.9]], persistence: [[0, 2]] } }],
  };
  const clip = window.sensorium.clip(profile);
  const data = new Uint8ClampedArray(width * height * 4);
  const times = [];
  for (let n = 0; n < 7; n++) {
    // A different frame each time, so that trails are kept somewhere: a bright block moves across a speckled ground.
    for (let i = 0; i < data.length; i += 4) { const h = (Math.imul(i, 2654435761) >>> 24) & 31; data[i] = 40 + h; data[i + 1] = 50 + h; data[i + 2] = 60 + h; data[i + 3] = 255; }
    for (let y = 400; y < 600; y++) for (let x = 100 + n * 150; x < 300 + n * 150; x++) { const j = (y * width + x) * 4; data[j] = 250; data[j + 1] = 200; data[j + 2] = 60; }
    const began = performance.now();
    clip.frame(new ImageData(data.slice(), width, height), 1, {}, { seconds: n / 24 });
    times.push(performance.now() - began);
  }
  clip.dispose();
  const measured = times.slice(2).sort((a, b) => a - b);
  return { times, median: measured[2], renderer: (() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })() };
});
console.log(JSON.stringify({ browser: `Chromium ${browser.version()}`, ...result, bytesOfTextures: 4 * 1920 * 1080 * 16 }, null, 1));
await browser.close();
await site.close();
