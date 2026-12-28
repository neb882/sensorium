// The page: controls on top of window.sensorium. Every name, range and default comes from effects.json.
import { createGpu, CannotDraw, GraphicsLost } from './lib/gpu.js';
import { createApi, FLASH_WARNING } from './lib/api.js';
import { decodePicture, encodePicture } from './lib/image.js';
import { openVideo, clock, fromBefore, CANNOT_PLAY } from './lib/video.js';
import { createKeepUp, nextCap, RUNGS } from './lib/keepup.js';
import { openTestClip, readPhoto, OPENING } from './lib/test-clip.js';
import { StillClip } from './lib/still-clip.js';
import { openCamera, recordKind, Recording, RECORD_SECONDS, RECORD_LEAST, cameraWords, askCamera, otherWish, videoInputs, facingOf, Microphone, microphoneWords, MICROPHONE_HEARD, MICROPHONE_STOPPED, HEADPHONES, NO_SOUND_OF_ITS_OWN } from './lib/camera.js';
import { Schedule, closedness, firstStart, floorGap } from './effects/blinks.js';
import { versionSeed } from './lib/seed.js';
import { profileValues, settledValues, closedValues, closedLight, valuesOf, isOff, soundParamInPage, courseDark, courseInfo, courseLoops, tellingChoices, LEAST_COURSE } from './lib/profile.js';
import { createRenderer, Session } from './lib/render.js';
import { Guard } from './lib/guard.js';
import { createSettle, createEyes } from './lib/settle.js';
import { onCome, owed } from './lib/people.js';
import { prepareProfile } from './lib/prepare.js';
import { saveVideo, canSave, PHOTO_SECONDS, Stopped, sizeFor, openingHeight, SAVE_HEIGHTS, fitsBeside, getBesideLimit } from './lib/save-video.js';
import { SoundPlayer } from './lib/sound/player.js';
import { heardAt } from './lib/sound/features.js';
import { makesSound } from './lib/sound/stream.js';
import { readVoices, usesRecorded } from './lib/sound/voices.js';
import { matchedProfile, matchedName, writeLink, readLink, placeSliders } from './lib/settings.js';
import modules from './effects/index.js';

const $ = (id) => document.getElementById(id);
const status = $('status');
/** What is said under each of the page's own scenes (WB-60; the sources are in `scenes/SOURCES.md` and `web/README.md`). */
const PLACE_CREDITS = {
  hillside: 'Picture: a frame of a drone flight over a burnt hillside, from archive.org, CC0 1.0.',
  moss: 'Photograph: "Path through moss into Gullmarsskogen ravine" by W.carter, CC0 1.0.',
  room: 'Picture: a frame of a National Park Service video of a guest room, public domain.',
};
let canvas = $('picture'); // a new one takes its place where its graphics are lost and do not come back (WB-68)

const state = {
  image: null, // the sample picture's raw pixels, {width, height, data}; null while a clip is loaded, as a chosen picture is (WB-66)
  features: null, // the features of the video's sound last drawn with (FX-35): `sound.features` when it last changed
  clip: null, // the video, as a Clip (lib/video.js) the test video, a TestClip (lib/test-clip.js), a chosen picture, a StillClip (lib/still-clip.js, WB-66), or null
  stopWatching: null, // ends the call for each new frame of the video
  listeners: null, // an AbortController for the listeners on the video element
  last: null, // {index, seconds, running, from} of the frame last drawn through the session (`running` its second in the course, `from` where that started), to tell a redraw of it from a new frame
  jump: null, // set from the moment the video is moved to another time until the frame there is drawn: {stale, landed, expired}
  scrubbing: false, // the position slider is being dragged
  session: null, // {key, session}: one Session for as long as the video, its size and the profile stay the same
  look: null, // what was behind the eyelids in the session before, for the next one to go on with (`dropSession`)
  token: 0, // a number for the profile in use, which a new profile changes
  frames: 0, // the frames taken in by the session, which is the number the next new frame is handed; 0 for a new session
  calm: null, // the profile's `settle` (FX-51) over the session's frames, {rest, eyes} of lib/settle.js, made with the session; null without one
  profile: null, // a parsed profile, or null for "no profile"
  profileName: '',
  raw: null, // the profile's JSON as it was read, which "Copy settings" writes the moved sliders into (WB-32)
  rawName: null, // the name `raw` was checked against (its file's), which each version of it is checked against too (PF-02)
  taken: [], // what each of the profile's choices took in the version on show, [{choice, option}] (PF-02); none without choices
  intensity: 0.5,
  hand: null, // whether the intensity was set by hand (WB-69): 'new' until it is in the page's memory, 'kept' once it is or where it came from there, null while a profile's `opens` sets it
  rise: 0, // the come-up of a video: the share of its course over which the intensity climbs from 0 to `intensity` (WB-30, WB-38); 0 for none
  fall: 0, // the come-down: the share of the course, at its end, over which the intensity comes down to 0 (WB-38); 0 for none
  lap: 0, // the loop of the video's course that the frame on show is in, from 0 (WB-38)
  lapLast: null, // the time of the last frame seen, from which a loop is counted when the time goes back; null after a move
  lapTarget: null, // the time a move went to, while no frame since it has been counted (HK-26); null otherwise
  from: 0, // where the course starts (PF-05), in seconds of the video's loops from the first loop's start: 0 for the plain course; it can be under 0
  quick: false, // the first round after a choice (PF-05): its come-up is short, until the course starts again
  held: 0, // in that round a blink that begins before this second of the course is passed by, eyes open, by the picture and the sound (PF-05, FX-100); 0 for none
  placed: 0, // the second of the course at which that round began, where the choice was made
  slowSound: false, // in that round the sound of the slow come-up has been asked for already (`seeCourse`)
  courseAt: null, // the second of the course of the last frame seen; null after a move or a new start
  overrides: {}, // {place: {parameter: value}}: sliders the visitor has moved
  soundOverrides: {}, // the same for the sound effects of the profile's `sound` list (WB-28)
  single: null, // the effect picked when there is no profile
  version: 0, // the version of the draw (WB-48): `start` draws one for the visit (WB-65) and `dealVersion` one for a new picture (WB-75); 0 is the profile as written, any other whole number gives other chances to every effect that draws any
  versionChosen: false, // whether the visitor chose the version in use (WB-75): by "Another version", by "Back to the one before" or by a link that was applied. One nobody chose goes with the picture (`dealVersion`)
  versionsLeft: [], // the versions left by a press of "Another version", the last left at the end (WB-65)
  shownVersion: 0, // the version the pixels on show were drawn with: between a press of "Another version" and the redraw the canvas still holds the old one
  shownFrom: null, // the frame `shown` was drawn from, kept with it for "With the original beside it" (WB-46)
  shown: null, // the ImageData on the canvas, 'canvas' for a video's frame (read from the canvas when it is saved), or null while what is on it is not what these settings give
  listValue: '', // the entry of the profile list that is in use
  reading: null, // {seq, done}: the file or scene being read last (WB-76), its number in `pictureSeq` and a promise of its end; null once it is over
  recording: null, // the recording of the camera (WB-76), {clip, recorder, width, height, how, stopped, waits, listeners}, from the press until what it gave is on show or it is let go of
  recordingLine: '', // the line on a recording that came to nothing
  pictureSeq: 0, // each choice of a picture, a video, a scene or the camera takes a number; one that is no longer the latest is dropped
  profileSeq: 0,
  guard: new Guard(), // the flash guard (lib/guard.js): what a video's frames are drawn with, and the words about it
  saveSize: null, // the height the visitor chose in the Save panel's list, 0 for "Full size", or null while they have chosen none (WB-66)
  choice: 0, // how often `stalePicture` has let go of the picture saved: a picture made across one is not offered to share (WB-72)
  savedPicture: null, // the file "Share the picture" hands over (WB-72), or null
  saving: null, // the AbortController of a save of the video under way (WB-27), or null
  savingPhoto: false, // "Save picture" is at work on a chosen photo (WB-70): the button stays off until it is done
  saved: null, // the last saved video: what saveVideo gave, with `url`, its object address; kept to be offered
  compare: false, // the visitor holds "compare with the original" (WB-31): the input is on show, and nothing else here moves
  before: null, // what was on show before the camera (WB-33), which "Stop the camera" goes back to: {image}, {file} (a video or a picture) or {test: its place}
  warm: null, // the camera's first WARM seconds (WB-33): {worstArea, frames}, the input's own worst window counted while it is shown as it is
  warmFrom: 0, // the camera's second the warm-up is timed from: 0, or that at which lost graphics came back during it (WB-68)
  cameraTracks: [], // the last camera's tracks, kept so that the tests can see that stopping it ended them, and the microphone's after them (AU-20)
  microphone: null, // the camera's last Microphone (AU-20), heard while "Let the picture hear the room" is ticked; kept, stopped, until the next tick or camera
  microphoneNote: '', // the line the camera's note adds when the microphone stopped by itself or could not be used
  flipNote: '', // the line the camera's note adds after a flip (WB-54): which camera is on, or why the other could not be
  flipping: false, // a flip is under way (WB-54): a press of "Flip camera" meanwhile does nothing
  cameras: [], // the device's cameras, read once the camera runs (WB-54); "Flip camera" shows where there are two or more
  playRoom: null, // AU-21: what the page's own sounds in headphones were started with, {profile, version, offset}, while they play
  readings: null, // the four readings the voices are cut from, once read for the camera's sounds (Float32Array each), 'reading' or 'failed'
  flashMode: null, // the visitor's answer to the flash notice (FL-07): 'made', 'reduce', or null while it is not given
  autoCap: RUNGS[0], // the cap "Drawn at"'s Auto draws a video at (WB-51): 1280 until the play falls behind, then a smaller rung
  keepUp: null, // Auto's judgment of the chosen video's play (lib/keepup.js); null for the sample picture, the camera and the test video; a chosen picture has one (WB-66)
};
let api = null;
let renderer = null; // the renderer a video's sessions are made with (lib/render.js)
const sound = new SoundPlayer(); // a video's changed sound, played in step with it (lib/sound/player.js, WB-28)
sound.lapAt = (seconds) => lapAt(seconds); // the sound of a course over several loops plays at the loop the picture is in (WB-38)

// Who wrote the message: a draw ('draw'), a picture that could not be read ('picture'), "Save picture" ('save'), or a load or the like. A draw that works takes away only a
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

/** The picture on the canvas as an ImageData: a video's frame, which is not read back as it is drawn (WB-29). */
function canvasPicture() {
  const reader = document.createElement('canvas');
  reader.width = canvas.width;
  reader.height = canvas.height;
  const context = reader.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
  context.drawImage(canvas, 0, 0);
  return context.getImageData(0, 0, reader.width, reader.height, { colorSpace: 'srgb' });
}

function needsFlashBox(profile) {
  return Boolean(profile) && api.flashing(profile).length > 0;
}

/** The time of what is on show: the clip's frame on show, which is when its waves are read, or 0 for the sample picture. */
const shownSeconds = () => (state.clip ? state.clip.frameTime : 0);

/** Whether a video is on show that a course can run over: not the camera, and not a chosen picture, which has no length (WB-66). */
const hasLength = () => Boolean(state.clip) && !state.clip.live && !state.clip.still;

/** The shares of a video's course that "Come up" and "Come down" offer, by the names the lists give them (WB-30, WB-38). Guessed. */
const RISES = { none: 0, fifth: 1 / 5, third: 1 / 3, half: 1 / 2 };

/** What both lists start at, for a video (WB-38): a third up and a third down. */
const DEFAULT_RISE = 'third';
const DEFAULT_FALL = 'third';

/**
 * The mark of the course's version in the page's memory (WB-39): a memory kept since the course was on by default for everyone
 * holds `course: 2`, and its come-up and come-down are what the visitor chose. See `rememberedCourse`.
 */
const COURSE_MARK = 2;

/**
 * The camera has no length, so its come-up is the same share of CAMERA_SPAN, timed from when the camera started (WB-33): 12, 20 or
 * 30 seconds. Guessed.
 */
const CAMERA_SPAN = 60;

const RISE_CAMERA = `The camera has no length, so the climb is timed from when it started, over that part of ${CAMERA_SPAN} seconds: 12, 20 or 30 seconds. It climbs once, and it has no come-down: the camera has no end.`;

/** What the line under the two lists says for a video of `duration` seconds (WB-38). */
function riseVideoWords(duration) {
  const loops = courseLoops(duration);
  const over = loops > 1
    ? `over ${loops} loops of this video (${Math.round(loops * duration)} seconds), the fewest that last ${LEAST_COURSE} seconds,`
    : 'over one pass of this video';
  return `The course: the effects climb from nothing to the intensity set, hold it, and come down to nothing again, ${over} and then it starts again. The first climb after you choose something is over in ${QUICK_RISE} seconds. The lists give the shares of the course. With no come-down the climb is over each pass of the video. A saved video is one pass of the video, so its course runs over the video's own length once.`;
}

/** The words under the two lists for the clip (WB-38), with a sentence more where the profile comes down by way of black (WB-40). */
function riseNote() {
  if (state.clip.live) return RISE_CAMERA;
  const black = state.profile?.comedown && state.fall > 0 ? ` Set above ${state.profile.comedown.from}, this profile comes down by way of black.` : '';
  return riseVideoWords(state.clip.duration) + black;
}

/** The camera's first seconds, shown as they are while the flash guard counts the input's own flashing (WB-33). */
const WARM = 3;

/**
 * How many loops of the video the course runs over (WB-38): the fewest whole loops that last LEAST_COURSE seconds while there
 * is a come-down, and 1 with none, for the camera, which has no end, and for a picture. [With no come-down the climb is over
 * each pass of the video, as WB-30's come-up was: a link or a memory of before WB-38 then draws as it did.]
 */
const courseLoopCount = () => (hasLength() && state.fall > 0 ? courseLoops(state.clip.duration) : 1);

/**
 * The course in seconds (WB-38): `rise` and `fall` are their shares of its `length`, which is the video's length times its
 * loops. The camera's come-up is its share of CAMERA_SPAN, and it has no fall. Nothing for a picture or with no profile.
 */
function courseSpan() {
  if (!state.clip || state.clip.still || !state.profile) return { rise: 0, fall: 0, length: 0 };
  if (state.clip.live) return { rise: state.rise * CAMERA_SPAN, fall: 0, length: 0 };
  const length = courseLoopCount() * state.clip.duration;
  const rise = state.rise * length;
  return { rise: state.quick ? Math.min(QUICK_RISE, rise) : rise, fall: state.fall * length, length };
}

/** The course of one pass of the video, which a saved video is (WB-38): the same shares of the video's own length. */
function passSpan() {
  if (!hasLength() || !state.profile) return { rise: 0, fall: 0, length: 0 };
  const length = state.clip.duration;
  return { rise: state.rise * length, fall: state.fall * length, length };
}

/**
 * The loop of the course that a time read from the clip is in (WB-38). The page counts loops from the frames it is shown
 * (`seeLap`); a time read from the clip's own clock can be a frame ahead of the one on show, across the loop's end, or a frame
 * behind it, and is put in its own loop.
 */
function lapAt(seconds) {
  const loops = courseLoopCount();
  const lap = state.lap % loops;
  if (state.lapLast === null || !hasLength()) return lap;
  const half = state.clip.duration / 2;
  if (seconds < state.lapLast - half) return (lap + 1) % loops;
  if (seconds > state.lapLast + half) return (lap + loops - 1) % loops;
  return lap;
}

/**
 * A frame of the clip at `seconds` is on show (WB-38). The time going back by more than half the video without a move by
 * the visitor is the video looping, or playing on from its end: the course goes on to its next loop, and after the last
 * starts again. A move by the visitor (`startJump`) stays in the loop the video is in.
 *
 * After a move (HK-26) a frame is counted only if its time is within half the video of the time moved to: a frame presented
 * from before the move, whose callback runs after it, is passed over and does not send the course back a loop. The move's own
 * frame is counted whether it comes before the move has landed or after. The limit left: if the video wraps before any
 * frame near the time moved to has been counted, that wrap is not counted, and the course stays a loop behind until the
 * next wrap.
 */
function seeLap(seconds) {
  if (!hasLength()) return;
  if (state.lapLast === null && state.lapTarget !== null) {
    if (Math.abs(seconds - state.lapTarget) > state.clip.duration / 2) return; // a frame from before the move
    state.lapTarget = null;
  }
  state.lap = lapAt(seconds);
  state.lapLast = seconds;
  seeCourse(seconds);
}

/** The time of the frame at `seconds` of the video from the start of the video's first loop: the loops before the one it is in, and its own time. */
const loopSeconds = (seconds) => (hasLength() ? lapAt(seconds) * state.clip.duration + seconds : seconds);

/** The time in the course of the frame at `seconds` of the video: counted from where the course starts (`state.from`), round its length. */
function courseSeconds(seconds) {
  const at = loopSeconds(seconds);
  const { length } = courseSpan();
  if (state.from === 0 || !(length > 0)) return at;
  return (((at - state.from) % length) + length) % length;
}

// ---- where the course starts (PF-05) ----

const QUICK_RISE = 3; // seconds of play that the first come-up after a choice lasts, or the visitor's own where that is shorter. Guessed
const PRESSED_AT = 1; // the second of that come-up at which a substance pressed over a playing video comes in. Guessed
const PAST_RISE = 0.05; // how far past the come-up a paused video stands, in seconds
const HOLD_OPEN = 3; // seconds after a press over a playing video in which no blink of the profile's shuts the view; one that begins in them is passed by whole. Guessed

/** The opening video while it is paused only because it is about to play (`onAnswered`), or null: its course starts at 0. */
let openingClip = null;

/**
 * The course starts where the video stands, since the visitor has chosen something, and its first come-up is short: so a press
 * shows, whatever second of the video it came at. It is at `at` seconds of the course there: at 0 for the opening video, which is
 * about to play; a second in for a press while the video plays, so that the first frame shows the substance; and just past the
 * come-up for what is paused, so that a paused frame shows it at the intensity set. Play moves nothing. With no course nothing starts.
 */
function beginCourse(seconds = state.clip?.frameTime ?? 0) {
  plainCourse();
  if (!hasLength() || !state.profile || !(state.rise > 0 || state.fall > 0)) return;
  state.quick = true;
  const { rise } = courseSpan();
  const at = openingClip === state.clip ? 0 : playing() ? Math.min(PRESSED_AT, rise) : rise + PAST_RISE;
  state.placed = at;
  // The same second for a paused picture, which stands later in the course: held on from there, the first spell of most versions would be passed by. With no
  // come-up nothing is held, in the picture or the sound.
  state.held = rise > 0 ? (openingClip === state.clip ? 0 : PRESSED_AT) + HOLD_OPEN : 0;
  state.from = loopSeconds(seconds) - at;
}

/**
 * The visitor moves the video to `target` seconds. Back over where the round they are in began, or, in the round of a choice, over the place
 * of the choice, the course begins again there, as a choice there would begin it: it would else be at the end of the course, or low on the
 * climb, and a paused picture would go plain. Any other move leaves the course as it is. Called before the move is noted.
 */
function moveCourse(target) {
  if (!hasLength() || !state.profile) return;
  const place = loopSeconds(state.lapTarget ?? state.clip.frameTime); // a move that has not landed yet is where the visitor is
  const began = place - courseSeconds(state.lapTarget ?? state.clip.frameTime) + (state.quick ? state.placed : 0);
  const to = (state.lap % courseLoopCount()) * state.clip.duration + target; // it stays in its loop
  if (to >= began - 1e-6) return;
  state.lapLast = null;
  beginCourse(target);
  updateSound();
}

/** The course as the two lists give it, from the video's start. */
function plainCourse() {
  Object.assign(state, { from: 0, quick: false, held: 0, slowSound: false, courseAt: null });
}

/**
 * A frame of the course is on show. Where the course has started again, its come-up is the slow one from here on: at no other
 * moment, since what happens at the top is timed from the come-up's end (`sinceTop`), and would jump. The sound of the slow one is
 * asked for before that, once the two are the same from there on and nothing is being made, so that it is in place for the next round.
 */
function seeCourse(seconds) {
  if (!state.quick) return;
  const { length } = courseSpan();
  const at = courseSeconds(seconds);
  const again = state.courseAt !== null && at < state.courseAt - length / 2;
  state.courseAt = at;
  if (again) {
    const wanted = !state.slowSound && !oneSound();
    Object.assign(state, { quick: false, held: 0, slowSound: false });
    if (wanted) updateSound();
    return;
  }
  if (!playing() || oneSound()) return;
  const same = at >= slowSoundFrom(length) && !passedBy(blinkAt(at)); // the slow one's sound goes behind the lids in every blink
  if (state.slowSound === same || (same && soundBusy())) return;
  state.slowSound = same; // false again where the visitor went back to before it
  updateSound();
}

/**
 * Whether the sound of this round is that of every round, so that no other is to be asked for: the visitor's own come-up is no longer than
 * the short one, and no blink that would be seen is passed by.
 */
function oneSound() {
  const { rise, length } = courseSpan();
  if (state.rise * length > rise) return false;
  for (let at = 0; at < state.held + 0.05; at += 0.05) if (passedBy(blinkAt(at)) && closedAt(at) > 0) return false;
  return true;
}

/**
 * The second of the course from which the sound of the slow come-up is that of the short one: the end of the slow one. A sound
 * that follows the picture's places (AU-23) differs all through the top, as its places are timed from the come-up's end: the come-down's start.
 */
function slowSoundFrom(length) {
  const { sound: list = [], closed } = state.profile ?? {};
  const follows = [...list, ...(closed?.sound ?? [])].some((use) => Object.keys(use.places ?? {}).length);
  return follows ? length - state.fall * length : state.rise * length;
}

/** Whether a sound is being asked for or made, or the readings the voices are cut from are on their way. */
const soundBusy = () => Boolean(sound.busy) || soundTimer !== null || sound.voices === 'reading';

/**
 * The profile's blink that is under way at `at` seconds of the course, `{ start, end }`, its end that of its linger, or null: the one the
 * session's `blinks` draws and the sound goes behind (`blinksOf` in lib/sound/render.js), by the same schedule.
 */
function blinkAt(at) {
  const { profile, version } = state;
  const place = profile.effects.findIndex((use) => use.effect.name === 'blinks');
  if (place < 0) return null;
  const { close, shut, every, uneven, first } = valuesOf(profile.effects[place], state.intensity, state.overrides[place] ?? {}, 0, state.intensity);
  const [, start] = new Schedule(versionSeed(version, place, 'blinks')).event(at, every, uneven, floorGap(close, shut), firstStart(close, shut, first));
  const end = start + close + shut + Math.max(close, profile.closed?.linger ?? 0);
  return at >= start && at < end ? { start, end } : null;
}

/** How far the profile's blinks shut the view at `at` seconds of the course, 0 to 1, passed by or not. */
function closedAt(at) {
  const { profile } = state;
  const place = profile.effects.findIndex((use) => use.effect.name === 'blinks');
  const blink = blinkAt(at);
  if (!blink) return 0;
  const { intensity } = courseDark(state.intensity, at, courseSpan(), profile.comedown ?? null, profile.comeup ?? null);
  const { close, shut, closed } = valuesOf(profile.effects[place], intensity, state.overrides[place] ?? {}, at, state.intensity);
  return closed * closedness(at - blink.start, close, shut);
}

/** Whether a blink that is under way is passed by, whole, since it began before the first seconds after a choice were over (`state.held`). The sound passes it by too. */
const passedBy = (blink) => state.held > 0 && blink !== null && blink.start < state.held;

/**
 * The values with what holds the profile's blinks open at the frame at `seconds`: those that are passed by, for which the effect is told
 * `held` and leaves them out of all it says of the lids, before, during and after them; and one that is under way on a paused frame, in a course with a come-up.
 * [Outside a blink a pause changes nothing, since who stands in a scene goes by when the lids shut (`shutsOf`).] The visitor's own
 * "Close your eyes" is not in them, and is heeded.
 */
function heldOpen(profile, values, seconds) {
  if (!hasLength() || !state.profile) return values;
  const paused = state.clip.paused && courseSpan().rise > 0 && blinkAt(courseSeconds(seconds)) !== null;
  if (!paused && !(state.held > 0)) return values;
  return values.map((own, i) => (profile.effects[i].effect.name === 'blinks' ? { ...own, held: state.held, ...(paused ? { closed: 0 } : {}) } : own));
}

/**
 * The intensity the frame at `seconds` is drawn at and its darkness, as `{ intensity, dark }`: the one set, or, in a course, the
 * part of it the course has reached; and, in a come-down by way of black (WB-40, the profile's `comedown`), how dark it is.
 */
const frameCourse = (seconds) => courseDark(state.profile ? state.intensity : 0, courseSeconds(seconds), courseSpan(), state.profile?.comedown ?? null, state.profile?.comeup ?? null);

/** The intensity the frame at `seconds` is drawn at (`frameCourse`). */
const frameIntensity = (seconds) => frameCourse(seconds).intensity;

/**
 * The number beside Intensity (WB-38): while a course climbs or falls, the frame's own intensity and the one set ("0.32 of
 * 1.00"); while it holds, and with no course, the one set alone. The frame's part is hidden from a screen reader, which is
 * not told on every frame; the slider's thumb stays at the intensity set.
 */
function showFrameIntensity(now) {
  const part = $('intensity-now');
  const moving = state.profile && state.clip && now < state.intensity;
  const words = moving ? `${now.toFixed(2)} of ` : '';
  if (part.textContent !== words) part.textContent = words;
  if (part.hidden === Boolean(moving)) part.hidden = !moving;
}

/** Sets the two lists and the shares they give (WB-38); a name a list does not have is taken as None. */
function setCourse(rise, fall) {
  const up = Object.hasOwn(RISES, rise) ? rise : 'none';
  const down = Object.hasOwn(RISES, fall) ? fall : 'none';
  $('rise').value = up;
  $('fall').value = down;
  state.rise = RISES[up];
  state.fall = RISES[down];
  if (hasLength()) state.lap %= courseLoopCount();
  if (state.clip && !state.clip.still) $('rise-note').textContent = riseNote();
}

/**
 * The course a visitor's memory gives (WB-38, WB-39). A memory with the mark `course: 2` was kept since the course was on by
 * default for everyone: each list takes the name kept for it, None included. A memory without the mark was kept before, when a
 * come-up or come-down of None was the page's default and could not be told from a choice, since every change of a setting
 * wrote the course again: both lists take the defaults, whatever it holds. The next change of a setting writes the mark.
 */
function rememberedCourse(memory) {
  const named = (value) => typeof value === 'string' && Object.hasOwn(RISES, value);
  if (memory.course !== COURSE_MARK) return { rise: DEFAULT_RISE, fall: DEFAULT_FALL };
  return { rise: named(memory.rise) ? memory.rise : DEFAULT_RISE, fall: named(memory.fall) ? memory.fall : DEFAULT_FALL };
}

/** "Come up" and "Come down" show beside Intensity for a video, the test video included, and not for a picture or with no profile. The camera has no come-down. */
function showRise() {
  const coursed = Boolean(state.clip) && !state.clip.still;
  $('rise-group').hidden = !(state.profile && coursed);
  $('fall-group').hidden = !(state.profile && hasLength());
  $('save-climb-gate').hidden = !(state.profile && state.clip?.still); // a photo's video climbs and comes down over its own length (WB-72)
  if (coursed) $('rise-note').textContent = riseNote();
  else showFrameIntensity(state.intensity);
}

/**
 * The features of the video's sound at `seconds` (FX-35), which a parameter with `hears` follows: from the sound worker
 * once it has worked them out, and every feature 0 before that, for a picture and for a video with no sound. Handed the
 * profile drawn, so that an entry that shapes its feature (FX-56) finds its shaped series, for the closed list too.
 * In camera mode with "Let the picture hear the room" ticked (AU-20), the latest live sample of each feature and of each
 * shaped entry, worked out from the microphone's past only; never a sample still to come.
 */
const heardNow = (seconds) => {
  const room = hearingRoom();
  return room ? room.hearing.heard(current()) : heardAt(state.clip ? sound.features : null, seconds, current());
};

/** The microphone heard now (AU-20): the camera on, the box ticked and the microphone not stopped; or null. */
const hearingRoom = () => (state.clip?.live && state.microphone && !state.microphone.stopped ? state.microphone : null);

/**
 * "What am I seeing" (WB-45): the effects in play on the frame on show, by the page's own rule (`isOff`), in the profile's
 * order. The list is changed only when the set changes: an effect that stays in play keeps its element, so an open list does
 * not flicker while a video plays and an entry a visitor opened stays open.
 */
let seeingKey = null;
function showSeeing(profile, values) {
  showVersionLine(); // before the early return below, so that the line changes with the version when the effects do not
  const live = state.recording ? [] : profile.effects.map((use, place) => ({ use, place })).filter(({ use, place }) => !isOff(use.effect, values[place])); // the camera is shown plain while it is recorded (WB-76)
  const key = `${profile.name}|${live.map(({ use }) => use.effect.name).join(',')}`;
  if (key === seeingKey) return;
  seeingKey = key;
  const n = live.length;
  $('seeing-line').textContent = n === 0 ? 'What am I seeing: nothing is changed' : `What am I seeing: ${n} ${n === 1 ? 'effect' : 'effects'}`;
  const list = $('seeing-list');
  const have = new Map([...list.children].map((li) => [li.dataset.effect, li]));
  const wanted = live.map(({ use }) => use.effect);
  for (const [name, li] of have) if (!wanted.some((e) => e.name === name)) li.remove();
  wanted.forEach((effect, i) => {
    let li = have.get(effect.name);
    if (!li) {
      li = document.createElement('li');
      li.dataset.effect = effect.name;
      const title = document.createElement('b');
      title.textContent = effect.title || effect.name;
      const text = document.createElement('p');
      text.textContent = effect.summary;
      li.append(title, text);
      if (effect.index) {
        const link = document.createElement('a');
        link.href = effect.index;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Effect Index entry';
        li.append(link);
      }
    }
    if (list.children[i] !== li) list.insertBefore(li, list.children[i] ?? null);
  });
}

/** The sliders show the values of the frame on show: at its time, so that a parameter with a wave moves as a video plays. */
function updateSliders(seconds = shownSeconds()) {
  const profile = current();
  if (!profile) return;
  const set = state.profile ? state.intensity : 0;
  const now = frameIntensity(seconds);
  const running = courseSeconds(seconds); // a swell runs on through the loops of a course
  const values = profileValues(profile, now, state.overrides, running, set, heardNow(seconds));
  document.querySelectorAll('.param').forEach((row) => {
    const place = Number(row.dataset.place);
    const name = row.dataset.param;
    const slider = row.querySelector('input');
    const held = state.overrides[place]?.[name] !== undefined;
    row.classList.toggle('fixed', held);
    if (!held || document.activeElement !== slider) slider.value = String(values[place][name]);
    row.querySelector('output').textContent = shorten(values[place][name]);
    fillOf(slider);
  });
  showSeeing(profile, values);
  // Each effect's row shows the strength it is drawn at as a bar (WB-36): its first strength parameter, within its range.
  document.querySelectorAll('#effect-controls .fx').forEach((row) => {
    const place = Number(row.dataset.place);
    const use = profile.effects[place];
    const param = use?.effect.params.find((p) => p.strength) ?? use?.effect.params[0];
    const bar = row.querySelector('.mini b');
    if (!param || !bar) return;
    const share = param.high > param.low ? (values[place][param.name] - param.low) / (param.high - param.low) : 0;
    bar.style.width = `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%`;
  });
  const uses = state.profile?.sound ?? [];
  document.querySelectorAll('.sound-param').forEach((row) => {
    const place = Number(row.dataset.place);
    const use = uses[place];
    if (!use) return;
    const name = row.dataset.param;
    const value = valuesOf(use, now, state.soundOverrides[place] ?? {}, running, set)[name];
    const slider = row.querySelector('input');
    const held = state.soundOverrides[place]?.[name] !== undefined;
    row.classList.toggle('fixed', held);
    if (!held || document.activeElement !== slider) slider.value = String(value);
    row.querySelector('output').textContent = shorten(value);
    fillOf(slider);
  });
}

/** A slider's track is drawn filled up to its knob (WB-36): the share of its range, in `--fill`. */
function fillOf(slider) {
  const low = Number(slider.min || 0);
  const high = Number(slider.max || 1);
  const share = high > low ? (Number(slider.value) - low) / (high - low) : 0;
  slider.style.setProperty('--fill', `${(Math.min(1, Math.max(0, share)) * 100).toFixed(2)}%`);
}

/** Nothing is drawn for these settings: say why, and take away what "Save picture" would save. */
function holdBack(text) {
  state.shown = null;
  state.shownFrom = null;
  $('save').disabled = true;
  $('save-note').textContent = 'Save picture is off: the picture on the screen is not the one these settings give.';
  $('save-note').hidden = false;
  showMessage(text, 'draw');
}

/**
 * The frame on show, drawn through one Session for as long as the video, its size and the profile stay the same.
 * `seconds` is the frame's own presented time. The picture goes by the course's clock (FX-100): every effect, the follow, the
 * settle and the guard are told `running`, the frame's second in the course (`courseSeconds`), which runs on through the loops
 * of the video, so that a loop is no break. It is the frame's own time only where the course starts at the video's start (`state.from` 0) and the
 * video does not loop under it. Only what is meant for
 * the video itself reads `seconds`: the features of its sound and the camera's warm-up. A frame whose second in the course is
 * the one drawn last is a redraw of it (the settings moved, or the video was paused): it is handed the same index and time as
 * before and `repeat: true`, so that an effect with memory can draw from what it remembers and not take the frame in again.
 */
function renderClipFrame(image, profile, intensity, seconds, allowFlicker) {
  // A second line of defence behind the gate in `draw`: the video path calls the session directly, and so skips
  // the refusal that `api.renderParsed` makes.
  const flash = api.flashing(profile);
  if (flash.length && !allowFlicker) throw new Error(`${flash.join(', ')} can flash, so nothing is drawn until the visitor has seen this warning and agreed. ${FLASH_WARNING}`);
  const limit = api.gpu.limit();
  if (image.width > limit || image.height > limit) throw new Error(`the ${state.clip.still ? 'photo' : 'video'} is larger than this browser's graphics limit of ${limit} pixels on a side`);
  const running = courseSeconds(seconds);
  // The course's time only goes back when the course starts again, the video was moved back, or "Come down" was changed to a
  // course of fewer loops. The move's own event may come after the first frame of the new place has been presented, so a frame
  // whose time is before the one drawn last is a jump too: the session is given up and this frame is the new one's first. The
  // video going round under a course of several loops takes nothing back, and the session goes on (FX-100).
  if (state.last !== null && running < state.last.running) dropSession();
  // A choice moves the course's start under the frame on show (`beginCourse`, `plainCourse`), forward too: that is a move as well.
  if (state.last !== null && state.last.from !== state.from) {
    state.guard.jump();
    dropSession();
  }
  const key = `${state.profile ? `p${state.token}` : `e${state.single}`}|${image.width}x${image.height}|v${state.version}`;
  if (state.session?.key !== key) {
    dropSession(true); // it goes on after a loss (`graphicsBack`) and at another size, and in no other substance or version
    api.gpu.trim();
    state.session = { key, session: new Session(renderer, image.width, image.height, profile.effects.map((use) => use.effect), [], profile.closed ?? null, state.version) };
    if (state.look?.of === sizeless(key)) state.session.session.goOn(state.look.left);
    else state.look?.left.letGo();
    state.look = null;
    state.calm = profile.settle ? { rest: createSettle(profile.settle, state.version), eyes: createEyes() } : null;
  }
  const repeat = state.last !== null && state.last.running === running;
  const index = repeat ? state.last.index : state.frames++;
  // In a course the waves are read at the time in the course and the intensity is the course's at that time, with the steady
  // parameters at the intensity set, as the Python's `--rise` and `--fall` do (WB-38: the time in the course counts the loops
  // before this one).
  // A parameter that hears the sound (FX-35) reads its features at this frame's time.
  // A come-down by way of black (WB-40) gives the frame a darkness too, and the effects' info says where the top of the course is.
  const { intensity: now, dark } = courseDark(intensity, running, courseSpan(), profile.comedown ?? null, profile.comeup ?? null);
  showFrameIntensity(now);
  // A view that builds at rest (FX-51, the profile's `settle`): every effect but `blinks` is read at `now` times the settle's
  // factor, which the new frames before this one set, and the swell at the time in the course. The closed list, its grey, the
  // darkness, the sliders and "What am I seeing" keep `now`.
  const open = state.calm ? now * state.calm.rest.factor(running) : now;
  // A swell (a wave of the profile) runs on through the loops of a course, as the sound's does, so that the two keep step and
  // the breathing does not start again at each loop.
  const worked = settledValues(profile, now, open, state.overrides, running, intensity, heardNow(seconds));
  const values = heldOpen(profile, worked, seconds);
  // The flash guard (WB-10): the frame is drawn with the `d` that the frames before it set, and counted once it is drawn.
  // The camera's first WARM seconds are drawn as they are (a `d` of 0), so that the guard has counted the room's own flashing
  // before any effect is drawn (WB-33). The guard still decides on every frame after, as it does for a video.
  const warming = Boolean(state.clip?.live) && seconds < state.warmFrom + WARM;
  const guardD = state.guard.begin(running, repeat);
  const damp = warming ? 0 : guardD;
  // The whole frame is not read back (WB-29): it is on the canvas, and "Save picture" reads it from there.
  const timing = timings ? {} : null;
  const info = { index, seconds: running, repeat, ...courseInfo(courseSpan(), running) };
  // Closed eyes (FX-47): the `closed` list's values and the field's grey at this frame, and the visitor's button. While the
  // camera warms the eyes are held open (`open`), so that its frames are shown as they are whatever the profile's blinks say.
  const closing = profile.closed ? { closedValues: closedValues(profile, now, running, intensity, heardNow(seconds)), light: closedLight(profile, now) } : {};
  // With a `settle` the session keeps the follow of the run (FX-55), whose speed and cuts the settle reads.
  const out = state.session.session.frame(image, values, info, { blocks: true, damp, read: false, timing, dark, ...closing, eyes: eyesNow(), open: warming, intensity: now, follow: Boolean(state.calm) });
  const figures = state.guard.finish(out.blocks, running, repeat);
  // The frame's eye weight `w` holds the profile's blinks and the visitor's button; the first new frame with the eyes open again
  // after they were shut sets `rest` to 0.
  if (state.calm && !repeat) state.calm.rest.step({ seconds: running, speed: out.moved.speed, cut: out.moved.cut, opened: state.calm.eyes.see(out.w) });
  if (state.clip?.live) noteWarm(warming, figures);
  state.last = { index, seconds, running, from: state.from }; // the video's own second too: `watchClip` asks it whether a paused frame is the one drawn
  canvas.dataset.damp = String(damp);
  showGuard();
  if (timing) noteTiming(timing, repeat);
  return 'canvas';
}

/** Notes the camera's warm-up: the input's worst window over its first WARM seconds, and whether the effects are on yet. */
function noteWarm(warming, figures) {
  if (!state.warm) state.warm = { worstArea: 0, frames: 0, done: false };
  if (warming) {
    state.warm.worstArea = Math.max(state.warm.worstArea, figures.window.input.worstArea);
    state.warm.frames += 1;
  } else {
    state.warm.done = true;
  }
  canvas.dataset.warm = state.warm.done ? 'done' : 'counting';
  showCameraNote();
}

/**
 * The camera's note: its warm-up or that its picture never leaves the device, then, while the room is heard, that the
 * microphone's sound is never played, kept or sent (AU-20), and why the microphone stopped or could not be used, if it did.
 */
function showCameraNote() {
  const words = [state.warm?.done || state.recording ? CAMERA_ON : CAMERA_WARM, state.flipNote, hearingRoom() ? MICROPHONE_HEARD : '', state.microphoneNote].filter(Boolean).join(' ');
  if ($('camera-note').textContent !== words) $('camera-note').textContent = words; // not the same words each frame to a reader of the screen
}

// ---- Auto, the first choice of "Drawn at" (WB-51): a cap that steps down when the play falls behind ----

const PREVIEW_SMALLER = ' A smaller size under Tune, "Drawn at", plays more smoothly.';

/** The cap on the longer side that "Drawn at" gives now: Auto's rung, or the fixed choice's figure (0 for "Full"). */
function drawCap() {
  const value = $('draw-size').value;
  return value === 'auto' ? state.autoCap : Number(value);
}

/** Draws the video at the cap "Drawn at" gives now. A new size starts a new session, and Auto's judgment starts again. */
function applyDrawSize() {
  state.clip?.limit?.(drawCap());
  state.keepUp?.resized(performance.now());
  showPreviewSize();
}

/** The note's last sentence: while Auto has stepped down, the size drawn at and why; before, the pointer to "Drawn at". */
function showPreviewSize() {
  const clip = state.clip;
  const stepped = clip && $('draw-size').value === 'auto' && state.autoCap < RUNGS[0];
  const words = stepped
    ? ` The picture is drawn smaller, at ${clip.drawWidth} by ${clip.drawHeight}, so that it keeps up with the video. "Save video" draws at the size its own panel gives.`
    : PREVIEW_SMALLER;
  if ($('preview-size').textContent !== words) $('preview-size').textContent = words; // not the same words each frame to a reader of the screen
}

/**
 * Tells Auto's judgment that a new frame of `clip` is about to be drawn, with the frames the video has shown by now, and steps
 * down to the next rung when the play has fallen behind: the frame is then drawn smaller.
 */
function keepUpWith(clip, presented) {
  const keep = state.keepUp;
  if (!keep || state.clip !== clip || $('draw-size').value !== 'auto') return;
  if (!keep.frame(performance.now(), { presented, mediaTime: clip.frameTime })) return;
  const next = nextCap(clip.width, clip.height, state.autoCap);
  if (next === null) return;
  state.autoCap = next;
  clip.limit(next); // the judgment has started again by itself, with this frame as the new size's first
  showPreviewSize();
}

/** Auto back at its first rung (WB-51): a new video, another profile, or Auto chosen again. */
function resetAuto() {
  if (state.autoCap === RUNGS[0]) return;
  state.autoCap = RUNGS[0];
  if ($('draw-size').value === 'auto') applyDrawSize();
}

// ---- the page's own sounds for the room, in headphones (AU-21) ----

/**
 * The box "Play the page's sounds in headphones" shows while the room is heard, with its line: that it is for headphones
 * only, or that the profile makes no sound of its own. Hidden, it is unticked and the sounds stop.
 */
function showPlayRoom() {
  const shown = Boolean(hearingRoom());
  if ($('play-room-gate').hidden === shown) $('play-room-gate').hidden = !shown;
  if ($('play-room-note').hidden === shown) $('play-room-note').hidden = !shown;
  const words = makesSound(state.profile) ? HEADPHONES : NO_SOUND_OF_ITS_OWN;
  if ($('play-room-note').textContent !== words) $('play-room-note').textContent = words;
  if (!shown && $('play-room').checked) {
    $('play-room').checked = false;
    stopPlaying();
  }
}

/** The settings of the camera's sounds now: as a clip's sound takes them, with the camera's come-up and no come-down. */
function streamSettings() {
  return {
    intensity: state.profile ? state.intensity : 0,
    fixed: (state.profile?.sound ?? []).map((_, place) => ({ ...(state.soundOverrides[place] ?? {}) })),
    rise: courseSpan().rise,
    offset: state.playRoom?.offset ?? 0,
    on: $('sound-on').checked,
  };
}

/** The box is ticked: a fresh stream of the profile's made sounds, timed from the camera's seconds now. */
function startPlaying() {
  stopPlaying();
  const microphone = hearingRoom();
  if (!microphone || !$('play-room').checked) return;
  state.playRoom = { profile: state.profile, version: state.version, offset: state.clip.frameTime };
  microphone.play(state.profile, state.version, streamSettings()).then((on) => {
    if (on && state.microphone === microphone) sendReadings();
  }, () => {
    if (state.microphone !== microphone) return;
    $('play-room').checked = false;
    stopPlaying();
  });
}

/**
 * The readings for the voices, read once a page and only where the profile can play a voice, to the camera's sounds: once a
 * stream, since its worker keeps them over a fresh start and a change of settings. [Until HK-18 they were sent again at every
 * change of settings: four copies of 720,000 samples, about 11 MB, cloned to the worker and widened there each time.]
 */
function sendReadings() {
  const microphone = hearingRoom();
  const play = state.playRoom;
  if (!microphone || !play || play.readingsSent || !usesRecorded(state.profile, streamSettings().fixed)) return;
  if (Array.isArray(state.readings)) {
    play.readingsSent = microphone.voices(state.readings.map((x) => x.slice()));
    return;
  }
  if (state.readings) return; // being read, or could not be read: the voices are left out
  state.readings = 'reading';
  readVoices().then((samples) => {
    state.readings = samples;
    sendReadings();
  }, () => { state.readings = 'failed'; });
}

/** The camera's sounds stop at once: unticked, the room no longer heard, the camera stopped or the audio devices changed. */
function stopPlaying() {
  state.playRoom = null;
  state.microphone?.quiet();
}

/** The settings changed: the stream takes them, or starts afresh for another profile or version. */
function updateStream() {
  showPlayRoom();
  if (!state.playRoom) return;
  if (state.playRoom.profile !== state.profile || state.playRoom.version !== state.version) {
    startPlaying();
    return;
  }
  hearingRoom()?.setPlaying(streamSettings());
  sendReadings();
}

// ---- the timing line (WB-29): with `?timing` in the address, the milliseconds of a video's frame and the frames a second ----

const TIMING_WINDOW = 5000; // milliseconds of frames the line is worked out over
const timings = new URLSearchParams(location.search).has('timing') ? { frames: [], shown: 0 } : null;

/**
 * Notes a frame's milliseconds (`grab`, from reading the video, is set before the draw) and shows their means over the last
 * TIMING_WINDOW, with the new frames drawn a second over the same time.
 */
function noteTiming(timing, repeat) {
  const now = performance.now();
  timings.frames.push({ at: now, repeat, grab: timings.grab ?? 0, ...timing });
  while (timings.frames.length && timings.frames[0].at < now - TIMING_WINDOW) timings.frames.shift();
  if (now - timings.shown < 250) return; // the line is written at most four times a second
  timings.shown = now;
  const all = timings.frames;
  const mean = (key) => all.reduce((sum, frame) => sum + frame[key], 0) / all.length;
  const fresh = all.filter((frame) => !frame.repeat);
  const span = fresh.length > 1 ? (fresh.at(-1).at - fresh[0].at) / 1000 : 0;
  const rate = span > 0 ? `${((fresh.length - 1) / span).toFixed(2)} new frames drawn a second` : 'fewer than two new frames drawn';
  const line = $('timing');
  line.hidden = false;
  line.textContent = `A frame, in milliseconds: reading the video ${mean('grab').toFixed(1)}, the draw ${mean('draw').toFixed(1)}, the follow ${mean('follow').toFixed(1)}, the flash count ${mean('count').toFixed(1)}, the read-back ${mean('read').toFixed(1)}. ${rate} over the last ${TIMING_WINDOW / 1000} seconds, at ${canvas.width} by ${canvas.height}.`;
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
  $('guard-retry').hidden = !guard.stay || guard.off; // in "Show as made" (FL-07) the guard says nothing and shows no button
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
 * pass with none (the move landed on the frame already on show). `target` is the time moved to. A busy browser can tell of the last
 * frame from before the move after it has begun: that one is not taken for the frame it brings (`fromBefore`, HK-37).
 */
function startJump(target) {
  if (!state.clip) return;
  stalePicture();
  moveCourse(target);
  state.lapLast = null; // a move stays in the loop of the course the video is in (WB-38)
  state.lapTarget = target; // and a frame from before it is not counted (HK-26)
  state.courseAt = null; // the course going back by a move is not the course starting again (PF-05)
  state.guard.jump(); // the next new frame has a step of 0; `d`, the stay and the counter's window stay (the counter runs on the guard's clock)
  dropSession();
  clearTimeout(state.jump?.timer); // a jump already waiting for its frame waits again
  state.jump = { from: state.clip.frameTime, target, landed: false, held: false, refused: false, expired: false, timer: null };
}

/**
 * True while a jump has not yet brought its frame, so that this draw is not made. `fromFrame` is true for a draw
 * that the browser's presenting of a frame asked for. Ends the jump when the draw may go on.
 */
function jumpHolds(fromFrame) {
  const jump = state.jump;
  if (!jump || !state.clip) return false;
  const brought = fromFrame && !fromBefore(state.clip.frameTime, jump);
  if (fromFrame && !brought) jump.refused = true;
  if (!jump.landed && !jump.expired) {
    if (brought) jump.held = true;
    return true;
  }
  if (jump.expired || jump.held || brought) {
    clearTimeout(jump.timer);
    state.jump = null;
    return false;
  }
  return true;
}

/** The move has finished. Paused, a frame presented during it is drawn now. Otherwise the next frame presented is waited for, for 300 ms at most. */
function landJump() {
  const jump = state.jump;
  if (!jump) return;
  jump.landed = true;
  clearTimeout(jump.timer); // two moves in a row can end twice
  if (jump.held && !playing()) {
    scheduleDraw();
  } else {
    // Either the move landed on the frame already on show, so that none comes, or the new frame is on its way, or its frame was refused
    // wrongly (`fromBefore`). While the video plays the next frame is on its way too, and is waited for even where one was presented during the
    // move: in a drag that one can be the last step's. In a video whose frames stand for seconds it is seconds away, so the frame told of is
    // drawn after 300 ms. With none told of the wait goes on: drawn now, the picture would have the old place's time.
    jump.timer = setTimeout(() => {
      jump.expired = true;
      if (!playing()) scheduleDraw();
      else if (jump.refused || jump.held) draw();
    }, 300);
  }
}

/** A session's key without the size it draws at. */
const sizeless = (key) => key.replace(/\|\d+x\d+\|/, '|');

/**
 * Gives up the session, and with it the numbering: a new session starts again at frame 0. With `goesOn`, after a loss of the graphics or for
 * another size, what is behind the eyelids goes on in the next one: a press during a blink carries on that blink's scene, which no clock tells (FX-93),
 * and so does the view that stays behind the lids (FX-101).
 */
function dropSession(goesOn = false) {
  if (!goesOn || state.session) state.look?.left.letGo();
  if (!goesOn) state.look = null;
  else if (state.session) state.look = { of: sizeless(state.session.key), left: state.session.session.leave() };
  state.session?.session.dispose();
  state.session = null;
  state.calm?.rest.reset();
  state.calm?.eyes.reset();
  state.frames = 0;
  state.last = null;
}

/** Something is on the canvas: the opening video's first frame, which lay over it from the first paint, goes (PF-05). */
const uncover = () => { $('first')?.remove(); };

/** Draws what is on show: the picture, or the video's frame on show, which it reads and draws under its own time. */
function draw(fromFrame = false) {
  const profile = current();
  $('another').disabled = !profile; // there is a version only while something is drawn through a profile or an effect (WB-48)
  if (!profile) return;
  if (jumpHolds(fromFrame)) return; // the video has been moved and its new frame has not come: nothing of the old frame is drawn
  if (api.gpu.lost) return; // `graphicsBack` draws once they are back (WB-68)
  if (state.recording) { drawRecorded(); return; }
  if (state.compare) { drawInput(); return; }
  if (!state.flashMode) { drawUnanswered(); return; } // the flash notice is up: the input as it is, and no effect (FL-07)
  const gate = needsFlashBox(profile);
  $('flash-gate').hidden = !gate;
  try {
    // Reading the frame can fail too: that is a message on the page, as a refusal is, and the next frame is still asked for.
    const grabbed = timings ? performance.now() : 0;
    const source = state.clip ? state.clip.grab() : state.image;
    if (timings) timings.grab = performance.now() - grabbed;
    if (!source) return;
    const seconds = state.clip ? state.clip.frameTime : 0; // a still picture is at 0 seconds
    updateSliders(seconds); // the sliders show the profile in use, drawn or not
    if (gate && !$('flash-ok').checked) {
      holdBack('This can flash, so nothing is drawn until you tick the box below.');
      return;
    }
    const intensity = state.profile ? state.intensity : 0;
    // A chosen picture that waits for its first Play is drawn alone, as the sample picture is: to a clip, second 0 is in the middle
    // of a blink, and the photo would wait in the dark (WB-66).
    const alone = !state.clip || (state.clip.still && state.clip.fresh);
    state.shown = !alone
      ? renderClipFrame(source, profile, intensity, seconds, gate && $('flash-ok').checked)
      : api.renderParsed(source, profile, intensity, state.overrides, { allowFlicker: gate, seconds, eyes: eyesNow(), version: state.version });
    state.shownVersion = state.version;
    canvas.dataset.drawnVersion = String(state.version); // the version of the draw that `data-draws` counts next, for the tests (WB-75)
    state.shownFrom = source; // the very frame that was drawn from, set in the same step as `shown`
    if (alone) canvas.dataset.damp = '1'; // a still picture has no time, so nothing can flash and nothing is damped
    uncover();
    canvas.dataset.draws = String(Number(canvas.dataset.draws || 0) + 1);
    $('save').disabled = state.savingPhoto;
    $('save-note').hidden = true;
    if (messageFrom === 'draw') showMessage('');
    sharpenSoon();
  } catch (error) {
    // A refusal is a message on the page. Nothing new is drawn, and nothing goes to the console.
    const { clip } = state;
    if (error instanceof GraphicsLost) return; // lost during this draw: `graphicsLost` says so
    const large = clip?.still && tooLarge(error, clip.drawWidth, clip.drawHeight);
    const smaller = large && [...$('draw-size').options].map((o) => Number(o.value)).find((cap) => cap > 0 && cap < Math.max(clip.drawWidth, clip.drawHeight));
    holdBack(smaller ? `This device cannot draw this photo at ${clip.drawWidth} by ${clip.drawHeight}. Choose ${smaller} under Tune, "Drawn at".` : error.message);
  }
}

// ---- a paused photo drawn sharp (WB-70) ----

const SHARPEN_AFTER = 500; // milliseconds a photo stands paused, with nothing changed, before it is drawn larger. Guessed (WB-70)
let sharpTimer = null;
const sliding = new Set(); // the pointers that are down on a slider: the page must not stand still in the middle of a drag

/** The photo has been drawn at Auto's size: if it stands paused, the larger picture comes half a second after the last such draw. */
function sharpenSoon() {
  const { clip } = state;
  clearTimeout(sharpTimer);
  if (clip?.still && clip.paused) sharpTimer = setTimeout(() => sharpen(clip), SHARPEN_AFTER);
}

/**
 * Under Auto, which makes the picture smaller while it plays, a paused photo is drawn once more at Auto's first size: by itself, as
 * "Save picture" draws it (`photoFrame`), off the screen and then shown, softened as the flash guard left it. The play's own
 * session, the guard and the count of draws are not touched, so the next draw is at the size Auto had. Where the photo is drawn
 * that large already nothing is done: a second draw would only take the trails away.
 */
function sharpen(clip) {
  if (state.clip !== clip || !clip.paused || !clip.sharpens || !state.shown || $('draw-size').value !== 'auto') return;
  // The half second is counted again once these are over: from a draw of their own, or, for a slider let go, a save that ended and a
  // photo that waited for the graphics and is paused, from the call of `sharpenSoon` there.
  if (sliding.size || state.compare || eyes.held || eyesFrame || pending || state.jump || state.savingPhoto || api.gpu.lost || resumeClip === clip) return;
  const { width, height } = clip.sizeWithin(RUNGS[0]);
  if (canvas.width === width && canvas.height === height) return; // Auto draws it that large, or it is on show already
  const { gl } = api.gpu;
  const memoryLeft = () => !api.gpu.lost && gl.getError() !== gl.OUT_OF_MEMORY;
  let drawn = false;
  try {
    for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++); // an error from before is not this draw's
    const picture = photoFrame(clip, clip.at(width, height), current(), width, height, state.guard.off ? 1 : state.guard.d);
    if (memoryLeft() && picture.data[3] === 255) { // graphics lost during the read give an empty picture
      renderer.showInput(picture, true);
      drawn = memoryLeft();
    }
  } catch { /* the smaller picture stays */ }
  api.gpu.trim(); // the larger textures are not kept
  if (drawn) return;
  clip.sharpens = false; // not tried again for this photo: a draw that costs a phone its graphics would do so at every pause
  if (canvas.width !== clip.drawWidth) draw(); // it failed as it was shown
}

// ---- the graphics taken away and given back (WB-68) ----

/** Said where the graphics are lost while "Save picture" draws a photo (WB-66). It stays once they are back: the file did not come. */
const GRAPHICS_GONE = 'The picture was not saved, because this device took the graphics back. Choose a smaller size and save again.';

const GRAPHICS_WAIT = 3000; // milliseconds without the graphics before "Start again" is offered
const SAVE_LOST = 'Saving stopped, because this device took the graphics back. No file was made. Save again once the picture is back.';
let graphicsTimer = null;
let resumeClip = null; // the clip that plays once they are back: it was playing when they were lost, or was asked to play since

/**
 * The browser took the graphics away: nothing is drawn, a save stops, and the video and its sound stop as a pause stops them, so
 * that the place is kept. The camera has no pause and runs on.
 */
function graphicsLost() {
  state.saving?.abort(); // `startSave` says why
  if (playing() && !state.clip.live) {
    resumeClip = state.clip;
    state.clip.pause();
    showPosition(); // the button goes on saying "Pause", which takes the playing on back
  }
  state.shown = null; // what is on the canvas is no longer the picture
  state.shownFrom = null;
  $('save').disabled = true;
  $('graphics-again').hidden = true;
  $('graphics-note').hidden = false;
  $('stage').dataset.graphics = 'lost'; // hides the canvas, which Chrome shows as a white box: the last picture is gone with the graphics
  clearTimeout(graphicsTimer);
  graphicsTimer = setTimeout(() => { $('graphics-again').hidden = false; }, GRAPHICS_WAIT);
}

/**
 * They are back, on the same canvas or a new one: a new session draws the picture with everything as it was set. To the flash
 * guard this is a move in the video: its `d`, stay and count are kept. The effects are made ready again before the video plays on.
 */
async function graphicsBack() {
  canvas = api.gpu.canvas;
  clearTimeout(graphicsTimer);
  if (document.activeElement === $('graphics-again')) focusPicture();
  $('graphics-note').hidden = true;
  delete $('stage').dataset.graphics;
  dropSession(true);
  if (state.clip) state.guard.jump();
  warmAgain();
  draw();
  if (!state.flashMode) { prepareAhead(); return; }
  const clip = resumeClip;
  if (!clip) return;
  await prepareAhead(PREPARE_AT_MOST);
  if (api.gpu.lost || resumeClip !== clip) return; // lost again: it plays on after that
  resumeClip = null;
  showPosition();
  if (state.clip !== clip || !clip.paused || state.saving) return;
  try { await clip.play(); } catch { /* the browser wants a press first: Play is on the picture */ }
  showPosition();
}

/** A camera whose warm-up was cut short: the room was not counted to its end, so it starts again before any effect is drawn over it (WB-33). */
function warmAgain() {
  if (!state.clip?.live || state.warm?.done) return;
  state.warm = null;
  state.warmFrom = state.clip.frameTime;
}

/** The focus of a button that goes away moves to Play, or, over a picture that has none, to the first button on the picture. While the flash notice hides those it goes to the notice. */
function focusPicture() {
  if (!$('flash-notice').hidden) { focusNotice(); return; }
  const play = $('play');
  (play.offsetParent ? play : $('compare')).focus({ preventScroll: true });
}

/** Whether `error` came of a picture of `width` by `height` being more than the device's graphics can hold (WB-66). */
function tooLarge(error, width, height) {
  if (api.gpu.lost) return false; // the graphics have stopped, and a smaller size does not bring them back
  return Math.max(width, height) > api.gpu.limit() || error instanceof RangeError || /framebuffer is not complete/.test(error.message);
}

/**
 * Compare with the original (WB-31): the input picture, or the video's frame on show, goes to the canvas as it is. It needs
 * no guard, so nothing the guard, the session or the draw count keep is touched: on release the page is as it was.
 */
function drawInput() {
  try {
    const source = state.clip ? state.clip.grab() : state.image;
    if (!source) return;
    renderer.showInput(source);
    uncover();
    canvas.dataset.compareDraws = String(Number(canvas.dataset.compareDraws || 0) + 1);
  } catch (error) {
    if (error instanceof GraphicsLost) return;
    showMessage(`The original could not be shown: ${error.message}`, 'draw');
  }
}

/** The input as it is, behind the flash notice (FL-07): no effect, no guard, no draw counted. */
function drawUnanswered() {
  try {
    const source = state.clip ? state.clip.grab() : state.image;
    if (!source) return;
    renderer.showInput(source);
    uncover();
    canvas.dataset.unanswered = String(Number(canvas.dataset.unanswered || 0) + 1);
  } catch (error) {
    if (error instanceof GraphicsLost) return;
    showMessage(`The picture could not be shown: ${error.message}`, 'draw');
  }
}

// ---- the flash notice and its two modes (FL-07) ----

const FLASH_KEY = 'sensorium.flashing';
const MODES = ['made', 'reduce'];
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function readFlashMode() {
  try {
    const value = localStorage.getItem(FLASH_KEY);
    return MODES.includes(value) ? value : null;
  } catch {
    return null;
  }
}

/** Shows the notice over the picture. With reduced motion asked for, "Reduce flashing" has the focus. `first.js` has shown it already, focus and all, on most visits (PF-05). */
function openNotice() {
  if (!$('flash-notice').hidden) return;
  $('flash-notice').hidden = false;
  $('flash-mode-group').hidden = true;
  $('stage').dataset.notice = 'open';
  focusNotice();
}

function focusNotice() {
  (reducedMotion() ? $('flash-reduce') : $('flash-notice-title')).focus({ preventScroll: true });
}

/**
 * The visitor's answer, from the notice or the control under it: 'made' draws the profile as it is tuned, with no softening;
 * 'reduce' runs the flash guard (WB-09, WB-10). The answer is kept on this device and the notice is not shown again.
 */
function setFlashMode(mode) {
  if (!MODES.includes(mode)) return;
  const first = !state.flashMode;
  state.flashMode = mode;
  state.guard.setOff(mode === 'made'); // back to 'reduce', the guard starts afresh and acts from the next frame
  try { localStorage.setItem(FLASH_KEY, mode); } catch { /* not kept: the notice is shown on the next visit */ }
  $('flash-notice').hidden = true;
  delete $('stage').dataset.notice;
  $('flash-mode').value = mode;
  $('flash-mode-group').hidden = false;
  $('app').dataset.flashMode = mode;
  showGuard();
  stalePicture();
  offerSaved(); // a saved video that flashes is offered in "Show as made"
  scheduleDraw();
  if (first) { onAnswered(); playStill(); }
}

/**
 * The test video the page opened on (WB-36, step 4; WB-39 for every visit) plays once the flash notice is answered, on a first
 * visit, or at once where the answer was kept. Where the device asks for reduced motion it waits on its first frame, drawn,
 * for a press of Play. It is started once: nothing is started again by a later call. A save under way has paused it, and it stays so.
 */
function onAnswered() {
  if (state.saving || !opening || !state.flashMode || !state.before?.test || !state.clip || state.clip.live || !state.clip.paused) return;
  opening = false;
  if (reducedMotion()) return; // it stands drawn at the intensity set (`beginCourse`)
  const { from } = state;
  openingClip = state.clip;
  beginCourse(); // at 0, wherever it stands
  if (state.from !== from) updateSound();
  togglePlay();
}

const PREPARE_AT_MOST = 1500; // milliseconds: how long a later visit's video waits on its first frame for the effects

/**
 * Makes effects ready before they are drawn (WB-61, lib/prepare.js), so that the page does not stop as each comes in. While the
 * flash notice is up it goes through the profile in use and then the others of the list, each once, for as long as the notice is
 * unanswered; a profile chosen meanwhile is the next. On a later visit, given `most`, it takes the profile in use alone and at most
 * so many milliseconds before the video plays. It gives way at once to anything the visitor does that starts or changes the
 * picture, and to a save.
 */
async function prepareAhead(most = null) {
  const { clip } = state;
  if (!clip) return; // a picture, or something still being read, was chosen while the photograph was on its way
  const end = performance.now() + (most ?? Infinity);
  const { generation } = api.gpu; // graphics lost and back start this again themselves (WB-68)
  const going = () => !api.gpu.lost && api.gpu.generation === generation && state.clip === clip && clip.paused && !state.saving && performance.now() < end && (most !== null || !state.flashMode);
  // A turn for the page between two effects, so that the picture shows and a press is answered.
  const pause = () => new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve, 0)); });
  let count = 0;
  const onDrawn = () => { canvas.dataset.prepared = String(++count); };
  const names = most === null ? [...$('profile-list').options].filter((o) => o.value && o.value !== '#file' && !o.disabled).map((o) => o.value) : [];
  const taken = new Set(); // the names of the profiles taken so far
  while (going()) {
    const name = [state.profile && state.profileName, ...names].find((one) => one && !taken.has(one));
    if (!name) return;
    taken.add(name);
    try {
      let { profile } = state;
      if (name !== state.profileName) {
        const response = await fetch(`profiles/${encodeURIComponent(name)}.json`);
        if (!response.ok) continue;
        profile = api.parse(await response.json(), name);
      }
      await prepareProfile(renderer, profile, { going, pause, onDrawn });
    } catch { /* not prepared: choosing it says what is wrong with it */ }
  }
}

/**
 * A picture the visitor chose plays at once (WB-66): when it is shown, or, chosen behind the flash notice, once that is answered.
 * Where the device asks for reduced motion it waits, drawn, for a press of Play.
 */
function playStill() {
  if (state.clip?.still) playOpened();
}

/** Plays what the page has just opened, a chosen picture or a recording of the camera (WB-76), as `playStill` says. */
function playOpened() {
  const { clip } = state;
  if (!clip?.paused || !state.flashMode || reducedMotion()) return;
  if (api.gpu.lost) resumeClip = clip; else clip.play(); // unseen, it would run on under a dark picture (WB-68)
  showPosition();
}

/** True for a visit that found no answer to the flash notice kept: the page opens with the first profile (WB-36). */
let firstVisit = false;

/** True until the profile a visit opens with is chosen (PF-05): what the markup shows of the page stands until then. */
let starting = true;

/** True until the test video the page opened on has been started (`onAnswered`). */
let opening = true;

/**
 * This tab's sessionStorage key that opens the page on the still sample picture, as every later visit opened before WB-39. The
 * browser tests written for the picture set it (`openPage`'s `start`, web/tests/support.mjs); a visitor's page never does.
 */
const START_KEY = 'sensorium.start';

function startsStill() {
  try { return sessionStorage.getItem(START_KEY) === 'still'; } catch { return false; }
}

/**
 * The sound starts with the visitor's first press (WB-39). A browser holds sound back until a tap, a click or a key, and the
 * test video plays at once on a later visit, before anything is pressed. Each press anywhere on the page asks for the sound,
 * from inside the press, until the sound runs; then the page stops listening.
 */
function startSoundOnPress() {
  const presses = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  const press = () => {
    if (sound.context?.state === 'running') {
      for (const type of presses) document.removeEventListener(type, press, true);
      return;
    }
    sound.resume();
  };
  for (const type of presses) document.addEventListener(type, press, true);
}

// ---- closed eyes (FX-47) ----

// The seconds the visitor's button takes the scene to the field, and back. Guessed.
const EYES_RAMP = 0.25;
// The button's state: held or not, `p` at the last press or release (`from`) and its wall time in seconds (`at`), and `e_p`
// as it was at the last release (`since`). It is kept in no link and no memory, and nothing but the button changes it.
// `press` is the number of the press, from 0 (FX-91): what is behind the eyelids may differ from one to the next. A press let go before
// the eyes were shut showed nothing, and the next one has its number.
const eyes = { held: false, from: 0, at: 0, since: 0, press: -1 };
let eyesFrame = 0;

/**
 * The button at this wall time, as `Session.frame` takes it (`{ p, since, seconds }`), or null while the eyes are open. `p` climbs
 * from where it was to 1 over EYES_RAMP seconds after a press and falls to 0 as fast after a release. `since` (`e_p`) is the wall
 * seconds since `p` reached 1 in this hold (0 until it has: a press starts it again), and holds its value after a release.
 * `seconds` is the closed picture's clock: the wall seconds since the page loaded.
 * Once the button is let go it also gives `from`, `p` at the release, and `gone`, the seconds since the release, for the linger
 * (WB-50). While it is held it gives neither, so the button lingers not at all.
 */
function eyesState(now = performance.now() / 1000) {
  const gone = Math.max(now - eyes.at, 0);
  if (eyes.held) {
    const reached = eyes.at + (1 - eyes.from) * EYES_RAMP;
    return { p: Math.min(1, eyes.from + gone / EYES_RAMP), since: now >= reached ? now - reached : 0, seconds: now, press: eyes.press };
  }
  return { p: Math.max(0, eyes.from - gone / EYES_RAMP), since: eyes.since, seconds: now, press: eyes.press, from: eyes.from, gone };
}

/** The chosen profile's `closed.linger` in seconds (WB-50), 0 with none (a single effect has no `closed`). */
function lingerNow() {
  return state.profile?.closed?.linger ?? 0;
}

/** Whether the button's state at this wall time still asks for a draw: `p` above 0, or its linger running (WB-50). */
function eyesShowing(button) {
  return button.p > 0 || (button.from > 0 && button.gone < lingerNow());
}

/** What a frame is drawn with: the button's state while `p` is above 0 or its linger runs (WB-50), null otherwise. */
function eyesNow() {
  const now = eyesState();
  return eyesShowing(now) ? now : null;
}

// ---- versions (WB-48) ----

/**
 * One version of a profile's raw data, parsed (PF-02): its choices taken and its spreads applied (`versionedWith` of
 * lib/profile.js), checked against `fileName` as the data itself is. Gives `{ parsed, taken }`, `taken` without the choices
 * that change nothing in this version (`tellingChoices`). It refuses what `api.parse` refuses.
 */
function versionParse(raw, version, fileName = null) {
  const { profile, taken } = api.versionOf(raw, version, fileName);
  const parsed = api.parse(profile, fileName);
  return { parsed, taken: tellingChoices(raw, parsed, taken) };
}

/**
 * The line of "What am I seeing" that names the options of the version on show (PF-02): for a profile with choices, at every
 * version, the first included; nothing for a profile without them.
 */
function showVersionLine() {
  const line = $('seeing-version');
  const taken = state.profile ? state.taken : [];
  const words = taken.length ? `This version: ${taken.map(({ choice, option }) => `${choice}: ${option}`).join('; ')}` : '';
  if (line.textContent !== words) line.textContent = words;
  line.hidden = !words;
}

/** Shows the version line, which is hidden until "Another version" has been pressed: before that there is none to go back to. The version is noted on `#app` for the tests. */
function showVersion() {
  $('app').dataset.version = String(state.version);
  const left = state.versionsLeft.length > 0;
  $('version').hidden = !left;
  $('version-words').textContent = left ? `Version ${state.version}` : '';
}

/**
 * Puts another number in place of the version's, and with it the profile's choices and spreads of that version (PF-02), from the
 * data as it was read. Not through `adopt`: the sliders a visitor moved stay where they are, and hold their parameters in every
 * version. It draws nothing and makes no sound.
 */
function takeVersion(version) {
  state.version = version;
  if (state.profile && state.raw) {
    const next = versionParse(state.raw, version, state.rawName);
    state.profile = next.parsed;
    state.taken = next.taken;
  }
  showVersionLine();
}

/**
 * Changes the version, in this order: the number, the save (a video of the old version is no longer offered), the session
 * (and, for a video, a step of 0 at the next frame, as a move does, without a new guard), the draw and the sound.
 */
function setVersion(version) {
  takeVersion(version);
  forgetSave();
  dropSession();
  if (state.clip) state.guard.jump();
  showVersion();
  scheduleDraw();
  updateSound();
}

/**
 * A whole number by chance, from 0 up to and not including 2 to the 32nd. Chance enters the page here and nowhere else, for three things: the
 * version a visit opens on, "Another version", and the version something new on show is dealt (`dealVersion`).
 */
const chance = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** Another version's number, by chance: from 1 to 2147483647, never 0 and never the one in use. */
function otherVersion() {
  let version;
  do version = 1 + (chance() % 2147483647); while (version === state.version);
  return version;
}

/** A press of "Another version". */
function anotherVersion() {
  if ($('another').disabled) return;
  const version = otherVersion();
  state.versionsLeft.push(state.version);
  state.versionChosen = true;
  setVersion(version);
}

/**
 * Something new comes on show, in a version of its own (WB-75): a picture or video of the visitor's, another scene of the page, or the
 * camera. [What a draft shows once the picture is gone depends on the version alone, so two photos gave one film.] A version the
 * visitor chose stays, and so does 0, the profile as written. `show` calls this before it puts anything on show, so nothing is
 * drawn here and no sound is made: both follow, once. The version left is not one to go back to, and the line stays hidden, since nothing was pressed.
 */
function dealVersion() {
  if (state.versionChosen || state.version === 0) return;
  takeVersion(otherVersion());
  showVersion();
}

/** "Back to the one before": the version the last press of "Another version" left, and so on back to the one the first of those presses left. */
function versionBefore() {
  if (!state.versionsLeft.length) return;
  state.versionChosen = true;
  setVersion(state.versionsLeft.pop());
}

/** The button is pressed (`shut` true) or pressed again: the eyes close, or open. */
function setEyes(shut) {
  stalePicture();
  const now = performance.now() / 1000;
  const was = eyesState(now);
  const press = shut && (eyes.press < 0 || eyes.since > 0) ? eyes.press + 1 : eyes.press;
  Object.assign(eyes, { held: shut, from: was.p, at: now, since: shut ? 0 : was.since, press });
  const button = $('closed-eyes');
  const words = shut ? 'Open your eyes' : 'Close your eyes';
  button.setAttribute('aria-pressed', String(shut));
  button.setAttribute('aria-label', words);
  button.querySelector('.words').textContent = words;
  canvas.dataset.eyes = shut ? 'closed' : 'open';
  sound.shut(shut).catch(() => {}); // the closed eyes are heard too (AU-28)
  eyesLoop();
}

/**
 * While `p` is above 0, the button is held or its linger runs (WB-50), a still picture or a paused video is drawn again every
 * animation frame, so that the scene goes and the closed picture moves on its own clock; a playing video's own frames do it.
 * One more draw after `p` has come back to 0 and the linger has run out shows the open picture.
 */
function eyesLoop() {
  if (eyesFrame) return;
  const step = () => {
    eyesFrame = 0;
    // Looked at before the draw: a slow one can outlast the last of the ramp, and the picture would then stay a little dark (PF-05).
    const more = eyesShowing(eyesState());
    if (!playing() && api) draw();
    if (eyes.held || more) eyesFrame = requestAnimationFrame(step);
  };
  eyesFrame = requestAnimationFrame(step);
}

/** The compare button or key goes down: the input is shown and its own sound is heard. */
function startCompare() {
  if (state.compare || !api) return;
  state.compare = true;
  $('compare').setAttribute('aria-pressed', 'true');
  canvas.dataset.compare = 'on';
  sound.compare(true);
  draw();
}

/** It comes up: the effects are drawn again, at once, and the sound the settings make is heard again, not made again. */
function endCompare() {
  if (!state.compare) return;
  state.compare = false;
  $('compare').setAttribute('aria-pressed', 'false');
  delete canvas.dataset.compare;
  sound.compare(false);
  // A video that played on while the original was shown has moved on without the guard or the effects seeing its frames:
  // the frame now is drawn as the first after a move, as a jump is, and the guard's `d`, stay and count stay as they were.
  if (state.clip && state.last !== null && state.last.running !== courseSeconds(state.clip.frameTime)) {
    state.guard.jump();
    dropSession();
  }
  draw();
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

// A person's picture has come that the frame on show was drawn without: a picture that stands still is drawn once more, with them in it (FX-93).
onCome(() => { if (api && owed(api.gpu)) scheduleDraw(); });

// ---- the controls for the current profile or effect ----

/** The effect rows a visitor has opened, by kind, place in the list and effect name, so that a row stays open when the controls are built again. */
const openRows = new Set();

/**
 * An effect's row under Tune (WB-36): a button with its name and a bar of its strength, which opens what it does, where its
 * figures come from and its sliders. `key` names the row in `openRows`; `first` opens it while the visitor has opened none.
 */
function effectRow(kind, place, name, title, key, first) {
  const row = document.createElement('section');
  row.className = 'fx';
  row.dataset.place = String(place);
  row.dataset.effect = name;
  const head = document.createElement('button');
  head.type = 'button';
  head.className = 'fx-head';
  const bodyId = `${kind}-row-${place}`;
  head.setAttribute('aria-controls', bodyId);
  const words = document.createElement('span');
  words.textContent = title;
  const mini = document.createElement('span');
  mini.className = 'mini';
  mini.setAttribute('aria-hidden', 'true');
  mini.append(document.createElement('b'));
  const chev = document.createElement('span');
  chev.className = 'chev';
  chev.setAttribute('aria-hidden', 'true');
  chev.textContent = '⌄';
  head.append(words, mini, chev);
  const body = document.createElement('div');
  body.className = 'fx-body';
  body.id = bodyId;
  const open = openRows.has(key) || (first && openRows.size === 0);
  head.setAttribute('aria-expanded', String(open));
  body.hidden = !open;
  head.addEventListener('click', () => {
    const now = head.getAttribute('aria-expanded') !== 'true';
    head.setAttribute('aria-expanded', String(now));
    body.hidden = !now;
    if (now) openRows.add(key); else openRows.delete(key);
  });
  row.append(head, body);
  return { row, body };
}

/** Where an effect's figures in the profile come from, folded: the sources run long, and are there for whoever tunes. */
function figuresOf(use) {
  const fold = document.createElement('details');
  fold.className = 'from';
  const summary = document.createElement('summary');
  summary.textContent = `Figures ${use.standing}: where they come from`;
  const figures = document.createElement('p');
  figures.className = 'figures';
  figures.textContent = `Standing of these figures: ${use.standing}. Source: ${use.source}`;
  fold.append(summary, figures);
  return fold;
}

function buildControls() {
  const profile = current();
  const holder = $('effect-controls');
  holder.replaceChildren();
  $('sound-controls').replaceChildren();
  if (state.profile || !starting) $('intensity-group').hidden = !state.profile;
  showRise();
  $('single').hidden = Boolean(state.profile);
  $('reset-group').hidden = !state.profile; // with no profile there is nothing to go back to
  $('keep-group').hidden = !state.profile; // what is kept is a profile (WB-32)
  $('keep-none').hidden = Boolean(state.profile);
  showAbout();
  syncChips();
  if (!profile) return;
  const sliderRow = (param, place, kind, onValue) => {
    const row = document.createElement('div');
    row.className = kind === 'sound' ? 'sound-param' : 'param';
    row.dataset.place = String(place);
    row.dataset.param = param.name;
    const id = `${kind === 'sound' ? 'sound' : 'param'}-${place}-${param.name}`;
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
    // What the parameter does is said to a reader of the screen with the slider, and shown when the pointer rests on it: on the
    // page, an effect's own description is shown once, when its row is opened (WB-36).
    const does = document.createElement('p');
    does.className = 'does';
    does.id = `${id}-does`;
    does.textContent = param.does;
    slider.setAttribute('aria-describedby', does.id);
    row.title = param.does;
    slider.addEventListener('input', () => {
      // The slider moves in hundredths of the span, and a default or an end of the range may lie between two
      // of them. A slider within half a step of one of those three has that exact value.
      const half = (param.high - param.low) / 200;
      let value = Number(slider.value);
      const nearest = [param.default, param.low, param.high].reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));
      if (Math.abs(value - nearest) <= half) value = nearest;
      fillOf(slider);
      onValue(value);
    });
    row.append(label, slider, output, does);
    return row;
  };
  // An effect a list holds more than once reads ", 1 of 2", ", 2 of 2" in its rows' headings, so that the rows tell apart.
  const numbered = (list, name, place) => {
    const same = list.map((use, at) => (use.effect.name === name ? at : -1)).filter((at) => at >= 0);
    return same.length > 1 ? `, ${same.indexOf(place) + 1} of ${same.length}` : '';
  };
  profile.effects.forEach((use, place) => {
    const { row, body } = effectRow('effect', place, use.effect.name, use.effect.name + numbered(profile.effects, use.effect.name, place), `effect:${place}:${use.effect.name}`, place === 0);
    const summary = document.createElement('p');
    summary.className = 'summary';
    summary.textContent = use.effect.summary;
    body.append(summary);
    if (state.profile) body.append(figuresOf(use));
    for (const param of use.effect.params) {
      body.append(sliderRow(param, place, 'picture', (value) => {
        (state.overrides[place] ??= {})[param.name] = value;
        stalePicture();
        scheduleDraw();
        if (use.effect.name === 'blinks') updateSound(); // the sound follows the picture's blinks (AU-13)
      }));
    }
    holder.append(row);
  });
  // The sound effects of the profile's `sound` list (WB-28), each in a row of its own, under Tune's "Sound".
  const soundList = state.profile?.sound ?? [];
  soundList.forEach((use, place) => {
    const { row, body } = effectRow('sound', place, use.effect.name, `${use.effect.title || use.effect.name}${numbered(soundList, use.effect.name, place)}`, `sound:${place}:${use.effect.name}`, false);
    row.classList.add('sound');
    const summary = document.createElement('p');
    summary.className = 'summary';
    summary.textContent = `${use.effect.summary} It changes a video's sound, and nothing in the picture.`;
    body.append(summary);
    body.append(figuresOf(use));
    // Every sound parameter the page makes has a slider (`soundParamInPage`); since AU-12 that is all of them.
    for (const param of use.effect.params.filter((p) => soundParamInPage(use.effect.name, p.name))) {
      body.append(sliderRow(param, place, 'sound', (value) => {
        (state.soundOverrides[place] ??= {})[param.name] = value;
        updateSliders();
        updateSound();
      }));
    }
    $('sound-controls').append(row);
  });
  updateSliders();
}

// ---- the substance buttons and what the profile is (WB-36) ----

/** The names the substance buttons show, by profile. A profile not named here shows its own name. */
const LABELS = {
  'psilocybin-draft': 'Psilocybin',
  'lsd-draft': 'LSD',
  'dmt-draft': 'DMT',
  'ketamine-draft': 'Ketamine',
  'deliriants-draft': 'Deliriants',
};
const labelOf = (name) => LABELS[name] ?? name;

/**
 * The row of substance buttons (WB-36): the drafts of the profile list, a profile from a file, and "None". The list, under Tune,
 * stays the page's record of what is chosen, for the keys, a link and a file, and holds the profiles that have no button (none
 * today: the first ketamine version left the list, HK-07). A press chooses the entry, as choosing it in the list does.
 */
const wired = new WeakSet(); // the buttons that answer a press already
function buildChips() {
  const row = $('substances');
  const have = new Map([...row.children].map((chip) => [chip.dataset.profile, chip])); // those of the markup are kept, pictures and all (PF-05)
  const chips = [];
  // A button for each draft (the page's substances), a profile from a file, and "None". The list under Tune has every entry.
  const options = [...$('profile-list').options];
  const entries = [...options.filter((o) => /-draft$/.test(o.value) || o.value === '#file'), options.find((o) => o.value === '')];
  for (const option of entries) {
    if (!option) continue;
    const words = option.value === '' ? 'None' : option.value === '#file' ? option.textContent : labelOf(option.value);
    const old = have.get(option.value);
    const chip = old?.textContent === words ? old : document.createElement('button');
    chips.push(chip);
    if (chip.title !== option.title) chip.title = option.title;
    chip.disabled = option.disabled;
    if (chip !== old) {
      chip.type = 'button';
      chip.className = 'chip';
      chip.dataset.profile = option.value;
      chip.textContent = words;
    }
    // A small picture of the profile's own look (WB-59), drawn by tools/page_previews.mjs. A profile from a file has none.
    if (chip !== old && (option.value in LABELS || option.value === '')) {
      const look = document.createElement('img');
      look.src = `profiles/previews/${option.value || 'none'}.jpg`;
      look.alt = '';
      look.decoding = 'async';
      chip.prepend(look);
    }
    if (wired.has(chip)) continue;
    wired.add(chip);
    chip.addEventListener('click', () => {
      const list = $('profile-list');
      const { profile } = chip.dataset;
      if (list.value === profile || profile === '#file') return;
      list.value = profile;
      list.dispatchEvent(new Event('change', { bubbles: true }));
      syncChips();
    });
  }
  row.replaceChildren(...chips);
  syncChips();
}

/** Marks the button of the entry in use. */
function syncChips() {
  const { value } = $('profile-list');
  if (starting && !value) return; // nothing is chosen yet
  for (const chip of document.querySelectorAll('#substances .chip')) chip.setAttribute('aria-pressed', String(chip.dataset.profile === value));
}

/** The line under the controls: the profile's name and what it says of itself, cut to two lines until "More" is pressed. */
function showAbout() {
  const what = $('what');
  if (state.profile) {
    const name = state.listValue === '#file' ? state.profileName : labelOf(state.listValue || state.profile.name);
    $('profile-title').textContent = `${name}${/-draft$/.test(state.listValue) ? ', a draft.' : '.'}`;
    // The first sentence, and the rest behind "More" (WB-58).
    const about = state.profile.about;
    const [lead] = /^.*?[.!?](?=\s|$)/s.exec(about) ?? [about];
    const rest = document.createElement('span');
    rest.className = 'rest';
    rest.textContent = about.slice(lead.length);
    $('about').replaceChildren(lead, rest);
  } else {
    $('profile-title').textContent = 'No profile.';
    $('about').textContent = '';
  }
  const long = Boolean($('about').querySelector('.rest')?.textContent.trim());
  $('about-more').hidden = !long;
  if (!long) { what.classList.remove('open'); $('about-more').setAttribute('aria-expanded', 'false'); $('about-more').textContent = 'More'; }
}

// ---- the sound (WB-28) ----

/** What the sound is made with now: the profile, the intensity, the hand-set values of each sound effect, and the tick box. */
function soundSettings() {
  const uses = state.profile?.sound ?? [];
  return {
    profile: state.profile,
    intensity: state.profile ? state.intensity : 0,
    fixed: uses.map((_, place) => ({ ...(state.soundOverrides[place] ?? {}) })),
    rise: state.slowSound ? state.rise * courseSpan().length : courseSpan().rise, // the come-up and the come-down, in seconds of the course (WB-30, WB-38)
    fall: courseSpan().fall,
    start: state.from, // where on the track the course starts, in seconds (PF-05)
    held: state.slowSound ? 0 : state.held, // as in the picture; the slow come-up's sound is for the next rounds, which pass none by
    loops: courseLoopCount(), // the loops of the video the course runs over: the sound's track is that many loops long
    on: $('sound-on').checked,
    level: $('sound-level').checked, // "Level the sound" (AU-16)
    version: state.version, // WB-48
    // The picture's hand-set values, for its blinks, which the sound follows (AU-13).
    pictureFixed: (state.profile?.effects ?? []).map((_, place) => ({ ...(state.overrides[place] ?? {}) })),
  };
}

/**
 * The tick boxes show while a video's sound is read: "Level the sound" always, and "Change the sound as the profile does"
 * while the profile changes it, with a line that says what is done to it.
 */
function showSoundGate() {
  const uses = state.profile?.sound ?? [];
  const ready = sound.state === 'ready';
  $('level-gate').hidden = !ready;
  if (ready) {
    const gain = sound.levelling;
    const level = gain > 1
      ? `Levelling raises this video's sound by ${(20 * Math.log10(gain)).toFixed(1)} dB, to a steady level, as turning up your own volume would.`
      : 'This video\'s sound is loud enough already: levelling leaves it as it is.';
    const words = `${level} The changed sound is never louder than the levelled sound's loudest moment while this is ticked, or the video's own while it is not.`;
    if ($('level-note').textContent !== words) $('level-note').textContent = words;
  }
  const shown = ready && uses.length > 0;
  $('sound-gate').hidden = !shown;
  $('sound-none').hidden = ready;
  showSoundToggle();
  if (!shown) return;
  const what = uses.map((use) => `${use.effect.name} (${use.effect.summary.replace(/\.$/, '').toLowerCase()})`).join(', then ');
  // `voicesNote` says when the recorded readings could not be read (AU-12). It is part of the line here, so that a line
  // written afresh after a slider moves keeps it.
  const own = $('sound-level').checked ? 'the levelled sound\'s loudest moment' : 'the video\'s own loudest moment';
  const words = `This profile changes the video's sound: ${what}. The changed sound is never louder than ${own}. Untick the box to hear the video's own sound${$('sound-level').checked ? ', levelled' : ''}.${sound.voicesNote}`;
  if ($('sound-note').textContent !== words) $('sound-note').textContent = words;
}

/** The button on the picture that turns the changed sound on or off, as the M key does: shown where the box under Tune shows. */
function showSoundToggle() {
  const button = $('sound-toggle');
  button.hidden = $('sound-gate').hidden;
  button.setAttribute('aria-pressed', String($('sound-on').checked));
  button.title = `The changed sound is ${$('sound-on').checked ? 'on' : 'off'}. The M key does the same.`;
}

let soundTimer = null; // `updateSound`'s, while it waits
// For the tests: how many times the sound has been asked for, and the newest of those asks whose track has come in (or
// was not needed). A test reads `asked` before what it does and waits for `done` to reach a larger one. [Waiting for
// "not busy" alone could read the state before the page had asked: a profile file is read before it is used.]
let soundAsked = 0;
let soundDone = 0;
/** The sound is made again for the settings now, a moment after the last change, so that a slider moved by hand asks once. */
function updateSound() {
  showSoundGate();
  updateStream();
  clearTimeout(soundTimer);
  soundAsked += 1;
  const ask = soundAsked;
  soundTimer = setTimeout(() => {
    soundTimer = null;
    sound.set(soundSettings()).catch(() => {}).finally(() => { soundDone = Math.max(soundDone, ask); });
  }, 100);
}

/**
 * The sound of what has just come on show, made once and with the settings now. The player has them before it reads the clip's sound,
 * since it makes the track as soon as it has read it. [Until WB-75 it had those of what was on show before, for a tenth of a second:
 * the track of a short video was made with them, in the version before, and then again.] A chosen video's sound is read, the sound
 * of the test video's place made; a picture has none.
 */
function attachSound(clip) {
  showSoundGate();
  updateStream();
  clearTimeout(soundTimer);
  soundTimer = null;
  soundAsked += 1;
  const ask = soundAsked;
  sound.set(soundSettings()).catch(() => {}); // nothing is attached yet: they are only kept
  sound.attach(clip).catch(() => {}).finally(() => { soundDone = Math.max(soundDone, ask); });
}

function adopt(profile, name, raw = null, rawName = null, taken = []) {
  forgetSave(); // a save under way was of the settings before, and the file made was of them too
  state.token += 1;
  state.profile = profile; // the version on show of the profile (PF-02): `raw` as read, versioned and parsed
  state.profileName = name;
  state.raw = raw;
  state.rawName = rawName;
  state.taken = taken;
  showVersionLine();
  keepNote('');
  state.overrides = {};
  state.soundOverrides = {};
  $('sound-on').checked = true; // on whenever the profile changes the sound
  $('flash-ok').checked = false;
  $('flash-gate').hidden = !needsFlashBox(current());
  resetGuard();
  resetAuto(); // another profile puts Auto's cap back (WB-51)
  beginCourse(); // the press shows (PF-05)
  buildControls();
  scheduleDraw();
  updateSound();
}

/** Puts the slider, its number and its words at an intensity. It draws nothing and keeps nothing. */
function placeIntensity(value) {
  state.intensity = value;
  stalePicture();
  $('intensity').value = String(value);
  $('intensity-value').textContent = value.toFixed(2);
  fillOf($('intensity'));
}

/** Sets the intensity by hand, as the slider and the arrow keys do: the slider, the picture, the sound and the memory. */
function setIntensity(value) {
  state.hand = 'new'; // no profile's `opens` moves it from here on (WB-69)
  placeIntensity(value);
  scheduleDraw();
  updateSound();
  remember();
}

// ---- what the page remembers on this device (WB-31) ----

const MEMORY = 'sensorium.settings';

/**
 * What a visitor chose by hand is kept in this browser's own storage: the profile (from the list), the intensity, the come-up, the sound
 * box and the size a video is drawn at. Never the box that lets a flashing effect be drawn (`#flash-ok`): it is asked each visit. The
 * answer to the flash notice is kept beside these, under its own key (FL-07, `setFlashMode`).
 * `byHand` says whether the intensity was set by hand (WB-69). An intensity set by hand since the last write is written; otherwise
 * one that the memory holds as set by hand stays there, so that a tab nobody set does not undo another tab's.
 * Every read and write may fail (a private window, blocked storage), and the page then goes on without.
 */
function remember() {
  try {
    const kept = state.hand === 'new' ? null : handOf(readMemory());
    localStorage.setItem(MEMORY, JSON.stringify({
      profile: state.listValue === '#file' ? '' : state.listValue,
      intensity: kept ?? state.intensity,
      byHand: kept !== null || state.hand !== null,
      rise: $('rise').value,
      fall: $('fall').value,
      soundOn: $('sound-on').checked,
      level: $('sound-level').checked,
      drawSize: $('draw-size').value, // under a key of its own since Auto (WB-51): a `size` kept before was never a choice against it
      course: COURSE_MARK, // the come-up and come-down were chosen on a page with the course on by default (WB-39)
    }));
    if (state.hand) state.hand = 'kept';
  } catch { /* nothing is kept, and nothing is wrong */ }
}

/**
 * The intensity a memory holds as set by hand (WB-69), or null. A memory from before the mark `byHand` counts as set by hand
 * unless its intensity is exactly 0.5, where the slider stood until it was moved.
 */
function handOf(memory) {
  const value = memory?.intensity;
  if (!(typeof value === 'number' && value >= 0 && value <= 1)) return null;
  return (typeof memory.byHand === 'boolean' ? memory.byHand : value !== 0.5) ? value : null;
}

function readMemory() {
  try {
    const value = JSON.parse(localStorage.getItem(MEMORY));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

// AU-16 kept "Level the sound" under a key of its own. The page's one memory holds it now: that key is read once, for a visitor
// who has it and whose memory has no such value, put into the memory and removed.
const OLD_LEVEL_KEY = 'sensorium.level-sound';

/**
 * The size a video is drawn at and the levelling box, which a link does not carry: put back whether or not a link was opened.
 * The levelling box is on unless it was left unticked.
 */
function applyRememberedBoxes(memory) {
  if (memory && typeof memory.drawSize === 'string' && [...$('draw-size').options].some((o) => o.value === memory.drawSize)) $('draw-size').value = memory.drawSize;
  let level = typeof memory?.level === 'boolean' ? memory.level : null;
  try {
    const old = localStorage.getItem(OLD_LEVEL_KEY);
    if (old !== null) {
      if (level === null) {
        level = old !== 'off';
        localStorage.setItem(MEMORY, JSON.stringify({ ...memory, level })); // the level alone: no profile is chosen yet, and "None" would be remembered
      }
      localStorage.removeItem(OLD_LEVEL_KEY);
    }
  } catch { /* nothing to read, nothing to drop */ }
  if (level !== null) $('sound-level').checked = level;
}

/**
 * The rest of what was remembered, put back when no link has set the page (a link wins where the two disagree). A remembered
 * profile is read and checked as a link's is. One the page does not have (it left the list, HK-07, or the name was never one) is
 * passed over without a word, and the page opens on the first listed profile. An intensity set by hand is put back; without one
 * the profile stands at its own `opens` (WB-69).
 */
async function applyRemembered(memory) {
  if (!memory) return 'none';
  const hand = handOf(memory);
  if (hand !== null) {
    state.hand = 'kept';
    placeIntensity(hand);
  }
  const { rise, fall } = rememberedCourse(memory);
  const soundOn = memory.soundOn !== false;
  let missing = false;
  if (typeof memory.profile === 'string' && memory.profile) {
    const result = await readAndApply(writeLink({ profile: memory.profile, intensity: state.intensity, rise, fall, soundOn }), true);
    if (result === 'applied') return 'applied';
    missing = true;
  }
  setCourse(rise, fall);
  if (missing) await chooseFirstProfile();
  return 'applied';
}

// ---- keys (WB-31) ----

/** True where a key is a letter or a number being typed, or belongs to the control: a text box, a list. */
const typingIn = (element) => element instanceof HTMLElement && (element.isContentEditable
  || element.matches('textarea, select, input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"])'));

// ---- the full view (WB-71) ----

const FULL_STAY = 2500; // milliseconds the controls of the full view stay after the last touch
const view = {
  from: 0, // where the page was scrolled to before the view
  focus: null, // what had the focus then
  step: false, // the view has a step in the history, which going back leaves by
  back: false, // that step is being taken back, and the history has not answered yet
  timer: null,
  waking: false, // a press that began while the controls were gone, and does nothing but bring them back
};
const isFull = () => $('app').dataset.full === 'true';

/** On a touch screen held upright a picture wider than it is high is turned a quarter to the right, with everything on it. */
function turnFull() {
  const turned = isFull() && matchMedia('(pointer: coarse)').matches && window.innerHeight > window.innerWidth && canvas.width > canvas.height;
  $('app').dataset.turned = String(turned);
}

/** Shows the controls of the full view for a while. `live` is false during a press that only brings them back: they are seen and take no press yet. */
function wakeFull(live = true) {
  const { dataset } = $('app');
  dataset.active = 'true';
  if (live) { dataset.live = 'true'; view.waking = false; }
  clearTimeout(view.timer);
  view.timer = setTimeout(function rest() {
    if (sliding.size || state.recording) { view.timer = setTimeout(rest, FULL_STAY); return; } // a finger rests on a slider, or the camera is recorded and one tap is to stop it (WB-76)
    dataset.active = 'false';
    dataset.live = 'false';
  }, FULL_STAY);
}

/** Lays the page's own `#app` over the window (style.css), or puts it back with the page where it was. */
function setFull(on) {
  if (on === isFull()) return;
  if (on) { view.from = window.scrollY; view.focus = document.activeElement; }
  $('app').dataset.full = String(on);
  document.querySelector('.top').inert = on;
  const words = on ? 'Leave full screen' : 'Full screen';
  const button = $('full-screen');
  button.querySelector('.words').textContent = words;
  button.setAttribute('aria-label', words);
  button.title = words;
  turnFull();
  measureHeld();
  keepLit();
  showRecording(); // its note says where "Save" is
  if (on) { wakeFull(); return; }
  clearTimeout(view.timer);
  view.waking = false;
  window.scrollTo(0, view.from);
  if (document.activeElement === document.body) view.focus?.focus({ preventScroll: true }); // the view hid what had it
}

/** The view with a step in the history, for a browser with no full screen of its own: going back leaves the view and not the page. */
function fillWithStep() {
  // The step comes before the view, so that the browser keeps the place the page was scrolled to with it.
  history.pushState({ full: true }, '');
  view.step = true;
  setFull(true);
}

/**
 * The full view, on and off. The window is filled by the page itself, and the browser's full screen is asked for besides where
 * there is one (an iPhone has none but for a video). Where it is refused the window is filled all the same, and nothing is said.
 */
async function toggleFullScreen() {
  if (isFull()) {
    if (document.fullscreenElement) { await document.exitFullscreen().catch(() => setFull(false)); return; } // `fullscreenchange` ends the view
    setFull(false);
    if (view.step) { view.step = false; view.back = true; history.back(); }
    return;
  }
  if (view.back) { window.addEventListener('popstate', () => toggleFullScreen(), { once: true }); return; } // the step before is still being taken back
  if (!document.fullscreenEnabled) { fillWithStep(); return; }
  const asked = document.documentElement.requestFullscreen(); // inside the press, which the browser wants
  setFull(true);
  try {
    await asked;
    if (!isFull() && document.fullscreenElement) await document.exitFullscreen(); // left before the browser had answered
  } catch {
    if (isFull() && !view.step) { setFull(false); fillWithStep(); } // in one go, so that nothing is seen of it; once, where two requests are refused late
  }
}

/**
 * A browser's own slider goes by the screen's directions, so a finger does not move one that is turned (Chromium). While the view
 * is turned the page moves the slider from the finger's place. `thumb` is the knob's width.
 */
function slideTurned(slider, thumb) {
  const turned = () => $('app').dataset.turned === 'true';
  let finger = null;
  const slide = (event) => {
    const box = slider.getBoundingClientRect(); // turned to the right: the slider's start is at its top
    const share = Math.min(1, Math.max(0, (event.clientY - box.top - thumb / 2) / (box.height - thumb)));
    slider.value = String(Number(slider.min) + (Number(slider.max) - Number(slider.min)) * share); // the browser rounds it to the slider's step
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  };
  slider.addEventListener('pointerdown', (event) => {
    if (!turned() || slider.disabled || event.button !== 0) return;
    finger = event.pointerId;
    slider.setPointerCapture(finger);
    slide(event);
  });
  slider.addEventListener('pointermove', (event) => { if (event.pointerId === finger) slide(event); });
  for (const end of ['pointerup', 'pointercancel']) slider.addEventListener(end, (event) => { if (event.pointerId === finger) finger = null; });
}

function setUpFull() {
  const app = $('app');
  $('full-screen').addEventListener('click', toggleFullScreen);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !view.step) setFull(false); });
  window.addEventListener('popstate', () => {
    view.back = false;
    if (view.step) { view.step = false; setFull(false); }
  });
  window.addEventListener('resize', turnFull);
  // The picture's shape, on whichever canvas holds it (one that lost its graphics is replaced, WB-68).
  new MutationObserver(turnFull).observe($('frame'), { subtree: true, childList: true, attributes: true, attributeFilter: ['width', 'height'] });
  slideTurned($('intensity'), 24);
  slideTurned($('position'), 12);
  // While the controls are gone a press only brings them back. They take presses again once that press is over: at its click, which
  // the browser aims when the finger lifts, or a moment after a press that ends in none (a drag, a long press).
  app.addEventListener('pointerdown', () => {
    if (!isFull()) return;
    view.waking = app.dataset.live !== 'true';
    wakeFull(!view.waking);
  }, true);
  app.addEventListener('pointermove', (event) => { if (isFull() && (event.pointerType !== 'touch' || app.dataset.live === 'true')) wakeFull(); });
  app.addEventListener('click', (event) => {
    if (!isFull()) return;
    wakeFull();
    // A press by mouse or finger leaves no focus behind: the next key would show it as the keyboard's, and the controls would stay.
    if (event.detail > 0 && app.contains(document.activeElement)) document.activeElement.blur();
  });
  for (const end of ['pointerup', 'pointercancel']) app.addEventListener(end, () => { if (view.waking) setTimeout(() => { if (view.waking && isFull()) wakeFull(); }, 400); });
  if (history.state?.full) { view.back = true; history.back(); } // the page was loaded again in the view: its step is taken back, or the first press of back would do nothing
}

// The screen stays lit while anything plays in the full view, where the browser can keep it so. A refusal changes nothing.
let lit = null; // the asking for the lock, a promise of it (or of null where it was refused); null while none is wanted
function keepLit() {
  const wanted = isFull() && playing() && !document.hidden;
  if (wanted === Boolean(lit)) return;
  if (wanted) {
    lit = Promise.resolve(navigator.wakeLock?.request('screen')).catch(() => null);
  } else {
    lit.then((lock) => lock?.release()).catch(() => {});
    lit = null;
  }
}

/** The profile at place `n` (from 1) of the list, as a visitor picks it. A profile the page cannot draw yet is passed over. */
function pickProfile(n) {
  const options = [...$('profile-list').options].filter((o) => o.value && o.value !== '#file');
  const option = options[n - 1];
  if (!option || option.disabled || option.value === $('profile-list').value) return;
  $('profile-list').value = option.value;
  $('profile-list').dispatchEvent(new Event('change', { bubbles: true }));
}

function onKey(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || status.dataset.state !== 'ready') return;
  if (!state.flashMode) {
    // The flash notice is up (FL-07): Escape answers "Reduce flashing" where the device asks for reduced motion, and leaves the
    // notice up otherwise. No other key of the page's acts behind it.
    if (event.key === 'Escape' && reducedMotion()) { event.preventDefault(); setFlashMode('reduce'); }
    return;
  }
  if (event.key === 'Escape' && isFull()) { event.preventDefault(); toggleFullScreen(); return; }
  const target = event.target;
  if (typingIn(target)) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const act = (what) => { event.preventDefault(); what(); };
  if (key === ' ') {
    // A button, a link and a tick box act on the space themselves.
    if (target instanceof HTMLElement && target.matches('button, a, summary, input[type="checkbox"], input[type="file"]')) return;
    if (state.clip && !state.clip.live) act(togglePlay);
  } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
    if (target instanceof HTMLElement && target.matches('input[type="range"]')) return; // the slider's own keys
    if (state.clip && !state.clip.live) act(() => skip(key === 'ArrowLeft' ? -5 : 5));
  } else if (key === 'ArrowUp' || key === 'ArrowDown') {
    if (target instanceof HTMLElement && target.matches('input[type="range"]')) return;
    if (state.profile) act(() => setIntensity(Math.min(1, Math.max(0, Math.round((state.intensity + (key === 'ArrowUp' ? 0.05 : -0.05)) * 100) / 100))));
  } else if (key === 'c') {
    if (!event.repeat) startCompare();
  } else if (key === 'e') {
    if (!event.repeat && !$('closed-eyes').hidden) setEyes(!eyes.held); // hidden while the camera is recorded (WB-76)
  } else if (key === 'v') {
    if (!event.repeat && !$('another').disabled) act(anotherVersion);
  } else if (key === 'f') {
    act(toggleFullScreen);
  } else if (key === 'm') {
    if (!$('sound-gate').hidden) act(() => $('sound-on').click());
  } else if (/^[1-9]$/.test(key) && !event.shiftKey) {
    pickProfile(Number(key));
  }
}

// ---- keeping the settings (WB-32) ----

/** The line beside the buttons: what was copied or saved, or why not. The box of text shows only when the clipboard refused. */
function keepNote(words, text = null) {
  $('keep-note').textContent = words;
  $('keep-text').hidden = text === null;
  if (text !== null) {
    $('keep-text').value = text;
    $('keep-text').select();
  }
}

const moved = () => [state.overrides, state.soundOverrides].some((held) => Object.values(held).some((values) => Object.keys(values).length));

/** The profile in use with the moved sliders written in, as the text of a JSON file, or null with the reason said. */
function settingsText() {
  if (!state.profile || !state.raw) return null;
  if (state.intensity === 0 && moved()) {
    keepNote('At intensity 0 a profile leaves the picture as it is, so a slider set there cannot be kept. Set the intensity above 0 first.');
    return null;
  }
  // The version on show (PF-02): a kept file has no choices and no spread, and draws the same in every version.
  const copy = matchedProfile(api.versioned(state.raw, state.version, state.rawName), state.profile, { intensity: state.intensity, overrides: state.overrides, soundOverrides: state.soundOverrides });
  return { name: copy.name, text: `${JSON.stringify(copy, null, 2)}\n` };
}

/** Puts text on the clipboard; where the browser refuses, shows it in a box to copy by hand. */
async function toClipboard(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    keepNote(done);
  } catch {
    keepNote('This browser did not let the page copy. Copy the text in the box below.', text);
  }
}

/** The page's state after `#` for a link, or null with the reason said. A link can name only a profile in the page's list. */
function linkText() {
  if (!state.profile) return null;
  if (state.listValue === '#file') {
    keepNote('A link can name only a profile from the list, and this one came from a file. Copy or save the settings instead.');
    return null;
  }
  return writeLink({
    profile: state.listValue,
    intensity: state.intensity,
    rise: $('rise').value,
    fall: $('fall').value,
    soundOn: $('sound-on').checked,
    overrides: state.overrides,
    soundOverrides: state.soundOverrides,
    effects: state.profile.effects,
    sound: state.profile.sound,
    version: state.version,
  });
}

/**
 * A link's slider in words, for the line that says it was left out of `profile`: a sound effect by the title its row has under
 * Tune, and one of an effect that `profile` holds more than once by its row's number there, "(1 of 2)".
 */
function sliderWords({ sound: heard, effect, nth, param }, profile) {
  const title = heard ? api.soundCatalogue.find((e) => e.name === effect)?.title : null;
  const count = ((heard ? profile.sound : profile.effects) ?? []).filter((use) => use.effect.name === effect).length;
  let which = '';
  if (nth > count && nth > 1) which = ` (number ${nth})`; // there is no such row: the link was of a list with more of them
  else if (count > 1) which = ` (${nth} of ${count})`;
  return `${param} of ${title ? `"${title}"` : effect}${which}`;
}

/**
 * Applies the state after `#` in the page's address (`writeLink`): the profile, the intensity, the come-up, the sound
 * box, the version and the sliders moved. A state that cannot be read, or that names a profile the page does not have, changes
 * nothing and is said in a line. A slider that does not fit the profile as it is now is left out and the rest applied, which a
 * line says too; so are all the sliders of a link of before, which does not say which effects they were of. A link with no
 * version is of version 0. Gives 'none', 'applied' or 'ignored', which the page also notes on `#app` as `data-link` for the tests.
 */
async function applyLink(hash) {
  const result = await readAndApply(hash);
  $('app').dataset.link = result;
  return result;
}

async function readAndApply(hash, remembered = false) {
  const read = readLink(hash, Object.keys(RISES));
  if (read === null) return 'none';
  const ignore = (why) => {
    if (!remembered) showMessage(`The settings in this page's address were not used: ${why}.`);
    return 'ignored';
  };
  if (read.problems.length) return ignore(read.problems.join('; '));
  const option = [...$('profile-list').options].find((o) => o.value === read.profile && o.value !== '' && o.value !== '#file');
  if (!option) return ignore(`this page has no profile named ${read.profile}`);
  if (option.disabled) return ignore(`this page cannot draw ${read.profile} yet`);
  let version;
  let data;
  let parsed;
  let taken;
  try {
    const response = await fetch(`profiles/${encodeURIComponent(read.profile)}.json`);
    if (!response.ok) throw new Error(`the answer was ${response.status}`);
    data = await response.json();
    // The memory keeps no version: a visit has its own (WB-65), and a picture put in while the file was read has brought another (WB-75).
    version = remembered ? state.version : read.version;
    ({ parsed, taken } = versionParse(data, version, read.profile)); // the link's version of it (PF-02)
  } catch (error) {
    return ignore(`the profile ${read.profile} could not be read (${error.message})`);
  }
  const { overrides, soundOverrides, left } = placeSliders(read.sliders, parsed);
  const said = [];
  if (left.length) said.push(`The settings in this page's address were used, but the sliders that do not fit this profile as it is now were left out: ${left.map((slider) => sliderWords(slider, parsed)).join(', ')}.`);
  if (read.placed) said.push('This link is from an earlier version of the page: its moved sliders were left out, and the rest of it was used.');
  state.version = version; // before adopt(), which draws and makes the sound again (WB-48)
  if (!remembered) {
    state.versionChosen = true; // by the link, one with no `v` too (WB-75)
    state.versionsLeft = []; // a link is where its visitor starts: there is none before it
  }
  state.profileSeq += 1; // a profile still being read from the list is dropped
  state.listValue = read.profile;
  $('profile-list').value = read.profile;
  if (!remembered) state.hand = 'new'; // a link's intensity is its visitor's, as one set by hand is (WB-69)
  placeIntensity(state.hand ? read.intensity : parsed.opens);
  adopt(parsed, read.profile, data, read.profile, taken);
  setCourse(read.rise, read.fall);
  beginCourse(); // over the link's course
  $('sound-on').checked = read.soundOn;
  state.overrides = overrides;
  state.soundOverrides = soundOverrides;
  showVersion();
  if (!remembered) showMessage(said.join(' '));
  updateSliders();
  scheduleDraw();
  updateSound();
  return 'applied';
}

// ---- the panels: "Use your own", "Tune" and "About" (WB-36) ----

const TUNE_KEY = 'sensorium.tune'; // in this tab's sessionStorage: Tune stays open over a reload of the tab, and nowhere else

const SAVING_KEY = 'sensorium.saving'; // in this tab's sessionStorage, as Tune's: the Save panel stays open over a reload of the tab

/** Opens or closes the three choices of "Use your own". */
function showOwn(open) {
  if (open) document.querySelector('.actions').after($('own')); // the panel opened last stands next to the row
  else if ($('own').contains(document.activeElement)) $('own-open').focus({ preventScroll: true }); // it is not lost with the panel
  $('own').hidden = !open;
  $('own-open').setAttribute('aria-expanded', String(open));
}

/**
 * The sizes the Save panel offers: "Full size" and the heights of SAVE_HEIGHTS below `height`, the height of what is saved (a
 * video's own, or a picture's). With none below it the list is not shown. A size the visitor chose is kept while it is offered.
 * Otherwise the list opens on "Full size", or, for a large picture or video, on a smaller size (`openingHeight`), and a line says
 * so. "Save picture" on a video saves the frame as it is drawn (the size under Tune's Playback), or the height chosen where that is lower.
 */
function showSaveSizes(height) {
  const list = $('save-size');
  const heights = SAVE_HEIGHTS.filter((h) => h < height);
  const most = state.clip?.still ? state.clip.saveHeight : 0; // the device could not draw the photo any higher (`drawPhoto`)
  let offered = most ? heights.filter((h) => h <= most) : [0, ...heights];
  // With the original beside it (WB-46) a saved video is twice as wide, and the sizes whose doubled picture no encoder takes
  // are left out. A picture has no such limit.
  const clip = state.clip;
  const video = hasLength() && clip.width > 0 && clip.height > 0;
  const fits = (h) => { const at = sizeFor(clip.width, clip.height, h); return fitsBeside(at.width, at.height, getBesideLimit()); };
  const box = $('save-beside');
  const none = video && !offered.some(fits);
  if (none) box.checked = false;
  box.disabled = none;
  const beside = box.checked && video;
  const all = offered;
  if (beside) offered = offered.filter(fits);
  list.replaceChildren();
  for (const h of offered) {
    const option = document.createElement('option');
    option.value = String(h);
    option.textContent = h ? `${h} pixels high` : 'Full size';
    list.append(option);
  }
  const { width = 0 } = clip && !clip.live ? clip : state.image ?? {};
  const chosen = state.saveSize;
  const opening = openingHeight(width, height, offered);
  const own = chosen !== null && offered.includes(chosen);
  // Where the device could not draw a larger size, or the original beside it leaves out the size chosen, the largest left is taken.
  const largest = most > 0 || (chosen !== null && all.includes(chosen));
  list.value = String(own ? chosen : largest ? offered[0] : opening);
  $('save-large-note').hidden = own || largest || opening === 0 || !offered.includes(0);
  const shown = heights.length > 0 || offered.length < all.length;
  $('save-size-sentence').hidden = !shown;
  list.hidden = !shown;
  $('save-size-choice').hidden = !shown;
  $('save-size-label').hidden = !shown;
  const note = $('save-beside-note');
  if (none) note.textContent = 'This video is too wide to save with the original beside it.';
  else if (beside && offered.length < all.length) note.textContent = `With the original beside it, the largest size this video can be saved at is ${sizeFor(clip.width, clip.height, offered[0]).height} pixels high.`;
  else note.textContent = '';
  note.hidden = !note.textContent;
}

/** The height of what the Save panel saves: a video's own, or a picture's (the camera's video is saved as pictures, by "Save picture"). */
const saveHeight = () => (state.clip ? (state.clip.live ? 0 : state.clip.height ?? 0) : state.image?.height ?? 0);

/**
 * Opens or closes the Save panel under the main row: "Save picture", "Save video", the size and the file, and a save's
 * progress. Closing it stops nothing: a save under way goes on, the button says so, and the panel opens again when the
 * save ends (`saveBox`).
 */
function showSaving(open) {
  if (open && $('saving').hidden) document.querySelector('.actions').after($('saving')); // as "Use your own"
  $('saving').hidden = !open;
  $('share-sentence').hidden = !['mp4', 'png'].some((kind) => canShare(new File(['-'], `sensorium.${kind}`, { type: kind === 'mp4' ? 'video/mp4' : 'image/png' })));
  $('save-open').setAttribute('aria-expanded', String(open));
  try { if (open) sessionStorage.setItem(SAVING_KEY, 'open'); else sessionStorage.removeItem(SAVING_KEY); } catch { /* not kept */ }
}

/** Opens or closes Tune. Open, it is a column beside the picture on a desktop, and under the controls on a phone. */
function showTune(open, { focus = false } = {}) {
  $('tune').hidden = !open;
  $('tune-open').setAttribute('aria-expanded', String(open));
  $('app').dataset.tune = open ? 'open' : 'closed';
  try { if (open) sessionStorage.setItem(TUNE_KEY, 'open'); else sessionStorage.removeItem(TUNE_KEY); } catch { /* not kept */ }
  if (open && focus) {
    $('tune-title').setAttribute('tabindex', '-1');
    // On a phone it comes up under the held picture (style.css, `--held`). On a desktop it is a column beside the picture.
    $('tune').scrollIntoView({ block: matchMedia('(min-width: 900px)').matches ? 'nearest' : 'start', behavior: 'smooth' });
    $('tune-title').focus({ preventScroll: true });
  }
  if (!open && focus) $('tune-open').focus();
}

/** Opens or closes About, and brings it into view. */
function showAboutPanel(open, opener = null) {
  $('about-panel').hidden = !open;
  $('about-open').setAttribute('aria-expanded', String(open));
  if (open) {
    $('about-title').setAttribute('tabindex', '-1');
    $('about-panel').scrollIntoView({ block: 'start', behavior: 'smooth' });
    $('about-title').focus({ preventScroll: true });
  } else if (opener) {
    opener.focus();
  }
}

/**
 * Tells the style how much of the window's top the held picture covers (`--held`, 0 where it is not held), so that what is brought
 * into view stops under it, and how high the substances stand in the full view (`--strip`), so that the notes stand under them.
 */
function measureHeld() {
  const height = (element) => `${Math.ceil(element.getBoundingClientRect().height)}px`;
  const { style } = document.documentElement;
  style.setProperty('--held', getComputedStyle($('output')).position === 'sticky' ? height($('output')) : '0px');
  if (isFull()) style.setProperty('--strip', `${document.querySelector('.substance').offsetHeight}px`); // its height as laid out, which a turn does not change
}

function setUpPanels() {
  // A panel is brought into view as far as it needs, clear of the held picture, and a little further where that would leave the
  // intensity cut in half by the picture's edge: it is then hidden whole.
  const bring = (id) => {
    if ($(id).hidden) return;
    const edge = getComputedStyle($('output')).position === 'sticky' ? $('output').getBoundingClientRect().height : 0;
    const gap = 8;
    const panel = $(id).getBoundingClientRect();
    const slider = $('intensity-group').getBoundingClientRect();
    let by = 0;
    if (panel.top < edge + gap) by = panel.top - edge - gap;
    else if (panel.bottom > window.innerHeight - gap) by = Math.min(panel.bottom - window.innerHeight + gap, panel.top - edge - gap);
    if (slider.top - by < edge && slider.bottom - by > edge) by = slider.bottom - edge;
    window.scrollBy({ top: by, behavior: 'smooth' });
  };
  $('own-open').addEventListener('click', () => { showOwn($('own').hidden); bring('own'); });
  $('save-open').addEventListener('click', () => { showSaving($('saving').hidden); bring('saving'); });
  const sizes = new ResizeObserver(measureHeld);
  sizes.observe($('output'));
  sizes.observe(document.querySelector('.substance'));
  window.addEventListener('resize', measureHeld); // a turn of the phone changes whether it is held
  $('tune-open').addEventListener('click', () => showTune($('tune').hidden, { focus: true }));
  $('tune-close').addEventListener('click', () => showTune(false, { focus: true }));
  let opener = null;
  for (const id of ['about-open', 'about-link']) {
    $(id).addEventListener('click', (event) => { opener = event.currentTarget; showAboutPanel($('about-panel').hidden); });
  }
  $('about-close').addEventListener('click', () => showAboutPanel(false, opener ?? $('about-open')));
  $('about-more').addEventListener('click', () => {
    const what = $('what');
    const open = !what.classList.contains('open');
    what.classList.toggle('open', open);
    $('about-more').setAttribute('aria-expanded', String(open));
    $('about-more').textContent = open ? 'Less' : 'More';
  });
  // The row of names under Tune's title brings each part into view, and marks it. A scroll by the visitor marks the part then in
  // view (WB-38: the mark stayed on the name last pressed); the scroll a press makes keeps the name pressed marked.
  const tabs = [...document.querySelectorAll('#tune .tabs button')];
  let pinned = 0; // until when (performance.now()) the name pressed keeps the mark while its own scroll runs
  for (const button of tabs) {
    button.addEventListener('click', () => {
      markTab(tabs, button.dataset.part);
      pinned = performance.now() + 1000;
      $(button.dataset.part).scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }
  document.addEventListener('scroll', (event) => {
    if ($('tune').hidden) return;
    // Only a scroll of the page or of what holds Tune moves its parts: not the row of names itself, nor a list.
    const target = event.target;
    if (!(target === document || (target instanceof Element && target.contains($('tune'))))) return;
    const now = performance.now();
    if (now < pinned) { pinned = Math.max(pinned, now + 150); return; } // the press's own scroll, until it has stopped
    const part = partInView(tabs);
    if (part) markTab(tabs, part);
  }, { capture: true, passive: true });
  let open = false;
  let saving = false;
  try { open = sessionStorage.getItem(TUNE_KEY) === 'open'; saving = sessionStorage.getItem(SAVING_KEY) === 'open'; } catch { /* not kept */ }
  showTune(open);
  showSaving(saving);
}

/** Marks the name of Tune's part `id` (`aria-current`), and no other. */
function markTab(tabs, id) {
  for (const button of tabs) {
    if (button.dataset.part === id) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
}

/**
 * The part of Tune in view (WB-38): the last part whose top has passed a line a little under the row of names, or, where
 * what scrolls is at its end, the last part whose top is on screen, so that a short last part can be marked.
 */
function partInView(tabs) {
  const tune = $('tune');
  const row = tune.querySelector('.tabs').getBoundingClientRect();
  const box = tune.getBoundingClientRect();
  const top = Math.max(row.bottom, box.top, 0);
  const bottom = Math.min(box.bottom, window.innerHeight);
  if (bottom <= top) return null;
  const line = top + Math.min(80, (bottom - top) / 4);
  const parts = tabs.map((button) => $(button.dataset.part)).filter((part) => part && part.getClientRects().length);
  let chosen = parts[0] ?? null;
  for (const part of parts) if (part.getBoundingClientRect().top <= line) chosen = part;
  const scrolls = tune.scrollHeight > tune.clientHeight + 1;
  const page = document.scrollingElement;
  const atEnd = scrolls
    ? tune.scrollTop > 0 && tune.scrollTop + tune.clientHeight >= tune.scrollHeight - 2
    : page.scrollTop > 0 && page.scrollTop + window.innerHeight >= page.scrollHeight - 2;
  if (atEnd) for (const part of parts) if (part.getBoundingClientRect().top < bottom - 24) chosen = part;
  return chosen?.id ?? null;
}

// ---- loading things ----

const NOT_EITHER = 'This file is not a picture or a video that this browser can read. For a video, try an MP4 with H.264, or a WebM.';

/**
 * Takes a chosen or dropped file, a picture or a video, and shows it. A file that is neither is refused with a message. `back` is true
 * where the page itself puts the file back, as the camera goes: that brings no new version (WB-75). `whole`, if given, looks at a video
 * before it is shown, and one it finds broken is not (WB-76). `quiet` leaves the words on a file that cannot be read to the caller.
 * Resolves 'shown', 'failed', or 'late' where something else was chosen meanwhile.
 */
function loadPicture(blob, options) { return asReading(readPicture(blob, options)); }

/** Notes what is being read, under the number it has just taken, until it is over: a recording of the camera waits for it (WB-76). */
function asReading(work) {
  const reading = { seq: state.pictureSeq, done: null };
  reading.done = work.finally(() => { if (state.reading === reading) state.reading = null; });
  state.reading = reading;
  return reading.done;
}

async function readPicture(blob, { back = false, whole = null, quiet = false } = {}) {
  const mine = ++state.pictureSeq;
  const kind = blob.type.startsWith('video/') ? 'video' : blob.type.startsWith('image/') ? 'picture' : 'unknown';
  let image = null;
  let clip = null;
  if (kind !== 'video') {
    try {
      image = await decodePicture(blob);
    } catch {
      if (kind === 'picture') {
        if (mine !== state.pictureSeq) return 'late';
        showMessage('This file could not be read as a picture.', 'picture');
        return 'failed';
      }
    }
  }
  if (!image) {
    try {
      clip = await openVideo(blob);
      if ((recordings.has(blob) && !(await hasLengthAtLast(clip))) || (whole && !(await whole(clip)))) { clip.dispose(); throw new Error('not whole'); }
    } catch {
      if (mine !== state.pictureSeq) return 'late';
      if (!quiet) showMessage(kind === 'video' ? CANNOT_PLAY : NOT_EITHER, 'picture');
      return 'failed';
    }
  }
  if (mine !== state.pictureSeq) { clip?.dispose(); return 'late'; } // a later file was chosen while this one was being read
  show(null, clip ?? new StillClip(image, blob), false, { fresh: !back });
  playStill(); // a picture is a clip of one frame, and moves (WB-66)
  return 'shown';
}

/**
 * Loads the test video (lib/test-clip.js) of a place (WB-60), as `loadPicture` loads a video: the newest choice wins, whether it is this or
 * a file chosen while the photograph is read, and what was loaded before is let go of. `back` as for `loadPicture`.
 */
function loadTestVideo(place, options) { return asReading(readTestVideo(place, options)); }

async function readTestVideo(place, { back = false } = {}) {
  const mine = ++state.pictureSeq;
  let clip;
  try {
    clip = await openTestClip(place);
  } catch {
    if (mine === state.pictureSeq) showMessage('The test video could not be made: its photograph could not be read.', 'picture');
    return;
  }
  if (mine !== state.pictureSeq) { clip.dispose(); return; } // a later choice was made while the photograph was read
  // Another scene goes on playing where a video was playing (WB-60); a press for the one on show starts it over, paused.
  const another = state.clip?.place !== place;
  const going = another && playing() && hasLength();
  show(null, clip, true, { fresh: another && !back });
  if (going) togglePlay();
}

/**
 * Loads what a visit opens on (WB-39): the test video of `OPENING`, or the sample picture where its photograph cannot be read and in
 * a tab that asks for it (START_KEY). It is no choice of the visitor's, so it takes no number (`state.pictureSeq`) and is shown
 * only while nothing is. What the visitor chose before or meanwhile stays, or takes its place once it is ready; a choice
 * that comes to nothing, as a file that cannot be read or a camera refused, leaves it on show, with the line that says why.
 */
async function loadOpening() {
  const empty = () => !state.image && !state.clip;
  const put = (image, clip) => {
    if (!empty()) { clip?.dispose(); return; }
    if (!reducedMotion()) openingClip = clip;
    const said = messageFrom === 'picture' ? $('message').textContent : '';
    show(image, clip, Boolean(clip));
    if (said) showMessage(said, 'picture');
  };
  if (!startsStill() && empty()) {
    const clip = await openTestClip(OPENING).catch(() => null);
    if (clip) { put(null, clip); return; }
  }
  if (!empty()) return;
  try {
    put(await decodePicture(await (await fetch('sample.png')).blob()), null);
  } catch {
    if (empty()) showMessage('The sample picture could not be read.');
  }
}

/**
 * Shows a picture or a clip that has been read, in place of what was on show. `test` is true for the test video, and `fresh` where the
 * visitor put in something new, which brings a new version (`dealVersion`).
 */
function show(image, clip, test, { fresh = false } = {}) {
  if (fresh) dealVersion();
  forgetSave();
  dropRecording(); // of the camera that goes: what comes on show is that recording, or was chosen in its place (WB-76)
  stopHearing(); // the microphone goes with the camera (AU-20)
  releaseClip();
  resetGuard();
  const live = Boolean(clip?.live);
  const still = Boolean(clip?.still);
  // What is on show now is what "Stop the camera" goes back to (WB-33).
  if (!live) state.before = image ? { image } : clip?.file ? { file: clip.file } : clip ? { test: clip.place } : null;
  state.warm = null;
  state.warmFrom = 0;
  delete canvas.dataset.warm;
  state.image = image;
  state.clip = clip;
  state.lap = 0; // a new video starts its course from the start (WB-38)
  state.lapLast = null;
  state.lapTarget = null;
  beginCourse();
  // A chosen video is drawn at the size "Drawn at" gives (WB-29). Auto starts each video at its first rung and judges the play
  // of a chosen video only: the camera stays at that rung, and the test video is within every one (WB-51).
  state.autoCap = RUNGS[0];
  state.keepUp = clip && !live && !test ? createKeepUp() : null;
  if (state.keepUp && document.hidden) state.keepUp.hide(performance.now());
  clip?.limit?.(drawCap());
  if (clip) watchClip(clip);
  attachSound(still ? null : clip);
  $('transport').hidden = !clip;
  showSaveSizes(saveHeight());
  showRise();
  // The camera itself is not saved as a video: ten seconds of it are recorded and opened as one (WB-76). "Save picture" saves the frame on show.
  $('save-video-note').hidden = !hasLength();
  $('save-video').hidden = !hasLength() && !still;
  $('save-video').textContent = still ? `Save a ${PHOTO_SECONDS}-second video` : 'Save video'; // a chosen photo has no length of its own (WB-72)
  $('save-format-choice').hidden = $('save-video').hidden;
  $('save-picture-status').hidden = !still; // its place under the button is kept, so that nothing moves as the words come (WB-70)
  $('draw-size').hidden = !clip || test; // the test video is 640 by 360, within every cap
  $('draw-size-group').hidden = $('draw-size').hidden;
  $('draw-size').setAttribute('aria-label', `The size the ${still ? 'photo' : 'video'} is drawn at`);
  $('play').hidden = live; // the camera cannot be paused or moved
  for (const id of ['position', 'time']) $(id).hidden = live || still; // a picture has no length to be at a place in
  $('camera').textContent = live ? 'Stop the camera' : 'Camera';
  $('camera').setAttribute('aria-pressed', String(live));
  $('camera-note').hidden = !live;
  $('hear-room-gate').hidden = !live;
  $('hear-room').checked = false; // off at each start of the camera, and not remembered (AU-20)
  state.cameras = [];
  $('flip-camera').hidden = true;
  if (live) {
    state.microphone = null;
    state.microphoneNote = '';
    state.flipNote = '';
    showCameraNote();
    clip.onEnded = () => { if (state.clip === clip) stopCamera(CAMERA_STOPPED); };
    state.cameraTracks = clip.stream.getTracks();
    showFlip();
  }
  showRecording();
  $('stage').dataset.playing = String(playing());
  keepLit();
  $('test-video-note').hidden = !test;
  if (test) $('test-video-note').textContent = PLACE_CREDITS[clip.place];
  for (const button of document.querySelectorAll('#places [data-place]')) button.setAttribute('aria-pressed', String(test && button.dataset.place === clip.place));
  // The preview of a playing video skips frames on a slow device; "Save video" draws every one. Not for the camera,
  // which is not saved as a video, nor a picture. The size sentence goes where "Drawn at" is offered (not the test video).
  $('preview-note').hidden = !hasLength();
  $('preview-size').hidden = !hasLength() || test;
  showPreviewSize();
  if (clip && !live && !test) showOwn(false); // what was chosen is on show. The page's scenes are tried one after another, and the camera's boxes are in the panel
  if (['picture', 'save'].includes(messageFrom)) showMessage('');
  scheduleDraw();
}

// ---- the camera (WB-33) ----

const CAMERA_STOPPED = 'The camera stopped.';
const CAMERA_WARM = `The camera's first ${WARM} seconds are shown as they are, while the page counts how much the room itself flashes. The effects come after. The camera's picture never leaves this device unless you share it.`;
const CAMERA_ON = 'The camera\'s picture is drawn on this device and never leaves it unless you share it. Nothing is recorded unless you press Record, and nothing is sent.';

/** Asks for the camera and shows it in place of what was on show. Refused or missing, one line says so and nothing else changes. */
async function startCamera() {
  const mine = ++state.pictureSeq;
  let clip;
  try {
    clip = await openCamera();
  } catch (error) {
    if (mine === state.pictureSeq) showMessage(cameraWords(error), 'picture');
    return;
  }
  if (mine !== state.pictureSeq) { clip.dispose(); return; } // a picture or video chosen while the browser asked
  show(null, clip, false, { fresh: true });
}

// ---- flipping the camera (WB-54) ----

const FLIP_REFUSED = 'The other camera could not be started, so the page went back to the camera it had.';
const FLIP_STOPPED = 'The other camera could not be started, and the camera it had could not be started again, so the camera stopped.';

/** The line after a flip: which camera is on, in plain words where its track says which way it faces. */
function cameraOnWords(track) {
  const facing = facingOf(track);
  if (facing === 'environment') return 'The back camera is on.';
  if (facing === 'user') return 'The front camera is on.';
  return 'The other camera is on.';
}

/**
 * "Flip camera" shows while the camera runs and the device has another camera. The list is read once the camera is allowed
 * (a browser tells little before), and the button shown only if the camera that asked is still the one on show.
 */
async function showFlip() {
  const clip = state.clip;
  if (!clip?.live) return;
  let inputs = [];
  try { inputs = await videoInputs(); } catch { /* no list: nothing to flip to */ }
  if (state.clip !== clip) return;
  state.cameras = inputs;
  $('flip-camera').hidden = inputs.length < 2 || Boolean(state.recording);
}

/**
 * Changes to the camera that faces the other way, in place (WB-54): the same CameraClip takes the new stream, so the clock and
 * the come-up, the effects' session and the settle, the flash guard, the microphone and the page's sounds in headphones all go
 * on. The old camera is stopped before the new one is asked for (a phone may refuse a second camera while the first is open);
 * meanwhile the picture keeps its last frame. A flip takes its turn as a start of the camera does (`pictureSeq`): a stop, a
 * chosen file or the test video meanwhile wins, and the camera the flip then gets is stopped at once. Refused, the page asks
 * for the camera it had again; refused again, the camera stops with a line that says why.
 */
async function flipCamera() {
  const clip = state.clip;
  if (!clip?.live || state.flipping || state.recording) return;
  let wish;
  try {
    wish = otherWish(clip.track, state.cameras);
  } catch {
    return; // nothing to flip to: the button is not shown then
  }
  state.flipping = true;
  const mine = ++state.pictureSeq;
  const current = () => mine === state.pictureSeq && state.clip === clip;
  // One camera asked for and, if it came while the flip is still the latest, taken; 'gone' where something else won meanwhile.
  const tryCamera = async (asked) => {
    const stream = await askCamera(asked);
    if (!current()) {
      for (const track of stream.getTracks()) track.stop();
      return 'gone';
    }
    await clip.take(stream);
    return current() ? 'on' : 'gone';
  };
  try {
    const back = clip.letGo();
    let result;
    try {
      result = await tryCamera(wish);
    } catch {
      result = 'refused';
    }
    if (result === 'refused') {
      if (!current()) return;
      try {
        result = await tryCamera(back);
      } catch {
        result = 'refused';
      }
      if (result === 'refused') {
        if (current()) await stopCamera(FLIP_STOPPED);
        return;
      }
      if (result === 'gone') return;
      state.flipNote = FLIP_REFUSED;
    } else if (result === 'gone') {
      return;
    } else {
      state.flipNote = cameraOnWords(clip.track);
    }
    // The new camera's size is read again; a size not the old one's gives the draw a new session at the new size, as "Drawn at" does.
    clip.limit(drawCap());
    const microphone = hearingRoom();
    state.cameraTracks = [...clip.stream.getTracks(), ...(microphone?.track ? [microphone.track] : [])];
    showCameraNote();
    showFlip();
  } finally {
    state.flipping = false;
  }
}

/**
 * The box "Let the picture hear the room" is ticked (AU-20): a fresh start, with an empty history. The microphone's
 * AudioContext is made here, in the press, before any wait; then the microphone alone is asked for. Refused or missing, the
 * box unticks, the camera runs on and its note says why.
 */
function startHearing() {
  stopHearing();
  state.microphoneNote = '';
  const clip = state.clip;
  if (!clip?.live) return;
  let microphone;
  try {
    microphone = new Microphone();
  } catch (error) {
    $('hear-room').checked = false;
    state.microphoneNote = microphoneWords(error);
    showCameraNote();
    return;
  }
  state.microphone = microphone;
  state.cameraTracks = clip.stream?.getTracks() ?? []; // the last microphone's entry goes once the box is ticked again (none between a flip's two cameras)
  microphone.onEnded = () => {
    if (state.microphone !== microphone) return;
    $('hear-room').checked = false;
    state.microphoneNote = MICROPHONE_STOPPED;
    showCameraNote();
    showPlayRoom();
  };
  showCameraNote();
  showPlayRoom();
  microphone.start().then((heard) => {
    if (heard && state.microphone === microphone && state.clip === clip) state.cameraTracks = [...(clip.stream?.getTracks() ?? []), microphone.track];
  }, (error) => {
    if (state.microphone !== microphone) return;
    $('hear-room').checked = false;
    state.microphoneNote = microphoneWords(error);
    showCameraNote();
    showPlayRoom();
  });
}

/** The microphone stops (AU-20): the box unticked, the camera stopped or another input chosen. Its entry in the tracks stays. */
function stopHearing() {
  stopPlaying();
  $('play-room').checked = false;
  state.microphone?.stop();
  if (state.clip?.live) showCameraNote();
  showPlayRoom();
}

/**
 * Stops the camera, ending its tracks, and goes back to what was on show before it. `why`, if given, is said in a line. A recording under
 * way is ended first, and opened in place of going back (WB-76).
 */
async function stopCamera(why = '') {
  if (!state.clip?.live) return;
  if (state.recording) { await endRecording('camera', why); return; }
  const before = state.before;
  if (before?.file) {
    await loadPicture(before.file, { back: true });
  } else if (before?.test) {
    await loadTestVideo(before.test, { back: true });
  } else {
    ++state.pictureSeq;
    show(before?.image ?? null, null, false);
  }
  // A camera still on (the last input could not be read again) is stopped all the same, and the picture left empty.
  if (state.clip?.live) { ++state.pictureSeq; show(null, null, false); }
  if (why) showMessage(why, 'picture');
  if (!before) await loadOpening(); // the camera came before anything else was on show
}

// ---- ten seconds of the camera (WB-76) ----

const RECORD_PLAIN = 'Recording the camera as it is, without sound. The effects come on when it plays.';
const RECORD_WAITS = 'Your recording is made. It opens if the file you chose cannot be shown.';
const RECORD_SHORT = 'That was too short to keep.';
const RECORD_FAILED = 'The camera could not be recorded.';
/** What the note says first of a recording that ended before its ten seconds and not by a press of its button, by what ended it. */
const RECORD_ENDED = {
  left: 'The recording ended when you left the page. ',
  camera: 'The recording ended when the camera stopped. ',
  shape: 'The recording ended when the picture changed shape. ',
};
const RECORD_LOOK = 20000; // milliseconds the move to the last frame of a recording may take
const RECORD_LENGTH = 5000; // and the browser to work out a length its file does not give. Guessed

/** The files that are recordings of the camera, each with what ended it early (RECORD_ENDED) or ''. It holds no file: one that is let go of leaves it. */
const recordings = new WeakMap();

/** The note on the recording that is on show. */
function recordedWords(clip) {
  const seconds = Math.max(1, Math.round(clip.duration));
  const where = isFull() ? 'leave full screen, press "Save", then "Save video"' : 'press "Save", then "Save video"';
  return `${recordings.get(clip.file)}Your recording: ${seconds} ${seconds === 1 ? 'second' : 'seconds'}, without sound. To keep or share it, ${where}. Only this page holds it, until you close it or open another picture or video.`;
}

/** The button, the seconds beside it, "Flip camera" and "Close your eyes", the note and the bar, as the recording stands. */
function showRecording() {
  const { clip, recording } = state;
  const button = $('record');
  const on = Boolean(recording) && !recording.how; // it is still recording
  button.hidden = !(clip?.live && recordKind() && canSave()) || Boolean(recording?.how); // one that has ended has nothing to press
  const words = on ? 'Stop recording' : `Record ${RECORD_SECONDS} seconds`;
  if (button.title !== words) {
    button.title = words;
    button.setAttribute('aria-label', words);
    button.querySelector('.words').textContent = words;
  }
  button.dataset.recording = String(on);
  $('record-length').hidden = button.hidden || on;
  $('record-count').hidden = !on;
  if (on) $('record-seconds').textContent = String(Math.min(RECORD_SECONDS, Math.floor(recording.recorder.seconds)));
  $('flip-camera').hidden = !clip?.live || state.cameras.length < 2 || Boolean(recording);
  $('closed-eyes').hidden = Boolean(recording); // there is nothing to close them on, and the recording would open in the dark
  $('stage').dataset.recording = String(Boolean(recording));
  const said = on ? RECORD_PLAIN : recording?.waits ? RECORD_WAITS : clip?.file && recordings.has(clip.file) ? recordedWords(clip) : state.recordingLine;
  const note = $('recording-note');
  if (note.textContent !== said) note.textContent = said;
  note.hidden = !said;
}

/** The picture while the camera is recorded: as it is, with no effect. A picture of another size ends the recording at once. */
function drawRecorded() {
  if (shapeChanged()) endRecording('shape');
  const { clip } = state;
  if (!clip?.live) return;
  updateSliders(clip.frameTime); // what is set meanwhile is what the recording opens with
  drawInput();
  if (state.shown) state.shownFrom = clip.last; // "Save picture" saves the plain frame, beside itself
}

/** Whether the camera gives a picture of another size than at the press. The clip's own width is read only at a start and a flip. */
function shapeChanged() {
  const { recording } = state;
  if (!recording) return false;
  const { video } = recording.clip;
  return video.videoWidth !== recording.width || video.videoHeight !== recording.height;
}

/** The press of the button: it starts a recording of the camera, or ends the one under way. During a flip it does nothing. */
function pressRecord() {
  if (state.recording) { endRecording('press'); return; }
  const { clip } = state;
  if (!clip?.live || state.flipping) return;
  state.recordingLine = '';
  const listeners = new AbortController();
  const { signal } = listeners;
  const { track, video } = clip;
  let recorder;
  try {
    recorder = new Recording(track, recordKind(), { onFull: () => endRecording('full'), onOver: (failed) => (failed ? endRecording('failed') : endRecording('camera', track.readyState === 'ended' ? CAMERA_STOPPED : null)) });
  } catch {
    state.recordingLine = RECORD_FAILED;
    showRecording();
    return;
  }
  state.recording = { clip, recorder, width: video.videoWidth, height: video.videoHeight, how: null, stopped: null, waits: false, listeners };
  if (eyes.held) setEyes(false);
  video.addEventListener('resize', () => { if (shapeChanged()) endRecording('shape'); }, { signal }); // it comes for the first size too
  track.addEventListener('mute', () => endRecording(document.hidden ? 'left' : 'camera'), { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) endRecording('left'); }, { signal });
  const counting = setInterval(showRecording, 100);
  signal.addEventListener('abort', () => clearInterval(counting));
  showRecording();
  showCameraNote();
}

/** Lets go of the recording under way, or of the one that waits to be opened, and gives the button and the bar back. */
function dropRecording() {
  const { recording } = state;
  state.recordingLine = '';
  if (!recording) return;
  state.recording = null;
  recording.listeners.abort();
  recording.recorder.drop();
}

/**
 * The recording ends, by `how`: 'full', 'press', 'left' (the page), 'camera', 'shape' or 'failed'. What there is opens as a video the
 * visitor chose, in the version and with the settings of that moment, and plays; the camera goes as it comes on show. One that is
 * shorter than RECORD_LEAST is let go of and the camera goes on, unless it was stopped (`stop` is the line for that, and null where it was
 * not): then the page goes back to what was before it.
 */
async function endRecording(how, stop = null) {
  const { recording } = state;
  if (!recording) return;
  const { clip, recorder } = recording;
  if (stop !== null) recording.stopped = recording.stopped || stop;
  if (recording.how) { // it has ended already, and waits for what is still being read
    if (recording.file && recording.stopped !== null) letCameraGo(clip);
    return;
  }
  recording.how = how;
  recording.listeners.abort();
  const short = recorder.seconds < RECORD_LEAST;
  const pressed = document.activeElement === $('record'); // it is hidden from here on, and loses the focus
  if (how === 'failed' || short) { await leaveRecording(how === 'failed' ? RECORD_FAILED : RECORD_SHORT); return; }
  showRecording();
  const file = await recorder.stop();
  if (state.recording !== recording) return; // something else came on show
  const failed = async () => {
    await leaveRecording(RECORD_FAILED);
    if (pressed && document.activeElement === document.body && !$('record').hidden) $('record').focus({ preventScroll: true });
  };
  if (!file) { await failed(); return; }
  recording.file = file;
  recordings.set(file, RECORD_ENDED[how] ?? '');
  if (recording.stopped !== null) letCameraGo(clip);
  let result = 'late';
  let keepFocus = false;
  while (result === 'late') {
    // A file or a scene still being read was chosen before the recording was there, and wins, unless it comes to nothing.
    const reading = () => state.reading?.seq === state.pictureSeq;
    while (document.hidden || reading()) {
      recording.waits = reading();
      showRecording();
      await (document.hidden ? pageShown() : state.reading.done.catch(() => {}));
      if (state.recording !== recording) return;
    }
    recording.waits = false;
    showRecording();
    const at = document.activeElement;
    keepFocus = at !== document.body && at !== $('record') && !$('own').contains(at); // the visitor is at another control
    const said = messageFrom === 'picture' ? $('message').textContent : ''; // why a file chosen meanwhile did not come
    result = await loadPicture(file, { back: true, quiet: true, whole: how === 'shape' ? playsToEnd : null });
    if (result === 'shown' && said) showMessage(said, 'picture');
    if (result !== 'shown' && state.recording !== recording) return;
  }
  if (result === 'failed') { await failed(); return; }
  const { clip: shown } = state;
  if (document.hidden) await pageShown(); // left in the moment it opened: it does not play unseen
  if (state.clip !== shown) return;
  if (isFull()) wakeFull(); // the note is seen for as long as the controls
  playOpened();
  if (!keepFocus) focusPicture();
}

/** The camera is off at once, and the microphone with it (AU-20). The picture keeps its last frame. */
function letCameraGo(clip) {
  clip.letGo();
  stopHearing();
  $('hear-room').checked = false;
}

/** The recording under way is let go of, with a line. The camera is drawn on as after "Hold to compare", or, stopped meanwhile, goes. */
async function leaveRecording(line) {
  const { clip, stopped } = state.recording;
  dropRecording();
  showRecording(); // not once what was before has been read again: until then it would say that it records
  if (stopped !== null) {
    await stopCamera(stopped);
    if (line === RECORD_SHORT) return; // as a camera stopped with no recording
  } else {
    state.guard.jump();
    dropSession();
    warmAgain();
    showCameraNote();
    draw();
  }
  if (state.clip === clip || stopped !== null) state.recordingLine = line;
  showRecording();
}

/** Resolves once the page is shown. */
function pageShown() {
  return new Promise((resolve) => {
    const look = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', look);
      resolve();
    };
    document.addEventListener('visibilitychange', look);
    look();
  });
}

/** Waits until `done()`, for `ms` milliseconds at most. They are counted in turns and only while the page is shown, as `Recording.stop` counts. */
async function within(ms, done) {
  for (let waited = 0; !done() && waited < ms; waited += document.hidden ? 0 : 50) await new Promise((resolve) => { setTimeout(resolve, 50); });
  return done();
}

/**
 * Whether a video has a length. One whose file gives none is moved to its far end once, from which the browser works it out, and back to
 * its start. Whether any browser records such a file is not known.
 */
async function hasLengthAtLast(clip) {
  if (clip.duration > 0) return true;
  const { video } = clip;
  video.loop = false; // or the far end would be the start
  video.currentTime = 1e9;
  const has = await within(RECORD_LENGTH, () => clip.duration > 0 || video.error) && !video.error;
  video.loop = true;
  if (has) await clip.seek(0);
  return has;
}

/** Whether a video can be read to its last frame. A recording whose picture changed size on the way ends in a decode error, which `seek` does not tell. */
async function playsToEnd(clip) {
  const { video } = clip;
  await clip.seek(Math.max(0, clip.duration - 0.001)); // at the length itself a video that loops goes to its start
  await within(RECORD_LOOK, () => !video.seeking || video.error);
  if (video.error || video.seeking) return false;
  await clip.seek(0);
  return !video.error;
}

// ---- saving a chosen picture (WB-66) ----

/**
 * One frame of the photo at the second on show and `width` by `height`, with the settings as they are, off the screen. It is drawn
 * as a clip's frame, so that a blink on show is in it, by a session of its own, so it has no trails and none of the swell of
 * `settle`. A photo that waits for its first Play is drawn alone, as it is on show. `damp` is the flash guard's softening (`Session.frame`).
 */
function photoFrame(clip, original, profile, width, height, damp = 1) {
  const intensity = state.profile ? state.intensity : 0;
  const seconds = clip.frameTime;
  const heard = heardNow(seconds);
  const session = new Session(renderer, width, height, profile.effects.map((use) => use.effect), [], profile.closed ?? null, state.version);
  // Behind closed eyes the file goes on from what is on show: a press during a blink carries on what the blink showed (FX-91).
  const showing = state.session?.session.look;
  if (showing) session.look = structuredClone(showing);
  try {
    const values = settledValues(profile, intensity, intensity, state.overrides, seconds, intensity, heard);
    const closing = profile.closed ? { closedValues: closedValues(profile, intensity, seconds, intensity, heard), light: closedLight(profile, intensity) } : {};
    const info = clip.fresh ? { index: 0, seconds } : { index: 0, seconds, repeat: false };
    const out = session.frame(original, values, info, { show: false, damp, ...closing, eyes: eyesNow(), intensity });
    return new ImageData(out.data, width, height);
  } finally {
    session.dispose();
  }
}

/**
 * Draws the photo once for "Save picture", at the size the Save panel gives: while it plays it is drawn within "Drawn at", which can be
 * smaller. The canvas is not touched. Gives `{ picture, original }`, or null with the reason said. Where the device cannot draw it so
 * large, the next size down of the panel's list becomes the largest offered and is chosen, and a line says so.
 */
function drawPhoto(clip) {
  const profile = current();
  const say = (words) => { showMessage(words, 'save'); return null; }; // it goes with the next picture chosen, or a save that works
  if (needsFlashBox(profile) && !$('flash-ok').checked) return say('This can flash, so nothing is saved until you tick the box under Tune.');
  const { gl } = api.gpu;
  if (api.gpu.lost) return say(GRAPHICS_GONE);
  const { width, height } = sizeFor(clip.width, clip.height, Number($('save-size').value));
  let limit = 0;
  let large = false;
  try {
    limit = api.gpu.limit(); // throws where the graphics go at this very read
    large = width > limit || height > limit;
    if (!large) {
      api.gpu.trim();
      for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++); // an error from before is not this draw's
      const original = clip.at(width, height);
      const picture = photoFrame(clip, original, profile, width, height);
      // Graphics lost while the picture is read back give one that is empty: a drawn picture has no transparent pixel.
      if (api.gpu.lost || picture.data[3] !== 255) return say(GRAPHICS_GONE);
      if (gl.getError() !== gl.OUT_OF_MEMORY) return { picture, original };
      large = true;
    }
  } catch (error) {
    if (api.gpu.lost) return say(GRAPHICS_GONE);
    if (!tooLarge(error, width, height)) return say(`The picture could not be saved: ${error.message}.`);
  } finally {
    api.gpu.trim(); // the large textures are not kept while it plays on
    state.keepUp?.resized(performance.now()); // the seconds the save took are not the play falling behind (WB-51)
  }
  const next = SAVE_HEIGHTS.find((h) => { const at = sizeFor(clip.width, clip.height, h); return h < height && at.width <= limit; });
  if (!next) return say(`This device cannot draw this photo at ${width} by ${height}, and there is no smaller size to save it at.`);
  clip.saveHeight = next;
  showSaveSizes(saveHeight());
  return say(`This device cannot draw this photo at ${width} by ${height}. The next size down, ${next} pixels high, is chosen now: press "Save picture" again.`);
}

/**
 * "Save picture": the picture on show as a file. A chosen photo is drawn at the size to be saved (WB-66), which can take many
 * seconds in which the page stands still. So the words come first, a frame is painted with them, and then it is drawn (WB-70).
 */
async function savePicture() {
  if (!state.shown) { showMessage('There is no picture to save yet.', 'save'); return; }
  const clip = state.clip?.still ? state.clip : null;
  const focused = document.activeElement === $('save'); // a button that is turned off loses the focus
  forgetPicture();
  const { choice } = state;
  try {
    if (clip) {
      state.savingPhoto = true;
      $('save').disabled = true;
      $('save-picture-status').textContent = 'Saving the picture...';
      await new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve, 0)); }); // the task after a frame's callback runs once it is painted
      if (state.clip !== clip) return; // something else was chosen meanwhile
    }
    const photo = clip && drawPhoto(clip);
    if (clip && !photo) return;
    const version = photo ? state.version : state.shownVersion;
    const link = document.createElement('a');
    // The picture and the frame it was drawn from are taken in one step, with nothing awaited between: the page keeps the
    // frame each draw was made from (`shownFrom`), so a later frame is never set beside an earlier one (WB-46).
    const picture = photo?.picture ?? (state.shown === 'canvas' ? canvasPicture() : state.shown);
    const original = $('save-beside').checked ? photo?.original ?? state.shownFrom : null;
    const jpeg = $('save-file').value === 'smaller';
    const blob = await encodePicture(picture, { jpeg, beside: original, ...sizeFor(picture.width, picture.height, Number($('save-size').value)) });
    link.href = URL.createObjectURL(blob);
    const tag = version ? `-v${version}` : '';
    link.download = `sensorium${tag}.${jpeg ? 'jpg' : 'png'}`;
    link.click();
    if (state.choice === choice) { // nothing else was chosen while the file was made
      state.savedPicture = new File([blob], link.download, { type: blob.type });
      $('save-share').hidden = !canShare(state.savedPicture);
    }
    if (messageFrom === 'save') showMessage(''); // the line of a save before this one
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  } catch (error) {
    showMessage(`The picture could not be saved: ${error.message}.`, 'save');
  } finally {
    if (clip) {
      state.savingPhoto = false;
      $('save-picture-status').textContent = '';
      $('save').disabled = !state.shown; // off still where nothing is drawn: the next draw turns it on
      if (focused && document.activeElement === document.body) $('save').focus({ preventScroll: true });
      sharpenSoon(); // the half second may have passed meanwhile
    }
    // Why it failed stands under the panel, which on a phone is below the edge of the screen. In sight already, nothing moves.
    if (messageFrom === 'save') $('message').scrollIntoView({ block: 'nearest' });
  }
}

// ---- saving a video (WB-27) ----

/** Whether this device opens a sheet of its own to share `file` from (WB-72). */
function canShare(file) {
  try { return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true; } catch { return false; }
}

const SHARE_BYTES = 50 * 2 ** 20; // the most Chrome shares: its `canShare` says yes to a larger file, and `share` then refuses it

/**
 * Hands `file` to the device's own share sheet, alone: some systems refuse a file that comes with a title or a text. It is called by a
 * press of its own, since a browser opens the sheet only within a few seconds of one and a save takes longer. `say` tells a refusal,
 * which ends with `instead`: what can be done.
 */
async function shareFile(file, say, instead = null) {
  if (!file) return;
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error.name === 'AbortError' || error.name === 'InvalidStateError') return; // the visitor closed the sheet, or it is open already
    say(file.size > SHARE_BYTES
      ? `This file is ${Math.ceil(file.size / 2 ** 20)} MB, and this browser shares at most 50. ${instead ?? 'Save it smaller, or download it.'}`
      : `This device did not take the file to share. ${instead ?? 'It can still be downloaded.'}`);
  }
}

/** Puts a refusal in the line right under its button. The page moves only where the button stood so low that the line would be off the screen. */
function shareRefused(id, words) {
  $(id).textContent = words;
  $(id).scrollIntoView({ block: 'nearest' });
}

/** What the words of a save that is ready say of its sound, by the save's `sound`: `own` is "the video's" or "the scene's". */
const SOUND_WORDS = {
  kept: (own) => `With ${own} own sound, unchanged.`,
  changed: () => 'With the sound the profile gives, under the loudness guard.',
  levelled: (own) => `With ${own} own sound, levelled.`,
  none: () => 'Without sound: no sound could be read from this video.',
  cannot: () => 'Without sound: this browser cannot encode sound.',
  lost: () => 'Without sound: this browser could not put the sound into the MP4. Saved as a WebM, the file keeps it.',
  photo: () => 'Without sound: a photo has none.',
  recording: () => 'Without sound: a recording of the camera has none.',
};

/** Said where an MP4 was asked for and the browser could not make the whole of it (WB-72). */
const WEBM_INSTEAD = ' It is a WebM file, since this browser cannot make this one as an MP4. Some phones and chats do not open a WebM.';

/** What the save's status line says while the save waits for the tab to be shown (HK-16). */
const SAVE_WAIT_WORDS = 'Saving waits while this tab is in the background. Come back to this tab and it goes on.';

/** Shows what the save box says, and its state for a reader of the page: saving, done, flashing, offered, stopped or failed. */
function saveBox(stateName, words) {
  const box = $('save-video-box');
  box.hidden = false;
  box.dataset.state = stateName;
  $('save-video-status').textContent = words;
  $('save-video-stop').hidden = stateName !== 'saving';
  // The button of the main row says that a save is under way, and a save that ends with the panel closed opens it.
  $('save-open-words').textContent = stateName === 'saving' ? 'Saving' : 'Save';
  if (stateName !== 'saving' && $('saving').hidden) showSaving(true);
}

/** Lets go of the picture that "Share the picture" would hand over. */
function forgetPicture() {
  state.savedPicture = null;
  $('save-share').hidden = true;
  $('save-share-status').textContent = '';
}

/** Something the picture on show is drawn or saved by has changed: a picture saved before, or still being made, is no longer the one to share. */
function stalePicture() {
  state.choice += 1;
  forgetPicture();
}

/** Stops a save under way and lets go of the files made before: a new video, picture, profile or effect does this. */
function forgetSave() {
  stalePicture();
  if (state.saving) state.saving.abort();
  state.saving = null;
  if (state.saved) URL.revokeObjectURL(state.saved.url);
  state.saved = null;
  $('save-video-box').hidden = true;
  $('save-open-words').textContent = 'Save';
  $('save-video-link').hidden = true;
  $('save-video-link').removeAttribute('href');
  $('save-video-link').download = 'sensorium.mp4';
  $('save-video-share').hidden = true;
  $('save-video-share-status').textContent = '';
  $('save-video-warning').hidden = true;
  $('save-video').disabled = false;
}

/**
 * Offers the saved video, counted: one that does not break the rule as a download; one that does in "Show as made" (FL-07), with
 * the warning beside the link, and in "Reduce flashing" not at all.
 */
function offerSaved() {
  const saved = state.saved;
  if (!saved) return;
  const { over } = saved.flash;
  const allowed = !over || state.flashMode === 'made';
  const link = $('save-video-link');
  if (allowed) link.href = saved.url; else link.removeAttribute('href');
  link.download = saved.file.name;
  link.hidden = !allowed;
  $('save-video-share').hidden = !(allowed && canShare(saved.file));
  $('save-video-share-status').textContent = '';
  $('save-video-warning').hidden = !(allowed && over);
  const sound = SOUND_WORDS[saved.photo ? 'photo' : saved.recording ? 'recording' : saved.sound](saved.scene ? 'the scene\'s' : 'the video\'s');
  const made = `${saved.frames} frames, ${saved.seconds.toFixed(1)} seconds, ${saved.width} by ${saved.height}. ${sound}${saved.asked === 'mp4' && saved.format === 'webm' ? WEBM_INSTEAD : ''}`;
  if (!over) saveBox('done', `The video is ready: ${made}`);
  else if (allowed) saveBox('offered', `The video is ready, and it flashes: ${made}`);
  else saveBox('flashing', `This video flashes: a part of it flashes more than three times in a second${saved.photo ? '' : ', more than the video itself does'}, so the page does not offer it while flashing is reduced. To save it all the same, choose "Show as made" under "Flashing", which shows the file with a warning.`);
}

/** The size a photo's video is drawn at (WB-72): the Save panel's, within 1,920 by 1,080 either way up as a phone's own video is, in even numbers. */
function photoSize(clip) {
  const at = sizeFor(clip.width, clip.height, Number($('save-size').value));
  const scale = Math.min(1, 1920 / Math.max(at.width, at.height), 1080 / Math.min(at.width, at.height));
  const even = (v) => Math.max(2, 2 * Math.round((v * scale) / 2));
  return { width: even(at.width), height: even(at.height) };
}

/** What the save draws: a chosen photo at the second on show, a chosen video's file, or a scene of the page's own. */
function saveSource(clip) {
  if (clip.still) {
    const { width, height } = photoSize(clip);
    return { image: clip.at(width, height), from: clip.frameTime };
  }
  if (clip.file) return { file: clip.file, width: clip.width, height: clip.height, duration: clip.duration };
  return { photo: clip.maker.photo, lights: clip.maker.lights, place: clip.place };
}

/** The come-up and the come-down of the file in seconds: a photo's are a third of it each, or none with the box unticked (WB-72). */
function saveSpan(clip) {
  if (!clip.still) return passSpan();
  const share = state.profile && $('save-climb').checked ? PHOTO_SECONDS / 3 : 0;
  return { rise: share, fall: share };
}

/** Saves the video or the photo on show through what is drawn now: every frame, counted, then offered (lib/save-video.js). */
async function startSave() {
  const clip = state.clip;
  const profile = current();
  if (!(hasLength() || clip?.still) || !profile || state.saving) return;
  if (needsFlashBox(profile) && !$('flash-ok').checked) {
    saveBox('failed', 'This can flash, so nothing is drawn or saved until you tick the box below.');
    return;
  }
  forgetSave();
  clip.pause();
  if (openingClip === clip) { // it is not about to play any more
    openingClip = null;
    beginCourse();
    updateSound();
    scheduleDraw();
  }
  const version = state.version; // taken at the press of Save, and kept with the file (WB-48)
  const controller = new AbortController();
  state.saving = controller;
  const { generation } = api.gpu;
  const lost = () => api.gpu.lost || api.gpu.generation !== generation; // the graphics went during this save (WB-68)
  $('save-video').disabled = true;
  $('save-video-progress').value = 0;
  // The progress text, kept while the save waits for the tab to be shown (HK-16) and put back when it goes on.
  let progressWords = 'Saving: starting.';
  let waiting = false;
  saveBox('saving', progressWords);
  const { rise, fall } = saveSpan(clip);
  const asked = $('save-format').value;
  try {
    const result = await saveVideo({
      source: saveSource(clip),
      passBefore: clip.still && clip.fresh && !(rise > 0) ? 0.001 : 0, // a photo never played is on show with its eyes open, though a blink can begin at 0
      renderer,
      profile,
      intensity: state.profile ? state.intensity : 0,
      // The course as it is now, over one pass of the video (WB-38): the picture and the sound of the file climb and come down
      // over the file's own length, which is the video's.
      rise,
      fall,
      format: asked,
      sound: { ...soundSettings(), rise, fall, start: 0, held: 0, loops: 1, fixed: structuredClone(soundSettings().fixed), pictureFixed: structuredClone(soundSettings().pictureFixed) }, // the sound as it is heard now (WB-28)
      version, // the version when the button was pressed (WB-48), for the frames and the sound
      overrides: structuredClone(state.overrides), // the settings when the button was pressed, whatever moves later
      features: state.clip ? sound.features : null, // what the picture hears (FX-35), as on the screen
      height: Number($('save-size').value), // the Save panel's size: 0 is the video's own
      smaller: $('save-file').value === 'smaller',
      beside: $('save-beside').checked, // the input's frame on the left of each (WB-46)
      signal: controller.signal,
      onProgress: ({ frames, seconds, duration }) => {
        if (state.saving !== controller) return;
        $('save-video-progress').value = duration ? Math.min(1, seconds / duration) : 0;
        progressWords = `Saving: frame ${frames}, ${seconds.toFixed(1)} of ${duration.toFixed(1)} seconds.`;
        if (!waiting) saveBox('saving', progressWords);
      },
      // A save waits while this tab is hidden (HK-16): the line says so once, and gives the progress back once it is shown.
      onWait: (now) => {
        if (state.saving !== controller) return;
        waiting = now;
        saveBox('saving', now ? SAVE_WAIT_WORDS : progressWords);
      },
      // After the last frame (WB-73). The line stays until the file is offered or the save ends.
      onSound: () => {
        if (state.saving !== controller) return;
        progressWords = 'Making the sound.';
        if (!waiting) saveBox('saving', progressWords);
      },
    });
    if (state.saving !== controller) return; // given up: something else was loaded meanwhile
    if (lost()) throw new GraphicsLost();
    const file = new File([result.blob], `sensorium${version ? `-v${version}` : ''}.${result.format}`, { type: result.blob.type });
    state.saved = { ...result, file, version, asked, photo: Boolean(clip.still), scene: !clip.still && !clip.file, recording: recordings.has(clip.file), url: URL.createObjectURL(file) };
    $('save-video-progress').value = 1;
    offerSaved();
  } catch (error) {
    if (state.saving !== controller) return;
    if (error instanceof GraphicsLost || lost()) saveBox('stopped', SAVE_LOST);
    else if (error instanceof Stopped) saveBox('stopped', error.message);
    else saveBox('failed', /^This browser|^The browser|^No frame/.test(error.message) ? error.message : `The video could not be saved: ${error.message.replace(/\.$/, '')}.`);
  } finally {
    if (state.saving === controller) {
      state.saving = null;
      $('save-video').disabled = false;
      $('save-video-stop').hidden = true;
    }
  }
}

// ---- a video ----

const playing = () => Boolean(state.clip) && !state.clip.paused;

/** Lets go of the video on show: its frame calls, its session and its object address. */
function releaseClip() {
  sound.detach();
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
  $('stage').dataset.playing = String(playing()); // the buttons on the picture fade on a phone while it plays (WB-33)
  keepLit();
  if (!clip) return;
  if (!state.scrubbing) $('position').value = String(clip.time);
  $('time').textContent = `${clock(clip.time)} / ${clock(clip.duration)}`;
  fillOf($('position'));
  const stands = clip.paused && resumeClip !== clip; // one that waits for the graphics to play on is one to pause (WB-68)
  const words = stands ? 'Play' : 'Pause';
  const play = $('play');
  if (play.querySelector('.words').textContent !== words) {
    play.querySelector('.words').textContent = words;
    play.setAttribute('aria-label', words);
  }
  play.dataset.playing = String(!stands);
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
  state.stopWatching = clip.watch((presented) => {
    seeLap(clip.frameTime); // every frame shown counts the course's loops, drawn through the effects or not (WB-38)
    if (clip.paused && state.last !== null && state.last.seconds === clip.frameTime) return;
    if (!clip.paused) keepUpWith(clip, presented); // Auto judges the play as each new frame is drawn (WB-51)
    try {
      draw(true);
      showPosition();
    } catch (error) {
      holdBack(error.message); // whatever went wrong is on the page, and the next frame is still asked for
    }
  });
  // Auto's judgment (WB-51) stops at a pause, a seek and a hidden tab, and starts again a second after play goes on.
  const keep = state.keepUp;
  const at = () => performance.now();
  const settle = () => { showPosition(); scheduleDraw(); keep?.pause(at()); };
  events.addEventListener('play', () => { showPosition(); keep?.play(at()); }, { signal });
  events.addEventListener('pause', settle, { signal });
  events.addEventListener('ended', settle, { signal }); // neither the test video nor a chosen one ends: both loop (WB-53)
  events.addEventListener('seeking', () => keep?.seek(at()), { signal });
  // A move by the position slider is a jump (`startJump`, from the slider's own event). So is the course starting
  // again, or the video where it has no course over several loops: its first frame's time goes back (`renderClipFrame`).
  events.addEventListener('seeked', () => { showPosition(); landJump(); keep?.seek(at()); }, { signal }); // the frame it lands on is drawn when the browser presents it
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep?.hide(at()); else keep?.show(at()); }, { signal });
  showPosition();
}

/** Play or pause: the button's press, and the space key's. */
async function togglePlay() {
  if (!state.clip || state.clip.live || !state.flashMode) return; // nothing plays behind the flash notice (FL-07)
  sound.resume(); // the visitor's own press lets the browser start the sound
  openingClip = null;
  if (resumeClip === state.clip) { // "Pause": it does not play on once the graphics are back (WB-68)
    resumeClip = null;
    sharpenSoon(); // they may be back, and the photo drawn, already
  }
  else if (api.gpu.lost && state.clip.paused) resumeClip = state.clip; // "Play": it plays once they are
  else if (state.clip.paused) await state.clip.play(); else state.clip.pause();
  showPosition();
}

/** Moves the video by `delta` seconds, as the position slider moves it (a jump, `startJump`). */
function skip(delta) {
  const clip = state.clip;
  if (!clip || clip.live) return;
  const at = Math.min(Math.max(clip.time + delta, 0), clip.still ? Infinity : clip.duration || clip.time); // a picture's time has no end (WB-66)
  $('position').value = String(at);
  $('time').textContent = `${clock(at)} / ${clock(clip.duration)}`;
  startJump(at);
  clip.seek(at);
}

/** A profile that is refused leaves everything as it was, and the list goes back to the entry in use. */
function refuse(text) {
  showMessage(text);
  $('profile-list').value = state.listValue;
  syncChips();
}

/**
 * Loads a profile. `read` gives its text. `fileName` is the file's name without its ending, which the profile's
 * name must match. `entry` is the profile list's entry for it, or '#file' for a file from the device.
 */
async function loadProfile(read, fileName, label, entry, chosen = true) {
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
  let taken;
  try {
    ({ parsed, taken } = versionParse(data, state.version, fileName)); // the version in use (PF-02)
  } catch (error) {
    refuse(`${label}: ${error.message}`);
    return;
  }
  if (entry === '#file') showFileEntry(label);
  state.listValue = entry;
  $('profile-list').value = entry;
  if (!state.hand) placeIntensity(parsed.opens); // before adopt(), so that nothing is drawn or heard at the old level (WB-69)
  adopt(parsed, label, data, fileName, taken);
  if (chosen) showMessage(''); // a profile the visitor did not choose takes no line away, whenever its file comes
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
  buildChips();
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
  buildChips();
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

/** The page cannot go on: everything but its top is hidden, and the line under that says why. */
function stop(kind, text) {
  $('app').hidden = true;
  document.querySelector('.top').after(status); // it stood in the bar on the picture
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
  // What the start reads is asked for side by side (PF-05), the opening photograph too, unless the tab opens on the still picture.
  const asked = Object.fromEntries(['effects.json', 'sound-effects.json', 'profiles/index.json'].map((file) => [file, fetch(file)]));
  for (const answer of Object.values(asked)) answer.catch(() => {}); // each is looked at where it is used
  if (!startsStill()) readPhoto(OPENING).catch(() => {});
  let effects;
  try {
    const response = await asked['effects.json'];
    if (!response.ok) throw new Error(`the answer was ${response.status}`);
    effects = await response.json();
    if (!Array.isArray(effects)) throw new Error('it is not a list');
  } catch (error) {
    stop('failed', `This page could not start: its list of effects (effects.json) could not be read (${error.message}).`);
    return;
  }
  // The sound effects' list (WB-28). Without it a profile's `sound` list is taken and not applied, as before.
  let soundEffects = null;
  try {
    const response = await asked['sound-effects.json'];
    if (response.ok) soundEffects = await response.json();
  } catch {
    soundEffects = null;
  }
  api = createApi({ effects, modules, gpu, soundEffects: Array.isArray(soundEffects) ? soundEffects : null });
  // A video's frames go through a Session, which needs the effects' modules by name. The page's own modules
  // are known here, and an effect added through `register` is noted as it goes by.
  const known = new Map(modules.map((m) => [m.name, m]));
  renderer = createRenderer(gpu, (name) => known.get(name));
  gpu.onLost(graphicsLost);
  gpu.onBack(graphicsBack);
  if (gpu.lost) graphicsLost(); // lost while the lists were being read, before anyone was listening
  $('graphics-again').addEventListener('click', () => gpu.restart()); // where the browser refuses, the line and the button stay
  window.sensorium = { ...api.public, register: (entry, module) => { const made = api.public.register(entry, module); known.set(entry.name, module); return made; } };
  // For the tests (WB-28): where the sound stands, and a copy of a track the worker holds, as base64 of 32-bit floats.
  window.sensorium.soundState = () => ({
    state: sound.state,
    why: sound.why,
    mode: sound.mode,
    busy: soundBusy(),
    asked: soundAsked, // the sound asked for so many times
    done: soundDone, // and the newest of those asks has come in
    made: sound.made,
    eyes: sound.eyes, // the button holds the eyes shut (AU-28); `heard.eyes` is true once their sound has come in
    closed: Boolean(sound.closing) && sound.rendering === null, // the closed sound of the track made last is ready
    heard: sound.heard, // the track that came in last: {serial, at, eyes}; its serial is `made.serial` when the newest track is the one heard
    position: sound.position(),
    videoTime: sound.timeline ? sound.timeline.time : null, // what the track follows: the video's time, or the test video's
    muted: state.clip?.video ? state.clip.video.muted : null,
    playing: Boolean(sound.source),
    rate: sound.rate ?? null,
    comparing: sound.comparing, // the visitor holds compare (WB-31)
    hearing: sound.mode === 'web' ? (sound.buffer === sound.start ? 'start' : 'made') : 'element', // the sound the effects start from, a track made here, or the element's own
    levelling: sound.levelling, // the gain levelling gives this video's sound (AU-16), 1 for none
    levelled: sound.levelled, // whether the track is made from the levelled sound
    context: sound.context?.state ?? null, // the browser's sound: 'suspended' until a press lets it start (WB-39)
    fallbacks: sound.fallbacks, // how many tracks came in by the fallback, started where the video was, since the page opened (WB-56)
  });
  // For the tests (FX-35): the features of the sound the picture hears, as plain lists, or null until the worker has worked
  // them out; and the time of the frame on show, at which the sliders read them.
  window.sensorium.soundFeatures = () => sound.features && Object.fromEntries(Object.entries(sound.features).map(([k, v]) => [k, typeof v === 'number' ? v : v && Array.from(v)]));
  window.sensorium.shownSeconds = () => shownSeconds();
  // The course (WB-38), for the tests: the loop the frame on show is in, the loops, the course in seconds as the lists give it, and the frame's
  // intensity; and (PF-05) the frame's second of the course, where that starts, the come-up it has in this round, the second before which a blink is passed by, and whether the slow one's sound was asked for.
  window.sensorium.courseState = () => ({ lap: lapAt(shownSeconds()), loops: courseLoopCount(), span: { ...courseSpan(), rise: hasLength() ? state.rise * courseSpan().length : courseSpan().rise }, seconds: shownSeconds(), now: frameIntensity(shownSeconds()), dark: frameCourse(shownSeconds()).dark, at: courseSeconds(shownSeconds()), from: state.from, rise: courseSpan().rise, quick: state.quick, held: state.held, slowSound: state.slowSound });
  // The track follows another <video> element, with the sound already read (`SoundPlayer.follow`).
  window.sensorium.soundFollow = (video) => sound.follow(video);
  window.sensorium.videoElement = () => state.clip?.video ?? null; // the page's own <video>, which is not in the document
  // For the tests (WB-33): the camera, its warm-up and the guard's count, and the last frame read from it.
  window.sensorium.cameraState = () => ({
    on: Boolean(state.clip?.live),
    seconds: state.clip?.live ? state.clip.frameTime : null,
    warm: state.warm ? { ...state.warm } : null,
    guardDrawn: state.guard.drawn,
    counted: state.guard.counter.frames, // the frames the guard's flash counter has taken in
    guardClock: state.guard.clock,
    damp: Number(canvas.dataset.damp ?? 1),
    tracks: state.cameraTracks.map((track) => ({ kind: track.kind, state: track.readyState })),
    flipping: state.flipping, // WB-54: a flip is under way
    cameras: state.cameras.length, // WB-54: the device's cameras, as the page last read them
    // AU-20: the latest live sample of each feature and the latest block's energy of the whole sound while the room is heard,
    // and the microphone's AudioContext's state.
    heard: hearingRoom() ? { ...hearingRoom().hearing.latest(), energy: hearingRoom().hearing.energy, samples: hearingRoom().hearing.count } : null,
    listening: state.microphone?.context.state ?? null,
    // AU-21: the player's latest output level, the seconds from the tick to its first sample that is not 0 (null before one),
    // the most milliseconds the worker took to make a block, and the context's seconds when its output last fell silent (null
    // while it sounds); null before the box was first ticked with this microphone. `contextTime` is the context's clock now.
    playing: state.microphone?.playing ? { ...state.microphone.playing } : null,
    contextTime: state.microphone && state.microphone.context.state !== 'closed' ? state.microphone.context.currentTime : null,
  });
  window.sensorium.cameraFrame = () => (state.clip?.live ? state.clip.last : null);
  window.sensorium.soundTrack = async (which) => {
    // 'playing' is the buffer that is heard now, as it is (WB-31), and the others are the worker's.
    const heard = sound.buffer;
    const answer = which === 'playing'
      ? heard && { rate: heard.sampleRate, samples: Array.from({ length: heard.numberOfChannels }, (_, c) => heard.getChannelData(c)) }
      : await sound.track(which);
    if (!answer) return null;
    const base64 = (x) => {
      const bytes = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
      let text = '';
      for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    };
    return { rate: answer.rate, channels: answer.samples.map(base64) };
  };

  $('flash-warning').textContent = FLASH_WARNING;
  setUpPanels();
  $('sound-toggle').addEventListener('click', () => $('sound-on').click());
  fillEffectList();
  api.onRegister(() => { fillEffectList(); if (!state.profile) buildControls(); markListed(); });

  $('picture-file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (file) await loadPicture(file);
  });
  for (const button of document.querySelectorAll('#places [data-place]')) button.addEventListener('click', () => loadTestVideo(button.dataset.place));
  $('camera').addEventListener('click', () => (state.clip?.live ? stopCamera() : startCamera()));
  $('flip-camera').addEventListener('click', () => flipCamera());
  $('record').addEventListener('click', pressRecord);
  // A camera joined or taken away while the camera runs: "Flip camera" is shown or hidden again (WB-54).
  navigator.mediaDevices?.addEventListener?.('devicechange', () => showFlip());
  $('hear-room').addEventListener('change', () => ($('hear-room').checked ? startHearing() : stopHearing()));
  $('play-room').addEventListener('change', () => ($('play-room').checked ? startPlaying() : stopPlaying()));
  // A change of the device's audio devices (headphones taken off, a speaker joined) stops the sounds and unticks the box.
  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    if (!$('play-room').checked) return;
    $('play-room').checked = false;
    stopPlaying();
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
      remember();
      return;
    }
    await loadProfile(async () => {
      const response = await fetch(`profiles/${encodeURIComponent(name)}.json`);
      if (!response.ok) throw new Error(`the page has no profile named ${name}`);
      return response.text();
    }, name, name, name);
    remember();
  });
  $('effect-list').addEventListener('change', (event) => {
    forgetSave();
    state.single = event.target.value;
    state.overrides = {};
    $('flash-ok').checked = false;
    resetGuard();
    buildControls();
    scheduleDraw();
  });
  $('intensity').addEventListener('input', (event) => setIntensity(Number(event.target.value)));
  fillOf($('intensity'));
  setCourse(DEFAULT_RISE, DEFAULT_FALL); // a browser may give a list back its choice on a reload; what was remembered is put back later
  for (const id of ['rise', 'fall']) {
    $(id).addEventListener('change', () => {
      stalePicture();
      setCourse($('rise').value, $('fall').value);
      plainCourse(); // the visitor asked for this one (PF-05)
      scheduleDraw();
      updateSound();
      remember();
    });
  }
  $('flash-ok').addEventListener('change', () => { stalePicture(); scheduleDraw(); });
  $('sound-on').checked = true;
  $('sound-on').addEventListener('change', () => { updateSound(); remember(); showSoundToggle(); });
  $('sound-level').checked = true; // the page's memory (WB-31) puts back a visitor's choice once the page is built
  $('sound-level').addEventListener('change', () => {
    updateSound();
    remember();
  });
  sound.onChange = () => {
    showSoundGate();
    // The features of the sound came (FX-35): a picture that hears them is drawn again, so that a paused frame shows them too.
    if (sound.features !== state.features) {
      state.features = sound.features;
      const hearing = (use) => Object.keys(use.hears ?? {}).length;
      if (state.clip && (current()?.effects.some(hearing) || current()?.closed?.effects.some(hearing))) draw();
    }
  };
  // The control that changes the answer to the flash notice (FL-07).
  $('flash-mode').addEventListener('change', (event) => setFlashMode(event.target.value));
  $('guard-retry').addEventListener('click', () => {
    state.guard.retry(); // `d` climbs from the next new frame of the video
    showGuard();
    scheduleDraw();
  });
  $('play').addEventListener('click', () => togglePlay());
  const position = $('position');
  position.addEventListener('pointerdown', () => { state.scrubbing = true; });
  position.addEventListener('keydown', () => { state.scrubbing = true; });
  for (const end of ['pointerup', 'pointercancel', 'keyup', 'blur']) position.addEventListener(end, () => { state.scrubbing = false; });
  position.addEventListener('input', () => {
    if (!state.clip) return;
    $('time').textContent = `${clock(Number(position.value))} / ${clock(state.clip.duration)}`;
    startJump(Number(position.value)); // at once: a draw that was already asked for must not take the frame from before the jump in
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
  $('closed-eyes').addEventListener('click', () => setEyes(!eyes.held));
  $('another').addEventListener('click', anotherVersion);
  $('version-back').addEventListener('click', versionBefore);
  document.addEventListener('pointerdown', (event) => { if (event.button === 0 && event.target instanceof HTMLElement && event.target.matches('input[type="range"]')) sliding.add(event.pointerId); }, true);
  const letGo = (event) => { if (sliding.delete(event.pointerId) && !sliding.size) sharpenSoon(); };
  for (const end of ['pointerup', 'pointercancel']) document.addEventListener(end, letGo, true);
  window.addEventListener('blur', () => { if (sliding.size) { sliding.clear(); sharpenSoon(); } }); // a release outside the page may never be told
  const hold = $('compare');
  hold.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try { hold.setPointerCapture(event.pointerId); } catch { /* a pointer that cannot be captured still ends by pointerup or leaving the page */ }
    startCompare();
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) hold.addEventListener(end, endCompare);
  hold.addEventListener('contextmenu', (event) => event.preventDefault());
  hold.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) startCompare();
  });
  hold.addEventListener('keyup', (event) => { if (event.key === ' ' || event.key === 'Enter') endCompare(); });
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', (event) => { if (event.key === 'c' || event.key === 'C') endCompare(); });
  window.addEventListener('blur', endCompare);
  document.addEventListener('visibilitychange', () => { if (document.hidden) endCompare(); });
  // On the page the bar on the picture comes back on a touch, and fades again after a moment (WB-33).
  let fade = null;
  const wake = () => {
    $('stage').dataset.active = 'true';
    clearTimeout(fade);
    fade = setTimeout(() => { $('stage').dataset.active = 'false'; }, 2500);
  };
  $('stage').addEventListener('pointermove', wake);
  $('stage').addEventListener('pointerdown', wake);
  setUpFull();
  document.addEventListener('visibilitychange', keepLit); // the browser lets the lock go with the tab: it is asked for again when the tab is back
  $('save-video').addEventListener('click', () => startSave());
  $('save-video-share').addEventListener('click', () => {
    const { saved } = state;
    $('save-video-share-status').textContent = ''; // the refusal of a press before this one
    shareFile(saved?.file, (words) => { if (state.saved === saved) shareRefused('save-video-share-status', words); });
  });
  $('save-share').addEventListener('click', () => {
    const { savedPicture } = state;
    $('save-share-status').textContent = '';
    shareFile(savedPicture, (words) => { if (state.savedPicture === savedPicture) shareRefused('save-share-status', words); }, 'It was saved, and is with your downloads.');
  });
  $('save-video-stop').addEventListener('click', () => state.saving?.abort());
  $('reset').addEventListener('click', () => {
    state.overrides = {};
    state.soundOverrides = {};
    stalePicture();
    updateSliders();
    updateSound();
    scheduleDraw();
  });
  $('copy-settings').addEventListener('click', async () => {
    const made = settingsText();
    if (made) await toClipboard(made.text, `Copied the settings as the profile ${made.name}. Send them to whoever tunes the profiles.`);
  });
  $('save-settings').addEventListener('click', () => {
    const made = settingsText();
    if (!made) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([made.text], { type: 'application/json' }));
    link.download = `${made.name}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    keepNote(`Saved the settings as ${made.name}.json. Send the file to whoever tunes the profiles.`);
  });
  $('copy-link').addEventListener('click', async () => {
    const hash = linkText();
    if (hash) await toClipboard(`${location.origin}${location.pathname}${location.search}#${hash}`, 'Copied a link to these settings.');
  });
  // A link pasted into the address of a page already open changes only the part after `#`, and is applied too.
  window.addEventListener('hashchange', () => { applyLink(location.hash); });
  // The size a chosen video is drawn at while it plays (WB-29): a cap on its longer side. A new size starts a new session.
  // Auto (WB-51) picked again starts at its first rung.
  $('draw-size').addEventListener('change', () => {
    stalePicture();
    if ($('draw-size').value === 'auto') state.autoCap = RUNGS[0];
    applyDrawSize();
    scheduleDraw();
    remember();
  });
  $('save-size').addEventListener('change', () => { state.saveSize = Number($('save-size').value); stalePicture(); showSaveSizes(saveHeight()); });
  $('save-file').addEventListener('change', stalePicture);
  $('save-beside').addEventListener('change', () => { stalePicture(); showSaveSizes(saveHeight()); });
  $('save').addEventListener('click', savePicture);

  try {
    const names = await (await asked['profiles/index.json']).json();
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
  for (const part of [$('about-open'), $('stage-tools'), document.querySelector('.substance'), $('controls'), $('tune')]) part.inert = false;
  buildControls();
  startSoundOnPress();
  // A link's settings are applied before the test video or the sample picture is loaded, so that its first draw is drawn with
  // them. Where there is none, what the page remembered is put back (WB-31); a link wins where the two disagree.
  // A press on the notice before now was kept by first.js (PF-05): the visit is a first one all the same.
  const answer = readFlashMode();
  const { answer: early } = $('flash-notice').dataset;
  firstVisit = !answer;
  $('flash-notice').dataset.live = 'true'; // from here on the presses are answered here
  $('flash-made').addEventListener('click', () => setFlashMode('made'));
  $('flash-reduce').addEventListener('click', () => setFlashMode('reduce'));
  if (answer ?? early) setFlashMode(answer ?? early); else openNotice();
  const memory = readMemory();
  applyRememberedBoxes(memory);
  // Every visit is a version of its own (WB-65, the owner's word of 2026-12-23), drawn before anything is. A link that is
  // used puts its own in its place.
  state.version = chance() % 2147483648;
  showVersion();
  const linked = await applyLink(location.hash);
  $('app').dataset.memory = linked !== 'applied' && memory ? await applyRemembered(memory) : 'none';
  // A visit with nothing remembered starts with the first profile, where it opens, the first (WB-36, step 4) and any later one
  // (WB-71). A link or what was remembered wins over it: a visitor who chose "None" has a memory, whose profile is empty.
  // One that holds the levelling box alone was made by the page, from the key AU-16 kept (`applyRememberedBoxes`).
  const nothing = !memory || Object.keys(memory).every((key) => key === 'level');
  if (linked !== 'applied' && (nothing || (firstVisit && !memory.profile))) await chooseFirstProfile();
  starting = false;
  delete $('app').dataset.starting;
  for (const look of document.querySelectorAll('#substances [data-src]')) look.src = look.dataset.src; // after the modules, which they would hold up (PF-05)
  if (!state.profile) buildControls(); // "None", which the markup does not show
  // Every visit opens on the test video (WB-39), of the hillside (`OPENING`), which plays once the flash notice is answered (`onAnswered`).
  await loadOpening();
  if (startsStill()) return;
  if (state.flashMode) await prepareAhead(PREPARE_AT_MOST);
  onAnswered(); // the answer was kept, or given while the test video was made
  if (!state.flashMode) await prepareAhead();
}

/**
 * Chooses the first profile of the list that the page can draw, as a press of its button does: at its `opens`, or at the
 * intensity a returning visitor had set by hand (WB-69). Nothing chosen for a visitor is written to memory.
 */
async function chooseFirstProfile() {
  const option = [...$('profile-list').options].find((o) => o.value && o.value !== '#file' && !o.disabled);
  if (!option) return;
  const name = option.value;
  await loadProfile(async () => {
    const response = await fetch(`profiles/${encodeURIComponent(name)}.json`);
    if (!response.ok) throw new Error(`the page has no profile named ${name}`);
    return response.text();
  }, name, name, name, false);
}

start().catch((error) => stop('failed', `This page stopped: ${error.message}`));
