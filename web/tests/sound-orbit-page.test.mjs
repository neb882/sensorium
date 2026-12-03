// AU-17: a mono clip through `orbit` in the page. `orbit` makes one channel two, so the player's track and the saved video
// must take a track whose channels differ from the video's own. A clip with mono sound is made in the test browser
// (soundtools.mjs), loaded with tests/profiles/orbit.json, and the track the page made is read back and held to the Python's
// `render_sound` of the same decoded samples; the intensity is moved, so that a two-channel track crossfades in over the one
// playing; and a saved video is read back. Nobody listens to anything here.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, tempFolder, ROOT, uv } from './support.mjs';
import { openAndWait, chooseProfile, setSlider } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { saveAndWait, download } from './savetools.mjs';
import { soundClip, soundMark, soundSettled, pageTrack, pythonTrack, largestDifference, browserDecode, soundFile } from './soundtools.mjs';
import { caps, windowLevels, channelLevels } from '../lib/sound/guard.js';

const ORBIT = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/profiles/orbit.json'), 'utf8'));

let site, browser, folder, profileFile, clip;
before(async () => {
  folder = tempFolder('sound-orbit-page');
  profileFile = path.join(folder, 'orbit.json');
  fs.writeFileSync(profileFile, JSON.stringify(ORBIT));
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    clip = await soundClip(maker.page, { seconds: 4, channels: 1 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (folder) fs.rmSync(folder, { recursive: true, force: true });
});

const f64 = (channels) => channels.map((x) => Float64Array.from(x));

function assertUnderCaps(track, input, rate, what) {
  const limits = caps(f64(input), rate);
  const slack = 1 + 1e-6;
  const both = Math.max(...windowLevels(f64(track), rate));
  const single = Math.max(...channelLevels(f64(track), rate).map((levels) => Math.max(...levels)));
  assert.ok(both <= limits.cap * slack, `${what}: a window of ${both} over the cap ${limits.cap}`);
  assert.ok(single <= limits.channelCap * slack, `${what}: a channel's window of ${single} over ${limits.channelCap}`);
}

test('a mono clip through orbit: the page plays a two-channel track equal to the Python\'s, crossfades to another, and saves it with two channels', { timeout: 240000 }, async () => {
  const { page, problems } = await openAndWait(browser, site, openPage);
  try {
    await loadClip(page, clip, 'mono.webm');
    let mark = await soundMark(page);
    await chooseProfile(page, ORBIT, 'orbit.json');
    let state = await soundSettled(page, mark);
    assert.equal(state.state, 'ready');
    assert.equal(state.mode, 'web', 'the page plays the track');
    const input = await pageTrack(page, 'input');
    assert.equal(input.channels.length, 1, 'the clip\'s own sound is mono');
    const check = async (intensity) => {
      const made = await pageTrack(page, 'made');
      assert.equal(made.channels.length, 2, `at ${intensity}: the track has two channels`);
      const python = pythonTrack(folder, f64(input.channels), input.rate, profileFile, intensity);
      assert.equal(python.channels.length, 2);
      const worst = largestDifference(made.channels, python.channels);
      assert.ok(worst <= 1e-5, `at ${intensity}: the page's track is ${worst} from the Python's`);
      assertUnderCaps(made.channels, input.channels, input.rate, `at ${intensity}`);
    };
    await check(0.5);
    // A new intensity: the two-channel track comes in over the one playing, through the crossfade.
    mark = await soundMark(page);
    await setSlider(page, '#intensity', 1);
    state = await soundSettled(page, mark);
    assert.equal(state.state, 'ready');
    await check(1);
    // The saved video has two channels of sound, within the caps of the mono input.
    const saved = await saveAndWait(page);
    assert.equal(saved.state, 'done', saved.words);
    assert.match(saved.words, /With the sound the profile gives/);
    const bytes = await download(page, path.join(folder, 'saved.webm'));
    const mine = await browserDecode(page, bytes);
    const theirs = await browserDecode(page, clip);
    assert.ok(mine && mine.length === 2, 'the saved file has two channels');
    assert.ok(theirs && theirs.length === 1, 'the input has one');
    // The caps of the mono input are those of its one channel copied to both ears, so it is measured as two.
    const both = [theirs[0], theirs[0]];
    const measured = JSON.parse(uv(['web/tests/sound_values.py', 'loudness', soundFile(folder, f64(mine), 'saved'), soundFile(folder, f64(both), 'input'), 48000, 2]));
    assert.equal(measured.within, true, `decoded by the browser: ${JSON.stringify(measured)}`);
    assert.deepEqual(problems, [], 'no console errors or failed requests');
  } finally {
    await page.close();
  }
});
