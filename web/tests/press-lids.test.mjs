// FX-100 with PF-05: after a press the picture's lids and the sound go by one clock, that of the course, which starts at the press. Pressed at
// second 8 and at second 22 of the opening scene, the picture's lids are shut in the seconds in which the sound goes behind them, in the
// first round, whose come-up is short, and in the next. A blink that begins in the first seconds after a press is passed by whole, by both, and lids that
// shut come down from open. A new session begins where the course starts again, in the middle of the video, and at no loop. A choice in "Come
// up" moves the course, and what was drawn before is given up. Over a video of the visitor's own of 60 seconds, pressed at 22, the two are shut together
// as well, and a move back over the start of a later round begins the course again, in the picture and the sound. A pause outside a blink changes nothing of what the effects are told.
// The page is driven with a clock of the test's own and its frames are written down and not drawn (looptools.mjs); of the sound it is what
// the page asks its worker for that is read (`viewClosed` and `blinkSpans` of lib/sound/render.js). Nothing is shown or played to a person.
//
// Broken to prove it: docs/reports/FX-100.md has each line.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { COURSE, FPS, INTENSITY, go, press, tellFrames, told, withPage } from './looptools.mjs';
import { openingVideo, ready } from './pagetools.mjs';
import { encodeClip } from './savetools.mjs';
import { loadClip } from './videotools.mjs';
import { draftAt } from './scenetools.mjs';
import { blinkSpans, viewClosed } from '../lib/sound/render.js';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

const withDraft = (...given) => withPage(browser, site, ...given);

/** Presses a substance as the scene stands or plays, and waits until its file is read and its sound made. The page's clock stands meanwhile. */
async function pressDraft(page, draft) {
  await page.evaluate(async (name) => {
    document.querySelector(`#substances [data-profile="${name}-draft"]`).click();
    await window.testClock.quiet();
  }, draft);
  assert.equal(await page.locator('#intensity').inputValue(), String(INTENSITY[draft]));
  await soundMade(page);
}

/** Waits until the sound asked for last has come in: by a timer, since the page's animation frames wait for the test. */
const soundMade = (page) => page.waitForFunction(() => { const s = window.sensorium.soundState(); return s.done >= s.asked && !s.busy; }, null, { polling: 50 });

/** Whether the sound is behind the lids at each frame, by what the page asked of its worker last: `shut` as the picture has it, and `heard`, whether the closed sound is in it. */
function soundAt(frames, asks, draft, version, length = COURSE / FPS) {
  const profile = draftAt(draft, version); // the version's own spreads, as the page has them
  const rate = 1000;
  const size = Math.round(length * rate);
  const place = profile.effects.findIndex((use) => use.effect.name === 'blinks');
  const made = asks.map(({ rise, fall, start, held, pictureFixed }) => {
    const options = { rise, fall, held, fixed: pictureFixed[place] ?? {}, comedown: profile.comedown ?? null, comeup: profile.comeup ?? null, version };
    return { start, view: viewClosed(profile.effects, INTENSITY[draft], size, rate, options), spans: blinkSpans(profile, INTENSITY[draft], size, rate, options) };
  });
  return frames.map((frame) => {
    const { start, view, spans } = made[frame.asked - 1];
    const n = Math.round((((frame.track - start) % length) + length) % length * rate) % size;
    return { shut: view[n] > 0.999, heard: spans.some(({ first, last, weight }) => n >= first && n < last && weight[n - first] > 0) };
  });
}

/** Moves the blinks' own sliders by hand, as Tune does: `{ parameter: value }`. */
const setBlinks = (page, values) => page.evaluate((given) => {
  for (const [name, value] of Object.entries(given)) {
    const row = [...document.querySelectorAll('.param')].find((one) => one.dataset.param === name && one.closest('.fx, li, div')?.parentElement && document.querySelector(`#param-${one.dataset.place}-uneven`));
    const slider = row.querySelector('input');
    slider.value = String(value);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }
}, values);

const CASES = [
  { draft: 'lsd', at: 8 },
  { draft: 'dmt', at: 22 },
  { draft: 'deliriants', at: 22 },
  { draft: 'ketamine', at: 8, paused: true },
  { draft: 'ketamine', at: 8, version: 7 },
  // A blink moved by hand into the first seconds, which lasts past the end of the slow come-up: it is passed by, its linger too, and the next is not.
  { draft: 'lsd', at: 8, version: 3, paused: true, fixed: { first: 3.8, shut: 6, every: 14, uneven: 0 }, passes: 3.8 },
  // With no come-up nothing is held: the blink a course opens in is drawn and heard.
  { draft: 'dmt', at: 5, version: 65, rise: 'none' },
];
for (const { draft, at, paused = false, version = 0, fixed = null, passes = null, rise = null } of CASES) {
  test(`${draft} pressed at second ${at}${version ? `, version ${version}` : ''}${paused ? ', paused, and played' : ''}${fixed ? ', with a blink moved by hand into the first seconds' : ''}${rise ? ', with no come-up' : ''}: the lids are shut in the seconds in which the sound goes behind them, in the first round and the next; a blink that begins in the first seconds is passed by whole`, { timeout: 300000 }, async () => {
    await withDraft('psilocybin', version, { drawing: false }, async (page) => {
      if (rise) await page.evaluate((name) => { const list = document.getElementById('rise'); list.value = name; list.dispatchEvent(new Event('change', { bubbles: true })); }, rise);
      await go(page, at * FPS, { stride: 5, wait: false });
      if (paused) await press(page, 'play');
      await pressDraft(page, draft);
      if (fixed) {
        await setBlinks(page, fixed);
        await soundMade(page);
      }
      if (paused) {
        await go(page, at * FPS + 2, { wait: false });
        await press(page, 'play');
      }
      const began = await page.evaluate(() => ({ told: window.told.length, at: window.testClock.at }));
      // To a little past the end of the slow come-up, from where its sound may be asked for; what is asked for there is waited for.
      await go(page, began.at + 1, { wait: false });
      const first = (await told(page)).at(-1).seconds;
      await go(page, began.at + Math.round((10.5 - first) * FPS), { wait: false });
      await soundMade(page);
      await go(page, began.at + 14 * FPS, { wait: false });
      await soundMade(page);
      await go(page, began.at + 45 * FPS, { wait: false });
      const frames = (await told(page)).slice(began.told).filter((frame) => !frame.repeat);
      const asks = await page.evaluate(() => window.askedSound);
      const { from } = await page.evaluate(() => window.sensorium.courseState());
      assert.ok(asks.at(-1).start === from && asks.at(-1).held === 0 && asks[frames[0].asked - 1].held === (rise ? 0 : 4), `the sounds asked for: ${JSON.stringify(asks)}`);
      const sound = soundAt(frames, asks, draft, version);
      const course = (frame) => (((frame.track - from) % 30) + 30) % 30;
      frames.forEach((frame, k) => {
        const near = [k - 1, k + 1].some((n) => sound[n] && sound[n].shut !== sound[k].shut); // on the very edge a millisecond decides
        assert.ok(near || (frame.shut > 0.999) === sound[k].shut, `at second ${course(frame).toFixed(3)} of the course the picture's lids are shut: ${frame.shut}, and the sound's: ${sound[k].shut}`);
        assert.ok(near || !(frame.shut > 0.999) || sound[k].heard || frames[k - 1]?.shut < 0.999, `at second ${course(frame).toFixed(3)} the lids are shut and the closed sound is not heard`);
        const heardEdge = [k - 1, k + 1].some((n) => sound[n] && sound[n].heard !== sound[k].heard);
        assert.ok(heardEdge || !sound[k].heard || frame.shut > 0 || frame.lingers, `at second ${course(frame).toFixed(3)} the closed sound is heard with the eyes open`);
      });
      const again = frames.findIndex((frame, k) => k > 0 && frame.seconds < frames[k - 1].seconds);
      if (passes !== null) {
        const round = frames.slice(0, again);
        const [blink] = [[passes, passes + fixed.shut + 3]];
        const inside = round.filter((frame) => frame.seconds > blink[0] && frame.seconds < blink[1]);
        assert.ok(inside.length > 6 * FPS && inside.every((frame) => frame.shut === 0 && !frame.lingers), 'the blink is not seen, nor the closed picture after it');
        const lids = round.map((frame) => (frame.shuts ?? []).filter(([, b]) => b < frame.seconds + 20));
        assert.ok(lids.every((list) => list.every(([a]) => a > passes + 5)), `the effects are told of no lids there, before, during or after: ${JSON.stringify(lids.find((list) => list.some(([a]) => a <= passes + 5)))}`);
        assert.ok(round.filter((frame) => frame.seconds > 3.1 && frame.seconds < 19).every((frame) => frame.shuts !== null) && lids.some((list) => list.length > 0), 'and of the next they are');
      }
      const lengths = [frames.slice(0, again), frames.slice(again)].map((round) => (round.filter((frame) => frame.shut > 0.999).length / FPS).toFixed(2));
      console.log(`# ${draft} pressed at ${at} s: shut for ${lengths[0]} s of the first round, and ${lengths[1]} s of the ${((frames.length - again) / FPS).toFixed(1)} of the next that were looked at; first round's blinks before ${asks[frames[0].asked - 1].held.toFixed(2)} s passed by`);
      assert.ok(again > 0 && frames[again].made && frames[again].index === 0, 'a new session begins as the course starts again, in the middle of the video');
      assert.deepEqual(frames.filter((frame) => frame.made).map((frame) => frames.indexOf(frame)).filter((k) => k > 0), [again], 'and at no other place, a loop of the video included');
      assert.ok(frames[again - 1].shut < 0.999 && Number(lengths[0]) > 1, 'the lids are shut in the first round');
      const shutFrom = frames.slice(0, again).filter((frame, k, all) => frame.shut > 0 && !(all[k - 1]?.shut > 0));
      // Lids that shut come down from open: never at once.
      // But where the course opens in a blink with no come-up, whose lids only open.
      assert.ok(shutFrom.slice(rise ? 1 : 0).every((frame) => frame.shut < 0.2), `the lids come down from open: ${shutFrom.map((frame) => frame.shut)}`);
    });
  });
}

test('a choice in "Come up" after a press moves the course, and what was drawn before is given up', { timeout: 120000 }, async () => {
  await withDraft('psilocybin', 0, { drawing: false }, async (page) => {
    await go(page, 4 * FPS, { stride: 5, wait: false });
    await pressDraft(page, 'deliriants');
    await go(page, 5 * FPS, { wait: false });
    const before = (await told(page)).at(-1);
    assert.ok(before.seconds < 3, `the course began at the press: ${before.seconds}`);
    await page.evaluate(() => { document.getElementById('rise').dispatchEvent(new Event('change', { bubbles: true })); });
    await go(page, 5 * FPS + 1, { wait: false });
    const after = (await told(page)).at(-1);
    assert.ok(after.made && after.index === 0 && Math.abs(after.seconds - 5 - 1 / FPS) < 1e-9, `a leap forward is a new session: ${after.seconds}, ${after.made}`);
  });
});

test('a pause outside a blink leaves the lids their schedule, and inside one the eyes are held open', { timeout: 120000 }, async () => {
  // The last is while the lids are open again and the closed picture lingers, which is held open as well.
  // The lids of LSD in version 1 are shut from about second 10.7 to 13.5.
  for (const [draft, second, shut, lingers, version = 0] of [['deliriants', 8, true, false], ['deliriants', 14, false, false], ['dmt', 16, false, true], ['lsd', 13, true, false, 1]]) {
    await withDraft(draft, version, { drawing: false }, async (page) => {
      await go(page, second * FPS, { stride: 5, wait: false });
      const playing = (await told(page)).at(-1);
      await press(page, 'play');
      await go(page, second * FPS + 2, { wait: false });
      const paused = (await told(page)).at(-1);
      const closed = ({ values }) => values.find((value) => 'uneven' in value && 'lids' in value).closed;
      assert.deepEqual([playing.shut > 0.999, playing.lingers], [shut, lingers]);
      if (!shut) assert.ok(closed(playing) > 0.999, 'the blinks are at their strength there');
      assert.ok(paused.repeat && paused.seconds === playing.seconds && paused.shut === 0 && !paused.lingers, `at second ${second} the pause is the frame on show, eyes open`);
      assert.equal(closed(paused), shut || lingers ? 0 : closed(playing), `at second ${second} the blinks' own strength`);
    });
  }
});

/** The page on a grey video of the visitor's own with a tone in it, `seconds` long, paused on its first frame; its frames are told and not drawn. */
async function ownVideo(seconds, body) {
  const { page, problems } = await openPage(browser, site, { course: null, start: null, flashing: 'made', tune: false });
  try {
    await ready(page);
    await openingVideo(page);
    // The scene is held still first: drawn in software beside it, the encoding took two and a half minutes.
    await page.waitForFunction(() => document.getElementById('play').textContent === 'Pause');
    await press(page, 'play');
    const grey = { count: 6, width: 64, height: 36, rgb: Array.from({ length: 6 }, (_, n) => new Uint8Array(64 * 36 * 3).fill(60 + 20 * n)) };
    const clip = await encodeClip(page, grey, { fps: 6, repeat: seconds, tone: 330 });
    await tellFrames(page, false);
    await loadClip(page, clip, 'mine.webm');
    await body(page);
    assert.deepEqual(problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
}

// By the drafts' own schedules, with a press on a paused video, which stands at 3.05 of the course: in how many of the versions 0 to 199 the
// eyes never shut in its first round of 30 seconds. With the hold to 6.05 it was 18, 5, 23, 133 and 61.
// Psilocybin's was 15 until DR-23 gave its blinks a `first` of about 12 seconds.
const NEVER = { psilocybin: 0, lsd: 0, dmt: 7, ketamine: 0, deliriants: 0 };

test('by the schedule alone: over 200 versions, how many never shut the eyes in the first round after a press on a paused video', { timeout: 60000 }, () => {
  const counted = Object.fromEntries(Object.keys(NEVER).map((draft) => {
    let never = 0;
    for (let version = 0; version < 200; version++) {
      const profile = draftAt(draft, version);
      const view = viewClosed(profile.effects, INTENSITY[draft], 3000, 100, { rise: 3, fall: 10, held: 4, comedown: profile.comedown ?? null, comeup: profile.comeup ?? null, version });
      if (!view.subarray(305).some((shut) => shut > 0.999)) never += 1;
    }
    return [draft, never];
  }));
  console.log(`# never shut, of 200 versions: ${JSON.stringify(counted)}`);
  assert.deepEqual(counted, NEVER);
});

// The deliriants' second blink begins at 24.0 and is open again at 25, as in one-course.test.mjs (DR-25; 5.13 before).
for (const [draft, shutFor] of [['ketamine', 6.5], ['deliriants', 5.63]]) {
  test(`${draft} pressed on a chosen video of 30 seconds that was never played, and played: the lids are shut for the seconds of its own blinks`, { timeout: 120000 }, async () => {
    await ownVideo(30, async (page) => {
      await page.evaluate((name) => document.querySelector(`#substances [data-profile="${name}-draft"]`).click(), draft);
      await page.waitForFunction((name) => document.getElementById('profile-title').textContent.toLowerCase().startsWith(name), draft);
      const { held, at } = await page.evaluate(() => { window.told.length = 0; return window.sensorium.courseState(); });
      assert.ok(held === 4 && Math.abs(at - 3.05) < 1e-6, `the hold ends at ${held}, and the picture stands at ${at}`);
      await press(page, 'play');
      await page.evaluate(() => { window.sensorium.videoElement().playbackRate = 4; });
      // The frames of one round, given back by the look that finds its last second there, or the next round begun: at this speed that second
      // is a quarter of one, and the course goes on.
      const round = await page.waitForFunction(() => {
        const fresh = window.told.filter((frame) => !frame.repeat);
        const next = fresh.findIndex((frame, k) => k > 0 && frame.seconds < fresh[k - 1].seconds);
        if (next > 0) return fresh.slice(0, next);
        return fresh.at(-1)?.seconds > 29 ? fresh : null;
      }, null, { polling: 100 });
      const frames = await round.jsonValue();
      assert.ok(frames.at(-1).seconds > 27.5, `the round goes to its end, not to ${frames.at(-1).seconds} s of 30`);
      // Each frame stands until the next, of a video of 6 frames a second.
      const seconds = frames.reduce((sum, frame, k) => sum + (frame.shut > 0.999 && frames[k + 1]?.seconds > frame.seconds ? frames[k + 1].seconds - frame.seconds : 0), 0);
      console.log(`# ${draft} from a paused start: shut for ${seconds.toFixed(2)} s, by ${frames.length} frames`);
      assert.ok(Math.abs(seconds - shutFor) < 0.5, `shut for ${seconds} s, and not ${shutFor}`);
    });
  });
}

test('over a video of 60 seconds, pressed at second 22, the picture is shut and the sound is in the same seconds, round the video\'s end too', { timeout: 240000 }, async () => {
  await ownVideo(60, async (page) => {
    await page.evaluate(() => {
      const slider = document.getElementById('position');
      slider.value = '22';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press(page, 'play');
    await page.waitForFunction(() => { const c = window.sensorium.courseState(); return c.seconds >= 22 && c.seconds < 30; });
    await page.evaluate(() => document.querySelector('#substances [data-profile="lsd-draft"]').click());
    await page.waitForFunction(() => document.getElementById('profile-title').textContent.startsWith('LSD'));
    // The sound is asked for a tenth of a second after the press, or once the one before is made. A frame before that is still of the sound before.
    await page.waitForFunction(() => window.askedSound.at(-1)?.start === window.sensorium.courseState().from);
    const from = await page.evaluate(() => {
      window.told.length = 0;
      window.sensorium.videoElement().playbackRate = 6; // the frames are not drawn, and each is told its own second
      return window.sensorium.courseState().from;
    });
    await page.waitForFunction(() => window.sensorium.courseState().at > 50, null, { polling: 100 });
    const frames = (await told(page)).filter((frame) => !frame.repeat && frame.asked > 0);
    const asks = await page.evaluate(() => window.askedSound);
    const { length } = await page.evaluate(() => window.sensorium.courseState().span);
    assert.ok(Math.abs(length - 60) < 0.2 && from > 20.9 && from < 29, `a course of ${length} s from ${from}`);
    assert.equal(asks[frames[0].asked - 1].start, from, 'the sound is made for the course from the press');
    const sound = soundAt(frames, asks, 'lsd', 0, length);
    const spans = (shut) => frames.reduce((all, frame, k) => {
      if (shut[k] && shut[k - 1]) all.at(-1)[1] = frame.track; else if (shut[k]) all.push([frame.track, frame.track]);
      return all;
    }, []).map(([a, b]) => `${a.toFixed(1)} to ${b.toFixed(1)}`);
    const [picture, heard] = [frames.map((frame) => frame.shut > 0.999), sound.map(({ shut }) => shut)];
    console.log(`# from ${from.toFixed(2)} s of the video, ${frames.length} frames: the picture is shut at ${spans(picture).join(', ')}; the sound at ${spans(heard).join(', ')}`);
    assert.ok(spans(picture).length >= 2, 'the view shuts more than once');
    frames.forEach((frame, k) => {
      const edge = [k - 1, k + 1].some((n) => sound[n] && heard[n] !== heard[k]);
      assert.ok(edge || picture[k] === heard[k], `at second ${frame.track} of the video the picture is shut: ${picture[k]}, the sound: ${heard[k]}`);
      assert.ok(edge || !picture[k] || sound[k].heard, `at second ${frame.track} the closed sound is not heard`);
    });
    assert.ok(frames.at(-1).track < 22, 'past the video\'s end');
  });
});

test('in a later round a move back over the round\'s start begins the course again there, with its sound; one that stays inside changes nothing', { timeout: 120000 }, async () => {
  await withDraft('psilocybin', 0, { drawing: false }, async (page) => {
    await go(page, 22 * FPS, { stride: 5, wait: false });
    await pressDraft(page, 'lsd'); // the course starts at 21, and again there 29 seconds on
    await go(page, 22 * FPS + 30 * FPS, { stride: 5, wait: false });
    await soundMade(page);
    const state = () => page.evaluate(() => window.sensorium.courseState());
    const before = await state();
    assert.ok(!before.quick && before.lap === 2 && before.at > 0.5 && before.at < 3, `in the next round: ${JSON.stringify(before)}`);
    const move = async (to) => {
      await page.evaluate((value) => {
        const slider = document.getElementById('position');
        slider.value = String(value);
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      }, to);
      await page.waitForTimeout(50); // the clip says `seeked` in a task of its own
      await go(page, (await page.evaluate(() => window.testClock.at)) + 1);
      await soundMade(page);
      return { ...(await state()), start: await page.evaluate(() => window.askedSound.at(-1).start), frame: (await told(page)).at(-1) };
    };
    const inside = await move(before.from - 20 + 0.4);
    assert.deepEqual([inside.from, inside.quick], [before.from, false], 'inside the round');
    const over = await move(0.25);
    assert.ok(over.quick && over.at >= 1 && over.at < 1.2 && Math.abs(over.from - 19.25) < 0.05, `over its start: ${JSON.stringify(over)}`);
    assert.equal(over.start, over.from, 'the sound is asked for from there');
    assert.ok(over.frame.made && Math.abs(over.frame.seconds - over.at) < 1e-9 && over.now >= 0.2 * 0.5);
  });
});
