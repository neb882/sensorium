// `hanging-lights` under a large sky (DR-21): where one bright sky holds the top of the frame, the ground keeps a few small lights of its
// own (`under`) and lines leave the skyline and sink (`falls`). Page only, so nothing holds it to the Python. These hold it to the order,
// docs/work-orders/DR-21-ketamines-lights-under-a-large-sky.md, whose numbers they keep:
//   1, 2. in the ketamine draft the hillside's ground has at least four patches of light, none more than five blocks wide or high, and
//         so has an upright frame;
//   3. half way down no part of the ground is lighter than it was;
//   4. no line is drawn round the ground's lights;
//   5. how bright the sky is does not change the ground;
//   6. a sky that grows darker to one side stays whole;
//   7. a line is not seen until it is clear of the ridge, and is seen far under it;
//   8. the bedroom and a dim room, whose lit wall reaches the top of the frame, are drawn to the byte as without the two;
//   9. with both at 0 nothing of it acts: whatever is under a sky is black, and so is the darker side of a sky;
//  12. with the eyes closed by the button the ketamine draft's screen is not black at the bottom of the slider, and at 0.7 it is as before.
// Not held here: that the lights look like things and that no line runs beside another for long (seen on the sheets), that every frame
// with both at 0 is the one from before the change (measured once), and the time it takes.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, serve, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { rawDraft } from './scenetools.mjs';

let site, browser, page;
before(async () => {
  site = await serve();
  browser = await launch();
  ({ page } = await openPage(browser, site));
  await ready(page);
  await page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session, picturesReady } = await import('./lib/render.js');
    const P = await import('./lib/profile.js'), { prototypeEntries } = await import('./lib/prototypes.js');
    const { createSettle, createEyes } = await import('./lib/settle.js'), T = await import('./lib/test-clip.js');
    const modules = (await import('./effects/index.js')).default, gpu = createGpu(document.createElement('canvas'));
    const [effects, sounds] = await Promise.all(['effects.json', 'sound-effects.json'].map(async (f) => (await fetch(f)).json()));
    const catalogue = [...effects, ...prototypeEntries(modules, effects)], moduleFor = (n) => modules.find((m) => m.name === n), inPage = (n) => Boolean(moduleFor(n));
    const renderer = createRenderer(gpu, moduleFor), span = { rise: 10, fall: 10, length: 30 };
    const text = (bytes) => { let out = ''; for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(out); };
    /** A scene of the page at `light` of its levels, to fill the frame. */
    const fill = (rgba, w, h, width, height, light = 1) => {
      const [from, to] = [[w, h], [width, height]].map(([a, b]) => Object.assign(document.createElement('canvas'), { width: a, height: b })), g = to.getContext('2d', { willReadFrequently: true }), s = Math.max(width / w, height / h);
      from.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
      g.imageSmoothingQuality = 'high';
      g.drawImage(from, (width - w * s) / 2, (height - h * s) / 2, w * s, h * s);
      const image = g.getImageData(0, 0, width, height);
      if (light !== 1) for (let i = 0; i < image.data.length; i++) if (i % 4 < 3) image.data[i] *= light;
      return image;
    };
    /** The draft at version 1 at one second of the page's own course, drawn from a second before it on, 12 frames a second. */
    window.inCourse = async ({ data, place, light, picture, level, second, width, height, shut }) => {
      const profile = P.parseProfile(P.versioned(data, 1, catalogue, inPage, 'ketamine-draft', sounds), catalogue, inPage, 'ketamine-draft', sounds);
      await picturesReady(profile, moduleFor, null, true);
      const session = new Session(renderer, width, height, profile.effects.map((use) => use.effect), [], profile.closed, 1), settle = profile.settle ? createSettle(profile.settle, 1) : null, eyes = createEyes();
      session.waited = true;
      let last;
      for (let k = 12; k >= 0; k--) {
        const s = second - k / 12, { intensity: now, dark } = P.courseDark(level, s, span, profile.comedown ?? null, profile.comeup ?? null);
        const image = picture ? fill(Uint8Array.from(atob(picture.rgba), (c) => c.charCodeAt(0)), picture.width, picture.height, width, height)
          : fill((await T.testFrame(Math.round(s * 24) % 240, place)).data, 640, 360, width, height, light);
        const values = P.settledValues(profile, now, settle ? now * settle.factor(s) : now, {}, s, level, null), since = s - (shut ?? Infinity);
        const drawn = session.frame(image, values, { index: 12 - k, seconds: s, repeat: false, ...P.courseInfo(span, s) }, {
          blocks: true, show: false, dark, closedValues: P.closedValues(profile, now, s, level, null), light: P.closedLight(profile, now), intensity: now, follow: Boolean(settle),
          eyes: since > 0 ? { p: Math.min(since / 0.25, 1), since: Math.max(since - 0.25, 0), seconds: s, press: 0 } : null });
        settle?.step({ seconds: s, speed: drawn.moved.speed, cut: drawn.moved.cut, opened: eyes.see(drawn.w) });
        last = drawn.data;
      }
      session.dispose();
      return text(new Uint8Array(last.buffer ?? last));
    };
    /** `hanging-lights` alone, still and with no split and no muting. */
    window.alone = async ({ picture, values }) => {
      let { width, height } = picture, rgba;
      if (picture.place) rgba = fill((await T.readPhoto(picture.place)).data, 896, 504, width, height).data;
      else rgba = Uint8Array.from(atob(picture.rgba), (c) => c.charCodeAt(0));
      if (picture.over) { // a grey block laid over it: left, top, width and height in parts of the frame, and its level
        const [l, t, w, h, level] = picture.over, [x0, x1] = [l, l + w].map((x) => Math.round(Math.min(Math.max(x, 0), 1) * width)), [y0, y1] = [t, t + h].map((y) => Math.round(Math.min(y, 1) * height));
        for (let y = y0; y < y1; y++) rgba.fill(level, 4 * (y * width + x0), 4 * (y * width + x1));
        for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
      }
      const module = moduleFor('hanging-lights'), effect = module.create(gpu, { width, height, seed: 1 }), [input, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
      gpu.upload(input, width, height, rgba);
      const defaults = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
      const all = values.map((one) => {
        effect.apply({ input, output, values: { ...defaults, split: 0, float: 0, mute: 0, ...one }, info: { seconds: 11 }, width, height });
        return text(gpu.readback(output));
      });
      effect.dispose();
      gpu.release(input);
      gpu.release(output);
      return all;
    };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const [W, H] = [640, 360];
/** The largest of a long list. */
const largest = (list) => list.reduce((a, b) => Math.max(a, b), -Infinity);
const range = (n, f = (i) => i) => Array.from({ length: n }, (_, i) => f(i));
/** The strongest channel of each pixel. */
const strongest = (text) => { const b = Buffer.from(text, 'base64'); return Uint8Array.from({ length: b.length / 4 }, (_, i) => Math.max(b[4 * i], b[4 * i + 1], b[4 * i + 2])); };
/** The draft with `under` and `falls` held at what is given in the place of lights, and no blink. */
function draft(under, falls) {
  const raw = rawDraft('ketamine');
  for (const [name, value] of [['under', under], ['falls', falls]]) {
    const set = raw.choices.find((c) => c.name === 'place').options.find((o) => o.name === 'lights').set.find((s) => s.effect === 'hanging-lights' && s.param === name);
    assert.deepEqual(set.value, [[0, 1]], `the draft's own ${name}`);
    set.value = [[0, value]];
  }
  return raw;
}
const kept = new Map();
/** One frame of the course, as text, drawn once. */
async function course(under, falls, { place = 'hillside', light = 1, picture = null, level = 0.7, second = 11, width = W, height = H, shut = null, data = null } = {}) {
  const key = JSON.stringify([under, falls, place, light, level, second, width, shut, Boolean(picture), Boolean(data)]);
  if (!kept.has(key)) kept.set(key, await page.evaluate((job) => window.inCourse(job), { data: data ?? draft(under, falls), place, light, picture, level, second, width, height, shut }));
  return kept.get(key);
}
const alone = async (picture, values) => (await page.evaluate((job) => window.alone(job), { picture, values })).map(strongest);
/** A grey picture from its linear light at each place, in parts of the frame. */
function made(light, width = W, height = H) {
  const rgba = Buffer.alloc(4 * width * height, 255);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const l = light((x + 0.5) / width, (y + 0.5) / height), v = Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055));
    rgba.fill(v, 4 * (y * width + x), 4 * (y * width + x) + 3);
  }
  return { width, height, rgba: rgba.toString('base64') };
}
/** The last row of each column over 24 levels, and of that the median over 9 columns. */
function skylineOf(p, width, height) {
  const last = range(width, (x) => { let y = height - 1; while (y > 0 && p[y * width + x] <= 24) y--; return y; });
  return range(width, (x) => range(9, (k) => last[Math.min(Math.max(x + k - 4, 0), width - 1)]).sort((a, b) => a - b)[4]);
}
/** The blocks of the ground, `[left, right, top, bottom]` by row and column: null where one is not wholly 0.06 of the height under the skyline. */
function groundBlocks(skyline, width, height) {
  const side = Math.min(width, height) / 18, [across, down] = [width, height].map((n) => Math.ceil(n / side - 1e-9)), edge = (k, most) => Math.min(Math.round(k * side), most);
  return range(down, (j) => range(across, (i) => {
    const [l, r, t, b] = [edge(i, width), edge(i + 1, width), edge(j, height), edge(j + 1, height)];
    return r > l && b > t && t > Math.max(...skyline.slice(l, r)) + 0.06 * height ? [l, r, t, b] : null;
  }));
}
const inBlock = ([l, r, t, b], width, f) => { let sum = 0; for (let y = t; y < b; y++) for (let x = l; x < r; x++) sum += f(y * width + x); return sum / ((r - l) * (b - t)); };
/** How wide and high, in blocks, each patch of lit ground is. */
function patches(p, blocks, width) {
  const lit = blocks.map((row) => row.map((b) => b !== null && inBlock(b, width, (i) => p[i] > 24) >= 0.02)), found = [];
  for (let j = 0; j < lit.length; j++) for (let i = 0; i < lit[j].length; i++) {
    if (!lit[j][i]) continue;
    const todo = [[j, i]], cells = [];
    lit[j][i] = false;
    while (todo.length) {
      const [y, x] = todo.pop();
      cells.push([y, x]);
      for (const [v, u] of [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]]) if (lit[v]?.[u]) { lit[v][u] = false; todo.push([v, u]); }
    }
    found.push([1, 0].map((k) => Math.max(...cells.map((c) => c[k])) - Math.min(...cells.map((c) => c[k])) + 1));
  }
  return found;
}

test('1 and 2. the ground of the hillside keeps a few small lights that lie apart, upright too', async () => {
  for (const [width, height] of [[W, H], [390, 844]]) {
    const [none, lit] = [strongest(await course(0, 0, { width, height })), strongest(await course(1, 0, { width, height }))], blocks = groundBlocks(skylineOf(none, width, height), width, height), found = patches(lit, blocks, width);
    assert.equal(patches(none, blocks, width).length, 0, 'without `under` the ground is black');
    assert.ok(found.length >= 4 && found.every(([w, h]) => w <= 5 && h <= 5), `${width} by ${height}: patches of ${found.map((f) => f.join(' by '))}`);
  }
});

test('3. as the ground sinks its lights stay and none is lit up', async () => {
  const picture = { place: 'hillside', width: W, height: H }, [was, none, half, late, full] = await alone(picture, [{ dark: 0 }, { dark: 1 }, ...[0.5, 0.78, 1].map((dark) => ({ dark, under: 1, trails: 0 }))]);
  const blocks = groundBlocks(skylineOf(none, W, H), W, H).flat().filter(Boolean), more = (p) => Math.max(...blocks.map((b) => inBlock(b, W, (i) => p[i] - was[i])));
  for (const [dark, p] of [[0.5, half], [0.78, late]]) assert.ok(more(p) <= 0, `at dark ${dark} a part of the ground is lighter by ${more(p)}`);
  assert.ok(blocks.some((b) => inBlock(b, W, (i) => full[i]) > 20), 'and at the end there is a light');
});

test('4. no line is drawn round the lights of the ground', async () => {
  const picture = { place: 'hillside', width: W, height: H }, [none, lines, bare] = await alone(picture, [{ dark: 1 }, { dark: 1, under: 1 }, { dark: 1, under: 1, trails: 0 }]), skyline = skylineOf(none, W, H);
  const most = largest(range(W * H).filter((i) => Math.floor(i / W) > skyline[i % W] + 0.1 * H).map((i) => Math.abs(lines[i] - bare[i])));
  assert.ok(most <= 6, `a line of ${most} levels`);
});

test('5. a brighter sky lends the ground nothing', async () => {
  // Stones of three sizes on a dark slope.
  const stones = range(60, (i) => [(i * 0.381966) % 1, 0.45 + 0.55 * ((i * 0.7548777) % 1), 0.008 + 0.006 * (i % 3)]);
  const under = (sky) => made((x, y) => (y < 0.4 ? sky : stones.some(([a, b, r]) => Math.hypot((x - a) * W / H, y - b) < r) ? 0.2 : 0.02));
  const [[dim], [bright]] = [await alone(under(0.35), [{ dark: 1, under: 1, trails: 0 }]), await alone(under(0.8), [{ dark: 1, under: 1, trails: 0 }])], ground = range(W * H).filter((i) => Math.floor(i / W) > 0.5 * H);
  const most = largest(ground.map((i) => Math.abs(dim[i] - bright[i])));
  assert.ok(ground.filter((i) => dim[i] > 40).length > 100, 'some of the stones are there');
  assert.ok(most <= 6, `the ground differs by ${most} levels`);
});

// A sky that fades to half its light at the left, over dark ground.
const SKY = made((x, y) => (y < 0.5 ? 0.35 + 0.35 * x : 0.01));
test('6. a sky that grows darker to one side stays whole', async () => {
  const [was, now] = await alone(SKY, [{ dark: 0 }, { dark: 1, under: 1 }]);
  const most = largest(range(W * H / 2).map((i) => Math.abs(was[i] - now[i])));
  assert.ok(most <= 6, `the sky differs by ${most} levels, at ${range(W * H / 2).filter((i) => Math.abs(was[i] - now[i]) === most).slice(0, 5)}`);
});

test('7. a line is not seen before it is clear of the ridge', async () => {
  const [none, without, lines] = [strongest(await course(0, 0)), strongest(await course(1, 0)), strongest(await course(1, 1))], skyline = skylineOf(none, W, H);
  let [near, far] = [0, 0];
  for (let i = 0; i < W * H; i++) {
    const down = (Math.floor(i / W) - skyline[i % W]) / H, by = Math.abs(lines[i] - without[i]);
    if (down > 0 && down < 0.05) near = Math.max(near, by);
    if (down > 0.2) far = Math.max(far, by);
  }
  assert.ok(near <= 6, `beside the ridge a line has ${near} levels`);
  assert.ok(far > 20, `far under it the lines have ${far} levels`);
});

test('8. a bedroom and a dim room are drawn as without it', async () => {
  // The dim room: a wall that is lit to the top of the frame, a floor and a window, at 0.4 of their light.
  const dim = made((x, y) => 0.4 * (Math.abs(x - 0.25) < 0.1 && Math.abs(y - 0.3) < 0.15 ? 0.6 : y < 0.65 ? 0.38 : 0.1));
  for (const level of [0.7, 1]) for (const [name, options] of [['the bedroom', { place: 'room' }], ['the dim room', { picture: dim }]]) {
    assert.equal(await course(1, 1, { ...options, level }), await course(0, 0, { ...options, level }), `${name} at ${level}`);
  }
  // The same room by day is under the rule, so that it is the light that keeps it out.
  const day = made((x, y) => (y < 0.65 ? 0.38 : 0.1)), night = made((x, y) => 0.4 * (y < 0.65 ? 0.38 : 0.1)), both = [{ dark: 1 }, { dark: 1, under: 1, falls: 1 }];
  const differs = async (picture) => { const [a, b] = await alone(picture, both); return a.some((v, i) => v !== b[i]); };
  assert.deepEqual([await differs(day), await differs(night)], [true, false]);
  // And each of the other two conditions by itself: a sky over 0.6 of the top edge, and a sky over ground of which an eighth is lit.
  const part = made((x, y) => (y < 0.5 && x < 0.6 ? 0.4 : 0.01)), lit = made((x, y) => (y < 0.4 || (y > 0.7 && y < 0.95 && x > 0.3 && x < 0.6) ? 0.4 : 0.01));
  assert.deepEqual([await differs(part), await differs(lit)], [false, false]);
});

test('9. with both at 0 the ground under a sky is black, and so is the darker side of a sky', async () => {
  const none = strongest(await course(0, 0)), blocks = groundBlocks(skylineOf(none, W, H), W, H).flat().filter(Boolean);
  assert.ok(blocks.length > 150 && blocks.every((b) => inBlock(b, W, (i) => none[i]) < 4));
  const [left] = await alone(SKY, [{ dark: 1 }]);
  assert.ok(left[0.2 * H * W] < 8, `the darker side is at ${left[0.2 * H * W]} levels`);
});

test('12. behind closed eyes the low end of the slider is dim and not black, and the top is as it was', async () => {
  const shut = (level, data = rawDraft('ketamine')) => course(1, 1, { level, second: 18, shut: 11, data });
  for (const level of [0.2, 0.3, 0.4]) {
    const most = largest(strongest(await shut(level)));
    assert.ok(most >= 12 && most <= 25, `at ${level} the brightest value is ${most}`);
  }
  const black = rawDraft('ketamine');
  black.closed.light = 0;
  const [now, was] = [await shut(0.7), await page.evaluate((job) => window.inCourse(job), { data: black, place: 'hillside', light: 1, picture: null, level: 0.7, second: 18, width: W, height: H, shut: 11 })];
  assert.equal(now, was, 'at 0.7 the light under the closed eyes is gone');
});

/** The largest mean change of a block, an eighteenth of the height across, between one frame and the next. */
const jump = (frames, side = H / 18) => Math.max(...frames.slice(1).map((now, n) => Math.max(...range(18 * 32, (k) => {
  const [x, y] = [side * (k % 32), side * Math.floor(k / 32)];
  return Math.abs(inBlock([x, x + side, y, y + side], W, (i) => now[i] - frames[n][i]));
}))));
test('13. where a thing in view brings the rule in or out the picture does not jump', async () => {
  const clips = {
    'a pale car that rolls on by a pixel a frame': (n) => [(212 + n) / W, 0.7, 0.35, 0.2, 225],
    'a dark pole that grows wider by two pixels a frame': (n) => [0, 0, (108 + 2 * n) / W, 1, 12],
  };
  for (const [name, over] of Object.entries(clips)) {
    const pairs = [];
    for (const n of range(30)) pairs.push(await alone({ place: 'hillside', width: W, height: H, over: over(n) }, [{ dark: 1 }, { dark: 1, under: 1, falls: 1 }]));
    const [without, now] = [0, 1].map((k) => jump(pairs.map((p) => p[k])));
    assert.ok(now <= without + 20, `${name}: a block changes by ${now.toFixed(1)} levels in one frame, and by ${without.toFixed(1)} without the rule`);
  }
});
