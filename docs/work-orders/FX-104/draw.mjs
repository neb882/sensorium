// FX-104, for the builder alone: a course of the ketamine draft, drawn by the page's own clip function. Not a test, and not kept.
//   node docs/work-orders/FX-104/draw.mjs WEB_FOLDER OUT_FOLDER [name=value ...]      (run from the top of the repository)
// WEB_FOLDER is `web`, or a copy of it as it was before. Values: scene=hillside|room|moss, or the path of a picture; i=intensity, v=version,
// rise=10 hold=10 fall=10 (seconds), from=0 to=30, step=1 (what is kept), fps=6 (what is drawn; 24 for a flash count), w=640 h=360, still=1 (the photo does not move),
// drop=NAME,NAME (effects left out), only=NAME,NAME, profile=PATH, set=EFFECT.PARAM:VALUE,... , q=0.9.
// OUT_FOLDER gets a JPEG for each step and rows.json: the seconds, the intensity, the milliseconds and the flash count.
import { serve, launch, openPage } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';
import fs from 'node:fs'; import path from 'node:path';
const [, , tree, out, ...rest] = process.argv;
const o = { i: 0.7, v: 0, scene: 'hillside', rise: 10, hold: 10, fall: 10, from: 0, to: null, step: 1, fps: 6, w: 640, h: 360, q: 0.9, still: 0, drop: '', only: '', set: '', draft: 'ketamine' };
for (const r of rest) { const k = r.slice(0, r.indexOf('=')); const x = r.slice(r.indexOf('=') + 1); o[k] = x !== '' && !Number.isNaN(Number(x)) ? Number(x) : x; }
const web = path.resolve(tree), to = path.resolve(out);
const raw = JSON.parse(fs.readFileSync(o.profile ? path.resolve(o.profile) : path.join(web, 'profiles', `${o.draft}-draft.json`), 'utf8'));
let picture = null;
if (!['hillside', 'room', 'moss'].includes(o.scene)) picture = fs.readFileSync(path.resolve(o.scene)).toString('base64');
fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true });
const site = await serve(web); const browser = await launch();
const { page, problems } = await openPage(browser, site, {}); page.setDefaultTimeout(3600000); await ready(page);
const rows = [];
await page.exposeFunction('keep', (row, shot) => { rows.push(row); if (shot) fs.writeFileSync(path.join(to, `${String(rows.length).padStart(4, '0')}.jpg`), Buffer.from(shot.split(',')[1], 'base64')); });
const info = await page.evaluate(async ({ raw, o, picture }) => {
  const T = await import('./lib/test-clip.js'); const { FlashCounter } = await import('./lib/flash.js'); const { course } = await import('./lib/profile.js');
  const { decodePicture } = await import('./lib/image.js');
  const drop = o.drop ? String(o.drop).split(',') : [], only = o.only ? String(o.only).split(',') : null;
  // Left out in place, so that the seeds of the others stay: each strength is held at 0 by an empty list of parameters.
  for (const e of raw.effects) if (drop.includes(e.effect) || (only && !only.includes(e.effect))) e.params = {};
  if (raw.choices) for (const c of raw.choices) for (const p of c.options) if (p.set) p.set = p.set.filter((s) => !(drop.includes(s.effect) || (only && !only.includes(s.effect))));
  for (const s of o.set ? String(o.set).split(';') : []) { const [name, value] = s.split(':'); const [e, p] = name.split('.'); raw.effects.find((x) => x.effect === e).params[p] = JSON.parse(value); }
  if (raw.choices) for (const c of raw.choices) for (const p of c.options) if (p.set && !p.set.length) delete p.set;
  const photo = picture ? await decodePicture(new Blob([Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))])) : await T.readPhoto(o.scene);
  const clip = window.sensorium.clip(raw, { allowFlicker: true, blocks: true, version: o.v }); if (clip.ready) await clip.ready();
  const canvas = document.createElement('canvas'); canvas.width = o.w; canvas.height = o.h; const ctx = canvas.getContext('2d');
  const counter = new FlashCounter(); const length = o.rise + o.hold + o.fall; const to = o.to ?? length;
  const N = Math.round((to - o.from) * o.fps), every = Math.max(1, Math.round(o.step * o.fps));
  for (let f = 0; f <= N; f++) {
    const sec = o.from + f / o.fps; const at = Math.min(sec, length - 1e-6);
    const now = o.rise || o.fall ? course(o.i, at, { rise: o.rise, fall: o.fall, length }) : o.i;
    const image = new ImageData(T.frameAt(photo, o.w, o.h, 'test-video', o.still ? 0 : sec % 10), o.w, o.h);
    const t0 = performance.now(); const drawn = clip.frame(image, now, {}, { seconds: sec }); const ms = performance.now() - t0;
    counter.push(drawn.blocks, sec);
    let shot = null; if (f % every === 0) { ctx.putImageData(drawn, 0, 0); shot = canvas.toDataURL('image/jpeg', o.q); }
    if (shot) await window.keep({ sec, now, ms }, shot);
  }
  return { count: counter.worst ?? null };
}, { raw, o, picture });
fs.writeFileSync(path.join(to, 'rows.json'), JSON.stringify({ info, rows, o }));
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
console.log(out, 'flash', JSON.stringify(info.count?.output ?? info.count).slice(0, 200), rows.length, 'shots; ms median', ms[ms.length >> 1]?.toFixed(0), 'problems', JSON.stringify(problems));
await browser.close(); await site.close();
