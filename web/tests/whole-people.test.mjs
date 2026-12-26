// People who are whole (FX-105): `apparitions` and lib/people.js, for the owner's word that these hallucinations look and feel like reality.
//   - At a level of the draft held still nobody is half there but in the 0.3 seconds of their own coming or going, or while they walk in or out
//     beyond the frame's edge: 200 versions at 0.6, 0.7, 0.85 and 1.
//   - As the level goes from 0 to 1, stays and goes back, 10 seconds each as on the page, and as a hand moves it between 0.7 and 1, 30 frames a second, over 200 versions, version 128 among them (160 until DR-25: with blinks 15 seconds apart more of them go behind the lids), nobody comes or goes
//     in one frame before open eyes, for whatever reason: their weight, their time, or a walk or a stay that the level would have changed. They take
//     0.3 seconds and two frames at the most, one way. Behind shut lids it is at once. A frame after a jump back in time, and a paused one drawn again,
//     has everybody at the end of their way. At intensity 0 the frame is the input at once.
//   - Two people never stand in one place, though the slider is moved down a few seconds before they come: 200 versions, three such moves and none.
//   - Of two people the nearer is drawn last, so that the other passes behind: every frame of 200 versions with two on show.
//   - Where `people` falls to 0 from one frame to the next, whoever was on show still takes 0.3 seconds; and after frames for which the effect is off
//     they begin from nothing, slowly at first.
//   - Where the page opens the draft, its course has somebody there after the first blink in all but a few versions: 128 of them.
//   - Each frame of a walk is all but a whole person: over one stride in 64 frames, 459 pixels tall, none of the six has over 40 pixels loose from their body.
//   - A walk glides: at the pace the page gives, the front of the leg that is planted never goes back by more than 4 pixels from a frame to the next.
//
// Every version takes its own spread of the draft's values, as a visitor's does. The tests of who is there draw nothing: the effect runs with a stand-in for
// the graphics card and the real sheets, and what it would draw is read. Broken to prove it: docs/reports/FX-105.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { versionSeed } from '../lib/seed.js';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/deliriants-draft.json'), 'utf8'));
const placeOf = (name) => DRAFT.effects.findIndex((e) => e.effect === name);
const seedsOf = (version) => ({ version, people: versionSeed(version, placeOf('apparitions'), 'apparitions'), blinks: versionSeed(version, placeOf('blinks'), 'blinks') });
const FRAME = 1 / 30;
const QUICK = 0.3;

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(180000);
  await ready(session.page);
  await session.page.evaluate(async (draft) => {
    const people = await import('./lib/people.js');
    const { default: apparitions, seen, stayOf, thereAt, hazeShare, weightOf } = await import('./effects/apparitions.js');
    const { default: blinks } = await import('./effects/blinks.js');
    const { versioned } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const modules = (await import('./effects/index.js')).default;
    const [effects, sounds] = await Promise.all(['effects.json', 'sound-effects.json'].map(async (file) => (await fetch(file)).json()));
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const drafts = new Map();
    const draftOf = (version) => {
      if (!drafts.has(version)) drafts.set(version, versioned(draft, version, catalogue, () => true, 'deliriants-draft', sounds));
      return drafts.get(version);
    };
    await people.ready(['walk', 'stand']);
    const curveAt = (written, x) => {
      const points = written.curve ?? written;
      const i = points.findIndex(([at]) => at >= x);
      if (i < 0) return points.at(-1)[1];
      if (i === 0) return points[0][1];
      const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    };
    /** A version's own values of an effect at a level. */
    const valuesAt = (version, name, level) => ({
      ...Object.fromEntries((name === 'blinks' ? [] : apparitions.params).map((p) => [p.name, p.default])),
      ...Object.fromEntries(Object.entries(draftOf(version).effects.find((e) => e.effect === name).params).map(([key, written]) => [key, curveAt(written, level)])),
    });
    /** How tall the person of a sheet is, 1 for a man. */
    window.tallOf = (sheet) => people.TALL[people.WHO.findIndex((who) => sheet.startsWith(`${who}-`))];
    window.weightFor = (version, p, level) => weightOf(valuesAt(version, 'apparitions', level).people, p);
    /** A graphics card that draws nothing: every picture is an even grey, and `passes` is told of each drawing. */
    window.noCard = (passes = () => {}) => ({
      gl: { texParameteri() {}, deleteTexture() {} }, generation: 0, lost: false, frame: 1, shown: 0,
      program: (name) => name, pass: (p) => passes(p), release() {}, upload() {},
      create: (width, height) => ({ width, height }), acquire: (width, height) => ({ width, height }),
      readFloats: (t) => new Float32Array(4 * t.width * t.height).fill(0.4), readback: (t) => new Uint8Array(4 * t.width * t.height).fill(170),
    });
    /**
     * Plays frames of [seconds, level, repeat, set] through the draft's people and blinks alone, each as { shut, people }. `set` is where the slider stands, which
     * is what the page times the blinks by: along a course it is the level the course goes to, and under a hand it is the level. Of each person: `own`, how much of them is there by
     * their own coming, going and walk at these values, and `apart`, how much of them their walk in or out or the haze alone would show, so that `share / apart`
     * is how far they are there. Where neither has a strength the effect only watches, as it does on the page.
     */
    window.playPeople = ({ seeds, frames, width = 640, height = 360, every = null }) => {
      const gpu = window.noCard();
      const [effect, lids] = [apparitions.create(gpu, { seed: seeds.people }), blinks.create(gpu, { seed: seeds.blinks })];
      const [input, output] = [{ width, height }, { width, height }];
      const told = frames.map(([seconds, level, repeat = false, set = level]) => {
        const lidsAt = (at) => valuesAt(seeds.version, 'blinks', at);
        const [values, own] = [valuesAt(seeds.version, 'apparitions', level), { ...lidsAt(set), closed: lidsAt(level).closed, ...(every ? { every: every(set) } : {}) }]; // the draft's own rhythm but where a test moves it
        const info = { seconds, repeat };
        const shuts = (from, to) => lids.shutsOf(own, info, from, to);
        const shut = shuts(seconds, seconds)?.length ? 1 : Math.min(lids.shutOf(own, info).shut, 0.99); // 1 where they are fully shut, and only there
        const job = { input, source: input, output, values, info: { ...info, shut, shuts }, width, height };
        if (!(values.people > 0) && !(values.things > 0)) { effect.observe(job); return { shut, people: [] }; }
        effect.apply(job);
        return { shut, people: seen.people.map((d) => {
          const stay = d.walks ? null : stayOf(d.e, shuts(seconds, seconds) ? shuts : null);
          const apart = d.walks ? d.crossing.share : hazeShare(d.come);
          return { key: d.key, walks: d.walks, sheet: d.sheet, p: d.e.p, share: d.share, apart, own: stay ? thereAt(stay, seconds) : apart, at: { x: d.x, y: d.y, size: d.size, loop: d.loop, facing: d.facing, slim: d.slim, longer: d.longer } };
        }) };
      });
      effect.dispose();
      return told;
    };
  }, DRAFT);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('at a level held still nobody is half there but for the 0.3 seconds of a coming or a going, or as they walk in or out', async () => {
  const versions = Array.from({ length: 200 }, (_, version) => seedsOf(version));
  const got = await session.page.evaluate((versions) => {
    const found = {};
    for (const level of [0.6, 0.7, 0.85, 1]) {
      const at = found[level] = { people: 0, half: 0, wrong: [] };
      // Every half second from another moment in each version: at a level held still a frame does not depend on those before it.
      for (const seeds of versions) window.playPeople({ seeds, frames: Array.from({ length: 58 }, (_, i) => [0.5 * (i + (seeds.version % 25) / 25), level]) }).forEach(({ people }, i) => {
        for (const p of people) {
          at.people += 1;
          if (!(p.share > 0.02 && p.share < 0.98)) continue;
          at.half += 1;
          if (!p.sheet || Math.abs(p.share - p.own) > 1e-9) at.wrong.push([seeds.version, i, p]); // half by anything but their own way in or out, which `stayOf` and the walk give QUICK and 0.4 seconds
        }
      });
    }
    return found;
  }, versions);
  for (const [level, { people, half, wrong }] of Object.entries(got)) {
    console.log(`# at ${level}: ${(people / 200 / 58).toFixed(2)} people on show in the mean, ${half} of ${people} on their own way in or out`);
    assert.ok(people > 1000, `${people} people at ${level}`);
    assert.deepEqual(wrong.slice(0, 3), [], `${wrong.length} are half there at ${level}`);
    assert.ok(half < 0.05 * people, `${half} of ${people} at ${level}`);
  }
});

test('as the level moves nobody comes or goes in one frame before open eyes, whatever the reason, and each takes 0.3 seconds, one way; behind shut lids, after a jump back and on a paused frame it is at once', async () => {
  const versions = Array.from({ length: 200 }, (_, version) => seedsOf(version));
  const got = await session.page.evaluate(({ versions, frame, quick }) => {
    // The page's own course, and a hand on the slider: from 1 to 0.7 and back every 4 seconds, with blinks that come sooner at 0.7, as another
    // profile's may: the lids are then open at a moment somebody was to go behind them.
    const courses = [(t) => Math.min(t / 10, 1, (30 - t) / 10), (t) => (Math.floor(t / 4) % 2 ? 0.7 : 1)];
    const most = (1.5 * frame) / quick; // of a fade that is slow at both ends
    const tally = { came: 0, went: 0, byLevel: 0, behind: 0, longest: 0, jumps: 0, wrong: [] };
    for (const [course, levelAt] of courses.entries()) for (const seeds of versions) {
      const wrong = (...what) => tally.wrong.push([course, seeds.version, ...what]);
      const frames = Array.from({ length: 901 }, (_, i) => [i * frame, levelAt(i * frame), false, course ? levelAt(i * frame) : 1]);
      const every = course ? (level) => (level < 0.9 ? 10.5 : 15) : undefined; // the draft's own 15 at the top
      const told = window.playPeople({ seeds, frames, every });
      const ways = new Map(); // who is on the way -> since when, and which way
      let midway = null;
      for (let i = 1; i < told.length; i++) {
        const [before, here] = [told[i - 1], told[i]].map(({ people }) => new Map(people.map((p) => [p.key, p])));
        for (const key of new Set([...before.keys(), ...here.keys()])) {
          const [old, now] = [before.get(key), here.get(key)];
          const { x, size } = (now ?? old).at;
          if (Math.max(-x, x - 640) > 0.22 * size || (now ?? old).apart < 0.1) { ways.delete(key); continue; } // outside the frame, or the haze has them all but gone
          const [was, is] = [old ? old.share / old.apart : 0, now ? now.share / now.apart : 0];
          if (!(old && now) && (now ?? old).apart < 0.5) { ways.delete(key); continue; } // in or out by those
          const { shut } = told[i];
          if (shut === 1) {
            // Under a hand on the slider the lids may shut over somebody's own 0.3 seconds.
            if (course === 0 && is > 1e-6 && is < 1 - 1e-6) wrong(i, key, 'on the way behind shut lids', is);
            if (was !== is) tally.behind += 1;
            ways.delete(key);
            continue;
          }
          if (Math.abs(is - was) > most + 1e-6) wrong(i, key, 'in one frame before open eyes', was, is);
          const [on, wasOn] = [i, i - 1].map((k) => window.weightFor(seeds.version, (now ?? old).p, frames[k][1]) > 0);
          if (wasOn && !on && was === 1 && !(is < 1)) wrong(i, key, 'does not begin to go as their weight reaches 0');
          if (Math.abs(is - was) < 1e-9) { ways.delete(key); if (is > 1e-6 && is < 1 - 1e-6) wrong(i, key, 'stays half there', is); continue; }
          const up = is > was;
          if (course === 0 && ways.has(key) && ways.get(key).up !== up && on === wasOn) wrong(i, key, 'turned back', was, is);
          if (!ways.has(key) || ways.get(key).up !== up) { ways.set(key, { from: i, up }); tally[up ? 'came' : 'went'] += 1; if (on !== wasOn) tally.byLevel += 1; }
          const took = (i - ways.get(key).from + 1) * frame;
          tally.longest = Math.max(tally.longest, took);
          if (took > quick + 2 * frame) wrong(i, key, 'still on the way', took, is);
          if (on !== wasOn || !on) { if (is > 0.2 && is < 0.8) midway ??= i; }
        }
      }
      if (midway === null || tally.jumps >= 20) continue;
      // Back, after the whole course, to a moment at which somebody was on the way by the level; and that moment drawn again, paused.
      tally.jumps += 1;
      const paused = [frames[midway][0], frames[midway][1], true, frames[midway][3]];
      for (const again of [[...frames, frames[midway]], [...frames.slice(0, midway + 1), paused]]) {
        for (const p of window.playPeople({ seeds, frames: again, every }).at(-1).people) if (!(window.weightFor(seeds.version, p.p, frames[midway][1]) > 0)) wrong(midway, p.key, 'not at the end of their way', p.share);
      }
    }
    return tally;
  }, { versions, frame: FRAME, quick: QUICK });
  console.log(`# before open eyes ${got.came} came and ${got.went} went, ${got.byLevel} of them by their weight, in ${got.longest.toFixed(3)} seconds at the most, and ${got.behind} behind the lids; ${got.jumps} jumps back`);
  assert.deepEqual(got.wrong.slice(0, 5), [], `${got.wrong.length} faults`);
  assert.ok(got.came >= 100 && got.went >= 100 && got.byLevel >= 50 && got.behind >= 50 && got.jumps >= 10, JSON.stringify(got));
});

test('two people never stand in one place, though the slider is moved down as they are about to come', async () => {
  const versions = Array.from({ length: 200 }, (_, version) => seedsOf(version));
  const got = await session.page.evaluate((versions) => {
    const tally = { together: 0, frames: 0, one: [] };
    // How long the lids stay shut goes by the slider, so a hand on it moves the middle of a shut, at which one goes and the next come: whoever is on show
    // then keeps the old middle, and may still be there for a moment as two come at the new one. Those two must stand clear of each other.
    for (const seeds of versions) for (const [from, to, at] of [[1, 1, 26], [1, 0.8, 26], [1, 0.9, 26], [1, 0.7, 40]]) {
      const frames = Array.from({ length: 4 * 14 }, (_, i) => at - 2 + i / 4).map((seconds) => [seconds, seconds < at ? from : to]);
      let apart = 0;
      for (const { shut, people } of window.playPeople({ seeds, frames })) {
        const stand = people.filter((p) => !p.walks && p.share > 0.3);
        if (shut === 1 || stand.length < 2) continue;
        tally.together += 1;
        for (const [i, a] of stand.entries()) for (const b of stand.slice(0, i)) if (Math.abs(a.at.x - b.at.x) < 0.15 * Math.max(a.at.size, b.at.size)) apart += 1;
      }
      tally.frames += apart;
      if (apart > 1) tally.one.push([seeds.version, from, to, at, apart]); // quarters of a second, before open eyes
    }
    return tally;
  }, versions);
  console.log(`# two stand together in ${got.together} frames, and in one place in ${got.frames}`);
  assert.deepEqual(got.one.slice(0, 5), [], `${got.one.length} times two people stand in one place`);
  assert.ok(got.together >= 500, JSON.stringify(got));
});

test('of two people the nearer is drawn last, so that whoever is farther off passes behind', async () => {
  const got = await session.page.evaluate((versions) => {
    const tally = { two: 0, over: 0, wrong: [] };
    for (const seeds of versions) {
      const frames = Array.from({ length: 4 * 24 }, (_, i) => [4 + i / 4, 1]);
      window.playPeople({ seeds, frames }).forEach(({ people }, i) => {
        for (const [k, b] of people.entries()) for (const a of people.slice(0, k)) {
          tally.two += 1;
          // How far each one is goes by the size, but for the women, who are drawn 0.95 as tall as a man standing where they do.
          const [first, second] = [a, b].map((p) => p.at.size / window.tallOf(p.sheet));
          if (Math.abs(a.at.x - b.at.x) < 0.15 * (a.at.size + b.at.size)) tally.over += 1;
          if (first > second + 0.01) tally.wrong.push([seeds.version, frames[i][0], first, second]);
        }
      });
    }
    return tally;
  }, Array.from({ length: 200 }, (_, version) => seedsOf(version)));
  console.log(`# two are on show in ${got.two} frames, and over one another in ${got.over}`);
  assert.deepEqual(got.wrong.slice(0, 5), [], `${got.wrong.length} frames of ${got.two} have the farther one in front`);
  assert.ok(got.over >= 50, JSON.stringify(got));
});

test('where people falls to 0 in a frame whoever is on show still takes 0.3 seconds, and after frames for which the effect is off they begin from nothing, slowly', async () => {
  const versions = Array.from({ length: 60 }, (_, version) => seedsOf(version));
  const got = await session.page.evaluate(({ versions, frame, quick }) => {
    const slow = (x) => x * x * (3 - 2 * x);
    const much = (told, key) => { const p = told.people.find((q) => q.key === key); return p ? p.share / p.apart : 0; };
    const tally = { fell: 0, rose: 0, wrong: [] };
    for (const seeds of versions) for (const at of [4, 13, 24]) {
      // 0.5 is where the draft has nobody and still has the effect on, for its chair; at 0.3 it is off.
      const levels = [1, 1, ...Array(10).fill(0.5), ...Array(3).fill(0.3), 1, 1];
      const play = (list) => window.playPeople({ seeds, frames: list.map((level, i) => [at + i * frame, level]) });
      const told = play(levels);
      // Off at once, with people on show, and on again: they begin from nothing too.
      const cut = play([1, 1, 0.3, 0.3, 1]);
      if (told.some(({ shut }) => shut > 0)) continue;
      for (const p of told[1].people) {
        if (p.share !== 1 || (p.walks && Math.abs(p.at.x - 320) > 160)) continue; // a walker near the side may be out of the frame by then
        tally.fell += 1;
        for (let k = 1; k <= 10; k++) { const want = slow(Math.max(1 - (k * frame) / quick, 0)); if (Math.abs(much(told[1 + k], p.key) - want) > 1e-6) tally.wrong.push([seeds.version, at, p.key, `${k} frames after`, much(told[1 + k], p.key), want]); }
        if (!told.at(-1).people.some((q) => q.key === p.key && q.apart === 1)) continue;
        tally.rose += 1;
        if (Math.abs(much(cut[4], p.key) - slow(frame / quick)) > 1e-6) tally.wrong.push([seeds.version, at, p.key, 'after the effect was cut off', much(cut[4], p.key)]);
        for (const k of [1, 2]) if (Math.abs(much(told[14 + k], p.key) - slow((k * frame) / quick)) > 1e-6) tally.wrong.push([seeds.version, at, p.key, `${k} frames after it was off`, much(told[14 + k], p.key)]);
      }
    }
    return tally;
  }, { versions, frame: FRAME, quick: QUICK });
  assert.deepEqual(got.wrong.slice(0, 5), [], `${got.wrong.length} faults`);
  assert.ok(got.fell >= 30 && got.rose >= 30, JSON.stringify(got));
});

test('where the page opens the draft somebody is there with the eyes open after the first blink, in all but a few versions', async () => {
  const versions = Array.from({ length: 128 }, (_, version) => seedsOf(version));
  const seconds = await session.page.evaluate(({ versions, opens }) => versions.map((seeds) => {
    // The page's course: 10 seconds up, 10 at the top and 10 down, a fifth of a second a frame. The first blink is over by 12 seconds.
    const frames = Array.from({ length: 115 }, (_, i) => 0.2 * i).map((t) => [t, opens * Math.min(t / 10, 1, (30 - t) / 10), false, opens]);
    return window.playPeople({ seeds, frames }).filter(({ shut, people }, i) => frames[i][0] > 11 && shut < 0.5 && people.some((p) => p.share > 0.5)).length / 5;
  }), { versions, opens: DRAFT.opens });
  const without = seconds.filter((x) => x < 0.5).length;
  console.log(`# nobody in ${without} of 128 versions; ${[...seconds].sort((a, b) => a - b)[64].toFixed(1)} seconds with somebody in the middle one`);
  assert.ok(without <= 5, `nobody is there after the first blink in ${without} of 128 versions`);
});

test('on the way down the frame at intensity 0 is the input, whoever was there a frame before', async () => {
  const got = await session.page.evaluate(async (draft) => {
    const { seen } = await import('./effects/apparitions.js');
    const profile = { ...draft, sound: [], effects: draft.effects.filter((e) => ['apparitions', 'blinks'].includes(e.effect)) };
    delete profile.closed;
    const image = new ImageData(new Uint8ClampedArray(4 * 96 * 54).map((_, k) => (k % 4 === 3 ? 255 : 160)), 96, 54);
    const clip = window.sensorium.clip(profile, { allowFlicker: true });
    try {
      await clip.ready();
      const differs = (level, seconds) => clip.frame(image, level, {}, { seconds }).data.reduce((n, v, k) => n + (v !== image.data[k] ? 1 : 0), 0);
      return [differs(1, 5), seen.people.length, differs(0, 5 + 1 / 30), differs(0, 5 + 2 / 30)];
    } finally { clip.dispose(); }
  }, DRAFT);
  assert.ok(got[0] > 500 && got[1] > 0, `${got}`);
  assert.deepEqual(got.slice(2), [0, 0]);
});

test('each frame of a walk is all but a whole person: over a stride in 64 frames none of the six has over 40 pixels loose from their body', async () => {
  const names = await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const people = await import('./lib/people.js');
    const [W, H] = [480, 500];
    const gpu = createGpu(document.createElement('canvas'));
    const crowd = people.createPeople(gpu);
    const flat = (level) => { const t = gpu.acquire(W, H, 'rgba8'); gpu.upload(t, W, H, new Uint8Array(4 * W * H).map((_, i) => (i % 4 === 3 ? 255 : level))); return t; };
    const [dark, grey, white, target] = [flat(0), flat(150), flat(255), gpu.acquire(W, H, 'rgba8')];
    const lit = crowd.lightOf(grey);
    /** The pixels at least half covered that hang together with none of the largest piece, and how many pieces they are. */
    window.looseAt = (name, i) => {
      const [light, black] = [white, dark].map((image) => { crowd.draw({ image, ground: grey, target, lit, name, x: W / 2, y: 20 + 0.2 * 459, size: 459, loop: i / 64 }); return gpu.readback(target).slice(); });
      const left = new Uint8Array(W * H).map((_, k) => (light[4 * k + 1] - black[4 * k + 1] < 128 ? 1 : 0));
      const sizes = [];
      for (let k = 0; k < W * H; k++) {
        if (!left[k]) continue;
        const next = [k];
        let size = 0;
        left[k] = 0;
        while (next.length) {
          const at = next.pop();
          size += 1;
          const [x, y] = [at % W, Math.floor(at / W)];
          for (let j = Math.max(y - 1, 0); j <= Math.min(y + 1, H - 1); j++) for (let l = Math.max(x - 1, 0); l <= Math.min(x + 1, W - 1); l++) if (left[j * W + l]) { left[j * W + l] = 0; next.push(j * W + l); }
        }
        sizes.push(size);
      }
      const largest = Math.max(...sizes);
      return { pieces: sizes.length - 1, loose: sizes.reduce((a, b) => a + b, 0) - largest, largest };
    };
    return Object.keys(people.SHEETS).filter((name) => name.endsWith('-walk'));
  });
  assert.equal(names.length, 6);
  for (const name of names) {
    const all = [];
    for (let from = 0; from < 64; from += 16) all.push(...await session.page.evaluate(({ name, from }) => Array.from({ length: 16 }, (_, i) => window.looseAt(name, from + i)), { name, from }));
    const most = (key) => Math.max(...all.map((f) => f[key]));
    console.log(`# ${name}: at most ${most('pieces')} loose pieces and ${most('loose')} loose pixels in a frame`);
    assert.ok(Math.min(...all.map((f) => f.largest)) > 15000, `${name} is not there`);
    assert.ok(most('loose') <= 40, `${name}: ${most('loose')} loose pixels in frame ${all.findIndex((f) => f.loose === most('loose'))} of 64`);
  }
});

test('a walk glides: at the pace the page gives, the front of the planted leg never goes back by more than 4 pixels from a frame to the next', async () => {
  const got = await session.page.evaluate(async ({ seeds }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const people = await import('./lib/people.js');
    // Version 23 in a frame of 960 by 540, from 6 seconds of the course on (until DR-25 moved who comes when, version 1 from 21.6), 60 frames a second: somebody walks across to the right.
    const told = window.playPeople({ seeds, width: 960, height: 540, frames: Array.from({ length: 100 }, (_, i) => [6 + i / 60, 1]) });
    const walk = told.map(({ people: all }) => all.find((p) => p.walks)).filter(Boolean);
    const [W, H] = [480, 540];
    const gpu = createGpu(document.createElement('canvas'));
    const crowd = people.createPeople(gpu);
    const flat = (level) => { const t = gpu.acquire(W, H, 'rgba8'); gpu.upload(t, W, H, new Uint8Array(4 * W * H).map((_, i) => (i % 4 === 3 ? 255 : level))); return t; };
    const [dark, white, target] = [flat(0), flat(255), gpu.acquire(W, H, 'rgba8')];
    const lit = crowd.lightOf(white);
    // The knee and the upper shin: how far on the body reaches in each row, where half a pixel's cover would be, in pixels of the page's frame. The planted leg is the one in front until the other passes.
    const fronts = walk.map(({ sheet, at }) => {
      const moved = Math.floor(at.x) - 240;
      const [light, black] = [white, dark].map((image) => { crowd.draw({ image, ground: white, target, lit, name: sheet, ...at, x: at.x - moved }); return gpu.readback(target).slice(); });
      const open = (y, i) => { const k = 4 * (y * W + (at.facing > 0 ? W - 1 - i : i)) + 1; return light[k] - black[k]; }; // 255 where nobody is, from the side they walk to
      return [450, 480].map((y) => { for (let i = 1; i < W; i++) if (open(y, i) < 128) return at.facing * moved - i - (128 - open(y, i)) / Math.max(open(y, i) - open(y, i - 1), -255); return null; });
    });
    const back = [0, 1].map((row) => Math.max(...fronts.slice(1).map((f, i) => fronts[i][row] - f[row])));
    return { frames: walk.length, back, gone: fronts.at(-1)[1] - fronts[0][1], seconds: 1 / (60 * (walk[1].at.loop - walk[0].at.loop)) };
  }, { seeds: seedsOf(23) });
  console.log(`# a stride in ${got.seconds.toFixed(2)} seconds, ${got.frames} frames: the front of the legs goes back by ${got.back.map((b) => b.toFixed(1)).join(' and ')} pixels at the most, at the knee and the shin`);
  assert.ok(got.frames === 100 && got.gone > 200 && got.seconds > 1.5, JSON.stringify(got));
  assert.ok(Math.max(...got.back) <= 4, JSON.stringify(got));
});

test('no console errors or failed requests while the people were drawn', () => {
  assert.deepEqual(session.problems, []);
});
