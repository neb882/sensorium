// A copy of docs/work-orders/DR-19/look.mjs with one option more. --seeds-of FILE.json gives each effect the seed it has in that
// profile, by its name: an effect's seed goes by its place in the list, so a list in another order deals every tile, eddy and blink
// anew, and a before and an after could not be laid side by side.
// Draws a draft as a visitor sees it: the default course, up 10 seconds, 10 at the top and 10 down, its frames one after another
// through one session, as "Save video" draws them (`drawEach` in web/lib/save-video.js). So there are blinks, jolts, trails, people
// who walk and things that change. `window.sensorium.render` draws a lone still, which has none of them.
//   node docs/reports/DR-19/lsd/look.mjs OUT --profile lsd-draft --scenes hillside,room --levels 0.5,1 --versions 0-3 --seconds 8,15,22
// --profile NAME or a FILE.json. --scenes: hillside, room, moss, any picture's path, or `play:hillside` and `play:moss`, the page's own
// ten-second clips, which move. --width 960, and --height 9/16 of it. --fps 12: the frames a second in the second before each one that
// is kept, and --between 4 before that (a psilocybin course is long to draw). --run 6 keeps every frame of 6 seconds from the first of
// --seconds on, as PNG, for `sensorium flash OUT --fps 12`. --shut 14 shuts the eyes by the button at that second of the course and
// keeps them so. --fresh 1 starts a new session a second before each kept frame: quicker, and right only for what remembers nothing.
// It writes OUT/PROFILE-SCENE-LEVEL-vNN-SS.S.jpg, OUT/sheet.jpg (a row a course, a column a second) and OUT/times.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), process.env.ROOT_FROM_HERE ?? '../../../..');
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const [out, ...args] = process.argv.slice(2);
const given = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const numbers = (text) => text.split(',').flatMap((part) => {
  const [a, b] = part.split('-').map(Number);
  return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
});
const name = given('profile', 'lsd-draft');
const file = name.endsWith('.json') ? name : `${ROOT}/web/profiles/${name}.json`;
const width = Number(given('width', 960));
const height = Number(given('height', Math.round((width * 9) / 32) * 2));
const [fps, between, run] = [Number(given('fps', 12)), Number(given('between', 4)), Number(given('run', 0))];
const shut = args.includes('--shut') ? Number(given('shut')) : null;
const kept = given('seconds', '8,15,22').split(',').map(Number);
const SCENES = { hillside: 'web/scenes/hillside.jpg', room: 'web/scenes/room.jpg', moss: 'web/photo.png' };
const pictureOf = (scene) => {
  if (scene.startsWith('play:')) return null;
  const from = SCENES[scene] ? `${ROOT}/${SCENES[scene]}` : scene;
  return `data:image/${/png$/i.test(from) ? 'png' : 'jpeg'};base64,${fs.readFileSync(from).toString('base64')}`;
};

/** The seconds to draw, and which of them are kept. */
function schedule(from, until) {
  const times = new Map();
  const put = (t, keep) => { const k = Math.round(t * 1000) / 1000; times.set(k, times.get(k) || keep); };
  if (run) for (let i = 0; i <= run * fps; i++) put(from + i / fps, true);
  for (const s of kept) {
    if (s > until && !run) continue;
    put(s, true);
    for (let i = 1; i <= fps; i++) if (s - i / fps >= 0) put(s - i / fps, false);
  }
  const first = Math.min(...times.keys());
  for (let t = 0; t < first; t += 1 / between) put(t, false);
  const all = [...times.keys()].sort((a, b) => a - b);
  for (let i = 1; i < all.length; i++) for (let t = all[i - 1] + 1 / between; t < all[i] - 0.5 / fps; t += 1 / between) put(t, false);
  return [...times].sort((a, b) => a[0] - b[0]);
}

fs.mkdirSync(out, { recursive: true });
const site = await serve(`${ROOT}/web`);
const browser = await launch();
const told = [];
try {
  const { page, problems } = await openPage(browser, site);
  page.setDefaultTimeout(1800000);
  await ready(page);
  const label = path.basename(file, '.json');
  const order = args.includes('--seeds-of') ? JSON.parse(fs.readFileSync(given('seeds-of'), 'utf8')).effects.map((use) => use.effect) : null;
  await page.exposeFunction('lookKept', (as, data) => fs.writeFileSync(path.join(out, as), Buffer.from(data, 'base64')));
  await page.evaluate(async ({ data, label, order }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session, picturesReady } = await import('./lib/render.js');
    const { versionSeed } = await import('./lib/seed.js');
    const profiles = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { createSettle, createEyes } = await import('./lib/settle.js');
    const modules = (await import('./effects/index.js')).default;
    const [effects, sounds] = await Promise.all(['effects.json', 'sound-effects.json'].map(async (f) => (await fetch(f)).json()));
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const byName = new Map(modules.map((m) => [m.name, m]));
    const moduleFor = (n) => byName.get(n);
    const inPage = (n) => byName.has(n);
    const renderer = createRenderer(createGpu(document.createElement('canvas')), moduleFor);
    const span = { rise: 10, fall: 10, length: 30 };
    window.look = async ({ url, play, width, height, level, version, times, shut, fresh, as, png }) => {
      const { parseProfile, versioned, courseDark, courseInfo, settledValues, closedValues, closedLight } = profiles;
      const profile = parseProfile(versioned(data, version, catalogue, inPage, label, sounds), catalogue, inPage, label, sounds);
      await picturesReady(profile, moduleFor, null, true);
      const c = document.createElement('canvas');
      [c.width, c.height] = [width, height];
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      const lay = (from, w, h) => {
        const s = Math.max(width / w, height / h);
        g.drawImage(from, (width - w * s) / 2, (height - h * s) / 2, w * s, h * s);
        return g.getImageData(0, 0, width, height);
      };
      let still = null;
      if (url) { const image = new Image(); image.src = url; await image.decode(); still = lay(image, image.width, image.height); }
      const at = async (second) => still ?? lay(await createImageBitmap(await window.sensorium.testFrame(Math.round(second * 24) % 240, play)), 1280, 720);
      let session = null;
      let calm = null;
      let index = 0;
      const begin = () => {
        session?.dispose();
        session = new Session(renderer, width, height, profile.effects.map((use) => use.effect),
          order ? profile.effects.map((use) => versionSeed(version, order.indexOf(use.effect.name), use.effect.name)) : [], profile.closed ?? null, version);
        session.waited = true;
        calm = profile.settle ? { rest: createSettle(profile.settle, version), eyes: createEyes() } : null;
        index = 0;
      };
      const row = [];
      const took = [];
      let last = -Infinity;
      for (const [second, keep] of times) {
        if (fresh && !keep && !times.some(([t, k]) => k && t > second && t - second <= 1)) continue;
        if (!session || (fresh && second - last > 0.5)) begin();
        last = second;
        const image = await at(second);
        const began = performance.now();
        const { intensity: now, dark } = courseDark(level, second, span, profile.comedown ?? null, profile.comeup ?? null);
        const open = calm ? now * calm.rest.factor(second) : now;
        const values = settledValues(profile, now, open, {}, second, level, null);
        const closing = profile.closed ? { closedValues: closedValues(profile, now, second, level, null), light: closedLight(profile, now) } : {};
        const p = shut === null ? 0 : Math.min(Math.max((second - shut) / 0.25, 0), 1); // the button's own ramp, web/app.js EYES_RAMP
        const eyes = p > 0 ? { p, since: Math.max(second - shut - 0.25, 0), seconds: second, press: 0 } : null;
        const drawn = session.frame(image, values, { index: index++, seconds: second, repeat: false, ...courseInfo(span, second) },
          { blocks: true, show: false, dark, ...closing, eyes, intensity: now, follow: Boolean(calm) });
        if (calm) calm.rest.step({ seconds: second, speed: drawn.moved.speed, cut: drawn.moved.cut, opened: calm.eyes.see(drawn.w) });
        took.push(performance.now() - began);
        if (!keep) continue;
        g.putImageData(new ImageData(new Uint8ClampedArray(drawn.data), width, height), 0, 0);
        const text = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.92);
        await window.lookKept(png ? `${as}-f${String(row.length).padStart(4, '0')}.png` : `${as}-${second.toFixed(1).padStart(4, '0')}.jpg`, text.split(',')[1]);
        const small = document.createElement('canvas');
        [small.width, small.height] = [320, Math.round((320 * height) / width)];
        small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
        row.push({ small, words: `${second.toFixed(1)} s at ${now.toFixed(2)}` });
      }
      session.dispose();
      (window.lookRows ??= []).push({ as, row });
      const rest = took.slice(1).sort((a, b) => a - b);
      return { first: Math.round(took[0]), median: Math.round(rest[rest.length >> 1] ?? took[0]), frames: took.length };
    };
    window.lookSheet = async () => {
      const rows = window.lookRows.map(({ as, row }) => ({ as, row: row.length > 24 ? row.filter((_, i) => i % Math.ceil(row.length / 24) === 0) : row }));
      const across = Math.min(Math.max(...rows.map((r) => r.row.length)), 8);
      const lines = rows.flatMap(({ as, row }) => Array.from({ length: Math.ceil(row.length / across) }, (_, i) => ({ as, row: row.slice(i * across, (i + 1) * across) })));
      const high = Math.max(...lines.flatMap((l) => l.row.map((t) => t.small.height)));
      const c = document.createElement('canvas');
      [c.width, c.height] = [across * 324, lines.length * (high + 18)];
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.font = '12px sans-serif';
      lines.forEach(({ as, row }, y) => row.forEach(({ small, words }, x) => {
        g.drawImage(small, x * 324, y * (high + 18) + 16);
        g.fillStyle = '#000';
        g.fillText(`${x ? '' : `${as}  `}${words}`, x * 324 + 2, y * (high + 18) + 12);
      }));
      return c.toDataURL('image/jpeg', 0.8).split(',')[1];
    };
  }, { data: JSON.parse(fs.readFileSync(file, 'utf8')), label, order });
  for (const scene of given('scenes', 'hillside').split(',')) for (const level of given('levels', '1').split(',').map(Number)) for (const version of numbers(given('versions', '0'))) {
    const as = `${label.replace(/-draft$/, '')}-${path.basename(scene).replace(/\W+/g, '_')}-${level}-v${String(version).padStart(2, '0')}${shut === null ? '' : '-shut'}`;
    const took = await page.evaluate((job) => window.look(job), { url: pictureOf(scene), play: scene.split(':')[1], width, height, level, version, times: schedule(kept[0], 30), shut, fresh: given('fresh', '0') === '1', as, png: run > 0 });
    told.push({ as, ...took });
    console.log(`${as}: ${took.frames} frames, the first ${took.first} ms, the others ${took.median} ms in the middle`);
  }
  fs.writeFileSync(path.join(out, 'sheet.jpg'), Buffer.from(await page.evaluate(() => window.lookSheet()), 'base64'));
  fs.writeFileSync(path.join(out, 'times.json'), `${JSON.stringify(told, null, 1)}\n`);
  if (problems.length) console.log('the page said:', JSON.stringify(problems));
} finally {
  await browser.close();
  await site.close();
}
