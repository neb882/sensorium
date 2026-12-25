// Draws the small pictures on the page's substance buttons (WB-59): node tools/page_previews.mjs [NAME ...]
//
// Each is the scene the page opens on (`web/scenes/hillside.jpg`) through one draft, in the version named below, drawn by the page's own API and
// written as `web/profiles/previews/NAME.jpg`, 384 by 216; `none.jpg` is the scene itself, and `moss.jpg` the moss path
// (`web/photo.png`), for the buttons under "Use your own". Run it after a change to a draft that a
// person would see at that size, and look at the pictures. `first` writes `web/first.jpg` (PF-05): the opening video's first frame, 640 by
// 360, which the page shows until its own is drawn. It is of the clip's frame and not of the whole photograph, so that nothing jumps. The browser draws in software, so the bytes are not held.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { launch, openPage, serve } from '../web/tests/support.mjs';
import { ready } from '../web/tests/pagetools.mjs';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
/** The intensity and the second each draft is drawn at, chosen to show what sets it apart, and for the two that are all ridges the
 *  part of the frame shown (left, top and width, as shares): whole, their ridges are too fine to see at a button's size. The last
 *  is the version, 0 where none is given: of those looked at, DMT's version 5 shows the most colours at a button's size. */
const FRAMES = {
  'psilocybin-draft': [1, 5, [0.3, 0.3, 0.42]],
  'lsd-draft': [1, 5, [0.3, 0.3, 0.42]],
  'dmt-draft': [1, 6, [0, 0, 1], 5],
  'deliriants-draft': [1, 16],
  'ketamine-draft': [0.85, 5],
};
/** The pictures that are a scene as it is, and its file. */
const SCENES = { none: 'scenes/hillside.jpg', moss: 'photo.png' };
const asked = process.argv.slice(2);
const names = asked.length ? asked : [...Object.keys(FRAMES), ...Object.keys(SCENES), 'first'];
const out = path.join(WEB, 'profiles', 'previews');
fs.mkdirSync(out, { recursive: true });

const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  await ready(page);
  for (const name of names) {
    if (name === 'first') {
      const url = await page.evaluate(async () => {
        const frame = await window.sensorium.testFrame(0, 'hillside');
        const canvas = Object.assign(document.createElement('canvas'), { width: frame.width, height: frame.height });
        canvas.getContext('2d').putImageData(frame, 0, 0);
        return canvas.toDataURL('image/jpeg', 0.55);
      });
      const bytes = Buffer.from(url.split(',')[1], 'base64');
      fs.writeFileSync(path.join(WEB, 'first.jpg'), bytes);
      console.log('first.jpg', bytes.length);
      continue;
    }
    const [level, seconds, part = [0, 0, 1], version = 0] = FRAMES[name] ?? [0, 0];
    const profile = SCENES[name] ? null : JSON.parse(fs.readFileSync(path.join(WEB, 'profiles', `${name}.json`), 'utf8'));
    const url = await page.evaluate(async ({ profile, level, seconds, file, part, version }) => {
      const photo = new Image();
      photo.src = file;
      await photo.decode();
      const canvas = new OffscreenCanvas(photo.width, photo.height);
      const context = canvas.getContext('2d');
      context.drawImage(photo, 0, 0);
      if (profile) {
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        context.putImageData(await window.sensorium.render(pixels, profile, level, {}, { allowFlicker: true, seconds, version }), 0, 0);
      }
      const small = document.createElement('canvas');
      small.width = 384;
      small.height = 216;
      const into = small.getContext('2d');
      into.imageSmoothingQuality = 'high';
      into.drawImage(canvas, part[0] * canvas.width, part[1] * canvas.height, part[2] * canvas.width, part[2] * canvas.height, 0, 0, small.width, small.height);
      return small.toDataURL('image/jpeg', 0.84);
    }, { profile, level, seconds, file: SCENES[name] ?? SCENES.none, part, version });
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    fs.writeFileSync(path.join(out, `${name}.jpg`), bytes);
    console.log(`${name}.jpg`, bytes.length);
  }
} finally {
  await browser.close();
  await site.close();
}
