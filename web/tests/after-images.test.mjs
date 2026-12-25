// FX-101: the view that stays as the lids come down (`after-images`). This file proves, on a picture of 160 by 90 that is bright on
// the left and dark on the right, with a red and a green patch of nearly the same light, and against the same profile without it:
// as the lids meet the bright side is the darker one, and the red patch has turned green and the green one red; the closed picture
// comes in the dark part first; after `stays`, and with the eyes open, every frame is what it was without it, and there is no jump
// as it ends; the view is taken as the lids begin to move and held, whatever goes on behind them; a dark view leaves next to
// nothing; at intensity 0 it does nothing; the same frames twice are the same; the button does as the lids do; a press and a blink
// that overlap, in either order, keep one view, and what is behind the lids afterwards is what it was without it; a press let go
// early leaves no jump; a frame reached by a jump into a spell shows the view of its own moment, and so does a new press; nothing
// is held once the eyes are open, after the session is given up, or by a session made when it is over; and in the three drafts
// that have it the bright side is the darker one. Broken to prove it: docs/reports/FX-101.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { Schedule, floorGap } from '../effects/blinks.js';
import { defaultSeed } from '../lib/seed.js';

const W = 160, H = 90;
const CLOSE = 0.3, SHUT = 5, STAYS = 2.5;
const BRIGHT = 0, TURNED = 1, DIM = 2; // the pictures: as said above, its sides changed about, and at 0.12 of its light

const use = (effect, params) => ({ effect, standing: 'guessed', source: 'test', params });
const full = [[0, 0], [0.1, 1]];
const BLINKS = use('blinks', { closed: full, every: [[0, 8]], uneven: [[0, 0]], close: [[0, CLOSE]], shut: [[0, SHUT]], lids: [[0, 1]] });
const FORMS = use('closed-forms', { amount: full });
const AFTER = use('after-images', { amount: full, glow: full, stays: [[0, STAYS]], melt: [[0, 0]], parts: [[0, 1]] });
const make = (list, linger = 0) => ({ format: 1, name: 'after-test', class: 'test', about: 'For a test.', effects: [BLINKS], closed: { light: 0.03, arrive: 1, linger, effects: list } });
const WITH = make([FORMS, AFTER]), WITHOUT = make([FORMS]);

// One blink of the schedule: the lids begin to come down at START and meet at DOWN.
const schedule = new Schedule(defaultSeed(0, 'blinks'));
const [, START] = schedule.event(6, 8, 0, floorGap(CLOSE, SHUT), -(CLOSE + SHUT));
const DOWN = START + CLOSE;
const OPEN = START - 2; // a time with the eyes open

let site, browser, page;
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
    const picture = (turned, share) => {
      const data = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          let colour = (x < W / 2) !== turned ? [225, 225, 225] : [30, 30, 30];
          if (y > 60 && x > 20 && x < 60) colour = [200, 40, 40];
          if (y > 60 && x > 100 && x < 140) colour = [40, 84, 40];
          data.set([...colour.map((v) => v * share), 255], (y * W + x) * 4);
        }
      }
      return new ImageData(data, W, H);
    };
    const pictures = [picture(false, 1), picture(true, 1), picture(false, 0.12)];
    /** One session's frames. A step is { seconds, picture, eyes }. Gives each frame, whether a view is held after it, and the textures not given back at the end. */
    window.drawSteps = (profile, steps, intensity) => {
      const parsed = api.parse(profile);
      const before = out;
      const session = new Session(renderer, W, H, parsed.effects.map((one) => one.effect), [], parsed.closed);
      const frames = [], holds = [];
      try {
        steps.forEach(({ seconds, picture = 0, eyes = null }, index) => {
          const closing = { closedValues: closedValues(parsed, intensity, seconds), light: closedLight(parsed, intensity) };
          const drawn = session.frame(pictures[picture], profileValues(parsed, intensity, {}, seconds), { index, seconds, repeat: false }, { ...closing, eyes, intensity });
          frames.push(Array.from(drawn.data));
          holds.push(session.closedSession.instances.some((instance) => instance.holds === true));
        });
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
  assert.equal(top((await last(WITHOUT, upTo(0))).map((v, i) => (i % 4 === 3 ? 0 : v))), 0, 'without it the lids meet on black');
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
  assert.ok(top(rest.at(-1).map((v, i) => (i % 4 === 3 ? 0 : v))) <= 14, 'far darker than the view was');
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

test('in the drafts that have it the bright side is the darker one behind the lids', async () => {
  for (const [name, intensity] of [['psilocybin', 0.5], ['lsd', 0.5], ['ketamine', 0.3]]) {
    const draft = JSON.parse(fs.readFileSync(path.join(ROOT, `web/profiles/${name}-draft.json`), 'utf8'));
    assert.equal(draft.closed.effects.at(-1).effect, 'after-images', `${name}: last, so that it moves no other's seed`);
    const shut = await last(draft, held([0.25]), intensity);
    const [left, right] = [light(mean(shut, LEFT)), light(mean(shut, RIGHT))];
    assert.ok(left > 5 && left < right - 1 && right < 60, `${name}: ${left} on the bright side, ${right} on the dark one`);
  }
});
