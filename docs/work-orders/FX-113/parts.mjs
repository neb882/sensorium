// One part of a space off at a time, for replay.mjs.
const NORMAL = '    vec2 h = vec2(0.0008 * t + 0.0002, 0.0);';
const SMALLEST = '      c = mix(c, richer(uSkin > 0.5 ? c.brg : c.gbr, 1.35), walled * max(wall.small, 0.5 * uWheel * wall.pods.y) * (1.0 - uPainted * uPainted * uPainted));';
const LARGEST = '      c = mix(c, richer(uSkin > 0.5 ? c.gbr : c.brg, 1.35), walled * wall.pods.x * (1.0 - wall.pods.y) * (1.0 - uPainted * uPainted * uPainted) * uWheel);';
const LAID = '    float painted = uPainted * mix(1.0, 0.4 + 0.6 * uPainted, walled);';
const SEEN = '    vec3 seen = min(richer(laid, 1.5) * 2.2, vec3(1.2));';
const WALLED = '  walled = 1.0 - smoothstep(GEM_FROM, GEM_TO, scale * pixel * uSize.y / 450.0);';
const parts = {
  bands: [['    vec3 above = normalize(', '    first = second = 0.0;\n    vec3 above = normalize(']],
  outlines: [['0.075, lined);', '0.075, lined) * 0.0;'], ['0.7 * walled * smoothstep(0.05, 0.08, lined)', '0.0 * walled * smoothstep(0.05, 0.08, lined)']],
  gems: [[WALLED, '  walled = 0.0;']],
  relief: [['GEM_RELIEF = 0.12', 'GEM_RELIEF = 0.0']],
  glints: [['20.0) * 1.2 + pow(max(dot(off, above), 0.0), 50.0) * 1.3;', '20.0) * 0.0;']],
  graze: [['    float graze = pow(1.0 - abs(dot(n, along)), 3.0);', '    float graze = 0.0;']],
  swaps: [[SMALLEST, ''], [LARGEST, '']],
  // The scene by its soft copy, on every wall: the whole of its share stays, and none of its cells.
  scene: [['sceneAt(acrossOf(q));', 'readAt(uSoft, acrossOf(q));']],
  // Lit as if each wall faced the view evenly: no normal at all.
  flatlight: [['    float hollow = clamp(2.2 * tr.w, 0.0, 1.0);', '    n = -along;\n    float hollow = clamp(2.2 * tr.w, 0.0, 1.0);']],
  normal: [[NORMAL, '    vec2 h = vec2(1.6 * t / uSize.y, 0.0);']],
  hollow: [['    c *= hollow;', '    c *= 0.4;']],
  hue: [['    vec3 base = paint(hue);', '    hue = uHueAt; vec3 base = paint(hue);']],
  glow: [['min(0.018 * near, 0.5)', '0.0']],
};
// The program with somebody in it has three of these lines in other words.
export const forBeing = (list) => list.map(([a, b]) => [a.replace('0.075, lined)', '0.075, its ? min(tr.x, tr.z) : lined)').replace('sceneAt(acrossOf(q));', 'its ? sceneAt(0.5 * q.xz + 0.5) : sceneAt(acrossOf(q));').replace('    c *= hollow;', '    c *= its ? max(hollow, 0.35) : hollow;'), b.replace('0.075, lined)', '0.075, its ? min(tr.x, tr.z) : lined)')]);
export default parts;
export { LAID, SEEN };
