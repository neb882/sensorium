// Retakes the two pictures of the page that the README shows: node tools/readme_screenshots.mjs
//
// It serves this checkout's web/ folder and opens the page in the browser the page's tests use (software WebGL 2),
// as the tests do (web/tests/support.mjs). It chooses the photograph docs/images/source.png, picks the effect
// chromatic-aberration from the list and moves its slider, then photographs the page in light colours:
//   docs/images/page.png   at 1280 by 800
//   docs/images/phone.png  at 390 by 844
// The photograph is the CC0 one written up in docs/images/README.md. Nothing leaves the machine.
// Needs `npm ci` once, and the browser Playwright pins (or CHROMIUM_EXECUTABLE, as for `npm test`).
import path from 'node:path';
import { serve, launch, openPage, ROOT } from '../web/tests/support.mjs';
import { ready } from '../web/tests/pagetools.mjs';
import { choosePicture, setSlider, draws, drawnAfter } from '../web/tests/uitools.mjs';

const OUT = path.join(ROOT, 'docs', 'images');
const PHOTO = path.join(OUT, 'source.png');
const EFFECT = 'chromatic-aberration';
const SPREAD = 0.02; // of a range of 0 to 0.05: plain at the picture's size, not at the top of the range

const site = await serve();
const browser = await launch();

/** Opens the page at a size, in light colours, with the photograph on the canvas and the slider moved. */
async function prepare(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: 'light', deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(site.url);
  await ready(page);
  await page.waitForFunction(() => Number(document.getElementById('picture').dataset.draws || 0) >= 1);
  let before = await draws(page);
  await choosePicture(page, PHOTO);
  before = await drawnAfter(page, before);
  await page.locator('#effect-list').selectOption(EFFECT);
  before = await drawnAfter(page, before);
  await setSlider(page, '#param-0-spread', SPREAD);
  await drawnAfter(page, before);
  const shown = await page.locator('#param-0-spread').inputValue();
  if (Math.abs(Number(shown) - SPREAD) > 1e-9) throw new Error(`the slider shows ${shown}, not ${SPREAD}`);
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  return { page, context };
}

try {
  for (const [file, width, height] of [['page.png', 1280, 800], ['phone.png', 390, 844]]) {
    const { page, context } = await prepare(width, height);
    await page.screenshot({ path: path.join(OUT, file) });
    console.log(`wrote ${path.join(OUT, file)} (${width} by ${height})`);
    await context.close();
  }
} finally {
  await browser.close();
  await site.close();
}
