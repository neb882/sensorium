// How much the ridges (surface-relief) and the tiles (surface-geometry) move the walls, windows and skies marked in marks.json.
//   node docs/work-orders/DR-26/meas.mjs OUT.json [--web DIR] [--kinds relief-lsd,relief-psilocybin] [--levels 0.5,1] [--versions 0]
//     [--second 12] [--long 640] [--jpg DIR] [--marks FILE] [PICTURE...]
// --web DIR draws with another copy of web/, as of an older commit: `git worktree add --detach ../old COMMIT`, then `--web ../old/web`.
// A kind is WHAT-DRAFT. WHAT is `relief` or `tiles`, that effect alone against the picture, or `whole`, the draft against itself without the
// two. DRAFT is lsd, psilocybin or dmt. With no PICTURE it takes those of the repository that marks.json names. A picture of your own is marked
// under its file's name. --long is the longer side it is drawn at. A version is a number of the button "Another version".
// Draw `whole` at --second 10 or 18. Between 11 and 16 one version or another has its eyes closed, and nothing of the walls is seen. Version 0
// has them open at 12. The effects alone have no closed eyes.
// For each mark it prints the share of the pixels whose light moved by over 3 levels and its mean change, then the same of the most changed
// of a pixel's three channels, which counts a change of colour too. Then how far red less blue moved over the whole mark, how far the
// light did, and the warmth: (red - blue) / (red + green + blue). OUT.json also has the bytes' sha1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(process.env.ROOT ?? path.join(HERE, '../../..'));
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const [out, ...rest] = process.argv.slice(2);
const given = { web: `${ROOT}/web`, kinds: 'relief-lsd,relief-psilocybin', levels: '0.5,1', versions: '0', second: '12', long: '640', jpg: '', marks: `${HERE}/marks.json` }, files = [];
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) given[rest[i].slice(2)] = rest[++i]; else files.push(rest[i]);
const MARKS = JSON.parse(fs.readFileSync(given.marks)), named = MARKS.pictures ?? {};
if (!files.length) files.push(...Object.values(named).map((f) => path.join(ROOT, f)));
const nameOf = (file) => Object.keys(named).find((n) => path.resolve(file).endsWith(`/${named[n]}`)) ?? path.basename(file, path.extname(file));
const list = (name) => given[name].split(',');

const site = await serve(path.resolve(given.web)), browser = await launch(), rows = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : {};
if (given.jpg) fs.mkdirSync(given.jpg, { recursive: true });
try {
  const { page, problems } = await openPage(browser, site);
  page.setDefaultTimeout(0);
  await ready(page);
  await page.exposeFunction('keep', (as, data) => fs.writeFileSync(path.join(given.jpg, as), Buffer.from(data, 'base64')));
  await page.evaluate(async () => {
    const [{ createGpu }, { createRenderer, Session, picturesReady }, P, { prototypeEntries }, { versionSeed }, { default: modules }] = await Promise.all(
      ['gpu', 'render', 'profile', 'prototypes', 'seed'].map((n) => import(`./lib/${n}.js`)).concat(import('./effects/index.js')));
    const [effects, sounds] = await Promise.all(['effects.json', 'sound-effects.json'].map(async (f) => (await fetch(f)).json()));
    const catalogue = [...effects, ...prototypeEntries(modules, effects)], byName = new Map(modules.map((m) => [m.name, m]));
    const moduleFor = (n) => byName.get(n), inPage = (n) => byName.has(n);
    const renderer = createRenderer(createGpu(document.createElement('canvas')), moduleFor), TWO = { relief: 'surface-relief', tiles: 'surface-geometry' }, made = {};
    const profileOf = (label, version) => (made[label + version] ??= (async () => {
      const data = await (await fetch(`profiles/${label}.json`)).json();
      const profile = P.parseProfile(P.versioned(data, version, catalogue, inPage, label, sounds), catalogue, inPage, label, sounds);
      await picturesReady(profile, moduleFor, null, true);
      return profile;
    })());
    window.measure = async ({ url, long, kind, level, version, marks, second, jpg }) => {
      const [what, draft] = kind.split('-'), profile = await profileOf(`${draft}-draft`, version);
      const image = new Image();
      image.src = url;
      await image.decode();
      const share = long / Math.max(image.width, image.height), [W, H] = [image.width, image.height].map((v) => Math.round((v * share) / 2) * 2);
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [W, H];
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, W, H);
      const source = context.getImageData(0, 0, W, H);
      const values = P.settledValues(profile, level, level, {}, second, level, null), course = { rise: 10, fall: 10, length: 30 };
      const uses = profile.effects.map((u, i) => i).filter((i) => what === 'whole' || profile.effects[i].effect.name === TWO[what]);
      if (!uses.length) return null;
      const { intensity, dark } = P.courseDark(level, second, course, profile.comedown ?? null, profile.comeup ?? null);
      const closed = what === 'whole' ? profile.closed ?? null : null;
      const closing = closed ? { closedValues: P.closedValues(profile, intensity, second, level, null), light: P.closedLight(profile, intensity) } : {};
      const draw = (off) => {
        const session = new Session(renderer, W, H, uses.map((i) => profile.effects[i].effect), uses.map((i) => versionSeed(version, i, profile.effects[i].effect.name)), closed, version);
        session.waited = true;
        const own = uses.map((i) => (off && Object.values(TWO).includes(profile.effects[i].effect.name) ? { ...values[i], amount: 0 } : values[i]));
        const drawn = session.frame(source, own, { index: 0, seconds: second, repeat: false, ...P.courseInfo(course, second) }, { blocks: true, show: false, dark, ...closing, eyes: null, intensity, follow: true }).data.slice();
        session.dispose();
        return drawn;
      };
      const a = draw(false), b = what === 'whole' ? draw(true) : source.data;
      const result = { size: [W, H], sha1: [...new Uint8Array(await crypto.subtle.digest('SHA-1', a))].map((v) => v.toString(16).padStart(2, '0')).join(''), input: a.every((v, i) => v === source.data[i]), marks: {} };
      const mask = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
      for (const [name, polygons] of Object.entries({ ...marks, frame: [[[0, 0], [1, 0], [1, 1], [0, 1]]] })) {
        mask.clearRect(0, 0, W, H);
        for (const polygon of polygons) {
          mask.beginPath();
          polygon.forEach(([x, y]) => mask.lineTo(x * W, y * H));
          mask.fill();
        }
        const inside = mask.getImageData(0, 0, W, H).data, sum = { over: 0, moved: 0, lit: 0, litOver: 0, red: 0, light: 0, warm: 0 };
        let n = 0;
        for (let i = 0; i < inside.length; i += 4) if (inside[i + 3] > 127) {
          const [dr, dg, db] = [0, 1, 2].map((c) => a[i + c] - b[i + c]), most = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db)), dy = 0.2126 * dr + 0.7152 * dg + 0.0722 * db;
          const warmth = (d) => (d[i] - d[i + 2]) / Math.max(1, d[i] + d[i + 1] + d[i + 2]);
          n++;
          sum.over += most > 3;
          sum.moved += most;
          sum.red += dr - db;
          sum.light += dy;
          sum.lit += Math.abs(dy);
          sum.litOver += Math.abs(dy) > 3;
          sum.warm += warmth(a) - warmth(b);
        }
        result.marks[name] = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / n]));
      }
      if (jpg) {
        context.putImageData(new ImageData(new Uint8ClampedArray(a), W, H), 0, 0);
        await window.keep(jpg, canvas.toDataURL('image/jpeg', 0.94).split(',')[1]);
      }
      return result;
    };
  });
  for (const file of files) {
    const name = nameOf(file), url = `data:image/${/png$/i.test(file) ? 'png' : 'jpeg'};base64,${fs.readFileSync(file).toString('base64')}`;
    const marks = Object.fromEntries(Object.keys(MARKS).filter((k) => k !== 'pictures' && MARKS[k][name]).map((k) => [k, MARKS[k][name]]));
    for (const kind of list('kinds')) for (const level of list('levels').map(Number)) for (const version of list('versions').map(Number)) {
      const got = await page.evaluate((a) => window.measure(a), { url, long: Number(given.long), kind, level, version, marks, second: Number(given.second), jpg: given.jpg && `${name}-${kind}-${level}-v${version}.jpg` });
      if (!got) continue;
      rows[`${name}|${kind}|${level}|${version}`] = got;
      const of = Object.entries(got.marks).filter(([k]) => k !== 'frame' || Object.keys(got.marks).length === 1);
      for (const [k, m] of of) console.log(`${name} ${kind} ${level} v${version} ${k}: ${(100 * m.litOver).toFixed(0)}% ${m.lit.toFixed(1)} levels of light, most changed channel ${(100 * m.over).toFixed(0)}% ${m.moved.toFixed(1)}, red less blue ${m.red.toFixed(1)}, light ${m.light.toFixed(1)}, warmth ${m.warm.toFixed(4)}${got.input ? ', the input itself' : ''}`);
    }
    fs.writeFileSync(out, JSON.stringify(rows));
  }
  if (problems.length) console.log(problems.slice(0, 5).join('\n'));
} finally {
  await browser.close();
  await site.close();
}
