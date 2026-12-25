// Draws the picture a shared link shows (`og:image` of web/index.html and web/rate.html): node tools/share_card.mjs [OUT.jpg]
//
// The scene the page opens on (`web/scenes/hillside.jpg`, CC0) in six upright slices: as it is, then through each of the five
// drafts, in the version named below, drawn by the page's own API. 1200 by 630, written to web/share.jpg. It is a still: a card is
// shown in a message with no warning. Run it after a change to a draft that a person would see, and look at the picture.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { launch, openPage, serve } from '../web/tests/support.mjs';
import { ready } from '../web/tests/pagetools.mjs';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
/** Each slice: the draft (null for the scene as it is), its intensity, the second it is drawn at and its version, 0 where none is given. Ketamine is near the middle,
 *  where its window is, and a little under 1, where the window is wider. In the deliriants' version 5 somebody in ordinary light stands in the slice. */
const SLICES = [[null, 0, 0], ['psilocybin-draft', 1, 5], ['lsd-draft', 1, 5], ['ketamine-draft', 0.8, 5], ['deliriants-draft', 1, 16, 5], ['dmt-draft', 1, 6, 5]];
const out = process.argv[2] ?? path.join(WEB, 'share.jpg');

const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(100000);
  await ready(page);
  const slices = SLICES.map(([name, level, seconds, version = 0]) => ({ level, seconds, version, profile: name && JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8')) }));
  const url = await page.evaluate(async (slices) => {
    const [width, height, gap] = [1200, 630, 4];
    const photo = new Image();
    photo.src = 'scenes/hillside.jpg';
    await photo.decode();
    const card = document.createElement('canvas');
    card.width = width;
    card.height = height;
    const into = card.getContext('2d');
    const whole = new OffscreenCanvas(width, height);
    const context = whole.getContext('2d');
    context.imageSmoothingQuality = 'high';
    const scale = Math.max(width / photo.width, height / photo.height);
    for (const [i, { profile, level, seconds, version }] of slices.entries()) {
      context.drawImage(photo, (width - photo.width * scale) / 2, (height - photo.height * scale) / 2, photo.width * scale, photo.height * scale);
      const pixels = context.getImageData(0, 0, width, height);
      if (profile) context.putImageData(await window.sensorium.render(pixels, profile, level, {}, { allowFlicker: true, seconds, version }), 0, 0);
      const wide = width / slices.length;
      into.drawImage(whole, i * wide + gap / 2, 0, wide - gap, height, i * wide + gap / 2, 0, wide - gap, height);
    }
    return card.toDataURL('image/jpeg', 0.86);
  }, slices);
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  fs.writeFileSync(out, bytes);
  console.log(`${out}: ${bytes.length} bytes`);
} finally {
  await browser.close();
  await site.close();
}
