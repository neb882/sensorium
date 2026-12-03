// Screenshots of the rating page for the orchestrator's look (WB-17): before the first trial, a trial, and the save, at
// 1280 by 800 and 390 by 844, as JPEG under docs/reports/WB-17/. Not a test: `node web/tests/shoot_rate.mjs`. The page is
// given the short test set (web/tests/rate-set-24.json) in place of the set on record, so the count is short; the pages
// look the same. They show the page and the photograph only.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, ROOT } from './support.mjs';
import { SHORT_SET_FILE } from './ratetools.mjs';

const OUT = path.join(ROOT, 'docs/reports/WB-17');
fs.mkdirSync(OUT, { recursive: true });
const site = await serve();
const browser = await launch();
try {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(300000);
    await page.route('**/rate/sets/ketamine-1.json', (route) => route.fulfill({ body: fs.readFileSync(SHORT_SET_FILE), contentType: 'application/json' }));
    await page.route('**/rate/sets/ketamine-1/*.json', (route) => route.fulfill({ body: fs.readFileSync(path.join(path.dirname(SHORT_SET_FILE), 'rate-set-24', new URL(route.request().url()).pathname.split('/').pop())), contentType: 'application/json' }));
    await page.goto(`${site.url}rate.html`);
    await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
    const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}-${width}x${height}.jpg`), type: 'jpeg', quality: 70 });
    await shot('before');
    await page.locator('#flash-ok').check();
    await page.locator('#begin').click();
    await page.locator('#trial').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.getElementById('answer-left').disabled);
    await page.locator('#answer-left').click();
    await page.locator('#trial').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot('trial');
    for (;;) {
      if (await page.locator('#done').isVisible()) break;
      await page.waitForFunction(() => !document.getElementById('answer-left').disabled);
      await page.locator('#answer-none').click();
      await page.locator('#next').click();
    }
    await shot('save');
    await page.close();
  }
  for (const file of fs.readdirSync(OUT).filter((f) => f.endsWith('.jpg'))) console.log(`${file}: ${fs.statSync(path.join(OUT, file)).size} bytes`);
} finally {
  await browser.close();
  await site.close();
}
