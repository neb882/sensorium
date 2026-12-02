// WB-09: the block luminance on the card, held to sensorium.flash.block_luminance. The grid of the input is taken
// from the uploaded 8-bit picture and the grid of the output from the bytes the page returned, so each is held to the
// Python's function applied to the same bytes (1e-4). The Python's own render differs from the page's by up to 2
// levels, so against that the bound is 0.005. No frame here is shown to a person.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv, readPng, tempFolder, ROOT } from './support.mjs';
import { ready, referenceRender, pictureArgs } from './pagetools.mjs';
import { makePicture, blocksOfFile, blocksOfBytes, pageBlocks, largest } from './flashtools.mjs';

const brightness = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/brightness.json'), 'utf8'));
const brightnessFile = path.join(ROOT, 'tests/profiles/brightness.json');

let site, browser, session, folder, pictures;
const worst = { input: 0, output: 0, python: 0 };
before(async () => {
  folder = tempFolder('flash-blocks');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  const disc = path.join(folder, 'disc');
  uv(['sensorium', 'synth', 'disc', disc]);
  const frame = path.join(disc, '0007.png');
  pictures = {
    chart: { file: path.join(folder, 'chart.png') },
    scene: { file: path.join(folder, 'scene.png') },
    'disc frame': { file: frame },
    '53 by 41': makePicture(folder, 'scene', 53, 41),
    '31 by 17': makePicture(folder, 'chart', 31, 17),
    '1920 by 1080': makePicture(folder, 'scene', 1920, 1080),
  };
  uv(['sensorium', 'synth', 'chart', pictures.chart.file]);
  uv(['sensorium', 'synth', 'scene', pictures.scene.file]);
  for (const picture of Object.values(pictures)) Object.assign(picture, readPng(picture.file));
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
  console.log(`# the largest difference of a grid from the Python's: input ${worst.input}, output ${worst.output}, against the Python's render ${worst.python}`);
});

test('the grid of the input is within 1e-4 of block_luminance of the picture, and the output is the same grid when no effect acts', async () => {
  for (const [name, picture] of Object.entries(pictures)) {
    const wanted = blocksOfFile(picture.file);
    // Intensity 0 turns every effect off: the processor's copy is returned.
    const got = await pageBlocks(session.page, picture, brightness, 0);
    assert.equal(got.input.length, 576, `${name}: 18 by 32 numbers`);
    assert.ok(got.isFloat32, 'the grids are Float32Arrays');
    const difference = largest(got.input, wanted);
    worst.input = Math.max(worst.input, difference);
    console.log(`# ${name}: input grid, largest difference from block_luminance ${difference}`);
    assert.ok(difference <= 1e-4, `${name}: the input grid differs from the Python's by ${difference}`);
    assert.deepEqual(got.output, got.input, `${name}: with every effect off the output's grid is the input's`);
  }
});

test('the grid of the output is within 1e-4 of block_luminance of the bytes the page returned, and within 0.005 of the Python render\'s', async () => {
  for (const [name, picture] of Object.entries(pictures)) {
    const got = await pageBlocks(session.page, picture, brightness, 1);
    const ofBytes = blocksOfBytes(folder, got.rgba, picture.width, picture.height);
    const difference = largest(got.output, ofBytes);
    worst.output = Math.max(worst.output, difference);
    console.log(`# ${name}: output grid, largest difference from block_luminance of the returned bytes ${difference}`);
    assert.ok(difference <= 1e-4, `${name}: the output grid differs from the Python's by ${difference}`);
    // The effect darkens by one and a half stops, so the output's grid is not the input's.
    assert.ok(largest(got.output, got.input) > 0.01, `${name}: the effect changed the picture`);
    const label = `ref-${name.replace(/ /g, '-')}`;
    referenceRender(picture.file, brightnessFile, 1, folder, label);
    const python = blocksOfFile(path.join(folder, `${label}.png`));
    const against = largest(got.output, python);
    worst.python = Math.max(worst.python, against);
    console.log(`# ${name}: output grid, largest difference from block_luminance of the Python render ${against}`);
    assert.ok(against <= 0.005, `${name}: the output grid differs from the Python render's by ${against}`);
  }
});

test('a grid is of light and not of coded values: a block of half-and-half black and white is not the grey that shrinks to', async () => {
  // A picture of black and white columns, one pixel wide: each block's coded mean is 127.5, its light is 0.5.
  const width = 64;
  const height = 36;
  const bytes = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) bytes.set(x % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255], (y * width + x) * 4);
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) rgb.fill(bytes[i * 4], i * 3, i * 3 + 3);
  const got = await pageBlocks(session.page, { width, height, rgb }, brightness, 0);
  for (const value of got.input) assert.ok(Math.abs(value - 0.5) < 1e-5, `each block holds half the light: ${value}`);
});

test('a block weighs a pixel that is partly inside it by the part inside, by hand and against the Python', async () => {
  const paint = (width, height, colour) => {
    const rgb = new Uint8Array(width * height * 3);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rgb.fill(colour(x, y), (y * width + x) * 3, (y * width + x) * 3 + 3);
    return { width, height, rgb };
  };
  // Three columns, black, white, black, in 32 blocks of 3/32 of a pixel each: the white pixel runs from 1 to 2.
  const thin = await pageBlocks(session.page, paint(3, 20, (x) => (x === 1 ? 255 : 0)), brightness, 0);
  const near = (got, wanted, what) => assert.ok(Math.abs(got - wanted) < 1e-5, `${what}: ${got}, not ${wanted}`);
  near(thin.input[9], 0, 'block 9 ends at 0.9375, before the white pixel');
  near(thin.input[10], 1 / 3, 'block 10 runs from 0.9375 to 1.03125, a third of it white');
  near(thin.input[11], 1, 'block 11 is wholly inside the white pixel');
  near(thin.input[20], 1, 'block 20 is wholly inside it');
  near(thin.input[21], 1 / 3, 'block 21 runs from 1.96875 to 2.0625, a third of it white');
  near(thin.input[22], 0, 'block 22 starts after it');
  // Seventeen rows in 18 blocks: a block lies inside one pixel or across two. The top row is white.
  const short = await pageBlocks(session.page, paint(40, 17, (x, y) => (y === 0 ? 255 : 0)), brightness, 0);
  const column = Array.from({ length: 18 }, (_, r) => short.input[r * 32]);
  near(column[0], 1, 'the first block is inside the white row');
  near(column[1], 1 / 17, 'the second block runs from 17/18 to 34/18 of a pixel: 1/18 of a pixel of the white row in 17/18 of a pixel');
  near(column[17], 0, 'the last block is in the last, black row');
  const file = path.join(folder, 'thin.png');
  const shortFile = path.join(folder, 'short.png');
  uv(['python', '-c', `from sensorium import io; import numpy as np; p = np.zeros((20, 3, 3), np.uint8); p[:, 1] = 255; io.write_image(${JSON.stringify(file)}, p); q = np.zeros((17, 40, 3), np.uint8); q[0] = 255; io.write_image(${JSON.stringify(shortFile)}, q)`]);
  assert.ok(largest(thin.input, blocksOfFile(file)) < 1e-4);
  assert.ok(largest(short.input, blocksOfFile(shortFile)) < 1e-4);
});

test('a frame is drawn the same with and without the grids, and nothing is said to the console', async () => {
  const picture = pictures.scene;
  const page = session.page;
  const { rgba } = await pageBlocks(page, picture, brightness, 1);
  const plain = await page.evaluate(async ({ picture, profile }) => {
    const bytes = Uint8ClampedArray.from(atob(picture.base64), (c) => c.charCodeAt(0));
    const made = window.sensorium.clip(profile);
    const out = made.frame(new ImageData(bytes, picture.width, picture.height), 1, {}, { seconds: 0 });
    made.dispose();
    let text = '';
    for (let i = 0; i < out.data.length; i += 8192) text += String.fromCharCode(...out.data.subarray(i, i + 8192));
    return { base64: btoa(text), hasBlocks: 'blocks' in out };
  }, { picture: pictureArgs(picture), profile: brightness });
  assert.equal(plain.hasBlocks, false, 'no blocks unless asked for');
  assert.ok(Buffer.from(rgba).equals(Buffer.from(plain.base64, 'base64')), 'the same bytes with and without the grids');
  assert.deepEqual(session.problems, [], 'no console errors or failed requests');
  const outside = session.requests.filter((url) => !url.startsWith(site.url) && !url.startsWith('blob:') && !url.startsWith('data:'));
  assert.deepEqual(outside, [], 'no request leaves the page');
});
