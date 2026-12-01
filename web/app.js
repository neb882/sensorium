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
  shown: null, // the ImageData on the canvas
};
let api = null;

function showMessage(text) {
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

function draw() {
  const profile = current();
  if (!state.image || !profile) return;
  const gate = needsFlashBox(profile);
  $('flash-gate').hidden = !gate;
  if (gate && !$('flash-ok').checked) {
    showMessage('This profile can flash, so nothing is drawn until you tick the box below.');
    return;
  }
  try {
    updateSliders();
    state.shown = api.renderParsed(state.image, profile, state.profile ? state.intensity : 0, state.overrides, { allowFlicker: gate });
    canvas.dataset.draws = String(Number(canvas.dataset.draws || 0) + 1);
    showMessage('');
  } catch (error) {
    // A refusal is a message on the page. Nothing new is drawn, and nothing goes to the console.
    showMessage(error.message);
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
      slider.step = String((param.high - param.low) / 100);
      slider.value = String(param.default);
      const output = document.createElement('output');
      output.htmlFor = id;
      const does = document.createElement('p');
      does.className = 'does';
      does.textContent = param.does;
      slider.addEventListener('input', () => {
        (state.overrides[place] ??= {})[param.name] = Number(slider.value);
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
  try {
    state.image = await decodePicture(blob);
  } catch {
    showMessage('This file could not be read as a picture.');
    return;
  }
  scheduleDraw();
}

async function adoptProfileText(text, fileName, label) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    showMessage(`${label} is not JSON: ${error.message}`);
    return;
  }
  try {
    adopt(api.parse(data, fileName), label);
    showMessage('');
    return true;
  } catch (error) {
    showMessage(`${label}: ${error.message}`);
    return false;
  }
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
  list.value = '#file';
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

async function start() {
  try {
    const gpu = createGpu(canvas);
    const effects = await (await fetch('effects.json')).json();
    api = createApi({ effects, modules, gpu });
  } catch (error) {
    if (!(error instanceof CannotDraw)) throw error;
    status.textContent = `This browser cannot draw this page: ${error.message}. The page needs WebGL 2 with drawing into floating-point textures.`;
    status.dataset.state = 'cannot-draw';
    return;
  }
  window.sensorium = api.public;

  $('flash-warning').textContent = FLASH_WARNING;
  fillEffectList();
  api.onRegister(() => { fillEffectList(); if (!state.profile) buildControls(); });

  $('picture-file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (file) await loadPicture(file);
  });
  $('profile-file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    if (await adoptProfileText(await file.text(), null, file.name)) showFileEntry(file.name);
  });
  $('profile-list').addEventListener('change', async (event) => {
    const name = event.target.value;
    if (name === '#file') return; // the entry for a file already loaded
    if (!name) { adopt(null, ''); return; }
    try {
      const response = await fetch(`profiles/${encodeURIComponent(name)}.json`);
      if (!response.ok) throw new Error(`the page has no profile named ${name}`);
      await adoptProfileText(await response.text(), name, name);
    } catch (error) {
      showMessage(error.message);
    }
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

start();
