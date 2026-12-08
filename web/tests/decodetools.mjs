// Helpers for the tests of a save whose frames are decoded from the file (WB-55): clips made by ffmpeg in the test, and a save
// called in the page with a reader named, whose drawn frames are handed back as they were drawn, before the page's encoder.
// No clip is committed; every clip is synthetic (ffmpeg's test patterns or blocks drawn here) and shows no people.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

/** Runs ffmpeg (or ffprobe, as `tool`) with `args`, and throws with its words where it fails. */
export function run(tool, args) {
  const done = spawnSync(tool, ['-hide_banner', ...(tool === 'ffmpeg' ? ['-nostdin'] : []), ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.status !== 0) throw new Error(`${tool} ${args.join(' ')} failed: ${done.stderr}`);
  return done.stdout;
}

/** Whether this ffmpeg has the encoder `name`. */
export function hasEncoder(name) {
  const done = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  return new RegExp(`\\s${name}\\s`).test(done.stdout ?? '');
}

/**
 * The packets of a file's first video stream as ffprobe reads them, in file order: { time, decode, duration, key, discard,
 * pos, size }, the times in seconds (null where ffprobe gives none).
 */
export function probePackets(file) {
  const out = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time,dts_time,duration_time,flags,pos,size', '-of', 'json', file]);
  const num = (v) => (v === undefined || v === 'N/A' ? null : Number(v));
  return JSON.parse(out).packets.map((p) => ({
    time: num(p.pts_time), decode: num(p.dts_time), duration: num(p.duration_time), key: p.flags.includes('K'), discard: p.flags.includes('D'), pos: num(p.pos), size: num(p.size),
  }));
}

/**
 * Saves `bytes` (a video file named `name`) by calling `saveVideo` in the page with `reader`, through `profile` at `intensity`,
 * at the clip's size ({ width, height, duration }). Resolves with { error, reader, frames: [{ seconds, rgb (base64 of RGB) }],
 * waits, took, count } or, where `keep` is true, also `bytes`, the saved file. Where `hideAt` is a number, the page is made
 * hidden (`window.tab.hide()`, save-hidden.test.mjs's fake) once that many frames are drawn. Where `stopAt` is a number, the
 * save is stopped (its signal aborted, as Stop does) once that many frames are drawn; where `stopAfter` is, that many
 * milliseconds after it starts. The result also has `look`, what the save's look at an untagged track found, and `stopped`,
 * the milliseconds from the stop to the save's end.
 */
export async function saveIn(page, bytes, { name = 'input.mp4', type = 'video/mp4', width, height, duration, reader = 'auto', profile, intensity = 0, keep = false, hideAt = null, stopAt = null, stopAfter = null }) {
  const result = await page.evaluate(async ({ profileData, text, name, type, width, height, duration, reader, intensity, keep, hideAt, stopAt, stopAfter }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const { createRenderer } = await import('./lib/render.js');
    const { parseProfile } = await import('./lib/profile.js');
    const { prototypeEntries } = await import('./lib/prototypes.js');
    const { saveVideo } = await import('./lib/save-video.js');
    const modules = (await import('./effects/index.js')).default;
    const effects = await (await fetch('effects.json')).json();
    const soundEffects = await (await fetch('sound-effects.json')).json();
    const catalogue = [...effects, ...prototypeEntries(modules, effects)];
    const moduleMap = new Map(modules.map((m) => [m.name, m]));
    const profile = parseProfile(profileData, catalogue, (n) => moduleMap.has(n), 'example', soundEffects);
    const renderer = createRenderer(createGpu(document.createElement('canvas')), (n) => moduleMap.get(n));
    const file = new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], name, { type });
    const frames = [];
    const waits = [];
    const started = performance.now();
    const controller = new AbortController();
    let stoppedAt = null;
    const stop = () => { stoppedAt = performance.now(); controller.abort(); };
    if (stopAfter !== null) setTimeout(stop, stopAfter);
    const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
    try {
      const saved = await saveVideo({
        source: { file, width, height, duration }, renderer, profile, intensity, overrides: {}, reader,
        onFrame: (out, seconds, index) => {
          if (index === 0) frames.length = 0; // a save started again keeps the frames of its last pass only
          const rgb = new Uint8Array((out.data.length / 4) * 3);
          for (let i = 0, j = 0; i < out.data.length; i += 4, j += 3) { rgb[j] = out.data[i]; rgb[j + 1] = out.data[i + 1]; rgb[j + 2] = out.data[i + 2]; }
          frames.push({ seconds, rgb: b64(rgb), width: out.width, height: out.height });
        },
        signal: controller.signal,
        onProgress: ({ frames: drawn }) => { if (drawn === hideAt) window.tab.hide(); if (drawn === stopAt) stop(); },
        onWait: (now) => waits.push(now),
      });
      const out = keep ? b64(new Uint8Array(await saved.blob.arrayBuffer())) : null;
      return { error: null, reader: saved.reader, look: saved.look, frames, waits, took: performance.now() - started, bytes: out, count: saved.frames };
    } catch (error) {
      return { error: String(error?.message ?? error), name: error?.name ?? null, reader: null, frames, waits, took: performance.now() - started, bytes: null, stopped: stoppedAt === null ? null : performance.now() - stoppedAt };
    }
  }, { profileData: profile, text: bytes.toString('base64'), name, type, width, height, duration, reader, intensity, keep, hideAt, stopAt, stopAfter });
  return {
    ...result,
    frames: result.frames.map((f) => ({ ...f, rgb: Buffer.from(f.rgb, 'base64') })),
    bytes: result.bytes ? Buffer.from(result.bytes, 'base64') : null,
  };
}

/** The mean and the largest absolute difference of two RGB frames, in levels. */
export function levelsOff(a, b) {
  let sum = 0;
  let most = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    sum += d;
    if (d > most) most = d;
  }
  return { mean: sum / a.length, most };
}

/** Writes `bytes` to `file` and gives it back. */
export function written(file, bytes) {
  fs.writeFileSync(file, bytes);
  return bytes;
}

/**
 * An init script for a page whose saves of a chosen video hold the played reader's ways (WB-55): it removes `VideoDecoder`,
 * as a browser with no decoder has none, so that "Save video" plays the file, and then runs `init` where one is given.
 */
export function playedOnly(init = null) {
  return `delete window.VideoDecoder;${init ? ` (${init})();` : ''}`;
}
