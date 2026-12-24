// PF-04: choosing another substance does not stop the page. Proved here, on a later visit whose video plays: the look chosen is made
// ready out of sight while the one before it plays on, and its first frames then link no program and draw with none for the first
// time; until the change every frame is of the look before, never black, and the name, the sliders and what is saved are its too,
// while the marker is on the one pressed; the change comes after the time the page gives itself even where the look is not ready; the
// last of two quick presses is the one that comes, and a press of the look on show gives the other up; a link and "Another version"
// wait in the same way; a save started meanwhile is of the look the panel names, and goes on; a program that does not compile still
// says so, where the browser compiles programs beside one another too (faked: the tests' browser has no such extension), and there
// every program is begun before one is asked about; and the other substances are made ready while a video plays, only where its
// frames are quick enough. How long the page stops is measured in docs/reports/PF-04.md and not judged.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready } from './pagetools.mjs';
import { messageOf } from './uitools.mjs';

let site, browser;

before(async () => {
  site = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const entry = (effect, params) => ({ effect, standing: 'guessed', source: 'Made up, for a test.', params });
const profileWith = (name, about, opens, ...effects) => ({ format: 1, name, class: 'test', about, opens, effects });
// Two looks a frame's mean tells apart, and one with a program that does not compile. `test-shade` and `test-broken` are registered below.
const LOOKS = {
  'bright-draft': profileWith('bright-draft', 'Bright.', 0.4, entry('test-shade', { shade: [[0, 0], [0.01, 1], [1, 1]] })),
  'dark-draft': profileWith('dark-draft', 'Dark.', 0.8, entry('test-shade', { shade: [[0, 0], [0.01, 0.3], [1, 0.3]] })),
  'middle-draft': profileWith('middle-draft', 'Middle.', 0.6, entry('test-shade', { shade: [[0, 0], [0.01, 0.6], [1, 0.6]] })),
  'broken-draft': profileWith('broken-draft', 'Broken.', 0.6, entry('test-broken', { shade: [[0, 0], [1, 1]] })),
};

/** Before the page's own scripts: the programs linked, asked about and drawn with, in order, and what each frame shows. */
function watch() {
  window.__calls = []; // ['link' | 'asked' | 'new', the look the panel names]
  const named = () => document.getElementById('profile-title')?.textContent;
  const drawn = new Set();
  // The names of a program's uniforms, by which a failure says which program it was.
  const uniformsOf = (gl, program) => Array.from({ length: gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) }, (_, i) => gl.getActiveUniform(program, i).name).join(' ');
  let used = null;
  const { linkProgram, useProgram, drawArrays, getProgramParameter } = WebGL2RenderingContext.prototype;
  const proto = WebGL2RenderingContext.prototype;
  proto.linkProgram = function link(program) { window.__calls.push(['link', named()]); return linkProgram.call(this, program); };
  proto.useProgram = function use(program) { used = program; return useProgram.call(this, program); };
  proto.getProgramParameter = function ask(program, what) {
    if (what === this.LINK_STATUS) window.__calls.push(['asked', named()]);
    return getProgramParameter.call(this, program, what);
  };
  proto.drawArrays = function draw(...args) {
    if (!drawn.has(used)) { drawn.add(used); window.__calls.push(['new', named(), uniformsOf(this, used)]); }
    const until = performance.now() + (window.__slow ?? 0);
    while (performance.now() < until) { /* as a slow graphics card does */ }
    return drawArrays.apply(this, args);
  };
  window.__frames = []; // every frame drawn through the effects, with what the page says beside it
  document.addEventListener('DOMContentLoaded', () => {
    const picture = document.getElementById('picture');
    const small = new OffscreenCanvas(32, 18).getContext('2d', { willReadFrequently: true });
    new MutationObserver(() => {
      small.drawImage(picture, 0, 0, 32, 18);
      const { data } = small.getImageData(0, 0, 32, 18);
      window.__frames.push({
        mean: data.reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + v), 0) / (data.length * 0.75),
        title: named(),
        intensity: Number(document.getElementById('intensity').value),
        marked: document.querySelector('#substances [aria-pressed="true"]')?.dataset.profile,
        version: document.getElementById('app').dataset.version,
      });
    }).observe(picture, { attributes: true, attributeFilter: ['data-draws'] });
    window.__named = []; // each change of the name, with what the picture shows in that same step
    new MutationObserver(() => {
      small.drawImage(picture, 0, 0, 32, 18);
      window.__named.push({ title: named(), mean: small.getImageData(16, 9, 1, 1).data[1] });
    }).observe(document.getElementById('profile-title'), { childList: true });
  });
}

/** Fakes KHR_parallel_shader_compile: a program is said to be done from the third time it is asked. */
function fakeParallel() {
  const proto = WebGL2RenderingContext.prototype;
  const { getExtension, getProgramParameter } = proto;
  const DONE = 0x91B1;
  const times = new Map();
  proto.getExtension = function extension(name) { return name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: DONE } : getExtension.call(this, name); };
  proto.getProgramParameter = function ask(program, what) {
    if (what !== DONE) return getProgramParameter.call(this, program, what);
    times.set(program, (times.get(program) ?? 0) + 1);
    window.__polled = (window.__polled ?? 0) + 1;
    return times.get(program) >= 3;
  };
}

/**
 * A later visit whose video plays, on the made-up profile `first`, which costs little to draw, so that a slow machine is not kept busy by it. The page's list is LOOKS and one real draft. `most` is the
 * milliseconds a chosen look is waited for: ten minutes unless given, so that the preparing is let finish.
 */
async function laterVisit(first, body, { most = 600000, fake = false } = {}) {
  const opened = await openPage(browser, site, { flashing: 'made', tune: false, start: null, course: null, init: watch });
  const { page } = opened;
  page.setDefaultTimeout(90000);
  try {
    if (fake) await page.addInitScript(fakeParallel);
    await page.addInitScript((profile) => {
      localStorage.setItem('sensorium.settings', JSON.stringify({ profile, intensity: 0.5, byHand: false, rise: 'none', fall: 'none', course: 2 }));
    }, first);
    await page.route('**/profiles/index.json', (route) => route.fulfill({ json: [...Object.keys(LOOKS), 'ketamine-draft'] }));
    for (const [name, json] of Object.entries(LOOKS)) await page.route(`**/profiles/${name}.json`, (route) => route.fulfill({ json }));
    await page.addInitScript(() => {
      // The made-up effects are registered as the page offers `register`, before it reads the list.
      const shade = (name, body) => [
        { name, summary: 'Made up, for a test.', flicker: false, built_to: '', params: [{ name: 'shade', low: 0, high: 1, default: 0, does: 'How bright.', strength: true }] },
        { create: (gpu) => {
          const program = gpu.program(name, body);
          return { apply: ({ input, output, values }) => gpu.pass({ program, inputs: { uImage: input }, uniforms: { uShade: values.shade }, target: output }), dispose() {} };
        } },
      ];
      const good = 'uniform sampler2D uImage; uniform float uShade; out vec4 outColour; void main() { outColour = vec4(vec3(uShade) + 0.0 * texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }';
      let kept;
      Object.defineProperty(window, 'sensorium', { configurable: true, get: () => kept, set(value) {
        kept = value;
        if (value.register) {
          Object.defineProperty(window, 'sensorium', { value, writable: true, configurable: true });
          queueMicrotask(() => { value.register(...shade('test-shade', good)); value.register(...shade('test-broken', 'this is no shader')); });
        }
      } });
    });
    await page.goto('about:blank');
    opened.problems.length = 0; // a request of the first load ended by leaving it
    await page.goto(site.url);
    await ready(page);
    await page.evaluate((ms) => { window.sensorium.preparing.most = ms; }, most);
    await page.waitForFunction(() => window.__frames.length >= 2 && document.getElementById('play').dataset.playing === 'true');
    await body(page);
    assert.deepEqual(opened.problems, []);
  } finally {
    await page.close();
  }
}

/** Presses substances from inside the page, one after another in one turn, and notes the frames and calls so far. */
const press = (page, ...names) => page.evaluate((names) => {
  window.__at = { frames: window.__frames.length, calls: window.__calls.length };
  for (const name of names) document.querySelector(`#substances .chip[data-profile="${name}"]`).click();
  return { marked: document.querySelector('#substances [aria-pressed="true"]').dataset.profile, title: document.getElementById('profile-title').textContent };
}, names);

/** Waits until `count` frames have been drawn under the title `title`, and gives every frame and call since the press. */
async function framesAs(page, title, count = 3) {
  await page.waitForFunction(({ title, count }) => window.__frames.slice(window.__at.frames).filter((f) => f.title === title).length >= count, { title, count });
  return page.evaluate(() => ({ frames: window.__frames.slice(window.__at.frames), calls: window.__calls.slice(window.__at.calls) }));
}

const [BRIGHT, DARK, MIDDLE] = ['bright-draft, a draft.', 'dark-draft, a draft.', 'middle-draft, a draft.'];
const isBright = (frame) => Math.abs(frame.mean - 255) < 3;
const isDark = (frame) => Math.abs(frame.mean - 0.3 * 255) < 3;

test('a substance pressed on a later visit is made ready out of sight: its first frames link no program and draw with none for the first time', { timeout: 240000 }, async () => {
  await laterVisit('bright-draft', async (page) => {
    await press(page, 'ketamine-draft');
    const { frames, calls } = await framesAs(page, 'Ketamine, a draft.');
    assert.ok(calls.some(([kind, title]) => kind === 'link' && title.startsWith('bright-draft')), 'its programs were made while the look before it was named');
    assert.deepEqual(calls.filter(([, title]) => title.startsWith('Ketamine')), [], 'a program was linked, asked about or first drawn with after the change');
    const until = frames.filter((f) => f.title === BRIGHT);
    assert.ok(until.length >= 2, 'the look before it played on');
    assert.ok(until.every(isBright), 'and was never black');
  });
});

test('until the change every frame is the old look, with its name, level and version; the marker is on the new one at once; and all change together', async () => {
  await laterVisit('bright-draft', async (page) => {
    await page.evaluate(() => { window.__slow = 30; }); // so that the preparing takes some frames
    const at = await press(page, 'dark-draft');
    assert.deepEqual(at, { marked: 'dark-draft', title: BRIGHT });
    const { frames } = await framesAs(page, DARK);
    const change = frames.findIndex((f) => f.title === DARK);
    assert.ok(change >= 1, 'the old look was drawn on after the press');
    frames.slice(0, change).forEach((f, i) => assert.ok(isBright(f) && f.intensity === 0.4 && f.marked === 'dark-draft', `frame ${i} before the change: ${JSON.stringify(f)}`));
    frames.slice(change).forEach((f, i) => assert.ok(isDark(f) && f.intensity === 0.8, `frame ${i} after it: ${JSON.stringify(f)}`));
    const named = await page.evaluate(() => window.__named.at(-1));
    assert.ok(named.title === DARK && isDark(named), `the picture changes in the same step as the name: ${JSON.stringify(named)}`);
  });
});

test('a look that is not ready in time is shown all the same', async () => {
  await laterVisit('bright-draft', async (page) => {
    await page.evaluate(() => { window.__slow = 40; });
    const before = await page.evaluate(() => Number(document.getElementById('picture').dataset.prepared || 0));
    await press(page, 'ketamine-draft');
    await page.waitForFunction(() => document.getElementById('profile-title').textContent.startsWith('Ketamine'));
    const made = await page.evaluate(() => { window.__slow = 0; return Number(document.getElementById('picture').dataset.prepared || 0); }) - before;
    assert.ok(made < 10, `${made} effects were made ready first`);
  }, { most: 500 });
});

test('of two quick presses the second comes and the first never does; a press of the look on show gives the coming one up', async () => {
  await laterVisit('bright-draft', async (page) => {
    await page.evaluate(() => { window.__slow = 30; });
    await press(page, 'dark-draft', 'middle-draft');
    const { frames } = await framesAs(page, MIDDLE);
    assert.deepEqual([...new Set(frames.map((f) => f.title))].filter((t) => t !== BRIGHT), [MIDDLE]);
    assert.equal(await page.locator('#profile-list').inputValue(), 'middle-draft');
    // A second press once the first has been read and is being made ready.
    await page.evaluate(() => { window.sensorium.preparing.most = 600000; window.__slow = 200; });
    const marked = await page.evaluate(() => { // from the list this time, as the number keys do too
      const list = document.getElementById('profile-list');
      list.value = 'broken-draft';
      list.dispatchEvent(new Event('change', { bubbles: true }));
      return document.querySelector('#substances [aria-pressed="true"]').dataset.profile;
    });
    assert.equal(marked, 'broken-draft', 'the marker moves at once from the list too');
    await page.waitForTimeout(300);
    assert.equal((await press(page, 'middle-draft')).marked, 'middle-draft');
    await page.evaluate(() => { window.__slow = 0; });
    const after = await framesAs(page, MIDDLE, 8);
    assert.ok(after.frames.every((f) => f.title === MIDDLE && f.marked === 'middle-draft'), 'the look on show stayed');
  });
});

test('a link and "Another version" are made ready first too; a substance pressed after a version comes at it', async () => {
  await laterVisit('bright-draft', async (page) => {
    await page.evaluate(() => {
      window.__slow = 30;
      window.__at = { frames: window.__frames.length, calls: window.__calls.length };
      location.hash = 'p=dark-draft&i=0.7&v=5';
    });
    const { frames } = await framesAs(page, DARK);
    assert.ok(frames.some((f) => f.title === BRIGHT), 'the look before the link played on');
    for (const f of frames) assert.ok(f.title === BRIGHT ? isBright(f) && f.version === '0' : isDark(f) && f.version === '5' && f.intensity === 0.7, JSON.stringify(f));
    const now = await page.evaluate(() => {
      window.__at = { frames: window.__frames.length, calls: window.__calls.length };
      document.getElementById('another').click();
      return document.getElementById('app').dataset.version;
    });
    assert.equal(now, '5', 'the version waits');
    await press(page, 'middle-draft');
    const last = (await framesAs(page, MIDDLE)).frames.at(-1);
    assert.notEqual(last.version, '5');
    assert.equal(await page.locator('#version-words').textContent(), `Version ${last.version}`);
    await page.evaluate(() => { document.getElementById('version-back').click(); });
    await page.waitForFunction(() => document.getElementById('app').dataset.version === '5');
  });
});

test('a save started while a look is on its way is of the look the panel names, and the change does not come', { timeout: 180000 }, async () => {
  await laterVisit('bright-draft', async (page) => {
    await page.evaluate(() => {
      window.__saved = [];
      const { encode } = VideoEncoder.prototype;
      const small = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true });
      VideoEncoder.prototype.encode = function sample(frame, ...rest) {
        small.drawImage(frame, 0, 0, 8, 8);
        window.__saved.push(small.getImageData(4, 4, 1, 1).data[1]);
        return encode.call(this, frame, ...rest);
      };
      window.__slow = 30;
    });
    await press(page, 'dark-draft');
    const at = await page.evaluate(() => {
      document.getElementById('save-video').click();
      return [document.getElementById('profile-title').textContent, document.querySelector('#substances [aria-pressed="true"]').dataset.profile, document.getElementById('profile-list').value];
    });
    assert.deepEqual(at, [BRIGHT, 'bright-draft', 'bright-draft'], 'the marker is back on the look that is saved');
    await page.evaluate(() => { window.__slow = 0; });
    await page.waitForFunction(() => window.__saved.length >= 24);
    assert.ok((await page.evaluate(() => window.__saved)).every((v) => v > 250), 'every frame saved is of the bright look');
    assert.equal(await page.locator('#save-video-box').getAttribute('data-state'), 'saving');
    assert.equal(await page.locator('#profile-title').textContent(), BRIGHT);
    await page.evaluate(() => document.getElementById('save-video-stop').click());
    await page.waitForFunction(() => document.getElementById('save-video-box').dataset.state === 'stopped');
  });
});

for (const fake of [false, true]) {
  test(`a program that does not compile says so on the page, ${fake ? 'compiled beside others' : 'asked about at once'}`, async () => {
    await laterVisit('bright-draft', async (page) => {
      await press(page, 'broken-draft');
      await page.waitForFunction(() => !document.getElementById('message').hidden);
      assert.match(await messageOf(page), /^a shader did not compile: \S/);
      assert.equal(await page.locator('#profile-title').textContent(), 'broken-draft, a draft.');
      await press(page, 'dark-draft');
      await framesAs(page, DARK);
      assert.equal(await messageOf(page), '', 'the next look is drawn');
    }, { fake });
  });
}

test('where the browser compiles programs beside one another, all of a look are begun before one is asked about, and it draws the same', { timeout: 240000 }, async () => {
  const hash = (page) => page.evaluate(async () => {
    const profile = await (await fetch('profiles/ketamine-draft.json')).json();
    const out = await window.sensorium.render(await window.sensorium.testFrame(30), profile, 1, {}, { allowFlicker: true, seconds: 2 });
    return out.data.reduce((h, v) => Math.imul(h ^ v, 16777619) >>> 0, 2166136261);
  });
  const got = [];
  await laterVisit('bright-draft', async (page) => { got.push(await hash(page)); });
  await laterVisit('bright-draft', async (page) => {
    await press(page, 'ketamine-draft');
    const { calls } = await framesAs(page, 'Ketamine, a draft.', 1);
    const kinds = calls.filter(([kind]) => kind !== 'new').map(([kind]) => kind);
    const links = kinds.filter((kind) => kind === 'link').length;
    assert.ok(links >= 5, `${links} programs were linked`);
    assert.ok(kinds.slice(0, links).every((kind) => kind === 'link'), `in this order: ${kinds.join(' ')}`);
    assert.ok(await page.evaluate(() => window.__polled) >= links, 'they were asked whether they were done, which does not wait');
    got.push(await hash(page));
  }, { fake: true });
  assert.equal(got[1], got[0], 'the same bytes by both roads');
});

test('while a video plays the other substances are made ready where its frames are quick enough, and not otherwise', async () => {
  const count = (page) => page.evaluate(() => Number(document.getElementById('picture').dataset.prepared || 0));
  await laterVisit('bright-draft', async (page) => {
    const before = await count(page);
    await page.evaluate(() => Object.assign(window.sensorium.preparing, { after: 0, slowest: 0 }));
    const frames = await page.evaluate(() => window.__frames.length);
    await page.waitForFunction((n) => window.__frames.length >= n + 6, frames);
    assert.equal(await count(page), before, 'with no time to spare, none');
    await page.evaluate(() => { window.sensorium.preparing.slowest = 1e9; });
    await page.waitForFunction((n) => Number(document.getElementById('picture').dataset.prepared || 0) >= n + 3, before);
    assert.equal(await page.locator('#play').getAttribute('data-playing'), 'true', 'the video plays on');
    assert.match(await page.locator('#profile-title').textContent(), /^bright-draft/);
    await page.evaluate(() => document.getElementById('play').click());
    await page.waitForTimeout(500);
    const paused = await count(page);
    await page.waitForTimeout(1500);
    assert.equal(await count(page), paused, 'none over a paused one');
  });
});
