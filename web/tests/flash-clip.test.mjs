// WB-09: the counter fed by `clip(profile, { blocks: true })`, as the page's own video path will feed it. A clip whose
// input flashes by itself adds nothing through a profile that does nothing; a profile that swings a flat grey adds
// swings that the Python's count of its own render agrees with, to within a frame; a time that goes back starts the
// counter again; a redraw at the same second is counted. These clips flash by design. They are only counted: no frame
// of them is shown to a person, and the page here draws them on a canvas that nobody looks at.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, tempFolder, ROOT } from './support.mjs';
import { ready } from './pagetools.mjs';
import { profileOf, use, writeProfile } from './wavetools.mjs';

const FPS = 24;
const example = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/example.json'), 'utf8'));
const brightness = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/brightness.json'), 'utf8'));
// The case WB-08 measured (docs/PROFILES.md): a wave on `stops` of period 2 together with the effect's own swell of
// period 2, which multiplies it.
const swelling = profileOf('swelling', use('brightness-alteration', {
  stops: { curve: [[0, 0]], waves: [{ period: 2, depth: [[0, 0], [1, 2]], phase: 0 }] },
  swell: [[0, 1]],
  period: [[0, 2]],
}));

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('flash-clip');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  await session.page.evaluate(() => {
    /**
     * Draws frames of flat grey through a clip made with `blocks: true`, and feeds each frame's grids and second to a
     * counter. A frame is { grey, seconds, intensity, repeat }. Returns, for each frame, what the counter made of it.
     */
    window.__drive = async ({ profile, width, height, frames }) => {
      const { FlashCounter } = await import('./lib/flash.js');
      const made = window.sensorium.clip(profile, { blocks: true });
      const counter = new FlashCounter();
      const spread = (grid) => Math.max(...grid) - Math.min(...grid);
      const nonzero = (swings) => swings.reduce((n, d) => n + (d !== 0 ? 1 : 0), 0);
      const out = [];
      try {
        for (const frame of frames) {
          const bytes = new Uint8ClampedArray(width * height * 4).fill(frame.grey);
          for (let i = 3; i < bytes.length; i += 4) bytes[i] = 255;
          const drawn = made.frame(new ImageData(bytes, width, height), frame.intensity ?? 1, {}, { seconds: frame.seconds, repeat: !!frame.repeat });
          const figures = counter.push(drawn.blocks, frame.seconds);
          const same = (a, b) => a.every((d, i) => d === b[i]);
          out.push({
            seconds: frame.seconds,
            restarted: figures.restarted,
            input0: drawn.blocks.input[0],
            output0: drawn.blocks.output[0],
            flat: spread(drawn.blocks.input) === 0 && spread(drawn.blocks.output) === 0,
            input: nonzero(figures.swings.input),
            output: nonzero(figures.swings.output),
            added: nonzero(figures.swings.added),
            outputIsInput: same(figures.swings.output, figures.swings.input),
            swing: { input: figures.swings.input[0], output: figures.swings.output[0], added: figures.swings.added[0] },
            window: { output: figures.window.output.worstBlock, added: figures.window.added.worstBlock, whole: figures.window.output.wholeFrame },
            worst: figures.worst,
          });
        }
      } finally {
        made.dispose();
      }
      return out;
    };
  });
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const drive = (profile, frames, size = [64, 36]) => session.page.evaluate((args) => window.__drive(args), { profile, width: size[0], height: size[1], frames });

/** The 8-bit grey whose relative luminance is `light`, rounded as the Python rounds a picture. */
const greyOf = (light) => Math.round(255 * (light <= 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055));

/** Frames at 24 a second of a grey that steps between two, `cycles` times a second. */
const stepping = (low, high, cycles, seconds, extra = {}) => Array.from({ length: Math.round(seconds * FPS) }, (_, i) => ({
  grey: Math.floor((i / FPS) * 2 * cycles + 1e-9) % 2 ? greyOf(high) : greyOf(low),
  seconds: i / FPS,
  ...extra,
}));

test('added, not owned: a clip that flashes by itself through a profile at intensity 0 has swings in every block, the output has the same swings, and none is added', async () => {
  const frames = stepping(0.2, 0.6, 4, 3, { intensity: 0 });
  const got = await drive(example, frames);
  const swung = got.filter((f) => f.input > 0);
  assert.ok(swung.length >= 20, `the input swings at ${swung.length} frames`);
  for (const frame of swung) assert.equal(frame.input, 576, 'every block of the input swings at the frame');
  assert.ok(got.every((f) => f.flat), 'the grids are flat: every block holds the same number');
  assert.ok(got.every((f) => f.outputIsInput), 'the output has the same swings, in the same direction, at the same frames');
  assert.ok(got.every((f) => f.added === 0), 'no swing is added');
  const last = got.at(-1);
  assert.equal(last.worst.added.worstBlock, 0);
  assert.equal(last.worst.output.worstBlock, 4, 'the clip itself flashes 4 times a second');
  assert.equal(last.worst.output.over, true);
});

test('added, not owned: the same through the profile at intensity 1, which draws (a grey stays grey) and still adds nothing', async () => {
  const frames = stepping(0.2, 0.6, 4, 3, { intensity: 1 });
  const got = await drive(example, frames);
  assert.ok(got.some((f) => f.input === 576));
  assert.ok(got.every((f) => f.outputIsInput && f.added === 0), 'the output swings where and as the input does');
});

test('added, not owned: a flat grey through brightness alteration with a wave and its own swell has swings the input did not make, and the figures are the Python render\'s to within a frame', async () => {
  const seconds = 6;
  const frames = Array.from({ length: seconds * FPS }, (_, i) => ({ grey: 128, seconds: i / FPS, intensity: 1 }));
  const got = await drive(swelling, frames);
  assert.ok(got.every((f) => f.flat && f.input === 0), 'the input is a flat grey and does not swing');
  assert.ok(got.some((f) => f.added > 0), 'the effects added swings');
  assert.ok(got.every((f) => f.added === f.output), 'all of the output\'s swings are added');
  const page = got.at(-1).worst;

  // The Python's render of the same frames, counted by the package.
  const input = path.join(folder, 'grey');
  const output = path.join(folder, 'grey-out');
  uv(['web/tests/blocks.py', 'grey', input, String(frames.length), '128', '64', '36']);
  const profile = writeProfile(folder, swelling);
  uv(['sensorium', 'render', input, '-p', profile, '-i', '1', '--fps', String(FPS), '-o', output]);
  const python = JSON.parse(uv(['web/tests/blocks.py', 'series', output, String(FPS)]));
  assert.equal(python.identical, true, 'every block of every Python frame holds the same number');

  const wanted = python.swings0.map(([frame, direction]) => ({ frame, direction }));
  const found = got.flatMap((f, frame) => (f.swing.output !== 0 ? [{ frame, direction: f.swing.output }] : []));
  console.log(`# page swings at frames ${found.map((s) => s.frame)}, Python's at ${wanted.map((s) => s.frame)}`);
  assert.ok(wanted.length >= 4, `the Python render has ${wanted.length} swings`);
  assert.equal(found.length, wanted.length, 'the same number of swings');
  let off = 0;
  found.forEach((swing, i) => {
    assert.equal(swing.direction, wanted[i].direction, `swing ${i}: the same direction`);
    assert.ok(Math.abs(swing.frame - wanted[i].frame) <= 1, `swing ${i}: the page's frame ${swing.frame}, the Python's ${wanted[i].frame}`);
    if (swing.frame !== wanted[i].frame) off += 1;
  });
  console.log(`# swings that landed one frame off: ${off} of ${found.length}`);
  console.log(`# page: ${JSON.stringify(page.output)}; Python count: ${JSON.stringify(python.count)}`);
  assert.equal(page.output.worstArea, python.count.worst_area, 'the most flashes of any window');
  assert.equal(page.output.worstBlock, python.count.worst_block, 'the most flashes of any block');
  assert.equal(page.output.worstShare, python.count.worst_share, 'the part of the blocks over the limit');
  assert.equal(page.output.wholeFrame, python.count.whole_frame, 'the whole frame\'s flashes');
  assert.equal(page.output.over, python.count.over);
  assert.equal(page.output.overArea, python.count.over_area);
  assert.equal(page.output.worstBlock, 1, 'the lane\'s reader got 1.0 for this clip');
  assert.equal(page.added.worstBlock, page.output.worstBlock, 'the input is flat, so every flash is the effects\'');
  // The page's block luminance is within 0.005 of the Python render's, frame by frame.
  const difference = Math.max(...got.map((f, i) => Math.abs(f.output0 - python.luminance0[i])));
  console.log(`# block luminance, page against the Python render: largest difference ${difference}`);
  assert.ok(difference <= 0.005);
});

test('time going back: a clip whose seconds go back part-way starts the counter again, as one that begins there does', async () => {
  const run = (from, to) => Array.from({ length: Math.round((to - from) * FPS) }, (_, i) => ({ grey: 128, seconds: from + i / FPS, intensity: 1 }));
  const first = run(0, 3);
  const second = run(1, 4);
  const joined = await drive(swelling, [...first, ...second]);
  const alone = await drive(swelling, second);
  const at = first.length;
  assert.deepEqual(joined.map((f) => f.restarted).flatMap((r, i) => (r ? [i] : [])), [at], 'the counter starts again at the first frame whose second is below the last one\'s');
  assert.ok(joined[at - 1].worst.output.worstBlock > 0, 'the first run had flashes');
  assert.deepEqual(joined.slice(at).map(({ restarted, ...rest }) => rest), alone.map(({ restarted, ...rest }) => rest), 'from there, the figures are those of a clip that begins at that second');
  assert.equal(alone[0].restarted, false, 'a first frame is not a restart');
});

test('a redraw at the same second is counted: a slider moved while paused is shown, so it is a frame', async () => {
  // Six frames of a grey at intensity 0, the sixth redrawn at intensity 1 (1.5 stops darker: a fall of 0.14) and
  // then at 0 again (a rise): two swings at one second are one flash.
  const frames = Array.from({ length: 6 }, (_, i) => ({ grey: 128, seconds: i / FPS, intensity: 0 }));
  const at = 5 / FPS;
  frames.push({ grey: 128, seconds: at, intensity: 1, repeat: true }, { grey: 128, seconds: at, intensity: 0, repeat: true });
  const got = await drive(brightness, frames);
  assert.ok(got.every((f) => !f.restarted), 'equal seconds are not a jump back');
  assert.ok(got.slice(0, 6).every((f) => f.output === 0));
  assert.equal(got[6].swing.output, -1, 'the redraw at intensity 1 is darker: a fall');
  assert.equal(got[7].swing.output, 1, 'and the redraw at 0 is a rise');
  assert.ok(got[7].added > 0 && got[7].window.added === 1, 'both are added: the input did not swing');
  assert.equal(got[7].window.output, 1, 'two swings are one flash');
  assert.equal(got[7].window.whole, 1);
  assert.equal(got[7].worst.output.worstBlock, 1);
});

test('no console errors, and no request leaves the page', async () => {
  assert.deepEqual(session.problems, []);
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
});
