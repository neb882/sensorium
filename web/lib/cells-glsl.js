// The cells of sensorium/effects/symmetrical_texture_repetition.py as shader source: the nearest centre of a loose
// triangular grid, a cell's name and its on-or-off, its turn, its weight, and the fold of a point's angle round a
// centre. The text needs HASH_GLSL and LATTICE_GLSL (lib/hash-glsl.js, lib/lattice-glsl.js) before it, for
// `latticeHeight`. The effect's module and the test that holds this arithmetic to the Python's both build their
// shaders from this same text (web/tests/symmetry-cells.test.mjs).
//
// Points are in cell distances (u, v). A cell is named by two whole numbers (i, j). A negative name hashes as its
// 32-bit wrap (`grainHash` takes an `int`, and the hash turns it into an unsigned number, as `_wrapped` does in the
// Python). The parity of a row is `j & 1`, which is 0 or 1 for a negative `j` as well, where `j % 2` in GLSL is
// undefined for a negative number.

// S in the Python: the height of a row of the triangular grid, in cell distances, sqrt(3) / 2.
const ROW_HEIGHT = Math.sqrt(3.0) / 2.0;
// SEAM in the Python: how far, in cell distances, the second nearest centre must be further than the nearest for a
// cell's mirrored picture to carry its full weight.
const SEAM = 0.35;

export const CELLS_GLSL = `
const float S = ${ROW_HEIGHT};
const float SEAM = ${SEAM};
const float PI = 3.141592653589793;

// _h in the Python: the lattice's number from -0.5 to 0.5 for the cell named (i, j) at step 0, with stream number k.
float cellHeight(ivec2 name, int seed, int k) {
  return latticeHeight(name.x, name.y, 0, seed, k);
}

// What centres finds: the nearest centre's place and name, the distance to it, and the distance to the second
// nearest of the nine searched.
struct Nearest {
  vec2 centre;
  ivec2 name;
  float d1;
  float d2;
};

// centres in the Python: the centre named (i, j) lies at (i + 0.5 * (j mod 2) + scatter * H(i, j, 1), j * S + scatter *
// H(i, j, 2)). The nearest is looked for among the nine with j within 1 of round(v / S) and, for each such j, i within 1
// of round(u - 0.5 * (j mod 2)), where round(x) is floor(x + 0.5). The first found wins a tie.
Nearest nearestCentre(vec2 point, int seed, float scatter) {
  int j0 = int(floor(point.y / S + 0.5));
  Nearest found;
  found.centre = vec2(0.0);
  found.name = ivec2(0);
  found.d1 = 1.0e30;
  found.d2 = 1.0e30;
  for (int dj = -1; dj <= 1; dj++) {
    int j = j0 + dj;
    float parity = float(j & 1);
    int i0 = int(floor(point.x - 0.5 * parity + 0.5));
    for (int di = -1; di <= 1; di++) {
      ivec2 name = ivec2(i0 + di, j);
      vec2 at = vec2(float(name.x) + 0.5 * parity + scatter * cellHeight(name, seed, 1), float(j) * S + scatter * cellHeight(name, seed, 2));
      float d = length(point - at);
      if (d < found.d1) {
        found.d2 = found.d1;
        found.d1 = d;
        found.centre = at;
        found.name = name;
      } else {
        found.d2 = min(found.d2, d);
      }
    }
  }
  return found;
}

// smoothstep of the Python: q * q * (3 - 2 * q) on q held to 0 to 1.
float seamStep(float q) {
  q = clamp(q, 0.0, 1.0);
  return q * q * (3.0 - 2.0 * q);
}

// cell_on: 1.0 for a cell that mirrors and 0.0 for one that leaves the picture alone, H(i, j, 3) + 0.5 < share.
float cellOn(ivec2 name, int seed, float share) {
  return cellHeight(name, seed, 3) + 0.5 < share ? 1.0 : 0.0;
}

// cell_turn: how far a cell's mirror line is turned, in radians.
float cellTurn(ivec2 name, int seed, float spin) {
  return spin * (cellHeight(name, seed, 4) + 0.5) * 2.0 * PI;
}

// cell_weight: on * smoothstep((d2 - d1) / SEAM), and exactly 0 where d2 - d1 is under 1e-6: 0 on the line between two
// cells and everywhere in a cell that is off.
float cellWeight(float d1, float d2, float on) {
  float gap = d2 - d1;
  return gap < 1.0e-6 ? 0.0 : on * seamStep(gap / SEAM);
}

// (cos t, sin t) for t from 0 up to about 10, to 1e-6 whatever card draws it. The cards' own cos and sin are not that
// close: the software renderer the tests run on is out by up to 1.9e-4, which moved the fold by 3 to 4e-4 of a cell distance,
// about a quarter of a pixel at a cell of 650 pixels.
// t is cut into whole quarter turns and a rest within an eighth of a turn either side of 0 (the quarter turn is taken
// off in three parts, 1.5703125 exactly and two small ones, so that the rest keeps its digits), and the rest's sine and
// cosine are the first five and four terms of their series, which are good to 2e-9 at an eighth of a turn.
vec2 cosSin(float t) {
  float q = floor(t * (2.0 / PI) + 0.5);
  float r = ((t - q * 1.5703125) - q * 4.837512969970703125e-4) - q * 7.54978995489188216e-8;
  float r2 = r * r;
  float s = r * (1.0 + r2 * (-1.0 / 6.0 + r2 * (1.0 / 120.0 + r2 * (-1.0 / 5040.0 + r2 * (1.0 / 362880.0)))));
  float c = 1.0 + r2 * (-0.5 + r2 * (1.0 / 24.0 + r2 * (-1.0 / 720.0 + r2 * (1.0 / 40320.0))));
  int quarter = int(q) & 3;
  if (quarter == 0) return vec2(c, s);
  if (quarter == 1) return vec2(-s, c);
  if (quarter == 2) return vec2(-c, -s);
  return vec2(s, -c);
}

// fold: the point (du, dv), from a cell's centre, with its angle mirrored into the first half wedge. The wedges are
// a = 2 * pi / n wide and start at the angle turn. The result is the same distance from the centre, at the angle
// min(m, a - m) + turn, where m is the point's angle from turn taken modulo a. At the centre itself (both 0) there is
// no angle and the folded point is the centre: atan(0, 0) is not defined in GLSL, so it is not called.
vec2 foldPoint(vec2 d, float turn, int n) {
  if (d.x == 0.0 && d.y == 0.0) return vec2(0.0);
  float r = length(d);
  float a = 2.0 * PI / float(n);
  float m = mod(atan(d.y, d.x) - turn, a);
  float t = min(m, a - m) + turn;
  return r * cosSin(t);
}
`;
