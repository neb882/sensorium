// WB-15: the test video's frames, held to the Python. The page makes each frame of its test video in script from
// `web/photo.png` (lib/test-clip.js); `web/tests/testclip.py` makes the same frames in the Python from the same file, with
// `frame_at` of tools/make_test_clip.py. Here: the photograph is the source's pixels with no colour chunk, and the page
// reads the same bytes from it; nine frames are the Python's to the byte; a frame is the same bytes however it is reached;
// the frames through ketamine (in order, for tracers) and through the waves profile are the Python render's to the bound;
// and the clip's own flashing, counted by the package and by the page's counter. The frames show only the CC0 photograph
// and a yellow disc. Nothing here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT, WEB } from './support.mjs';
import { ready, compare, samePixels, rgbaToRgb } from './pagetools.mjs';
import { readFolder } from './tracertools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';

const KETAMINE = path.join(ROOT, 'tests/profiles/ketamine.json');
const WAVES = path.join(ROOT, 'tests/profiles/waves.json');
const EXAMPLE = path.join(ROOT, 'tests/profiles/example.json');
const ketamine = JSON.parse(fs.readFileSync(KETAMINE, 'utf8'));
const waves = JSON.parse(fs.readFileSync(WAVES, 'utf8'));
const example = JSON.parse(fs.readFileSync(EXAMPLE, 'utf8'));
const FPS = 24;
const CHECKED = [0, 1, 23, 60, 119, 120, 121, 180, 239];

let site, browser, session, folder;
before(async () => {
  folder = tempFolder('test-clip');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;

/** The Python's frames FIRST to FIRST + COUNT - 1 of the test video, in a folder of their own (0000.png on). */
function pythonFrames(first, count) {
  const out = path.join(folder, `frames-${first}-${count}`);
  if (!fs.existsSync(out)) uv(['web/tests/testclip.py', out, String(first), String(count)]);
  return out;
}

/** The Python's frame i, as {width, height, rgb}, with its file. */
function pythonFrame(i) {
  const file = path.join(pythonFrames(i, 1), '0000.png');
  return { file, ...readPng(file) };
}

/** What a page evaluation returns for an ImageData, made back into {width, height, rgb}. */
const fromPage = ({ width, height, base64 }) => ({ width, height, rgb: rgbaToRgb(new Uint8Array(Buffer.from(base64, 'base64'))) });

/** The page's `testFrame(i)`, as {width, height, rgb, opaque}. */
async function pageFrame(i, on = page()) {
  const got = await on.evaluate(async (i) => {
    const image = await window.sensorium.testFrame(i);
    let opaque = true;
    for (let k = 3; k < image.data.length; k += 4) if (image.data[k] !== 255) { opaque = false; break; }
    let text = '';
    for (let k = 0; k < image.data.length; k += 8192) text += String.fromCharCode(...image.data.subarray(k, k + 8192));
    return { width: image.width, height: image.height, base64: btoa(text), opaque, isImageData: image instanceof ImageData };
  }, i);
  return { ...fromPage(got), opaque: got.opaque, isImageData: got.isImageData };
}

// ---- the photograph ----

test('the photograph: web/photo.png has the pixels of docs/images/source.png resized to 512 by 288 with Lanczos and no colour chunk, and the page reads the same bytes from it as Pillow does', async () => {
  const photo = readPng(path.join(WEB, 'photo.png'));
  // What photo_resize.py writes now, with the Pillow on record: source.png made RGB and resized to 512 by 288, Lanczos.
  const remade = path.join(folder, 'photo-remade.png');
  uv(['web/tests/photo_resize.py', remade]);
  const resized = readPng(remade);
  assert.deepEqual([photo.width, photo.height], [512, 288]);
  samePixels(photo, resized, 'the copy has the pixels of source.png resized to 512 by 288 with Lanczos');

  const bytes = fs.readFileSync(path.join(WEB, 'photo.png'));
  assert.ok(bytes.length < 400000, `the copy is ${bytes.length} bytes, under 400,000 (tests/test_file_sizes.py)`);
  const chunks = [];
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at);
    chunks.push(bytes.toString('latin1', at + 4, at + 8));
    at += 12 + length;
  }
  console.log(`# web/photo.png: ${bytes.length} bytes, chunks ${[...new Set(chunks)].join(' ')}`);
  for (const colour of ['iCCP', 'gAMA', 'cHRM', 'sRGB']) assert.ok(!chunks.includes(colour), `no ${colour} chunk`);
  assert.ok(chunks.includes('IHDR') && chunks.includes('IDAT') && chunks.at(-1) === 'IEND', `the file is a whole PNG (${chunks})`);

  // The page's own reading path (lib/image.js), with no effect.
  const read = await page().evaluate(async () => {
    const { decodePicture } = await import('./lib/image.js');
    const image = await decodePicture(await (await fetch('photo.png')).blob());
    let text = '';
    for (let k = 0; k < image.data.length; k += 8192) text += String.fromCharCode(...image.data.subarray(k, k + 8192));
    return { width: image.width, height: image.height, base64: btoa(text) };
  });
  samePixels(fromPage(read), photo, 'the page reads the bytes Pillow reads');
});

// ---- the frames ----

test(`the frames are the Python's: testFrame(i) for i in ${CHECKED.join(', ')} is testclip.py's frame i, every byte`, async () => {
  for (const i of CHECKED) {
    const wanted = pythonFrame(i);
    const got = await pageFrame(i);
    assert.equal(got.isImageData, true);
    assert.equal(got.opaque, true, `frame ${i}: every alpha is 255`);
    assert.deepEqual([got.width, got.height], [640, 360]);
    samePixels(got, wanted, `frame ${i} differs from the Python's`);
  }
  // The frames move: the slide and the disc change frame 0 to frame 1 and frame 0 to frame 120, and frame 0 is not 239.
  const [a, b, c, d] = await Promise.all([0, 1, 120, 239].map((i) => pageFrame(i)));
  for (const [x, y, what] of [[a, b, '0 and 1'], [a, c, '0 and 120'], [a, d, '0 and 239']]) {
    assert.ok(compare(x, y).max > 0, `frames ${what} differ`);
  }
});

test('the frames are repeatable: the same index gives the same bytes made twice, after other frames, after a loop, after a seek from elsewhere, and in a second page load', async () => {
  const hashes = await page().evaluate(async () => {
    const hash = (image) => { let h = 2166136261; for (let k = 0; k < image.data.length; k++) h = Math.imul(h ^ image.data[k], 16777619) >>> 0; return h; };
    const { openTestClip, FrameMaker, readPhoto } = await import('./lib/test-clip.js');
    const out = {};
    out.first = hash(await window.sensorium.testFrame(0));
    out.again = hash(await window.sensorium.testFrame(0)); // the kept frame
    for (const i of [60, 239, 5]) await window.sensorium.testFrame(i);
    out.afterOthers = hash(await window.sensorium.testFrame(0)); // made again
    // A maker of its own makes it afresh.
    const maker = new FrameMaker(await readPhoto());
    out.fresh = hash(maker.image(0));
    out.freshMade = maker.made;
    // A copy is handed out: changing it changes nothing kept.
    const copy = await window.sensorium.testFrame(0);
    copy.data.fill(0);
    out.afterChange = hash(await window.sensorium.testFrame(0));

    // The clip: seeks from elsewhere, and a loop played through.
    const clip = await openTestClip();
    try {
      out.clipStart = hash(clip.grab());
      const grabbed = clip.grab();
      grabbed.data.fill(7);
      out.clipAfterChange = hash(clip.grab());
      await clip.seek(200 / 24);
      out.clip200 = hash(clip.grab());
      out.want200 = hash(await window.sensorium.testFrame(200));
      await clip.seek(0);
      out.clipBack = hash(clip.grab());
      await clip.seek(237 / 24);
      const stop = clip.watch(() => {});
      await clip.play();
      // Played on until the index has gone round past 0.
      await new Promise((resolve) => { const look = () => (clip.shown < 100 ? resolve() : requestAnimationFrame(look)); look(); });
      clip.pause();
      stop();
      out.loopedIndex = clip.shown;
      out.looped = hash(clip.grab());
      out.wantLooped = hash(await window.sensorium.testFrame(clip.shown));
      await clip.seek(0);
      out.clipAfterLoop = hash(clip.grab());
    } finally {
      clip.dispose();
    }
    return out;
  });
  assert.equal(hashes.again, hashes.first, 'asked again');
  assert.equal(hashes.afterOthers, hashes.first, 'made again after other frames');
  assert.equal(hashes.fresh, hashes.first, 'made by a maker of its own');
  assert.equal(hashes.freshMade, 1);
  assert.equal(hashes.afterChange, hashes.first, 'a caller that changes its copy changes nothing kept');
  assert.equal(hashes.clipStart, hashes.first, 'the clip starts at frame 0');
  assert.equal(hashes.clipAfterChange, hashes.first, 'grab() hands out a copy');
  assert.equal(hashes.clip200, hashes.want200, 'a seek to 200 / 24 seconds shows frame 200');
  assert.equal(hashes.clipBack, hashes.first, 'a seek back from frame 200');
  assert.ok(hashes.loopedIndex < 100, `the clip played round the loop (${hashes.loopedIndex})`);
  assert.equal(hashes.looped, hashes.wantLooped, `after the loop, frame ${hashes.loopedIndex} is the same bytes`);
  assert.equal(hashes.clipAfterLoop, hashes.first, 'frame 0 after a loop');

  const second = await openPage(browser, site);
  try {
    await ready(second.page);
    const again = await second.page.evaluate(async () => {
      const image = await window.sensorium.testFrame(0);
      let h = 2166136261;
      for (let k = 0; k < image.data.length; k++) h = Math.imul(h ^ image.data[k], 16777619) >>> 0;
      return h;
    });
    assert.equal(again, hashes.first, 'a second page load makes the same frame 0');
    assert.deepEqual(second.problems, []);
  } finally {
    await second.page.close();
  }
});

test('testFrame refuses an index that is not a frame of the clip', async () => {
  const refused = await page().evaluate(async () => {
    const out = [];
    for (const i of [-1, 240, 1.5, NaN]) {
      try { await window.sensorium.testFrame(i); out.push(null); } catch (error) { out.push(error.message); }
    }
    return out;
  });
  assert.ok(refused.every((message) => /frames 0 to 239/.test(message ?? '')), JSON.stringify(refused));
});

// ---- through the effects, held to the Python ----

/**
 * The page's render of frames `from` to `to` of the test video through `clip(profile)`, one after another at i / 24
 * seconds, as {width, height, rgb} each. The clip is kept in the page between frames.
 */
async function pageClip(profile, intensity, from, to, seeds) {
  await page().evaluate(({ profile, seeds }) => { window.__made = window.sensorium.clip(profile, { seeds }); }, { profile, seeds });
  const out = [];
  try {
    for (let i = from; i <= to; i++) {
      out.push(fromPage(await page().evaluate(async ({ i, intensity }) => {
        const drawn = window.__made.frame(await window.sensorium.testFrame(i), intensity, {}, { seconds: i / 24 });
        let text = '';
        for (let k = 0; k < drawn.data.length; k += 8192) text += String.fromCharCode(...drawn.data.subarray(k, k + 8192));
        return { width: drawn.width, height: drawn.height, base64: btoa(text) };
      }, { i, intensity })));
    }
  } finally {
    await page().evaluate(() => window.__made.dispose());
  }
  return out;
}

const seedsOf = (file) => JSON.parse(uv(['web/tests/noise_seed.py', file]));

// Tracers' kept test on a near tie. Per pixel, tracers keeps the faded trail where its squared distance from the ground, A,
// is above the frame's, B. Where A and B lie within a few parts in a million the page, in 32-bit floats on the card, can
// decide the other way from the Python's 64-bit floats, and the pixel's trail then differs for as long as the trail lasts.
// At 0.5 this happens once on the test video: (482, 99) in frame 10 is 3 levels off, with A and B 4 parts in a million
// apart. `tracer_ties.py` runs the real Python render and lists, frame by frame, the pixels whose two sides lie within
// TIE_MARGIN of each other (and checks that its copy of the test gives the trail the effect stores). A pixel over the bound
// is let pass only where it was such a tie in that frame or in the TIE_FRAMES frames before it, and then only to
// TIE_LEVELS; at most TIE_PER_FRAME such pixels a frame, in at most TIE_FRAMES_IN_CLIP frames. Every other pixel keeps the
// bound, and the mean bound is over all pixels. A tie is not required to happen.
// A pixel counts as a tie only where the larger side is above 0 (tracer_ties.py): where both are 0 the trail, the frame and
// the ground are one colour, and keeping or not gives the same picture. The lane confirmed this in round 3.
const TIE_MARGIN = 1e-5;
const TIE_FRAMES = 33;
const TIE_LEVELS = 8;
const TIE_PER_FRAME = 2;
const TIE_FRAMES_IN_CLIP = 4;

/** Holds `got` to `wanted` frame by frame, with the allowance for near ties of tracers' kept test above. */
function holdsClipWithTies(label, got, wanted, ties) {
  const width = wanted.width;
  const near = ties.frames.map((list) => new Set(list.map(([x, y]) => y * width + x)));
  const tiedLately = (n, p) => {
    for (let k = Math.max(0, n - TIE_FRAMES); k <= n; k++) if (near[k]?.has(p)) return true;
    return false;
  };
  let allowed = 0;
  let framesAllowed = 0;
  let largest = 0;
  let largestMean = 0;
  const used = [];
  got.forEach((frame, n) => {
    const a = frame.rgb;
    const b = wanted.rgb[n];
    let total = 0;
    let here = 0;
    for (let p = 0; p < a.length / 3; p++) {
      let most = 0;
      for (let c = 0; c < 3; c++) {
        const d = Math.abs(a[p * 3 + c] - b[p * 3 + c]);
        total += d;
        if (d > most) most = d;
      }
      if (most <= MAX_LEVELS) { if (most > largest) largest = most; continue; }
      const x = p % width;
      const y = Math.floor(p / width);
      assert.ok(tiedLately(n, p), `${label}: frame ${n} differs by ${most} levels at x ${x}, y ${y}, which was not a near tie of tracers' kept test in this frame or the ${TIE_FRAMES} before it`);
      assert.ok(most <= TIE_LEVELS, `${label}: frame ${n} differs by ${most} levels at the near tie x ${x}, y ${y}, more than ${TIE_LEVELS}`);
      here += 1;
      used.push(`frame ${n} x ${x} y ${y}: ${most} levels`);
    }
    const mean = total / a.length;
    largestMean = Math.max(largestMean, mean);
    assert.ok(mean < MEAN_LEVELS, `${label}: frame ${n} differs by ${mean} on average`);
    assert.ok(here <= TIE_PER_FRAME, `${label}: frame ${n} has ${here} pixels over the bound at near ties, more than ${TIE_PER_FRAME}`);
    allowed += here;
    if (here) framesAllowed += 1;
  });
  assert.ok(framesAllowed <= TIE_FRAMES_IN_CLIP, `${label}: ${framesAllowed} frames have pixels over the bound at near ties, more than ${TIE_FRAMES_IN_CLIP}`);
  const tieCount = ties.frames.reduce((n, list) => n + list.length, 0);
  console.log(`# ${label}: largest ${largest} levels outside the allowance, largest mean of a frame ${largestMean.toFixed(4)}; ${tieCount} near ties of tracers' kept test in the Python render (margin ${ties.margin}); ${allowed} pixels in ${framesAllowed} frames used the allowance${used.length ? ` (${used.join('; ')})` : ''}`);
}

for (const intensity of [0.5, 1]) {
  test(`through ketamine at ${intensity}: frames 0 to 48 in order are \`sensorium render FOLDER --fps 24\`'s, every frame within the bound but for near ties of tracers' kept test`, async () => {
    const frames = pythonFrames(0, 49);
    const out = path.join(folder, `ketamine-${intensity}`);
    fs.rmSync(out, { recursive: true, force: true });
    uv(['sensorium', 'render', frames, '-p', KETAMINE, '-i', String(intensity), '--fps', String(FPS), '-o', out]);
    const wanted = readFolder(out);
    assert.equal(wanted.count, 49);
    const ties = JSON.parse(uv(['web/tests/tracer_ties.py', frames, KETAMINE, String(intensity), String(FPS), String(TIE_MARGIN)]));
    assert.equal(ties.frames.length, 49, 'the Python render gave tracers every frame');
    assert.equal(ties.decided, 48, 'and its kept test was checked on each frame after the first');
    const got = await pageClip(ketamine, intensity, 0, 48, seedsOf(KETAMINE));
    holdsClipWithTies(`test video through ketamine at ${intensity}`, got, wanted, ties);
    // Tracers draws trails here: the render differs from the frame's own input somewhere by more than the bound.
    const input = readFolder(frames);
    const moved = Math.max(...got.map((frame, n) => compare(frame, { width: 640, height: 360, rgb: input.rgb[n] }).max));
    assert.ok(moved > MAX_LEVELS, `the profile changes the frames (${moved} levels at most)`);
  });
}

test('through tests/profiles/waves.json at 1: frames 60, 119 and 120, each at i / 24 seconds, are render_at.py\'s within the bound', async () => {
  const seeds = seedsOf(WAVES);
  for (const i of [60, 119, 120]) {
    const frame = pythonFrame(i);
    const out = path.join(folder, `waves-${i}.png`);
    uv(['web/tests/render_at.py', frame.file, WAVES, '1', String(i / FPS), out]);
    const wanted = readPng(out);
    const [got] = await pageClip(waves, 1, i, i, seeds);
    const difference = compare(got, wanted);
    console.log(`# waves.json at 1, frame ${i}: largest ${difference.max} levels, mean ${difference.mean.toFixed(4)}`);
    assert.ok(difference.max <= MAX_LEVELS && difference.mean < MEAN_LEVELS, `frame ${i}: largest ${difference.max} at ${JSON.stringify(difference.at)}, mean ${difference.mean}`);
    assert.ok(compare(got, frame).max > MAX_LEVELS, `frame ${i}: the waves change the picture`);
  }
});

// ---- the clip's own flashing ----

test('the clip\'s own flashing: all 240 frames at 24 a second are counted at most 1.5 flashes a block in a second, and the page\'s counter with no effect agrees within a frame', async () => {
  const frames = pythonFrames(0, 240);
  const python = JSON.parse(uv(['web/tests/testclip_flash.py', frames, String(FPS)]));
  console.log(`# the test video's own flashing, sensorium.flash.count: ${JSON.stringify(python.count)}, ${python.swings.length} swings of blocks`);
  assert.equal(python.count.frames, 240);
  assert.ok(python.count.worst_block <= 1.5, `the worst block flashes ${python.count.worst_block} times in a second`);
  assert.equal(python.count.worst_block_at.toFixed(2), '2.46', 'docs/page/test-video.md, "Flashing", names this second');
  assert.equal(python.count.over, false);
  assert.equal(python.count.over_area, false);

  // The page: testFrame(0..239) through a clip of the example profile at intensity 0 (every effect off, so the output is
  // the input), its block luminance fed to the counter one frame at a time at i / 24 seconds.
  const page_ = await page().evaluate(async ({ profile }) => {
    const { FlashCounter } = await import('./lib/flash.js');
    const made = window.sensorium.clip(profile, { blocks: true });
    const counter = new FlashCounter();
    const swings = [];
    let figures;
    let same = true;
    try {
      for (let i = 0; i < 240; i++) {
        const input = await window.sensorium.testFrame(i);
        const drawn = made.frame(input, 0, {}, { seconds: i / 24 });
        for (let k = 0; k < input.data.length && same; k++) if (drawn.data[k] !== input.data[k]) same = false;
        figures = counter.push(drawn.blocks, i / 24);
        figures.swings.output.forEach((direction, block) => { if (direction) swings.push([i, block, direction]); });
      }
    } finally {
      made.dispose();
    }
    return { swings, worst: figures.worst.output, same };
  }, { profile: example });
  console.log(`# the page's counter: ${JSON.stringify(page_.worst)}, ${page_.swings.length} swings of blocks`);
  assert.equal(page_.same, true, 'with every effect off the page draws the frames as they are');
  assert.equal(page_.swings.length, python.swings.length, 'the same number of swings');
  let off = 0;
  const left = python.swings.map(([frame, block, direction]) => ({ frame, block, direction, used: false }));
  for (const [frame, block, direction] of page_.swings) {
    const match = left.find((s) => !s.used && s.block === block && s.direction === direction && Math.abs(s.frame - frame) <= 1);
    assert.ok(match, `the page's swing of block ${block} at frame ${frame} (${direction}) is the Python's within a frame`);
    match.used = true;
    if (match.frame !== frame) off += 1;
  }
  console.log(`# swings one frame off: ${off} of ${page_.swings.length}`);
  assert.equal(page_.worst.worstBlock, python.count.worst_block, 'the most flashes of any block');
  assert.equal(page_.worst.worstShare, python.count.worst_share);
  assert.equal(page_.worst.wholeFrame, python.count.whole_frame);
  assert.equal(page_.worst.over, python.count.over);
});

test('no console errors, and no request leaves the page', async () => {
  assert.deepEqual(session.problems, []);
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, []);
  assert.ok(session.requests.some((url) => url.endsWith('/photo.png')), 'the photograph was read from the site');
});
