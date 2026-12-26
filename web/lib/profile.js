// Profiles in the page: the checks of `parse_profile` and the values of `EffectUse.values`, both from
// sensorium/profile.py. `docs/PROFILES.md` describes the file. The effects and their parameters come from
// web/effects.json, so this file defines none of them.

import { SETTLE_RANGES } from './settle.js';
import { hearsKey } from './sound/features.js';
import { versionSeed } from './seed.js';

export const FORMAT = 1;
export const CLASSES = ['psychedelic', 'dissociative', 'deliriant', 'test'];
// Where a profile's figures come from.
export const STANDINGS = ['described', 'matched', 'rated', 'guessed'];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// The limits on a wave, copied from sensorium/profile.py (`MIN_PERIOD`, `MAX_PERIOD` and `MAX_WAVES`). The Python
// prints the first two as 2.0 and 600.0, the page as 2 and 600.
export const MIN_PERIOD = 2;
export const MAX_PERIOD = 600;
export const MAX_WAVES = 4;
// What a parameter can follow in the sound (FX-35), and how many it may follow at once: `HEARD` and `MAX_HEARS` of the Python.
export const HEARD = ['level', 'onset', 'low', 'high', 'middle', 'slow'];
// How an entry may shape its feature (FX-56): `SHAPING` of the Python, each key's range, guessed from reply 042.
export const SHAPING = { floor: [0.0, 0.9], fall: [0.0, 3.0], lag: [0.0, 0.5] };
export const MAX_HEARS = 2;
// Versions (PF-02, `docs/PROFILES.md`, "Versions: spreads and choices"): the largest spread of a parameter, and how many
// choices a profile and options a choice may hold. The same figures as `sensorium/profile.py`.
export const MAX_SPREAD = 0.5;
export const MAX_CHOICES = 8;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;

/** A profile that does not hold its shape, or a render that cannot be done. The message says what is wrong. */
export class ProfileError extends Error {}

const isNumber = (value) => typeof value === 'number' && !Number.isNaN(value);
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const quote = (value) => (typeof value === 'string' ? `'${value}'` : JSON.stringify(value));

/** `_points` of the Python: a list of [intensity, value] points with rising intensities from 0 to 1. The values are the caller's to check. */
function checkPoints(raw, where, problems) {
  if (!Array.isArray(raw) || raw.length === 0) {
    problems.push(`${where}: a curve is a list of [intensity, value] points`);
    return null;
  }
  const points = [];
  for (const point of raw) {
    if (!(Array.isArray(point) && point.length === 2 && isNumber(point[0]) && isNumber(point[1]))) {
      problems.push(`${where}: ${JSON.stringify(point)} is not an [intensity, value] pair of numbers`);
      return null;
    }
    points.push([point[0], point[1]]);
  }
  const xs = points.map(([x]) => x);
  if (xs.some((x) => !(x >= 0 && x <= 1))) problems.push(`${where}: intensities run from 0 to 1`);
  if (xs.some((x, i) => i > 0 && x <= xs[i - 1])) problems.push(`${where}: intensities must rise from point to point`);
  return points;
}

/** `_curve` of the Python. */
function checkCurve(raw, where, param, problems, noun = 'picture') {
  const points = checkPoints(raw, where, problems);
  if (points === null) return null;
  for (const [, y] of points) {
    if (!(param.low <= y && y <= param.high)) problems.push(`${where}: ${y} is outside ${param.low} to ${param.high}`);
  }
  if (param.strength && points[0][1] !== param.default) {
    problems.push(
      `${where}: a strength parameter starts at its default (${param.default}), so that intensity 0 leaves the ${noun} unchanged`,
    );
  }
  return points;
}

/** `_wave` of the Python. Returns {period, depth, phase}, or null when the wave could not be read. */
function checkWave(raw, where, param, problems, noun = 'picture') {
  if (!isObject(raw)) {
    problems.push(`${where}: a wave is an object with period, depth and optionally phase`);
    return null;
  }
  for (const key of Object.keys(raw).filter((k) => !['period', 'depth', 'phase'].includes(k)).sort()) problems.push(`${where}: unknown key ${quote(key)}`);
  for (const key of ['period', 'depth']) {
    if (!(key in raw)) problems.push(`${where}: missing key ${quote(key)}`);
  }
  let period = null;
  let depth = null;
  let phase = 0;
  if ('period' in raw) {
    if (!isNumber(raw.period)) problems.push(`${where}.period: ${quote(raw.period)} is not a number`);
    else if (!(MIN_PERIOD <= raw.period && raw.period <= MAX_PERIOD)) problems.push(`${where}.period: ${raw.period} is outside ${MIN_PERIOD} to ${MAX_PERIOD} seconds`);
    else period = raw.period;
  }
  if ('depth' in raw) {
    depth = checkPoints(raw.depth, `${where}.depth`, problems);
    if (depth !== null) {
      const width = param.high - param.low;
      for (const [, y] of depth) {
        if (!(y >= 0 && y <= width)) problems.push(`${where}.depth: ${y} is outside 0 to ${width}, the width of the parameter's range`);
      }
      if (param.strength && depth[0][1] !== 0) {
        problems.push(`${where}.depth: a strength parameter's depth starts at 0, so that intensity 0 leaves the ${noun} unchanged`);
      }
    }
  }
  if ('phase' in raw) {
    if (!isNumber(raw.phase)) problems.push(`${where}.phase: ${quote(raw.phase)} is not a number`);
    else if (!(raw.phase >= 0 && raw.phase < 1)) problems.push(`${where}.phase: ${raw.phase} is outside 0 up to but not including 1`);
    else phase = raw.phase;
  }
  if (period === null || depth === null) return null;
  return { period, depth, phase };
}

/** `_waves` of the Python. */
function checkWaves(raw, where, param, problems, noun = 'picture') {
  if (param.steady) problems.push(`${where}: ${param.name} is steady (the effect multiplies it by time), so it takes no wave`);
  if (!Array.isArray(raw) || raw.length === 0) {
    problems.push(`${where}: waves is a list of one to ${MAX_WAVES} waves`);
    return [];
  }
  if (raw.length > MAX_WAVES) problems.push(`${where}: ${raw.length} waves; at most ${MAX_WAVES}`);
  return raw.map((item, n) => checkWave(item, `${where}[${n}]`, param, problems, noun)).filter((wave) => wave !== null);
}

/** `_hear` of the Python. Returns {feature, depth}, or null when the entry could not be read. */
function checkHear(raw, where, param, problems, noun = 'picture') {
  if (!isObject(raw)) {
    problems.push(`${where}: a hears entry is an object with feature and depth`);
    return null;
  }
  for (const key of Object.keys(raw).filter((k) => !['feature', 'depth', ...Object.keys(SHAPING)].includes(k)).sort()) problems.push(`${where}: unknown key ${quote(key)}`);
  const shaping = { floor: 0.0, fall: 0.0, lag: 0.0 };
  for (const [key, [low, high]] of Object.entries(SHAPING)) {
    if (!(key in raw)) continue;
    if (isNumber(raw[key]) && raw[key] >= low && raw[key] <= high) shaping[key] = raw[key];
    else problems.push(`${where}.${key}: must be a number${key === 'floor' ? '' : ' of seconds'} from ${low} to ${high}`);
  }
  for (const key of ['feature', 'depth']) {
    if (!(key in raw)) problems.push(`${where}: missing key ${quote(key)}`);
  }
  let feature = null;
  let depth = null;
  if ('feature' in raw) {
    if (HEARD.includes(raw.feature)) feature = raw.feature;
    else problems.push(`${where}.feature: ${quote(raw.feature)} is not one of ${HEARD.join(', ')}`);
  }
  if ('depth' in raw) {
    depth = checkPoints(raw.depth, `${where}.depth`, problems);
    if (depth !== null) {
      const width = param.high - param.low;
      for (const [, y] of depth) {
        if (!(y >= -width && y <= width)) problems.push(`${where}.depth: ${y} is outside ${-width} to ${width}, the width of the parameter's range either way`);
      }
      if (param.strength && depth[0][1] !== 0) {
        problems.push(`${where}.depth: a strength parameter's depth starts at 0, so that intensity 0 leaves the ${noun} unchanged`);
      }
    }
  }
  if (feature === null || depth === null) return null;
  return { feature, depth, ...shaping, shaping: Object.keys(SHAPING).some((key) => key in raw) };
}

/** `_hears` of the Python. */
function checkHears(raw, where, param, problems, noun = 'picture') {
  if (noun !== 'picture') {
    problems.push(`${where}: only a picture parameter hears the sound`);
    return [];
  }
  if (param.steady) problems.push(`${where}: ${param.name} is steady (the effect multiplies it by time), so it hears nothing`);
  if (!Array.isArray(raw) || raw.length === 0) {
    problems.push(`${where}: hears is a list of one to ${MAX_HEARS} entries`);
    return [];
  }
  if (raw.length > MAX_HEARS) problems.push(`${where}: ${raw.length} entries; at most ${MAX_HEARS}`);
  return raw.map((item, n) => checkHear(item, `${where}[${n}]`, param, problems, noun)).filter((one) => one !== null);
}

/**
 * AU-23: the names a sound parameter's `places` may give a factor to: the places of `geometry`'s stays at the top (its `WHOS`,
 * effects/geometry.js, with spaces made `-`) and its kinds of change (`CHANGES`). The Python's loader holds the same list
 * (`PLACE_NAMES`), and the page's tests hold this one to geometry's.
 */
export const PLACE_NAMES = ['wheel', 'being', 'hall', 'being-over-hall', 'chamber', 'flare', 'black', 'dissolve'];

/** AU-23: the largest factor of a place or a change (guessed). */
export const MAX_PLACE_FACTOR = 4;

/** A value in a refusal of `places`, as the Python's loader writes it (`_shown`). */
const shown = (value) => {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
};

/** `_places` of the Python (AU-23): a sound parameter's `places`, an object of a factor from 0 to 4 for each place or change it names. */
function checkPlaces(raw, where, problems, noun = 'picture') {
  if (noun !== 'sound') {
    problems.push(`${where}: places is for a parameter of a sound entry`);
    return {};
  }
  if (!isObject(raw)) {
    problems.push(`${where}: places is an object of a factor for each place or change it names`);
    return {};
  }
  const out = {};
  for (const [name, factor] of Object.entries(raw)) {
    if (!PLACE_NAMES.includes(name)) {
      problems.push(`${where}: ${shown(name)} is not a place or a change; the names are ${PLACE_NAMES.join(', ')}`);
      continue;
    }
    if (!(isNumber(factor) && factor >= 0 && factor <= MAX_PLACE_FACTOR)) {
      problems.push(`${where}: the factor for ${shown(name)} is a number from 0 to ${MAX_PLACE_FACTOR}, not ${shown(factor)}`);
      continue;
    }
    out[name] = factor;
  }
  return out;
}

/** `_param` of the Python: a parameter's entry is a curve, or an object of a curve with waves, hears, places (AU-23) or more. Returns {curve, waves, hears, places}. */
function checkParam(raw, where, param, problems, noun = 'picture') {
  if (!isObject(raw)) return { curve: checkCurve(raw, where, param, problems, noun), waves: [], hears: [], places: {} };
  for (const key of Object.keys(raw).filter((k) => !['curve', 'waves', 'hears', 'spread', 'places'].includes(k)).sort()) problems.push(`${where}: unknown key ${quote(key)}`);
  // PF-02: how far the curve may be scaled from one version to the next. A parsed profile draws the first version, so the
  // spread is only checked here; `versionedWith` applies it.
  if ('spread' in raw && !(isNumber(raw.spread) && raw.spread > 0 && raw.spread <= MAX_SPREAD)) problems.push(`${where}.spread: must be a number above 0 and at most ${MAX_SPREAD}`);
  if (!('curve' in raw)) problems.push(`${where}: missing key 'curve'`);
  const curve = 'curve' in raw ? checkCurve(raw.curve, `${where}.curve`, param, problems, noun) : null;
  const waves = 'waves' in raw ? checkWaves(raw.waves, `${where}.waves`, param, problems, noun) : [];
  const hears = 'hears' in raw ? checkHears(raw.hears, `${where}.hears`, param, problems, noun) : [];
  const places = 'places' in raw ? checkPlaces(raw.places, `${where}.places`, problems, noun) : {};
  return { curve, waves, hears, places };
}

/**
 * The parameters of a sound effect that the page does not make yet, by effect, each with what it would do in words. A
 * profile that sets one above 0 at any intensity (by a point of its curve or of a wave's depth) is refused, as one that
 * names an effect the page lacks is; at 0 the parameter does nothing, and the page leaves it out of its sliders.
 * [AU-08 made phrases from recorded readings in the Python and the page did not play them; AU-12 ported them, so the
 * list is empty. It stays, with its refusal, for the next parameter the Python gets before the page does.]
 */
export const SOUND_PARAMS_LACKING = {};

/** Whether the page has a slider for this parameter of this sound effect. */
export function soundParamInPage(effectName, paramName) {
  return !(SOUND_PARAMS_LACKING[effectName] && paramName in SOUND_PARAMS_LACKING[effectName]);
}

/**
 * The entries of one list of a profile (`effects` or `sound`), checked and built: `_entries` of the Python. `label` is
 * the list's key, `byName` the effects it may name, `noun` what intensity 0 leaves unchanged and `kind` what the
 * entries are. `inPage` says whether the page has a module for an effect. `lacks` names parameters the page does not
 * make yet (`SOUND_PARAMS_LACKING`, none now).
 */
function checkEntries(rawList, label, byName, noun, kind, problems, inPage = () => true, lacks = {}) {
  const uses = [];
  rawList.forEach((raw, position) => {
    let where = `${label}[${position}]`;
    if (!isObject(raw)) {
      problems.push(`${where}: must be an object`);
      return;
    }
    for (const key of Object.keys(raw).filter((k) => !['effect', 'standing', 'source', 'params'].includes(k)).sort()) {
      problems.push(`${where}: unknown key ${quote(key)}`);
    }
    const effect = typeof raw.effect === 'string' ? byName.get(raw.effect) : undefined;
    if (!effect) {
      problems.push(`${where}: no ${kind} named ${quote(raw.effect)}`);
      return;
    }
    where = `${where} (${effect.name})`;
    if (!inPage(effect.name)) {
      problems.push(`${where}: the page does not have ${effect.name} yet, so it cannot draw this profile`);
      return;
    }
    if (!STANDINGS.includes(raw.standing)) problems.push(`${where}: standing must be one of ${STANDINGS.join(', ')}`);
    if (!(typeof raw.source === 'string' && raw.source.trim())) problems.push(`${where}: source must say where the figures come from`);
    const params = new Map(effect.params.map((p) => [p.name, p]));
    const curves = {};
    const waves = {};
    const hears = {};
    const places = {};
    let rawParams = raw.params;
    if (!isObject(rawParams)) {
      problems.push(`${where}: params must be an object`);
      rawParams = {};
    }
    for (const [key, rawCurve] of Object.entries(rawParams)) {
      if (!params.has(key)) {
        problems.push(`${where}: no parameter named ${quote(key)}`);
        continue;
      }
      const { curve, waves: these, hears: heard, places: factors } = checkParam(rawCurve, `${where}.${key}`, params.get(key), problems, noun);
      const lacking = lacks[effect.name]?.[key];
      if (lacking && curve && (curve.some(([, y]) => y > 0) || these.some((wave) => wave.depth.some(([, y]) => y > 0)))) {
        problems.push(`${where}.${key}: the page does not play ${lacking} yet, so it cannot play this profile's sound`);
      }
      if (curve) {
        curves[key] = curve;
        if (these.length) waves[key] = these;
        if (heard.length) hears[key] = heard;
        if (Object.keys(factors).length) places[key] = factors;
      }
    }
    uses.push({ effect, standing: raw.standing, source: raw.source, curves, waves, hears, places });
  });
  return uses;
}

/**
 * Checks a profile's parsed JSON and builds it. `catalogue` is the list read from web/effects.json, plus any
 * effect added with `register`. `inPage` says whether the page has a module for an effect. `fileName` is the
 * file's name without `.json`, if the profile came from a file the page knows the name of.
 * Every problem found is listed in the one message, as the Python loader does.
 *
 * `soundCatalogue` is the list read from web/sound-effects.json. Given it, the entries of a `sound` list are checked
 * as the Python loader checks them and built into `sound`; without it they are taken and ignored, and `sound` is
 * empty. A sound parameter the page does not make yet (`SOUND_PARAMS_LACKING`) set above 0 is refused, though the
 * Python takes it. A `sound` that is not a list is refused either way.
 */
export function parseProfile(data, catalogue, inPage = () => true, fileName = null, soundCatalogue = null) {
  const problems = [];
  if (!isObject(data)) throw new ProfileError('a profile is a JSON object');
  const known = ['format', 'name', 'class', 'about', 'effects'];
  // `sound` (order AU-02a), `comedown` (WB-40), `closed` (FX-47), `comeup` (WB-47), `settle` (FX-51), `opens` (WB-69) and
  // `choices` (PF-02) are allowed and not needed.
  const allowed = [...known, 'sound', 'comedown', 'closed', 'comeup', 'settle', 'opens', 'choices'];
  for (const key of Object.keys(data).filter((k) => !allowed.includes(k)).sort()) problems.push(`unknown key ${quote(key)}`);
  for (const key of known.filter((k) => !(k in data)).sort()) problems.push(`missing key ${quote(key)}`);
  if (problems.length) throw new ProfileError(problems.join('; '));
  const context = { catalogue, inPage, fileName, soundCatalogue };
  const built = checkBody(data, context, problems);
  if ('choices' in data) checkChoices(data, context, problems);
  if (problems.length) throw new ProfileError(problems.join('; '));
  return built;
}

/** Every check of a profile but its top-level keys and its `choices`, with the problems found pushed onto `problems`. */
function checkBody(data, { catalogue, inPage, fileName, soundCatalogue }, problems) {
  if (data.format !== FORMAT) problems.push(`format is ${JSON.stringify(data.format)}; this page reads format ${FORMAT}`);
  if (!(typeof data.name === 'string' && SLUG.test(data.name))) problems.push('name must be lower-case words joined by hyphens');
  else if (fileName !== null && data.name !== fileName) problems.push(`name ${quote(data.name)} does not match the file's name ${quote(fileName)}`);
  if (!CLASSES.includes(data.class)) problems.push(`class must be one of ${CLASSES.join(', ')}`);
  if (!(typeof data.about === 'string' && data.about.trim())) problems.push('about must say what the profile is');
  // As the Python loader does, "effects must be a list" does not stop the reading: `sound` is still checked after it.
  if (!Array.isArray(data.effects)) problems.push('effects must be a list');

  const byName = new Map(catalogue.map((entry) => [entry.name, entry]));
  const uses = checkEntries(Array.isArray(data.effects) ? data.effects : [], 'effects', byName, 'picture', 'effect', problems, inPage);
  let sound = [];
  if ('sound' in data && !Array.isArray(data.sound)) problems.push('sound must be a list');
  else if (Array.isArray(data.sound) && soundCatalogue !== null) {
    sound = checkEntries(data.sound, 'sound', new Map(soundCatalogue.map((entry) => [entry.name, entry])), 'sound', 'sound effect', problems, () => true, SOUND_PARAMS_LACKING);
  }
  const comedown = 'comedown' in data ? checkComedown(data.comedown, problems) : null;
  const closed = 'closed' in data ? checkClosed(data.closed, byName, inPage, problems, soundCatalogue) : null;
  const comeup = 'comeup' in data ? checkComeup(data.comeup, problems) : null;
  const settle = 'settle' in data ? checkSettle(data.settle, problems) : null;
  const opens = 'opens' in data ? checkOpens(data.opens, problems) : OPENS;
  return { name: data.name, class: data.class, about: data.about, effects: uses, sound, comedown, closed, comeup, settle, opens };
}

// ---- versions: spreads and choices (PF-02) ----

const LISTS = ['effects', 'sound', 'closed'];
const clone = (value) => JSON.parse(JSON.stringify(value));

/** The raw entries of one of a profile's lists, by the name a `set` gives it: `effects`, `sound` or `closed` (`closed.effects`). */
function rawListOf(data, list) {
  const entries = list === 'effects' ? data.effects : list === 'sound' ? data.sound : data.closed?.effects;
  return Array.isArray(entries) ? entries : [];
}

/** The parameters of the effect `name` in one of the lists, or null where the page does not know them. */
function paramsOf(context, list, name) {
  const catalogue = list === 'sound' ? context.soundCatalogue : context.catalogue;
  return catalogue?.find((entry) => entry.name === name)?.params ?? null;
}

/**
 * One option's `set`, checked (`_set` of the Python): a list of `{ list, place, effect, param, value, key, n }`, or null where any
 * entry is wrong (each fault pushed onto `problems`).
 */
function checkSet(raw, where, data, context, problems) {
  if (!Array.isArray(raw)) {
    problems.push(`${where}.set: must be a list`);
    return null;
  }
  let good = true;
  const seen = new Set();
  const out = [];
  raw.forEach((entry, n) => {
    const at = `${where}.set[${n}]`;
    if (!isObject(entry)) {
      problems.push(`${at}: must be an object with "effect", "param" and "value", and optionally "list"`);
      good = false;
      return;
    }
    const unknown = Object.keys(entry).filter((k) => !['list', 'effect', 'param', 'value'].includes(k)).sort();
    const missing = ['effect', 'param', 'value'].filter((k) => !(k in entry));
    for (const key of unknown) problems.push(`${at}: unknown key ${quote(key)}`);
    for (const key of missing) problems.push(`${at}: missing key ${quote(key)}`);
    if (unknown.length || missing.length) {
      good = false;
      return;
    }
    const list = 'list' in entry ? entry.list : 'effects';
    if (!LISTS.includes(list)) {
      problems.push(`${at}.list: must be one of ${LISTS.join(', ')}`);
      good = false;
      return;
    }
    if (list === 'closed' && !('closed' in data)) {
      problems.push(`${at}.list: the profile has no closed`);
      good = false;
      return;
    }
    const label = list === 'closed' ? 'closed.effects' : list;
    const place = typeof entry.effect === 'string' ? rawListOf(data, list).findIndex((one) => isObject(one) && one.effect === entry.effect) : -1;
    if (place < 0) {
      problems.push(`${at}.effect: ${label} has no entry named ${quote(entry.effect)}`);
      good = false;
      return;
    }
    const params = paramsOf(context, list, entry.effect);
    if (typeof entry.param !== 'string' || (params !== null && !params.some((p) => p.name === entry.param))) {
      problems.push(`${at}.param: ${entry.effect} has no parameter named ${quote(entry.param)}`);
      good = false;
      return;
    }
    const key = `${list} ${entry.effect}.${entry.param}`;
    if (seen.has(key)) {
      problems.push(`${at}: this option sets ${key} twice`);
      good = false;
      return;
    }
    seen.add(key);
    out.push({ list, place, effect: entry.effect, param: entry.param, value: entry.value, key, n });
  });
  return good ? out : null;
}

/** The raw profile with an option's checked `set` written in and no `choices`: a copy, the data left as it was. */
function withSet(data, entries) {
  const out = clone(data);
  delete out.choices;
  for (const { list, place, param, value } of entries) {
    const entry = rawListOf(out, list)[place];
    if (isObject(entry.params)) entry.params[param] = clone(value);
    else entry.params = { [param]: clone(value) };
  }
  return out;
}

/**
 * `_choices` of the Python: the profile's `choices`, checked. Each option with a `set` is checked as a profile is, with its
 * `set` written in: a fault found there that the profile as written does not have is reported with `choices[k].options[j]: `
 * before it. The same refusals in the same words, none repeating a number given.
 */
function checkChoices(data, context, problems) {
  const raw = data.choices;
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_CHOICES) {
    problems.push(`choices: must be a list of 1 to ${MAX_CHOICES} choices`);
    return;
  }
  const written = new Set(problems); // the faults of the profile as written, which an option is not blamed for
  const names = new Set();
  const setBy = new Map(); // what an earlier choice sets, to the place of that choice
  raw.forEach((choice, k) => {
    const at = `choices[${k}]`;
    if (!isObject(choice)) {
      problems.push(`${at}: must be an object with "name" and "options"`);
      return;
    }
    for (const key of Object.keys(choice).filter((key) => !['name', 'options'].includes(key)).sort()) problems.push(`${at}: unknown key ${quote(key)}`);
    if (!(typeof choice.name === 'string' && choice.name.trim())) problems.push(`${at}.name: must be a string that is not empty`);
    else if (names.has(choice.name)) problems.push(`${at}.name: an earlier choice has this name`);
    else names.add(choice.name);
    const options = choice.options;
    if (!Array.isArray(options) || options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
      problems.push(`${at}.options: must be a list of ${MIN_OPTIONS} to ${MAX_OPTIONS} options`);
      return;
    }
    const optionNames = new Set();
    const mine = new Set();
    let sum = 0;
    let shares = true;
    options.forEach((option, j) => {
      const where = `${at}.options[${j}]`;
      if (!isObject(option)) {
        problems.push(`${where}: must be an object with "name", "share" and optionally "set"`);
        shares = false;
        return;
      }
      for (const key of Object.keys(option).filter((key) => !['name', 'share', 'set'].includes(key)).sort()) problems.push(`${where}: unknown key ${quote(key)}`);
      if (!(typeof option.name === 'string' && option.name.trim())) problems.push(`${where}.name: must be a string that is not empty`);
      else if (optionNames.has(option.name)) problems.push(`${where}.name: an earlier option of this choice has this name`);
      else optionNames.add(option.name);
      if (isNumber(option.share) && option.share > 0) sum += option.share;
      else {
        problems.push(`${where}.share: must be a number above 0`);
        shares = false;
      }
      if (!('set' in option)) return;
      if (j === 0) {
        problems.push(`${where}: the first option is the profile as written, so it has no set`);
        return;
      }
      const entries = checkSet(option.set, where, data, context, problems);
      if (entries === null) return;
      for (const entry of entries) {
        if (setBy.has(entry.key)) problems.push(`${where}.set[${entry.n}]: ${entry.key} is set by choices[${setBy.get(entry.key)}] too`);
        mine.add(entry.key);
      }
      const found = [];
      checkBody(withSet(data, entries), context, found);
      for (const fault of found) if (!written.has(fault)) problems.push(`${where}: ${fault}`);
    });
    if (shares && Math.abs(sum - 1) > 1e-6) problems.push(`${at}.options: the shares must sum to 1`);
    for (const key of mine) setBy.set(key, k);
  });
}

/**
 * One version of a profile (PF-02), from its raw data: `{ profile, taken, factors }`. `profile` is raw data with no `choices`
 * and no `spread` left in it, an ordinary profile; `taken` is `[{ choice, option }]`, the option each choice took; `factors` is
 * `[{ list, place, effect, param, factor }]`, the factor each spread scaled its curve by. The other arguments are
 * `parseProfile`'s, which checks the data first (and refuses what it refuses), and which give a parameter's range.
 *
 * A choice takes its option by `versionSeed(version, k, 'choice ' + name)` over 2**31, walked along the shares in order (the
 * last option takes what is left). A spread scales every value of its curve by `1 + spread * u`, `u` being
 * `2 * versionSeed(version, place, 'spread ' + list + ' ' + effect + ' ' + param) / 2**31 - 1`, held to the parameter's range.
 * Choices are settled first, so an option's value may carry its own spread. Version 0 takes the first option of every choice
 * and the factor 1 for every spread: the profile as written.
 */
export function versionedWith(data, version, catalogue, inPage = () => true, fileName = null, soundCatalogue = null) {
  parseProfile(data, catalogue, inPage, fileName, soundCatalogue);
  if (!(Number.isInteger(version) && version >= 0 && version < 2 ** 31)) {
    throw new ProfileError(`version is a whole number from 0 to ${2 ** 31 - 1}, not ${JSON.stringify(version)}`);
  }
  const context = { catalogue, soundCatalogue };
  let profile = clone(data);
  delete profile.choices;
  const taken = [];
  (data.choices ?? []).forEach((choice, k) => {
    let j = 0;
    if (version !== 0) {
      const r = versionSeed(version, k, `choice ${choice.name}`) / 2 ** 31;
      let sum = 0;
      j = choice.options.length - 1;
      for (let i = 0; i < choice.options.length - 1; i += 1) {
        sum += choice.options[i].share;
        if (r < sum) {
          j = i;
          break;
        }
      }
    }
    const option = choice.options[j];
    taken.push({ choice: choice.name, option: option.name });
    if (option.set) {
      const entries = option.set.map((entry) => {
        const list = entry.list ?? 'effects';
        return { list, place: rawListOf(profile, list).findIndex((one) => one.effect === entry.effect), param: entry.param, value: entry.value };
      });
      profile = withSet(profile, entries);
    }
  });
  const factors = [];
  for (const list of LISTS) {
    rawListOf(profile, list).forEach((entry, place) => {
      if (!isObject(entry.params)) return;
      for (const [name, value] of Object.entries(entry.params)) {
        if (!(isObject(value) && 'spread' in value)) continue;
        const factor = version === 0 ? 1 : 1 + value.spread * ((2 * versionSeed(version, place, `spread ${list} ${entry.effect} ${name}`)) / 2 ** 31 - 1);
        const param = paramsOf(context, list, entry.effect)?.find((p) => p.name === name);
        const hold = (y) => (param ? Math.min(Math.max(y, param.low), param.high) : y);
        const scaled = { ...value };
        delete scaled.spread;
        if (factor !== 1) scaled.curve = value.curve.map(([x, y]) => [x, hold(y * factor)]);
        entry.params[name] = scaled;
        factors.push({ list, place, effect: entry.effect, param: name, factor });
      }
    });
  }
  return { profile, taken, factors };
}

/**
 * The part of `taken` that tells a visitor something (FX-110): a choice is left out where every effect that any of its options
 * sets is off at every level of the version as dealt, since the option it took then changes nothing. `data` is the raw profile
 * and `parsed` its version, parsed. An effect is off at every level where each of its strength parameters stays at its default,
 * with no wave and nothing it hears; one with no strength parameter is never off.
 */
export function tellingChoices(data, parsed, taken) {
  const still = (use, { name, default: rest }) => (use.curves[name] ?? []).every(([, y]) => y === rest)
    && (use.waves[name] ?? []).every((wave) => wave.depth.every(([, y]) => y === 0)) && !(use.hears[name] ?? []).length;
  const off = (use) => { const strengths = use.effect.params.filter((p) => p.strength); return strengths.length > 0 && strengths.every((p) => still(use, p)); };
  const usesOf = (list) => (list === 'closed' ? parsed.closed?.effects : parsed[list]) ?? [];
  return taken.filter(({ choice }) => {
    const sets = data.choices.find((one) => one.name === choice).options.flatMap((option) => option.set ?? []);
    return !sets.length || sets.some(({ list = 'effects', effect }) => usesOf(list).some((use) => use.effect.name === effect && !off(use)));
  });
}

/** `versionedWith(...).profile`: one version of a profile, as raw data with no `choices` and no `spread`. */
export function versioned(data, version, catalogue, inPage = () => true, fileName = null, soundCatalogue = null) {
  return versionedWith(data, version, catalogue, inPage, fileName, soundCatalogue).profile;
}

// Closed eyes (FX-47): the range of the field's grey behind the eyelids (sRGB-encoded) and of `arrive` in seconds, and what each
// is when left out. The same numbers as LIGHT_RANGE, ARRIVE_RANGE, LIGHT and ARRIVE in sensorium/profile.py. Guessed.
export const CLOSED_LIGHT_RANGE = [0, 0.25];
export const CLOSED_ARRIVE_RANGE = [0, 5];
export const CLOSED_LIGHT = 0.03;
export const CLOSED_ARRIVE = 0.6;
// WB-50: the range of `linger` in seconds, and what it is when left out. The same numbers as LINGER_RANGE and LINGER in
// sensorium/profile.py. Guessed.
export const CLOSED_LINGER_RANGE = [0, 5];
export const CLOSED_LINGER = 0;

/**
 * `_closed` of the Python (FX-47): the profile's `closed`, checked, as `{ effects, sound, light, arrive, linger }`, or null.
 * `effects` is a list in the shape of the profile's own, `sound` (AU-28) one in the shape of its `sound`, with no spread in it, `light` a number or a curve over intensity from 0 to 0.25 (a curve as `[[x, y], ...]`),
 * and `arrive` and `linger` (WB-50) numbers of seconds from 0 to 5. The same refusals in the same words, none repeating a value
 * given.
 */
function checkClosed(raw, byName, inPage, problems, soundCatalogue = null) {
  if (!isObject(raw)) {
    problems.push('closed: must be an object with "effects", and optionally "sound", "light", "arrive" and "linger"');
    return null;
  }
  for (const key of Object.keys(raw).filter((k) => !['effects', 'sound', 'light', 'arrive', 'linger'].includes(k)).sort()) problems.push(`closed: unknown key ${quote(key)}`);
  let effects = [];
  if (!('effects' in raw)) problems.push("closed: missing key 'effects'");
  else if (!Array.isArray(raw.effects)) problems.push('closed.effects: must be a list');
  else effects = checkEntries(raw.effects, 'closed.effects', byName, 'picture', 'effect', problems, inPage);
  let sound = [];
  if ('sound' in raw && !Array.isArray(raw.sound)) problems.push('closed.sound: must be a list');
  else if (Array.isArray(raw.sound) && soundCatalogue !== null) {
    sound = checkEntries(raw.sound, 'closed.sound', new Map(soundCatalogue.map((entry) => [entry.name, entry])), 'sound', 'sound effect', problems, () => true, SOUND_PARAMS_LACKING);
    checkNoSpread(raw.sound, 'closed.sound', problems);
  }
  const [low, high] = CLOSED_LIGHT_RANGE;
  let light = CLOSED_LIGHT;
  if ('light' in raw) {
    if (Array.isArray(raw.light)) {
      const before = problems.length;
      const points = checkPoints(raw.light, 'closed.light', problems);
      if (points && points.some(([, y]) => !(y >= low && y <= high))) problems.push(`closed.light: a grey runs from ${low} to ${high}`);
      light = points && problems.length === before ? points : null;
    } else if (!(isNumber(raw.light) && raw.light >= low && raw.light <= high)) {
      problems.push(`closed.light: must be a number from ${low} to ${high}, or a curve of such numbers over intensity`);
    } else {
      light = raw.light;
    }
  }
  const [least, most] = CLOSED_ARRIVE_RANGE;
  let arrive = CLOSED_ARRIVE;
  if ('arrive' in raw) {
    if (!(isNumber(raw.arrive) && raw.arrive >= least && raw.arrive <= most)) problems.push(`closed.arrive: must be a number of seconds from ${least} to ${most}`);
    else arrive = raw.arrive;
  }
  const [shortest, longest] = CLOSED_LINGER_RANGE;
  let linger = CLOSED_LINGER;
  if ('linger' in raw) {
    if (!(isNumber(raw.linger) && raw.linger >= shortest && raw.linger <= longest)) problems.push(`closed.linger: must be a number of seconds from ${shortest} to ${longest}`);
    else linger = raw.linger;
  }
  return { effects, sound, light, arrive, linger };
}

/** `_no_spread` of the Python (AU-28): a spread in a list that no version reaches is refused, since it would do nothing and say nothing. */
function checkNoSpread(rawList, label, problems) {
  rawList.forEach((raw, position) => {
    if (!isObject(raw) || !isObject(raw.params)) return;
    for (const [key, value] of Object.entries(raw.params)) {
      if (isObject(value) && 'spread' in value) problems.push(`${label}[${position}] (${raw.effect}).${key}.spread: the versions do not reach this list, so a spread here does nothing`);
    }
  });
}

/** The field's grey behind the eyelids at this intensity (FX-47): the profile's `closed.light`, a number or a curve, or 0.03. */
export function closedLight(profile, intensity) {
  const light = profile?.closed?.light;
  if (light === undefined || light === null) return CLOSED_LIGHT;
  return Array.isArray(light) ? interpolate(intensity, light) : light;
}

/**
 * One object of parameter values for each effect of the profile's `closed.effects` (FX-47), made as `profileValues` makes them,
 * from the same arguments (no sliders move them): an empty list for a profile with no `closed`.
 */
export function closedValues(profile, intensity, seconds = 0, hold = null, heard = null) {
  if (!profile?.closed) return [];
  if (!(typeof intensity === 'number' && intensity >= 0 && intensity <= 1)) throw new ProfileError(`intensity runs from 0 to 1, not ${intensity}`);
  checkSeconds(seconds);
  return profile.closed.effects.map((use) => valuesOf(use, intensity, {}, seconds, hold, heard));
}

/**
 * `_comedown` of the Python (WB-40): the profile's `comedown`, checked, as `{ from, dip }`, or null. The same refusals in the
 * same words; no message repeats the value given, since the Python and the page print a number differently.
 */
function checkComedown(raw, problems) {
  const shape = 'comedown: must be an object with "from" and "dip"';
  if (!isObject(raw)) {
    problems.push(shape);
    return null;
  }
  for (const key of Object.keys(raw).filter((k) => !['from', 'dip'].includes(k)).sort()) problems.push(`comedown: unknown key ${quote(key)}`);
  if (!('from' in raw) || !('dip' in raw)) {
    problems.push(shape);
    return null;
  }
  let good = true;
  if (!(isNumber(raw.from) && raw.from > 0 && raw.from < 1)) {
    problems.push('comedown.from: must be a number above 0 and under 1');
    good = false;
  }
  if (!(isNumber(raw.dip) && raw.dip > 0 && raw.dip <= 0.5)) {
    problems.push('comedown.dip: must be a number above 0 and at most 0.5');
    good = false;
  }
  return good ? { from: raw.from, dip: raw.dip } : null;
}

/** Where the slider stands when a profile without `opens` is chosen (WB-69): `OPENS` of the Python. */
const OPENS = 0.5;

/** `_opens` of the Python (WB-69): where the slider stands when the profile is chosen, checked. The same refusal in the same words. */
function checkOpens(raw, problems) {
  if (isNumber(raw) && raw > 0 && raw <= 1) return raw;
  problems.push('opens: must be a number above 0 and at most 1');
  return OPENS;
}

/**
 * `_comeup` of the Python (WB-47): the profile's `comeup`, checked, as `{ from, to, share }`, or null. The same refusals in the
 * same words, none repeating the value given.
 */
function checkComeup(raw, problems) {
  const shape = 'comeup: must be an object with "from", "to" and "share"';
  if (!isObject(raw)) {
    problems.push(shape);
    return null;
  }
  for (const key of Object.keys(raw).filter((k) => !['from', 'to', 'share'].includes(k)).sort()) problems.push(`comeup: unknown key ${quote(key)}`);
  if (!('from' in raw) || !('to' in raw) || !('share' in raw)) {
    problems.push(shape);
    return null;
  }
  const { from, to, share } = raw;
  let good = true;
  if (!(isNumber(from) && from > 0 && (!isNumber(to) || from < to))) {
    problems.push('comeup.from: must be a number above 0 and under "to"');
    good = false;
  }
  if (!(isNumber(to) && to <= 1 && (!isNumber(from) || to > from))) {
    problems.push('comeup.to: must be a number above "from" and at most 1');
    good = false;
  }
  if (!(isNumber(share) && share > 0 && share < 1)) {
    problems.push('comeup.share: must be a number above 0 and under 1');
    good = false;
  }
  return good ? { from, to, share } : null;
}

/**
 * `_settle` of the Python (FX-51): the profile's `settle`, checked, as `{ build, floor, swell, period }`, or null. Each key is
 * needed and none other is taken; the ranges are SETTLE_RANGES of lib/settle.js. The same refusals in the same words.
 */
function checkSettle(raw, problems) {
  if (!isObject(raw)) {
    problems.push('settle: must be an object');
    return null;
  }
  const keys = Object.keys(SETTLE_RANGES);
  let good = true;
  for (const key of keys.filter((k) => !(k in raw)).sort()) {
    problems.push(`settle: missing key ${quote(key)}`);
    good = false;
  }
  for (const key of Object.keys(raw).filter((k) => !keys.includes(k)).sort()) {
    problems.push(`settle: unknown key ${quote(key)}`);
    good = false;
  }
  for (const [key, [low, high]] of Object.entries(SETTLE_RANGES)) {
    if (key in raw && !(isNumber(raw[key]) && raw[key] >= low && raw[key] <= high)) {
      problems.push(`settle.${key}: must be a number from ${low} to ${high}`);
      good = false;
    }
  }
  return good ? { build: raw.build, floor: raw.floor, swell: raw.swell, period: raw.period } : null;
}

/** What `numpy.interp` gives: the first value below the curve, the last above it, a straight line between. */
export function interpolate(x, curve) {
  if (x <= curve[0][0]) return curve[0][1];
  const last = curve[curve.length - 1];
  if (x >= last[0]) return last[1];
  let j = 0;
  while (curve[j + 1][0] <= x) j += 1;
  const [x0, y0] = curve[j];
  const [x1, y1] = curve[j + 1];
  return ((y1 - y0) / (x1 - x0)) * (x - x0) + y0;
}

/**
 * Each of the effect's parameters at this intensity and this many seconds into the render (`EffectUse.values`).
 * A parameter the profile leaves out is at its default. A parameter with waves is its curve plus each wave's depth,
 * read at the intensity, times the sine of the wave's place in its swing, held to the parameter's range; one without
 * is its curve's value, with nothing added. A steady parameter is read at `hold` (the render's own intensity, under a
 * rise; `null` means `intensity`), as the Python's `hold` is. `fixed` maps a parameter to a value held at every intensity and every time, in place of its curve and
 * its waves. A parameter that hears the sound (FX-35) adds, for each of its `hears`, the depth at the intensity times the
 * feature in `heard` (the features at this frame's time, `heardAt` of lib/sound/features.js given the profile; null is no
 * sound, every feature 0), and is held to its range too. An entry that shapes its feature (FX-56) reads the shaped series,
 * under its key.
 */
export function valuesOf(use, intensity, fixed = {}, seconds = 0, hold = null, heard = null) {
  const out = {};
  for (const param of use.effect.params) {
    if (param.name in fixed) {
      out[param.name] = fixed[param.name];
      continue;
    }
    const curve = use.curves[param.name];
    if (!curve) {
      out[param.name] = param.default;
      continue;
    }
    let value = interpolate(param.steady && hold !== null ? hold : intensity, curve);
    const waves = use.waves?.[param.name];
    if (waves?.length) {
      for (const wave of waves) value += interpolate(intensity, wave.depth) * Math.sin(2.0 * Math.PI * (seconds / wave.period + wave.phase));
    }
    const hears = use.hears?.[param.name];
    if (hears?.length) {
      for (const one of hears) {
        // An entry that shapes its feature (FX-56) reads the shaped series under its key, which `heardAt` gives only when
        // it is handed the profile.
        const feature = heard ? heard[hearsKey(one)] : 0.0;
        if (feature === undefined) throw new Error(`the sound heard holds no ${hearsKey(one)}: heardAt was not handed the profile`);
        value += interpolate(intensity, one.depth) * feature;
      }
    }
    if (waves?.length || hears?.length) value = Math.min(Math.max(value, param.low), param.high);
    out[param.name] = value;
    if (param.steady && param.strength && hold !== null && hold !== intensity) {
      // A steady strength (the march of colour-shifting) is held at the intensity set, so its effect is handed its share
      // as well: its value at the frame's intensity over the held one, 0 to 1. The effect weights what it does by the
      // share, so that a come-down comes back to the input (`EffectUse.values` of the Python).
      const now = interpolate(intensity, curve);
      out[`${param.name}_share`] = value !== 0 ? Math.min(Math.max(now / value, 0.0), 1.0) : 1.0;
    }
  }
  return out;
}

/** Refuses a time that is not a finite number from 0 up. The words are those `render` has always used. */
export function checkSeconds(seconds) {
  if (!(typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0)) throw new ProfileError(`seconds is the frame's time, a number from 0 up, not ${seconds}`);
}

/** `overrides` is {place in the profile: {parameter: value}}. Refuses a place, a parameter or a value that does not exist. */
export function checkOverrides(profile, overrides) {
  const problems = [];
  if (!isObject(overrides)) throw new ProfileError('overrides must be an object from an effect\'s place in the profile to its parameter values');
  const fixed = profile.effects.map(() => ({}));
  for (const [place, wanted] of Object.entries(overrides)) {
    const use = profile.effects[Number(place)];
    if (!/^\d+$/.test(place) || !use) {
      problems.push(`overrides: the profile has no effect at place ${place}`);
      continue;
    }
    if (!isObject(wanted)) {
      problems.push(`overrides[${place}]: must be an object of parameter values`);
      continue;
    }
    for (const [key, value] of Object.entries(wanted)) {
      const param = use.effect.params.find((p) => p.name === key);
      if (!param) problems.push(`overrides[${place}]: ${use.effect.name} has no parameter named ${quote(key)}`);
      else if (!isNumber(value)) problems.push(`overrides[${place}].${key}: ${JSON.stringify(value)} is not a number`);
      else if (!(param.low <= value && value <= param.high)) problems.push(`overrides[${place}].${key}: ${value} is outside ${param.low} to ${param.high}`);
      else fixed[Number(place)][key] = value;
    }
  }
  if (problems.length) throw new ProfileError(problems.join('; '));
  return fixed;
}

/**
 * One object of parameter values for each effect in the profile, in order, at this intensity and this many seconds in. In a
 * come-up (`comeUp`) `intensity` is the frame's own and `hold` the intensity set, which the steady parameters are read at.
 * `heard` is the sound's features at this time (FX-35), or null for none.
 */
export function profileValues(profile, intensity, overrides = {}, seconds = 0, hold = null, heard = null) {
  if (!(typeof intensity === 'number' && intensity >= 0 && intensity <= 1)) {
    throw new ProfileError(`intensity runs from 0 to 1, not ${intensity}`);
  }
  checkSeconds(seconds);
  const fixed = checkOverrides(profile, overrides);
  return profile.effects.map((use, i) => valuesOf(use, intensity, fixed[i], seconds, hold, heard));
}

/**
 * The values of a frame drawn with a profile's `settle` (FX-51, lib/settle.js): every effect of the `effects` list read at
 * `open` (the frame's `now` times the settle's factor) in place of `now`, except an effect named `blinks`, which is read at
 * `now`, so that the blinks and the closed eyes are as they are without it. So is a parameter that says `atNow: true` in its
 * module (DR-23): one that says which of two things stands where, and not how strongly, and that must not swing back as the camera
 * moves. Where `open` is `now` it is `profileValues` at `now`, to the last bit.
 */
export function settledValues(profile, now, open, overrides = {}, seconds = 0, hold = null, heard = null) {
  const values = profileValues(profile, open, overrides, seconds, hold, heard);
  const kept = profile.effects.map(({ effect }) => effect.params.filter((param) => param.atNow || effect.name === 'blinks').map((param) => param.name));
  if (open === now || kept.every((names) => !names.length)) return values;
  const atNow = profileValues(profile, now, overrides, seconds, hold, heard);
  return values.map((value, i) => (profile.effects[i].effect.name === 'blinks' ? atNow[i] : { ...value, ...Object.fromEntries(kept[i].map((name) => [name, atNow[i][name]])) }));
}

/**
 * The intensity of the frame at `seconds` in a come-up of `rise` seconds (`render` of the Python, `--rise`): `intensity` times
 * `s(x) = x * x * (3 - 2 * x)` of `x = seconds / rise`, held at 1 from `rise` on. With no rise, the intensity itself.
 */
export function comeUp(intensity, seconds, rise = 0, comeup = null) {
  return course(intensity, seconds, { rise }, comeup);
}

const smoothstep = (x) => x * x * (3.0 - 2.0 * x);

/** The inverse of the smoothstep by halving (`_sinv` of the Python, WB-47): only `+ - * /` and a compare, so the same bit. */
function sinv(y) {
  let lo = 0.0;
  let hi = 1.0;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2.0;
    if (smoothstep(mid) < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2.0;
}

/**
 * `ua`, `ub`, `Ua` and `Ub` of a profile's `comeup` (WB-47, `{ from, to, share }`) at the intensity set, as `[ua, ub, Ua, Ub]`,
 * or null where the key changes nothing: the intensity set is under `to`, or the stretch already takes its share
 * (`comeup_points` of the Python).
 */
export function comeupPoints(intensity, comeup) {
  if (!(intensity >= comeup.to)) return null;
  const ua = sinv(comeup.from / intensity);
  const ub = comeup.to === intensity ? 1.0 : sinv(comeup.to / intensity);
  if (ub - ua >= comeup.share) return null;
  const rest = 1.0 - comeup.share;
  const bigA = (rest * ua) / (ua + (1.0 - ub));
  return [ua, ub, bigA, bigA + comeup.share];
}

/**
 * The come-up's side at the part `u` of the come-up gone by (`climb` of the Python, WB-47, to the last bit): `s(u)`, or with a
 * `comeup` and an intensity set at or over its `to`, `s(g(u))`, `g` being three straight pieces that give the stretch from
 * `from` to `to` its `share` of the come-up.
 */
export function climb(u, intensity, comeup = null) {
  const points = comeup ? comeupPoints(intensity, comeup) : null;
  if (points === null) return smoothstep(u);
  const [ua, ub, bigA, bigB] = points;
  let g;
  if (u <= 0) g = 0.0;
  else if (u >= 1) g = 1.0;
  else if (u < bigA) g = (ua * u) / bigA;
  else if (u < bigB) g = ua + ((ub - ua) * (u - bigA)) / comeup.share;
  else g = ub + ((1.0 - ub) * (u - bigB)) / (1.0 - bigB);
  return smoothstep(g);
}

/**
 * The intensity at `seconds` of a course (WB-38, `course` of the Python's `sensorium/render.py`): a climb from 0 over the
 * first `rise` seconds, the intensity set held, and a fall to 0 over the last `fall` seconds of `length` seconds, each by
 * `s(x) = x * x * (3 - 2 * x)`. Where the climb and the fall overlap, the lower of the two. With no rise and no fall, the
 * intensity itself; with no fall, what `comeUp` gave before WB-38, to the last bit.
 */
export function course(intensity, seconds, { rise = 0, fall = 0, length = 0 } = {}, comeup = null) {
  if (!(rise > 0) && !(fall > 0)) return intensity;
  const up = rise > 0 ? climb(Math.min(seconds / rise, 1.0), intensity, comeup) : 1.0;
  const down = fall > 0 ? smoothstep(Math.min(Math.max(length - seconds, 0.0) / fall, 1.0)) : 1.0;
  return intensity * Math.min(up, down);
}

/** The part of the come-down gone by at `seconds` (`_down` of the Python), or null where the course is `course`'s (WB-40). */
function downPart(intensity, seconds, fall, length, comedown) {
  if (!comedown || !(fall > 0) || intensity <= comedown.from) return null;
  return 1.0 - Math.min(Math.max(length - seconds, 0.0) / fall, 1.0);
}

/**
 * The intensity and the darkness at `seconds` of a course whose come-down goes by way of black (WB-40, `course_dark` of the
 * Python's `sensorium/render.py`, to the last bit), as `{ intensity, dark }`. `comedown` is the profile's (`{ from, dip }`) or
 * null. With `u` the part of the come-down gone by: under `dip / 2` the intensity set, darkening by s(u / (dip / 2)); to `dip`,
 * the intensity `from`, lightening by s; after it, `from` coming down to 0 by s over the rest, with no darkness. The frame
 * takes the lower of that and the come-up's side. With no `comedown`, no come-down, or an intensity set at or under `from`, it
 * is `course` and a darkness of 0.
 */
export function courseDark(intensity, seconds, { rise = 0, fall = 0, length = 0 } = {}, comedown = null, comeup = null) {
  const u = downPart(intensity, seconds, fall, length, comedown);
  if (u === null) return { intensity: course(intensity, seconds, { rise, fall, length }, comeup), dark: 0 };
  const up = rise > 0 ? climb(Math.min(seconds / rise, 1.0), intensity, comeup) : 1.0;
  const half = comedown.dip / 2.0;
  let down;
  let dark;
  if (u < half) {
    down = intensity;
    dark = smoothstep(u / half);
  } else if (u < comedown.dip) {
    down = comedown.from;
    dark = 1.0 - smoothstep((u - half) / half);
  } else {
    down = comedown.from * smoothstep(1.0 - (u - comedown.dip) / (1.0 - comedown.dip));
    dark = 0.0;
  }
  return { intensity: Math.min(down, intensity * up), dark };
}

/**
 * The intensity the sound's values are read at (WB-40, `course_heard` of the Python, to the last bit). Where `courseDark` is
 * `course`, `course`. Otherwise the sound is not dipped: over the dip it slides in a straight line from the intensity set to
 * `from`, and after it follows the picture's intensity; the lower of that and the come-up's side.
 */
export function courseHeard(intensity, seconds, { rise = 0, fall = 0, length = 0 } = {}, comedown = null, comeup = null) {
  const u = downPart(intensity, seconds, fall, length, comedown);
  if (u === null) return course(intensity, seconds, { rise, fall, length }, comeup);
  const up = rise > 0 ? climb(Math.min(seconds / rise, 1.0), intensity, comeup) : 1.0;
  const down = u < comedown.dip
    ? intensity + (comedown.from - intensity) * Math.min(u / comedown.dip, 1.0)
    : comedown.from * smoothstep(1.0 - (u - comedown.dip) / (1.0 - comedown.dip));
  return Math.min(down, intensity * up);
}

/**
 * What the effects' `info` gains in a course (WB-40), for an effect that times itself by the top of the course: `sinceTop`, the
 * course's own `seconds` less the come-up, and `topLasts`, the course's length less the come-up and the come-down, never under 0.
 * With neither a come-up nor a come-down, nothing; with no length (the camera), `sinceTop` alone.
 */
export function courseInfo({ rise = 0, fall = 0, length = 0 } = {}, seconds = 0) {
  if (!(rise > 0) && !(fall > 0)) return {};
  const out = { sinceTop: seconds - rise };
  if (length > 0) out.topLasts = Math.max(length - rise - fall, 0);
  return out;
}

/**
 * The shortest course, in seconds (WB-38). A video's course runs over as many whole loops of it as make it at least this
 * long: the built-in 10-second video runs one course over three loops. Guessed.
 */
export const LEAST_COURSE = 30;

/** How many loops of a video `duration` seconds long one course runs over: the fewest whole loops that last `LEAST_COURSE`. */
export function courseLoops(duration) {
  if (!(duration > 0) || !Number.isFinite(duration)) return 1;
  return Math.max(1, Math.ceil(LEAST_COURSE / duration - 1e-9));
}

/** True if these values leave the picture unchanged (`Effect.off`): every strength parameter is at its default. */
export function isOff(effect, values) {
  return effect.params.every((p) => !p.strength || values[p.name] === p.default);
}
