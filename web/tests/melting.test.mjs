// Things that swell and sag (FX-83), a page prototype. Its own `apply` is called on pictures made here:
//   1. with `swell` and `sag` at 0 it hands the input on unchanged;
//   2. it is repeatable, and on a still picture a frame is the same reached at once or after others, its things whole at the
//      first frame;
//   3. a red disc on a striped grey wall changes its area by at least 12 percent in one breath, while the stripes further than
//      0.15 of the height from its rim move by less than 0.004 of the height, along or across, those just past the
//      grown rim are not pushed by it, and nothing on it goes black;
//   4. with `sag` alone the disc's middle goes down and comes back, and is never above where it was;
//   5. it goes with the scene: a disc moved on the screen, with `info.moved` saying so, is drawn as the first was, there, and
//      in the frame after a move nothing of what was kept is left behind;
//   6. a thing that appears starts to move over about a second, not at once;
//   7. `speed` is one value for a whole clip, and at its highest no thing takes a breath in under 3.5 seconds.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
import melting, { clocksAt } from '../effects/melting.js';

const WIDTH = 480, HEIGHT = 270;
const DEFAULTS = Object.fromEntries(melting.params.map((p) => [p.name, p.default]));
const RADIUS = 48, MIDDLE = [200, 130];
const STRIPE = { period: 18, depth: 30 };

/** A red disc on a grey wall with soft stripes, upright or lying, moved by `dx`, `dy`. Its edge is smooth over a pixel. */
function wall({ upright = true, disc = true, dx = 0, dy = 0 } = {}) {
  const rgb = new Uint8Array(WIDTH * HEIGHT * 3);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const grey = 150 + STRIPE.depth * Math.sin((2 * Math.PI * (upright ? x - dx : y - dy)) / STRIPE.period);
      const inside = disc ? Math.max(0, Math.min(1, RADIUS + 0.5 - Math.hypot(x - dx - MIDDLE[0], y - dy - MIDDLE[1]))) : 0;
      [190, 30, 30].forEach((v, c) => { rgb[(y * WIDTH + x) * 3 + c] = Math.round(grey + inside * (v - grey)); });
    }
  }
  return { width: WIDTH, height: HEIGHT, rgb };
}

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

/** The effect's `apply` on one instance for each of `frames` ({ input: its place in `inputs`, info }); every output, as RGB. */
function draw(inputs, values, frames) {
  return session.page.evaluate(async ({ inputs, values, frames }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/melting.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    const { width, height } = inputs[0];
    const sources = inputs.map((input) => {
      const source = gpu.acquire(width, height, 'rgba8');
      gpu.upload(source, width, height, Uint8Array.from(atob(input.base64), (c) => c.charCodeAt(0)));
      return source;
    });
    const output = gpu.acquire(width, height, 'rgba8');
    const instance = module.create(gpu, { width, height, seed: 7 });
    const drawn = frames.map(({ input = 0, info }) => {
      instance.apply({ input: sources[input], output, values, info, width, height });
      const out = gpu.readback(output);
      let text = '';
      for (let k = 0; k < out.length; k += 8192) text += String.fromCharCode(...out.subarray(k, k + 8192));
      return btoa(text);
    });
    instance.dispose();
    return drawn;
  }, { inputs: inputs.map(pictureArgs), values: { ...DEFAULTS, ...values }, frames }).then((drawn) => drawn.map((base64) => {
    const out = Buffer.from(base64, 'base64');
    return { width: WIDTH, height: HEIGHT, rgb: new Uint8Array(WIDTH * HEIGHT * 3).map((_, k) => out[Math.floor(k / 3) * 4 + (k % 3)]) };
  }));
}

/** The disc as drawn: its area in pixels and its middle, each pixel counted by how red it is. */
function discOf({ rgb }) {
  let area = 0, sx = 0, sy = 0;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const k = (y * WIDTH + x) * 3;
      if (rgb[k] - rgb[k + 1] > 70) { area += 1; sx += x; sy += y; }
    }
  }
  return { area, x: sx / area, y: sy / area };
}

/** The largest change of level, of the pixels for which `where(x, y)` holds. */
function mostChange(a, b, where) {
  let most = 0;
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) if (where(x, y)) for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(a.rgb[(y * WIDTH + x) * 3 + c] - b.rgb[(y * WIDTH + x) * 3 + c]));
  return most;
}
/** Further than 0.15 of the height from the disc's rim. */
const far = (x, y) => Math.hypot(x - MIDDLE[0], y - MIDDLE[1]) > RADIUS + 0.15 * HEIGHT;
const anywhere = () => true;
const at = (...seconds) => seconds.map((s) => ({ info: { seconds: s } }));

test('swell and sag 0 give the input exactly', async () => {
  for (const out of await draw([wall()], { swell: 0, sag: 0, drips: 1 }, at(0, 3))) samePixels(out, wall(), 'it changed the picture');
});

test('it is repeatable, and a still picture\'s frame is the same reached at once or after others', async () => {
  const values = { swell: 1, sag: 1 };
  const [first] = await draw([wall()], values, at(2));
  samePixels((await draw([wall()], values, at(2)))[0], first, 'two instances drew different pixels');
  samePixels((await draw([wall()], values, at(1.5, 1.6, 1.95, 2)))[3], first, 'an instance that drew other frames first drew different pixels');
  assert.ok(mostChange(first, wall(), anywhere) > 60, 'the first frame shows nothing moved');
});

for (const upright of [true, false]) {
  test(`the disc swells while the ${upright ? 'upright' : 'lying'} stripes away from it stand still`, async () => {
    const input = wall({ upright });
    // One breath of the slowest thing, in steps of half a second.
    const drawn = await draw([input], { swell: 1 }, at(...Array.from({ length: 14 }, (_, i) => i / 2)));
    const areas = drawn.map((out) => discOf(out).area), rest = discOf(input).area;
    const moved = Math.max(...drawn.map((out) => mostChange(out, input, far)));
    // The steepest part of a stripe changes by this much for a move of 0.004 of the height.
    const allowed = STRIPE.depth * ((2 * Math.PI) / STRIPE.period) * 0.004 * HEIGHT;
    const darkest = Math.min(...drawn.map((out) => { let least = 255; for (let k = 0; k < out.rgb.length; k += 3) least = Math.min(least, Math.max(out.rgb[k], out.rgb[k + 1], out.rgb[k + 2])); return least; }));
    // At its widest the rim has come over the stripes, and those just past it are where they were.
    const grown = areas.indexOf(Math.max(...areas)), reach = Math.sqrt(areas[grown] / Math.PI) + 4;
    const beside = mostChange(drawn[grown], input, (x, y) => Math.hypot(x - MIDDLE[0], y - MIDDLE[1]) > reach);
    console.log(`area ${rest} at rest, ${Math.min(...areas)} to ${Math.max(...areas)}; stripes change by up to ${moved} levels of ${allowed.toFixed(1)}, by up to ${beside} just past the grown rim; darkest pixel ${darkest}`);
    assert.ok(Math.max(...areas) > 1.12 * Math.min(...areas), 'the disc hardly breathes');
    assert.ok(Math.max(...areas) > 1.04 * rest && Math.min(...areas) < 0.96 * rest, 'it both grows and shrinks');
    assert.ok(moved < allowed, `the stripes changed by ${moved} levels`);
    assert.ok(beside < allowed, `the stripes beside the grown rim changed by ${beside} levels: they were pushed`);
    assert.ok(darkest > 100, `a pixel of ${darkest} on a picture whose darkest is 120`);
  });
}

test('with sag alone the disc\'s middle goes down and comes back, and never up', async () => {
  const rest = discOf(wall()).y;
  const falls = (await draw([wall()], { sag: 1 }, at(...Array.from({ length: 14 }, (_, i) => 1.2 * i)))).map((out) => discOf(out).y - rest);
  console.log(`the middle is ${Math.min(...falls).toFixed(2)} to ${Math.max(...falls).toFixed(2)} pixels below where it was`);
  assert.ok(Math.min(...falls) > -0.15, 'it went up');
  assert.ok(Math.max(...falls) > 0.015 * HEIGHT, 'it hardly sagged');
  assert.ok(Math.min(...falls) < 0.3 * Math.max(...falls), 'it does not ease back');
});

test('it goes with the scene', async () => {
  const [dx, dy] = [72, 36];
  const move = { x: dx, y: dy, turn: 0, zoom: 1, speed: 0 };
  const values = { swell: 1, sag: 1, drips: 1 };
  const moved = wall({ dx, dy });
  const [first] = await draw([wall()], values, at(3));
  const [there] = await draw([moved], values, [{ info: { seconds: 3, moved: move } }]);
  const [unsaid] = await draw([moved], values, at(3));
  // The same frame reached by a move in one step: what was kept has to be carried with the scene.
  const carried = (await draw([wall(), moved], values, [{ info: { seconds: 3 - 1 / 24 } }, { input: 1, info: { seconds: 3, moved: move } }]))[1];
  /** The mean difference from the first drawing moved, round the disc. */
  const off = (out) => {
    let sum = 0, count = 0;
    for (let y = 40; y < 220; y++) for (let x = 110; x < 290; x++) for (let c = 0; c < 3; c++) { sum += Math.abs(out.rgb[((y + dy) * WIDTH + x + dx) * 3 + c] - first.rgb[(y * WIDTH + x) * 3 + c]); count += 1; }
    return sum / count;
  };
  const figures = [there, carried, unsaid].map(off);
  console.log(`off by ${figures.map((v) => v.toFixed(2)).join(', ')} levels: told of the move, told in the frame after, not told`);
  assert.ok(figures[0] < 0.5, 'the disc is drawn otherwise where the scene has carried it');
  assert.ok(figures[1] < 1, 'what was kept stayed on the screen');
  assert.ok(figures[2] > 3 * Math.max(figures[0], figures[1], 0.3), 'a scene that moved is drawn no otherwise than one that did not, so this proves nothing');
});

test('a thing that appears starts to move over about a second', async () => {
  const inputs = [wall({ disc: false }), wall()];
  const change = (out) => { let sum = 0; for (let k = 0; k < out.rgb.length; k++) sum += Math.abs(out.rgb[k] - inputs[1].rgb[k]); return sum; };
  // The clock is held still by a speed of 0, so that only the easing changes the picture.
  const values = { swell: 1, speed: 0 };
  const [full] = await draw([inputs[1]], values, at(0));
  const frames = await draw(inputs, values, [{ info: { seconds: 0 } }, ...[1, 6, 12, 18, 24, 30, 36].map((i) => ({ input: 1, info: { seconds: i / 24 } }))]);
  const shares = [1, 3, 7].map((i) => change(frames[i]) / change(full));
  console.log(`share of the whole move after a 24th, half and one and a half of a second: ${shares.map((v) => v.toFixed(2)).join(', ')}`);
  assert.ok(shares[0] < 0.25, 'it jumped');
  assert.ok(shares[2] > 0.9, 'it never came');
});

test('the speed is steady, and never quicker than a breath in 3.5 seconds', () => {
  heldThroughAFall('melting', 'speed', [[0, 0.1], [1, 0.24]]);
  const top = melting.params.find((p) => p.name === 'speed').high;
  for (let clock = 0; clock < 4; clock++) {
    // The times at which the breath passes 0 on its way up.
    const ups = [];
    for (let i = 1; i < 60000; i++) {
      const [a, b] = [clocksAt((i - 1) / 1000, top), clocksAt(i / 1000, top)].map((c) => c.breath[clock]);
      if (a < 0 && b >= 0) ups.push(i / 1000);
    }
    const breath = (ups.at(-1) - ups[0]) / (ups.length - 1);
    assert.ok(breath >= 3.5, `clock ${clock} takes a breath in ${breath.toFixed(2)} seconds`);
  }
});

test('no console errors while it was drawn', () => {
  assert.deepEqual(session.problems, []);
});
