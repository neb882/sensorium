# The page: sticking to the scene

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Effects that stick to the scene

FX-55, after the owner's first pick of 2026-12-06 (effects stick to the scene, first in motion). Every figure here is guessed,
from a second model's readings by eye of six works in which the camera moves (reply 051, `docs/REFERENCES.md`, "Effects while
the camera moves, and with depth") and of one maker's clip (reply 048). Nobody has checked them.

- **One follow a run.** A `Session` (`lib/render.js`) one of whose effects' modules says `follows: true` or `dims: true`, or
  whose `frame` is asked with `follow: true`, keeps one follow (`createFollow` of `lib/follow.js`, FX-45) and one
  `createMotion`. It feeds the follow every new frame's input before the early return of a frame whose effects are all off,
  so that the total is right when an effect comes on. Each effect gets `info.moved = { x, y, turn, zoom, speed, cuts }` and the
  frame's result has `moved = { x, y, speed, cut }`, the early return included: `x` and `y` the move of the frame's middle
  since the run's first frame, in pixels (x to the right, y down; a camera that pans right moves the scene left), `turn` (in
  radians, clockwise on the screen) and `zoom` the scene's turn and zoom about the frame's middle since then (FX-72),
  `speed` how fast it moves in frame heights a second, `cut` whether the follow saw a cut at this frame, and `cuts` how many it
  has seen in the run: an effect that keeps a place found in an earlier frame lets go of it where the count has gone up. [After a
  cut the total stands still, so a kept place would stay where it was on a picture it was not found in.] An effect given no
  `info.moved` reads 0 and a zoom of 1; `movedOf` gives `{ x, y, turn, zoom }`, so an effect that reads only x and y is as
  it was. `carry(then, now, point, width, height)` gives where a point found when the total was `then` is now. The closed list's session
  makes none, and the closed list is given the frame's `info` as it was. Since WB-52 the six effects that stick a thing to
  the scene (`apparitions`, `long-shadows`, `object-alteration`, `peripheral-information-misinterpretation`, `projections`,
  `twitches`) say `follows: true`, keep no follow of their own and take the session's, `info.moved`, so a frame's small
  picture is read back once at most (`followReads` of `lib/follow.js` counts the reads); behind closed eyes they read a move of 0.
- **The follow finds each frame against a key frame** (FX-72, round 3). Each frame's turn, zoom and shift are found against
  a kept key frame by a refinement with six unknowns, started from the last frame's answer, and a new key is taken only when
  too little of it is seen or it has turned or zoomed far. Where the answer against the key fits badly, one step from the
  last frame is composed onto the total and now is the key. So the small bias of each step does not add up: a pan read as a
  turn of up to 0.014 degree a step, and a turn read as a slight zoom out. Every figure of it is guessed. What it costs:
  - A step is good to about 2 degrees of turn; a faster turn is under-read or taken as a cut.
  - A fast turn on a scene with little in it is followed worse than by composing each step: at 2 degrees a step on the
    room scene of `tools/scenes.py` over 12 frames, 5.7 pixels and 0.74 degree off, against 3.0 and 0.29 (the adviser's
    figures, round 3).
  - The total depends on which frames were keys.
  - One turn, zoom and shift against a key up to 40 percent of a frame away cannot express a real pan's perspective or
    parallax. No camera footage was measured.
  - The coarse search of whole shifts can still misread a step, and where that sends a frame to the composed step its
    error stays in the total. Since FX-74 each level below the top searches 3 small pixels either way about twice the
    shift the level above found (`NEAR`, 1 before; guessed), so that a near-tie at the top no longer leaves the true shift
    outside the window: on windows of the room scene at a box of 6 in Node, panned (6, 2) a frame for 96 frames, 3 wrong
    steps and 41 pixels off before, none and 0.44 pixel after, and no wrong step from any of 360 starts. A misread at the
    top by more than 3 small pixels at the finest level is not mended, and no camera footage was measured.
- **The speed** is the mean of how far the frame's four corners have moved since the kept answer about 0.5 seconds earlier
  (`SPAN`; the earliest kept where fewer than 0.5 seconds are kept), over the seconds between them and the height; 0 on the
  run's first frame. Since FX-72 a turn and a zoom count as a pan does; a shift alone gives its own length. A shake back and forth adds up to almost nothing over the half second; a pan does not. The kept answers are
  cleared where the follow takes a step of 0 for a frame out of order (`MAX_GAP`), and kept over a cut. In a run's first half
  second the speed is taken over what is kept, so a shake there counts more than later: on a jitter within 2 pixels of one
  place symmetry's change fell to 0.919 of its undimmed size for a few frames, and the speed after the first half second
  stayed under 0.015 heights a second (measured, `tests/stick.test.mjs`).
- **Stick.** `symmetrical-texture-repetition` and `drifting` say `follows: true`: each reads its cells or its eddies at the
  scene's point, the pixel taken back through the inverse of `info.moved`'s map, and leaves on the screen what belongs to the
  frame (the gate, `outward`, the edge weight, the mirroring). Since FX-75 the map is the whole of it, the shift, the turn and
  the zoom about the frame's middle: symmetry puts its folded read back by the map, so a rosette turns and grows with the
  scene, and `drifting` turns its flow by the map's turn and scales it by its zoom, so an eddy's carry and stroke turn and grow
  with it. Where the turn is exactly 0 and the zoom exactly 1 each keeps FX-55's arithmetic, the pixel less the shift, and
  draws what it drew before FX-75 byte for byte (`tests/stick-turn.test.mjs`). `projections` carries its pages by the same
  map (above). On the turning and zoom runs of `tests/followtools.mjs` (turned 10 degrees, zoomed 1.15 over 20 frames), frame
  0's change carried by the run's map correlates with frame 20's at 0.998 for both; a page's middle is 0.03 pixel off where
  the map carries it (measured, FX-75). `environmental-patterning` is not moved: its ridges are level lines of the picture's
  own lightness and move with it already.
- **Dim on a fast move and come back at rest.** The three say `dims: true`; a number from 0 to 1 dims an effect by that share of it (`surface-relief`, 0.33). The session keeps one `d` a run, from 0. On every
  new frame, never on a redraw, whether or not an effect is on, `d` goes toward `moving(speed) = clamp((speed - LO) / (HI -
  LO), 0, 1)`, rising by at most `dt / TAKE` and falling by at most `dt / BACK`. After a dimmed effect's `apply`, a pass
  (`dim`) mixes its output back toward its input, `input + keep * (output - input)` with `keep = 1 - MOST * share * d`, in `chain`;
  where `keep` is 1 it draws no pass.
  An effect that moves the picture, and draws nothing on it, says `carries` as well: the strengths it moves it by (`drifting`:
  `amount` and `smear`; `melting`: `swell` and `sag`). Those are multiplied by `keep` before its `apply`, and nothing is mixed
  (DR-28). A picture mixed with itself some pixels away shows every edge twice.

  | Constant (`lib/follow.js`) | Value | Standing and source |
  |---|---|---|
  | `SPAN` | 0.5 seconds | guessed: long enough that a shake of a few frames adds up to nothing |
  | `LO` | 0.02 heights a second | guessed, from reply 051: slow sway sticks and does not dim |
  | `HI` | 0.25 heights a second | guessed, from reply 051: pans of 0.43 to 0.89 heights a second dim curls by 60 to 80 percent, a tilt of 0.1 heights a second dims a floor lattice by 30 to 55 percent |
  | `MOST` | 0.75 | guessed: with the settle's floor of 0.8 a whole move leaves 0.2 |
  | `TAKE` | 0.5 seconds | guessed, from reply 051: droops stop outright on a fast pan |
  | `BACK` | 2 seconds | guessed, from reply 048, part A.4: what a move knocks back builds again over seconds |

- **One picture is drawn as before.** On a run's first frame, on a still picture and wherever the scene has not moved and
  `d` is 0, the three give the pixels they gave before FX-55, so the page's checks against the Python hold. Since FX-72 a
  turn or a zoom gives a speed and dims them, as a pan does; a walk forward is read as a zoom only as far as one turn, zoom
  and shift of the whole picture can say it.
- Not built yet: depth, the patterning's phase, `colour-shifting`'s patches, fading a thing as the camera nears it and the
  four other followers on this one follow.
