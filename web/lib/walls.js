// What one place in a room takes of a pattern, for surface-relief and surface-geometry. lib/frame.js says whether the frame is a room.
// This file says which of its light places are a window with a sky in it, how strong ridges may be on a white wall, and where the
// outline of a pale thing runs. Where the frame is no room each of these changes nothing, so no picture from outdoors is altered.
//
// The room's wall is told first, by `wallSays`, in one texel: r and g how cool a light place has to be before it is taken for a
// window, from the first to the second. b how sure that is, 0 to 1. a how much the light of the walls differs over the frame.
//
// The wall is what fills most of the frame's light plain part. So the light plain places are ranked from warm to cool. `usual` is the
// mean of the ranks from 0.1 to 0.5 and `cooler` of those from 0.6 to 0.85. A window is above them unless it fills more than about a
// quarter of that part. Then it counts as wall. Lamplight on one wall and daylight on another draw the two means apart, and then a
// place has to be cooler still. What is as blue as a clear sky, and much cooler than the usual wall, is a window until it fills about
// half of that part. A dull white sky beside a grey wall has the wall's own colour and cannot be told. Nor can a violet sky at dusk.
//
// To rank them the places are counted by how cool they are, in BINS steps of 0.01. Three passes share the reads, so that no texel
// makes more than 300 of them: one very long run may stall a phone.
import { TEXTURED_AT } from './textured.js';

const WIDE = 64, HIGH = 36, BINS = 96, PARTS = 8;   // PARTS: how many texels share the places of a bin

/** Blue's share of the light less red's: above 0 for a blue sky, 0 for grey, below it for a warm wall or a sunset. */
const BLUENESS = `
float blueness(vec3 light) { return (light.b - light.r) / (light.r + light.g + light.b + 1e-6); }
`;

/** One texel a place: how far it is light and plain (r), its bin (g), how light it is (b). */
const PLACES = `
uniform sampler2D uNear;
uniform sampler2D uTextured;
uniform sampler2D uGround;
out vec4 outColour;
${TEXTURED_AT}
${BLUENESS}
void main() {
  ivec2 p = ivec2(vec2(textureSize(uNear, 0)) * gl_FragCoord.xy / vec2(${WIDE}.0, ${HIGH}.0));
  vec4 near = texelFetch(uNear, p, 0);
  // A lamp or a pane that is all but white is no wall.
  float wall = (1.0 - texturedAt(uTextured, vec2(p))) * smoothstep(0.75, 0.9, near.a / texelFetch(uGround, ivec2(0), 0).r) * (1.0 - smoothstep(0.93, 0.97, near.a));
  outColour = vec4(wall, clamp((blueness(near.rgb) + 0.6) / 0.01, 0.0, ${BINS}.0 - 1.001), near.a, 1.0);
}`;

/** Four bins a texel, each row from its own share of the places. The last column has the sums of all (r), of their light (g) and of its square (b). */
const COUNTS = `
uniform sampler2D uPlaces;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 bins = 4.0 * float(here.x) + vec4(0.0, 1.0, 2.0, 3.0), sum = vec4(0.0);
  for (int i = ${WIDE * HIGH / PARTS} * here.y; i < ${WIDE * HIGH / PARTS} * (here.y + 1); i++) {
    vec3 place = texelFetch(uPlaces, ivec2(i % ${WIDE}, i / ${WIDE}), 0).rgb;
    sum += place.r * (here.x < ${BINS / 4} ? max(vec4(0.0), 1.0 - abs(place.g - bins)) : vec4(1.0, place.b, place.b * place.b, 0.0));
  }
  outColour = sum;
}`;

const WALL = `
uniform sampler2D uCounts;
out vec4 outColour;
vec4 counted(int x) {
  vec4 sum = vec4(0.0);
  for (int y = 0; y < ${PARTS}; y++) sum += texelFetch(uCounts, ivec2(x, y), 0);
  return sum;
}
void main() {
  vec3 all = counted(${BINS / 4}).rgb;
  float many = max(all.r, 1e-3), light = all.g / many, uneven = sqrt(max(0.0, all.b / many - light * light));
  float rank = 0.0, usual = 0.0, cooler = 0.0;
  for (int x = 0; x < ${BINS / 4}; x++) {
    vec4 four = counted(x) / many;
    for (int k = 0; k < 4; k++) {
      float next = rank + four[k], cool = 0.01 * float(4 * x + k) - 0.6;
      usual += cool * max(0.0, min(next, 0.5) - max(rank, 0.1)) / 0.4;
      cooler += cool * max(0.0, min(next, 0.85) - max(rank, 0.6)) / 0.25;
      rank = next;
    }
  }
  float apart = 0.015 + 0.7 * max(0.0, cooler - usual), blue = max(0.15, usual + 0.15);
  outColour = vec4(min(cooler + apart, blue), min(cooler + 1.5 * apart, blue + 0.05), smoothstep(0.02, 0.06, all.r / ${WIDE * HIGH}.0), max(uneven, 0.02));
}`;

/** The three programs of the room's wall. An effect makes them as it starts, so that no frame waits for them. */
export const wallPrograms = (gpu) => ({
  places: gpu.program('walls/places', PLACES),
  counts: gpu.program('walls/counts', COUNTS),
  wall: gpu.program('walls/wall', WALL),
});

/** What the room's wall is like, drawn into `target`, a texture of one texel. `ground` is what lib/frame.js says of the frame. */
export function wallSays(gpu, programs, near, textured, ground, target) {
  const places = gpu.acquire(WIDE, HIGH, 'rgba32f'), counts = gpu.acquire(BINS / 4 + 1, PARTS, 'rgba32f');   // sums, which a half float rounds
  gpu.pass({ program: programs.places, inputs: { uNear: near, uTextured: textured, uGround: ground }, target: places });
  gpu.pass({ program: programs.counts, inputs: { uPlaces: places }, target: counts });
  gpu.pass({ program: programs.wall, inputs: { uCounts: counts }, target });
  gpu.release(places);
  gpu.release(counts);
}

// `frame` is what lib/frame.js says, with how surely the frame is a room in `a`. `place` is a point of the frame, 0 to 1 each way. What a window is
// and where an outline runs is read off the frame as it came in, at the size lib/room.js looks at it: the ridges, once drawn, are outlines too.
export const PLACE_GLSL = `
uniform sampler2D uWall;
uniform sampler2D uRoom;             // what lib/frame.js says of the frame as it came in: its floor's lightness (r)
uniform sampler2D uFirst;            // that frame's light and lightness
uniform sampler2D uFirstTextured;    // and how textured it is
${BLUENESS}
/** How surely a place in a room is a window with a sky in it, 0 to 1. */
float windowAt(vec4 frame, vec2 place) {
  if (frame.a <= 0.0) return 0.0;
  vec4 near = texture(uFirst, place);
  float cool = blueness(near.rgb);
  if (cool <= 0.0 || place.y >= 0.85) return 0.0;   // as below: most of a room is told by one read
  vec4 wall = texelFetch(uWall, ivec2(0), 0);
  // It is cooler than the room's wall, cooler than grey, as a white door is not, and lighter than the floor. Its green is no weaker than
  // its red: daylight on a wall in a room lit by lamps is lilac, which a sky by day is not. Low in the frame what is cool and light is a
  // floor with the window's light on it, and that keeps its pattern.
  float green = (near.g - near.r) / (near.r + near.g + near.b + 1e-6);
  return min(frame.a, 1.0) * wall.b * smoothstep(wall.r, wall.g, cool) * smoothstep(0.0, 0.04, cool) * smoothstep(-0.01, 0.005, green)
    * smoothstep(1.0, 1.15, near.a / texelFetch(uRoom, ivec2(0), 0).r) * (1.0 - smoothstep(0.65, 0.85, place.y));
}
/** How strongly the ridges stand on a place in a room, 0 to 1: a pale wall takes what a mid-grey one does. \`near\` is its light. */
float heldBack(vec4 frame, vec4 near) {
  // The relief is a share of the light, so on white it was half as strong again as on grey and hid what was there. 0.573 is the
  // lightness of a grey of level 120.
  float own = pow(max(dot(near.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-6), 1.0 / 3.0);
  return mix(1.0, min(1.0, 0.573 / own), min(frame.a, 1.0));
}
/**
 * How much of the pattern is left on a place in a room, 0 to 1: little within 0.017 of the height of the outline of a pale thing, as of
 * a door in a white wall.
 */
float besideOutline(vec4 frame, vec2 place) {
  if (frame.a <= 0.0) return 1.0;
  vec2 size = vec2(textureSize(uFirst, 0));
  float own = texture(uFirst, place).a, textured = texturedAt(uFirstTextured, place * size - 0.5);
  // What is dark keeps its pattern up to the edge. So does what is textured, but not in a white room, where a door's own edge is the
  // only fine detail there is.
  float held = smoothstep(0.55, 0.7, own) * (1.0 - textured * (2.0 - clamp(frame.a, 1.0, 2.0))) * min(frame.a, 1.0);
  if (held <= 0.0) return 1.0;
  // The lightest and the darkest of this place and twelve round it, at three distances. Beside an outline they differ by its step.
  // At one distance alone a groove, or a door with a shadow round it, is stepped over at some places.
  float most = own, least = own, uneven = texelFetch(uWall, ivec2(0), 0).a;
  for (int k = 0; k < 12; k++) {
    float reach = floor((1.0 - 0.3 * float(k / 4)) * 0.017 * size.y + 0.5) * float(1 - 2 * (k & 1));
    float a = texture(uFirst, place + ((k & 2) == 0 ? vec2(reach, 0.0) : vec2(0.0, reach)) / size).a;
    most = max(most, a);
    least = min(least, a);
  }
  held *= smoothstep(0.78, 0.86, most);
  // In a white room lit evenly a small step is an outline. Where lamps make pools of light on the walls it takes a larger one.
  return 1.0 - 0.95 * held * smoothstep(0.3 * uneven, 0.75 * uneven, most - least);
}`;
