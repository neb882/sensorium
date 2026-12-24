// The deliriant draft in the page (DR-07): web/profiles/deliriants-draft.json, rebuilt on Stas Constantine's rooms with the
// page's two prototypes in it, apparitions (FX-40) and projections (FX-41). The Python cannot render it (`page only`), so
// nothing here holds its picture to the Python's.
//   - drafttools.mjs's tests: it can be chosen and is drawn at intensity 1 with no console error.
//   - Intensity 0 is the test video's frame as it is, through a clip of the page.
//   - The slider is the come-up: at 0.2 neither prototype draws anything, and at 1 every kind of thing and every
//     projection is on, read from the profile's own curves.
//   - The sound: through the page it is the Python's render_sound within 1e-6 and under the caps, the input itself at 0,
//     and at 1 the static (tinnitus's crackle) comes in a burst round 16 seconds and adds nothing from 7 to 11 seconds.
//   - The first room keeps the level of the muffled scene (AU-24): with its `keep` taken out the scene falls 7.2 dB at 1.
// Nothing here is shown to a person, and nobody listens to anything.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, ROOT, WEB, uv, tempFolder } from './support.mjs';
import { ready } from './pagetools.mjs';
import { draftTests } from './drafttools.mjs';
import { parseProfile } from '../lib/profile.js';
import { windowLevels, channelLevels } from '../lib/sound/guard.js';
import { renderSound } from '../lib/sound/render.js';
import { room } from '../lib/sound/room.js';
import { FILE_RATE } from '../lib/sound/auditory-hallucination.js';
import { pythonTrack, largestDifference } from './soundtools.mjs';

draftTests('deliriants-draft');

const FILE = path.join(ROOT, 'web/profiles/deliriants-draft.json');
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'effects.json'), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(path.join(WEB, 'sound-effects.json'), 'utf8'));

/**
 * A curve of the profile read at an intensity, in straight lines between its points. A parameter written as an object (with a
 * `spread`, PF-02) is read by its curve: the draft as written, version 0.
 */
function curveAt(written, x) {
  const points = Array.isArray(written) ? written : written.curve;
  if (x <= points[0][0]) return points[0][1];
  for (let j = 0; j + 1 < points.length; j++) {
    const [x0, y0] = points[j];
    const [x1, y1] = points[j + 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points.at(-1)[1];
}
const entry = (name) => data.effects.find((e) => e.effect === name);
// 2026-12-08: the row of wire frames (projections' `frames`) was taken out of the draft; it read as shopping carts.
// 2026-12-08: things misread at the edge of sight (FX-61) and things moved while the eyes are shut (FX-62) joined it.
const STRENGTHS = {
  'long-shadows': ['amount'], twitches: ['amount'], apparitions: ['figures', 'walkers', 'spiders', 'insects', 'people'], projections: ['panels', 'drawing'],
  'object-alteration': ['amount'], 'peripheral-information-misinterpretation': ['amount'],
};

test('the draft holds its prototypes; at 0.2 they draw nothing, and at 1 every kind, the pages and the drawing, the twitches and the long shadows are on, and no row of frames', () => {
  assert.equal(curveAt(entry('projections').params.frames, 1), 0, 'no row of wire frames at 1');
  for (const [name, keys] of Object.entries(STRENGTHS)) {
    const use = entry(name);
    assert.ok(use, `the draft has ${name}`);
    for (const key of keys) {
      assert.equal(curveAt(use.params[key], 0.2), 0, `${name} ${key} at 0.2`);
      assert.ok(curveAt(use.params[key], 1) > 0, `${name} ${key} at 1`);
    }
  }
  assert.equal(data.effects.some((e) => e.effect === 'visual-noise'), false, 'no grain: his rooms have none');
});

let site, browser, session;
before(async () => {
  site = await serve();
  browser = await launch();
  session = await openPage(browser, site);
  await ready(session.page);
});
after(async () => {
  await browser?.close();
  await site?.close();
});

test('intensity 0 is the test video as it is, frame by frame, through a clip of the draft', async () => {
  const changed = await session.page.evaluate(async (profile) => {
    const clip = window.sensorium.clip(profile, { allowFlicker: true });
    await clip.ready();
    let most = 0;
    for (const i of [0, 30, 120, 200]) {
      const image = await window.sensorium.testFrame(i);
      const out = clip.frame(image, 0, {}, { seconds: i / 24 });
      for (let k = 0; k < out.data.length; k++) most = Math.max(most, Math.abs(out.data[k] - image.data[k]));
    }
    clip.dispose();
    return most;
  }, data);
  assert.equal(changed, 0);
  assert.deepEqual(session.problems, []);
});

// The sound, with no browser.
const folder = tempFolder('draft-deliriants');
after(() => fs.rmSync(folder, { recursive: true, force: true }));

function channelsOf(bytes, channels) {
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const size = all.length / channels;
  return Array.from({ length: channels }, (_, c) => Float64Array.from({ length: size }, (_, n) => all[n * channels + c]));
}
const wind = (rate, seconds, channels) => channelsOf(uv(['web/tests/sound_values.py', 'synth', 'noise', rate, seconds, channels, 0.05], { encoding: 'buffer' }), channels);
function pythonReadings() {
  const bytes = uv(['web/tests/sound_values.py', 'recordings'], { encoding: 'buffer' });
  const end = bytes.indexOf(10);
  const head = JSON.parse(bytes.subarray(0, end).toString('utf8'));
  assert.equal(head.rate, FILE_RATE);
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset + end + 1, bytes.byteOffset + bytes.byteLength));
  let at = 0;
  return head.lengths.map((n) => { const part = all.slice(at, at + n); at += n; return part; });
}
// The picture's prototypes have no entry in effects.json, in the list and in what is behind closed eyes (`closed`), and the
// sound does not read the picture's effects but its blinks. The draft has blinks since 2026-12-06, and none of its sound
// effects follows them (`blinks` and `dip` of `auditory-suppression` are left at 0): the sound is parsed alone, and the
// comparison with the Python's track, which reads the whole file, fails if that stops being so.
const profileOf = ({ closed, ...d }) => parseProfile({ ...d, effects: [] }, EFFECTS, () => true, null, SOUND_EFFECTS);

function assertUnderCaps(result, rate, what) {
  const slack = 1 + 1e-12;
  const both = Math.max(...windowLevels(result.samples, rate));
  assert.ok(both <= result.cap * slack, `${what}: a window of ${both} is over the cap ${result.cap}`);
  const single = Math.max(...channelLevels(result.samples, rate).map((levels) => Math.max(...levels)));
  assert.ok(single <= result.channelCap * slack, `${what}: a channel's window of ${single} is over the channel cap ${result.channelCap}`);
  const peak = Math.max(...result.samples.map((x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  assert.ok(peak <= result.ceiling * slack, `${what}: a sample of ${peak} is over the ceiling ${result.ceiling}`);
}
function differenceIn(a, b, rate, from, to) {
  let most = 0;
  for (let c = 0; c < a.length; c++) for (let n = Math.floor(from * rate); n < Math.min(a[c].length, Math.floor(to * rate)); n++) most = Math.max(most, Math.abs(a[c][n] - b[c][n]));
  return most;
}

test('the draft\'s sound through the page is the Python\'s render_sound within 1e-6, under the caps, the input at 0, and its static comes in a burst', () => {
  const rate = 44100;
  const sound = wind(rate, 20, 2);
  const readings = pythonReadings();
  const profile = profileOf(data);
  for (const intensity of [0, 1]) {
    const theirs = pythonTrack(folder, sound, rate, FILE, intensity);
    const mine = renderSound(sound, rate, profile, intensity, { seeds: theirs.head.seeds, recordings: readings });
    if (intensity === 0) {
      assert.equal(mine.changed, false);
      assert.equal(mine.samples, sound, 'intensity 0 is the very input');
      continue;
    }
    const worst = largestDifference(mine.samples, theirs.channels);
    assert.ok(worst <= 1e-6, `at ${intensity}: the page is ${worst} from the Python`);
    assertUnderCaps(mine, rate, `deliriants-draft at ${intensity}`);
    const place = data.sound.findIndex((e) => e.effect === 'tinnitus');
    assert.ok(place >= 0, 'the draft has static');
    const kept = data.sound.map((_, i) => i).filter((i) => i !== place);
    const without = renderSound(sound, rate, profileOf({ ...data, sound: kept.map((i) => data.sound[i]) }), intensity, { seeds: kept.map((i) => theirs.head.seeds[i]), recordings: readings });
    assert.ok(differenceIn(mine.samples, without.samples, rate, 14, 18) > 1e-4, 'the static is heard round 16 seconds');
    // Since 2026-12-04 a room is the draft's last entry (the voices' tail, AU-19), so the tail of the static's small burst at 4 to
    // 6 seconds reaches these seconds: 1.1e-6 at most, about -119 dB of full scale, falling 60 dB in under 3 seconds (measured).
    // Static that went on through these seconds would be a thousand times over this.
    const quiet = differenceIn(mine.samples, without.samples, rate, 7, 11);
    assert.ok(quiet < 1e-5, `and adds nothing over -100 dB from 7 to 11 seconds (${quiet})`);
  }
});

test('the first room keeps the level of the muffled scene: at 1, on the test video\'s room, it is no more than 2 dB under the muffling alone (AU-24)', () => {
  const rate = 48000;
  const sound = room(rate, 10, 2).map((x) => Float64Array.from(x));
  const muffling = data.sound.findIndex((e) => e.effect === 'auditory-suppression');
  const first = data.sound.findIndex((e) => e.effect === 'auditory-distortion');
  assert.ok(muffling >= 0 && first > muffling, 'the muffling, then the room');
  const levelOf = (list) => {
    const result = renderSound(sound, rate, profileOf({ ...data, sound: list.map((i) => data.sound[i]) }), 1);
    assert.equal(result.changed, true);
    assertUnderCaps(result, rate, 'the cut list');
    let sum = 0;
    for (const x of result.samples) for (const v of x) sum += v * v;
    return 10 * Math.log10(sum / (result.samples.length * result.samples[0].length));
  };
  const under = levelOf([muffling]) - levelOf([muffling, first]);
  console.log(`# the first room is ${under.toFixed(2)} dB under the muffling alone at 1`);
  assert.ok(under <= 2, `the room takes the muffled scene ${under} dB down`);
});
