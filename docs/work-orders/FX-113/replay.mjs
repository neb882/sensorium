// Draws the space alone from what catch.mjs caught, by the shader of web/ (or --web DIR) with changes to its text, and measures it.
//   node docs/work-orders/FX-113/replay.mjs FOLDER --only v12-17.0 --changes FILE.mjs --as today,bands --png OUT
// FILE.mjs exports { name: [[text, what stands for it], ...] } as its default; 'today' has none. What it prints for each frame:
//   dots     the share of pixels that differ from each of their 8 neighbours by over 32 of 255 in some channel
//   gone     the share of those that are no dot 1/240 of a second later (where the pair was caught)
//   beat     the mean change of a pixel in that 1/240, in levels
//   chroma   a pixel's largest colour less its least, 0 to 1, of the picture made half as large
//   ms       the time of the pass, read back
//   off      with --against FOLDER, of PNGs made with --rays 4 and today's shader: how far the picture is from the mean of 16 rays a pixel, in
//            levels, in the mean over blocks of 8 by 8 pixels
// --rays 2 draws at twice the size each way and takes the mean of each 4 (what the shader takes for a pixel's width stays as it is). --eyes shut takes the
// spaces behind the eyelids, in place of the open ones. --json FILE keeps the figures.
import fs from 'node:fs';
import path from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const { launch, serve, openPage } = await import(`${ROOT}/web/tests/support.mjs`);
const { ready } = await import(`${ROOT}/web/tests/pagetools.mjs`);
const [folder, ...args] = process.argv.slice(2);
const given = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const only = given('only', '').split(',').filter(Boolean);
const module = given('changes') ? await import(path.resolve(given('changes'))) : { default: {} };
const changes = { today: [], ...module.default };
const forBeing = module.forBeing ?? ((list) => list);
const names = given('as', Object.keys(changes).join(',')).split(',');
const against = given('against');
const { readPng } = await import(`${ROOT}/web/tests/support.mjs`);
const [png, rays, shut] = [given('png'), Number(given('rays', 1)), given('eyes') === 'shut'];
if (png) fs.mkdirSync(png, { recursive: true });

const writePng = (file, w, h, px) => {
  const rows = Buffer.alloc(h * (3 * w + 1));
  for (let y = 0; y < h; y++) px.copy(rows, y * (3 * w + 1) + 1, 3 * w * y, 3 * w * (y + 1));
  const chunk = (kind, data) => { const body = Buffer.concat([Buffer.from(kind), data]); const [n, c] = [Buffer.alloc(4), Buffer.alloc(4)]; n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(body)); return Buffer.concat([n, body, c]); };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]));
};
const dotsOf = ({ width: w, height: h, px }) => {
  const found = new Uint8Array(w * h);
  let count = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = 3 * (y * w + x);
    let alone = 1;
    for (let v = -1; v <= 1 && alone; v++) for (let u = -1; u <= 1; u++) {
      if (!u && !v) continue;
      const j = i + 3 * (v * w + u);
      if (Math.abs(px[i] - px[j]) <= 32 && Math.abs(px[i + 1] - px[j + 1]) <= 32 && Math.abs(px[i + 2] - px[j + 2]) <= 32) { alone = 0; break; }
    }
    found[y * w + x] = alone;
    count += alone;
  }
  return { found, share: count / ((w - 2) * (h - 2)) };
};
const chromaOf = ({ width: w, height: h, px }) => {
  let sum = 0;
  for (let y = 0; y < h - 1; y += 2) for (let x = 0; x < w - 1; x += 2) {
    const v = [0, 1, 2].map((k) => px[3 * (y * w + x) + k] + px[3 * (y * w + x + 1) + k] + px[3 * ((y + 1) * w + x) + k] + px[3 * ((y + 1) * w + x + 1) + k]);
    sum += (Math.max(...v) - Math.min(...v)) / 1020;
  }
  return sum / ((w >> 1) * (h >> 1));
};

const site = await serve(path.resolve(given('web', `${ROOT}/web`)));
const browser = await launch();
const told = [];
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(1800000);
  await ready(page);
  await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { spaceProgram, meanProgram } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const unpacked = ({ width, height, data }) => {
      // gpu.upload takes bytes alone, so each number goes up as one pixel of bytes and is put together again.
      const [bytes, texture] = [gpu.create(4 * width, height, 'rgba8'), gpu.create(width, height, 'rgba32f')];
      gpu.upload(bytes, 4 * width, height, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
      gpu.pass({ program: gpu.program('replay/floats', 'uniform sampler2D uBytes; out vec4 c; void main() { vec4 v; ivec2 at = ivec2(gl_FragCoord.xy); for (int k = 0; k < 4; k++) { uvec4 b = uvec4(round(255.0 * texelFetch(uBytes, ivec2(4 * at.x + k, at.y), 0))); v[k] = uintBitsToFloat(b.x | (b.y << 8) | (b.z << 16) | (b.w << 24)); } c = v; }'), inputs: { uBytes: bytes }, target: texture });
      gpu.release(bytes);
      return texture;
    };
    let kept = null;
    window.replay = async ({ url, k, name, list, rays }) => {
      if (kept?.id !== `${url} ${k}`) {
        kept?.textures.forEach((t) => gpu.release(t));
        const one = (await (await fetch(url)).json())[k];
        const textures = [unpacked(one.scene), unpacked(one.soft), gpu.create(2, 1, 'rgba32f')];
        if (meanProgram) gpu.pass({ program: meanProgram(gpu), inputs: { uImage: textures[0] }, target: textures[2] });
        kept = { id: `${url} ${k}`, one, textures };
      }
      const { one: { being, size, uniforms }, textures: [uScene, uSoft, uMean] } = kept;
      const changed = list.reduce((all, [from, to]) => { const n = all.split(from).length - 1; if (n !== 1 && from !== to) throw new Error(`${name}: ${n} times: ${from}`); return all.replace(from, () => to); }, spaceProgram({ program: (_, text) => text }, being));
      const text = rays > 1 ? changed.replace('gl_FragCoord.xy', `gl_FragCoord.xy / ${rays}.0`) : changed;
      const program = gpu.program(`replay/${name}/${being}/${rays}`, text);
      const [w, h] = size.map((v) => v * rays);
      const target = gpu.create(w, h, 'rgba32f');
      const began = performance.now();
      gpu.pass({ program, inputs: { uScene, uSoft, uMean }, uniforms: { ...uniforms, uSize: size, uCentre: uniforms.uCentre }, target });
      const px = gpu.readFloats(target);
      const ms = performance.now() - began;
      gpu.release(target);
      const out = new Uint8Array(3 * size[0] * size[1]);
      for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) for (let c = 0; c < 3; c++) {
        let v = 0;
        for (let b = 0; b < rays; b++) for (let a = 0; a < rays; a++) v += px[4 * ((y * rays + b) * w + x * rays + a) + c];
        v = Math.min(1, Math.max(0, v / rays / rays));
        out[3 * (y * size[0] + x) + c] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
      }
      let packed = '';
      for (let i = 0; i < out.length; i += 32768) packed += String.fromCharCode(...out.subarray(i, i + 32768));
      return { width: size[0], height: size[1], ms, data: btoa(packed) };
    };
  });
  const files = new Map();
  await page.route('**/caught/*', (route) => route.fulfill({ contentType: 'application/json', body: fs.readFileSync(path.join(folder, decodeURIComponent(route.request().url().split('/').pop()))) }));
  let caughtNow = null;
  const drawn = async (file, k, name) => {
    const d = await page.evaluate((job) => window.replay(job), { url: `caught/${encodeURIComponent(file)}`, k, name, list: caughtNow[k].being ? forBeing(changes[name]) : changes[name], rays });
    return { ...d, px: Buffer.from(d.data, 'base64') };
  };
  const all = fs.readdirSync(folder).filter((f) => f.endsWith('.json') && !f.endsWith('+.json') && (!only.length || only.some((o) => f === `${o}.json` || (o.endsWith('*') && f.startsWith(o.slice(0, -1)))))).sort();
  if (args.includes('--times')) {
    // The time of the pass alone: --times 40 draws the first frame of --only that often, the first (with the shader's build) apart.
    const caught = JSON.parse(fs.readFileSync(path.join(folder, all[0]), 'utf8'));
    caughtNow = caught;
    const k = caught.findIndex((one) => (one.uniforms.uPainted === 0) === shut);
    const took = [];
    for (let i = 0; i < Number(given('times')); i++) took.push((await drawn(all[0], k, 'today')).ms);
    const rest = took.slice(1).sort((a, b) => a - b);
    console.log(`${all[0]} the first ${took[0].toFixed(0)} ms, the others ${rest[rest.length >> 1].toFixed(0)} ms in the middle, ${rest[0].toFixed(0)} at least`);
    all.length = 0;
  }
  for (const file of all) {
    const caught = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
    caughtNow = caught;
    const later = file.replace('.json', '+.json');
    const ks = caught.map((_, k) => k).filter((k) => (caught[k].uniforms.uPainted === 0) === shut);
    for (const k of ks) {
      const id = `${file.replace('.json', '')}${ks.length > 1 ? 'ab'[ks.indexOf(k)] : ''}`;
      const pictures = new Map(names.map((n) => [n, {}]));
      for (const n of names) pictures.get(n).now = await drawn(file, k, n);
      if (fs.existsSync(path.join(folder, later)) && !args.includes('--one')) for (const n of names) pictures.get(n).then = await drawn(later, k, n);
      for (const [n, { now, then }] of pictures) {
        const dots = dotsOf(now);
        const row = { id, as: n, dots: dots.share, light: now.px.reduce((a, v) => a + v, 0) / now.px.length / 255, chroma: chromaOf(now), ms: Math.round(now.ms) };
        if (against && fs.existsSync(path.join(against, `${id}.png`))) {
          const far = pictures.far ??= readPng(path.join(against, `${id}.png`)).rgb;
          let [sum, count] = [0, 0];
          for (let y = 0; y + 8 <= now.height; y += 8) for (let x = 0; x + 8 <= now.width; x += 8) for (let c = 0; c < 3; c++) {
            let d = 0;
            for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) { const i = 3 * ((y + b) * now.width + x + a) + c; d += now.px[i] - far[i]; }
            sum += Math.abs(d) / 64; count += 1;
          }
          row.off = sum / count;
        }
        if (then) {
          const after = dotsOf(then).found;
          let [gone, had, beat] = [0, 0, 0];
          dots.found.forEach((v, i) => { if (v) { had += 1; if (!after[i]) gone += 1; } });
          for (let i = 0; i < now.px.length; i++) beat += Math.abs(now.px[i] - then.px[i]);
          Object.assign(row, { gone: had ? gone / had : 0, beat: beat / now.px.length });
        }
        told.push(row);
        console.log(`${id.padEnd(11)} ${n.padEnd(12)} dots ${row.dots.toFixed(3)}  gone ${(row.gone ?? NaN).toFixed(2)}  beat ${(row.beat ?? NaN).toFixed(1).padStart(4)}  light ${row.light.toFixed(3)}  chroma ${row.chroma.toFixed(3)}  off ${(row.off ?? NaN).toFixed(1).padStart(4)}  ${row.ms} ms`);
        if (png) writePng(path.join(png, rays > 1 ? `${id}.png` : `${id}-${n}.png`), now.width, now.height, now.px);
      }
    }
  }
  if (given('json')) fs.writeFileSync(given('json'), JSON.stringify(told));
} finally {
  await browser.close();
  await site.close();
}
