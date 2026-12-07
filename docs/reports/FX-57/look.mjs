// FX-57's look: versions 0 to 5 of the DMT draft at intensity 1 over the forest frame (docs/images/forest.png, 640 by 360),
// one frame at the middle of each stay of a hold of 120 seconds (`sinceTop` the stay's middle, `topLasts` 120, `seconds`
// the stay's middle plus 10), drawn by the page's API (window.sensorium.render), as PNG files with a JSON list of what each
// shows. Run from the repository's top folder:
//   node docs/reports/FX-57/look.mjs out/fx57-look
// and then `uv run python docs/reports/FX-57/sheet.py out/fx57-look docs/reports/FX-57/sheet.jpg`.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';
import { placesOf, staysOf, stayValues, worldOf, stayCountOf, WHOS } from '../../../web/effects/geometry.js';
import { versionSeed } from '../../../web/lib/seed.js';

const out = process.argv[2] ?? 'out/fx57-look';
fs.mkdirSync(out, { recursive: true });
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8'));
const place = draft.effects.findIndex((use) => use.effect === 'geometry');
const HOLD = 120;
const site = await serve();
const browser = await launch();
const session = await openPage(browser, site);
await ready(session.page);
const b64 = fs.readFileSync(path.join(ROOT, 'docs/images/forest.png')).toString('base64');
const list = [];
for (let version = 0; version < 6; version++) {
  const seed = versionSeed(version, place, 'geometry');
  const world = worldOf(seed);
  const count = stayCountOf(14, HOLD, world);
  const lengths = staysOf(seed, 1, count, HOLD);
  const places = placesOf(seed, 1, count);
  let start = 0;
  for (let n = 0; n < count; n++) {
    const middle = start + lengths[n] / 2;
    start += lengths[n];
    const png = await session.page.evaluate(async ({ b64, profile, middle, version }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const cx = canvas.getContext('2d', { willReadFrequently: true });
      cx.drawImage(bitmap, 0, 0);
      const image = cx.getImageData(0, 0, canvas.width, canvas.height);
      const got = await window.sensorium.render(image, profile, 1, undefined, { seconds: middle + 10, sinceTop: middle, topLasts: 120, version, allowFlicker: true });
      cx.putImageData(got, 0, 0);
      return canvas.toDataURL('image/png').split(',')[1];
    }, { b64, profile: draft, middle, version });
    const file = `v${version}-s${n}.png`;
    fs.writeFileSync(path.join(out, file), Buffer.from(png, 'base64'));
    const folds = stayValues({ folds: 12 }, places[n]).folds;
    list.push({ version, stay: n, file, world: world.name, who: WHOS[places[n].who], folds, sinceTop: middle });
    console.log(`version ${version}, stay ${n}: ${world.name}, ${WHOS[places[n].who]}, ${folds} folds, at ${middle.toFixed(1)} s`);
  }
}
fs.writeFileSync(path.join(out, 'list.json'), JSON.stringify(list, null, 1));
await browser.close();
await site.close();
