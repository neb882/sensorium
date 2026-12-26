// How one place behind closed eyes becomes the next (DR-25): `pastOf`, `pastAt` and the change of web/effects/internal-hallucination.js. The view goes past
// something near and dark, and the next place is behind it.
//   - No double exposure: in frames all through a change, in a blink's spell and the button's, the first change and a later one, over a photo and between two
//     places, each pixel clear of the dark thing's soft edges is the one place's or the other's as it was drawn alone, moved, and never a mixture. Those two are
//     what was on show just before the change and what is just after it. The dark thing itself has at most 0.7 of the mean light of the two.
//   - It fits a blink: over 512 spells it is over before the lids begin to open, at 0.7 and at 1.
//   - Nobody twice: over versions 0 to 63, upright and wide, in blinks and with the button, nobody is in both places of a change.
//   - What it is: from the street, the shop, the hillside and a cold flat scene a trunk, whose edges waver by 0.005 to 0.019 of the width; from the other places, the
//     room, a grey picture of any light and a nearly black one with a camera's noise a door frame, whose edges are straight. As a camera pans over a cold room it stays what it is.
//   - No black: in every frame looked at the mean light is at least half of the darker place's, over versions 0 to 31.
//   - It varies: over versions 0 to 31 it comes from both sides, and the widths spread over 0.15 of the frame at least.
//   - Neither picture's own end is ever in view.
//   - A frame in a change takes no more passes of the graphics card over the whole frame than it did with the dissolve before.
//
// Broken to prove it: docs/reports/DR-25.md.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { draftAt } from './scenetools.mjs';
import { valuesOf } from '../lib/profile.js';
import { versionSeed } from '../lib/seed.js';
import { CHANGE, PLACES, WAVE, changeAt, changeLasts, pastAt, pastOf, placeOf, planOf } from '../effects/internal-hallucination.js';

const seedOf = (version) => versionSeed(version, 0, 'closed internal-hallucination');
const PRESSED = 1000000;
const VERSIONS = Array.from({ length: 32 }, (_, version) => version);

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  session.page.setDefaultTimeout(110000);
  await ready(session.page);
  await session.page.evaluate(async () => {
    const { createGpu } = await import('./lib/gpu.js');
    const real = createGpu(document.createElement('canvas'));
    const pictures = new Map();
    const pictureOf = async (scene, W, H) => {
      const key = `${scene} ${W} ${H}`;
      if (!pictures.has(key)) {
        const context = new OffscreenCanvas(W, H).getContext('2d');
        const [name, tint, at] = scene.split(' '); // a picture, its red and blue made more or less, and how far a camera has panned over it, in parts of the frame
        if (name === 'noise') {
          const data = new Uint8ClampedArray(4 * W * H);
          let s = 1;
          for (let i = 0; i < data.length; i++) { s = (s * 16807) % 2147483647; const a = s / 2147483647; s = (s * 16807) % 2147483647; data[i] = i % 4 === 3 ? 255 : 2 + 5 * Math.sqrt(-2 * Math.log(a)) * Math.cos((6.2831853 * s) / 2147483647); }
          pictures.set(key, data);
          return data;
        }
        if (name.startsWith('#')) { context.fillStyle = name; context.fillRect(0, 0, W, H); } else {
          const image = await createImageBitmap(await (await fetch(`./scenes/${name}.jpg`)).blob());
          if (at) context.drawImage(image, -Number(at) * W, 0, 1.25 * W, 1.25 * H); else context.drawImage(image, 0, 0, W, H);
        }
        const { data } = context.getImageData(0, 0, W, H);
        if (tint) tint.split(',').forEach((by, c) => { for (let i = c; i < data.length; i += 4) data[i] *= Number(by); });
        pictures.set(key, data);
      }
      return pictures.get(key);
    };
    const mean = (f) => { let sum = 0; for (let i = 0; i < f.length; i += 4) sum += 0.2126 * f[i] + 0.7152 * f[i + 1] + 0.0722 * f[i + 2]; return (4 * sum) / f.length; };
    /** Draws frames { spell, t } of the effect of `module`, each as { passes, light, before, next, out }, the last four of its change alone. */
    window.changes = async ({ module = './effects/internal-hallucination.js', scene = 'hillside', seed, frames, W = 320, H = 180, whole = false }) => {
      const effect = await import(module);
      await effect.ready();
      const programs = new Map();
      let caught = null;
      let passes = 0;
      let what = null;
      const gpu = new Proxy(real, { get(target, name) {
        if (name === 'program') return (key, ...rest) => { const made = target.program(key, ...rest); programs.set(made, key); return made; };
        if (name !== 'pass') return target[name];
        return (job) => {
          target.pass(job);
          if (job.target?.width === W) passes += 1;
          if (programs.get(job.program) === 'internal-hallucination/past') { caught = [job.inputs.uImage, job.inputs.uNext, job.target].map((t) => target.readFloats(t)); what = { asked: job.uniforms.uTrunk, share: target.readFloats(job.inputs.uBands)[4 * 2], tone: job.uniforms.uTone }; }
        };
      } });
      const [input, output] = [0, 1].map(() => real.acquire(W, H, 'rgba8'));
      const made = effect.default.create(gpu, { seed });
      const found = [];
      for (const { spell, t, scene: of = scene } of frames) {
        real.upload(input, W, H, await pictureOf(of, W, H));
        [caught, passes, what] = [null, 0, null];
        made.apply({ input, output, values: { amount: 1, things: 0 }, info: { seconds: t, repeat: false, spell, shutFor: t, scene: input, waited: true }, width: W, height: H });
        const shown = real.readback(output);
        found.push({ passes, light: caught?.map(mean) ?? null, caught, shown, what });
      }
      made.dispose();
      for (const t of [input, output]) real.release(t);
      return whole ? found : found.map(({ passes: n, light, what }) => ({ passes: n, light, what }));
    };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('in every frame of a change each part is of the one place or the other, whole, and never of both', async () => {
  const jobs = [[0, 0, 1], [3, 1, 1], [39, PRESSED, 1], [0, PRESSED, 2], [3, PRESSED + 1, 3], [39, 2, 1]].map(([version, spell, n]) => {
    const seed = seedOf(version);
    const from = changeAt(seed, spell, n);
    const goes = [0.002, 0.2, 0.35, 0.5, 0.65, 0.8, 0.998];
    const by = pastOf(seed, spell, n);
    return { words: `version ${version}, spell ${spell}, change ${n}`, seed, side: by.side, frames: [from - 0.001, ...goes.map((g) => from + g * changeLasts(spell)), from + changeLasts(spell) + 0.001].map((t) => ({ spell, t })), at: goes.map((g) => pastAt(by, g, 0)), waved: goes.map((g) => pastAt(by, g, WAVE)) };
  });
  const got = await session.page.evaluate(async (all) => {
    const [W, H] = [320, 180];
    const out = [];
    for (const { seed, side, frames, at, waved } of all) {
      const drawn = await window.changes({ seed, frames, whole: true });
      // What is on show before and after is each of the two alone.
      const shownAs = (floats, bytes) => { let sum = 0; for (let i = 0; i < bytes.length; i += 4) for (let c = 0; c < 3; c++) sum += Math.abs(255 * Math.min(Math.max(floats[i + c], 0), 1) - bytes[i + c]); return sum / (0.75 * bytes.length); };
      const ends = [shownAs(drawn[1].caught[0], drawn[0].shown), shownAs(drawn.at(-2).caught[1], drawn.at(-1).shown)];
      // How light the dark thing is, clear of its edges, over the mean light of the two.
      const post = waved.map((place, k) => {
        let [sum, n] = [0, 0];
        const [a, b, f] = drawn[k + 1].caught;
        for (let x = 0; x < W; x++) { const p = side < 0 ? 1 - (x + 0.5) / W : (x + 0.5) / W; if (p > place.left + place.soft && p < place.right - place.soft) for (let y = 0; y < H; y++) { sum += f[4 * (y * W + x) + 1]; n += 1; } }
        const green = (g) => { let all = 0; for (let i = 1; i < g.length; i += 4) all += g[i]; return (4 * all) / g.length; };
        return n > 0 ? sum / n / (0.5 * (green(a) + green(b))) : 0;
      });
      let [clear, wrong, worst, sides] = [0, 0, 0, [0, 0]];
      const wrongAt = (places) => {
        const tally = { clear: 0, wrong: 0, worst: 0, sides: [0, 0] };
        places.forEach((place, k) => {
          const [before, next, seen] = drawn[k + 1].caught;
          for (let x = 0; x < W; x++) {
            const p = side < 0 ? 1 - (x + 0.5) / W : (x + 0.5) / W;
            const old = p < place.left - place.soft;
            if (!old && !(p > place.right + place.soft)) continue;
            const from = old ? p + place.before : p - place.after;
            const u = Math.min(Math.max((side < 0 ? 1 - from : from) * W - 0.5, 0), W - 1);
            const [a, f] = [Math.min(Math.floor(u), W - 2), u - Math.min(Math.floor(u), W - 2)];
            for (let y = 0; y < H; y += 3) {
              tally.clear += 1;
              tally.sides[old ? 0 : 1] += 1;
              let off = 0;
              for (let c = 0; c < 3; c++) { const i = 4 * (y * W + a) + c; const picture = old ? before : next; off = Math.max(off, Math.abs(picture[i] * (1 - f) + picture[i + 4] * f - seen[4 * (y * W + x) + c])); }
              tally.worst = Math.max(tally.worst, 255 * off);
              if (255 * off > 2) tally.wrong += 1;
            }
          }
        });
        return tally;
      };
      // A door frame or a trunk, whose places differ by how far its edges waver.
      ({ clear, wrong, worst, sides } = [at, waved].map(wrongAt).reduce((a, b) => (b.wrong < a.wrong ? b : a)));
      out.push({ clear, wrong, worst, sides, ends, post: Math.max(...post) });
    }
    return out;
  }, jobs);
  got.forEach((g, i) => {
    console.log(`# ${jobs[i].words}: ${g.clear} pixels clear of it, the most off ${g.worst.toFixed(2)} levels; it has ${g.post.toFixed(2)} of their light at most; before and after ${g.ends.map((e) => e.toFixed(2)).join(' and ')}`);
    assert.equal(g.wrong, 0, `${jobs[i].words}: ${g.wrong} of ${g.clear} pixels are of neither place alone, by up to ${g.worst} levels`);
    assert.ok(g.post > 0.05 && g.post <= 0.7, `${jobs[i].words}: the dark thing has ${g.post} of the light of the two`);
    assert.ok(g.sides.every((n) => n > 0.2 * g.clear), `${jobs[i].words}: ${g.sides}`);
    assert.ok(g.ends.every((e) => e < 3), `${jobs[i].words}: what the change is made of is not what is on show: ${g.ends}`);
  });
});

test('nobody is in both places of a change, upright and wide, in blinks and with the button', () => {
  let both = 0;
  for (const [W, H] of [[390, 844], [640, 360]]) for (let version = 0; version < 64; version++) for (const spell of [0, 1, 2, 3, PRESSED, PRESSED + 1, PRESSED + 2]) for (const n of [1, 2, 3, 4]) {
    const seed = seedOf(version);
    // Who is there is the same all through a change.
    const { who, whoLast } = planOf(seed, spell, changeAt(seed, spell, n) + 0.5 * changeLasts(spell), W, H);
    if (!who || !whoLast) continue;
    both += 1;
    assert.notEqual(who.person.who, whoLast.person.who, `version ${version}, spell ${spell}, change ${n}, ${W} by ${H}`);
  }
  assert.ok(both > 1000, `${both} changes with somebody in both`);
});

/** The change from the viewer's own scene in spell 0 of a version, at parts of its way. */
const ownChange = (version, goes, scene) => ({ seed: seedOf(version), frames: goes.map((g) => ({ spell: 0, t: changeAt(seedOf(version), 0, 1) + g * CHANGE, scene })), W: 160, H: 90 });

test('what goes by is a trunk from outdoors and a door frame from indoors, and a nearly black or a grey picture is indoors', async () => {
  const scenes = { hillside: 1, '#99b3cc': 1, room: 0, '#050505': 0, '#333333': 0, '#cccccc': 0, noise: 0 };
  const got = await session.page.evaluate(async (jobs) => { const out = []; for (const job of jobs) out.push((await window.changes(job))[0].what); return out; }, Object.keys(scenes).map((scene) => ownChange(0, [0.5], scene)));
  Object.values(scenes).forEach((share, i) => { assert.equal(got[i].asked, -1); assert.ok(Math.abs(got[i].share - share) < 1e-3, `${Object.keys(scenes)[i]}: ${got[i].share} of a trunk`); });
  // From the eight places it is known.
  const from = new Map();
  for (let version = 0; from.size < PLACES.length; version++) { const seed = seedOf(version); const { name } = PLACES[placeOf(seed, PRESSED, 1)]; if (!from.has(name)) from.set(name, { seed, frames: [{ spell: PRESSED, t: changeAt(seed, PRESSED, 2) + 1.5 }], W: 160, H: 90 }); }
  const asked = await session.page.evaluate(async (jobs) => { const out = []; for (const job of jobs) out.push((await window.changes(job))[0].what.asked); return out; }, [...from.values()]);
  assert.deepEqual([...from.keys()].filter((_, i) => asked[i] === 1).sort(), ['shop', 'street']);
  assert.ok(asked.every((a) => a === 0 || a === 1));
});

test('a trunk\'s edges waver a little, and a door frame\'s are straight', async () => {
  const goes = [0.42, 0.5];
  const versions = VERSIONS.slice(0, 8);
  const spread = await session.page.evaluate(async (jobs) => {
    const out = [];
    for (const { place, ...job } of jobs) for (const [k, { caught: [before, , seen] }] of (await window.changes({ ...job, W: 320, H: 180, whole: true })).entries()) {
      // The scene is flat, so that the edge toward it is where half its light is left: in each row, but where somebody stands.
      const [W, H] = [320, 180];
      const { left, soft } = place.at[k];
      const edges = [];
      for (let y = 0; y < H; y++) {
        const light = (p) => { const x = Math.min(Math.max(Math.floor((place.side < 0 ? 1 - p : p) * W), 0), W - 1); return seen[4 * (y * W + x) + 1]; };
        const open = light(left - soft - 0.01);
        const inside = light(left + soft + 0.02);
        for (let p = left - soft - 0.01; p < left + soft + 0.02; p += 0.25 / W) if (light(p) < 0.5 * (open + inside)) { edges.push(p); break; }
      }
      edges.sort((a, b) => a - b);
      out.push(edges[Math.floor(0.95 * edges.length)] - edges[Math.floor(0.05 * edges.length)]);
    }
    return out;
  }, ['#99b3cc', '#cccccc'].flatMap((scene) => versions.map((version) => { const by = pastOf(seedOf(version), 0, 1); return { ...ownChange(version, goes, scene), place: { side: by.side, at: goes.map((g) => pastAt(by, g, WAVE)) } }; })));
  const half = spread.length / 2;
  const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  const [trunk, post] = [middle(spread.slice(0, half)), middle(spread.slice(half))];
  console.log(`# the edges waver by ${trunk.toFixed(4)} of the width for a trunk, ${post.toFixed(4)} for a door frame`);
  assert.ok(trunk >= 0.005 && trunk <= 0.019, `${trunk}`);
  assert.ok(post <= 0.004, `${post}`);
});

test('as a camera pans over a cold room what goes by stays what it is', async () => {
  for (const tint of ['0.9,1,1.1', '0.75,1,1.1']) {
    const goes = Array.from({ length: 49 }, (_, i) => 0.002 + (0.996 * i) / 48);
    const job = ownChange(0, goes, 'room');
    job.frames.forEach((f, i) => { f.scene = `room ${tint} ${(0.25 * i) / 48}`; });
    const shares = (await session.page.evaluate((given) => window.changes(given), job)).map(({ what }) => what.share);
    const most = Math.max(...shares.slice(1).map((s, i) => Math.abs(s - shares[i])));
    console.log(`# a room of ${tint}: a trunk's share from ${Math.min(...shares).toFixed(2)} to ${Math.max(...shares).toFixed(2)}, by ${most.toFixed(3)} a frame at the most`);
    assert.ok(most <= 0.06, `${tint}: ${most}`);
  }
});

test('no frame of a change is black: each has half the light of the darker place at the least', async () => {
  let least = Infinity;
  for (const scene of ['hillside', 'room']) {
    const got = await session.page.evaluate(async ({ scene: on, jobs }) => {
      const out = [];
      for (const job of jobs) out.push(...(await window.changes({ ...job, scene: on, W: 160, H: 90 })).map(({ light }) => light[2] / Math.min(light[0], light[1])));
      return out;
    }, { scene, jobs: VERSIONS.map((version) => { const seed = seedOf(version); const n = scene === 'room' ? 2 : 1; return { seed, frames: [0.3, 0.42, 0.5, 0.58, 0.7].map((g) => ({ spell: PRESSED * (version % 2), t: changeAt(seed, PRESSED * (version % 2), n) + g * changeLasts(PRESSED * (version % 2)) })) }; }) });
    least = Math.min(least, ...got);
  }
  console.log(`# the darkest frame has ${least.toFixed(2)} of the light of the darker place`);
  assert.ok(least >= 0.5, `${least}`);
});

test('it is over before the lids begin to open, in all of 512 blinks at 0.7 and at 1', () => {
  const blinks = draftAt('deliriants').effects.find((use) => use.effect.name === 'blinks');
  for (const level of [0.5, 0.7, 1]) {
    const { shut } = valuesOf(blinks, level, {}, 0, level);
    const fits = Array.from({ length: 256 }, (_, version) => [0, 1].filter((spell) => changeAt(seedOf(version), spell, 1) + changeLasts(spell) <= shut).length).reduce((a, b) => a + b);
    console.log(`# at ${level} the lids are shut for ${shut.toFixed(1)} s, and the change fits in ${fits} of 512`);
    if (level > 0.5) assert.equal(fits, 512, `at ${level}`);
  }
  assert.deepEqual([changeLasts(0), changeLasts(7), changeLasts(PRESSED), changeLasts(PRESSED + 3)], [CHANGE, CHANGE, 3, 3]);
});

test('it comes from both sides and is of many widths, and neither picture\'s end is in view', () => {
  for (const spell of [0, PRESSED]) {
    const all = VERSIONS.map((version) => pastOf(seedOf(version), spell, 1));
    assert.ok([-1, 1].every((side) => all.filter((p) => p.side === side).length >= 6));
    const wide = all.map((p) => p.wide);
    assert.ok(Math.max(...wide) - Math.min(...wide) >= 0.15 && Math.min(...wide) >= 0.2 && Math.max(...wide) <= 0.4, `${Math.min(...wide)} to ${Math.max(...wide)}`);
    for (const by of all) for (const wave of [0, WAVE]) for (let gone = 0; gone <= 1; gone += 0.01) {
      const { left, right, soft, before: old, after: next } = pastAt(by, gone, wave);
      if (left + soft > 0) assert.ok(Math.min(left + soft, 1) + old <= 1 + 1e-9, `the end of the first at ${gone}`);
      if (right - soft < 1) assert.ok(Math.max(right - soft, 0) - next >= -1e-9, `the end of the second at ${gone}`);
    }
    for (const by of all) assert.deepEqual([pastAt(by, 0).before, pastAt(by, 1).after].map((x) => Math.abs(x) < 1e-9), [true, true], 'it begins and ends with a picture where it stands');
  }
});

test('a frame in a change is no more work than with the dissolve', async () => {
  const seed = seedOf(39);
  const frames = [{ spell: 0, t: changeAt(seed, 0, 1) + 1 }];
  const [now] = await session.page.evaluate((job) => window.changes(job), { seed, frames });
  const [then] = await session.page.evaluate((job) => window.changes(job), { seed, frames, module: './tests/things-before-closed.mjs' });
  assert.ok(now.passes > 3 && now.passes <= then.passes, `${now.passes} passes over the frame, ${then.passes} before`);
});

test('no console errors or failed requests while the changes were drawn', () => assert.deepEqual(session.problems, []));
