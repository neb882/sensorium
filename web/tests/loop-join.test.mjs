// FX-100: the picture goes by the course's clock. The page opens on a scene of 10 seconds that plays three times under a course of
// 30, and a loop is no break (one-course.test.mjs holds that one session draws it all): at second 10 the picture changes
// no more than it does from any frame to the next, for ketamine, the deliriants and DMT behind the lids and for LSD with "Close
// your eyes" pressed. What a visitor does still begins a new session, at the right second of the course: a move of the position, another
// version, a Compare let go over the loop; and a pause does not. The flash guard and the settle go by the same clock.
//
// The page is driven with a clock of the test's own (looptools.mjs). Where only the seconds and the values are asked about the frames are
// written down and not drawn, and so are the first 9 seconds before the loops that are looked at. Nothing here is shown to a person.
//
// Broken to prove it (docs/reports/FX-100.md): with `renderClipFrame` told the video's own second, as before, every test here fails.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch } from './support.mjs';
import { FPS, LOOP, go, press, told, withPage } from './looptools.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

const withDraft = (...given) => withPage(browser, site, ...given);

/** Goes on to second 9 with nothing drawn, and draws from there: the loop is at second 10, and a frame of a draft takes seconds on a slow machine. */
async function near(page) {
  await go(page, 9 * FPS, { stride: 5, wait: false });
  await page.evaluate(() => { window.drawing = true; });
}

/** The picture's change at the loop's first frame, against the two frames before it and the two after. */
async function join(page, what) {
  await go(page, LOOP - 4, { stride: 5 }); // six frames come to a hair over the quarter of a second that the follow takes as one run
  const rows = await go(page, LOOP + 2, { change: true });
  const at = (k) => rows.find((row) => row.at === LOOP + k);
  const beside = [-2, -1, 1, 2].map((k) => at(k).change);
  console.log(`# ${what}: ${at(0).change.toFixed(2)} levels at the loop, ${beside.map((v) => v.toFixed(2)).join(', ')} beside it`);
  assert.ok(at(0).w > 0.5, `${what}: the closed picture is what is seen at the loop (${at(0).w})`);
  assert.ok(Math.min(...beside) > 0, `${what}: the picture moves`);
  assert.ok(at(0).change <= 1.2 * Math.max(...beside), `${what}: the picture jumps at the loop: ${at(0).change} levels, beside ${beside}`);
}

for (const draft of ['ketamine', 'deliriants', 'dmt']) {
  test(`${draft}: behind the lids the picture goes on over the loop at second 10`, { timeout: 400000 }, async () => {
    await withDraft(draft, 0, { drawing: false }, async (page) => {
      await near(page);
      await join(page, draft);
    });
  });
}

test('LSD with "Close your eyes" pressed at second 8.5: the picture goes on over the loop', { timeout: 300000 }, async () => {
  await withDraft('lsd', 0, { drawing: false }, async (page) => {
    await go(page, 8.5 * FPS, { stride: 5, wait: false });
    await press(page, 'closed-eyes');
    await near(page);
    await join(page, 'LSD, the button');
  });
});

test('in the second loop a move of the position, another version and a Compare let go each begin a new session at their second of the course, and a pause does not', { timeout: 300000 }, async () => {
  await withDraft('deliriants', 0, { drawing: false }, async (page) => {
    const last = async () => (await told(page)).at(-1);
    const moveTo = async (seconds) => {
      const before = (await told(page)).length;
      await page.evaluate((value) => {
        const slider = document.getElementById('position');
        slider.value = String(value);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
      }, seconds);
      await page.waitForTimeout(50); // the clip says `seeked` in a task of its own
      await go(page, (await page.evaluate(() => window.testClock.at)) + 1);
      return (await told(page)).slice(before);
    };
    await go(page, LOOP + FPS, { stride: 5, wait: false });
    assert.ok((await last()).shut > 0.999 && !(await last()).made, 'at second 11 the lids are shut, in the session the visit began with');

    // A move lands in the loop the video is in, in a new session. The clock has gone on by one frame since.
    for (const [to, second, shut] of [[5, 15, false], [1, 11, true]]) {
      const [first] = await moveTo(to);
      assert.ok(first.made && first.index === 0, `a move to ${to} begins a new session`);
      assert.ok(first.seconds >= second - 1e-9 && first.seconds <= second + 1.01 / FPS, `a move to ${to} is drawn at second ${first.seconds} of the course`);
      assert.equal(first.shut > 0.999, shut, `with the eyes ${shut ? 'shut' : 'open'}`);
    }

    // Paused and played on, the frame is drawn again as itself and the next follows it.
    const here = await last();
    await press(page, 'play');
    await go(page, (await page.evaluate(() => window.testClock.at)) + 3, { wait: false });
    const paused = await last();
    assert.deepEqual([paused.repeat, paused.made, paused.index, paused.seconds], [true, false, here.index, here.seconds], 'a pause draws the frame on show again');
    await press(page, 'play');
    await go(page, (await page.evaluate(() => window.testClock.at)) + 1, { wait: false });
    const on = await last();
    assert.deepEqual([on.repeat, on.made, on.index], [false, false, here.index + 1], 'and play goes on in the same session');
    assert.ok(Math.abs(on.seconds - here.seconds - 1 / FPS) < 1e-9, `by one frame: ${here.seconds} and ${on.seconds}`);

    await press(page, 'another');
    await go(page, (await page.evaluate(() => window.testClock.at)) + 1, { wait: false });
    const other = await last();
    assert.ok(other.made && other.index === 0, 'another version begins a new session');
    assert.ok(Math.abs(other.seconds - on.seconds - 1 / FPS) < 1e-9, `at the second the course was at: ${other.seconds}`);
  });
  await withDraft('deliriants', 0, { drawing: false }, async (page) => {
    // Held from second 9.5 to 19.5: over a loop, to the very frame of the video it was pressed at.
    await go(page, 9.5 * FPS, { stride: 5, wait: false });
    const before = (await told(page)).length;
    const compare = (kind) => page.evaluate((type) => document.getElementById('compare').dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1 })), kind);
    await compare('pointerdown');
    await go(page, 19.5 * FPS, { stride: 5, wait: false });
    assert.equal((await told(page)).length, before, 'while Compare is held nothing is drawn through the effects');
    await compare('pointerup');
    const after = (await told(page)).slice(before);
    assert.equal(after.length, 1);
    assert.ok(after[0].made && Math.abs(after[0].seconds - 19.5) < 1e-9, `let go it is a new session at second 19.5 of the course: ${JSON.stringify(after[0])}`);
  });
});

test('the flash guard and the settle of a view at rest go by the course too: neither stands still after a loop', { timeout: 300000 }, async () => {
  await withDraft('psilocybin', 0, { drawing: false }, async (page) => {
    // A cut that the follow is said to have seen in the second loop knocks the view back: the frame after it is drawn weaker.
    const cut = LOOP + 5;
    await page.evaluate(async (at) => {
      window.cutAt = at;
      const { Guard } = await import(new URL('./lib/guard.js', location.href));
      window.clocks = [];
      for (const name of ['begin', 'finish']) {
        const own = Guard.prototype[name];
        Guard.prototype[name] = function guarded(...given) {
          const [seconds, repeat] = given.slice(name === 'begin' ? 0 : 1);
          if (!repeat) window.clocks.push([name, seconds]);
          return own.apply(this, given);
        };
      }
    }, cut);
    await go(page, LOOP + 10, { wait: false });
    // Both read at once, and without the redraws: one of the last frame can come late on a slow machine.
    const [every, clocks] = await page.evaluate(() => [window.told, window.clocks]);
    const all = every.filter((frame) => frame.at > 0 && !frame.repeat);
    for (const name of ['begin', 'finish']) {
      const given = clocks.filter(([which]) => which === name).map(([, seconds]) => seconds);
      assert.equal(given.length, all.length);
      all.forEach((frame, k) => assert.ok(Math.abs(given[k] - frame.at / FPS) < 1e-9, `the guard's ${name} is given second ${given[k]} at second ${frame.at / FPS} of the course`));
    }
    // Of the open list's values, those that held still over the frame before: how far the one that falls most does.
    const at = (n) => all.find((frame) => frame.at === n).values;
    const [before, here, next] = [at(cut - 1), at(cut), at(cut + 1)];
    const falls = here.flatMap((value, i) => Object.keys(value).filter((key) => value[key] > 1e-3 && Math.abs(value[key] / before[i][key] - 1) < 0.02).map((key) => 1 - next[i][key] / value[key]));
    assert.ok(Math.max(...falls) > 0.1, `the view is knocked back by a cut in the second loop (${Math.max(...falls)})`);
  });
});
