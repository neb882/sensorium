// WB-10: the guard in the page, on a recorded video played through the made-up flashing effect (guardtools.mjs). The
// effect flashes by design. The clips and the pictures of these tests are only watched by the test, which reads one pixel
// of the canvas and the page's words at each draw, and are never shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, WEB, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, drawnAfter, draws } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { registerSquare, squareProfile, greyClip, flashingClip, traceDraws, traced } from './guardtools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

const SECONDS = 11;
let site, browser, folder, grey, flashing, flashingLight;
const everyRequest = [];

before(async () => {
  folder = tempFolder('guard-page');
  site = await serve();
  browser = await launch();
  grey = await greyClip(browser, 0.5, { seconds: SECONDS });
  flashing = await flashingClip(browser, 4, { seconds: 3 });
  flashingLight = await flashingClip(browser, 4, { seconds: 3 }, [0.5, 0.75]);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

/** A test with its own page, closed afterwards, that must end with no console errors. */
function pageTest(name, body, options) {
  test(name, async () => {
    const opened = await openAndWait(browser, site, openPage, options);
    try {
      await body(opened.page, opened);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      everyRequest.push(...opened.requests);
      await opened.page.close();
    }
  });
}

/** The page with the made-up effect and the grey clip loaded, drawing is traced; nothing plays yet. */
async function withClip(page, bytes = grey) {
  await registerSquare(page);
  await loadClip(page, bytes);
  await traceDraws(page);
}

/** Picks the made-up effect with no profile, ticks the box, and sets its strength slider to its end (the visitor's move). */
async function pickSquare(page, depth = 1) {
  await page.locator('#effect-list').selectOption('test-square');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  await setSlider(page, '#param-0-depth', depth);
}

const play = (page) => page.locator('#play').click();
const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout });
const pause = async (page) => {
  if ((await page.locator('#play').textContent()) === 'Pause') await page.locator('#play').click();
  await page.waitForTimeout(400); // the redraw that a pause asks for has been made
};

/** The input's grey as the page draws it, from a trace: the brightest centre pixel (the bright phase of the wave is the input). */
const greyOf = (trace) => Math.max(...trace.map((r) => r.centre[0]));

/** Every draw is either the input (the bright phase) or the dark phase mixed toward the input by the d it was drawn with. */
function assertMixed(trace) {
  const g = greyOf(trace);
  assert.ok(g >= 120 && g <= 136, `the input is a grey near 128, not ${g}`);
  let part = 0;
  for (const r of trace) {
    const dark = g * (1 - 0.5 * r.damp); // 0.5 of the picture at d 1, the picture itself at d 0
    const ok = Math.abs(r.centre[0] - g) <= 2 || Math.abs(r.centre[0] - dark) <= 2;
    assert.ok(ok, `draw ${r.draws}: d ${r.damp}, centre ${r.centre[0]}, wanted ${g} or ${dark.toFixed(1)}`);
    if (r.damp > 0.05 && r.damp < 0.95 && Math.abs(r.centre[0] - dark) <= 2 && r.centre[0] > g / 2 + 4) part += 1;
  }
  assert.ok(part >= 4, `${part} draws of the dark phase were softened toward the input`);
}

/** Plays from the start until the page has drawn `n` frames while it says it has softened them. */
async function playUntilSoftened(page, needed = 100) {
  await play(page);
  await waitFor(page, (n) => window.__trace.filter((r) => r.note).length >= n, needed);
  await pause(page);
}

pageTest('a single effect chosen with no profile is softened: the drawn frames move toward the input, by the d they carry', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilSoftened(page);
  const trace = await traced(page);
  assert.ok(trace.some((r) => r.damp === 0), 'd falls to 0');
  assert.ok(trace.every((r) => r.damp >= 0 && r.damp <= 1));
  assertMixed(trace);
  const first = trace.find((r) => r.damp < 1);
  assert.equal(first.note, true, 'the page says so while d is below 1');
  assert.equal(await page.locator('#picture').getAttribute('data-damp'), String(trace.at(-1).damp), 'the canvas carries the d it was drawn with');
});

pageTest('a profile with a slider moved by hand is softened too: a slider the visitor moved is held at every intensity', async (page) => {
  await withClip(page);
  await chooseProfile(page, squareProfile('handslider', { depth: [[0, 0], [1, 0]] }), 'handslider.json');
  await page.locator('#flash-gate').waitFor({ state: 'visible' });
  await page.locator('#flash-ok').check();
  assert.equal(await page.locator('#picture').getAttribute('data-damp'), '1', 'before the slider moves nothing flashes');
  await setSlider(page, '#param-0-depth', 1);
  await playUntilSoftened(page);
  const trace = await traced(page);
  assertMixed(trace);
  assert.ok(trace.some((r) => r.damp === 0));
});

/** Plays until the guard has stayed down: the button shows. */
async function playUntilStay(page) {
  await play(page);
  await waitFor(page, () => window.__trace.some((r) => r.retry), null, 40000);
}

pageTest('it stays down: three acts in a minute of drawn time keep d at 0, the page says so and shows the button, and a jump back does not clear it', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilStay(page);
  const stayed = (await traced(page)).findIndex((r) => r.retry);
  await page.waitForTimeout(1200);
  let trace = await traced(page);
  assert.ok(trace.slice(stayed + 8).every((r) => r.damp === 0), 'after the fall, d stays at 0 while the video plays on');
  assert.ok(trace.slice(stayed + 8).every((r) => r.retry && r.note), 'the words and the button stay');
  assert.match(await page.locator('#guard-words').textContent(), /stay turned down/);
  assert.equal(await page.locator('#guard-retry').isVisible(), true);
  assert.equal(await page.locator('#guard-retry').textContent(), 'Try the effects again');
  // A jump back of the position slider: the guard keeps d, the stay and the acts.
  const before = trace.length;
  await setSlider(page, '#position', 0.5);
  await waitFor(page, (n) => window.__trace.length > n + 20, before);
  trace = await traced(page);
  assert.ok(trace.slice(before).every((r) => r.damp === 0 && r.retry), 'after the jump back d is still 0 and the button still shows');
  await pause(page);
});

pageTest('"Try the effects again" lets d climb from the next new frames, and the acts are counted afresh', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilStay(page);
  await page.waitForTimeout(2000); // the window of the last swings drains while d is held at 0
  const before = (await traced(page)).length;
  await page.locator('#guard-retry').click();
  assert.equal(await page.locator('#guard-retry').isVisible(), false, 'the button goes at once');
  await waitFor(page, (n) => window.__trace.slice(n).some((r) => r.damp > 0.2), before, 20000);
  const trace = (await traced(page)).slice(before);
  assert.ok(trace.every((r) => !r.retry || r.damp === 0), 'only the draws before the next new frame still show the button');
  const climb = trace.filter((r) => r.damp > 0);
  assert.ok(climb.length >= 5 && climb[0].damp < 0.2, `d climbs from 0 in small steps: ${climb.slice(0, 3).map((r) => r.damp)}`);
  assert.ok(climb[1].damp - climb[0].damp > 0 && climb[1].damp - climb[0].damp < 0.1);
  await pause(page);
});

pageTest('loading a new video after it has stayed down starts the guard afresh: d is 1 again and the button is gone', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilStay(page);
  await pause(page);
  const before = (await traced(page)).length;
  await loadClip(page, grey, 'second.webm');
  const after = (await traced(page)).slice(before);
  assert.ok(after.length >= 1);
  assert.equal(after.at(-1).damp, 1, 'the new video is drawn with d 1');
  assert.ok(after.every((r) => !r.retry && !r.note), 'no button and no words');
  assert.equal(await page.locator('#guard-retry').isVisible(), false);
  assert.equal(await page.locator('#guard-note').isVisible(), false);
  assert.equal(await page.locator('#picture').getAttribute('data-damp'), '1');
});

/** What each kind of load is, and does to a page whose video is playing through the flashing effect. */
const LOADS = {
  'a new video': (page) => loadClip(page, grey, 'another.webm'),
  'a new picture': async (page) => { const before = await draws(page); await choosePicture(page, path.join(WEB, 'sample.png')); await drawnAfter(page, before); },
  'a new profile': (page) => chooseProfile(page, example, 'example.json'),
  'a new effect': (page) => page.locator('#effect-list').selectOption('colour-enhancement'),
};
for (const [name, load] of Object.entries(LOADS)) {
  pageTest(`${name} starts the guard afresh: after the guard has acted, the next draw has d 1 and the words are gone`, async (page) => {
    await withClip(page);
    await pickSquare(page);
    await playUntilSoftened(page, 5);
    assert.equal(await page.locator('#guard-note').isVisible(), true);
    const before = (await traced(page)).length;
    await load(page);
    await page.waitForTimeout(400);
    const after = (await traced(page)).slice(before);
    assert.ok(after.length >= 1, 'something was drawn after the load');
    assert.equal(after[0].damp, 1, `${name}: the first draw after it has d 1`);
    assert.ok(!after[0].note, 'and no words');
    assert.equal(await page.locator('#guard-note').isVisible(), false);
  });
}

pageTest('paused with d part-way up a climb, the effect\'s strength slider moved twenty times between its ends leaves d where it was; a new frame after the redraws acts', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await play(page);
  // Wait for a draw part-way up a climb: d between 0.3 and 0.7 and rising.
  await waitFor(page, () => window.__trace.some((r, i, all) => i > 0 && r.damp > 0.56 && r.damp < 0.64 && r.damp > all[i - 1].damp && r.note), null, 30000);
  await page.locator('#play').click(); // pause
  await page.waitForTimeout(500);
  const held = Number(await page.locator('#picture').getAttribute('data-damp'));
  assert.ok(held > 0.56 && held < 0.8, `paused part-way up a climb: d is ${held}`);
  const first = (await traced(page)).length;
  // At 0 flashes a second the wave is in its dark half at every second, so the strength slider changes the picture.
  await setSlider(page, '#param-0-hz', 0);
  for (let k = 0; k < 20; k++) {
    const before = await draws(page);
    await setSlider(page, '#param-0-depth', k % 2 ? 1 : 0);
    await drawnAfter(page, before);
  }
  const redraws = (await traced(page)).slice(first);
  assert.ok(redraws.length >= 20, `${redraws.length} redraws`);
  assert.ok(redraws.every((r) => r.damp === held), `d stays at ${held}: ${[...new Set(redraws.map((r) => r.damp))]}`);
  const levels = new Set(redraws.map((r) => r.centre[0]));
  assert.ok(levels.size >= 2 && Math.max(...levels) - Math.min(...levels) >= 8, `the redraws swing: ${[...levels]}`);
  assert.equal(Number(await page.locator('#picture').getAttribute('data-damp')), held);
  // The window they filled makes the first new frame after them act: d falls from where it was.
  const at = (await traced(page)).length;
  await play(page);
  await waitFor(page, ([n, held]) => window.__trace.slice(n).some((r) => r.damp < held - 0.05), [at, held], 15000);
  await pause(page);
});

pageTest('a jump forward of the position slider keeps d: the first frame drawn after it has the d that the one before it had, not a step of the seconds jumped', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await play(page);
  await waitFor(page, () => window.__trace.some((r, i, all) => i > 0 && r.damp > 0.3 && r.damp < 0.55 && r.damp > all[i - 1].damp && r.note), null, 30000);
  const before = await traced(page);
  const last = before.at(-1);
  const time = await page.evaluate(() => document.getElementById('position').value);
  await setSlider(page, '#position', Number(time) + 4);
  await waitFor(page, (n) => window.__trace.length > n + 5, before.length);
  const after = (await traced(page)).slice(before.length);
  // Frames in flight before the jump are drawn with a step or two of the climb (1/60 of d each); the first frame of the new
  // place must not take a step of the 0.5 seconds that a jump of 4 seconds would otherwise give (0.25 of d).
  const highest = Math.max(...after.slice(0, 4).map((r) => r.damp));
  assert.ok(highest - last.damp < 0.1, `d was ${last.damp} before the jump and ${highest} at the most on the first frames after it`);
  await pause(page);
});

for (const [name, step] of [['forward', 0.45], ['back and forth', null]]) {
  pageTest(`scrubbing the position slider ${name} while the flashing effect plays does not get round the guard: the words show`, async (page) => {
    await withClip(page);
    await pickSquare(page);
    await play(page);
    // The visitor drags the slider: a move every 200 ms, so that the video is moved about every 6 or so drawn frames, with the
    // draws going on between. The moves run on the page's own slider event, as a drag's do.
    const began = Date.now();
    let k = 0;
    while (Date.now() - began < 14000) {
      const shown = await page.evaluate(() => !document.getElementById('guard-note').hidden);
      if (shown) break;
      const at = Number(await page.locator('#position').inputValue());
      const to = step !== null ? (at + step > 9 ? 0.5 : at + step) : (k % 2 ? at - 0.4 : at + 0.5 > 9 ? 1 : at + 0.5);
      await setSlider(page, '#position', Math.max(0, to));
      await page.waitForTimeout(200);
      k += 1;
    }
    assert.equal(await page.locator('#guard-note').isVisible(), true, `the words showed after ${k} moves of the slider`);
    assert.ok(k >= 1, 'the slider was moved');
    const trace = await traced(page);
    assert.ok(trace.some((r) => r.damp < 1));
    await pause(page);
  });
}

pageTest('a video that flashes by itself, with no effect acting: the page says that the video itself flashes, and nothing is softened', async (page) => {
  await loadClip(page, flashing);
  await traceDraws(page);
  assert.equal(await page.locator('#video-flash-note').isVisible(), false);
  await play(page);
  await waitFor(page, () => window.__trace.some((r) => r.video), null, 15000);
  await page.waitForTimeout(800);
  await pause(page);
  const trace = await traced(page);
  assert.ok(trace.every((r) => r.damp === 1 && !r.note), 'nothing is softened');
  assert.equal(await page.locator('#video-flash-note').isVisible(), true);
  assert.match(await page.locator('#video-flash-note').textContent(), /video itself flashes/);
  assert.equal(await page.locator('#guard-note').isVisible(), false);
});

pageTest('a video that flashes by itself through the flashing effect: the guard still acts, and its words do not say the effects made it', async (page) => {
  await loadClip(page, flashingLight);
  await registerSquare(page);
  await traceDraws(page);
  await pickSquare(page);
  await setSlider(page, '#param-0-hz', 7); // not the video's own 4: the effect's swings come at other frames than the input's
  await play(page);
  await waitFor(page, () => window.__trace.some((r) => r.note && r.video), null, 15000);
  const words = await page.locator('#guard-words').textContent();
  assert.match(words, /picture was flashing/);
  assert.doesNotMatch(words, /effect[s]? (made|caused|add)/i, 'the words do not say the effects made it');
  assert.equal(await page.locator('#video-flash-note').isVisible(), true);
  await pause(page);
});

pageTest('the page\'s video: a clip through the flashing effect, set to flash only in its first 2 seconds, softens while it flashes and is back at d 1 after the window drains and the climb', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await setSlider(page, '#param-0-until', 2);
  await play(page);
  await waitFor(page, () => window.__trace.some((r) => r.note) && window.__trace.some((r, i, all) => !r.note && all.slice(0, i).some((q) => q.note)), null, 30000);
  await page.waitForTimeout(700);
  await pause(page);
  const trace = await traced(page);
  const shown = trace.findIndex((r) => r.note);
  const gone = trace.findIndex((r, i) => i > shown && !r.note);
  assert.ok(shown >= 0 && gone > shown);
  assert.ok(trace.slice(0, shown).every((r) => r.damp === 1));
  assert.ok(trace.slice(shown, gone).every((r) => r.note && r.damp < 1), 'while the note shows, d is below 1');
  assert.ok(trace.slice(gone).every((r) => r.damp === 1 && !r.note && !r.retry), 'once it is gone, d is 1 and stays 1 (nothing flashes any more)');
  assert.ok(trace.slice(shown, gone).some((r) => r.damp === 0));
  // From the first act to d back at 1: the window drains (1 second), then 1 second under 1 flash, then 2 seconds of climb.
  const seconds = (gone - shown) / 30;
  assert.ok(seconds > 3 && seconds < 7, `it was down for about ${seconds.toFixed(1)} seconds of video`);
});

pageTest('on a phone, while the words show, they are inside the screen with the picture, and the button is tall enough to press', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilSoftened(page, 10);
  const inside = () => page.evaluate(() => {
    const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
    const box = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }; };
    return { view, picture: box('picture'), note: box('guard-note'), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  const check = (got, what) => {
    for (const key of ['picture', 'note']) {
      const b = got[key];
      assert.ok(b.top >= -0.5 && b.bottom <= got.view.height + 0.5 && b.left >= -0.5 && b.right <= got.view.width + 0.5, `${what}: ${key} is inside the screen (${JSON.stringify(b)} in ${JSON.stringify(got.view)})`);
    }
    assert.ok(got.sideways <= 0, `${what}: no sideways scroll`);
  };
  assert.equal(await page.locator('#guard-note').isVisible(), true);
  check(await inside(), 'at the top');
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(100);
  check(await inside(), 'scrolled down with the controls');
  // The button, shown for the measure (it shows by itself after three acts): at least 40 pixels high, inside the screen.
  const button = await page.evaluate(() => {
    const retry = document.getElementById('guard-retry');
    retry.hidden = false;
    const r = retry.getBoundingClientRect();
    const out = { height: r.height, bottom: r.bottom, right: r.right, view: [document.documentElement.clientWidth, window.innerHeight] };
    retry.hidden = true;
    return out;
  });
  assert.ok(button.height >= 40, `the button is ${button.height} pixels high`);
  assert.ok(button.bottom <= button.view[1] && button.right <= button.view[0], 'and inside the screen');
}, { width: 360, height: 640 });

test('no request leaves the page', async () => {
  const outside = everyRequest.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
  assert.ok(everyRequest.length > 0);
});
