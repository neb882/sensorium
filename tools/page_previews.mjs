// Draws the small pictures on the page's substance buttons (WB-59): node tools/page_previews.mjs [NAME ...]
//
// Each is `web/photo.png` through one draft, version 0, drawn by the page's own API and written as
// `web/profiles/previews/NAME.jpg`, 384 by 216; `none.jpg` is the photograph itself. Run it after a change to a draft that a
// person would see at that size, and look at the pictures. The browser draws in software, so the bytes are not held.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { launch, openPage, serve } from '../web/tests/support.mjs';
import { ready } from '../web/tests/pagetools.mjs';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
/** The intensity and the second each draft is drawn at, chosen to show what sets it apart. */
const FRAMES = {
  'psilocybin-draft': [1, 5],
  'lsd-draft': [1, 5],
  'dmt-draft': [1, 6],
  'deliriants-draft': [1, 16],
  'ketamine-draft': [0.85, 5],
};
const asked = process.argv.slice(2);
const names = asked.length ? asked : [...Object.keys(FRAMES), 'none'];
const out = path.join(WEB, 'profiles', 'previews');
fs.mkdirSync(out, { recursive: true });

const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  await ready(page);
  for (const name of names) {
    const [level, seconds] = FRAMES[name] ?? [0, 0];
    const profile = name === 'none' ? null : JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8'));
    const url = await page.evaluate(async ({ profile, level, seconds }) => {
      const photo = new Image();
      photo.src = 'photo.png';
      await photo.decode();
      const canvas = new OffscreenCanvas(photo.width, photo.height);
      const context = canvas.getContext('2d');
      context.drawImage(photo, 0, 0);
      if (profile) {
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        context.putImageData(await window.sensorium.render(pixels, profile, level, {}, { allowFlicker: true, seconds }), 0, 0);
      }
      const small = document.createElement('canvas');
      small.width = 384;
      small.height = 216;
      const into = small.getContext('2d');
      into.imageSmoothingQuality = 'high';
      into.drawImage(canvas, 0, 0, small.width, small.height);
      return small.toDataURL('image/jpeg', 0.84);
    }, { profile, level, seconds });
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    fs.writeFileSync(path.join(out, `${name}.jpg`), bytes);
    console.log(`${name}.jpg`, bytes.length);
  }
} finally {
  await browser.close();
  await site.close();
}
