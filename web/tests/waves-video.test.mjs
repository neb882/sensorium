// WB-06: a video in the page is drawn with the values of each frame's own time. A profile with a wave of period 2
// and phase 0 on `stops` of brightness-alteration is at its highest 0.5 seconds in and at its lowest 1.5 seconds in.
// The clip is recorded at test time (videotools.mjs). A video's frames come through the browser's own colour
// handling, so the canvas is compared with the page's own render of the same frame, read by a second <video>.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { compare, pageRender } from './pagetools.mjs';
import { draws, drawnAfter, openAndWait, chooseProfile, setSlider, soon } from './uitools.mjs';
import { makeClip, loadClip, canvasPixels, drawnFrame, notePresented } from './videotools.mjs';
import { profileOf, use } from './wavetools.mjs';

// The wave: depth 1 at full intensity and 0.5 at the page's starting intensity of 0.5, so `stops` is 0 at 0 seconds,
// +0.5 at 0.5, 0 at 1 and -0.5 at 1.5.
const WAVE = { period: 2, depth: [[0, 0], [1, 1]], phase: 0 };
const waving = profileOf('wavy', use('brightness-alteration', { stops: { curve: [[0, 0]], waves: [WAVE] } }));
// The same profile without the wave: `stops` is 0.5 at the starting intensity at every time.
const steady = profileOf('steady', use('brightness-alteration', { stops: [[0, 0], [1, 1]] }));

let site, browser, clip;
before(async () => {
  site = await serve();
  browser = await launch();
  clip = await makeClip(browser, { seconds: 3 }); // 160 by 90, 3 seconds
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const rgbOfBytes = (rgba) => {
  const out = new Uint8Array((rgba.length / 4) * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { out[j] = rgba[i]; out[j + 1] = rgba[i + 1]; out[j + 2] = rgba[i + 2]; }
  return out;
};
const asPicture = (pixels) => ({ width: pixels.width, height: pixels.height, rgb: rgbOfBytes(pixels.rgba) });

/** A test with its own page, closed afterwards, that must end with no console errors and no request that leaves the page. */
function pageTest(name, body) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, openPage, { init: notePresented });
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
      const outside = opened.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
      assert.deepEqual(outside, [], 'no request leaves the page');
    } finally {
      await opened.page.close();
    }
  });
}

/** Moves the position slider as a drag does, waits for the frame there to be drawn, and says which frame it was: its presented time. */
async function seekTo(page, seconds) {
  const before = await draws(page);
  await setSlider(page, '#position', seconds);
  await drawnAfter(page, before);
  // A draw after the jump is not yet the draw of the frame at the jump's place: when the browser is slow to present it,
  // the page first draws the frame already on show (300 ms after the move), and the new frame when it comes. Wait for
  // the frame near `seconds` to be presented and for a draw made after that (it failed so in CI once, run 46803411336).
  await page.waitForFunction((t) => window.__presented !== undefined && Math.abs(window.__presented - t) < 0.15
    && Number(document.getElementById('picture').dataset.draws || 0) > window.__presentedDraws, seconds);
  await draws(page); // every draw that is waiting for its frame has been made
  return page.evaluate(() => window.__presented);
}

const sliderText = (page, param = 'stops') => page.locator(`.param[data-param="${param}"] output`).textContent();

async function open(page, profile, name) {
  await chooseProfile(page, profile, `${name}.json`);
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await loadClip(page, clip);
  await draws(page);
}

/**
 * The page's own render, at `seconds`, of the frame the page drew its canvas from (`drawnFrame`: the frame its video gave
 * for that draw). Before WB-23 the frame was read again by seeking a second <video> to the presented time, and on CI's
 * loaded runners that read now and then gave another frame (the page was right: run on ba23598, "closest in the clip:
 * frame 1.5 at time 1.47"); under load two seeks near one time did not always present the same frame.
 */
function renderOf(page, profile, picture, seconds, overrides = undefined) {
  return pageRender(page, picture, profile, 0.5, overrides, { seconds });
}

pageTest('paused at 0.5 and at 1.5 seconds, the canvas differs and each is the page\'s own render of the frame on show at that frame\'s time', async (page) => {
  await open(page, waving, 'wavy');
  assert.equal(await page.locator('#play').textContent(), 'Play', 'paused');
  const early = await seekTo(page, 0.5);
  const high = await canvasPixels(page);
  const frameHigh = await drawnFrame(page);
  const textHigh = await sliderText(page);
  const late = await seekTo(page, 1.5);
  const low = await canvasPixels(page);
  const frameLow = await drawnFrame(page);
  const textLow = await sliderText(page);
  assert.ok(Math.abs(early - 0.5) < 0.1 && Math.abs(late - 1.5) < 0.1, `the frames on show are at ${early} and ${late} seconds`);
  assert.notEqual(high.hash, low.hash, 'the canvas differs between the two times');

  for (const [what, shown, frame, seconds] of [['0.5', high, frameHigh, early], ['1.5', low, frameLow, late]]) {
    const { max, mean } = compare(asPicture(shown), await renderOf(page, waving, frame, seconds));
    console.log(`# the canvas at ${what} seconds (the frame's time is ${seconds}): largest difference from the page's render of the frame it drew ${max}, mean ${mean}`);
    assert.ok(max <= 2, `at ${what} seconds the canvas differs from the page's render of the frame it drew by ${max}`);
    // and it is not the render at the other time, of the same frame: the wave is what makes the difference
    const other = await renderOf(page, waving, frame, seconds + 1);
    assert.ok(compare(asPicture(shown), other).max > 2, `at ${what} seconds the canvas is not the render at a second later`);
  }
  // The slider of `stops` shows the value of the frame on show.
  assert.notEqual(textHigh, textLow);
  assert.ok(Number(textHigh) > 0.4 && Number(textHigh) <= 0.5, `at 0.5 seconds the slider shows ${textHigh}`);
  assert.ok(Number(textLow) < -0.4 && Number(textLow) >= -0.5, `at 1.5 seconds the slider shows ${textLow}`);
  assert.ok(Math.abs(Number(await page.locator('#param-0-stops').inputValue()) - Number(textLow)) < 0.01, 'the slider itself is at that value');
});

pageTest('the same profile without the wave: each canvas is the render of its frame, the slider shows one number at both times', async (page) => {
  await open(page, steady, 'steady');
  const early = await seekTo(page, 0.5);
  const first = await canvasPixels(page);
  const frameFirst = await drawnFrame(page);
  const textFirst = await sliderText(page);
  const late = await seekTo(page, 1.5);
  const second = await canvasPixels(page);
  const frameSecond = await drawnFrame(page);
  const textSecond = await sliderText(page);
  for (const [shown, frame, seconds] of [[first, frameFirst, early], [second, frameSecond, late]]) {
    const { max } = compare(asPicture(shown), await renderOf(page, steady, frame, seconds));
    assert.ok(max <= 2, `the canvas at ${seconds} seconds is the render of the frame it drew (${max})`);
  }
  // The frames differ (a square crosses the picture), and the render is not told the time: the gain is the same.
  assert.notEqual(first.hash, second.hash, 'the frames differ');
  assert.equal(textFirst, textSecond);
  assert.equal(textFirst, '0.5');
  const a = await renderOf(page, steady, frameSecond, 0);
  const b = await renderOf(page, steady, frameSecond, 1.5);
  assert.ok(compare(a, b).max === 0, 'without a wave the time changes nothing');
});

pageTest('a redraw of the frame on show is at that frame\'s own time: the same pixels after a slider is moved and put back', async (page) => {
  await open(page, waving, 'wavy');
  const late = await seekTo(page, 1.5);
  const before = await canvasPixels(page);
  await setSlider(page, '#intensity', 0.9);
  await draws(page);
  await draws(page);
  const moved = await canvasPixels(page);
  assert.notEqual(moved.hash, before.hash, 'the intensity changes the redraw');
  const redrawn = await draws(page);
  await setSlider(page, '#intensity', 0.5);
  await drawnAfter(page, redrawn);
  await draws(page);
  const back = await canvasPixels(page);
  assert.equal(await page.evaluate(() => window.__presented), late, 'the same frame is on show');
  assert.ok(compare(asPicture(back), asPicture(before)).max === 0, 'drawn again at the frame\'s time it is the same pixels (and not the picture at 0 seconds)');
});

pageTest('a slider held by hand keeps its value at both times, and the render uses it', async (page) => {
  await open(page, waving, 'wavy');
  await setSlider(page, '#param-0-stops', 0.2);
  await draws(page);
  const early = await seekTo(page, 0.5);
  const first = await canvasPixels(page);
  const frameFirst = await drawnFrame(page);
  const textFirst = await sliderText(page);
  const late = await seekTo(page, 1.5);
  const second = await canvasPixels(page);
  const frameSecond = await drawnFrame(page);
  const textSecond = await sliderText(page);
  assert.equal(textFirst, '0.2');
  assert.equal(textSecond, '0.2');
  for (const [shown, frame, seconds] of [[first, frameFirst, early], [second, frameSecond, late]]) {
    const { max } = compare(asPicture(shown), await renderOf(page, waving, frame, seconds, { 0: { stops: Number(await page.locator('#param-0-stops').inputValue()) } }));
    assert.ok(max <= 2, `the canvas at ${seconds} seconds is the render with the held value of the frame it drew (${max})`);
  }
});

pageTest('while the video plays the slider of the wave\'s parameter moves, and it stays inside the swing', async (page) => {
  await open(page, waving, 'wavy');
  await page.locator('#play').click();
  await page.evaluate(() => { window.__seen = new Set(); });
  await soon(page, () => window.__seen.add(document.querySelector('.param[data-param="stops"] output').textContent).size >= 4, null, { within: 4 });
  const seen = await page.evaluate(() => [...window.__seen]);
  await page.locator('#play').click(); // pause
  assert.ok(seen.length >= 3, `the slider showed ${seen.length} different numbers while the video played: ${[...seen]}`);
  for (const text of seen) assert.ok(Math.abs(Number(text)) <= 0.5 + 1e-9, `${text} is inside the swing of the wave at this intensity`);
});

pageTest('a picture is at 0 seconds: the wave is at its place for 0 and the slider shows it', async (page) => {
  await chooseProfile(page, profileOf('shifted', use('brightness-alteration', { stops: { curve: [[0, 0]], waves: [{ period: 4, depth: [[0, 0], [1, 1]], phase: 0.25 }] } })), 'shifted.json');
  await page.locator('#intensity').waitFor({ state: 'visible' });
  await draws(page);
  // sin(2 pi * 0.25) is 1, and the depth at the starting intensity is 0.5.
  assert.equal(await sliderText(page), '0.5');
});
