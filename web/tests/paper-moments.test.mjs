// When a page on a wall comes, stays and goes, and where it may hang, by the rules alone (FX-109, round 2). `projections` with `paper` is run in node with a
// stand-in for the graphics card that draws nothing and hands back cells made here, so that whole courses take seconds. The page itself is in
// paper.test.mjs. Every figure is guessed.
// 1. Over the default course, ten seconds up, ten at the top and ten down, at 0.6, 0.7 and 1, versions 0 to 31, by the deliriant draft's own blinks: every
//    version has a page at `panels` 0.5 or more, none goes while the eyes are open there, and one that thins out does so by at most 0.05 a frame.
// 2. A slider left low, where no blink shuts the eyes: a page goes over seconds, and is not left there faint. At 0.2 none is ever hung.
// 3. A second session begun at any second says what the first one says, and a jump of the time gives what a new session there would.
// 4. A redraw takes no blink and hangs nothing, with the blinks held open as a pause does. With no blinks at all a page comes and goes at once, and the card is read back at
//    most once a second where no wall is bare.
// 5. Over the versions and blinks both the writing and the grid of days occur, and a page turns with the camera.
// 6. `barePlace` on made cells: a wall holds a page; one creased by its light, one far lighter than the lower half and a bare band low in the picture hold none;
//    nor does an even oval that reaches no side.
// Broken to prove it: the draft's `panels` of round 1 fails 1, a page let go at once under a half fails 1, GOES a thousand seconds fails 2, the list of the shuts read
// without the tenth of a second fails 3, a redraw that counts as new fails 4, the second between two looks taken out fails 4, `days` never drawn and the turn left out
// each fail 5, and each rule of a place left out (MOST_FOLD, LIGHTEST, LOWEST, `reaches`) fails 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './support.mjs';
import projections, { bareCells, barePlace, thereOf } from '../effects/projections.js';
import modules from '../effects/index.js';
import { prototypeEntries } from '../lib/prototypes.js';
import { parseProfile, versioned, profileValues, courseDark } from '../lib/profile.js';
import { versionSeed } from '../lib/seed.js';

const [GW, GH, W, H] = [64, 36, 960, 540];
/** Cells as the card hands them back, from a light for each (linear), grey unless `blue`. */
const cellsOf = (light, spread = () => 0.01) => Float32Array.from({ length: 4 * GW * GH }, (_, i) => {
  const [x, y] = [(i >> 2) % GW, Math.floor((i >> 2) / GW)];
  const l = light(x, y);
  return [l, l * l + (spread(x, y) * l) ** 2, l, l][i % 4];
});
const WALL = cellsOf((x, y) => (y < 26 ? 0.3 : 0.12));
const ROUGH = cellsOf(() => 0.2, () => 0.6);

/** An instance over `cells.now`, and how often it has read them. */
function made(seed, cells = { now: WALL }) {
  const count = { reads: 0 };
  const gpu = { program: () => ({}), acquire: () => ({}), release() {}, pass() {}, readFloats: () => { count.reads++; return cells.now; } };
  return { effect: projections.create(gpu, { seed }), count };
}
const see = (effect, values, info) => { effect.observe({ input: {}, source: {}, values: { lean: 0.15, drawing: 0, frames: 0, paper: 1, ...values }, info: { moved: { x: 0, y: 0, turn: 0, zoom: 1, cuts: 0 }, repeat: false, ...info }, width: W, height: H }); return effect.sheets; };

const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/profiles/deliriants-draft.json'), 'utf8'));
const read = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'web', name), 'utf8'));
const [effects, sounds] = [read('effects.json'), read('sound-effects.json')];
const catalogue = [...effects, ...prototypeEntries(modules, effects)];
const has = (name) => modules.some((m) => m.name === name);
const places = Object.fromEntries(['projections', 'blinks'].map((name) => [name, draft.effects.findIndex((e) => e.effect === name)]));
const blinksModule = modules.find((m) => m.name === 'blinks');

/** What the draft's version hands `projections` at a second of a course with its top at `level`: { values, info }. */
function courseOf(version) {
  const profile = parseProfile(versioned(draft, version, catalogue, has, 'deliriants-draft', sounds), catalogue, has, 'deliriants-draft', sounds);
  const blinks = blinksModule.create({ program: () => ({}) }, { seed: versionSeed(version, places.blinks, 'blinks') });
  return (level, seconds) => {
    const all = profileValues(profile, level, {}, seconds);
    const own = all[places.blinks];
    const on = own.closed > 0;
    const info = { seconds, repeat: false };
    const { shut, spell } = on ? blinks.shutOf(own, info) : { shut: 0, spell: null };
    return { values: all[places.projections], info: { ...info, shut, spell, ...(on ? { shuts: (a, b) => blinks.shutsOf(own, info, a, b) } : {}) } };
  };
}
const seedOf = (version) => versionSeed(version, places.projections, 'projections');
const SPAN = { rise: 10, fall: 10, length: 30 };
const FPS = 24;

test('on the default course every version has a page, and none goes in one frame before open eyes', () => {
  for (const top of [0.6, 0.7, 1]) {
    let [thinned, behind, steepest] = [0, 0, 0];
    for (let version = 0; version < 32; version++) {
      const at = courseOf(version);
      const { effect } = made(seedOf(version));
      let before = null;
      let whole = false;
      for (let i = 0; i <= 30 * FPS; i++) {
        const { values, info } = at(courseDark(top, i / FPS, SPAN).intensity, i / FPS);
        const sheets = see(effect, values, info);
        const there = sheets.map((s) => thereOf(values.panels, s.stays));
        const where = `at ${top}, version ${version}, ${(i / FPS).toFixed(2)} s`;
        whole ||= there.some((t) => t === 1);
        if (before) {
          for (let k = 0; k < before.length; k++) {
            const loss = before[k] - (there[k] ?? 0);
            if (info.shut >= 0.999) {
              if (loss > 0.05) behind++;
              continue;
            }
            assert.ok(loss <= 0.05, `${where}: ${loss} of a page goes in one frame, panels ${values.panels}, shut ${info.shut}`);
            steepest = Math.max(steepest, loss);
          }
          if (info.shut < 0.999) assert.ok(there.length <= before.length, `${where}: a page comes before open eyes`);
          if (before.length && !there.length && info.shut < 0.999) thinned++;
        }
        before = there;
      }
      assert.ok(whole, `at ${top}, version ${version}: no page in the whole course`);
      assert.equal(before.length, 0, `at ${top}, version ${version}: a page is left at the end`);
    }
    console.log(`# at ${top}: ${thinned} of 32 versions end with a page that thins out, by ${steepest.toFixed(3)} a frame at the most; ${behind} pages go behind the lids`);
  }
});

test('a slider left low keeps no faint page', () => {
  for (let version = 0; version < 8; version++) {
    const low = courseOf(version);
    const held = made(seedOf(version)).effect;
    for (let i = 0; i <= 60 * FPS; i++) assert.equal(see(held, low(0.2, i / FPS).values, low(0.2, i / FPS).info).length, 0, `version ${version}: a page hangs at 0.2`);
  }
  const at = courseOf(0);
  const { effect } = made(seedOf(0));
  let [t, there] = [0, []];
  const step = (level) => { t += 1 / FPS; const { values, info } = at(level, t); there = see(effect, values, info).map((s) => thereOf(values.panels, s.stays)); };
  while (t < 15) step(0.7);
  assert.equal(there[0], 1);
  while (t < 15.5) step(0.2);
  assert.ok(there[0] > 0 && there[0] <= 0.26, `${there[0]} of it is there half a second after`);
  while (t < 19) step(0.2);
  assert.equal(there.length, 0, 'a faint page is left');
});

test('a second session begun at the same second says the same, and so does one that jumps there', () => {
  let [compared, texts] = [0, new Set()];
  for (let version = 0; version < 8; version++) {
    const at = courseOf(version);
    const { effect } = made(seedOf(version));
    const jumper = made(seedOf(version)).effect;
    see(jumper, at(0.8, 0).values, at(0.8, 0).info);
    for (let i = 0; i <= 70 * FPS; i++) {
      const { values, info } = at(0.8, i / FPS);
      const says = see(effect, values, info).map((s) => s.says);
      if (i % 29 && !(info.shut >= 0.99 && info.shut < 1)) continue;
      const fresh = see(made(seedOf(version)).effect, values, info).map((s) => s.says);
      assert.deepEqual(fresh, says, `version ${version}, ${(i / FPS).toFixed(2)} s, shut ${info.shut}`);
      if (i % 58 === 0) assert.deepEqual(see(jumper, values, info).map((s) => s.says), says, `a jump to ${(i / FPS).toFixed(2)} s, version ${version}`);
      compared++;
      texts.add(says[0]);
    }
  }
  console.log(`# ${compared} moments of 8 versions compared, ${texts.size} different texts`);
  assert.ok(texts.size >= 16, `only ${texts.size} texts`);
  // The very frames in which the eyes come to count as shut, up to a hundredth of a second before the list of the shuts has that blink.
  const at = courseOf(0);
  let shutAt = 6;
  while (at(0.8, shutAt).info.shut < 0.999) shutAt += 0.001;
  const early = made(seedOf(0)).effect;
  for (let t = 0; t < shutAt - 0.05; t += 1 / FPS) see(early, at(0.8, t).values, at(0.8, t).info);
  const was = early.sheets[0].says;
  const is = see(early, at(0.8, shutAt).values, at(0.8, shutAt).info)[0].says;
  assert.notEqual(is, was, 'the blink is taken with the words of the one before');
  assert.equal(see(made(seedOf(0)).effect, at(0.8, shutAt + 2).values, at(0.8, shutAt + 2).info)[0].says, is);
});

test('a redraw hangs nothing and takes no blink', () => {
  const shuts = () => [[2, 2.5]];
  const { effect } = made(7);
  assert.equal(see(effect, { panels: 0.4 }, { seconds: 0, shut: 0, spell: 0, shuts: () => [] }).length, 0);
  // Paused as the lids close, with the slider moved up: the page holds the blinks open, and the redraw has no spell.
  assert.equal(see(effect, { panels: 1 }, { seconds: 0, repeat: true, shut: 0, spell: null }).length, 0, 'a page pops up in the paused picture');
  assert.equal(see(effect, { panels: 1 }, { seconds: 2, repeat: true, shut: 1, spell: 0, shuts }).length, 0, 'a redraw takes the blink');
  see(effect, { panels: 1 }, { seconds: 1, shut: 0, spell: 0, shuts: () => [] });
  assert.equal(see(effect, { panels: 1 }, { seconds: 2, shut: 1, spell: 0, shuts }).length, 1, 'the new frame hangs it');
});

test('with no blinks a page comes and goes at once, and a wall is looked for once a second', () => {
  const free = (seconds) => ({ seconds, shut: 0, spell: null });
  const { effect } = made(7);
  const counts = [[0, 0], [0.04, 1], [0.08, 0.3], [0.12, 0], [2, 1], [2.04, 0]].map(([seconds, panels]) => see(effect, { panels }, free(seconds)).length);
  assert.deepEqual(counts, [0, 1, 1, 0, 1, 0]); // at 0.3 it is thin
  const { effect: other } = made(7);
  assert.equal(see(other, { panels: 2 }, free(0)).length, 2);
  assert.equal(see(other, { panels: 1 }, free(0.04)).length, 1, 'one of two goes at once');
  const bare = { now: ROUGH };
  const { effect: third, count } = made(7, bare);
  for (let i = 0; i < 5 * FPS; i++) assert.equal(see(third, { panels: 2 }, free(i / FPS)).length, 0);
  console.log(`# with no wall the card is read ${count.reads} times in 5 seconds`);
  assert.ok(count.reads >= 3 && count.reads <= 6, `the card is read ${count.reads} times in 5 seconds`);
  bare.now = WALL;
  for (let i = 0; i <= FPS; i++) see(third, { panels: 2 }, free(5 + i / FPS));
  assert.equal(third.sheets.length, 2, 'the wall that came is found within a second');
});

test('both the writing and the grid of days occur, and a page turns and grows with the camera', () => {
  const days = [];
  for (let version = 0; version < 32; version++) for (let n = 0; n < 4; n++) days.push(see(made(seedOf(version)).effect, { panels: 1 }, { seconds: 20 * n + 3, shut: 0, spell: n, shuts: () => [[20 * n, 20 * n + 2]] })[0].days);
  const share = days.filter(Boolean).length / days.length;
  console.log(`# ${(100 * share).toFixed(0)} percent of ${days.length} pages are a grid of days`);
  assert.ok(share > 0.15 && share < 0.45, `${share} of the pages are days`);
  const { effect } = made(7);
  const [a] = see(effect, { panels: 1 }, { seconds: 0, shut: 0, spell: 0 });
  const [b] = see(effect, { panels: 1 }, { seconds: 0.04, shut: 0, spell: 0, moved: { x: 0, y: 0, turn: 0.2, zoom: 1.1, cuts: 0 } });
  assert.equal(b.turn, 0.2);
  assert.ok(Math.abs((b.y1 - b.y0) / (a.y1 - a.y0) - 1.1) < 1e-6);
  const from = [(a.x0 + a.x1) / 2 - W / 2, (a.y0 + a.y1) / 2 - H / 2];
  const to = [W / 2 + 1.1 * (Math.cos(0.2) * from[0] - Math.sin(0.2) * from[1]), H / 2 + 1.1 * (Math.sin(0.2) * from[0] + Math.cos(0.2) * from[1])];
  assert.ok(Math.hypot((b.x0 + b.x1) / 2 - to[0], (b.y0 + b.y1) / 2 - to[1]) < 1e-6, 'its middle goes with the picture');
});

test('where a page may hang: on a wall, not across a crease of light, on a window, low down, or on a surface that reaches no side', () => {
  const hung = (cells) => Array.from({ length: 16 }, (_, seed) => barePlace(seed, 0, bareCells(cells, GW, GH), W, H)).filter(Boolean);
  assert.equal(hung(WALL).length, 16);
  // The light goes up and down along the wall every four cells, softly: every place has a crease in it.
  const crease = (x, y) => (y < 26 ? 0.3 * (1 + 0.1 * Math.abs((x % 8) - 4)) : 0.12);
  const creased = bareCells(cellsOf(crease), GW, GH);
  assert.ok(creased.bare.slice(0, 20 * GW).every(Boolean), 'each cell of the creased wall is even enough');
  assert.equal(hung(cellsOf(crease)).length, 0, 'a page hangs across a crease');
  assert.equal(hung(cellsOf((x, y) => (y < 18 ? 0.95 : 0.09), (x, y) => (y < 18 ? 0.01 : 0.5))).length, 0, 'a page hangs on a window');
  assert.equal(hung(cellsOf((x, y) => (y < 18 ? 0.35 : 0.09), (x, y) => (y < 18 ? 0.01 : 0.5))).length, 16, 'none hangs on a pale wall over dark ground');
  assert.equal(hung(cellsOf(() => 0.2, (x, y) => (y >= 21 ? 0.01 : 0.5))).length, 0, 'a page hangs low down');
  const lit = hung(cellsOf(() => 0.2, (x, y) => (y >= 14 && y < 32 ? 0.01 : 0.5)));
  assert.ok(lit.length === 16 && lit.every((r) => r.y1 <= 0.75 * H + 1e-6), 'a page\'s foot is over the lower quarter');
  const oval = (x, y) => (((x - 32) / 14) ** 2 + ((y - 16) / 13) ** 2 < 1 ? 0.01 : 0.5);
  assert.equal(hung(cellsOf(() => 0.2, oval)).length, 0, 'a page hangs on an even oval');
  assert.equal(hung(cellsOf(() => 0.2, (x, y) => (y < 16 && Math.abs(x - 32) < 14 ? 0.01 : oval(x, y)))).length, 16, 'none hangs on the same surface where it reaches the top');
});

test('a stall is a jump only where a blink went by in it', () => {
  for (let version = 0; version < 8; version++) {
    const at = courseOf(version);
    const { shuts } = at(0.8, 0).info;
    const [[, first], [second, opens]] = shuts(0, 60);
    const { effect } = made(seedOf(version));
    const step = (level, seconds, info = {}) => { const got = at(level, seconds); return see(effect, got.values, { ...got.info, ...info }); };
    // The slider is moved up after a blink, and the machine stalls while the eyes are open: nothing comes.
    step(0.2, first + 1);
    assert.equal(step(0.8, first + 1.04).length, 0);
    assert.equal(step(0.8, first + 3).length, 0, `version ${version}: a page pops up after a stall`);
    // A stall over the whole of the next blink: the page has come, with that blink's words.
    const [came] = step(0.8, opens + 1);
    assert.ok(came, `version ${version}: no page after a blink that nobody drew`);
    assert.equal(came.says, see(made(seedOf(version)).effect, at(0.8, opens + 1).values, at(0.8, opens + 1).info)[0].says);
    const [, , [third, thirdOpens]] = shuts(0, 90);
    assert.notEqual(step(0.8, thirdOpens + 1)[0].says, came.says, `version ${version}: the old words after a stall over a blink`);
    assert.ok(second < third);
  }
});

test('a paused picture whose slider goes down to 0 and up again has its page, and one that thinned comes back', () => {
  const at = courseOf(0);
  const { effect } = made(seedOf(0));
  let t = 0;
  const step = (level, repeat = false) => { t += repeat ? 0 : 1 / FPS; const { values, info } = at(level, t); return see(effect, values, { ...info, repeat }).map((s) => ({ ...s, there: thereOf(values.panels, s.stays) })); };
  let sheets = [];
  while (t < 15) sheets = step(0.7);
  const { says } = sheets[0];
  for (const level of [0.3, 0.1, 0]) step(level, true);
  assert.equal(step(0.7, true)[0]?.says, says, 'the page is gone from the paused picture');
  while (t < 16) step(0.3);
  while (t < 17.5) sheets = step(0.7);
  assert.equal(sheets[0].there, 1, 'it does not come back whole');
});

test('a session begun on the way up hangs nothing before the first blink', () => {
  for (let version = 0; version < 8; version++) {
    const at = courseOf(version);
    const [[shut]] = at(0.8, 0).info.shuts(0, 60);
    const level = courseDark(1, shut - 0.7, SPAN).intensity;
    const { values, info } = at(level, shut - 0.7);
    assert.ok(values.panels >= 0.5);
    assert.equal(see(made(seedOf(version)).effect, values, { ...info, sinceTop: info.seconds - 10, topLasts: 10 }).length, 0, `version ${version}`);
  }
});

test('two pages say different things', () => {
  const said = Array.from({ length: 16 }, (_, seed) => see(made(seed).effect, { panels: 2 }, { seconds: 0, shut: 0, spell: null }));
  assert.ok(said.every((s) => s.length === 2 && s[0].says !== s[1].says));
});
