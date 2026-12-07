// FX-53's look: draws the room (out/scenes/room.png from tools/scenes.py, at 960 by 540) through apparitions alone, per job,
// and writes each frame as PNG. Run from the repository's top folder.
// node out/fx53/draw.mjs jobs.json outdir  -- jobs: [{ name, values, seed, times, overrides? }]
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';
const [jobsFile, outDir] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile));
fs.mkdirSync(outDir, { recursive: true });
const site = await serve();
const browser = await launch();
const session = await openPage(browser, site);
await ready(session.page);
const b64 = fs.readFileSync('out/scenes/room.png').toString('base64');
const result = [];
for (const job of jobs) {
  const got = await session.page.evaluate(async ({ b64, job }) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = 960; canvas.height = 540;
    const cx = canvas.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(bitmap, 0, 0, 960, 540);
    const image = cx.getImageData(0, 0, 960, 540);
    const tools = await import('./effects/apparitions.js');
    const kinds = tools.KINDS;
    const params = Object.fromEntries(Object.entries(job.values).map(([n, v]) => [n, kinds.includes(n) ? [[0, 0], [1, v]] : [[0, v]]]));
    const profile = { format: 1, name: 'fx53-look', class: 'test', about: 'Made by a tool.', effects: [{ effect: 'apparitions', standing: 'guessed', source: 'For a look.', params }] };
    const clip = window.sensorium.clip(profile, { seeds: [job.seed] });
    const frames = [];
    try {
      job.times.forEach((t, i) => {
        const d = clip.frame(image, 1, (job.overrides && job.overrides[i]) || {}, { seconds: t });
        cx.putImageData(d, 0, 0);
        frames.push({ png: canvas.toDataURL('image/png').split(',')[1], placed: tools.seen.placed.map((p) => ({ ...p })) });
      });
    } finally { clip.dispose(); }
    return frames;
  }, { b64, job });
  got.forEach((f, i) => fs.writeFileSync(path.join(outDir, `${job.name}-${String(i).padStart(2, '0')}.png`), Buffer.from(f.png, 'base64')));
  result.push({ name: job.name, times: job.times, placed: got.map((f) => f.placed) });
}
fs.writeFileSync(path.join(outDir, 'placed.json'), JSON.stringify(result, null, 1));
await browser.close();
await site.close();
