// The page opens from the test server, and the test browser can draw WebGL 2, which every other browser test here
// rests on.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

test('the page opens from the test server and the browser can draw WebGL 2', async () => {
  const { page, problems } = await openPage(browser, site);
  try {
    await page.waitForSelector('#status[data-state]', { state: 'attached' });
    // A test fails, and does not skip, if the page reports that it cannot draw.
    assert.equal(await page.locator('#status').getAttribute('data-state'), 'ready', await page.locator('#status').innerText());
    const gpu = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return { renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), floatBuffers: !!gl.getExtension('EXT_color_buffer_float') };
    });
    console.log('renderer:', gpu.renderer);
    assert.ok(gpu.floatBuffers);
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
});

test('a test that makes many WebGL contexts does not take the page\'s own away', async () => {
  const { page } = await openPage(browser, site);
  try {
    await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
    const lost = await page.evaluate(() => {
      window.kept = Array.from({ length: 40 }, () => document.createElement('canvas').getContext('webgl2'));
      return [document.querySelector('#picture').getContext('webgl2'), ...window.kept].filter((gl) => !gl || gl.isContextLost()).length;
    });
    assert.equal(lost, 0, `${lost} of 41 contexts were taken away`);
  } finally {
    await page.close();
  }
});
