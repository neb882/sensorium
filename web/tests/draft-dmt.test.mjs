// The DMT draft in the page (AU-07b, FX-34): the copy of docs/drafts/dmt-23.json, with recursion (FX-28, feathered by
// FX-34) and the kaleidoscope (FX-29). drafttools.mjs's tests (it can be chosen and is drawn at 1, and the page's flash counter over the test video),
// and the page held to the Python renderer on both test pictures at three intensities: at most 2 levels in any channel
// of any pixel, and under 0.5 on average, with the seeds the Python's effects drew. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { referenceRender, pageRender, ready, compare } from './pagetools.mjs';
import { holdsBound, pythonSeeds } from './effecttools.mjs';
import { draftTests } from './drafttools.mjs';

draftTests('dmt-draft');

const PROFILE = path.join(ROOT, 'web/profiles/dmt-draft.json');
const profile = JSON.parse(fs.readFileSync(PROFILE, 'utf8'));

let site, browser, session, folder;
const pictures = {};

before(async () => {
  folder = tempFolder('draft-dmt');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  for (const name of ['chart', 'scene']) {
    const file = path.join(folder, `${name}.png`);
    uv(['sensorium', 'synth', name, file]);
    pictures[name] = { file, ...readPng(file) };
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

// Found by AU-07b, explained by FX-34 (docs/reports/FX-34.md, "Item 4"), mended by WB-34: on the chart at 0.25 and 0.5 the
// page was 6 and 4 levels from the Python at the chart's bright line (row 65), while it kept the picture between effects in
// half floats (a step of an eighth of a level near white), magnified by colour-shifting's return into what the screen
// shows. The page now keeps full floats between effects (web/lib/render.js, BETWEEN), which every browser that runs the
// page can draw to, and these cases are held to the same bound as the rest. With half floats they fail.

for (const name of ['chart', 'scene']) {
  for (const intensity of [0.25, 0.5, 1]) {
    test(`same as the reference: dmt-draft on ${name} at ${intensity}`, async () => {
      const picture = pictures[name];
      const wanted = referenceRender(picture.file, PROFILE, intensity, folder, `${name}-${intensity}`);
      const got = await pageRender(session.page, picture, profile, intensity, undefined, { seeds: pythonSeeds(PROFILE) });
      holdsBound(assert, `dmt-draft ${name} ${intensity}`, got, wanted);
      if (intensity === 1) assert.ok(compare(got, picture).max > 2, `dmt-draft left ${name} as it was`);
    });
  }
}

test('no console errors or failed requests while dmt-draft was held to the reference', () => {
  assert.deepEqual(session.problems, []);
});
