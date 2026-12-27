// The pale walls of a room carry the pattern and a sky does not (DR-26). Rooms and skies are drawn here, or are the page's own scenes:
//   1. in rooms drawn three ways, and in the page's own, the palest part of a wall takes at least half of what its darker part takes,
//      at the values the LSD and psilocybin drafts have at 0.5, and no strip of the wall takes far less than the one beside it;
//   2. a lamp takes little, and a window, be the sky in it white, blue or grey, takes at most a third of what the wall takes, but
//      daylight on the wall itself is no window;
//   3. skies drawn eight ways, and those of the page's own scenes, take nothing;
//   4. a white wall stays white, and as light as it was;
//   5. a warm wall keeps its colour: the ridges make it no more orange and no greyer;
//   6. white ridges are no stronger than those on a mid-grey wall, and the outline of a white door in a white wall is still seen;
//   7. as a drawn room slides past a wall of glass or a white wall the guess (lib/frame.js) turns over by degrees, never at once;
//   8. no texel of what is told of the frame and its walls reads for long, which a phone may stall on;
//   9. what has a grain behind blue glass, such as roofs or leaves, takes far less than the same grain on the wall, as a plain sky does;
//  10. a floor with cool daylight on it is no window: it keeps its pattern, though the same colour higher up is one;
//  11. the tiles ask the frame as it came in whether it is a room, so ridges drawn before them do not take the tiles off its walls.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './support.mjs';
import { ready, pictureArgs } from './pagetools.mjs';
import { draftValues } from './draftvalues.mjs';

const WIDTH = 480, HEIGHT = 270;
let site, browser, session;
before(async () => { site = await serve(); browser = await launch(); session = await openPage(browser, site); await ready(session.page); });
after(async () => { await browser?.close(); await site?.close(); });

function picture(colourAt) {
  const rgb = new Uint8Array(WIDTH * HEIGHT * 3);
  let h = 12345;
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
    const n = (h & 0xffff) / 32768 - 1, colour = colourAt(x, y, n);
    for (let c = 0; c < 3; c++) rgb[(y * WIDTH + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(colour[c] + 0.8 * n)));
  }
  return { width: WIDTH, height: HEIGHT, rgb };
}
const rough = (n, r, g, b, by = 0.5) => [r, g, b].map((v) => v * (1 + by * n));
const trees = (n) => rough(n, 50, 60, 35, 0.7);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));

/** A lamp at the right lights a warm wall; its light falls off to the left. */
const lamplit = picture((x, y, n) => {
  const [dx, dy] = [(x - 400) / 34, (y - 110) / 26];
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return [255, 240, 205];
  if (y > 200) return rough(n, 70, 48, 34, 0.2);
  return mix([224, 200, 168], [120, 98, 74], Math.hypot(x - 400, y - 110) / 380);
});
/** A white wall by day, a large window with `glass` in it at its right end; the light falls off from it. */
const windowed = (glass, from = 380) => picture((x, y, n) => {
  if (x > from && y > 25 && y < 170) return x % 65 < 5 ? [150, 150, 148] : glass;
  if (y > 205) return rough(n, 96, 84, 72, 0.15);
  return mix([212, 212, 212], [150, 151, 154], Math.abs(x - from) / 420);
});
const daylit = windowed([251, 253, 255]), blue = windowed([170, 195, 225]), overcast = windowed([200, 206, 214]);
const wide = windowed([170, 195, 225], 180);   // as blue, and it fills almost half of the upper wall
/** The same light on a wall all of one grey, over a dark floor, with a lamp by which it is told for a room. */
const plain = (level) => picture((x, y, n) => {
  if (Math.hypot(x - 440, y - 40) < 14) return [255, 250, 240];
  return y > 225 ? rough(n, 60, 50, 44, 0.2) : [level, level, level];
});
/** A white door in a white wall. It is told by its step from the wall and by the shadow round it. */
const DOOR = [170, 310, 40];
const whiteDoor = picture((x, y, n) => {
  if (y > 225) return rough(n, 150, 120, 96, 0.1);
  if (x < DOOR[0] - 2 || x > DOOR[1] + 2 || y < DOOR[2] - 2) return [216, 217, 219];
  return x < DOOR[0] || x > DOOR[1] || y < DOOR[2] ? [196, 196, 198] : [234, 234, 234];
});
/** A wall lit by a lamp at the right and by daylight at its left end, which is lilac beside it: the colours of web/scenes/room.jpg. */
const lilac = picture((x, y, n) => {
  if (Math.hypot(x - 420, y - 40) < 14) return [255, 244, 220];
  return y > 205 ? rough(n, 92, 30, 34, 0.2) : mix([201, 196, 224], [188, 160, 166], x / 200);
});
/** A wall in warm light and then a wall of glass with a sky and trees behind it, slid to the left by `by`: at -100 all wall, from 380 on all outdoors. */
const passing = (by) => picture((x, y, n) => {
  const at = x + by;
  if (at > 380) return y < 115 ? mix([196, 208, 224], [226, 230, 234], y / 115) : trees(n);
  if (y > 205) return rough(n, 96, 84, 72, 0.15);
  return mix([218, 204, 182], [156, 143, 124], Math.abs(at - 380) / 420);
});
/** A white wall with a lamp by it that slides past to the left, and then a wall of dark wood: at 0 all white, from 480 on all wood. */
const passingWhite = (by) => picture((x, y, n) => {
  const at = x + by;
  if (y > 215) return rough(n, 120, 104, 90, 0.12);
  if (at > 480) return rough(n, 92, 60, 40, 0.12);
  return Math.hypot(at - 330, y - 70) < 16 ? [255, 250, 240] : mix([228, 228, 229], [204, 205, 208], Math.abs(at - 330) / 420);
});
/** White doors in a wall of dark red, a lamp between them. */
const doors = picture((x, y, n) => {
  if (Math.hypot(x - 240, y - 60) < 14) return [255, 244, 220];
  if (y > 225) return rough(n, 60, 40, 34, 0.2);
  return (x > 40 && x < 170) || (x > 310 && x < 440) ? mix([214, 210, 206], [186, 182, 178], y / 225) : [128, 44, 38];
});
/** A lamplit wall with a window in it. What is seen through the glass has a grain, as roofs or leaves have, and so has a cloth hung on the wall. */
const CLOTH = [70, 230, 60, 180], GLASS = [310, 460, 30, 150];
const inside = ([x0, x1, y0, y1], x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
const grained = (glass) => picture((x, y, n) => {
  if (Math.hypot(x - 40, y - 40) < 14) return [255, 244, 220];
  if (y > 205) return rough(n, 84, 62, 48, 0.15);
  if (inside(GLASS, x, y)) return rough(n, ...glass, 0.12);
  const wall = mix([214, 196, 170], [160, 142, 118], Math.hypot(x - 40, y - 40) / 420);
  return inside(CLOTH, x, y) ? rough(n, ...wall, 0.12) : wall;
});
/** A lamplit wall over a dark floor on which daylight from a window lies, cool and light, at the right; the same colour is on the wall above it. */
const DAYLIGHT = [150, 170, 196];
const sunlit = picture((x, y, n) => {
  if (Math.hypot(x - 40, y - 40) < 14) return [255, 244, 220];
  if (x > 330 && y > 30 && y < 120) return DAYLIGHT;
  if (y > 150) return x > 250 && x < 450 && y > 225 ? DAYLIGHT : rough(n, 84, 62, 48, 0.15);
  return mix([214, 196, 170], [160, 142, 118], Math.hypot(x - 40, y - 40) / 420);
});
const HORIZON = 120;
const SKIES = [
  ['a blue sky, paler to the horizon', (x, y, n) => (y < HORIZON ? mix([80, 130, 205], [205, 222, 236], y / HORIZON) : rough(n, 120, 116, 108, 0.3))],
  ['a blue sky over a smooth pale street', (x, y, n) => (y < HORIZON ? mix([92, 142, 210], [190, 212, 232], y / HORIZON) : rough(n, 178, 172, 162, 0.03))],
  ['a grey sky over a smooth pale street', (x, y, n) => (y < HORIZON ? mix([206, 208, 211], [222, 224, 226], y / HORIZON) : rough(n, 165, 162, 156, 0.03))],
  ['a grey sky between two dark houses', (x, y, n) => (y < 170 && x > 150 && x < 330 ? [214, 217, 221] : y < 170 ? rough(n, 92, 82, 74, 0.2) : rough(n, 110, 106, 100, 0.2))],
  ['a dull sky over lighter smooth snow', (x, y) => (y < HORIZON ? [185, 187, 190] : [228, 230, 233])],
  ['a sunset with the sun in it', (x, y, n) => (Math.hypot(x - 300, y - 95) < 9 && y < HORIZON ? [255, 248, 220] : y < HORIZON ? mix([120, 120, 160], [250, 170, 90], y / HORIZON) : rough(n, 42, 34, 32, 0.3))],
  ['a sunset over a calm sea', (x, y) => (y < HORIZON ? [230, 130 + y / 3, 70 + y / 4] : [95, 60, 50])],
  ['mist over pale ground', (x, y, n) => (y < HORIZON ? [170, 176, 182] : rough(n, 160, 158, 150, 0.16))],
].map(([name, at]) => [name, picture(at)]);
/** Snow in a wood: no part of the top edge is plain. */
const wood = picture((x, y, n) => (y < 150 ? trees(n) : [206 + 3 * n, 209 + 3 * n, 214 + 3 * n]));

/** Each of `inputs` drawn with `effect` at `values`, and the guess it was made on ([ground, pale, top, room]). `sources` are the frames as they
 *  came in, where other effects have drawn on the inputs. */
async function drawEach(effect, inputs, values, { sources = null, seconds = 2 } = {}) {
  const drawn = await session.page.evaluate(async ({ effect, inputs, values, sources, seconds }) => {
    const { createGpu } = await import('./lib/gpu.js');
    const module = (await import(`./effects/${effect}.js`)).default;
    const gpu = createGpu(document.createElement('canvas')), pass = gpu.pass;
    const { width, height } = inputs[0];
    const [input, output, source] = [0, 1, 2].map(() => gpu.acquire(width, height, 'rgba8'));
    const load = (texture, { base64 }) => gpu.upload(texture, width, height, Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    const given = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
    let guess = null;
    gpu.pass = (what) => { pass.call(gpu, what); if (what.target?.width === 1 && what.target.height === 1 && what.inputs.uScan) guess = [...gpu.readFloats(what.target)]; };
    const instance = module.create(gpu, { width, height, seed: 7 });
    return inputs.map((picture, i) => {
      load(input, picture);
      if (sources) load(source, sources[i]);
      instance.apply({ input, source: sources ? source : input, output, values: { ...given, ...values }, info: { seconds }, width, height });
      const out = gpu.readback(output);
      let text = '';
      for (let k = 0; k < out.length; k += 4) text += String.fromCharCode(out[k], out[k + 1], out[k + 2]);
      return { text: btoa(text), guess };
    });
  }, { effect, inputs: inputs.map(pictureArgs), values, sources: sources?.map(pictureArgs) ?? null, seconds });
  return drawn.map(({ text, guess }) => ({ width: WIDTH, height: HEIGHT, rgb: Buffer.from(text, 'base64'), guess }));
}
async function photograph(name) {
  const text = await session.page.evaluate(async ({ name, width, height }) => {
    const image = new Image();
    image.src = `./scenes/${name}`;
    await image.decode();
    const context = new OffscreenCanvas(width, height).getContext('2d');
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    let text = '';
    for (let k = 0; k < data.length; k += 4) text += String.fromCharCode(data[k], data[k + 1], data[k + 2]);
    return btoa(text);
  }, { name, width: WIDTH, height: HEIGHT });
  return { width: WIDTH, height: HEIGHT, rgb: Buffer.from(text, 'base64') };
}
/** The mean change of a box, in levels. */
function moved(got, input, [x0, y0, x1, y1]) {
  let sum = 0;
  for (let y = y0; y < y1; y++) for (let k = (y * WIDTH + x0) * 3; k < (y * WIDTH + x1) * 3; k++) sum += Math.abs(got.rgb[k] - input.rgb[k]);
  return sum / ((x1 - x0) * (y1 - y0) * 3);
}
const lightAt = ({ rgb }, x, y) => { const k = (y * WIDTH + x) * 3; return 0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2]; };
/** The mean change of a box's light, in levels: what is done to its colour does not count. */
function lit(got, input, [x0, y0, x1, y1]) {
  let sum = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += Math.abs(lightAt(got, x, y) - lightAt(input, x, y));
  return sum / ((x1 - x0) * (y1 - y0));
}
// surface-geometry stands by itself at LSD's 1, where its tiles are whole; at 0.5 only a third of them is there.
const SETS = [['surface-relief', 'lsd', 0.5], ['surface-relief', 'psilocybin', 0.5], ['surface-geometry', 'lsd', 1]];
const valuesOf = ([effect, draft, level]) => ({ ...draftValues(draft, level, effect), ...(effect === 'surface-geometry' ? { lead: 0 } : {}) });

test('the pale part of a wall takes the pattern as its darker part does, by degrees, and lamps and windows do not', async () => {
  // name, picture, the pale part, the darker part of the same wall, what gives light
  const rooms = [
    ['a lamplit wall', lamplit, [300, 20, 460, 75], [10, 20, 170, 180], [380, 95, 420, 125], [10, 460, 20, 75]],
    ['a window with a white sky', daylit, [250, 20, 370, 180], [10, 20, 130, 180], [391, 40, 454, 150], [10, 370, 20, 180]],
    ['a window with a blue sky', blue, [250, 20, 370, 180], [10, 20, 130, 180], [391, 40, 454, 150], [10, 370, 20, 180]],
    ['a wide window with a blue sky', wide, [90, 20, 170, 180], [10, 20, 90, 180], [200, 40, 454, 150], [10, 170, 20, 180]],
    ['a window with a grey sky', overcast, [250, 20, 370, 180], [10, 20, 130, 180], [391, 40, 454, 150], [10, 370, 20, 180]],
    ['a wall with daylight at one end', lilac, [4, 20, 60, 190], [220, 20, 380, 190], [410, 30, 430, 50], [0, 400, 20, 190]],
    ['white doors', doors, [50, 20, 160, 200], null, [234, 54, 246, 66], null],
  ];
  const wrong = [];
  for (const set of SETS) {
    const drawn = await drawEach(set[0], rooms.map((r) => r[1]), valuesOf(set));
    rooms.forEach(([name, input, pale, dark, lamp, along], i) => {
      const [p, d, l] = [pale, dark, lamp].map((box) => (box ? moved(drawn[i], input, box) : null));
      let least = null;
      if (along) {
        const [x0, x1, y0, y1] = along, strips = [];
        for (let x = x0; x + 40 <= x1; x += 40) strips.push(moved(drawn[i], input, [x, y0, x + 40, y1]));
        least = Math.min(...strips.slice(1).map((v, k) => Math.min(v, strips[k]) / Math.max(v, strips[k])));
      }
      console.log(`${set.slice(0, 2).join(' ')}, ${name}: pale ${p.toFixed(2)}, dark ${d?.toFixed(2)}, lamp ${l?.toFixed(2)}, least step ${least?.toFixed(2)}, room ${drawn[i].guess[3].toFixed(2)}`);
      if (p < 3 || (d !== null && p < 0.5 * d)) wrong.push(`${set.slice(0, 2).join(' ')}: ${name}, its pale part ${p.toFixed(2)} levels, its darker ${d?.toFixed(2)}`);
      if (least !== null && !(least >= 0.4)) wrong.push(`${set.slice(0, 2).join(' ')}: ${name}, a strip takes ${least.toFixed(2)} of what the next takes`);
      if (l !== null && l > p / (name.includes('window') ? 3 : 2)) wrong.push(`${set.slice(0, 2).join(' ')}: ${name}, its light ${l.toFixed(2)} levels`);
    });
  }
  assert.deepEqual(wrong, []);
});

test('what has a grain behind blue glass takes little of what the same grain on the wall takes', async () => {
  const wrong = [];
  // The glass is dark enough that no limit on light clears it, and its grain keeps the ridges that a plain sky loses, so nothing but the
  // window's own share holds them back. The ridges take 0.29 and 0.35 of the cloth's, and 0.95 and 1.01 without that share.
  // A tile never stands on what is surely a window. The share tells only where the glass is all but grey and so half surely one: there
  // the tiles take 0.115, and 0.172 without it. Under 0.05 none would stand at all, and the check would prove nothing.
  for (const [set, glass, least, most] of [[SETS[0], [128, 150, 180], 0.1, 0.5], [SETS[1], [128, 150, 180], 0.1, 0.5], [SETS[2], [128, 150, 180], 0, 0.02], [SETS[2], [149, 150, 153], 0.05, 0.14]]) {
    const input = grained(glass), [got] = await drawEach(set[0], [input], valuesOf(set));
    const cloth = moved(got, input, [80, 70, 220, 170]), pane = moved(got, input, [320, 40, 450, 140]), share = pane / cloth;
    console.log(`${set.slice(0, 2).join(' ')}, glass of ${glass}: cloth ${cloth.toFixed(2)}, glass ${pane.toFixed(2)}, share ${share.toFixed(3)}, room ${got.guess[3].toFixed(2)}`);
    if (cloth < 5 || got.guess[3] < 0.9) wrong.push(`${set.slice(0, 2).join(' ')}: the cloth is all but bare or the frame no room, so it proves nothing`);
    if (!(share >= least && share <= most)) wrong.push(`${set.slice(0, 2).join(' ')}: glass of ${glass} takes ${share.toFixed(3)} of what the cloth takes, not ${least} to ${most}`);
  }
  assert.deepEqual(wrong, []);
});

test('a floor with cool daylight on it keeps its pattern, and the same colour higher up is a window', async () => {
  const wrong = [];
  for (const set of SETS) {
    const [got] = await drawEach(set[0], [sunlit], valuesOf(set));
    const [wall, high, low] = [[80, 20, 300, 140], [345, 42, 465, 108], [265, 238, 435, 268]].map((box) => moved(got, sunlit, box)), name = set.slice(0, 2).join(' ');
    console.log(`${name}: wall ${wall.toFixed(2)}, high ${high.toFixed(2)}, floor ${low.toFixed(2)}, room ${got.guess[3].toFixed(2)}`);
    if (low < 0.5 * wall || wall < 5) wrong.push(`${name}: the floor takes ${low.toFixed(2)} levels, the wall ${wall.toFixed(2)}`);
    if (high > wall / 3) wrong.push(`${name}: the same colour high up takes ${high.toFixed(2)} levels, so it is no window and the floor proves nothing`);
  }
  assert.deepEqual(wrong, []);
});

test('ridges drawn before them do not take the tiles off the walls of a room', async () => {
  // As the LSD draft draws them: the ridges first, and then the tiles on what the ridges left. The box is on the pale blind.
  const wrong = [], inputs = [await photograph('room.jpg'), daylit], box = [195, 80, 280, 175];
  const ridged = await drawEach('surface-relief', inputs, { ...draftValues('lsd', 1), lead: 0 });
  const got = await drawEach('surface-geometry', ridged, valuesOf(SETS[2]), { sources: inputs }), blind = moved(got[0], ridged[0], box);
  console.log(`rooms ${got.map((g) => g.guess[3].toFixed(2)).join(' and ')}, the blind ${blind.toFixed(2)} levels`);
  // When the tiles asked the picture with the ridges on it, both were 0.00 and the blind took 9.43.
  got.forEach((g, i) => { if (g.guess[3] < 0.9) wrong.push(`${['room.jpg', 'a white wall by day'][i]} is a room by ${g.guess[3].toFixed(2)}`); });
  if (blind < 15) wrong.push(`the tiles move the blind by ${blind.toFixed(2)} levels, at least 15`);
  assert.deepEqual(wrong, []);
});

test('the page\'s own rooms carry it on their pale walls', async () => {
  // name, a pale part of a wall, and the least mean change of its light in levels, for LSD and for psilocybin. Each is at least about halfway
  // from what it was when pale walls were spared (9.9, 0.4, 1.5, 6.4 and 6.6 for LSD; 4.7, 0.1, 0.7, 5.7 and 4.3 for psilocybin) to what it is.
  // The second is the left end of the first one's wall, where the daylight on it is lilac.
  const places = [
    ['room.jpg', [30, 10, 145, 80], [11.5, 5.2]], ['room.jpg', [4, 45, 40, 110], [10, 4.7]], ['dream/corridor.jpg', [40, 20, 108, 250], [5.2, 2.5]],
    ['dream/kitchen.jpg', [380, 110, 456, 222], [9.6, 6.5]], ['dream/living-room.jpg', [265, 35, 430, 120], [9, 4.5]],
  ];
  const wrong = [];
  const inputs = [];
  for (const [name] of places) inputs.push(await photograph(name));
  // Which patches have tiles is the seed's: on one wall of one photograph there may be none, so the ridges alone are judged here.
  for (const [k, set] of SETS.slice(0, 2).entries()) (await drawEach(set[0], inputs, valuesOf(set))).forEach((got, i) => {
    const m = lit(got, inputs[i], places[i][1]), least = places[i][2][k];
    console.log(`${set.slice(0, 2).join(' ')}, ${places[i][0]}: ${m.toFixed(2)} levels, room ${got.guess[3].toFixed(2)}`);
    if (m < least) wrong.push(`${set.slice(0, 2).join(' ')}: ${places[i][0]}, ${m.toFixed(2)} levels, at least ${least}`);
  });
  assert.deepEqual(wrong, []);
});

/**
 * How far the pattern takes the sides of the white door from what they are in the input. The step across a side is the light of the
 * 4 columns on one side of it less that of the 4 on the other, over 9 rows. What comes back is how far that is from the input's step,
 * as a share of it (root mean square over both sides). At 1 the pattern does as much there as the outline, and nobody finds the door.
 */
function strayed(got, input) {
  const step = (p, x, y0) => {
    let sum = 0;
    for (let y = y0; y < y0 + 9; y++) for (let k = 1; k <= 4; k++) sum += lightAt(p, x + 2 + k, y) - lightAt(p, x - 2 - k, y);
    return sum / 36;
  };
  let [squares, count] = [0, 0];
  for (let y0 = 50; y0 + 9 <= 212; y0 += 9) for (const side of [DOOR[0], DOOR[1]]) { squares += (step(got, side, y0) / step(input, side, y0) - 1) ** 2; count++; }
  return Math.sqrt(squares / count);
}

test('white ridges are no stronger than grey ones, and a white door in a white wall is still seen', async () => {
  const wrong = [], levels = [120, 180, 215, 235], box = [20, 70, 400, 215];
  const spread = (got, input) => {
    let [sum, squares, count] = [0, 0, 0];
    for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) {
      const k = (y * WIDTH + x) * 3 + 1, d = got.rgb[k] - input.rgb[k];
      sum += d; squares += d * d; count++;
    }
    return Math.sqrt(squares / count - (sum / count) ** 2);
  };
  const walls = levels.map(plain);
  for (const set of [...SETS, ['surface-relief', 'lsd', 1], ['surface-relief', 'psilocybin', 1]]) {
    const got = await drawEach(set[0], [...walls, whiteDoor], valuesOf(set)), spreads = walls.map((w, i) => spread(got[i], w));
    const off = strayed(got.at(-1), whiteDoor), name = `${set[0]}, ${set[1]} at ${set[2]}`, tiles = set[0] === 'surface-geometry';
    console.log(`${name}: spread ${spreads.map((s, i) => `${s.toFixed(1)} at ${levels[i]}`).join(', ')}; room ${got.map((g) => g.guess[3].toFixed(2)).join(' ')}; the door's sides stray by ${off.toFixed(2)} of their step`);
    if (got.some((g) => g.guess[3] < 0.9) || spreads[0] < 5) wrong.push(`${name}: a wall is no room or the grey one is all but bare, so it proves nothing`);
    // The tiles are thinner on the whitest wall by the limit on light, and may be.
    spreads.slice(1).forEach((s, i) => { if (s > 1.25 * spreads[0] || (!tiles && s < 0.75 * spreads[0])) wrong.push(`${name}: a spread of ${s.toFixed(1)} on a wall of ${levels[i + 1]}, ${spreads[0].toFixed(1)} on one of ${levels[0]}`); });
    if (off > (tiles ? 0.4 : 0.2)) wrong.push(`${name}: the door's sides stray by ${off.toFixed(2)} of their step`);
  }
  assert.deepEqual(wrong, []);
});

test('a white wall stays white and as light as it was', async () => {
  const wrong = [], box = [20, 20, 370, 180];
  const mean = (p, of) => {
    let sum = 0;
    for (let y = box[1]; y < box[3]; y++) for (let k = (y * WIDTH + box[0]) * 3; k < (y * WIDTH + box[2]) * 3; k += 3) sum += of(p.rgb, k);
    return sum / ((box[2] - box[0]) * (box[3] - box[1]));
  };
  for (const set of SETS.slice(0, 2)) {   // the tiles are toned lighter and darker by design (`tone`)
    const [got] = await drawEach(set[0], [daylit], valuesOf(set));
    const light = mean(got, (v, k) => (v[k] + v[k + 1] + v[k + 2]) / 3) - mean(daylit, (v, k) => (v[k] + v[k + 1] + v[k + 2]) / 3);
    const warm = mean(got, (v, k) => v[k] - v[k + 2]) - mean(daylit, (v, k) => v[k] - v[k + 2]), much = moved(got, daylit, box);
    console.log(`${set.slice(0, 2).join(' ')}: moved ${much.toFixed(2)}, lighter by ${light.toFixed(2)}, redder by ${warm.toFixed(2)}`);
    if (much < 5) wrong.push(`${set[0]} moved the wall by ${much.toFixed(2)}, so it proves nothing`);
    if (Math.abs(light) > 3 || Math.abs(warm) > 1) wrong.push(`${set.slice(0, 2).join(' ')}: lighter by ${light.toFixed(2)}, redder by ${warm.toFixed(2)}`);
  }
  assert.deepEqual(wrong, []);
});

test('a warm wall keeps its colour under the ridges', async () => {
  // Red's share of the light less blue's, over the whole of the wall: the drawn wall is at 0.12, the kitchen's cupboards at 0.18.
  const warmth = (p, [x0, y0, x1, y1]) => {
    let sum = 0;
    for (let y = y0; y < y1; y++) for (let k = (y * WIDTH + x0) * 3; k < (y * WIDTH + x1) * 3; k += 3) sum += (p.rgb[k] - p.rgb[k + 2]) / Math.max(1, p.rgb[k] + p.rgb[k + 1] + p.rgb[k + 2]);
    return sum / ((x1 - x0) * (y1 - y0));
  };
  const walls = [['a lamplit wall', lamplit, [10, 20, 360, 180]], ['dream/kitchen.jpg', await photograph('dream/kitchen.jpg'), [380, 110, 456, 222]]];
  const wrong = [];
  for (const set of SETS.slice(0, 2)) (await drawEach(set[0], walls.map((w) => w[1]), valuesOf(set))).forEach((got, i) => {
    const [name, input, box] = walls[i], was = warmth(input, box), by = warmth(got, box) - was, much = moved(got, input, box);
    console.log(`${set.slice(0, 2).join(' ')}, ${name}: moved ${much.toFixed(2)}, warmth ${was.toFixed(4)}, by ${by.toFixed(4)}`);
    if (much < 5) wrong.push(`${set[1]} moved ${name} by ${much.toFixed(2)}, so it proves nothing`);
    if (Math.abs(by) > 0.005) wrong.push(`${set[1]}: ${name}, its warmth ${was.toFixed(3)} moved by ${by.toFixed(4)}`);
  });
  assert.deepEqual(wrong, []);
});

test('a sky stays clean, and a wood over snow is no room', async () => {
  const wrong = [];
  const cases = [...SKIES, ['the hillside', await photograph('hillside.jpg'), [0, 0, 200, 40]], ['the street', await photograph('dream/street.jpg'), [225, 6, 310, 65]]];
  for (const set of SETS) {
    const drawn = await drawEach(set[0], [...cases.map((c) => c[1]), wood], { ...valuesOf(set), ceiling: 1 });
    cases.forEach(([name, input, box], i) => {
      const at = box ?? (name.includes('between') ? [165, 0, 315, 150] : [0, 0, WIDTH, HORIZON - 14]), m = moved(drawn[i], input, at);
      console.log(`${set.slice(0, 2).join(' ')}, ${name}: ${m.toFixed(2)}, room ${drawn[i].guess[3].toFixed(3)}`);
      if (m > 0.5 && set[0] === 'surface-relief') wrong.push(`${name} moved by ${m.toFixed(2)}`);
      if (drawn[i].guess[3] > 0.02) wrong.push(`${name} is taken for a room by ${drawn[i].guess[3].toFixed(2)}`);
    });
    console.log(`wood: room ${drawn.at(-1).guess[3].toFixed(3)}`);
    if (drawn.at(-1).guess[3] > 0.02) wrong.push('the wood is taken for a room');
  }
  assert.deepEqual(wrong, []);
});

test('as a room slides past a wall of glass or a white wall the guess turns over by degrees', async () => {
  const wrong = [];
  // name, the slide, where it begins, the most that the guess may change in a frame: a tenth over what it does.
  for (const [name, slide, from, limit] of [['a wall of glass', passing, -100, 0.17], ['a white wall', passingWhite, 0, 0.13]]) {
    const slides = [];
    for (let by = from; by <= from + 500; by += 5) slides.push(slide(by));   // the width of the frame in 4 seconds at 24 frames a second
    // All of what was guessed: over 1 it says how much of the frame is a white wall, and that must turn over slowly too.
    const rooms = (await drawEach('surface-relief', slides, valuesOf(SETS[0]))).map((d) => d.guess[3]);
    const most = Math.max(...rooms.slice(1).map((r, i) => Math.abs(r - rooms[i])));
    console.log(rooms.map((r) => r.toFixed(2)).join(' '));
    console.log(`${name}: most ${most.toFixed(3)}, from ${rooms[0].toFixed(2)} to ${rooms.at(-1).toFixed(2)}, highest ${Math.max(...rooms).toFixed(2)}`);
    if (!(rooms[0] > 0.9 && rooms.at(-1) < 0.05 && Math.max(...rooms) > 1.3)) wrong.push(`${name}: it does not turn over, or is nowhere a white wall`);
    if (most > limit) wrong.push(`${name}: the guess jumped by ${most.toFixed(3)} in one frame`);
  }
  assert.deepEqual(wrong, []);
});

test('no texel of the guess or of the walls reads its textures more often than its limit', async () => {
  const { reads, limit } = await session.page.evaluate(async ({ base64, width, height, values }) => {
    const [{ createGpu }, { MOST_READS }, { default: module }] = await Promise.all([import('./lib/gpu.js'), import('./lib/frame.js'), import('./effects/surface-relief.js')]);
    const gpu = createGpu(document.createElement('canvas')), { program, pass } = gpu, counters = new Map(), reads = {};
    // Each shader of the guess (lib/frame.js) and of the walls (lib/walls.js) has a twin that draws how often it read, as tools/count_reads.mjs counts them.
    const counting = 'float reads_ = 0.0;\n#define texelFetch(a, b, c) (reads_ += 1.0, texelFetch(a, b, c))\n#define texture(a, b) (reads_ += 1.0, texture(a, b))\n';
    gpu.program = (key, body) => {
      const made = program(key, body);
      if (/^(frame|walls)\//.test(key)) counters.set(made, [key, program(`count:${key}`, `${counting}${body.replace('void main()', 'void counted_()')}\nvoid main() { counted_(); outColour = vec4(reads_); }`)]);
      return made;
    };
    gpu.pass = (what) => {
      if (counters.has(what.program)) {
        const [key, twin] = counters.get(what.program), target = gpu.acquire(what.target.width, what.target.height, 'rgba32f');
        pass({ ...what, program: twin, target });
        reads[key] = Math.max(...gpu.readFloats(target));
        gpu.release(target);
      }
      pass(what);
    };
    const [source, output] = [gpu.acquire(width, height, 'rgba8'), gpu.acquire(width, height, 'rgba8')];
    gpu.upload(source, width, height, Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    const given = Object.fromEntries(module.params.map((p) => [p.name, p.default]));
    module.create(gpu, { width, height, seed: 7 }).apply({ input: source, output, values: { ...given, ...values }, info: { seconds: 2 }, width, height });
    return { reads, limit: MOST_READS };
  }, { ...pictureArgs(lamplit), values: valuesOf(SETS[0]) });
  console.log(reads);
  assert.equal(Object.keys(reads).length, 7, 'the passes of the guess and of the walls were not all counted');
  for (const [key, most] of Object.entries(reads)) assert.ok(most > 0 && most <= limit, `a texel of ${key} reads ${most} times, over ${limit}`);
});
