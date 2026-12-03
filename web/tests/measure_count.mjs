// Times the rating page's count of one clip (WB-17): `countClip` over the 288 frames of a scene through a side of the set
// on record, three times, in the test browser (software WebGL 2). Prints each time and the median. Not a test: run it as
// `node web/tests/measure_count.mjs [scene] [side]` (rise and s1 unless given). Nothing is shown to a person.
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { setUpCounting, countInPage } from './ratetools.mjs';

const scene = process.argv[2] ?? 'rise';
const side = process.argv[3] ?? 's1';
const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(600000);
  await ready(page);
  await setUpCounting(page);
  const renderer = await page.evaluate(() => {
    const gl = window.__rate.counting.gpu.gl;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  const times = [];
  for (let run = 0; run < 3; run++) {
    const done = await countInPage(page, scene, side);
    times.push(done.ms);
    console.log(`${scene} ${side}: run ${run + 1}: ${(done.ms / 1000).toFixed(1)} s for ${done.frames} frames (worst block ${done.output})`);
  }
  times.sort((a, b) => a - b);
  console.log(`median ${(times[1] / 1000).toFixed(1)} s, renderer ${renderer}`);
} finally {
  await browser.close();
  await site.close();
}
