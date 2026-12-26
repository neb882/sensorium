// `hanging-lights` (FX-104): the scene sinks into black where it stands and its lights are left. A page prototype, so nothing holds
// it to the Python; these hold it to what it says of itself, on three round lamps before a striped wall.
//   1. with `dark` 0 and `split` 0 the picture is the input byte for byte;
//   2. frames asked for in any order are the same frames, and another seed draws another picture;
//   3. at `dark` 1 all but the lamps and their lines is black; each lamp keeps its hue, muted; its lines are of its hue, lie near it
//      and nowhere else, and without `trails` are not there;
//   4. the lines go outward, always, and slowly;
//   5. as `dark` rises the light only falls, with no step, and over 20 seconds no frame of the three pictures jumps; with `float` a lamp
//      leaves its place and without it stays there;
//   6. a lamp is there once, twice or three times, each as large as the first, and the doubled scene is as light as the input;
//   7. a large light keeps its true edge and lights what is beside it, a thing before it is dark against it, the second picture of it
//      has no edge inside the first, and no line runs across it;
//      it goes on to the frame's side, a darker cloud is no hole in it, and the second picture has no edge where it ends at a side;
//   8. black stays black, a white picture keeps a soft patch, and an upright picture and one of one pixel are drawn;
//   9. the ketamine draft's third place: each strength is 0 at intensity 0 and none falls from 0.5 to 1, the room has sunk at the top
//      and not before 0.4, no hall or slices are in it, and at intensity 0 it is the input;
//  10. a lamp drawn into a dim room, a dot, a lamp that slides in and a flame that flickers leave the room's other lights as they are;
//  11. a blue bulb beside a yellow one is a light and a wall that a lamp lights is not, a lamp hardly seen has faint lines, and where the
//      lines of two lamps meet they fade.
// Not held here, and seen by eye alone: the dither, the mean of nine points at a large light's edge, that the inside of a large light
// is drawn from the sharp picture and not from the small one, and that a line stops where a large light is only half seen. Not met: a lamp in a dim room most of which is lit wall puts the wall out.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WEB, launch, serve, openPage } from './support.mjs';
import { ready, compare, samePixels, pageRender, pictureArgs, rgbaToRgb } from './pagetools.mjs';
import { draftAt } from './scenetools.mjs';
import { profileValues, versionedWith } from '../lib/profile.js';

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

const [W, H] = [640, 360];
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
/** A picture made here from `colour(x, y)`, in frame heights from the middle, down above 0. */
function made(colour, width = W, height = H) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rgb.set(colour((x + 0.5 - width / 2) / height, (y + 0.5 - height / 2) / height), 3 * (y * width + x));
  return { width, height, rgb };
}
const wall = (y) => (Math.floor((y + 1) * 12) % 2 ? [110, 100, 90] : [60, 55, 60]);
const LAMPS = [[-0.5, 0.05, [250, 90, 70]], [0, -0.1, [80, 240, 110]], [0.5, 0.1, [110, 140, 250]]], R = 0.035;
const ROOM = made((x, y) => LAMPS.find(([a, b]) => Math.hypot(x - a, y - b) < R)?.[2] ?? wall(y));
const ONE = made((x, y) => (Math.hypot(x, y) < R ? [250, 90, 70] : wall(y)));

/** `hanging-lights` alone, one picture for each of `list` ({ values, seconds }), by one instance of the effect. */
async function drawn(picture, list, seed = 1) {
  const out = await session.page.evaluate(async ({ picture, list, seed }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/hanging-lights.js')).default;
    window.oneGpu ??= createGpu(document.createElement('canvas')); // one for the file: its shaders take a second to compile
    const gpu = window.oneGpu, { width, height } = picture;
    const effect = module.create(gpu, { width, height, seed });
    const [input, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
    gpu.upload(input, width, height, Uint8Array.from(atob(picture.base64), (c) => c.charCodeAt(0)));
    const defaults = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
    const drawings = list.map(({ values, seconds }) => {
      effect.apply({ input, output, values: { ...defaults, ...values }, info: { seconds }, width, height });
      const rgba = gpu.readback(output);
      let text = '';
      for (let i = 0; i < rgba.length; i += 8192) text += String.fromCharCode(...rgba.subarray(i, i + 8192));
      return btoa(text);
    });
    effect.dispose();
    gpu.release(input);
    gpu.release(output);
    return drawings;
  }, { picture: pictureArgs(picture), list, seed });
  return out.map((text) => ({ width: picture.width, height: picture.height, rgb: rgbaToRgb(Buffer.from(text, 'base64')) }));
}
const top3 = (p, i) => Math.max(p.rgb[3 * i], p.rgb[3 * i + 1], p.rgb[3 * i + 2]);
/** The strongest channel at a place in frame heights from the middle. */
const at = (p, x, y) => top3(p, Math.floor((y + 0.5) * p.height) * p.width + Math.floor(x * p.height + p.width / 2));
const mean = (p) => p.rgb.reduce((a, b) => a + b, 0) / p.rgb.length;
const STILL = { float: 0 };

test('1. with dark 0 and split 0 it is the input', async () => {
  const [none] = await drawn(ROOM, [{ values: { dark: 0 }, seconds: 7 }]);
  samePixels(none, ROOM);
});

test('2. the same second is the same frame in any order, and another seed is another picture', async () => {
  const list = [3, 40, 11.5, 3600].map((seconds) => ({ values: { dark: 0.9 }, seconds }));
  const there = await drawn(ROOM, list), back = (await drawn(ROOM, [...list].reverse())).reverse(), [other] = await drawn(ROOM, list.slice(0, 1), 5000);
  there.forEach((frame, i) => samePixels(frame, back[i], `second ${list[i].seconds}`));
  assert.ok(compare(there[0], other).max > 20, 'another seed draws the same');
});

test('3. at the top only the lamps and the lines of their own colour are left', async () => {
  for (const seconds of [0, 9, 21]) {
    const [lit, bare] = await drawn(ROOM, [{ values: { dark: 1, ...STILL }, seconds }, { values: { dark: 1, trails: 0, ...STILL }, seconds }]);
    let black = 0, far = 0, lines = 0, without = 0, reach = 0;
    const hues = LAMPS.map(() => [0, 0, 0]);
    for (let i = 0; i < W * H; i++) {
      const [x, y] = [((i % W) + 0.5 - W / 2) / H, (Math.floor(i / W) + 0.5 - H / 2) / H], away = LAMPS.map(([a, b]) => Math.hypot(x - a, y - b)), near = Math.min(...away), light = top3(lit, i);
      black += light < 8;
      if (near > 0.2) far = Math.max(far, light);
      if (light >= 12) reach = Math.max(reach, near);
      if (near > R + 0.02 && near < 0.12) {
        lines = Math.max(lines, light);
        without = Math.max(without, top3(bare, i));
        const hue = hues[away.indexOf(near)];
        for (let c = 0; c < 3; c++) hue[c] += lit.rgb[3 * i + c];
      }
    }
    assert.ok(black / (W * H) > 0.9, `second ${seconds}: ${black / (W * H)} of the frame is black`);
    assert.ok(far <= 3, `second ${seconds}: the wall far from every lamp is at ${far} levels`);
    assert.ok(lines > 60, `second ${seconds}: the lines are at ${lines} levels`);
    assert.ok(without <= 8, `second ${seconds}: without trails ${without} levels are left between the lamps`);
    assert.ok(reach > 0.09 && reach < 0.2, `second ${seconds}: the lines reach ${reach} from a lamp`);
    LAMPS.forEach(([a, b, colour], n) => {
      const i = 3 * (Math.floor((b + 0.5) * H) * W + Math.floor(a * H + W / 2)), got = [...lit.rgb.slice(i, i + 3)], own = colour.indexOf(Math.max(...colour));
      const others = (list) => Math.max(...list.filter((_, c) => c !== own));
      assert.ok(got[own] - others(got) > 30, `second ${seconds}: a lamp of ${colour} is ${got}`);
      assert.ok(colour[own] - got[own] >= 15 && colour[own] - got[own] <= 90, `second ${seconds}: a lamp of ${colour} is muted to ${got}`);
      assert.ok(others(hues[n]) < 0.75 * hues[n][own], `second ${seconds}: the lines of a lamp of ${colour} are ${hues[n]}`);
    });
  }
});

test('4. the lines go outward, slowly', async () => {
  // Along 48 rays from one lamp: the shift, in thousandths of the height, at which a frame fits the one half a second before it best.
  const frames = await drawn(ONE, range(21, (i) => ({ values: { dark: 1, ...STILL }, seconds: 4 + i / 2 })));
  const ray = (p, angle) => range(180, (i) => {
    const d = (R + 0.012 + i * 0.001) * H, x = W / 2 + Math.cos(angle) * d - 0.5, y = H / 2 + Math.sin(angle) * d - 0.5, [u, v] = [Math.floor(x), Math.floor(y)], [f, g] = [x - u, y - v];
    const red = (m, n) => p.rgb[3 * ((v + n) * W + u + m)];
    return (red(0, 0) * (1 - f) + red(1, 0) * f) * (1 - g) + (red(0, 1) * (1 - f) + red(1, 1) * f) * g;
  });
  const rays = frames.map((p) => range(48, (r) => ray(p, (r * Math.PI) / 24)));
  const gone = range(20, (n) => {
    const misses = range(25, (s) => rays[n].reduce((sum, before, r) => { for (let k = 12; k < 100; k++) sum += (rays[n + 1][r][k + s - 12] - before[k]) ** 2; return sum; }, 0));
    return misses.indexOf(Math.min(...misses)) - 12;
  });
  const middle = gone.reduce((a, b) => a + b, 0) / gone.length;
  assert.ok(gone.every((s) => s > 0), `half seconds: ${gone}`);
  assert.ok(middle >= 3 && middle <= 12, `${middle} thousandths of the height in half a second`);
});

test('5. the light only falls as the dark rises, and nothing jumps as time goes', async () => {
  const lights = (await drawn(ROOM, range(101, (i) => ({ values: { dark: i / 100 }, seconds: 5 })))).map(mean);
  const steps = lights.slice(1).map((v, i) => v - lights[i]);
  assert.ok(Math.max(...steps) <= 0.1, `the light rises by ${Math.max(...steps)}`);
  assert.ok(Math.min(...steps) >= -3, `the light falls by ${-Math.min(...steps)} in a step`);
  const film = await drawn(ROOM, range(240, (i) => ({ values: { dark: 1, split: 0.12, solid: 0.7 }, seconds: i / 12 })));
  const moves = film.slice(1).map((p, i) => compare(film[i], p).mean);
  const worst = Math.max(...moves.map((v, i) => v / median(moves.slice(Math.max(0, i - 5), i + 6))));
  assert.ok(worst < 1.5, `a step of ${worst} times the median of those round it`);
  /** The middle of a lamp's light, in frame heights. */
  const middleOf = (p) => { let [n, u, v] = [0, 0, 0]; for (let i = 0; i < W * H; i++) { const l = top3(p, i); if (l < 40) continue; n += l; u += l * (i % W); v += l * Math.floor(i / W); } return [u / n / H, v / n / H]; };
  const places = (await drawn(ONE, [[1, 3], [1, 6], [0, 3], [0, 6]].map(([float, seconds]) => ({ values: { dark: 1, trails: 0, float }, seconds })))).map(middleOf);
  const gone = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.ok(gone(places[0], places[1]) > 0.008, `it floats by ${gone(places[0], places[1])} in three seconds`);
  assert.ok(gone(places[2], places[3]) < 0.001, `without float it moves by ${gone(places[2], places[3])}`);
});

test('6. a lamp is seen once, twice or three times, and the doubled scene is as light as it was', async () => {
  /** The pixels of each patch over 40 levels that hangs together, largest first. */
  const patches = (p) => {
    const seen = new Uint8Array(W * H), found = [];
    for (let i = 0; i < W * H; i++) {
      if (seen[i] || top3(p, i) < 40) continue;
      const todo = [i];
      let n = 0;
      seen[i] = 1;
      while (todo.length) {
        const k = todo.pop();
        n++;
        for (const m of [k - 1, k + 1, k - W, k + W]) if (m >= 0 && m < W * H && !seen[m] && top3(p, m) >= 40) { seen[m] = 1; todo.push(m); }
      }
      if (n > 20) found.push(n);
    }
    return found.sort((a, b) => b - a);
  };
  const values = { dark: 1, trails: 0, ...STILL }, seconds = 5;
  const [once, twice, thrice, doubled] = await drawn(ONE, [{ values, seconds }, { values: { ...values, split: 0.12, solid: 0.25 }, seconds }, { values: { ...values, split: 0.12, solid: 0.7 }, seconds }, { values: { split: 0.08, solid: 0.6 }, seconds }]);
  [once, twice, thrice].forEach((p, i) => {
    const found = patches(p);
    assert.equal(found.length, i + 1, `patches of ${found}`);
    assert.ok(found.at(-1) > 0.7 * found[0], `patches of ${found}`);
  });
  assert.ok(Math.abs(mean(doubled) - mean(ONE)) < 5, `the mean light goes from ${mean(ONE)} to ${mean(doubled)}`);
});

test('7. a window keeps its edge and what stands before it, lights what is beside it, and has no line across it', async () => {
  // A pane of 0.8 by 0.6 with a dark cord down its middle, on a wall that is at 80 levels all over.
  const pane = (cord, level = 65) => made((x, y) => (Math.abs(x) < 0.4 && Math.abs(y) < 0.3 ? (cord && Math.abs(x) < 0.008 ? [level, level, level] : [225, 220, 210]) : [80, 80, 80]));
  const values = { dark: 1, ...STILL }, seconds = 5;
  const [lit, bare] = await drawn(pane(true), [{ values, seconds }, { values: { ...values, trails: 0 }, seconds }]);
  const [plain] = await drawn(pane(false), [{ values: { ...values, trails: 0, split: 0.12, solid: 0.7 }, seconds }]);
  assert.ok(at(bare, 0.38, 0) - at(bare, 0.42, 0) > 60, `the edge: ${at(bare, 0.38, 0)} inside, ${at(bare, 0.42, 0)} beside it`);
  assert.ok(at(bare, 0.42, 0) > 25 && at(bare, 0.42, 0) > at(bare, 0.5, 0) && at(bare, 0.75, 0) <= 3, `beside it ${[0.42, 0.5, 0.75].map((x) => at(bare, x, 0))}`);
  assert.ok(at(bare, 0, 0) < 0.6 * at(bare, 0.1, 0), `the cord is at ${at(bare, 0, 0)} levels before ${at(bare, 0.1, 0)}`);
  // Across the first pane the second and the third end, and there is no step where they do.
  const row = range(Math.round(0.76 * H), (i) => at(plain, -0.38 + i / H, 0.05)), step = Math.max(...row.slice(4).map((v, i) => Math.abs(v - row[i])));
  assert.ok(step <= 12, `a step of ${step} levels in four pixels inside the pane`);
  let across = 0, most = 0;
  for (let y = -0.2; y <= 0.2; y += 1 / H) for (let x = -0.3; x <= 0.3; x += 1 / H) across = Math.max(across, at(lit, x, y) - at(bare, x, y));
  for (let i = 0; i < W * H; i++) most = Math.max(most, top3(lit, i) - top3(bare, i));
  assert.ok(across <= 2, `a line of ${across} levels across the pane`);
  assert.ok(most > 2, 'and beside it there is one');
  // A cord only a little darker than the pane is still seen with three pictures of it over one another.
  const [thrice] = await drawn(pane(true, 170), [{ values: { ...values, trails: 0, split: 0.12, solid: 0.7 }, seconds }]);
  assert.ok(at(thrice, 0.05, 0) - at(thrice, 0, 0) >= 15, `of three pictures the cord is at ${at(thrice, 0, 0)} levels before ${at(thrice, 0.05, 0)}`);
  // Beside the pane the first picture is black, and what is left there of the second is faint.
  assert.ok(at(plain, -0.47, 0) < 115, `beside the pane the second picture is at ${at(plain, -0.47, 0)} levels`);
  // A sky over the upper half, with a darker cloud of 0.16 in it.
  const [sky] = await drawn(made((x, y) => (y > 0 ? [40, 40, 40] : Math.hypot(x - 0.3, y + 0.25) < 0.16 ? [165, 165, 165] : [215, 215, 215])), [{ values: { ...values, trails: 0 }, seconds }]);
  assert.ok(at(sky, -0.4, -0.49) > 0.9 * at(sky, -0.4, -0.25), `the sky is at ${at(sky, -0.4, -0.49)} levels at the top and ${at(sky, -0.4, -0.25)} under it`);
  assert.ok(at(sky, 0.3, -0.25) > 60, `the cloud is at ${at(sky, 0.3, -0.25)} levels`);
  // A bright strip at the right: the second picture of it lies further left and ends where its own frame does.
  const [ends] = await drawn(made((x) => (x > 0.815 ? [240, 240, 240] : [20, 20, 20])), [{ values: { split: 0.12, solid: 0.7 }, seconds }]);
  const end = range(Math.round(0.07 * H), (i) => at(ends, 0.73 + i / H, 0)), cut = Math.max(...end.slice(2).map((v, i) => Math.abs(v - end[i])));
  assert.ok(end[0] - end.at(-1) > 30 && cut <= 45, `the second picture ends by ${cut} levels in two pixels: ${end}`);
});

test('8. black stays black, white keeps a soft patch, and any shape of frame draws', async () => {
  const one = async (colour, width, height) => (await drawn(made(colour, width, height), [{ values: { dark: 1 }, seconds: 5 }]))[0];
  assert.equal(Math.max(...(await one(() => [0, 0, 0], 160, 90)).rgb), 0);
  const white = await one(() => [255, 255, 255], 160, 90);
  assert.ok(at(white, 0, 0) > 100 && at(white, -0.85, -0.47) < 8, `white: ${at(white, 0, 0)} in the middle, ${at(white, -0.85, -0.47)} in the corner`);
  const tall = await one((x, y) => (Math.hypot(x, y) < 0.05 ? [250, 200, 90] : [50, 50, 60]), 90, 160);
  assert.ok(at(tall, 0, 0) > 100 && at(tall, 0, 0.4) < 8, `upright: ${at(tall, 0, 0)} at the lamp, ${at(tall, 0, 0.4)} far from it`);
  assert.equal((await one(() => [200, 100, 50], 1, 1)).rgb.length, 3);
});

test('9. the ketamine draft has the place in about a third of the versions, and there the room sinks and nothing falls back', async () => {
  const draft = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/ketamine-draft.json'), 'utf8'));
  const names = draft.effects.map((use) => use.effect);
  assert.equal(names.indexOf('hanging-lights'), names.indexOf('blinks') - 1);
  const entries = await session.page.evaluate(() => window.sensorium.effects), sound = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));
  const place = (v) => versionedWith(draft, v, entries, () => true, null, sound).taken.find((t) => t.choice === 'place').option;
  assert.equal(place(1), 'lights');
  const share = range(1000, (i) => place(i + 1)).filter((p) => p === 'lights').length / 1000;
  assert.ok(Math.abs(share - 0.34) < 0.05, `${share} of the versions`);

  const profile = draftAt('ketamine', 1), strengths = profile.effects.flatMap(({ effect }) => effect.params.filter((p) => p.strength).map((p) => `${effect.name}.${p.name}`));
  assert.ok(strengths.length > 12, `${strengths}`);
  /** Each value at an intensity, in the mean of 28 seconds. */
  const held = (intensity) => {
    const sums = {};
    for (let s = 0; s < 28; s++) profileValues(profile, intensity, {}, s, intensity).forEach((values, i) => {
      for (const [name, value] of Object.entries(values)) (sums[`${profile.effects[i].effect.name}.${name}`] ??= []).push(value);
    });
    return Object.fromEntries(Object.entries(sums).map(([name, list]) => [name, list.reduce((a, b) => a + b, 0) / list.length]));
  };
  const zero = held(0);
  for (const name of strengths) assert.ok(zero[name] === 0, `${name} at intensity 0`);
  const steps = range(11, (i) => held(0.5 + i * 0.05));
  for (const name of strengths) for (let i = 1; i < steps.length; i++) assert.ok(Math.abs(steps[i][name]) >= Math.abs(steps[i - 1][name]) - 1e-9, `${name} falls from ${steps[i - 1][name]} to ${steps[i][name]} at ${0.5 + i * 0.05}`);
  for (const x of [0.1, 0.2, 0.3, 0.4]) assert.equal(held(x)['hanging-lights.dark'], 0, `dark at ${x}`);
  assert.equal(steps.at(-1)['hanging-lights.dark'], 1);
  for (const now of steps) {
    for (const name of ['scenery-slicing.shift', 'receding.distance', 'adrift.distance', 'stepped-copies.reach']) assert.equal(now[name], 0, name);
    assert.ok(now['hanging-lights.solid'] >= 0.6 - 1e-9);
  }
  samePixels(await pageRender(session.page, ONE, versionedWith(draft, 1, entries, () => true, null, sound).profile, 0, undefined, { seconds: 7 }), ONE);
});

// The draft's own values of this place at 0.7 and at 1.
const TWO = [{ dark: 0.8, split: 0.1, solid: 0.65 }, { dark: 1, split: 0.12, solid: 0.7 }];
const one = async (picture, values, seconds = 8) => (await drawn(picture, [{ values, seconds }]))[0];
/** `picture` with a round light of `r` pixels at `level`. */
function withLamp(picture, x0, y0, r, level = 255) {
  const rgb = Uint8Array.from(picture.rgb);
  for (let y = Math.max(0, y0 - r); y <= Math.min(H - 1, y0 + r); y++) for (let x = Math.max(0, x0 - r); x <= Math.min(W - 1, x0 + r); x++) if (Math.hypot(x - x0, y - y0) < r) rgb.fill(level, 3 * (y * W + x), 3 * (y * W + x) + 3);
  return { ...picture, rgb };
}
/** The mean of the strongest channel over the pixels that `part` takes. */
const lightIn = (p, part) => { let [sum, n] = [0, 0]; for (let i = 0; i < W * H; i++) if (part(i % W, Math.floor(i / W))) { sum += top3(p, i); n++; } return sum / n; };
/** The largest change from one to the next, as a part of the first of the two. */
const change = (list) => Math.max(...list.slice(1).map((v, i) => Math.abs(v - list[i]) / Math.max(list[i], 1)));
/** The page's own bedroom at 0.4 of its levels. */
async function dimRoom() {
  const text = await session.page.evaluate(async () => {
    const T = await import('./lib/test-clip.js'), rgba = T.frameAt(await T.readPhoto('room'), 640, 360, 'test-video', 0);
    let text = '';
    for (let i = 0; i < rgba.length; i += 8192) text += String.fromCharCode(...rgba.subarray(i, i + 8192));
    return btoa(text);
  });
  return { width: W, height: H, rgb: rgbaToRgb(Buffer.from(text, 'base64')).map((v) => 0.4 * v) };
}
// A window at 100 levels on a dark wall, and its middle.
const DIM = made((x, y) => (Math.abs(x + 0.39) < 0.22 && Math.abs(y) < 0.22 ? [100, 100, 100] : [20, 20, 20])), middle = (x, y) => Math.abs(x - 180) < 15 && Math.abs(y - 180) < 15;

test('10a. a lamp drawn into a dim bedroom leaves it at least half of its light', async () => {
  const room = await dimRoom();
  for (const values of TWO) for (const [x, y] of [[80, 60], [560, 250]]) {
    const far = (u, v) => Math.hypot(u - x, v - y) > 60, [without, lit] = [await one(room, values), await one(withLamp(room, x, y, 9), values)].map((p) => lightIn(p, far));
    assert.ok(lit > 0.5 * without, `a lamp at ${x}, ${y}: the room falls from ${without} to ${lit}`);
  }
});

test('10b. a flame that flickers changes the window across the room by at most a fifth', async () => {
  for (const values of TWO) {
    const flame = [];
    for (let i = 0; i < 12; i++) flame.push(lightIn(await one(withLamp(DIM, 450, 160, 12, Math.round(194.5 + 12.5 * Math.sin((2 * Math.PI * 4 * i) / 24))), values, 8 + i / 24), middle));
    assert.ok(Math.min(...flame) > 40 && change(flame) <= 0.2, `the window's middle is at ${flame}`);
  }
});

test('10c. a lamp that slides in changes the rest of the dim bedroom by at most a tenth a frame', async () => {
  const room = await dimRoom();
  for (const values of TWO) {
    const slid = [];
    for (let i = 0; i < 12; i++) slid.push(lightIn(await one(withLamp(room, 655 - 5 * i, 200, 14), values, 8 + i / 24), (x) => x < 480));
    assert.ok(slid[0] > 5 && change(slid) <= 0.1, `the rest of the room is at ${slid}`);
  }
});

test('10d. a dot of two pixels changes the window beside it by at most a tenth', async () => {
  for (const values of TWO) {
    const [plain, dotted] = [await one(DIM, values), await one(withLamp(DIM, 330, 160, 2), values)].map((p) => lightIn(p, middle));
    assert.ok(plain > 40 && Math.abs(dotted - plain) <= 0.1 * plain, `the window goes from ${plain} to ${dotted}`);
  }
});

test('11. a blue bulb beside a yellow one is a light, and no line is drawn where the lines of two lamps meet', async () => {
  const values = { dark: 1, ...STILL };
  const pair = (gap, left, right) => made((x, y) => (Math.hypot(x + gap / 2, y) < 0.03 ? left : Math.hypot(x - gap / 2, y) < 0.03 ? right : [20, 20, 20]));
  const [bulbs] = await drawn(pair(0.12, [40, 60, 255], [255, 230, 150]), [{ values: { ...values, trails: 0 }, seconds: 5 }]);
  assert.ok(at(bulbs, -0.06, 0) > 120, `the blue bulb is at ${at(bulbs, -0.06, 0)} levels`);
  // A lamp so narrow that it is hardly seen has faint lines.
  const [faint, dull] = await drawn(made((x, y) => (Math.abs(x) < 0.09 && Math.abs(y) < 0.006 ? [255, 255, 255] : [10, 10, 10])), [{ values, seconds: 5 }, { values: { ...values, trails: 0 }, seconds: 5 }]);
  let [lamp, line] = [0, 0];
  for (let i = 0; i < W * H; i++) { lamp = Math.max(lamp, top3(dull, i)); line = Math.max(line, top3(faint, i) - top3(dull, i)); }
  assert.ok(line > 2 && line < 0.3 * lamp, `its lines are at ${line} levels and the lamp at ${lamp}`);
  // A wall that a lamp lights is no light.
  const glow = (d) => Math.round(20 + 110 * Math.exp(-((d / 0.12) ** 2)));
  const [halo] = await drawn(made((x, y) => { const d = Math.hypot(x, y); return d < 0.03 ? [255, 255, 255] : [glow(d), glow(d), glow(d)]; }), [{ values: { ...values, trails: 0 }, seconds: 5 }]);
  assert.ok(at(halo, 0.06, 0) <= 8, `the lit wall beside a lamp is at ${at(halo, 0.06, 0)} levels`);
  // Half way between two lamps, over 24 seconds, and about as far off on the other side of one of them.
  const film = await drawn(pair(0.16, [255, 230, 150], [255, 230, 150]), range(48, (i) => ({ values, seconds: i / 2 })));
  const meanIn = (x0) => { let [sum, n] = [0, 0]; for (const p of film) for (let y = -0.01; y <= 0.01; y += 1 / H) for (let x = -0.01; x <= 0.01; x += 1 / H) { sum += at(p, x0 + x, y); n++; } return sum / n; };
  const [between, beside] = [meanIn(0), meanIn(-0.16)];
  assert.ok(between < 1.5 * beside, `half way ${between} levels in the mean, on the far side ${beside}`);
});
