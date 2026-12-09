// Not a test (its name does not end in .test.mjs, so `npm test` does not run it): FX-75's sheet. The deliriant draft
// (`projections` and `drifting`) and the psilocybin draft (`drifting` and `symmetrical-texture-repetition`) at intensity 1,
// on the turning run of followtools.mjs (`turnedAt`, the forest, 960 by 540, turned 0.5 degree a frame) at frames 0, 10 and
// 20 and on the zoom run (zoomed 1.15^(k / 20) at frame k) at frame 20, each run drawn frame by frame through one clip of
// the page's api with its own follow. For each draft the row above is drawn with today's modules of the three effects
// FX-75 changes (web/tests/*-before.mjs) and the row below with the new. Written as a JPEG.
//   node web/tests/make_turn_zoom_sheet.mjs OUT.jpg
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { installForest } from './followtools.mjs';
import { ROOT } from './support.mjs';

const target = process.argv[2];
if (!target) {
  console.error('usage: node web/tests/make_turn_zoom_sheet.mjs OUT.jpg');
  process.exit(2);
}
const drafts = Object.fromEntries(['deliriants-draft', 'psilocybin-draft'].map((n) => [n, JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'profiles', `${n}.json`), 'utf8'))]));
const site = await serve();
const browser = await launch();
const { page } = await openPage(browser, site);
await ready(page);
await installForest(page);
const b64 = await page.evaluate(async (drafts) => {
  const { createApi } = await import('./lib/api.js');
  const { createGpu } = await import('./lib/gpu.js');
  const modules = (await import('./effects/index.js')).default;
  const before = {
    projections: (await import('./tests/projections-before.mjs')).default,
    drifting: (await import('./tests/drifting-before.mjs')).default,
    'symmetrical-texture-repetition': (await import('./tests/symmetry-before.mjs')).default,
  };
  const effects = await (await fetch('effects.json')).json();
  const gpu = createGpu(document.createElement('canvas'));
  const apis = {
    today: createApi({ effects, modules: modules.map((m) => before[m.name] ?? m), gpu }).public,
    new: createApi({ effects, modules, gpu }).public,
  };
  const { turnedAt, W, H } = window.forestWindows;
  const DEGREE = Math.PI / 180;
  const runs = { turn: (k) => ({ turn: 0.5 * DEGREE * k }), zoom: (k) => ({ zoom: 1.15 ** (k / 20) }) };
  const columns = [['turn', 0], ['turn', 10], ['turn', 20], ['zoom', 20]];
  const TW = 480;
  const TH = 270;
  const LABEL = 22;
  const rows = Object.keys(drafts).length * 2;
  const sheet = document.createElement('canvas');
  sheet.width = 4 * TW;
  sheet.height = LABEL + rows * (TH + LABEL);
  const c = sheet.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, sheet.width, sheet.height);
  c.fillStyle = '#fff';
  c.font = '15px sans-serif';
  columns.forEach(([run, k], i) => c.fillText(run === 'turn' ? `turning run, frame ${k} (${(0.5 * k).toFixed(0)} degrees)` : `zoom run, frame ${k} (zoom ${(1.15 ** (k / 20)).toFixed(3)})`, i * TW + 6, 16));
  const small = document.createElement('canvas');
  small.width = W;
  small.height = H;
  let row = 0;
  for (const [name, draft] of Object.entries(drafts)) {
    for (const which of ['today', 'new']) {
      const y = LABEL + row * (TH + LABEL);
      c.fillStyle = '#fff';
      c.fillText(`${name} at 1, ${which === 'today' ? 'today\'s modules (before FX-75)' : 'the new modules (FX-75)'}`, 6, y + 16);
      for (const run of ['turn', 'zoom']) {
        const clip = apis[which].clip(draft, {});
        try {
          for (let k = 0; k <= 20; k++) {
            const out = clip.frame(turnedAt(runs[run](k)), 1, {}, { seconds: k / 24 });
            const col = columns.findIndex(([r, f]) => r === run && f === k);
            if (col < 0) continue;
            small.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(out.data), W, H), 0, 0);
            c.drawImage(small, col * TW, y + LABEL, TW, TH);
          }
        } finally {
          clip.dispose();
        }
      }
      row += 1;
    }
  }
  return sheet.toDataURL('image/jpeg', 0.8).split(',')[1];
}, drafts);
fs.mkdirSync(path.dirname(path.resolve(target)), { recursive: true });
fs.writeFileSync(target, Buffer.from(b64, 'base64'));
console.log(`${target}: ${fs.statSync(target).size} bytes`);
await browser.close();
await site.close();
