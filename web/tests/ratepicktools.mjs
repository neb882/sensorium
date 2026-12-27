// What the tests of the rating page's sets of drafts share (WB-74): made-up sets of five light profiles, served by routes, and a page
// in which a wrapper round the page's own `clip` writes down what was drawn. It is not a test file.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from './support.mjs';
import { openRating, choose, settled, shortSet } from './ratepagetools.mjs';

export const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
export const use = (effect, params, extra = {}) => ({ effect, standing: 'guessed', source: 'For a test.', params, ...extra });
export const EFFECTS = {
  one: use('brightness-alteration', { stops: [[0, 0], [1, -1]] }),
  two: use('colour-suppression', { greyness: [[0, 0], [1, 1]] }),
  three: use('contrast', { amount: [[0, 0], [1, 0.5]] }),
  four: use('visual-haze', { density: [[0, 0], [1, 0.5]] }),
  five: use('colour-enhancement', { vividness: [[0, 0], [1, 0.8]] }),
};
export const OPENS = { one: 0.7, two: 0.55, three: 0.95, four: 0.6, five: 0.8 };
export const LIGHT = Object.fromEntries(Object.keys(EFFECTS).map((name) => [name, Buffer.from(JSON.stringify({
  format: 1, name, class: 'test', about: 'A light profile, for a test.', opens: OPENS[name],
  effects: [EFFECTS[name], use('blinks', { closed: [[0, 0], [1, 1]] })],
}))]));

export function pickSet(name, substance, own, change = {}, PROFILES = LIGHT) {
  const order = [own, ...Object.keys(PROFILES).filter((n) => n !== own)];
  const set = {
    format: 2, name, substance, copies: 'together', seed: 0, frames: 24, fps: 24, size: [640, 360],
    places: Object.fromEntries(['hillside', 'room'].map((place) => [place, sha(fs.readFileSync(path.join(WEB, 'scenes', `${place}.jpg`)))])),
    photo: shortSet.photo, profiles: Object.fromEntries(Object.entries(PROFILES).map(([n, bytes]) => [n, sha(bytes)])),
    sides: Object.fromEntries(order.map((profile, k) => [`s${k + 1}`, { profile, without: ['blinks'], intensity: OPENS[profile] ?? 0.5 }])),
    levels: [0.5, 0.75, 1], seeds: { s1: [null, null] }, parity: { file: 'parity.png', size: [480, 270], scene: 'rise', side: 's1', seconds: 0.5, without: [] }, ...change,
  };
  return { name, bytes: Buffer.from(JSON.stringify(set)), set, copies: set.copies, files: Object.fromEntries(Object.entries(PROFILES).map(([n, bytes]) => [`${n}.json`, bytes])) };
}
export const FIRST = pickSet('first-3', 'the first test substance', 'one');
export const SECOND = pickSet('second-3', 'the second test substance', 'four');

/** A page with the two sets, whose every clip is written down: the effects, the options, and each frame's level and time. */
export async function open({ before = null, ...extra } = {}) {
  const opened = await openRating({ width: 390, height: 844, touch: true, sets: [FIRST, SECOND], basis: null, ...extra });
  const { page } = opened;
  if (before) await before(page);
  await page.evaluate(() => {
    const { api } = window.rating;
    const { clip } = api;
    window.drawn = [];
    window.slow = 0; // milliseconds each frame takes at least
    window.waits = null; // a list: each clip made from then on is ready only when the function it puts there is called
    window.failAt = null; // the clip throws an error of its own under its frame of this number
    window.loseAt = null; // the graphics are lost under a clip's frame of this number, once
    const read = WebGL2RenderingContext.prototype.readPixels;
    WebGL2RenderingContext.prototype.readPixels = function (...args) { window.gl = this; return read.apply(this, args); };
    window.hide = (hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    /** Waits, a frame of the screen at a time, for what `when` says. */
    window.until = async (when) => { while (!when()) await new Promise((done) => { requestAnimationFrame(done); }); };
    api.clip = (profile, options = {}) => {
      const made = clip(profile, options);
      const record = { effects: profile.effects.map((e) => e.effect), version: options.version ?? 0, settle: options.settle ?? false, eyesOpen: options.eyesOpen ?? false, guard: options.guard ?? false, frames: [], blocks: [], damped: false, took: [], began: null, ended: null };
      window.drawn.push(record);
      const { frame, ready } = made;
      made.ready = async (given) => { await ready(given); if (window.waits) await new Promise((done) => { window.waits.push(done); });
        record.turns = 0; // the frames of the screen between here and the first drawing
        const turn = () => { if (!record.frames.length) { record.turns += 1; requestAnimationFrame(turn); } };
        requestAnimationFrame(turn);
      };
      made.frame = (image, intensity, overrides, info) => {
        const from = performance.now();
        const until = from + window.slow;
        if (window.failAt === record.frames.length) throw new Error('contrast: a made-up fault that names an effect');
        if (window.loseAt === record.frames.length) {
          window.loseAt = null;
          window.taken = window.gl.getExtension('WEBGL_lose_context');
          window.taken.loseContext();
        }
        const out = frame(image, intensity, overrides, info);
        record.size = [image.width, image.height];
        record.damped ||= out.damp < 1;
        record.blocks.push(out.blocks);
        while (performance.now() < until);
        record.began ??= performance.now();
        record.ended = performance.now();
        record.took.push(record.ended - from);
        record.frames.push([intensity, info.seconds]);
        return out;
      };
      return made;
    };
  });
  return opened;
}

export const letters = (page) => page.locator('#pick-clips button');
/** The answers of the question on show: a letter for each clip, and the last says that none is close, or that one cannot tell. */
export const answers = (page) => page.locator('#pick-answers button');
export const none = (page) => answers(page).last().tap();
/** Waits for a question, and fails at once with the page's own words where it stopped instead. */
export async function question(page) {
  await page.waitForFunction(() => !document.getElementById('pick').hidden || document.getElementById('status').dataset.state === 'failed');
  assert.equal(await page.locator('#pick').isVisible(), true, await page.locator('#status').innerText());
}
export const ended = (page, n) => page.waitForFunction((k) => document.getElementById('pick-clips').children[k]?.classList.contains('played'), n);
export async function begin(page, { rows = [0], how = 'as-made' } = {}) {
  await page.locator(how === 'reduced' ? '#flash-reduced' : '#flash-as-made').check();
  for (const n of rows) await choose(page, n, 'read-or-watched');
  await page.locator('#begin').click();
}
/** Watches every clip of the question on show, and holds that no answer is open before the last has ended. */
export async function watchAll(page, look = null) {
  await question(page);
  await settled(page, '#pick');
  const count = await letters(page).count();
  for (let k = 0; k < count; k++) {
    assert.equal(await page.locator('#pick-answers button:not([disabled])').count(), 0, `no answer before clip ${k + 1} of ${count} has been seen`);
    if (k) await letters(page).nth(k).click();
    await ended(page, k);
    if (look) await look();
  }
  return count;
}
export const pick = async (page, n) => {
  await answers(page).nth(n).tap();
  await page.locator('#pick-next').tap();
};

