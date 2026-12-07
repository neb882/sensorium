// Step 2 of making a set that has a side only the page draws (WB-44): opens the test browser, reads the set (step 1 of
// `make_set.py` must have written it, its copies and its parity frame), counts each page-only side in both scenes through
// `countClip` and writes the figures, `{ scene: { side: { output, input } } }`, to a JSON file. Prints each clip's time.
//
//   node web/tests/page_figures.mjs NAME FIGURES.json [--sheet SHEET.jpg]
//   uv run web/tests/make_set.py --set NAME --page FIGURES.json
//
// With `--sheet FILE` it also writes one picture for a person to look at: the page's draw of each of the five sides at the
// parity second of `rise`, each tile labelled with its side, and the set's parity frame beside them.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { setUpCounting } from './ratetools.mjs';

const [name, figuresFile, ...rest] = process.argv.slice(2);
if (!name || !figuresFile) {
  console.error('usage: node web/tests/page_figures.mjs NAME FIGURES.json [--sheet SHEET.jpg]');
  process.exit(2);
}
const sheetFile = rest[0] === '--sheet' ? rest[1] : null;
const setFile = path.join(ROOT, 'web/rate/sets', `${name}.json`);
const set = JSON.parse(fs.readFileSync(setFile, 'utf8'));
const prototypes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/prototypes.json'), 'utf8'));
// FX-55: an effect whose module says `follows` or `dims` is drawn by the page alone on a moving scene, as a prototype is.
const modules = (await import('../effects/index.js')).default;
const pageDrawn = new Set([...prototypes, ...modules.filter((m) => m.follows === true || m.dims === true).map((m) => m.name)]);
const copies = setFile.replace(/\.json$/, '');

// A side is page only when its profile, less its `without` list, names a prototype or an effect that follows or dims.
const pageOnly = Object.entries(set.sides).filter(([, side]) => {
  if (side.profile === null) return false;
  const data = JSON.parse(fs.readFileSync(path.join(copies, `${side.profile}.json`), 'utf8'));
  return data.effects.some((use) => pageDrawn.has(use.effect) && !(side.without ?? []).includes(use.effect));
}).map(([id]) => id);

const site = await serve();
const browser = await launch();
try {
  const { page, problems } = await openPage(browser, site);
  await ready(page);
  await setUpCounting(page, `rate/sets/${name}.json`);
  const figures = {};
  for (const scene of set.scenes) {
    figures[scene] = {};
    for (const side of pageOnly) {
      const done = await page.evaluate(async ({ scene, side }) => {
        const { sitting, counting, loaded } = window.__rate;
        const made = await sitting.countClip(counting.api, loaded.photo, loaded.set, scene, side, { profiles: loaded.profiles, allowFlicker: true });
        return { output: made.output, input: made.input, ms: made.ms, record: made.record, refused: made.refused };
      }, { scene, side });
      console.log(`${scene} ${side}: output ${done.output}, input ${done.input}, ${Math.round(done.ms / 1000)} s`);
      figures[scene][side] = { output: done.output, input: done.input };
    }
  }
  fs.writeFileSync(figuresFile, JSON.stringify(figures, null, 2) + '\n');
  if (sheetFile) {
    const url = await page.evaluate(async () => {
      const { sitting, counting, loaded } = window.__rate;
      const { set, photo, profiles, parity } = loaded;
      const [w, h] = set.size;
      const i = Math.round(set.parity.seconds * set.fps);
      const image = sitting.sceneFrame(photo, set, set.parity.scene, i);
      const tiles = [];
      for (const side of Object.keys(set.sides)) {
        const drawn = await counting.api.render(image, sitting.sideProfile(set, side, profiles), sitting.sideIntensity(set, side), {}, { seconds: i / set.fps, seeds: sitting.sideSeeds(set, side, profiles), allowFlicker: true });
        tiles.push([side, new ImageData(new Uint8ClampedArray(drawn.data), w, h)]);
      }
      tiles.push([`parity frame (Python, ${(set.parity.without ?? []).length ? 'without ' + set.parity.without.join(', ') : 'whole profile'})`, parity]);
      const canvas = document.createElement('canvas');
      canvas.width = w * 3;
      canvas.height = (h + 22) * 2;
      const context = canvas.getContext('2d');
      context.fillStyle = '#222';
      context.fillRect(0, 0, canvas.width, canvas.height);
      tiles.forEach(([label, data], n) => {
        const x = (n % 3) * w;
        const y = Math.floor(n / 3) * (h + 22);
        context.putImageData(data, x, y + 22);
        context.fillStyle = '#fff';
        context.font = '15px sans-serif';
        context.fillText(label, x + 6, y + 16);
      });
      return canvas.toDataURL('image/jpeg', 0.85);
    });
    fs.mkdirSync(path.dirname(sheetFile), { recursive: true });
    fs.writeFileSync(sheetFile, Buffer.from(url.split(',')[1], 'base64'));
  }
  if (problems.length) console.error(problems.join('\n'));
} finally {
  await browser.close();
  await site.close();
}
