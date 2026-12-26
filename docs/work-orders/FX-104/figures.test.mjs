// FX-104, for the builder alone: the figures of "Done when", printed. TREE=before draws the page before the order. Not a test, and not kept.
//   CHROMIUM_HEADLESS_SHELL=playwright node --test docs/work-orders/FX-104/figures.test.mjs
import test, { before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { WEB, launch, serve, openPage } from '../../../web/tests/support.mjs';
import { ready, compare, pictureArgs, rgbaToRgb } from '../../../web/tests/pagetools.mjs';
let site, browser, session;
before(async () => { site = await serve(); browser = await launch(); session = await openPage(browser, site); await ready(session.page); });
after(async () => { await browser?.close(); await site?.close(); });
const [W, H] = [640, 360];
function made(colour, width = W, height = H) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) colour((x + 0.5 - width / 2) / height, (y + 0.5 - height / 2) / height).forEach((v, c) => { rgb[3 * (y * width + x) + c] = v; });
  return { width, height, rgb };
}
// Three lamps, red, green and blue, on a striped wall of 60 and 110 levels.
const LAMPS = [[-0.5, 0.05, [250, 90, 70]], [0, -0.1, [80, 240, 110]], [0.5, 0.1, [110, 140, 250]]], R = 0.035;
const ROOM = made((x, y) => { for (const [a, b, c] of LAMPS) if (Math.hypot(x - a, y - b) < R) return c; return Math.floor((y + 1) * 12) % 2 ? [110, 100, 90] : [60, 55, 60]; });
const ONE = made((x, y) => (Math.hypot(x, y) < R ? [250, 90, 70] : Math.floor((y + 1) * 12) % 2 ? [110, 100, 90] : [60, 55, 60]));
async function drawn(picture, list, seed = 1) {
  const out = await session.page.evaluate(async ({ picture, list, seed }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/hanging-lights.js')).default;
    window.oneGpu ??= createGpu(document.createElement('canvas'));
    const gpu = window.oneGpu, { width, height } = picture, effect = module.create(gpu, { width, height, seed });
    const input = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba8');
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const defaults = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
    return list.map(({ values, seconds }) => {
      effect.apply({ input, output, values: { ...defaults, ...values }, info: { seconds }, width, height });
      const rgba = gpu.readback(output); let text = '';
      for (let i = 0; i < rgba.length; i += 8192) text += String.fromCharCode(...rgba.subarray(i, i + 8192));
      return btoa(text);
    });
  }, { picture: pictureArgs(picture), list, seed });
  return out.map((t) => ({ width: picture.width, height: picture.height, rgb: rgbaToRgb(Buffer.from(t, 'base64')) }));
}
const max3 = (p, i) => Math.max(p.rgb[3 * i], p.rgb[3 * i + 1], p.rgb[3 * i + 2]);
const share = (p, f) => { let n = 0; for (let i = 0; i < p.width * p.height; i++) n += f(max3(p, i), i); return n / (p.width * p.height); };
const mean = (p) => p.rgb.reduce((a, b) => a + b, 0) / p.rgb.length;
const STILL = { float: 0 };
test('1. dark 0', async () => { const [a, b] = await drawn(ROOM, [{ values: { dark: 0 }, seconds: 7 }, { values: { dark: 0.01 }, seconds: 7 }]); console.log('dark 0, worst', compare(a, ROOM).max, '; dark 0.01', compare(b, ROOM).max); });
test('2. order', async () => {
  const t = [3, 40, 11.5, 3600], at = (seconds) => ({ values: { dark: 0.9 }, seconds });
  const a = await drawn(ROOM, t.map(at)), b = (await drawn(ROOM, [...t].reverse().map(at))).reverse(), c = await drawn(ROOM, [at(3)], 5000);
  console.log('any order, worst', Math.max(...t.map((_, i) => compare(a[i], b[i]).max)), '; another seed', compare(a[0], c[0]).max);
});
test('3. black, lamps and lines', async () => {
  for (const s of [0, 9, 21]) {
    const [p, q] = await drawn(ROOM, [{ values: { dark: 1, ...STILL }, seconds: s }, { values: { dark: 1, trails: 0, ...STILL }, seconds: s }]);
    const wall = (i) => { const x = (i % W + 0.5 - W / 2) / H, y = (Math.floor(i / W) + 0.5 - H / 2) / H; return Math.min(...LAMPS.map(([a, b]) => Math.hypot(x - a, y - b))); };
    let far = 0, ring = 0, bare = 0; for (let i = 0; i < W * H; i++) { const d = wall(i); if (d > 0.2) far = Math.max(far, max3(p, i)); if (d > R + 0.02 && d < 0.12) { ring = Math.max(ring, max3(p, i)); bare = Math.max(bare, max3(q, i)); } }
    let reach = 0; for (let i = 0; i < W * H; i++) if (max3(p, i) >= 12) reach = Math.max(reach, wall(i));
    const at = LAMPS.map(([a, b]) => { const i = 3 * (Math.floor((b + 0.5) * H) * W + Math.floor(a * H + W / 2)); return [...p.rgb.slice(i, i + 3)].join(','); });
    // the colour of the lines about each lamp
    const own = LAMPS.map(([a, b]) => { const c = [0, 0, 0]; for (let i = 0; i < W * H; i++) { const d = Math.hypot((i % W + 0.5 - W / 2) / H - a, (Math.floor(i / W) + 0.5 - H / 2) / H - b); if (d > R + 0.02 && d < 0.12) for (let k = 0; k < 3; k++) c[k] += p.rgb[3 * i + k]; } const m = Math.max(...c); return c.map((v) => (v / m).toFixed(2)).join(','); });
    console.log(`second ${s}: under 8 levels ${share(p, (v) => v < 8).toFixed(3)}, wall far off ${far}, lines ${ring}, without trails ${bare}, lines reach ${reach.toFixed(3)}, lamps ${at.join(' ')}, lines' colours ${own.join(' ')}`);
  }
});
test('4. lines go outward', async () => {
  // Along 48 rays from one lamp, the shift of the light that fits best half a second later, by the least difference.
  const times = Array.from({ length: 21 }, (_, i) => 4 + i * 0.5), out = await drawn(ONE, times.map((seconds) => ({ values: { dark: 1, ...STILL }, seconds })));
  const ray = (p, a) => Array.from({ length: 180 }, (_, i) => { const d = R + 0.012 + i * 0.001, x = W / 2 + Math.cos(a) * d * H - 0.5, y = H / 2 + Math.sin(a) * d * H - 0.5, u = Math.floor(x), v = Math.floor(y), f = x - u, g = y - v; const at = (m, n) => p.rgb[3 * ((v + n) * W + u + m)]; return at(0, 0) * (1 - f) * (1 - g) + at(1, 0) * f * (1 - g) + at(0, 1) * (1 - f) * g + at(1, 1) * f * g; });
  const all = [];
  for (let i = 1; i < out.length; i++) { const cost = new Map(); for (let s = -12; s <= 12; s++) cost.set(s, 0); for (let r = 0; r < 48; r++) { const a = ray(out[i - 1], r * Math.PI / 24), b = ray(out[i], r * Math.PI / 24); for (const s of cost.keys()) { let n = 0; for (let k = 12; k < 100; k++) n += (b[k + s] - a[k]) ** 2; cost.set(s, cost.get(s) + n); } } all.push([...cost].sort((m, n) => m[1] - n[1])[0][0]); }
  console.log('thousandths of the height gone outward in half a second', all.join(' '), 'mean', (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1));
});
test('5. the slider and the time go smoothly', async () => {
  const list = Array.from({ length: 101 }, (_, i) => ({ values: { dark: i / 100 }, seconds: 5 })), out = await drawn(ROOM, list);
  const m = out.map(mean), d = m.slice(1).map((v, i) => v - m[i]); console.log('mean light over dark 0 to 1', [0, 25, 50, 75, 100].map((i) => m[i].toFixed(1)).join(' '), 'largest rise', Math.max(...d).toFixed(3), 'largest fall', Math.min(...d).toFixed(3));
  const film = await drawn(ROOM, Array.from({ length: 240 }, (_, i) => ({ values: { dark: 1 }, seconds: i / 12 })));
  const s = film.slice(1).map((p, i) => { let n = 0; for (let k = 0; k < p.rgb.length; k++) n += Math.abs(p.rgb[k] - film[i].rgb[k]); return n / p.rgb.length; }), mid = [...s].sort((a, b) => a - b)[s.length >> 1];
  console.log('step between frames at 12 a second: middle', mid.toFixed(3), 'largest', Math.max(...s).toFixed(3), 'largest over the median of the 11 round it', Math.max(...s.map((v, i) => { const w = s.slice(Math.max(0, i - 5), i + 6).sort((a, b) => a - b); return v / w[w.length >> 1]; })).toFixed(2));
});
test('6. odd pictures', async () => {
  for (const [n, w, h, f] of [['black', 160, 90, () => [0, 0, 0]], ['white', 160, 90, () => [255, 255, 255]], ['mid grey', 160, 90, () => [120, 120, 120]], ['tall', 90, 160, (x, y) => (Math.hypot(x, y) < 0.05 ? [250, 200, 90] : [50, 50, 60])], ['one pixel', 1, 1, () => [200, 100, 50]], ['wide', 400, 100, (x) => (x > 1 ? [240, 240, 200] : [40, 40, 40])]]) {
    const p = made(f, w, h), [q] = await drawn(p, [{ values: { dark: 1 }, seconds: 5 }]); console.log(n, 'mean', mean(p).toFixed(1), 'to', mean(q).toFixed(1), 'share under 8', share(q, (v) => v < 8).toFixed(2));
  }
});
test('7. milliseconds', async () => {
  const r = await session.page.evaluate(async (d) => {
    const pic = new ImageData(new Uint8ClampedArray(640 * 360 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 251)), 640, 360);
    const strip = { ...d, effects: d.effects.filter((e) => e.effect !== 'hanging-lights'), choices: undefined };
    const lights = d.choices[0].options.find((o) => o.name === 'lights');
    const put = (p) => { const q = structuredClone(p); for (const s of lights?.set ?? []) { const e = q.effects.find((u) => u.effect === s.effect); if (e) e.params[s.param] = s.value; } delete q.choices; return q; };
    const drift = structuredClone(d); for (const s of d.choices[0].options.find((o) => o.name === 'adrift').set) drift.effects.find((u) => u.effect === s.effect).params[s.param] = s.value; delete drift.choices;
    const list = { hall: (() => { const q = structuredClone(d); delete q.choices; return q; })(), adrift: drift, lights: put(d), 'lights without the effect': put(strip) };
    const out = {}; for (const [n, p] of Object.entries(list)) { p.effects = p.effects.filter((e) => e.effect !== 'blinks'); const c = window.sensorium.clip(p); const t = []; for (let i = 0; i < 16; i++) { const a = performance.now(); c.frame(pic, 1, {}, { seconds: 3 + i / 30 }); t.push(performance.now() - a); } t.sort((a, b) => a - b); out[n] = t[8].toFixed(1); } return out;
  }, JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/ketamine-draft.json'), 'utf8')));
  console.log('milliseconds a frame, 640 by 360, whole draft at 1 less blinks', r);
});
test('8. each light three times', async () => {
  // Patches over 40 levels that hang together, largest first, in pixels, with the brightest value of each; and the whole scene split with no dark.
  const patches = (p) => { const seen = new Uint8Array(W * H), found = []; for (let i = 0; i < W * H; i++) { if (seen[i] || max3(p, i) < 40) continue; let n = 0, most = 0; const todo = [i]; seen[i] = 1; while (todo.length) { const k = todo.pop(); n++; most = Math.max(most, max3(p, k)); for (const m of [k - 1, k + 1, k - W, k + W]) if (m >= 0 && m < W * H && !seen[m] && max3(p, m) >= 40) { seen[m] = 1; todo.push(m); } } found.push([n, most]); } return found.sort((a, b) => b[0] - a[0]).filter(([n]) => n > 20).map((x) => x.join(' at ')); };
  const v = { dark: 1, ...STILL, trails: 0 };
  const [none, two, three, plain, half] = await drawn(ONE, [{ values: v, seconds: 5 }, { values: { ...v, split: 0.12, solid: 0.25 }, seconds: 5 }, { values: { ...v, split: 0.12, solid: 0.7 }, seconds: 5 }, { values: { split: 0.08, solid: 0.6 }, seconds: 5 }, { values: { split: 0 }, seconds: 5 }]);
  console.log('patches with split 0:', patches(none).join(', '), '; solid 0.25:', patches(two).join(', '), '; solid 0.7:', patches(three).join(', '), '; split with no dark, mean light', mean(ONE).toFixed(1), 'to', mean(plain).toFixed(1), 'worst difference', compare(plain, ONE).max, 'and with split 0', compare(half, ONE).max);
});
