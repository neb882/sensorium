// What tracers remembers, in the page: an effect that is off still sees the frames, a redraw takes nothing in, a
// frame whose time does not rise starts the memory again, and the memory is the instance's own. Each is held to the
// Python renderer's frames of the same clip (to within 2 levels, under 0.5 on average, each frame on its own).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT } from './support.mjs';
import { ready, samePixels } from './pagetools.mjs';
import { profileOf, writeProfile } from './effecttools.mjs';
import { FPS, makeClips, pythonRender, tail, giveFrames, runSteps, playSteps, holdsClip, levels } from './tracertools.mjs';

const TRACERS = path.join(ROOT, 'tests/profiles/tracers.json');
const KETAMINE = path.join(ROOT, 'tests/profiles/ketamine.json');
const tracersProfile = JSON.parse(fs.readFileSync(TRACERS, 'utf8'));
const ketamineProfile = JSON.parse(fs.readFileSync(KETAMINE, 'utf8'));

let site, browser, session, folder, clips;
before(async () => {
  folder = tempFolder('tracers-memory');
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
  clips = makeClips(folder);
  for (const [name, clip] of Object.entries(clips)) await giveFrames(session.page, name, clip);
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const page = () => session.page;
const input = (clip, n) => clip.rgb[n];
const slug = (text) => text.replace(/\W+/g, '-');

// ---- an effect that is off still sees the frames ----
//
// Why the two renders must agree. In the Python, `_render` gives an effect every frame, off or not, and tracers
// updates its ground and its trail from every frame before it looks at `opacity`. Neither the ground nor the
// trail depends on `opacity`, only what is drawn over the frame does. So frames 12 to 23 drawn at opacity 0.9
// after frames 0 to 11 that were drawn with the effect off (opacity 0, or intensity 0) must be the frames 12 to
// 23 of a clip drawn at opacity 0.9 throughout, and the Python's render of that clip is the reference for them.
// An effect that was skipped while off would start its memory at frame 12 and give frames that are not these.

const OFF = profileOf('tracers', { opacity: [[0, 0], [0.1, 0.9], [1, 0.9]], persistence: [[0, 2]] }, 'tracers-off');

async function offCase(label, intensityOf, overridesOf) {
  const file = writeProfile(folder, OFF, 'tracers-off');
  const clip = clips.disc;
  const wanted = pythonRender(clip, file, 1, FPS, path.join(folder, `ref-${slug(label)}`));
  const steps = [];
  for (let n = 0; n < clip.count; n++) steps.push({ frames: 'disc', frame: n, intensity: intensityOf(n), overrides: overridesOf(n), seconds: n / FPS });
  const out = await runSteps(page(), [{ profile: OFF }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `${label}, frame ${n}: ${frame.error}`));
  for (let n = 0; n < 12; n++) assert.equal(levels(clip, out[n].rgb, input(clip, n)), 0, `${label}: frame ${n}, with the effect off, is the input`);
  holdsClip(assert, `${label}, frames 12 to 23`, out.slice(12), wanted, 12);
  // The frames before 12 mattered: a clip that starts at frame 12 gives other frames there.
  const fresh = pythonRender(tail(clip, 12, path.join(folder, `tail-${slug(label)}`)), file, 1, FPS, path.join(folder, `ref-tail-${slug(label)}`));
  const apart = Math.max(...out.slice(12).map((frame, k) => levels(clip, frame.rgb, fresh.rgb[k])));
  assert.ok(apart > 2, `${label}: the frames after 12 are the same as those of a clip that starts at frame 12 (${apart}), so the off frames were not seen`);
}

test('an effect that is off still sees the frames: opacity held at 0 by an override for frames 0 to 11', async () => {
  await offCase('opacity held at 0', () => 1, (n) => (n < 12 ? { 0: { opacity: 0 } } : undefined));
});

test('an effect that is off still sees the frames: intensity 0 for frames 0 to 11, so that every effect is off and the processor\'s copy is used', async () => {
  await offCase('intensity 0 first', (n) => (n < 12 ? 0 : 1), () => undefined);
});

test('an effect that is off still sees the frames when another effect after it is on', async () => {
  // Ketamine's tracers is first and the effects after it are on while it is off: opacity held at 0 by an override
  // for frames 0 to 11 and then let go must give frames 12 to 23 of a clip that had no override at all, as far as
  // the trail goes. The reference is the page's own render without the override of the frames before 12, since
  // the Python's tracers opacity at intensity 1 is 0.35 from frame 0 and the profile is the same for both.
  const clip = clips.disc;
  const wanted = pythonRender(clip, KETAMINE, 1, FPS, path.join(folder, 'ref-ketamine-off'));
  const steps = [];
  for (let n = 0; n < clip.count; n++) steps.push({ frames: 'disc', frame: n, seconds: n / FPS, overrides: n < 12 ? { 0: { opacity: 0 } } : undefined });
  const out = await runSteps(page(), [{ profile: ketamineProfile }], steps);
  holdsClip(assert, 'ketamine, tracers off for frames 0 to 11, frames 12 to 23', out.slice(12), wanted, 12);
});

// ---- a redraw takes nothing in ----

const OPACITY = (value) => ({ 0: { opacity: value } });

test('a redraw with the same settings is the same pixels as the draw before it, and a redraw takes nothing in', async () => {
  const steps = [...playSteps('disc', { to: 12 }), { frames: 'disc', frame: 12, seconds: 12 / FPS, repeat: true }, { frames: 'disc', frame: 12, seconds: 12 / FPS, repeat: true }];
  const out = await runSteps(page(), [{ profile: tracersProfile }], steps);
  samePixels(out[13], out[12], 'a redraw with the same settings');
  samePixels(out[14], out[12], 'and again');
  assert.ok(levels(clips.disc, out[12].rgb, input(clips.disc, 12)) > 2, 'frame 12 has a trail on show, so that the redraw is of a trail');
});

test('seven redraws of frame 12, with opacity changed between them, down to 0, and at intensity 0, leave frames 13 to 23 matching the Python', async () => {
  const wanted = pythonRender(clips.disc, TRACERS, 1, FPS, path.join(folder, 'ref-redraw'));
  // A redraw at opacity 0, or at intensity 0 (every effect off), is observed and not applied: it must take nothing in either.
  const redraws = [{ overrides: OPACITY(0.2) }, { overrides: OPACITY(0.9) }, { overrides: OPACITY(0) }, { overrides: OPACITY(0.05) }, { intensity: 0 }, { overrides: OPACITY(0.6) }, { overrides: OPACITY(0) }, { overrides: OPACITY(0.3) }]
    .map((redraw) => ({ frames: 'disc', frame: 12, seconds: 12 / FPS, repeat: true, ...redraw }));
  const steps = [...playSteps('disc', { to: 12 }), ...redraws, ...playSteps('disc', { from: 13, to: 23 })];
  const out = await runSteps(page(), [{ profile: tracersProfile }], steps);
  out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
  holdsClip(assert, 'redraws of frame 12 (opacity 0 and intensity 0 among them), then frames 13 to 23', [...out.slice(0, 13), ...out.slice(13 + redraws.length)], wanted);
  assert.ok(levels(clips.disc, out[13].rgb, out[14].rgb) > 2, 'the redraws at other opacities are other pictures');
  assert.equal(levels(clips.disc, out[15].rgb, input(clips.disc, 12)), 0, 'a redraw at opacity 0 is the input');
  assert.equal(levels(clips.disc, out[17].rgb, input(clips.disc, 12)), 0, 'a redraw at intensity 0 is the input');
});

test('a redraw with a stronger opacity gives a mark at the disc\'s place of frame 9 that is closer to the disc\'s colour', async () => {
  const clip = clips.disc;
  const steps = [...playSteps('disc', { to: 12, overrides: OPACITY(0.2) }), { frames: 'disc', frame: 12, seconds: 12 / FPS, repeat: true, overrides: OPACITY(0.9) }];
  const out = await runSteps(page(), [{ profile: tracersProfile }], steps);
  const angle = (2 * Math.PI * 9) / 24;
  const x = Math.round(clip.width / 2 + 0.3 * clip.width * Math.cos(angle));
  const y = Math.round(clip.height / 2 + 0.3 * clip.height * Math.sin(angle));
  const at = (rgb) => [0, 1, 2].map((c) => rgb[(y * clip.width + x) * 3 + c]);
  const disc = [255, 217, 76]; // synth.disc's colour (1.0, 0.85, 0.30) in 8 bits
  const distance = (colour) => Math.hypot(...colour.map((v, c) => v - disc[c]));
  const ground = at(input(clip, 12));
  const weak = at(out[12].rgb);
  const strong = at(out[13].rgb);
  assert.ok(distance(weak) < distance(ground), `a mark is on show at frame 9's place at opacity 0.2 (${weak} against the ground ${ground})`);
  assert.ok(distance(strong) < distance(weak), `at opacity 0.9 the mark is closer to the disc's colour: ${strong} against ${weak}, the disc being ${disc}`);
});

test('a redraw before any frame was taken in gives the input back, and the first new frame after it is a first frame', async () => {
  const steps = [{ frames: 'disc', frame: 5, seconds: 5 / FPS, repeat: true }, { frames: 'disc', frame: 5, seconds: 5 / FPS }, { frames: 'disc', frame: 6, seconds: 6 / FPS }, { frames: 'disc', frame: 7, seconds: 7 / FPS }];
  const out = await runSteps(page(), [{ profile: tracersProfile }], steps);
  assert.equal(levels(clips.disc, out[0].rgb, input(clips.disc, 5)), 0);
  assert.equal(levels(clips.disc, out[1].rgb, input(clips.disc, 5)), 0, 'the first new frame comes back unchanged');
  // Whatever stands in the first frame is taken for the ground (tracers.py, "Known limits"), so the trail shows from the third frame on.
  assert.ok(levels(clips.disc, out[3].rgb, input(clips.disc, 7)) > 2, 'and the third has a trail');
});

// ---- time ----

for (const [what, restart] of [['goes back', 5 / FPS], ['stands still', 9 / FPS]]) {
  test(`a new frame whose time ${what} starts the memory again: its picture is the input, and the frames after it match the Python's render of a clip that starts there`, async () => {
    const clip = clips.disc;
    const label = slug(what);
    const wanted = pythonRender(tail(clip, 10, path.join(folder, `tail-time-${label}`)), TRACERS, 1, FPS, path.join(folder, `ref-time-${label}`));
    const steps = [...playSteps('disc', { to: 9 }), { frames: 'disc', frame: 10, seconds: restart }];
    for (let n = 11; n < clip.count; n++) steps.push({ frames: 'disc', frame: n, seconds: restart + (n - 10) / FPS });
    const out = await runSteps(page(), [{ profile: tracersProfile }], steps);
    out.forEach((frame, n) => assert.equal(frame.error, undefined, `step ${n}: ${frame.error}`));
    assert.equal(levels(clip, out[10].rgb, input(clip, 10)), 0, 'the restarting frame is the input');
    holdsClip(assert, `time ${what}, frames 10 to 23 against a clip that starts at 10`, out.slice(10), wanted);
    // Without the restart the frame after would have a trail from frames 0 to 9: it must not.
    const kept = pythonRender(clip, TRACERS, 1, FPS, path.join(folder, `ref-whole-${label}`));
    assert.ok(levels(clip, out[11].rgb, kept.rgb[11]) > 2, 'frame 11 is not the frame of a clip that never restarted');
  });
}

// ---- memory is the instance's own ----

test('two clips one after the other through the same profile: the second starts with no trail', async () => {
  const steps = [...playSteps('disc', { to: 23, clip: 0 }), { dispose: 0 }, ...playSteps('disc', { to: 23, clip: 1 })];
  const out = await runSteps(page(), [{ profile: tracersProfile }, { profile: tracersProfile }], steps);
  const first = out.slice(0, 24);
  const second = out.slice(25);
  assert.equal(levels(clips.disc, second[0].rgb, input(clips.disc, 0)), 0, 'the second clip\'s first frame is the input');
  second.forEach((frame, n) => samePixels(frame, first[n], `frame ${n} of the second clip is the first clip's`));
});

test('two clips side by side with frames given in turn: neither\'s trails reach the other', async () => {
  const wantedDisc = pythonRender(clips.disc, TRACERS, 1, FPS, path.join(folder, 'ref-side-disc'));
  const wantedInverted = pythonRender(clips.inverted, KETAMINE, 1, FPS, path.join(folder, 'ref-side-inv'));
  const steps = [];
  for (let n = 0; n < 24; n++) {
    steps.push({ clip: 0, frames: 'disc', frame: n, seconds: n / FPS });
    steps.push({ clip: 1, frames: 'inverted', frame: n, seconds: n / FPS });
  }
  const out = await runSteps(page(), [{ profile: tracersProfile }, { profile: ketamineProfile }], steps);
  holdsClip(assert, 'side by side, the disc through tracers.json', out.filter((_, i) => i % 2 === 0), wantedDisc);
  holdsClip(assert, 'side by side, the inverted disc through ketamine', out.filter((_, i) => i % 2 === 1), wantedInverted);
});

test('a clip that is given up and asked again is refused', async () => {
  const out = await runSteps(page(), [{ profile: tracersProfile }], [{ frames: 'disc', frame: 0, seconds: 0 }, { dispose: 0 }, { frames: 'disc', frame: 1, seconds: 1 / FPS }]);
  assert.match(out[2].error, /disposed/);
});

test('no console errors or failed requests during the tests of what tracers remembers', () => {
  assert.deepEqual(session.problems, []);
});
