// The Python helper (pyhelper.py, pyclient.mjs) gives what the command line gives. The tests hold it to that: a
// picture and a folder of frames rendered through it and by a separate `uv run sensorium render` have the same
// bytes, a request answered twice is answered alike and leaves no patch behind, a failure is worded as the command
// words it, and the helper ends when its input does. They use no browser.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { uv, pyHelper, tempFolder, ROOT } from './support.mjs';

const EXAMPLE = path.join(ROOT, 'tests/profiles/example.json');
const TRACERS = path.join(ROOT, 'tests/profiles/tracers.json');
const NOISE = path.join(ROOT, 'tests/profiles/noise.json');
const DRIFTING = path.join(ROOT, 'tests/profiles/drifting.json');

let folder;
before(() => { folder = tempFolder('pyhelper'); });
after(() => { if (folder) fs.rmSync(folder, { recursive: true, force: true }); });

/** `uv run <args>` as a process of its own, the way the command line is used: status, standard output and error. */
function separately(args) {
  const done = spawnSync('uv', ['run', ...args], { cwd: ROOT, encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 });
  return { status: done.status, stdout: done.stdout, stderr: done.stderr.toString('utf8') };
}

/** The same bytes, said without a diff of every byte. */
function sameBytes(a, b, what) {
  assert.equal(a.length, b.length, `${what}: ${a.length} bytes and ${b.length}`);
  assert.ok(a.equals(b), `${what}: the bytes differ`);
}

/** A folder of three different frames of 160 by 120, named as the renderer finds them. */
function threeFrames(name) {
  const all = path.join(folder, `${name}-all`);
  uv(['web/tests/clips.py', 'pan', all]);
  const frames = path.join(folder, `${name}-in`);
  fs.mkdirSync(frames, { recursive: true });
  for (const n of [0, 5, 11]) fs.copyFileSync(path.join(all, `${String(n).padStart(4, '0')}.png`), path.join(frames, `${String(n).padStart(4, '0')}.png`));
  return frames;
}

test('a picture rendered through the helper has the bytes that a separate `uv run sensorium render` writes', () => {
  const input = path.join(folder, 'scene.png');
  uv(['sensorium', 'synth', 'scene', input]);
  const viaHelper = path.join(folder, 'scene-helper.png');
  const viaCommand = path.join(folder, 'scene-command.png');
  uv(['sensorium', 'render', input, '-p', EXAMPLE, '-i', '0.5', '-o', viaHelper]);
  const done = separately(['sensorium', 'render', input, '-p', EXAMPLE, '-i', '0.5', '-o', viaCommand]);
  assert.equal(done.status, 0, done.stderr);
  sameBytes(fs.readFileSync(viaHelper), fs.readFileSync(viaCommand), 'the rendered picture');
  // The render did something, and not a different thing with the intensity (0 is the input, 1 is the strongest).
  const strongest = path.join(folder, 'scene-1.png');
  uv(['sensorium', 'render', input, '-p', EXAMPLE, '-i', '1', '-o', strongest]);
  assert.ok(!fs.readFileSync(strongest).equals(fs.readFileSync(viaHelper)), 'intensity 1 and 0.5 give different pictures');
  assert.ok(!fs.readFileSync(input).equals(fs.readFileSync(viaHelper)), 'the render is not the input');
});

test('a folder of three frames rendered at --fps 2 through the helper has the bytes of a separate command, frame by frame', () => {
  const input = threeFrames('example');
  const viaHelper = path.join(folder, 'folder-helper');
  const viaCommand = path.join(folder, 'folder-command');
  uv(['sensorium', 'render', input, '-p', EXAMPLE, '-i', '0.7', '--fps', '2', '-o', viaHelper]);
  const done = separately(['sensorium', 'render', input, '-p', EXAMPLE, '-i', '0.7', '--fps', '2', '-o', viaCommand]);
  assert.equal(done.status, 0, done.stderr);
  const names = fs.readdirSync(viaCommand).sort();
  assert.deepEqual(names, ['0000.png', '0005.png', '0011.png'].sort(), 'the frames keep their names');
  assert.deepEqual(fs.readdirSync(viaHelper).sort(), names);
  for (const name of names) sameBytes(fs.readFileSync(path.join(viaHelper, name)), fs.readFileSync(path.join(viaCommand, name)), `frame ${name}`);
});

test('a render after a render of a profile with a memory is the render of a process of its own', () => {
  // Tracers keep the frames before them. If the helper let that memory out of its render, the next request would see it.
  const input = threeFrames('memory');
  uv(['sensorium', 'render', input, '-p', TRACERS, '-i', '1', '--fps', '2', '-o', path.join(folder, 'memory-tracers')]);
  const viaHelper = path.join(folder, 'memory-helper');
  const viaCommand = path.join(folder, 'memory-command');
  uv(['sensorium', 'render', input, '-p', NOISE, '-i', '0.7', '--fps', '2', '-o', viaHelper]);
  const done = separately(['sensorium', 'render', input, '-p', NOISE, '-i', '0.7', '--fps', '2', '-o', viaCommand]);
  assert.equal(done.status, 0, done.stderr);
  for (const name of fs.readdirSync(viaCommand).sort()) sameBytes(fs.readFileSync(path.join(viaHelper, name)), fs.readFileSync(path.join(viaCommand, name)), `frame ${name}`);
});

test('the same seed request twice gets the same answer, which is the answer of a process of its own', () => {
  const ask = () => uv(['web/tests/noise_seed.py', NOISE, '3']);
  const first = ask();
  const second = ask();
  assert.equal(second, first, 'the second answer is the first');
  const alone = separately(['web/tests/noise_seed.py', NOISE, '3']);
  assert.equal(alone.status, 0, alone.stderr);
  assert.equal(first, alone.stdout.toString('utf8'));
  assert.ok(Array.isArray(JSON.parse(first)) && JSON.parse(first)[0] !== null, 'the profile draws a seed');
});

test('a request that patches a class leaves it as it was: a later request does not see the patch', () => {
  const plain = () => JSON.parse(uv(['web/tests/stroke_count.py', DRIFTING, '64', '48', '--fields-only']));
  const before = plain();
  const forced = JSON.parse(uv(['web/tests/stroke_count.py', DRIFTING, '64', '48', '--seed', '7', '--fields-only']));
  assert.equal(forced.seed, 7, 'the seed asked for is the seed drawn');
  const after = plain();
  assert.notEqual(before.seed, 7, 'the seed of the first request is the effect\'s own');
  assert.deepEqual(after, before, 'the request after a seeded one gives what it gave before');
  uv(['web/tests/noise_seed.py', DRIFTING, '3']);
  uv(['web/tests/stroke_count.py', DRIFTING, '64', '48']); // the render path
  assert.deepEqual(JSON.parse(pyHelper.request({ op: 'unpatched' }).stdout.toString('utf8')), [], 'no class is left patched');
});

test('a failure is worded as the command words it: the status, and what the process would have written', () => {
  // A profile that does not exist: the command ends with status 2 and `error: ...` on its error output.
  const missing = path.join(folder, 'nobody.json');
  const alone = separately(['sensorium', 'check', missing]);
  assert.equal(alone.status, 2);
  assert.throws(() => uv(['sensorium', 'check', missing]), (error) => {
    assert.match(error.message, new RegExp(`^uv run sensorium check ${missing.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} failed with status 2: `));
    const last = alone.stderr.trim().split('\n').pop();
    assert.ok(error.message.includes(last), `the message holds the command's last line: ${last}`);
    return true;
  });
  // A command that ends with `raise SystemExit("message")`: status 1 and the message, as a process ends.
  const frames = threeFrames('nofps');
  const aloneExit = separately(['sensorium', 'render', frames, '-p', EXAMPLE, '-i', '1', '-o', path.join(folder, 'nofps-out')]);
  assert.equal(aloneExit.status, 1);
  assert.throws(() => uv(['sensorium', 'render', frames, '-p', EXAMPLE, '-i', '1', '-o', path.join(folder, 'nofps-out2')]), (error) => {
    assert.match(error.message, /failed with status 1: error: a folder of frames is a clip, and a clip needs --fps/);
    assert.ok(aloneExit.stderr.includes('error: a folder of frames is a clip, and a clip needs --fps'));
    return true;
  });
  // An argument the parser refuses ends with status 2 and its usage on the error output.
  assert.throws(() => uv(['sensorium', 'render']), /failed with status 2: [\s\S]*usage: sensorium render/);
  // A script that raises.
  assert.throws(() => uv(['web/tests/clips.py', 'nothing']), /failed with status 1: unknown mode nothing/);
  assert.throws(() => uv(['web/tests/png_to_raw.py', missing]), /failed with status 1: [\s\S]*(FileNotFoundError|No such file)/);
});

test('a PNG read after failed requests has the pixels the command line reads', () => {
  const input = path.join(folder, 'chart.png');
  uv(['sensorium', 'synth', 'chart', input]);
  const raw = uv(['web/tests/png_to_raw.py', input], { encoding: 'buffer' });
  const alone = separately(['web/tests/png_to_raw.py', input]);
  assert.equal(alone.status, 0, alone.stderr);
  sameBytes(raw, alone.stdout, 'the raw picture');
  assert.equal(raw.readUInt32LE(0) * raw.readUInt32LE(4) * 3 + 8, raw.length, 'the header says the size of the pixels that follow');
});

test('the helper ends when its input closes, and nothing is left of it', async () => {
  const child = spawn('uv', ['run', path.join(ROOT, 'web/tests/pyhelper.py')], { cwd: ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
  const out = [];
  child.stdout.on('data', (data) => out.push(data));
  child.stdin.write(`${JSON.stringify({ op: 'unpatched' })}\n`);
  const gone = new Promise((resolve) => child.on('close', (code, signal) => resolve({ code, signal })));
  for (let waited = 0; !Buffer.concat(out).toString('utf8').endsWith('[]') && waited < 30000; waited += 50) await new Promise((r) => setTimeout(r, 50));
  assert.match(Buffer.concat(out).toString('utf8'), /^\{"status": 0, "length": 2, "stderr": ""\}\n\[\]$/, 'it answered');
  child.stdin.end();
  const ended = await Promise.race([gone, new Promise((r) => setTimeout(() => r('still running'), 15000))]);
  if (ended === 'still running') child.kill();
  assert.notEqual(ended, 'still running', 'the helper did not end after its input closed');
  assert.deepEqual(ended, { code: 0, signal: null });
});

test('every Python helper in web/tests has run(argv), so that the one process can answer for it', () => {
  // uv() in support.mjs sends every `web/tests/*.py` to the helper process, which calls the script's run(argv). A
  // script written without it fails there and nowhere else: two of WB-09's did, at the merge with WB-07.
  const folder = path.join(ROOT, 'web', 'tests');
  const scripts = fs.readdirSync(folder).filter((name) => name.endsWith('.py') && name !== 'pyhelper.py');
  assert.ok(scripts.length >= 10, `the helpers found: ${scripts}`);
  const without = scripts.filter((name) => !/^def run\(argv\)/m.test(fs.readFileSync(path.join(folder, name), 'utf8')));
  assert.deepEqual(without, [], 'helpers without run(argv)');
});
