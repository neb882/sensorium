// FX-60's look: the DMT draft at intensity 1 over the page's sample picture (web/sample.png, 256 by 192, drawn three times
// larger so that a cell is big enough to read), with the wheel's form forced, drawn by the page's own API. The form is
// forced by a wrapper round the page's GPU that sets the shader's `uWheelForm` in every pass of geometry's drawing; the
// module itself is not changed. The frames are at a stay of the wheel alone, before the hold (`sinceTop` -3), in each of
// three worlds (the seed's), at two moments (`seconds` 30 and 47.3), and with the pods in the first world beside them.
// Run from the repository's top folder:
//   node docs/reports/FX-60/look.mjs out/fx60-look
// and then `uv run python docs/reports/FX-60/sheet.py out/fx60-look docs/reports/FX-60`.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';
import { worldOf, WHEEL_FORMS } from '../../../web/effects/geometry.js';

const out = process.argv[2] ?? 'out/fx60-look';
fs.mkdirSync(out, { recursive: true });
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8'));
/** The worlds each form is drawn in on its sheet: three in which it has a share. */
const SHEETS = { eyes: ['cold', 'neon', 'ember'], petals: ['ember', 'gold', 'cold'], tiles: ['neon', 'cold', 'rainbow'] };
const MOMENTS = [30, 47.3];
/** The first seed from 1 whose world is `name`. */
const seedOf = (name) => {
  let seed = 1;
  while (worldOf(seed).name !== name) seed += 1;
  return seed;
};

const site = await serve();
const browser = await launch();
const session = await openPage(browser, site);
await ready(session.page);
const b64 = fs.readFileSync(path.join(ROOT, 'web/sample.png')).toString('base64');
const draw = (form, seed, seconds) =>
  session.page.evaluate(async ({ b64, profile, form, seed, seconds }) => {
    window.fx60apis ??= {};
    if (!window.fx60apis[form]) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const modules = (await import('./effects/index.js')).default.map((m) =>
        m.name === 'geometry'
          ? {
              ...m,
              create: (gpu, options) =>
                m.create({ ...gpu, pass: (p) => gpu.pass('uWheelForm' in (p.uniforms ?? {}) ? { ...p, uniforms: { ...p.uniforms, uWheelForm: form } } : p) }, options),
            }
          : m,
      );
      const effects = await (await fetch('effects.json')).json();
      window.fx60apis[form] = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
    }
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = 3 * bitmap.width;
    canvas.height = 3 * bitmap.height;
    const cx = canvas.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = cx.getImageData(0, 0, canvas.width, canvas.height);
    const place = profile.effects.findIndex((use) => use.effect === 'geometry');
    const seeds = profile.effects.map((_, i) => (i === place ? seed : 1000 + i));
    const got = await window.fx60apis[form].public.render(image, profile, 1, undefined, { seconds, sinceTop: -3, topLasts: 120, seeds, allowFlicker: true });
    cx.putImageData(got, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1];
  }, { b64, profile: draft, form, seed, seconds });

const list = [];
for (const [name, worlds] of Object.entries(SHEETS)) {
  const form = WHEEL_FORMS.indexOf(name);
  const columns = [...worlds.map((world) => ({ world, form, label: name })), { world: worlds[0], form: 0, label: 'pods' }];
  for (const [row, seconds] of MOMENTS.entries()) {
    for (const [column, c] of columns.entries()) {
      const seed = seedOf(c.world);
      const file = `${name}-r${row}-c${column}.png`;
      fs.writeFileSync(path.join(out, file), Buffer.from(await draw(c.form, seed, seconds), 'base64'));
      list.push({ sheet: name, row, column, file, world: c.world, seed, form: c.label, seconds });
      console.log(`${name}: ${c.label} in ${c.world} (seed ${seed}) at ${seconds} s`);
    }
  }
}
fs.writeFileSync(path.join(out, 'list.json'), JSON.stringify(list, null, 1));
console.log(session.problems.length ? `problems: ${JSON.stringify(session.problems)}` : 'no problems in the page');
await browser.close();
await site.close();
