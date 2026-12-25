// FX-101: the view that stays as the lids come down (`after-images`). This file proves, on a picture of 160 by 90 that is bright on
// the left and dark on the right, with a red and a green patch of nearly the same light, and against the same profile without it:
// as the lids meet the bright side is the darker one, and the red patch has turned green and the green one red; the closed picture
// comes in the dark part first; after `stays`, and with the eyes open, every frame is what it was without it, and there is no jump
// as it ends; the view is taken as the lids begin to move and held, whatever goes on behind them; a dark view leaves next to
// nothing, and no light through the lids; at intensity 0 it does nothing; the same frames twice are the same; the button does as the
// lids do; a press and a blink that overlap, in either order, keep one view, and what is behind the lids afterwards is what it was
// without it; a press let go early leaves no jump; a frame reached by a jump into a spell shows the view of its own moment, and so
// does a new press; and nothing is held once the eyes are open, after the session is given up, or by a session made when it is over.
// Round 2: each value does what it says; it drifts, a thin line in the view is nearly gone and its large sides are not, it goes on
// blurring, and a grey beside a bright wall is the redder for it; what the lids do not cover yet is as it is without it; `stays`
// under `arrive` ends at `arrive`; the field's grey is the least under the button and not under the lids; at another size the next
// session, and the page's own, keeps the view that was on show, and after a loss of the graphics it takes no other; another profile
// takes a view of its own and lets the old one go; and in the three drafts that have it the bright side is the darker one, the dark
// side is no sheet of red, and ketamine's is a dim ghost with hardly any colour. Broken to prove it: docs/reports/FX-101.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, pressControl, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider } from './uitools.mjs';
import { Schedule, floorGap } from '../effects/blinks.js';
import { defaultSeed } from '../lib/seed.js';

const W = 160, H = 90;
const CLOSE = 0.3, SHUT = 5, STAYS = 2.5;
const BRIGHT = 0, TURNED = 1, DIM = 2; // the pictures: as said above, its sides changed about, and at 0.12 of its light
const GREY = 3, LINES = 4; // bright beside a middle grey; and bright on the left with a dark line of one pixel in it, dark on the right

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'test', params });
const full = [[0, 0], [0.1, 1]];
const BLINKS = use('blinks', { closed: full, every: [[0, 8]], uneven: [[0, 0]], close: [[0, CLOSE]], shut: [[0, SHUT]], lids: [[0, 1]] });
const FORMS = use('closed-forms', { amount: full });
const AFTER = use('after-images', { amount: full, glow: full, stays: [[0, STAYS]], melt: [[0, 0]], parts: [[0, 1]], red: [[0, 1]] });
const make = (list, linger = 0) => ({ format: 1, name: 'after-test', class: 'test', about: 'For a test.', effects: [BLINKS], closed: { light: 0.03, arrive: 1, linger, effects: list } });
/** The profile with some of the effect's values other than in AFTER. */
const made = (values, list = [FORMS]) => make([...list, { ...AFTER, params: { ...AFTER.params, ...Object.fromEntries(Object.entries(values).map(([name, value]) => [name, ['amount', 'glow'].includes(name) ? [[0, 0], [0.1, value]] : [[0, value]]])) } }]);
const WITH = make([FORMS, AFTER]), WITHOUT = make([FORMS]);

// One blink of the schedule: the lids begin to come down at START and meet at DOWN.
const schedule = new Schedule(defaultSeed(0, 'blinks'));
const [, START] = schedule.event(6, 8, 0, floorGap(CLOSE, SHUT), -(CLOSE + SHUT));
const DOWN = START + CLOSE;
const OPEN = START - 2; // a time with the eyes open

let site, browser, page;
const setSize = (page, size) => page.locator('#draw-size').evaluate((select, value) => { select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); }, size);

before(async () => {
  site = await serve();
  browser = await launch();
  ({ page } = await openPage(browser, site));
  await ready(page);
  await page.evaluate(async ({ W, H }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer, Session } = await import('./lib/render.js');
    const { profileValues, closedValues, closedLight } = await import('./lib/profile.js');
    const { createApi } = await import('./lib/api.js');
    const { default: modules } = await import('./effects/index.js');
    const [effects, soundEffects] = await Promise.all(['effects', 'sound-effects'].map(async (name) => (await fetch(`./${name}.json`)).json()));
    const own = createGpu(document.createElement('canvas'));
    let out = 0; // the textures that are out of the pool
    const gpu = Object.create(own, {
      acquire: { value: (...given) => { out += 1; return own.acquire(...given); } },
      release: { value: (texture) => { out -= 1; own.release(texture); } },
    });
    const renderer = createRenderer(gpu, (name) => modules.find((module) => module.name === name));
    const api = createApi({ effects, modules, gpu, soundEffects });
    const picture = (w, h, colourAt) => {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...colourAt((x * W) / w, (y * H) / h), 255], (y * w + x) * 4);
      return new ImageData(data, w, h);
    };
    const sides = (turned, share) => (x, y) => {
      let colour = (x < W / 2) !== turned ? [225, 225, 225] : [30, 30, 30];
      if (y > 60 && x > 20 && x < 60) colour = [200, 40, 40];
      if (y > 60 && x > 100 && x < 140) colour = [40, 84, 40];
      return colour.map((v) => v * share);
    };
    const grey = (v) => [v, v, v];
    const looks = [sides(false, 1), sides(true, 1), sides(false, 0.12), (x) => grey(x < W / 2 ? 225 : 120), (x) => grey(x >= W / 2 || Math.floor(x) === 40 ? 30 : 225)];
    const kept = new Map();
    const pictureOf = (n, w, h) => {
      const key = `${n} ${w}`;
      if (!kept.has(key)) kept.set(key, picture(w, h, looks[n]));
      return kept.get(key);
    };
    /** The browser takes the graphics away and gives them back. */
    const loseAndBack = () => new Promise((resolve) => {
      const ext = own.gl.getExtension('WEBGL_lose_context');
      const off = own.onBack(() => { off(); setTimeout(resolve, 0); });
      own.canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 0), { once: true });
      ext.loseContext();
    });
    /**
     * One session's frames. A step is { seconds, picture, eyes }. With `size` ([width, height]) or `lost`, the step's frame is drawn by a
     * new session that goes on for the last, as the page's does at another size and after a loss of the graphics. Gives each frame,
     * whether a view is held after it, and the textures not given back at the end.
     */
    window.drawSteps = async (profile, steps, intensity) => {
      const parsed = api.parse(profile);
      const before = out;
      let [w, h] = [W, H];
      const begin = () => new Session(renderer, w, h, parsed.effects.map((one) => one.effect), [], parsed.closed);
      let session = begin();
      const frames = [], holds = [];
      try {
        for (const [index, { seconds, picture: n = 0, eyes = null, size = null, lost = false }] of steps.entries()) {
          if (size || lost) {
            const left = session.leave();
            session.dispose();
            if (lost) await loseAndBack();
            [w, h] = size ?? [w, h];
            session = begin();
            session.goOn(left);
          }
          const closing = { closedValues: closedValues(parsed, intensity, seconds), light: closedLight(parsed, intensity) };
          const drawn = session.frame(pictureOf(n, w, h), profileValues(parsed, intensity, {}, seconds), { index, seconds, repeat: false }, { ...closing, eyes, intensity });
          frames.push(Array.from(drawn.data));
          holds.push(session.closedSession.instances.some((instance) => instance.holds === true));
        }
      } finally {
        session.dispose();
      }
      return { frames, holds, left: out - before };
    };
  }, { W, H });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const draw = (profile, steps, intensity = 1) => page.evaluate(({ profile, steps, intensity }) => window.drawSteps(profile, steps, intensity), { profile, steps, intensity });
const frames = async (...given) => (await draw(...given)).frames;
const last = async (...given) => (await frames(...given)).at(-1);

/** The mean colour of a part of a frame. */
function mean(frame, [x0, x1, y0, y1]) {
  const sum = [0, 0, 0];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) sum[k] += frame[(y * W + x) * 4 + k];
  return sum.map((v) => v / ((x1 - x0) * (y1 - y0)));
}
const LEFT = [20, 60, 10, 50], RIGHT = [100, 140, 10, 50], RED = [26, 54, 66, 84], GREEN = [106, 134, 66, 84];
const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const top = (frame) => frame.reduce((most, v, i) => (i % 4 === 3 ? most : Math.max(most, v)), 0);
/** The brightest value of a frame. */
const brightest = (frame) => top(frame.map((v, i) => (i % 4 === 3 ? 0 : v)));
/** The largest difference between two frames, in levels. */
function worst(a, b) {
  let most = 0;
  for (let i = 0; i < a.length; i++) most = Math.max(most, Math.abs(a[i] - b[i]));
  return most;
}
/** The mean difference between two frames over a part. */
function apart(a, b, part) {
  const off = mean(a.map((v, i) => Math.abs(v - b[i])), part);
  return (off[0] + off[1] + off[2]) / 3;
}
/** Frames a tenth of a second apart, from before the lids move to `to` seconds after they meet. */
const upTo = (to) => Array.from({ length: Math.round((to + 0.6) * 10) + 1 }, (_, i) => ({ seconds: DOWN - 0.6 + i / 10 }));
/** The visitor's button `t` seconds after a press, or, with `hold`, let go after so many seconds. */
function button(t, { hold = Infinity, press = 0 } = {}) {
  if (t <= hold) return { p: Math.min(1, t / 0.25), since: Math.max(0, t - 0.25), seconds: 100 + t, press };
  return { p: Math.max(0, 1 - (t - hold) / 0.25), since: hold - 0.25, seconds: 100 + t, press, from: 1, gone: t - hold };
}

test('as the lids meet, the view is dark where it was bright and its colours are turned', async () => {
  const shut = await last(WITH, upTo(0));
  const [left, right, red, green] = [LEFT, RIGHT, RED, GREEN].map((part) => mean(shut, part));
  assert.ok(light(left) < light(right) - 1, `the bright side ${light(left)} is darker than the dark one ${light(right)}`);
  assert.ok(light(left) > 12 && light(right) < 45, `a dim picture and not black: ${light(left)} and ${light(right)}`);
  assert.ok(left[2] > left[0] && right[0] > 2 * right[2], `indigo ${left} where it was bright and crimson ${right} where it was dark`);
  assert.ok(red[1] > 2 * red[0], `the red patch has turned: ${red}`);
  assert.ok(green[0] > 2 * green[1], `the green patch has turned: ${green}`);
  assert.equal(brightest(await last(WITHOUT, upTo(0))), 0, 'without it the lids meet on black');
});

test('the closed picture comes in the dark part first, is whole by the end, and nothing jumps', async () => {
  const steps = [...upTo(0), ...[0.4, 0.8, 1.2, 1.6, 1.8, 2.45, 2.51, 4, SHUT + 1].map((t) => ({ seconds: DOWN + t }))];
  const [a, b] = [await frames(WITH, steps), await frames(WITHOUT, steps)];
  const at = (t) => steps.findIndex((step) => Math.abs(step.seconds - DOWN - t) < 1e-6);
  assert.ok(apart(a[at(1.6)], b[at(1.6)], RIGHT) <= 1, 'the dark part has the whole closed picture');
  assert.ok(apart(a[at(1.8)], b[at(1.8)], LEFT) > 40, 'the bright part still waits');
  assert.ok(worst(a[at(2.45)], b[at(2.45)]) <= 4, 'it is all but gone just before its end');
  for (const t of [2.51, 4, SHUT + 1]) assert.equal(worst(a[at(t)], b[at(t)]), 0, `nothing of it ${t} seconds after the lids met`);
});

test('the view is taken as the lids begin to move, and held whatever goes on behind them', async () => {
  const steps = upTo(0.6);
  const turned = steps.map((step) => ({ ...step, picture: step.seconds > DOWN + 0.05 ? TURNED : BRIGHT }));
  assert.equal(worst(await last(WITH, turned), await last(WITH, steps)), 0);
});

test('a dark view leaves next to nothing', async () => {
  const [open, ...rest] = await frames(WITH, upTo(0).map((step) => ({ ...step, picture: DIM })));
  assert.ok(top(mean(open, LEFT)) <= 27);
  assert.ok(brightest(rest.at(-1)) <= 5, `far darker than the view was: ${brightest(rest.at(-1))}`);
  const light_ = await last(made({ amount: 0 }), upTo(0).map((step) => ({ ...step, picture: DIM })));
  assert.ok(brightest(light_) <= 5, `and no light comes through the lids: ${brightest(light_)}`);
});

test('with the eyes open nothing differs, and the same frames twice are the same', async () => {
  const open = [START - 2, START - 0.5, START - 0.01, DOWN + SHUT + CLOSE + 0.01, DOWN + SHUT + 1].map((seconds) => ({ seconds }));
  const [a, b] = [await frames(WITH, open), await frames(WITHOUT, open)];
  assert.deepEqual(a.map((frame, i) => worst(frame, b[i])), [0, 0, 0, 0, 0]);
  const [one, two] = [await frames(WITH, upTo(1)), await frames(WITH, upTo(1))];
  assert.equal(Math.max(...one.map((frame, i) => worst(frame, two[i]))), 0);
});

const held = (list) => list.map((t) => ({ seconds: OPEN, eyes: button(t) }));

test('at intensity 0 the button does what it does without it', async () => {
  const steps = held([0.05, 0.25, 0.5, 1.5]);
  const [a, b] = [await frames(WITH, steps, 0), await frames(WITHOUT, steps, 0)];
  assert.deepEqual(a.map((frame, i) => worst(frame, b[i])), [0, 0, 0, 0]);
});

test('the button shows it as the lids do', async () => {
  const steps = held([0.05, 0.25, 2.76, 4]);
  const [a, b] = [await frames(WITH, steps), await frames(WITHOUT, steps)];
  const off = a.map((frame, i) => worst(frame, b[i]));
  assert.ok(off[0] > 5 && off[1] > 40, `it comes with the button: ${off}`);
  assert.deepEqual(off.slice(2), [0, 0], 'and is gone by its end');
  assert.ok(light(mean(a[1], LEFT)) < light(mean(a[1], RIGHT)) - 1);
});

test('a press and a blink that overlap keep one view, and change nothing of what comes after', async () => {
  // The seconds of each step from the moment the lids begin to move, and of the press from the same moment.
  // `first` is the step in which the view is taken: the scene is another from the next one on.
  for (const [name, pressed, first] of [['a press as the lids come down', 0.1, 4], ['a press while they are shut', 0.9, 4], ['a press just before them', -0.1, 2]]) {
    const steps = [-0.4, -0.1, -0.05, 0, 0.1, 0.2, 0.3, 0.5, 0.9, 1.2, 1.4, 3.9].map((t) => ({ seconds: START + t, eyes: t > pressed ? button(t - pressed) : null }));
    const turned = steps.map((step, i) => ({ ...step, picture: i > first ? TURNED : BRIGHT }));
    const [a, b, plain] = [await frames(WITH, steps), await frames(WITH, turned), await frames(WITHOUT, steps)];
    for (const i of [7, 8, 9, 10]) assert.equal(worst(a[i], b[i]), 0, `${name}: the first view is held`);
    assert.equal(worst(a.at(-1), plain.at(-1)), 0, `${name}: the closed picture is where it was`);
  }
  // The same over a video that is paused with its lids half down: the closed picture's clock starts as it did.
  const paused = [0, 0.1, 0.2, 0.3, 0.5, 1, 3.5].map((t) => ({ seconds: START + 0.15, eyes: t ? button(t) : null }));
  assert.equal(worst(await last(WITH, paused), await last(WITHOUT, paused)), 0);
});

test('a press let go before the closed picture has come leaves no jump and no trace', async () => {
  const [mine, plain] = [make([FORMS, AFTER], 1), make([FORMS], 1)];
  for (const hold of [0.5, 0.7]) {
    const steps = [-0.4, -0.001, 0.001, 0.1, 0.249, 0.251, 0.5].map((t) => ({ seconds: START - 0.5, eyes: button(hold + t, { hold }) })); // the blink before lingers no more
    const [a, b] = [await frames(mine, steps), await frames(plain, steps)];
    // The dark part, where what lingers is strongest, and where nothing of the closed picture had come yet.
    assert.ok(apart(a[1], a[2], RIGHT) <= 1, `held ${hold}, as it is let go: ${apart(a[1], a[2], RIGHT)}`);
    assert.ok(apart(a[4], a[5], RIGHT) <= apart(b[4], b[5], RIGHT) + 1, `held ${hold}, as the eyes are open: ${apart(a[4], a[5], RIGHT)}, and ${apart(b[4], b[5], RIGHT)} without it`);
    assert.deepEqual([worst(a[5], b[5]), worst(a[6], b[6])], [0, 0], `held ${hold}: no trace`);
  }
});

test('a jump into a spell, and a new press, take the view of their own moment', async () => {
  const inside = { seconds: DOWN + 0.2, picture: TURNED };
  assert.equal(worst(await last(WITH, [{ seconds: OPEN }, inside]), await last(WITH, [inside])), 0);
  const second = { seconds: OPEN, picture: TURNED, eyes: button(0.3, { press: 1 }) };
  const first = [0.1, 0.4].map((t) => ({ seconds: OPEN, eyes: button(t) }));
  assert.equal(worst(await last(WITH, [...first, second]), await last(WITH, [second])), 0);
});

test('nothing is held once the eyes are open, or when it is over, and every texture is given back', async () => {
  const blink = await draw(WITH, [{ seconds: OPEN }, { seconds: START + 0.1 }, { seconds: DOWN + 3 }, { seconds: DOWN + SHUT + 1 }]);
  assert.deepEqual(blink.holds, [false, true, true, false]);
  assert.equal(blink.left, 0);
  assert.equal((await draw(WITH, [{ seconds: DOWN + 0.2 }])).left, 0, 'given up with the eyes shut');
  assert.deepEqual((await draw(WITH, held([4]))).holds, [false], 'a session made when it is over takes no view');
  // With every effect of the list off as the eyes open, the frame returns early.
  const off = { ...WITH, effects: [use('blinks', { closed: [[0, 0]] })] };
  assert.deepEqual((await draw(off, [...held([0.5]), { seconds: OPEN }])).holds, [true, false]);
});

const at = (t, picture = BRIGHT) => [{ seconds: OPEN, picture }, { seconds: START + 0.01, picture }, { seconds: DOWN + t, picture }];

test('each value does what it says: amount, glow, red, melt and parts', async () => {
  const plain = { glow: 0, red: 1 };
  const [none, half, whole] = await Promise.all([0, 0.5, 1].map(async (amount) => light(mean(await last(made({ ...plain, amount }), at(0)), RIGHT))));
  assert.ok(none < 0.5 && half > 0.35 * whole && half < 0.65 * whole, `amount 0, 0.5 and 1: ${[none, half, whole]}`);

  const lids = mean(await last(made({ amount: 0, glow: 1 }), at(0)), LEFT), side = mean(await last(made({ amount: 0, glow: 1 }), at(0)), RIGHT);
  assert.ok(lids[0] > 30 && lids[0] > 3 * lids[2], `glow alone is a red light where the view was bright: ${lids}`);
  assert.ok(lids[0] > side[0] + 15, `and less where it was dark: ${side}`);

  const [grey, crimson] = [mean(await last(made({ red: 0 }), at(0)), RIGHT), mean(await last(made({ red: 1 }), at(0)), RIGHT)];
  assert.ok(crimson[0] > 3 * crimson[2], `red 1: ${crimson}`);
  assert.ok(grey[0] < 1.4 * grey[2] && Math.max(...grey) - Math.min(...grey) < 15 && light(grey) > 12, `red 0 is a dim plum grey: ${grey}`);

  const [still, melted] = await Promise.all([0, 1].map((melt) => last(made({ stays: 10, parts: 0, melt }, []), at(4))));
  assert.ok(worst(still, melted) > 4, `melt bends it as it goes: ${worst(still, melted)}`);

  const [together, plainly] = [await last(made({ parts: 0 }), at(1.6)), await last(WITHOUT, at(1.6))];
  assert.ok(apart(together, plainly, RIGHT) > 20 && apart(together, plainly, LEFT) > 20, 'with parts at 0 the dark side does not come first');
});

test('it drifts, blurs its thin lines away and keeps its large shapes', async () => {
  const lasting = made({ stays: 10, parts: 0, glow: 0 }, []);
  // Where the red of a row's middle is half way between the two sides.
  const crossing = (frame) => {
    const row = Array.from({ length: 40 }, (_, i) => mean(frame, [60 + i, 61 + i, 20, 50])[0]);
    const half = (mean(frame, LEFT)[0] + mean(frame, RIGHT)[0]) / 2;
    const i = row.findIndex((v) => v > half);
    return 60 + i - (row[i] - half) / (row[i] - row[i - 1]);
  };
  const [first, later] = [await last(lasting, at(0)), await last(lasting, at(3))];
  assert.ok(Math.abs(crossing(later) - crossing(first)) > 0.4, `the edge has moved from ${crossing(first)} to ${crossing(later)}`);
  // The one dark line in the bright side, beside the step from the bright side to the dark one.
  const share = (frame) => (mean(frame, [40, 41, 20, 50])[0] - mean(frame, [15, 20, 20, 50])[0]) / (mean(frame, RIGHT)[0] - mean(frame, [15, 20, 20, 50])[0]);
  const lined = await last(lasting, at(0, LINES));
  assert.ok(mean(lined, RIGHT)[0] > mean(lined, [15, 20, 20, 50])[0] + 20, 'the large dark side is there');
  assert.ok(share(lined) < 0.35, `the line is nearly gone: ${share(lined)} of the step`);
  // How many columns the step from the one side to the other takes, at the slope of its steepest four.
  const wide = (frame) => {
    const row = Array.from({ length: 60 }, (_, i) => mean(frame, [50 + i, 51 + i, 20, 50])[0]);
    const steepest = Math.max(...row.slice(4).map((v, i) => v - row[i]));
    return (4 * (mean(frame, RIGHT)[0] - mean(frame, [15, 20, 20, 50])[0])) / steepest;
  };
  assert.ok(wide(later) > 1.2 * wide(first), `and it goes on blurring: ${wide(first)} columns, then ${wide(later)}`);
  // Sharpened against its surroundings: a middle grey beside a bright wall was the darker for it, and is the redder now.
  const beside = await last(made({ glow: 0 }, []), at(0, GREY));
  const redder = (part) => { const [red, , blue] = mean(beside, part); return red - blue; };
  assert.ok(redder([86, 89, 10, 50]) > redder([130, 150, 10, 50]) + 3, `beside the wall ${redder([86, 89, 10, 50])}, away from it ${redder([130, 150, 10, 50])}`);
});

test('what the lids do not cover yet is as it is without it', async () => {
  const half = [{ seconds: OPEN }, { seconds: START + 0.12 }];
  const [a, b] = [await last(WITH, half), await last(WITHOUT, half)];
  const rows = (from, to) => [a, b].map((frame) => frame.slice(from * W * 4, to * W * 4));
  assert.equal(worst(...rows(40, 50)), 0, 'the strip that is still open');
  assert.ok(worst(...rows(0, 5)) > 20, 'and under the lid it is there');
});

test('stays under the profile\'s arrive ends at arrive; and the field\'s grey is the least under the button, and not under the lids', async () => {
  const short = made({ stays: 0.5 });
  for (const [t, there] of [[0.6, true], [1.01, false]]) {
    const off = worst(await last(short, at(t)), await last(WITHOUT, at(t)));
    assert.ok(there ? off > 5 : off === 0, `${t} seconds after the lids met: ${off}`);
  }
  const least = (frame) => frame.reduce((low, v, i) => (i % 4 === 3 ? low : Math.min(low, v)), 255);
  assert.equal(least(await last(WITH, [{ seconds: OPEN, picture: DIM, eyes: button(0.25) }])), 8, 'the field at 0.03 under the button');
  assert.ok(least(await last(WITH, at(0, DIM))) < 4, 'black under the lids');
});

test('a session that goes on at another size keeps the view that was on show, and after a loss of the graphics shows none', async () => {
  const steps = [{ seconds: OPEN }, { seconds: START + 0.1 }, { seconds: DOWN + 0.1, picture: TURNED }];
  const next = { seconds: DOWN + 0.3, picture: TURNED };
  const large = await draw(WITH, [...steps, { ...next, size: [2 * W, 2 * H] }]);
  const sideOf = (from) => light(large.frames.at(-1).reduce((sum, v, i) => { const x = Math.floor(i / 4) % (2 * W); if (i % 4 !== 3 && x >= from && x < from + 80 && i < 4 * 2 * W * 100) sum[i % 4] += v / 8000; return sum; }, [0, 0, 0]));
  const same = await last(WITH, [...steps, next]);
  assert.ok(Math.abs(sideOf(40) - light(mean(same, [20, 60, 0, 50]))) < 1.5 && Math.abs(sideOf(200) - light(mean(same, [100, 140, 0, 50]))) < 1.5, 'the same view, at twice the size');
  assert.deepEqual([large.holds.at(-1), large.left], [true, 0]);

  const lost = await draw(WITH, [...steps, { ...next, lost: true }, { seconds: DOWN + 0.5, picture: TURNED }, { seconds: DOWN + SHUT + 1 }, { ...held([0.3])[0] }]);
  const plain = await frames(WITHOUT, [...steps, next, { seconds: DOWN + 0.5, picture: TURNED }]);
  assert.deepEqual([worst(lost.frames[3], plain[3]), worst(lost.frames[4], plain[4])], [0, 0], 'the plain closed picture');
  assert.deepEqual(lost.holds, [false, true, true, false, false, false, true], 'and the next time the eyes shut there is a view again');
});

test('on the page: another size keeps the view, a loss of the graphics takes no other, and another profile takes a view of its own', async () => {
  const opened = await openAndWait(browser, site, openPage, { flashing: 'made' });
  try {
    const { page } = opened;
    await page.clock.install();
    await page.evaluate(async () => {
      const { default: effect } = await import('./effects/after-images.js');
      const { create } = effect;
      window.views = { taken: 0, entered: [], letGo: 0 };
      effect.create = (...given) => {
        const one = create(...given);
        const { take, enter } = one;
        one.take = function (...args) { window.views.taken += 1; return take.apply(this, args); };
        one.enter = function (left) { const holds = enter.call(this, left); window.views.entered.push(holds); return holds; };
        return one;
      };
      const { Session } = await import('./lib/render.js');
      const { leave } = Session.prototype;
      Session.prototype.leave = function () { const left = leave.call(this); return { ...left, letGo: () => { if (left.view) window.views.letGo += 1; left.letGo(); } }; };
    });
    const lasting = { ...make([{ ...AFTER, params: { ...AFTER.params, stays: [[0, 10]] } }]), effects: [use('visual-noise', { amount: [[0, 0], [1, 0.05]] })] };
    await choosePicture(page, path.join(ROOT, 'web/scenes/room.jpg'));
    await page.waitForFunction(() => document.getElementById('play').offsetParent !== null);
    await chooseProfile(page, lasting, 'after-test.json');
    await page.locator('#intensity').waitFor({ state: 'visible' });
    await setSize(page, '640');
    await setSlider(page, '#intensity', 1);
    await page.evaluate(() => { if (document.getElementById('play').getAttribute('aria-label') === 'Play') document.getElementById('play').click(); });
    await page.waitForFunction(() => document.getElementById('play').getAttribute('aria-label') === 'Pause');
    await page.evaluate(() => document.getElementById('play').click());
    // The page's clock stands still from here, and goes on only as a frame is waited for, so that a slow machine is not past the end.
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 20000));
    const views = () => page.evaluate(() => structuredClone(window.views));
    const until = async (done) => { for (let i = 0; i < 100 && !done(await views()); i++) await page.clock.runFor(20); return views(); };
    await page.evaluate(() => { Object.assign(window.views, { taken: 0, entered: [], letGo: 0 }); document.getElementById('closed-eyes').click(); });
    assert.deepEqual(await until((v) => v.taken > 0), { taken: 1, entered: [], letGo: 0 });
    await setSize(page, '0');
    assert.deepEqual(await until((v) => v.entered.length > 0), { taken: 1, entered: [true], letGo: 0 }, 'another size: the same view');
    await page.evaluate(() => new Promise((resolve) => {
      const canvas = document.getElementById('picture');
      const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
      const next = (go) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = go; port2.postMessage(0); };
      canvas.addEventListener('webglcontextrestored', () => next(resolve), { once: true });
      canvas.addEventListener('webglcontextlost', () => next(() => ext.restoreContext()), { once: true });
      ext.loseContext();
    }));
    assert.deepEqual(await until((v) => v.entered.length > 1), { taken: 1, entered: [true, false], letGo: 0 }, 'after a loss: none');
    // The eyes open and shut again, so that a view is held, and then the profile is changed.
    await pressControl(page, '#closed-eyes');
    await page.clock.runFor(600);
    await pressControl(page, '#closed-eyes');
    assert.equal((await until((v) => v.taken > 1)).taken, 2, 'the next time the eyes shut');
    await chooseProfile(page, { ...lasting, about: 'Another.' }, 'after-test.json');
    assert.deepEqual(await until((v) => v.taken > 2), { taken: 3, entered: [true, false], letGo: 1 }, 'another profile: its own view, and the old one let go');
    assert.deepEqual(opened.problems, [], 'no console errors');
  } finally {
    await opened.page.close();
  }
});

test('in the drafts that have it the bright side is the darker one behind the lids', async () => {
  for (const [name, intensity] of [['psilocybin', 0.5], ['lsd', 0.5], ['ketamine', 0.3]]) {
    const draft = JSON.parse(fs.readFileSync(path.join(ROOT, `web/profiles/${name}-draft.json`), 'utf8'));
    assert.equal(draft.closed.effects.at(-1).effect, 'after-images', `${name}: last, so that it moves no other's seed`);
    // Without its own blinks, whose linger would lie over the button's first moment.
    const shut = await last({ ...draft, effects: draft.effects.filter((one) => one.effect !== 'blinks') }, held([0.25]), intensity);
    const [left, right] = [light(mean(shut, LEFT)), light(mean(shut, RIGHT))];
    assert.ok(left > 5 && left < right - 1 && right < 60, `${name}: ${left} on the bright side, ${right} on the dark one`);
    const [red, , blue] = mean(shut, RIGHT);
    assert.ok(red < 2 * blue, `${name}: no sheet of red: ${mean(shut, RIGHT)}`);
    if (name === 'ketamine') assert.ok(brightest(shut) <= 26 && red < 1.5 * blue, `a dim ghost with hardly any colour: ${brightest(shut)}, ${mean(shut, RIGHT)}`);
  }
});
