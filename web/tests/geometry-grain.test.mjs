// FX-113: the finest walls of a fractal space (lib/fractal-space.js) are no grain of coloured dots. A dot is a pixel that differs from each of
// its 8 neighbours by over 32 of 255 in some channel. The places are those of the DMT draft at 0.95 at second 17, as `geometry` has them, drawn
// alone at 640 by 360 over a scene of small cells of every colour, which is what the draft's own cells make of any picture. What this file holds:
//   1. eyes open, versions 13 and 15: few dots, where a scene read sharp on every wall gives many;
//   2. eyes shut, version 12: fewer dots than with each pixel lit by a normal finer than itself;
//   3. the colour of those three is kept, so that the dots are not taken away by making the walls grey;
//   4. `uMean`, the scene's mean colour: a scene of one colour gives that colour, and its second pixel is the mean of the part a bead of somebody shows;
//   5. `geometry` hands the space the mean of the scene that it hands it.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, serve, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';

const OPEN = { painted: 0.3875, beings: 0.45, number: 1, world: 'neon', seconds: 17, restyle: 2.2395834375, look: { count: 38, mix: 0.3255892871818844 } };
const PLACES = {
  'version 13': { ...OPEN, folds: 14, seed: 1472404353, visit: { into: 1.6585795812870483, length: 4.658579581287048, places: 1 } },
  'version 15': { ...OPEN, folds: 16, seed: 1999519053, visit: { into: 2.1159358496366467, length: 5.115935849636647, places: 1 } },
  'version 12, eyes shut': { painted: 0, number: 1, folds: 12, world: 'gold', seed: 319308567, seconds: 17, shine: 1.085, restyle: 0.375, look: { count: 6, mix: 1 } },
};
// The program with one part of the mend taken out: the scene sharp everywhere, and each pixel lit by its own fine normal.
const SHARP = [['float soft = smoothstep(0.003, 0.009, fine), gone = smoothstep(MEAN_FROM, MEAN_TO, fine);', 'float soft = 0.0, gone = 0.0;']];
const FINE = [['rough = 1.0 - shares[FOLDS - 1];', 'rough = 0.0;']];
let site;
let browser;
let page;
before(async () => {
  [site, browser] = await Promise.all([serve(), launch()]);
  ({ page } = await openPage(browser, site));
  page.setDefaultTimeout(600000);
  await ready(page);
});
after(async () => { await browser?.close(); await site?.close(); });

/** The share of dots of a place, and the mean of a pixel's largest colour less its least (0 to 1) once the picture is made half as large. */
const drawn = (place, changes = []) => page.evaluate(async ({ place, changes }) => {
  const { createGpu } = await import('./lib/gpu.js');
  const { spaceProgram, spaceOf, meanProgram } = await import('./lib/fractal-space.js');
  const gpu = (window.__gpu ??= createGpu(document.createElement('canvas')));
  const [w, h] = [640, 360];
  const [cells, soft, mean, target] = [gpu.create(320, 180, 'rgba32f'), gpu.create(160, 90, 'rgba32f'), gpu.create(2, 1, 'rgba32f'), gpu.create(w, h, 'rgba32f')];
  gpu.pass({ program: gpu.program('made-for-a-test/cells', 'out vec4 c; void main() { float n = fract(sin(dot(floor(gl_FragCoord.xy / 3.0), vec2(12.9898, 78.233))) * 43758.5453); c = vec4(max(0.35 + 0.6 * cos(6.28318 * (n + vec3(0.0, 0.33, 0.67))), 0.0), 1.0); }'), target: cells });
  gpu.pass({ program: gpu.program('made-for-a-test/soft', 'uniform sampler2D uImage; out vec4 c; void main() { c = vec4(0.0); ivec2 at = ivec2(gl_FragCoord.xy * 2.0); for (int y = -7; y <= 7; y++) for (int x = -7; x <= 7; x++) c += texelFetch(uImage, clamp(at + ivec2(x, y), ivec2(0), textureSize(uImage, 0) - 1), 0); c /= 225.0; }'), inputs: { uImage: cells }, target: soft });
  gpu.pass({ program: meanProgram(gpu), inputs: { uImage: cells }, target: mean });
  const uniforms = spaceOf(place);
  const being = Boolean(uniforms.uBeingAt);
  const text = changes.reduce((all, [from, to]) => {
    if (all.split(from).length !== 2) throw new Error(`the program has changed: ${from}`);
    return all.replace(from, () => to);
  }, spaceProgram({ program: (_, fragment) => fragment }, being));
  gpu.pass({ program: gpu.program(`made-for-a-test/grain ${being} ${changes.join()}`, text), inputs: { uScene: cells, uSoft: soft, uMean: mean }, uniforms: { ...uniforms, uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: place.painted }, target });
  const px = Uint8Array.from(gpu.readFloats(target), (v) => { const x = Math.min(1, Math.max(0, v)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
  [cells, soft, mean, target].forEach((one) => gpu.release(one));
  let [dots, chroma] = [0, 0];
  const apart = (i, j) => [0, 1, 2].some((k) => Math.abs(px[i + k] - px[j + k]) > 32);
  const beside = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (beside.every((d) => apart(4 * i, 4 * (i + d)))) dots += 1; }
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const four = [0, 1, 2].map((k) => [0, 1, w, w + 1].reduce((sum, d) => sum + px[4 * (y * w + x + d) + k], 0) / 1020);
    chroma += Math.max(...four) - Math.min(...four);
  }
  return { dots: dots / ((w - 2) * (h - 2)), chroma: chroma / ((w * h) / 4) };
}, { place, changes });
const say = (name, { dots, chroma }) => console.log(`${name}: ${dots.toFixed(3)} dots, chroma ${chroma.toFixed(3)}`);
const kept = {};

test('1. eyes open, the finest walls are no grain of dots', async () => {
  for (const name of ['version 13', 'version 15']) {
    const [now, sharp] = [await drawn(PLACES[name]), await drawn(PLACES[name], SHARP)];
    kept[name] = now;
    say(name, now);
    say(`${name}, the scene read sharp`, sharp);
    assert.ok(sharp.dots > 0.12, `${name}: ${sharp.dots.toFixed(3)} with the scene sharp: this check met nothing`);
    assert.ok(now.dots < 0.05, `${name}: ${now.dots.toFixed(3)} dots`);
  }
});

test('2. eyes shut, light on folds finer than a pixel makes few dots', async () => {
  const name = 'version 12, eyes shut';
  const [now, fine] = [await drawn(PLACES[name]), await drawn(PLACES[name], FINE)];
  kept[name] = now;
  say(name, now);
  say(`${name}, lit by the fine normals`, fine);
  assert.ok(fine.dots > 0.09, `${fine.dots.toFixed(3)} by the fine normals: this check met nothing`);
  assert.ok(now.dots < 0.07, `${now.dots.toFixed(3)} dots`);
});

test('3. the walls keep their colour', async () => {
  // As they are: 0.221, 0.223 and 0.262. Without the wall's own colour where the scene is one mean (OWN 0): 0.205, 0.203. With the soft copy as bright as it is
  // (SOFT_LIT 1), which made yellow rims cream: 0.214, 0.219.
  const least = { 'version 13': 0.217, 'version 15': 0.213, 'version 12, eyes shut': 0.255 };
  for (const [name, bar] of Object.entries(least)) {
    const { chroma } = (kept[name] ??= await drawn(PLACES[name]));
    assert.ok(chroma >= bar, `${name}: chroma ${chroma.toFixed(3)}, under ${bar}`);
  }
});

test('4. the mean is that of the scene, and for a bead that of the part it shows', async () => {
  const found = await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { spaceProgram, meanProgram } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const [w, h] = [320, 180];
    const [scene, mean, shown] = [gpu.create(w, h, 'rgba32f'), gpu.create(2, 1, 'rgba32f'), gpu.create(70, 100, 'rgba32f')];
    const of = (colour) => {
      gpu.pass({ program: gpu.program(`made-for-a-test/${colour}`, `out vec4 c; void main() { vec2 p = gl_FragCoord.xy / vec2(${w}.0, ${h}.0); c = vec4(${colour}, 1.0); }`), target: scene });
      gpu.pass({ program: meanProgram(gpu), inputs: { uImage: scene }, target: mean });
      return Array.from(gpu.readFloats(mean));
    };
    // The program with somebody in it, with every place of a bead (0 to 0.7 across, 0 to 1 up) read in place of the picture.
    const text = spaceProgram({ program: (_, fragment) => fragment }, true);
    if (text.split('void main() {').length !== 2 || !text.includes('beadLaid(0.5 * q.xz + 0.5)')) throw new Error('the program has changed');
    const bead = gpu.program('made-for-a-test/bead', `${text.replace('void main() {', 'void was() {')}\nvoid main() { beadSeen = 1.0; vec3 q = vec3(gl_FragCoord.x / 100.0, 0.0, gl_FragCoord.y / 100.0); outColour = vec4(beadLaid(0.5 * q.xz + 0.5), 1.0); }`);
    const read = (colour) => {
      const second = of(colour)[4];
      gpu.pass({ program: bead, inputs: { uScene: scene, uSoft: scene, uMean: mean }, target: shown });
      const px = Array.from(gpu.readFloats(shown)).filter((_, i) => i % 4 === 0);
      return { second, bead: px.reduce((a, b) => a + b, 0) / px.length };
    };
    return { one: of('vec3(0.2, 0.3, 0.1)'), half: of('vec3(p.y < 0.5 ? 0.1 : 0.3)'), across: read('vec3(0.5 * p.x)'), up: read('vec3(0.5 * p.y)') };
  });
  console.log(JSON.stringify(found));
  [0.2, 0.3, 0.1].forEach((v, k) => [0, 4].forEach((pixel) => assert.ok(Math.abs(found.one[pixel + k] - v) < 1e-4, `a scene of one colour gives ${found.one}`)));
  assert.ok(Math.abs(found.half[0] - 0.2) < 0.004, `half of 0.1 and half of 0.3 give ${found.half[0]}`);
  for (const way of ['across', 'up']) assert.ok(Math.abs(found[way].second - found[way].bead) < 0.005, `${way}: the mean is ${found[way].second}, and a bead shows ${found[way].bead}`);
});

test('5. geometry hands the space the mean of its scene', async () => {
  const handed = await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/geometry.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const [w, h] = [160, 90];
    const found = [];
    const effect = module.create({ ...gpu, pass: (one) => { if (one.inputs?.uSoft) found.push(one.inputs.uMean ? Array.from(gpu.readFloats(one.inputs.uMean)) : null); return gpu.pass(one); } }, { seed: 5 });
    const [input, output] = [gpu.create(w, h, 'rgba8'), gpu.create(w, h, 'rgba8')];
    gpu.upload(input, w, h, Uint8Array.from({ length: 4 * w * h }, (_, i) => [124, 149, 89, 255][i % 4]));
    const values = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), amount: 1, takeover: 1, wheel: 1, folds: 12, iris: 1, space: 1, places: 1, visits: 14, painted: 0.35 };
    effect.apply({ input, output, values, info: { seconds: 4 }, width: w, height: h });
    effect.dispose();
    return found;
  });
  assert.ok(handed.length > 0, 'no space was drawn: this check met nothing');
  // 124, 149 and 89 in linear light.
  for (const mean of handed) [0.2016, 0.3005, 0.1001].forEach((v, k) => [0, 4].forEach((pixel) => assert.ok(mean && Math.abs(mean[pixel + k] - v) < 0.002, `handed ${mean}`)));
});
