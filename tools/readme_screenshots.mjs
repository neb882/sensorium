// Makes the README's pictures that the page draws: node tools/readme_screenshots.mjs [page]
//
// It serves this checkout's web/ folder and opens the page in the browser the page's tests use (software WebGL 2), as
// the tests do (web/tests/support.mjs). Its input is docs/images/forest.png, one frame of a CC0 drone flight over a burnt
// hillside (its source and licence are in docs/images/README.md). It writes three files into docs/images/:
//
//   profiles.jpg  the frame through each profile the page lists (web/profiles/index.json, in that order), one row each:
//                 the frame unaltered, then at intensity 0.25, 0.5, 0.75 and 1, in tiles of 320 by 180. Each tile is drawn
//                 by the page's own API, window.sensorium.render(image, profile, intensity, {}, { allowFlicker: true,
//                 seconds: 2 }), from the raw web/profiles/*.json objects: the profiles as made, not with reduced
//                 flashing. The sheet is put together and written as a JPEG in the same page.
//   page.jpg      the page at 1280 by 800, and
//   phone.jpg     at 390 by 844: "Reduce flashing" chosen in the flash notice, the forest frame chosen as the picture, the
//                 LSD draft picked and its intensity at 0.75, taken about 1.5 seconds into
//                 its play: a chosen picture moves (WB-66), so its second differs a little from run to run. The eyes stay
//                 open: the draft's blinks are held at nothing, or the picture could be of what is behind closed lids.
//
// Each JPEG is under 400,000 bytes (tests/test_file_sizes.py). The browser draws in software and is not held to the same
// bytes from run to run. Nothing leaves the machine. Needs `npm ci` once and `uv sync --locked` (the frame is read with
// Pillow, as the page tests read pictures), and the browser Playwright pins (or CHROMIUM_EXECUTABLE, as for `npm test`).
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, openAtVersion, readPng, ROOT } from '../web/tests/support.mjs';
import { ready, pictureArgs } from '../web/tests/pagetools.mjs';
import { choosePicture, setSlider } from '../web/tests/uitools.mjs';

const OUT = path.join(ROOT, 'docs', 'images');
const FRAME = path.join(OUT, 'forest.png');
const PROFILES = path.join(ROOT, 'web', 'profiles');
const INTENSITIES = [0.25, 0.5, 0.75, 1];
const TILE = [320, 180];
const GAP = 8;
const LABEL = 38; // the height of the words under a tile
const PROFILES_QUALITY = 0.72; // of the canvas's JPEG encoder
const SCREENSHOT_QUALITY = 80; // of Playwright's
const LIMIT = 400000;

/** The name a row is labelled with. */
const rowName = (profile) => profile.name;

const site = await serve();
const browser = await launch();

/** profiles.jpg: every profile the page lists, at the five columns, drawn and put together in the page. */
async function makeProfiles() {
  const session = await openPage(browser, site);
  const page = session.page;
  page.setDefaultTimeout(600000);
  await ready(page);
  const names = JSON.parse(fs.readFileSync(path.join(PROFILES, 'index.json'), 'utf8'));
  const profiles = names.map((name) => JSON.parse(fs.readFileSync(path.join(PROFILES, `${name}.json`), 'utf8')));
  const frame = readPng(FRAME);
  await page.evaluate(({ picture, columns, rows, tile, gap, label }) => {
    const sheet = document.createElement('canvas');
    sheet.width = gap + columns * (tile[0] + gap);
    sheet.height = gap + rows * (tile[1] + label + gap);
    const g = sheet.getContext('2d');
    g.fillStyle = 'rgb(244, 244, 240)';
    g.fillRect(0, 0, sheet.width, sheet.height);
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    window.readmeSheet = { sheet, g, image: new ImageData(bytes, picture.width, picture.height) };
  }, { picture: pictureArgs(frame), columns: 1 + INTENSITIES.length, rows: profiles.length, tile: TILE, gap: GAP, label: LABEL });
  for (const [row, profile] of profiles.entries()) {
    for (const [column, intensity] of [0, ...INTENSITIES].entries()) {
      await page.evaluate(async ({ profile, intensity, row, column, first, second, tile, gap, label }) => {
        const { sheet, g, image } = window.readmeSheet;
        const out = intensity === 0 ? image : await window.sensorium.render(image, profile, intensity, {}, { allowFlicker: true, seconds: 2 });
        const full = document.createElement('canvas');
        full.width = out.width;
        full.height = out.height;
        full.getContext('2d').putImageData(out, 0, 0);
        const x = gap + column * (tile[0] + gap);
        const y = gap + row * (tile[1] + label + gap);
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(full, x, y, tile[0], tile[1]);
        g.font = '13px sans-serif';
        g.textBaseline = 'top';
        g.fillStyle = 'rgb(30, 30, 30)';
        g.fillText(first, x, y + tile[1] + 4);
        g.fillStyle = 'rgb(90, 90, 90)';
        g.fillText(second, x, y + tile[1] + 20);
        void sheet;
      }, {
        profile,
        intensity,
        row,
        column,
        first: rowName(profile),
        second: intensity === 0 ? 'the frame, unaltered' : `intensity ${intensity}`,
        tile: TILE,
        gap: GAP,
        label: LABEL,
      });
      console.log(`drew ${profile.name} at ${intensity}`);
    }
  }
  const base64 = await page.evaluate((quality) => window.readmeSheet.sheet.toDataURL('image/jpeg', quality).split(',')[1], PROFILES_QUALITY);
  const data = Buffer.from(base64, 'base64');
  if (data.length >= LIMIT) throw new Error(`profiles.jpg is ${data.length} bytes, over ${LIMIT}: lower PROFILES_QUALITY`);
  fs.writeFileSync(path.join(OUT, 'profiles.jpg'), data);
  console.log(`wrote ${path.join(OUT, 'profiles.jpg')} (${data.length} bytes)`);
  if (session.problems.length) throw new Error(`the page reported problems: ${session.problems.join('; ')}`);
  await page.close();
}

/** One picture of the page at a size: reduced flashing, the forest frame, the LSD draft at 0.75. */
async function screenshot(file, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  await openAtVersion(page); // version 0, so that the picture made again has the same chances
  await page.route('**/profiles/lsd-draft.json', (route) => {
    const draft = JSON.parse(fs.readFileSync(path.join(PROFILES, 'lsd-draft.json'), 'utf8'));
    const blinks = draft.effects.find((use) => use.effect === 'blinks');
    if (!blinks) throw new Error('lsd-draft has no blinks: take this route out');
    blinks.params.closed = [[0, 0]];
    return route.fulfill({ json: draft });
  });
  await page.goto(site.url);
  await ready(page);
  await page.locator('#flash-reduce').click();
  await page.locator('#flash-notice').waitFor({ state: 'hidden' });
  await choosePicture(page, FRAME);
  await page.locator('#substances .chip', { hasText: /^LSD$/ }).click();
  await setSlider(page, '#intensity', 0.75);
  await page.locator('#position').waitFor({ state: 'hidden' }); // the photo is a clip, which plays (WB-66)
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(0, 0);
  const data = await page.screenshot({ type: 'jpeg', quality: SCREENSHOT_QUALITY });
  if (data.length >= LIMIT) throw new Error(`${file} is ${data.length} bytes, over ${LIMIT}: lower SCREENSHOT_QUALITY`);
  fs.writeFileSync(path.join(OUT, file), data);
  console.log(`wrote ${path.join(OUT, file)} (${width} by ${height}, ${data.length} bytes)`);
  await context.close();
}

try {
  if (!process.argv.includes('page')) await makeProfiles(); // `page` as the argument: the two pictures of the page alone
  await screenshot('page.jpg', 1280, 800);
  await screenshot('phone.jpg', 390, 844);
} finally {
  await browser.close();
  await site.close();
}
