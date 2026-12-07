// FX-60: the wheel at the top of the DMT draft takes more than one form (web/effects/geometry.js, a page prototype): the
// pods, eyes, petals or tiles, drawn for each stay with the wheel from the place seed by the world's shares. Checked here:
// the draws follow each world's shares and every form is drawn in at least two worlds (check 1), the forms come only with
// drawn stays and a change of form alone is a change of place (check 2), and each form's frame differs from the same
// stay drawn as the pods while two frames of the same seed are the same (check 3). With `places` 0 and in the draft at 0.8
// the pixels are today's: geometry-worlds.test.mjs holds that against geometry-places-before.mjs. Every figure the code
// uses is guessed; these tests say only that the code does what the order asks. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder } from './support.mjs';
import { ready, samePixels, pictureArgs } from './pagetools.mjs';
import { placeAt, placesOf, staysOf, worldOf, stayCountOf, changeKind, wheelFormOf, WORLDS, WHEEL_FORMS, PLACE_STREAM } from '../effects/geometry.js';
import { grainHash } from '../lib/hash.js';

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('geometry-forms');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  const file = path.join(folder, 'scene.png');
  uv(['sensorium', 'synth', 'scene', file]);
  pictures.scene = { file, ...readPng(file) };
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

// ---- check 1: the shares ----

test('FX-60: over seeds 1 to 200 each world\'s wheel stays follow its shares of the forms within 0.08, and every form is drawn in at least two worlds', () => {
  const counts = Object.fromEntries(WORLDS.map((w) => [w.name, [0, 0, 0, 0]]));
  for (let seed = 1; seed <= 200; seed++) {
    const list = placesOf(seed, 1, 30);
    assert.equal(list[0].wheelForm ?? 0, 0, `seed ${seed}: stay 0 is not the pods`);
    for (let n = 1; n < list.length; n++) {
      if (list[n].who >= 2) {
        assert.equal(list[n].wheelForm, 0, `seed ${seed}, stay ${n}: a hall stay with a wheel form`);
        continue;
      }
      counts[worldOf(seed).name][list[n].wheelForm] += 1;
    }
  }
  console.log(Object.entries(counts).map(([name, c]) => `${name}: ${c.map((k, i) => `${WHEEL_FORMS[i]} ${k}`).join(', ')}`).join('\n'));
  for (const world of WORLDS) {
    const c = counts[world.name];
    const total = c.reduce((a, b) => a + b, 0);
    assert.ok(total > 100, `the ${world.name} world has only ${total} wheel stays`);
    world.forms.forEach((share, i) => assert.ok(Math.abs(c[i] / total - share) <= 0.08, `${world.name}: ${c[i]} of ${total} wheel stays are ${WHEEL_FORMS[i]}, against a share of ${share}`));
  }
  WHEEL_FORMS.forEach((name, i) => {
    const drawnIn = WORLDS.filter((w) => counts[w.name][i] > 0).map((w) => w.name);
    assert.ok(drawnIn.length >= 2, `${name} is drawn in ${drawnIn.length} worlds: ${drawnIn}`);
  });
  // A draw at the end of the range, and no world, give a form with a share, and the pods.
  for (const world of WORLDS) assert.ok(world.forms[wheelFormOf(1 - 1e-12, world)] > 0);
  assert.equal(wheelFormOf(0.7, null), 0);
});

// ---- check 2: where the forms come ----

test('FX-60: before the hold the wheel is the pods; below places 1 a stay whose who was not drawn is the pods, and the forms arrive with places', () => {
  let other = 0;
  for (let seed = 1; seed <= 200; seed++) {
    assert.equal(placeAt({ places: 1, visits: 14 }, { sinceTop: -3, topLasts: 84 }, seed).place.wheelForm ?? 0, 0, `seed ${seed}: before the hold`);
    // Whether stay n's who is drawn: the draw placesOf makes on stream 4400, under places.
    const whoDrawn = (n, places) => grainHash(n, 0, 0, seed, PLACE_STREAM) / 4294967296 < places;
    for (const places of [0.25, 0.5]) {
      const list = placesOf(seed, places, 12);
      assert.equal(list[0].wheelForm ?? 0, 0, `seed ${seed}, places ${places}: stay 0 is not the pods`);
      for (let n = 1; n < 12; n++) {
        if (!whoDrawn(n, places)) assert.equal(list[n].wheelForm, 0, `seed ${seed}, places ${places}, stay ${n}: a form in a stay whose who was not drawn`);
        if (list[n].wheelForm !== 0) other += 1;
      }
    }
  }
  assert.ok(other > 100, `only ${other} stays below places 1 have a form other than the pods`);
  // More of them as places rises.
  const share = (places) => {
    let k = 0;
    for (let seed = 1; seed <= 200; seed++) k += placesOf(seed, places, 12).filter((p) => p.wheelForm !== 0).length;
    return k;
  };
  assert.ok(share(0.25) < share(0.5) && share(0.5) < share(1), `forms other than the pods: ${share(0.25)}, ${share(0.5)}, ${share(1)}`);
});

test('FX-60: two neighbouring stays that differ only in the wheel\'s form are a change of place, with the world\'s cover', () => {
  // Below places 1 a drawn stay can be followed by a stay that keeps today's turn with the same who: the wheel in a
  // form, then the plain wheel.
  let checked = 0;
  for (let seed = 1; seed <= 400 && checked < 6; seed++) {
    const list = placesOf(seed, 0.5, 12);
    for (let n = 1; n < 12; n++) {
      const [a, b] = [list[n - 1], list[n]];
      const same = a.who === b.who && a.factor === b.factor && a.form === b.form && a.inwardSign === b.inwardSign && a.turnSign === b.turnSign;
      if (!same || (a.wheelForm ?? 0) === (b.wheelForm ?? 0)) continue;
      const kind = changeKind(seed, n, worldOf(seed));
      // Each stay lasts visits (14) seconds with no topLasts; the cover is 1.2 seconds, a dissolve's ease twice that.
      const middle = placeAt({ places: 0.5, visits: 14 }, { sinceTop: 14 * n + (kind === 'dissolve' ? 1.2 : 0.6) }, seed);
      assert.equal(middle.kind, kind);
      if (kind === 'dissolve') assert.ok(middle.other && Math.abs(middle.mix - 0.5) < 1e-9, `seed ${seed}, stay ${n}: no dissolve between two forms`);
      else assert.equal(middle.cover, 1, `seed ${seed}, stay ${n}: a change of form alone is not covered`);
      checked += 1;
      break;
    }
  }
  assert.ok(checked >= 3, `only ${checked} seeds up to 400 have neighbours that differ only in form`);
});

// ---- check 3: the frames ----

const TOP = { amount: 1, takeover: 1, form: 1, folds: 12, glow: 1.4, neon: 1, wheel: 1, face: 1, shine: 1.1, nest: 3, morph: 1, restyle: 1, visits: 14, burst: 0.6, places: 1, hall: 1 };

/** A profile of geometry alone: its strengths rise from 0 at intensity 0 to their value at 1, the rest hold. */
function geometryProfile(values) {
  const STRENGTH = ['amount', 'takeover', 'bloom', 'neon', 'face', 'wheel'];
  const params = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [[0, STRENGTH.includes(k) ? 0 : v], [1, v]]]));
  return { format: 1, name: 'made-for-a-test', class: 'test', about: 'x', effects: [{ effect: 'geometry', standing: 'guessed', source: 'x', params }] };
}

/**
 * Geometry alone drawn by the page's API at a stay of the top, as RGB. With `forced` a whole number, every pass of
 * geometry's drawing has its `uWheelForm` set to it, by a wrapper round the GPU: the module is not changed.
 */
function draw(values, seconds, seed, sinceTop, forced = null) {
  return session.page.evaluate(async ({ picture, profile, seconds, seed, sinceTop, forced }) => {
    window.fx60apis ??= {};
    const key = String(forced);
    if (!window.fx60apis[key]) {
      const { createApi } = await import('./lib/api.js');
      const { createGpu } = await import('./lib/gpu.js');
      const modules = (await import('./effects/index.js')).default.map((m) =>
        m.name === 'geometry' && forced !== null
          ? { ...m, create: (gpu, options) => m.create({ ...gpu, pass: (p) => gpu.pass('uWheelForm' in (p.uniforms ?? {}) ? { ...p, uniforms: { ...p.uniforms, uWheelForm: forced } } : p) }, options) }
          : m,
      );
      const effects = await (await fetch('effects.json')).json();
      window.fx60apis[key] = createApi({ effects, modules, gpu: createGpu(document.createElement('canvas')) });
    }
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const out = await window.fx60apis[key].public.render(new ImageData(bytes, picture.width, picture.height), profile, 1, undefined, { allowFlicker: true, seconds, seeds: [seed], sinceTop, topLasts: 84 });
    const rgb = [];
    for (let k = 0; k < out.data.length; k += 4) rgb.push(out.data[k], out.data[k + 1], out.data[k + 2]);
    return { width: out.width, height: out.height, rgb };
  }, { picture: pictureArgs(pictures.scene), profile: geometryProfile(values), seconds, seed, sinceTop, forced });
}

/** The mean absolute difference of two frames over every channel, in levels. */
function meanDifference(a, b) {
  let total = 0;
  for (let k = 0; k < a.rgb.length; k++) total += Math.abs(a.rgb[k] - b.rgb[k]);
  return total / a.rgb.length;
}

for (const [form, name] of WHEEL_FORMS.entries()) {
  if (form === 0) continue;
  test(`FX-60: a stay of the wheel in ${name} differs from the same stay drawn as the pods by more than 10 levels, and draws the same frame twice`, async () => {
    // The first seed with a stay of the wheel alone in this form, at the middle of that stay.
    let found = null;
    for (let seed = 1; seed < 400 && !found; seed++) {
      const count = stayCountOf(14, 84, worldOf(seed));
      const lengths = staysOf(seed, 1, count, 84);
      const list = placesOf(seed, 1, count);
      const n = list.findIndex((place) => place.who === 0 && place.wheelForm === form);
      if (n > 0) found = { seed, n, middle: lengths.slice(0, n).reduce((a, b) => a + b, 0) + lengths[n] / 2 };
    }
    assert.ok(found, `no seed up to 399 has a stay of the wheel in ${name}`);
    assert.equal(placeAt(TOP, { sinceTop: found.middle, topLasts: 84 }, found.seed).place.wheelForm, form);
    const seconds = 30;
    const drawn = await draw(TOP, seconds, found.seed, found.middle);
    const pods = await draw(TOP, seconds, found.seed, found.middle, 0);
    const forced = await draw(TOP, seconds, found.seed, found.middle, form);
    const difference = meanDifference(drawn, pods);
    console.log(`${name}: seed ${found.seed} (${worldOf(found.seed).name}), stay ${found.n}: ${difference.toFixed(1)} levels from the pods`);
    assert.ok(difference > 10, `${name} differs from the pods by only ${difference.toFixed(1)} levels on average`);
    // The form drawn by the place is the form forced, and the same seed draws the same frame again.
    samePixels(drawn, forced, `the stay in ${name} is not the frame with ${name} forced`);
    samePixels(await draw(TOP, seconds, found.seed, found.middle), drawn, `two frames of ${name} at the same seed and time differ`);
  });
}

test('no console errors or failed requests while the wheel\'s forms were drawn', () => {
  assert.deepEqual(session.problems, []);
});
