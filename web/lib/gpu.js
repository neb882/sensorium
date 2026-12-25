// A thin layer over WebGL 2 for the effects: programs, textures and full-picture passes.
// An effect module is given this object (`gpu`) and nothing else of WebGL's state.
//
// Every texture holds one picture, one texel to a pixel. `texelFetch` reads one texel and is never filtered. `texture`
// reads between texels: of an 'rgba16f' texture it gives the mix of the four texels round the point, which the card works
// out in one read, and of the others the nearest texel. The formats: 'rgba8' (the uploaded picture and the read-back),
// 'rgba16f' (what is read between texels, and anything a half float holds well enough: 11 bits of each number),
// 'rgba32f' (a picture in linear light between the passes of one effect, places in pixels, very small numbers).

const FORMATS = {
  rgba8: (gl) => ({ internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE }),
  rgba16f: (gl) => ({ internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }),
  rgba32f: (gl) => ({ internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT }),
};

// One triangle that covers the picture. It needs no buffer: the corners come from the vertex's number.
const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

export class CannotDraw extends Error {}

/** The browser took the context away (WB-68), or gave it back since the session or clip that is asked to draw began. */
export class GraphicsLost extends Error {
  constructor() {
    super('the graphics were taken away by the browser or the device, so this was not drawn. Try again; a clip has to begin again from its first frame');
    this.name = 'GraphicsLost';
  }
}

function contextOf(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
  if (!gl) throw new CannotDraw('WebGL 2 is not available');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new CannotDraw('drawing into floating-point textures (EXT_color_buffer_float) is not available');
  return gl;
}

/**
 * The layer on `canvas`. A browser may take the context away and give it back (WB-68). The layer stays the same object through
 * that: what it kept is forgotten and made again as it is asked for, and `generation` goes up by one, so that a session or a
 * texture from before is told from one made since. `gl` and `canvas` are read afresh, since `restart` puts others in their place.
 */
export function createGpu(canvas) {
  let gl = contextOf(canvas);
  let generation = 0;
  let usable = true; // false where the browser gave the context back without the extension the page needs
  const lostListeners = [];
  const backListeners = [];

  const programs = new Map();
  const pool = [];
  let vertex = null;
  let frame = 0; // the number of the frame being drawn, or drawn last, on show or not
  let shown = -1; // and of the one on the visible canvas

  /** Whether the context is lost, or came back as one the page cannot draw with. */
  const isLost = () => !usable || gl.isContextLost();

  /** Throws where it is: nothing is made, read or said from the zeros and nulls a lost context gives. */
  function check() {
    if (isLost()) throw new GraphicsLost();
  }

  function onLost(event) {
    event.preventDefault(); // without this the browser never gives the context back
    for (const listener of lostListeners) listener();
  }

  /** A context that holds nothing yet is in use: what was made in the one before is forgotten. */
  function renew() {
    generation += 1;
    programs.clear();
    pool.length = 0;
    vertex = null;
    for (const listener of [...backListeners]) listener(); // a copy: one may take itself off
  }

  function onRestored() {
    usable = Boolean(gl.getExtension('EXT_color_buffer_float')); // an extension is asked for again in a restored context
    if (usable) renew(); // otherwise it stays as lost, and `restart` makes another
  }

  function listen(on) {
    const change = on ? 'addEventListener' : 'removeEventListener';
    canvas[change]('webglcontextlost', onLost);
    canvas[change]('webglcontextrestored', onRestored);
  }
  listen(true);

  /** Puts a new canvas with a new context in the place of one whose context is lost. False, with nothing changed, where the browser refuses. */
  function restart() {
    if (!isLost()) return true;
    const fresh = canvas.cloneNode(false);
    let next;
    try {
      next = contextOf(fresh);
    } catch {
      return false;
    }
    listen(false); // the old context may still come back, to a canvas nobody sees
    canvas.replaceWith(fresh);
    canvas = fresh;
    gl = next;
    usable = true;
    listen(true);
    renew();
    return true;
  }

  /** The longest side of a picture this browser's graphics can hold, in pixels. */
  function limit() {
    const most = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    check(); // a lost context gives null
    return most;
  }

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      check();
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`a shader did not compile: ${log}`);
    }
    return shader;
  }

  /** A program from a fragment shader's body (the version line and precision are added). Cached by `key`. */
  function program(key, fragmentBody) {
    let found = programs.get(key);
    if (found) return found;
    check();
    vertex ??= compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, HEADER + fragmentBody);
    const handle = gl.createProgram();
    gl.attachShader(handle, vertex);
    gl.attachShader(handle, fragment);
    gl.linkProgram(handle);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      check();
      const log = gl.getProgramInfoLog(handle);
      gl.deleteProgram(handle);
      throw new Error(`a shader program did not link: ${log}`);
    }
    const uniforms = new Map();
    const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(handle, i);
      if (!info) check(); // lost since the link
      uniforms.set(info.name, { location: gl.getUniformLocation(handle, info.name), type: info.type });
    }
    check(); // a lost context counts no uniforms
    found = { handle, uniforms };
    programs.set(key, found);
    return found;
  }

  function setUniform(prog, name, value) {
    const found = prog.uniforms.get(name);
    if (!found) return; // a uniform the compiler dropped because the shader does not use it
    const v = Array.isArray(value) ? value : [value];
    switch (found.type) {
      case gl.FLOAT: gl.uniform1f(found.location, v[0]); break;
      case gl.FLOAT_VEC2: gl.uniform2f(found.location, v[0], v[1]); break;
      case gl.FLOAT_VEC3: gl.uniform3f(found.location, v[0], v[1], v[2]); break;
      case gl.FLOAT_VEC4: gl.uniform4f(found.location, v[0], v[1], v[2], v[3]); break;
      case gl.INT:
      case gl.SAMPLER_2D: gl.uniform1i(found.location, v[0]); break;
      case gl.INT_VEC2: gl.uniform2i(found.location, v[0], v[1]); break;
      case gl.BOOL: gl.uniform1i(found.location, v[0] ? 1 : 0); break;
      default: throw new Error(`uniform ${name} has a type this layer does not set (${found.type})`);
    }
  }

  function create(width, height, format) {
    check();
    const spec = FORMATS[format](gl);
    const handle = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, handle);
    gl.texStorage2D(gl.TEXTURE_2D, 1, spec.internal, width, height);
    // A 32-bit float texture cannot be filtered without an extension that phones lack. A half float one always can.
    const filter = format === 'rgba16f' ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { handle, framebuffer: null, width, height, format, spec, generation };
  }

  /** A texture of this size and format, from the pool if one is free. Give it back with `release`. */
  function acquire(width, height, format) {
    const index = pool.findIndex((t) => t.width === width && t.height === height && t.format === format);
    return index >= 0 ? pool.splice(index, 1)[0] : create(width, height, format);
  }

  function release(texture) {
    if (texture && texture.generation === generation && !pool.includes(texture)) pool.push(texture); // one from a lost context is gone
  }

  function destroy(texture) {
    if (texture.framebuffer) gl.deleteFramebuffer(texture.framebuffer);
    gl.deleteTexture(texture.handle);
  }

  /** Deletes the pool's textures. A texture that an effect still holds is not touched. */
  function trim() {
    for (const texture of pool.splice(0)) destroy(texture);
  }

  /** The texture's pixels set from raw RGBA bytes, with nothing done to them on the way in. */
  function upload(texture, width, height, bytes) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, texture.handle);
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, view);
  }

  /**
   * Draws the whole picture once with a fragment shader. `inputs` maps sampler names to textures, `uniforms`
   * maps names to numbers or arrays of them, and `target` is a texture, or null for the visible canvas. With `input` it is the
   * input that goes there, for a while and over the frame on show, which stays the one on show.
   */
  function pass({ program: prog, inputs = {}, uniforms = {}, target, input = false }) {
    if (target) {
      if (!target.framebuffer) {
        target.framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.handle, 0);
        const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        if (status !== gl.FRAMEBUFFER_COMPLETE) check();
        if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`a framebuffer is not complete (${status})`);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.viewport(0, 0, target.width, target.height);
    } else {
      if (!input) shown = frame;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.disable(gl.BLEND);
    gl.useProgram(prog.handle);
    let unit = 0;
    for (const [name, texture] of Object.entries(inputs)) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture.handle);
      setUniform(prog, name, unit);
      unit += 1;
    }
    for (const [name, value] of Object.entries(uniforms)) setUniform(prog, name, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** The 8-bit texture's pixels as RGBA bytes, the first row being the top of the picture. */
  function readback(texture) {
    if (!texture.framebuffer) throw new Error('only a texture that has been drawn into can be read back');
    const out = new Uint8Array(texture.width * texture.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, texture.framebuffer);
    gl.readPixels(0, 0, texture.width, texture.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
    check();
    return out;
  }

  /** The 32-bit float texture's texels as RGBA floats, the first row being row 0 of the texture. */
  function readFloats(texture) {
    if (!texture.framebuffer) throw new Error('only a texture that has been drawn into can be read back');
    const out = new Float32Array(texture.width * texture.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, texture.framebuffer);
    gl.readPixels(0, 0, texture.width, texture.height, gl.RGBA, gl.FLOAT, out);
    check();
    return out;
  }

  /** Reads one pixel of a drawn texture: it waits for the work that draws into it, and moves nothing else. */
  function readPixel(texture) {
    const out = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, texture.framebuffer);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    check();
    return out;
  }

  function finish() {
    gl.finish();
  }

  return {
    get gl() { return gl; },
    get canvas() { return canvas; },
    get generation() { return generation; },
    get lost() { return isLost(); },
    /** A frame begins (FX-93): `frame` is its number, and `shown` the number of the one on the visible canvas, so that what the frame on show was drawn with can be kept (lib/people.js). */
    begin() { frame += 1; },
    /** No frame is on show any more: what drew it is done with (`clip` of api.js). */
    leave() { shown = -1; },
    get frame() { return frame; },
    get shown() { return shown; },
    onLost: (listener) => lostListeners.push(listener),
    /** `listener` is called each time a context, the old one or a new one, can be drawn with again. Returns a function that takes it off. */
    onBack(listener) {
      backListeners.push(listener);
      return () => { const at = backListeners.indexOf(listener); if (at >= 0) backListeners.splice(at, 1); };
    },
    restart,
    limit,
    program, pass, acquire, release, trim, create, upload, readback, readPixel, readFloats, finish,
  };
}
