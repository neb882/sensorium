// Climbing figures (FX-94), a page prototype. Its own `apply` is called on pictures made here. `source`, the frame as it
// came in, holds the posts; `input`, what the effects before it made of it, holds other bars elsewhere, so that a search or a
// shading that read the wrong one is seen.
//   1. at `amount` 0 it hands the input on unchanged; on one unchanging picture a second is the same bytes from a new
//      instance as from one that drew other seconds first, in order or not; a paused frame drawn after the effect was off
//      is that frame's and not an earlier one's, and so is the first frame after a cut;
//   2. on a picture with two posts, one leaning by 20 degrees, the figures are on the posts, and with the posts taken out
//      they are not there; the middles of the bands lie on the middles of the posts and not on their edges, of a bowed post
//      too; a post with a gap in it is one thing; an edge alone carries its band on its darker side; where nothing stands
//      upright the longest edges carry them, a weak one faintly;
//   3. a slow change of light (a ramp, a glow, a sky) carries none, with grain and without;
//   4. it keeps to the scene, over several searches: slid, turned and zoomed, and on a post that lengthens the while;
//   5. in the page's own clips of the room and the hillside, still and shaken, no column is let go while its thing is
//      there, nor strays from its line;
//   6. a post that appears or goes does so over about a second, one hidden for a moment keeps its column, the columns on
//      the posts that stay do not change, and one put in the place of another has a column of its own; no column comes near
//      another; a loose figure stays with its thing and never jumps;
//   7. on a plain grey picture something faint is drawn, which goes with the scene; two seeds put the light in different
//      places; frames of odd, upright and one-pixel sizes are drawn;
//   8. how many things and how high goes with `amount`, the width with `size`, the loose figures with `spill`; a band of
//      light goes along a post, the hues turn, a figure is dark where its post is, half by half, and the shapes are cut
//      into it;
//   9. no drawing of 500 seeds, alone or stacked, holds four arms from one middle that all turn the same way, by a check
//      that finds one planted in a grid; each seed has a dozen drawings that differ and uses three or four;
//  10. the search keeps no more than MOST_EDGES edges, is cut into many slices and runs two a frame at most, and `speed` is
//      one value for a whole clip.
// Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs, samePixels } from './pagetools.mjs';
import { heldThroughAFall } from './effecttools.mjs';
import { drawingsOf, chosenOf, turning, GRID, searched, seen, whole, manyOf, MOST_EDGES } from '../effects/climbing-figures.js';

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

const STAY = { x: 0, y: 0, turn: 0, zoom: 1 };
/** A picture of a scene seen through a move ({ x, y, turn, zoom }, as `info.moved` gives it): `colourAt` by the scene's place. */
function seenBy(colourAt, move = STAY, width = WIDTH, height = HEIGHT, grain = 5) {
  const rgb = new Uint8Array(width * height * 3), { x: mx, y: my, turn, zoom } = { ...STAY, ...move };
  const c = Math.cos(turn) / zoom, s = Math.sin(turn) / zoom;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = x + 0.5 - width / 2 - mx, v = y + 0.5 - height / 2 - my;
    const px = width / 2 + c * u + s * v - 0.5, py = height / 2 - s * u + c * v - 0.5;
    let h = Math.imul(Math.round(px) + 5000, 0x9E3779B1) ^ Math.imul(Math.round(py) + 5000, 0x85EBCA77);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    const n = (((h ^ (h >>> 13)) >>> 0) & 0xffff) / 32768 - 1, colour = colourAt(px, py);
    for (let k = 0; k < 3; k++) rgb[(y * width + x) * 3 + k] = Math.max(0, Math.min(255, Math.round(colour[k] + grain * n)));
  }
  return { width, height, rgb };
}
/** A grainy pale wall with the posts given standing before it. A post with `lit` is that much lighter in its lower half. */
const wall = (posts, move = STAY, width = WIDTH, height = HEIGHT, grain = 5) => seenBy((x, y) => {
  for (const post of posts) {
    const [s, off] = on(post, x, y);
    if (s > 0 && s < post.long && Math.abs(off) < post.half) return [84, 66, 52].map((v) => v * (1.1 - 0.5 * Math.abs(off / post.half)) * (s < post.long / 2 ? post.lit ?? 1 : 1));
  }
  return [168, 164, 156];
}, move, width, height, grain);
/** The same at half the size, where only the places of the columns are judged: a quarter of the work. Every place comes out halved. */
const half = (post) => ({ ...post, foot: post.foot.map((v) => v / 2), long: post.long / 2, half: post.half / 2 });
const halved = (posts, { x = 0, y = 0 } = {}) => wall(posts.map(half), { x: x / 2, y: y / 2 }, WIDTH / 2, HEIGHT / 2);
const flat = (width, height) => ({ width, height, rgb: new Uint8Array(width * height * 3).fill(120) });
/** What stands in for the work of the effects before this one: an even grey with bars where the posts are not. */
const under = (width = WIDTH, height = HEIGHT) => seenBy((x) => ([290, 560].some((at) => Math.abs(x - at) < 10) ? [40, 40, 40] : [128, 128, 128]), STAY, width, height, 0);
/** Five upright posts, far enough apart. */
const FIVE = [60, 180, 300, 420, 540].map((x) => ({ foot: [x, 330], way: [0, -1], long: 290, half: 11 }));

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

/**
 * One instance takes each of `frames` in turn: { picture, info, values, off, keep }, `picture` a place in `sources`, `values`
 * over the call's, `off` a frame where the effect is off. A frame that is not kept is taken in but not drawn, the drawing being
 * nearly all of its cost where there is no graphics card. Gives { pictures, seen }: the output of each frame drawn (null where
 * `keep` is false) as RGB, and what the effect says it drew.
 */
async function run(sources, frames, values = {}, seed = 7, below = under(sources[0].width, sources[0].height)) {
  const { width, height } = sources[0];
  const got = await session.page.evaluate(async ({ sources, below, frames, values, seed, width, height }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { default: module, seen } = await import('./effects/climbing-figures.js');
    const gpu = (window.figuresGpu ??= createGpu(document.createElement('canvas')));
    const [source, input, output] = [0, 1, 2].map(() => gpu.acquire(width, height, 'rgba8'));
    const bytesOf = (p) => Uint8Array.from(atob(p.base64), (c) => c.charCodeAt(0));
    const bytes = sources.map(bytesOf);
    gpu.upload(input, width, height, bytesOf(below));
    const instance = module.create(gpu, { width, height, seed }), pictures = [], said = [], pass = gpu.pass;
    frames.forEach(({ picture, info, values: own, off, keep }, index) => {
      gpu.upload(source, width, height, bytes[picture]);
      const given = { input, source, output, values: { ...values, ...own }, info: { index, ...info }, width, height };
      if (off) { instance.observe?.(given); return; }
      gpu.pass = keep === false ? (one) => { if (one.uniforms?.uKinds === undefined) pass(one); } : pass;   // uKinds: the drawing's own
      instance.apply(given);
      gpu.pass = pass;
      said.push(JSON.parse(JSON.stringify({ drawn: seen.drawn, loose: seen.loose, slices: seen.slices })));
      if (keep === false) { pictures.push(null); return; }
      const out = gpu.readback(output);
      let text = '';
      for (let k = 0; k < out.length; k += 4) text += String.fromCharCode(out[k], out[k + 1], out[k + 2]);
      pictures.push(btoa(text));
    });
    instance.dispose();
    for (const t of [source, input, output]) gpu.release(t);
    return { pictures, said };
  }, { sources: sources.map(pictureArgs), below: pictureArgs(below), frames, values: { ...DEFAULTS, ...values }, seed, width, height });
  return { pictures: got.pictures.map((text) => text && { width, height, rgb: Buffer.from(text, 'base64') }), seen: got.said };
}
const draw = async (...given) => (await run(...given)).pictures;
const UNDER = under(), UNDER_HALVED = under(WIDTH / 2, HEIGHT / 2);
const at = (seconds, picture = 0, moved = undefined, rest = {}) => ({ picture, info: { seconds, ...(moved ? { moved: { ...STAY, speed: 0, ...moved } } : {}) }, ...rest });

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

/** The light of a pixel. */
const lightAt = (p, i) => 0.2126 * p.rgb[3 * i] + 0.7152 * p.rgb[3 * i + 1] + 0.0722 * p.rgb[3 * i + 2];
/** The mean change over the part of a post between two shares of its length, no farther from its middle than `out` half widths. */
function changeOn(changed, post, from = 0, to = 1, out = 1, width = WIDTH) {
  let total = 0, n = 0;
  changed.forEach((v, i) => { const [s, d] = on(post, i % width, Math.floor(i / width)); if (s > from * post.long && s < to * post.long && Math.abs(d) < out * post.half) { total += v; n += 1; } });
  return total / n;
}
const rate = 12;

test('amount 0 gives the input exactly', async () => {
  for (const got of await draw([wall(POSTS)], [at(0), at(3)], { amount: 0, spill: 1 })) samePixels(got, UNDER, 'amount 0 changed the picture');
});

test('a second of an unchanging picture is the same whatever was drawn before it', async () => {
  for (const [what, picture] of [['posts', wall(POSTS)], ['a plain wall', wall([])]]) {
    const [first] = await draw([picture], [at(9)], { spill: 1 });
    assert.ok(sum(change(first, UNDER)) / (WIDTH * HEIGHT) > 0.1, 'nothing was drawn');
    const steps = Array.from({ length: 49 }, (_, i) => at(9 - (48 - i) / 24, 0, undefined, { keep: i === 48 }));   // several searches on the way
    for (const [name, frames] of [['a new instance', [at(9)]], ['one that jumped', [at(1), at(30), at(9)]], ['one that ran up to it', steps]]) {
      samePixels((await draw([picture], frames, { spill: 1 })).at(-1), first, `${what}: ${name} drew other pixels at 9 seconds`);
    }
  }
});

test('a paused frame drawn after the effect was off is its own moment\'s', async () => {
  const pictures = [wall([POSTS[0]]), wall([POSTS[1]])], paused = { picture: 1, info: { seconds: 2.4, repeat: true } };
  const [own] = await draw(pictures, [at(2.4, 1)], { spill: 1 });
  for (const [name, frames] of [
    ['off while it played', [at(2), { ...at(2.2, 1), off: true }, { ...at(2.4, 1), off: true }, paused]],
    ['at amount 0 while it played', [at(2), at(2.2, 1, undefined, { values: { amount: 0 } }), paused]],
    ['not told of the frames between', [at(2), paused]],
  ]) samePixels((await draw(pictures, frames, { spill: 1 })).at(-1), own, `${name}: the paused frame is not its own`);
  const back = [at(2), { ...at(2.2, 1), off: true }, { ...at(2.4, 1), off: true }, at(2.6, 1)];
  samePixels((await draw(pictures, back, { spill: 1 })).at(-1), (await draw(pictures, [at(2.6, 1)], { spill: 1 }))[0], 'on again as it plays: the frame still has what stood before');
  const redrawn = await draw(pictures, [at(2.4, 1), paused, paused], { spill: 1 });
  for (const got of redrawn) samePixels(got, own, 'a redraw changed the frame');
});

test('the figures are on the posts, on their middles, and not there when the posts are gone', async () => {
  const input = wall(POSTS), empty = wall([]);
  for (const seed of SEEDS) {
    const changed = change((await draw([input], [at(4)], {}, seed))[0], UNDER), there = share(changed);
    const without = share(change((await draw([empty], [at(4)], {}, seed))[0], UNDER));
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
    const changed = change((await draw([wall([bar])], [at(4)]))[0], UNDER), there = share(changed, [bar]);
    console.log(`a bar at ${degrees} degrees: ${(100 * there).toFixed(1)} percent on it, ${changeOn(changed, bar).toFixed(1)} levels`);
    assert.ok(there >= 0.8 && changeOn(changed, bar) > 10, `only ${there.toFixed(3)} of the change is on a bar at ${degrees} degrees`);
  }
});

test('a slow change of light carries no figures, with grain and without', async () => {
  const slow = {
    'a wall lit from one side': (x) => 40 + (190 * x) / WIDTH,
    'a wall lit from above': (x, y) => 40 + (190 * y) / HEIGHT,
    'a lamp\'s glow': (x, y) => 50 + 190 * Math.exp(-((x - 320) ** 2 + (y - 150) ** 2) / 9000),
    'a bright sky': (x, y) => 235 - (60 * y) / HEIGHT,
  };
  for (const [name, light] of Object.entries(slow)) for (const grain of [0, 8]) {
    const picture = seenBy((x, y) => [light(x, y), light(x, y), light(x, y)], STAY, WIDTH, HEIGHT, grain);
    const { seen: [said], pictures: [got] } = await run([picture], [at(4)]);
    assert.ok(said.drawn.length <= 3 && said.drawn.every((d) => d.solid <= 0.3), `${name}, grain ${grain}: ${said.drawn.map((d) => d.solid.toFixed(2))}`);
    const mean = sum(change(got, UNDER)) / (WIDTH * HEIGHT);
    assert.ok(mean < 1.5, `${name}, grain ${grain}: it changed by ${mean.toFixed(2)} levels`);
  }
});

test('the figures keep to a scene that slides, turns and zooms, over several searches', async () => {
  const moves = { 'slides and turns': { x: 40, y: -14, turn: (8 * Math.PI) / 180 }, 'slides and zooms': { x: -40, y: 8, zoom: 1.16 } };
  const rate = 6, long = 2.5 * rate, part = (move, k) => ({ x: (move.x ?? 0) * k, y: (move.y ?? 0) * k, turn: (move.turn ?? 0) * k, zoom: 1 + ((move.zoom ?? 1) - 1) * k });
  const even = flat(WIDTH, HEIGHT), scene = wall(POSTS);
  const [rest] = await draw([scene], [at(2 + long / rate)], {}, 7, even);
  const before = change(rest, even);
  for (const [name, move] of Object.entries(moves)) {
    const steps = Array.from({ length: long + 1 }, (_, i) => part(move, i / long));
    const pictures = steps.map((step) => wall(POSTS, step));
    const [got, still] = [true, false].map(async (told) => (!told && move.zoom ? null : await draw(pictures, steps.map((step, i) => at(2 + i / rate, i, told ? step : STAY, { keep: i === long })), {}, 7, even))?.at(-1));
    /** How alike the figures are to those of the scene at rest, each place of it looked up where the move has put it. */
    const alike = (picture) => {
      const now = change(picture, even), { x, y, turn, zoom } = steps[long], c = zoom * Math.cos(turn), s = zoom * Math.sin(turn);
      let ab = 0, aa = 0, bb = 0;
      before.forEach((v, i) => {
        const u = (i % WIDTH) + 0.5 - WIDTH / 2, w = Math.floor(i / WIDTH) + 0.5 - HEIGHT / 2;
        const px = Math.floor(WIDTH / 2 + c * u - s * w + x), py = Math.floor(HEIGHT / 2 + s * u + c * w + y);
        if (px < 0 || py < 0 || px >= WIDTH || py >= HEIGHT) return;
        const q = now[py * WIDTH + px];
        ab += v * q; aa += v * v; bb += q * q;
      });
      return ab / Math.sqrt(aa * bb);
    };
    const [kept, lost] = [alike(await got), (await still) ? alike(await still) : 0];   // with no move given, on one of them
    console.log(`a scene that ${name}: ${kept.toFixed(3)} alike, ${lost.toFixed(3)} with no move given`);
    assert.ok(kept > 0.95, `where the scene ${name} the figures are only ${kept.toFixed(3)} like those at rest`);
    assert.ok(lost < kept - 0.05, `where the scene ${name} and no move is given they are as alike, ${lost.toFixed(3)}`);
  }
});

test('a post that appears or goes comes in or leaves over about a second', async () => {
  const pictures = [halved([POSTS[0]]), halved(POSTS)];
  for (const [name, order] of [['appears', [0, 1]], ['goes', [1, 0]]]) {
    const frames = Array.from({ length: 4 * rate + 6 }, (_, i) => at(i / rate, order[i < 6 ? 0 : 1]));
    const parts = (await draw(pictures, frames)).map((got) => changeOn(change(got, UNDER_HALVED), half(POSTS[1]), 0, 1, 1, WIDTH / 2)).slice(6);
    const most = Math.max(...parts), line = parts.map((v) => (name === 'appears' ? v / most : 1 - v / most));
    const begins = line.findIndex((v) => v > 0.05), ends = line.findIndex((v) => v > 0.8), took = (ends - begins) / rate;
    console.log(`${name}: ${line.map((v) => v.toFixed(2)).join(' ')}`);
    assert.ok(begins >= 0 && ends > begins, `the post that ${name} never did`);
    assert.ok(took >= 0.5 && took <= 1.6, `it took ${took.toFixed(2)} seconds`);
    for (let i = begins; i <= ends; i++) assert.ok(line[i] - (line[i - 1] ?? 0) < 0.3, `a jump of ${(line[i] - (line[i - 1] ?? 0)).toFixed(2)} in one frame`);
  }
});

test('when posts go, the columns on those that stay do not change', async () => {
  const seed = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => manyOf(n) >= 5), pictures = [wall(FIVE), wall([FIVE[0], FIVE[2], FIVE[4]])];
  for (const amount of [1, 0.55]) {
    const frames = Array.from({ length: 3 * rate }, (_, i) => at(4 + i / rate, i < 4 ? 0 : 1, undefined, { keep: i === 0 || i === 3 * rate - 1 }));
    const { seen: said, pictures: got } = await run(pictures, frames, { amount }, seed);
    const from = said[0].drawn.length;
    assert.ok(from >= 3, `only ${from} posts carry figures at ${amount}`);
    for (const post of [FIVE[0], FIVE[2], FIVE[4]]) {
      const mine = (s) => s.drawn.find((d) => Math.abs(d.foot.x - post.foot[0]) < 8) ?? { solid: 0, climbed: 0 };
      for (let i = 1; i < said.length; i++) for (const k of ['solid', 'climbed']) {
        const off = mine(said[i])[k] - mine(said[i - 1])[k];
        assert.ok(Math.abs(off) < 0.02, `at ${amount} the ${k} of a post that stays changes by ${off.toFixed(3)} in frame ${i}`);
      }
      const [first, end] = [got[0], got.at(-1)].map((p) => changeOn(change(p, UNDER), post));
      assert.ok(amount < 1 || (first > 5 && end > 0.6 * first), `a post that stays went from ${first.toFixed(1)} to ${end.toFixed(1)} levels`);
    }
    const gone = said.at(-1).drawn.filter((d) => [FIVE[1], FIVE[3]].some((post) => Math.abs(d.foot.x - post.foot[0]) < 8));
    assert.equal(gone.length, 0, 'a post that went still carries figures');
  }
});

test('a post hidden for a moment, or halved, does not make its column blink or snap', async () => {
  const half = { ...POSTS[0], long: 130 }, pictures = [wall(POSTS), wall([POSTS[1]]), wall([half, POSTS[1]])];
  const mine = (s) => s.drawn.find((d) => Math.abs(d.foot.x - POSTS[0].foot[0]) < 12);
  // Gone for the 8 frames that hold one search and no more.
  const blink = Array.from({ length: 40 }, (_, i) => at(4 + i / 24, i >= 10 && i < 18 ? 1 : 0, undefined, { keep: false }));
  for (const s of (await run(pictures, blink)).seen) assert.ok(mine(s)?.present === 1, 'a post hidden for a third of a second lost its column');
  const { seen: said } = await run(pictures, Array.from({ length: 60 }, (_, i) => at(4 + i / 24, i < 10 ? 0 : 2, undefined, { keep: false })));
  const tall = said.map((s) => mine(s).len / HEIGHT), steps = tall.slice(1).map((v, i) => Math.abs(v - tall[i]));
  console.log(`a post cut from ${tall[0].toFixed(2)} to ${tall.at(-1).toFixed(2)} of the height: its column moves by at most ${Math.max(...steps).toFixed(4)} in a frame`);
  assert.ok(tall.at(-1) < 0.55 * tall[0], 'the column did not follow its post');
  assert.ok(Math.max(...steps) < 0.02, 'the column snapped');
});

test('a loose figure stays with its thing and never jumps', async () => {
  const gone = [halved(FIVE), halved([FIVE[0], FIVE[2], FIVE[4]])], pan = Array.from({ length: 6 * rate }, (_, i) => ({ x: -2 * i, y: 0 })), slid = ({ x }) => ({ x: x / 2, y: 0 });
  const cases = {
    'two posts taken away': [gone, Array.from({ length: 8 * rate }, (_, i) => at(4 + i / rate, i < 30 ? 0 : 1, undefined, { keep: false }))],
    'a pan': [pan.map((move) => halved(FIVE, move)), pan.map((move, i) => at(4 + i / rate, i, slid(move), { keep: false }))],
  };
  for (const [name, [pictures, frames]] of Object.entries(cases)) for (const seed of name === 'a pan' ? [1] : [1, 4]) {
    const { seen: said } = await run(pictures, frames, { spill: 1 }, seed);
    let most = 0, count = 0;
    for (let i = 1; i < said.length; i++) {
      const slid = (frames[i].info.moved?.x ?? 0) - (frames[i - 1].info.moved?.x ?? 0);
      const [was, now] = [said[i - 1], said[i]].map((s) => new Map(s.loose.map((l) => [`${l.k} ${l.cycle}`, l])));
      for (const key of new Set([...was.keys(), ...now.keys()])) {
        const [a, b] = [was.get(key), now.get(key)];
        const fade = Math.abs((a?.shown ?? 0) - (b?.shown ?? 0));
        assert.ok(fade < 0.35, `${name}, seed ${seed}: a loose figure changes by ${fade.toFixed(2)} in frame ${i}`);
        if (!a || !b || Math.min(a.shown, b.shown) < 0.01) continue;
        count += 1;
        most = Math.max(most, Math.hypot(b.x - a.x - slid, b.y - a.y) / (HEIGHT / 2));
        assert.equal(b.slot, a.slot, `${name}, seed ${seed}: a loose figure went to another thing`);
      }
    }
    console.log(`${name}, seed ${seed}: ${count} steps of loose figures, the longest ${most.toFixed(4)} of the height`);
    assert.ok(count > 50, 'hardly any figure came loose');
    assert.ok(most < 0.02, `${name}, seed ${seed}: a loose figure jumped ${most.toFixed(3)} of the height`);
  }
});

test('a plain picture gets something faint, and two seeds put the light in different places', async () => {
  const lights = (got) => Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => Math.abs(lightAt(got, i) - lightAt(UNDER, i)));
  for (const [name, picture] of [['grey', flat(WIDTH, HEIGHT)], ['posts', wall(POSTS)]]) {
    const [a, b] = [(await draw([picture], [at(3)], {}, 1))[0], (await draw([picture], [at(3)], {}, 2))[0]];
    const [p, q] = [lights(a), lights(b)], both = sum(p.map((v, i) => Math.min(v, q[i]))), either = sum(p.map((v, i) => Math.max(v, q[i])));
    console.log(`${name}: the light of two seeds overlaps by ${(both / either).toFixed(2)}; mean change ${(sum(change(a, UNDER)) / p.length).toFixed(2)}`);
    assert.ok(both / either < 0.75, `on ${name} two seeds change the light alike: ${(both / either).toFixed(2)}`);
    if (name === 'grey') for (const got of [a, b]) {
      const mean = sum(change(got, UNDER)) / p.length;
      assert.ok(mean > 0.05 && mean < 3, `the plain picture changed by ${mean.toFixed(3)} levels`);
    }
  }
});

test('free columns go with the scene, and are given up when they leave it or a post comes', async () => {
  for (const speed of [1, 9]) {   // pixels a frame
    const moves = Array.from({ length: 4 * rate }, (_, i) => ({ x: -speed * i, y: 0 }));
    const { seen: said } = await run(moves.map((move) => halved([], move)), moves.map(({ x }, i) => at(4 + i / rate, i, { x: x / 2, y: 0 }, { keep: false })), {}, 3);
    assert.ok(said[0].drawn.length >= 2, 'no free column stands');
    for (let i = 1; i < said.length; i++) for (const was of said[i - 1].drawn) {
      const now = said[i].drawn.find((d) => d.slot === was.slot);
      if (!now) { assert.ok(was.present < 0.15, `at ${speed} a column vanished in frame ${i}`); continue; }
      const off = 2 * (now.foot.x - was.foot.x) + speed;
      assert.ok(Math.abs(off) < 0.5, `at ${speed} pixels a frame a free column slips by ${off.toFixed(2)} in frame ${i}`);
      const seenYet = 2 * was.foot.x - speed > 10 && 2 * was.top.x - speed > 10;
      if (seenYet && was.present === 1) assert.equal(now.present, 1, `at ${speed} a column in the frame sinks in frame ${i}`);
    }
  }
  const frames = Array.from({ length: 4 * rate }, (_, i) => at(4 + i / rate, i < 4 ? 0 : 1, undefined, { keep: false }));
  const { seen: said } = await run([halved([]), halved(POSTS)], frames, {}, 3);
  assert.ok(said.at(-1).drawn.length === 2 && said.at(-1).drawn.every((d) => d.solid > 0.9), 'the posts did not take over from the free columns');
});

test('amount sets how many things carry figures and how high they have climbed', async () => {
  const seed = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((n) => manyOf(n) >= 5), of = {};
  for (const amount of [0.3, 0.6, 1]) {
    const changed = change((await draw([wall(FIVE)], [at(4)], { amount }, seed))[0], UNDER);
    of[amount] = FIVE.map((post) => {   // how high on each post the figures are, by tenths of it
      let high = 0;
      for (let k = 0; k < 20; k++) if (changeOn(changed, post, k / 20, (k + 1) / 20) > 1) high = (k + 1) / 20;
      return high;
    }).sort((p, q) => q - p);
  }
  console.log(JSON.stringify(of));
  const count = (list) => list.filter((v) => v > 0.05).length;
  assert.ok(count(of[0.3]) >= 1 && count(of[0.3]) <= 2, `${count(of[0.3])} posts at 0.3`);
  assert.ok(count(of[0.6]) > count(of[0.3]) && count(of[1]) === 5 && sum(of[1]) > sum(of[0.6]) + 0.5, 'more things do not come with amount');
  assert.ok(of[0.3][0] >= 0.35 && of[0.3][0] <= 0.65, `the figures are ${of[0.3][0]} of the way up at 0.3`);
  assert.ok(of[0.6][0] >= 0.75 && of[0.6][0] < 0.99, `the figures are ${of[0.6][0]} of the way up at 0.6`);
  assert.ok(of[1].every((v) => v >= 0.95), 'the figures are not at the top at 1');
});

test('size sets the width of a column', async () => {
  const widths = [];
  for (const size of [0.5, 1, 2]) {
    const changed = change((await draw([wall([POSTS[0]])], [at(4)], { size }))[0], UNDER), post = POSTS[0];
    let widest = 0;
    changed.forEach((v, i) => { const [s, d] = on(post, i % WIDTH, Math.floor(i / WIDTH)); if (v > 3 && s > 0 && s < post.long && Math.abs(d) < 80) widest = Math.max(widest, Math.abs(d)); });
    widths.push(widest);
  }
  console.log(`half widths at size 0.5, 1 and 2: ${widths.map((v) => v.toFixed(1))} for a post of ${POSTS[0].half}`);
  [0.5, 1, 2].forEach((size, i) => assert.ok(Math.abs(widths[i] / (size * POSTS[0].half) - 1) < 0.2, `at size ${size} the half width is ${widths[i]}`));
});

test('spill draws loose figures, no farther than 0.15 of the height from their thing', async () => {
  const pictures = [wall(FIVE.slice(1, 4))];
  let drawn = 0, farthest = 0;
  for (const seconds of [2, 4, 6, 8, 10]) {
    const [none, some] = [change((await draw(pictures, [at(seconds)], { spill: 0 }))[0], UNDER), change((await draw(pictures, [at(seconds)], { spill: 1 }))[0], UNDER)];
    none.forEach((v, i) => {
      const beside = Math.min(...FIVE.slice(1, 4).map((post) => Math.abs(on(post, i % WIDTH, 0)[1]) - post.half));
      if (beside <= 3) return;
      assert.ok(v < 0.5, 'with spill 0 something is drawn beside the posts');
      if (some[i] > 3) { drawn += 1; farthest = Math.max(farthest, beside / HEIGHT); }
    });
  }
  console.log(`${drawn} pixels of loose figures, the farthest ${farthest.toFixed(3)} of the height from a post`);
  assert.ok(drawn > 500, `only ${drawn} pixels of loose figures`);
  assert.ok(farthest <= 0.155, `a loose figure is ${farthest.toFixed(3)} of the height from its post`);
});

test('a band of light goes along a post in 5 to 8 seconds, and the hues turn', async () => {
  const post = half(POSTS[0]), width = WIDTH / 2, times = Array.from({ length: 77 }, (_, i) => i / 4);
  const got = await draw([halved([POSTS[0]])], times.map((t) => at(t)));   // each a frame after the last, 19 seconds in all
  const part = (picture, from, to) => {
    const rgb = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < (width * HEIGHT) / 2; i++) { const [s, d] = on(post, i % width, Math.floor(i / width)); if (s > from * post.long && s < to * post.long && Math.abs(d) < post.half) { n += 1; for (let c = 0; c < 3; c++) rgb[c] += picture.rgb[3 * i + c]; } }
    return rgb.map((v) => v / n);
  };
  const lines = [0.2, 0.5, 0.8].map((mid) => got.map((p) => Math.max(...part(p, mid - 0.12, mid + 0.12))));
  /** How alike two lines are when one is `by` quarter seconds later. */
  const alike = (a, b, by) => {
    const pairs = a.map((v, i) => [v, b[i + by]]).filter(([, w]) => w !== undefined), mean = (k) => sum(pairs.map((p) => p[k])) / pairs.length, [m, n] = [mean(0), mean(1)];
    const dot = (f) => sum(pairs.map(f));
    return dot(([v, w]) => (v - m) * (w - n)) / Math.sqrt(dot(([v]) => (v - m) ** 2) * dot(([, w]) => (w - n) ** 2));
  };
  const best = (a, b, from, to) => { let by = from; for (let k = from; k <= to; k++) if (alike(a, b, k) > alike(a, b, by)) by = k; return by; };
  // The shortest time after which the light comes round nearly as well as after the best: twice a period fits as well as one.
  const round = Array.from({ length: 37 }, (_, k) => (k < 7 ? -1 : alike(lines[1], lines[1], k))), most = Math.max(...round);
  const passes = round.findIndex((v, k) => v > 0.6 * most && v >= (round[k + 1] ?? -1) && v >= round[k - 1]) / 4;
  const goes = best(lines[0], lines[1], -14, 14) / 4, on_ = best(lines[1], lines[2], -14, 14) / 4;
  const swing = lines.map((line) => Math.max(...line) / Math.min(...line));
  console.log(`a band every ${passes} seconds; from 0.2 to 0.5 of the way up in ${goes}, on to 0.8 in ${on_}; the light swings by ${swing.map((v) => v.toFixed(2))}`);
  assert.ok(passes >= 4.5 && passes <= 8.5, `a band passes every ${passes} seconds`);
  assert.ok(Math.sign(goes) === Math.sign(on_) && Math.min(Math.abs(goes), Math.abs(on_)) >= 0.5, 'the band does not go along the post');
  // From 0.2 to 0.8 of the way up is 0.4 of the way it goes in 5 to 8 seconds.
  assert.ok(Math.abs(goes + on_) >= 1.5 && Math.abs(goes + on_) <= 3.75, `it goes from 0.2 to 0.8 of the way up in ${goes + on_} seconds`);
  assert.ok(Math.min(...swing) > 1.2, 'the figures are as bright outside the band as in it');
  const hues = got.map((p) => part(p, 0.42, 0.5)).map(([r, g, b]) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b));
  const thirds = new Set(hues.map((h) => Math.floor(((h + Math.PI) / (2 * Math.PI)) * 3)));
  assert.ok(thirds.size === 3, 'the hues do not go round');
});

test('a figure is dark where its thing is dark in the frame as it came in', async () => {
  const [plain, lit] = [{ ...POSTS[0] }, { ...POSTS[0], lit: 1.7 }].map((post) => wall([post]));
  const [a, b] = [(await draw([plain], [at(4)]))[0], (await draw([lit], [at(4)]))[0]];
  const light = (p, from, to) => { let total = 0, n = 0; for (let i = 0; i < WIDTH * HEIGHT; i++) { const [s, d] = on(POSTS[0], i % WIDTH, Math.floor(i / WIDTH)); if (s > from * 290 && s < to * 290 && Math.abs(d) < 9) { total += lightAt(p, i); n += 1; } } return total / n; };
  // The post is dark between two lit parts: the figures on the dark part lose light against those on the lit one.
  const across = (p) => { let edge = 0, middle = 0, n = 0, m = 0; for (let i = 0; i < WIDTH * HEIGHT; i++) { const [s, d] = on(POSTS[0], i % WIDTH, Math.floor(i / WIDTH)); if (s < 30 || s > 260) continue; if (Math.abs(d) < 3) { middle += lightAt(p, i); m += 1; } else if (Math.abs(d) > 7 && Math.abs(d) < 10) { edge += lightAt(p, i); n += 1; } } return (edge / n) / (middle / m); };
  const near = (p) => light(p, 0.42, 0.5) / light(p, 0.5, 0.58);   // either side of where the light on the post changes
  console.log(`just below the change of light against just above: ${near(a).toFixed(2)} on an even post, ${near(b).toFixed(2)} on the lit one; edge to middle ${across(a).toFixed(2)}`);
  assert.ok(near(b) > 1.15 * near(a), 'the figures do not take the light of their thing');
  assert.ok(across(a) < 0.85, 'the figures are as light at the edges of the post as in its middle');
});

/** The page's own clip of a scene, its move told as the clip makes it (the page's follow takes most of the time), with or without a hand's shake and grain, by some versions of the
 *  effect's place in the draft at once: for each version, the columns let go while their thing's middle is in the frame. At 320 by 180, near
 *  the search's own size. */
const letGo = (scene, versions, shaken) => session.page.evaluate(async ({ scene, versions, shaken }) => {
  const [{ createGpu }, { carry }, clip, { default: module, seen }, { versionSeed }] = await Promise.all(
    ['./lib/gpu.js', './lib/follow.js', './lib/test-clip.js', './effects/climbing-figures.js', './lib/seed.js'].map((path) => import(path)));
  const [width, height] = [clip.WIDTH / 2, clip.HEIGHT / 2], photo = await clip.readPhoto(scene), rate = 12;
  const gpu = (window.figuresGpu ??= createGpu(document.createElement('canvas')));
  const [source, output] = [0, 1].map(() => gpu.acquire(width, height, 'rgba8'));
  const of = versions.map((v) => module.create(gpu, { width, height, seed: versionSeed(v, 5, 'climbing-figures') }));
  const [still, moving] = [0, 1].map(() => new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true }));
  const pass = gpu.pass;
  gpu.pass = (one) => { if (one.uniforms?.uKinds === undefined) pass(one); };   // where the columns stand, and no drawing of them
  const were = versions.map(() => new Map()), gone = versions.map(() => 0), columns = versions.map(() => 0);
  let n = 5, strayed = 0;
  for (let i = 0; i < 15 * rate; i++) {
    const t = i / rate, slide = clip.secondsOf((2 * i) % clip.FRAMES);
    let data = clip.frameAt(photo, width, height, 'test-video', slide);
    const hand = { x: 3 * Math.sin(2.1 * t) + 1.5 * Math.sin(7.3 * t), y: 2.5 * Math.sin(1.7 * t) + Math.sin(9.1 * t) };
    if (shaken) {
      still.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0);
      moving.setTransform(1.06, 0, 0, 1.06, -0.03 * width + hand.x, -0.03 * height + hand.y);
      moving.drawImage(still.canvas, 0, 0);
      data = moving.getImageData(0, 0, width, height).data;
      for (let k = 0; k < data.length; k += 4) {
        n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
        const grain = 6 * ((n >>> 16) / 32768 - 1);
        for (let c = 0; c < 3; c++) data[k + c] += grain;
      }
    }
    gpu.upload(source, width, height, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    // `frameAt` of lib/test-clip.js: at `u` the view is 1 + 0.05 u nearer and has gone 0.1 u of its first height up the photograph.
    const u = slide <= 5 ? slide / 5 : (10 - slide) / 5, zoom = 1 + 0.05 * u, down = 0.1 * u * zoom * height;
    const moved = { x: shaken ? hand.x : 0, y: shaken ? 1.06 * down + hand.y : down, turn: 0, zoom }, info = { index: i, seconds: t };
    info.moved = { ...moved, speed: 0, cuts: 0 };
    versions.forEach((_, v) => {
      of[v].apply({ input: source, source, output, values: { amount: 1, size: 1, spill: 0, speed: 1 }, info, width, height });
      const now = new Map(seen.drawn.map((d) => [d.slot, { here: d.here, x: (d.foot.x + d.top.x) / 2, y: (d.foot.y + d.top.y) / 2, foot: d.foot, top: d.top }]));
      columns[v] = Math.max(columns[v], now.size);
      for (const [slot, d] of now) {
        const was = were[v].get(slot);
        // Where its line was when it was first seen, carried by the camera: how far beside that it is now, at its middle.
        d.first = was?.first ?? { foot: d.foot, top: d.top, moved: { ...moved } };
        const [a, b] = ['foot', 'top'].map((k) => carry(d.first.moved, moved, d.first[k], width, height)), long = Math.hypot(b.x - a.x, b.y - a.y);
        strayed = Math.max(strayed, Math.abs((d.x - a.x) * (b.y - a.y) - (d.y - a.y) * (b.x - a.x)) / long / height);
        if (!was) continue;
        if (was.here && !d.here && d.x > 0 && d.x < width && d.y > 0 && d.y < height) gone[v] += 1;
      }
      were[v] = now;
    });
  }
  gpu.pass = pass;
  of.forEach((instance) => instance.dispose());
  for (const t of [source, output]) gpu.release(t);
  return { gone, columns, strayed };
}, { scene, versions, shaken });

// Versions 0 to 6 are counted by docs/reports/FX-94/hold.mjs. These are the ones that lost most before a thing's own edges were asked.
for (const [scene, versions] of [['room', [0, 3]], ['hillside', [0]]]) for (const shaken of [false, true]) {
  test(`${scene}: a column whose thing stays in the ${shaken ? 'shaken, grainy ' : ''}clip is kept for 15 seconds`, async () => {
    const { gone, columns, strayed } = await letGo(scene, versions, shaken);
    console.log(`${scene}${shaken ? ', shaken' : ''}: let go ${gone} of ${columns} columns; the farthest one strays beside its line is ${strayed.toFixed(4)} of the height`);
    assert.ok(Math.min(...columns) >= 3, `a version has ${Math.min(...columns)} columns`);
    assert.ok(Math.max(...gone) <= (shaken ? 1 : 0), `columns let go by version: ${gone}`);
    assert.ok(strayed < 0.015, `a column strayed ${strayed.toFixed(4)} of the height from its line`);
  });
}

test('after a cut the columns are those of the new picture, from its first frame', async () => {
  const pictures = [wall([FIVE[0], FIVE[2]]), wall([FIVE[1], FIVE[4]])];
  for (const [from, to] of [[0, 1], [1, 0]]) for (const off of [false, true]) {
    const cutTo = (i) => at(4 + i / rate, i < 6 ? from : to, { cuts: i < 6 ? 0 : 1 }, { off: off && i >= 5 && i < 8, keep: i === (off ? 8 : 6) });
    const got = await draw(pictures, Array.from({ length: 10 }, (_, i) => cutTo(i)), { spill: 1 }), first = off ? 8 : 6;
    const [own] = await draw(pictures, [at(4 + first / rate, to)], { spill: 1 });
    samePixels(got[off ? 5 : 6], own, `the frame ${off ? 'the effect is on again' : 'of the cut'} from picture ${from} to ${to} is not the new picture's own`);
  }
});

/** The middle of the change across a post between two shares of its length, from its straight middle line, in heights. */
function middleOf(changed, post, from, to) {
  let total = 0, middle = 0;
  changed.forEach((v, i) => { const [s, d] = on(post, i % WIDTH, Math.floor(i / WIDTH)); if (v > 2 && s > from * post.long && s < to * post.long && Math.abs(d) < 60) { total += 1; middle += d; } });
  return middle / total / HEIGHT;
}

test('the figures bend with a bowed post, at rest and zoomed', async () => {
  const post = { foot: [320, 320], way: [0, -1], long: 280, half: 11 }, bow = 24, even = flat(WIDTH, HEIGHT);
  const bent = (move) => seenBy((x, y) => { const [s, d] = on(post, x, y), t = s / post.long; return t > 0 && t < 1 && Math.abs(d - 4 * t * (1 - t) * bow) < post.half ? [60, 50, 40] : [168, 164, 156]; }, move);
  const long = 1.5 * rate, zoomed = Array.from({ length: long + 1 }, (_, i) => ({ zoom: 1 + (0.4 * i) / long, y: -(20 * i) / long }));
  const [rest] = await draw([bent(STAY)], [at(4)], {}, 7, even);
  const large = (await draw(zoomed.map(bent), zoomed.map((move, i) => at(4 + (2 * i) / rate, i, move, { keep: i === long })), {}, 7, even)).at(-1);
  // The post at the end of the zoom, about the frame's middle.
  const grown = { ...post, foot: [320, HEIGHT / 2 + 1.4 * (320 - HEIGHT / 2) - 20], long: 1.4 * post.long };
  for (const [name, got, as, zoom] of [['at rest', rest, post, 1], ['zoomed', large, grown, 1.4]]) {
    const changed = change(got, even), middle = middleOf(changed, as, 0.45, 0.55), low = middleOf(changed, as, name === 'zoomed' ? 0.24 : 0.12, 0.28);
    const [a, b] = [0.5, name === 'zoomed' ? 0.26 : 0.2].map((t) => (4 * t * (1 - t) * bow * zoom) / HEIGHT);
    console.log(`a bowed post ${name}: ${middle.toFixed(4)} and ${low.toFixed(4)} beside its line, where it is at ${a.toFixed(4)} and ${b.toFixed(4)}`);
    assert.ok(Math.abs(middle - a) < 0.01 && Math.abs(low - b) < 0.01, `${name} the figures do not follow the bow`);
  }
});

test('an edge alone carries its band on its darker side', async () => {
  for (const [name, left, right, side] of [['dark on the left', 50, 170, -1], ['dark on the right', 170, 50, 1]]) {
    const changed = change((await draw([seenBy((x) => (x < 319.5 ? [left, left, left] : [right, right, right]))], [at(4)]))[0], UNDER);
    const middle = middleOf(changed, { foot: [320, 350], way: [0, -1], long: 340, half: 11 }, 0.05, 0.95);
    console.log(`${name}: the band's middle is ${middle.toFixed(4)} of the height from the edge`);
    assert.ok(Math.abs(middle - side * 0.015) < 0.005, `${name}: the band's middle is ${middle.toFixed(4)} from the edge`);
  }
});

test('where edges only stand in for upright things, a weak one carries fainter figures', async () => {
  const { seen: [said] } = await run([seenBy((x, y) => (y < 110 ? [50, 50, 50] : y < 250 ? [150, 150, 150] : [182, 182, 182]))], [at(4)], {}, 3);
  const of = (y) => said.drawn.find((d) => Math.abs((d.foot.y + d.top.y) / 2 - y) < 15)?.solid ?? 0;
  console.log(`a strong level edge is ${of(110).toFixed(2)} solid and a weak one ${of(250).toFixed(2)}`);
  assert.ok(of(110) > 0.8, 'the strong edge carries hardly any figures');
  assert.ok(of(250) > 0 && of(250) < 0.4, `the weak edge is ${of(250).toFixed(2)} solid`);
});

test('a post with a gap in it carries one column', async () => {
  const [low, high] = [{ ...FIVE[2], long: 120 }, { ...FIVE[2], foot: [300, 330 - 156], long: 130 }];
  const { seen: [said] } = await run([wall([low, high])], [at(4)]);
  assert.equal(said.drawn.length, 1, `${said.drawn.length} columns stand on it`);
  assert.ok(said.drawn[0].len > 0.95 * 286, `the column is ${said.drawn[0].len.toFixed(0)} pixels of the post's 286`);
});

test('the figures are as light on a dark half of a post as on a lit one', async () => {
  const half = (p, from, to) => { let total = 0, n = 0; for (let i = 0; i < WIDTH * HEIGHT; i++) { const [s, d] = on(POSTS[0], i % WIDTH, Math.floor(i / WIDTH)); if (s > from * 290 && s < to * 290 && Math.abs(d) < 9) { total += lightAt(p, i); n += 1; } } return total / n; };
  const [even, dark] = await Promise.all([1, 0.45].map(async (by) => (await draw([wall([{ ...POSTS[0], lit: by }])], [at(4)]))[0]));
  const [low, high] = [half(dark, 0.05, 0.3) / half(even, 0.05, 0.3), half(dark, 0.7, 0.95) / half(even, 0.7, 0.95)];
  console.log(`a post dark in its lower half: its figures are ${low.toFixed(2)} times as light there as on an even post, and ${high.toFixed(2)} on the other half`);
  assert.ok(low > 0.75 && low < 1.3 && high > 0.75 && high < 1.3, 'the figures of one half are lit by the light of the other');
});

test('a post replaced by another keeps its column where it was until it has faded', async () => {
  const [first, second] = [FIVE[2], { ...FIVE[2], foot: [300 + 0.24 * HEIGHT, 330] }], frames = Array.from({ length: 4 * rate }, (_, i) => at(4 + i / rate, i < 4 ? 0 : 1, undefined, { keep: false }));
  const { seen: said } = await run([wall([first]), wall([second])], frames);
  said.forEach((s, i) => s.drawn.forEach((d) => {
    const off = Math.min(...[first, second].map((post) => Math.abs(d.foot.x - post.foot[0]))) / HEIGHT;
    assert.ok(off < 0.015, `in frame ${i} a column stands ${off.toFixed(3)} of the height from either post`);
  }));
  const old = said.map((s) => s.drawn.find((d) => Math.abs(d.foot.x - 300) < 10)?.present ?? 0);
  assert.ok(old.some((v) => v > 0.2 && v < 0.8) && old.at(-1) === 0, 'the first post\'s column did not fade');
  assert.ok(said.at(-1).drawn.length === 1 && said.at(-1).drawn[0].present === 1, 'the second post carries no column');
});

test('no column comes nearer than 0.07 of the height to one that stands', async () => {
  // The second post is the stronger, so that a search finds it before the first, whose column stands.
  const pale = (x, y) => { const [s, d] = on(FIVE[2], x, y); return s > 0 && s < 200 && Math.abs(d) < 6 ? [120, 116, 110] : null; };
  const dark = (x, y) => { const [s, d] = on({ ...FIVE[2], foot: [322, 330] }, x, y); return s > 0 && s < 290 && Math.abs(d) < 6 ? [30, 26, 22] : null; };
  const pictures = [seenBy((x, y) => pale(x, y) ?? [168, 164, 156]), seenBy((x, y) => pale(x, y) ?? dark(x, y) ?? [168, 164, 156])];
  const { seen: said } = await run(pictures, Array.from({ length: 5 * rate }, (_, i) => at(4 + i / rate, i < 4 ? 0 : 1, undefined, { keep: false })));
  assert.ok(Math.abs(said[0].drawn[0].foot.x - 300) < 5, 'the first post carries no column');
  said.forEach(({ drawn }, i) => { for (const a of drawn) for (const b of drawn) assert.ok(a === b || Math.abs(a.foot.x - b.foot.x) >= 0.07 * HEIGHT, `in frame ${i} two columns are ${(Math.abs(a.foot.x - b.foot.x) / HEIGHT).toFixed(3)} of the height apart`); });
  assert.ok(said.at(-1).drawn.length >= 1, 'no column is left');
});

test('the figures stay where they are on a post that lengthens while the picture zooms', async () => {
  const short = { ...FIVE[2], foot: [300, 240], long: 200 }, full = { ...FIVE[2], foot: [300, 300], long: 260 }, long = 3 * rate / 2, even = flat(WIDTH, HEIGHT);
  const ends = [];
  for (const most of [1, 1.3]) {
    const moves = Array.from({ length: long + 1 }, (_, i) => ({ zoom: 1 + ((most - 1) * i) / long }));
    ends.push((await draw(moves.map((move, i) => wall([i < 3 ? short : full], move)), moves.map((move, i) => at(4 + (2 * i) / rate, i, move, { keep: i === long })), {}, 7, even)).at(-1));
  }
  const [plain, zoomed] = ends.map((p) => change(p, even));
  /** How alike the drawings of the two are when those of the zoomed picture are read `slip` pixels of the scene farther down. */
  const alike = (slip) => {
    const pairs = [];
    for (let y = 70; y < 275; y++) for (let x = 291; x < 309; x++) {
      const px = Math.floor(WIDTH / 2 + 1.3 * (x + 0.5 - WIDTH / 2)), py = Math.floor(HEIGHT / 2 + 1.3 * (y + slip + 0.5 - HEIGHT / 2));
      if (py >= 0 && py < HEIGHT) pairs.push([plain[y * WIDTH + x], zoomed[py * WIDTH + px]]);
    }
    const [m, n] = [0, 1].map((k) => sum(pairs.map((p) => p[k])) / pairs.length), dot = (f) => sum(pairs.map(f));
    return dot(([v, q]) => (v - m) * (q - n)) / Math.sqrt(dot(([v]) => (v - m) ** 2) * dot(([, q]) => (q - n) ** 2));
  };
  const slips = Array.from({ length: 81 }, (_, i) => (i - 40) / 2), best = slips.reduce((a, b) => (alike(b) > alike(a) ? b : a));
  console.log(`a post that lengthens: with a zoom its figures lie ${best} pixels of the scene from where they do without, ${alike(best).toFixed(2)} alike there`);
  assert.ok(Math.abs(best) <= 2 && alike(best) > 0.4, `with the zoom the figures slip by ${best} pixels`);
});

test('the shapes are cut into their thing: their edges are lit from one side', async () => {
  // Every drawing is the same left and right, so on an even post only the relief can tell one side from the other.
  const post = wall([POSTS[0]], STAY, WIDTH, HEIGHT, 0), [got] = await draw([post], [at(4)]);
  let apart = 0, total = 0;
  for (let y = 60; y < 310; y++) for (let k = 1; k < 9; k++) {
    const [left, right] = [lightAt(got, y * WIDTH + 170 - k), lightAt(got, y * WIDTH + 169 + k)];
    apart += Math.abs(left - right);
    total += (left + right) / 2;
  }
  console.log(`the two sides of the figures differ by ${(100 * apart / total).toFixed(1)} percent of their light`);
  assert.ok(apart / total > 0.08, 'the figures are as light on one side as on the other');
});

test('no frame runs more than two slices of the search, at any rate of frames', async () => {
  for (const rate of [4, 8, 24]) {
    const frames = Array.from({ length: 5 * rate }, (_, i) => at(4 + i / rate, i < 2 ? 0 : 1, undefined, { keep: false }));
    const { seen: said } = await run([wall([POSTS[0]]), wall(POSTS)], frames);
    const most = Math.max(...said.slice(1).map((s, i) => s.slices - said[i].slices)), came = said.findIndex((s) => s.drawn.length === 2) - 2;
    console.log(`at ${rate} frames a second: ${most} slices at most in a frame; a post that appears is found ${(came / rate).toFixed(2)} seconds later`);
    assert.ok(most <= 2, `${most} slices in one frame at ${rate} frames a second`);
    assert.ok(came >= 0, `at ${rate} frames a second the post was never found`);
  }
});

test('frames of odd, upright and one-pixel sizes are drawn', async () => {
  for (const [width, height] of [[1, 1], [1, 40], [40, 1], [3, 2], [37, 53], [101, 333], [900, 100]]) {
    for (const picture of [flat(width, height), wall(POSTS, { x: -160, y: 0 }, width, height)]) {
      const got = await draw([picture], [0, 1, 2, 3, 4, 5].map((k) => at(1 + k * 0.4)), { spill: 1 });
      assert.equal(got.at(-1).rgb.length, width * height * 3, `${width} by ${height}`);
    }
  }
});

test('the search keeps a bounded number of edges and is cut into many slices', () => {
  // Grass in a very wide frame: hundreds of short upright edges.
  const w = 384, h = 96, lum = new Float32Array(w * h).fill(0.1);
  let n = 7;
  const next = () => { n = (Math.imul(n ^ (n >>> 15), 2246822519) + 3266489917) >>> 0; return (n & 0xffff) / 65536; };
  for (let k = 0; k < 900; k++) {
    const x = next() * w, y = h * (0.2 + 0.8 * next()), lean = 0.6 * next() - 0.3, light = 0.02 + 0.5 * next();
    for (let j = 0; j < 30; j++) { const px = Math.round(x + lean * j), py = Math.round(y - j); if (px >= 0 && px < w && py >= 0 && py < h) lum[py * w + px] = light; }
  }
  const steps = searched({ w, h, lum });
  let slices = 1;
  while (!steps.next().done) slices += 1;
  console.log(`grass: ${seen.edges} edges in ${slices} slices`);
  assert.ok(seen.edges > 20 && seen.edges <= MOST_EDGES, `${seen.edges} edges were paired`);
  assert.ok(slices >= 6, `the search ran in ${slices} slices`);
  assert.ok(whole(searched({ w, h, lum })).length > 0, 'nothing was found');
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
    const all = drawingsOf(seed), used = chosenOf(seed, all);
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
