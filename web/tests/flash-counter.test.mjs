// WB-09: the flash counter of web/lib/flash.js held to sensorium/flash.py. Series of block luminance are made at test
// time by web/tests/flash_series.py (a flat field stepping between two greys, one block alone, slow ramps, levels
// above 0.8, a fall to exactly 0.8 and to just under it, frames at uneven times with gaps, what the effects add),
// together with the Python's swings, their direction, and `count` of the frames so far. The page's port is fed one
// frame at a time and must give the same swings at the same frames and, as each frame comes, figures whose worst so
// far is `count`'s. Nothing is drawn, and nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage, uv } from './support.mjs';
import { ready } from './pagetools.mjs';

let site, browser, session, data;
before(async () => {
  data = JSON.parse(uv(['web/tests/flash_series.py']));
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await session.page.evaluate((all) => {
    window.__data = all;
    const byName = new Map(all.cases.map((c) => [c.name, c]));
    // The grid of one frame: block b holds series `map[b]` at frame f.
    const expand = (c, key, f) => {
      const grid = new Float64Array(576);
      for (let b = 0; b < 576; b++) grid[b] = c[key][c.map[b]][f];
      return grid;
    };
    const direction = (c, key, b, f) => c[key][c.map[b]][f];
    /**
     * Feeds the cases, one after another, to one counter and compares each frame with the Python's: the swings and
     * their direction (of the output, of the input and of what was added), the figures of the window that ends at the
     * frame, and the worst so far against `count` of the frames so far. Returns what did not match and what was seen.
     */
    window.__run = async (names, together = false) => {
      const { FlashCounter } = await import('./lib/flash.js');
      let counter = new FlashCounter();
      const problems = [];
      const results = [];
      let last = null;
      for (const name of names) {
        const c = byName.get(name);
        // Each case has a counter of its own, unless they are to follow one another through one.
        if (!together) { counter = new FlashCounter(); last = null; }
        const seen = { name, frames: 0, output: 0, input: 0, added: 0, whole: 0, restarts: 0, final: null };
        const same = (what, f, got, wanted) => {
          if (got !== wanted && problems.length < 12) problems.push(`${name} frame ${f}: ${what} is ${got}, the Python's is ${wanted}`);
        };
        for (let f = 0; f < c.times.length; f++) {
          const figures = counter.push({ input: expand(c, 'input', f), output: expand(c, 'series', f) }, c.times[f]);
          seen.frames += 1;
          if (figures.restarted) seen.restarts += 1;
          same('restarted', f, figures.restarted, last !== null && c.times[f] < last);
          last = c.times[f];
          for (let b = 0; b < 576; b++) {
            const out = direction(c, 'directions', b, f);
            const inp = direction(c, 'input_directions', b, f);
            same(`output swing of block ${b}`, f, figures.swings.output[b], out);
            same(`input swing of block ${b}`, f, figures.swings.input[b], inp);
            same(`added swing of block ${b}`, f, figures.swings.added[b], out !== 0 && inp !== out ? out : 0);
            if (out !== 0) seen.output += 1;
            if (inp !== 0) seen.input += 1;
            if (figures.swings.added[b] !== 0) seen.added += 1;
          }
          same('whole frame swing', f, figures.swings.whole, c.whole[f]);
          if (c.whole[f] !== 0) seen.whole += 1;
          const window = c.window[f];
          same('window: most flashes of an area window', f, figures.window.output.worstArea, window.output.worst_area);
          same('window: most flashes of a block', f, figures.window.output.worstBlock, window.output.worst_block);
          same('window: part of the blocks over the limit', f, figures.window.output.share, window.output.share);
          same('window: flashes of the whole frame', f, figures.window.output.wholeFrame, window.output.whole_frame);
          same('window added: most flashes of an area window', f, figures.window.added.worstArea, window.added.worst_area);
          same('window added: most flashes of a block', f, figures.window.added.worstBlock, window.added.worst_block);
          same('window added: part of the blocks over the limit', f, figures.window.added.share, window.added.share);
          {
            const prefix = c.prefix[f];
            const worst = figures.worst.output;
            same('frames', f, figures.frames, prefix.frames);
            same('worst: most flashes of an area window', f, worst.worstArea, prefix.worst_area);
            same('worst: most flashes of a block', f, worst.worstBlock, prefix.worst_block);
            same('worst: part of the blocks over the limit', f, worst.worstShare, prefix.worst_share);
            same('worst: flashes of the whole frame', f, worst.wholeFrame, prefix.whole_frame);
            same('worst: over', f, worst.over, prefix.over);
            same('worst: over the area rule', f, worst.overArea, prefix.over_area);
            same('worst added: most flashes of an area window', f, figures.worst.added.worstArea, c.added_prefix[f].worst_area);
            same('worst added: most flashes of a block', f, figures.worst.added.worstBlock, c.added_prefix[f].worst_block);
            same('worst added: part of the blocks over the limit', f, figures.worst.added.worstShare, c.added_prefix[f].worst_share);
          }
          seen.final = JSON.parse(JSON.stringify(figures.worst));
        }
        results.push(seen);
      }
      return { problems, results };
    };
  }, data);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const run = (names, together = false) => session.page.evaluate(([n, t]) => window.__run(n, t), [names, together]);
const caseNamed = (name) => data.cases.find((c) => c.name === name);
const everyCase = () => data.cases.map((c) => c.name);

/** The swings the Python found in a case, each counted once for each block that holds the series. */
function swingsOf(c, key) {
  const blocks = new Array(c.series.length).fill(0);
  c.map.forEach((k) => { blocks[k] += 1; });
  return c[key].reduce((total, row, k) => total + row.filter((d) => d !== 0).length * blocks[k], 0);
}

test('the constants are the Python\'s', async () => {
  const got = await session.page.evaluate(async () => {
    const flash = await import('./lib/flash.js');
    return { GRID: flash.GRID, THRESHOLD: flash.THRESHOLD, DARK: flash.DARK, LIMIT: flash.LIMIT, AREA: flash.AREA, AREA_WINDOW: flash.AREA_WINDOW, AREA_RANK: flash.AREA_RANK };
  });
  assert.deepEqual(got, data.constants);
});

test('the mean of the blocks is numpy\'s, to the last bit, so that a swing on the threshold does not tip', async () => {
  const got = await session.page.evaluate(async ({ frames }) => {
    const { mean } = await import('./lib/flash.js');
    return frames.map((f) => mean(f));
  }, data.means);
  assert.equal(got.length, 50);
  const wrong = got.map((value, i) => [i, value, data.means.means[i]]).filter(([, value, wanted]) => value !== wanted);
  assert.deepEqual(wrong, [], 'the page\'s mean differs from numpy\'s at these frames');
});

test('every case: the same swings at the same frames, and figures whose worst so far is count\'s for the frames so far', async () => {
  const { problems, results } = await run(everyCase());
  assert.deepEqual(problems, []);
  assert.equal(results.length, data.cases.length);
  for (const seen of results) {
    const c = caseNamed(seen.name);
    // Not a comparison of nothing: the swings the page found are the Python's swings, counted over the blocks.
    assert.equal(seen.output, swingsOf(c, 'directions'), `${seen.name}: the output's swings`);
    assert.equal(seen.input, swingsOf(c, 'input_directions'), `${seen.name}: the input's swings`);
    assert.equal(seen.whole, c.whole.filter((d) => d !== 0).length, `${seen.name}: the whole frame's swings`);
    assert.equal(seen.restarts, 0, `${seen.name}: no restart (the seconds do not go back)`);
    assert.equal(seen.frames, c.times.length);
  }
  const swung = results.filter((s) => s.output > 0).map((s) => s.name);
  console.log(`# cases compared: ${results.length}, ${swung.length} of them with swings in the output`);
  assert.ok(swung.length >= 18, 'most cases have swings, so the comparison is of something');
});

test('the cases the order names give the figures count gives', async () => {
  const { results } = await run(everyCase());
  const final = (name) => results.find((r) => r.name === name).final.output;
  for (const cycles of [1, 2, 4, 6]) {
    const f = final(`flat-${cycles}`);
    assert.equal(f.worstBlock, cycles, `a flat field at ${cycles} a second flashes ${cycles} times a second`);
    assert.equal(f.worstArea, cycles);
    assert.equal(f.wholeFrame, cycles);
    assert.equal(f.over, cycles > 3);
    assert.equal(f.overArea, cycles > 3);
    assert.equal(f.worstShare, cycles > 3 ? 1 : 0);
  }
  // One block alone is over neither rule (FL-05): its figure is kept and decides nothing.
  const lone = final('one-block');
  assert.deepEqual([lone.worstArea, lone.worstBlock, lone.over, lone.overArea, lone.wholeFrame], [0, 6, false, false, 0]);
  assert.equal(lone.worstShare, 1 / 576);
  // The area: a window of 6 by 11 blocks flashes as often as its 17th most-flashing block.
  const area = (name) => { const f = final(name); return [f.worstArea, f.worstBlock, f.over]; };
  assert.deepEqual(area('area-one-block'), [0, 5, false], 'one block at 5 a second');
  assert.deepEqual(area('area-17-in-a-window'), [5, 5, true], '17 blocks inside one window at 5 a second');
  assert.deepEqual(area('area-16-in-a-window'), [0, 5, false], '16 blocks inside one window');
  assert.deepEqual(area('area-17-spread'), [0, 5, false], '17 blocks that no window holds together');
  assert.deepEqual(area('area-17-in-the-corner'), [5, 5, true], 'the windows reach the bottom right corner');
  assert.deepEqual(area('area-16-and-a-17th-slower'), [2, 5, false], 'the 17th block flashes twice a second: so does the window');
  // The share rule is broken at a quarter of the blocks, and not a block short of it; the window is over in both.
  const quarter = final('a-quarter-of-the-blocks');
  assert.deepEqual([quarter.worstShare, quarter.overArea, quarter.over], [0.25, true, true]);
  const short = final('a-block-short-of-a-quarter');
  assert.deepEqual([short.worstShare, short.overArea, short.over], [143 / 576, false, true]);
  // Levels above 0.8: nothing counts for three kinds of block, and the one that dips under counts.
  const above = final('above-0.8');
  assert.equal(above.worstBlock, 6);
  assert.equal(above.worstShare, 0.5);
  // A fall to exactly 0.8 does not count, and one a step under it does.
  assert.equal(final('to-exactly-0.8').worstBlock, 0);
  assert.equal(final('to-just-under-0.8').worstBlock, 6);
  assert.equal(final('to-just-under-0.8').wholeFrame, 6);
  assert.equal(final('to-exactly-0.1').worstShare > 0, true);
  // Slow ramps: a ramp that does not turn back is one swing and never a flash, and one that turns back makes two
  // swings two seconds apart, which no one-second window holds together.
  assert.equal(final('ramps').worstBlock, 0.5);
  // The halves that swap in step: every block flashes and the mean does not move.
  assert.deepEqual([final('swapped-halves').worstBlock, final('swapped-halves').wholeFrame, final('swapped-halves').worstShare], [6, 0, 1]);
});

test('what the effects added: a swing of the output that the input did not make in the same direction at that frame', async () => {
  const { results } = await run(everyCase());
  const seen = (name) => results.find((r) => r.name === name);
  const none = seen('added-none');
  assert.ok(none.output > 0 && none.input === none.output, 'the output makes the input\'s swings');
  assert.equal(none.added, 0, 'and none is added');
  assert.deepEqual([none.final.added.worstBlock, none.final.added.worstShare], [0, 0]);
  assert.equal(none.final.output.worstBlock, 3, 'the output itself flashes 3 times a second, which is not over the line');
  const opposite = seen('added-opposite');
  assert.ok(opposite.output > 0);
  assert.equal(opposite.added, opposite.output, 'a swing at the same frame the other way is added');
  const late = seen('added-a-frame-late');
  assert.ok(late.output > 0);
  assert.equal(late.added, late.output, 'a swing a frame after the input\'s is added');
  const double = seen('added-double-rate');
  assert.ok(double.added > 0 && double.added < double.output, `some of the swings are the input's: ${double.added} of ${double.output}`);
  const flat = seen('added-flat-over-flashing');
  assert.ok(flat.input > 0 && flat.output === 0 && flat.added === 0, 'a flat output over a flashing input adds nothing');
  const lone = seen('added-one-block');
  assert.equal(lone.added, lone.output, 'a block that flashes over a flat input is all added');
  assert.deepEqual([lone.final.added.worstArea, lone.final.added.worstBlock, lone.final.added.worstShare, lone.final.added.over, lone.final.added.overArea], [0, 6, 1 / 576, false, false]);
});

test('a frame whose second is below the last one\'s starts the counter again, and a frame at the same second does not', async () => {
  // A run that flashes 6 times a second, then a run that starts at 1 second and flashes twice a second.
  const { problems, results } = await run(['flat-6', 'flat-2-late'], true);
  assert.deepEqual(problems, [], 'every frame of the second run is the Python\'s figures for that run alone');
  const [first, second] = results;
  assert.equal(first.restarts, 0);
  assert.equal(second.restarts, 1, 'the first frame of the second run is the restart');
  assert.equal(first.final.output.worstBlock, 6);
  assert.equal(second.final.output.worstBlock, 2, 'nothing of the first run is left');
  assert.equal(second.final.output.over, false);
  assert.equal(second.final.added.worstBlock, 2, 'the input is flat, so what the output swings is added, and the added count starts again too');
  // Equal seconds are frames of the same instant, not a jump back: `redraws` holds frames at equal seconds.
  const redraws = (await run(['redraws'])).results[0];
  assert.equal(redraws.restarts, 0);
  assert.equal(redraws.frames, caseNamed('redraws').times.length);
  assert.ok(new Set(caseNamed('redraws').times).size < caseNamed('redraws').times.length, 'the case does hold equal seconds');
});

test('by hand: frames at 0, 0.1, 0.2, 0.9, 1.0 and 1.5 seconds, each a swing, are 2 flashes at most; at a steady 24 a second they are 2.5', async () => {
  const got = await session.page.evaluate(async () => {
    const { FlashCounter } = await import('./lib/flash.js');
    const grid = (v) => new Float64Array(576).fill(v);
    const feed = (times) => {
      const counter = new FlashCounter();
      let last;
      times.forEach((t, i) => { last = counter.push({ input: grid(0.5), output: grid(0.2 + 0.3 * (i % 2)) }, t); });
      return { block: last.worst.output.worstBlock, whole: last.worst.output.wholeFrame, window: last.window.output.worstBlock };
    };
    return { uneven: feed([0, 0.1, 0.2, 0.9, 1.0, 1.5]), steady: feed([0, 1, 2, 3, 4, 5].map((i) => i / 24)) };
  });
  assert.deepEqual(got.uneven, { block: 2, whole: 2, window: 1.5 }); // the window that ends at 1.5 holds the frames at 0.9, 1.0 and 1.5
  assert.deepEqual(got.steady, { block: 2.5, whole: 2.5, window: 2.5 });
});

test('the counter says what is wrong with what it is given', async () => {
  const got = await session.page.evaluate(async () => {
    const { FlashCounter } = await import('./lib/flash.js');
    const counter = new FlashCounter();
    const said = (call) => { try { call(); return null; } catch (error) { return error.message; } };
    const grid = new Float64Array(576);
    return {
      short: said(() => counter.push({ input: grid, output: new Float64Array(575) }, 0)),
      missing: said(() => counter.push({ output: grid }, 0)),
      negative: said(() => counter.push({ input: grid, output: grid }, -1)),
      text: said(() => counter.push({ input: grid, output: grid }, '1')),
      infinite: said(() => counter.push({ input: grid, output: grid }, Infinity)),
    };
  });
  assert.match(got.short, /output is the block luminance of one frame: 576 numbers.*not 575/);
  assert.match(got.missing, /input is the block luminance of one frame/);
  for (const key of ['negative', 'text', 'infinite']) assert.match(got[key], /seconds is the frame's time, a number from 0 up/);
});

test('the added rule counts on the side of too much: a smooth flash made steeper and one delayed a frame are counted as added, a hard step made larger is not', async () => {
  const got = await session.page.evaluate(async () => {
    const { FlashCounter } = await import('./lib/flash.js');
    const grid = (v) => new Float64Array(576).fill(v);
    const tally = (inputs, outputs) => {
      const counter = new FlashCounter();
      let input = 0, output = 0, added = 0;
      outputs.forEach((v, i) => {
        const figures = counter.push({ input: grid(inputs[i]), output: grid(v) }, i / 24);
        if (figures.swings.input[0] !== 0) input += 1;
        if (figures.swings.output[0] !== 0) output += 1;
        if (figures.swings.added[0] !== 0) added += 1;
      });
      return { input, output, added };
    };
    // A smooth flash, 4 a second over ramps of 3 frames, from 0.2 to 0.35, and the same curve 3 times steeper.
    const ramp = [0, 1 / 3, 2 / 3, 1, 2 / 3, 1 / 3];
    const frames = 72;
    const gentle = Array.from({ length: frames }, (_, i) => 0.2 + 0.15 * ramp[i % 6]);
    const steep = gentle.map((v) => 0.2 + 3 * (v - 0.2));
    // A hard step, and the same a frame later (as a trail delays it), and the same made larger.
    const step = Array.from({ length: frames }, (_, i) => (Math.floor(i / 3) % 2 ? 0.6 : 0.2));
    const late = [step[0], ...step.slice(0, -1)];
    const larger = step.map((v) => 0.2 + 1.2 * (v - 0.2));
    return { steeper: tally(gentle, steep), delayed: tally(step, late), larger: tally(step, larger), same: tally(step, step) };
  });
  console.log(`# probes: ${JSON.stringify(got)}`);
  for (const probe of [got.steeper, got.delayed]) {
    assert.ok(probe.output > 10, 'the output swings');
    assert.equal(probe.added, probe.output, 'every output swing is counted as added');
  }
  assert.ok(got.delayed.input > 10, 'the delayed flash was in the input too');
  assert.ok(got.steeper.input > 10, 'the gentle input swings too, but at other frames than the steep output');
  // Where input and output cross the threshold at the same frame, in the same direction, nothing is added.
  assert.ok(got.larger.output > 10 && got.larger.output === got.larger.input);
  assert.equal(got.larger.added, 0);
  assert.equal(got.same.added, 0);
});

test('a short jump back restarts: seconds 0, 1/24, 2/24 and then 1/24 again', async () => {
  const got = await session.page.evaluate(async () => {
    const { FlashCounter } = await import('./lib/flash.js');
    const counter = new FlashCounter();
    const grid = (v) => new Float64Array(576).fill(v);
    return [0, 1 / 24, 2 / 24, 1 / 24, 2 / 24].map((t) => {
      const figures = counter.push({ input: grid(0.5), output: grid(0.5) }, t);
      return [figures.restarted, figures.frames];
    });
  });
  assert.deepEqual(got, [[false, 1], [false, 2], [false, 3], [true, 1], [false, 2]]);
});

test('no console errors, and no request leaves the page', async () => {
  assert.deepEqual(session.problems, []);
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
});
