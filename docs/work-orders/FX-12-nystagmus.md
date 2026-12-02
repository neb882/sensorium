# FX-12: eye movements: the picture slides and snaps back

> **Status 2026-12-02:** sent to a builder. It was drafted by a planning agent, which first checked the research's
> figures against the papers (`docs/research/eye-movements/figures-checked.md`) and tried each check once.

**Branch:** `fx-12-nystagmus`, from `main`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download.

## Decides

Whether the dissociative profile gets its best-measured effects. The research report
(`docs/research/neural-models/report.md`, proposal 1) ranks first, for dissociatives, the measured faults of
eye movement: the eye drifts and jerks back (nystagmus), it lags a thing it follows, and the two eyes fall out
of line. `docs/PROGRESS.json` holds the decision that these are built before any network method. The ketamine
profile has none of them.

This order builds one effect, `nystagmus`: the whole picture slides slowly one way and snaps back, with a short
blur along the slide. It also shows, with a test and no new code, that the built `double-vision` can already
make its two copies wander.

What the effect is built to. Clinical sources record nystagmus under both drugs. In 184 emergency cases of
phencyclidine intoxication it was seen sideways in 64.1 percent and up and down in 48.9 percent (confirmed from
the paper, [Dominici and others 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4547967/)). In 10 healthy men a
sub-anaesthetic ketamine infusion brought "lateral gaze nystagmus" (read from an abstract only,
[Radant and others 1998](https://pubmed.ncbi.nlm.nih.gov/9778665/)). Two later papers say it came late in that
infusion, at its higher steps, and not at a brief low exposure (confirmed from the papers,
[Weiler and others 2000](https://www.nature.com/articles/1395564)).

What no source gives. Nobody has published how large or how fast the nystagmus of either drug is, in people.
The one human figure for size and rate is from healthy eyes held far to one side: 0.5 to 1 degree at one beat
a second (borrowed from another cause, read from an abstract only,
[Abel and others 1978](https://pubmed.ncbi.nlm.nih.gov/659075/)). The nystagmus recorded under ketamine comes
when the eyes look sideways, and a person watching a screen looks straight at it. So the effect is an
approximation of how the picture would slide for an eye that drifts. Every range and default below is guessed.
The check of the figures holds the full table of sources and standings. It is `docs/research/eye-movements/figures-checked.md`.

## Files

May touch: a new `sensorium/effects/nystagmus.py`, a new `tests/test_nystagmus.py`, a new
`tests/test_double_vision_wander.py`, a new `tests/profiles/nystagmus.json` with its
`tests/golden/nystagmus.json`, `web/effects.json` (only by running the command that writes it), `docs/EFFECTS.md` (the table of what is built
and the effect's own section), `CLAUDE.md` (only the count of built effects and one row of the tests' table),
`docs/reports/FX-12.md` and `docs/reports/FX-12/`.

May not touch: any other effect, `sensorium/lattice.py`, `sensorium/warp.py`, `sensorium/render.py`,
`sensorium/profile.py`, anything else under `web/`, any existing file in `tests/`, `tests/golden/` or
`tests/profiles/`, `web/profiles/ketamine.json`, `docs/PROGRESS.json`. No
existing hash may move.

## Do

### 1. What is built and what is left out

| Part of the eye-movement group | In this order | Why |
|---|---|---|
| The whole picture slides one way and snaps back | built | It needs no estimate of motion: every pixel moves alike. |
| Blur along the slide, in proportion to its speed | built, inside the same effect | The blur's length is the slide's speed times a time, so the two share their numbers. |
| The two copies of `double-vision` wander apart and together | no new code: a test | `docs/PROFILES.md`, "Waves": a profile may put up to four slow waves on `separation` and on `angle`. Tried once outside the repository: the copies' distance and tilt followed the waves to within a millionth of a pixel. |
| Moving things smear because the eye lags them | not built yet | It needs to know how each part of the picture moves from frame to frame, and which thing the eye follows. See the note at the end. |
| A gaze that will not hold still (small wanderings of the whole picture) | not built yet | The 1998 abstract says fixation worsened and gives no figure. |
| Nystagmus that turns the picture about its centre | not built yet | 3 of the 184 cases. `direction` covers sideways, up and down, and slanted. |
| A slow phase that starts fast and slows | not built yet | The slide here has one speed through each beat. A slide that slows is the shape when the gaze cannot be held (borrowed, read through a fetch tool, [Eggers and others 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC9249296/)). Healthy end-of-range nystagmus has a steady one (borrowed, abstract only, Abel and others 1978). |
| Beats that come at uneven times | not built yet | Two snaps could then come closer together than `MAX_RATE` allows, and the flash count rests on that cap. Beats may differ in length of travel (`unevenness`). |

### 2. The effect

Follow `docs/EFFECTS.md`, "How to add an effect". `sensorium/effects/double_vision.py` is the model for the
read of the picture, and `sensorium/effects/visual_noise.py` for the seed and for a step in time.

The name is `nystagmus`. The Effect Index has no entry for it: none of the 48 slugs in
`sensorium/effects/effect_index.json` names a sliding or jerking view, and its `drifting` is a warping of
textures, which is another thing. The name is the word every source uses for what the effect is built to. Set:

    index_entry = False
    built_to = (
        "the nystagmus that clinical sources record under phencyclidine and ketamine: the eye drifts slowly one "
        "way and jumps back, mostly sideways (https://pmc.ncbi.nlm.nih.gov/articles/PMC4547967/, "
        "https://pubmed.ncbi.nlm.nih.gov/9778665/), drawn as what that does to the picture"
    )
    summary = "The whole picture slides slowly one way and snaps back, again and again, as through an eye that drifts and jerks."
    flicker = False     # only if step 4's measurement holds

Named constants in the module, each with a comment that gives its standing:

| Constant | Value | Standing and reason |
|---|---|---|
| `MAX_SPEED` | 0.03 | Guessed. The fastest slide, in heights a second. It is set by the flash count (step 4) and by no source. |
| `MIN_RATE`, `MAX_RATE` | 0.5, 2.0 | Guessed. `MAX_RATE` is set by the flash count. `MIN_RATE` keeps one beat's travel at or under 0.06 of the height. |
| `PICTURE_HEIGHT_DEGREES` | 30.0 | Guessed. How tall the picture looks to the person watching, in degrees. It turns the sources' degrees into parts of the height: 1 degree is 0.033 of the height. Nobody knows it for a file on a screen. 30 is about a desk monitor filled by the picture. |
| `ALLOWANCE` | 1e-6 | The small allowance that puts a frame meant to start a beat into that beat (`docs/PIPELINE.md`, "A moment in time becomes a step with a small allowance"). |

Parameters, in this order:

| Parameter | Range | Default | Kind | What raising it does |
|---|---|---|---|---|
| `speed` | 0 to `MAX_SPEED` | 0 | strength | The picture slides faster in its slow travel. It is a part of the height a second. One beat's travel is `speed / rate`. |
| `rate` | `MIN_RATE` to `MAX_RATE` | 1.0 | character, steady | More beats a second: the picture snaps back more often and travels less far each time. |
| `direction` | -180 to 180 | 0 | character | Turns the way the picture slides, in degrees. At 0 it slides to the right and snaps back to the left. At 90 it slides down. |
| `exposure` | 0 to 0.2 | 0.05 | character | The seconds of the slide that are gathered into one frame. The blur along the slide is `speed * exposure` long. At 0 there is no blur. |
| `unevenness` | 0 to 0.5 | 0 | character | Some beats travel less far than others. At 0.5 a beat travels between half and all of `speed / rate`. At 0 every beat is the same. |

`rate` is steady because the effect multiplies the frame's time by it. The others are not: none of them is
multiplied by time, and a slow change in any of them moves the picture by less than one beat's travel.

Why `speed` and not the travel of one beat. The flash count and the blur both depend on the slide's speed, so
the speed is the number that needs the cap. Speed is also what clinics measure: the slow phase's speed is the
product of a beat's size and the beats a second (borrowed, through a fetch tool, Eggers and others 2019). Use
`PICTURE_HEIGHT_DEGREES` in the text of `speed`, so that the constant is used: at the top of its range the
slide is `MAX_SPEED * PICTURE_HEIGHT_DEGREES`, 0.9 degrees a second, for a picture that looks 30 degrees tall.

In the module's first lines say what the effect is built to, that every figure is guessed, what the table in
step 1 leaves out, and these two limits. The nystagmus recorded under ketamine comes on sideways gaze, and the
effect cannot say how often an eye drifts while it looks straight ahead. A drift under 2 degrees a second costs
healthy eyes no sharpness (borrowed, abstracts only, [Westheimer and McKee 1975](https://pubmed.ncbi.nlm.nih.gov/1142031/),
[Demer and Amjadi 1993](https://pubmed.ncbi.nlm.nih.gov/8491542/)), so at this effect's speeds the blur is
meant to be very short.

### 3. The arithmetic

Everything is additions, multiplications, one `floor`, one `ceil` and the hash of `sensorium/lattice.py`, so
that a shader can make the same numbers. Write three module-level functions, so that the tests can reach them.

**`beat(seconds, rate)`** returns the beat's number `n` and how far through the beat the moment is, `u`:

    s = seconds * rate + 0.5
    n = floor(s + ALLOWANCE)        a whole number, 0 for the first beat
    u = max(s - n, 0.0)             from 0 up to but not reaching 1

The half is there so that a still picture, at 0 seconds, stands in the middle of a beat with the picture in its
own place. The allowance and the `max` put a frame whose time lands a hair before a beat's start at that start
exactly.

**`place(seconds, speed, rate, unevenness, seed)`** returns where the picture is and this beat's own speed:

    own   = speed * (1 - unevenness * grain_hash(0, 0, n, seed, 0) / 2**32)
    place = own / rate * (u - 0.5)

`place` is a part of the height, along the direction. Through one beat it runs in a straight line from
`-own / (2 * rate)` to just under `+own / (2 * rate)`. That is the slow phase. At the next beat's start it is
`-own / (2 * rate)` again, with that beat's `own`. That is the snap. The snap takes no time: no frame shows the
picture part of the way back, at any frame rate, and nothing is blurred along the snap. [Vision is damped
while the eye jumps. This is recalled and was not checked against a source: guessed.] The seed is one whole
number below 2**31, drawn once from `context.rng` when the effect is made, as `visual-noise` does. With
`unevenness` 0 the seed changes nothing.

**`reads(length_in_pixels)`** returns how many reads make the blur: `2 * ceil(length_in_pixels / 2 - ALLOWANCE) + 1`.
It is 1 for a length of 0, 3 for lengths up to 2 pixels, 7 for 6 pixels. It is always odd, and the reads are
never more than a pixel apart.

**The picture.** With `height` the frame's height in pixels and `(x, y)` from `sensorium.warp.grid`:

    length = own * exposure                                   the blur, a part of the height
    count  = reads(length * height)
    for k = 0 .. count - 1:
        along_k = (place + (k / (count - 1) - 0.5) * length) * height      with count 1: place * height
        read_k  = sample(linear, x - along_k * cos(direction), y - along_k * sin(direction), edge="mirror")
    output = linear_to_srgb(mean of the reads), held to 0 to 1

`linear` is the frame through `srgb_to_linear`. Add the reads in the order of `k` and divide by `count` at the
end. The blur is the mean of the picture at the places the slow phase carries it through during `exposure`
seconds, centred on the frame's own moment.

- With `speed` 0 return the frame itself, whatever the other values and the time.
- A still picture is at 0 seconds: it stands in its own place and has the blur of beat 0. With `exposure` 0 it
  comes back as the input to within rounding.
- The picture is shifted by at most half a beat's travel plus half the blur, 0.033 of the height at the far end
  of the ranges. The strip that slides in at the frame's edge is the picture mirrored, as in `double-vision`.

### 4. Flashing

The slide brightens and darkens nothing by itself, but the project's count cannot tell a slide from a flash.
It counts a swing of 0.1 in the mean relative luminance of a block of a 32 by 18 grid, with the darker end under
0.8. Two opposite swings are one flash, and more than three in a second is over the limit
(`tools/flash_count.py`). Two things swing a block.

- **The snap.** A block that holds a strong edge fills with the other side of the edge as the picture slides,
  and empties at the snap. That is one flash a beat. `MAX_RATE` 2 keeps it at two a second.
- **Fine stripes sliding across a block's border.** Each pair of stripes that passes raises and lowers the
  block's mean. Black and white stripes whose pair is a fifth of a block wide swing it by 0.1 a pair. A block is
  an eighteenth of the height, so the count can reach about 90 times the speed in heights a second: 2.7 at
  `MAX_SPEED`. Worked out by the order's author.

Tried once by the order's author, on copies of this arithmetic outside the repository, at `speed` 0.03 with
`rate` 0.5, 1 and 2. In one dimension, on a row of stripes standing for a frame 1080 high, with `exposure` 0,
0.05 and 0.2, at 24, 25, 29.97, 30 and 60 frames a second, over stripes 2 to 120 pixels wide: the most any
block flashed in any one second was 2.5. With the picture read in two dimensions, on the narrow frame of
"Measure", with `unevenness` 0 and 0.5 as well, at 24, 29.97 and 60 frames a second: 2.5 again. Outside the
caps, in one dimension: 3.0 to 4.0 at a speed of 0.05, 3.0 at `rate` 2.5, and up to 3.5 at `rate` 3. So the
caps are 0.03 and 2, and `flicker` stays False, as `visual-noise` stays False under its own cap.

Measure it with the effect itself (see "Measure"). **If any block flashes more than 3.0 times in any one
second, on a frame of 16 by 9, at any setting inside the ranges: stop and report the table.** Do not lower a
cap or set `flicker = True` on your own. Either is the orchestrator's decision.

Say in the module's first lines what the cap is for, what was counted and what was not: the count is of
blocks on a 16 by 9 frame, and nobody has measured what sliding stripes do to a person who is sensitive to
patterns.

### 5. The test profile

`tests/profiles/nystagmus.json`, class `test`: `speed` from 0 at intensity 0 to 0.03 at 1, and `rate` flat at
2, so that the one-second `disc` clip holds two snaps (at frames 6 and 18 of 24).

## Measure

- Seconds for one 1920 by 1080 frame at `speed` 0.03 with `exposure` 0, 0.05 and 0.2. The trial gave 1.6, 1.7
  and 5.1 on the shared cloud machine.
- **The flash sweep.** Frames 360 high and 32 wide of flat black and white stripes lying across the travel,
  `direction` 90, `speed` 0.03. A block is then 20 pixels tall, the same part of the height as on a 16 by 9
  frame, and a frame costs a twentieth of a full one. Stripes 1, 2, 3, 4, 5, 6, 8, 10 and 20 pixels tall, each
  as drawn and moved down by half a stripe. `rate` 0.5, 1 and 2. `exposure` 0, 0.05 and 0.2. `unevenness` 0
  and 0.5. 24, 25, 30000/1001, 30 and 60 frames a second. 4 seconds each. Count as `tools/flash_count.py`
  does: mark each block's swings over the whole clip, then take the most in any run of `round(fps)` frames,
  halved. Report, for each rate and exposure, the most flashes in a second in any block and the stripe that
  gave it.
- The same sweep at 640 by 360 with `direction` 0 and upright stripes, for `rate` 2, `exposure` 0 and 24 frames
  a second only, to show the narrow frame stands for the full one.
- Where the cap stops holding: the narrow sweep again with the effect called directly at speeds of 0.04 and
  0.05, outside its range, for `rate` 2 and `exposure` 0.
- Frames that are not 16 by 9: 360 high by 480 wide, and 640 high by 360 wide, `direction` 0, upright stripes
  2 to 6 pixels wide, `rate` 2, `exposure` 0, 24 frames a second. The grid is 32 by 18 whatever the frame's
  shape, so the blocks are narrower there and the count will be higher. Report it. Do not stop for it.
- 6 seconds of the `scene` at 640 by 360 and 24 frames a second through the test profile at intensity 1,
  counted with `tools/flash_count.py` itself, as `docs/reports/FX-11.md` did: the worst block and the whole
  frame.

## Done when

`uv run pytest` passes, with these new tests, each checked by breaking the code it covers with
`PYTHONDONTWRITEBYTECODE=1` set. The figures in brackets are what the trial gave.

In `tests/test_nystagmus.py`:

- **Named and marked.** `index_entry` is False, `built_to` is not empty, `flicker` is False. `speed` is the only
  strength parameter, `rate` the only steady one, and the ranges are the constants.
  `MAX_SPEED * PICTURE_HEIGHT_DEGREES` is 0.9 to within 1e-9.
- **Off.** With `speed` 0 the frame comes back as the same object, at 0 and at 0.37 seconds, with every other
  parameter at the top of its range.
- **The beat.** For 24, 25, 30, 50, 60, 30000/1001 and 24000/1001 frames a second, rates 0.5, 1, 1.2, 1.5 and
  2, and frames 0 to 2999, against the same sum in exact fractions (`fractions.Fraction`): `n` is the whole
  part, `u` is the rest to within 1e-9, and wherever the exact sum is a whole number `u` is 0.0 exactly.
  [1,624 frames land on a beat's start. None was wrong.]
- **A dot's path matches the waveform.** A black frame 200 high and 400 wide with one white pixel. For 24,
  30000/1001 and 60 frames a second, for `(rate, speed)` of (1, 0.03), (2, 0.03), (0.5, 0.03) and (1.3, 0.017),
  for `direction` 0, 90, 30 and -150, at `exposure` 0.05, every third frame of 2.5 seconds: the centre of the
  light, in linear light, lies `speed / rate * (u - 0.5) * 200` pixels from the pixel along the direction, to
  within 0.05 of a pixel, and within 0.05 of a pixel of the line through it. The light adds up to 1 to within
  1e-9. [The largest error was under 1e-12.]
- **The snap returns to the start of the next slow phase.** At `rate` 1 and `speed` 0.03: `place` at 0.499
  seconds is +0.01497 of the height to within 1e-9, at 0.5, 1.5 and 2.5 seconds it is -0.015 exactly, and over
  3 seconds at 60 frames a second no frame's `place` lies outside -0.015 up to 0.015. The dot's centre of light
  at 0.5 seconds lies 3.0 pixels back from the pixel, to within 1e-6.
- **A still picture stands in its own place.** At 0 seconds with `exposure` 0 the `scene` comes back to within
  1e-12 [1.1e-16]. An effect made with no frame rate gives the same pixels as one made with 24.
- **The blur's length.** A black frame 1000 high and 40 wide with one white pixel at row 500, `direction` 90,
  `exposure` 0.2, at 0 seconds. At `speed` 0.03 exactly 7 pixels are lit, rows 497 to 503, each with a seventh
  of the light to within 1e-9. At 0.02 it is 5 pixels with a fifth each, and at 0.01 it is 3 with a third
  each. `reads` gives 1, 3, 3, 5, 7 and 9 for 0, 0.5, 2, 2.1, 6.000000000000001 and 6.1. [Tried at 0.03: 7
  pixels, a seventh each.]
- **Uneven beats.** With `unevenness` 0.5 and seed 77 the dot at the start of beats 1 to 10 lies at
  `-0.5 * speed / rate * (1 - 0.5 * h / 2**32) * height`, where `h` is the hash of `(0, 0, n, 77, 0)` worked
  in plain Python whole numbers as `tests/test_visual_noise.py` works it (copy `plain_hash`), to within 1e-6
  of a pixel. Over 2,000 beats the share `own / speed` stays from 0.5 to 1 and its mean is within 0.02 of
  0.75. [0.5003 to 0.99995, mean 0.7517.] Another seed gives other beats. With `unevenness` 0 two seeds give
  the same pixels.
- **Two sizes agree.** A disc of 0.9 on a ground of 0.1, a tenth of the height in radius, in the middle of a
  frame of 320 by 180 and of 640 by 360. At 0.3 and 0.74 seconds, `speed` 0.03, `rate` 1: the disc's centre of
  light moves by the same part of the height at both sizes, to within 0.1 of a pixel of the smaller, and at
  0.3 seconds that is 1.62 pixels of the smaller. [They agreed to 1e-13.]
- **A flat frame stays flat** to within 1e-9, at every corner of the ranges.
- **It keeps the light** when the border is one colour: the mean in linear light is unchanged to within 1e-6,
  as `tests/test_double_vision.py` checks.
- **Mirrored edge.** A black frame 400 high and 300 wide with a white line down each side, `speed` 0.03,
  `rate` 0.5, `exposure` 0. At 0.999 seconds only columns 11 and 12 are lit. At 1.0 seconds only column 287
  is. [Tried: so.]
- **It does not flash beyond the count.** The narrow frame of "Measure" with stripes 3 and 6 pixels tall, as
  drawn and moved by half a stripe, `rate` 0.5, 1 and 2, `exposure` 0, at 24 and 30000/1001 frames a second,
  4 seconds: no block flashes more than 3.0 times in any one second. [2.5.] The test takes under 15 seconds.
- **Through the profile.** `tests/profiles/nystagmus.json` at intensity 0 gives the `disc` clip back, at 1 it
  does not, and `render` needs no `allow_flicker`.

In `tests/test_double_vision_wander.py`, with no change to any code:

- **Doubled copies wander by waves alone.** A profile made in the test with `parse_profile`: on `separation`
  a curve from 0 to 0.06 with waves of 7 and 3.1 seconds and depths of 0.04 and 0.02 at intensity 1 (the
  second with phase 0.4), and on `angle` a flat curve at 0 with one wave of 5.3 seconds, depth 20, phase 0.2.
  A white pixel on black, 200 high and 400 wide. At each whole second from 0 to 7, at intensity 1: the two
  copies' centres of light lie `separation * 200` pixels apart to within 0.05 and their line is tilted by
  `angle` to within 0.5 of a degree, with both worked out in the test from the formula in `docs/PROFILES.md`.
  The gap runs from under 5 to over 20 pixels. At intensity 0 the frames come back unchanged.
  [Tried: 4.5 to 20.9 pixels, errors under 1e-12.]

And:

- `tests/golden/nystagmus.json`, written with
  `SENSORIUM_UPDATE_GOLDEN=nystagmus uv run pytest tests/test_golden.py`. `git status` shows no other file
  under `tests/golden/` changed.
- The tests in `tests/test_effects.py` find the effect by themselves and pass.
- `uv run sensorium effects --json > web/effects.json`, then `tests/test_web_manifest.py` passes and `npm test`
  still passes. If a page test fails because the page now lists an effect it has no module for, stop and
  report it.

For the orchestrator's look, save under `docs/reports/FX-12/`, each labelled:

- A strip of 13 frames in a row, frames 0 to 12 of the `scene` at 640 by 360 and 24 frames a second through the
  test profile at intensity 1, with each frame's seconds and `place` under it. It holds one snap, at frame 6.
- The same strip with `direction` 90.
- The `scene` and the `chart` at 0 seconds at `speed` 0.03 with `exposure` 0, 0.05 and 0.2, whole and as one
  crop enlarged 4 times without smoothing.
- A table in the report of the dot's `place` frame by frame over 3 seconds, for `rate` 0.5, 1 and 2, and for
  `rate` 1 with `unevenness` 0.5.
- A strip of 8 frames one second apart of the `scene` through the wander profile of the last test.

No clip goes to a person from this order. The strips are stills.

## Report

`docs/reports/FX-12.md`, on the order's branch. A table of each check with its command and last lines of
output, each break and the test it failed, every measurement of "Measure" as a table, the CI run's result and
head commit for both jobs, and the pictures by path with what each shows. Say what you changed in
`docs/EFFECTS.md` (the row and the section for the effect, what is not built yet, the row for "Effects that can
flash" with the measured count, and a corrected cell for `double-vision`, whose copies can now wander through
a profile's waves) and in `CLAUDE.md`. Do not say whether the result is plausible. Verified and not verified are kept apart.

## A note for the ketamine profile, not part of this order

No profile changes here. What `web/profiles/ketamine.json` could take in its next version, every figure
guessed:

| Entry | What | Reason and source |
|---|---|---|
| `nystagmus` | `speed` from 0 at intensity 0.5 to 0.03 at 1, `rate` about 1.5, `direction` 0, `unevenness` about 0.3 | Sideways, and only from the middle of the range up: the nystagmus came late in the infusion, at its higher steps (confirmed from the paper, Weiler and others 2000, on Radant and others 1998). The size is the cap, which is about that of healthy end-of-range nystagmus (borrowed, abstract only, Abel and others 1978). |
| `double-vision` | Waves of several seconds on `separation`, and a small one on `angle`, in place of a constant doubling | That the eyes fall out of line: a roadside study names lack of convergence as a typical sign (read from an abstract only, [Cheng and others 2007](https://pubmed.ncbi.nlm.nih.gov/17046188/)), and a trial's registry counts double vision in 1 of 24 healthy volunteers and 4 of 41 patients (confirmed from the registry's record, [NCT00088699](https://clinicaltrials.gov/study/NCT00088699)). No source gives a size. |

Two limits. The page does not read waves yet (`docs/PROFILES.md`), so the wandering shows only in the Python
renderer. And any clip rendered through such a profile has its flashing counted over its whole length before a
person sees it, as the hard rule says: the effect's cap was measured for the effect alone.

What the smear of moving things would need, when it is ordered. In four samples ketamine lowered the gain of
smooth pursuit, in the best-read one from 0.91 to 0.79 at a slow target, with saccades during pursuit up from
0.41 to 0.87 a second (confirmed from the paper, 21 and 19 men,
[Steffens and others 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC6867533/)). A thing the eye follows then
slides over the retina at 0.21 of its speed in place of 0.09. To draw that, an effect must keep the frame
before, estimate how far each patch has moved since (NumPy only: matching patches, as `tools/warp_pair.py`
does for the reference videos), and choose what the eye is following, which no picture says. The first case
that can have its checks written down is a pan: one shift for the whole frame, and a blur along it of one
minus the gain times the shift. The rest is the orchestrator's to try first (`docs/PIPELINE.md`, "What the
orchestrator builds itself").
