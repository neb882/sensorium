// How much the two patterns of LSD jump on a clip held in the hand (DR-23, step 5). Each frame is drawn as the page draws it in a course (rise 10,
// fall 10, length 30), with `settle` and the follow, by `surface-relief` and `surface-geometry` alone, and each block of 20 pixels is compared with the
// same place of the scene a frame ago. Two seconds from second 10 of the course, over the clip from second 28.
//
//   node docs/work-orders/DR-23/move.mjs ROOT OUT CLIP.mp4 [levels] [versions]
//   node docs/work-orders/DR-23/move.mjs . out/move out/clips/room.mp4 0.5,0.6,0.75,1 0,1,2
//
// ROOT is the checkout whose page is drawn: this one, or a worktree of `main` for today's page. The clip is the National Park Service's room
// (docs/reports/look-room.md has its address): it stays in out/. Writes every frame, and prints for each level and version: the share of blocks that
// change by over 10 levels in a frame, mean and worst, in percent, and how far `lead` ran.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { installMoves } from '../../../web/tests/slidetools.mjs';

const [root, out, clip, levels = '0.5,0.6,0.75,1', versions = '0,1,2'] = process.argv.slice(2);
const from = (file) => import(pathToFileURL(path.resolve(root, file)));
const { launch, serve, openPage } = await from('web/tests/support.mjs');
const { ready } = await from('web/tests/pagetools.mjs');
const [WARM, SECONDS, FPS, W, H] = [1, 2, 24, 640, 360];
fs.mkdirSync(out, { recursive: true });
const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'move-'));
execFileSync('ffmpeg', ['-v', 'error', '-ss', String(28 - WARM), '-i', clip, '-t', String(WARM + SECONDS + 0.2), '-vf', `fps=${FPS},scale=${W}:${H}:flags=area`, path.join(frames, '%04d.png')]);
const site = await serve(path.resolve(root, 'web'));
const browser = await launch();
try {
  const { page, problems } = await openPage(browser, site);
  page.setDefaultTimeout(0);
  await ready(page);
  await installMoves(page);
  await page.exposeFunction('frameOf', (n) => `data:image/png;base64,${fs.readFileSync(path.join(frames, `${String(n + 1).padStart(4, '0')}.png`)).toString('base64')}`);
  await page.exposeFunction('keep', (as, data) => fs.writeFileSync(path.join(out, as), Buffer.from(data, 'base64')));
  await page.evaluate(async ({ WARM, SECONDS, FPS, W, H }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session, picturesReady } = await import('./lib/render.js');
    const P = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { createSettle } = await import('./lib/settle.js');
    const { versionSeed } = await import('./lib/seed.js');
    const modules = (await import('./effects/index.js')).default;
    const [effects, sounds] = await Promise.all(['effects.json', 'sound-effects.json'].map(async (file) => (await fetch(file)).json()));
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const byName = new Map(modules.map((m) => [m.name, m]));
    // Where the scene is, as the follow tells the first of the two effects.
    let told = null;
    const moduleFor = (name) => {
      const own = byName.get(name);
      if (name !== 'surface-relief') return own;
      return { ...own, create: (...given) => { const made = own.create(...given); return { ...made, apply(call) { told = { x: 0, y: 0, turn: 0, zoom: 1, ...call.info.moved }; return made.apply(call); } }; } };
    };
    const renderer = createRenderer(createGpu(document.createElement('canvas')), moduleFor);
    const ONLY = ['surface-relief', 'surface-geometry'];
    window.run = async (level, version) => {
      const label = 'lsd-draft', inPage = (name) => byName.has(name), span = { rise: 10, fall: 10, length: 30 };
      const data = await (await fetch(`profiles/${label}.json`)).json();
      const profile = P.parseProfile(P.versioned(data, version, catalogue, inPage, label, sounds), catalogue, inPage, label, sounds);
      await picturesReady(profile, moduleFor, null, true);
      const places = profile.effects.map((use, i) => i).filter((i) => ONLY.includes(profile.effects[i].effect.name));
      const session = new Session(renderer, W, H, places.map((i) => profile.effects[i].effect), places.map((i) => versionSeed(version, i, profile.effects[i].effect.name)), null, version);
      const rest = createSettle(profile.settle, version);
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [W, H];
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const rows = [];
      let before = null, last = null;
      for (let n = 0; n <= (WARM + SECONDS) * FPS; n += 1) {
        const image = new Image();
        image.src = await window.frameOf(n);
        await image.decode();
        context.drawImage(image, 0, 0);
        const seconds = 10 - WARM + n / FPS;
        const { intensity: now, dark } = P.courseDark(level, seconds, span, profile.comedown ?? null, profile.comeup ?? null);
        const values = P.settledValues(profile, now, now * rest.factor(seconds), {}, seconds, level, null);
        const drawn = session.frame(context.getImageData(0, 0, W, H), places.map((i) => values[i]), { index: n, seconds, repeat: false, ...P.courseInfo(span, seconds) }, { blocks: true, show: false, dark, eyes: null, intensity: now, follow: true });
        rest.step({ seconds, speed: drawn.moved.speed, cut: drawn.moved.cut, opened: false });
        const pixels = drawn.data.slice();
        if (n >= WARM * FPS) {
          const row = { seconds, lead: values[places[0]].lead ?? null };
          if (before) { const all = window.changedBlocks(pixels, before, told, last, W, H); row.share = (100 * all.filter((x) => x > 10).length) / all.length; }
          rows.push(row);
          context.putImageData(new ImageData(new Uint8ClampedArray(pixels), W, H), 0, 0);
          await window.keep(`${level}-v${version}-${String(n - WARM * FPS).padStart(3, '0')}.jpg`, canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
          before = pixels;
          last = told;
        }
      }
      session.dispose();
      return rows;
    };
  }, { WARM, SECONDS, FPS, W, H });
  for (const level of levels.split(',').map(Number)) {
    for (const version of versions.split(',').map(Number)) {
      const rows = await page.evaluate(([l, v]) => window.run(l, v), [level, version]);
      const shares = rows.map((row) => row.share).filter((x) => x !== undefined), leads = rows.map((row) => row.lead ?? 0);
      console.log(`${level} version ${version}: ${(shares.reduce((a, b) => a + b, 0) / shares.length).toFixed(2)}, worst ${Math.max(...shares).toFixed(1)}; lead ${Math.min(...leads).toFixed(2)} to ${Math.max(...leads).toFixed(2)}`);
    }
  }
  if (problems.length) console.log(problems.join('\n'));
} finally {
  await browser.close();
  await site.close();
  fs.rmSync(frames, { recursive: true, force: true });
}
