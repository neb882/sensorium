// Profiles in the page: the checks of `parse_profile` and the values of `EffectUse.values`, both from
// sensorium/profile.py. `docs/PROFILES.md` describes the file. The effects and their parameters come from
// web/effects.json, so this file defines none of them.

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
function checkCurve(raw, where, param, problems) {
  const points = checkPoints(raw, where, problems);
  if (points === null) return null;
  for (const [, y] of points) {
    if (!(param.low <= y && y <= param.high)) problems.push(`${where}: ${y} is outside ${param.low} to ${param.high}`);
  }
  if (param.strength && points[0][1] !== param.default) {
    problems.push(
      `${where}: a strength parameter starts at its default (${param.default}), so that intensity 0 leaves the picture unchanged`,
    );
  }
  return points;
}

/** `_wave` of the Python. Returns {period, depth, phase}, or null when the wave could not be read. */
function checkWave(raw, where, param, problems) {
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
        problems.push(`${where}.depth: a strength parameter's depth starts at 0, so that intensity 0 leaves the picture unchanged`);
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
function checkWaves(raw, where, param, problems) {
  if (param.steady) problems.push(`${where}: ${param.name} is steady (the effect multiplies it by time), so it takes no wave`);
  if (!Array.isArray(raw) || raw.length === 0) {
    problems.push(`${where}: waves is a list of one to ${MAX_WAVES} waves`);
    return [];
  }
  if (raw.length > MAX_WAVES) problems.push(`${where}: ${raw.length} waves; at most ${MAX_WAVES}`);
  return raw.map((item, n) => checkWave(item, `${where}[${n}]`, param, problems)).filter((wave) => wave !== null);
}

/** `_param` of the Python: a parameter's entry is a curve, or an object of a curve and waves. Returns {curve, waves}. */
function checkParam(raw, where, param, problems) {
  if (!isObject(raw)) return { curve: checkCurve(raw, where, param, problems), waves: [] };
  for (const key of Object.keys(raw).filter((k) => !['curve', 'waves'].includes(k)).sort()) problems.push(`${where}: unknown key ${quote(key)}`);
  if (!('curve' in raw)) problems.push(`${where}: missing key 'curve'`);
  const curve = 'curve' in raw ? checkCurve(raw.curve, `${where}.curve`, param, problems) : null;
  const waves = 'waves' in raw ? checkWaves(raw.waves, `${where}.waves`, param, problems) : [];
  return { curve, waves };
}

/**
 * Checks a profile's parsed JSON and builds it. `catalogue` is the list read from web/effects.json, plus any
 * effect added with `register`. `inPage` says whether the page has a module for an effect. `fileName` is the
 * file's name without `.json`, if the profile came from a file the page knows the name of.
 * Every problem found is listed in the one message, as the Python loader does.
 */
export function parseProfile(data, catalogue, inPage = () => true, fileName = null) {
  const problems = [];
  if (!isObject(data)) throw new ProfileError('a profile is a JSON object');
  const known = ['format', 'name', 'class', 'about', 'effects'];
  // `sound` (order AU-02a) is allowed and not needed. The page draws no sound: it takes the key and ignores its entries.
  const allowed = [...known, 'sound'];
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
  const uses = [];
  (Array.isArray(data.effects) ? data.effects : []).forEach((raw, position) => {
    let where = `effects[${position}]`;
    if (!isObject(raw)) {
      problems.push(`${where}: must be an object`);
      return;
    }
    for (const key of Object.keys(raw).filter((k) => !['effect', 'standing', 'source', 'params'].includes(k)).sort()) {
      problems.push(`${where}: unknown key ${quote(key)}`);
    }
    const effect = typeof raw.effect === 'string' ? byName.get(raw.effect) : undefined;
    if (!effect) {
      problems.push(`${where}: no effect named ${quote(raw.effect)}`);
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
      const { curve, waves: these } = checkParam(rawCurve, `${where}.${key}`, params.get(key), problems);
      if (curve) {
        curves[key] = curve;
        if (these.length) waves[key] = these;
      }
    }
    uses.push({ effect, standing: raw.standing, source: raw.source, curves, waves });
  });
  if ('sound' in data && !Array.isArray(data.sound)) problems.push('sound must be a list');
  if (problems.length) throw new ProfileError(problems.join('; '));
  return { name: data.name, class: data.class, about: data.about, effects: uses };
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
 * is its curve's value, with nothing added. The page has no rise, so a steady parameter is read at the intensity as
 * any other is. `fixed` maps a parameter to a value held at every intensity and every time, in place of its curve and
 * its waves.
 */
export function valuesOf(use, intensity, fixed = {}, seconds = 0) {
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
    let value = interpolate(intensity, curve);
    const waves = use.waves?.[param.name];
    if (waves?.length) {
      for (const wave of waves) value += interpolate(intensity, wave.depth) * Math.sin(2.0 * Math.PI * (seconds / wave.period + wave.phase));
      value = Math.min(Math.max(value, param.low), param.high);
    }
    out[param.name] = value;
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

/** One object of parameter values for each effect in the profile, in order, at this intensity and this many seconds in. */
export function profileValues(profile, intensity, overrides = {}, seconds = 0) {
  if (!(typeof intensity === 'number' && intensity >= 0 && intensity <= 1)) {
    throw new ProfileError(`intensity runs from 0 to 1, not ${intensity}`);
  }
  checkSeconds(seconds);
  const fixed = checkOverrides(profile, overrides);
  return profile.effects.map((use, i) => valuesOf(use, intensity, fixed[i], seconds));
}

/** True if these values leave the picture unchanged (`Effect.off`): every strength parameter is at its default. */
export function isOff(effect, values) {
  return effect.params.every((p) => !p.strength || values[p.name] === p.default);
}
