// The page: controls on top of window.sensorium. Every name, range and default comes from effects.json.
import { createGpu, CannotDraw } from './lib/gpu.js';
import { createApi, FLASH_WARNING } from './lib/api.js';
import { decodePicture, encodePng } from './lib/image.js';
import { openVideo, clock, CANNOT_PLAY } from './lib/video.js';
import { openTestClip } from './lib/test-clip.js';
import { profileValues } from './lib/profile.js';
import { createRenderer, Session } from './lib/render.js';
import { Guard } from './lib/guard.js';
import { saveVideo, Stopped } from './lib/save-video.js';
import modules from './effects/index.js';

const $ = (id) => document.getElementById(id);
const status = $('status');
const canvas = $('picture');

const state = {
  image: null, // the picture's raw pixels, {width, height, data}; null while a video is loaded
  clip: null, // the video, as a Clip (lib/video.js) or the test video, a TestClip (lib/test-clip.js), or null
  stopWatching: null, // ends the call for each new frame of the video
  listeners: null, // an AbortController for the listeners on the video element
  last: null, // {index, seconds} of the frame last drawn through the session, to tell a redraw of it from a new frame
  jump: null, // set from the moment the video is moved to another time until the frame there is drawn: {stale, landed, expired}
  scrubbing: false, // the position slider is being dragged
  session: null, // {key, session}: one Session for as long as the video, its size and the profile stay the same
  token: 0, // a number for the profile in use, which a new profile changes
  frames: 0, // the frames taken in by the session, which is the number the next new frame is handed; 0 for a new session
  profile: null, // a parsed profile, or null for "no profile"
  profileName: '',
  intensity: 0.5,
  overrides: {}, // {place: {parameter: value}}: sliders the visitor has moved
  single: null, // the effect picked when there is no profile
  shown: null, // the ImageData on the canvas, or null while what is on it is not what these settings give
  listValue: '', // the entry of the profile list that is in use
  pictureSeq: 0, // each load of a picture or a profile takes a number; one that is no longer the latest is dropped
  profileSeq: 0,
  guard: new Guard(), // the flash guard (lib/guard.js): what a video's frames are drawn with, and the words about it
  clipId: 0, // the number of the load that brought the video on show, so that a result of another load is never taken for it
  pass: null, // the render pass under way (WB-27, WB-29): { controller, play, save, signature }, or null
  results: [], // the last rendered videos, oldest first: what saveVideo gave, with `url` (its object address), `scale` and `signature` (the settings and size it was drawn with)
  showing: null, // the result on show while the view is 'rendered'
  early: null, // the timer that starts a pass for Play once the settings stand still
  view: 'live', // what is in the picture's place: 'live' (the canvas, drawn frame by frame) or 'rendered' (the kept video playing)
};
let api = null;
let renderer = null; // the renderer a video's sessions are made with (lib/render.js)

// Who wrote the message: a draw ('draw'), a picture that could not be read ('picture'), or a load or the like. A draw that works takes away only a
// message from a draw, so that the refusal of a profile is not wiped by a draw that was already on its way.
let messageFrom = 'load';
function showMessage(text, from = 'load') {
  messageFrom = from;
  const box = $('message');
  box.textContent = text;
  box.hidden = !text;
}

const shorten = (value) => String(Number(value.toPrecision(3)));

// ---- what is drawn ----

/** The parsed profile that is drawn: the chosen one, or one made of a single effect when there is none. */
function current() {
  if (state.profile) return state.profile;
  const effect = api.catalogue.find((e) => e.name === state.single);
  return effect ? { name: effect.name, class: 'test', about: effect.summary, effects: [{ effect, standing: '', source: '', curves: {}, waves: {} }] } : null;
}

function needsFlashBox(profile) {
  return Boolean(profile) && api.flashing(profile).length > 0;
}

/** The time of what is on show: the video's frame on show, which is when its waves are read, or 0 for a picture. */
const shownSeconds = () => (state.clip ? state.clip.frameTime : 0);

/** The sliders show the values of the frame on show: at its time, so that a parameter with a wave moves as a video plays. */
function updateSliders(seconds = shownSeconds()) {
  const profile = current();
  if (!profile) return;
  const values = profileValues(profile, state.profile ? state.intensity : 0, state.overrides, seconds);
  document.querySelectorAll('.param').forEach((row) => {
    const place = Number(row.dataset.place);
    const name = row.dataset.param;
    const slider = row.querySelector('input');
    const held = state.overrides[place]?.[name] !== undefined;
    row.classList.toggle('fixed', held);
    if (!held || document.activeElement !== slider) slider.value = String(values[place][name]);
    row.querySelector('output').textContent = shorten(values[place][name]);
  });
}

/** Nothing is drawn for these settings: say why, and take away what "Save picture" would save. */
function holdBack(text) {
  state.shown = null;
  $('save').disabled = true;
  $('save-note').textContent = 'Save picture is off: the picture on the screen is not the one these settings give.';
  $('save-note').hidden = false;
  showMessage(text, 'draw');
}

/**
 * The frame on show, drawn through one Session for as long as the video, its size and the profile stay the same.
 * `seconds` is the frame's own presented time. A frame whose time is the one drawn last is a redraw of it (the
 * settings moved, or the video was paused): it is handed the same index and time as before and `repeat: true`, so
 * that an effect with memory can draw from what it remembers and not take the frame in again.
 */
function renderClipFrame(image, profile, intensity, seconds, allowFlicker) {
  // A second line of defence behind the gate in `draw`: the video path calls the session directly, and so skips
  // the refusal that `api.renderParsed` makes.
  const flash = api.flashing(profile);
  if (flash.length && !allowFlicker) throw new Error(`${flash.join(', ')} can flash, so nothing is drawn until the visitor has seen this warning and agreed. ${FLASH_WARNING}`);
  const { gl } = api.gpu;
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if (image.width > limit || image.height > limit) throw new Error(`the video is larger than this browser's graphics limit of ${limit} pixels on a side`);
  // Time only goes back when the video was moved back or started again. The move's own event may come after the
  // first frame of the new place has been presented (playing on from the end does), so a frame whose time is
  // before the one drawn last is a jump too: the session is given up and this frame is the new one's first.
  if (state.last !== null && seconds < state.last.seconds) dropSession();
  const key = `${state.profile ? `p${state.token}` : `e${state.single}`}|${image.width}x${image.height}`;
  if (state.session?.key !== key) {
    dropSession();
    api.gpu.trim();
    state.session = { key, session: new Session(renderer, image.width, image.height, profile.effects.map((use) => use.effect)) };
  }
  const repeat = state.last !== null && state.last.seconds === seconds;
  const index = repeat ? state.last.index : state.frames++;
  const values = profileValues(profile, intensity, state.overrides, seconds); // the waves are read at this frame's own time
  // The flash guard (WB-10): the frame is drawn with the `d` that the frames before it set, and counted once it is drawn.
  const damp = state.guard.begin(seconds, repeat);
  const out = state.session.session.frame(image, values, { index, seconds, repeat }, { blocks: true, damp });
  state.guard.finish(out.blocks, seconds, repeat);
  state.last = { index, seconds };
  canvas.dataset.damp = String(damp);
  showGuard();
  return new ImageData(out.data, out.width, out.height);
}

// ---- the flash guard's words ----

const SOFTENED = 'The picture was flashing, so the effects are turned down for now. They come back by themselves once it has been steady for a moment.';
const STAYING = 'The picture kept flashing, so the effects stay turned down. They stay so until you press the button.';
const VIDEO_FLASHES = 'This video itself flashes. It is drawn as it is. Flashing pictures can trigger seizures in people with photosensitive epilepsy.';

/** Shows what the guard has done: beside the picture, while `d` is below 1, and whether the video itself flashes. */
function showGuard() {
  const guard = state.guard;
  const words = guard.stay ? STAYING : SOFTENED;
  // The text is set only when it changes, so that a reader of the screen is not told the same words each frame.
  if ($('guard-words').textContent !== words) $('guard-words').textContent = words;
  $('guard-note').hidden = !guard.softened;
  $('guard-retry').hidden = !guard.stay || guard.off; // the visitor's opt-in (WB-26) hides the guard's words and its button
  if ($('video-flash-note').textContent !== VIDEO_FLASHES) $('video-flash-note').textContent = VIDEO_FLASHES;
  $('video-flash-note').hidden = !guard.videoFlash;
}

/** A new video, picture, profile or effect starts the guard afresh: `d` 1, no stay, no acts. */
function resetGuard() {
  state.guard.reset();
  $('guard-note').hidden = true;
  $('guard-retry').hidden = true;
  $('video-flash-note').hidden = true;
}

/**
 * The video has been moved to another time, or has started again from its start. An effect with memory would
 * otherwise carry its pictures across the jump, so the session is given up, and nothing of the picture from before
 * the jump is drawn into the new one. From the move until it has finished (`seeked`) no draw is made; a frame the
 * browser presents in that time is noted (`held`) and drawn once the move has finished. After it, a draw that was
 * asked for earlier (a slider, a pause) waits for a frame the browser presents after the move, or for 300 ms to
 * pass with none (the move landed on the frame already on show).
 */
function startJump() {
  if (!state.clip) return;
  state.guard.jump(); // the next new frame has a step of 0; `d`, the stay and the counter's window stay (the counter runs on the guard's clock)
  dropSession();
  if (state.jump) {
    // A jump already waiting for its frame waits again.
    clearTimeout(state.jump.timer);
    Object.assign(state.jump, { landed: false, held: false, expired: false, timer: null });
    return;
  }
  state.jump = { landed: false, held: false, expired: false, timer: null };
}

/**
 * True while a jump has not yet brought its frame, so that this draw is not made. `fromFrame` is true for a draw
 * that the browser's presenting of a frame asked for. Ends the jump when the draw may go on.
 */
function jumpHolds(fromFrame) {
  const jump = state.jump;
  if (!jump || !state.clip) return false;
  if (!jump.landed && !jump.expired) {
    if (fromFrame) jump.held = true;
    return true;
  }
  if (jump.expired || jump.held || fromFrame) {
    clearTimeout(jump.timer);
    state.jump = null;
    return false;
  }
  return true;
}

/** The move has finished. A frame presented during it is drawn now, and a frame not yet presented is waited for. */
function landJump() {
  const jump = state.jump;
  if (!jump) return;
  jump.landed = true;
  if (jump.held) {
    scheduleDraw();
  } else {
    // Either the move landed on the frame already on show, so that none comes, or the new frame is on its way.
    jump.timer = setTimeout(() => { jump.expired = true; scheduleDraw(); }, 300);
  }
}

/** Gives up the session, and with it the numbering: a new session starts again at frame 0. */
function dropSession() {
  state.session?.session.dispose();
  state.session = null;
  state.frames = 0;
  state.last = null;
}

/** Draws what is on show: the picture, or the video's frame on show, which it reads and draws under its own time. */
function draw(fromFrame = false) {
  const profile = current();
  if (!profile) return;
  if (state.view === 'rendered') return; // the rendered video is on show (WB-29): a change of settings leaves it before it draws
  if (jumpHolds(fromFrame)) return; // the video has been moved and its new frame has not come: nothing of the old frame is drawn
  const gate = needsFlashBox(profile);
  $('flash-gate').hidden = !gate;
  try {
    // Reading the frame can fail too: that is a message on the page, as a refusal is, and the next frame is still asked for.
    const source = state.clip ? state.clip.grab() : state.image;
    if (!source) return;
    const seconds = state.clip ? state.clip.frameTime : 0; // a still picture is at 0 seconds
    updateSliders(seconds); // the sliders show the profile in use, drawn or not
    if (gate && !$('flash-ok').checked) {
      holdBack('This can flash, so nothing is drawn until you tick the box below.');
      return;
    }
    const intensity = state.profile ? state.intensity : 0;
    state.shown = state.clip
      ? renderClipFrame(source, profile, intensity, seconds, gate && $('flash-ok').checked)
      : api.renderParsed(source, profile, intensity, state.overrides, { allowFlicker: gate, seconds });
    if (!state.clip) canvas.dataset.damp = '1'; // a still picture has no time, so nothing can flash and nothing is damped
    canvas.dataset.draws = String(Number(canvas.dataset.draws || 0) + 1);
    $('save').disabled = false;
    $('save-note').hidden = true;
    if (messageFrom === 'draw') showMessage('');
  } catch (error) {
    // A refusal is a message on the page. Nothing new is drawn, and nothing goes to the console.
    holdBack(error.message);
  }
}

let pending = false;
function scheduleDraw() {
  if (pending) return;
  if (playing()) return; // the next frame of the video is drawn with the settings as they are then
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    draw();
  });
}

// ---- the controls for the current profile or effect ----

function buildControls() {
  const profile = current();
  const holder = $('effect-controls');
  holder.replaceChildren();
  $('intensity-group').hidden = !state.profile;
  $('single').hidden = Boolean(state.profile);
  $('reset-group').hidden = !state.profile; // with no profile there is nothing to go back to
  $('about').textContent = state.profile ? state.profile.about : '';
  if (!profile) return;
  profile.effects.forEach((use, place) => {
    const set = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = use.effect.name;
    set.append(legend);
    const summary = document.createElement('p');
    summary.className = 'summary';
    summary.textContent = use.effect.summary;
    set.append(summary);
    if (state.profile) {
      const figures = document.createElement('p');
      figures.className = 'figures';
      figures.textContent = `Standing of these figures: ${use.standing}. Source: ${use.source}`;
      set.append(figures);
    }
    for (const param of use.effect.params) {
      const row = document.createElement('div');
      row.className = 'param';
      row.dataset.place = String(place);
      row.dataset.param = param.name;
      const id = `param-${place}-${param.name}`;
      const label = document.createElement('label');
      label.htmlFor = id;
      label.textContent = param.name;
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = id;
      slider.min = String(param.low);
      slider.max = String(param.high);
      slider.step = 'any'; // continuous: a default or an end of the range may lie between two hundredths of the span
      slider.value = String(param.default);
      const output = document.createElement('output');
      output.htmlFor = id;
      const does = document.createElement('p');
      does.className = 'does';
      does.textContent = param.does;
      slider.addEventListener('input', () => {
        // The slider moves in hundredths of the span, and a default or an end of the range may lie between two
        // of them. A slider within half a step of one of those three has that exact value.
        const half = (param.high - param.low) / 200;
        let value = Number(slider.value);
        const nearest = [param.default, param.low, param.high].reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));
        if (Math.abs(value - nearest) <= half) value = nearest;
        (state.overrides[place] ??= {})[param.name] = value;
        changed();
        scheduleDraw();
      });
      row.append(label, slider, output, does);
      set.append(row);
    }
    holder.append(set);
  });
  updateSliders();
}

function adopt(profile, name) {
  forgetKept(); // a pass under way was of the settings before, and the video rendered was of them too
  state.token += 1;
  state.profile = profile;
  state.profileName = name;
  state.overrides = {};
  $('flash-ok').checked = false;
  $('flash-gate').hidden = !needsFlashBox(current());
  resetGuard();
  buildControls();
  scheduleDraw();
}

// ---- loading things ----

const NOT_EITHER = 'This file is not a picture or a video that this browser can read. For a video, try an MP4 with H.264, or a WebM.';

/** Takes a chosen or dropped file, a picture or a video, and shows it. A file that is neither is refused with a message. */
async function loadPicture(blob) {
  const mine = ++state.pictureSeq;
  const kind = blob.type.startsWith('video/') ? 'video' : blob.type.startsWith('image/') ? 'picture' : 'unknown';
  let image = null;
  let clip = null;
  if (kind !== 'video') {
    try {
      image = await decodePicture(blob);
    } catch {
      if (kind === 'picture') {
        if (mine === state.pictureSeq) showMessage('This file could not be read as a picture.', 'picture');
        return;
      }
    }
  }
  if (!image) {
    try {
      clip = await openVideo(blob);
    } catch {
      if (mine === state.pictureSeq) showMessage(kind === 'video' ? CANNOT_PLAY : NOT_EITHER, 'picture');
      return;
    }
  }
  if (mine !== state.pictureSeq) { clip?.dispose(); return; } // a later file was chosen while this one was being read
  show(image, clip, false);
}

/**
 * Loads the test video (lib/test-clip.js), as `loadPicture` loads a video: the newest choice wins, whether it is this or
 * a file chosen while the photograph is read, and what was loaded before is let go of.
 */
async function loadTestVideo() {
  const mine = ++state.pictureSeq;
  let clip;
  try {
    clip = await openTestClip();
  } catch {
    if (mine === state.pictureSeq) showMessage('The test video could not be made: its photograph could not be read.', 'picture');
    return;
  }
  if (mine !== state.pictureSeq) { clip.dispose(); return; } // a later choice was made while the photograph was read
  show(null, clip, true);
}

/** Shows a picture or a clip that has been read, in place of what was on show. `test` is true for the test video. */
function show(image, clip, test) {
  forgetKept({ keepPlace: false, free: true });
  releaseClip();
  resetGuard();
  state.image = image;
  state.clip = clip;
  state.clipId = state.pictureSeq;
  if (clip) watchClip(clip);
  $('transport').hidden = !clip;
  $('guard-off-gate').hidden = !clip; // the guard acts only on a video's frames, so its opt-in shows with one
  $('save-video-note').hidden = !clip;
  $('save-video').hidden = !clip;
  $('play-live-gate').hidden = !clip?.file; // the test video always plays live
  $('render-size').hidden = !clip?.file;
  $('test-video-note').hidden = !test;
  if (messageFrom === 'picture') showMessage('');
  scheduleDraw();
}

// ---- the render pass: saving a video (WB-27) and render-first play (WB-29) ----
//
// One pass goes through every frame of the video at a size (the whole of it, a half or a quarter of its width and height),
// draws and counts each, and encodes the file (lib/save-video.js). The last KEEP results are kept, each with the settings and
// the size it was drawn with: Play plays one made with the settings as they are, at the size chosen beside it or at full size,
// and "Save video" offers one at full size, each without a second pass. Pressing either while a pass runs adds its want to
// that pass. Where the page is not on a phone, a pass for Play starts by itself once the settings have stood still for EARLY
// milliseconds.

const KEEP = 3; // results kept; the oldest is let go of
const EARLY = 1500; // milliseconds the settings stand still before a pass for Play starts by itself

const SOUND_WORDS = {
  kept: 'With the video\'s own sound, unchanged.',
  none: 'Without sound: no sound could be read from this video.',
  cannot: 'Without sound: this browser cannot encode sound.',
  test: 'The test video has no sound.',
};

const FLASHES = 'This video flashes: a part of it flashes more than three times in a second, more than the video itself does';
const WARNING = 'This video flashes: a part of it flashes more than three times in a second. Flashing pictures can trigger seizures in people with photosensitive epilepsy.';

/** The settings a render is drawn with, as one string: the video, the profile or the single effect, the intensity, the sliders and the size. */
function signature(scale) {
  return JSON.stringify([state.clipId, state.profile ? `p${state.token}` : `e${state.single}`, state.profile ? state.intensity : 0, state.overrides, scale]);
}

/** The size Play renders at: a part of the video's width and height (1, 0.5 or 0.25), from the choice beside Play. */
const playScale = () => Number($('render-size').value) || 0.5;

/** The kept result made with the settings as they are now at `scale`, or undefined. */
const resultAt = (scale) => state.results.find((result) => result.signature === signature(scale));

/** What Play can play at once: a result at the size chosen, or else one at full size. */
const playable = () => resultAt(playScale()) ?? resultAt(1);

/** Whether a result may be shown: under the command line's rule, or over it with the opt-in (`#guard-off`, WB-26) ticked. */
const allowed = (result) => Boolean(result) && (!result.flash.over || $('guard-off').checked);

/** Whether Play renders first: a chosen video, with "Play live" unticked. The test video always plays live. */
const renderFirst = () => Boolean(state.clip?.file) && !$('play-live').checked;

/** A phone: a coarse pointer or a narrow screen. A pass does not start by itself there; it waits for Play. */
const onPhone = () => window.matchMedia('(pointer: coarse), (max-width: 40rem)').matches;

/** Test hooks on the stage: whether Play can play at once, and how many results are kept. */
function markResults() {
  $('stage').dataset.fresh = String(Boolean(playable()));
  $('stage').dataset.kept = String(state.results.length);
}

/** The pixel size of a render at `scale`: even numbers, at least 2, for the encoder's half-size colour planes. */
const sizeAt = (length, scale) => (scale === 1 ? length : Math.max(2, 2 * Math.floor((length * scale) / 2)));

/** Shows what the save box says, and its state for a reader of the page: saving, done, flashing, offered, stopped or failed. */
function saveBox(stateName, words) {
  const box = $('save-video-box');
  box.hidden = false;
  box.dataset.state = stateName;
  $('save-video-status').textContent = words;
  $('save-video-stop').hidden = stateName !== 'saving';
}

/** Shows the render bar beside the picture: rendering (with its progress and "Stop"), flashing, warned, stopped or failed. */
function renderBar(stateName, words) {
  const bar = $('render-bar');
  bar.hidden = false;
  bar.dataset.state = stateName;
  if ($('render-words').textContent !== words) $('render-words').textContent = words;
  $('render-progress').hidden = stateName !== 'rendering';
  $('render-stop').hidden = stateName !== 'rendering';
}

function hideRenderBar() {
  $('render-bar').hidden = true;
  $('render-bar').dataset.state = '';
}

/** Takes the kept video's file away from the download link and the save box. */
function withdrawFile() {
  $('save-video-box').hidden = true;
  $('save-video-link').hidden = true;
  $('save-video-link').removeAttribute('href');
  $('save-video-warning').hidden = true;
}

/** Stops a pass under way. `changed` says that a change of settings stopped it, which the bar does not report. */
function stopPass(changed = false) {
  if (!state.pass) return;
  state.pass.changed = changed;
  state.pass.controller.abort();
}

/**
 * A new profile or effect: a pass under way stops, a rendered video on show gives its place back to the canvas at the time it
 * was at, and the file is no longer offered. With `free` (a new video or picture), every kept result is let go of too.
 */
function forgetKept({ keepPlace = true, free = false } = {}) {
  stopPass(true);
  leaveRendered(keepPlace);
  if (free) {
    for (const result of state.results) URL.revokeObjectURL(result.url);
    state.results = [];
    $('rendered').removeAttribute('src');
    $('rendered').load();
  }
  hideRenderBar();
  withdrawFile();
  $('save-video').disabled = false;
  markResults();
  startEarly();
}

/**
 * A setting changed (a slider, the intensity, "Reset", the size): a pass under way stops, a rendered video on show gives its
 * place to the canvas at its time, drawn live with the new settings, and a file not made with them is no longer offered. The
 * kept results stay: if the settings come back to those of one, Play plays it at once. A pass for Play starts again once the
 * settings stand still.
 */
function changed() {
  stopPass(true);
  leaveRendered(true);
  if (!resultAt(1)) withdrawFile();
  if (['flashing', 'warned', 'stopped'].includes($('render-bar').dataset.state)) hideRenderBar();
  markResults();
  startEarly();
}

/** Starts a pass for Play once the settings have stood still for EARLY milliseconds, where nothing is kept for them yet. */
function startEarly() {
  clearTimeout(state.early);
  state.early = setTimeout(() => {
    if (state.pass || !renderFirst() || onPhone() || playable() || !current()) return;
    if (needsFlashBox(current()) && !$('flash-ok').checked) return;
    runPass({ play: false, save: false, scale: playScale(), early: true });
  }, EARLY);
}

/**
 * Offers the full-size result, counted: one that does not break the rule as a download; one that does only while the
 * visitor's opt-in (`#guard-off`, WB-26) is ticked, with the warning beside the link, and otherwise not at all.
 */
function offerSaved() {
  const saved = resultAt(1);
  if (!saved || $('save-video-box').hidden) return;
  const { over } = saved.flash;
  const may = allowed(saved);
  const link = $('save-video-link');
  if (may) link.href = saved.url; else link.removeAttribute('href');
  link.hidden = !may;
  $('save-video-warning').hidden = !(may && over);
  const made = `${saved.frames} frames, ${saved.seconds.toFixed(1)} seconds, ${saved.width} by ${saved.height}. ${SOUND_WORDS[saved.soundWords]}`;
  if (!over) saveBox('done', `The video is ready: ${made}`);
  else if (may) saveBox('offered', `The video is ready, and it flashes: ${made}`);
  else saveBox('flashing', `${FLASHES}, so the page does not offer it. To save it all the same, tick "Don't turn the effects down when the picture flashes" below, which shows the file with a warning.`);
}

/** "Save video": a full-size result at once when one is kept for these settings, or a full-size pass that makes it. */
function startSave() {
  if (!state.clip || !current()) return;
  if (resultAt(1)) {
    saveBox('done', '');
    offerSaved();
    return;
  }
  const pass = state.pass;
  if (pass && pass.scale === 1) {
    pass.save = true;
    saveBox('saving', 'Saving: rendering.');
    return;
  }
  const play = Boolean(pass?.play);
  stopPass(true); // a pass at a smaller size cannot be saved: one at full size takes its place, and is played if it was to be
  runPass({ save: true, play, scale: 1 });
}

/** The render bar's words while a pass runs: the frame reached out of about how many, and about how long is left, from the rate so far. */
function progressWords(frames, seconds, duration, began, first) {
  const rate = frames > 1 && seconds > first ? (frames - 1) / (seconds - first) : 0;
  const all = rate ? Math.max(frames, Math.round(duration * rate)) : 0;
  const spent = (performance.now() - began) / 1000;
  const left = seconds > 0 && duration > seconds ? (spent * (duration - seconds)) / seconds : 0;
  return `Rendering: frame ${frames}${all ? ` of about ${all}` : ''}${left ? `, about ${clock(left)} left` : ''}.`;
}

/** Keeps a result, the newest last, and lets go of the oldest beyond KEEP (never the one on show). */
function keep(result) {
  state.results = state.results.filter((other) => other.signature !== result.signature || (URL.revokeObjectURL(other.url), false));
  state.results.push(result);
  while (state.results.length > KEEP) {
    const oldest = state.results.find((other) => other !== state.showing) ?? state.results[0];
    URL.revokeObjectURL(oldest.url);
    state.results = state.results.filter((other) => other !== oldest);
  }
  markResults();
}

/**
 * The pass: every frame drawn at `scale`, counted and encoded (lib/save-video.js), then kept, offered if "Save video" asked
 * and played if Play did. `early` is a pass that started by itself; it shows its progress and plays nothing unless Play is pressed.
 */
async function runPass(want) {
  const clip = state.clip;
  const profile = current();
  if (!clip || !profile) return;
  clearTimeout(state.early);
  if (needsFlashBox(profile) && !$('flash-ok').checked) {
    const words = 'This can flash, so nothing is drawn or saved until you tick the box below.';
    if (want.save) saveBox('failed', words);
    if (want.play) renderBar('failed', words);
    return;
  }
  leaveRendered(true);
  if (!clip.paused) clip.pause();
  const scale = clip.file ? want.scale : 1; // the test video is saved at its own size
  const controller = new AbortController();
  const pass = { controller, play: want.play, save: want.save, scale, signature: signature(scale), changed: false };
  state.pass = pass;
  $('stage').dataset.passes = String(Number($('stage').dataset.passes || 0) + 1); // a test hook: the passes run since the page loaded
  $('save-video').disabled = true;
  $('save-video-progress').value = 0;
  $('render-progress').value = 0;
  const showBar = () => pass.play || pass.early || !pass.save;
  pass.early = Boolean(want.early);
  if (pass.save) saveBox('saving', 'Saving: starting.');
  if (showBar()) renderBar('rendering', 'Rendering: starting.');
  const source = clip.file
    ? { file: clip.file, width: sizeAt(clip.width, scale), height: sizeAt(clip.height, scale), duration: clip.duration }
    : { photo: clip.maker.photo };
  const began = performance.now();
  let first = null;
  try {
    const result = await saveVideo({
      source,
      renderer,
      profile,
      intensity: state.profile ? state.intensity : 0,
      overrides: structuredClone(state.overrides), // the settings when the pass started; a change stops it
      signal: controller.signal,
      onProgress: ({ frames, seconds, duration }) => {
        if (state.pass !== pass) return;
        first ??= seconds;
        const part = duration ? Math.min(1, seconds / duration) : 0;
        $('save-video-progress').value = part;
        $('render-progress').value = part;
        if (pass.save) saveBox('saving', `Saving: frame ${frames}, ${seconds.toFixed(1)} of ${duration.toFixed(1)} seconds.`);
        if (showBar()) renderBar('rendering', progressWords(frames, seconds, duration, began, first));
      },
    });
    if (state.pass !== pass) return; // given up: something else was loaded or changed meanwhile
    keep({ ...result, scale, soundWords: clip.file ? result.sound : 'test', url: URL.createObjectURL(result.blob), signature: pass.signature });
    $('save-video-progress').value = 1;
    hideRenderBar();
    if (pass.save) {
      saveBox('done', '');
      offerSaved();
    }
    if (pass.play) playKept();
  } catch (error) {
    if (state.pass !== pass) return;
    const stopped = error instanceof Stopped;
    const plain = /^This browser|^The browser|^No frame/.test(error.message);
    if (pass.save && !(stopped && pass.changed)) saveBox(stopped ? 'stopped' : 'failed', stopped || plain ? error.message : `The video could not be saved: ${error.message}.`);
    if (stopped && pass.changed) hideRenderBar();
    else if (showBar()) renderBar(stopped ? 'stopped' : 'failed', stopped ? 'Rendering was stopped. Press Play to render again.' : plain ? error.message : `The video could not be rendered: ${error.message}.`);
  } finally {
    if (state.pass === pass) {
      state.pass = null;
      $('save-video').disabled = false;
      $('save-video-stop').hidden = true;
      $('render-stop').hidden = true;
    }
    showPosition();
  }
}

// ---- the rendered video (WB-29) ----

/**
 * Plays a kept result for these settings in the picture's place, from where the video on show is, on the save's terms: under
 * the rule, or over it with the opt-in ticked and the warning beside it. Over it with the box unticked, nothing plays and the
 * bar says why.
 */
function playKept() {
  const result = playable();
  if (!result) return;
  if (!allowed(result)) {
    renderBar('flashing', `${FLASHES}, so the page does not play it. To play it all the same, tick "Don't turn the effects down when the picture flashes" below, which plays it with a warning.`);
    return;
  }
  if (result.flash.over) renderBar('warned', WARNING); else hideRenderBar();
  const video = $('rendered');
  if (video.getAttribute('src') !== result.url) video.src = result.url;
  state.showing = result;
  if (state.view !== 'rendered') {
    const at = state.clip?.time ?? 0;
    video.currentTime = at < result.seconds - 0.05 ? at : 0;
  }
  showView('rendered');
  video.play().catch(() => {}).finally(showPosition);
}

/** Puts the canvas or the rendered video in the picture's place. The guard's words are of the live draw, so they go with it. */
function showView(view) {
  state.view = view;
  $('stage').dataset.view = view;
  $('rendered').hidden = view !== 'rendered';
  canvas.hidden = view === 'rendered';
  if (view === 'rendered') {
    $('guard-note').hidden = true;
    $('video-flash-note').hidden = true;
  }
  showPosition();
}

/**
 * The rendered video gives its place back to the canvas. With `keepPlace`, the video on show is moved to the time the
 * rendered one was at and that frame is drawn live, with the settings as they are.
 */
function leaveRendered(keepPlace) {
  if (state.view !== 'rendered') return;
  const video = $('rendered');
  video.pause();
  const at = video.currentTime;
  state.showing = null;
  showView('live');
  if (keepPlace && state.clip) {
    startJump();
    state.clip.seek(at);
  }
}

// ---- a video ----

const playing = () => Boolean(state.clip) && !state.clip.paused;

/** Lets go of the video on show: its frame calls, its session and its object address. */
function releaseClip() {
  state.stopWatching?.();
  state.stopWatching = null;
  state.listeners?.abort(); // the listeners on the old video element go with it
  state.listeners = null;
  state.clip?.dispose();
  state.clip = null;
  if (state.jump) clearTimeout(state.jump.timer);
  state.jump = null;
  dropSession();
}

function showPosition() {
  const clip = state.clip;
  if (!clip) return;
  // While the rendered video is on show (WB-29), the transport is its.
  const shown = state.view === 'rendered' ? { time: $('rendered').currentTime, paused: $('rendered').paused } : clip;
  if (!state.scrubbing) $('position').value = String(shown.time);
  $('time').textContent = `${clock(shown.time)} / ${clock(clip.duration)}`;
  $('play').textContent = shown.paused ? 'Play' : 'Pause';
}

/** The rendered video's frame on show, as an ImageData, for "Save picture". */
function renderedFrame() {
  const video = $('rendered');
  if (!video.videoWidth) return null;
  const reader = document.createElement('canvas');
  reader.width = video.videoWidth;
  reader.height = video.videoHeight;
  const context = reader.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
  context.drawImage(video, 0, 0);
  return context.getImageData(0, 0, reader.width, reader.height, { colorSpace: 'srgb' });
}

function watchClip(clip) {
  const events = clip.events; // a video's element, or the test video's own events
  const position = $('position');
  position.max = String(clip.duration || 1);
  position.disabled = !clip.duration;
  position.value = '0';
  state.listeners = new AbortController();
  const { signal } = state.listeners;
  // Each new frame the video shows, whether it plays or has been moved, is drawn at once with the settings as
  // they are. A frame that arrives while one is being drawn is passed over, so that the page shows the newest
  // and no queue builds up. A frame is not drawn again when it is the one drawn last and the video is paused:
  // a slider moved or a pause draws it again by its own request.
  state.stopWatching = clip.watch(() => {
    if (clip.paused && state.last !== null && state.last.seconds === clip.frameTime) return;
    try {
      draw(true);
      showPosition();
    } catch (error) {
      holdBack(error.message); // whatever went wrong is on the page, and the next frame is still asked for
    }
  });
  const settle = () => { showPosition(); scheduleDraw(); };
  events.addEventListener('play', showPosition, { signal });
  events.addEventListener('pause', settle, { signal });
  events.addEventListener('ended', settle, { signal }); // the test video never ends
  // A move by the position slider is a jump (`startJump`, from the slider's own event). Playing on from the end is
  // one too, and is told by its first frame's time going back (`renderClipFrame`).
  events.addEventListener('seeked', () => { showPosition(); landJump(); }, { signal }); // the frame it lands on is drawn when the browser presents it
  showPosition();
}

/** A profile that is refused leaves everything as it was, and the list goes back to the entry in use. */
function refuse(text) {
  showMessage(text);
  $('profile-list').value = state.listValue;
}

/**
 * Loads a profile. `read` gives its text. `fileName` is the file's name without its ending, which the profile's
 * name must match. `entry` is the profile list's entry for it, or '#file' for a file from the device.
 */
async function loadProfile(read, fileName, label, entry) {
  const mine = ++state.profileSeq;
  let text;
  try {
    text = await read();
  } catch (error) {
    if (mine === state.profileSeq) refuse(error.message);
    return;
  }
  if (mine !== state.profileSeq) return; // a later profile was chosen while this one was being read
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    refuse(`${label} is not JSON: ${error.message}`);
    return;
  }
  let parsed;
  try {
    parsed = api.parse(data, fileName);
  } catch (error) {
    refuse(`${label}: ${error.message}`);
    return;
  }
  if (entry === '#file') showFileEntry(label);
  state.listValue = entry;
  $('profile-list').value = entry;
  adopt(parsed, label);
  showMessage('');
}

/** The list shows a profile loaded from a file as an entry of its own, so that it does not say "No profile". */
function showFileEntry(label) {
  const list = $('profile-list');
  let entry = list.querySelector('option[value="#file"]');
  if (!entry) {
    entry = document.createElement('option');
    entry.value = '#file';
    list.append(entry);
  }
  entry.textContent = `From a file: ${label}`;
}

// The profiles the list names, each read once, so that one the page cannot draw yet can be marked as such.
const listed = new Map(); // name: the effects it names that the page has no module for yet

function markListed() {
  for (const option of document.querySelectorAll('#profile-list option')) {
    const missing = listed.get(option.value);
    if (missing === undefined) continue;
    option.disabled = missing.length > 0;
    option.textContent = missing.length ? `${option.value} (needs effects this page does not have yet)` : option.value;
    option.title = missing.length ? `Not in the page yet: ${missing.join(', ')}` : '';
  }
}

async function readListed(name) {
  try {
    const response = await fetch(`profiles/${encodeURIComponent(name)}.json`);
    if (!response.ok) return [];
    const data = await response.json();
    return (Array.isArray(data.effects) ? data.effects : [])
      .map((use) => use?.effect)
      .filter((effect) => typeof effect === 'string' && api.catalogue.some((e) => e.name === effect) && !api.hasModule(effect));
  } catch {
    return [];
  }
}

function fillEffectList() {
  const list = $('effect-list');
  const keep = list.value;
  list.replaceChildren();
  for (const effect of api.catalogue.filter((e) => api.hasModule(e.name))) {
    const option = document.createElement('option');
    option.value = effect.name;
    option.textContent = effect.name;
    list.append(option);
  }
  if (keep && api.hasModule(keep)) list.value = keep;
  state.single = list.value || null;
}

function stop(kind, text) {
  status.textContent = text;
  status.dataset.state = kind;
}

async function start() {
  let gpu;
  try {
    gpu = createGpu(canvas);
  } catch (error) {
    const why = error instanceof CannotDraw ? error.message : 'something went wrong setting it up';
    stop('cannot-draw', `This browser cannot draw this page: ${why}. The page needs WebGL 2 with drawing into floating-point textures.`);
    return;
  }
  let effects;
  try {
    const response = await fetch('effects.json');
    if (!response.ok) throw new Error(`the answer was ${response.status}`);
    effects = await response.json();
    if (!Array.isArray(effects)) throw new Error('it is not a list');
  } catch (error) {
    stop('failed', `This page could not start: its list of effects (effects.json) could not be read (${error.message}).`);
    return;
  }
  api = createApi({ effects, modules, gpu });
  // A video's frames go through a Session, which needs the effects' modules by name. The page's own modules
  // are known here, and an effect added through `register` is noted as it goes by.
  const known = new Map(modules.map((m) => [m.name, m]));
  renderer = createRenderer(gpu, (name) => known.get(name));
  window.sensorium = { ...api.public, register: (entry, module) => { const made = api.public.register(entry, module); known.set(entry.name, module); return made; } };

  $('flash-warning').textContent = FLASH_WARNING;
  fillEffectList();
  api.onRegister(() => { fillEffectList(); if (!state.profile) buildControls(); markListed(); });

  $('picture-file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (file) await loadPicture(file);
  });
  $('test-video').addEventListener('click', () => loadTestVideo());
  $('profile-file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    // The profile's name must be its file's name without the ending, as `sensorium check` requires.
    await loadProfile(() => file.text(), file.name.replace(/\.[^.]+$/, ''), file.name, '#file');
  });
  $('profile-list').addEventListener('change', async (event) => {
    const name = event.target.value;
    if (name === '#file') return; // the entry for a file already loaded
    if (!name) {
      state.profileSeq += 1;
      state.listValue = '';
      adopt(null, '');
      return;
    }
    await loadProfile(async () => {
      const response = await fetch(`profiles/${encodeURIComponent(name)}.json`);
      if (!response.ok) throw new Error(`the page has no profile named ${name}`);
      return response.text();
    }, name, name, name);
  });
  $('effect-list').addEventListener('change', (event) => {
    forgetKept();
    state.single = event.target.value;
    state.overrides = {};
    $('flash-ok').checked = false;
    resetGuard();
    buildControls();
    scheduleDraw();
  });
  $('intensity').addEventListener('input', (event) => {
    state.intensity = Number(event.target.value);
    $('intensity-value').textContent = state.intensity.toFixed(2);
    changed();
    scheduleDraw();
  });
  $('flash-ok').addEventListener('change', () => {
    if (!$('flash-ok').checked) leaveRendered(true); // unticked, nothing that can flash is shown, the rendered video included
    else startEarly();
    scheduleDraw();
  });
  // The opt-in that stops the softening (WB-26). It is off at every load of the page and never remembered: the box is
  // unticked here, since a browser may give a tick box back its state on a reload.
  $('guard-off').checked = false;
  $('guard-off').addEventListener('change', (event) => {
    state.guard.setOff(event.target.checked); // unticked, the guard starts afresh and acts from the next frame
    showGuard();
    offerSaved(); // a saved video that flashes is offered only while the box is ticked, and played only then (WB-29)
    if (!event.target.checked && state.showing?.flash.over) {
      leaveRendered(true);
      if ($('render-bar').dataset.state === 'warned') hideRenderBar();
    } else if (event.target.checked && $('render-bar').dataset.state === 'flashing') {
      hideRenderBar();
    }
    scheduleDraw();
  });
  $('guard-retry').addEventListener('click', () => {
    state.guard.retry(); // `d` climbs from the next new frame of the video
    showGuard();
    scheduleDraw();
  });
  $('play').addEventListener('click', async () => {
    if (!state.clip) return;
    if (state.view === 'rendered') {
      const video = $('rendered');
      if (video.paused) await video.play().catch(() => {}); else video.pause();
    } else if (renderFirst()) {
      // Render first (WB-29): the kept video plays at once when it is up to date; otherwise a pass makes it, then it plays.
      if (state.pass) state.pass.play = true;
      else if (playable()) playKept();
      else runPass({ play: true, save: false, scale: playScale() });
    } else if (state.clip.paused) {
      await state.clip.play();
    } else {
      state.clip.pause();
    }
    showPosition();
  });
  // "Play live" (WB-29): ticked, Play draws each frame as the video plays, as before render-first play. A rendered video on
  // show gives its place to the canvas at its time.
  $('play-live').checked = false;
  $('play-live').addEventListener('change', (event) => {
    if (event.target.checked && state.pass && !state.pass.save) stopPass(true); // a pass for Play is not needed to play live
    leaveRendered(true);
    startEarly();
    if (['flashing', 'warned', 'stopped', 'failed'].includes($('render-bar').dataset.state)) hideRenderBar();
    showPosition();
  });
  // The rendered video's own element stays for the page's life, so its handlers are set once, as properties.
  const rendered = $('rendered');
  rendered.onplay = rendered.onpause = rendered.onseeked = showPosition;
  rendered.ontimeupdate = () => { if (state.view === 'rendered') showPosition(); };
  $('render-stop').addEventListener('click', () => stopPass());
  $('render-size').addEventListener('change', () => { changed(); showPosition(); });
  const position = $('position');
  position.addEventListener('pointerdown', () => { state.scrubbing = true; });
  position.addEventListener('keydown', () => { state.scrubbing = true; });
  for (const end of ['pointerup', 'pointercancel', 'keyup', 'blur']) position.addEventListener(end, () => { state.scrubbing = false; });
  position.addEventListener('input', () => {
    if (!state.clip) return;
    if (state.view === 'rendered') {
      $('rendered').currentTime = Number(position.value); // the rendered video was counted whole: moving in it is only a seek
      showPosition();
      return;
    }
    $('time').textContent = `${clock(Number(position.value))} / ${clock(state.clip.duration)}`;
    startJump(); // at once: a draw that was already asked for must not take the frame from before the jump in
    state.clip.seek(Number(position.value));
  });
  // A file dropped anywhere on the page is taken as one chosen with the button.
  const carriesFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes('Files');
  document.addEventListener('dragover', (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    document.body.classList.add('dropping');
  });
  document.addEventListener('dragleave', (event) => { if (!event.relatedTarget) document.body.classList.remove('dropping'); });
  document.addEventListener('drop', async (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    document.body.classList.remove('dropping');
    const [file] = event.dataTransfer.files;
    if (file) await loadPicture(file);
  });
  $('save-video').addEventListener('click', () => startSave());
  $('save-video-stop').addEventListener('click', () => stopPass());
  $('reset').addEventListener('click', () => {
    state.overrides = {};
    updateSliders();
    changed();
    scheduleDraw();
  });
  $('save').addEventListener('click', async () => {
    const shown = state.view === 'rendered' ? renderedFrame() : state.shown;
    if (!shown) { showMessage('There is no picture to save yet.'); return; }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await encodePng(shown));
    link.download = 'sensorium.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });

  try {
    const names = await (await fetch('profiles/index.json')).json();
    for (const name of names) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      $('profile-list').append(option);
    }
    await Promise.all(names.map(async (name) => listed.set(name, await readListed(name))));
    markListed();
  } catch {
    showMessage('The list of profiles could not be read.');
  }

  status.dataset.state = 'ready';
  $('app').hidden = false;
  buildControls();
  try {
    await loadPicture(await (await fetch('sample.png')).blob());
  } catch {
    showMessage('The sample picture could not be read.');
  }
}

start().catch((error) => stop('failed', `This page stopped: ${error.message}`));
