// Climbing figures (FX-94), a page prototype. Its own `apply` is called on pictures made here:
//   1. at `amount` 0 it hands the input on unchanged; on one unchanging picture a second is the same bytes from a new
//      instance as from one that drew other seconds first, in order or not;
//   2. on a picture with two posts, one leaning by 20 degrees, the figures are on the posts, and with the posts taken out
//      they are not there; the middles of the bands lie on the middles of the posts and not on their edges,
//      and where nothing stands upright the longest edge carries them;
//   3. it keeps to the scene: a picture that slid, with `info.moved` saying so, has the first frame's figures, moved;
//   4. a post that appears in a moving picture comes in over about a second, and one that goes leaves so;
//   5. on a plain grey picture something faint is drawn, two seeds put the light in different places, and frames of odd,
//      upright and one-pixel sizes are drawn;
//   6. no drawing of 500 seeds, alone or stacked, holds four arms from one middle that all turn the same way, by a check
//      that finds one planted in a grid; each seed has a dozen drawings that differ and uses three or four;
//   7. `speed` is one value for a whole clip.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
import { drawingsOf, chosenOf, turning, GRID } from '../effects/climbing-figures.js';

const WIDTH = 640, HEIGHT = 360;
const DEFAULTS = { amount: 1, size: 1, spill: 0, speed: 1 };
const SEEDS = [1, 2, 3, 4, 5];

/** Two posts, in pixels: the foot, the way up (a unit), the length and half the width. The second leans by 20 degrees. */
const lean = (20 * Math.PI) / 180;
const POSTS = [
  { foot: [170, 330], way: [0, -1], long: 290, half: 11 },
  { foot: [400, 335], way: [Math.sin(lean), -Math.cos(lean)], long: 280, half: 14 },
];
/** How far along a post a place is, and how far across from its middle line. */
const on = (post, x, y) => {
  const dx = x + 0.5 - post.foot[0], dy = y + 0.5 - post.foot[1];
  return [dx * post.way[0] + dy * post.way[1], dx * -post.way[1] + dy * post.way[0]];
};

/** A grainy pale wall with the posts given standing before it, slid by [x, y]; the grain is the scene's own. */
function wall(posts, [sx, sy] = [0, 0], width = WIDTH, height = HEIGHT) {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let h = Math.imul(x - sx + 5000, 0x9E3779B1) ^ Math.imul(y - sy + 5000, 0x85EBCA77);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    const n = (((h ^ (h >>> 13)) >>> 0) & 0xffff) / 32768 - 1;
    let colour = [168, 164, 156];
    for (const post of posts) {
      const [s, off] = on(post, x - sx, y - sy);
      if (s > 0 && s < post.long && Math.abs(off) < post.half) colour = [84, 66, 52].map((v) => v * (1.1 - 0.5 * Math.abs(off / post.half)));
    }
    for (let c = 0; c < 3; c++) rgb[(y * width + x) * 3 + c] = Math.round(colour[c] + 5 * n);
  }
  return { width, height, rgb };
}
const flat = (width, height) => ({ width, height, rgb: new Uint8Array(width * height * 3).fill(120) });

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

/** One instance draws each of `frames` ({ picture: a place in `pictures`, info }) in turn; every output as RGB. */
async function draw(pictures, frames, values = {}, seed = 7) {
  const { width, height } = pictures[0];
  const drawn = await session.page.evaluate(async ({ pictures, frames, values, seed, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/climbing-figures.js')).default;
    const gpu = (window.figuresGpu ??= createGpu(document.createElement('canvas')));
    const source = gpu.acquire(width, height, 'rgba8'), output = gpu.acquire(width, height, 'rgba8');
    const bytes = pictures.map((p) => Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0)));
    const instance = module.create(gpu, { width, height, seed });
    const kept = frames.map(({ picture, info }, index) => {
      gpu.upload(source, width, height, bytes[picture]);
      instance.apply({ input: source, source, output, values, info: { index, ...info }, width, height });
      const out = gpu.readback(output);
      let text = '';
      for (let k = 0; k < out.length; k += 4) text += String.fromCharCode(out[k], out[k + 1], out[k + 2]);
      return btoa(text);
    });
    instance.dispose();
    gpu.release(source);
    gpu.release(output);
    return kept;
  }, { pictures: pictures.map(pictureArgs), frames, values: { ...DEFAULTS, ...values }, seed, width, height });
  return drawn.map((text) => ({ width, height, rgb: Buffer.from(text, 'base64') }));
}
const at = (seconds, picture = 0, moved = undefined) => ({ picture, info: { seconds, ...(moved ? { moved: { x: moved[0], y: moved[1], turn: 0, zoom: 1, speed: 0 } } : {}) } });

/** How much each pixel changed, the mean of its channels. */
function change(got, input) {
  const out = new Float32Array(got.width * got.height);
  for (let i = 0; i < out.length; i++) for (let c = 0; c < 3; c++) out[i] += Math.abs(got.rgb[3 * i + c] - input.rgb[3 * i + c]) / 3;
  return out;
}
const sum = (list) => list.reduce((a, b) => a + b, 0);

/** The part of the change that lies on the posts or within half a band of their edges. */
function share(changed, posts = POSTS) {
  let near = 0;
  changed.forEach((v, i) => {
    if (posts.some((post) => { const [s, off] = on(post, i % WIDTH, Math.floor(i / WIDTH)); return s > -post.half && s < post.long + post.half && Math.abs(off) <= 2 * post.half; })) near += v;
  });
  return near / sum(changed);
}

test('amount 0 gives the input exactly', async () => {
  const input = wall(POSTS);
  for (const got of await draw([input], [at(0), at(3)], { amount: 0, spill: 1 })) samePixels(got, input, 'amount 0 changed the picture');
});

test('a second of an unchanging picture is the same whatever was drawn before it', async () => {
  const input = wall(POSTS), [first] = await draw([input], [at(9)], { spill: 1 });
  assert.ok(sum(change(first, input)) / (WIDTH * HEIGHT) > 0.5, 'nothing was drawn');
  const steps = Array.from({ length: 14 }, (_, i) => at(9 - (13 - i) * 0.125));   // several searches on the way
  for (const [name, frames] of [['a new instance', [at(9)]], ['one that jumped', [at(1), at(30), at(9)]], ['one that ran up to it', steps]]) {
    samePixels((await draw([input], frames, { spill: 1 })).at(-1), first, `${name} drew other pixels at 9 seconds`);
  }
});

test('the figures are on the posts, on their middles, and not there when the posts are gone', async () => {
  const input = wall(POSTS), empty = wall([]);
  for (const seed of SEEDS) {
    const changed = change((await draw([input], [at(4)], {}, seed))[0], input), there = share(changed);
    const without = share(change((await draw([empty], [at(4)], {}, seed))[0], empty));
    const off = POSTS.map((post) => {   // the middle of the change across each post, from its middle line
      let total = 0, middle = 0;
      changed.forEach((v, i) => { const [s, d] = on(post, i % WIDTH, Math.floor(i / WIDTH)); if (v > 2 && s > 0 && s < post.long && Math.abs(d) < 3 * post.half) { total += 1; middle += d; } });
      return middle / total / HEIGHT;
    });
    console.log(`seed ${seed}: ${(100 * there).toFixed(1)} percent on the posts, ${(100 * without).toFixed(1)} without them; middles off by ${off.map((v) => v.toFixed(4))}`);
    assert.ok(there >= 0.8, `seed ${seed}: only ${there.toFixed(3)} of the change is on the posts`);
    assert.ok(without < 0.4, `seed ${seed}: ${without.toFixed(3)} of the change is there without the posts`);
    for (const v of off) assert.ok(Math.abs(v) <= 0.01, `seed ${seed}: a band's middle is ${v.toFixed(4)} of the height off its post's`);
  }
});

test('where nothing stands upright the longest edges carry the figures, whatever their direction', async () => {
  for (const degrees of [90, 55]) {
    const turn = (degrees * Math.PI) / 180, bar = { foot: [130, degrees === 90 ? 200 : 300], way: [Math.sin(turn), -Math.cos(turn)], long: 330, half: 12 };
    const input = wall([bar]), there = share(change((await draw([input], [at(4)]))[0], input), [bar]);
    console.log(`a bar at ${degrees} degrees: ${(100 * there).toFixed(1)} percent on it`);
    assert.ok(there >= 0.8, `only ${there.toFixed(3)} of the change is on a bar at ${degrees} degrees`);
  }
});

test('the figures keep to a scene that slides', async () => {
  const slid = [23, 13], input = wall(POSTS), later = wall(POSTS, slid);
  const [first, carried] = await draw([input, later], [at(2), at(2.05, 1, slid)]);
  const [, left] = await draw([input, later], [at(2), at(2.05, 1, [0, 0])]);
  const before = change(first, input);
  /** The slide, out of all near the true one and near none, at which the first frame's figures best match these. */
  const best = (got) => {
    const now = change(got, later);
    let least = Infinity, found = null;
    for (let dy = -4; dy <= 20; dy++) for (let dx = -4; dx <= 30; dx++) {
      let off = 0;
      for (let y = 30; y < HEIGHT - 30; y += 2) for (let x = 40; x < WIDTH - 40; x += 1) off += Math.abs(now[y * WIDTH + x] - before[(y - dy) * WIDTH + x - dx]);
      if (off < least) { least = off; found = [dx, dy]; }
    }
    return found;
  };
  const miss = (found) => Math.hypot(found[0] - slid[0], found[1] - slid[1]) / HEIGHT;
  const [with_, without] = [best(carried), best(left)];
  console.log(`slid by ${slid}: found ${with_}, and ${without} with a move of 0`);
  assert.ok(miss(with_) <= 0.01, `the figures moved by ${with_}, not ${slid}`);
  assert.ok(miss(without) > 0.01, `the figures moved by ${without} with no move given`);
});

test('a post that appears or goes comes in or leaves over about a second', async () => {
  const pictures = [wall([POSTS[0]]), wall(POSTS)], rate = 12;
  const post = POSTS[1];
  const onPost = (got, input) => {
    let total = 0;
    change(got, input).forEach((v, i) => { const [s, d] = on(post, i % WIDTH, Math.floor(i / WIDTH)); if (s > 0 && s < post.long && Math.abs(d) < post.half) total += v; });
    return total;
  };
  for (const [name, order] of [['appears', [0, 1]], ['goes', [1, 0]]]) {
    const frames = Array.from({ length: 3 * rate + 6 }, (_, i) => at(i / rate, order[i < 6 ? 0 : 1]));
    const seen = (await draw(pictures, frames)).map((got, i) => onPost(got, pictures[frames[i].picture])).slice(6);
    const most = Math.max(...seen), parts = seen.map((v) => v / most);
    // From the first frame it shows (or fades) to the first it is nearly whole (or nearly gone).
    const line = name === 'appears' ? parts : parts.map((v) => 1 - v);
    const begins = line.findIndex((v) => v > 0.03), ends = line.findIndex((v) => v > 0.85), took = (ends - begins) / rate;
    console.log(`${name}: ${parts.map((v) => v.toFixed(2)).join(' ')}`);
    assert.ok(begins >= 0 && ends > begins, `the post that ${name} never did`);
    assert.ok(took >= 0.5 && took <= 1.5, `it took ${took.toFixed(2)} seconds`);
    for (let i = begins; i <= ends; i++) assert.ok(line[i] - (line[i - 1] ?? 0) < 0.3, `a jump of ${(line[i] - (line[i - 1] ?? 0)).toFixed(2)} in one frame`);
  }
});

test('a plain picture gets something faint, and two seeds put the light in different places', async () => {
  const input = flat(WIDTH, HEIGHT), posts = wall(POSTS);
  const light = (picture, got) => {   // the change of light alone, whatever its hue
    const out = new Float32Array(WIDTH * HEIGHT), y = (p, i) => 0.2126 * p.rgb[3 * i] + 0.7152 * p.rgb[3 * i + 1] + 0.0722 * p.rgb[3 * i + 2];
    for (let i = 0; i < out.length; i++) out[i] = Math.abs(y(got, i) - y(picture, i));
    return out;
  };
  for (const [name, picture] of [['grey', input], ['posts', posts]]) {
    const [a, b] = [(await draw([picture], [at(3)], {}, 1))[0], (await draw([picture], [at(3)], {}, 2))[0]];
    const [p, q] = [light(picture, a), light(picture, b)], both = sum(p.map((v, i) => Math.min(v, q[i]))), either = sum(p.map((v, i) => Math.max(v, q[i])));
    console.log(`${name}: the light of two seeds overlaps by ${(both / either).toFixed(2)}; mean change ${(sum(change(a, picture)) / p.length).toFixed(2)}`);
    assert.ok(both / either < 0.75, `on ${name} two seeds change the light alike: ${(both / either).toFixed(2)}`);
    if (name === 'grey') for (const got of [a, b]) {
      const changed = change(got, picture), mean = sum(changed) / changed.length;
      assert.ok(mean > 0.05 && mean < 6, `the plain picture changed by ${mean.toFixed(3)} levels`);
    }
  }
});

test('frames of odd, upright and one-pixel sizes are drawn', async () => {
  for (const [width, height] of [[1, 1], [1, 40], [40, 1], [3, 2], [37, 53], [101, 333]]) {
    for (const picture of [flat(width, height), wall(POSTS, [-160, 0], width, height)]) {
      const [got] = await draw([picture], [at(1)], { spill: 1 });
      assert.equal(got.rgb.length, width * height * 3, `${width} by ${height}`);
    }
  }
});

test('no drawing of 500 seeds, alone or stacked, holds four arms that all turn the same way', () => {
  const arms = ['#.###', '#.#..', '#####', '..#.#', '###.#'];
  /** The arms, `thick` cells to a line, planted at a place of a grid, or cut out of a full one. */
  const planted = (thick, mirrored, cut) => {
    const cells = new Uint8Array(GRID * GRID).fill(cut ? 1 : 0);
    for (let y = 0; y < 5 * thick; y++) for (let x = 0; x < 5 * thick; x++) {
      const u = Math.floor(x / thick);
      if (arms[Math.floor(y / thick)][mirrored ? 4 - u : u] === '#') cells[(y + 1) * GRID + x + 2 - (thick === 3 ? 1 : 0)] = cut ? 0 : 1;
    }
    return cells;
  };
  for (const thick of [1, 2, 3]) for (const mirrored of [false, true]) for (const cut of [false, true]) {
    assert.ok(turning(planted(thick, mirrored, cut), GRID, GRID), `one planted ${thick} thick was not found`);
  }
  const plain = new Uint8Array(GRID * GRID).map((_, i) => (i % GRID === 7 || Math.floor(i / GRID) === 7 ? 1 : 0));
  assert.ok(!turning(plain, GRID, GRID), 'a plain cross was taken for one');
  const stack = (...parts) => { const out = new Uint8Array(parts.length * GRID * GRID); parts.forEach((p, i) => out.set(p, i * GRID * GRID)); return out; };
  // Asked of each grid once: the seeds draw many of the same.
  const asked = new Set();
  const clean = (cells, h, message) => { const key = cells.join(''); if (!asked.has(key)) { asked.add(key); assert.ok(!turning(cells, GRID, h), message); } };
  for (let seed = 0; seed < 500; seed++) {
    const all = drawingsOf(seed), used = chosenOf(seed);
    assert.ok(new Set(all.map((d) => d.shape.join(''))).size >= 12, `seed ${seed} has under a dozen shapes`);
    assert.ok(used.length === 3 || used.length === 4, `seed ${seed} uses ${used.length}`);
    for (const { shape } of all) assert.ok(shape.every((v, i) => v === shape[i - (i % GRID) + GRID - 1 - (i % GRID)]), `seed ${seed}: left and right differ`);
    for (const key of ['shape', 'inside']) {
      for (const d of all) clean(d[key], GRID, `seed ${seed}: a drawing holds turning arms`);
      for (const a of used) for (const b of used) clean(stack(a[key], b[key]), 2 * GRID, `seed ${seed}: two stacked hold turning arms`);
    }
  }
});

test('speed is one value for a whole clip', () => heldThroughAFall('climbing-figures', 'speed', [[0, 1], [1, 2]]));
