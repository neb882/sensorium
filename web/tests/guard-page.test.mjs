// WB-10: the guard in the page, on a recorded video played through the made-up flashing effect (guardtools.mjs). The
// effect flashes by design. The clips and the pictures of these tests are only watched by the test, which reads one pixel
// of the canvas and the page's words at each draw, and are never shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ONE_STEP, serve, launch, openPage, tempFolder, WEB, ROOT } from './support.mjs';
import { openAndWait, chooseProfile, choosePicture, setSlider, drawnAfter, draws, pauseDrawn } from './uitools.mjs';
import { loadClip, notePresented } from './videotools.mjs';
import { registerSquare, squareProfile, greyClip, exactFlashingClip, traceDraws, traceFigures, traced, throttle } from './guardtools.mjs';

const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

const SECONDS = 11;
let site, browser, folder, grey, flashing;
const everyRequest = [];

before(async () => {
  folder = tempFolder('guard-page');
  site = await serve();
  browser = await launch();
  grey = await greyClip(browser, 0.5, { seconds: SECONDS });
  // Made frame by frame at exact times, not recorded at real time: a loaded runner recorded this clip with 5 frames a second
  // and fewer, which flash only once or twice a second, and the guard rightly did not act on it (HK-06).
  // Its levels are grey 128 and white (HK-08): the effect halves a level, so the levels in play are 64, 128 and 255, and every
  // step between two of them is a swing of 0.165 in luminance or more. The earlier greys 128 and 191 gave 96 as the dark frame,
  // and the step from 96 to 128 is 0.0989, just under the count's 0.1: whether a step counted depended on which frames were
  // drawn. (Black and white were tried first: black halved is black, so the effect did nothing in the dark phase.)
  // 2 cycles a second, not 4: sampled at 10 frames a second the clip still flashes twice a second, and an effect that flips
  // at every drawn frame (`drawn`) then flashes more than it does.
  const maker = await openPage(browser, site);
  try {
    flashing = await exactFlashingClip(maker.page, { cycles: 2, seconds: 3 }, [0.5, 1]);
  } finally {
    await maker.page.close();
  }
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
      await noteVideos(opened.page);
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
/** Keeps each <video> the page plays in `window.__videos`, so that a wait that times out can say where the video was. */
const noteVideos = (page) => page.evaluate(() => {
  window.__videos = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    if (!window.__videos.includes(this)) window.__videos.push(this);
    return play.apply(this, args);
  };
});

/**
 * Waits for `fn` to hold in the page. On a time-out it prints the trace's last ten draws and each played video's
 * `currentTime`, `paused` and `readyState` before the error (FL-05: on 2026-12-03 a run on CI stalled here for 15 seconds
 * in a test that takes about 1, and said nothing about why).
 */
async function waitFor(page, fn, arg, timeout = ONE_STEP) {
  try {
    return await page.waitForFunction(fn, arg, { timeout });
  } catch (error) {
    const seen = await page.evaluate(() => ({
      trace: (window.__trace ?? []).slice(-10),
      figures: (window.__figures ?? []).slice(-10),
      drawn: (window.__trace ?? []).length,
      videos: (window.__videos ?? []).map((v) => ({ currentTime: v.currentTime, paused: v.paused, readyState: v.readyState })),
    })).catch((failure) => ({ unreadable: String(failure) }));
    console.log(`# the wait timed out after ${timeout} ms. The trace's last ten draws: ${JSON.stringify(seen.trace ?? seen.unreadable)}`);
    console.log(`# the guard's counts for the last ten frames (the output's and the input's worst area): ${JSON.stringify(seen.figures)}; ${seen.drawn} draws in all`);
    console.log(`# the video${(seen.videos ?? []).length === 1 ? '' : 's'}: ${JSON.stringify(seen.videos ?? seen.unreadable)}`);
    throw error;
  }
}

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

/**
 * Plays from the start until the page has drawn `n` frames while it says it has softened them, or until the clip has
 * played for its own length with d at 0 in a softened draw. On 2026-12-07 a loaded runner drew about 10 frames a second, and
 * the 11-second clip ended after 106 draws, before 100 were softened, though d had fallen to 0 and stayed there. The draws
 * there are then judged as they are by the assertions after. A chosen video loops (WB-53) and never ends, so the end is
 * the clip's length on the page's clock from the press of Play.
 */
async function playUntilSoftened(page, needed = 100) {
  await page.evaluate(() => { window.__playedAt = performance.now(); });
  await play(page);
  await waitFor(page, (n) => {
    const noted = window.__trace.filter((r) => r.note);
    const length = (window.__videos ?? [])[0]?.duration ?? Infinity;
    const played = (performance.now() - window.__playedAt) / 1000 >= length;
    return noted.length >= n || (played && noted.some((r) => r.damp === 0));
  }, needed);
  await pauseDrawn(page);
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
  await waitFor(page, () => window.__trace.some((r) => r.retry), null);
}

pageTest('it stays down: three acts in a minute of drawn time keep d at 0, the page says so and shows the button, and a jump back does not clear it', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilStay(page);
  const stayed = (await traced(page)).findIndex((r) => r.retry);
  await page.waitForTimeout(1200);
  await waitFor(page, (n) => window.__trace.length > n + 20, stayed + 8); // enough draws to judge, however slowly they come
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
  await pauseDrawn(page);
});

pageTest('"Try the effects again" lets d climb from the next new frames, and the acts are counted afresh', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilStay(page);
  await page.waitForTimeout(2000); // the window of the last swings drains while d is held at 0
  // Each draw's d beside the second of the frame drawn (the presented time, noted by `notePresented`), from here on.
  const before = await page.evaluate(() => {
    const canvas = document.getElementById('picture');
    // The draw on show when the record starts, so that a climb whose first draw comes straight after the click still has
    // its 0 before it (no draw need land between this and the click).
    window.__seconds = [{ damp: Number(canvas.dataset.damp), seconds: window.__presented }];
    new MutationObserver(() => window.__seconds.push({ damp: Number(canvas.dataset.damp), seconds: window.__presented })).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
    return window.__trace.length;
  });
  await page.locator('#guard-retry').click();
  assert.equal(await page.locator('#guard-retry').isVisible(), false, 'the button goes at once');
  await waitFor(page, (n) => window.__trace.slice(n).some((r) => r.damp > 0.2), before);
  const trace = (await traced(page)).slice(before);
  assert.ok(trace.every((r) => !r.retry || r.damp === 0), 'only the draws before the next new frame still show the button');
  // d climbs from 0 in steps of its own frames' time: CLIMB is 2 seconds, so each draw moves d by half the step of the
  // video's seconds from the draw before, the step held to 0.5 seconds (guard.js, MAX_STEP). So each step is small (at
  // most 0.25 of d), on a slow page as on a fast one; a fixed bound of 0.1 failed on a slow runner (CI, 2026-12-02, d
  // 0.049, 0.1155, 0.182 at about 7.5 draws a second).
  const drawn = await page.evaluate(() => window.__seconds.slice());
  const start = drawn.findIndex((r, i) => r.damp > 0 && i > 0);
  assert.ok(start > 0 && drawn[start - 1].damp === 0, `d climbs from 0 (${drawn.slice(0, start + 1).map((r) => r.damp)})`);
  const end = drawn.findIndex((r) => r.damp > 0.2);
  const climb = drawn.slice(start - 1, end + 1);
  assert.ok(climb.length >= 2, `the climb to 0.2 was drawn in steps (${climb.map((r) => r.damp)})`);
  for (let k = 1; k < climb.length; k++) {
    const step = Math.min(Math.max(climb[k].seconds - climb[k - 1].seconds, 0), 0.5);
    const moved = climb[k].damp - climb[k - 1].damp;
    assert.ok(Math.abs(moved - step / 2) < 1e-9 && moved <= 0.25, `draw ${k} of the climb: d moved ${moved} for a step of ${step} seconds (${JSON.stringify(climb)})`);
  }
  await pauseDrawn(page);
}, { init: notePresented });

pageTest('loading a new video after it has stayed down starts the guard afresh: d is 1 again and the button is gone', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await playUntilStay(page);
  await pauseDrawn(page);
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
  'a new picture': async (page) => { await page.emulateMedia({ reducedMotion: 'reduce' }); /* it waits, as a new video does (WB-66) */ const before = await draws(page); await choosePicture(page, path.join(WEB, 'sample.png')); await drawnAfter(page, before); },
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
    await waitFor(page, (n) => window.__trace.length > n, before);
    await draws(page);
    const after = (await traced(page)).slice(before);
    assert.equal(after[0].damp, 1, `${name}: the first draw after it has d 1`);
    assert.ok(!after[0].note, 'and no words');
    assert.equal(await page.locator('#guard-note').isVisible(), false);
  });
}

pageTest('paused with d part-way up a climb, the effect\'s strength slider moved twenty times between its ends leaves d where it was; a new frame after the redraws acts', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await play(page);
  // Pause on the first draw part-way up a climb (d between 0.56 and 0.64 and rising), in the page, in the same task as
  // that draw. Seen by a round trip and paused by a click from here, frames drawn in the meantime had let the made-up
  // effect act again on a slow runner, and the pause held a d of 0 or 0.1065 (CI on 2026-12-02, twice).
  await page.evaluate(() => new Promise((resolve) => {
    const canvas = document.getElementById('picture');
    // Made after `traceDraws`'s observer, so it runs after that draw's record is pushed.
    const watch = new MutationObserver(() => {
      const all = window.__trace;
      const i = all.length - 1;
      if (i > 0 && all[i].damp > 0.56 && all[i].damp < 0.64 && all[i].damp > all[i - 1].damp && all[i].note) {
        watch.disconnect();
        document.getElementById('play').click(); // pause
        resolve();
      }
    });
    watch.observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  }));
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
  await waitFor(page, ([n, held]) => window.__trace.slice(n).some((r) => r.damp < held - 0.05), [at, held]);
  await pauseDrawn(page);
});

pageTest('a jump forward of the position slider keeps d: the first frame drawn after it has the d that the one before it had, not a step of the seconds jumped', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await play(page);
  // The slider is moved in the page, in the same task as the draw whose d is seen part-way up a climb: no frame is drawn between the two however slow
  // the page is. Read before a round trip, d had climbed further (CI on 2026-12-02, 0.3165 then 0.4165). Seen from here first, it had a second or so
  // until the made-up effect acts again and d falls to 0.
  const { last, count } = await page.evaluate(() => new Promise((resolve) => {
    const canvas = document.getElementById('picture');
    // Made after `traceDraws`'s observer, so it runs after that draw's record is pushed.
    const watch = new MutationObserver(() => {
      const all = window.__trace;
      const i = all.length - 1;
      if (!(i > 0 && all[i].damp > 0.3 && all[i].damp < 0.55 && all[i].damp > all[i - 1].damp && all[i].note)) return;
      watch.disconnect();
      const position = document.getElementById('position');
      const mark = { last: Number(canvas.dataset.damp), count: all.length };
      position.value = String(Number(position.value) + 4);
      position.dispatchEvent(new Event('input', { bubbles: true }));
      resolve(mark);
    });
    watch.observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  }));
  await waitFor(page, (n) => window.__trace.length > n + 5, count);
  const after = (await traced(page)).slice(count);
  // From the input on, nothing is drawn until the new place's frame has come (the jump holds every draw), and that frame has
  // a step of 0: its d is the d of the draw before the jump, not that d moved by the 0.5 seconds that a jump of 4 seconds
  // would otherwise give (0.25 of d).
  assert.ok(Math.abs(after[0].damp - last) < 1e-9, `d was ${last} before the jump and ${after[0].damp} on the first frame after it`);
  assert.ok(last > 0.3 && last < 1, `d was climbing when the slider moved (${last})`);
  await pauseDrawn(page);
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
    await pauseDrawn(page);
  });
}

/**
 * Plays from the start and, at the first traced draw that `when` (a function's source, given the draw's record) holds for,
 * reads the page in that same task and pauses it there (HK-24): the words of #video-flash-note and whether it shows,
 * whether #guard-note shows and its words, #picture's `data-damp`, and the number of draws traced so far. Read after a wait
 * and a pause from here, the note had shown and gone again on a busy runner (CI, 2026-12-08, run 48121300952): the counter
 * finds the clip's 4 swings a second late and unevenly on a page that draws few frames, and its window of the last second
 * then holds fewer than 4 for a while. The wait is bounded by 3 loops of the clip, in wall time from Play against
 * the video's own length, as `playUntilSoftened` counts it. Past the bound it fails, with the draws counted and the guard's
 * figures (`traceFigures`, called before this): a page that draws under about 5 frames a second cannot count 4 swings in
 * one second.
 */
async function playUntilSeen(page, when) {
  await page.evaluate((source) => {
    const holds = new Function('r', `return (${source})(r);`);
    window.__seen = null;
    const canvas = document.getElementById('picture');
    // Made after `traceDraws`'s observer, so it runs after that draw's record is pushed.
    const watch = new MutationObserver(() => {
      const r = window.__trace.at(-1);
      if (!r || !holds(r)) return;
      watch.disconnect();
      const note = document.getElementById('video-flash-note');
      const guard = document.getElementById('guard-note');
      window.__seen = {
        drawn: window.__trace.length,
        videoWords: note.textContent,
        videoShown: !note.hidden && note.checkVisibility(),
        guardShown: !guard.hidden && guard.checkVisibility(),
        guardWords: document.getElementById('guard-words').textContent,
        damp: canvas.dataset.damp,
        seconds: (performance.now() - window.__playedAt) / 1000,
      };
      document.getElementById('play').click(); // pause
    });
    watch.observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
    window.__playedAt = performance.now();
  }, String(when));
  await play(page);
  const LOOPS = 3;
  await waitFor(page, (loops) => {
    if (window.__seen) return true;
    const length = (window.__videos ?? [])[0]?.duration;
    return Number.isFinite(length) && (performance.now() - window.__playedAt) / 1000 >= loops * length;
  }, LOOPS, 60000);
  const seen = await page.evaluate(() => window.__seen);
  if (!seen) {
    const at = await page.evaluate(() => ({
      drawn: window.__trace.length,
      seconds: (performance.now() - window.__playedAt) / 1000,
      length: window.__videos[0].duration,
      figures: (window.__figures ?? []).slice(-12),
    }));
    assert.fail(`no draw met the wait in ${LOOPS} loops of the clip (${at.seconds.toFixed(2)} s of wall time, the clip ${at.length} s): ${at.drawn} draws, ${(at.drawn / at.seconds).toFixed(1)} a second; the guard's last figures (the output's and the input's worst area): ${JSON.stringify(at.figures)}`);
  }
  console.log(`# seen at draw ${seen.drawn}, ${seen.seconds.toFixed(2)} s of wall time after Play`);
  await page.waitForTimeout(400); // the redraw that the pause asks for has been made
  return seen;
}

pageTest('a video that flashes by itself, with no effect acting: the page says that the video itself flashes, and nothing is softened', async (page) => {
  await loadClip(page, flashing);
  await traceDraws(page);
  await traceFigures(page);
  assert.equal(await page.locator('#video-flash-note').isVisible(), false);
  await throttle(page);
  const seen = await playUntilSeen(page, (r) => r.video);
  const trace = (await traced(page)).slice(0, seen.drawn);
  assert.ok(trace.every((r) => r.damp === 1 && !r.note), `nothing is softened up to the pause: ${JSON.stringify(trace.filter((r) => r.damp !== 1 || r.note).slice(0, 3))}`);
  assert.equal(seen.damp, '1', 'the picture is drawn with d 1 when the note shows');
  assert.equal(seen.videoShown, true, 'the note shows');
  assert.match(seen.videoWords, /video itself flashes/);
  assert.equal(seen.guardShown, false, 'and the guard says nothing of its own');
  // One more loop, played on from the pause (HK-24, round 2): the guard acts, when it does, on the draw that first sets the
  // note, and `d` moves only from the next frame, so the paused read alone cannot see it soften.
  const loop = await playOneLoop(page);
  const stretch = (await traced(page)).slice(loop.from, loop.to);
  assert.ok(stretch.length >= 3, `the loop was traced in ${stretch.length} draws`);
  assert.ok(stretch.every((r) => r.damp === 1 && !r.note), `nothing is softened in the loop after the pause: ${JSON.stringify(stretch.filter((r) => r.damp !== 1 || r.note).slice(0, 2))}`);
});

/**
 * Plays on from a pause until the clip's own time has run one whole loop from where it was paused (`currentTime`, counted
 * across the wrap), and pauses in the same task as the draw that completes it. Bounded by 3 loops of the clip in wall
 * time from Play, as `playUntilSeen` is; past the bound, or with fewer than 3 draws traced, it fails with the draws counted
 * and the guard's figures. Returns the trace's indexes of the stretch: [from, to).
 */
async function playOneLoop(page) {
  await page.evaluate(() => {
    const video = window.__videos[0];
    const canvas = document.getElementById('picture');
    window.__loop = { from: window.__trace.length, to: null, run: 0, last: video.currentTime };
    // Made after `traceDraws`'s observer, so it runs after that draw's record is pushed.
    const watch = new MutationObserver(() => {
      const loop = window.__loop;
      let step = video.currentTime - loop.last;
      if (step < 0) step += video.duration; // the clip wrapped
      loop.run += step;
      loop.last = video.currentTime;
      if (loop.run < video.duration) return;
      watch.disconnect();
      loop.to = window.__trace.length;
      document.getElementById('play').click(); // pause
    });
    watch.observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
    window.__playedAt = performance.now();
  });
  await play(page);
  const LOOPS = 3;
  await waitFor(page, (loops) => window.__loop.to !== null || (performance.now() - window.__playedAt) / 1000 >= loops * window.__videos[0].duration, LOOPS, 60000);
  const loop = await page.evaluate(() => ({ ...window.__loop, drawn: window.__trace.length, seconds: (performance.now() - window.__playedAt) / 1000, figures: (window.__figures ?? []).slice(-12) }));
  if (loop.to === null || loop.to - loop.from < 3) {
    assert.fail(`the loop after the pause was not traced in ${LOOPS} loops of the clip (${loop.seconds.toFixed(2)} s of wall time, ${loop.run.toFixed(2)} s of the clip run): ${loop.drawn - loop.from} draws; the guard's last figures (the output's and the input's worst area): ${JSON.stringify(loop.figures)}`);
  }
  console.log(`# the loop after the pause: ${loop.to - loop.from} draws, ${loop.seconds.toFixed(2)} s of wall time`);
  await page.waitForTimeout(400); // the redraw that the pause asks for has been made
  return loop;
}

pageTest('a video that flashes by itself through the flashing effect: the guard still acts, and its words do not say the effects made it', async (page) => {
  await loadClip(page, flashing);
  await registerSquare(page);
  await traceDraws(page);
  await traceFigures(page);
  await pickSquare(page);
  // The effect flips at every frame drawn (hz 15 on the drawn frames, 30 a second), not at the video's own seconds: on a
  // slow page that draws 10 frames a second it still flashes at every one of them, more than the video's 2 a second.
  await setSlider(page, '#param-0-hz', 15);
  await setSlider(page, '#param-0-drawn', 1);
  await throttle(page);
  const seen = await playUntilSeen(page, (r) => r.note && r.video);
  assert.equal(seen.guardShown, true, 'the guard says it has softened the picture');
  assert.match(seen.guardWords, /picture was flashing/);
  assert.doesNotMatch(seen.guardWords, /effect[s]? (made|caused|add)/i, 'the words do not say the effects made it');
  assert.equal(seen.videoShown, true, 'the note that the video itself flashes shows with them');
  assert.ok(Number(seen.damp) < 1, `the picture is softened (d ${seen.damp})`);
});

pageTest('the page\'s video: a clip through the flashing effect, set to flash only in its first 2 seconds, softens while it flashes and is back at d 1 after the window drains and the climb', async (page) => {
  await withClip(page);
  await pickSquare(page);
  await setSlider(page, '#param-0-until', 2);
  // Each draw's words beside the second of the frame drawn (the presented time, noted by `notePresented`).
  await page.evaluate(() => {
    window.__timed = [];
    const canvas = document.getElementById('picture');
    new MutationObserver(() => window.__timed.push({ note: !document.getElementById('guard-note').hidden, seconds: window.__presented })).observe(canvas, { attributes: true, attributeFilter: ['data-draws'] });
  });
  await play(page);
  await waitFor(page, () => window.__trace.some((r) => r.note) && window.__trace.some((r, i, all) => !r.note && all.slice(0, i).some((q) => q.note)), null);
  await page.waitForTimeout(700);
  await pauseDrawn(page);
  const trace = await traced(page);
  const shown = trace.findIndex((r) => r.note);
  const gone = trace.findIndex((r, i) => i > shown && !r.note);
  assert.ok(shown >= 0 && gone > shown);
  assert.ok(trace.slice(0, shown).every((r) => r.damp === 1));
  assert.ok(trace.slice(shown, gone).every((r) => r.note && r.damp < 1), 'while the note shows, d is below 1');
  assert.ok(trace.slice(gone).every((r) => r.damp === 1 && !r.note && !r.retry), 'once it is gone, d is 1 and stays 1 (nothing flashes any more)');
  assert.ok(trace.slice(shown, gone).some((r) => r.damp === 0));
  // From the first act to d back at 1: the window drains (1 second), then 1 second under 1 flash, then 2 seconds of climb.
  // The time is the video's own, from the first softened frame drawn to the last: a count of draws at 30 a second read short
  // on a slow runner that skipped draws (CI, 2026-12-02: "about 3.0 seconds").
  const timed = await page.evaluate(() => window.__timed.slice());
  const first = timed.findIndex((r) => r.note);
  const last = timed.findLastIndex((r) => r.note);
  assert.ok(first >= 0 && last > first && timed.slice(first, last + 1).every((r) => r.note), 'one softened stretch');
  const seconds = timed[last].seconds - timed[first].seconds;
  console.log(`# down for ${seconds.toFixed(3)} seconds of video, in ${last - first + 1} draws`);
  assert.ok(seconds > 3 && seconds < 7, `it was down for ${seconds.toFixed(3)} seconds of video (${timed[first].seconds} to ${timed[last].seconds})`);
}, { init: notePresented });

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
