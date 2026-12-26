# FX-104: ketamine's third place, where only the lights are left

> **Status 2026-12-26:** done after two rounds and merged. Left: a dim room of mostly bare lit wall goes black when a lamp is lit in it; the moss path's lines still read a little as an outline.

**Branch:** `fx-104`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

FX-100, FX-101 and AU-29 are in the session branch. The trial was made before the last two.

## Decides

The ketamine draft has two places today, and a visit takes one of them by its version: the hall and the endless dark. In both, the scene shrinks away inside something we drew.
The replications we know show something else. The room stays where it is, at its full size. It turns cool and grey, and doubles. Then it sinks into black, and only its lights are left hanging there, each seen two or three times, with thin wavy lines of its own colour drifting off it.

After this order a third of the visits get that, on the visitor's own picture: their lamps, their window, their sky.

### Where it comes from

- **Three replications by one maker**, watched by a second model (`docs/exchange/047-what-follows-the-sound-low-levels-and-dissociatives.reply.md`, part D). They are one maker's own way, told by a model, and nobody has rated them. Its list "What no figure can reach today" names this one: the drop into black with wavy trails of the lights' own colour.
- **The Effect Index** describes a dark void at the high levels of [visual disconnection](https://effectindex.com/effects/visual-disconnection). It describes our hall and our endless dark as well as this. So neither is wrong, and both stay.
- **`docs/SUBSTANCES.md`**: double vision is on ketamine's own page. Loss of colour and trails of light are not. The grey is in all three replications and in the draft already.
- What the replications do not show at all, and our draft does: level slices, a rounded window with a hard rim, columns, a wet floor.

### Today and after, at a steady level

By the planner's eye, on four scenes, versions 0 and 1: the hillside, the bedroom (`web/scenes/room.jpg`), the moss path, and a dark cloth with a string of 15 coloured bulbs that `lights.py` makes. Nobody has rated it. Black is the share of the frame under 8 levels of 255, on the bulbs, the bedroom, the hillside and the moss. Light is the mean level and colour the mean strength of colour, each over that of the draft's own frames at intensity 0 and the same seconds: 2, 6, 10 and 14, with `blinks` left out.

| Slider | Today, in the hall | Black today | After, in the new place | Black in the trial |
|---|---|---|---|---|
| 0.15 | Nearly the plain scene. Light 0.88 to 0.95, colour 0.91 to 1 | | Greyer and dimmer: light 0.77 to 0.86, colour 0.73 to 0.90 | |
| 0.3 | A rounded frame with a machined rim stands round the scene. Light 0.85 to 0.92, colour 0.74 to 0.87 | 0.01, 0, 0, 0.01 | The whole frame, seen twice. Light 0.71 to 0.83, colour 0.65 to 0.86 | 0.05, 0, 0, 0.01 |
| 0.5 | The scene in a grey box. A faint second picture comes and goes. Colour 0.44 to 0.55, the box counted in | 0, 0, 0, 0.01 | Three pictures of the scene over one another, the second 0.6 solid and the third 0.45. Light 0.66 to 0.76, colour 0.56 to 0.76 | 0.06, 0, 0, 0.01 |
| 0.7 | The scene is a small window at the end of the hall | 0, 0, 0, 0.01 | The room has sunk, and a trace of it is left. Its window, its sky or its bulbs hang lit, with thin lines round them | 0.81, 0.26, 0.58, 0.48 |
| 0.85 | Smaller. Slices step through the tree trunks | 0.04, 0, 0.02, 0.06 | Nothing of the room but its lights | 0.83, 0.49, 0.68, 0.58 |
| 1 | A small bright rectangle down a ribbed hall with a wet floor | 0.37, 0.01, 0.22, 0.17 | Only the bulbs, the window, the sky or the lit moss, muted, three times over, with lines of their own colour | 0.83, 0.49, 0.69, 0.59 |

The double vision today is mostly not there. Over 28 seconds at 1 the copies are 0.2 solid in the middle, and at times nothing at all, and they shrink with the scene.

**A trial was built and looked at.** It is `docs/work-orders/FX-104/trial.diff`, made against `fx-100` at c5a9eeb. Beside it are:

- `course-1.jpg` and `course-2.jpg`: the 30 seconds of the default course at 1, version 1, before and after, on the four scenes. `course-at-0.7.jpg`: the same at 0.7, after alone. Look at them first.
- `draw.mjs` and `strip.py`, which draw such strips. `lights.py`, which makes the scene of bulbs (`uv run python docs/work-orders/FX-104/lights.py out/lights.png`).
- `figures.test.mjs`, which prints the figures of "Done when".

Take the whole folder out of the repository in your last commit. This order holds without the trial.

### How it is made, and why so

- **One new effect, `hanging-lights`, drawn by the page only.** It finds which parts of the picture are its lights, lets all the rest sink into black where it stands, floats the lights slowly off their places, mutes them, and draws the lines. [`receding` and `adrift` shrink the scene, which this must not.]
- **A light is what stands out from its own picture.** The effect finds the level over which a set share of the frame lies (`lights`, 0.1), and never takes one under 0.24 of the brightest there is. **[Changed for round 2, 2026-12-26: that floor went by the brightest point alone, so a lamp put out every other light of a dim room, and a flame made them blink. A lamp drawn into a dim room now leaves at least half of the room's other light, and no light changes by over a fifth between two frames because another one flickers.]** It goes by the strongest of the three colours. [By brightness as the eye weighs it a blue bulb was lost, and with tiny lamps the lit wall counted as one.]
- **The lines** follow the distance from the lights, read from a wide blur of the lights alone, and go slowly outward. They take their colour from that blur, so each light's lines are its own colour.
- **The doubling is the effect's own,** up to three pictures of the scene, and the lights are looked for in each of them. So a bulb is there three times, each as large as the first. `stepped-copies` is 0 in this place. [The first trial left the doubling to it. Its half-solid copies fell under the level, so each bulb had a tail of shrinking blobs like a caterpillar.]
- **Do not try the blur along the radius here.** One made of `stepped-copies` read as a camera out of focus on another profile (`docs/PROGRESS.json`, the dead ends).
- **It goes directly before `blinks` in the list.** [After `blinks` it drew lines round the slit of the closing lids, and FX-101 takes the view it keeps from what `blinks` is given.] The seeds go by the place in the list. So this moves one seed, that of `blinks`, and with it the seconds at which the eyes shut, in every version. Several tests hold such seconds, and step 4 says what becomes of each.
- **It is a third option of the choice `place`,** `lights`, between `hall` and `adrift`, at shares 0.33, 0.34 and 0.33. Version 0 stays the hall.
- **The eyes stay open longer in this place.** `blinks.first` is 12 in it, and 5 as today in the other two. [With 5 the lids fell at second 5, before the room had sunk, and the visitor saw pillars where the lights should have hung. With 12 the lights hang from about second 7 to 12 of the course, and again near 22.]

The option's values in the trial, at three places of the slider. All guessed. The whole curves are in the trial's draft.

| Parameter | 0.3 | 0.5 | 1 | Notes |
|---|---|---|---|---|
| `hanging-lights.dark` | 0 | 0.15 | 1 | 0 up to 0.4, 0.5 at 0.6, 0.8 at 0.7, 0.92 at 0.85. It breathes over 14 seconds by up to 0.1. [The page opens this draft at 0.7, so 0.7 has to show it. With 0.6 there the lights hung for three seconds of the course] |
| `hanging-lights.split` | 0.045 | 0.08 | 0.12 | How far apart the pictures are, in frame heights. It breathes over 14 seconds by up to 0.025: at 1 from 0.095 to 0.145, which is 5.3 to 8.2 percent of the width |
| `hanging-lights.solid` | 0.4 | 0.6 | 0.7 | How solid the second picture is. The third comes in between 0.25 and 0.6, so at 0.3 one sees two and at 0.5 three |
| `colour-suppression.greyness` | 0.28 | 0.32 | 0.35 | |
| `colour-suppression.darkening` | 0.3 | 0.3 | 0.32 | |
| `stepped-copies.reach` and `solidity`, `receding.distance`, `scenery-slicing.shift` | 0 | 0 | 0 | No second set of copies, no hall and no slices in this place |

## Files

May touch:

- new `web/effects/hanging-lights.js`; its lines in `web/effects/index.js` and `web/prototypes.json`; `web/first.js`, only by `node tools/first_visit.mjs --modules`
- `web/profiles/ketamine-draft.json`: one new entry in `effects`, the choice `place`, and `about`
- new `web/tests/hanging-lights.test.mjs`; `web/tests/seeing.test.mjs`, only its line for the new effect; `web/tests/adrift.test.mjs`, `one-course.test.mjs`, `press-lids.test.mjs`, `press.test.mjs`, `sound-closed.test.mjs`, `sound-songs.test.mjs` and `after-images.test.mjs`, only what step 4 names
- `README.md`: the ketamine row, the count and the list of effects drawn by the page only; `docs/EFFECTS.md`; `docs/PROFILES.md`, the paragraph on `place`; `docs/page/prototypes.md`, a row
- `docs/reports/FX-104.md` and its folder; `docs/work-orders/FX-104/`, only to take it out

May not touch: `web/effects/receding.js`, `adrift.js`, `corridor.js`, `stepped-copies.js`, `blinks.js`, `web/lib/render.js`, `web/app.js`, any value the hall or the endless dark has today, the closed list, the sound list, the other drafts, the flash code, `tools/ci_seconds.json`, the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If you find that one of them must change, stop and say which.

## Do

1. **Put the trial in.** `git apply docs/work-orders/FX-104/trial.diff`. Leave out `README.md`, `web/first.js` and `web/prototypes.json` with `--exclude`, and do those three by hand and by the tool. [FX-101 changed them since.] Write the module out in the manner of its neighbours: one statement a line, and a comment for what a reader cannot see. Draw the four strips of `course-1.jpg` and `course-2.jpg` again before you change anything, so that you compare like with like.
2. **The look.** This is where the sitting goes. The bulbs are good. Large lights are not yet, and that shows at 1280 by 720. **The bedroom and the hillside decide, not the bulbs:** most people's pictures have a window or a sky and no string of lamps. In the trial those two read as torn paper on black. If they still do after an honest try, stop there and report it with the frames: then the place does not land, or only for pictures with small lights.
   - **A window or a sky lies in flat layers.** Where the second and the third picture end inside the first there is a sharp step, like paper on paper. Let each picture of a large light dissolve over about 0.04 to 0.06 of the height (guessed). A small bulb keeps the soft edge it has.
   - **What is inside a large light is nearly gone.** The bare trees before the hillside's sky and the cords of the bedroom's window are hard to see. They should be there, doubled.
   - **Lines run across large lights,** and round them they read as an outline on a map. A large light takes fewer and fainter lines than a small one, and none across itself. The replication has them round small bulbs.
   - **Hairs and scales** where the lines of two lights meet. Let one light's lines win, or fade both there.
   - **Lines with no light in them.** On a moving clip a loop of lines hung in the black at one side for a while with nothing to see inside it. Lines go only where their light is seen.
   - **The lines follow the first picture of a light alone.** Try them round all three, and keep what looks calmer.
   - What must stay: the black is black, the lines are thin, uneven and slow, each has its light's own colour, and at arm's length one still knows the room.
3. **The draft.** The entry, the option and its values, each with `standing` `guessed` and a `source` that names `docs/exchange/047` and the Index's entry. Rewrite `about`, which names two places today. Tune the values by the strips. Keep the rules of a draft: every strength is 0 at intensity 0, and nothing gets weaker from 0.5 to 1.
4. **The tests.** Write `web/tests/hanging-lights.test.mjs` from the table below. Then these, which the moved seed and the new shares change. The figures are the trial's.

   | Test | Today | New |
   |---|---|---|
   | `one-course.test.mjs`, ketamine's seconds shut at versions 0, 1, 2 | 9.2, 5.7, 4.6 | 5.3, 6.5, 5.3 |
   | `press-lids.test.mjs`, ketamine from a paused start | 10.46 | 6.5 |
   | `press.test.mjs`, "the worker passes by a blink" | The second blink falls inside the 30 seconds by its seed | Add `uneven: 0` to its three calls, so that the second blink is at 23 whatever the seed |
   | `sound-closed.test.mjs`, "the blinks in ketamine's course" | 2 | 1 |
   | `sound-closed.test.mjs`, "a blink in which every closed entry is still off changes no sample" | It needs one blink below 0.66 and a second at the top, and by the new seed there is one | Hold the blinks' `uneven` at `[[0, 0]]` in its `raw`, as `press.test.mjs` does. Do not change the 2 to a 1 |
   | `sound-songs.test.mjs`, the stretches behind closed eyes | 12, two of them ketamine's | 10, "one stretch each" |
   | `after-images.test.mjs`, "in the drafts that have it the bright side is the darker one behind the lids" | It takes `blinks` out of the list alone, and the new option names it | `takeOut(draft, ['blinks'])` of `web/lib/sitting.js`, which takes it out of the choices too |
   | `adrift.test.mjs`, the share of versions adrift | 0.5 | 0.33 |

   If you leave the list as the trial has it, these come out as written. The order's reader tried all of these on the session branch, and they pass. In version 0 the eyes now shut once in the 30 seconds and not twice, so the hall is seen from second 13 to the end. That is meant.
5. **Look at the odd cases,** and commit a frame of each: a paused photo, an upright picture, a white picture, a black one. A picture with no light that stands out dims to a soft grey patch in the trial (white from 255 to 51 in the mean). That is good enough.
6. **Documents and report.**

### If the owner speaks of the double vision

The owner has not said whether it is too much, too little or right. The order does not wait for it. All three are guessed and were not tried:

- **Too much:** in this option `split` 0.06 and `solid` 0.35 at 1, and the same share of the way down at 0.3 and 0.5.
- **Too little:** `split` 0.17 and `solid` 0.85 at 1, and more of `stepped-copies` in the hall and the endless dark.
- **Right:** an order of its own gives the hall and the endless dark a doubling as strong as this one. `tests/test_draft_bars.py` holds that version 0's copies come and go, so it changes with them.

### How it fits with FX-101

FX-101 added a last entry to the draft's closed list and keeps the view that `blinks` is given. This order does not touch the closed list. What stays behind the lids in this place is then the lights on black, which is right. Look at that moment once, as the lids of version 1 come down and just after, at seconds 13.6 and 14.5 of the course, and commit both frames.
README's count goes from twenty-three to twenty-four.

If time is left, stop.

## What would be wrong

A black oval or any frame round the picture. A pattern, or lines on a wall that has no light. Neon. Outlines like a map or a sticker. A room so dark that nothing is left. Lights that jump from one part of the picture to another as the camera moves. Lines that pulse in and out as rings. The hall or the endless dark looking any different from today.

## Done when

Each check was tried on the trial, drawn in software. The new test's picture is 640 by 360: three round lamps, red, green and blue, 0.035 of the height in radius, on a wall striped in 60 and 110 levels.

1. **`web/tests/hanging-lights.test.mjs` holds these.** `figures.test.mjs` prints them and asserts nothing. Today there is no such effect. The breaks are to try. Eight were tried by the order's reader and fail their check; the one with a counter for the time was not.

| Check | Trial | Hold it to | Break, to see the test fail |
|---|---|---|---|
| `dark` 0: the worst difference from the input | 0 | 0 | Draw the float at `dark` 0 too |
| The same second in any order: the worst difference. Seed 1 against seed 5000 | 0, and 211 | 0, and over 20 | Take the time from a counter |
| `dark` 1, `float` 0, `split` 0: the share of the frame under 8 levels | 0.94 to 0.95 | over 0.9 | Let the rest sink to 0.1 and no further |
| The wall more than 0.2 from any lamp: its brightest value | 0 to 1 | at most 3 | The same |
| The lines: the brightest value between 0.055 and 0.12 from a lamp. With `trails` 0 | 152 to 157, and 0 | over 60, and at most 8 | Leave out the lines |
| How far from a lamp's middle anything is over 12 levels | 0.145 to 0.159 | 0.09 to 0.2 | |
| Each lamp keeps its hue, muted: (250,90,70), (80,240,110), (110,140,250) | (200,102,94), (130,208,140), (112,128,200) | the same channel is strongest, by over 30, and 15 to 90 under the input's | Take the colour out of the lamps |
| Each lamp's lines are of its hue: the three channels, the strongest as 1 | 1, 0.33, 0.27. 0.44, 1, 0.51. 0.37, 0.48, 1 | the others under 0.75 | Draw the lines white |
| The lines go outward: thousandths of the height in half a second, 20 pairs of frames | 6 to 11, all outward | every pair over 0, the mean 3 to 12 | Turn the sign of the drift |
| The mean light as `dark` goes from 0 to 1 in a hundred steps | 79.7 to 2.0, never rising, at most 1.3 a step | never rising by over 0.1, at most 3 a step | |
| The change from frame to frame over 20 seconds, over the median of the 11 round it | at most 1.08 | under 1.5 | |
| One lamp, `split` 0.12, `trails` 0: how many patches over 40 levels, and their pixels. `split` 0. `solid` 0.25. `solid` 0.7 | 1 of 674. 2 of 674 and 560. 3 of 674, 644 and 622 | 1, 2 and 3, the least over 0.7 of the largest | Find the lights once, in the first picture alone |
| `split` 0.08 with `dark` 0: the mean light of the input and of the frame | 79.3 and 81.7 | within 5 | Add the pictures up and do not divide |
| Black stays black. An upright picture and one of one pixel are drawn | yes | yes | |

2. **The draft, by a test in the same file, read with `draftAt('ketamine', 1)`.** Every strength is 0 at intensity 0. None is weaker at any step of 0.05 from 0.5 to 1, in the mean of 28 seconds. `dark` is 0 up to 0.4 and 1 at 1. Slices and hall are 0. `solid` is never under 0.6 at 0.5 and above. The trial holds all of it.
3. **The other two places are as today.** With `blinks` left out, versions 0 and 2 give the same frames before and after: tried on the bedroom at 0.85, three frames of each, equal to the byte. At intensity 0 versions 0, 1 and 2 give the input itself: tried on three scenes, worst difference 0.
4. **Strips of the course before and after** in `docs/reports/FX-104/`: the 30 seconds at 1 and at 0.7, version 1, on the four scenes, and two frames of each at 1280 by 720, at seconds 8 and 11. For example:
   `node docs/work-orders/FX-104/draw.mjs web out/a scene=room i=1 v=1 step=2.5 fps=24`
5. **The black of the table above, again,** at 0.7 and at 1 on the four scenes, over the seconds 2, 6, 10 and 14 with `blinks` left out. The trial has 0.26 to 0.81 at 0.7, and 0.49 to 0.83 at 1. Hold them over 0.2 and over 0.45.
6. **The flash count of those courses,** by the page's own counter at 24 frames a second, the worst area in a second. Nothing is held to it.

   | Scene | Today | Trial |
   |---|---|---|
   | The bulbs | 0.5 | 0.5 |
   | The bedroom | 1 | 0.5 |
   | The hillside | 0.5 | 0.5 |
   | The moss path | 0.5 | 0.5 |

7. **Milliseconds a frame,** 640 by 360, the whole draft at 1 less `blinks`, in software on a shared machine, so read them against one another: the hall 150, the endless dark 136, the new place 163, and 101 without the new effect. Keep the new place within a fifth of the hall. Over the whole course at 1 the median frame takes 140 to 146 today and 144 to 168 in the trial.
8. **A clip in which the camera moves.** Make one with
   `ffmpeg -loop 1 -i web/scenes/room.jpg -vf "scale=1600:-2,crop=640:360:x='200+70*t':y='300+40*sin(t)',fps=24" -t 8 -pix_fmt yuv420p out/pan.mp4`
   and draw it with `tools/page_clip.mjs`, from a copy of the draft that has the option's values written into its list and `closed` of `blinks` at 0. In the trial the lit wall and its lines go with the camera. With `frame-rate-suppression.hold` at 0 as well, the largest change from one frame to the next is 2.2 times the median round it, and the clip's own is 2.03. Keep it under 2.6 (guessed), and look at the frames for a light that jumps.
9. **The tests that read the draft pass:** `adrift`, `receding`, `one-course`, `press-lids`, `press`, `sound-closed`, `sound-songs`, `after-images`, `sound-places`, `seeing`, `prototype`, `loop-join`, `one-follow`, `still-clip`, `ported`, `settle-page`, `version`, `opens`, `camera`, `come-up`, `first-paint`, `cost`, and in Python `test_draft_bars.py`, `test_profile.py`, `test_prototypes.py`, `test_readme.py`, `test_web_manifest.py`, `test_rules.py`. On the trial they pass with step 4's changes. `loop-join` and `one-follow` were run only for ketamine. `sound-places`, `ported`, `settle-page`, `camera`, `first-paint` and the whole of `prototype` were last run before the trial's doubling was made over. The planner's copy lacked some folders, so two checks that files exist, in `test_profile.py` and `test_readme.py`, and the one on the history in `test_rules.py` could not pass there.
10. **CI on your branch passed,** read by you on your head commit.

## Not in this order

A blur along the radius in the outer part of the frame, which the replication of the middle levels has: it needs an effect of its own. The hall's hard rim at 0.3 and 0.5. True double vision with two pictures that drift against each other. Wider copies in the hall and the endless dark. The sound.

## Report

As `.claude/agents/sn-builder.md` has it. In `docs/reports/FX-104.md`: the figures of checks 1, 5, 6, 7 and 8 before and after, what you changed from the trial in step 2 and why, and which of its faults are left. Say what each strip shows. Do not say whether it is like the real thing.
