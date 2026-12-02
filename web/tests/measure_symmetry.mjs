// Not a test (its name does not end in .test.mjs, so `npm test` does not run it): the milliseconds one 1920 by 1080
// frame takes through symmetrical texture repetition in the page, with the test profile's setting (`solidity` 0.9, every
// other parameter at its default) and `texture` 1 and `texture` 0, as the median of five runs after two warm-ups, timed
// from the call to `window.sensorium.render` to the end of `gl.readPixels` and the `ImageData`, as WB-03 timed its
// effects. The picture is pseudo-random pixels, so that the gate is open nearly everywhere. It also says which
// renderer the browser drew with.
//   node web/tests/measure_symmetry.mjs
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
const result = await page.evaluate(async () => {
  const width = 1920;
  const height = 1080;
  const profileOf = (texture) => ({
    format: 1, name: 'measured', class: 'test', about: 'Written by a measurement. It means nothing.',
    effects: [{ effect: 'symmetrical-texture-repetition', standing: 'guessed', source: 'For a measurement.', params: { solidity: [[0, 0], [1, 0.9]], texture: [[0, texture]] } }],
  });
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) { const h = (Math.imul(i, 2654435761) >>> 24); data[i] = h; data[i + 1] = (h * 7) & 255; data[i + 2] = (h * 13) & 255; data[i + 3] = 255; }
  const out = {};
  for (const texture of [1, 0]) {
    const times = [];
    for (let n = 0; n < 7; n++) {
      const image = new ImageData(data.slice(), width, height);
      const began = performance.now();
      await window.sensorium.render(image, profileOf(texture), 1);
      times.push(performance.now() - began);
    }
    const measured = times.slice(2).sort((a, b) => a - b);
    out[`texture ${texture}`] = { runs: times.slice(2).map((t) => Math.round(t)), median: Math.round(measured[2]) };
  }
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return { ...out, renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown' };
});
console.log(JSON.stringify({ browser: `Chromium ${browser.version()}`, ...result }, null, 1));
await browser.close();
await site.close();
