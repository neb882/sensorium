// Six checks a reviewer wrote for web/tests/save-share.test.mjs. They use that file's own helpers, so paste them in below its tests.
// All six pass on f27edc0 and all six fail where the six promises are broken.
const pictureSaved = async (page) => { const dl = page.waitForEvent('download'); await page.locator('#save').click(); await dl; await page.locator('#save-share').waitFor({ state: 'visible' }); };

pageTest('X1 playing photo stands still during and after', async (page) => {
  await profiled(page, example, 0.4);
  await choosePicture(page, photo);
  await page.waitForFunction(() => document.querySelector('#play .words').textContent === 'Pause');
  await page.locator('#save-video').click();
  assert.equal(await page.locator('#play .words').textContent(), 'Play', 'during');
  await page.waitForFunction(() => ['done', 'offered'].includes(document.getElementById('save-video-box').dataset.state), null, { timeout: 500000 });
  assert.equal(await page.locator('#play .words').textContent(), 'Play', 'after');
});
pageTest('X2 InvalidStateError leaves the words', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await choosePicture(page, photo);
  await pictureSaved(page);
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('open', 'InvalidStateError'); } }));
  await page.locator('#save-share').click();
  await page.waitForTimeout(500);
  assert.equal(await messageOf(page) || '', '');
});
pageTest('X3 profile chosen while the picture is made', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await choosePicture(page, photo);
  const dl = page.waitForEvent('download');
  await page.evaluate(() => { document.getElementById('save').click(); document.getElementById('another').click(); });
  await dl.catch(() => {});
  await page.waitForTimeout(1500);
  assert.equal(await page.locator('#save-share').isVisible(), false);
});
pageTest('X4 wide photo is 1920 wide', async (page) => {
  await profiled(page, example, 0.4);
  await choosePicture(page, makePhoto('wide', 2000, 500));
  await page.waitForFunction(() => /10-second/.test(document.getElementById('save-video').textContent));
  const ended = await saveAndWait(page, 540000, 'mp4');
  assert.match(ended.words, /1920 by 480/);
});
pageTest('X5 a new save takes the old button away', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await choosePicture(page, photo);
  await pictureSaved(page);
  const dl = page.waitForEvent('download');
  const hidden = await page.evaluate(() => { document.getElementById('save').click(); return document.getElementById('save-share').hidden; });
  await dl;
  assert.equal(hidden, true);
});
pageTest('X6 a late refusal is not written over another save', async (page) => {
  await standInShare(page);
  await profiled(page, example, 0.4);
  await choosePicture(page, photo);
  const done = () => page.waitForFunction(() => ['done', 'offered'].includes(document.getElementById('save-video-box').dataset.state), null, { timeout: 500000 });
  await page.locator('#save-video').click();
  await done();
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: () => new Promise((_, reject) => { window.__refuse = () => reject(new DOMException('no', 'NotAllowedError')); }) }));
  await page.locator('#save-video-share').click();
  await page.locator('#save-video').click();
  await done();
  const before = await page.locator('#save-video-status').textContent();
  await page.evaluate(() => window.__refuse());
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#save-video-status').textContent(), before);
});
