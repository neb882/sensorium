// Makes the pictures of ordinary people that the page sets in a scene (FX-93): node tools/people_sheets.mjs LIBRARY THREE [OUT] [--only NAME] [--frames FOLDER] [--parts FOLDER]
//
// What it needs, none of it on the project's own lists:
// - LIBRARY: a clone of the Microsoft Rocketbox library (MIT licence, web/scenes/people/LICENSE.txt), made outside the repository with
//     git clone --depth 1 --filter=blob:none --no-checkout https://github.com/microsoft/Microsoft-Rocketbox.git
//   Nothing is checked out: the few files used are read with `git show`, which fetches them (about 300 MB), and are kept in LIBRARY.files.
// - THREE: the folder of the npm package `three` (`npm i three` in an empty folder outside the repository; 0.180 or later), for
//   its FBXLoader and TGALoader. They run in Playwright's Chromium, with no Blender.
//
// It writes, into OUT (web/scenes/people by default), one opaque WebP a person and kind (walk, stand, sit), and where each frame
// lies into the table SHEETS of web/lib/people.js. --only makes the sheets whose name holds NAME, and prints their rows of
// the table without writing them. --frames writes a PNG of each sheet as well, before WebP. --parts writes a PNG a sheet that is white where the hands, bare arms, face and neck are (web/tests/parts). The people are rendered figures: no picture of a real person goes in or comes out.
//
// A sheet has four parts, each a grid of the same cells in the same order: colour, cover under it, and under both, facing and moving
// side by side:
// - colour: the figure's own colour as sRGB, with no light on it, carried on past its outline so that no edge has a dark fringe;
// - cover: how much of the pixel the figure covers, as grey. It is a part and not WebP's transparency because a browser may
//   multiply colour by transparency as it decodes, and not every one gives the same bytes back;
// - facing: which way each point faces, at half the size: red to the right of the picture, green up, 128 for neither;
// - moving: how far each point has gone by the next frame, at half the size: red to the right, green down, 128 for not at all and
//   `reach` cell heights at either end. The page draws the poses between two frames by it.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ADULTS = 'Assets/Avatars/Adults';
const MOVES = 'Assets/Animations/all_animations_max_motextr_';

/**
 * The six. `turn` is how far a stand is turned from facing the viewer, in degrees: 180 is seen from behind. `dyes` give a piece of clothing another
 * colour, since many of the library's own are close to skin, or a top to the trousers: `to` is its mean as sRGB, `boxes` are where it lies in the body's picture, [from
 * across, from down, to across, to down] in parts of it, and a point there darker than `over` (a luminance) is lining or shadow and is left. `skin` are where the bare hands and arms lie in it, for --parts. With `warm`, only cloth that is warm in the library (true) or is not (false) is dyed.
 */
export const PEOPLE = [
  { name: 'man-jumper', from: 'Male_Adult_02', skin: [[0, 0.84, 0.23, 1], [0.77, 0.84, 1, 1]], dyes: [{ to: [78, 95, 120], boxes: [[0.31, 0.04, 0.69, 0.85], [0, 0.42, 0.225, 0.835], [0.225, 0.42, 0.31, 0.7], [0.69, 0.42, 0.775, 0.7], [0.775, 0.42, 1, 0.835]], over: 0.05 }], walk: 'm_walk_neutral', stand: ['m_idle_neutral_01', 172], sit: ['m_sit_chair_idle_neutral_01', 125] },
  { name: 'man-shirt', from: 'Male_Adult_14', skin: [[0, 0.85, 0.24, 1], [0.76, 0.85, 1, 1]], dyes: [{ to: [66, 99, 104], boxes: [[0.3, 0.14, 0.7, 0.9], [0, 0.42, 0.3, 0.84], [0.7, 0.42, 1, 0.84], [0.25, 0.4, 0.36, 0.73], [0.64, 0.4, 0.75, 0.73]], over: 0.03, warm: false }, { to: [62, 68, 80], boxes: [[0, 0.02, 0.3, 0.46], [0.7, 0.02, 1, 0.46]], over: 0.05, warm: true }], walk: 'm_walk_neutral_02', stand: ['m_idle_neutral_03', 222] },
  { name: 'man-denim', from: 'Male_Adult_12', skin: [[0, 0.84, 0.23, 1], [0.77, 0.84, 1, 1]], dyes: [{ to: [44, 58, 96], boxes: [[0.31, 0.1, 0.69, 0.6], [0.36, 0.6, 0.65, 0.8], [0.44, 0.8, 0.56, 0.88], [0, 0.43, 0.245, 0.825], [0.245, 0.43, 0.31, 0.6], [0.69, 0.43, 0.755, 0.6], [0.755, 0.43, 1, 0.825], [0.31, 0.935, 0.71, 1]], over: 0.004 }, { to: [126, 158, 198], boxes: [[0, 0, 0.3, 0.425], [0.7, 0, 1, 0.425]], over: 0.01 }], walk: 'm_walk_neutral_01', stand: ['m_idle_neutral_02', 150] },
  { name: 'woman-shirt', from: 'Female_Adult_01', skin: [[0, 0, 0.19, 0.26], [0.81, 0, 1, 0.26], [0.03, 0.3, 0.21, 0.48], [0.79, 0.3, 0.97, 0.48]], dyes: [{ to: [124, 62, 102], boxes: [[0.32, 0.03, 0.68, 0.45], [0.32, 0.45, 0.46, 1], [0.54, 0.45, 0.68, 1], [0.46, 0.58, 0.54, 1], [0.222, 0.25, 0.32, 0.54], [0.68, 0.25, 0.778, 0.54], [0, 0.25, 0.025, 0.54], [0.975, 0.25, 1, 0.54]], over: 0.02 }], walk: 'f_walk_neutral_01', stand: ['f_idle_neutral_02', 195] },
  { name: 'woman-cardigan', from: 'Female_Adult_14', skin: [[0, 0, 0.17, 0.24], [0.83, 0, 1, 0.24]], dyes: [{ to: [84, 90, 106], boxes: [[0, 0.55, 0.285, 1], [0.715, 0.55, 1, 1]], over: 0.002 }, { to: [74, 110, 78], boxes: [[0.3, 0, 0.7, 1], [0, 0.28, 0.39, 0.51], [0.61, 0.28, 1, 0.51], [0.28, 0.5, 0.4, 1], [0.6, 0.5, 0.71, 0.9]], over: 0.05 }], walk: 'f_walk_neutral', stand: ['f_idle_neutral_01', 168], sit: ['f_sit_chair_idle_neutral_01', 135] },
  { name: 'woman-tee', from: 'Female_Adult_17', skin: [[0, 0, 0.17, 0.25], [0.83, 0, 1, 0.25], [0.02, 0.32, 0.26, 0.47], [0.74, 0.32, 0.93, 0.47]], dyes: [{ to: [72, 90, 118], boxes: [[0, 0.55, 0.335, 1], [0.665, 0.55, 1, 1]], over: 0.02 }], walk: 'f_walk_neutral_02', stand: ['f_idle_neutral_06', 140] },
];

/** Where a face, its neck and the nape lie in every head's picture, as `boxes` above: skin, with no hair on it. */
const FACE = [[0.33, 0.25, 0.67, 0.65], [0, 0.505, 0.1, 0.55], [0.9, 0.505, 1, 0.55]];

/** Each kind: its frames, the columns of its grid, the height of a cell in pixels, and WebP's quality. */
const KINDS = {
  walk: { frames: 24, columns: 8, high: 512, quality: 0.75 }, // 24 and not 12 since FX-105; in 8 columns no side of a sheet passes 4096 pixels
  stand: { frames: 8, columns: 4, high: 704, quality: 0.75 },
  sit: { frames: 8, columns: 4, high: 512, quality: 0.75 },
};

/** How long a loop of a stand or of somebody seated is, in seconds: a part of the library's longer movement, its end run into its start. */
const LOOP = 5;

/** The mean level, of 255, that a darker person is lifted to by the page (`tone`). Guessed. */
const EVEN = 114;

/** Drawn in the browser: one sheet, as { url, png, about }. */
async function drawSheet({ from, dyes = [], skin = [], face = [], move, kind, turn, frames, columns, high, quality, loop, even, png, parts }) {
  const T = await import('three');
  const { FBXLoader } = await import('/three/examples/jsm/loaders/FBXLoader.js');
  const { TGALoader } = await import('/three/examples/jsm/loaders/TGALoader.js');
  const manager = new T.LoadingManager();
  manager.addHandler(/\.tga$/i, new TGALoader(manager));
  const loaded = new Promise((done) => { manager.onLoad = done; });
  const loader = new FBXLoader(manager);
  const [figure, moving] = await Promise.all([loader.loadAsync(`/files/${from}.fbx`), loader.loadAsync(`/files/${move}.max.fbx`)]);
  await loaded;
  const clip = moving.animations[0];
  let body;
  const bones = new Map();
  figure.traverse((o) => {
    if (o.isSkinnedMesh) body = o;
    if (o.isBone && !bones.has(o.name)) bones.set(o.name, o);
  });
  body.frustumCulled = false;
  const materials = [].concat(body.material);
  for (const m of materials) if (m.map) { m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 8; }
  for (const dye of dyes) {
    const map = materials.find((m) => /body/i.test(m.map?.name ?? '') || /body/i.test(m.name)).map;
    const { data, width, height } = map.image;
    const light = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const coded = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(v, 1) ** (1 / 2.4) - 0.055));
    const found = [];
    let sum = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const [u, v] = [(x + 0.5) / width, (y + 0.5) / height];
      if (!dye.boxes.some(([a, b, c, d]) => u >= a && u < c && v >= b && v < d)) continue;
      const i = 4 * (y * width + x);
      const l = 0.2126 * light(data[i] / 255) + 0.7152 * light(data[i + 1] / 255) + 0.0722 * light(data[i + 2] / 255);
      if (l < dye.over || (dye.warm !== undefined && dye.warm !== data[i] > 1.2 * data[i + 2])) continue;
      found.push([i, l]);
      sum += l;
    }
    // Each point keeps how light it is beside the mean of the cloth: the folds, the ribs and the shading.
    for (const [i, l] of found) for (let c = 0; c < 3; c++) data[i + c] = coded(light(dye.to[c] / 255) * l * found.length / sum);
    map.needsUpdate = true;
  }
  // Hair and lashes are sheets with holes. They are cut where they are over a third solid, so that depth sorts them.
  const holes = (m) => (m.transparent || m.alphaMap ? { alphaTest: 0.35, side: T.DoubleSide } : {});
  const colour = materials.map((m) => new T.MeshBasicMaterial({ map: m.map, ...holes(m) }));
  // White where there is bare skin and black elsewhere, by where a point lies in the body's and the head's picture and not by its colour.
  const bare = materials.map((m) => {
    const name = `${m.map?.name ?? ''} ${m.name}`;
    const boxes = holes(m).alphaTest ? null : /head/i.test(name) ? face : /body/i.test(name) ? skin : [];
    if (!boxes) return new T.MeshBasicMaterial({ map: m.map, color: 0, ...holes(m) });
    const data = new Uint8Array(4 * 512 * 512).fill(255);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) if (!boxes.some(([a, b, c, d]) => x / 512 >= a && x / 512 < c && y / 512 >= b && y / 512 < d)) data.set([0, 0, 0], 4 * (512 * y + x));
    const texture = new T.DataTexture(data, 512, 512);
    texture.flipY = m.map.flipY;
    texture.wrapS = m.map.wrapS;
    texture.wrapT = m.map.wrapT;
    texture.needsUpdate = true;
    return new T.MeshBasicMaterial({ map: texture });
  });
  const facing = materials.map((m) => {
    if (!holes(m).alphaTest) return new T.MeshNormalMaterial({ normalMap: m.normalMap });
    // MeshNormalMaterial has no picture to cut by, so the hair's facing is drawn by a shader of its own.
    const cut = new T.MeshNormalMaterial({ side: T.DoubleSide });
    cut.onBeforeCompile = (shader) => {
      shader.uniforms.uCut = { value: m.map };
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 vCut;\nvoid main() { vCut = uv;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec2 vCut; uniform sampler2D uCut;\nvoid main() { if (texture2D(uCut, vCut).a < 0.35) discard;');
    };
    return cut;
  });

  // The movement: every bone turns as the clip says and keeps its own length, and the root keeps its height and what is
  // left of its way once the even part is taken out, so that a walk stays on the spot and its feet pass at an even speed.
  const turns = [];
  let root;
  for (const track of clip.tracks) {
    const [name, what] = track.name.split('.');
    const bone = bones.get(name);
    if (!bone || /Footsteps/.test(name)) continue;
    if (what === 'quaternion') turns.push([bone, track.createInterpolant(new Float32Array(4)), new T.Quaternion(), new T.Quaternion()]);
    if (name === 'Bip01' && what === 'position') root = track;
  }
  const way = root.createInterpolant(new Float32Array(3));
  const hips = bones.get('Bip01');
  const at = (t) => Array.from(way.evaluate(t));
  const walk = kind === 'walk';
  const span = walk ? clip.duration : loop;
  const [begun, ended] = [at(0), at(clip.duration)];
  const stride = walk ? Math.hypot(ended[0] - begun[0], ended[2] - begun[2]) : 0;
  let early = 0;
  const pose = (k) => {
    const share = k / frames;
    const t = share * span;
    // A loop out of a longer movement: over its last half it turns into the stretch before its own start.
    const run = walk ? 0 : Math.max(0, 2 * share - 1);
    for (const [bone, turnAt, a, b] of turns) {
      a.fromArray(turnAt.evaluate(walk ? t : early + loop + t));
      if (run > 0) a.slerp(b.fromArray(turnAt.evaluate(early + t)), run * run * (3 - 2 * run));
      bone.quaternion.copy(a);
    }
    const p = at(walk ? t : early + loop + t);
    if (run > 0) { const q = at(early + t); const r = run * run * (3 - 2 * run); for (let i = 0; i < 3; i++) p[i] += (q[i] - p[i]) * r; }
    for (const i of [0, 2]) p[i] -= walk ? begun[i] + share * (ended[i] - begun[i]) : 0;
    hips.position.fromArray(p);
  };

  // Which stretch of the longer movement: the head keeps nearest to straight on, and turns by about ten degrees
  // over the loop, and the hands stay where they are.
  let head = null;
  if (!walk) {
    const bone = bones.get('Bip01_Head');
    figure.updateMatrixWorld(true);
    const rest = bone.getWorldQuaternion(new T.Quaternion()).invert();
    const looks = () => {
      figure.updateMatrixWorld(true);
      const f = new T.Vector3(0, 0, 1).applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).multiply(rest));
      return (Math.atan2(f.x, f.z) * 180) / Math.PI;
    };
    let least = Infinity;
    let best = 0;
    for (early = 0; early + 2 * loop <= clip.duration; early += 0.5) {
      const all = [];
      let far = 0;
      const were = [];
      for (let k = 0; k < frames; k++) {
        pose(k);
        all.push(looks());
        ['Bip01_L_Hand', 'Bip01_R_Hand'].forEach((name, i) => {
          const at2 = bones.get(name).getWorldPosition(new T.Vector3());
          were[i] ??= at2;
          far = Math.max(far, at2.distanceTo(were[i]));
        });
      }
      const [from2, to2] = [Math.min(...all), Math.max(...all)];
      const cost = Math.abs(to2 - from2 - 10) + 0.7 * Math.max(Math.abs(from2), Math.abs(to2)) + 2 * Math.max(far - 5, 0);
      if (cost < least) { least = cost; best = early; head = [Math.round(from2), Math.round(to2)]; }
    }
    early = best;
  }

  const scene = new T.Scene();
  const stage = new T.Group();
  stage.add(figure);
  scene.add(stage);
  stage.rotation.y = ((walk ? 90 : turn) * Math.PI) / 180;
  // Where the body is over the whole loop, seen by a viewer 4.5 metres off with the eyes 1.45 metres up (centimetres).
  const camera = new T.PerspectiveCamera(10, 1, 50, 2000);
  camera.position.set(0, 145, 450);
  camera.lookAt(0, 145, 0);
  camera.updateMatrixWorld(true);
  const v = new T.Vector3();
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const low = [];
  const seenAt = (each) => {
    figure.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    body.skeleton.update();
    const places = body.geometry.attributes.position;
    for (let i = 0; i < places.count; i += 1) {
      body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld);
      each(v);
    }
  };
  // The feet are set on the ground over the loop as a whole.
  for (let k = 0; k < frames; k++) { pose(k); let least = Infinity; seenAt((p) => { least = Math.min(least, p.y); }); low.push(least); }
  low.sort((a, b) => a - b);
  stage.position.y = -low[Math.floor(frames / 2)];
  let tall = 0;
  let middle = 0;
  for (let k = 0; k < frames; k++) {
    pose(k);
    seenAt((p) => {
      tall = Math.max(tall, p.y);
      const near = 450 / (450 - p.z);
      const x = p.x * near;
      const y = 145 + (p.y - 145) * near;
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
    });
    middle += hips.getWorldPosition(v).x / frames;
  }
  const edge = 2.5;
  const [left, bottom, right, top] = [box[0] - edge, box[1] - edge, box[2] + edge, box[3] + edge];
  const pixels = high / (top - bottom); // a centimetre at the figure's own distance
  const wide = 2 * Math.ceil(((right - left) * pixels) / 2);
  const near = 50 / 450;
  camera.projectionMatrix.makePerspective(left * near, (left + wide / pixels) * near, (top - 145) * near, (bottom - 145) * near, 50, 2000);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  // Each frame is drawn at three times the size and averaged by hand, colour by cover.
  const fine = 3;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(wide * fine, high * fine);
  renderer.setClearColor(0, 0);
  const gl = renderer.getContext();
  const raw = new Uint8Array(wide * fine * high * fine * 4);
  const shot = (with_, scale) => {
    body.material = with_;
    renderer.render(scene, camera);
    gl.readPixels(0, 0, wide * fine, high * fine, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const [w, h] = [wide / scale, high / scale];
    const step = fine * scale;
    const sum = new Float32Array(w * h * 4);
    for (let y = 0; y < high * fine; y++) {
      for (let x = 0; x < wide * fine; x++) {
        const i = 4 * (y * wide * fine + x);
        if (raw[i + 3] === 0) continue;
        const o = 4 * ((h - 1 - Math.floor(y / step)) * w + Math.floor(x / step));
        sum[o] += raw[i]; sum[o + 1] += raw[i + 1]; sum[o + 2] += raw[i + 2]; sum[o + 3] += 1;
      }
    }
    return { w, h, sum, full: step * step };
  };
  // Carries colour past the outline: what is empty takes the average of what is filled in ever larger boxes.
  const carryOn = ({ w, h, sum }) => {
    const levels = [{ w, h, a: sum }];
    while (levels.at(-1).w > 1 || levels.at(-1).h > 1) {
      const p = levels.at(-1);
      const n = { w: Math.ceil(p.w / 2), h: Math.ceil(p.h / 2) };
      n.a = new Float32Array(n.w * n.h * 4);
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) for (let c = 0; c < 4; c++) n.a[4 * ((y >> 1) * n.w + (x >> 1)) + c] += p.a[4 * (y * p.w + x) + c];
      levels.push(n);
    }
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let l = 0;
        while (levels[l].a[4 * ((y >> l) * levels[l].w + (x >> l)) + 3] === 0) l += 1;
        const j = 4 * ((y >> l) * levels[l].w + (x >> l));
        const a = levels[l].a;
        for (let c = 0; c < 3; c++) out[4 * (y * w + x) + c] = a[j + c] / a[j + 3];
        out[4 * (y * w + x) + 3] = 255;
      }
    }
    return new ImageData(out, w, h);
  };
  // Where every corner of the body is in each frame, in pixels of the cell, for how it moves to the next one.
  const corners = [];
  for (let k = 0; k < frames; k++) {
    pose(k);
    const all = new Float32Array(body.geometry.attributes.position.count * 3);
    let i = 0;
    seenAt((p) => { all[i] = p.x; all[i + 1] = p.y; all[i + 2] = p.z; i += 3; });
    corners.push(all);
  }
  const across = (all, i) => [((all[i] * 450) / (450 - all[i + 2])) * pixels, ((145 - all[i + 1]) * 450 * pixels) / (450 - all[i + 2])];
  let reach = 0;
  const moves = corners.map((now, k) => {
    const next = corners[(k + 1) % frames];
    const by = new Float32Array((now.length / 3) * 2);
    for (let i = 0; i < now.length / 3; i++) {
      const [a, b] = [across(now, 3 * i), across(next, 3 * i)];
      by[2 * i] = b[0] - a[0];
      by[2 * i + 1] = b[1] - a[1];
      reach = Math.max(reach, Math.abs(by[2 * i]), Math.abs(by[2 * i + 1]));
    }
    return by;
  });
  const shell = new T.BufferGeometry();
  shell.setAttribute('uv', body.geometry.attributes.uv);
  if (body.geometry.index) shell.setIndex(body.geometry.index);
  for (const g of body.geometry.groups) shell.addGroup(g.start, g.count, g.materialIndex);
  const ghost = new T.Mesh(shell, materials.map((m) => new T.ShaderMaterial({
    side: holes(m).side ?? T.FrontSide,
    uniforms: { uCut: { value: m.map }, uHoles: { value: Boolean(holes(m).alphaTest) }, uReach: { value: reach } },
    vertexShader: 'attribute vec2 by; varying vec2 vBy; varying vec2 vUv; void main() { vBy = by; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uCut; uniform bool uHoles; uniform float uReach; varying vec2 vBy; varying vec2 vUv; void main() { if (uHoles && texture2D(uCut, vUv).a < 0.35) discard; gl_FragColor = vec4(vBy / uReach * 0.498 + 0.502, 0.5, 1.0); }',
  })));
  ghost.frustumCulled = false;
  ghost.visible = false;
  scene.add(ghost);
  const rows = Math.ceil(frames / columns);
  // The frame whose outline is narrowest: legs passing and arms down, for one that stops.
  let narrowest = [Infinity, 0];
  const levels = new Float64Array(256); // how many of their pixels have each level
  const sheet = new OffscreenCanvas(wide * columns, high * rows * 2.5);
  const into = sheet.getContext('2d', { alpha: false });
  const marks = new OffscreenCanvas(wide * columns, high * rows);
  const mark = marks.getContext('2d', { alpha: false });
  into.fillStyle = 'rgb(128,128,128)';
  into.fillRect(0, 0, sheet.width, sheet.height);
  for (let k = 0; k < frames; k++) {
    pose(k);
    const [cx, cy] = [(k % columns) * wide, Math.floor(k / columns) * high];
    const own = shot(colour, 1);
    into.putImageData(carryOn(own), cx, cy);
    if (parts) {
      const found = shot(bare, 1);
      const white = new ImageData(found.w, found.h);
      for (let i = 0; i < found.w * found.h; i++) { const v = found.sum[4 * i] > 250 * found.full ? 255 : 0; white.data.set([v, v, v, 255], 4 * i); } // wholly skin
      mark.putImageData(white, cx, cy);
    }
    const cover = new ImageData(own.w, own.h);
    for (let i = 0; i < own.w * own.h; i++) { const g = (255 * own.sum[4 * i + 3]) / own.full; cover.data.set([g, g, g, 255], 4 * i); }
    into.putImageData(cover, cx, high * rows + cy);
    for (let i = 0; i < own.w * own.h; i++) {
      const [r, g, b, n] = own.sum.subarray(4 * i, 4 * i + 4);
      if (n > 0) levels[Math.min(255, Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) / n))] += n;
    }
    let [least, most] = [own.w, 0];
    for (let i = 0; i < own.w * own.h; i++) if (own.sum[4 * i + 3] > 0) { least = Math.min(least, i % own.w); most = Math.max(most, i % own.w); }
    if (most - least < narrowest[0]) narrowest = [most - least, k];
    const way2 = carryOn(shot(facing, 2));
    for (let i = 2; i < way2.data.length; i += 4) way2.data[i] = 128;
    into.putImageData(way2, cx / 2, high * rows * 2 + cy / 2);
    shell.setAttribute('position', new T.BufferAttribute(corners[k], 3));
    shell.setAttribute('by', new T.BufferAttribute(moves[k], 2));
    figure.visible = false;
    ghost.visible = true;
    into.putImageData(carryOn(shot(body.material, 2)), (wide * columns) / 2 + cx / 2, high * rows * 2 + cy / 2);
    figure.visible = true;
    ghost.visible = false;
  }
  renderer.dispose();
  // Dark clothes and hair are lifted, and light ones and skin are not, so that the mean level is EVEN: one in black before a white wall would be
  // a dark shape again. A point of linear luminance L is made 1 + tone * exp(-L / 0.08) times as bright.
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const encoded = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const all = levels.reduce((a, b) => a + b, 0);
  let tone = 0;
  const lifted = (l) => l * (1 + tone * Math.exp(-l / 0.08));
  while (tone < 3.45 && 255 * levels.reduce((sum, n, v) => sum + n * encoded(lifted(linear(v / 255))), 0) / all < even) tone += 0.05;
  const url = async (options, from2 = sheet) => {
    const bytes = new Uint8Array(await (await from2.convertToBlob(options)).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  };
  const part = (x) => Math.round(x * 10000) / 10000;
  return {
    webp: await url({ type: 'image/webp', quality }),
    png: png ? await url({ type: 'image/png' }) : null,
    parts: parts ? await url({ type: 'image/png' }, marks) : null,
    // Everything in cells: a cell is `cell` pixels; `feet` and `head` are the ground and the crown, from the top; `middle` the hips across.
    about: {
      cell: [wide, high], columns, frames, seconds: part(span), feet: part(top / (top - bottom)), head: part((top - 145 - (tall - 145)) / (top - bottom)), middle: part(((middle - left) * pixels) / wide), reach: part(reach / high), tone: part(tone),
      ...(walk ? { stride: part((stride * pixels) / high), still: narrowest[1] } : {}),
    },
    head,
  };
}

async function main() {
  const words = process.argv.slice(2);
  const option = (name) => { const i = words.indexOf(name); return i < 0 ? null : words.splice(i, 2)[1]; };
  const only = option('--only');
  const pngs = option('--frames');
  const parts = option('--parts');
  const [library, three, out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'scenes', 'people')] = words;
  if (!library || !three) throw new Error('node tools/people_sheets.mjs LIBRARY THREE [OUT] [--only NAME] [--frames FOLDER]');
  const kept = `${path.resolve(library)}.files`;
  fs.mkdirSync(kept, { recursive: true });
  fs.mkdirSync(out, { recursive: true });
  for (const folder of [pngs, parts]) if (folder) fs.mkdirSync(folder, { recursive: true });
  const git = (...a) => execFileSync('git', ['-C', library, ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const take = (file) => {
    const to = path.join(kept, path.basename(file));
    if (!fs.existsSync(to)) fs.writeFileSync(to, git('show', `HEAD:${file}`));
  };
  const jobs = [];
  for (const person of PEOPLE) {
    for (const kind of Object.keys(KINDS)) {
      const name = `${person.name}-${kind}`;
      if (!person[kind] || (only && !name.includes(only))) continue;
      const [move, turn] = [].concat(person[kind]);
      const files = git('ls-tree', '-r', '-z', '--name-only', 'HEAD', `${ADULTS}/${person.from}`).toString().split('\0');
      files.filter((f) => /_(color|normal|specular)\.tga$/.test(f) || f.endsWith(`/${person.from}.fbx`)).forEach(take);
      take(`${MOVES}${kind === 'walk' ? 'xy' : 'static'}/${move}.max.fbx`);
      jobs.push([name, { from: person.from, dyes: person.dyes, skin: person.skin, face: FACE, parts: Boolean(parts), move, kind, turn, loop: LOOP, even: EVEN, png: Boolean(pngs), ...KINDS[kind] }]);
    }
  }
  const server = http.createServer((req, res) => {
    const asked = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (asked === '/') {
      res.setHeader('content-type', 'text/html');
      res.end('<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>');
      return;
    }
    const file = asked.startsWith('/three/') ? path.join(three, asked.slice(7)) : path.join(kept, path.basename(asked));
    if (!fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  const browser = await chromium.launch();
  const sheets = {};
  try {
    const one = async ([name, job]) => {
      const page = await browser.newPage();
      page.on('pageerror', (e) => console.error(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      const made = await page.evaluate(drawSheet, job);
      const bytes = Buffer.from(made.webp, 'base64');
      fs.writeFileSync(path.join(out, `${name}.webp`), bytes);
      if (pngs) fs.writeFileSync(path.join(pngs, `${name}.png`), Buffer.from(made.png, 'base64'));
      if (parts) fs.writeFileSync(path.join(parts, `${name}.png`), Buffer.from(made.parts, 'base64'));
      sheets[name] = made.about;
      console.log(`${name}: ${bytes.length} bytes, ${JSON.stringify(made.about)}${made.head ? `, head turned ${made.head.join(' to ')} degrees` : ''}`);
      await page.close();
    };
    // Three at a time.
    const left = [...jobs];
    await Promise.all([0, 1, 2].map(async () => { while (left.length) await one(left.shift()); }));
  } finally {
    await browser.close();
    server.close();
  }
  if (!only) {
    const page = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'lib', 'people.js');
    const table = jobs.map(([name]) => [name, sheets[name]]).map(([name, about]) => `  '${name}': ${JSON.stringify(about)},\n`).join('');
    fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/(export const SHEETS = \{\n)[^]*?(\n?\};)/, (_, a) => `${a}${table}};`));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
