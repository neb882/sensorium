// The LSD draft is sharp out to the frame's border, and whole behind closed eyes from the middle of the slider (FX-107). Drawn with the
// draft itself, version 0 to 4, small, on pictures made here:
//   1. on a flat grey wall at 1 the lines in the outer third of the frame are single: red and blue lie on one another at least three
//      times as well as they do with the fringe laid over the pattern, as it was. Broken to prove it: `chromatic-aberration` put
//      back after `drifting`;
//   2. behind closed eyes at 0.5 the forms stand over nearly the whole frame at half or more of what they are at 1. Broken to prove it: the
//      point at 0.5 taken out of the curve of `closed-forms`, and 0.6 there in place of 0.65.
// Nothing here is shown to a person, and nothing here says that the draft is like the real thing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';

const DRAFT = JSON.parse(fs.readFileSync(path.join(WEB, 'profiles/lsd-draft.json'), 'utf8'));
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

test('at 1 the lines on a grey wall are single near the border, and not a red and a blue one', async () => {
  const over = structuredClone(DRAFT);
  const [fringe] = over.effects.splice(over.effects.findIndex((use) => use.effect === 'chromatic-aberration'), 1);
  over.effects.splice(over.effects.findIndex((use) => use.effect === 'drifting') + 1, 0, fringe);
  const apart = [];
  for (const profile of [DRAFT, over]) {
    apart.push(await session.page.evaluate(async (profile) => {
      const [width, height] = [640, 360];
      const grey = new ImageData(new Uint8ClampedArray(width * height * 4).map((_, i) => (i % 4 === 3 ? 255 : 120)), width, height);
      const { data } = await window.sensorium.render(grey, profile, 1, {}, { allowFlicker: true, seconds: 15, version: 0 });
      // A line is where green, which no fringe moves, stands 6 levels from its mean over the 11 by 11 pixels about it.
      let sum = 0, count = 0;
      for (let y = 5; y < height - 5; y++) for (let x = 5; x < width - 5; x++) {
        if (Math.hypot(x - width / 2, y - height / 2) < Math.hypot(width, height) / 3) continue;
        let mean = 0;
        for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) mean += data[((y + v) * width + x + u) * 4 + 1] / 121;
        const k = (y * width + x) * 4;
        if (Math.abs(data[k + 1] - mean) < 6) continue;
        count++;
        sum += Math.abs(data[k] - data[k + 2]);
      }
      return { count, mean: sum / count };
    }, profile));
  }
  const [now, laidOver] = apart;
  const told = `red and blue are ${now.mean.toFixed(1)} levels apart on ${now.count} pixels of lines, and ${laidOver.mean.toFixed(1)} on ${laidOver.count} with the fringe over the pattern`;
  console.log(told);
  assert.ok(now.count > 5000 && laidOver.count > 5000, `too few lines to judge by: ${told}`);
  assert.ok(now.mean <= laidOver.mean / 3, told);
});

test('behind closed eyes at 0.5 the forms stand whole: little of the frame is under half of what it is at 1', async () => {
  const shares = [];
  for (let version = 0; version < 5; version++) {
    shares.push(await session.page.evaluate(async ({ profile, version }) => {
      const [width, height] = [320, 180];
      const grey = new ImageData(new Uint8ClampedArray(width * height * 4).map((_, i) => (i % 4 === 3 ? 255 : 128)), width, height);
      const none = structuredClone(profile);
      none.closed.effects.find((use) => use.effect === 'closed-forms').params.amount = [[0, 0]];
      const draw = async (list, level) => (await window.sensorium.render(grey, list, level, {}, { allowFlicker: true, seconds: 17, version, eyes: { p: 1, since: 3, seconds: 17 } })).data;
      const forms = [];
      for (const level of [0.5, 1]) { const [a, b] = [await draw(profile, level), await draw(none, level)]; forms.push((k) => Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2])); }
      let under = 0;
      for (let k = 0; k < width * height * 4; k += 4) under += forms[0](k) < 0.5 * forms[1](k);
      return under / (width * height);
    }, { profile: DRAFT, version }));
  }
  const told = shares.map((share) => share.toFixed(3)).join(', ');
  console.log(`the share of the frame under half, versions 0 to 4: ${told}`);
  // With 0.65 at 0.5 the draft draws 0.001 to 0.011, with 0.6 it draws 0.004 to 0.021, and before FX-107 it drew 0.045 to 0.104.
  shares.forEach((share, version) => assert.ok(share <= 0.015, `version ${version}: ${told}`));
});
test('no console errors while the draft was drawn', () => {
  assert.deepEqual(session.problems, []);
});
