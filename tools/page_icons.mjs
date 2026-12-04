// Writes the page's two PNG icons from web/icon.svg, in the pre-installed Chromium through Playwright:
// web/icon-32.png, 32 by 32 with the SVG's rounded corners clear, for a browser that does not draw an SVG icon, and
// web/apple-touch-icon.png, 180 by 180 with the corners filled in the page's ground (#0c0d0f), for a phone's home screen,
// which rounds the corners itself. Run it as `node tools/page_icons.mjs` after a change to web/icon.svg. It needs `npm ci`.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const svg = `data:image/svg+xml;base64,${fs.readFileSync(path.join(WEB, 'icon.svg')).toString('base64')}`;
const ICONS = [
  { name: 'icon-32.png', size: 32, ground: null },
  { name: 'apple-touch-icon.png', size: 180, ground: '#0c0d0f' },
];

const browser = await chromium.launch();
try {
  for (const { name, size, ground } of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<body style="margin:0;background:${ground ?? 'transparent'}"><img src="${svg}" width="${size}" height="${size}" style="display:block"></body>`);
    await page.locator('img').evaluate((img) => img.decode());
    await page.screenshot({ path: path.join(WEB, name), omitBackground: ground === null, clip: { x: 0, y: 0, width: size, height: size } });
    await page.close();
    console.log(`${name}: ${size} by ${size}, ${fs.statSync(path.join(WEB, name)).size} bytes`);
  }
} finally {
  await browser.close();
}
