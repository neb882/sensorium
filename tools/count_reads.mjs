// How many times a frame of a profile reads its textures, for each pixel, by effect and by shader. It is exact and the same on
// every machine, so it says what a change saves where no graphics card is at hand.
//   node tools/count_reads.mjs PICTURE [--profile web/profiles/lsd-draft.json] [--level 1] [--size 640x360] [--seconds 14] [--time yes]
// Each shader is run a second time with its reads counted (`texelFetch` and `texture`). `--time yes` measures milliseconds in its
// place, each effect waited for: where the drawing is done in software, only how two effects compare says anything. A tool, not a test.
import fs from 'node:fs';
import { launch, serve, openPage } from '../web/tests/support.mjs';
import { ready } from '../web/tests/pagetools.mjs';

const [picture, ...rest] = process.argv.slice(2);
const given = { profile: 'web/profiles/lsd-draft.json', level: '1', size: '640x360', seconds: '14', time: 'no' };
for (let i = 0; i < rest.length; i += 2) given[rest[i].replace(/^--/, '')] = rest[i + 1];
if (!picture) throw new Error('node tools/count_reads.mjs PICTURE [--profile P.json] [--level 1] [--size 640x360] [--seconds 14] [--time yes]');
const [W, H] = given.size.split('x').map(Number);
const site = await serve();
const browser = await launch();
try {
  const { page } = await openPage(browser, site);
  page.setDefaultTimeout(240000);
  await ready(page);
  const out = await page.evaluate(async ({ data, profile, level, W, H, timed, seconds }) => {
    const [{ createGpu }, R, P, { prototypeEntries }, { default: modules }] = await Promise.all([
      import('./lib/gpu.js'), import('./lib/render.js'), import('./lib/profile.js'), import('./lib/prototypes.js'), import('./effects/index.js')]);
    const effects = await (await fetch('effects.json')).json();
    const map = new Map(modules.map((m) => [m.name, m]));
    const parsed = P.parseProfile(profile, [...effects, ...prototypeEntries(modules, effects)], (n) => map.has(n), null, null);
    const gpu = createGpu(document.createElement('canvas'));
    const { gl } = gpu;
    const image = new Image();
    image.src = data;
    await image.decode();
    // Four frames of the picture sliding a little, so that what follows the camera has something to follow. The last is counted.
    const frames = [0, 1, 2, 3].map((k) => {
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const scale = Math.max(W / image.width, H / image.height) * 1.06;
      context.drawImage(image, -k * 2 * W / 640, -k * W / 640, image.width * scale, image.height * scale);
      return context.getImageData(0, 0, W, H);
    });
    let where = 'the page itself', on = false, inner = false, bytes = 0;
    const byEffect = {}, byShader = {}, failed = [];
    const row = (table, key) => (table[key] ??= { passes: 0, pixels: 0, reads: 0, ms: 0 });
    const store = gl.texStorage2D.bind(gl);
    gl.texStorage2D = (t, l, f, w, h) => { bytes += w * h * (f === gl.RGBA32F ? 16 : f === gl.RGBA16F ? 8 : 4); return store(t, l, f, w, h); };
    const makeProgram = gpu.program, drawPass = gpu.pass, sources = new Map(), counters = new Map();
    gpu.program = (key, body) => { const program = makeProgram(key, body); sources.set(program, { key, body }); return program; };
    const counterOf = (program) => {
      if (counters.has(program)) return counters.get(program);
      const { key, body } = sources.get(program) ?? {};
      let counter = null;
      if (body) {
        const name = body.match(/out\s+(?:highp\s+)?vec4\s+(\w+)\s*;/)?.[1] ?? 'outColour';
        const head = 'float reads_ = 0.0;\n#define texelFetch(a, b, c) (reads_ += 1.0, texelFetch(a, b, c))\n#define texture(a, b) (reads_ += 1.0, texture(a, b))\n';
        try {
          counter = makeProgram(`count:${key}`, `${head}${body.replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'void counted_()')}\nvoid main() { counted_(); ${name} = vec4(reads_, 0.0, 0.0, 1.0); }`);
        } catch (error) { failed.push(`${key}: ${String(error).slice(0, 160)}`); }
      }
      counters.set(program, counter);
      return counter;
    };
    gpu.pass = (pass) => {
      if (!on || inner) return drawPass(pass);
      const width = pass.target?.width ?? gl.canvas.width, height = pass.target?.height ?? gl.canvas.height;
      let reads = 0;
      const counter = timed ? null : counterOf(pass.program);
      if (counter) {
        inner = true;
        const target = gpu.acquire(width, height, 'rgba32f');
        drawPass({ ...pass, program: counter, target });
        const found = gpu.readFloats(target);
        gpu.release(target);
        for (let i = 0; i < found.length; i += 4) reads += found[i];
        inner = false;
      }
      for (const one of [row(byEffect, where), row(byShader, `${where}: ${sources.get(pass.program)?.key}`)]) { one.passes += 1; one.pixels += width * height; one.reads += reads; }
      return drawPass(pass);
    };
    // Reading a pixel back is what waits for the drawing. The type has to be the one the bound texture takes, or nothing is read.
    const settle = () => {
      const type = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.getParameter(gl.FRAMEBUFFER_BINDING) && type !== gl.UNSIGNED_BYTE ? gl.FLOAT : gl.UNSIGNED_BYTE,
        gl.getParameter(gl.FRAMEBUFFER_BINDING) && type !== gl.UNSIGNED_BYTE ? new Float32Array(4) : new Uint8Array(4));
      const wrong = gl.getError();
      if (wrong) failed.push(`a wait did not read: ${wrong}`);
    };
    const made = new Map();
    const watched = (name) => {
      if (!made.has(name)) made.set(name, { ...map.get(name), create(...given) {
        const instance = map.get(name).create(...given), outer = Object.create(instance);
        for (const step of ['apply', 'observe']) if (instance[step]) outer[step] = (input) => {
          const before = where;
          where = name;
          if (timed) settle();
          const from = performance.now();
          const result = instance[step](input);
          if (timed && on) { settle(); row(byEffect, name).ms += performance.now() - from; }
          where = before;
          return result;
        };
        outer.dispose = () => instance.dispose?.();
        return outer;
      } });
      return made.get(name);
    };
    // What the effects load, or the stand-ins would be counted: the people's pictures and the photographs.
    const holds = [...parsed.effects, ...(parsed.closed?.effects ?? [])].map((use) => map.get(use.effect.name));
    await Promise.all(holds.map((module) => module?.ready?.()));
    const session = new R.Session(R.createRenderer(gpu, watched), W, H, parsed.effects.map((use) => use.effect), [], parsed.closed ?? null, 0);
    frames.forEach((frame, k) => {
      on = k === frames.length - 1;
      const at = seconds + k / 24;
      session.frame(frame, P.profileValues(parsed, level, {}, at), { index: k, seconds: at, repeat: false, sinceTop: 2, topLasts: 10 }, {
        blocks: true, read: false, closedValues: parsed.closed ? P.closedValues(parsed, level, at) : null, light: P.closedLight(parsed, level), intensity: level });
      settle();
    });
    return { byEffect, byShader, failed, bytes };
  }, {
    data: `data:image/${picture.endsWith('.png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(picture).toString('base64')}`,
    profile: JSON.parse(fs.readFileSync(given.profile, 'utf8')), level: Number(given.level), W, H, timed: given.time === 'yes', seconds: Number(given.seconds),
  });
  const timed = given.time === 'yes';
  const line = (name, one) => console.log(`${name.padEnd(70)} passes ${String(one.passes).padStart(4)}  whole frames ${(one.pixels / W / H).toFixed(2).padStart(6)}  ${timed ? `ms ${one.ms.toFixed(1)}` : `reads a pixel ${(one.reads / W / H).toFixed(1).padStart(7)}`}`);
  const rows = Object.entries(out.byEffect);
  console.log(`${given.profile} at ${given.level}, ${given.size}, second ${given.seconds}; textures made: ${(out.bytes / 1e6).toFixed(1)} MB${timed ? '' : ', the counting\'s own among them'}`);
  for (const [name, one] of rows) line(name, one);
  line('in all', rows.reduce((sum, [, one]) => ({ passes: sum.passes + one.passes, pixels: sum.pixels + one.pixels, reads: sum.reads + one.reads, ms: sum.ms + one.ms }), { passes: 0, pixels: 0, reads: 0, ms: 0 }));
  if (!timed) { console.log('\nthe dearest shaders'); for (const [name, one] of Object.entries(out.byShader).sort((a, b) => b[1].reads - a[1].reads).slice(0, 16)) line(`  ${name}`, one); }
  if (out.failed.length) console.log(`not counted: ${out.failed.join('\n')}`);
} finally {
  await browser.close();
  await site.close();
}
