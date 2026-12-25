// Makes the pictures of ordinary things that the page sets in a scene (FX-99): node tools/thing_sheets.mjs MODELS THREE [OUT] [--only NAME] [--frames FOLDER]
//
// What it needs, none of it on the project's own lists:
// - MODELS: a folder outside the repository with one folder a model, each holding what its site gives (web/scenes/SOURCES.md has the
//   addresses): NAME/NAME.gltf, its .bin and textures/, of Poly Haven's `2k` glTF, whose main file the site names
//   NAME_2k.gltf: it is renamed;
// - THREE: the folder of the npm package `three` (0.180 or later), for its GLTFLoader. It runs in Playwright's Chromium, with no Blender.
//
// It writes into OUT (web/scenes/things by default) one opaque WebP a view, and prints its row of the table THINGS of web/lib/things.js.
// --frames writes a PNG of each as well, before WebP.
//
// A picture is laid out as a sheet of people is (tools/people_sheets.mjs), with one frame: colour with no light on it, under it the cover,
// and under both, side by side at half the size, the facing and what is a person's moving. A thing does not move, so that part holds
// how open to the light it is: red, on the thing itself, how much of the light round it reaches each point (255 all of it); green, on the
// floor, how much of the light the thing keeps from it (0 none). Both are worked out from the shape alone, for light from all over the upper half.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

/**
 * The views. `turn` is how far each is turned from facing the viewer, in degrees, `tall` the height in metres it is brought to (the model's own
 * where there is none), `parts` the nodes of the model that are used, each with where it is moved to and how far it is turned, `high` the picture's
 * height in pixels. `paint` are places in its colour picture that are painted over with what is beside them, [from across, from down, to across, to down] in parts of it, and
 * `dull` a colour, as sRGB, that takes the place of what is grey and light in the colour picture: the chair's zip was a thin pale line down its back.
 */
export const VIEWS = [
  { name: 'chair-behind', model: 'dining_chair_02/dining_chair_02.gltf', turn: 172, tall: 0.9, high: 704, dull: [38, 26, 21] },
  { name: 'chair-turned', model: 'dining_chair_02/dining_chair_02.gltf', turn: 138, tall: 0.9, high: 704, dull: [38, 26, 21] },
  { name: 'boots', model: 'rubber_boots/rubber_boots.gltf', turn: 38, tall: 0.3, high: 448, paint: [[0.435, 0.046, 0.491, 0.071], [0.631, 0.389, 0.688, 0.414]], parts: { rubber_boots_dirty_l: [0.07, 0.01, 4], rubber_boots_dirt_r: [-0.07, -0.015, -9] } },
  { name: 'plant', model: 'potted_plant_04/potted_plant_04.gltf', turn: 20, high: 448 },
  { name: 'rat', model: 'street_rat/street_rat.gltf', turn: 65, tall: 0.078, high: 320 },
];

/** The camera: the eyes of somebody standing, and how far off the thing is, in metres. */
const EYES = 1.59;
const AWAY = 3;

/** The mean level, of 255, that a dark thing is lifted towards by the page (`tone`). Guessed. */
const EVEN = 66;

/** Drawn in the browser: one view, as { webp, png, about }. */
async function drawView({ model, turn, tall, high, parts, paint = [], dull = null, eyes, away, even, png, quality }) {
  const T = await import('three');
  const { GLTFLoader } = await import('/three/examples/jsm/loaders/GLTFLoader.js');
  const { scene: loaded } = await new GLTFLoader().loadAsync(`/files/${model}`);
  loaded.updateMatrixWorld(true);
  // One mesh a piece, with its place worked into its points.
  const pieces = [];
  loaded.traverse((o) => {
    if (!o.isMesh) return;
    const part = parts ? parts[o.name] ?? parts[o.parent?.name] : [0, 0, 0];
    if (!part) return;
    const geometry = o.geometry.clone();
    if (parts) {
      const [x, z, by] = part;
      geometry.applyMatrix4(new T.Matrix4().makeRotationY((by * Math.PI) / 180).setPosition(x, 0, z));
    } else geometry.applyMatrix4(o.matrixWorld);
    pieces.push({ geometry, from: o.material });
  });
  const box = new T.Box3();
  for (const { geometry } of pieces) { geometry.computeBoundingBox(); box.union(geometry.boundingBox); }
  const scale = tall ? tall / (box.max.y - box.min.y) : 1;
  const middle = box.getCenter(new T.Vector3());
  const stand = new T.Matrix4().makeRotationY((turn * Math.PI) / 180).multiply(new T.Matrix4().makeScale(scale, scale, scale)).multiply(new T.Matrix4().makeTranslation(-middle.x, -box.min.y, -middle.z));
  for (const { geometry } of pieces) geometry.applyMatrix4(stand);

  // Where it is over the picture, and how far its shadow goes: `across` and `up` in metres at its own distance.
  const v = new T.Vector3();
  const seen = [Infinity, Infinity, -Infinity, -Infinity];
  const size = new T.Box3();
  for (const { geometry } of pieces) {
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i);
      size.expandByPoint(v);
      const near = away / (away - v.z);
      const [x, y] = [v.x * near, eyes + (v.y - eyes) * near];
      seen[0] = Math.min(seen[0], x); seen[1] = Math.min(seen[1], y); seen[2] = Math.max(seen[2], x); seen[3] = Math.max(seen[3], y);
    }
  }
  const height = size.max.y;
  const reach = 0.45 * Math.min(height, 0.5); // how far over the floor the shadow is kept
  const low = Math.min(seen[1], eyes - (eyes * away) / (away - size.max.z)) - 0.5 * reach;
  const [left, bottom, right, top] = [seen[0] - reach, low, seen[2] + reach, seen[3] + 0.02 * height];
  const pixels = high / (top - bottom);
  const wide = 4 * Math.ceil(((right - left) * pixels) / 4);
  const camera = new T.PerspectiveCamera(10, 1, 0.5, 20);
  camera.position.set(0, eyes, away);
  camera.updateMatrixWorld(true);
  const near = 0.5 / away;
  camera.projectionMatrix.makePerspective(left * near, (left + wide / pixels) * near, (top - eyes) * near, (bottom - eyes) * near, 0.5, 20);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  const fine = 4;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(wide * fine, high * fine);
  renderer.setClearColor(0, 0);
  const gl = renderer.getContext();
  const scene = new T.Scene();
  const meshes = pieces.map(({ geometry, from }) => {
    const mesh = new T.Mesh(geometry);
    mesh.frustumCulled = false;
    mesh.userData.from = from;
    scene.add(mesh);
    return mesh;
  });
  const floor = new T.Mesh(new T.PlaneGeometry(12, 12).rotateX(-Math.PI / 2));
  floor.position.y = -0.0005;
  scene.add(floor);

  // The colour pictures, with what is to be painted over painted: each row of a place goes from what is left of it to what is right of it.
  const paintOver = (map) => {
    const { width, height: rows } = map.image;
    const canvas = new OffscreenCanvas(width, rows);
    const c = canvas.getContext('2d');
    c.drawImage(map.image, 0, 0);
    for (const [a, b, d, e] of paint) {
      const [x0, y0, x1, y1] = [a * width, b * rows, d * width, e * rows].map(Math.round);
      const beside = 24;
      const l = c.getImageData(x0 - beside, y0, beside, y1 - y0).data;
      const all = c.getImageData(x0, y0, x1 - x0, y1 - y0);
      const r = c.getImageData(x1, y0, beside, y1 - y0).data;
      for (let y = 0; y < y1 - y0; y++) for (let x = 0; x < x1 - x0; x++) for (let k = 0; k < 3; k++) {
        const t = (x + 0.5) / (x1 - x0);
        const mirror = (n) => { const m = n % (2 * beside); return m < beside ? m : 2 * beside - 1 - m; };
        const p = l[4 * (y * beside + beside - 1 - mirror(x)) + k], q = r[4 * (y * beside + mirror(x1 - x0 - 1 - x)) + k];
        all.data[4 * (y * (x1 - x0) + x) + k] = p + (q - p) * t * t * (3 - 2 * t);
      }
      c.putImageData(all, x0, y0);
    }
    if (dull && map.colorSpace === T.SRGBColorSpace) { // not the facing
      const all = c.getImageData(0, 0, width, rows);
      for (let i = 0; i < all.data.length; i += 4) {
        const [r, g, b] = all.data.subarray(i, i + 3);
        if (Math.max(r, g, b) > 45 && Math.max(r, g, b) - Math.min(r, g, b) < 12) all.data.set(dull, i);
      }
      c.putImageData(all, 0, 0);
    }
    const made = map.clone();
    made.image = canvas;
    made.needsUpdate = true;
    return made;
  };
  const maps = new Map();
  const mapOf = (map) => { if (!maps.has(map)) { const m = paint.length || dull ? paintOver(map) : map; m.anisotropy = 8; maps.set(map, m); } return maps.get(map); };

  // How open each point is: seen from many sides at once, from straight above to the level of the floor, as shadows are drawn. Uniform over the
  // half round, each side weighed by how squarely it falls on the point.
  const SIDES = 192;
  const SHADOW = 1024;
  const around = 1.05 * Math.hypot(size.max.x - size.min.x, height, size.max.z - size.min.z) / 2 + reach;
  const centre = new T.Vector3((size.min.x + size.max.x) / 2, height / 2, (size.min.z + size.max.z) / 2);
  const depth = new T.WebGLRenderTarget(SHADOW, SHADOW, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const whole = new T.WebGLRenderTarget(wide * fine / 2, high * fine / 2, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const deep = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float vZ; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vZ = gl_Position.z; }', fragmentShader: 'varying float vZ; void main() { gl_FragColor = vec4(vZ, 0.0, 0.0, 1.0); }' });
  const open = new T.ShaderMaterial({
    side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, depthFunc: T.LessEqualDepth, transparent: true,
    uniforms: { uDepth: { value: depth.texture }, uTo: { value: new T.Matrix4() }, uSide: { value: new T.Vector3() }, uBias: { value: 0.006 * around }, uOff: { value: 0.004 * around } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uDepth; uniform mat4 uTo; uniform vec3 uSide; uniform float uBias; uniform float uOff; varying vec3 vP; varying vec3 vN;
      void main() {
        vec3 n = normalize(vN);
        if (dot(n, cameraPosition - vP) < 0.0) n = -n;
        float w = max(dot(n, uSide), 0.0);
        vec4 at = uTo * vec4(vP + n * uOff, 1.0);
        float d = texture2D(uDepth, at.xy * 0.5 + 0.5).r;
        gl_FragColor = vec4(w * step(at.z, d + uBias), w, 0.0, 1.0);
      }`,
  });
  const put = (material) => { for (const m of meshes) m.material = material; };
  const light = new T.OrthographicCamera(-around, around, around, -around, -2 * around, 2 * around);
  const first = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false });
  renderer.autoClear = false;
  renderer.setRenderTarget(whole);
  renderer.setClearColor(0, 0);
  renderer.clear();
  put(first); floor.material = first;
  renderer.render(scene, camera);
  for (let i = 0; i < SIDES; i++) {
    const up = (i + 0.5) / SIDES;
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const flat = Math.sqrt(1 - up * up);
    const side = new T.Vector3(flat * Math.cos(angle), up, flat * Math.sin(angle));
    light.position.copy(centre);
    light.lookAt(v.copy(centre).sub(side));
    light.updateMatrixWorld(true);
    floor.visible = false;
    put(deep);
    renderer.setRenderTarget(depth);
    renderer.setClearColor(new T.Color(1e3, 0, 0), 1);
    renderer.clear();
    renderer.render(scene, light);
    open.uniforms.uTo.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
    open.uniforms.uSide.value.copy(side);
    // Depths are kept in the light's own units, -1 to 1 over four times \`around\`.
    open.uniforms.uBias.value = 0.006 / 2;
    put(open); floor.material = open; floor.visible = true;
    renderer.setRenderTarget(whole);
    renderer.render(scene, camera);
  }
  const [hw, hh] = [wide * fine / 2, high * fine / 2];
  const all = new Float32Array(4 * hw * hh);
  renderer.readRenderTargetPixels(whole, 0, 0, hw, hh, all);
  renderer.setRenderTarget(null);
  renderer.setClearColor(0, 0);
  renderer.autoClear = true;
  // The floor with nothing hidden by the thing in front of it: its shadow, worked out again without the thing drawn over it.
  floor.visible = false;

  const raw = new Uint8Array(wide * fine * high * fine * 4);
  const shot = (makes, by) => {
    for (const m of meshes) m.material = makes(m.userData.from);
    renderer.render(scene, camera);
    gl.readPixels(0, 0, wide * fine, high * fine, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    const [w, h] = [wide / by, high / by];
    const step = fine * by;
    const sum = new Float32Array(w * h * 4);
    for (let y = 0; y < high * fine; y++) for (let x = 0; x < wide * fine; x++) {
      const i = 4 * (y * wide * fine + x);
      if (raw[i + 3] === 0) continue;
      const o = 4 * ((h - 1 - Math.floor(y / step)) * w + Math.floor(x / step));
      for (let k = 0; k < 3; k++) sum[o + k] += raw[i + k];
      sum[o + 3] += 1;
    }
    return { w, h, sum, full: step * step };
  };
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
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let l = 0;
      while (levels[l].a[4 * ((y >> l) * levels[l].w + (x >> l)) + 3] === 0) l += 1;
      const j = 4 * ((y >> l) * levels[l].w + (x >> l));
      for (let c = 0; c < 3; c++) out[4 * (y * w + x) + c] = levels[l].a[j + c] / levels[l].a[j + 3];
      out[4 * (y * w + x) + 3] = 255;
    }
    return new ImageData(out, w, h);
  };
  const colour = shot((m) => new T.MeshBasicMaterial({ map: mapOf(m.map), side: T.DoubleSide, color: 0xffffff }), 1);
  const facing = shot((m) => new T.MeshNormalMaterial({ normalMap: m.normalMap ? mapOf(m.normalMap) : null, side: T.DoubleSide }), 2);
  const sheet = new OffscreenCanvas(wide, high * 2.5);
  const into = sheet.getContext('2d', { alpha: false });
  into.putImageData(carryOn(colour), 0, 0);
  const cover = new ImageData(wide, high);
  for (let i = 0; i < wide * high; i++) { const g = (255 * colour.sum[4 * i + 3]) / colour.full; cover.data.set([g, g, g, 255], 4 * i); }
  into.putImageData(cover, 0, high);
  const ways = carryOn(facing);
  for (let i = 2; i < ways.data.length; i += 4) ways.data[i] = 128;
  into.putImageData(ways, 0, 2 * high);
  // On the thing and on the floor apart, so that neither runs over into the other; the second and the first number of `all` are what could and what does come.
  const [w2, h2] = [wide / 2, high / 2];
  const own = { w: w2, h: h2, sum: new Float32Array(4 * w2 * h2) };
  const under = { w: w2, h: h2, sum: new Float32Array(4 * w2 * h2) };
  const inside = new Uint8Array(wide * fine * high * fine);
  for (let i = 0; i < inside.length; i++) inside[i] = raw[4 * i + 3] ? 1 : 0;
  const s = fine; // `all` is at half of the fine size, and this part at half of the picture's
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
    const i = 4 * (y * hw + x);
    if (all[i + 1] <= 0) continue;
    const share = (255 * all[i]) / all[i + 1];
    const on = inside[(2 * y) * wide * fine + 2 * x] + inside[(2 * y + 1) * wide * fine + 2 * x + 1];
    if (on === 1) continue;
    const to = on ? own : under;
    const o = 4 * ((h2 - 1 - Math.floor(y / s)) * w2 + Math.floor(x / s));
    to.sum[o] += share; to.sum[o + 1] += share; to.sum[o + 2] += share; to.sum[o + 3] += 1;
  }
  const [a, b] = [carryOn(own), carryOn(under)];
  const openness = new ImageData(w2, h2);
  for (let i = 0; i < w2 * h2; i++) openness.data.set([a.data[4 * i], 255 - b.data[4 * i], 128, 255], 4 * i);
  into.putImageData(openness, w2, 2 * high);
  renderer.dispose();
  const url = async (options) => {
    const bytes = new Uint8Array(await (await sheet.convertToBlob(options)).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  };
  // Dark things are lifted and light ones are not, as dark clothes are (tools/people_sheets.mjs): a point of linear luminance L is made
  // 1 + tone * exp(-L / 0.08) times as bright, so that the mean level is EVEN, or as near it as that goes.
  const linear = (l) => (l <= 0.04045 ? l / 12.92 : ((l + 0.055) / 1.055) ** 2.4);
  const encoded = (l) => (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
  const levels = new Float64Array(256);
  let filled = 0;
  for (let i = 0; i < wide * high; i++) {
    const [r, g, b, n] = colour.sum.subarray(4 * i, 4 * i + 4);
    if (n > 0) { levels[Math.min(255, Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) / n))] += n; filled += n; }
  }
  let tone = 0;
  const lifted = (l) => l * (1 + tone * Math.exp(-l / 0.08));
  while (tone < 3.45 && 255 * levels.reduce((sum, n, k) => sum + n * encoded(lifted(linear(k / 255))), 0) / filled < even) tone += 0.05;
  const part = (x) => Math.round(x * 10000) / 10000;
  return {
    webp: await url({ type: 'image/webp', quality }),
    png: png ? await url({ type: 'image/png' }) : null,
    // Everything in cells, as in SHEETS: `feet` the ground under its middle and `head` its top as seen, `middle` its middle across; `metres` how tall it is
    // from the one to the other at its own distance; `sides` how far it reaches to the left and the right of its middle, and `under` how far below `feet` its lowest point is, in parts of that height.
    about: {
      cell: [wide, high], columns: 1, frames: 1, feet: part(top / (top - bottom)), head: part((top - seen[3]) / (top - bottom)), middle: part((-left * pixels) / wide),
      metres: part(seen[3]), tone: part(tone), sides: [part(-seen[0] / seen[3]), part(seen[2] / seen[3])], under: part(-seen[1] / seen[3]),
    },
  };
}

async function main() {
  const words = process.argv.slice(2);
  const option = (name) => { const i = words.indexOf(name); return i < 0 ? null : words.splice(i, 2)[1]; };
  const only = option('--only');
  const pngs = option('--frames');
  const [models, three, out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'scenes', 'things')] = words;
  if (!models || !three) throw new Error('node tools/thing_sheets.mjs MODELS THREE [OUT] [--only NAME] [--frames FOLDER]');
  for (const folder of [out, pngs]) if (folder) fs.mkdirSync(folder, { recursive: true });
  const server = http.createServer((req, res) => {
    const asked = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (asked === '/') {
      res.setHeader('content-type', 'text/html');
      res.end('<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>');
      return;
    }
    const [root, rest] = asked.startsWith('/three/') ? [three, asked.slice(7)] : [models, asked.slice(7)];
    const file = path.resolve(root, rest);
    if (!file.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  const browser = await chromium.launch();
  let sum = 0;
  const rows = {};
  try {
    const one = async (view) => {
      const page = await browser.newPage();
      page.on('pageerror', (e) => console.error(e.message));
      page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('>')) console.error(m.text()); });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      const made = await page.evaluate(drawView, { quality: 0.8, ...view, eyes: EYES, away: AWAY, even: EVEN, png: Boolean(pngs) });
      const bytes = Buffer.from(made.webp, 'base64');
      sum += bytes.length;
      fs.writeFileSync(path.join(out, `${view.name}.webp`), bytes);
      if (pngs) fs.writeFileSync(path.join(pngs, `${view.name}.png`), Buffer.from(made.png, 'base64'));
      rows[view.name] = `  '${view.name}': ${JSON.stringify(made.about)}, // ${bytes.length} bytes`;
      await page.close();
    };
    // Three at a time.
    const left = VIEWS.filter((view) => !only || view.name.includes(only));
    const names = left.map((view) => view.name);
    await Promise.all([0, 1, 2].map(async () => { while (left.length) await one(left.shift()); }));
    for (const name of names) console.log(rows[name]);
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`${sum} bytes in all`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
