// Profiles in the page: the checks of `parse_profile` and the values of `EffectUse.values`, both from
// sensorium/profile.py. `docs/PROFILES.md` describes the file. The effects and their parameters come from
// web/effects.json, so this file defines none of them.

import { SETTLE_RANGES } from './settle.js';
import { hearsKey } from './sound/features.js';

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

/** `_param` of the Python: a parameter's entry is a curve, or an object of a curve with waves, hears or both. Returns {curve, waves, hears}. */
function checkParam(raw, where, param, problems, noun = 'picture') {
  if (!isObject(raw)) return { curve: checkCurve(raw, where, param, problems, noun), waves: [], hears: [] };
  for (const key of Object.keys(raw).filter((k) => !['curve', 'waves', 'hears'].includes(k)).sort()) problems.push(`${where}: unknown key ${quote(key)}`);
  if (!('curve' in raw)) problems.push(`${where}: missing key 'curve'`);
  const curve = 'curve' in raw ? checkCurve(raw.curve, `${where}.curve`, param, problems, noun) : null;
  const waves = 'waves' in raw ? checkWaves(raw.waves, `${where}.waves`, param, problems, noun) : [];
  const hears = 'hears' in raw ? checkHears(raw.hears, `${where}.hears`, param, problems, noun) : [];
  return { curve, waves, hears };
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
      const { curve, waves: these, hears: heard } = checkParam(rawCurve, `${where}.${key}`, params.get(key), problems, noun);
      const lacking = lacks[effect.name]?.[key];
      if (lacking && curve && (curve.some(([, y]) => y > 0) || these.some((wave) => wave.depth.some(([, y]) => y > 0)))) {
        problems.push(`${where}.${key}: the page does not play ${lacking} yet, so it cannot play this profile's sound`);
      }
      if (curve) {
        curves[key] = curve;
        if (these.length) waves[key] = these;
        if (heard.length) hears[key] = heard;
      }
    }
    uses.push({ effect, standing: raw.standing, source: raw.source, curves, waves, hears });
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
  // `sound` (order AU-02a), `comedown` (WB-40), `closed` (FX-47), `comeup` (WB-47) and `settle` (FX-51) are allowed and not needed.
  const allowed = [...known, 'sound', 'comedown', 'closed', 'comeup', 'settle'];
  for (const key of Object.keys(data).filter((k) => !allowed.includes(k)).sort()) problems.push(`unknown key ${quote(key)}`);
  for (const key of known.filter((k) => !(k in data)).sort()) problems.push(`missing key ${quote(key)}`);
  if (problems.length) throw new ProfileError(problems.join('; '));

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
  const closed = 'closed' in data ? checkClosed(data.closed, byName, inPage, problems) : null;
  const comeup = 'comeup' in data ? checkComeup(data.comeup, problems) : null;
  const settle = 'settle' in data ? checkSettle(data.settle, problems) : null;
  if (problems.length) throw new ProfileError(problems.join('; '));
  return { name: data.name, class: data.class, about: data.about, effects: uses, sound, comedown, closed, comeup, settle };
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
 * `_closed` of the Python (FX-47): the profile's `closed`, checked, as `{ effects, light, arrive, linger }`, or null. `effects` is
 * a list in the shape of the profile's own, `light` a number or a curve over intensity from 0 to 0.25 (a curve as `[[x, y], ...]`),
 * and `arrive` and `linger` (WB-50) numbers of seconds from 0 to 5. The same refusals in the same words, none repeating a value
 * given.
 */
function checkClosed(raw, byName, inPage, problems) {
  if (!isObject(raw)) {
    problems.push('closed: must be an object with "effects", and optionally "light", "arrive" and "linger"');
    return null;
  }
  for (const key of Object.keys(raw).filter((k) => !['effects', 'light', 'arrive', 'linger'].includes(k)).sort()) problems.push(`closed: unknown key ${quote(key)}`);
  let effects = [];
  if (!('effects' in raw)) problems.push("closed: missing key 'effects'");
  else if (!Array.isArray(raw.effects)) problems.push('closed.effects: must be a list');
  else effects = checkEntries(raw.effects, 'closed.effects', byName, 'picture', 'effect', problems, inPage);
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
  return { effects, light, arrive, linger };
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
 * `now`, so that the blinks and the closed eyes are as they are without it. Where `open` is `now` it is `profileValues` at
 * `now`, to the last bit.
 */
export function settledValues(profile, now, open, overrides = {}, seconds = 0, hold = null, heard = null) {
  const values = profileValues(profile, open, overrides, seconds, hold, heard);
  if (open === now || !profile.effects.some((use) => use.effect.name === 'blinks')) return values;
  const atNow = profileValues(profile, now, overrides, seconds, hold, heard);
  return values.map((value, i) => (profile.effects[i].effect.name === 'blinks' ? atNow[i] : value));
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
