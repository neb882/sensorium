// A tool, not a test (FX-61): draws the sheets of the look at peripheral-information-misinterpretation, from
// tools/fx48_look.mjs. Each picture is repeated as a still clip at 24 frames a second and drawn through the page's clip,
// frame by frame in order; the moments are found from the misreadings' starts (`startsOf` of the module), and the module's
// `seen.drawn` says which misreading each frame drew. JPEG sheets, each made under 400,000 bytes.
//
//   node tools/fx61_look.mjs alone SCENE.png LABEL OUT.jpg     the effect alone at amount 0.8 and every 4, seed 7: a row
//       for a figure (legs 0) and one for a spider (legs 1), eight frames 0.5 seconds apart from half a second before
//       the start of the first misreading that is drawn, then the middle of its hold with the clear ellipse drawn on it
//       as a thin line, then that frame's shape cut out and made twice as large.
//   node tools/fx61_look.mjs draft OUT.jpg SCENE.png...          the deliriant draft with the effect written into a copy
//       of it, immediately before `apparitions`, at intensity 1, version 0: a row a scene, the middle of the hold of
//       each of the first four misreadings drawn, then the first of them cut out and made twice as large.
//
// The scenes are tools/scenes.py's (`uv run python tools/scenes.py out/scenes`).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, openPage, readPng } from '../web/tests/support.mjs';
import { ready, pictureArgs } from '../web/tests/pagetools.mjs';

const NAME = 'peripheral-information-misinterpretation';
const FPS = 24;
const LIMIT = 400000;
const [mode, ...rest] = process.argv.slice(2);

/** The draft with the effect's entry put in immediately before `apparitions` in its open list. */
function draftWithEffect() {
  const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
  const at = draft.effects.findIndex((e) => e.effect === 'apparitions');
  draft.effects.splice(at, 0, {
    effect: NAME,
    standing: 'guessed',
    source: 'FX-61 look: the entry the order gives.',
    params: { amount: [[0, 0], [0.35, 0], [0.6, 0.5], [1, 0.8]], every: [[0, 14], [1, 7]] },
  });
  return { draft, place: at };
}

let jobs;
let outFile;
if (mode === 'alone') {
  const [scene, label, out] = rest;
  outFile = out;
  const profile = (legs) => ({
    format: 1, name: 'fx61-look', class: 'test', about: 'Made by the look tool.',
    effects: [{ effect: NAME, standing: 'guessed', source: 'For a look.', params: { amount: [[0, 0], [1, 0.8]], every: [[0, 4], [1, 4]], legs: [[0, legs], [1, legs]] } }],
  });
  jobs = { mode, label, rows: [{ label: `${label}, a figure`, profile: profile(0) }, { label: `${label}, a spider`, profile: profile(1) }], scenes: [scene], seed: 7, values: { every: 4, hold: 1.8, snap: 0.2, clear: 0.5 } };
} else if (mode === 'draft') {
  const [out, ...scenes] = rest;
  outFile = out;
  const { draft, place } = draftWithEffect();
  // At intensity 1: every 7, the rest at their defaults.
  jobs = { mode, rows: scenes.map((s) => ({ label: path.basename(s, '.png'), profile: draft })), scenes, place, values: { every: 7, hold: 1.8, snap: 0.2, clear: 0.5 } };
} else {
  console.error('usage: node tools/fx61_look.mjs alone SCENE.png LABEL OUT.jpg | draft OUT.jpg SCENE.png...');
  process.exit(2);
}
const pictures = Object.fromEntries(jobs.scenes.map((s) => [s, pictureArgs(readPng(path.resolve(ROOT, s)))]));

const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(3600000);
  await ready(page);
  const result = await page.evaluate(async ({ jobs, pictures, NAME, FPS, LIMIT }) => {
    const tools = await import('./effects/peripheral-information-misinterpretation.js');
    const { versionSeed } = await import('./lib/seed.js');
    const images = {};
    for (const [k, p] of Object.entries(pictures)) images[k] = new ImageData(Uint8ClampedArray.from(atob(p.base64), (c) => c.charCodeAt(0)), p.width, p.height);
    const toCanvas = (image) => {
      const c = document.createElement('canvas');
      c.width = image.width; c.height = image.height;
      c.getContext('2d').putImageData(image, 0, 0);
      return c;
    };
    const { every, hold, snap, clear } = jobs.values;
    const seed = jobs.mode === 'alone' ? jobs.seed : versionSeed(0, jobs.place, NAME);
    const starts = tools.startsOf(seed, { every, hold, snap }, 60);
    const notes = [];
    const rows = [];
    for (const [ri, row] of jobs.rows.entries()) {
      const image = images[jobs.mode === 'alone' ? jobs.scenes[0] : jobs.scenes[ri]];
      const clip = window.sensorium.clip(row.profile, jobs.mode === 'alone' ? { allowFlicker: true, seeds: [seed] } : { allowFlicker: true, version: 0 });
      const cells = [];
      try {
        // Draw in order up to the moments wanted; keep the frames at those moments.
        const drawnAt = new Map(); // misreading number -> seen at the middle of its hold
        let found = []; // the misreadings drawn, in order, with the frame of the middle of their hold
        const until = jobs.mode === 'alone' ? 20 : 45;
        const middles = starts.map((s) => s + 1 + hold / 2);
        const keep = new Map();
        for (let i = 0; i <= until * FPS; i++) {
          const seconds = i / FPS;
          const frame = clip.frame(image, 1, {}, { seconds });
          const seen = tools.seen.drawn && { ...tools.seen.drawn };
          const m = middles.findIndex((t) => Math.abs(t * FPS - i) < 0.5);
          if (m >= 0 && seen && seen.envelope > 0 && !drawnAt.has(seen.number)) {
            drawnAt.set(seen.number, { ...seen, frame: i });
            found.push(seen.number);
          }
          // The alone sheet keeps the eight frames 0.5 seconds apart round each start, and the middle of each hold.
          if (jobs.mode === 'alone' ? starts.some((t) => { const k = i - Math.round((t - 0.5) * FPS); return k >= 0 && k <= 7 * (FPS / 2) && k % (FPS / 2) === 0; }) || m >= 0 : m >= 0) keep.set(i, { canvas: toCanvas(frame), seen });
          if (jobs.mode === 'draft' && found.length >= 4) break;
          if (jobs.mode === 'alone' && found.length >= 1 && i > drawnAt.get(found[0]).frame + 2 * FPS) break;
        }
        if (found.length === 0) {
          notes.push(`${row.label}: no misreading was drawn up to ${until} seconds`);
          rows.push({ label: row.label, cells: [] });
          continue;
        }
        const first = drawnAt.get(found[0]);
        if (jobs.mode === 'alone') {
          const begin = Math.round((first.start - 0.5) * FPS);
          for (let k = 0; k < 8; k++) {
            const i = begin + k * (FPS / 2);
            const kept = keep.get(i);
            cells.push({ canvas: kept.canvas, label: `${(i / FPS).toFixed(1)} s` });
          }
          notes.push(`${row.label}: misreading ${first.number} from ${first.start.toFixed(2)} s, window at (${first.x.toFixed(0)}, ${first.y.toFixed(0)}), side ${first.s}, a ${first.kind}`);
        } else {
          for (const n of found.slice(0, 4)) {
            const d = drawnAt.get(n);
            cells.push({ canvas: keep.get(d.frame).canvas, label: `${(d.frame / FPS).toFixed(1)} s, a ${d.kind}` });
            notes.push(`${row.label}: misreading ${n} from ${d.start.toFixed(2)} s, window at (${d.x.toFixed(0)}, ${d.y.toFixed(0)}), side ${d.s}, a ${d.kind}, envelope ${d.envelope.toFixed(2)}`);
          }
        }
        // The middle of the first hold with the ellipse, and its shape cut out at twice the size.
        const mid = keep.get(first.frame).canvas;
        const ring = document.createElement('canvas');
        ring.width = mid.width; ring.height = mid.height;
        const g = ring.getContext('2d');
        g.drawImage(mid, 0, 0);
        g.strokeStyle = 'rgba(255, 220, 0, 0.9)'; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(mid.width / 2, mid.height / 2, (clear * mid.width) / 2, (clear * mid.height) / 2, 0, 0, 2 * Math.PI); g.stroke();
        cells.push({ canvas: ring, label: `${(first.frame / FPS).toFixed(1)} s, the clear ellipse` });
        const side = Math.min(2.6 * first.s, mid.height);
        const cut = document.createElement('canvas');
        cut.width = mid.width; cut.height = mid.height;
        const cg = cut.getContext('2d');
        cg.fillStyle = '#000'; cg.fillRect(0, 0, cut.width, cut.height);
        const sx = Math.min(Math.max(first.x - side / 2, 0), mid.width - side);
        const sy = Math.min(Math.max(first.y - side / 2, 0), mid.height - side);
        const scale = cut.height / side;
        cg.drawImage(mid, sx, sy, side, side, (cut.width - side * scale) / 2, 0, side * scale, side * scale);
        cells.push({ canvas: cut, label: `cut out, ${scale.toFixed(1)} times` });
      } finally {
        clip.dispose();
      }
      rows.push({ label: row.label, cells });
    }
    // The sheet.
    const tw = 320;
    const th = 180;
    const columns = Math.max(...rows.map((r) => r.cells.length), 1);
    const sheet = document.createElement('canvas');
    sheet.width = columns * tw; sheet.height = rows.length * (th + 18);
    const g = sheet.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, sheet.width, sheet.height);
    for (const [ri, row] of rows.entries()) for (const [ci, cell] of row.cells.entries()) {
      const x = ci * tw, y = ri * (th + 18);
      g.drawImage(cell.canvas, x, y + 18, tw, th);
      g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(`${row.label}: ${cell.label}`, x + 4, y + 13);
    }
    let quality = 0.85;
    let url = sheet.toDataURL('image/jpeg', quality);
    while (url.length * 0.75 > LIMIT && quality > 0.3) { quality -= 0.05; url = sheet.toDataURL('image/jpeg', quality); }
    return { url, notes, quality };
  }, { jobs, pictures, NAME, FPS, LIMIT });
  fs.writeFileSync(outFile, Buffer.from(result.url.split(',')[1], 'base64'));
  for (const n of result.notes) console.log(n);
  console.log('wrote', outFile, fs.statSync(outFile).size, 'bytes at quality', result.quality.toFixed(2));
} finally {
  await browser.close();
  await site.close();
}
