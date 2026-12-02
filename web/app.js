// The page: controls on top of window.sensorium. Every name, range and default comes from effects.json.
import { createGpu, CannotDraw } from './lib/gpu.js';
import { createApi, FLASH_WARNING } from './lib/api.js';
import { decodePicture, encodePng } from './lib/image.js';
import { openVideo, clock, CANNOT_PLAY } from './lib/video.js';
import { openTestClip, readPhoto } from './lib/test-clip.js';
import { profileValues, isOff, interpolate } from './lib/profile.js';
import { title, putText } from './lib/words.js';
import { createRenderer, Session } from './lib/render.js';
import { Guard } from './lib/guard.js';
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
  source: null, // the ImageData that `draw` last drew from (the picture, or the video's frame on show), for "Hold to see the original"
  holds: new Set(), // what holds the button down: 'pointer' and 'key'
  credit: false, // the photograph is on show as a still picture, so that its credit is shown
  pendingMiddle: false, // an effect that can flash was chosen alone: its strengths go to the middle once its box is ticked
};
// The effects' modules by name, with any added through `register`.
const known = new Map(modules.map((m) => [m.name, m]));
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
  $('guard-retry').hidden = !guard.stay;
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
  showMotion();
  if (jumpHolds(fromFrame)) return; // the video has been moved and its new frame has not come: nothing of the old frame is drawn
  const gate = needsFlashBox(profile);
  $('flash-gate').hidden = !gate;
  try {
    // Reading the frame can fail too: that is a message on the page, as a refusal is, and the next frame is still asked for.
    const source = state.clip ? state.clip.grab() : state.image;
    if (!source) return;
    state.source = source;
    paintOriginal(); // while the button is held, the frame on show is also the original that it shows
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

/** The middle of the range of each strength parameter of an effect, for an effect chosen alone (the visitor's own hand-held values). */
function middleOf(effect) {
  const out = {};
  for (const param of effect.params) if (param.strength) out[param.name] = (param.low + param.high) / 2;
  return out;
}

/**
 * An effect chosen alone starts with each of its strength parameters at the middle of its range, so that something happens
 * at once. An effect that can flash keeps them at their defaults until its box is ticked.
 */
function startSingle() {
  state.overrides = {};
  state.pendingMiddle = false;
  const effect = api.catalogue.find((e) => e.name === state.single);
  if (!effect) return;
  if (effect.flicker) state.pendingMiddle = true;
  else state.overrides = { 0: middleOf(effect) };
}

function buildControls() {
  const profile = current();
  const holder = $('effect-controls');
  holder.replaceChildren();
  $('controls').dataset.mode = state.profile ? 'profile' : 'single';
  $('intensity-group').hidden = !state.profile;
  $('single').hidden = Boolean(state.profile);
  $('reset-group').hidden = !state.profile; // with no profile there is nothing to go back to
  putText($('about'), state.profile ? state.profile.about : '');
  if (!profile) return;
  profile.effects.forEach((use, place) => {
    // A profile's effects start folded; an effect chosen alone shows its sliders.
    const set = document.createElement('details');
    set.className = 'effect';
    set.open = !state.profile;
    const heading = document.createElement('summary');
    heading.textContent = title(use.effect);
    set.append(heading);
    const summary = document.createElement('p');
    summary.className = 'summary';
    putText(summary, use.effect.summary);
    set.append(summary);
    if (state.profile) {
      const figures = document.createElement('details');
      figures.className = 'figures';
      const label = document.createElement('summary');
      label.textContent = 'About these figures';
      const words = document.createElement('p');
      putText(words, `Standing of these figures: ${use.standing}. Source: ${use.source}`);
      figures.append(label, words);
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
      label.textContent = title(param);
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
      putText(does, param.does);
      slider.addEventListener('input', () => {
        // The slider moves in hundredths of the span, and a default or an end of the range may lie between two
        // of them. A slider within half a step of one of those three has that exact value.
        const half = (param.high - param.low) / 200;
        let value = Number(slider.value);
        const nearest = [param.default, param.low, param.high].reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));
        if (Math.abs(value - nearest) <= half) value = nearest;
        (state.overrides[place] ??= {})[param.name] = value;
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
  state.token += 1;
  state.profile = profile;
  state.profileName = name;
  state.overrides = {};
  if (!profile) startSingle();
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

/** Shows a picture or a clip that has been read, in place of what was on show. `test` is true for the test video, `credit` for the page's own photograph. */
function show(image, clip, test, credit = false) {
  releaseClip();
  resetGuard();
  state.image = image;
  state.clip = clip;
  state.credit = credit && !clip;
  $('photo-credit').hidden = !state.credit;
  if (clip) watchClip(clip);
  $('transport').hidden = !clip;
  $('save-video-note').hidden = !clip;
  $('test-video-note').hidden = !test;
  if (messageFrom === 'picture') showMessage('');
  scheduleDraw();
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
  if (!state.scrubbing) $('position').value = String(clip.time);
  $('time').textContent = `${clock(clip.time)} / ${clock(clip.duration)}`;
  $('play').textContent = clip.paused ? 'Play' : 'Pause';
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
    option.textContent = title(effect);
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
  $('motion-try').addEventListener('click', () => loadTestVideo());
  watchOriginal();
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
    state.single = event.target.value;
    startSingle();
    $('flash-ok').checked = false;
    resetGuard();
    buildControls();
    scheduleDraw();
  });
  $('intensity').addEventListener('input', (event) => {
    state.intensity = Number(event.target.value);
    $('intensity-value').textContent = state.intensity.toFixed(2);
    scheduleDraw();
  });
  $('flash-ok').addEventListener('change', () => {
    // An effect chosen alone that can flash is at its defaults until the box is ticked; then its strengths go to the middle.
    if (!state.profile && state.pendingMiddle && $('flash-ok').checked) {
      state.pendingMiddle = false;
      const effect = api.catalogue.find((e) => e.name === state.single);
      if (effect) state.overrides = { 0: { ...middleOf(effect), ...(state.overrides[0] ?? {}) } };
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
    if (state.clip.paused) await state.clip.play(); else state.clip.pause();
    showPosition();
  });
  const position = $('position');
  position.addEventListener('pointerdown', () => { state.scrubbing = true; });
  position.addEventListener('keydown', () => { state.scrubbing = true; });
  for (const end of ['pointerup', 'pointercancel', 'keyup', 'blur']) position.addEventListener(end, () => { state.scrubbing = false; });
  position.addEventListener('input', () => {
    if (!state.clip) return;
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
  $('reset').addEventListener('click', () => {
    state.overrides = {};
    updateSliders();
    scheduleDraw();
  });
  $('save').addEventListener('click', async () => {
    if (!state.shown) { showMessage('There is no picture to save yet.'); return; }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await encodePng(state.shown));
    link.download = 'sensorium.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });

  let names = [];
  try {
    const listing = await (await fetch('profiles/index.json')).json();
    if (!Array.isArray(listing)) throw new Error('it is not a list');
    names = listing.filter((name) => typeof name === 'string');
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
  await firstLoad(names);
  status.dataset.state = 'ready';
  $('app').hidden = false;
}

/**
 * What the page opens on (WB-16): the photograph, as a still picture, through the first profile the list names at
 * intensity 0.5. The profile is read first and the photograph last, and the one draw comes after both. A profile that
 * cannot be had (not listed, refused, needing an effect the page lacks, or its flash box) is passed over without a word,
 * and the page opens on the first effect of the list that cannot flash, at the middle of its strength.
 */
async function firstLoad(names) {
  let profile = null;
  const first = names[0];
  if (first !== undefined) {
    try {
      const response = await fetch(`profiles/${encodeURIComponent(first)}.json`);
      if (response.ok) {
        const parsed = api.parse(await response.json(), first);
        if (!needsFlashBox(parsed)) profile = parsed;
      }
    } catch { /* passed over: the page opens with no profile */ }
  }
  let photo = null;
  try {
    photo = await readPhoto();
  } catch { /* said below, once the picture that replaces it is on show */ }
  if (profile) {
    state.listValue = first;
    $('profile-list').value = first;
    adopt(profile, first);
  } else {
    const option = [...$('effect-list').options].find((o) => !api.catalogue.find((e) => e.name === o.value)?.flicker);
    if (option) { $('effect-list').value = option.value; state.single = option.value; }
    adopt(null, '');
  }
  if (photo) {
    show(photo, null, false, true);
    return;
  }
  try {
    await loadPicture(await (await fetch('sample.png')).blob());
    // `show` clears the message of a picture, so this is said after it: it stays until the visitor shows another picture.
    showMessage('The page\'s own photograph could not be read, so this picture is shown in its place.', 'picture');
  } catch {
    showMessage('The photograph and the sample picture could not be read.');
  }
}

// ---- hold to see the original ----

/** Puts the source of the draw on show (the frame the effects were drawn from) into `#original-view`, while the button is held. */
function paintOriginal() {
  const source = state.source;
  if (!state.holds.size || !source) return;
  const view = $('original-view');
  if (view.width !== source.width || view.height !== source.height) {
    view.width = source.width;
    view.height = source.height;
  }
  const image = source instanceof ImageData ? source : new ImageData(new Uint8ClampedArray(source.data), source.width, source.height);
  view.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true }).putImageData(image, 0, 0);
}

function hold(kind) {
  if (!state.source && state.image) state.source = state.image;
  state.holds.add(kind);
  paintOriginal();
  $('original-view').hidden = !state.source;
  $('original').classList.add('held');
}

function release(kind) {
  state.holds.delete(kind);
  if (state.holds.size) return;
  $('original-view').hidden = true;
  $('original').classList.remove('held');
}

/** The button is held by a pointer, or by Space or Enter. A press, a release or a hold asks for no draw. */
function watchOriginal() {
  const button = $('original');
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    try { button.setPointerCapture(event.pointerId); } catch { /* a pointer that is gone */ }
    hold('pointer');
  });
  for (const end of ['pointerup', 'pointercancel']) button.addEventListener(end, () => release('pointer'));
  button.addEventListener('lostpointercapture', () => release('pointer'));
  button.addEventListener('contextmenu', (event) => event.preventDefault());
  button.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault(); // no click, no scroll
    if (!event.repeat) hold('key');
  });
  button.addEventListener('keyup', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    release('key');
  });
  button.addEventListener('blur', () => release('key'));
  // A lost key-up or pointer-up must not leave it on.
  const letGo = () => { release('key'); release('pointer'); };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', letGo);
}

// ---- motion on a still picture ----

/**
 * True when a still picture is on show and something that shows only over time is on: an effect whose module says it
 * needs motion, a parameter its module names that is off its default while the effect is on, or a wave on a strength of an effect that is not off
 * (or whose depth at this intensity is above 0).
 */
function motionNeeded() {
  if (state.clip) return false;
  const profile = current();
  if (!profile) return false;
  const intensity = state.profile ? state.intensity : 0;
  let values;
  try {
    values = profileValues(profile, intensity, state.overrides, 0);
  } catch {
    return false;
  }
  return profile.effects.some((use, place) => {
    const module = known.get(use.effect.name);
    const now = values[place];
    const off = isOff(use.effect, now);
    if (module?.motion && !off) return true;
    // A parameter that comes and goes over time shows nothing while the effect itself is off.
    if (!off && (module?.motionParams ?? []).some((name) => {
      const param = use.effect.params.find((p) => p.name === name);
      return param && now[name] !== param.default;
    })) return true;
    return Object.entries(use.waves ?? {}).some(([name, waves]) => {
      const param = use.effect.params.find((p) => p.name === name);
      if (!param?.strength || state.overrides[place]?.[name] !== undefined) return false; // a held slider is not waved
      return !off || waves.some((wave) => interpolate(intensity, wave.depth) > 0);
    });
  });
}

function showMotion() {
  $('motion-note').hidden = !motionNeeded();
}

start().catch((error) => stop('failed', `This page stopped: ${error.message}`));
