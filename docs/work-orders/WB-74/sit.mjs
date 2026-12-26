// A whole sitting on the rating page, driven in a window of a phone: node sit.mjs CHECKOUT OUT 0,3 (the rows of the first screen to rate, from 0).
// Writes a picture of every screen and the saved file into OUT, and prints what the page said and any error. CHROMIUM_HEADLESS_SHELL=playwright in front.
import fs from 'node:fs'; import path from 'node:path';
const [WT, out, rows, how = 'as-made'] = process.argv.slice(2);
const { serve, launch } = await import(`${WT}/web/tests/support.mjs`);
fs.mkdirSync(out, { recursive: true });
const site = await serve(`${WT}/web`); const browser = await launch();
const t0 = Date.now(); const at = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
const page = await context.newPage(); page.setDefaultTimeout(300000);
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${site.url}rate.html`); await page.waitForSelector('#status[data-state]', { state: 'attached' });
console.log(at(), await page.locator('#status').innerText(), '| height', await page.evaluate(() => document.documentElement.scrollHeight), '| rows', (await page.locator('#substances').innerText()).replace(/\n+/g, ' / ').slice(0, 300));
console.log('resources', await page.evaluate(() => performance.getEntriesByType('resource').length));
await page.screenshot({ path: path.join(out, 'first.png'), fullPage: true });
await page.locator(how === 'reduced' ? '#flash-reduced' : '#flash-as-made').check();
for (const n of rows.split(',')) await page.locator(`label[for="basis-${n}-read-or-watched"]`).click();
await page.locator('label[for="seen-no"]').click();
await page.locator('#begin').click();
for (const n of rows.split(',')) {
  for (let q = 0; q < 2; q++) {
    await page.locator('#pick').waitFor({ state: 'visible' });
    const count = await page.locator('#pick-clips button').count();
    for (let k = 0; k < count; k++) {
      if (k) await page.locator('#pick-clips button').nth(k).tap();
      await page.waitForTimeout(3000); await page.screenshot({ path: path.join(out, `r${n}-q${q}-${k}.png`) });
      await page.waitForFunction((k) => document.getElementById('pick-clips').children[k].classList.contains('played'), k);
      console.log(at(), `row ${n} question ${q + 1} clip ${k + 1}`, await page.locator('#pick-note').innerText());
    }
    await page.locator('#pick-clips button').nth(1).tap(); await page.waitForTimeout(500);
    await page.locator('#pick-this').tap();
    await page.screenshot({ path: path.join(out, `r${n}-q${q}-chosen.png`), fullPage: true });
    console.log(at(), await page.locator('#pick-question').innerText(), '|', await page.locator('#pick-this').innerText(), '| height', await page.evaluate(() => document.documentElement.scrollHeight));
    await page.locator('#pick-next').tap();
  }
  await page.locator('#comment').waitFor({ state: 'visible' }); await page.locator('#comment-go').tap();
  if (await page.locator('#between').isVisible()) { await page.screenshot({ path: path.join(out, 'between.png') }); await page.locator('#between-start').tap(); }
}
await page.locator('#done').waitFor({ state: 'visible' });
const [d] = await Promise.all([page.waitForEvent('download'), page.locator('#save').tap()]);
const data = JSON.parse(fs.readFileSync(await d.path(), 'utf8')); fs.writeFileSync(path.join(out, 'file.json'), JSON.stringify(data, null, 1));
console.log(at(), 'saved', JSON.stringify(data).length, 'bytes');
await browser.close(); await site.close();
