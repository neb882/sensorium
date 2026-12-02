// The test tool that rebuilds the frame on show from a second <video> (`closestFrame` in videotools.mjs). A frame's
// presented time and the picture drawn at it agree only to within a frame, so the tool takes the closest of the frame
// at the time and its two neighbours. This holds it to finding a frame it is asked for one frame late or early.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { compare } from './pagetools.mjs';
import { makeClip, frameOf, closestFrame } from './videotools.mjs';

let site, browser, session, clip;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  clip = await makeClip(browser, { seconds: 2 }); // 160 by 90, 30 frames a second, a square moving across
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const toRgb = (frame) => {
  const rgba = new Uint8Array(Buffer.from(frame.base64, 'base64'));
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]; }
  return { width: frame.width, height: frame.height, rgb };
};

test('a frame asked for one frame late or early is found among the neighbours, and a frame far off is not', async () => {
  const at = 1.0 + 0.5 / 30; // the middle of a frame, so that the read itself is not the one in doubt
  const shown = toRgb(await frameOf(session.page, clip, at));
  const late = at + 1 / 30;
  assert.ok(compare(shown, toRgb(await frameOf(session.page, clip, late))).max > 2, 'one frame on, the square has moved');
  // The reads themselves land a frame off now and then (which is why the tool exists), so the test asks only that the
  // frame is found among the three, not at which step: demanding the step failed once in CI (WB-10's branch, 8933a3a).
  const fromLate = await closestFrame(session.page, clip, late, shown, compare, toRgb);
  assert.ok(fromLate.max <= 2, `asked one frame late, the frame is found among the three (${JSON.stringify(fromLate)})`);
  const fromEarly = await closestFrame(session.page, clip, at - 1 / 30, shown, compare, toRgb);
  assert.ok(fromEarly.max <= 2, `asked one frame early, the frame is found among the three (${JSON.stringify(fromEarly)})`);
  const farOff = await closestFrame(session.page, clip, at + 5 / 30, shown, compare, toRgb);
  assert.ok(farOff.max > 2, 'five frames off, none of the three is the frame');
});

test('no console errors', () => {
  assert.deepEqual(session.problems, []);
});
