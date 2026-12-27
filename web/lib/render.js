// How a render is computed: the uploaded 8-bit picture goes through the profile's effects in order, each
// writing an RGBA32F texture of sRGB-encoded values from 0 to 1, as the Python frame is (WB-34: until then RGBA16F, whose
// step of an eighth of a level near white, magnified by colour-shifting, put dmt-draft 6 levels off the Python). The last step draws
// into an RGBA8 framebuffer that is not the visible canvas, clamped to 0 to 1 with alpha 1, and reads it back.
// The visible canvas is drawn from the same texture.
import { GraphicsLost } from './gpu.js';
import { isOff, ProfileError, CLOSED_LIGHT, CLOSED_ARRIVE } from './profile.js';
import { versionSeed } from './seed.js';
import { blockLuminance } from './blocks-glsl.js';
import { smooth } from '../effects/blinks.js';
import { createFollow, createMotion, keepOf, STILL } from './follow.js';
import { createRoom } from './room.js';

/**
 * Counts a test can read (FX-47): the closed pictures' sessions built, the closed pictures drawn and the passes of the
 * closed-eyes mix run, since the page loaded. A profile with no `closed` key and no button held adds to none of them.
 */
export const closedCounts = { sessions: 0, pictures: 0, mixes: 0 };

/** The field's grey as the 8-bit level a flat picture of it holds: `light` (sRGB-encoded, 0 to 0.25) to the nearest level. */
export function fieldLevel(light) {
  return Math.round(Math.min(Math.max(light, 0), 1) * 255);
}

// The texture format between effects. Every browser the page runs in can draw to it: the page needs EXT_color_buffer_float
// (lib/gpu.js), which makes RGBA32F as drawable as RGBA16F, so there is no half-float path to fall back to.
export const BETWEEN = 'rgba32f';

// `uDark` is the darkness of a come-down by way of black (WB-40): the clamped values are multiplied by 1 - uDark. A program keeps
// a uniform's last value, so every pass of these two programs sets it, 0 where there is none; at 0 nothing drawn differs.
const PRESENT = `
uniform sampler2D uImage;
uniform bool uFlip;
uniform float uDark;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  // The picture's first row is texture row 0. The visible canvas has its first row at the bottom.
  if (uFlip) here.y = textureSize(uImage, 0).y - 1 - here.y;
  vec3 colour = clamp(texelFetch(uImage, here, 0).rgb, 0.0, 1.0);
  if (uDark > 0.0) colour *= 1.0 - uDark;
  outColour = vec4(colour, 1.0);
}`;

// The flash guard's last pass (WB-10): what is drawn is the input frame mixed with the render by `d`, on the sRGB-encoded
// numbers: input + d * (render - input), the render clamped to 0 to 1 as `present` clamps it. It runs only while `d` is
// below 1, so with `d` at 1 nothing drawn differs from a page without the guard.
const BLEND = `
uniform sampler2D uImage;
uniform sampler2D uInput;
uniform float uDamp;
uniform bool uFlip;
uniform float uDark;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  if (uFlip) here.y = textureSize(uImage, 0).y - 1 - here.y;
  vec3 render = clamp(texelFetch(uImage, here, 0).rgb, 0.0, 1.0);
  vec3 base = texelFetch(uInput, here, 0).rgb;
  vec3 colour = base + uDamp * (render - base);
  if (uDark > 0.0) colour *= 1.0 - uDark;
  outColour = vec4(colour, 1.0);
}`;

// Closed eyes (FX-47): mix(mix(open, field, uP), closed, uW) on the sRGB-encoded numbers, the space the guard's blend mixes
// in, each picture clamped to 0 to 1 first as `present` clamps it. The field is one flat grey. With `uW` and `uL` at 0,
// `uClosed` is not read for anything that shows. At `uW` 1 the result is the closed picture's own numbers.
// The linger (WB-50): where `uL` is above 0, each pixel then takes the brighter of itself and the closed picture by a share of
// `uL` that falls as the scene (`open`) is brighter: uL * (1 - lum(open)), with lum the Rec. 709 weights on the sRGB numbers.
// It never darkens a pixel, and where the result is the closed picture already it changes nothing. At 0 it is not run.
const MIX = `
uniform sampler2D uImage;
uniform sampler2D uClosed;
uniform float uField;
uniform float uP;
uniform float uW;
uniform float uL;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 open = clamp(texelFetch(uImage, here, 0).rgb, 0.0, 1.0);
  vec3 shut = clamp(texelFetch(uClosed, here, 0).rgb, 0.0, 1.0);
  vec3 colour = mix(mix(open, vec3(uField), uP), shut, uW);
  if (uL > 0.0) {
    float share = uL * (1.0 - dot(open, vec3(0.2126, 0.7152, 0.0722)));
    colour = mix(colour, max(colour, shut), share);
  }
  outColour = vec4(colour, 1.0);
}`;

// The dimming of an effect on a fast move (FX-55): the effect's output mixed back toward its input, input + uKeep * (output -
// input), on the sRGB-encoded numbers between effects, as the flash guard's blend mixes. It runs only while `uKeep` is below 1.
const DIM = `
uniform sampler2D uImage;
uniform sampler2D uInput;
uniform float uKeep;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 render = texelFetch(uImage, here, 0).rgb;
  vec3 base = texelFetch(uInput, here, 0).rgb;
  outColour = vec4(base + uKeep * (render - base), 1.0);
}`;

/** A copy of the pixels made without the graphics card, with every alpha set to 255 (alpha in a loaded picture is ignored). */
export function opaqueCopy(image) {
  const data = new Uint8ClampedArray(image.width * image.height * 4);
  data.set(image.data);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { width: image.width, height: image.height, data };
}

/** The first number of the spells of the visitor's button (FX-91), so that a press is never taken for one of the blinks'. */
export const PRESSED = 1000000;

/** The frame's info with what is missing filled in (an index of 0, 0 seconds), and a refusal of a time that is no time. */
function checkedInfo(info) {
  const { seconds = 0, index = 0 } = info ?? {};
  if (!(typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0)) throw new ProfileError(`seconds is the frame's time, a number from 0 up, not ${seconds}`);
  return { ...info, index, seconds };
}

/**
 * The frame's `info` as the closed list is given it (FX-47, FX-50). Under a blink it is the frame's own with the closed
 * picture's `index`. While the visitor's button is down (`eyes` given) the clock is `eyes.seconds`, the time the eyes have
 * been shut, and every frame is new; where the frame is at the top it keeps `sinceTop` and `topLasts`, so that an effect
 * that works out a place from them (`geometry`'s `places`) is at the open view's stay and not at one a clock of its own gives.
 * `behind` (FX-91) is laid over it: `scene` (the frame that came in, a texture), `spell` (the number of this closing of the
 * eyes) and `shutFor` (the seconds since they were shut).
 */
export function closedInfoOf(info, index, eyes = null, behind = {}) {
  if (!eyes) return { ...info, index, ...behind };
  const seconds = Number.isFinite(eyes.seconds) && eyes.seconds >= 0 ? eyes.seconds : info.seconds;
  const top = {};
  if (info.sinceTop !== undefined) top.sinceTop = info.sinceTop;
  if (info.topLasts !== undefined) top.topLasts = info.topLasts;
  return { index, seconds, repeat: false, ...top, ...behind };
}

/**
 * FX-50: the seed each effect of the closed list draws its places at the top from (`info.placeSeed`, read by geometry's
 * `placeAt`): the seed of the first effect of the same name in the open list, `seeds?.[i] ?? versionSeed(version, i, name)`
 * as the open list's own instance gets it, or null where the open list has no effect of that name. `open` and `closed` are
 * lists of effect names. So behind the eyelids the place is the open view's place, while the looks stay on each instance's
 * own seed.
 */
export function closedPlaceSeeds(open, closed, seeds = [], version = 0) {
  return closed.map((name) => {
    const i = open.indexOf(name);
    return i < 0 ? null : seeds?.[i] ?? versionSeed(version, i, name);
  });
}

/**
 * The effects of one profile at one picture size, with the instances they keep from frame to frame. A still
 * picture makes one and uses it once. An effect that keeps textures between frames (tracers) acquires them in
 * `create` or on its first frame, keeps them on its instance and gives them up in `dispose`. An instance may also
 * have `observe`, which is called for each frame in place of `apply` while the effect is off, so that its memory
 * is the same whether the effect is on or not (the Python gives an effect every frame: `_render`).
 */
export class Session {
  /**
   * `closed` (FX-47) is the profile's parsed `closed` ({effects, light, arrive}), or nothing. Given it, a second Session of
   * its own draws the closed picture from `closed.effects`, each seeded by `defaultSeed(i, 'closed ' + name)`, so that the
   * same effect at the same place in both lists does not draw the same field and a change to one list does not move the
   * other. Without it no second Session is built. FX-50: the second Session is also given `placeSeeds`
   * (`closedPlaceSeeds`), and each of its effects whose name the open list has is told that seed as `info.placeSeed`, so that
   * geometry behind the eyelids chooses the open view's places. `placeSeeds` is given to no other Session.
   */
  constructor(renderer, width, height, effects, seeds = [], closed = null, version = 0, placeSeeds = null) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;
    this.effects = effects; // entries of web/effects.json
    this.generation = renderer.gpu.generation; // WB-68: the graphics context its textures are in
    // FX-50: a seed for each effect's places at the top (`info.placeSeed`), or nothing: given only to the closed list's session.
    this.placeSeeds = placeSeeds;
    // `seeds` has a whole number for each effect, or nothing: an effect with none gets one made from its place and name.
    this.instances = effects.map((effect, i) => renderer.moduleFor(effect.name).create(renderer.gpu, { width, height, seed: seeds?.[i] ?? versionSeed(version, i, effect.name), shared: versionSeed(version, 0, 'surfaces') }));
    // FX-55: an effect whose module says `dims` is mixed back toward its input on a fast move (`true` by all of MOST, a
    // number from 0 to 1 by that share of it, FX-76), and a session one of whose
    // effects says `follows` or `dims` keeps one follow of the run (lib/follow.js), made at its first frame. The closed list's
    // session is never handed a frame (`frame`), so it makes none.
    this.dims = effects.map((effect) => Number(renderer.moduleFor(effect.name)?.dims ?? 0));
    // DR-28: an effect that moves the picture, and draws nothing on it, names in `carries` the strengths it moves it by. On a fast
    // move those are lowered, and nothing is mixed: a picture mixed with the same one some pixels away shows every edge twice.
    this.carries = effects.map((effect) => renderer.moduleFor(effect.name)?.carries ?? null);
    this.wantsFollow = effects.some((effect) => {
      const module = renderer.moduleFor(effect.name);
      return module?.follows === true || Number(module?.dims ?? 0) > 0;
    });
    this.follow = null;
    this.motion = null;
    this.room = createRoom(renderer.gpu); // DR-26: how surely the run's frames are of a room, asked only by an effect that wants it
    this.cuts = 0; // the cuts the follow has seen in this run, `info.moved.cuts`
    this.closed = closed ?? null;
    this.closedSession = null;
    this.closedFrames = 0; // the new frames the closed picture has taken in, which is the index the next one gets
    this.closedIndex = 0;
    this.look = null; // what goes on behind the eyelids while the button is held, and after it under a blink (`behindOf`)
    this.waited = false; // whether what the closed list loads was waited for (FX-91)
    this.eyesOpen = false; // whether this is a view whose eyes stay open from its first frame to its last (DR-30): the effects are then told of no shut, and not of nothing
    this.underAt = -1; // the place in the closed list of the effect drawn under the closed picture (FX-101), or -1
    this.passes = -1; // the place in this session's own list that `chain` passes by, or -1
    this.unseen = false; // the view that was on show as the eyes shut is lost, and none is taken in its place (`goOn`)
    this.shutBy = null; // what holds the eyes shut, for as long as they are (`underOf`)
    if (this.closed) {
      const list = this.closed.effects.map((use) => use.effect);
      const places = closedPlaceSeeds(effects.map((effect) => effect.name), list.map((effect) => effect.name), seeds, version);
      this.closedSession = new Session(renderer, width, height, list, list.map((effect, i) => versionSeed(version, i, `closed ${effect.name}`)), null, 0, places);
      // FX-101: an effect whose module says `under` is drawn by this session under the closed picture, so the closed list passes it by.
      this.underAt = list.findIndex((effect) => renderer.moduleFor(effect.name)?.under === true);
      this.closedSession.passes = this.underAt;
      closedCounts.sessions += 1;
    }
  }

  /**
   * The first active `blinks` of the list's `view` of this frame (FX-47), told the profile's `closed.linger` (WB-50), or null
   * where there is none or no `closed`.
   */
  blinkView(values, info, active) {
    if (!this.closed) return null;
    const i = this.effects.findIndex((effect, k) => effect.name === 'blinks' && active[k]);
    if (i < 0 || typeof this.instances[i].view !== 'function') return null;
    return this.instances[i].view(values[i], info, this.closed.linger ?? 0);
  }

  /**
   * How shut the lids are at this frame, for every effect (FX-62): the first active `blinks` of the list's `shutOf`
   * ({ shut, spell }), whether or not the profile has a `closed` list, and { shut: 0, spell: null } where there is none. `shuts(from,
   * to)` (FX-93) gives the stretches between two times in which they are fully shut, its `shutsOf`, or null where they never are. With no `blinks`
   * in the list there is no `shuts`, but where the eyes stay open (`eyesOpen`, DR-30): there it gives none, as between two blinks far apart.
   */
  shutInfo(values, info, active) {
    const i = this.effects.findIndex((effect, k) => effect.name === 'blinks' && active[k]);
    if (i < 0 || typeof this.instances[i].shutOf !== 'function') return { shut: 0, spell: null, ...(this.eyesOpen ? { shuts: () => [] } : {}) };
    const { shut, spell } = this.instances[i].shutOf(values[i], info);
    return { shut, spell, shuts: (from, to) => this.instances[i].shutsOf?.(values[i], info, from, to) ?? null };
  }

  /**
   * How far the profile's own blinks hold the view shut at this frame (FX-47): `w_b = c * smooth(e / arrive)`, from the
   * first active `blinks` of the list (its `view`), 0 where there is none or no `closed`. A pure function of the frame.
   */
  blinkWeight(values, info, active) {
    const view = this.blinkView(values, info, active);
    if (!view) return 0;
    const { c, e } = view;
    if (!(c > 0)) return 0;
    const arrive = this.closed.arrive ?? CLOSED_ARRIVE;
    return c * (arrive > 0 ? smooth(e / arrive) : 1);
  }

  /** The visitor's button (FX-47): `w_p = p * smooth(e_p / arrive)`, with `arrive` the profile's, or 0.6 with no `closed`. */
  buttonWeight(eyes) {
    if (!eyes || !(eyes.p > 0)) return 0;
    const arrive = this.closed?.arrive ?? CLOSED_ARRIVE;
    return eyes.p * (arrive > 0 ? smooth((eyes.since ?? 0) / arrive) : 1);
  }

  /** `smooth(e / arrive)` with the profile's `arrive` (0.6 with no `closed`), and 1 where `arrive` is 0: how far the closed picture has arrived. */
  arrived(e) {
    const arrive = this.closed?.arrive ?? CLOSED_ARRIVE;
    return arrive > 0 ? smooth(e / arrive) : 1;
  }

  /**
   * The button's share of the linger (WB-50): once the button is let go, `w0 * (1 - smooth(gone / linger))`, with `gone` the
   * seconds since the release and `w0` the button's weight at the release, `from * smooth(since / arrive)` (`from`, `p` at the
   * release, and `since`, `e_p` as it is held after a release), so that the linger starts from what was seen. 0 while the
   * button is held (no `from` or `gone`), past the linger, and where the profile's `closed.linger` is 0 or there is no `closed`.
   */
  buttonLinger(eyes) {
    const linger = this.closed?.linger ?? 0;
    if (!(linger > 0) || !eyes || !(eyes.from > 0)) return 0;
    const { gone } = eyes;
    if (!(typeof gone === 'number' && gone >= 0 && gone < linger)) return 0;
    return Math.min(eyes.from, 1) * this.arrived(eyes.since ?? 0) * (1 - smooth(gone / linger));
  }

  /**
   * The lingering share `L` of this frame (WB-50), 0 to 1: the larger of the blink's and the button's (`buttonLinger`). The
   * blink's is `w0 * (1 - smooth(a / linger))` while `a`, the seconds since its lids began to open, is under `linger`, with
   * `w0 = c0 * smooth(e0 / arrive)` the blink's weight as its lids began to open (`c0` its `closed`, `e0` its `shut`), so that
   * a blink shorter than `arrive` lingers no more than it showed. 0 where the profile's `closed.linger` is 0 or there is no
   * `closed`. The caller makes it 0 at intensity 0 and while the eyes are held open. A pure function of the frame and `eyes`.
   */
  lingerShare(values, info, active, eyes) {
    const linger = this.closed?.linger ?? 0;
    if (!(linger > 0)) return 0;
    let share = 0;
    const view = this.blinkView(values, info, active);
    if (view && typeof view.a === 'number' && view.a >= 0 && view.a < linger && view.c0 > 0) {
      share = Math.min(view.c0, 1) * this.arrived(view.e0 ?? 0) * (1 - smooth(view.a / linger));
    }
    return Math.max(share, this.buttonLinger(eyes));
  }

  /**
   * What the closed list is told beside the frame's info (FX-91): `waited`, whether what it loads was waited for; `scene`, the frame that came in; `spell`, the number of this
   * closing of the eyes; and `shutFor`, the seconds since they were shut, which goes on while they open and linger. For a blink
   * they come from the blinks' own schedule. For the button the spell is PRESSED and `eyes.press`, the number of the press
   * from 0, which the caller counts (0 where it gives none), and the seconds are `eyes.since` and, once it is let go, the seconds since then.
   */
  behindOf(scene, values, info, active, eyes) {
    const view = this.blinkView(values, info, active);
    const lids = Boolean(view && (view.c > 0 || view.a >= 0)); // a blink holds the view, or lingers
    const blink = { spell: this.shutInfo(values, info, active).spell ?? 0, shutFor: !view ? 0 : view.c > 0 ? view.e : view.a >= 0 ? view.e0 + view.a : 0 };
    const button = Boolean(eyes && (eyes.p > 0 || this.buttonLinger(eyes) > 0));
    const waited = this.waited === true;
    // What is on show goes on for as long as either holds the eyes shut (FX-91): a press during a blink carries on that blink's
    // spell, its seconds and its clock, over a paused video by the wall clock, and letting go while the lids are shut changes
    // nothing. `look` is what goes on: where it was at `from`, a time of the clock it goes by.
    let look = this.look;
    if (look && !button && (!lids || look.lids === null || look.lids !== blink.spell || info.seconds < look.from)) {
      // Let go: it goes on by the frame's clock while the lids of a blink are shut, and is over where they are not.
      look = lids && look.lids === null ? { ...look.last, lids: blink.spell, from: info.seconds } : null;
    }
    if (button && (!look || look.lids !== null)) {
      if (look) look = { ...look.last, lids: null, from: eyes.seconds ?? info.seconds };
      else look = lids ? { ...blink, seconds: info.seconds, lids: null, from: eyes.seconds ?? info.seconds } : { own: true, lids: null };
    }
    this.look = look;
    // Where the open view's people have their eyes, so that nobody's go up or down as the lids shut (FX-93).
    const eyeLine = this.instances.find((instance) => instance.eyeLine !== undefined)?.eyeLine;
    if (!look) return { scene, waited, eyeLine, ...blink };
    const now = look.own
      ? { spell: PRESSED + (eyes.press ?? 0), shutFor: (eyes.since ?? 0) + (eyes.since > 0 ? eyes.gone ?? 0 : 0), seconds: closedInfoOf(info, 0, eyes).seconds }
      : (({ spell, shutFor, seconds }, gone) => ({ spell, shutFor: shutFor + gone, seconds: seconds + gone }))(look, (look.lids === null ? eyes.seconds ?? info.seconds : info.seconds) - look.from);
    look.last = now;
    return { scene, waited, eyeLine, ...now };
  }

  /**
   * The after-image of this frame (FX-101), or null where none is drawn: `under`, the closed list's effect whose module says
   * `under`; its `values`; `lids`, a blink's closedness, strength and `lids`; `ends`, the seconds after which nothing of it is left; and
   * `anew`, whether the view is to be taken from this frame. The view is taken as the lids or the button (`p`) begin to come
   * down, and held until the eyes are open, which this sees too: it is called for every frame.
   * A view the visitor never saw is not taken: in a session that goes on for one whose graphics were lost (`goOn`), none is.
   * It is taken anew only for a new closing of the eyes. A blink and a press that overlap are one, whichever began first.
   * [`behindOf` cannot say so before the closed picture is drawn: what it is told first is what goes on behind the lids.]
   */
  underOf(p, values, info, active, closedValues, eyes, off) {
    if (this.underAt < 0) return null;
    const under = this.closedSession.instances[this.underAt];
    const own = closedValues?.[this.underAt];
    const { c = 0, e = 0 } = (off ? null : this.blinkView(values, info, active)) ?? {};
    if (off || !own || !(own.amount > 0 || own.glow > 0) || !(p > 0 || c > 0)) {
      under.drop();
      this.shutBy = null;
      this.unseen = false;
      return null;
    }
    const by = { blink: c > 0 ? this.shutInfo(values, info, active).spell : null, press: p > 0 ? eyes.press ?? 0 : null };
    const goesOn = ['blink', 'press'].some((key) => by[key] !== null && by[key] === this.shutBy?.[key]);
    this.shutBy = by;
    if (!goesOn) {
      under.drop();
      this.unseen = false;
    }
    // A session made after it is over takes nothing: the page draws a photo that waits for its first Play with a new one each frame.
    const ends = Math.max(own.stays, this.closed.arrive ?? CLOSED_ARRIVE);
    const over = Math.max(c > 0 ? e : 0, p > 0 ? eyes.since ?? 0 : 0) >= ends;
    const { closed, lids } = (c > 0 && values[this.effects.findIndex((effect, k) => effect.name === 'blinks' && active[k])]) || { closed: 0, lids: 1 };
    return { under, values: own, lids: [closed > 0 ? c / closed : 0, closed, lids], ends, anew: !under.holds && !over && !this.unseen };
  }

  /**
   * What the next session of the same picture, profile and version goes on with, where this one is given up for another size or a
   * loss of the graphics: `look` (`behindOf`), and the view held behind the lids with what holds them shut (FX-101). The view is
   * no longer this session's. The caller hands it all to `goOn` of the next, or calls its `letGo`.
   */
  leave() {
    const under = this.underAt < 0 ? null : this.closedSession.instances[this.underAt];
    const view = under?.leave() ?? null;
    return { look: this.look, shutBy: this.shutBy, view, letGo: () => under?.letGo(view) };
  }

  /** Goes on with what another session left. With its eyes shut and its view lost, the closed picture shows without one: the scene as it is now was never on show. */
  goOn(left) {
    this.look = left.look;
    if (this.underAt < 0) return left.letGo();
    this.shutBy = left.shutBy;
    const holds = this.closedSession.instances[this.underAt].enter(left.view);
    this.unseen = Boolean(left.shutBy) && !holds;
  }

  /**
   * The closed picture, as a texture the caller releases: `closed.effects` drawn over a flat picture of the field's grey at
   * the given 8-bit `level`. Its clock is `eyes.seconds` while the button is down and while the button's linger runs
   * (WB-50; and every frame is new to it), and the frame's own otherwise. With no `closed`, or an empty list, it is the flat
   * field. FX-91: its effects are also told `scene`, `spell` and `shutFor` (`behindOf`).
   */
  closedPicture(level, closedValues, info, eyes, behind = {}) {
    const { gpu } = this.renderer;
    const { width, height } = this;
    const flat = new Uint8Array(width * height * 4);
    for (let i = 0; i < flat.length; i += 4) {
      flat[i] = flat[i + 1] = flat[i + 2] = level;
      flat[i + 3] = 255;
    }
    const field = gpu.acquire(width, height, 'rgba8');
    gpu.upload(field, width, height, flat);
    if (!this.closedSession) return field;
    closedCounts.pictures += 1;
    const button = Boolean(eyes && (eyes.p > 0 || this.buttonLinger(eyes) > 0));
    const repeat = button ? false : info.repeat;
    if (!repeat) this.closedIndex = this.closedFrames++;
    const closedInfo = closedInfoOf(info, this.closedIndex, button ? eyes : null, behind);
    const values = closedValues ?? this.closedSession.effects.map((effect) => Object.fromEntries(effect.params.map((p) => [p.name, p.default])));
    const drawn = this.closedSession.chain(field, values, closedInfo);
    if (drawn !== field) gpu.release(field);
    return drawn;
  }

  /**
   * The effects drawn in order over `source` (a texture this call does not release). Returns the last texture drawn, or
   * `source` itself when every effect is off; a texture that is not `source` is the caller's to release.
   * FX-55: after each effect whose module says `dims`, while the run's dimming `d` is above 0, a pass mixes its output back
   * toward its input by `keep = 1 - MOST * d` (lib/follow.js), d times its share where `dims` is a number. Where `keep`
   * is 1 no pass is drawn.
   * DR-28: an effect whose module says `carries` has the strengths it names multiplied by `keep` before its `apply`, and no pass.
   * FX-71: each effect's `apply` and `observe` are given `source`, the frame as it came in, beside `input`, what the
   * effects before it made of it (so that `projections` finds a wall in the room, not in what the effects drew).
   * DR-26: each `apply` is also given `room`, which it calls to be told whether `source` is a room and which of its places are walls
   * (lib/room.js). The first call of a frame makes the guess, eased over the run, and the next give the same.
   * FX-101: `beforeLids` is called with what the first active `blinks` is given: the view as it stands, less the lids.
   */
  chain(source, values, info, active = this.effects.map((effect, i) => !isOff(effect, values[i])), beforeLids = null) {
    const { gpu } = this.renderer;
    const { width, height } = this;
    let current = source;
    this.room.done();   // where the frame before ended in an error, its look at that frame is still held
    const room = () => this.room.at(source, width, height, info);
    this.effects.forEach((effect, i) => {
      if (i === this.passes) return;
      // FX-50: an effect with a place seed is told it in its own info; the others get the frame's info as it is.
      const own = this.placeSeeds?.[i];
      const infoOf = own === null || own === undefined ? info : { ...info, placeSeed: own };
      if (!active[i]) {
        this.instances[i].observe?.({ input: current, source, values: values[i], info: infoOf, width, height });
        return;
      }
      if (beforeLids && effect.name === 'blinks') {
        beforeLids(current);
        beforeLids = null;
      }
      let output = gpu.acquire(width, height, BETWEEN);
      const keep = this.motion ? keepOf(this.dims[i] * this.motion.d) : 1;
      const carries = keep < 1 ? this.carries[i] : null;
      const told = carries ? { ...values[i], ...Object.fromEntries(carries.map((name) => [name, keep * values[i][name]])) } : values[i];
      this.instances[i].apply({ input: current, source, room, output, values: told, info: infoOf, width, height });
      if (keep < 1 && !carries) {
        const dimmed = gpu.acquire(width, height, BETWEEN);
        gpu.pass({ program: this.renderer.dim, inputs: { uImage: output, uInput: current }, uniforms: { uKeep: keep }, target: dimmed });
        gpu.release(output);
        output = dimmed;
      }
      if (current !== source) gpu.release(current);
      current = output;
    });
    this.room.done();
    return current;
  }

  /**
   * `values` has one object of parameter values for each effect. Returns {width, height, data} of RGBA bytes. With
   * `blocks` true the result also has `blocks: { input, output }`, the block luminance of the frame's input and of its
   * output as the page reads them back (blocks-glsl.js), for the flash counter. Nothing drawn differs.
   * With `damp` below 1 (from 0, the flash guard's `d`, lib/guard.js) what is drawn, read back and counted is the input
   * mixed with the render by `damp`: input + damp * (render - input), a last pass; the input's blocks are the frame's
   * own. Without it, or at 1, the pass is not run and nothing drawn differs.
   * With `show` false (WB-27, saving a video) the visible canvas is neither resized nor drawn on: the frame is only read back.
   * With `read` false (WB-29, a video's live play) the whole frame is not read back and `data` is null: what was drawn is on
   * the visible canvas, and the blocks are read back as before. With `timing` (an object) its `draw`, `follow`, `count` and
   * `read` are set to the milliseconds of this frame's draw (the upload and the effects, waited for by a read of one pixel),
   * the follow's small picture and its read-back (WB-52; 0 for a session with no follow; not in `draw`), its block means and
   * its read-back.
   * With `dark` above 0 (WB-40, the darkness of a come-down by way of black, `courseDark` of lib/profile.js) the finished frame,
   * after the guard's blend, is clamped to 0 to 1 and multiplied by 1 - dark, as the Python's `render` does: in what is shown,
   * read back and counted. With every effect off it is still drawn. At 0, the default, nothing drawn differs.
   *
   * Closed eyes (FX-47). `closedValues` has the values of the profile's `closed.effects` for this frame, `light` the field's
   * grey for this frame (sRGB-encoded; 0.03 left out), and `eyes` ({p, since, seconds}) the visitor's button in live play.
   * The frame is mix(mix(open, field, p), closedPicture, w), one pass before the guard's blend, the darkness, the count and
   * the read-back, where `w` is the larger of the profile's own blinks (`blinkWeight`) and the button (`buttonWeight`).
   * With `p` and `w` both 0 neither the closed picture nor the pass is drawn, and nothing drawn differs. Where the guard's
   * blend softens toward the input, its input is the input mixed toward the field by the larger of `p` and `w`.
   * The linger (WB-50): `L`, the larger of the blink's and the button's lingering share (`lingerShare`; `eyes` may then
   * carry `from` and `gone`), keeps the closed picture drawn after the eyes open, and the mix pass takes each pixel toward the
   * brighter of itself and the closed picture by `L * (1 - lum(open))`. `L` is 0 where the profile's `closed.linger` is 0,
   * with `intensity` 0 (the frame's intensity, which a caller gives; left out, null, it is not known and does not stop the
   * linger) and with `open`; then nothing drawn differs.
   * With `open` the eyes are held open: `p`, `w` and `L` are 0, whatever the blinks and the button say. [The camera's warm-up shows
   * its frames as they are (WB-33), with a `damp` of 0. A profile whose blinks held the view shut at that moment gave the field
   * in place of the camera's frame: the ketamine draft did on 2026-12-06, the day its blinks were added.]
   * The result also has `w`, this frame's eye weight (0 with `open`), for the settle of FX-51 (lib/settle.js, `createEyes`).
   *
   * FX-55: a session one of whose effects says `follows` or `dims`, or asked with `follow` true, keeps one follow of the run
   * (lib/follow.js; since WB-52 the run's only one, since the effects that stick to the scene take `info.moved`), made at the first frame that needs it, and feeds it every new frame's input before the early return of a
   * frame whose effects are all off, so that its total is right when an effect comes on. Each effect of the list gets
   * `info.moved = { x, y, turn, zoom, speed, cuts }` (the scene's move since the run's first frame, in pixels, its turn, in radians
   * clockwise on the screen, and its zoom about the frame's middle since then (FX-72), and its speed over about half a
   * second, in frame heights a second, a turn and a zoom counted as a pan is, and how many cuts to another picture the run has
   * had, so that an effect that keeps a place knows it is of the picture before, off or on when the cut came); the result has `moved = { x, y, speed, cut }`,
   * the early return included, with `cut` the follow's step's. Without a follow both are 0, the turn 0, the zoom 1 and
   * `cut` false. A redraw gives the frame before's `moved` and keeps
   * nothing new. The closed list gets the frame's `info` as it was.
   * FX-62: each effect's info also has `shut` and `spell` (`shutInfo`), the early return's `observe` included.
   *
   * FX-101: where the closed list has `after-images`, the view on show stays behind the lids. From the first frame in which they or
   * the button are on the way down until its `stays` is over, that effect draws the mix of the open and the closed picture in place
   * of the pass above, and no part of the closed picture comes earlier than by that pass. Before and after, at `intensity` 0 and
   * with `open` nothing drawn differs.
   */
  frame(image, values, info, { blocks = false, damp = 1, show = true, read = true, timing = null, dark = 0, closedValues = null, light = null, eyes = null, open = false, intensity = null, follow = false } = {}) {
    if (this.renderer.gpu.lost || this.renderer.gpu.generation !== this.generation) throw new GraphicsLost(); // its textures are gone (WB-68)
    info = checkedInfo(info);
    const began = timing ? performance.now() : 0;
    let counted = 0;
    const countBlocks = (texture) => {
      const start = timing ? performance.now() : 0;
      const found = blockLuminance(gpu, texture);
      if (timing) counted += performance.now() - start;
      return found;
    };
    const { gpu } = this.renderer;
    const { width, height } = this;
    if (image.width !== width || image.height !== height) throw new Error(`the picture is ${image.width} by ${image.height}, not ${width} by ${height}`);
    const active = this.effects.map((effect, i) => !isOff(effect, values[i]));

    const source = gpu.acquire(width, height, 'rgba8');
    gpu.upload(source, width, height, image.data);
    if (show && (gpu.canvas.width !== width || gpu.canvas.height !== height)) {
      gpu.canvas.width = width;
      gpu.canvas.height = height;
    }
    gpu.begin?.();
    const present = this.renderer.present;
    const inputBlocks = blocks ? countBlocks(source) : null;

    // FX-55: the follow is fed the input of every new frame, before the early return.
    if (!this.follow && (this.wantsFollow || follow)) {
      this.follow = createFollow(gpu);
      this.motion = createMotion();
    }
    let moved = STILL;
    let turned = { turn: 0, zoom: 1 }; // FX-72: the follow's total turn and zoom, for the effects only
    let followed = 0; // WB-52: the milliseconds of the follow's read of this frame, kept out of the draw's
    if (this.follow) {
      const start = timing ? performance.now() : 0;
      const total = this.follow.at(source, width, height, info);
      if (timing) followed = performance.now() - start;
      moved = this.motion.see({ ...total, cut: info.repeat === true ? false : this.follow.step.cut }, info, height, width);
      turned = { turn: total.turn, zoom: total.zoom };
      if (moved.cut && info.repeat !== true) this.cuts += 1;
    }
    // FX-62: how shut the lids are (`shut`, 0 to 1) and the number of the blink (`spell`, or null), for every effect.
    const effectInfo = { ...info, moved: { x: moved.x, y: moved.y, turn: turned.turn, zoom: turned.zoom, speed: moved.speed, cuts: this.cuts }, ...this.shutInfo(values, info, active) };

    const p = !open && eyes && eyes.p > 0 ? Math.min(eyes.p, 1) : 0;
    const w = open ? 0 : Math.max(this.blinkWeight(values, info, active), this.buttonWeight(eyes));
    const linger = open || intensity === 0 ? 0 : Math.min(this.lingerShare(values, info, active, eyes), 1);
    const staying = this.underOf(p, values, info, active, closedValues, eyes, open || intensity === 0);

    if (!active.some(Boolean) && !(dark > 0) && !(p > 0) && !(linger > 0)) {
      // Every effect is off: the output is the input's pixels, copied on the processor. An effect that watches
      // the frames while it is off still sees this one.
      this.instances.forEach((instance, i) => instance.observe?.({ input: source, values: values[i], info: effectInfo, width, height }));
      if (show) gpu.pass({ program: present, inputs: { uImage: source }, uniforms: { uFlip: true, uDark: 0 }, target: null });
      gpu.release(source);
      if (timing) Object.assign(timing, { draw: performance.now() - began - counted - followed, follow: followed, count: counted, read: 0 });
      // The output is the input's pixels, so its blocks are the input's.
      const copy = read ? opaqueCopy(image) : { width, height, data: null };
      return { ...copy, w, moved: { ...moved }, ...(blocks ? { blocks: { input: inputBlocks, output: new Float32Array(inputBlocks) } } : {}) };
    }

    let untaken = staying?.anew === true;
    const take = (view) => {
      if (untaken) staying.under.take(view, width, height);
      untaken = false;
    };
    let current = this.chain(source, values, effectInfo, active, take);
    take(current); // with no blinks in the list the view is what the whole list made
    let held = current !== source ? current : null; // the float texture last drawn, to give back at the end

    if (!(p > 0 || w > 0 || linger > 0)) this.look = null;
    let base = source; // what the guard's blend softens toward
    let baseHeld = null;
    if (p > 0 || w > 0 || linger > 0 || staying) {
      const level = fieldLevel(light ?? CLOSED_LIGHT);
      const field = level / 255;
      const behind = w > 0 || linger > 0 ? this.behindOf(source, values, info, active, eyes) : null;
      const shut = behind ? this.closedPicture(level, closedValues, info, eyes, behind) : null;
      const mixed = gpu.acquire(width, height, BETWEEN);
      const shutFor = behind?.shutFor ?? 0; // until the closed picture begins to come the lids are not down yet
      if (staying?.under.holds && shutFor < staying.ends) {
        // Lids darken to black and the button to the field, so only under the button is the field the least there is.
        staying.under.show({ open: current, shut: shut ?? current, output: mixed, values: staying.values, shutFor, arrive: this.closed.arrive ?? CLOSED_ARRIVE, field: p > 0 ? field : 0, p, lids: staying.lids, w, linger, width, height });
      } else {
        gpu.pass({ program: this.renderer.mix, inputs: { uImage: current, uClosed: shut ?? current }, uniforms: { uField: field, uP: p, uW: w, uL: linger }, target: mixed });
      }
      closedCounts.mixes += 1;
      if (shut) gpu.release(shut);
      if (held) gpu.release(held);
      held = current = mixed;
      if (damp < 1) {
        baseHeld = base = gpu.acquire(width, height, BETWEEN);
        gpu.pass({ program: this.renderer.mix, inputs: { uImage: source, uClosed: source }, uniforms: { uField: field, uP: Math.max(p, w), uW: 0, uL: 0 }, target: base });
      }
    }

    const result = gpu.acquire(width, height, 'rgba8');
    if (damp < 1) {
      // The blend is drawn once into the 8-bit result, which is what is read back, counted and shown (copied to the canvas).
      gpu.pass({ program: this.renderer.blend, inputs: { uImage: current, uInput: base }, uniforms: { uDamp: damp, uFlip: false, uDark: dark }, target: result });
    } else {
      gpu.pass({ program: present, inputs: { uImage: current }, uniforms: { uFlip: false, uDark: dark }, target: result });
    }
    if (timing) gpu.readPixel(result); // waits for the effects, so that their time is the draw's and not the count's
    const drawn = timing ? performance.now() : 0;
    const bytes = read ? gpu.readback(result) : null;
    const readTime = timing ? performance.now() - drawn : 0;
    const outputBlocks = blocks ? countBlocks(result) : null;
    // The canvas is drawn from the float texture, and takes the darkness here; from the blend's result, which has it already.
    if (show) gpu.pass({ program: present, inputs: { uImage: damp < 1 ? result : current }, uniforms: { uFlip: true, uDark: damp < 1 ? 0 : dark }, target: null });
    gpu.release(result);
    if (held) gpu.release(held);
    if (baseHeld) gpu.release(baseHeld);
    gpu.release(source);
    const out = { width, height, w, moved: { ...moved }, data: bytes && new Uint8ClampedArray(bytes.buffer, bytes.byteOffset, bytes.byteLength) };
    if (blocks) out.blocks = { input: inputBlocks, output: outputBlocks };
    if (timing) Object.assign(timing, { draw: drawn - began - counted - followed, follow: followed, count: counted, read: readTime });
    return out;
  }

  dispose() {
    this.instances.forEach((instance) => instance.dispose?.());
    this.instances = [];
    this.room.dispose();
    this.closedSession?.dispose();
    this.closedSession = null;
  }
}

/**
 * Waits until what the effects of a parsed profile load has come or failed, for those whose module says `ready`, or until `signal`
 * (an AbortSignal) is aborted, whichever is first: the main list's (FX-93) and, with `closed`, the `closed` list's (FX-91). It never
 * rejects: the caller reads the signal.
 */
export async function picturesReady(profile, moduleFor, signal = null, closed = true) {
  const uses = [...profile.effects, ...(closed ? profile.closed?.effects ?? [] : [])];
  const loads = uses.map((use) => moduleFor(use.effect.name)?.ready?.(use)).filter(Boolean);
  if (!loads.length || signal?.aborted) return;
  let stop;
  const stopped = new Promise((resolve) => { stop = resolve; });
  signal?.addEventListener('abort', stop);
  try { await Promise.race([Promise.all(loads), stopped]); } finally { signal?.removeEventListener('abort', stop); }
}

/** The end of a render that waited by `picturesReady`: what was held for it may go (FX-93). */
export function picturesDone(profile, moduleFor, closed = true) {
  for (const use of [...profile.effects, ...(closed ? profile.closed?.effects ?? [] : [])]) moduleFor(use.effect.name)?.letGo?.(use);
}

export function createRenderer(gpu, moduleFor) {
  // Made at once, and again when a lost context is back (WB-68): `gpu.program` keeps each for as long as its context lasts.
  const passes = {
    get present() { return gpu.program('present', PRESENT); },
    get blend() { return gpu.program('blend', BLEND); },
    get mix() { return gpu.program('closed-eyes', MIX); },
    get dim() { return gpu.program('dim', DIM); },
  };
  const makeAll = () => {
    try {
      Object.values(passes); // reads, and so makes, each
    } catch (error) {
      if (!(error instanceof GraphicsLost)) throw error; // they are made when the context is back
    }
  };
  makeAll();
  gpu.onBack?.(makeAll);
  let lastSize = '';
  return {
    gpu,
    get present() { return passes.present; },
    get blend() { return passes.blend; },
    get mix() { return passes.mix; },
    get dim() { return passes.dim; },
    moduleFor,
    /**
     * The input picture as it is, on the visible canvas (WB-31, compare with the original): the pixels uploaded and presented
     * as an unchanged frame is, with no session, no effect and no count touched. It is what intensity 0 draws. A photo that is drawn
     * larger as it stands paused is shown by it too (WB-70), with `drawn`: the frame on show is then the one drawn last, with its people (FX-93). Without it the frame on show stays the one it was.
     */
    showInput(image, drawn = false) {
      const { width, height } = image;
      if (gpu.canvas.width !== width || gpu.canvas.height !== height) {
        gpu.canvas.width = width;
        gpu.canvas.height = height;
      }
      const source = gpu.acquire(width, height, 'rgba8');
      try {
        gpu.upload(source, width, height, image.data);
        gpu.pass({ program: passes.present, inputs: { uImage: source }, uniforms: { uFlip: true, uDark: 0 }, target: null, input: !drawn });
      } finally {
        gpu.release(source);
      }
    },
    /**
     * One render of one picture. `steps` is [{effect, values}] in the profile's order. `closed` is the profile's parsed
     * `closed` or nothing, and `options` goes to `Session.frame` (its `closedValues`, `light` and `eyes`, FX-47).
     */
    render(image, steps, info, seeds, closed = null, options = {}, version = 0) {
      const size = `${image.width}x${image.height}`;
      if (size !== lastSize) { gpu.trim(); lastSize = size; }
      const session = new Session(this, image.width, image.height, steps.map((s) => s.effect), seeds, closed, version);
      session.waited = options.waited === true;
      try {
        return session.frame(image, steps.map((s) => s.values), info, options);
      } finally {
        session.dispose();
      }
    },
  };
}
