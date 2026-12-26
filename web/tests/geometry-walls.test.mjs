// FX-103: the wide plain walls of a fractal space (lib/fractal-space.js) carry rings within rings.
// The module as it was before FX-98 (fractal-space-before.mjs) draws the same pixels up to `restyle` 1.7 as the module before FX-103, so
// it stands for the walls as they were. What this file holds, over six moments of each of the nine families:
//   1. the forms have not moved: each ray stops at the same distance, to the bit;
//   2. few blocks of a picture are without detail in light and dark;
//   3. the scene on the walls is not cut where one cell meets the next: on the two sides of such an edge a wall shows the same;
//   4. the gold world, one yellow by itself, holds more hues at a `restyle` of 1.72, which the draft has at 0.85;
//   5. a fold's bright edge is no wide band where the view is close to a wall: version 15 of the DMT draft at second 25, at level 1;
//   6. the way ends in light and dark, and not in a flat panel of haze, in the hall, the passage and the plain;
//   7. a scene of small cells of every colour, which the DMT draft's cells make of any picture, is laid on a ringed wall by its soft copy, so
//      that the wall is not covered with patches of no form; and `geometry` hands the space that copy;
//   8. a bead keeps its glow: the ring of eight of version 3 of the DMT draft at second 12 is as light as it was;
//   9. the rim of a ring is a bright line, for each of the three ways a surface lies, and no line stands where there is no rim;
//  10. somebody in the place is drawn the same with the rings and without them, outside the gold world;
//  11. each size of ring has a hue of its own, from its number and from the part of the wheel it takes.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, serve, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { FAMILIES, SKINS } from '../lib/fractal-space.js';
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
  // One for each module, kept: a browser takes seconds to make these programs in software, and both modules name theirs alike.
  const gpu = ((window.__gpus ??= {})[file] ??= createGpu(document.createElement('canvas')));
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
  // How light and dark the way's end is: within 0.35 half heights of the far point, where a ray meets nothing and all that is seen is haze, the rms of
  // the lightness less its mean over 7 by 7 pixels, as in `flat`; and of how many pixels.
  const ending = (at, px, [x, y]) => {
    const light = Float64Array.from({ length: w * h }, (_, i) => { const v = 0.2126 * px[4 * i] + 0.7152 * px[4 * i + 1] + 0.0722 * px[4 * i + 2]; return v > 0.008856 ? 116 * Math.cbrt(v) - 16 : 903.3 * v; });
    const inside = (u, v) => u >= 0 && v >= 0 && u < w && v < h && Math.hypot((2 * (u + 0.5) - w) / h - x, (2 * (v + 0.5) - h) / h - y) < 0.35 && at[4 * (v * w + u) + 3] >= 8;
    let [sum, count] = [0, 0];
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      if (!inside(u, v)) continue;
      let [m, n] = [0, 0];
      // Haze beside haze alone, so that the rim of a wall is not counted.
      for (let b = v - 3; b <= v + 3; b++) for (let a = u - 3; a <= u + 3; a++) if (inside(a, b)) { m += light[b * w + a]; n += 1; }
      sum += (light[v * w + u] - m / n) ** 2;
      count += 1;
    }
    return [count, sum];
  };
  const beads = (px, all) => all.map(([u, v]) => {
    let sum = 0;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const i = 4 * ((Math.round(v * h) + y) * w + Math.round(u * w) + x); sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; }
    return sum / 81;
  });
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
  const found = places.map((place) => {
    if (what === 'hues') return hues(drawn(colour, place, 'vec3(0.5)'));
    if (what === 'reach') {
      // How far each ray went, bit for bit, as two sums of 32 bits, and how many went a way of their own: the numbers themselves are too many to send.
      const far = new Uint32Array(drawn(where, place, 'vec3(0.5)').filter((_, i) => i % 4 === 3).buffer);
      let [a, b] = [2166136261, 5381];
      for (const bits of far) { a = Math.imul(a ^ bits, 16777619) >>> 0; b = (Math.imul(b, 33) + (bits ^ (bits >>> 15))) >>> 0; }
      return { sum: `${a} ${b}`, rays: far.length, kinds: new Set(far).size };
    }
    // The light of each of the discs `at`, 4 pixels wide each way from its middle, given as shares of the frame.
    if (what === 'beads') return beads(drawn(colour, place, 'vec3(0.3)'), place.at);
    if (what === 'ending') return ending(drawn(where, place, 'vec3(0.5)'), drawn(colour, place, 'vec3(p, 0.3)'), module.spaceOf(place).uFar);
    return what === 'flat' ? flat(drawn(colour, place, 'vec3(p, 0.3)')) : cut(drawn(where, place, 'vec3(0.5)'), drawn(colour, place, 'vec3(p, 0.5)'));
  });
  [scene, target].forEach((one) => gpu.release(one));
  return found;
}, { file, what, painted, places });
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const said = (list) => FAMILIES.map(({ name }, f) => `${name} ${mean(list.slice(6 * f, 6 * f + 6)).toFixed(3)}`).join(', ');

test('1. the forms have not moved', async () => {
  const [now, then] = [await measured(NOW, 'reach', 0), await measured(THEN, 'reach', 0)];
  now.forEach((frame, i) => assert.equal(frame.sum, then[i].sum, `place ${i} has moved`));
  console.log(`${now.reduce((all, { rays }) => all + rays, 0)} rays`);
  assert.ok(now.every(({ kinds }) => kinds > 1000), 'every ray went as far: this check met nothing');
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

test('5. an edge is no wide band where the view is close to a wall', async () => {
  // The place as geometry has it there: its fourth stay (`spaceStayOf` 3) and the 62nd look.
  const place = { number: 3, folds: 14, world: 'neon', seed: 1999519053, seconds: 25, restyle: 2.5, look: { count: 62, mix: 1 } };
  const [[now], [then]] = [await measured(NOW, 'flat', 0.33, [place]), await measured(THEN, 'flat', 0.33, [place])];
  console.log(`bare: ${now.toFixed(3)} now and ${then.toFixed(3)} as it was`);
  assert.ok(now < 0.02, `${now.toFixed(3)} of the picture is bare`);
});

test('6. the way ends in light and dark and not in a flat panel', async () => {
  const low = [];
  for (const name of ['hall', 'passage', 'plain']) {
    const family = FAMILIES.findIndex((one) => one.name === name);
    const places = Array.from({ length: name === 'plain' ? 30 : 10 }, (_, j) => ({ family, number: j, seed: 13 * family + j, world: WORLDS[j % 5].name, seconds: 2 + 3.1 * j, restyle: 1 }));
    const rms = async (file) => {
      const all = await measured(file, 'ending', 0.33, places);
      const [count, sum] = [0, 1].map((k) => all.reduce((total, one) => total + one[k], 0));
      assert.ok(count > 800, `${name}: ${count} pixels of haze: this check met nothing`);
      return [Math.sqrt(sum / count), count];
    };
    const [[now, count], [then]] = [await rms(NOW), await rms(THEN)];
    console.log(`${name}: ${now.toFixed(2)} now and ${then.toFixed(2)} as it was, over ${count} pixels`);
    if (!(now > 3 * then)) low.push(name);
  }
  assert.deepEqual(low, []);
});

/** Of 100 pairs of neighbouring pixels on a ringed wall with no line of its rings between them, how many stand over a quarter of the wheel apart in
 *  hue, over a scene of small cells of many colours: with its soft copy handed over as such, and with the sharp one in its place. */
const speckled = (places) => session.page.evaluate(async (places) => {
  const { createGpu } = await import('./lib/gpu.js');
  const { spaceProgram, spaceOf } = await import('./lib/fractal-space.js');
  const gpu = createGpu(document.createElement('canvas'));
  const [w, h] = [320, 180];
  const [cells, soft, target] = [gpu.create(w, h, 'rgba32f'), gpu.create(80, 45, 'rgba32f'), gpu.create(w, h, 'rgba32f')];
  gpu.pass({ program: gpu.program('made-for-a-test/cells', 'out vec4 c; void main() { float n = fract(sin(dot(floor(gl_FragCoord.xy / 5.0), vec2(12.9898, 78.233))) * 43758.5453); c = vec4(max(cos(6.28318 * (n + vec3(0.0, 0.33, 0.67))), 0.0), 1.0); }'), target: cells });
  // The mean over 31 by 31 of its pixels, a sixth of its height, which hides cells of 5.
  gpu.pass({ program: gpu.program('made-for-a-test/soft', 'uniform sampler2D uImage; out vec4 c; void main() { c = vec4(0.0); ivec2 at = ivec2(gl_FragCoord.xy * 4.0); for (int y = -15; y <= 15; y++) for (int x = -15; x <= 15; x++) c += texelFetch(uImage, clamp(at + ivec2(x, y), ivec2(0), textureSize(uImage, 0) - 1), 0); c /= 961.0; }'), inputs: { uImage: cells }, target: soft });
  const text = spaceProgram({ program: (_, fragment) => fragment });
  const [last, before] = ['outColour = vec4(c, 1.0);', '    // The coordinate that is nothing on the surface itself is y for every skin'];
  if (!text.includes(last) || !text.includes(before)) throw new Error('the program has changed');
  const where = gpu.program('made-for-a-test/ringed', text.replace('out vec4 outColour;', 'out vec4 outColour; vec2 told;').replace(before, `    told = vec2(walled, lined);\n${before}`).replace(last, 'outColour = vec4(told, 0.0, 1.0);'));
  const drawn = (program, place, copy) => {
    gpu.pass({ program, inputs: { uScene: cells, uSoft: copy }, uniforms: { ...spaceOf(place), uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: 0.35 }, target });
    return Float32Array.from(gpu.readFloats(target));
  };
  const hueOf = (px, i) => {
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    const [most, chroma] = [Math.max(r, g, b), Math.max(r, g, b) - Math.min(r, g, b)];
    if (chroma < 0.03) return -1;
    return (most === r ? ((g - b) / chroma + 6) % 6 : most === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) / 6;
  };
  const sums = [[0, 0], [0, 0]];
  for (const place of places) {
    const at = drawn(where, place, soft);
    const plain = (i) => at[i] > 0.9 && at[i + 1] > 0.12;
    [soft, cells].forEach((copy, k) => {
      const px = drawn(spaceProgram(gpu), place, copy);
      for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) for (const e of [4, 4 * w]) {
        const i = 4 * (y * w + x);
        if (!plain(i) || !plain(i + e)) continue;
        const [a, b] = [hueOf(px, i), hueOf(px, i + e)];
        if (a < 0 || b < 0) continue;
        sums[k][0] += 1;
        if (Math.min(Math.abs(a - b), 1 - Math.abs(a - b)) > 0.25) sums[k][1] += 1;
      }
    });
  }
  return sums;
}, places);

test('7. a scene of small cells of every colour does not cover a ringed wall with patches', async () => {
  const [[pairs, patches], [others, sharp]] = await speckled(PLACES.filter(({ number }) => number < 2));
  const [now, then] = [(100 * patches) / pairs, (100 * sharp) / others];
  console.log(`${now.toFixed(2)} of 100 pairs by the soft copy, ${then.toFixed(2)} by the sharp one, of ${pairs}`);
  assert.ok(pairs > 50000, 'few ringed walls: this check met nothing');
  assert.ok(now < 0.5 * then, `${now.toFixed(2)} by the soft copy and ${then.toFixed(2)} by the sharp one`);
});

test('7. geometry hands the space the soft copy of its scene', async () => {
  const handed = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/geometry.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const [w, h] = [160, 90];
    const found = [];
    const effect = module.create({ ...gpu, pass: (one) => { if (one.inputs?.uSoft) found.push(one.inputs); return gpu.pass(one); } }, { seed: 5 });
    const [input, output] = [gpu.create(w, h, 'rgba8'), gpu.create(w, h, 'rgba8')];
    // Upright lines a pixel wide, black and white: the soft copy is grey, a little less so in the outer columns.
    gpu.upload(input, w, h, Uint8Array.from({ length: 4 * w * h }, (_, i) => (i % 4 === 3 || (i >> 2) % 2 ? 255 : 0)));
    const values = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), amount: 1, takeover: 1, wheel: 1, folds: 12, iris: 1, space: 1, places: 1, visits: 14, painted: 0.35 };
    let spread = null;
    const pass = found.push.bind(found);
    found.push = (inputs) => { const px = gpu.readFloats(inputs.uSoft); const red = Array.from(px).filter((_, i) => i % 4 === 0); spread = [Math.min(...red), Math.max(...red)]; return pass(inputs); };
    effect.apply({ input, output, values, info: { seconds: 4 }, width: w, height: h });
    effect.dispose();
    return { times: found.length, spread };
  });
  assert.ok(handed.times > 0, 'no soft copy reached a space');
  assert.ok(handed.spread[0] > 0.2 && handed.spread[1] < 0.8, `from ${handed.spread[0]} to ${handed.spread[1]}: not soft`);
});

test('8. a ring of beads keeps its glow', async () => {
  // The place as geometry has it there, at a `restyle` that leaves its colours as the module before FX-98 has them.
  const AT = [[316, 126], [361, 146], [379, 193], [354, 243], [299, 261], [252, 230], [243, 180], [269, 139]].map(([x, y]) => [x / 600, y / 337.5]);
  const place = { number: 0, folds: 16, world: 'cold', seed: 2145144636, seconds: 12, restyle: 1.7, at: AT };
  const [[now], [then]] = [await measured(NOW, 'beads', 0.33, [place]), await measured(THEN, 'beads', 0.33, [place])];
  console.log(`light now ${now.map((v) => v.toFixed(2)).join(' ')}; as it was ${then.map((v) => v.toFixed(2)).join(' ')}`);
  assert.ok(then.every((v) => v > 0.07), 'the beads are not where they were: this check met nothing');
  now.forEach((v, i) => assert.ok(v > 0.9 * then[i], `bead ${i}: ${v.toFixed(2)} for ${then[i].toFixed(2)}`));
});

/** One place drawn small by the program changed as `changes` say, each [the text, what stands for it], with a grey scene. `being` takes the
 *  program with somebody in it. */
const changed = (place, changes, being = false) => session.page.evaluate(async ({ place, changes, being }) => {
  const { createGpu } = await import('./lib/gpu.js');
  const { spaceProgram, spaceOf } = await import('./lib/fractal-space.js');
  const gpu = ((window.__gpus ??= {}).changed ??= createGpu(document.createElement('canvas')));
  const [w, h] = [240, 135];
  const [grey, target] = [gpu.create(8, 8, 'rgba32f'), gpu.create(w, h, 'rgba32f')];
  gpu.pass({ program: gpu.program('made-for-a-test/grey', 'out vec4 c; void main() { c = vec4(vec3(0.4), 1.0); }'), target: grey });
  const text = changes.reduce((all, [from, to]) => {
    if (all.split(from).length !== 2) throw new Error(`the program has changed: ${from}`);
    return all.replace(from, () => to);
  }, spaceProgram({ program: (_, fragment) => fragment }, being));
  gpu.pass({ program: gpu.program(`made-for-a-test/${changes.join()}`, text), inputs: { uScene: grey, uSoft: grey }, uniforms: { ...spaceOf(place), uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: 0.33 }, target });
  return Array.from(gpu.readFloats(target));
}, { place, changes, being });
const LAST = 'outColour = vec4(c, 1.0);';
const told = (four) => [[LAST, `outColour = vec4(${four});`]];
const OF_SKIN = { floors: 'star', sides: 'passage', faces: 'flower' };

test('9. the rim of a ring is a bright line, however the surface lies', async () => {
  assert.deepEqual(Object.keys(OF_SKIN), SKINS);
  for (const [skin, name] of Object.entries(OF_SKIN)) {
    const family = FAMILIES.findIndex((one) => one.name === name);
    assert.equal(FAMILIES[family].skin ?? 'floors', skin);
    const place = { family, shape: 0, number: family, seed: 7 * family, world: 'cold', seconds: 4, restyle: 1 };
    const px = await changed(place, told('seenAs(c), walled, wall.trap.x, walled == 1.0 && min(wall.trap.x, wall.trap.z) > 0.2 && lined < 0.15 ? 1.0 : 0.0'));
    const [rim, beside] = [[], []];
    let stray = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 1] < 0.95) continue;
      if (px[i + 2] < 0.02) rim.push(px[i]);
      else if (px[i + 2] > 0.09 && px[i + 2] < 0.16) beside.push(px[i]);
      stray += px[i + 3];
    }
    const times = mean(rim) / mean(beside);
    console.log(`${skin}: a rim is ${times.toFixed(2)} times as light as what is beside it, of ${rim.length} and ${beside.length}; ${stray} stray`);
    assert.ok(rim.length > 40 && beside.length > 100, `${skin}: this check met nothing`);
    assert.ok(times > 1.5, `${skin}: ${times.toFixed(2)}`);
    assert.equal(stray, 0, `${skin}: ${stray} pixels of a line, bright or dark, where there is no rim`);
  }
});

test('10. somebody in the place is drawn the same with the rings and without them', async () => {
  const place = { number: 0, folds: 16, world: 'cold', seed: 2145144636, seconds: 12, restyle: 2.2395834375, look: { count: 26, mix: 1 }, beings: 1, visit: { into: 2, length: 4.563, places: 1 } };
  const mask = [['bool its = onBeing', 'bool its = onBeing; somebody = its ? 1.0 : 0.0; bool dummy = onBeing'], ['out vec4 outColour;', 'out vec4 outColour; float somebody = 0.0;'], [LAST, 'outColour = vec4(c, somebody);']];
  const none = [['  walled = 1.0 - smoothstep(GEM_FROM', '  walled = 0.0 * smoothstep(GEM_FROM'], ['smoothstep(0.0, 0.1, aside));', '0.0 * aside);']];
  const [ringed, plain] = [await changed(place, mask, true), await changed(place, [...mask, ...none], true)];
  let [own, far, other] = [0, 0, 0];
  for (let i = 0; i < ringed.length; i += 4) {
    const off = Math.max(...[0, 1, 2].map((k) => Math.abs(ringed[i + k] - plain[i + k])));
    if (ringed[i + 3] === 1) { own += 1; far = Math.max(far, off); } else other = Math.max(other, off);
  }
  console.log(`${own} pixels of somebody, at most ${far} apart; of the place at most ${other.toFixed(3)}`);
  assert.ok(own > 3000 && other > 0.1, 'nobody there, or no rings: this check met nothing');
  assert.equal(far, 0);
});

test('11. each size of ring has a hue of its own', async () => {
  const family = FAMILIES.findIndex(({ name }) => name === 'passage');
  const place = { family, shape: 0, number: family, seed: 7 * family, world: 'ember', seconds: 9, restyle: 1 };
  // The largest rings, the next inside them and the wall between, as 1, 2 and 3 in the last number, with the hue they are given behind the point.
  const size = '(walled < 0.95 ? 0.0 : wall.pods.y > 0.9 ? 2.0 : wall.pods.x > 0.9 && wall.pods.y < 0.1 ? 1.0 : wall.pods.x < 0.1 && wall.pods.y < 0.1 ? 3.0 : 0.0)';
  const px = await changed(place, [['out vec4 outColour;', 'out vec4 outColour; float told = 0.0;'], ['    vec3 base = paint(hue);', '    told = hue; vec3 base = paint(hue);'], ...told(`c, ${size} + 0.999 * fract(told)`)]);
  const [colours, numbers] = [[1, 2, 3].map(() => [0, 0, 0]), [1, 2, 3].map(() => [0, 0])];
  for (let i = 0; i < px.length; i += 4) {
    const of = Math.floor(px[i + 3]) - 1;
    if (of < 0) continue;
    [0, 1, 2].forEach((k) => { colours[of][k] += px[i + k]; });
    [Math.cos, Math.sin].forEach((wave, k) => { numbers[of][k] += wave((2 * Math.PI * (px[i + 3] % 1)) / 0.999); });
  }
  const least = (turns) => Math.min(...[[0, 1], [0, 2], [1, 2]].map(([a, b]) => { const d = Math.abs(turns[a] - turns[b]) % 1; return 360 * Math.min(d, 1 - d); }));
  // In the ember world, whose own colours are near one another, the picture's hues part by the wheel; and by their numbers.
  const seen = least(colours.map(([r, g, b]) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) / (2 * Math.PI)));
  const given = least(numbers.map(([x, y]) => Math.atan2(y, x) / (2 * Math.PI)));
  console.log(`the nearest two sizes are ${seen.toFixed(0)} degrees apart as seen, and ${given.toFixed(0)} by their numbers`);
  assert.ok(seen > 25, `${seen.toFixed(0)} degrees as seen`);
  assert.ok(given > 25, `${given.toFixed(0)} degrees by their numbers`);
});
