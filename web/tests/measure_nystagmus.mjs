// Not a test (its name does not end in .test.mjs, so `npm test` does not run it): the milliseconds one 1920 by 1080
// frame takes through nystagmus in the page at `speed` 0.03 and `exposure` 0.2, at 0.25 seconds (where the picture is
// moved), as the median of five runs after two warm-ups, timed from the call to `window.sensorium.render` to the end of
// `gl.readPixels` and the `ImageData`, as WB-03 timed its effects. It also says which renderer the browser drew with.
//   node web/tests/measure_nystagmus.mjs
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
const result = await page.evaluate(async () => {
  const width = 1920;
  const height = 1080;
  const profile = {
    format: 1, name: 'measured', class: 'test', about: 'Written by a measurement. It means nothing.',
    effects: [{ effect: 'nystagmus', standing: 'guessed', source: 'For a measurement.', params: { speed: [[0, 0], [1, 0.03]], exposure: [[0, 0.2]], rate: [[0, 2]] } }],
  };
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) { const h = (Math.imul(i, 2654435761) >>> 24); data[i] = h; data[i + 1] = (h * 7) & 255; data[i + 2] = (h * 13) & 255; data[i + 3] = 255; }
  const times = [];
  for (let n = 0; n < 7; n++) {
    const image = new ImageData(data.slice(), width, height);
    const began = performance.now();
    await window.sensorium.render(image, profile, 1, undefined, { seconds: 0.25 });
    times.push(performance.now() - began);
  }
  const measured = times.slice(2).sort((a, b) => a - b);
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return { runs: times.slice(2).map((t) => Math.round(t)), median: Math.round(measured[2]), renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown' };
});
console.log(JSON.stringify({ browser: `Chromium ${browser.version()}`, ...result }, null, 1));
await browser.close();
await site.close();
