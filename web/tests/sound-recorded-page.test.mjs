// AU-12: the recorded voices in the page. The page reads the four LibriVox readings (web/sounds/voices/) only when a profile
// can play a voice (since AU-18 every phrase is cut from them, and none is made in code), decodes them with the browser at 24000 a second, and hands them to the sound worker. These
// tests hold what the browser decodes to what the Python reads, sample for sample, the track the page makes with them to
// the page's own sound code run in node on the Python's readings with the seed the page uses (sound-recorded.test.mjs holds
// that code to the Python's `render_sound`), and the page's words and track when the readings cannot be read. Since PF-05 no sound
// waits for the readings: the track comes without voices, and is made again once they are there. Nobody listens to anything here.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, openPage, uv } from './support.mjs';
import { openAndWait, chooseProfile, setSlider } from './uitools.mjs';
import { loadClip } from './videotools.mjs';
import { soundClip, soundMark, soundSettled, pageTrack, largestDifference, browserDecode } from './soundtools.mjs';
import { saveAndWait, download } from './savetools.mjs';
import { tempFolder } from './support.mjs';
import { RECORDINGS, FILE_RATE } from '../lib/sound/auditory-hallucination.js';
import { parseProfile } from '../lib/profile.js';
import { renderSound } from '../lib/sound/render.js';
import { defaultSeed } from '../lib/seed.js';

function voices(name, params) {
  return {
    format: 1,
    name,
    class: 'test',
    about: 'A profile for the tests: the recorded voices alone. It stands for no substance and its figures mean nothing.',
    effects: [],
    sound: [
      {
        effect: 'auditory-hallucination',
        standing: 'guessed',
        source: 'Chosen to exercise the page.',
        params: {
          amount: [[0, 0], [1, 0.9]],
          voices: [[0, 5], [1, 5]],
          whisper: [[0, 0.5], [1, 0.5]],
          talk: [[0, 1], [1, 1]],
          near: [[0, 0.3], [1, 0.3]],
          vary: [[0, 0.4], [1, 0.4]],
          deep: [[0, 7], [1, 7]],
          ...params,
        },
      },
    ],
  };
}

const RECORDED = voices('recorded-voices', {});
// The voices held at an amount of 0 at every intensity, after a muffling that changes the sound: a track is made, and no
// voice can be heard in it.
const QUIET = voices('quiet-voices', { amount: [[0, 0], [1, 0]] });
QUIET.sound.push({ effect: 'auditory-suppression', standing: 'guessed', source: 'Chosen to exercise the page.', params: { muffling: [[0, 0], [1, 0.5]], cutoff: [[0, 800]] } });

let site, browser, clip;
before(async () => {
  site = await serve();
  browser = await launch();
  const maker = await openPage(browser, site);
  try {
    clip = await soundClip(maker.page, { seconds: 6 });
  } finally {
    await maker.page.close();
  }
});
after(async () => {
  await browser?.close();
  await site?.close();
});

const f64 = (channels) => channels.map((x) => Float64Array.from(x));
const EFFECTS = JSON.parse(fs.readFileSync(new URL('../effects.json', import.meta.url), 'utf8'));
const SOUND_EFFECTS = JSON.parse(fs.readFileSync(new URL('../sound-effects.json', import.meta.url), 'utf8'));

/** The four readings as the Python reads them, as `{ head, all }` (`recordings` of sound_values.py). */
function pythonReadings() {
  const bytes = uv(['web/tests/sound_values.py', 'recordings'], { encoding: 'buffer' });
  const end = bytes.indexOf(10);
  const head = JSON.parse(bytes.subarray(0, end).toString('utf8'));
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset + end + 1, bytes.byteOffset + bytes.byteLength));
  let at = 0;
  return { head, all, each: head.lengths.map((n) => { const part = all.slice(at, at + n); at += n; return part; }) };
}
const asked = (requests) => requests.filter((url) => url.includes('/sounds/voices/') && url.endsWith('.flac'));

function pageTest(name, body, { problems = true } = {}) {
  test(name, { timeout: 240000 }, async () => {
    const opened = await openAndWait(browser, site, openPage);
    try {
      await body(opened.page, opened);
      if (problems) assert.deepEqual(opened.problems, [], 'no console errors or failed requests');
    } finally {
      await opened.page.close();
    }
  });
}

/**
 * The page's made track against the sound code run in node on the page's own decoded input through `data` at intensity 1, with
 * the seed the page gives the effect and the Python's readings (`recordings`, null for none).
 */
async function assertReference(page, data, recordings, what) {
  const input = await pageTrack(page, 'input');
  const made = await pageTrack(page, 'made');
  const profile = parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS);
  const reference = renderSound(f64(input.channels), input.rate, profile, 1, { seeds: [defaultSeed(0, 'auditory-hallucination')], recordings });
  assert.equal(reference.changed, true, `${what}: the sound is changed`);
  const worst = largestDifference(made.channels, reference.samples);
  assert.ok(worst <= 1e-5, `${what}: the page's track is ${worst} from the sound code's`);
  return { input, made, reference };
}

/** Loads the clip and puts the intensity at 1. */
async function ready(page) {
  await loadClip(page, clip, 'sound.webm');
  const mark = await soundMark(page);
  await setSlider(page, '#intensity', 1);
  await soundSettled(page, mark);
}

pageTest('what the browser decodes of each reading, at 24000 a second, is what the Python reads, sample for sample (AU-12)', async (page) => {
  const { head, all } = pythonReadings();
  const decoded = await page.evaluate(async ({ files, rate }) => {
    const out = [];
    for (const file of files) {
      const response = await fetch(`sounds/voices/${file}`);
      const buffer = await new OfflineAudioContext(1, 1, rate).decodeAudioData(await response.arrayBuffer());
      const x = buffer.getChannelData(0);
      const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
      let s = '';
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      out.push({ rate: buffer.sampleRate, channels: buffer.numberOfChannels, base64: btoa(s) });
    }
    return out;
  }, { files: RECORDINGS.map(([file]) => file), rate: FILE_RATE });
  let at = 0;
  const found = [];
  decoded.forEach((got, i) => {
    assert.equal(got.rate, FILE_RATE, 'the browser kept the rate');
    assert.equal(got.channels, 1);
    const b = Buffer.from(got.base64, 'base64');
    const mine = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    assert.equal(mine.length, head.lengths[i], `${RECORDINGS[i][0]}: the same number of samples`);
    // The browser's own conversion from 16-bit whole numbers to floats is not the Python's: Chrome divides a positive sample by
    // 32767 and a negative one by 32768, where the Python (ffmpeg) divides both by 32768. So a negative or zero sample is the
    // same number, and a positive one is larger by 32768 / 32767 (3.05e-5 of itself).
    let negative = 0, positive = 0, worst = 0, ratio = 0;
    for (let n = 0; n < mine.length; n++) {
      const python = all[at + n];
      worst = Math.max(worst, Math.abs(mine[n] - python));
      if (python <= 0) { if (mine[n] !== python) negative += 1; } else {
        // Whole 16-bit steps both ways: the browser's sample times 32767 is the whole number the file holds.
        if (Math.abs(mine[n] * 32767 - python * 32768) > 2e-3) positive += 1;
        ratio = Math.max(ratio, Math.abs(mine[n] / python - 32768 / 32767));
      }
    }
    at += mine.length;
    found.push({ file: RECORDINGS[i][0], samples: mine.length, negative, positive, worst, ratio });
  });
  // FLAC is lossless, so the two decode to the file's own whole numbers; only the browser's conversion to floats differs, by under one 16-bit step.
  assert.deepEqual(found.filter((f) => f.negative > 0 || f.positive > 0 || f.worst > 1 / 32768), [], `what the browser decodes against the Python's: ${JSON.stringify(found)}`);
  // What the page hands the worker (`readVoices`, which puts each sample back on its whole number) is the Python's, bit for bit.
  const read = await page.evaluate(async () => {
    const { readVoices } = await import('./lib/sound/voices.js');
    const out = [];
    for (const x of await readVoices()) {
      const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
      let s = '';
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      out.push(btoa(s));
    }
    return out;
  });
  let start = 0;
  read.forEach((text, i) => {
    const b = Buffer.from(text, 'base64');
    const mine = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    assert.equal(mine.length, head.lengths[i]);
    let different = 0;
    for (let n = 0; n < mine.length; n++) if (mine[n] !== all[start + n]) different += 1;
    start += mine.length;
    assert.equal(different, 0, `${RECORDINGS[i][0]}: ${different} samples differ from what read_sound reads`);
  });
});


pageTest('a profile whose voices can be heard makes the page read the four readings once, and its track is the Python\'s within 1e-5 (AU-12, AU-18)', async (page, { requests }) => {
  await ready(page);
  const readings = pythonReadings().each;
  assert.equal(asked(requests).length, 0, 'the readings are not read until a profile can play them');
  let mark = await soundMark(page);
  await chooseProfile(page, QUIET, 'quiet-voices.json');
  await soundSettled(page, mark);
  assert.equal(asked(requests).length, 0, 'a profile that holds the voices\' amount at 0 does not read them');
  await assertReference(page, QUIET, readings, 'amount 0');
  mark = await soundMark(page);
  await chooseProfile(page, RECORDED, 'recorded-voices.json');
  await soundSettled(page, mark);
  assert.deepEqual(asked(requests).map((url) => path.basename(url)).sort(), RECORDINGS.map(([file]) => file).sort(), 'each reading once');
  const { reference } = await assertReference(page, RECORDED, readings, 'the voices');
  const input = await pageTrack(page, 'input');
  const none = renderSound(f64(input.channels), input.rate, parseProfile(RECORDED, EFFECTS, () => true, null, SOUND_EFFECTS), 1, { seeds: [defaultSeed(0, 'auditory-hallucination')], recordings: null });
  assert.ok(largestDifference(reference.samples, none.samples) > 1e-3, 'the readings are heard in the track');
  // A move of the sliders asks again and reads nothing more.
  mark = await soundMark(page);
  await setSlider(page, '#intensity', 0.7);
  await soundSettled(page, mark);
  assert.equal(asked(requests).length, 4, 'still once a page');
  // The sliders of vary and deep are there, and none for `recorded`, which is gone (AU-18).
  for (const name of ['vary', 'deep']) assert.equal(await page.locator(`#sound-0-${name}`).count(), 1, `a slider for ${name}`);
  assert.equal(await page.locator('#sound-0-recorded').count(), 0, 'no slider for recorded');
  assert.equal(await page.locator('#sound-note').textContent().then((t) => t.includes('could not be read')), false, 'no complaint');
});

pageTest('PF-05: while the readings are on their way the track comes without voices, and so does the sound of a profile pressed next; once they are there the voices come, if the profile on show still has them', async (page, { requests }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route('**/sounds/voices/*.flac', async (route) => { await held; await route.continue(); });
  await ready(page);
  const input = f64((await pageTrack(page, 'input')).channels);
  const rate = (await pageTrack(page, 'input')).rate;
  const wanted = (data, recordings) => renderSound(input, rate, parseProfile(data, EFFECTS, () => true, null, SOUND_EFFECTS), 1, { recordings }).samples;
  /** Waits until the newest track asked for has come in, with the readings still on their way or not. */
  const heard = async (mark) => {
    await page.waitForFunction((before) => { const s = window.sensorium.soundState(); return s.asked > before && s.done >= s.asked && s.heard?.serial === s.made?.serial; }, mark, { timeout: 30000, polling: 50 });
    return page.evaluate(() => window.sensorium.soundState());
  };
  const both = structuredClone(RECORDED);
  both.sound.push(QUIET.sound[1]); // muffled, so that a track is made without voices too
  let mark = await soundMark(page);
  await chooseProfile(page, both, 'recorded-voices.json');
  const first = await heard(mark);
  assert.equal(first.busy, true, 'the readings are on their way, and the sound is not done');
  assert.ok(asked(requests).length >= 1, 'they were asked for once that track was in place');
  assert.ok(largestDifference((await pageTrack(page, 'made')).channels, wanted(both, null)) <= 1e-5, 'the track is the one without voices');
  mark = await soundMark(page);
  await chooseProfile(page, QUIET, 'quiet-voices.json');
  const next = await heard(mark);
  assert.equal(next.busy, true);
  assert.ok(largestDifference((await pageTrack(page, 'made')).channels, wanted(QUIET, null)) <= 1e-5, 'another profile\'s sound does not wait for them');
  mark = await soundMark(page);
  await chooseProfile(page, both, 'recorded-voices.json');
  const { made: before } = await heard(mark);
  release();
  await page.waitForFunction(() => !window.sensorium.soundState().busy, null, { timeout: 30000, polling: 50 });
  const after = await page.evaluate(() => window.sensorium.soundState());
  assert.ok(after.made.serial > before.serial && after.heard.serial === after.made.serial, 'the track was made again, and is the one heard');
  const readings = pythonReadings().each;
  assert.ok(largestDifference((await pageTrack(page, 'made')).channels, wanted(both, readings)) <= 1e-5, 'with the voices');
  assert.ok(largestDifference(wanted(both, readings), wanted(both, null)) > 1e-3, 'which can be heard in it');
  assert.equal(asked(requests).length, 4, 'each reading was read once');
});

pageTest('a visitor who moves the voices\' `amount` slider above 0 on a profile that holds it at 0 gets the readings read and a track that differs', async (page, { requests }) => {
  await ready(page);
  let mark = await soundMark(page);
  await chooseProfile(page, QUIET, 'quiet-voices.json');
  await soundSettled(page, mark);
  const before = await pageTrack(page, 'made');
  assert.equal(asked(requests).length, 0);
  mark = await soundMark(page);
  await setSlider(page, '#sound-0-amount', 0.9);
  await soundSettled(page, mark);
  assert.equal(asked(requests).length, 4, 'the readings were read for the slider');
  const after = await pageTrack(page, 'made');
  assert.ok(largestDifference(before.channels, after.channels) > 1e-3, 'the voices change the track');
});

pageTest('a saved video has the recorded voices too: the save reads the four readings for itself, and hands them to the saved sound (until 2026-12-04 a saved video was given no readings, and its voices were made in code: the owner heard them)', async (page, { requests }) => {
  const folder = tempFolder('recorded-saved');
  try {
    await ready(page);
    const mark = await soundMark(page);
    await chooseProfile(page, RECORDED, 'recorded-voices.json');
    await soundSettled(page, mark);
    assert.equal(asked(requests).length, 4, 'the player read the readings');
    const ended = await saveAndWait(page);
    assert.equal(ended.state, 'done', ended.words);
    assert.match(ended.words, /the sound the profile gives/, ended.words);
    assert.deepEqual(asked(requests).slice(4).map((url) => path.basename(url)).sort(), RECORDINGS.map(([file]) => file).sort(), 'the save read each reading for itself');
    // What the save writes with the readings is held in node (sound-recorded.test.mjs, `soundToWrite`); the file's own
    // sound is only checked to be there.
    const saved = await browserDecode(page, await download(page, path.join(folder, 'saved.webm')));
    assert.ok(saved && saved[0].length > 0, 'the saved file has sound the browser decodes');
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('when the readings cannot be read the page says so in the sound\'s line and leaves the voices out, never made in code in their place (the owner\'s word of 2026-12-04, AU-18); nothing is refused (AU-12)', { timeout: 240000 }, async () => {
  const opened = await openAndWait(browser, site, openPage);
  const { page } = opened;
  try {
    await page.route('**/sounds/voices/*.flac', (route) => route.abort());
    await ready(page);
    const mark = await soundMark(page);
    await chooseProfile(page, RECORDED, 'recorded-voices.json');
    await soundSettled(page, mark);
    const line = await page.locator('#sound-note').textContent();
    assert.match(line, /could not be read/, line);
    assert.match(line, /so the voices are left out/, line);
    assert.doesNotMatch(line, /made in code/, line);
    assert.equal(await page.locator('#sound-gate').isVisible(), true, 'the sound is still changed');
    // The same profile with its readings missing: the track is the page's sound code with no readings, which leaves every
    // phrase out, so no voice is heard and the track is the clip's own sound under the guard.
    const { made, input } = await assertReference(page, RECORDED, null, 'the readings missing');
    assert.ok(largestDifference(made.channels, input.channels) < 1e-4, 'no voice is heard: the track is the clip\'s own sound');
    // Only the readings' own requests failed.
    assert.ok(opened.problems.length > 0 && opened.problems.every((p) => p.includes('/sounds/voices/') || p.includes('net::ERR_FAILED')), opened.problems.join('; '));
    // The words stay while a slider moves. The page writes the line afresh on every change, before the new track is made;
    // with the note added only after a track came in, it went missing until then (found on review, 2026-12-03).
    const moved = await page.locator('#sound-0-vary').evaluate((input) => {
      input.value = '0.5';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return document.getElementById('sound-note').textContent;
    });
    assert.match(moved, /could not be read/, moved);
  } finally {
    await page.close();
  }
});
