// FX-103: the wide plain walls of a fractal space (lib/fractal-space.js) carry rings within rings.
// The module as it was before FX-98 (fractal-space-before.mjs) draws the same pixels up to `restyle` 1.7 as the module before FX-103, so
// it stands for the walls as they were. What this file holds, over six moments of each of the nine families:
//   1. the forms have not moved: each ray stops at the same distance, to the bit;
//   2. few blocks of a picture are without detail in light and dark;
//   3. the scene on the walls is not cut where one cell meets the next: on the two sides of such an edge a wall shows the same;
//   4. the gold world, one yellow by itself, holds more hues at a `restyle` of 1.72, which the draft has at 0.85.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, serve, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { FAMILIES } from '../lib/fractal-space.js';
import { WORLDS, looksAt } from '../effects/geometry.js';

const [NOW, THEN] = ['./lib/fractal-space.js', './tests/fractal-space-before.mjs'];
const PLACES = FAMILIES.flatMap((_, family) => [0, 1, 2, 3, 4, 5].map((j) => ({ family, number: j, seed: 7 * family + j, world: WORLDS[j % 5].name, seconds: 3 + 2.7 * j + family, restyle: 1 })));
let site;
let browser;
let session;
before(async () => {
  [site, browser] = await Promise.all([serve(), launch()]);
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(600000);
  await ready(session.page);
});
after(async () => { await browser?.close(); await site?.close(); });

/** What `measure` tells of each place, drawn by the module in `file` at 320 by 180 with a ramp from edge to edge on its walls by `painted`. */
const measured = (file, what, painted, places = PLACES) => session.page.evaluate(async ({ file, what, painted, places }) => {
  const { createGpu } = await import('./lib/gpu.js');
  const module = await import(file);
  const gpu = createGpu(document.createElement('canvas'));
  const [w, h] = [320, 180];
  const [scene, target] = [gpu.create(w, h, 'rgba32f'), gpu.create(w, h, 'rgba32f')];
  // The space's own program, and the same with where its ray ended in place of the colour: the place in the fourth fold's cell, -1 to 1
  // each way, and how far the ray went.
  const text = module.spaceProgram({ program: (_, fragment) => fragment });
  if (!text.includes('outColour = vec4(c, 1.0);')) throw new Error('the last line of the program has changed');
  const [colour, where] = [module.spaceProgram(gpu), gpu.program('made-for-a-test/where', text.replace('outColour = vec4(c, 1.0);', 'outColour = vec4(local, t);'))];
  const drawn = (program, place, over) => {
    gpu.pass({ program: gpu.program(`made-for-a-test/${over}`, `out vec4 c; void main() { vec2 p = gl_FragCoord.xy / vec2(${w}.0, ${h}.0); c = vec4(${over}, 1.0); }`), target: scene });
    gpu.pass({ program, inputs: { uScene: scene }, uniforms: { ...module.spaceOf(place), uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: painted }, target });
    return Float32Array.from(gpu.readFloats(target));
  };
  // The share of 16 by 9 blocks whose lightness, less its mean over 7 by 7 pixels, has an rms under 5.
  const flat = (px) => {
    const light = Float64Array.from({ length: w * h }, (_, i) => { const y = 0.2126 * px[4 * i] + 0.7152 * px[4 * i + 1] + 0.0722 * px[4 * i + 2]; return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; });
    let few = 0;
    for (let by = 0; by < 9; by++) for (let bx = 0; bx < 16; bx++) {
      let sum = 0;
      for (let y = 20 * by; y < 20 * by + 20; y++) for (let x = 20 * bx; x < 20 * bx + 20; x++) {
        let [m, n] = [0, 0];
        for (let v = Math.max(0, y - 3); v <= Math.min(h - 1, y + 3); v++) for (let u = Math.max(0, x - 3); u <= Math.min(w - 1, x + 3); u++) { m += light[v * w + u]; n += 1; }
        sum += (light[y * w + x] - m / n) ** 2;
      }
      if (Math.sqrt(sum / 400) < 5) few += 1;
    }
    return few / 144;
  };
  // Of the pairs of neighbouring pixels on one wall with the edge of a cell between them, how many step by over 0.3.
  const cut = (at, px) => {
    let [pairs, steps] = [0, 0];
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) for (const e of [4, 4 * w]) {
      const i = 4 * (y * w + x);
      if (Math.abs(at[i + 3] - at[i + 3 + e]) > 0.01 * at[i + 3]) continue;
      const over = [0, 1, 2].filter((k) => at[i + k] * at[i + k + e] < 0 && Math.min(Math.abs(at[i + k]), Math.abs(at[i + k + e])) > 0.9);
      if (over.length !== 1 || [0, 1, 2].some((k) => k !== over[0] && Math.abs(at[i + k] - at[i + k + e]) > 0.1)) continue;
      pairs += 1;
      if (Math.max(...[0, 1, 2].map((k) => Math.abs(px[i + k] - px[i + k + e]))) > 0.3) steps += 1;
    }
    return [pairs, steps];
  };
  // How many of 12 parts of the wheel the colour is spread over, by chroma.
  const hues = (px) => {
    const parts = new Array(12).fill(0);
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = px.subarray(i, i + 3);
      const [most, chroma] = [Math.max(r, g, b), Math.max(r, g, b) - Math.min(r, g, b)];
      if (chroma < 1e-6) continue;
      const hue = most === r ? ((g - b) / chroma + 6) % 6 : most === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
      parts[Math.floor(hue * 2) % 12] += chroma;
    }
    const all = parts.reduce((a, b) => a + b, 0);
    return Math.exp(-parts.reduce((sum, v) => sum + (v ? (v / all) * Math.log(v / all) : 0), 0));
  };
  return places.map((place) => {
    if (what === 'hues') return hues(drawn(colour, place, 'vec3(0.5)'));
    if (what === 'reach') return Array.from(drawn(where, place, 'vec3(0.5)')).filter((_, i) => i % 4 === 3);
    return what === 'flat' ? flat(drawn(colour, place, 'vec3(p, 0.3)')) : cut(drawn(where, place, 'vec3(0.5)'), drawn(colour, place, 'vec3(p, 0.5)'));
  });
}, { file, what, painted, places });
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const said = (list) => FAMILIES.map(({ name }, f) => `${name} ${mean(list.slice(6 * f, 6 * f + 6)).toFixed(3)}`).join(', ');

test('1. the forms have not moved', async () => {
  const [now, then] = [await measured(NOW, 'reach', 0), await measured(THEN, 'reach', 0)];
  now.forEach((frame, i) => assert.ok(frame.every((v, k) => v === then[i][k]), `place ${i} has moved`));
  assert.ok(new Set(now[0]).size > 1000, 'every ray went as far: this check met nothing');
});

test('2. few blocks of a picture are without detail', async () => {
  const [now, then] = [await measured(NOW, 'flat', 0.42), await measured(THEN, 'flat', 0.42)];
  console.log(`now ${mean(now).toFixed(3)}, ${now.filter((v) => v > 0.25).length} over a quarter, at most ${Math.max(...now).toFixed(2)}: ${said(now)}`);
  console.log(`as it was ${mean(then).toFixed(3)}, ${then.filter((v) => v > 0.25).length} over a quarter, at most ${Math.max(...then).toFixed(2)}: ${said(then)}`);
  assert.ok(mean(now) < 0.5 * mean(then));
});

test('3. the scene on the walls is not cut where one cell meets the next', async () => {
  const share = async (file) => {
    const all = await measured(file, 'cut', 1);
    const [pairs, steps] = [0, 1].map((k) => all.reduce((sum, one) => sum + one[k], 0));
    console.log(`${file}: ${steps} of ${pairs} pairs over an edge step`);
    assert.ok(pairs > 2000, 'too few edges: this check met nothing');
    return steps / pairs;
  };
  const [now, then] = [await share(NOW), await share(THEN)];
  assert.ok(now < 0.25 * then, `${now.toFixed(3)} now and ${then.toFixed(3)} as it was`);
});

test('4. the gold world is not one yellow at the level the draft has at 0.85', async () => {
  const gold = FAMILIES.flatMap((_, family) => [0, 1, 2, 3].map((j) => { const [seed, seconds] = [11 * family + j, 3 + 2.3 * j + family]; return { family, number: j, seed, world: 'gold', seconds, restyle: 1.72, look: looksAt(1.72, seconds, seed) }; }));
  const [now, then] = [(await measured(NOW, 'hues', 0.2, gold)).sort((a, b) => a - b), (await measured(THEN, 'hues', 0.2, gold)).sort((a, b) => a - b)];
  console.log(`hues, the median of ${gold.length}: ${now[18].toFixed(2)} now and ${then[18].toFixed(2)} as it was; the fewest ${now[0].toFixed(2)} and ${then[0].toFixed(2)}`);
  assert.ok(now[18] > 1.5 * then[18]);
});
