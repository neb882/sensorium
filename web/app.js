// The page: controls on top of window.sensorium. Every name, range and default comes from effects.json.
import { createGpu, CannotDraw } from './lib/gpu.js';
import { createApi, FLASH_WARNING } from './lib/api.js';
import { decodePicture, encodePng } from './lib/image.js';
import { profileValues } from './lib/profile.js';
import modules from './effects/index.js';

const $ = (id) => document.getElementById(id);
const status = $('status');
const canvas = $('picture');

const state = {
  image: null, // the picture's raw pixels, {width, height, data}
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

function draw() {
  const profile = current();
  if (!state.image || !profile) return;
  const gate = needsFlashBox(profile);
  $('flash-gate').hidden = !gate;
  try {
    updateSliders(); // the sliders show the profile in use, drawn or not
    if (gate && !$('flash-ok').checked) {
      holdBack('This can flash, so nothing is drawn until you tick the box below.');
      return;
    }
    state.shown = api.renderParsed(state.image, profile, state.profile ? state.intensity : 0, state.overrides, { allowFlicker: gate });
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
  $('reset-group').hidden = !profile;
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
  state.profile = profile;
  state.profileName = name;
  state.overrides = {};
  $('flash-ok').checked = false;
  $('flash-gate').hidden = !needsFlashBox(current());
  buildControls();
  scheduleDraw();
}

// ---- loading things ----

async function loadPicture(blob) {
  const mine = ++state.pictureSeq;
  let image;
  try {
    image = await decodePicture(blob);
  } catch {
    if (mine === state.pictureSeq) showMessage('This file could not be read as a picture.', 'picture');
    return;
  }
  if (mine !== state.pictureSeq) return; // a later picture was chosen while this one was being read
  state.image = image;
  if (messageFrom === 'picture') showMessage('');
  scheduleDraw();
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
  window.sensorium = api.public;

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
