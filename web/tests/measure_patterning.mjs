// Not a test (its name does not end in .test.mjs, so `npm test` does not run it): the milliseconds one frame takes
// through patterns on surfaces and through shifting colour in the page, at 640 by 360 and 1920 by 1080, as the median
// of three runs after one warm-up, timed from the call to `window.sensorium.render` to the end of `gl.readPixels` and
// the `ImageData`, as WB-03 timed its effects. Patterns on surfaces is timed at the top of `radius` with `detail` above
// 0, where its second blur is broadest. It also says which renderer the browser drew with.
//   node web/tests/measure_patterning.mjs [640x360,1920x1080]
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
page.setDefaultTimeout(0);
const sizes = (process.argv[2] ?? '640x360,1920x1080').split(',').map((s) => s.split('x').map(Number));
const result = await page.evaluate(async (sizes) => {
  const use = (effect, params) => ({
    format: 1, name: 'measured', class: 'test', about: 'Written by a measurement. It means nothing.',
    effects: [{ effect, standing: 'guessed', source: 'For a measurement.', params }],
  });
  const profiles = {
    'environmental-patterning, radius 0.04, detail 0.5': use('environmental-patterning', { depth: [[0, 0], [1, 0.5]], radius: [[0, 0.04]], detail: [[0, 0.5]] }),
    'environmental-patterning, radius 0.02, detail 0.5': use('environmental-patterning', { depth: [[0, 0], [1, 0.5]], radius: [[0, 0.02]], detail: [[0, 0.5]] }),
    'colour-shifting, tint 0.6': use('colour-shifting', { amount: [[0, 0], [1, 0.4]], tint: [[0, 0], [1, 0.6]] }),
  };
  const out = {};
  for (const [width, height] of sizes) {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) { const h = (Math.imul(i, 2654435761) >>> 24); data[i] = h; data[i + 1] = (h * 7) & 255; data[i + 2] = (h * 13) & 255; data[i + 3] = 255; }
    for (const [label, profile] of Object.entries(profiles)) {
      const times = [];
      for (let n = 0; n < 4; n++) {
        const began = performance.now();
        await window.sensorium.render(new ImageData(data.slice(), width, height), profile, 1);
        times.push(performance.now() - began);
      }
      const runs = times.slice(1).sort((a, b) => a - b);
      out[`${label}, ${width} by ${height}`] = { runs: times.slice(1).map(Math.round), median: Math.round(runs[1]) };
    }
  }
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return { ...out, renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown' };
}, sizes);
console.log(JSON.stringify({ browser: `Chromium ${browser.version()}`, ...result }, null, 1));
await browser.close();
await site.close();
