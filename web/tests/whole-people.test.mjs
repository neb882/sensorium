// People who are whole (FX-105): `apparitions` and lib/people.js, for the owner's word that these hallucinations look and feel like reality.
//   - At a level of the draft held still nobody is half there but in the 0.3 seconds of their own coming or going, or while they walk in or out
//     beyond the frame's edge: 200 versions at 0.6, 0.7, 0.85 and 1.
//   - As the level goes from 0 to 1 and back, 10 seconds each way at 30 frames a second, over 40 versions, each who comes or goes by it begins when their own weight
//     leaves or reaches 0, takes 0.3 seconds and two frames at the most, goes only one way, and is seen on the way where the lids are open. A frame after a jump back in
//     time, and a paused one drawn again, has everybody at the end of their way. At intensity 0 the frame is the input at once.
//   - Each frame of a walk is a whole person: over one stride in 64 frames, 459 pixels tall, none of the six has over 20 pixels loose from their body.
//   - No picture of a walk is on show for longer than 0.055 seconds, and all of them come in their order.
//
// The first two and the last draw nothing: the effect runs with a stand-in for the graphics card and the real sheets, and what it would draw is read. Broken to
// prove it: docs/reports/FX-105.md.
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
    await people.ready(['walk', 'stand']);
    const curveAt = (written, x) => {
      const points = written.curve ?? written;
      const i = points.findIndex(([at]) => at >= x);
      if (i < 0) return points.at(-1)[1];
      if (i === 0) return points[0][1];
      const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    };
    /** The draft's own values of an effect at a level. */
    const valuesAt = (name, level) => ({
      ...Object.fromEntries((name === 'blinks' ? [] : apparitions.params).map((p) => [p.name, p.default])),
      ...Object.fromEntries(Object.entries(draft.effects.find((e) => e.effect === name).params).map(([key, written]) => [key, curveAt(written, level)])),
    });
    window.weightFor = (p, level) => weightOf(valuesAt('apparitions', level).people, p);
    /** A graphics card that draws nothing: every picture is an even grey, and `passes` is told of each drawing. */
    window.noCard = (passes = () => {}) => ({
      gl: { texParameteri() {}, deleteTexture() {} }, generation: 0, lost: false, frame: 1, shown: 0,
      program: (name) => name, pass: (p) => passes(p), release() {}, upload() {},
      create: (width, height) => ({ width, height }), acquire: (width, height) => ({ width, height }),
      readFloats: (t) => new Float32Array(4 * t.width * t.height).fill(0.4), readback: (t) => new Uint8Array(4 * t.width * t.height).fill(170),
    });
    /** Plays frames of [seconds, level, repeat] through the draft's people and blinks alone; each as { shut, people: [{ key, weight, share, own }] }, `own` how much of them is there by their own coming, going and walk. */
    window.playPeople = ({ seeds, frames }) => {
      const gpu = window.noCard();
      const [effect, lids] = [apparitions.create(gpu, { seed: seeds.people }), blinks.create(gpu, { seed: seeds.blinks })];
      const [input, output] = [{ width: 640, height: 360 }, { width: 640, height: 360 }];
      const told = frames.map(([seconds, level, repeat = false]) => {
        const [values, own] = [valuesAt('apparitions', level), valuesAt('blinks', level)];
        const info = { seconds, repeat };
        const { shut } = lids.shutOf(own, info);
        const shuts = (from, to) => lids.shutsOf(own, info, from, to);
        effect.apply({ input, source: input, output, values, info: { ...info, shut, shuts }, width: 640, height: 360 });
        return { shut, people: seen.people.map((d) => {
          const stay = d.walks ? null : stayOf(d.e, shuts(seconds, seconds) ? shuts : null);
          return { key: d.key, walks: d.walks, sheet: Boolean(d.sheet), p: d.e.p, share: d.share, own: d.walks ? d.crossing.share : stay ? thereAt(stay, seconds) : hazeShare(d.come) };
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

test('as the level moves each comes or goes in 0.3 seconds from when their weight leaves or reaches 0, one way, and a jump back or a paused frame has the end state at once', async () => {
  const versions = Array.from({ length: 40 }, (_, version) => seedsOf(version));
  const got = await session.page.evaluate(({ versions, frame, quick }) => {
    const levelAt = (t) => (t <= 10 ? t / 10 : Math.max((20 - t) / 10, 0));
    const tally = { came: 0, went: 0, behind: 0, longest: 0, jumps: 0, wrong: [] };
    for (const seeds of versions) {
      const wrong = (...what) => tally.wrong.push([seeds.version, ...what]);
      const frames = Array.from({ length: 601 }, (_, i) => [i * frame, levelAt(i * frame)]);
      const told = window.playPeople({ seeds, frames });
      const [flips, last] = [new Map(), new Map()]; // when somebody's weight left or reached 0, and how much of them was there at the frame before
      let midway = null;
      for (let i = 1; i < told.length; i++) {
        const [before, here] = [told[i - 1], told[i]].map(({ people }) => new Map(people.map((p) => [p.key, p])));
        const open = told[i].shut < 0.999;
        for (const key of new Set([...before.keys(), ...here.keys()])) {
          const person = here.get(key) ?? before.get(key);
          const [was, on] = [frames[i - 1], frames[i]].map(([, level]) => window.weightFor(person.p, level) > 0);
          if (was !== on) flips.set(key, i);
          // Whoever is not there and was not wholly in by their own time may have gone by it.
          if (here.has(key) ? here.get(key).own < 0.02 : before.get(key).own < 1) { last.delete(key); continue; }
          if (!here.has(key) && on) { last.delete(key); continue; } // their own time was up, or was moved behind them as the lids' times move with the level
          const much = here.has(key) ? person.share / person.own : 0;
          const gone = (i - (flips.get(key) ?? -Infinity)) * frame; // seconds since
          const end = on ? 1 : 0;
          if (Math.abs(much - end) > 1e-6) {
            if (gone > quick + frame) wrong(i, key, 'on the way', gone, much);
            tally.longest = Math.max(tally.longest, gone + frame); // from the frame before the first on the way
            if (much > 0.2 && much < 0.8) midway ??= i;
          }
          if (was !== on) {
            if (open && !(much > 0 && much < 1)) wrong(i, key, 'in one frame before open eyes');
            if (open) tally[on ? 'came' : 'went'] += 1; else tally.behind += 1;
          } else if (last.has(key) && (much - last.get(key)) * (on ? 1 : -1) < -1e-6) wrong(i, key, 'turned back', last.get(key), much);
          last.set(key, much);
        }
      }
      if (midway === null) continue;
      // Back, after the whole course, to a moment at which somebody was on the way; and that moment drawn again, paused.
      tally.jumps += 1;
      const paused = [...frames[midway], true];
      for (const again of [[...frames, frames[midway]], [...frames.slice(0, midway + 1), paused]]) {
        for (const p of window.playPeople({ seeds, frames: again }).at(-1).people) if (!(window.weightFor(p.p, frames[midway][1]) > 0) || Math.abs(p.share - p.own) > 1e-9) wrong(midway, p.key, 'not at the end of their way', p.share);
      }
    }
    return tally;
  }, { versions, frame: FRAME, quick: QUICK });
  console.log(`# ${got.came} came and ${got.went} went by the level before open eyes, in ${got.longest.toFixed(3)} seconds at the most, and ${got.behind} behind the lids; ${got.jumps} jumps back`);
  assert.deepEqual(got.wrong.slice(0, 5), [], `${got.wrong.length} faults`);
  assert.ok(got.came >= 10 && got.went >= 5 && got.jumps >= 10, JSON.stringify(got));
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

test('each frame of a walk is a whole person: over a stride in 64 frames none of the six has over 20 pixels loose from their body', async () => {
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
    assert.ok(most('loose') <= 20, `${name}: ${most('loose')} loose pixels in frame ${all.findIndex((f) => f.loose === most('loose'))} of 64`);
  }
});

test('no picture of a walk is on show for longer than 0.055 seconds, and they come in their order', async () => {
  const got = await session.page.evaluate(async () => {
    const people = await import('./lib/people.js');
    const all = {};
    let drawn = null;
    const crowd = people.createPeople(window.noCard((p) => { if (p.uniforms?.uFrames) drawn = p.uniforms; }));
    for (const [name, sheet] of Object.entries(people.SHEETS).filter(([key]) => key.endsWith('-walk'))) {
      const [step, shown] = [1 / 960, []];
      for (let t = 0; t < 2 * sheet.seconds; t += step) {
        crowd.draw({ image: null, ground: null, target: null, lit: {}, name, x: 0, y: 0, size: 100, loop: t / sheet.seconds });
        const picture = drawn.uBetween > 0 ? `${drawn.uFrames[0]} ${drawn.uBetween}` : drawn.uFrames[0];
        if (shown.at(-1)?.picture === picture) shown.at(-1).held += step; else shown.push({ picture, held: step });
      }
      all[name] = { longest: Math.max(...shown.map((s) => s.held)), order: shown.map((s) => s.picture), frames: sheet.frames };
    }
    return all;
  });
  for (const [name, { longest, order, frames }] of Object.entries(got)) {
    console.log(`# ${name}: a picture is on show for ${longest.toFixed(4)} seconds at the most`);
    assert.ok(longest <= 0.055, `${name}: ${longest} seconds`);
    order.forEach((picture, i) => assert.equal(picture, i % frames, `${name}, the ${i}th on show`));
  }
});

test('no console errors or failed requests while the people were drawn', () => {
  assert.deepEqual(session.problems, []);
});
