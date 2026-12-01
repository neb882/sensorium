import { createGpu, CannotDraw } from './lib/gpu.js';
import { createApi } from './lib/api.js';
import modules from './effects/index.js';

const status = document.getElementById('status');
const canvas = document.getElementById('picture');

async function start() {
  let gpu;
  try {
    gpu = createGpu(canvas);
  } catch (error) {
    if (!(error instanceof CannotDraw)) throw error;
    status.textContent = 'This browser cannot draw this page: it needs WebGL 2 with drawing into floating-point textures.';
    status.dataset.state = 'cannot-draw';
    return;
  }
  const effects = await (await fetch('effects.json')).json();
  const api = createApi({ effects, modules, gpu });
  window.sensorium = api.public;
  status.textContent = 'Ready.';
  status.dataset.state = 'ready';
}

start();
