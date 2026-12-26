// FX-77: `geometry`'s `space`, a place at the top as a space in three dimensions (lib/fractal-space.js), and `painted`.
// What this file holds:
//   1. `space` 0 and `space` left out draw the same pixels, at the opening and at the top, and compile no space;
//   2. the same seed, time and place draw the same pixels twice, and half a second later the picture has moved;
//   3. a run holds no black or flat frame: every shape of every family (FX-86) in every world has light, colour and detail,
//      and in every drawing of a look less than a tenth of it is black;
//   4. a shape is the same left and right, and top and bottom, where its `mirror` says so and nothing sways;
//   5. below `iris` 1 the space is seen inside the disc alone, and the picture beyond the rim is as with `iris` 0;
//   6. `painted` brings the scene onto the surfaces, in every drawing: two scenes differ in a space at 1 and not at 0;
//   7. the stay a space is drawn from is the first of a row of equal places, so that nothing jumps with no cover over it; the
//      families are dealt evenly and never the same twice in a row at `places` 1; the seed reaches every shape; a passage and
//      a flower are laid their own way, the light in the middle is the rose's, and the way ends in haze;
//   8. the draft at intensity 0 is the input in the middle of the top;
//   9. where a clock of the space starts again (its hue, its flight, its turn, its bands) the picture does not jump, in any
//      world, in the first three minutes, nor where a look begins;
//  10. the draft's space is brighter at a full sound than at none, and a `shine` at or under the draft's own with no sound
//      draws it as it was made; it is brighter in every drawing of a look;
//  11. `geometry` draws a stay as the space of its own number and cells in the run's world and look, for each family in each
//      world;
//  12. a dissolve mixes the space of the stay before with that of the stay after, in that order;
//  13. where the next stay shows the same place, the picture is the same to the byte with the clock held;
//  14. what the draft's note says of `painted`, and what the page calls each way in, are what the draft draws;
//  15. below the space, where the draft shows the tunnel's lines and dots, their colour does not jump either where their
//      travel or their turn starts again, nor as the clock leaves 0;
//  16. nor do the drawn wheel, which the draft shows behind closed eyes from 0.8 until its space is there, in any of its forms, and the
//      drawn being, where one of their clocks starts again;
//  17. FX-87, the flight: the way ahead winds out of the middle of the picture and the view tips into the bends, but not where the
//      place is a pair of eyes; its pace swells; it is worked out from the seed, the family and the time alone;
//      Its waves share no few repeats with the surface. The shader draws that way: the tip is the roll and the bank together, and the far point is where its own rays see it;
//  18. no surface comes near the view in two minutes of any shape, by a distance that is the shader's own;
//  19. no gate comes round the same: a repeat of the surface further on, the picture is about as changed as half a repeat on;
//  20. the march's steps are short enough: with steps of a quarter the picture is the same to under 3 levels;
//  21. the light at the far end stands where the way's far point is seen, and a wall before it hides most of it;
//  22. FX-98: every look of every world, in each palette and drawing, holds several hues, and the two colours of the drawing of that
//      name stand a quarter of the wheel apart or more;
//  23. up to `restyle` 1.7, and in the gold world up to 1 (FX-103), the numbers a space is drawn from are what they were before FX-98, and
//      the new ones are 0. FX-103 lays rings on its wide walls at every `restyle`, so that its bytes are not: that its forms have not moved is
//      held by geometry-walls.test.mjs;
//  24. the accents colour the look and not the scene: a red and a blue scene on the walls keep their hue, filled, outlined and in panes;
//  25. the accents come in evenly from `restyle` 1.7 to 2.5, and the gold world takes them on its smaller forms alone, from 1 to 1.7 with its
//      look's colours (FX-103), while its other drawings wait for 1.7;
//  26. a yellow in the shade goes to red where it is the redder and to green where it is the greener;
//  27. FX-112: with `places` at 0, as below 0.8 on the draft's slider, the space is in the colours of the run's own world.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, compare, pageRender, pictureArgs } from './pagetools.mjs';
import { DRAWINGS, FAMILIES, LOOK_PALETTES, SKINS, SPACE_COLOURS, SPACE_SHINE, PACE, STEPS, STRIDE, WINDS, clearanceOf, familyOf, flightOf, spaceLookOf, spaceOf, spaceSize, twoOf, SPACE_ROWS } from '../lib/fractal-space.js';
import { MORPH_RATES, STRIPES_WHOLE, WHEEL_FORMS, WHEEL_RATES, WHOS, WORLDS, changeKind, looksAt, placesOf, ringsFrom, spaceStayOf, speeds, stayValues, worldOf } from '../effects/geometry.js';

import * as THEN from './fractal-space-before.mjs';

const THEN_FILE = path.join(ROOT, 'web/tests/fractal-space-before.mjs');
/** The text of that file: web/lib/fractal-space.js before FX-98, with the header, import and program key its own header names. */
const THEN_SHA256 = '037dad0035ce54b23d08c19fafbf4985f26e6cbf15bd8b668ae9769aeec98862';

const WIDTH = 160;
const HEIGHT = 90;
const PROFILE = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/dmt-draft.json'), 'utf8'));
const GEOMETRY = PROFILE.effects.find((use) => use.effect === 'geometry');

/** A picture made here: bands of one hue, light and dark, over a slope of light. */
function scene([r, g, b], width = WIDTH, height = HEIGHT) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const light = (0.35 + (0.5 * y) / height) * ((x >> 4) % 2 ? 1 : 0.4);
      [r, g, b].forEach((v, c) => { rgb[3 * (y * width + x) + c] = Math.round(v * light); });
    }
  }
  return { width, height, rgb };
}
const RED = scene([255, 40, 20]);
const BLUE = scene([20, 90, 255]);

/** Every shape of every family, by its two indices. */
const SHAPES = FAMILIES.flatMap(({ shapes }, family) => shapes.map((_, shape) => ({ family, shape })));
const named = ({ family, shape }) => `${FAMILIES[family].name} ${shape}`;

/** `spaceOf` with the look `geometry` hands it at `restyle` changes a second. */
const spaceAt = (one, seconds, restyle = 0) => spaceOf({ ...one, seconds, restyle, look: looksAt(restyle, seconds, one.seed) });

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** `geometry` alone, its defaults with `values` over them, drawn once for each of `infos` on one instance, and whether the
 *  space's program was made. */
function draw(picture, values, infos, seed = 5) {
  return session.page.evaluate(async ({ picture, values, infos, seed }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/geometry.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    let made = false;
    const watched = { ...gpu, program: (key, body) => { made ||= key === 'geometry/space'; return gpu.program(key, body); } };
    const effect = module.create(watched, { seed });
    const { width, height } = picture;
    const bytes = Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const input = gpu.create(width, height, 'rgba8');
    gpu.upload(input, width, height, bytes);
    const output = gpu.create(width, height, 'rgba8');
    const all = { ...Object.fromEntries(module.params.map((p) => [p.name, p.default])), ...values };
    const drawn = infos.map((info) => {
      effect.apply({ input, output, values: all, info, width, height });
      return Array.from(gpu.readback(output)).filter((_, i) => i % 4 !== 3);
    });
    effect.dispose();
    return { drawn: drawn.map((rgb) => ({ width, height, rgb })), made };
  }, { picture: pictureArgs(picture), values, infos, seed });
}

/** The draft's top with its space: the whole place, no cover, at a still clock. */
const TOP = { amount: 1, takeover: 1, wheel: 1, folds: 12, iris: 1, space: 1, places: 1, visits: 14, rooms: 0.35 };

test('1. space 0 and space left out draw the same pixels, and no space is made', async () => {
  for (const values of [{ ...TOP, space: undefined }, { ...TOP, iris: 0.4, space: undefined }]) {
    delete values.space;
    const infos = [{ seconds: 2, sinceTop: 7 }, { seconds: 9, sinceTop: 14.4 }];
    const without = await draw(RED, values, infos);
    const zero = await draw(RED, { ...values, space: 0, painted: 1 }, infos);
    zero.drawn.forEach((frame, i) => samePixels(frame, without.drawn[i], `frame ${i}`));
    assert.equal(zero.made, false, 'a space was made at 0');
  }
});

test('2. the same seed, time and place draw the same pixels twice, and half a second later the picture has moved', async () => {
  const infos = [{ seconds: 3, sinceTop: 6 }, { seconds: 3.5, sinceTop: 6.5 }];
  const one = await draw(RED, TOP, infos);
  const two = await draw(RED, TOP, infos);
  assert.ok(one.made);
  one.drawn.forEach((frame, i) => samePixels(frame, two.drawn[i], `frame ${i}`));
  const moved = compare(one.drawn[0], one.drawn[1]).mean;
  assert.ok(moved > 4, `half a second changed the picture by ${moved} levels`);
});

/** How many hues a picture holds: the hue of each pixel in 12 sectors, weighed by its chroma, as the exponent of the shares' entropy.
 *  1 is one hue and 12 all alike. `rgb` is levels. */
function huesOf(rgb) {
  const shares = new Array(12).fill(0);
  for (let i = 0; i < rgb.length; i += 3) {
    const [r, g, b] = [rgb[i], rgb[i + 1], rgb[i + 2]];
    const high = Math.max(r, g, b);
    const chroma = high - Math.min(r, g, b);
    if (chroma <= 0) continue;
    const turn = (high === r ? ((g - b) / chroma + 6) % 6 : high === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) / 6;
    shares[Math.floor(12 * turn) % 12] += chroma;
  }
  const all = shares.reduce((a, b) => a + b, 0);
  return Math.exp(-shares.reduce((sum, v) => sum + (v > 0 ? (v / all) * Math.log(v / all) : 0), 0));
}

/** Spaces drawn from their uniforms: for each, its light, its spread, the shares near black, its colour, its mean colour and
 *  its detail (the mean step between neighbours), the light of its middle (the inner eighth each way) and, with `keep`, its
 *  colours; `hues` is `huesOf` its picture. `black` counts what is dark to the eye, `none` a linear light under 0.004. */
function spaces(list, extra = {}, keep = false) {
  return session.page.evaluate(async ({ list, extra, keep, counting }) => {
    const hues = new Function(`return ${counting}`)();
    const { createGpu } = await import('./lib/gpu.js');
    const { spaceProgram } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const [w, h] = [112, 63];
    const sceneTexture = gpu.create(8, 8, 'rgba32f');
    gpu.pass({ program: gpu.program('made-for-a-test/grey', 'out vec4 c; void main() { c = vec4(0.2, 0.2, 0.2, 1.0); }'), target: sceneTexture });
    const target = gpu.create(w, h, 'rgba32f');
    return list.map((uniforms) => {
      gpu.pass({ program: spaceProgram(gpu), inputs: { uScene: sceneTexture }, uniforms: { ...uniforms, uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: 0, ...extra }, target });
      const f = gpu.readFloats(target);
      const light = [];
      const mean3 = [0, 0, 0];
      let colour = 0;
      let sides = 0;
      let ends = 0;
      let none = 0;
      let detail = 0;
      const middle = [];
      const rgb = [];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const at = 4 * (y * w + x);
          if (0.2126 * f[at] + 0.7152 * f[at + 1] + 0.0722 * f[at + 2] < 0.004) none += 1;
          const c = [f[at], f[at + 1], f[at + 2]].map((v) => Math.max(v, 0) ** (1 / 2.2));
          c.forEach((v, i) => { mean3[i] += v / (w * h); });
          light.push(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
          if (Math.abs(x + 0.5 - w / 2) < w / 16 && Math.abs(y + 0.5 - h / 2) < h / 16) middle.push(light.at(-1));
          rgb.push(...c.map((v) => 255 * Math.min(1, v)));
          if (x > 0) detail += Math.abs(light.at(-1) - light.at(-2));
          colour += Math.max(...c) - Math.min(...c);
          sides += Math.abs(f[at + 1] - f[4 * (y * w + (w - 1 - x)) + 1]);
          ends += Math.abs(f[at + 1] - f[4 * ((h - 1 - y) * w + x) + 1]);
        }
      }
      const n = light.length;
      const mean = light.reduce((a, b) => a + b, 0) / n;
      return { mean, mean3, rgb: keep ? rgb : [], hues: hues(rgb), middle: middle.reduce((a, b) => a + b, 0) / middle.length, detail: detail / n, none: none / n, spread: Math.sqrt(light.reduce((a, b) => a + (b - mean) ** 2, 0) / n), black: light.filter((v) => v < 0.06).length / n, colour: colour / n, sides: sides / n, ends: ends / n, finite: light.every(Number.isFinite) };
    });
  }, { list, extra, keep, counting: huesOf.toString() });
}

const TIMES = [0, 10, 20, 30];

/** Every colour off and the outlined drawing alone: the surfaces give no light then, nor does the glow about them, and what is
 *  left is the haze's own small grey, by how far each ray went: a picture of depth. */
const DEPTH = { uMid: [0, 0, 0], uSwing: [0, 0, 0], uEdgeLight: [0, 0, 0], uDrawn: [1, 0, 0], uBall: 0 };

/** How alike two pictures are, whatever their brightness and contrast: 1 where one is the other. */
function alike(a, b) {
  const [ma, mb] = [a, b].map((v) => v.reduce((x, y) => x + y, 0) / v.length);
  let [ab, aa, bb] = [0, 0, 0];
  a.forEach((v, i) => { ab += (v - ma) * (b[i] - mb); aa += (v - ma) ** 2; bb += (b[i] - mb) ** 2; });
  return ab / Math.sqrt(aa * bb);
}

test('3. every shape in every world has light, detail and colour and no black, as it was made and in every drawing', async () => {
  const list = [];
  for (const { name: world } of WORLDS) {
    for (const one of SHAPES) {
      for (const seconds of TIMES) {
        list.push({ what: `${named(one)}, ${world}, ${seconds} s, as made`, uniforms: spaceOf({ ...one, world, seconds }) });
        DRAWINGS.forEach((drawing, d) => {
          // The first change of look that brings this drawing after `seconds`, so that the palettes come round too.
          let count = Math.round(2.5 * seconds);
          while (spaceLookOf(0, count, world).drawing !== d) count += 1;
          list.push({ what: `${named(one)}, ${world}, ${seconds} s, ${drawing}`, uniforms: spaceOf({ ...one, world, seconds, restyle: 2.5, look: { count, mix: 1 } }) });
        });
      }
    }
  }
  const got = await spaces(list.map((one) => one.uniforms));
  const range = (k) => [Math.min(...got.map((g) => g[k])), Math.max(...got.map((g) => g[k]))].map((v) => v.toFixed(2)).join(' to ');
  console.log(`${got.length} frames: light ${range('mean')}, spread ${range('spread')}, black ${range('black')}, colour ${range('colour')}, none ${range('none')}`);
  const bad = [];
  got.forEach((g, i) => {
    const faults = Object.entries({ finite: g.finite, light: g.mean > 0.12 && g.mean < 0.8, flat: g.spread > 0.09, black: g.black < 0.45, grey: g.colour > 0.1, none: g.none < 0.1 }).filter(([, held]) => !held);
    if (faults.length) bad.push(`${list[i].what}: ${faults.map(([k]) => k)} (light ${g.mean.toFixed(2)}, spread ${g.spread.toFixed(3)}, colour ${g.colour.toFixed(2)}, none ${g.none.toFixed(2)})`);
  });
  assert.deepEqual(bad, []);
});

test('4. a shape is the same left and right where it is mirrored, and top and bottom where it is mirrored twice', async () => {
  const mirrored = SHAPES.filter(({ family, shape }) => FAMILIES[family].shapes[shape].mirror > 0);
  // In flat panes, where the light from above weighs least, on a straight way.
  const level = { uRoll: 0, uSway: [0, 0], uPulse: 0, uDrawn: [0, 0, 1], uBend: 0, uLean: [0, 0], uBank: 0, uEnd: [0, 0], uFar: [0, 0] };
  const drawn = mirrored.map((one) => spaceOf({ ...one, number: 2, seed: 9, seconds: 4 }));
  const got = await spaces(drawn, level);
  // Lit from above, a shape's two halves differ by their light alone: they are held to the same shape mirrored once.
  const once = await spaces(drawn, { ...level, uMirror: 1 });
  let twice = 0;
  got.forEach((g, i) => {
    assert.ok(g.sides < 0.01, `${named(mirrored[i])}: ${g.sides}`);
    const { family, shape } = mirrored[i];
    if (FAMILIES[family].shapes[shape].mirror !== 2) return;
    twice += 1;
    assert.ok(g.ends < 0.75 * once[i].ends, `${named(mirrored[i])}: ${g.ends}, and ${once[i].ends} mirrored once`);
  });
  assert.ok(twice >= 2);
});

test('a change of look: none up to restyle 1.7 (1 in the gold world), and whole at 2.5, in colour and in detail, in every world', async () => {
  for (const { name: world } of WORLDS) {
    for (const seconds of [0, 3.3, 40]) {
      const one = { number: 1, seed: 6, world };
      const still = spaceOf({ ...one, seconds });
      for (const restyle of world === 'gold' ? [0.4, 1] : [0.4, 1, 1.7]) assert.deepEqual(spaceAt(one, seconds, restyle), still, `${world}, restyle ${restyle}`);
      assert.notDeepEqual(spaceAt(one, seconds, 2), still);
    }
    // Whole: once a change is over, nothing is left of the world's own colours or of any other drawing.
    for (const count of [0, 1, 2, 7, 30]) {
      const { palette, drawing } = spaceLookOf(6, count, world);
      const { mid, swing, apart, edge } = LOOK_PALETTES[world][palette];
      const got = spaceAt({ number: 1, seed: 6, world }, (count + 0.6) / 2.5, 2.5);
      // To the rounding of the mix.
      const off = Math.max(...[got.uMid, got.uSwing, got.uApart, got.uEdgeLight].flat().map((v, i) => Math.abs(v - [mid, swing, apart, edge].flat()[i])));
      assert.ok(off < 1e-9, `${world}, look ${count}: ${off} from its palette`);
      assert.deepEqual(got.uDrawn, [1, 2, 3].map((d) => (d === drawing ? 1 : 0)), `${world}, look ${count}: not its drawing alone`);
    }
    for (let seed = 0; seed < 50; seed++) {
      for (let count = 0; count < 40; count++) {
        const [a, b] = [spaceLookOf(seed, count, world), spaceLookOf(seed, count + 1, world)];
        assert.ok(a.palette !== b.palette && a.drawing !== b.drawing, `${world}, seed ${seed}: look ${count + 1} keeps something of the last`);
      }
    }
  }
  const list = [];
  for (const { name: world } of WORLDS) {
    FAMILIES.forEach((_, family) => {
      for (const count of [3, 8, 13, 18]) {
        const one = { family, number: family, seed: 40 + family, world };
        const change = count / 2.5;
        // A change lasts a tenth of a second and the next comes 0.4 after it.
        for (const [from, to] of [[change - 0.095, change + 0.2], [change + 0.102, change + 0.397]]) list.push(spaceAt(one, from, 2.5), spaceAt(one, to, 2.5));
      }
    });
  }
  const got = await spaces(list);
  const each = got.length / WORLDS.length;
  WORLDS.forEach(({ name }, w) => {
    const sums = { changed: [0, 0], held: [0, 0] };
    for (let i = w * each; i < (w + 1) * each; i += 2) {
      const [a, b] = [got[i], got[i + 1]];
      const to = sums[(i / 2) % 2 === 0 ? 'changed' : 'held'];
      to[0] += (4 / each) * Math.hypot(...a.mean3.map((v, k) => v - b.mean3[k]));
      to[1] += (4 / each) * Math.abs(a.detail - b.detail);
    }
    console.log(`${name}: colour ${sums.changed[0].toFixed(3)} across a change, ${sums.held[0].toFixed(3)} with none; detail ${sums.changed[1].toFixed(4)} and ${sums.held[1].toFixed(4)}`);
    assert.ok(sums.changed[0] > 2 * sums.held[0], `${name}: the colours hardly change`);
    assert.ok(sums.changed[1] > 2 * sums.held[1], `${name}: the drawing hardly changes`);
  });
});

test('a frame of a changing look is the same reached at once or after others', async () => {
  const values = { ...TOP, restyle: 2.5 };
  const last = { seconds: 9.63, sinceTop: 12.6 };
  const after = (await draw(RED, values, [{ seconds: 1, sinceTop: 4 }, { seconds: 9.2, sinceTop: 12.2 }, last])).drawn[2];
  samePixels((await draw(RED, values, [last])).drawn[0], after);
});

test('5. below iris 1 the space is seen inside the disc alone', async () => {
  const info = [{ seconds: 3, sinceTop: 6 }];
  const shut = (await draw(RED, { ...TOP, takeover: 0, iris: 0 }, info)).drawn[0];
  const half = (await draw(RED, { ...TOP, takeover: 0, iris: 0.4 }, info)).drawn[0];
  const reach = 0.4 * Math.hypot(WIDTH / 2, HEIGHT / 2);
  let inside = 0, outside = 0, n = 0;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const from = Math.hypot(x + 0.5 - WIDTH / 2, y + 0.5 - HEIGHT / 2);
      const change = Math.abs(shut.rgb[3 * (y * WIDTH + x) + 1] - half.rgb[3 * (y * WIDTH + x) + 1]);
      if (from < reach - 0.05 * HEIGHT) { inside += change; n += 1; }
      if (from > reach + 0.11 * HEIGHT) outside = Math.max(outside, change);
    }
  }
  assert.equal(outside, 0, 'the picture beyond the rim changed');
  assert.ok(inside / n > 12, `the disc changed by ${inside / n} levels`);
});

test('6. painted brings the scene onto the surfaces: two scenes differ at 1 and not at 0', async () => {
  const info = [{ seconds: 3, sinceTop: 6 }];
  const between = async (painted) => compare((await draw(RED, { ...TOP, painted }, info)).drawn[0], (await draw(BLUE, { ...TOP, painted }, info)).drawn[0]).mean;
  assert.equal(await between(0), 0);
  const at1 = await between(1);
  assert.ok(at1 > 15, `two scenes differ by ${at1} levels`);
  // In every drawing of a look the scene is still there, at the draft's share at 1: by its light, which is all that one
  // colour can carry.
  const [BRIGHT, DIM] = [scene([255, 235, 215]), scene([70, 50, 40])];
  // Over five stays, since one view may look down a way with few surfaces near.
  for (let d = 0; d < DRAWINGS.length; d++) {
    let count = 1;
    while (spaceLookOf(5, count, worldOf(5).name).drawing !== d) count += 1;
    const looks = [0, 1, 2, 3, 4].map((stay) => ({ seconds: (count + 0.6) / 2.5, sinceTop: (stay + 0.5) * TOP.visits }));
    const values = { ...TOP, restyle: 2.5, painted: 0.35 };
    const [bright, dim] = [(await draw(BRIGHT, values, looks)).drawn, (await draw(DIM, values, looks)).drawn];
    const apart = bright.map((frame, i) => compare(frame, dim[i]).mean);
    console.log(`${DRAWINGS[d]}: ${apart.map((v) => v.toFixed(1)).join(', ')} levels between two scenes`);
    assert.ok(apart.reduce((x, y) => x + y) / apart.length > 3, `${DRAWINGS[d]}: two scenes differ by ${apart} levels`);
  }
});

test('7. a space keeps the draws of the first of a row of equal places, and changes with the place', () => {
  const same = (a, b) => ['who', 'factor', 'form', 'inwardSign', 'turnSign'].every((k) => a[k] === b[k]) && (a.wheelForm ?? 0) === (b.wheelForm ?? 0) && (a.pillars ?? false) === (b.pillars ?? false);
  let rows = 0;
  for (let seed = 0; seed < 3000; seed++) {
    for (const places of [0.3, 1]) {
      const list = placesOf(seed, places, 6, 0.35);
      for (let n = 1; n < 6; n++) {
        const now = spaceStayOf(seed, places, 0.35, n);
        if (same(list[n], list[n - 1])) { rows += 1; assert.equal(now, spaceStayOf(seed, places, 0.35, n - 1)); } else assert.equal(now, n);
      }
    }
  }
  assert.equal(spaceStayOf(3, 0, 0.35, 4), 0, 'with no places there is one space');
  assert.ok(rows > 0, 'no two neighbouring stays showed the same place: this check met nothing');
  assert.deepEqual(spaceOf({ number: 3, seed: 4, seconds: 9 }), spaceOf({ number: 3, seed: 4, seconds: 9 }));
  assert.notDeepEqual(spaceOf({ number: 3, seed: 4, seconds: 9 }), spaceOf({ number: 4, seed: 4, seconds: 9 }));
});

test('7. the families are dealt evenly from the seed and the stay, and never the same twice in a row', () => {
  const count = FAMILIES.map(() => 0);
  const firsts = new Set();
  const SEEDS = 2000;
  for (let seed = 0; seed < SEEDS; seed++) {
    const stays = [0, 1, 2, 3].map((number) => familyOf(seed, spaceStayOf(seed, 1, 0.35, number)));
    stays.forEach((family, n) => {
      count[family] += 1;
      if (n > 0) assert.notEqual(family, stays[n - 1], `seed ${seed}, stay ${n}`);
    });
    if (seed < 40) firsts.add(stays[0]);
  }
  // Longer runs too: the deal starts again after each family has come once.
  for (let seed = 0; seed < 300; seed++) for (let n = 1; n < 40; n++) assert.notEqual(familyOf(seed, n), familyOf(seed, n - 1), `seed ${seed}, stay ${n}`);
  const shares = count.map((n) => n / (4 * SEEDS));
  console.log(FAMILIES.map(({ name }, i) => `${name} ${(100 * shares[i]).toFixed(1)}`).join(', '));
  assert.ok(shares.every((share) => share >= 0.1 && share <= 0.125), JSON.stringify(shares));
  assert.ok(firsts.size >= 6, `the first stay of 40 versions shows ${firsts.size} families`);
});

test('7. the table has its families and every world its colours, and a space is drawn at no more than its rows', () => {
  // By name, so that one taken out is missed: a kind of place is what a version is told apart by.
  assert.deepEqual(FAMILIES.map(({ name }) => name), ['hall', 'eyes', 'cavern', 'star', 'flower', 'rose', 'portal', 'passage', 'plain']);
  assert.ok(FAMILIES.every(({ shapes, skin }) => shapes.length >= 2 && SKINS.includes(skin)));
  assert.equal(FAMILIES.filter(({ ball }) => ball).length, 1, 'the light in the middle is one family\'s');
  // What the shader is handed for each: how its surface lies (an index of SKINS) and whether the light is there.
  const LIES = { passage: 'sides', flower: 'faces' };
  FAMILIES.forEach(({ name }, family) => {
    const { uSkin, uBall } = spaceOf({ family });
    assert.deepEqual([name, SKINS[uSkin], uBall], [name, LIES[name] ?? 'floors', name === 'rose' ? 1 : 0]);
  });
  // The seed alone reaches every shape of every family.
  const reached = new Set();
  for (let seed = 0; seed < 200; seed++) {
    for (let number = 0; number < 4; number++) {
      const family = familyOf(seed, number);
      const of = (shape) => JSON.stringify(spaceOf({ seed, number, ...shape }));
      FAMILIES[family].shapes.forEach((_, shape) => { if (of({}) === of({ shape })) reached.add(`${FAMILIES[family].name} ${shape}`); });
    }
  }
  assert.deepEqual(SHAPES.map(named).filter((name) => !reached.has(name)), [], 'no seed of 200 shows these');
  assert.deepEqual(Object.keys(LOOK_PALETTES).sort(), WORLDS.map((w) => w.name).sort());
  assert.deepEqual(Object.keys(SPACE_COLOURS).sort(), WORLDS.map((w) => w.name).sort());
  assert.deepEqual(spaceSize(1920, 1080), { width: 800, height: SPACE_ROWS });
  assert.deepEqual(spaceSize(320, 180), { width: 320, height: 180 });
});

test('7. a passage and a flower are not the floors their figures would give, and the light in the middle is the rose\'s', async () => {
  const seconds = [2, 9, 23];
  const list = SHAPES.flatMap((one) => seconds.map((at) => ({ one, uniforms: spaceOf({ ...one, number: 1, seed: 3, seconds: at }) })));
  const uniforms = list.map(({ uniforms: u }) => u);
  const [own, floors, dark] = [await spaces(uniforms, {}, true), await spaces(uniforms, { uSkin: 0 }, true), await spaces(uniforms, { uBall: 0 }, true)];
  // The forms themselves too, not their paint alone.
  const [deep, flat] = [await spaces(uniforms, DEPTH, true), await spaces(uniforms, { ...DEPTH, uSkin: 0 }, true)];
  const forms = new Map(SHAPES.map((one) => [named(one), []]));
  const by = new Map(SHAPES.map((one) => [named(one), []]));
  list.forEach(({ one }, i) => {
    by.get(named(one)).push(own[i].rgb.reduce((sum, v, k) => sum + Math.abs(v - floors[i].rgb[k]), 0) / own[i].rgb.length);
    forms.get(named(one)).push(alike(deep[i].rgb, flat[i].rgb));
    // By how much it changes the picture, in levels: a way's end can be out of sight, where little of it is seen.
    const ball = own[i].rgb.reduce((sum, v, k) => sum + Math.abs(v - dark[i].rgb[k]), 0) / own[i].rgb.length;
    assert.ok(FAMILIES[one.family].name === 'rose' ? ball > 1 : ball === 0, `${named(one)}: the light adds ${ball} to its picture`);
  });
  const others = SHAPES.filter(({ family }) => FAMILIES[family].skin !== 'floors').map(named);
  console.log(others.map((name) => `${name} ${by.get(name).map((v) => v.toFixed(0))}`).join('; '), 'levels from floors');
  console.log(others.map((name) => `${name} ${forms.get(name).map((v) => v.toFixed(2))}`).join('; '), 'alike in depth');
  for (const name of others) assert.ok(Math.min(...by.get(name)) > 15, `${name} is drawn as floors: ${by.get(name)}`);
  for (const name of others) assert.ok(Math.max(...forms.get(name)) < 0.95, `${name} has the forms of floors: ${forms.get(name)}`);
});

const WINDING = FAMILIES.map((family, i) => ({ ...family, family: i })).filter(({ straight }) => !straight);
const over = (seconds, step) => Array.from({ length: Math.round(seconds / step) + 1 }, (_, k) => k * step);
/** How far ahead a point is taken as far down the way: about where the picture's walls give way to haze. */
const DOWN = 5.5;

test('17. the way winds out of the middle and the view tips into it, but not in a pair of eyes', () => {
  assert.deepEqual(FAMILIES.filter(({ straight }) => straight).map(({ name }) => name), ['eyes']);
  const DEGREES = 180 / Math.PI;
  for (const { name, family } of WINDING) {
    let winding = 0;
    for (let seed = 0; seed < 6; seed++) {
      let [aside, bank] = [0, 0];
      for (const seconds of over(6, 0.05)) {
        const flight = flightOf({ seed, family, seconds });
        const { uRoll, uBank, uBend } = spaceOf({ seed, family, seconds });
        assert.deepEqual([uBank, uBend], [flight.bank, 1]);
        const [x, y] = flight.seen(DOWN, uRoll + uBank);
        aside = Math.max(aside, Math.abs(x) / (16 / 9), Math.abs(y));
        bank = Math.max(bank, DEGREES * Math.abs(flight.bank));
        // Into the bend: to the side the way is turning to.
        const turning = flight.slope(0.01)[0] - flight.slope(-0.01)[0];
        assert.ok(turning * flight.bank >= 0, `${name}, seed ${seed}, ${seconds} s: tipped out of the bend`);
      }
      if (aside > 1 / 3 && bank > 20) winding += 1;
    }
    assert.ok(winding >= 4, `${name}: ${winding} of six versions wind and tip`);
  }
  const eyes = FAMILIES.findIndex(({ straight }) => straight);
  for (const seconds of over(20, 0.5)) {
    const { uBend, uLean, uBank, uEnd, uFar } = spaceOf({ family: eyes, seed: 3, seconds });
    assert.ok([uBend, uBank, ...uLean, ...uEnd, ...uFar].every((v) => v === 0), 'the way of the eyes bends');
  }
});

test('17. the pace swells to twice its slowest and more, and the flight is the seed\'s, the family\'s and the time\'s alone', () => {
  FAMILIES.forEach(({ name }, family) => {
    for (let seed = 0; seed < 6; seed++) {
      const flights = over(30, 0.05).map((seconds) => flightOf({ seed, family, seconds }));
      const paces = flights.map(({ pace }) => pace);
      assert.ok(Math.min(...paces) > 0.2 * PACE.mean && Math.max(...paces) >= 2 * Math.min(...paces), `${name}, seed ${seed}: ${Math.min(...paces)} to ${Math.max(...paces)}`);
      // The pace is how fast the way is gone along.
      for (let k = 1; k < flights.length - 1; k++) assert.ok(Math.abs((flights[k + 1].along - flights[k - 1].along) / 0.1 - paces[k]) < 0.01);
    }
    // Another stay of the same family flies the same way.
    const way = ({ uAhead, uAcross, uUp, uShape, uBank }) => [uAhead, uAcross, uUp, uShape, uBank];
    assert.deepEqual(way(spaceOf({ family, seed: 2, number: 1, seconds: 9 })), way(spaceOf({ family, seed: 2, number: 7, seconds: 9 })));
    assert.notDeepEqual(way(spaceOf({ family, seed: 2, seconds: 9 })), way(spaceOf({ family, seed: 3, seconds: 9 })));
  });
});

/** What the shader's own functions give: `body` sets `c` for the pixel, whose place in the picture is `uv`. */
const shaderSays = (list, body, [w, h] = [1, 1]) => session.page.evaluate(async ({ list, body, w, h }) => {
  const { createGpu } = await import('./lib/gpu.js');
  const { SPACE_DISTANCE } = await import('./lib/fractal-space.js');
  const gpu = createGpu(document.createElement('canvas'));
  const target = gpu.create(w, h, 'rgba32f');
  const program = gpu.program('made-for-a-test/says', `${SPACE_DISTANCE}\nuniform vec3 uAt; out vec4 c; void main() { vec2 uv = 2.0 * (gl_FragCoord.xy - uCentre) / uSize.y; ${body} }`);
  return list.map((uniforms) => {
    gpu.pass({ program, uniforms: { ...uniforms, uSize: [w, h], uCentre: [w / 2, h / 2] }, target });
    return Array.from(gpu.readFloats(target));
  });
}, { list, body, w, h });

test('17. no wave of the way or of the shape comes round with the surface, nor in three of its repeats', () => {
  const REPEAT = 2;
  const { twist, ...waves } = WINDS;
  for (const every of [...Object.values(waves).flatMap((wave) => wave.every), twist]) {
    for (const times of [1, 2, 3]) {
      const repeats = (times * every) / REPEAT;
      assert.ok(Math.abs(repeats - Math.round(repeats)) > 0.05, `${times} of the wave of ${every} are ${repeats} repeats of the surface`);
    }
  }
});

test('17. the shader tips the view by the roll and the bank together, into the bend', async () => {
  const list = WINDING.map(({ family }) => {
    // Its most tipped second of the first six.
    const at = over(6, 0.25).map((seconds) => spaceOf({ family, seed: 1, seconds }));
    return at.reduce((a, b) => (Math.abs(b.uBank) > Math.abs(a.uBank) ? b : a));
  });
  const own = await spaces(list, {}, true);
  const summed = await spaces(list.map((space) => ({ ...space, uRoll: space.uRoll + space.uBank, uBank: 0 })), {}, true);
  const level = await spaces(list, { uBank: 0 }, true);
  own.forEach((g, i) => {
    const { name } = WINDING[i];
    assert.ok(apart(g, summed[i]) < 0.05, `${name}: ${apart(g, summed[i])} levels from the same tip given as roll`);
    assert.ok(apart(g, level[i]) > 10, `${name}: the bank changes the picture by ${apart(g, level[i])} levels`);
  });
  // With no roll, on a straight stretch: the top of the view leans to the side the way turns to.
  const tops = await shaderSays(list.map((space) => ({ ...space, uRoll: 0, uLean: [0, 0] })), 'c = vec4(rayAt(vec2(0.0, 0.5)), 1.0);');
  tops.forEach(([x], i) => assert.ok(x * list[i].uBank > 0, `${WINDING[i].name}: tipped by ${list[i].uBank}, its top leans ${x}`));
});

test('17. the way\'s far point is where the shader\'s own way and rays have it', async () => {
  const [w, h] = [96, 54];
  const list = WINDING.flatMap(({ family }) => [1, 2].flatMap((seed) => [2, 5].map((seconds) => spaceOf({ family, seed, seconds }))));
  const ends = await shaderSays(list, `c = vec4(wayAt(${DOWN.toFixed(1)}), 0.0, 1.0);`);
  ends.forEach((end, i) => assert.ok(Math.hypot(end[0] - list[i].uEnd[0], end[1] - list[i].uEnd[1]) < 1e-3, `the way stands at ${end.slice(0, 2)}, and uEnd is ${list[i].uEnd}`));
  const seen = list.filter(({ uFar: [x, y] }) => Math.abs(x) < 1.7 && Math.abs(y) < 0.95);
  assert.ok(seen.length >= 12, `${seen.length} far points in the picture`);
  const nearness = await shaderSays(seen, `c = vec4(distance(rayAt(uv), normalize(vec3(uEnd, ${DOWN.toFixed(1)}))));`, [w, h]);
  nearness.forEach((f, i) => {
    let best = 0;
    for (let k = 0; k < w * h; k++) if (f[4 * k] < f[4 * best]) best = k;
    const at = [(2 * ((best % w) + 0.5) - w) / h, (2 * (Math.floor(best / w) + 0.5) - h) / h];
    assert.ok(Math.hypot(at[0] - seen[i].uFar[0], at[1] - seen[i].uFar[1]) < 0.03, `the ray to it is at ${at}, and uFar is ${seen[i].uFar}`);
  });
});

/** The least distance to a surface, as the shader estimates it, that the view ever has. */
const CLEARANCE = 0.01;

test('18. no surface comes near the view in any shape over two minutes, by the shader\'s own distance', async () => {
  const least = SHAPES.map((one) => {
    let nearest = Infinity;
    for (let seed = 0; seed < 40; seed++) for (const seconds of over(120, 0.02)) nearest = Math.min(nearest, clearanceOf(spaceOf({ ...one, seed, number: seed % 7, folds: 4 + (seed % 13), seconds })));
    return nearest;
  });
  console.log(SHAPES.map((one, i) => `${named(one)} ${least[i].toFixed(3)}`).join(', '));
  SHAPES.forEach((one, i) => assert.ok(least[i] > CLEARANCE, `${named(one)}: a surface comes within ${least[i]} of the view`));
  // The distance above is worked out here: it is held to the shader's, at the view and at points about the way.
  const points = SHAPES.flatMap((one, i) => [0, 1, 2, 3].map((k) => {
    const space = spaceOf({ ...one, seed: i, number: k, folds: 4 + ((i + 3 * k) % 13), seconds: 7 * k + i });
    const [x, y] = space.uSway;
    return { space, at: k === 0 ? [x, y, space.uAhead] : [x + 0.21 * k, y - 0.13 * k, space.uAhead + 0.7 * k] };
  }));
  const drawn = (await shaderSays(points.map(({ space, at }) => ({ ...space, uAt: at })), 'c = vec4(distanceAt(uAt));')).map(([v]) => v);
  points.forEach(({ space, at }, i) => assert.ok(Math.abs(clearanceOf(space, at) - drawn[i]) < 1e-3, `point ${i}: ${clearanceOf(space, at)} here and ${drawn[i]} in the shader`));
});

const apart = (a, b) => a.rgb.reduce((sum, v, i) => sum + Math.abs(v - b.rgb[i]), 0) / a.rgb.length;

test('19. a repeat of the surface further on, the picture is about as changed as half a repeat on', async () => {
  // The clocks that are not the flight's, held.
  const still = { uHueAt: 0.3, uPulse: 0, uRoll: 0, uBank: 0, uSway: [0, 0] };
  const cases = SHAPES.flatMap((one, i) => [0, 1].map((k) => ({ ...one, seed: 10 * k + i, number: k, start: 3 + 5 * k })));
  assert.ok(cases.length >= 24);
  const list = cases.flatMap(({ start, ...one }) => {
    const { along } = flightOf({ ...one, seconds: start });
    // When the view has come this much further.
    const when = (further) => {
      let [low, high] = [start, start + 60];
      while (high - low > 1e-6) { const at = (low + high) / 2; if (flightOf({ ...one, seconds: at }).along - along < further) low = at; else high = at; }
      return low;
    };
    return [0, 1, 2, 4, 6].map((further) => spaceOf({ ...one, seconds: when(further) }));
  });
  const got = await spaces(list, still, true);
  const sharesOf = (some) => {
    const sums = [1, 2, 3, 4].map((k) => cases.reduce((sum, one, i) => sum + (some(one) ? apart(got[5 * i], got[5 * i + k]) : 0), 0));
    return sums.slice(1).map((v) => v / sums[0]);
  };
  const all = sharesOf(() => true);
  // Where the way is straight it is the change of the shape along it alone that keeps the gates apart.
  const straight = sharesOf(({ family }) => FAMILIES[family].straight);
  console.log(`one, two and three repeats on, of half a repeat: ${all.map((v) => v.toFixed(2))}; on a straight way ${straight.map((v) => v.toFixed(2))}`);
  assert.ok(all.every((share) => share >= 0.9), `the gates come round the same: ${all}`);
  assert.ok(straight.every((share) => share >= 0.78), `the gates come round the same on a straight way: ${straight}`);
});

test('20. with steps of a quarter the picture is the same', async () => {
  const list = SHAPES.flatMap((one, i) => [0, 1].map((k) => spaceOf({ ...one, seed: i, number: k, seconds: 3 + 8 * k + i })));
  const [own, fine] = [await spaces(list, {}, true), await spaces(list, { uStride: STRIDE / 4, uSteps: 4 * STEPS }, true)];
  const levels = own.map((g, i) => apart(g, fine[i]));
  console.log(`${(levels.reduce((a, b) => a + b) / levels.length).toFixed(2)} levels on average, ${Math.max(...levels).toFixed(2)} at most`);
  levels.forEach((v, i) => assert.ok(v < 3, `${named(SHAPES[i >> 1])}: ${v} levels`));
});

test('21. the light at the far end stands where the way\'s far point is seen', async () => {
  const family = FAMILIES.findIndex(({ ball }) => ball);
  const list = [0, 1, 2, 3, 4, 5].flatMap((seed) => [2, 6].map((seconds) => spaceOf({ family, seed, seconds })));
  const [lit, dark] = [await spaces(list, {}, true), await spaces(list, { uBall: 0 }, true)];
  const [w, h] = [112, 63];
  let [met, furthest] = [0, 0];
  list.forEach(({ uFar }, i) => {
    if (Math.abs(uFar[0]) > 1.4 || Math.abs(uFar[1]) > 0.7) return; // at the edge or out of sight
    let [x, y, all] = [0, 0, 0];
    for (let k = 0; k < w * h; k++) {
      const added = Math.max(0, lit[i].rgb[3 * k + 1] - dark[i].rgb[3 * k + 1]) ** 2;
      x += added * ((2 * ((k % w) + 0.5) - w) / h);
      y += added * ((2 * (Math.floor(k / w) + 0.5) - h) / h);
      all += added;
    }
    met += 1;
    furthest = Math.max(furthest, Math.hypot(...uFar));
    assert.ok(Math.hypot(x / all - uFar[0], y / all - uFar[1]) < 0.15, `case ${i}: the light is at ${[x / all, y / all]} and the far point at ${uFar}`);
  });
  assert.ok(met >= 5 && furthest > 0.4, `${met} far points in sight, the furthest at ${furthest}`);
});

test('21. a wall that stands before the light hides most of it', async () => {
  const [w, h] = [112, 63];
  const family = FAMILIES.findIndex(({ ball }) => ball);
  const list = Array.from({ length: 14 }, (_, seed) => seed).flatMap((seed) => [2, 5, 9].map((seconds) => spaceOf({ family, seed, seconds })))
    .filter(({ uFar: [x, y] }) => Math.abs(x) < 1.6 && Math.abs(y) < 0.9);
  // How far the ray to the far point goes, and how much of the light there is left to be added is added.
  const march = 'float t = 0.02; for (int i = 0; i < uSteps; i++) { float d = distanceAt(vec3(uSway, uAhead) + rayAt(uFar) * t); if (d < 0.0006 * t) break; t += uStride * d; if (t > FAR) break; } c = vec4(t);';
  const far = (await shaderSays(list, march)).map(([t]) => t);
  const [lit, dark] = [await spaces(list, {}, true), await spaces(list, { uBall: 0 }, true)];
  const added = list.map(({ uFar }, i) => {
    const k = 3 * (Math.floor((uFar[1] * h + h) / 2) * w + Math.floor((uFar[0] * h + w) / 2)) + 1;
    const [a, b] = [lit[i], dark[i]].map((g) => (g.rgb[k] / 255) ** 2.2);
    return (a - b) / (1.02 - b);
  });
  const mean = (some) => { const of = added.filter((_, i) => some(far[i])); return [of.length, of.reduce((x, y) => x + y, 0) / of.length]; };
  const [[walls, hidden], [ways, open]] = [mean((t) => t < 2.2), mean((t) => t > 5.5)];
  console.log(`${walls} behind a wall: ${hidden.toFixed(2)}; ${ways} with the way open: ${open.toFixed(2)}`);
  assert.ok(walls >= 4 && ways >= 10);
  assert.ok(hidden < 0.7 * open, `behind a wall the light adds ${hidden}, and ${open} with the way open`);
});

test('the way ends in haze and not in black', async () => {
  const list = SHAPES.flatMap((one) => TIMES.map((seconds) => ({ what: `${named(one)}, ${seconds} s`, uniforms: spaceOf({ ...one, seconds }) })));
  const got = await spaces(list.map((one) => one.uniforms), DEPTH);
  const middles = got.map((g) => g.middle);
  console.log(`haze alone in the middle: ${Math.min(...middles).toFixed(3)} to ${Math.max(...middles).toFixed(3)}`);
  got.forEach((g, i) => assert.ok(g.middle > 0.02, `${list[i].what}: ${g.middle} of haze down the way`));
});

test('8. the draft at intensity 0 is the input in the middle of the top, and at the top its space is not the wheel it was', async () => {
  const options = { seconds: 20, sinceTop: 9, topLasts: 60, allowFlicker: true };
  samePixels(await pageRender(session.page, RED, PROFILE, 0, undefined, options), RED);
  assert.ok(GEOMETRY.params.space, 'the draft shows a space');
  const flat = structuredClone(PROFILE);
  delete flat.effects.find((use) => use.effect === 'geometry').params.space;
  const change = compare(await pageRender(session.page, RED, PROFILE, 1, undefined, options), await pageRender(session.page, RED, flat, 1, undefined, options)).mean;
  assert.ok(change > 10, `the space changed the top by ${change} levels`);
});

for (const restyle of [0, 2.5]) test(`9. the picture does not jump where a clock starts again, in any world, in the first three minutes, at restyle ${restyle}`, async () => {
  // Every moment at which a number handed to the shader falls back, found from the numbers themselves, so that a clock added
  // later is found too. In one step the quickest of them moves by 0.22, and the smallest fall is over 0.8.
  const STEP = 1 / 8;
  const RUN = 180;
  // Here the look is held, since a change of look moves fast without a jump; the pictures are drawn with it changing.
  const numbers = (one, seconds) => Object.values(spaceOf({ ...one, seconds, restyle })).flat().filter((v) => typeof v === 'number');
  const pairs = [];
  let looks = 0;
  WORLDS.forEach(({ name: world }, w) => {
    // Five families folded round the way or not, each in a world: between them all of them, and every way a clock is used.
    for (const family of [w, (w + 5) % FAMILIES.length]) {
      const one = { family, number: w, seed: 20 + w, world };
      // Where one look gives way to the next: every ninth, over the whole run.
      for (let count = 1; restyle > 0 && count < restyle * RUN; count += 9) {
        const [low, high] = [count / restyle - 1e-7, count / restyle + 1e-7];
        assert.notEqual(looksAt(restyle, low, one.seed).count, looksAt(restyle, high, one.seed).count);
        pairs.push({ one, low, high });
        looks += 1;
      }
      let before = numbers(one, 0);
      // Every third fall of each number is drawn: the flight's own come every second or so.
      const falls = before.map(() => 0);
      for (let k = 1; k * STEP <= RUN; k++) {
        const after = numbers(one, k * STEP);
        for (let i = 0; i < after.length; i++) {
          if (Math.abs(after[i] - before[i]) < 0.5) continue;
          if (falls[i]++ % 3 > 0) continue;
          let [low, high] = [(k - 1) * STEP, k * STEP];
          const middle = (before[i] + after[i]) / 2;
          const early = before[i] > middle;
          while (high - low > 1e-7) {
            const at = (low + high) / 2;
            if (numbers(one, at)[i] > middle === early) low = at; else high = at;
          }
          pairs.push({ one, low, high });
        }
        before = after;
      }
    }
  });
  const jumps = await session.page.evaluate(async (pairs) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { spaceProgram } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const [w, h] = [64, 36];
    const sceneTexture = gpu.create(8, 8, 'rgba32f');
    gpu.pass({ program: gpu.program('made-for-a-test/grey', 'out vec4 c; void main() { c = vec4(0.2, 0.2, 0.2, 1.0); }'), target: sceneTexture });
    const target = gpu.create(w, h, 'rgba32f');
    const drawn = (uniforms) => {
      gpu.pass({ program: spaceProgram(gpu), inputs: { uScene: sceneTexture }, uniforms: { ...uniforms, uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: 0 }, target });
      return Array.from(gpu.readFloats(target), (v) => 255 * Math.max(v, 0) ** (1 / 2.2));
    };
    return pairs.map((pair) => {
      const [a, b] = pair.map(drawn);
      return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / (3 * w * h);
    });
  }, pairs.map(({ one, low, high }) => [low, high].map((seconds) => spaceAt(one, seconds, restyle))));
  assert.ok(pairs.length - looks > 5 * 2 * 80, `only ${pairs.length} moments were found`);
  const worst = jumps.indexOf(Math.max(...jumps));
  console.log(`${pairs.length} moments, at most ${jumps[worst].toFixed(2)} levels between the two sides of one`);
  assert.ok(jumps[worst] < 1, `${jumps[worst].toFixed(1)} levels in one step, ${JSON.stringify(pairs[worst])}`);
});

test('10. the draft\'s space grows brighter with the sound, and with none it is drawn as it was made', async () => {
  const light = (picture) => picture.rgb.reduce((a, b) => a + b, 0) / picture.rgb.length;
  const alone = { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [GEOMETRY] };
  const at = (intensity, seconds, level) => session.page.evaluate(async ({ picture, alone, intensity, seconds, level }) => {
    const clip = window.sensorium.clip(alone, { allowFlicker: true });
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = clip.frame(new ImageData(bytes, picture.width, picture.height), intensity, {}, { seconds, heard: { level } });
    clip.dispose();
    return { width: out.width, height: out.height, rgb: Array.from(out.data).filter((_, i) => i % 4 !== 3) };
  }, { picture: pictureArgs(RED), alone, intensity, seconds, level });
  for (const intensity of [0.8, 1]) {
    for (const seconds of [2, 9, 17]) {
      const [silent, half, full] = [await at(intensity, seconds, 0), await at(intensity, seconds, 0.5), await at(intensity, seconds, 1)];
      const change = compare(silent, full).mean;
      assert.ok(change > 10 && change < 35, `at ${intensity}, ${seconds} s, a full sound changed the picture by ${change} levels`);
      assert.ok(light(half) > light(silent) + 3 && light(full) > light(half) + 3, `at ${intensity}, ${seconds} s: light ${[silent, half, full].map(light)}`);
    }
  }
  // The draft's `shine` with no sound is where the space's light starts to grow, so silence changes nothing.
  assert.ok(GEOMETRY.params.shine.curve.every(([, v]) => v === SPACE_SHINE), 'the draft\'s shine with no sound is not SPACE_SHINE');
  const info = [{ seconds: 3, sinceTop: 6 }];
  const [made] = (await draw(RED, { ...TOP, shine: SPACE_SHINE }, info)).drawn;
  samePixels((await draw(RED, { ...TOP, shine: 0.8 }, info)).drawn[0], made, 'a shine under it dimmed the space');
  assert.equal(spaceOf({ shine: SPACE_SHINE }).uLit, 1);
  // In every drawing of a look: the first second at which each stands alone.
  const loud = SPACE_SHINE + 0.3;
  for (let d = 0; d < DRAWINGS.length; d++) {
    let count = 1;
    while (spaceLookOf(5, count, worldOf(5).name).drawing !== d) count += 1;
    const info = [{ seconds: (count + 0.6) / 2.5, sinceTop: 6 }];
    const [quiet, full] = [(await draw(RED, { ...TOP, restyle: 2.5, shine: SPACE_SHINE }, info)).drawn[0], (await draw(RED, { ...TOP, restyle: 2.5, shine: loud }, info)).drawn[0]];
    assert.ok(light(full) > light(quiet) + 6, `${DRAWINGS[d]}: light ${light(quiet)} and ${light(full)}`);
  }
});

/** The space geometry should draw for the stay shown at each of `infos`, worked out here from the seed: its place, world,
 *  cells and first equal stay, drawn straight from `spaceOf` and mixed where two are given. As the bytes written. `world` stands in for
 *  the seed's own. */
function straight(infos, seed, values, world = worldOf(seed).name) {
  const list = infos.map(({ seconds, stays, mix = 0 }) => ({
    mix,
    spaces: stays.map((number) => {
      const place = placesOf(seed, values.places, number + 1, values.rooms)[number];
      return spaceOf({ restyle: values.restyle ?? 0, look: looksAt(values.restyle ?? 0, seconds, seed), number: spaceStayOf(seed, values.places, values.rooms, number), folds: Math.round(stayValues(values, place).folds), world, seed, seconds });
    }),
  }));
  return session.page.evaluate(async ({ list, w, h }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { spaceProgram } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const sceneTexture = gpu.create(8, 8, 'rgba32f');
    gpu.pass({ program: gpu.program('made-for-a-test/grey', 'out vec4 c; void main() { c = vec4(0.2, 0.2, 0.2, 1.0); }'), target: sceneTexture });
    const target = gpu.create(w, h, 'rgba32f');
    const byte = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
    return list.map(({ spaces, mix }) => {
      const drawn = spaces.map((uniforms) => {
        gpu.pass({ program: spaceProgram(gpu), inputs: { uScene: sceneTexture }, uniforms: { ...uniforms, uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: 0 }, target });
        return Array.from(gpu.readFloats(target)).filter((_, i) => i % 4 !== 3);
      });
      return { width: w, height: h, rgb: drawn[0].map((v, i) => byte(drawn.length > 1 ? v + mix * (drawn[1][i] - v) : v)) };
    });
  }, { list, w: WIDTH, h: HEIGHT });
}

const VISITS = TOP.visits;

test('11. each stay is drawn as its own space, in the colours of the run\'s world and its look, for each family', async () => {
  for (const { name } of WORLDS) {
    let seed = 0;
    while (worldOf(seed).name !== name) seed += 1;
    // The first ten stays are dealt every family, and one of them twice.
    const numbers = Array.from({ length: FAMILIES.length + 1 }, (_, n) => n);
    assert.equal(new Set(numbers.map((n) => familyOf(seed, spaceStayOf(seed, 1, TOP.rooms, n)))).size, FAMILIES.length);
    const infos = numbers.map((number) => ({ seconds: 3.1 + number, sinceTop: (number + 0.5) * VISITS, stays: [number] }));
    const values = { ...TOP, restyle: 2.5 };
    const got = (await draw(RED, values, infos, seed)).drawn;
    const wanted = await straight(infos, seed, values);
    got.forEach((frame, n) => {
      const { max } = compare(frame, wanted[n]);
      assert.ok(max <= 1, `${FAMILIES[familyOf(seed, n)].name}, ${name} (seed ${seed}, stay ${n}): up to ${max} levels from its own space`);
    });
  }
});

test('27. with `places` at 0 the space has the colours of the run\'s own world, and not the rainbow\'s (FX-112)', async () => {
  const values = { ...TOP, places: 0 };
  const infos = [{ seconds: 3.1, stays: [0] }];
  const seeds = ['ember', 'cold'].map((name) => { let seed = 0; while (worldOf(seed).name !== name) seed += 1; return seed; });
  for (const seed of seeds) {
    const [got] = (await draw(RED, values, infos, seed)).drawn;
    const own = compare(got, (await straight(infos, seed, values))[0]).max;
    const rainbow = compare(got, (await straight(infos, seed, values, 'rainbow'))[0]).mean;
    console.log(`${worldOf(seed).name} (seed ${seed}): at most ${own} levels from its own world's, ${rainbow.toFixed(1)} in the mean from the rainbow's`);
    assert.ok(own <= 1, `${worldOf(seed).name} (seed ${seed}): up to ${own} levels from the space in its own world's colours`);
    assert.ok(rainbow > 5, `${worldOf(seed).name} (seed ${seed}): ${rainbow} levels from the space in the rainbow's colours`);
  }
});

test('12. a dissolve mixes the space of the stay before with that of the stay after', async () => {
  let found = null;
  for (let seed = 0; !found && seed < 400; seed++) {
    for (let number = 1; !found && number < 5; number++) {
      const [before, after] = placesOf(seed, 1, number + 1, TOP.rooms).slice(-2);
      if (changeKind(seed, number, worldOf(seed)) === 'dissolve' && before.who !== after.who) found = { seed, number };
    }
  }
  // Its ease lasts 2.4 seconds: a quarter of the way through, then three quarters.
  const infos = [0.25, 0.75].map((x) => ({ seconds: 5, sinceTop: found.number * VISITS + 2.4 * x, stays: [found.number - 1, found.number], mix: x * x * (3 - 2 * x) }));
  const got = (await draw(RED, TOP, infos, found.seed)).drawn;
  const wanted = await straight(infos, found.seed, TOP);
  got.forEach((frame, i) => {
    const { max } = compare(frame, wanted[i]);
    assert.ok(max <= 1, `${infos[i].mix} of the way: up to ${max} levels from the two spaces mixed (${JSON.stringify(found)})`);
  });
  assert.ok(compare(got[0], got[1]).mean > 5, 'the two spaces are nearly alike: this check met nothing');
});

test('13. where the next stay shows the same place there is no cover, and the space does not change', async () => {
  const values = { ...TOP, places: 0.3 };
  // Such a pair is rare: the first whose change would have been a dissolve, and the first that would have had a cover.
  const found = new Map();
  for (let seed = 0; found.size < 2 && seed < 3000; seed++) {
    for (let number = 1; number < 6; number++) {
      if (spaceStayOf(seed, values.places, values.rooms, number) === number) continue;
      const covered = changeKind(seed, number, worldOf(seed)) !== 'dissolve';
      if (!found.has(covered)) found.set(covered, { seed, number });
    }
  }
  assert.equal(found.size, 2, 'no such pair was found: this check met nothing');
  for (const { seed, number } of found.values()) {
    // The clock is held, so that only the stay can change the picture: just before the next stay, as it begins, and after
    // its change would have ended.
    const infos = [-0.1, 0.1, 1.1, 3].map((into) => ({ seconds: 5, sinceTop: number * VISITS + into }));
    const [before, ...after] = (await draw(RED, values, infos, seed)).drawn;
    after.forEach((frame, i) => samePixels(frame, before, `seed ${seed}, stay ${number}: the picture changed by check ${i + 1}`));
  }
});

test('14. the draft\'s note gives the shares its figures give, and no way in is named after what the space replaced', async () => {
  const share = (intensity) => session.page.evaluate(({ profile, intensity, at }) => window.sensorium.values(profile, intensity)[at], { profile: PROFILE, intensity, at: PROFILE.effects.indexOf(GEOMETRY) });
  const opening = await share(0.63);
  assert.deepEqual([opening.space, opening.painted], [1, 0.9]);
  assert.deepEqual([(await share(0.8)).painted, (await share(1)).painted], [0.5, 0.35]);
  assert.match(GEOMETRY.source, /nine tenths of its surfaces' colour taken from the scene as it opens, half at 0\.8 and about a third at 1 \(`painted`\)/);
  // The page prints the name of the option a version takes. With `space` at 1 no wheel, being, hall or chamber is drawn flat.
  // tests/test_document_words.py holds docs/PROFILES.md to the same names.
  for (const { name } of PROFILE.choices.flatMap((choice) => choice.options)) assert.doesNotMatch(name, /wheel|being|hall|chamber/);
});

test('15. the lines\' colour does not jump where their travel or their turn starts again', async () => {
  const draft = await session.page.evaluate(({ profile, at }) => window.sensorium.values(profile, 0.6)[at], { profile: PROFILE, at: PROFILE.effects.indexOf(GEOMETRY) });
  const kinds = {
    'the draft at 0.6': draft,
    'a white field going in': { amount: 1, form: 1, takeover: 1, bloom: 1, inward: 0.5, turn: -20 },
    'neon arms going out': { amount: 1, form: 2, takeover: 1, neon: 1, inward: -0.5, turn: 20, folds: 10 },
  };
  for (const [kind, values] of Object.entries(kinds)) {
    const { inward, turn } = speeds({ folds: 12, ...values });
    // The start, the first cells, those about the 50th, where the colour's own count starts again, and the first whole turns.
    const moments = [0, ...[1, 2, 7, 49, 50, 51].map((n) => n / Math.abs(inward)), ...[1, 2, 5, 10, 12].map((n) => n / Math.abs(turn))];
    const infos = moments.flatMap((at) => [{ seconds: Math.max(0, at - 1e-6) }, { seconds: at + 1e-6 }]);
    const { drawn } = await draw(RED, values, infos);
    assert.ok(compare(drawn[0], RED).mean > 5, `${kind} is hardly drawn`);
    moments.forEach((at, i) => {
      const { mean } = compare(drawn[2 * i], drawn[2 * i + 1]);
      assert.ok(mean < 0.5, `${kind}: ${mean.toFixed(1)} levels in one step at ${at.toFixed(2)} s`);
    });
  }
});

test('16. the drawn wheel and the drawn being do not jump where a clock of theirs starts again', async () => {
  const values = { ...TOP, space: 0, form: 1, neon: 1, nest: 4 };
  // The first times each clock comes round, one an hour in, and the first at which it is handed on as 0 again.
  const wheel = [...[1, 2, 3, 270, 500].map((n) => (6 * n) / WHEEL_RATES.flow), ...[1, 2, 3, 5, 2161, STRIPES_WHOLE].map((n) => n / WHEEL_RATES.swell)];
  const being = MORPH_RATES.flatMap((rate) => [1, 2, 3].map((n) => n / rate));
  // A stay of the wheel in each of its forms, and one of the being over it.
  const seen = new Map();
  for (let seed = 0; seen.size < WHEEL_FORMS.length + 1 && seed < 500; seed++) {
    placesOf(seed, 1, 6, TOP.rooms).forEach((place, number) => {
      const what = place.who === 0 ? `the wheel of ${WHEEL_FORMS[place.wheelForm ?? 0]}` : place.who === 1 ? 'the being' : null;
      if (what && !seen.has(what)) seen.set(what, { seed, number });
    });
  }
  assert.equal(seen.size, WHEEL_FORMS.length + 1);
  const check = async (what, picture, moments) => {
    const { seed, number } = seen.get(what);
    const infos = moments.flatMap((at) => [at - 1e-6, at + 1e-6].map((seconds) => ({ seconds, sinceTop: (number + 0.5) * VISITS })));
    const { drawn } = await draw(picture, what === 'the being' ? { ...values, face: 1 } : values, infos, seed);
    assert.ok(compare(drawn[0], picture).mean > 20, `${what} is hardly drawn`);
    moments.forEach((at, i) => {
      const { mean } = compare(drawn[2 * i], drawn[2 * i + 1]);
      assert.ok(mean < 0.3, `${what}: ${mean.toFixed(1)} levels in one step at ${at.toFixed(2)} s`);
    });
  };
  for (const what of seen.keys()) await check(what, RED, what === 'the being' ? being : wheel);
  // The stripes on the being's smaller heads, which its first clock slides, are too fine to be drawn at that size.
  await check('the being', scene([255, 40, 20], 4 * WIDTH, 4 * HEIGHT), [1, STRIPES_WHOLE].map((n) => n / MORPH_RATES[0]));
  // A ring keeps its number whatever the cells round the centre, and the numbers start again only where all is whole.
  for (let folds = 4; folds <= 16; folds++) {
    const names = [];
    for (let flow = 1; flow < 80000; flow += 6) names.push(ringsFrom(flow, folds));
    const whole = 6 * names.indexOf(0, 1);
    assert.ok(whole >= 3000 && whole % 1000 === 0 && whole % (2 * folds) === 0, `folds ${folds}: ${whole}`);
    names.forEach((name, n) => assert.equal((name + 6 * n) % whole, 0));
  }
});

/** The looks 22 draws: the first change of look, from the first on, that brings a palette and a drawing together. */
function lookWith(world, palette, drawing) {
  let count = 0;
  for (;; count++) { const look = spaceLookOf(0, count, world); if (look.palette === palette && look.drawing === drawing) return { count, mix: 1 }; }
}

const degrees = ([r, g, b]) => (180 / Math.PI) * Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
const between180 = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

test('22. every look has its colours, in each palette of each world and each drawing', async () => {
  // Each count is known for pictures whose hues are known.
  assert.equal(huesOf([200, 0, 0, 90, 0, 0]), 1);
  assert.ok(Math.abs(huesOf([200, 0, 0, 0, 200, 200]) - 2) < 1e-9);
  for (const { name: world } of WORLDS) {
    LOOK_PALETTES[world].forEach((palette, i) => {
      const { light, deepest } = twoOf(palette);
      for (const depth of [palette.second, deepest]) assert.ok(between180(degrees(light), degrees(depth)) >= 90, `${world} ${i}: ${degrees(light)} and ${degrees(depth)}`);
    });
  }
  const kinds = ['hall', 'star', 'flower', 'passage'].map((name) => FAMILIES.findIndex((family) => family.name === name));
  const looks = WORLDS.flatMap(({ name: world }) => LOOK_PALETTES[world].flatMap((_, palette) => DRAWINGS.map((drawing, d) => ({ world, palette, drawing, look: lookWith(world, palette, d) }))));
  const few = [];
  const medians = [];
  const got = await spaces(looks.flatMap(({ world, look }) => kinds.flatMap((family) => [3, 17].map((seconds) => spaceOf({ family, shape: 0, world, seconds, restyle: 2.5, look })))));
  looks.forEach(({ world, palette, drawing }, i) => {
    const hues = got.slice(8 * i, 8 * i + 8).map((one) => one.hues).sort((a, b) => a - b);
    assert.equal(hues.length, 8);
    const median = (hues[3] + hues[4]) / 2;
    medians.push(median);
    if (median < (world === 'gold' ? 2 : 2.5)) few.push(`${world} ${palette}, ${drawing}: ${median.toFixed(2)}`);
  });
  console.log(`${looks.length} looks: ${Math.min(...medians).toFixed(2)} to ${Math.max(...medians).toFixed(2)} hues`);
  assert.deepEqual(few, []);
});

/** The light of spaces painted with a scene of one colour, drawn by the module in `file`. */
const paintedBy = (file, list, colour, painted) => session.page.evaluate(async ({ file, list, colour, painted }) => {
  const { createGpu } = await import('./lib/gpu.js');
  const { spaceProgram } = await import(file);
  const gpu = createGpu(document.createElement('canvas'));
  const [w, h] = [112, 63];
  const sceneTexture = gpu.create(8, 8, 'rgba32f');
  gpu.pass({ program: gpu.program('made-for-a-test/flat', 'uniform vec3 uColour; out vec4 c; void main() { c = vec4(uColour, 1.0); }'), uniforms: { uColour: colour }, target: sceneTexture });
  const target = gpu.create(w, h, 'rgba32f');
  return list.map((uniforms) => {
    gpu.pass({ program: spaceProgram(gpu), inputs: { uScene: sceneTexture }, uniforms: { ...uniforms, uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: painted }, target });
    return Array.from(gpu.readFloats(target)).filter((_, i) => i % 4 !== 3);
  });
}, { file, list, colour, painted });
const [NOW_MODULE, THEN_MODULE] = ['./lib/fractal-space.js', './tests/fractal-space-before.mjs'];

test('23. up to restyle 1.7, and 1 in the gold world, the numbers of a space are what they were before FX-98', () => {
  assert.equal(createHash('sha256').update(fs.readFileSync(THEN_FILE)).digest('hex'), THEN_SHA256, 'the module as it was has changed');
  for (const world of WORLDS.map(({ name }) => name)) {
    for (const restyle of world === 'gold' ? [0, 0.5, 1] : [0, 1, 1.7]) {
      SHAPES.forEach((one, i) => {
        const seconds = 2.3 + 1.7 * i;
        const place = { ...one, number: i, seed: 11 + i, world, seconds, restyle, look: looksAt(restyle, seconds, 11 + i) };
        const { uAccent, uSecond, uThird, uLead, uDeepest, uGems, uWheel, ...rest } = spaceOf(place);
        assert.deepEqual(rest, THEN.spaceOf(place), `${named(one)}, ${world}, restyle ${restyle}`);
        assert.deepEqual([uAccent, uSecond, uThird, uLead, uDeepest].flat(), new Array(14).fill(0), `${named(one)}, ${world}, restyle ${restyle}`);
        assert.ok(uGems.every(Number.isFinite), `${named(one)}, ${world}: ${uGems}`);
        assert.equal(uWheel, world === 'gold' ? 0 : 1);
      });
    }
  }
});

// In two colours the scene is laid on as light and dark alone, so it has no hue there to keep.
for (const [drawing, bar] of [['filled', 0.95], ['outlined', 0.7], ['panes', 0.7]]) test(`24. the scene on the walls keeps its hue under the accents, ${drawing}`, async () => {
  const list = [];
  WORLDS.forEach(({ name: world }) => LOOK_PALETTES[world].forEach((_, palette) => ['hall', 'star', 'flower', 'passage'].forEach((kind) => {
    const place = { family: FAMILIES.findIndex(({ name }) => name === kind), shape: 0, world, seconds: 3, restyle: 2.5, look: lookWith(world, palette, DRAWINGS.indexOf(drawing)) };
    list.push({ world, now: spaceOf(place), then: THEN.spaceOf(place) });
  })));
  const says = [];
  const low = [];
  for (const [name, colour, own] of [['red', [0.45, 0.02, 0.02], 0], ['blue', [0.02, 0.02, 0.45], 2]]) {
    const [now, then] = [await paintedBy(NOW_MODULE, list.map((one) => one.now), colour, 1), await paintedBy(THEN_MODULE, list.map((one) => one.then), colour, 1)];
    // By how much the scene's own colour stands over the other two, where it does by a good deal in the space as it was.
    const over = (frame, k) => frame[k + own] - Math.max(...[0, 1, 2].filter((c) => c !== own).map((c) => frame[k + c]));
    // Filled, in each world; the other two have fewer such places in one world, and are held over all of them.
    for (const worlds of drawing === 'filled' ? WORLDS.map(({ name: world }) => [world]) : [WORLDS.map(({ name: world }) => world)]) {
      let [n, was, is] = [0, 0, 0];
      list.forEach((one, i) => {
        if (!worlds.includes(one.world)) return;
        for (let k = 0; k < then[i].length; k += 3) if (over(then[i], k) > 0.3) { n += 1; was += over(then[i], k); is += over(now[i], k); }
      });
      says.push(`${worlds.join(' ')}, ${name}: ${(was / n).toFixed(3)} before and ${(is / n).toFixed(3)} now, of ${n}`);
      if (!(n > 2000 && is > bar * was)) low.push(says.at(-1));
    }
  }
  console.log(says.join('\n'));
  assert.deepEqual(low, []);
});

test('25. the accents come in evenly from restyle 1.7 to 2.5, and the gold world takes them on its smaller forms alone, from 1 to 1.7', () => {
  for (const { name: world } of WORLDS) {
    for (const [restyle, share] of world === 'gold' ? [[1, 0], [1.35, 0.5], [1.7, 1], [2.5, 1]] : [[1.7, 0], [2.1, 0.5], [2.5, 1]]) {
      const { uAccent } = spaceAt({ number: 1, seed: 6, world }, 3.3, restyle);
      const wanted = [world === 'gold' ? 0 : share, share];
      uAccent.forEach((v, i) => assert.ok(Math.abs(v - wanted[i]) < 1e-9, `${world}, restyle ${restyle}: ${uAccent}`));
    }
  }
  // At 1.7 the gold world's colours are its look's own, whole, and it is still drawn as it was made.
  for (const count of [0, 1, 2, 5]) {
    const got = spaceAt({ number: 1, seed: 6, world: 'gold' }, (count + 0.6) / 1.7, 1.7);
    const { mid, swing, apart, edge } = LOOK_PALETTES.gold[spaceLookOf(6, count, 'gold').palette];
    [got.uMid, got.uSwing, got.uApart, got.uEdgeLight].flat().forEach((v, i) => assert.ok(Math.abs(v - [mid, swing, apart, edge].flat()[i]) < 1e-9, `look ${count}: not its palette`));
    assert.deepEqual(got.uDrawn, [0, 0, 0]);
  }
});

test('26. a yellow in the shade goes to red where it is the redder and to green where it is the greener', async () => {
  // Half in the shade, under accents that are blue alone, so that red and green are the yellow's own.
  const shades = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { SPACE_ACCENTS } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const target = gpu.create(1, 1, 'rgba32f');
    const program = gpu.program('made-for-a-test/accents', `${SPACE_ACCENTS}\nuniform vec3 uColour; uniform float uDepth; out vec4 c; void main() { pods = vec2(0.0); c = vec4(accented(uColour, uDepth), 1.0); }`);
    return [[0.9, 0.6, 0.05], [0.6, 0.9, 0.05]].map((uColour) => [0, 0.5].map((uDepth) => {
      gpu.pass({ program, uniforms: { uColour, uDepth, uAccent: [1, 1], uSecond: [0, 0, 1], uThird: [0, 0, 1], uLead: [0, 0, 0], uDeepest: [0, 0, 0] }, target });
      return Array.from(gpu.readFloats(target)).slice(0, 2);
    }));
  });
  const [orange, lime] = shades.map(([lit, shaded]) => [lit[0] / lit[1], shaded[0] / shaded[1]]);
  console.log(`red to green: the redder yellow ${orange.map((v) => v.toFixed(2))} lit and shaded, the greener ${lime.map((v) => v.toFixed(2))}`);
  assert.ok(orange[1] > 1.5 * orange[0], `the redder yellow: ${orange}`);
  assert.ok(lime[1] < lime[0] / 1.5, `the greener yellow: ${lime}`);
});

test('27. a bright accent grows paler and stays apart from a brighter one, an accent is as light as the colour it stands for, and each size of pod has its own', async () => {
  const got = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { SPACE_ACCENTS } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const target = gpu.create(1, 1, 'rgba32f');
    const run = (name, body, uniforms) => {
      const program = gpu.program(`made-for-a-test/${name}`, `${SPACE_ACCENTS}\nuniform vec3 uColour, uOther; uniform vec2 uPods; out vec4 c; void main() { pods = uPods; ${body} }`);
      gpu.pass({ program, uniforms: { uColour: [0, 0, 0], uOther: [0, 0, 0], uPods: [0, 0], uAccent: [1, 1], uSecond: [0, 0, 1], uThird: [1, 0, 0], uLead: [0, 0, 0], uDeepest: [0, 0, 0], ...uniforms }, target });
      return Array.from(gpu.readFloats(target)).slice(0, 3);
    };
    const green = [0.1, 1, 0.1];
    return {
      relief: [0.5, 1, 1.5, 2, 3].map((k) => run('relief', 'c = vec4(relieved(uColour), 1.0);', { uColour: green.map((v) => v * k) })),
      light: [[0.9, 0.9, 0.9], [0.9, 0.05, 0.05]].map((uOther) => run('light', 'c = vec4(asLight(uColour, uOther), 1.0);', { uColour: [0.1, 0.3, 1], uOther })),
      pods: [[1, 0], [0, 1]].map((uPods) => run('pods', 'c = vec4(accented(uColour, 0.0), 1.0);', { uColour: [0.5, 0.5, 0.5], uPods })),
    };
  });
  const seen = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const pale = got.relief.map((c) => Math.min(...c) / Math.max(...c));
  console.log(`a green at 0.5 to 3 times its strength: ${pale.map((v) => v.toFixed(2))} of its red to its green, ${got.relief.map((c) => seen(c).toFixed(2))} to the eye`);
  for (let i = 2; i < pale.length; i++) assert.ok(pale[i] > pale[i - 1] + 0.04, `it does not grow paler: ${pale}`);
  for (let i = 1; i < pale.length; i++) assert.ok(seen(got.relief[i]) > seen(got.relief[i - 1]) + 0.02, 'and it stays apart');
  assert.ok(seen(got.light[0]) > 1.5 * seen(got.light[1]), `a blue for a white and for a dark red: ${got.light.map(seen)}`);
  assert.ok(got.pods[0][2] > 3 * got.pods[0][0] && got.pods[1][0] > 3 * got.pods[1][2], `the larger pods take the second colour and the smaller the third: ${JSON.stringify(got.pods)}`);
});

test('no console errors or failed requests while the spaces were drawn', () => {
  assert.deepEqual(session.problems, []);
});
