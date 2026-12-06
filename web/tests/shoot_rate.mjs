// Screenshots of the rating page for the orchestrator's look (WB-41): the first screen with two substances, at 1280 by 800
// and 390 by 844, the first screen with every substance skipped, the comment screen and the screen between two substances,
// as JPEG under docs/reports/WB-41/. Not a test: `node web/tests/shoot_rate.mjs`. The page is given the two short test sets
// (web/tests/rate-set-24.json and rate-set-24b.json) in place of the set on record, so the count is short; the pages look the
// same. They show the page and the photograph only.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, ROOT } from './support.mjs';
import { SHORT_SET_FILE, routeShortParity } from './ratetools.mjs';

// `node web/tests/shoot_rate.mjs [FOLDER] [real]`: the pictures go to FOLDER (docs/reports/WB-41 unless given, WB-44). With `real` it
// takes only the first screen of the page as it is on record, with every set of web/rate/sets/index.json, at both sizes.
const OUT = path.resolve(ROOT, process.argv[2] ?? 'docs/reports/WB-41');
const REAL = process.argv[3] === 'real';
fs.mkdirSync(OUT, { recursive: true });
const TESTS = path.dirname(SHORT_SET_FILE);
const SETS = [['ketamine-1', 'rate-set-24'], ['second-1', 'rate-set-24b']];
const site = await serve();
const browser = await launch();
try {
  if (REAL) {
    for (const [width, height] of [[1280, 800], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.setDefaultTimeout(300000);
      await page.goto(`${site.url}rate.html`);
      await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
      await page.screenshot({ path: path.join(OUT, `first-${width}x${height}.jpg`), type: 'jpeg', quality: 70, fullPage: true });
      await page.close();
    }
    for (const file of fs.readdirSync(OUT).filter((f) => f.endsWith('.jpg'))) console.log(`${file}: ${fs.statSync(path.join(OUT, file)).size} bytes`);
    process.exit(0);
  }
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.setDefaultTimeout(300000);
    await page.route('**/rate/sets/index.json', (route) => route.fulfill({ body: JSON.stringify(SETS.map(([name]) => name)), contentType: 'application/json' }));
    for (const [name, folder] of SETS) {
      await page.route(`**/rate/sets/${name}.json`, (route) => route.fulfill({ body: fs.readFileSync(path.join(TESTS, `${folder}.json`)), contentType: 'application/json' }));
      await page.route(`**/rate/sets/${name}/*.json`, (route) => route.fulfill({ body: fs.readFileSync(path.join(TESTS, folder, new URL(route.request().url()).pathname.split('/').pop())), contentType: 'application/json' }));
    }
    await page.goto(`${site.url}rate.html`);
    await page.waitForSelector('#status[data-state="ready"]', { state: 'attached' });
    const shot = (name, full = false) => page.screenshot({ path: path.join(OUT, `${name}-${width}x${height}.jpg`), type: 'jpeg', quality: 70, fullPage: full });
    await page.locator('#flash-as-made').check();
    await page.locator('label[for="basis-1-memory"]').click();
    await shot('first', true);
    await page.locator('label[for="basis-0-skipped"]').click();
    await page.locator('label[for="basis-1-skipped"]').click();
    await shot('first-all-skipped', true);
    await page.locator('label[for="basis-0-memory"]').click();
    await page.locator('label[for="basis-1-read-or-watched"]').click();
    await page.locator('#begin').click();
    for (let scenes = 0; scenes < 2; scenes++) {
      await page.locator('#trial').waitFor({ state: 'visible' });
      for (;;) {
        if (await page.locator('#comment').isVisible()) break;
        await page.waitForFunction(() => !document.getElementById('answer-left').disabled);
        await page.locator('#answer-none').click();
        await page.locator('#next').click();
      }
      if (scenes === 0) {
        await page.locator('#comment-text').fill('The edges looked too sharp, and the colours were missing something.');
        await shot('comment');
        await page.locator('#comment-go').click();
        await page.locator('#between').waitFor({ state: 'visible' });
        await shot('between');
        await page.locator('#between-start').click();
      }
    }
    await page.close();
  }
  for (const file of fs.readdirSync(OUT).filter((f) => f.endsWith('.jpg'))) console.log(`${file}: ${fs.statSync(path.join(OUT, file)).size} bytes`);
} finally {
  await browser.close();
  await site.close();
}
