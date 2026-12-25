// FX-101, for the builder alone: one shut of the eyes of a draft, drawn by the page's own Session. Not a test, and not kept.
//   node docs/work-orders/FX-101/draw.mjs WEB_FOLDER DRAFT OUT_FOLDER [name=value ...]      (run from the top of the repository)
// WEB_FOLDER is `web`, or a copy of it as it was before. DRAFT is psilocybin, lsd, ketamine, deliriants or dmt. Times are seconds from
// the moment the lids begin to close, or the button is pressed. Values: scene=hillside|room, mode=blink|button, i=intensity, v=version,
// from=-1 to=8 step=0.5 (what is kept), fps=6 (what is drawn; 24 for a flash count), w=480 h=270, warm=1, dim=0.12 (a dark scene).
// OUT_FOLDER gets a JPEG for each step and rows.json: the seconds, the mean colour, the milliseconds and the flash count.
import { serve, launch, openPage } from '../../../web/tests/support.mjs';
import { ready } from '../../../web/tests/pagetools.mjs';
import fs from 'node:fs'; import path from 'node:path';
const HERE = process.cwd();
const [, , tree, draft, out, ...rest] = process.argv;
const o = { i: { psilocybin: 0.5, lsd: 0.5, dmt: 0.95, ketamine: 0.7, deliriants: 0.7 }[draft], v: 0, scene: 'hillside', mode: 'blink', from: -1, to: 8, step: 0.5, fps: 6, w: 480, h: 270, warm: 1, q: 0.9 };
for (const r of rest) { const k = r.slice(0, r.indexOf('=')); const x = r.slice(r.indexOf('=') + 1); o[k] = x !== '' && !Number.isNaN(Number(x)) ? Number(x) : x; }
const site = await serve(path.join(HERE, tree)); const browser = await launch();
const { page, problems } = await openPage(browser, site, {}); page.setDefaultTimeout(600000); await ready(page);
const raw = JSON.parse(fs.readFileSync(path.join(HERE, tree, 'profiles', `${draft}-draft.json`), 'utf8'));
fs.rmSync(path.join(HERE, out), { recursive: true, force: true });
fs.mkdirSync(path.join(HERE, out), { recursive: true });
const rows = [];
await page.exposeFunction('keep', (row, shot) => { rows.push(row); if (shot) fs.writeFileSync(path.join(HERE, out, `${String(rows.length).padStart(4, '0')}.jpg`), Buffer.from(shot.split(',')[1], 'base64')); });
const info = await page.evaluate(async ({ raw, o }) => {
  const { createGpu } = await import('./lib/gpu.js'); const { createApi } = await import('./lib/api.js'); const { Session, picturesReady } = await import('./lib/render.js');
  const { profileValues, closedValues, closedLight } = await import('./lib/profile.js'); const { default: modules } = await import('./effects/index.js');
  const { Schedule, floorGap, firstStart } = await import('./effects/blinks.js'); const { versionSeed } = await import('./lib/seed.js');
  const T = await import('./lib/test-clip.js'); const { FlashCounter } = await import('./lib/flash.js');
  const effects = await (await fetch('./effects.json')).json(); const sounds = await (await fetch('./sound-effects.json')).json();
  const canvas = document.createElement('canvas'); const gpu = createGpu(canvas); const api = createApi({ effects, modules, gpu, soundEffects: sounds });
  const parsed = api.parse(api.versioned(raw, o.v)); const moduleOf = (n) => modules.find((m) => m.name === n);
  const { createRenderer } = await import('./lib/render.js'); const renderer = createRenderer(gpu, moduleOf);
  await picturesReady(parsed, moduleOf);
  const photo = await T.readPhoto(o.scene === 'dark' || o.scene === 'flat' ? 'room' : o.scene);
  const at = parsed.effects.findIndex((u) => u.effect.name === 'blinks');
  const vals0 = profileValues(parsed, o.i, {}, 0, null, null)[at];
  const s = new Schedule(versionSeed(o.v, at, 'blinks')); const first = firstStart(vals0.close, vals0.shut, vals0.first);
  let [n, start] = s.event(0, vals0.every, vals0.uneven, floorGap(vals0.close, vals0.shut), first);
  while (start < 3) { n += 1; s.event(s.starts[s.starts.length - 1] + 1, vals0.every, vals0.uneven, floorGap(vals0.close, vals0.shut), first); start = s.starts[n]; }
  if (o.mode !== 'blink') { start = o.press ?? 3; }
  const session = new Session(renderer, o.w, o.h, parsed.effects.map((u) => u.effect), undefined, parsed.closed ?? null, o.v); session.waited = true;
  const frames = new Map(); const counter = new FlashCounter(); const counterIn = new FlashCounter();
  const frameOf = (sec) => { const t = sec % 10; const d = T.frameAt(photo, o.w, o.h, 'test-video', t); if (o.dim) for (let i = 0; i < d.length; i++) if (i % 4 !== 3) d[i] *= o.dim; return new ImageData(d, o.w, o.h); };
  const from = start - Math.max(o.warm, -o.from); const N = Math.round((o.to + Math.max(o.warm, -o.from)) * o.fps); let k = 0; const every = Math.round(o.step * o.fps);
  const RAMP = 0.25; let worst = 0;
  const { default: blinks } = await import('./effects/blinks.js');
  for (let f = 0; f <= N; f++) {
    const sec = from + f / o.fps; const rel = sec - start; const clock = o.mode === 'button' && at >= 0 ? sec : sec;
    let values = profileValues(parsed, o.i, {}, sec, null, null);
    let eyes = null;
    if (o.mode === 'button') { if (at >= 0) { values = values.slice(); values[at] = { ...values[at], closed: 0 }; }
      const hold = o.hold ?? 99; if (rel >= 0 && rel < hold) eyes = { p: Math.min(1, rel / RAMP), since: Math.max(0, rel - RAMP), seconds: 100 + rel, press: 0 };
      else if (rel >= hold) { const gone = rel - hold; const l = parsed.closed?.linger ?? 0; const p = Math.max(0, 1 - gone / RAMP); if (p > 0 || gone < l) eyes = { p, since: hold - RAMP, seconds: 100 + rel, press: 0, from: 1, gone }; } }
    const image = frameOf(sec); const t0 = performance.now();
    const out = session.frame(image, values, { index: f, seconds: sec, repeat: false }, { blocks: true, closedValues: parsed.closed ? closedValues(parsed, o.i, sec, null, null) : null, light: parsed.closed ? closedLight(parsed, o.i) : null, eyes, intensity: o.i, read: true });
    const ms = performance.now() - t0;
    counter.push(out.blocks, sec);
    let shot = null; const want = rel >= o.from - 1e-6 && Math.abs(((rel - o.from) / o.step) - Math.round((rel - o.from) / o.step)) < 0.5 / every;
    if (want) shot = canvas.toDataURL('image/jpeg', o.q);
    let m = [0, 0, 0]; for (let i = 0; i < out.data.length; i += 4) { m[0] += out.data[i]; m[1] += out.data[i + 1]; m[2] += out.data[i + 2]; } m = m.map((x) => x / (out.data.length / 4));
    if (want || o.all) await window.keep({ rel, sec, w: out.w, m, ms, blocks: o.blocks ? Array.from(out.blocks.output) : undefined }, shot);
  }
  return { start, close: vals0.close, shut: vals0.shut, count: counter.worst ?? null };
}, { raw, o });
fs.writeFileSync(path.join(HERE, out, 'rows.json'), JSON.stringify({ info, rows, o }));
console.log(out, JSON.stringify(info).slice(0, 600), rows.length, 'shots; ms mean', (rows.reduce((a, r) => a + r.ms, 0) / rows.length).toFixed(0), 'problems', JSON.stringify(problems));
await browser.close(); await site.close();
