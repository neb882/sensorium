// The page: controls on top of window.sensorium. Every name, range and default comes from effects.json.
import { createGpu, CannotDraw } from './lib/gpu.js';
import { createApi, FLASH_WARNING } from './lib/api.js';
import { decodePicture, encodePng } from './lib/image.js';
import { openVideo, clock, CANNOT_PLAY } from './lib/video.js';
import { profileValues } from './lib/profile.js';
import { createRenderer, Session } from './lib/render.js';
import modules from './effects/index.js';

const $ = (id) => document.getElementById(id);
const status = $('status');
const canvas = $('picture');

const state = {
  image: null, // the picture's raw pixels, {width, height, data}; null while a video is loaded
  clip: null, // the video, as a Clip (lib/video.js), or null
  stopWatching: null, // ends the call for each new frame of the video
  scrubbing: false, // the position slider is being dragged
  session: null, // {key, session}: one Session for as long as the video, its size and the profile stay the same
  token: 0, // a number for the profile in use, which a new profile changes
  frames: 0, // the frames drawn through the session, which is the number each is handed
  profile: null, // a parsed profile, or null for "no profile"
  profileName: '',
  intensity: 0.5,
  overrides: {}, // {place: {parameter: value}}: sliders the visitor has moved
  single: null, // the effect picked when there is no profile
  shown: null, // the ImageData on the canvas, or null while what is on it is not what these settings give
  listValue: '', // the entry of the profile list that is in use
  pictureSeq: 0, // each load of a picture or a profile takes a number; one that is no longer the latest is dropped
  profileSeq: 0,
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
  return effect ? { name: effect.name, class: 'test', about: effect.summary, effects: [{ effect, standing: '', source: '', curves: {} }] } : null;
}

function needsFlashBox(profile) {
  return Boolean(profile) && api.flashing(profile).length > 0;
}

function updateSliders() {
  const profile = current();
  if (!profile) return;
  const values = profileValues(profile, state.profile ? state.intensity : 0, state.overrides);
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

/** The frame on show, drawn through one Session for as long as the video, its size and the profile stay the same. */
function renderClipFrame(image, profile, intensity, seconds) {
  const { gl } = api.gpu;
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if (image.width > limit || image.height > limit) throw new Error(`the video is larger than this browser's graphics limit of ${limit} pixels on a side`);
  const key = `${state.profile ? `p${state.token}` : `e${state.single}`}|${image.width}x${image.height}`;
  if (state.session?.key !== key) {
    dropSession();
    api.gpu.trim();
    state.session = { key, session: new Session(renderer, image.width, image.height, profile.effects.map((use) => use.effect)) };
  }
  const values = profileValues(profile, intensity, state.overrides);
  const out = state.session.session.frame(image, values, { index: state.frames++, seconds });
  return new ImageData(out.data, out.width, out.height);
}

function dropSession() {
  state.session?.session.dispose();
  state.session = null;
}

/** Draws what is on show: the picture, or the video's frame at `seconds` (the video's own time when it is not given). */
function draw(seconds = state.clip?.time ?? 0) {
  const profile = current();
  const source = state.clip ? state.clip.grab() : state.image;
  if (!source || !profile) return;
  const gate = needsFlashBox(profile);
  $('flash-gate').hidden = !gate;
  try {
    updateSliders(); // the sliders show the profile in use, drawn or not
    if (gate && !$('flash-ok').checked) {
      holdBack('This can flash, so nothing is drawn until you tick the box below.');
      return;
    }
    const intensity = state.profile ? state.intensity : 0;
    state.shown = state.clip
      ? renderClipFrame(source, profile, intensity, seconds)
      : api.renderParsed(source, profile, intensity, state.overrides, { allowFlicker: gate });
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
  $('flash-ok').checked = false;
  $('flash-gate').hidden = !needsFlashBox(current());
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
  releaseClip();
  state.image = image;
  state.clip = clip;
  if (clip) watchClip(clip);
  $('transport').hidden = !clip;
  $('save-video-note').hidden = !clip;
  if (messageFrom === 'picture') showMessage('');
  scheduleDraw();
}

// ---- a video ----

const playing = () => Boolean(state.clip) && !state.clip.paused;

/** Lets go of the video on show: its frame calls, its session and its object address. */
function releaseClip() {
  state.stopWatching?.();
  state.stopWatching = null;
  state.clip?.dispose();
  state.clip = null;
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
  const video = clip.video;
  const position = $('position');
  position.max = String(clip.duration || 1);
  position.disabled = !clip.duration;
  position.value = '0';
  let stopFrames = null;
  const startFrames = () => {
    stopFrames?.();
    // Each new frame the video shows is drawn at once, with the settings as they are. A frame that arrives
    // while one is being drawn is passed over, so that the page shows the newest and no queue builds up.
    stopFrames = clip.watch((seconds) => { draw(seconds); showPosition(); });
    state.stopWatching = () => { stopFrames?.(); stopFrames = null; };
  };
  video.addEventListener('play', () => { startFrames(); showPosition(); });
  const settle = () => { state.stopWatching?.(); showPosition(); scheduleDraw(); };
  video.addEventListener('pause', settle);
  video.addEventListener('ended', settle);
  video.addEventListener('seeked', () => { showPosition(); scheduleDraw(); });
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
    state.overrides = {};
    $('flash-ok').checked = false;
    buildControls();
    scheduleDraw();
  });
  $('intensity').addEventListener('input', (event) => {
    state.intensity = Number(event.target.value);
    $('intensity-value').textContent = state.intensity.toFixed(2);
    scheduleDraw();
  });
  $('flash-ok').addEventListener('change', scheduleDraw);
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
