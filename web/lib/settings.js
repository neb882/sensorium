// Keeping what a visitor set (WB-32): the profile in use, with each slider the visitor moved written into it, and the
// state of the page as the part of its address after `#`. Nothing here is sent anywhere: the profile goes to the
// clipboard or to a file the browser saves, and the part of an address after `#` is never sent to the server.
import { interpolate } from './profile.js';

/** A number written short for the points the set value does not decide: six significant figures. */
const short = (value) => Number(value.toPrecision(6));

/**
 * A parameter's curve made to pass through `value` at `intensity`, keeping its shape elsewhere. `curve` is the
 * profile's list of [intensity, value] points, or undefined for a parameter the profile leaves at its default.
 *
 * The curve is scaled about its base, the default for a strength parameter (where the curve must start, so that
 * intensity 0 leaves the picture unchanged) and 0 for any other. A curve at its base at `intensity` cannot be scaled:
 * it keeps its points before `intensity` and rises straight from the last of them to `value`, and its points after
 * `intensity` are moved by as much as it rose. Every point is held to the parameter's range, and a point at
 * `intensity` is always `value` itself, so that the curve gives `value` there exactly.
 */
export function scaledCurve(curve, param, intensity, value) {
  const points = (curve ?? [[0, param.default]]).map(([x, y]) => [x, y]);
  const base = param.strength ? param.default : 0;
  const clamp = (y) => Math.min(Math.max(y, param.low), param.high);
  const at = interpolate(intensity, points);
  let out;
  if (Math.abs(at - base) > 1e-12 * (param.high - param.low)) {
    const k = (value - base) / (at - base);
    out = points.map(([x, y]) => [x, y === base ? y : clamp(short(base + (y - base) * k))]);
  } else {
    out = [
      ...points.filter(([x]) => x < intensity),
      ...points.filter(([x]) => x > intensity).map(([x, y]) => [x, clamp(short(y + (value - base)))]),
    ];
  }
  out = out.filter(([x]) => x !== intensity);
  out.push([intensity, value]);
  out.sort((a, b) => a[0] - b[0]);
  return out;
}

/** The date as the visitor's own calendar gives it, written YYYY-MM-DD. */
export function today(date = new Date()) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The name of a matched copy: the profile's own with `-matched` after it, once. */
export const matchedName = (name) => (name.endsWith('-matched') ? name : `${name}-matched`);

/**
 * The profile `raw` (its JSON as read) with the visitor's settings written into it. `parsed` is the same profile as
 * the page parsed it, which gives each entry's parameters. `overrides` and `soundOverrides` are the page's
 * {place: {parameter: value}} of the sliders moved, `intensity` the intensity they were set at, `date` the day.
 * A moved parameter's curve passes through its set value at `intensity` (`scaledCurve`), and any wave on it is taken
 * away, since the slider held it still; its entry becomes `matched`. With nothing moved, the copy is the profile.
 */
export function matchedProfile(raw, parsed, { intensity, overrides = {}, soundOverrides = {}, date = today() }) {
  const copy = structuredClone(raw);
  const at = String(intensity);
  let moved = 0;
  const write = (entries, uses, held) => {
    for (const [place, values] of Object.entries(held)) {
      const names = Object.keys(values);
      if (!names.length) continue;
      const entry = entries[Number(place)];
      const use = uses[Number(place)];
      entry.params ??= {};
      for (const name of names) {
        const param = use.effect.params.find((p) => p.name === name);
        const now = entry.params[name];
        const curve = Array.isArray(now) ? now : now?.curve;
        const scaled = scaledCurve(curve, param, intensity, values[name]);
        // AU-23: a sound parameter's `places` is kept: the slider sets the value before the place's factor.
        entry.params[name] = now?.places !== undefined && !Array.isArray(now) ? { curve: scaled, places: now.places } : scaled;
      }
      moved += names.length;
      entry.standing = 'matched';
      entry.source = `Set in the page by a rater at intensity ${at}, ${date} (${names.join(', ')}; a wave on these was taken away). The rest as before: ${entry.source}`;
    }
  };
  write(copy.effects, parsed.effects, overrides);
  if (Array.isArray(copy.sound) && parsed.sound?.length) write(copy.sound, parsed.sound, soundOverrides);
  if (moved) {
    copy.name = matchedName(copy.name);
    copy.about = `${copy.about} Matched in the page by a rater at intensity ${at}, ${date}.`;
  }
  return copy;
}

// ---- the link ----

/**
 * A moved slider's key in a link: `e.drifting.amount` is a picture effect's slider, `s.tinnitus.drone` a sound effect's. It
 * names the effect and not its place, so that it means the same slider after the profile's list has changed. Where a list
 * holds an effect twice, the second is `e.drifting~2.amount`.
 */
const SLIDER = /^([es])\.([a-z0-9]+(?:-[a-z0-9]+)*)(?:~([2-9]|[1-9]\d{1,2}))?\.([A-Za-z_][A-Za-z0-9_]*)$/;

/** The key a link had before it named the effect: `e1.zoom`, the effect at place 1. The lists have changed since, so it moves nothing. */
const PLACED = /^[es]\d+\.([A-Za-z_][A-Za-z0-9_]*)$/;

/** The entry at `place` of a profile's list as a link names it: a second one of the same effect is counted, `drifting~2`. */
function entryName(uses, place) {
  const { name } = uses[place].effect;
  const nth = uses.slice(0, place + 1).filter((use) => use.effect.name === name).length;
  return nth > 1 ? `${name}~${nth}` : name;
}

/**
 * The part of an address after `#` for these settings: the profile's name, the intensity, the come-up (`up`), the come-down
 * (`down`, WB-38), the sound box, the version (`v`, WB-48, only where it is not 0) and each slider moved. A list at None is left out, so that a link without `up` or `down`,
 * one made before WB-38 among them, has none. `overrides` and `soundOverrides` are as `matchedProfile` takes them, and `effects`
 * and `sound` the parsed profile's two lists, which give the names of the effects at their places.
 *
 * URLSearchParams leaves letters, digits, `.`, `-`, `_` and `*` as they are and writes the `~` of a counted effect as `%7E`. No
 * name here has a `_` or a `*`, which some programs read as styling, and a link ends in a letter or a digit, so that none takes
 * its last mark for the end of a sentence.
 */
export function writeLink({ profile, intensity, rise = 'none', fall = 'none', soundOn = true, overrides = {}, soundOverrides = {}, effects = [], sound = [], version = 0 }) {
  const state = new URLSearchParams();
  state.set('p', profile);
  state.set('i', String(intensity));
  if (rise !== 'none') state.set('up', rise);
  if (fall !== 'none') state.set('down', fall);
  if (!soundOn) state.set('sound', 'off');
  if (version) state.set('v', String(version));
  for (const [kind, uses, held] of [['e', effects, overrides], ['s', sound, soundOverrides]]) {
    for (const [place, values] of Object.entries(held)) {
      for (const [name, value] of Object.entries(values)) state.set(`${kind}.${entryName(uses, Number(place))}.${name}`, String(value));
    }
  }
  return state.toString();
}

/**
 * Reads the part of an address after `#` (with or without the `#`). Returns null for none, and otherwise
 * {profile, intensity, rise, fall, soundOn, sliders, placed, version, problems}. `rises` lists the names of the come-up's and
 * the come-down's shares (the same names); a list a link does not name is None. `sliders` lists the moved sliders as
 * `placeSliders` takes them, {sound, effect, nth, param, value}. `placed` is true for a link of before, whose sliders give a
 * place and no effect: they are not in the list. What this cannot know (whether the profile is one the page has, and which
 * sliders fit it) is the page's to check.
 */
export function readLink(text, rises) {
  const body = text.replace(/^#/, '');
  if (!body) return null;
  const problems = [];
  let state;
  try {
    state = new URLSearchParams(body);
    // A `%` that starts no escape is left as it is by URLSearchParams; such a link was not written by this page.
    for (const [key, value] of state) if (/%/.test(key + value)) throw new Error('bad escape');
  } catch {
    return { problems: ['it could not be read'] };
  }
  const out = { profile: null, intensity: null, rise: 'none', fall: 'none', soundOn: true, sliders: [], placed: false, version: 0, problems };
  const sliders = new Map(); // by key: of a key given twice the last counts, as for the other parts
  const number = (key, value) => {
    const n = value.trim() === '' ? NaN : Number(value);
    if (!Number.isFinite(n)) problems.push(`${key} is not a number`);
    return n;
  };
  for (const [key, value] of state) {
    const slider = SLIDER.exec(key);
    const placed = PLACED.exec(key);
    if (key === 'p') out.profile = value;
    else if (key === 'i') {
      const n = number('the intensity', value);
      if (Number.isFinite(n) && !(n >= 0 && n <= 1)) problems.push(`the intensity ${value} is outside 0 to 1`);
      out.intensity = n;
    } else if (key === 'up') {
      if (!rises.includes(value)) problems.push(`no come-up named ${value}`);
      out.rise = value;
    } else if (key === 'down') {
      if (!rises.includes(value)) problems.push(`no come-down named ${value}`);
      out.fall = value;
    } else if (key === 'sound') {
      if (value !== 'on' && value !== 'off') problems.push(`the sound box is on or off, not ${value}`);
      out.soundOn = value !== 'off';
    } else if (key === 'v') {
      // The version (WB-48): digits alone, from 0 to 2,147,483,647.
      if (!/^\d+$/.test(value) || Number(value) > 2147483647) problems.push(`the version is a whole number from 0 to 2147483647, not ${value}`);
      else out.version = Number(value);
    } else if (slider) {
      const [, kind, effect, nth, param] = slider;
      sliders.set(key, { sound: kind === 's', effect, nth: Number(nth ?? 1), param, value: number(`${kind === 'e' ? '' : 'sound '}${param}`, value) });
    } else if (placed) {
      number(`${key.startsWith('e') ? '' : 'sound '}${placed[1]}`, value);
      out.placed = true;
    } else problems.push(`it has a part this page does not know (${key})`);
  }
  if (out.profile === null) problems.push('it names no profile');
  if (out.intensity === null) problems.push('it gives no intensity');
  out.sliders = [...sliders.values()];
  return out;
}

/**
 * The sliders of a link (`readLink`) found in the profile as it is now. `effects` and `sound` are the parsed profile's lists.
 * Gives {overrides, soundOverrides, left}: the first two as the page holds them, {place: {parameter: value}}, and `left` the
 * sliders that do not fit, because the effect or the parameter is not in the profile or the value is outside its range.
 */
export function placeSliders(sliders, { effects, sound = [] }) {
  const out = { overrides: {}, soundOverrides: {}, left: [] };
  for (const slider of sliders) {
    const uses = slider.sound ? sound : effects;
    const place = uses.map((_, at) => at).filter((at) => uses[at].effect.name === slider.effect)[slider.nth - 1];
    const param = uses[place]?.effect.params.find((p) => p.name === slider.param);
    if (param && slider.value >= param.low && slider.value <= param.high) {
      ((slider.sound ? out.soundOverrides : out.overrides)[place] ??= {})[param.name] = slider.value;
    } else out.left.push(slider);
  }
  return out;
}
