// Closed forms (FX-85), a page prototype: the filled patterns behind closed eyes, over a flat grey of 8 in 255. It gives the
// input exactly at `amount` 0, through a profile and by its own `apply`; a frame is the same drawn again and drawn after
// others; a seed's arrangement is what the module says, at least five are reached at each end of `round`, and two seeds of one
// arrangement are two pictures; at the top the frame is filled, with little of it dark, in every arrangement at both ends; the
// slider moves it by even steps; one arrangement grows out of another with no cut; `round` blends between its ends; and a
// portrait frame and a frame of one pixel are drawn. Nothing here is shown to a person.
//
// Broken to prove it (FX-85): the early copy at `amount` 0 taken out and the cover given a floor of 0.02 fails the first test.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { ARRANGEMENTS, STAY, GROW, arrangementOf, sceneOf, turnAt } from '../effects/closed-forms.js';

const GREY = 8;
const ENDS = [0, 1];

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  // One set of tools in the page: `drawForms` calls the module's own `apply` over the grey, on one gpu kept for all.
  await session.page.evaluate(async (grey) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import('./effects/closed-forms.js')).default;
    const gpu = createGpu(document.createElement('canvas'));
    window.drawForms = ({ seed, amount, round, times, width = 160, height = 90 }) => {
      const input = gpu.acquire(width, height, 'rgba8');
      gpu.upload(input, width, height, new Uint8Array(width * height * 4).map((_, i) => (i % 4 === 3 ? 255 : grey)));
      const output = gpu.acquire(width, height, 'rgba8');
      const made = module.create(gpu, { width, height, seed });
      const frames = times.map((seconds) => {
        made.apply({ input, output, values: { amount, round }, info: { seconds }, width, height });
        return gpu.readback(output);
      });
      made.dispose();
      gpu.release(input);
      gpu.release(output);
      return frames;
    };
    window.meanApart = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i++) if (i % 4 !== 3) sum += Math.abs(a[i] - b[i]); return sum / (a.length * 0.75); };
  }, GREY);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

/** The first `count` seeds from 1 up that draw arrangement `kind` first. */
function seedsOf(kind, count = 1) {
  const found = [];
  for (let seed = 1; found.length < count; seed++) if (arrangementOf(seed) === kind) found.push(seed);
  return found;
}

test('at amount 0 the grey comes back exactly, by the module\'s own apply and through a profile', async () => {
  const got = await session.page.evaluate(async (grey) => {
    const off = (data) => { let most = 0; for (let i = 0; i < data.length; i++) most = Math.max(most, Math.abs(data[i] - (i % 4 === 3 ? 255 : grey))); return most; };
    const out = [];
    for (const round of [0, 0.5, 1]) for (const frame of window.drawForms({ seed: 3, amount: 0, round, times: [0, 3, 12] })) out.push(off(frame));
    const profile = { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'closed-forms', standing: 'guessed', source: 'x', params: { amount: [[0, 0], [1, 1]], round: [[0, 0.5]] } }] };
    const image = new ImageData(new Uint8ClampedArray(160 * 90 * 4).map((_, i) => (i % 4 === 3 ? 255 : grey)), 160, 90);
    for (const seconds of [0, 3, 12]) out.push(off((await window.sensorium.render(image, profile, 0, {}, { seconds })).data));
    const drawn = off((await window.sensorium.render(image, profile, 1, {}, { seconds: 3 })).data);
    return { out, drawn };
  }, GREY);
  assert.deepEqual(got.out, got.out.map(() => 0));
  assert.ok(got.drawn > 50, 'and at 1 the same profile draws');
});

test('a frame is the same drawn again, and reached at once or after others', async () => {
  for (const round of [0, 0.5, 1]) {
    const apart = await session.page.evaluate((round) => {
      const [once] = window.drawForms({ seed: 11, amount: 0.9, round, times: [11] });
      const after_ = window.drawForms({ seed: 11, amount: 0.9, round, times: [0, 4, 11, 20, 11] });
      return [window.meanApart(once, after_[2]), window.meanApart(once, after_[4]), window.meanApart(once, after_[0])];
    }, round);
    assert.equal(apart[0], 0);
    assert.equal(apart[1], 0);
    assert.ok(apart[2] > 5, 'and other times are other frames');
  }
});

test('the seeds reach at least five arrangements at each end of round, no scene is followed by its own arrangement, and two seeds of one arrangement are two pictures', async () => {
  for (const soft of [false, true]) {
    const reached = new Set();
    for (let seed = 1; seed <= 200; seed++) {
      reached.add(sceneOf(seed, 0, soft).name);
      assert.equal(sceneOf(seed, 0, soft).kind, arrangementOf(seed), 'both ends draw the arrangement the module says');
      for (let n = 0; n < 7; n++) assert.notEqual(arrangementOf(seed, n), arrangementOf(seed, n + 1));
    }
    assert.ok(reached.size >= 5, [...reached].join(', '));
  }
  for (const round of ENDS) for (let kind = 0; kind < ARRANGEMENTS.length; kind++) {
    const pair = seedsOf(kind, 2);
    const apart = await session.page.evaluate(({ pair, round }) => {
      const [a, b] = pair.map((seed) => window.drawForms({ seed, amount: 1, round, times: [3] })[0]);
      return window.meanApart(a, b);
    }, { pair, round });
    assert.ok(apart > 20, `${ARRANGEMENTS[kind]} at round ${round}, seeds ${pair}: ${apart.toFixed(1)} levels apart`);
  }
});

test('at amount 1, in every arrangement at both ends, less than a fifth of the frame is dark', async () => {
  for (const round of ENDS) for (let kind = 0; kind < ARRANGEMENTS.length; kind++) {
    const dark = await session.page.evaluate(({ seeds, round }) => {
      const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      const light = Array.from({ length: 256 }, (_, v) => linear(v));
      return seeds.flatMap((seed) => window.drawForms({ seed, amount: 1, round, times: [0, 5, 10, 15] }).map((data) => {
        let count = 0;
        for (let i = 0; i < data.length; i += 4) if (0.2126 * light[data[i]] + 0.7152 * light[data[i + 1]] + 0.0722 * light[data[i + 2]] < 0.02) count += 1;
        return (4 * count) / data.length;
      }));
    }, { seeds: seedsOf(kind, 12), round });
    for (const share of dark) assert.ok(share < 0.2, `${ARRANGEMENTS[kind]} at round ${round}: dark shares ${dark.map((v) => v.toFixed(2)).join(' ')}`);
  }
});

test('at 2 seconds amount moves the picture by even steps: none over three times the median', async () => {
  for (const round of ENDS) for (let kind = 0; kind < ARRANGEMENTS.length; kind++) {
    const [seed] = seedsOf(kind);
    const steps = await session.page.evaluate(({ seed, round }) => {
      const frames = Array.from({ length: 21 }, (_, i) => window.drawForms({ seed, amount: i / 20, round, times: [2] })[0]);
      return frames.slice(1).map((frame, i) => window.meanApart(frame, frames[i]));
    }, { seed, round });
    const median = [...steps].sort((a, b) => a - b).slice(9, 11).reduce((a, b) => a + b) / 2;
    assert.ok(Math.max(...steps) <= 3 * median, `${ARRANGEMENTS[kind]} at round ${round}: median ${median.toFixed(2)}, steps ${steps.map((v) => v.toFixed(1)).join(' ')}`);
    assert.ok(Math.min(...steps) > 0, 'and every step changes it');
  }
});

test('one arrangement grows out of another with no cut: no frame of 24 a second is far from the one before, and the next is whole when its stay begins', async () => {
  assert.deepEqual(turnAt(0), { n: 0, grown: 0 });
  assert.deepEqual(turnAt(STAY - GROW), { n: 0, grown: 0 });
  assert.deepEqual(turnAt(STAY), { n: 1, grown: 0 });
  for (const round of ENDS) {
    const steps = await session.page.evaluate(({ round, from, stay }) => {
      const times = [];
      for (let t = from; t < stay + 0.5; t += 1 / 24) times.push(t);
      const frames = window.drawForms({ seed: 2, amount: 1, round, times });
      const cut = window.drawForms({ seed: 2, amount: 1, round, times: [stay - 1e-4, stay] });
      return { apart: frames.slice(1).map((frame, i) => window.meanApart(frame, frames[i])), cut: window.meanApart(...cut) };
    }, { round, from: STAY - GROW - 0.5, stay: STAY });
    assert.ok(steps.cut < 0.5, `where the stay begins: ${steps.cut.toFixed(2)} levels`);
    const median = [...steps.apart].sort((a, b) => a - b)[steps.apart.length >> 1];
    assert.ok(Math.max(...steps.apart) < 3 * median, `round ${round}: median ${median.toFixed(2)}, most ${Math.max(...steps.apart).toFixed(2)}`);
  }
});

test('half way, round is a blend of its ends', async () => {
  const off = await session.page.evaluate(() => {
    const [crisp, half, soft] = [0, 0.5, 1].map((round) => window.drawForms({ seed: 2, amount: 1, round, times: [12] })[0]);
    let most = 0;
    for (let i = 0; i < half.length; i++) most = Math.max(most, Math.abs(half[i] - (crisp[i] + soft[i]) / 2));
    return most;
  });
  assert.ok(off <= 2, `${off} levels from the mean of the ends`);
});

test('a portrait frame and a frame of one pixel are drawn, in every arrangement', async () => {
  for (let kind = 0; kind < ARRANGEMENTS.length; kind++) for (const round of [0, 0.5, 1]) {
    const got = await session.page.evaluate(({ seed, round }) => [[90, 160], [1, 1]].map(([width, height]) => {
      const [data] = window.drawForms({ seed, amount: 1, round, times: [12], width, height });
      let top = 0;
      for (let i = 0; i < data.length; i++) if (i % 4 !== 3) top = Math.max(top, data[i]);
      return { length: data.length, top, solid: data[3] };
    }), { seed: seedsOf(kind)[0], round });
    assert.deepEqual(got.map((g) => g.length), [90 * 160 * 4, 4]);
    for (const { top, solid } of got) { assert.ok(top > GREY); assert.equal(solid, 255); }
  }
});

/** The two arguments of every `pow(` in a source, with the line each is on. */
function powsOf(source) {
  const found = [];
  for (const match of source.matchAll(/\bpow\s*\(/g)) {
    let depth = 1, comma = -1, at = match.index + match[0].length;
    const from = at;
    for (; at < source.length && depth > 0; at++) {
      if ('(['.includes(source[at])) depth += 1;
      else if (')]'.includes(source[at])) depth -= 1;
      else if (source[at] === ',' && depth === 1 && comma < 0) comma = at;
    }
    if (comma >= 0) found.push({ line: source.slice(0, from).split('\n').length, base: source.slice(from, comma).trim(), exponent: source.slice(comma + 1, at - 1).trim() });
  }
  return found;
}

// Two bases that are not below 0: a square, and two cosines of at most a quarter turn. FX-85 was allowed one line of geometry.js.
const NOT_BELOW_ZERO = ['c * c', 'cos(PI * toWhole(uv.x)) * cos(PI * toWhole(uv.y))'];

test('nothing the page draws with squares by pow, which GLSL leaves undefined below 0', () => {
  assert.deepEqual(powsOf('a = pow(\n f(b, c) - 1.0, 2.0) + pow(d, vec3(1.5));'), [{ line: 1, base: 'f(b, c) - 1.0', exponent: '2.0' }, { line: 2, base: 'd', exponent: 'vec3(1.5)' }]);
  const wrong = [];
  let read = 0;
  for (const folder of ['effects', 'lib']) for (const name of fs.readdirSync(path.join(WEB, folder), { recursive: true })) {
    if (!name.endsWith('.js')) continue;
    read += 1;
    for (const { line, base, exponent } of powsOf(fs.readFileSync(path.join(WEB, folder, name), 'utf8'))) {
      const allowed = folder === 'effects' && name === 'geometry.js' && NOT_BELOW_ZERO.includes(base);
      if (/^(vec[234]\()?\s*2\.?0*\s*\)?$/.test(exponent) && !allowed) wrong.push(`${folder}/${name}:${line} pow(${base}, ${exponent})`);
    }
  }
  assert.ok(read > 60, `${read} files read`);
  assert.deepEqual(wrong, []);
});

test('no console errors or failed requests while the closed forms were drawn', () => {
  assert.deepEqual(session.problems, []);
});
