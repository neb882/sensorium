// FX-77: `geometry`'s `space`, a place at the top as a space in three dimensions (lib/fractal-space.js), and `painted`.
// What this file holds:
//   1. `space` 0 and `space` left out draw the same pixels, at the opening and at the top, and compile no space;
//   2. the same seed, time and place draw the same pixels twice, and half a second later the picture has moved;
//   3. a run holds no black or flat frame: each kind of place in each world has light, colour and detail;
//   4. a being, a hall and a chamber are the same left and right, a chamber also top and bottom, where nothing sways;
//   5. below `iris` 1 the space is seen inside the disc alone, and the picture beyond the rim is as with `iris` 0;
//   6. `painted` brings the scene onto the surfaces: two scenes differ in a space at 1 and not at 0;
//   7. the stay a space is drawn from is the first of a row of equal places, so that nothing jumps with no cover over it;
//   8. the draft at intensity 0 is the input in the middle of the top;
//   9. where a clock of the space starts again (its hue, its flight, its turn, its bands) the picture does not jump, in any
//      world, in the first three minutes;
//  10. the draft's space is brighter at a full sound than at none, and a `shine` at or under the draft's own with no sound
//      draws it as it was made;
//  11. `geometry` draws a stay as the space of its own place, cells and number in the run's world, for each kind of place in
//      each world;
//  12. a dissolve mixes the space of the stay before with that of the stay after, in that order;
//  13. where the next stay shows the same place, the picture is the same to the byte with the clock held;
//  14. what the draft's note says of `painted`, and what the page calls each way in, are what the draft draws;
//  15. below the space, where the draft shows the tunnel's lines and dots, their colour does not jump either where their
//      travel or their turn starts again, nor as the clock leaves 0;
//  16. nor do the drawn wheel, which the draft shows behind closed eyes below its space, in any of its forms, and the
//      drawn being, where one of their clocks starts again.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, serve, openPage } from './support.mjs';
import { ready, samePixels, compare, pageRender, pictureArgs } from './pagetools.mjs';
import { SPACES, SPACE_COLOURS, SPACE_SHINE, spaceOf, spaceSize, SPACE_ROWS } from '../lib/fractal-space.js';
import { MORPH_RATES, STRIPES_WHOLE, WHEEL_FORMS, WHEEL_RATES, WHOS, WORLDS, changeKind, placesOf, ringsFrom, spaceStayOf, speeds, stayValues, worldOf } from '../effects/geometry.js';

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

/** Spaces drawn straight from `spaceOf`: for each, its mean light, its spread, the share near black and its colour. */
function spaces(list, extra = {}) {
  return session.page.evaluate(async ({ list, extra }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { spaceOf, spaceProgram } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const [w, h] = [112, 63];
    const sceneTexture = gpu.create(8, 8, 'rgba32f');
    gpu.pass({ program: gpu.program('made-for-a-test/grey', 'out vec4 c; void main() { c = vec4(0.2, 0.2, 0.2, 1.0); }'), target: sceneTexture });
    const target = gpu.create(w, h, 'rgba32f');
    return list.map((one) => {
      gpu.pass({ program: spaceProgram(gpu), inputs: { uScene: sceneTexture }, uniforms: { ...spaceOf(one), uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: 0, ...extra }, target });
      const f = gpu.readFloats(target);
      const light = [];
      let colour = 0;
      let sides = 0;
      let ends = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const at = 4 * (y * w + x);
          const c = [f[at], f[at + 1], f[at + 2]].map((v) => Math.max(v, 0) ** (1 / 2.2));
          light.push(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
          colour += Math.max(...c) - Math.min(...c);
          sides += Math.abs(f[at + 1] - f[4 * (y * w + (w - 1 - x)) + 1]);
          ends += Math.abs(f[at + 1] - f[4 * ((h - 1 - y) * w + x) + 1]);
        }
      }
      const mean = light.reduce((a, b) => a + b, 0) / light.length;
      return { mean, spread: Math.sqrt(light.reduce((a, b) => a + (b - mean) ** 2, 0) / light.length), black: light.filter((v) => v < 0.06).length / light.length, colour: colour / light.length, sides: sides / light.length, ends: ends / light.length, finite: light.every(Number.isFinite) };
    });
  }, { list, extra });
}

test('3. every kind of space in every world has light, detail and colour over a long run', async () => {
  const list = [];
  WHOS.forEach((_, who) => {
    for (let number = 0; number < 12; number++) {
      list.push({ who, number, folds: [8, 12, 16][number % 3], world: WORLDS[number % WORLDS.length].name, seed: 100 + number, seconds: 7.3 * number });
    }
  });
  const got = await spaces(list);
  got.forEach((g, i) => {
    const which = JSON.stringify({ ...list[i], ...g });
    assert.ok(g.finite, which);
    assert.ok(g.mean > 0.12 && g.mean < 0.8, `light: ${which}`);
    assert.ok(g.spread > 0.09, `flat: ${which}`);
    assert.ok(g.black < 0.45, `black: ${which}`);
    assert.ok(g.colour > 0.1, `grey: ${which}`);
  });
  const range = (k) => [Math.min(...got.map((g) => g[k])), Math.max(...got.map((g) => g[k]))].map((v) => v.toFixed(2)).join(' to ');
  console.log(`light ${range('mean')}, spread ${range('spread')}, black ${range('black')}, colour ${range('colour')}`);
});

test('4. a being, a hall and a chamber are the same left and right, and a chamber top and bottom, with the view held level', async () => {
  const list = [1, 2, 3, 4].map((who) => ({ who, number: 2, seed: 9, seconds: 4, world: 'rainbow' }));
  // Lit from above, a chamber's two halves differ by their light alone: its forms are compared by the light of the far end.
  const got = await spaces(list, { uRoll: 0, uSway: [0, 0], uPulse: 0 });
  got.forEach((g, i) => assert.ok(g.sides < 0.01, `${WHOS[list[i].who]}: ${g.sides}`));
  assert.ok(got[3].ends < 0.5 * Math.min(got[0].ends, got[1].ends, got[2].ends), JSON.stringify(got.map((g) => g.ends)));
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
  assert.deepEqual(spaceOf({ who: 1, number: 3, seed: 4, seconds: 9 }), spaceOf({ who: 1, number: 3, seed: 4, seconds: 9 }));
  assert.notDeepEqual(spaceOf({ who: 1, number: 3, seed: 4, seconds: 9 }), spaceOf({ who: 1, number: 4, seed: 4, seconds: 9 }));
});

test('7. every place and every world has its spaces and its colours, and a space is drawn at no more than its rows', () => {
  assert.equal(SPACES.length, WHOS.length);
  assert.ok(SPACES.every((kinds) => kinds.length >= 2));
  assert.deepEqual(Object.keys(SPACE_COLOURS).sort(), WORLDS.map((w) => w.name).sort());
  assert.deepEqual(spaceSize(1920, 1080), { width: 800, height: SPACE_ROWS });
  assert.deepEqual(spaceSize(320, 180), { width: 320, height: 180 });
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

test('9. the picture does not jump where a clock starts again, in any world, in the first three minutes', async () => {
  // Every moment at which a number handed to the shader falls back, found from the numbers themselves, so that a clock added
  // later is found too. In one step the quickest of them moves by 0.22, and the smallest fall is over 0.8.
  const STEP = 1 / 8;
  const RUN = 180;
  const numbers = (one, seconds) => Object.values(spaceOf({ ...one, seconds })).flat().filter((v) => typeof v === 'number');
  const pairs = [];
  WORLDS.forEach(({ name: world }, w) => {
    for (const who of [0, 1 + (w % 4)]) {
      const one = { who, number: w, seed: 20 + w, world };
      let before = numbers(one, 0);
      for (let k = 1; k * STEP <= RUN; k++) {
        const after = numbers(one, k * STEP);
        for (let i = 0; i < after.length; i++) {
          if (Math.abs(after[i] - before[i]) < 0.5) continue;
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
    const { spaceOf, spaceProgram } = await import('./lib/fractal-space.js');
    const gpu = createGpu(document.createElement('canvas'));
    const [w, h] = [64, 36];
    const sceneTexture = gpu.create(8, 8, 'rgba32f');
    gpu.pass({ program: gpu.program('made-for-a-test/grey', 'out vec4 c; void main() { c = vec4(0.2, 0.2, 0.2, 1.0); }'), target: sceneTexture });
    const target = gpu.create(w, h, 'rgba32f');
    const drawn = (one, seconds) => {
      gpu.pass({ program: spaceProgram(gpu), inputs: { uScene: sceneTexture }, uniforms: { ...spaceOf({ ...one, seconds }), uSize: [w, h], uCentre: [w / 2, h / 2], uPainted: 0 }, target });
      return Array.from(gpu.readFloats(target), (v) => 255 * Math.max(v, 0) ** (1 / 2.2));
    };
    return pairs.map(({ one, low, high }) => {
      const [a, b] = [drawn(one, low), drawn(one, high)];
      return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / (3 * w * h);
    });
  }, pairs);
  assert.ok(pairs.length > 5 * 2 * 80, `only ${pairs.length} moments were found`);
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
  assert.equal(spaceOf({ who: 0, shine: SPACE_SHINE }).uLit, 1);
});

/** The space geometry should draw for the stay shown at each of `infos`, worked out here from the seed: its place, world,
 *  cells and first equal stay, drawn straight from `spaceOf` and mixed where two are given. As the bytes written. */
function straight(infos, seed, values) {
  const list = infos.map(({ seconds, stays, mix = 0 }) => ({
    mix,
    spaces: stays.map((number) => {
      const place = placesOf(seed, values.places, number + 1, values.rooms)[number];
      return spaceOf({ who: place.who, number: spaceStayOf(seed, values.places, values.rooms, number), folds: Math.round(stayValues(values, place).folds), world: worldOf(seed).name, seed, seconds });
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

test('11. each stay is drawn as the space of its own place, in the colours of the run\'s world', async () => {
  for (const { name } of WORLDS) {
    // The first seed in this world whose first eight stays show every kind of place.
    let seed = 0;
    const firsts = () => WHOS.map((_, who) => placesOf(seed, 1, 8, TOP.rooms).findIndex((place) => place.who === who));
    while (worldOf(seed).name !== name || firsts().includes(-1)) seed += 1;
    const infos = firsts().map((number) => ({ seconds: 3.1 + number, sinceTop: (number + 0.5) * VISITS, stays: [number] }));
    const got = (await draw(RED, TOP, infos, seed)).drawn;
    const wanted = await straight(infos, seed, TOP);
    got.forEach((frame, who) => {
      const { max } = compare(frame, wanted[who]);
      assert.ok(max <= 1, `${WHOS[who]}, ${name} (seed ${seed}, stay ${infos[who].stays}): up to ${max} levels from its own space`);
    });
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

test('no console errors or failed requests while the spaces were drawn', () => {
  assert.deepEqual(session.problems, []);
});
