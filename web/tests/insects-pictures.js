// Pictures of skies and of walls for `insects`' tests (insects-ground.test.mjs): { name: [the height the sky ends at, or 0 for a
// room, paint(g, photos)] } at W by H. Crops of the scenes of web/scenes/ (SOURCES.md there), and skies and walls painted here.
export const pictures = (W, H) => { const grad = (g, stops, y0 = 0, y1 = H, x0 = 0, x1 = 0) => { const l = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([a, c]) => l.addColorStop(a, c)); g.fillStyle = l; g.fillRect(0, Math.max(0, x1 ? 0 : y0), W, x1 ? H : y1 - y0); };
  const rough = (g, y, base, amp, seed = 5) => { const d = g.getImageData(0, y, W, H - y); let r = seed; for (let i = 0; i < d.data.length; i += 4) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; const v = ((r >>> 16) % 256) / 255 - 0.5; for (let c = 0; c < 3; c++) d.data[i + c] = base[c] + amp * v; d.data[i + 3] = 255; } g.putImageData(d, 0, y);  };
  const smooth = (g, y, stops) => { grad(g, stops, y, H); };
  const crop = (n, a) => (g, p) => g.drawImage(p[n], a[0] * p[n].width, a[1] * p[n].height, a[2] * p[n].width, a[3] * p[n].height, 0, 0, W, H);
  const lamp = (c, x, y, r, dim) => (g) => { g.fillStyle = c; g.fillRect(0, 0, W, H); const l = g.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * W); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, `rgba(0,0,0,${dim})`); g.fillStyle = l; g.fillRect(0, 0, W, H); };
  return { 
    'sky: hillside crop': [360, crop('hillside', [0, 0, 0.45, 0.3])], 'sky: hillside crop 2': [360, crop('hillside', [0.26, 0, 0.2, 0.18])], 'sky: hillside crop 3': [360, crop('hillside', [0.62, 0, 0.15, 0.1])],
    'sky: clear blue': [360, (g) => grad(g, [[0, 'rgb(70,120,190)'], [1, 'rgb(165,200,228)']])], 'sky: overcast even': [360, (g) => grad(g, [[0, 'rgb(168,174,182)'], [1, 'rgb(202,206,210)']])],
    'sky: night over a lit road': [200, (g) => { grad(g, [[0, 'rgb(18,22,38)'], [1, 'rgb(40,42,56)']], 0, 200); rough(g, 200, [120, 100, 70], 60); }],
    'sky: blue over snow': [190, (g) => { grad(g, [[0, 'rgb(90,140,205)'], [1, 'rgb(170,200,230)']], 0, 190); smooth(g, 190, [[0, 'rgb(228,232,240)'], [1, 'rgb(214,220,232)']]); }],
    'sky: overcast over snow': [190, (g) => { grad(g, [[0, 'rgb(176,182,190)'], [1, 'rgb(206,210,214)']], 0, 190); smooth(g, 190, [[0, 'rgb(232,234,238)'], [1, 'rgb(220,223,230)']]); }],
    'sky: blue over sand': [190, (g) => { grad(g, [[0, 'rgb(80,135,205)'], [1, 'rgb(175,205,230)']], 0, 190); rough(g, 190, [206, 180, 134], 14); }],
    'sky: overcast over sand': [190, (g) => { grad(g, [[0, 'rgb(170,176,184)'], [1, 'rgb(205,208,212)']], 0, 190); rough(g, 190, [186, 164, 126], 14); }],
    'sky: flat grey over sand': [190, (g) => { g.fillStyle = 'rgb(190,194,199)'; g.fillRect(0, 0, W, H); rough(g, 190, [186, 164, 126], 14); }],
    'sky: hillside': [360, crop('hillside', [0, 0, 1, 1])], 'sky: street': [150, crop('street', [0, 0, 1, 1])], 'car-park': [0, crop('car-park', [0, 0, 1, 1])],
    'wall: room': [0, crop('room', [0, 0, 1, 1])], 'wall: room left': [0, crop('room', [0.02, 0.02, 0.28, 0.28])], 'wall: room window': [0, crop('room', [0.41, 0.36, 0.17, 0.26])], 'wall: right strip': [0, crop('room', [0.685, 0.1, 0.055, 0.2])],
    'wall: plain grey': [0, (g) => { g.fillStyle = 'rgb(150,150,150)'; g.fillRect(0, 0, W, H); }], 'wall: plain blue': [0, (g) => { g.fillStyle = 'rgb(120,150,196)'; g.fillRect(0, 0, W, H); }], 'wall: plain yellow': [0, (g) => { g.fillStyle = 'rgb(214,190,96)'; g.fillRect(0, 0, W, H); }],
    'wall: white, lamp left': [0, lamp('rgb(236,230,220)', 0.1, 0.4, 1.0, 0.45)], 'wall: grey, window right': [0, lamp('rgb(200,203,208)', 1, 0.5, 1.1, 0.5)], 'wall: blue, lamp above': [0, lamp('rgb(130,160,205)', 0.4, 0, 0.9, 0.5)], 'wall: grey, lamp above': [0, lamp('rgb(200,203,208)', 0.5, 0, 0.8, 0.5)], 'wall: grey, lamp below': [0, lamp('rgb(200,203,208)', 0.5, 1, 0.8, 0.5)],
    'wall: grey over a wooden floor': [0, (g) => { lamp('rgb(205,206,208)', 0.3, 0.2, 1.1, 0.35)(g); rough(g, 240, [120, 84, 54], 26); }],
    ...Object.fromEntries(['living-room', 'kitchen', 'waiting-room', 'stairs', 'shop', 'corridor'].map((n) => ['wall: ' + n, [0, crop(n, [0, 0, 1, 1])]])) }; };
