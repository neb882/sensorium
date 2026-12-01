const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2');
const status = document.getElementById('status');
if (!gl || !gl.getExtension('EXT_color_buffer_float')) {
  status.textContent = 'This browser cannot draw the page: it needs WebGL 2 with floating-point drawing.';
  status.dataset.state = 'cannot-draw';
} else {
  status.textContent = 'Ready.';
  status.dataset.state = 'ready';
}
