// The rating page's count refuses what it must (WB-17), on the short test set (web/tests/rate-set-24.json, 24 frames a
// clip): a made-up side that flashes 4 times a second is counted and not refused (WB-42: flashing is warned of, not capped), a side whose Python figure was written
// wrongly is refused as `disagrees`, the sides of the set as it is are not refused, the counting canvas is not in the
// document and no canvas in it changes while a clip is counted, and the parity frame is within 2 levels of the Python's.
// The flashing side is only counted, on a canvas that is not in the document: no frame of it is shown to a person.
//
// The parity frame is within 2 levels of the short sets' own, `web/tests/rate-set-24/parity.png`, which the test
// serves at the address the short sets name.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { registerSquare, squareProfile } from './guardtools.mjs';
import { setUpCounting, countInPage, readSet, routeShortParity, SHORT_SET_FILE } from './ratetools.mjs';

const SHORT = 'tests/rate-set-24.json';

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await routeShortParity(session.page);
  await setUpCounting(session.page, SHORT);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('the short set holds 24 frames a clip and Python figures of its own', () => {
  const set = readSet(SHORT_SET_FILE);
  assert.equal(set.frames, 24);
  for (const scene of set.scenes) for (const side of Object.keys(set.sides)) assert.equal(typeof set.python[scene][side].output, 'number');
});

test('every side of the short set, in both scenes, is counted and not refused', async () => {
  const set = readSet(SHORT_SET_FILE);
  for (const scene of set.scenes) {
    for (const side of Object.keys(set.sides)) {
      const done = await countInPage(session.page, scene, side);
      assert.equal(done.frames, 24);
      assert.equal(done.refused, null, `${scene} ${side}: ${JSON.stringify(done)}`);
      assert.ok(Math.abs(done.output - set.python[scene][side].output) <= 0.5);
    }
  }
});

test('a made-up side that flashes 4 times a second is counted over the limit and is not refused', async () => {
  await session.page.evaluate(() => {
    // registerSquare registers through window.sensorium; here it is the counting api's own register.
    window.__pageApi = window.sensorium;
    window.sensorium = { register: window.__rate.counting.api.register };
  });
  try {
    await registerSquare(session.page);
  } finally {
    await session.page.evaluate(() => { window.sensorium = window.__pageApi; });
  }
  await session.page.evaluate(() => {
    const { set } = window.__rate.loaded;
    set.sides.s9 = { profile: 'squarewave', without: [] };
    set.seeds.s9 = [null];
    set.python.rise.s9 = { output: 4, input: 0 };
  });
  const done = await countInPage(session.page, 'rise', 's9', { frames: 48, allowFlicker: true, profiles: { squarewave: squareProfile('squarewave', { hz: 4 }) } });
  console.log(`# the made-up side: output ${done.output}, input ${done.input}`);
  assert.ok(done.output > 3, `the made-up side flashes ${done.output} times in a second`);
  assert.equal(done.refused, null, 'a clip over the limit is not left out for flashing');
});

test('a side whose Python figure was written wrongly is refused as disagrees', async () => {
  const right = readSet(SHORT_SET_FILE).python.rise.s1.output;
  await session.page.evaluate((wrong) => { window.__rate.loaded.set.python.rise.s1.output = wrong; }, right + 1);
  try {
    const done = await countInPage(session.page, 'rise', 's1');
    assert.equal(done.output, right);
    assert.equal(done.refused, 'disagrees');
  } finally {
    await session.page.evaluate((value) => { window.__rate.loaded.set.python.rise.s1.output = value; }, right);
  }
});

test('the counting canvas is not in the document, and no canvas in it changes while a clip is counted', async () => {
  const seen = await session.page.evaluate(async () => {
    const { sitting, counting, loaded } = window.__rate;
    const shot = () => [...document.querySelectorAll('canvas')].map((canvas) => canvas.toDataURL());
    const before = shot();
    let added = 0;
    const watcher = new MutationObserver((records) => { added += records.length; });
    watcher.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
    const during = [];
    await sitting.countClip(counting.api, loaded.photo, loaded.set, 'across', 's5', { profiles: loaded.profiles, progress: () => during.push(shot()) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    watcher.disconnect();
    return { connected: counting.canvas.isConnected, inDocument: document.contains(counting.canvas), canvases: before.length, same: [...during, shot()].every((s) => s.every((url, k) => url === before[k])), added };
  });
  assert.equal(seen.connected, false);
  assert.equal(seen.inDocument, false);
  assert.ok(seen.canvases >= 1, 'the page has a canvas of its own to watch');
  assert.equal(seen.same, true, 'no canvas in the document changed');
  assert.equal(seen.added, 0, 'nothing in the document changed');
});

test('the parity frame is within 2 levels of the Python\'s, 0.5 on average', async () => {
  const parity = await session.page.evaluate(async () => {
    const { sitting, counting, loaded } = window.__rate;
    return sitting.parityOf(counting.api, loaded);
  });
  console.log(`# parity: ${JSON.stringify(parity)}`);
  assert.ok(parity.max <= 2 && parity.mean <= 0.5, JSON.stringify(parity));
});

test('no console errors or failed requests', () => {
  assert.deepEqual(session.problems, []);
});
