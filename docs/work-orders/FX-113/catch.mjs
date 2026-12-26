// Catches what the DMT draft's course hands to the space's own program, so that replay.mjs can draw the space alone, by today's
// shader or a changed one: the course of DR-19/look.mjs (10 seconds up, 10 at the top, 10 down, its values, one session), without
// drawing the space or anything after it.
//   node docs/work-orders/FX-113/catch.mjs OUT --versions 0-15 --seconds 11,14,17 --width 640
// Each second is caught twice, 1/240 of a second apart (--pair 0: once). --count 72 --fps 24 catches a run from the first of --seconds.
// --draw 1 also draws each frame whole, as the page shows it, to OUT/vNN-SS.S.png, with --changes FILE.mjs --as NAME the space by a
// changed shader (replay.mjs says how), and with --without NAME,NAME the closed list's effects of those names left out; it prints how far
// the eyes are shut (`lids`), since behind the lids another list of effects is drawn.
// --shut 13 shuts the eyes at that second. --warm 4: how many frames of the second before each are drawn. --scene play:hillside, or
// hillside for the still. --level 0.95. --profile FILE.json: a changed draft. It writes OUT/vNN-SS.SSS[+].json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const [out, ...args] = process.argv.slice(2);
const given = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const [first, last = first] = given('versions', '0-15').split('-').map(Number);
const seconds = given('seconds', '11,14,17').split(',').map(Number);
const [count, fps, warm, width] = [Number(given('count', 0)), Number(given('fps', 24)), Number(given('warm', 4)), Number(given('width', 640))];
const height = Math.round((width * 9) / 32) * 2;
const shut = given('shut', null);
const scene = given('scene', 'play:hillside');
const draw = given('draw', '0') === '1';
const change = given('as') ? (await import(path.resolve(given('changes')))).default[given('as')] : [];
const without = given('without', '').split(',').filter(Boolean);
const starts = count ? [seconds[0]] : seconds;
const groups = starts.map((s) => [
  ...Array.from({ length: warm }, (_, i) => ({ t: s - 1 + i / warm })),
  ...(count ? Array.from({ length: count }, (_, i) => ({ t: s + i / fps, name: `f${String(i).padStart(4, '0')}` }))
    : [{ t: s, name: s.toFixed(1).padStart(4, '0') }, ...(given('pair', '1') === '0' ? [] : [{ t: s + 1 / 240, name: `${s.toFixed(1).padStart(4, '0')}+` }])]),
]);
fs.mkdirSync(out, { recursive: true });
const site = await serve(`${ROOT}/web`);
const browser = await launch();
try {
  const { page, problems } = await openPage(browser, site);
  page.setDefaultTimeout(1800000);
  await ready(page);
  await page.exposeFunction('told', (text) => console.log(text));
  await page.exposeFunction('drawnWhole', (name, text) => fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(text, 'base64')));
  await page.exposeFunction('caught', (name, text) => fs.writeFileSync(path.join(out, `${name}.json`), text));
  const picture = `data:image/jpeg;base64,${fs.readFileSync(`${ROOT}/web/scenes/hillside.jpg`).toString('base64')}`;
  await page.evaluate(async ({ data, picture, versions, groups, width, height, level, shut, scene, draw, change, without }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session, picturesReady } = await import('./lib/render.js');
    const P = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { createSettle, createEyes } = await import('./lib/settle.js');
    const modules = (await import('./effects/index.js')).default;
    const [effects, sounds] = await Promise.all(['effects.json', 'sound-effects.json'].map(async (f) => (await fetch(f)).json()));
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const byName = new Map(modules.map((m) => [m.name, m]));
    const [moduleFor, inPage] = [(n) => byName.get(n), (n) => byName.has(n)];
    const gpu = createGpu(document.createElement('canvas'));
    const { pass, program } = gpu;
    const names = new Map();
    let caught = [];
    gpu.program = (name, text, ...rest) => { const made = program(name, name.startsWith('geometry/space') ? change.reduce((all, [from, to]) => { if (all.split(from).length !== 2) throw new Error(from); return all.replace(from, () => to); }, text) : text, ...rest); names.set(made, name); return made; };
    const packed = (texture) => { const px = gpu.readFloats(texture); const bytes = new Uint8Array(px.buffer, px.byteOffset, px.byteLength); let text = ''; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768)); return { width: texture.width, height: texture.height, data: btoa(text) }; };
    let keep = false;
    gpu.pass = (one) => {
      const name = names.get(one.program) ?? '';
      if (name.startsWith('geometry/space')) {
        if (keep && one.inputs.uSoft) caught.push({ being: name.endsWith('being'), size: [one.target.width, one.target.height], uniforms: Object.fromEntries(Object.entries(one.uniforms).map(([k, v]) => [k, typeof v === 'number' ? v : Array.from(v)])), scene: packed(one.inputs.uScene), soft: packed(one.inputs.uSoft) });
        if (!(keep && draw)) return undefined;
      }
      if (!(keep && draw) && (name === 'geometry/draw' || name === 'geometry/dissolve')) return undefined;
      return pass(one);
    };
    const renderer = createRenderer(gpu, moduleFor);
    const span = { rise: 10, fall: 10, length: 30 };
    const c = document.createElement('canvas');
    [c.width, c.height] = [width, height];
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    const lay = (from, w, h) => { const s = Math.max(width / w, height / h); g.drawImage(from, (width - w * s) / 2, (height - h * s) / 2, w * s, h * s); return g.getImageData(0, 0, width, height); };
    let still = null;
    if (!scene.startsWith('play:')) { const image = new Image(); image.src = picture; await image.decode(); still = lay(image, image.width, image.height); }
    for (const version of versions) {
      const profile = P.parseProfile(P.versioned(data, version, catalogue, inPage, 'dmt-draft', sounds), catalogue, inPage, 'dmt-draft', sounds);
      if (profile.closed) profile.closed.effects = profile.closed.effects.filter((use) => !without.includes(use.effect.name ?? use.effect));
      await picturesReady(profile, moduleFor, null, true);
      for (const times of groups) {
        const session = new Session(renderer, width, height, profile.effects.map((use) => use.effect), [], profile.closed ?? null, version);
        session.waited = true;
        const calm = profile.settle ? { rest: createSettle(profile.settle, version), eyes: createEyes() } : null;
        let index = 0;
        for (const { t: second, name } of times) {
          const image = still ?? lay(await createImageBitmap(await window.sensorium.testFrame(Math.round(second * 24) % 240, scene.split(':')[1])), 1280, 720);
          keep = Boolean(name);
          caught = [];
          const { intensity: now, dark } = P.courseDark(level, second, span, profile.comedown ?? null, profile.comeup ?? null);
          const open = calm ? now * calm.rest.factor(second) : now;
          const values = P.settledValues(profile, now, open, {}, second, level, null);
          const closing = profile.closed ? { closedValues: P.closedValues(profile, now, second, level, null), light: P.closedLight(profile, now) } : {};
          const p = shut === null ? 0 : Math.min(Math.max((second - shut) / 0.25, 0), 1);
          const eyes = p > 0 ? { p, since: Math.max(second - shut - 0.25, 0), seconds: second, press: 0 } : null;
          const drawn = session.frame(image, values, { index: index++, seconds: second, repeat: false, ...P.courseInfo(span, second) }, { blocks: true, show: false, dark, ...closing, eyes, intensity: now, follow: Boolean(calm) });
          if (calm) calm.rest.step({ seconds: second, speed: drawn.moved.speed, cut: drawn.moved.cut, opened: calm.eyes.see(drawn.w) });
          if (keep && draw) {
            const w = document.createElement('canvas');
            [w.width, w.height] = [width, height];
            w.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(drawn.data), width, height), 0, 0);
            await window.drawnWhole(`v${String(version).padStart(2, '0')}-${name}`, w.toDataURL('image/png').split(',')[1]);
            await window.told(`v${String(version).padStart(2, '0')}-${name} lids ${(drawn.w ?? 0).toFixed(2)}`);
          }
          if (keep && !draw) await window.caught(`v${String(version).padStart(2, '0')}-${name}`, JSON.stringify(caught));
        }
        session.dispose();
      }
    }
  }, { data: JSON.parse(fs.readFileSync(given('profile', `${ROOT}/web/profiles/dmt-draft.json`), 'utf8')), picture, versions: Array.from({ length: last - first + 1 }, (_, i) => first + i), groups, width, height, level: Number(given('level', 0.95)), shut: shut === null ? null : Number(shut), scene, draw, change, without });
  if (problems.length) console.log('the page said:', JSON.stringify(problems));
} finally {
  await browser.close();
  await site.close();
}
