// WB-71: the full view, in which the picture fills the window with the substances, the intensity and the bar over it. This file
// proves that it fills the window with and without a browser's own full screen, turned a quarter on a touch screen held upright
// where the picture is wide, and not where it is tall or the phone is held sideways; that a finger moves both sliders of a turned
// view; that the words that warn, and the page's message, are seen in it; that a substance pressed there is chosen, while a press
// with the controls gone only brings them back; that the controls go by themselves, and not from under the keyboard's focus or a
// finger; that a page pinched in is no trap; that the button, Escape and going back each leave it with the page where it was; that a
// browser that refuses full screen has the same view; that a panel on the page never leaves the slider cut in half; and that the
// screen's lock is asked for once while something plays and let go after. The phone is Chromium's emulation of a touch screen, and
// no real one. The lock is a stand-in, as the tests' browser refuses a real one. Nothing here is shown to a person.
// Broken to prove it: docs/reports/WB-71.md lists each break and the test that failed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, uv, ROOT, WEB } from './support.mjs';
import { ready } from './pagetools.mjs';
import { choosePicture } from './uitools.mjs';

let site, browser, folder, photo;
before(async () => {
  folder = tempFolder('fill-screen');
  site = await serve();
  browser = await launch();
  photo = path.join(folder, 'photo.jpg'); // a phone's photo, held upright: 3024 by 4032
  uv(['python', '-c', `from PIL import Image
im = Image.open(${JSON.stringify(path.join(WEB, 'scenes/dream/living-room.jpg'))})
im.crop((200, 0, 578, 504)).resize((3024, 4032)).save(${JSON.stringify(photo)}, quality=80)`]);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const LOOK = { profile: 'psilocybin-draft', intensity: 0.5, byHand: true, rise: 'none', fall: 'none', course: 2 };
const PLAIN = { ...LOOK, profile: '' }; // no profile, for the tests that count what a playing scene asks for
// No test here judges a draft. Each draft is answered with one light effect under its own name: on CI's machine the psilocybin draft took
// about 50 seconds a test in software, and the file 1064 (run 51741539790, which ran out of its time).
const LIGHT = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));

/**
 * Put in the page before it loads: `holdStay()` holds the page's 2.5 seconds after a touch (`FULL_STAY` in web/app.js), and `letStay()` lets
 * them go. One that is asked for meanwhile begins when it is let go. A finger is put down from outside the page, and on a slow machine it can
 * come later than the controls stay.
 */
function stay() {
  const [later, forget] = [window.setTimeout.bind(window), window.clearTimeout.bind(window)];
  const kept = new Map(); // by the number the page was given: what begins the 2.5 seconds, and once they are begun their own number
  let holding = false;
  let asked = 0; // since `holdStay`
  let last = 0;
  window.setTimeout = (callback, ms, ...rest) => {
    if (ms !== 2500 || !holding) return later(callback, ms, ...rest);
    asked += 1;
    last -= 1;
    kept.set(last, () => later(callback, ms, ...rest));
    return last;
  };
  window.clearTimeout = (id) => {
    if (typeof kept.get(id) === 'number') forget(kept.get(id));
    if (!kept.delete(id)) forget(id);
  };
  window.holdStay = () => { holding = true; asked = 0; };
  window.letStay = () => {
    if (!asked) throw new Error('no wait of 2.5 seconds was held: has the page another length for it?');
    holding = false;
    for (const [id, begin] of kept) if (typeof begin === 'function') kept.set(id, begin());
  };
}

/**
 * A later visit on a touch screen, opened on the page's own scene. `full` is what the browser says to a request for full screen:
 * 'none' has none, 'refuses' has one and refuses it, 'has' is the tests' browser as it is. The scene is paused unless `playing`.
 */
function phoneTest(name, { width = 390, height = 844, touch = true, full = 'none', playing = false, memory = LOOK, init = null }, body) {
  test(name, { timeout: 180000 }, async () => {
    const phone = {
      async newPage(options) {
        const page = await browser.newPage({ ...options, hasTouch: touch, isMobile: touch });
        await page.route('**/profiles/*-draft.json', (route) => route.fulfill({ json: { ...LIGHT, name: path.basename(new URL(route.request().url()).pathname, '.json') } }));
        await page.addInitScript(([how, kept]) => {
          if (how === 'none') Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false, configurable: true });
          if (how === 'refuses') Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('refused, for a test'));
          if (localStorage.getItem('sensorium.settings') === null) localStorage.setItem('sensorium.settings', JSON.stringify(kept));
        }, [full, memory]);
        await page.addInitScript(stay);
        return page;
      },
    };
    const opened = await openPage(phone, site, { width, height, tune: false, start: null, init });
    const { page } = opened;
    try {
      await ready(page);
      await page.waitForFunction(() => document.getElementById('play').dataset.playing === 'true');
      if (!playing) await pause(page);
      await body(page);
      assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
      assert.equal(await page.locator('#message').isVisible(), false, 'and the page has said nothing');
    } finally {
      await page.close();
    }
  });
}

const pause = async (page) => {
  await page.evaluate(() => document.getElementById('play').click());
  await page.waitForFunction(() => document.getElementById('play').dataset.playing === 'false');
};
const isFull = (page) => page.evaluate(() => document.getElementById('app').dataset.full === 'true');
const live = (page, on = 'true') => page.waitForFunction((want) => document.getElementById('app').dataset.live === want, on);
const enter = async (page) => {
  await page.evaluate(() => document.getElementById('full-screen').click());
  assert.equal(await isFull(page), true, 'the view opens at the press');
};
const holdStay = (page) => page.evaluate(() => window.holdStay());
const letStay = (page) => page.evaluate(() => window.letStay());
/** Shows the controls again, as a move of the finger over them does, and holds them until `letStay`: once the finger is down. */
const wake = async (page) => { await page.evaluate(() => { window.holdStay(); document.getElementById('app').click(); }); await live(page); };
/** A watch set up in the page before a finger is put down, and the wait for what it saw: the controls take presses again, for 2.5 seconds. */
const watchLive = (page) => page.evaluate(() => {
  const app = document.getElementById('app');
  window.cameLive = false;
  const observer = new MutationObserver(() => { if (app.dataset.live === 'true') { window.cameLive = true; observer.disconnect(); } });
  observer.observe(app, { attributes: true, attributeFilter: ['data-live'] });
});
const cameLive = (page) => page.waitForFunction(() => window.cameLive);

/** The picture as it lies on the screen: its own width and height, whichever way the view is turned, and whether it is turned. */
const pictureOf = (page) => page.evaluate(() => {
  const canvas = document.getElementById('picture');
  const turned = document.getElementById('app').dataset.turned === 'true';
  const box = canvas.getBoundingClientRect();
  const [w, h] = turned ? [box.height, box.width] : [box.width, box.height];
  const scale = Math.min(w / canvas.width, h / canvas.height); // object-fit: contain
  return { turned, width: Math.round(canvas.width * scale), height: Math.round(canvas.height * scale), inside: box.left >= -0.5 && box.top >= -0.5 && box.right <= innerWidth + 0.5 && box.bottom <= innerHeight + 0.5 };
});

const middle = (page, selector) => page.locator(selector).evaluate((element) => { const r = element.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const tap = async (page, selector) => { const { x, y } = await middle(page, selector); await page.touchscreen.tap(x, y); };
/** The same in the view with its controls shown. */
const wakeAndTap = async (page, selector) => { const { x, y } = await middle(page, selector); await wake(page); await page.touchscreen.tap(x, y); await letStay(page); };

/** Real touch events, through a session made before the controls are woken. `put`, `move` and `lift` each take where the fingers are. */
async function fingers(page) {
  const session = await page.context().newCDPSession(page);
  const send = (type) => (...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints: touchPoints.map(({ x, y }, id) => ({ x, y, id })) });
  return { put: send('touchStart'), move: send('touchMove'), lift: () => send('touchEnd')() };
}
const LSD = '#substances .chip[data-profile="lsd-draft"]';
const chosen = (page) => page.locator('#profile-list').inputValue();

/** A finger put down at a slider's `from`, drawn along it to `to` and lifted: shares of its range, sent as touch events. */
async function drag(page, selector, thumb, from, to) {
  const points = await page.locator(selector).evaluate((slider, [knob, a, b]) => {
    const box = slider.getBoundingClientRect();
    const turned = document.getElementById('app').dataset.turned === 'true';
    const at = (share) => (turned
      ? { x: box.left + box.width / 2, y: box.top + knob / 2 + (box.height - knob) * share }
      : { x: box.left + knob / 2 + (box.width - knob) * share, y: box.top + box.height / 2 });
    return Array.from({ length: 11 }, (_, i) => at(a + (b - a) * (i / 10)));
  }, [thumb, from, to]);
  const hand = await fingers(page);
  await wake(page);
  await hand.put(points[0]);
  await letStay(page);
  for (const point of points.slice(1)) await hand.move(point);
  await hand.lift();
}

// ---- its size ----

for (const [width, height, full, wide, high] of [[390, 844, 'none', 693, 390], [390, 844, 'has', 693, 390], [320, 568, 'none', 568, 320]]) {
  phoneTest(`at ${width} by ${height}, ${full === 'none' ? 'in a browser with no full screen' : 'with the browser\'s own full screen'}, the opening scene fills the screen, turned a quarter: ${wide} by ${high}`, { width, height, full }, async (page) => {
    assert.equal(await page.locator('#full-screen').isVisible(), true, 'the button is there');
    await tap(page, '#full-screen');
    await page.waitForFunction(() => document.getElementById('app').dataset.full === 'true');
    if (full === 'has') await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
    const got = await pictureOf(page);
    assert.ok(got.turned && got.inside, JSON.stringify(got));
    assert.ok(Math.abs(got.width - wide) <= 1 && Math.abs(got.height - high) <= 1, `${got.width} by ${got.height}`);
    // Nothing else of the page is on the screen, and nothing in the view is past its edge, with every button a scene can have.
    const rest = await page.evaluate(() => {
      document.getElementById('sound-toggle').hidden = false;
      const wrong = [];
      for (const id of ['own-open', 'save-open', 'tune-open', 'about-link', 'caution', 'test-video-note', 'preview-note']) if (document.getElementById(id).getClientRects().length) wrong.push(`#${id} is shown`);
      const { left, top, right, bottom } = document.getElementById('app').getBoundingClientRect();
      if (Math.abs(left) > 1 || Math.abs(top) > 1 || Math.abs(right - innerWidth) > 1 || Math.abs(bottom - innerHeight) > 1) wrong.push(`the view is from ${left}, ${top} to ${right}, ${bottom}`);
      for (const e of document.querySelectorAll('#substances .chip, #intensity-group, #stage-bar button:not([hidden]), #position')) {
        const r = e.getBoundingClientRect();
        if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) wrong.push(`${e.id || e.textContent} is past the edge`);
        if (e.matches('button') && Math.min(r.width, r.height) < 39.9) wrong.push(`${e.id || e.textContent} is under 40 pixels`);
      }
      return wrong;
    });
    assert.deepEqual(rest, []);
    if (full === 'has') return; // a window in full screen cannot be given another size here
    // The phone turned sideways takes the turn away.
    await page.setViewportSize({ width: height, height: width });
    await page.waitForFunction(() => document.getElementById('app').dataset.turned === 'false');
    const flat = await pictureOf(page);
    assert.ok(flat.inside && Math.abs(flat.width - wide) <= 1 && Math.abs(flat.height - high) <= 1, `held sideways it is as large: ${flat.width} by ${flat.height}`);
  });
}

phoneTest('a tall photo of 3024 by 4032 is as wide as a phone held upright and is not turned, and a finger moves its intensity', { memory: { ...LOOK, drawSize: '640' } }, async (page) => {
  await choosePicture(page, photo); // drawn small, by hand: Auto would draw it whole once it is paused, which takes a minute in software
  await page.waitForFunction(() => { const c = document.getElementById('picture'); return c.height > c.width; });
  await pause(page);
  await enter(page);
  const got = await pictureOf(page);
  assert.deepEqual(got, { turned: false, width: 390, height: 520, inside: true });
  await drag(page, '#intensity', 24, 0.5, 0.9);
  const value = Number(await page.locator('#intensity').inputValue());
  assert.ok(Math.abs(value - 0.9) <= 0.04, `the intensity is ${value}`);
});

phoneTest('with a mouse and no touch a window higher than wide is not turned', { touch: false }, async (page) => {
  await enter(page);
  const got = await pictureOf(page);
  assert.ok(!got.turned && got.width === 390, JSON.stringify(got));
});

phoneTest('on a desktop, 1440 by 900, the picture is as wide as the window and the intensity runs along it', { width: 1440, height: 900, touch: false }, async (page) => {
  await enter(page);
  assert.deepEqual(await pictureOf(page), { turned: false, width: 1440, height: 810, inside: true });
  const { width } = await page.locator('#intensity').boundingBox();
  assert.ok(width > 1000, `the intensity is ${width} wide`);
});

// ---- the sliders of a turned view ----

phoneTest('turned, a finger along the intensity from 0.5 to 0.9 sets it', {}, async (page) => {
  await enter(page);
  await drag(page, '#intensity', 24, 0.5, 0.9);
  const value = Number(await page.locator('#intensity').inputValue());
  assert.ok(Math.abs(value - 0.9) <= 0.04, `the intensity is ${value}`);
  assert.equal(await page.locator('#intensity-value').textContent(), value.toFixed(2), 'and the page has taken it');
});

phoneTest('turned, a finger along the position to its middle moves the paused scene to half its length', {}, async (page) => {
  await enter(page);
  await drag(page, '#position', 12, 0.1, 0.5);
  await page.waitForFunction(() => { const length = Number(document.getElementById('position').max); return Math.abs(window.sensorium.shownSeconds() / length - 0.5) <= 0.05; }).catch(() => {});
  const { at, length, words } = await page.evaluate(() => ({ at: window.sensorium.shownSeconds(), length: Number(document.getElementById('position').max), words: document.getElementById('time').textContent }));
  assert.ok(Math.abs(at / length - 0.5) <= 0.05, `the frame on show is at ${at} of ${length} seconds`);
  const [minutes, seconds] = words.split(' ')[0].split(':').map(Number);
  assert.ok(Math.abs(minutes * 60 + seconds - at) <= 1, `the time shown is ${words}`);
});

// ---- the words in it ----

for (const [width, height] of [[390, 844], [844, 390]]) {
  phoneTest(`at ${width} by ${height} the notes that warn and the page's message are each seen, at the middle and at the edge nearest the substances, alone and together, and cover no substance`, { width, height }, async (page) => {
    await enter(page);
    const wrong = await page.evaluate(async () => {
      document.getElementById('app').click(); // the controls, for the whole of this step
      const ids = ['guard-note', 'graphics-note', 'video-flash-note', 'message'];
      const words = 'The picture kept flashing, so the effects stay turned down. They stay so until you press the button.';
      document.getElementById('guard-words').textContent = words;
      document.getElementById('guard-retry').hidden = false;
      document.getElementById('graphics-again').hidden = false;
      document.getElementById('video-flash-note').textContent = words;
      document.getElementById('message').textContent = words;
      const turned = document.getElementById('app').dataset.turned === 'true';
      const out = [];
      const look = (id, when) => {
        const e = document.getElementById(id);
        const r = e.getBoundingClientRect();
        const middle = [r.left + r.width / 2, r.top + r.height / 2];
        const edge = turned ? [r.right - 1.5, middle[1]] : [middle[0], r.top + 1.5];
        for (const [name, point] of [['middle', middle], ['edge', edge]]) {
          const hit = document.elementFromPoint(...point);
          if (!hit || !e.contains(hit)) out.push(`${id}, ${when}, at its ${name}: ${hit?.id || hit?.className || hit?.tagName}`);
        }
      };
      for (const id of ids) {
        document.getElementById(id).hidden = false;
        look(id, 'alone');
        document.getElementById(id).hidden = true;
      }
      for (const id of ids) document.getElementById(id).hidden = false;
      for (const id of ids) look(id, 'together');
      for (const chip of document.querySelectorAll('#substances .chip')) { // nor do they lie over a substance, which could not be pressed then
        const r = chip.getBoundingClientRect();
        if (!chip.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) out.push(`${chip.textContent} is covered`);
      }
      for (const id of ids) document.getElementById(id).hidden = true;
      return out;
    });
    assert.deepEqual(wrong, []);
  });
}

// ---- its controls ----

phoneTest('a substance pressed in it is chosen; with the controls gone a press where one stands, or where a slider does, changes nothing and brings them back', {}, async (page) => {
  await enter(page);
  await live(page, 'false'); // paused, they go by themselves
  const seen = () => page.evaluate(() => ['#stage-bar', '#stage-tools', '.substance', '#intensity-group'].map((s) => Number(getComputedStyle(document.querySelector(s)).opacity)));
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.substance')).opacity === '0');
  assert.deepEqual(await seen(), [0, 0, 0, 0]);
  const intensity = await page.locator('#intensity').inputValue();
  await holdStay(page);
  await tap(page, LSD);
  await live(page);
  assert.equal(await chosen(page), 'psilocybin-draft', 'the first press chose nothing');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.substance')).opacity === '1');
  await wakeAndTap(page, LSD);
  await page.waitForFunction(() => document.getElementById('profile-list').value === 'lsd-draft');
  assert.equal(await isFull(page), true, 'and the view stays');
  // The same over the intensity.
  await live(page, 'false');
  const { x, y } = await middle(page, '#intensity');
  await watchLive(page);
  await page.touchscreen.tap(x, y + 200);
  await cameLive(page);
  assert.equal(await page.locator('#intensity').inputValue(), intensity);
});

phoneTest('a drag and a long press, which end in no click, bring the controls back too', {}, async (page) => {
  await enter(page);
  const hand = await fingers(page);
  await live(page, 'false');
  await watchLive(page);
  await hand.put({ x: 200, y: 300 });
  for (let i = 1; i <= 6; i++) await hand.move({ x: 200, y: 300 + 15 * i });
  await hand.lift();
  await cameLive(page);
  await live(page, 'false');
  await watchLive(page);
  await hand.put({ x: 200, y: 400 });
  await page.waitForTimeout(1000); // long enough to be no tap
  await hand.lift();
  await cameLive(page);
});

phoneTest('the controls stay while a finger rests on a slider for longer than they would, and go once it is lifted', {}, async (page) => {
  await enter(page);
  const place = await middle(page, '#intensity');
  const hand = await fingers(page);
  await wake(page);
  await hand.put(place);
  await letStay(page);
  await page.waitForTimeout(3500);
  assert.deepEqual(await page.evaluate(() => { const { active, live: takes } = document.getElementById('app').dataset; return [active, takes]; }), ['true', 'true']);
  await hand.lift();
  await live(page, 'false');
});

phoneTest('after a click by mouse on a control and a key, the controls still go', { width: 844, height: 390, touch: false }, async (page) => {
  await page.locator('#full-screen').click();
  assert.equal(await isFull(page), true);
  const { x, y } = await middle(page, LSD);
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await page.waitForFunction(() => document.getElementById('profile-list').value === 'lsd-draft');
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => document.getElementById('intensity-value').textContent !== '0.50');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.substance')).opacity === '0');
});

phoneTest('the page behind the view takes no focus, and what had it has it again after', { touch: false }, async (page) => {
  await page.locator('#tune-open').focus();
  await page.keyboard.press('f');
  assert.equal(await isFull(page), true);
  assert.notEqual(await page.evaluate(() => { document.getElementById('about-open').focus(); return document.activeElement.id; }), 'about-open', '"About" is under the view');
  await page.keyboard.press('f');
  assert.equal(await isFull(page), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'tune-open');
  assert.equal(await page.evaluate(() => { document.getElementById('about-open').focus(); return document.activeElement.id; }), 'about-open', 'and it takes it again');
});

phoneTest('a tall photo dropped in a turned view takes the turn away', { memory: PLAIN }, async (page) => {
  await enter(page);
  assert.equal((await pictureOf(page)).turned, true);
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [90, 160];
    canvas.getContext('2d').fillRect(0, 0, 90, 160);
    const files = new DataTransfer();
    files.items.add(new File([await new Promise((done) => { canvas.toBlob(done); })], 'tall.png', { type: 'image/png' }));
    document.getElementById('picture').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: files }));
  });
  await page.waitForFunction(() => document.getElementById('app').dataset.turned === 'false');
  const got = await pictureOf(page);
  assert.ok(got.height > got.width && got.inside, JSON.stringify(got));
});

/** The zoom of a pinch, and whether the middle of `selector` is on what is left of the screen. */
const pinched = (page, selector) => page.evaluate((what) => {
  const { scale, offsetLeft, offsetTop, width, height } = window.visualViewport;
  const r = document.querySelector(what).getBoundingClientRect();
  const [x, y] = [r.left + r.width / 2 - offsetLeft, r.top + r.height / 2 - offsetTop];
  return { scale, seen: x > 0 && y > 0 && x < width && y < height };
}, selector);

phoneTest('a visitor who had pinched in on the page can pinch out in the view, sees its button and leaves by it', {}, async (page) => {
  const hand = await fingers(page);
  const pinch = async (from, to) => {
    const at = (gap) => [{ x: 195, y: 420 - gap }, { x: 195, y: 420 + gap }];
    await hand.put(...at(from));
    for (let i = 1; i <= 10; i++) await hand.move(...at(from + (to - from) * (i / 10)));
    await hand.lift();
  };
  await pinch(60, 180);
  await page.waitForFunction(() => window.visualViewport.scale > 1.3);
  await enter(page);
  assert.equal((await pinched(page, '#full-screen')).seen, false, 'the view opens as the page was, and the button is past the edge');
  await pinch(180, 40);
  await page.waitForFunction(() => window.visualViewport.scale < 1.05);
  assert.equal((await pinched(page, '#full-screen')).seen, true);
  await wakeAndTap(page, '#full-screen');
  await page.waitForFunction(() => document.getElementById('app').dataset.full === 'false');
});

phoneTest('the controls stay while one of them has the keyboard\'s focus, and go once none has', { width: 844, height: 390, touch: false }, async (page) => {
  await enter(page);
  await page.locator('#compare').focus();
  await page.keyboard.press('Tab'); // the keyboard's focus is on the next button
  await live(page, 'false');
  const opacity = () => page.evaluate(() => ['#stage-bar', '#stage-tools', '.substance', '#intensity-group'].map((s) => getComputedStyle(document.querySelector(s)).opacity));
  assert.deepEqual(await opacity(), ['1', '1', '1', '1']);
  await page.evaluate(() => document.activeElement.blur());
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.substance')).opacity === '0');
});

// ---- the ways out ----

/** Tune opened and the page scrolled to 657, where the view is entered; `leave` ends it, and the page is where it was. */
async function backWhereItWas(page, leave) {
  await page.locator('#tune-open').click();
  await page.waitForFunction(() => document.documentElement.scrollHeight - innerHeight > 700);
  await settled(page);
  await page.evaluate(() => window.scrollTo(0, 657));
  assert.equal(await page.evaluate(() => scrollY), 657);
  await enter(page);
  await leave();
  await page.waitForFunction(() => document.getElementById('app').dataset.full === 'false');
  await settled(page);
  assert.equal(await page.evaluate(() => scrollY), 657);
  assert.equal(await page.locator('#tune').isVisible(), true, 'with Tune open as it was');
  assert.equal(await page.locator('#full-screen').textContent(), 'Full screen');
}

/** Waits until the page has not scrolled for half a second. */
const settled = (page) => page.evaluate(() => new Promise((resolve) => {
  let at = scrollY;
  let since = performance.now();
  const look = () => {
    if (scrollY !== at) { at = scrollY; since = performance.now(); }
    if (performance.now() - since > 500) resolve(); else requestAnimationFrame(look);
  };
  look();
}));

const pressOut = (page) => page.evaluate(() => document.getElementById('full-screen').click());
for (const [way, full, leave] of [
  ['the button', 'none', pressOut],
  ['Escape', 'none', (page) => page.keyboard.press('Escape')],
  ['F', 'none', (page) => page.keyboard.press('f')],
  ['going back', 'none', (page) => page.evaluate(() => history.back())],
  ['going back, where the browser refused its full screen,', 'refuses', async (page) => {
    await page.waitForFunction(() => history.state?.full === true); // once the refusal has come
    assert.equal(await isFull(page), true, 'the window is filled all the same');
    await page.evaluate(() => history.back());
  }],
  ['the button, out of the browser\'s own full screen,', 'has', async (page) => {
    await page.waitForFunction(() => document.fullscreenElement);
    await pressOut(page);
    await page.waitForFunction(() => !document.fullscreenElement);
  }],
  ['the browser\'s own way out of its full screen', 'has', async (page) => {
    await page.waitForFunction(() => document.fullscreenElement);
    await page.evaluate(() => document.exitFullscreen());
  }],
]) {
  phoneTest(`left by ${way} the page is scrolled where it was, on the same step of its history`, { full }, async (page) => {
    const state = () => page.evaluate(() => history.state);
    const before = await state();
    await backWhereItWas(page, () => leave(page));
    assert.deepEqual(await state(), before);
  });
}

phoneTest('left and entered again at once, before the history has answered, the view opens', {}, async (page) => {
  await enter(page);
  await page.evaluate(() => { const button = document.getElementById('full-screen'); button.click(); button.click(); });
  await page.waitForFunction(() => document.getElementById('app').dataset.full === 'true' && history.state?.full === true);
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => document.getElementById('app').dataset.full === 'false');
});

phoneTest('F pressed twice before the browser has answered leaves its full screen too', { full: 'has', init: () => {
  const ask = Element.prototype.requestFullscreen;
  Element.prototype.requestFullscreen = async function () { // the browser takes its time
    await new Promise((resolve) => { window.__answer = resolve; });
    await ask.call(this);
    window.__came = true;
  };
} }, async (page) => {
  await page.keyboard.press('f');
  assert.equal(await isFull(page), true);
  await page.keyboard.press('f');
  assert.equal(await isFull(page), false);
  await page.evaluate(() => window.__answer());
  await page.waitForFunction(() => window.__came && !document.fullscreenElement);
  assert.equal(await isFull(page), false);
});

phoneTest('refused late, with in, out and in pressed meanwhile, the view has one step and one press of back leaves it', { full: 'has', init: () => {
  window.__refuse = [];
  Element.prototype.requestFullscreen = () => new Promise((resolve, reject) => { window.__refuse.push(() => reject(new TypeError('refused, for a test'))); });
} }, async (page) => {
  for (const full of [true, false, true]) {
    await page.keyboard.press('f');
    assert.equal(await isFull(page), full);
  }
  assert.equal(await page.evaluate(() => { for (const refuse of window.__refuse) refuse(); return window.__refuse.length; }), 2, 'the browser was asked twice');
  await page.waitForFunction(() => history.state?.full === true);
  await page.goBack();
  await page.waitForFunction(() => document.getElementById('app').dataset.full === 'false');
  assert.deepEqual(await page.evaluate(() => [history.state, navigation.currentEntry.index]), [null, 0]);
});

phoneTest('loaded again in the view the page has no step of it left: one press of back leaves the page', {}, async (page) => {
  await enter(page);
  assert.deepEqual(await page.evaluate(() => history.state), { full: true });
  await page.reload();
  await ready(page);
  await page.waitForFunction(() => history.state === null);
  assert.equal(await isFull(page), false);
  await enter(page); // and the view opens as ever
  await pressOut(page);
  await page.waitForFunction(() => history.state === null);
  assert.equal(await page.evaluate(() => navigation.currentEntry.index), 0, 'the page is at the first of its steps, as it was opened');
});

// ---- the page under the held picture ----

phoneTest('on the page a panel brought into view leaves the intensity whole or hides it whole under the held picture', {}, async (page) => {
  for (const [first, then] of [['save-open', 'own-open'], ['own-open', 'save-open']]) {
    for (const id of [first, then]) {
      await page.locator(`#${id}`).click();
      await settled(page);
      const { edge, top, bottom, panel } = await page.evaluate((button) => {
        const box = (e) => e.getBoundingClientRect();
        const slider = box(document.getElementById('intensity-group'));
        return { edge: box(document.getElementById('output')).bottom, top: slider.top, bottom: slider.bottom, panel: box(document.getElementById(document.getElementById(button).getAttribute('aria-controls'))).top };
      }, id);
      assert.ok(bottom > top && (top >= edge - 1 || bottom <= edge + 1), `after ${id} the intensity is from ${top} to ${bottom}, and the picture ends at ${edge}`);
      assert.ok(panel >= edge && panel < 844 - 100, `and the panel starts at ${panel}`);
    }
    await page.evaluate(() => { document.getElementById('own-open').click(); document.getElementById('save-open').click(); });
    await settled(page);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
});

// ---- the screen's lock ----

/** A stand-in for `navigator.wakeLock` that counts, and a tab that can be hidden by `window.__hide(true)`. */
const COUNTS = () => {
  window.__lock = { asked: 0, let: 0 };
  Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => ({
    request: async () => { window.__lock.asked += 1; return { release: async () => { window.__lock.let += 1; } }; },
  }) });
  let hidden = false;
  Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
  window.__hide = (now) => { hidden = now; document.dispatchEvent(new Event('visibilitychange')); };
};
phoneTest('the screen\'s lock is asked for once while the scene plays in the view, let go on pause, in a hidden tab and on leaving, and never asked for on the page', { playing: true, memory: PLAIN, init: COUNTS }, async (page) => {
  const lock = async (asked, letGo, what) => {
    await page.waitForFunction((want) => window.__lock.asked === want[0] && window.__lock.let === want[1], [asked, letGo]).catch(() => {});
    assert.deepEqual(await page.evaluate(() => window.__lock), { asked, let: letGo }, what);
  };
  const frames = async (n) => { // `|| 0`: there is no count before the first draw, which a slow machine has not made yet
    const from = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));
    await page.waitForFunction((want) => Number(document.getElementById('picture').dataset.draws || 0) >= want, from + n);
  };
  await frames(2);
  await lock(0, 0, 'playing on the page');
  await enter(page);
  await frames(3);
  await lock(1, 0, 'playing in the view');
  await pause(page);
  await lock(1, 1, 'paused');
  await page.evaluate(() => document.getElementById('play').click());
  await frames(3);
  await lock(2, 1, 'playing again');
  await page.evaluate(() => window.__hide(true));
  await lock(2, 2, 'in a hidden tab');
  await page.evaluate(() => window.__hide(false));
  await lock(3, 2, 'the tab back');
  await pressOut(page);
  await lock(3, 3, 'left');
});

phoneTest('a lock that is refused is asked for once, and nothing is said', { playing: true, memory: PLAIN, init: () => {
  window.__asked = 0;
  Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => ({ request: () => { window.__asked += 1; return Promise.reject(new DOMException('no', 'NotAllowedError')); } }) });
} }, async (page) => {
  await enter(page);
  const from = await page.evaluate(() => Number(document.getElementById('picture').dataset.draws || 0));
  await page.waitForFunction((want) => Number(document.getElementById('picture').dataset.draws || 0) >= want, from + 3);
  assert.equal(await page.evaluate(() => window.__asked), 1);
  await pressOut(page);
});
