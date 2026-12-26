// Closed forms (FX-85), a page prototype: the filled patterns behind closed eyes, over a flat grey of 8 in 255. It gives the
// input exactly at `amount` 0, through a profile and by its own `apply`; a frame is the same drawn again and drawn after
// others; a seed's arrangement is what the module says, at least five are reached at each end of `round`, and two seeds of one
// arrangement are two pictures; at the top the frame is filled, with little of it dark, in every arrangement at both ends; the
// slider moves it by even steps; one arrangement grows out of another with no cut; `round` blends between its ends; and a
// portrait frame and a frame of one pixel are drawn. Read from the uniforms, with no browser: `amount` moves no clock, each clock
// starts again only after its own whole round, the three layers go at three speeds, cells are measured by the short side, each
// pass has its own scene's figures, and no texture is kept. By picture: the fine detail, the front layer and the walls and ribs
// each add at least a measured floor, and the next scene grows from the place it is told. The LSD draft's colours behind closed
// eyes stay rich and short of neon. In the soft look a cell, the ring in it, a tile's opening and the hollow between three tiles
// are round, an arch has no corner, and the front layer comes in with no step (FX-106). No module of the page squares by
// `pow`. Nothing here is shown to a person.
//
// Broken to prove it (FX-85): 25 ways, each noticed. docs/reports/FX-85.md has the table.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import closedForms, { ARRANGEMENTS, STAY, GROW, arrangementOf, sceneOf, turnAt } from '../effects/closed-forms.js';

const GREY = 8;
const ENDS = [0, 1];
const TAU = 2 * Math.PI;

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
    // `edits` are lines of the shader to draw without, each with what stands in its place; `given` takes the place of uniforms.
    window.drawForms = ({ seed, amount, round, times, width = 160, height = 90, edits = [], given = {} }) => {
      const program = (key, source) => {
        if (key !== 'closed-forms') return gpu.program(key, source);
        for (const [line, instead] of edits) {
          if (source.split(line).length !== 2) throw new Error(`not once in the shader: ${line}`);
          source = source.replace(line, () => instead);
        }
        return gpu.program(key + JSON.stringify(edits), source);
      };
      const pass = (one) => gpu.pass(one.uniforms ? { ...one, uniforms: { ...one.uniforms, ...given } } : one);
      const input = gpu.acquire(width, height, 'rgba8');
      gpu.upload(input, width, height, new Uint8Array(width * height * 4).map((_, i) => (i % 4 === 3 ? 255 : grey)));
      const output = gpu.acquire(width, height, 'rgba8');
      const made = module.create({ ...gpu, program, pass }, { width, height, seed });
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
  for (let seed = 1; seed <= 400 && found.length < count; seed++) if (arrangementOf(seed) === kind) found.push(seed);
  assert.equal(found.length, count, `seeds 1 to 400 draw ${ARRANGEMENTS[kind]} first ${found.length} times`);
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

// How far each round thing of the soft look is from a circle: the largest distance of its radius from the mean of it, over that mean.
test('the soft look has round cells and round openings: no radius is over 0.03 from its mean', async () => {
  const off = await session.page.evaluate(() => {
    const [width, height] = [480, 360], RED = [1, 0, 0], NONE = [0, 0, 0];
    // One cell or tile about the middle of the frame, flat and still, with none of the layers, the seeds or the clouds over it.
    const PLAIN = [
      ['float detail = smoothstep(0.4, 1.05, a);', 'float detail = 0.0;'], ['float front = smoothstep(0.6, 1.0, a);', 'float front = 0.0;'],
      ['vec2 b = p + (uSoft ? 0.018 : 0.004) * vec2(sin(7.0 * p.y + 0.6 * uSeconds), sin(6.0 * p.x - 0.5 * uSeconds));', 'vec2 b = p;'],
      ['p += 0.07 * vec2(sin(3.1 * p.y + 0.23 * uSeconds), sin(2.7 * p.x - 0.19 * uSeconds));', ''],
      ['made + (uSoft ? 0.2 : 0.08) * col', 'made'],
    ];
    // Of the five colours only those named are lit, and red alone, so that what is looked for is all there is to see.
    const draw = (kind, folds, lit, edits = []) => window.drawForms({ seed: 1, amount: 1, round: 1, times: [0], width, height, edits: [...PLAIN, ...edits],
      given: { uKind: kind, uMotif: 1, uFolds: folds, uRows: 1e6, uCentre: [0, 0], uTurn: 0, uFlow: [0, 0, 0], uHue: 0, ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`uP${i}`, lit.includes(i) ? RED : NONE])) } })[0];
    const red = (data, x, y) => {
      const [i, j] = [Math.floor(x), Math.floor(y)], [f, g] = [x - i, y - j], at = (a, b) => data[4 * (b * width + a)];
      return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
    };
    // On each of 120 rays from `centre` (parts of the height, up is up) the first radius past `from` where the red has come half way from
    // what it is at `from` to what it is at `to`. `tall` is how much taller than wide the plane stands on the screen.
    const off = (data, centre, from, to, tall = 1) => {
      const radii = [];
      for (let k = 0; k < 120; k++) {
        const a = (k * Math.PI) / 60, read = (r) => red(data, width / 2 - 0.5 + height * (centre[0] + r * Math.cos(a)), height / 2 - 0.5 - height * (centre[1] + tall * r * Math.sin(a)));
        const [low, high] = [read(from), read(to)];
        if (Math.abs(high - low) < 25) return `on ray ${k} the red goes from ${low} to ${high}: there is no edge to measure`;
        let r = from;
        while (r < to && (read(r) - low) / (high - low) < 0.5) r += 0.0002;
        radii.push(r);
      }
      const mean = radii.reduce((sum, r) => sum + r) / radii.length;
      return Math.max(...radii.map((r) => Math.abs(r - mean))) / mean;
    };
    const cell = draw(5, 1.5, [2]), tile = draw(1, 12, [0, 1, 2, 3, 4], [['made = framed(made,', 'made = framed(vec3(0.0),'], ['made = middle(m.d, made, m.core);', '']]), corner = draw(1, 12, [2, 3], [['made = framed(made,', 'made = framed(vec3(0.0),'], ['made = middle(m.d, made, m.core);', '']]);
    return {
      cell: off(cell, [0, 0], 0.35 / 1.5, 0.4 / 1.5, 1 / 0.866),
      ring: off(cell, [0, 0], 0.23 / 1.5, 0.33 / 1.5, 1 / 0.866),
      opening: off(tile, [0, 0], 0.2, 0.235),
      hollow: off(corner, [0, 0.5773503 * 0.52], 0.005, 0.045),
    };
  });
  console.log(`from round: ${Object.entries(off).map(([name, v]) => `${name} ${typeof v === 'number' ? v.toFixed(3) : v}`).join(', ')}`);
  for (const [name, v] of Object.entries(off)) assert.ok(v < 0.03, `the ${name}: ${v}`);
});

test('in the soft look an arch closes with no corner: its outline never turns sharply', async () => {
  const turns = await session.page.evaluate(() => {
    const [width, height, folds] = [480, 480, 10], WHITE = [1, 1, 1];
    // The ribs alone, still and white on black.
    const edits = [['float detail = smoothstep(0.4, 1.05, a);', 'float detail = 0.0;'], ['float front = smoothstep(0.6, 1.0, a);', 'float front = 0.0;'],
      ['vec2 b = p + (uSoft ? 0.018 : 0.004) * vec2(sin(7.0 * p.y + 0.6 * uSeconds), sin(6.0 * p.x - 0.5 * uSeconds));', 'vec2 b = p;'],
      ['made + (uSoft ? 0.2 : 0.08) * col', 'made'], ['made = framed(made,', 'made = framed(vec3(0.0),'], ['made = middle(m.d, made, m.core);', '']];
    const [data] = window.drawForms({ seed: 1, amount: 1, round: 1, times: [0], width, height, edits,
      given: { uKind: 2, uMotif: 1, uFolds: folds, uRows: 1e6, uCentre: [0, 0], uTurn: 0, uFlow: [0, 0, 0], uHue: 0, uP0: WHITE, uP1: WHITE, uP2: WHITE, uP3: WHITE, uP4: WHITE } });
    // The second rib from the middle that is whole in the frame: where the light lies on each of 60 rays, as its mean distance.
    const middle = Math.exp(-3 / (folds / (Math.PI / 2 + 1.8))), points = [];
    for (let k = 0; k < 60; k++) {
      const a = (k * Math.PI) / 30, c = Math.cos(a), s = Math.sin(a);
      let sum = 0, total = 0;
      for (let r = 0.72 * middle; r < 1.32 * middle; r += 0.001) {
        const x = Math.round(width / 2 - 0.5 + height * r * c), y = Math.round(height / 2 - 0.5 - height * r * s), light = data[4 * (y * width + x)];
        sum += light * r;
        total += light;
      }
      if (total < 500) return `no rib on ray ${k}`;
      points.push([(sum / total) * c, (sum / total) * s]);
    }
    const way = (i) => { const [a, b] = [points[i % 60], points[(i + 1) % 60]]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    return points.map((_, i) => { const d = way(i + 1) - way(i); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * (180 / Math.PI); });
  });
  assert.ok(Array.isArray(turns), turns);
  console.log(`the outline turns by ${Math.max(...turns).toFixed(1)} degrees at most where a circle turns by 6`);
  assert.ok(Math.max(...turns) < 18, `a corner of ${Math.max(...turns).toFixed(1)} degrees`);
});

test('the soft look\'s front layer comes in with no step: just above 0.6, where it starts, the picture hardly changes', async () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  // The step from 0.592 is as long and crosses no start: what it changes is what the slider changes there anyway.
  const steps = await session.page.evaluate((seeds) => seeds.map((seed) => {
    const [before, below, above] = [0.592, 0.6, 0.608].map((amount) => window.drawForms({ seed, amount, round: 1, times: [3] })[0]);
    return [window.meanApart(before, below), window.meanApart(below, above)];
  }), seeds);
  console.log(`a step to 0.6 and one past it: ${steps.map((pair) => pair.map((v) => v.toFixed(2)).join(' and ')).join('; ')} levels`);
  for (const [before, after_] of steps) assert.ok(after_ < 1.5 * before + 0.1, `past 0.6 the picture steps by ${after_.toFixed(2)} levels, and by ${before.toFixed(2)} before it`);
});

// ---- what the module hands its shader, read with no browser ----

/**
 * The passes the module makes over `times`, one list a time, on a stand-in for `gpu` that draws nothing and counts what is held.
 * A texture let go of that is not held, or held after a frame, fails.
 */
function passesOf({ seed, amount = 1, round, times, width = 160, height = 90 }) {
  const held = new Set();
  let made = null;
  const gpu = {
    program: (key) => key,
    pass: (one) => made.push(one),
    acquire: () => { const texture = {}; held.add(texture); return texture; },
    release: (texture) => assert.ok(held.delete(texture), 'let go of a texture that was not held'),
  };
  const drawing = closedForms.create(gpu, { width, height, seed });
  const input = { is: 'input' }, output = { is: 'output' };
  const frames = times.map((seconds) => {
    made = [];
    drawing.apply({ input, output, values: { amount, round }, info: { seconds }, width, height });
    assert.equal(held.size, 0, `${held.size} textures held after the frame at ${seconds} seconds`);
    assert.equal(made[0].inputs.uImage, input);
    assert.equal(made.at(-1).target, output);
    return made.map((one) => one.uniforms);
  });
  drawing.dispose();
  assert.equal(held.size, 0);
  return frames;
}

test('amount moves nothing: every clock is the same at 0.3 and at 1', () => {
  for (const round of [0, 0.5, 1]) for (let seed = 1; seed <= 12; seed++) {
    const clocks = (amount) => passesOf({ seed, amount, round, times: [0, 3.3, 12, 40.7] }).map((frame) => frame.map(({ uFlow, uTurn, uHue }) => ({ uFlow, uTurn, uHue })));
    assert.deepEqual(clocks(0.3), clocks(1));
  }
});

// Where a clock starts again it must be after a whole round of what it moves, or the picture jumps.
test('over 150 seconds of 30 seeds each clock runs evenly and starts again only after its own whole round, and the three layers go at three speeds', () => {
  const STEP = 0.1;
  const times = Array.from({ length: 1501 }, (_, i) => i * STEP);
  for (const round of ENDS) {
    const again = { far: 0, forms: 0, front: 0, turn: 0, hue: 0 };
    for (let seed = 1; seed <= 30; seed++) {
      const frames = passesOf({ seed, round, times });
      // Each scene's clocks from its first growing to its going, across the moment it takes over from the one before.
      const scenes = new Map();
      frames.forEach((frame, i) => frame.forEach((u) => {
        const n = turnAt(times[i]).n + (u.uNext ? 1 : 0);
        if (!scenes.has(n)) scenes.set(n, []);
        scenes.get(n).push(u);
      }));
      for (const [n, us] of scenes) {
        if (us.length < 10) continue; // cut off by the end of the clip
        const { name, rows } = sceneOf(seed, n, round === 1);
        const rates = {};
        const rounds = { far: [2 * rows, (u) => u.uFlow[0]], forms: [rows, (u) => u.uFlow[1]], front: [rows, (u) => u.uFlow[2]], hue: [1, (u) => u.uHue], turn: [TAU, (u) => u.uTurn] };
        for (const [clock, [whole, read]] of Object.entries(rounds)) {
          const steps = us.slice(1).map((u, i) => read(u) - read(us[i]));
          if (clock === 'turn' && name === 'fan') { // it swings
            assert.ok(Math.max(...us.map((u) => Math.abs(read(u)))) <= 0.121 && Math.max(...steps.map(Math.abs)) < 0.01);
            continue;
          }
          const usual = [...steps].sort((a, b) => a - b)[steps.length >> 1];
          rates[clock] = usual / STEP;
          for (const step of steps) {
            if (Math.abs(step - usual) < 1e-6) continue;
            assert.ok(Math.abs(Math.abs(step - usual) - whole) < 1e-6, `seed ${seed}, round ${round}, scene ${n} (${name}): the ${clock} clock steps by ${step.toFixed(4)}, where ${usual.toFixed(4)} is usual and ${whole.toFixed(4)} a whole round`);
            again[clock] += 1;
          }
        }
        // The far layer is drawn at half the size and the front one at twice, so this is how fast each goes on the screen.
        const [far, forms, front] = [rates.far / 2, rates.forms, rates.front * 2];
        assert.ok(far > 0.05 && forms > 1.3 * far && front > 1.3 * forms, `layers at ${[far, forms, front].map((v) => v.toFixed(3)).join(', ')} rows a second`);
      }
    }
    for (const [clock, count] of Object.entries(again)) assert.ok(count > 0, `round ${round}: the ${clock} clock was seen to start again`);
  }
});

test('cells are measured by the frame\'s short side, in portrait and in landscape', () => {
  for (const [width, height] of [[160, 90], [90, 160], [90, 90]]) for (const u of passesOf({ seed: 1, round: 0.5, times: [12], width, height })[0]) {
    assert.equal(u.uShort, 90);
    assert.deepEqual(u.uSize, [width, height]);
  }
});

test('each pass is given its own scene\'s figures in its own look, the next scene\'s middle to grow from, and nothing is held after a change of scene', () => {
  for (const round of [0, 0.5, 1]) for (let seed = 1; seed <= 30; seed++) {
    const times = [0, 9, 14.9, 15.1, 27, 31, 44, 61];
    passesOf({ seed, round, times }).forEach((frame, i) => {
      const { n, grown } = turnAt(times[i]);
      const looks = round === 0 ? [false] : round === 1 ? [true] : [false, true];
      assert.deepEqual(frame.map((u) => [u.uNext, u.uSoft]), (grown > 0 ? [false, true] : [false]).flatMap((next) => looks.map((soft) => [next, soft])));
      const next = sceneOf(seed, n + 1, looks[0]);
      for (const u of frame) {
        const { kind, folds, wind, rows, centre, motif, colours } = sceneOf(seed, n + (u.uNext ? 1 : 0), u.uSoft);
        assert.deepEqual([u.uKind, u.uFolds, u.uWind, u.uRows, u.uCentre, u.uMotif, [u.uP0, u.uP1, u.uP2, u.uP3, u.uP4]], [kind, folds, wind, rows, centre, motif, colours]);
        assert.deepEqual([u.uGrown, u.uNextCentre, u.uGrowsFlat], [grown, next.centre, ['tiles', 'weave'].includes(next.name)]);
      }
    });
  }
});

test('the layers of a round arrangement meet where its circle closes', () => {
  for (const soft of [false, true]) for (let seed = 1; seed <= 200; seed++) for (let n = 0; n < 4; n++) {
    const { name, folds, wind, rows } = sceneOf(seed, n, soft);
    assert.equal(rows % 4, 0, 'the front layer\'s colours and rows come round with the others');
    if (!['mandala', 'vortex', 'fan'].includes(name)) continue;
    // The front layer has half as many cells round, and the soft look's tendrils three quarters.
    assert.equal(Math.abs(folds) % (soft ? 4 : 2), 0, `${name}, ${folds} folds`);
    assert.equal(Math.abs(wind) % (soft ? 8 : 4), 0, `${name}, wind ${wind}`);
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

// ---- what each part adds to the picture ----

// Lines of the shader as they are, and as they stand with one thing held at its 0.75 or left out, all else drawn at 1.
const WITHOUT = {
  detail: ['float detail = smoothstep(0.4, 1.05, a);', 'float detail = smoothstep(0.4, 1.05, 0.75);'],
  front: ['float front = smoothstep(0.6, 1.0, a);', 'float front = smoothstep(0.6, 1.0, 0.75);'],
  frame: ['made = framed(made, m, mid, e, detail);', ''],
};
// In mean 8-bit levels. The least measured on 2026-12-24 over two seeds of every motif were 1.31, 5.29 and 9.07.
const FLOORS = { detail: 0.8, front: 3.5, frame: 6 };

test('from 0.75 to 1 the fine detail and the front layer each change the picture, in every motif, and at 1 so do the tiles\' walls and the arches\' ribs', async () => {
  for (const round of ENDS) {
    const motifs = new Map();
    for (let seed = 1; seed <= 400; seed++) {
      const { name, motif } = sceneOf(seed, 0, round === 1);
      if (!motifs.has(`${name} ${motif}`)) motifs.set(`${name} ${motif}`, { seed, name });
    }
    assert.ok(motifs.size >= 11, [...motifs.keys()].join(', '));
    for (const [which, { seed, name }] of motifs) {
      const parts = ['tiles', 'arches'].includes(name) ? ['detail', 'front', 'frame'] : ['detail', 'front'];
      const apart = await session.page.evaluate(({ seed, round, edits }) => {
        const draw = (edits) => window.drawForms({ seed, amount: 1, round, times: [3], width: 480, height: 270, edits })[0];
        const whole = draw([]);
        return edits.map((edit) => window.meanApart(whole, draw([edit])));
      }, { seed, round, edits: parts.map((part) => WITHOUT[part]) });
      parts.forEach((part, i) => assert.ok(apart[i] >= FLOORS[part], `${which} at round ${round}: the ${part} changes it by ${apart[i].toFixed(2)} levels, under ${FLOORS[part]}`));
    }
  }
});

test('the next scene grows from the place it is told', async () => {
  // The same moment told to grow from one side and then from the other: the noise is the same, so where it has grown under one
  // and not under the other is the place's doing alone.
  for (const round of ENDS) for (const [from, to] of [[[-0.6, 0], [0.6, 0]], [[0, -0.35], [0, 0.35]]]) {
    const seed = seedsOf(3)[0]; // a vortex, and then an arrangement with a middle or not: it is told that it has one
    const shares = await session.page.evaluate(({ seed, round, from, to, time }) => {
      const [width, height] = [160, 90];
      const draw = (centre, grown) => window.drawForms({ seed, amount: 1, round, times: [time], given: { uNextCentre: centre, uGrowsFlat: false, ...(grown === undefined ? {} : { uGrown: grown }) } })[0];
      const none = draw(from, 0);
      return [from, to].map((centre) => {
        const frame = draw(centre);
        let near = 0, all = 0;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const i = 4 * (y * width + x);
          if (Math.abs(frame[i] - none[i]) + Math.abs(frame[i + 1] - none[i + 1]) + Math.abs(frame[i + 2] - none[i + 2]) < 6) continue;
          const p = [(x + 0.5 - width / 2) / height, (height / 2 - y - 0.5) / height]; // up is up
          all += 1;
          if (p[0] * centre[0] + p[1] * centre[1] > 0) near += 1;
        }
        return { grown: all / (width * height), near: near / Math.max(all, 1) };
      });
    }, { seed, round, from, to, time: STAY - 0.62 * GROW });
    const told = `round ${round}, from ${from} and from ${to}: ${JSON.stringify(shares)}`;
    for (const { grown } of shares) assert.ok(grown > 0.03 && grown < 0.8, told);
    assert.ok(shares[0].near + shares[1].near > 1.2, told);
  }
});

test('behind closed eyes at 1 the LSD draft is rich and not neon: few pixels near a colour the screen gives pure', async () => {
  // The owner found the first colours a little too neon. A pixel counts where its strongest and weakest colours are over 200 levels apart.
  const profile = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/lsd-draft.json'), 'utf8'));
  const shares = await session.page.evaluate(async (profile) => {
    const [width, height] = [320, 180];
    const grey = new ImageData(new Uint8ClampedArray(width * height * 4).map((_, i) => (i % 4 === 3 ? 255 : 128)), width, height);
    const found = [];
    for (let version = 0; version < 12; version++) {
      const { data } = await window.sensorium.render(grey, profile, 1, {}, { allowFlicker: true, seconds: 30, version, eyes: { p: 1, since: 26, seconds: 6 } });
      let pure = 0, spread = 0;
      for (let i = 0; i < data.length; i += 4) {
        const apart = Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
        pure += apart > 200;
        spread += apart;
      }
      found.push({ pure: pure / (width * height), spread: spread / (width * height) });
    }
    return found;
  }, profile);
  const mean = (key) => shares.reduce((sum, one) => sum + one[key], 0) / shares.length;
  const told = shares.map(({ pure, spread }) => `${pure.toFixed(3)} ${spread.toFixed(0)}`).join(', ');
  assert.ok(mean('pure') < 0.03, `${mean('pure').toFixed(3)} of the picture is near a pure colour (0.079 was too neon, 0.014 is what it draws): ${told}`);
  assert.ok(mean('spread') > 65, `the colours are ${mean('spread').toFixed(0)} levels from grey, and 77 is what it draws: ${told}`);
});

test('no console errors or failed requests while the closed forms were drawn', () => {
  assert.deepEqual(session.problems, []);
});
