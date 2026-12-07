// A tool, not a test (FX-62): the look at object alteration. It draws one clip's frames in order through the page's clip,
// as the page does, over the scenes `room`, `forest` and `moss` of tools/scenes.py (each repeated as a still clip at 24
// frames a second), and writes one JPEG sheet a scene and a profile into the folder given:
//   - `test-<scene>.jpg`: a test profile of the effect at `amount` 1 and `keep` 0 with `blinks` after it (`every` 4,
//     `uneven` 0, `close` 0.3, `shut` 0.5, `closed` 1, `lids` 1), a row for each of the second, third and fourth blinks;
//   - `draft-<scene>.jpg`: a copy of web/profiles/deliriants-draft.json with the effect written in before `apparitions`
//     (`amount` [[0, 0], [0.3, 0], [0.6, 0.6], [1, 1]], the rest at their defaults), at intensity 1, its own blinks, a row
//     for each of the second and third blinks.
// Each row: the last fully open frame before the blink, the first fully open frame after it, that frame again with the new
// spell's patches outlined (the core, 1 half-side, solid; the zone, 1.6 half-sides, dashed), and the difference of the two
// frames times 4.
// Usage: node tools/fx62_look.mjs OUT_FOLDER [--only room,forest,moss] [--profiles test,draft] [--width 400] [--quality 0.8]
// (--width is a cell's width in the sheet; 640 is the scenes' own.)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, openPage, readPng, uv } from '../web/tests/support.mjs';
import { ready, pictureArgs } from '../web/tests/pagetools.mjs';

const args = process.argv.slice(2);
const out = path.resolve(args[0] ?? 'out/fx62');
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args[i + 1].split(',');
};
const SCENES = option('only', ['room', 'forest', 'moss']);
const PROFILES = option('profiles', ['test', 'draft']);
const WIDTH = Number(option('width', ['400'])[0]);
const QUALITY = Number(option('quality', ['0.8'])[0]);
fs.mkdirSync(out, { recursive: true });

// tools/scenes.py writes only to a folder inside the repository: one under out/, which git ignores.
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const folder = fs.mkdtempSync(path.join(ROOT, 'out', 'fx62-scenes-'));
uv(['python', 'tools/scenes.py', folder]);
const pictures = Object.fromEntries(SCENES.map((name) => [name, pictureArgs(readPng(path.join(folder, `${name}.png`)))]));
fs.rmSync(folder, { recursive: true, force: true });

const TEST = {
  format: 1,
  name: 'fx62-look',
  class: 'test',
  about: 'Made by tools/fx62_look.mjs.',
  effects: [
    { effect: 'object-alteration', standing: 'guessed', source: 'FX-62 look.', params: { amount: [[0, 0], [1, 1]], keep: [[0, 0]] } },
    { effect: 'blinks', standing: 'guessed', source: 'FX-62 look.', params: { closed: [[0, 0], [1, 1]], every: [[0, 4]], uneven: [[0, 0]], close: [[0, 0.3]], shut: [[0, 0.5]], lids: [[0, 1]] } },
  ],
};
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
const at = draft.effects.findIndex((e) => e.effect === 'apparitions');
draft.effects.splice(at, 0, { effect: 'object-alteration', standing: 'guessed', source: 'FX-62 look.', params: { amount: [[0, 0], [0.3, 0], [0.6, 0.6], [1, 1]] } });
const jobs = { test: { profile: TEST, spells: [1, 2, 3] }, draft: { profile: draft, spells: [1, 2] } };

const site = await serve();
const browser = await launch();
try {
  const { page, problems } = await openPage(browser, site);
  page.setDefaultTimeout(3600000);
  await ready(page);
  for (const kind of PROFILES) {
    for (const scene of SCENES) {
      const url = await page.evaluate(async ({ picture, profile, spells, label, width, quality }) => {
        const tools = await import('./effects/object-alteration.js');
        const image = new ImageData(Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0)), picture.width, picture.height);
        const clip = window.sensorium.clip(profile, { allowFlicker: true });
        const rows = [];
        let before = null; // the last fully open frame, { data, spell }
        let wanted = null; // the spell whose first open frame is awaited, with the frame before it
        const last = Math.max(...spells);
        try {
          for (let i = 0; i < 24 * 120; i++) {
            const frame = clip.frame(image, 1, {}, { seconds: i / 24 });
            const { shut, spell } = tools.seen;
            if (wanted && shut === 0 && spell === wanted.spell) {
              rows.push({ spell, before: wanted.before, after: frame.data.slice(), patches: tools.seen.patches.map((p) => ({ ...p })), seconds: i / 24 });
              wanted = null;
              if (spell >= last) break;
            }
            if (shut > 0 && before && spell !== before.spell && spells.includes(spell) && !wanted) wanted = { spell, before: before.data };
            if (shut === 0) before = { data: frame.data.slice(), spell };
          }
        } finally {
          clip.dispose();
        }
        const tw = width;
        const th = Math.round((tw * image.height) / image.width);
        const sheet = document.createElement('canvas');
        sheet.width = 4 * tw;
        sheet.height = rows.length * (th + 18) + 18;
        const g = sheet.getContext('2d');
        g.fillStyle = '#000';
        g.fillRect(0, 0, sheet.width, sheet.height);
        g.fillStyle = '#fff';
        g.font = '13px sans-serif';
        g.fillText(label, 4, 13);
        const put = (data, x, y) => {
          const full = document.createElement('canvas');
          full.width = image.width;
          full.height = image.height;
          full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data), image.width, image.height), 0, 0);
          g.drawImage(full, x, y, tw, th);
        };
        const k = tw / image.width;
        rows.forEach((row, r) => {
          const y = 18 + r * (th + 18);
          g.fillStyle = '#fff';
          g.fillText(`blink ${row.spell + 1}: before`, 4, y + 13);
          g.fillText(`after (${row.seconds.toFixed(2)} s)`, tw + 4, y + 13);
          g.fillText(`after, ${row.patches.length} patches outlined`, 2 * tw + 4, y + 13);
          g.fillText('after less before, times 4', 3 * tw + 4, y + 13);
          put(row.before, 0, y + 18);
          put(row.after, tw, y + 18);
          put(row.after, 2 * tw, y + 18);
          const diff = new Uint8ClampedArray(row.after.length);
          for (let i = 0; i < diff.length; i += 4) {
            for (let c = 0; c < 3; c++) diff[i + c] = 128 + 4 * (row.after[i + c] - row.before[i + c]);
            diff[i + 3] = 255;
          }
          put(diff, 3 * tw, y + 18);
          for (const p of row.patches) {
            const cx = 2 * tw + (p.x + 0.5) * k;
            const cy = y + 18 + (p.y + 0.5) * k;
            g.strokeStyle = '#ff0';
            g.lineWidth = 1.5;
            g.setLineDash([]);
            g.beginPath();
            g.arc(cx, cy, p.h * k, 0, 2 * Math.PI);
            g.stroke();
            g.setLineDash([4, 4]);
            g.beginPath();
            g.arc(cx, cy, 1.6 * p.h * k, 0, 2 * Math.PI);
            g.stroke();
            g.setLineDash([]);
            g.fillStyle = '#ff0';
            g.fillText(`${p.tilt.toFixed(1)}°, ${p.axis ? 'down' : 'across'} ${(100 * p.stretch).toFixed(1)}%, (${p.dx.toFixed(0)}, ${p.dy.toFixed(0)}) px`, cx - p.h * k, cy + 1.6 * p.h * k + 12);
          }
        });
        return sheet.toDataURL('image/jpeg', quality);
      }, { width: WIDTH, quality: QUALITY, picture: pictures[scene], profile: jobs[kind].profile, spells: jobs[kind].spells, label: `FX-62, ${kind === 'test' ? 'the test profile (amount 1, keep 0, blinks every 4 s)' : 'the deliriant draft with object-alteration written in, intensity 1'}, over ${scene}` });
      const file = path.join(out, `${kind}-${scene}.jpg`);
      fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      console.log('wrote', path.relative(ROOT, file), fs.statSync(file).size, 'bytes');
    }
  }
  if (problems.length) console.log('page problems:', problems);
} finally {
  await browser.close();
  await site.close();
}
