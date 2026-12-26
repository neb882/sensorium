// Ordinary people (FX-93): pictures made from three-dimensional figures, set in a scene in the light of the place they stand in.
// `apparitions` draws them with the eyes open and `internal-hallucination` behind closed eyes. What they are drawn from is in
// web/scenes/people/ (web/scenes/SOURCES.md), made by tools/people_sheets.mjs, whose first lines say how a sheet is laid out.
//
// - A sheet is one person walking, standing or seated. It is fetched when a profile that draws people is drawn for the visitor, one
//   sheet after another, the soonest needed first (`want`). `ready()` fetches them all side by side, for a render that is not live. A sheet
//   gives up once no byte of any has come for WAIT, so that a slow connection gets them all and one that hangs is waited for WAIT. One that has failed is asked for once more, a minute later. One that nobody has asked for in a minute is let go of (`KEPT_FOR`), by a timer,
//   so also where nothing draws people any more, and sooner where more than MANY are kept, but not while the frame on show was drawn with it (`onShow`), however long that stays, nor while a render that is not live
//   holds them (`ready` until `letGo`), and comes from the browser's own store the next time. Nothing is fetched while the page only makes its shaders ready (`info.preparing`, lib/prepare.js).
// - Between two frames of a sheet every point is moved along its own way (`uReach` and the sheet's last part), so that a slow
//   walk does not go by jerks. Where the two frames do not agree on where a point goes, as at a fast hand or a thin edge, only the
//   nearer of them is drawn, so that no hand is seen twice. A walk has 24 frames a stride since FX-105 (12 until then): the two are half as far apart,
//   and where an arm or a leg passes the body far less tears. A stride takes 1.07 to 1.7 seconds on the page, so the nearest frame alone would be held
//   for up to 0.07 seconds while the body moves on, and the planted leg would slide forward and jump back.
// - The light (`lightOf`) is the picture itself, 64 by 36 texels of it in linear light, spread over about a third of the frame's height and more
//   to each side, so that a dark thing right behind somebody does not darken them and the light changes slowly along a walk. What is
//   bright counts for more in it than what is dark: it is things that are dark and not the light. A person's colour is multiplied by
//   EXPOSURE times the sum of 0.6 of the light there, 0.8 of the light to the left on what faces left, the same on the right, and
//   0.5 of the light above on what faces up, each taken 45 percent in its own colour and 55 percent grey, and all of it no more
//   than MOST times the light there. So a person is dim in a dim room and lit from the brighter side.
// - `shade` draws the same person in deep shade: one near black for all of them, a little lighter on the lit side, and no face.
// - A person is as sharp as the picture is: how much its neighbouring pixels differ, beside pixels two apart, says how fine the
//   picture's detail is, and the person is read over an area as wide. The picture's own finest grain, a few levels at the most, is laid over them.
// - Where the effects before have greyed the picture, a person is greyed as much.
//
// Every figure here is guessed; the light's were read by eye in a trial (docs/work-orders/FX-93-ordinary-people.md). Nobody has rated it.
import { COLOUR_GLSL } from './colour-glsl.js';
import { HASH_GLSL } from './hash-glsl.js';
import { THINGS, isThing, thingAddress } from './things.js';

/** The six, in the order their number (`who`) is drawn in, and those who also sit. */
export const WHO = ['man-jumper', 'man-shirt', 'man-denim', 'woman-shirt', 'woman-cardigan', 'woman-tee'];
export const SEATED = [0, 4];
/** Their heights beside one another, 1 for a man. */
export const TALL = [1, 1, 1, 0.95, 0.95, 0.95];
/** How far up a person their eyes are, and a camera held at the eyes of one of middling height, in parts of a man's height. */
export const EYES = 0.932;
const CAMERA = 0.975 * EYES;
/** How far under the picture's eye line the eyes of somebody `size` tall are, in the units of `size`: a man's a little over it, a woman's a little under, the more the nearer. */
export const underLine = (who, size) => -size * EYES + (size / (TALL[who] ?? 1)) * CAMERA;

/** How much of the light their hair gives back, read off the sheets, and how much a head in deep shade does. */
const HAIR = [0.04, 0.05, 0.035, 0.22, 0.11, 0.21];
const SHADED = 0.018;
/**
 * How well a head is told from what is behind it: how many times lighter it is, in powers of two, below 0 where it is darker. `there` is the light of the
 * place and `behind` the light behind the head, both linear. Nearer 0 than TOLD it is lost: dark hair before dark trees has no outline.
 */
export function told(who, ordinary, there, behind) {
  const head = (ordinary ? 1.1 * EXPOSURE * HAIR[who] : SHADED) * there;
  return Math.log2((head + 0.004) / (behind + 0.004));
}
export const TOLD = 0.8;
/** The light a head is in, as the shader spreads it (ACROSS, DOWN, the mean of squares): `at(x, y)` is the linear light x and y frame heights from the head. */
export function lightRound(at) {
  let [sum, all] = [0, 0];
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    const w = Math.exp(-0.125 * (i * i + j * j)); // steps of half a bell curve's width
    sum += w * at(0.5 * i * ACROSS, 0.5 * j * DOWN) ** 2;
    all += w;
  }
  return Math.sqrt(sum / all);
}

/**
 * Where each frame lies in a sheet, written by tools/people_sheets.mjs: a cell's size in pixels, the columns, the frames, the seconds of
 * the whole loop; the crown and the feet from the cell's top, the hips across it, how far a point moves at the most from one frame to the next and the
 * length of a stride, in parts of the cell; how much their dark parts are lifted; and the frame of a walk in which the legs pass.
 */
export const SHEETS = {
  'man-jumper-walk': {"cell":[306,512],"columns":8,"frames":24,"seconds":1.0667,"feet":0.9686,"head":0.0131,"middle":0.4681,"reach":0.0835,"tone":3.5,"stride":0.7872,"still":12},
  'man-jumper-stand': {"cell":[250,704],"columns":4,"frames":8,"seconds":5,"feet":0.974,"head":0.0133,"middle":0.495,"reach":0.0191,"tone":3.5},
  'man-jumper-sit': {"cell":[310,512],"columns":4,"frames":8,"seconds":5,"feet":0.9866,"head":0.0162,"middle":0.292,"reach":0.0877,"tone":3.5},
  'man-shirt-walk': {"cell":[318,512],"columns":8,"frames":24,"seconds":1.0667,"feet":0.966,"head":0.0138,"middle":0.4483,"reach":0.0943,"tone":3.5,"stride":0.7698,"still":13},
  'man-shirt-stand': {"cell":[210,704],"columns":4,"frames":8,"seconds":5,"feet":0.962,"head":0.0123,"middle":0.5202,"reach":0.01,"tone":3.3},
  'man-denim-walk': {"cell":[290,512],"columns":8,"frames":24,"seconds":1.2,"feet":0.9614,"head":0.0125,"middle":0.4425,"reach":0.0885,"tone":1.75,"stride":0.6386,"still":0},
  'man-denim-stand': {"cell":[244,704],"columns":4,"frames":8,"seconds":5,"feet":0.9711,"head":0.0137,"middle":0.4608,"reach":0.0123,"tone":1.8},
  'woman-shirt-walk': {"cell":[320,512],"columns":8,"frames":24,"seconds":1.2,"feet":0.9699,"head":0.0142,"middle":0.4639,"reach":0.1088,"tone":2.7,"stride":0.7976,"still":0},
  'woman-shirt-stand': {"cell":[208,704],"columns":4,"frames":8,"seconds":5,"feet":0.9712,"head":0.0147,"middle":0.4566,"reach":0.0373,"tone":2.4},
  'woman-cardigan-walk': {"cell":[322,512],"columns":8,"frames":24,"seconds":1.2333,"feet":0.971,"head":0.0136,"middle":0.4869,"reach":0.105,"tone":2.95,"stride":0.8745,"still":0},
  'woman-cardigan-stand': {"cell":[210,704],"columns":4,"frames":8,"seconds":5,"feet":0.9722,"head":0.0148,"middle":0.48,"reach":0.016,"tone":2.85},
  'woman-cardigan-sit': {"cell":[260,512],"columns":4,"frames":8,"seconds":5,"feet":1.0239,"head":0.0174,"middle":0.3981,"reach":0.0205,"tone":2.9},
  'woman-tee-walk': {"cell":[318,512],"columns":8,"frames":24,"seconds":1.2333,"feet":0.9769,"head":0.0131,"middle":0.4921,"reach":0.0982,"tone":0,"stride":0.8925,"still":12},
  'woman-tee-stand': {"cell":[220,704],"columns":4,"frames":8,"seconds":5,"feet":0.9598,"head":0.0195,"middle":0.5528,"reach":0.0545,"tone":0},
};

/** How much of the light the shadow of one who sits takes (guessed). */
const SEAT = 0.7;

/** The light's figures (guessed). */
export const EXPOSURE = 1.8;
const MOST = 1.3;
/** How far the light is spread, to each side and up and down: the width of a bell curve, in frame heights. */
const ACROSS = 0.2;
const DOWN = 0.13;
const LIGHT_W = 64;
const LIGHT_H = 36;

// ---- the sheets ----

/** Where the frames of a sheet lie: a person's, or a thing's (lib/things.js, FX-99), which this store keeps as well. */
const layOf = (name) => (isThing(name) ? THINGS[name] : SHEETS[name]);

const kept = new Map(); // a sheet's name -> { colour, ways, done, coming, asked, failed }, the bytes null until it has come, `failed` when, `tries` how often a frame on the page has asked for it and `alone` how often the timer has
const queue = [];
const shown = new Map(); // a gpu -> the names asked for by the frame on show and by the one being drawn: [{ frame, names, lacks }], by the card's own numbers, `lacks` those not wholly there for want of their sheet
let running = null;
let holds = 0; // the renders that are not live and wait for no sheet
const relied = new Set(); // the sheets those have waited for, there or failed

/** The milliseconds a sheet is kept after it was last asked for, and those it has to come in. */
export const KEPT_FOR = 60000;
/** How many sheets are kept beside those asked for now: one is about 10 MB unpacked, a walk's 20. */
export const MANY = 5;
const WAIT = 20000;
/** How often a picture that stands still asks again by itself for a sheet that failed. */
const ALONE = 5;
const LOOK = 1000;

/** For the tests and the report: the bytes of the sheets kept unpacked now. */
export const bytesKept = () => [...kept.values()].reduce((sum, s) => sum + (s.colour ? s.colour.length + s.ways.length : 0), 0);

/** For the tests: how many renders hold the sheets now. */
export const heldBy = () => holds;

/** For the tests: the sheets asked for, in order. */
export const asked = [];

/** A sheet's bytes made of its picture: colour with the cover as its fourth number, and facing and moving in one of half the size. */
async function unpack(name, blob) {
  const { cell: [w, h], columns, frames } = layOf(name);
  const rows = Math.ceil(frames / columns);
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
  const read = (x, y, wide, high) => {
    context.drawImage(bitmap, x, y, wide, high, 0, 0, wide, high);
    return context.getImageData(0, 0, wide, high).data;
  };
  const [W, H] = [w * columns, h * rows];
  const colour = new Uint8Array(4 * W * H);
  const ways = new Uint8Array(W * H);
  let [began, away] = [performance.now(), 0]; // when this turn began, and how long the page was away before it
  for (let k = 0; k < frames; k++) {
    const [x0, y0] = [(k % columns) * w, Math.floor(k / columns) * h];
    const own = read(x0, y0, w, h);
    const cover = read(x0, H + y0, w, h);
    for (let y = 0; y < h; y++) {
      const to = 4 * ((y0 + y) * W + x0);
      colour.set(own.subarray(4 * y * w, 4 * (y + 1) * w), to);
      for (let x = 0; x < w; x++) colour[to + 4 * x + 3] = cover[4 * (y * w + x)];
    }
    const [x1, y1, w1, h1] = [x0 / 2, y0 / 2, w / 2, h / 2];
    const faces = read(x1, 2 * H + y1, w1, h1);
    const moves = read(W / 2 + x1, 2 * H + y1, w1, h1);
    for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) {
      const [to, i] = [4 * ((y1 + y) * (W / 2) + x1 + x), 4 * (y * w1 + x)];
      ways[to] = faces[i];
      ways[to + 1] = faces[i + 1];
      ways[to + 2] = moves[i];
      ways[to + 3] = moves[i + 1];
    }
    // A frame of the page may be drawn between two cells. Where its frames take long, more cells are done in a turn, for up to half as long as the page was away: one frame a cell
    // took a slow device ten seconds a sheet, and whoever it was for had gone.
    const now = performance.now();
    if (now - began < Math.min(away / 2, 200)) continue;
    await new Promise((next) => { setTimeout(next, 0); });
    began = performance.now();
    away = began - now;
  }
  bitmap.close();
  return { colour, ways };
}

const listeners = new Set();
/** Calls `listener` with a sheet's name each time one has come. */
export const onCome = (listener) => { listeners.add(listener); };

let heard = 0; // how often bytes of any sheet have come

/** Fetches a sheet, once however many ask. It gives up once nothing has come for WAIT, of it or of any other: some browsers make one wait for another.
 *  Only time in which the page could have heard of bytes counts: a look each second adds a second at the most, however long the page was held by its drawing or asleep. */
function load(name) {
  const sheet = kept.get(name);
  sheet.coming ??= (async () => {
    // Not `fetch`: read part by part to its end, which is what counts the bytes, a request was at times reported as aborted all the same.
    const request = new XMLHttpRequest();
    let [timer, last, known, waited] = [null, performance.now(), heard, 0];
    const watch = () => {
      const now = performance.now();
      waited = heard === known ? waited + Math.min(now - last, LOOK) : 0;
      [last, known] = [now, heard];
      if (waited < WAIT) timer = setTimeout(watch, LOOK); else request.abort();
    };
    watch();
    try {
      const blob = await new Promise((resolve) => {
        request.open('GET', isThing(name) ? thingAddress(name) : new URL(`../scenes/people/${name}.webp`, import.meta.url));
        request.responseType = 'blob';
        request.onprogress = () => { heard += 1; };
        request.onload = () => resolve(request.status === 200 ? request.response : null);
        request.onerror = request.onabort = () => resolve(null);
        request.send();
      });
      clearTimeout(timer);
      if (blob) Object.assign(sheet, await unpack(name, blob));
    } catch { /* the dark kind goes on in their place */ } finally {
      clearTimeout(timer);
      sheet.done = true;
      if (!sheet.colour) sheet.failed = performance.now();
      else for (const listener of listeners) listener(name);
    }
  })();
  return sheet.coming;
}

const cards = new Set(); // what each card in use holds of the sheets, for the timer to clear
let timer = null;

/** Whether the frame on a canvas was drawn with this sheet: a paused picture is not drawn again until something changes, and must not lose anybody meanwhile. */
const onShow = (name) => [...shown].some(([gpu, frames]) => frames.some(({ frame, names }) => frame === gpu.shown && names.has(name)));

/** Whether the frame on a canvas was drawn without somebody for want of this sheet. */
const lacking = (name) => [...shown].some(([gpu, frames]) => frames.some(({ frame, lacks }) => frame === gpu.shown && lacks.has(name)));

/** Lets go of what nobody has asked for in KEPT_FOR, and looks again for as long as anything is kept. */
function tidyLater() {
  if (timer !== null) return;
  timer = setTimeout(() => {
    timer = null;
    const now = performance.now();
    for (const [name, sheet] of kept) {
      if (onShow(name)) sheet.asked = now; // the minute begins once that frame has gone
      else if (holds === 0 && sheet.colour && now - sheet.asked >= KEPT_FOR) kept.delete(name);
    }
    for (const tidy of cards) tidy();
    // A picture that stands still asks for nothing: whoever it lacks for a sheet that has failed is asked for here, a minute later as well and ALONE times at the most.
    const missed = [...kept].filter(([name, sheet]) => sheet.failed && sheet.tries < 2 && sheet.alone < ALONE && lacking(name)).map(([name]) => name);
    if (missed.length) want(missed, now, null, 'timer');
    if (missed.length || [...kept.values()].some((sheet) => sheet.colour || !sheet.done)) tidyLater();
  }, KEPT_FOR / 4);
}

/** A sheet put on the list, or null where it is there, on its way, or has failed twice or less than KEPT_FOR ago; `by` a 'render' however often and whenever it failed.
 *  Only what a 'frame' of the page asks for counts toward the two: the line may be down for no longer than a save or a paused picture takes to ask (FX-93). */
function listed(name, now, by) {
  const sheet = kept.get(name);
  if (sheet) {
    sheet.asked = now;
    if (!sheet.failed || (by !== 'render' && (sheet.tries > 1 || now - sheet.failed < KEPT_FOR))) return null;
  }
  const made = { colour: null, ways: null, done: false, coming: null, asked: now, failed: null, tries: (sheet?.tries ?? 0) + (by === 'frame' ? 1 : 0), alone: (sheet?.alone ?? 0) + (by === 'timer' ? 1 : 0) };
  kept.set(name, made);
  asked.push(name);
  return made;
}

/** Asks for sheets by name, one after another, but for those of things, which come at once. Those that are there are passed over. Lets go of what nobody has asked for in KEPT_FOR. `gpu` is
 *  the card that draws a frame with them, where one does, and `by` says who asks (`listed`). */
export function want(names, now = performance.now(), gpu = null, by = 'frame') {
  if (gpu) {
    const frames = (shown.get(gpu) ?? []).filter(({ frame }) => frame === gpu.shown || frame === gpu.frame);
    if (frames.at(-1)?.frame !== gpu.frame) frames.push({ frame: gpu.frame, names: new Set(), lacks: new Set() });
    for (const name of names) frames.at(-1).names.add(name);
    shown.set(gpu, frames);
  }
  if (holds === 0) {
    // A thing's picture is small and does not count.
    const idle = [...kept].filter(([name, sheet]) => sheet.colour && !names.includes(name) && now - sheet.asked > 0 && !onShow(name)).sort(([, p], [, q]) => p.asked - q.asked);
    let count = [...kept].filter(([name, sheet]) => sheet.colour && !isThing(name)).length;
    // The longest unasked first: past KEPT_FOR, and sooner where more than MANY are kept and it was not asked for in the last 2 seconds,
    // since two lists take turns to ask, the open eyes' and the closed eyes'.
    for (const [name, sheet] of idle) if (now - sheet.asked > KEPT_FOR || (count > MANY && !isThing(name) && now - sheet.asked > 2000)) { kept.delete(name); if (!isThing(name)) count -= 1; }
  }
  // A render that has waited does not ask again for one that failed: who is drawn would change in the middle of it.
  // Nobody waits behind a thing: its picture is small and is fetched beside the queue.
  const beside = [];
  for (const name of names) if (!(holds > 0 && kept.get(name)?.failed) && listed(name, now, by)) { if (isThing(name)) beside.push(load(name)); else queue.push(name); }
  if (names.length) tidyLater();
  if (!running && queue.length) {
    running = (async () => { while (queue.length) { const name = queue.shift(); if (kept.has(name)) await load(name); } })().then(() => { running = null; });
  }
  return beside.length ? Promise.all([running, ...beside]).then(() => undefined) : running ?? Promise.resolve();
}

/** The sheet of person `who` in `kind`. */
export const sheetName = (who, kind) => `${WHO[who]}-${kind}`;

/** For the tests: the textures a card holds of the sheets, as WebGL has them. */
export const texturesOn = (gpu) => [...(CARDS.get(gpu)?.textures.values() ?? [])].flatMap(({ colour, ways }) => [colour.handle, ways.handle]);

/** How far a walker reaches to either side of the hips over a stride, in parts of their height. */
export function reachOf(name) {
  const { cell: [w, h], feet, head, middle } = SHEETS[name];
  return (Math.max(middle, 1 - middle) * w) / ((feet - head) * h);
}

/** Whether a sheet can be drawn. */
export const has = (name) => Boolean(kept.get(name)?.colour);

/** Whether a sheet will not come: it has failed twice for the frames of the page, or once for a render, which has waited for it and does not wait again. Only then is the drawn kind on in its place. */
export const gone = (name) => { const sheet = kept.get(name); return Boolean(sheet?.failed) && (sheet.tries > 1 || holds > 0); };

/** The seconds in which somebody fades in whose sheet came while they were on (guessed). */
export const COMES = 1;

/** How much of somebody is there, 0 to 1, by the sheet `name` and by `late`, what is kept of them for as long as they are on: nobody while the sheet is on its
 *  way, and once it has come they fade in over COMES seconds of `at`, or are there at once on a picture that stands `still`. `gpu`'s frame is
 *  noted as one that lacks them until they are wholly there (`owed`). One who comes on with their sheet there is there as they come. */
export function lateShare(gpu, name, late, at, still) {
  let share = 1;
  if (has(name)) {
    if (late.missed && (still || at < late.came)) late.missed = false;
    if (late.missed) share = Math.min((at - (late.came ??= at)) / COMES, 1);
  } else if (late.missed || !gone(name)) {
    Object.assign(late, { missed: true, came: undefined });
    share = 0;
  }
  if (share < 1) shown.get(gpu)?.find(({ frame }) => frame === gpu.frame)?.lacks.add(name);
  return share;
}

/** Whether the frame on show lacks somebody whose sheet is there now, so that a picture that stands still is to be drawn once more. */
export const owed = (gpu) => (shown.get(gpu) ?? []).some(({ frame, lacks }) => frame === gpu.shown && [...lacks].some(has));

/** Every sheet of the kinds, and of `things` (lib/things.js) by name, fetched and made ready; resolves when each has come or failed. They are held until `letGo`. */
export function ready(kinds = ['walk', 'stand', 'sit'], things = []) {
  holds += 1;
  const names = Object.keys(SHEETS).filter((name) => kinds.includes(name.split('-').at(-1))).concat(things);
  // One that has failed is asked for once more, unless a render that is running has gone on without it: who is drawn there would change in the middle.
  for (const name of names) {
    if (!relied.has(name)) listed(name, performance.now(), 'render');
    relied.add(name);
  }
  tidyLater();
  return Promise.all(names.map((name) => load(name))).then(() => undefined);
}

/** The sheets a render that holds them has waited for and that did not come: asked before it lets go (the rating page shows no clip that lacks one, WB-74). */
export const lacked = () => [...relied].filter((name) => !has(name));

/** The end of a render that asked for `ready`: the sheets are kept as those of a live one are. */
export function letGo() {
  holds = Math.max(holds - 1, 0); // the timer runs for as long as anything is kept
  if (holds === 0) relied.clear();
}

// ---- the shaders ----

const SMALL = `
uniform sampler2D uImage;
out vec4 outColour;
${COLOUR_GLSL}
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 6; j++) for (int i = 0; i < 6; i++) {
    vec2 at = (floor(gl_FragCoord.xy) + (vec2(i, j) + 0.5) / 6.0) / vec2(${LIGHT_W}.0, ${LIGHT_H}.0);
    sum += srgbToLinear(clamp(texelFetch(uImage, ivec2(at * size), 0).rgb, 0.0, 1.0));
  }
  outColour = vec4(sum / 36.0, 1.0);
  outColour.rgb *= outColour.rgb; // the mean of squares, so that what is dark takes little from it
}`;

const SPREAD = `
uniform sampler2D uImage;
uniform vec2 uStep;
uniform float uWide;          // how wide, texels
uniform bool uLast;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = ivec2(${LIGHT_W - 1}, ${LIGHT_H - 1});
  vec4 sum = vec4(0.0);
  for (int k = -28; k <= 28; k++) sum += exp(-0.5 * float(k * k) / (uWide * uWide)) * vec4(texelFetch(uImage, clamp(here + ivec2(uStep) * k, ivec2(0), last), 0).rgb, 1.0);
  outColour = vec4(sum.rgb / sum.a, 1.0);
  if (uLast) outColour.rgb = sqrt(outColour.rgb);
}`;

// How far across, in pixels, the picture's finest detail is: about 1 for a sharp one, 3 for a soft one. And the share of its colour that the
// effects before have left it.
const FINE = `
uniform sampler2D uImage;
uniform sampler2D uSource;    // the frame as it came in
float hue(vec3 c) { return max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b); }
out vec4 outColour;
void main() {
  ivec2 size = textureSize(uImage, 0) - 3;
  float one = 1e-7, two = 1e-7, now = 0.02, came = 0.02;
  for (int j = 0; j < 27; j++) for (int i = 0; i < 48; i++) {
    ivec2 at = ivec2((vec2(i, j) + 0.5) / vec2(48.0, 27.0) * vec2(size));
    vec3 a = texelFetch(uImage, at, 0).rgb;
    vec3 b = a - texelFetch(uImage, at + ivec2(1, 0), 0).rgb, c = a - texelFetch(uImage, at + ivec2(2, 0), 0).rgb;
    one += min(dot(b, b), 0.05);
    two += min(dot(c, c), 0.05);
    now += hue(clamp(a, 0.0, 1.0));
    came += hue(texelFetch(uSource, at, 0).rgb);
  }
  outColour = vec4(mix(3.0, 1.0, smoothstep(0.28, 0.6, one / two)), min(now / came, 1.0), 0.0, 1.0);
}`;

const ORDINARY = `
uniform sampler2D uImage;
uniform sampler2D uGround;    // the picture with nobody in it, for its grain
uniform sampler2D uColour;    // the sheet: colour, and cover as its fourth number
uniform sampler2D uWays;      // the sheet: facing, and moving to the next frame
uniform sampler2D uLight;     // the coarse light
uniform sampler2D uFine;      // how fine the picture is
uniform vec3 uAnchor;         // the middle of the shoulders (pixels, rows from the top) and the height (pixels)
uniform float uTurn;
uniform float uFacing;        // 1, or -1 for the mirror image
uniform float uSlim;
uniform float uLonger;        // how much longer they are under the waist, so that they go out of the frame
uniform vec2 uMove;           // the lean at the head and the rise of the chest
uniform float uShare;         // how solid they are
uniform float uHaze;          // 1 as they begin to come, 0 once they are whole
uniform float uSoft;          // how much softer than the picture they are, pixels
uniform vec2 uCell;           // a cell, pixels
uniform vec2 uGrid;           // columns and rows
uniform vec2 uFrames;         // the frame before and the one after
uniform float uBetween;       // how far from the one to the other
uniform float uTone;          // how much dark clothes and hair are lifted
uniform float uReach;         // the most a point moves between two, in cell heights
uniform vec3 uFit;            // the crown, the feet and the hips in the cell
uniform bool uShade;          // in deep shade
uniform bool uSlow;           // the sheet's frames are far apart in time: somebody who stands or sits
uniform float uSeat;          // for one who sits: how dark their shadow is, and 0 for the others
uniform vec2 uSmoke;
uniform float uTime;
out vec4 outColour;
${COLOUR_GLSL}
${HASH_GLSL}

float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  vec4 v = vec4(grainHash(c.x, c.y, 0, 0, 5), grainHash(c.x + 1, c.y, 0, 0, 5), grainHash(c.x, c.y + 1, 0, 0, 5), grainHash(c.x + 1, c.y + 1, 0, 0, 5)) / 4294967296.0;
  return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}

// A place in cell \`k\`, p in pixels of the cell, as a place in the sheet, kept off the cells beside it.
vec2 sheetAt(vec2 p, float k, float edge) {
  vec2 cell = vec2(mod(k, uGrid.x), floor(k / uGrid.x));
  return (cell * uCell + clamp(p, vec2(edge), uCell - edge)) / (uGrid * uCell);
}
vec2 gone(vec2 p, float k) { return (texture(uWays, sheetAt(p, k, 1.5)).ba * 255.0 - 128.0) / 127.0 * uReach * uCell.y; }

// Colour times cover and cover, over an area \`wide\` pixels of the sheet across.
vec4 area(vec2 p, float k, float wide) {
  int n = int(clamp(ceil(0.6 * wide), 1.0, 6.0));
  vec4 sum = vec4(0.0);
  for (int j = 0; j < n; j++) for (int i = 0; i < n; i++) {
    vec2 at = p + ((vec2(i, j) + 0.5) / float(n) - 0.5) * wide;
    vec4 c = texture(uColour, sheetAt(at, k, 0.5));
    float a = smoothstep(0.08, 0.86, c.a) * step(0.0, at.x) * step(0.0, at.y) * step(at.x, uCell.x) * step(at.y, uCell.y);
    sum += vec4(srgbToLinear(c.rgb) * a, a);
  }
  return sum / float(n * n);
}
vec3 light(vec2 at) {
  vec2 size = vec2(textureSize(uImage, 0));
  vec3 c = texture(uLight, clamp(at / size, vec2(0.0), vec2(1.0))).rgb;
  return mix(vec3(dot(c, LUMINANCE)), c, 0.45);
}

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 texel = texelFetch(uImage, here, 0).rgb;
  outColour = vec4(texel, 1.0);
  vec2 rel = vec2(gl_FragCoord.x - uAnchor.x, uAnchor.y - gl_FragCoord.y);
  float ct = cos(uTurn), st = sin(uTurn);
  rel = vec2(ct * rel.x - st * rel.y, st * rel.x + ct * rel.y);
  float size = uAnchor.z;
  vec2 q = rel / size + vec2(0.0, 0.8);
  q.x *= uFacing / uSlim;
  if (q.y < 0.5) q.y = 0.5 - (0.5 - q.y) / uLonger;
  q.x -= uMove.x * smoothstep(0.1, 0.95, q.y);
  q.y -= uMove.y * smoothstep(0.5, 0.75, q.y);
  float body = (uFit.y - uFit.x) * uCell.y; // their height in pixels of the sheet
  vec2 p = vec2(uFit.z * uCell.x + q.x * body, (uFit.x + (1.0 - q.y) * (uFit.y - uFit.x)) * uCell.y);
  float wide = body / size * (texelFetch(uFine, ivec2(0), 0).r + uSoft);
  float edge = wide + (uSeat > 0.0 ? 0.14 * uCell.y : 0.0);
  if (p.x < -edge || p.y < -edge || p.x > uCell.x + edge || p.y > uCell.y + edge) return;
  // Each of the two frames with its points moved on, or back, to this moment.
  vec2 a = p, b = p;
  for (int i = 0; i < 3; i++) {
    a = p - uBetween * gone(a, uFrames.x);
    b = p + (1.0 - uBetween) * gone(b, uFrames.y);
  }
  vec4 one = area(a, uFrames.x, wide), two = area(b, uFrames.y, wide);
  // A place whose own way does not lead here is what a hand has just left or will come to: it counts for nothing. Where the two do not agree,
  // the nearer frame alone; but one who stands or sits has a frame for half a second, and there the one goes over into the other, so that nothing jumps.
  vec2 onA = gone(a, uFrames.x), onB = gone(b, uFrames.y);
  float wa = (1.0 - uBetween) * (1.02 - smoothstep(0.003, 0.009, length(a + uBetween * onA - p) / uCell.y));
  float wb = uBetween * (1.02 - smoothstep(0.003, 0.009, length(b - (1.0 - uBetween) * onB - p) / uCell.y));
  float apart = length(a + onA - b) + length(b - onB - a) + 0.05 * uCell.y * abs(one.a - two.a);
  float between = wb / max(wa + wb, 1e-5);
  between = mix(between, uSlow ? smoothstep(0.1, 0.9, between) : step(0.5, between), smoothstep(0.006, 0.016, apart / uCell.y));
  vec4 cloth = mix(one, two, between);
  float cover = cloth.a;
  // Hair is cut from sheets with holes, and so hard: its edge is a pixel and a half of a frame 720 high softer than the body's.
  float hair = smoothstep(0.835, 0.87, q.y);
  if (hair > 0.0) {
    float loose = wide + 1.8 * body / size * float(textureSize(uImage, 0).y) / 720.0;
    vec4 round = uSlow ? mix(area(a, uFrames.x, loose), area(b, uFrames.y, loose), between) : between < 0.5 ? area(a, uFrames.x, loose) : area(b, uFrames.y, loose);
    float soft = mix(cover, round.a, hair);
    if (cloth.a < 0.02) cloth = round;
    cover = cloth.a > 0.0 ? soft : 0.0;
  }
  if (uSeat > 0.0) {
    // One who sits throws a soft shadow on what is behind and under them: their own shape, spread and moved back and down.
    vec4 thrown = area(p + vec2(0.05, -0.035) * uCell.y, uFrames.x, 0.16 * uCell.y);
    float dark = uSeat * smoothstep(0.0, 0.5, thrown.a) * (1.0 - smoothstep(0.62, 0.86, q.y));
    texel = linearToSrgb(srgbToLinear(texel) * (1.0 - dark));
    outColour = vec4(texel, 1.0);
  }
  // Where a limb passes the body a point can be led off it: what is body in both frames as they are is body between them. Not the hair, whose edge this would cut hard again.
  vec4 before = texture(uColour, sheetAt(p, uFrames.x, 0.5)), after = texture(uColour, sheetAt(p, uFrames.y, 0.5));
  float within = smoothstep(0.5, 0.86, min(before.a, after.a)) * (1.0 - hair);
  if (within > cover) {
    cloth += (within - cover) * vec4(srgbToLinear(mix(before.rgb, after.rgb, between)), 1.0);
    cover = within;
  }
  if (uSlow && cover < 0.996 && hair < 1.0) {
    // A slit between an arm and the body that is open in one frame and shut in the next would be half open for half a second: one too thin to
    // see through is kept shut.
    float gap = max(wide, 0.012 * body);
    vec4 near = vec4(0.0);
    // Only where there is body to both sides, which the empty places round them have not.
    if (min(texture(uColour, sheetAt(p - vec2(gap, 0.0), uFrames.x, 0.5)).a, texture(uColour, sheetAt(p + vec2(gap, 0.0), uFrames.x, 0.5)).a) > 0.0) near = mix(area(a, uFrames.x, gap), area(b, uFrames.y, gap), between);
    float shut = smoothstep(0.62, 0.8, near.a) * (1.0 - hair);
    if (shut > cover) {
      cloth += (shut - cover) * vec4(near.rgb / near.a, 1.0);
      cover = shut;
    }
  }
  if (cover <= 0.0) return;
  vec2 n = mix(texture(uWays, sheetAt(a, uFrames.x, 1.5)).rg, texture(uWays, sheetAt(b, uFrames.y, 1.5)).rg, between) * 2.0 - 1.004;
  n.x *= uFacing;
  float off = 0.35 * float(textureSize(uImage, 0).y);
  vec2 at = gl_FragCoord.xy;
  vec3 there = light(at);
  vec3 lit = 0.6 * there + 0.8 * max(-n.x, 0.0) * light(at - vec2(off, 0.0)) + 0.8 * max(n.x, 0.0) * light(at + vec2(off, 0.0)) + 0.5 * max(n.y, 0.0) * light(at - vec2(0.0, off));
  // Never far over the light where they stand, however bright it is beside them.
  lit *= min(1.0, ${MOST.toFixed(2)} * dot(there, LUMINANCE) / max(dot(lit, LUMINANCE), 1e-5));
  vec3 seen = ${EXPOSURE.toFixed(3)} * cloth.rgb / cloth.a * (1.0 + uTone * exp(-dot(cloth.rgb / cloth.a, LUMINANCE) / 0.08)) * lit;
  if (uShade) {
    // What they wear is only just told, and the lit side of it; on the head nothing is lighter than hair, so that there is no face.
    float left = max(-n.x, 0.0) * dot(light(at - vec2(off, 0.0)), LUMINANCE), right = max(n.x, 0.0) * dot(light(at + vec2(off, 0.0)), LUMINANCE);
    float side = left + right + 0.7 * max(n.y, 0.0) * dot(there, LUMINANCE);
    vec3 own = cloth.rgb / cloth.a;
    float bright = max(dot(own, LUMINANCE), 1e-4), head = smoothstep(0.83, 0.87, q.y);
    own *= min(1.0, mix(0.35, 0.035, head) / bright);
    seen = mix(vec3(dot(own, LUMINANCE)), own, 0.7) * mix(0.05 * there + 0.16 * side, 0.12 * there + 0.35 * side, head) + 0.006 * there + 0.022 * side;
  }
  seen = mix(vec3(dot(seen, LUMINANCE)), seen, texelFetch(uFine, ivec2(0), 0).g);
  // The picture's grain: what sets a pixel apart from those round it, a few levels at the most.
  ivec2 last = textureSize(uGround, 0) - 1;
  vec3 round = vec3(0.0);
  for (int k = 0; k < 4; k++) round += 0.25 * texelFetch(uGround, clamp(here + ivec2(k == 0 ? 1 : k == 1 ? -1 : 0, k == 2 ? 1 : k == 3 ? -1 : 0), ivec2(0), last), 0).rgb;
  vec3 grain = texelFetch(uGround, here, 0).rgb - round;
  grain *= 1.0 - smoothstep(0.012, 0.03, length(grain)); // an edge behind them is no grain
  // Out of a haze that is uneven and slowly moving, and gone when they are whole.
  float smoke = noise(q * vec2(7.0, 5.0) + 40.0 * uSmoke + vec2(0.0, 0.15 * uTime));
  float share = cover * uShare * (1.0 - 0.45 * smoothstep(0.0, 0.7, uHaze) * smoke);
  vec3 on = mix(srgbToLinear(texel), seen, share);
  outColour = vec4(clamp(linearToSrgb(on) + 0.7 * grain * share, 0.0, 1.0), 1.0);
}`;

/** The textures of a sheet a card holds at once: two people on, and two more through a change of place. The oldest goes first. The few small ones of the things are not counted. */
const HELD = 4;
const CARDS = new WeakMap(); // a gpu -> { generation, textures }, `textures` a Map of a sheet's name -> { colour, ways }

/** What a card holds of the sheets. What a lost context held is gone with it (WB-68): it is told by the context's number and not by
 *  `onBack`, whose listeners the page is among, and the page draws at once. */
function heldOn(gpu) {
  const card = CARDS.get(gpu);
  if (card.generation !== gpu.generation) { card.textures.clear(); card.generation = gpu.generation; }
  return card.textures;
}

// Two lights mixed, and the same of how fine the two pictures are.
const BETWEEN = `
uniform sampler2D uImage;
uniform sampler2D uNext;
uniform float uGone;          // 0 for the first, 1 for the second
out vec4 outColour;
void main() { ivec2 here = ivec2(gl_FragCoord.xy); outColour = mix(texelFetch(uImage, here, 0), texelFetch(uNext, here, 0), uGone); }`;

/** Takes off a card what it holds of sheets that have been let go of. */
function drop(gpu) {
  const held = heldOn(gpu);
  for (const [name, textures] of held) if (!has(name)) { for (const t of Object.values(textures)) gpu.gl.deleteTexture(t.handle); held.delete(name); }
}

/** What draws ordinary people with `gpu`. */
export function createPeople(gpu) {
  const small = gpu.program('people/small', SMALL);
  const spread = gpu.program('people/spread', SPREAD);
  const fine = gpu.program('people/fine', FINE);
  const lay = gpu.program('people/ordinary', ORDINARY);
  const between = gpu.program('people/between', BETWEEN);
  if (!CARDS.has(gpu)) {
    CARDS.set(gpu, { generation: gpu.generation, textures: new Map() });
    cards.add(() => { if (!gpu.lost) drop(gpu); });
  }

  /** A texture that is read between its texels, with these bytes. */
  const smooth = (width, height, bytes) => {
    const { gl } = gpu;
    const texture = gpu.create(width, height, 'rgba8');
    gpu.upload(texture, width, height, bytes);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return texture;
  };
  const texturesOf = (name) => {
    const held = heldOn(gpu);
    let found = held.get(name);
    if (found) held.delete(name);
    else {
      const { cell: [w, h], columns, frames } = layOf(name);
      const [W, H] = [w * columns, h * Math.ceil(frames / columns)];
      found = { colour: smooth(W, H, kept.get(name).colour), ways: smooth(W / 2, H / 2, kept.get(name).ways) };
      const persons = [...held].filter(([kept]) => !isThing(kept));
      if (!isThing(name) && persons.length >= HELD) {
        const [oldest, textures] = persons[0];
        for (const t of Object.values(textures)) gpu.gl.deleteTexture(t.handle);
        held.delete(oldest);
      }
    }
    held.set(name, found);
    return found;
  };

  /** What the card holds of sheets that have been let go of goes too. */
  const tidy = () => drop(gpu);

  /** The light of a picture, how fine it is and how much of the colour of `source`, the frame as it came in, it has kept, for `draw`. The caller gives them back with `release`. */
  const lightOf = (picture, source = picture) => {
    tidy();
    const [first, second, light] = [0, 1, 2].map(() => gpu.acquire(LIGHT_W, LIGHT_H, 'rgba16f'));
    gpu.pass({ program: small, inputs: { uImage: picture }, target: first });
    // A texel is the same part of the frame each way, and so not the same length: the reach is in frame heights.
    const across = (ACROSS * LIGHT_W * picture.height) / picture.width;
    gpu.pass({ program: spread, inputs: { uImage: first }, uniforms: { uStep: [1, 0], uWide: Math.min(across, 14), uLast: false }, target: second });
    gpu.pass({ program: spread, inputs: { uImage: second }, uniforms: { uStep: [0, 1], uWide: DOWN * LIGHT_H, uLast: true }, target: light });
    gpu.release(first);
    gpu.release(second);
    const detail = gpu.acquire(1, 1, 'rgba16f');
    gpu.pass({ program: fine, inputs: { uImage: picture, uSource: source }, target: detail });
    return { light, detail, release: () => { gpu.release(light); gpu.release(detail); } };
  };

  /** The light of two pictures, `was` and `now`, mixed by `gone`, how far the one has become the other: for somebody who stays while the place changes. */
  const lightBetween = (was, now, gone) => {
    const [a, b] = [lightOf(was), lightOf(now)];
    const [light, detail] = [gpu.acquire(LIGHT_W, LIGHT_H, 'rgba16f'), gpu.acquire(1, 1, 'rgba16f')];
    for (const [key, target] of [['light', light], ['detail', detail]]) gpu.pass({ program: between, inputs: { uImage: a[key], uNext: b[key] }, uniforms: { uGone: gone }, target });
    for (const lit of [a, b]) lit.release();
    return { light, detail, release: () => { gpu.release(light); gpu.release(detail); } };
  };

  return {
    lightOf,
    lightBetween,
    /** The textures of a sheet that is there, for what draws things. */
    texturesOf,
    /**
     * Lays one person on `image` into `target`. `name` is their sheet, `share` how solid they are, `at` the middle of the
     * shoulders and `size` the height in pixels, `loop` how far through the sheet's loop they are (1 a whole one), and `lit` what `lightOf` gave.
     */
    draw({ image, ground, target, lit, name, x, y, size, loop, facing = 1, shade = false, seated = false, turn = 0, slim = 1, longer = 1, move = [0, 0], share = 1, haze = 0, soft = 0, smoke = [0, 0], time = 0 }) {
      const { cell, columns, frames, seconds, head, feet, middle, reach, tone } = SHEETS[name];
      const { colour, ways } = texturesOf(name);
      const at = (((loop % 1) + 1) % 1) * frames;
      const k = Math.min(Math.floor(at), frames - 1);
      gpu.pass({
        program: lay,
        inputs: { uImage: image, uGround: ground, uColour: colour, uWays: ways, uLight: lit.light, uFine: lit.detail },
        uniforms: {
          uAnchor: [x, y, size], uTurn: turn, uFacing: facing, uSlim: slim, uLonger: longer, uMove: move, uShare: share, uHaze: haze, uSoft: soft,
          uCell: cell, uGrid: [columns, Math.ceil(frames / columns)], uFrames: [k, (k + 1) % frames], uBetween: at - k, uReach: reach, uTone: tone,
          uFit: [head, feet, middle], uShade: shade, uSlow: seconds / frames > 0.25, uSeat: seated ? SEAT : 0, uSmoke: smoke, uTime: time,
        },
        target,
      });
    },
    /** Its shaders drawn once on a few pixels nobody sees, reading and drawing into the kinds of picture they will: a browser makes a shader ready again for each. */
    warmUp(input, output) {
      const lit = lightOf(input);
      const blank = gpu.acquire(2, 2, 'rgba8');
      gpu.upload(blank, 2, 2, new Uint8Array(16));
      const middle = gpu.acquire(2, 2, 'rgba16f');
      const end = gpu.acquire(2, 2, output.format);
      const uniforms = { uAnchor: [1, 1, 2], uFacing: 1, uSlim: 1, uLonger: 1, uCell: [2, 2], uGrid: [1, 1], uFit: [0, 1, 0.5] };
      for (const [from, target] of [[input, end], [input, middle], [middle, end]]) {
        gpu.pass({ program: lay, inputs: { uImage: from, uGround: input, uColour: blank, uWays: blank, uLight: lit.light, uFine: lit.detail }, uniforms, target });
      }
      for (const t of [blank, middle, end]) gpu.release(t);
      lit.release();
    },
  };
}
