# FX-101: the view that stays as the lids come down

> **Status 2026-12-25:** built and merged after two rounds (docs/reports/FX-101.md).

**Branch:** `fx-101`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four hours. Commit after each step.

It can go before or after FX-100 and FX-102. It shares no file of code with them. It shares `docs/EFFECTS.md`, `docs/page/prototypes.md` and `docs/page/closed-eyes.md`, in other lines. Whoever is second brings the other in by a merge.

## Decides

Today the lids come down on nothing. The scene darkens to black, and the closed picture comes up out of that black, the same over a bright window as over a dark wall.
With real eyes a bright window stays for some seconds as a dark shape in turned colours, and light through the lids gives a dim red.

After this order the view that was on show stays behind the lids for a moment. It is dark where it was bright, in turned colours, over a dim red that is stronger where the view was bright. The profile's own closed picture then grows out of it, in the dark parts first and in the window or the sky last.

- The Effect Index has an entry for it: <https://effectindex.com/effects/after-images>. Link it, and say what it is in our own words.
- `docs/EFFECTS.md` lists it as not built yet, and `docs/PLAN.md` line 34 names it as open.
- One maker shows it for psilocybin (`docs/exchange/041-what-is-behind-closed-eyes.reply.md`, Part F): the forest in dark crimson and indigo for about six seconds, which melts into the forms. That is one maker's own way of cutting, described by a second model. We take its colours, and the way it melts. We do not take its six seconds: our lids are shut for about three to six, so the forms would never come whole. We do not take its white flash as the eyes open.

**A trial was built and looked at.** It is `docs/work-orders/FX-101/trial.diff`. `git apply docs/work-orders/FX-101/trial.diff` puts it in. Beside it are `draw.mjs` and `strip.py`, which draw the strips, and `time.test.mjs`, which takes the milliseconds. Take the whole folder out of the repository in your last commit. Every figure under "Done when" is from the trial, and this order holds without it.

### Which profiles gain

By the planner's eye alone, on the hillside and on the bedroom (`web/scenes/room.jpg`). Nobody has rated it. The seconds count from the moment the lids begin to come down.

| Profile, at | Today | After | Verdict |
|---|---|---|---|
| psilocybin, 0.5 | Black at 0.5. Then the same forms over any scene, whole by about 1.7. | A crimson hill under a plum sky, the bare trees thin red lines. Or an indigo window between crimson curtains, with a brown chair. Cells and stars grow in the hill or the chair from about 1.3, and reach the sky or the window last, at about 2.5. | Gains most |
| LSD, 0.5 | Black at 0.4. Whole by about 1.2. | The same, quicker. The petals fill the hill at 1.5 and are whole by about 2. | Gains |
| ketamine, 0.7 | Black from 0.8 to about 1.5, then the slabs of the void. | A dim ghost of the far window hangs in a dark red, and goes as the slabs come. Gone by about 2.3. | Gains, at half strength |
| deliriants, 0.7 | Black for about 0.3 of a second. Then the visitor's own scene is there again, lit, so one can hardly tell that the eyes shut. | The scene in red and blue to about 1.0, with whoever stood in it. Then the waking dream, whole and as vivid as today by 1.6. | Gains, short |
| DMT, 0.95 | Black for 0.4 to 0.8 of a second, then the golden place. | Tried. The open view is a place itself, so its after-image is one more flat pattern, and it holds the golden place back by half a second. At 0.5 it was a mess of red and blue. | **Left out.** Do not touch its draft |

`docs/SUBSTANCES.md` does not list after-images on the class page of the deliriants. One page on a single substance has it. So the entry in that draft is guessed, and its `source` says so.

**The eyes opening stays as it is.** `linger` already leaves the forms in the dark parts of the scene for about a second in psilocybin, LSD and DMT. [A dazzle would add a flash.]

### How it is made, and why so

- **It is an effect in the `closed.effects` list, `after-images`, drawn by the page only.** So a profile's file has the same shape as before, and the values are in the draft. It goes last in the list. [The seeds go by the place in the list. Last, it moves nobody else's.]
- **The session draws it under the closed picture, not over it.** The module says `under: true`. The closed session passes it by, and `Session.frame` draws it in the pass that mixes the open and the closed picture.
- **It is made of the view on show as the lids begin to move.** That is the finished open view with every effect, less the lids. A half-size copy is kept for as long as the eyes are shut. [A video goes on behind the lids, and what one still sees is what one saw last.]
- **Each part of the closed picture waits for the after-image to leave.** Bright parts keep it longest. Nothing of the closed picture comes earlier than today, and once `stays` is over every frame is today's to the byte.

| Parameter | What it does | psilocybin | LSD | ketamine | deliriants |
|---|---|---|---|---|---|
| `amount` | How strongly the view stays | 1 | 1 | 0.5 | 0.8 (start from 0.6) |
| `glow` | The red light through the lids | 1 | 0.6 | 0.2 | 0.8 (start from 0.25) |
| `stays` | Seconds from fully shut until nothing is left, on the slider from 0 to 1 | 2 to 3 | 1.6 to 2 | 2.5 | 1 |
| `melt` | How far it bends and runs as it goes | 1 | 0.3 | 0 | 0 |
| `parts` | 1: the closed picture comes part by part. 0: everywhere at once | 1 | 1 | 1 | 0 |

All guessed. `amount` and `glow` climb from 0 at intensity 0 to these values at 0.15.

**The deliriants need one more look.** In the trial the hillside went a deep blood red with a dark figure in it for half a second. That is a picture from a horror film, and the rule for this profile rules those out (`docs/PROGRESS.json`, the owner's word of 2026-12-24). Start from `amount` 0.6 and `glow` 0.25, and go down until the hill is plum and dim and no longer red. If it cannot be had without the red, leave the deliriants out as DMT is, and say so.

Tried and rejected: ketamine at full strength, where the whole frame went a hot red that does not belong to the void. `parts` 1 for the deliriants, where the dream came in torn pieces with a pale cut-out of the person who had stood there.

## Files

May touch:

- new `web/effects/after-images.js`; its lines in `web/effects/index.js` and `web/prototypes.json`
- `web/lib/render.js`: only `Session`
- `web/profiles/psilocybin-draft.json`, `lsd-draft.json`, `ketamine-draft.json`, `deliriants-draft.json`: only one new last entry in `closed.effects`
- new `web/tests/after-images.test.mjs`; `web/tests/seeing.test.mjs`, only its line for the new effect
- `README.md`, the count and the list of effects drawn by the page only; `docs/EFFECTS.md`; `docs/SUBSTANCES.md`, only the deliriants' row "After images"; `docs/PROFILES.md` and `docs/page/closed-eyes.md`, where they say how the closed picture arrives; `docs/page/prototypes.md`, a row
- `docs/reports/FX-101.md` and its folder; `docs/work-orders/FX-101/`, only to take it out

May not touch: `web/app.js`, `web/effects/blinks.js` and any value of `blinks` in a draft (FX-100's table of seconds rests on them), `arrive`, `light`, `linger`, the closed sound, the DMT draft, any other effect, the flash code, `tools/ci_seconds.json` (a file with no line there takes the middle time), the Python, `docs/PLAN.md`, `docs/PROGRESS.json`, `docs/LOG.md`. If you find that one of them must change, stop and say which.

## Do

1. **The effect and the session.** Apply the trial, or write it anew from the points above. Then write the trial's module out in the manner of its neighbours: one statement a line, and a comment for what a reader cannot see. Read `Session.frame` and `behindOf` in `web/lib/render.js` whole first.
   - **When the view is taken.** At the first frame with the lids or the button on the way down, from what the first active `blinks` is given, or from the chain's last output where there is none.
   - **When it is taken anew.** Only at a new spell, by the number of the spell from `behindOf`. A press during a blink keeps the view that is held.
   - **When it is dropped.** As soon as the eyes are open again, and when the session is given up.
   - **When nothing is drawn.** At intensity 0, with the eyes open, and in the camera's warm-up (`open: true`).
   - **In an open list, and as the page makes ready,** the effect draws the after-image of its own input, by all its programs. [`prototype.test.mjs` draws each effect alone, and `prepare.js` must meet every program before play.]
2. **The look.**
   - From the light of the view, sharpened a little against its own wide blur: crimson where it was dark, plum between, indigo where it was bright. Less of the view's own hue, so that a red chair leaves green and a green bush leaves red.
   - **It goes by how bright the brightest part of the view was.** A half-lit room leaves a full after-image, since the eye had got used to it. A dark room leaves next to nothing. [Without this rule a dark bedroom left a red brighter than itself, which is a red flash.]
   - The light through the lids is made of a wide blur of the view, and is gone in the second half of `stays`.
   - It drifts slowly, and bends more as it goes, by `melt`.
   - The edges of the parts that arrive are soft. [With hard ones LSD's petals were cut out along every twig.]
3. **The drafts,** with the values above. Set `standing` to `guessed`, and `source` to the Index's address with a sentence of our own. Ketamine's `source` says too that neither the Index's entry nor ketamine's own page names after-images for it (`docs/SUBSTANCES.md`, the table's row), and the deliriants' says the same of their class page.
4. **Look at every case,** and commit a strip or a frame of each:
   - A chosen photo, a video, the button, and the slow blink. All four go through the same `Session`.
   - A press during a blink, and the button let go within half a second.
   - A frame reached by scrubbing into a spell. It takes the view of its own moment, since nobody saw the one before.
   - "Save picture" with the eyes shut on a photo. It draws with a session of its own, so its after-image is of the still view, without the drift of the last seconds. That is meant.
   - The camera cannot be tried in a cloud session. Say so.
5. **Documents and report.** Say in `docs/page/closed-eyes.md` in what order the view, the light and the closed picture come, and what is given up at a loop.

### How it fits with FX-100

Neither needs the other. Today everything is made new at each loop of ten seconds, so a spell cut by a loop takes the view of its new first frame. After FX-100 a spell goes on over the loop, and so does what is held. This order changes nothing there.
In the 30 seconds a new visitor sees, only ketamine and the deliriants shut their eyes wholly today, so only they show it at once. Psilocybin and LSD show it with "Eyes closed", or on a longer video. With FX-100 in, they show it to the visitor too, near seconds 18 and 20.

If time is left, stop.

## What would be wrong

A photographic negative: pale where the scene was dark. Neon colours, or anything brighter than the view was. A red screen with no scene in it. A picture that hangs over the forms like a sheet of film. Hard cut-outs. A waking dream that is dimmer than today after its first second. A closed picture that comes earlier than today. A trace of it with the eyes open.

## Done when

Each check was tried on the trial, drawn in software. "Today" is the branch as it stands.

1. **`web/tests/after-images.test.mjs` holds these.** The trial's file draws and prints them, and asserts nothing yet: make each a check. The picture is 160 by 90, 225 on the left, 30 on the right, with a red and a green patch of nearly the same light. The lids take 0.3 seconds, `arrive` is 1, `stays` 2.5, and `closed-forms` is behind the lids. The seconds count from fully shut.

| Check | Today | Trial | Broken, to see the test fail |
|---|---|---|---|
| Dark where it was bright: light of the left and of the right side at 0 | 0 and 0 | 24.7 and 27.9 | |
| Turned colours at 0: the red patch, the green patch | 0,0,0 both | (8,37,36) and (81,7,38) | Leave out the turn of the hue: (69,17,16) and (63,15,19) |
| Arrival: the right side is as today by 1.6, the left is still over 40 levels off at 1.8 | | 0 and 67 | |
| Gone: the worst difference from today's frame at 2.51, at 4 and after the eyes open | | 0, 0, 0 | Let it never go: 225 at 2.51 |
| Never abrupt: the worst difference from today at 2.45 | | 2 | |
| The view held: turn the scene about once the lids are down | | 0 changes | Take the view anew at each frame: 48 |
| A dark view (the picture at 0.12 of its light, 27 at its brightest): the brightest value at 0 | 0 | 8 | Leave out the rule of step 2: 69 |
| Eyes open, at three times before and after a spell | | 0 from today | Draw it with the eyes open: 34 |
| Intensity 0, the button held, 0.05, 0.25, 0.5 and 1.5 seconds after the press: the worst difference from the same profile without `after-images` (not from the input: the button darkens the picture at 0 too) | | 0, 0, 0, 0 | Take out the guard `intensity !== 0` and let the shader pass over `amount` and `glow`: 15, 75, 75, 38. The guard alone taken out changes nothing |
| The same frames twice | | 0 | |
| The button: the worst difference from today 0.05, 0.25 and 2.76 seconds after the press | | 15, 75, 0 | Let it never go: 213 at 2.76 |

2. **On the drafts.** At the moment the lids are down, on both scenes, the brightest fifth of the open view is the darker one behind the lids. Mean light of that fifth and of the darkest fifth, hillside then bedroom, by the trial:
   - psilocybin 23.7 and 27.8, 22.6 and 28.1; LSD 21.0 and 26.7, 20.4 and 27.1
   - ketamine 10.6 and 13.6, 10.4 and 12.9; the deliriants 20.6 and 23.1, 18.7 and 23.4
   - Today it is 0 to 4 everywhere, and no picture.
3. **Strips, looked at and committed.** Each of the five profiles over the first eight seconds after the lids begin to come down, on the hillside and on the bedroom, before and after. Each draft in the table once with the button. `node docs/work-orders/FX-101/draw.mjs web psilocybin out/a scene=room from=0 to=8 step=0.5` draws one. DMT before and after is the same to the byte. The bedroom is still a bedroom behind the lids: one can say where the window, the chair and the curtains are.
4. **The flash count,** from the lids to 8 seconds after, 24 frames a second, both scenes, worst area: today and trial alike, ketamine 1, the deliriants 1, LSD 1, psilocybin 0.5. Report the counts beside today's. They gate nothing, and no other work on flashing is wanted.
5. **Milliseconds a frame** at 640 by 360, by `time.test.mjs`, without and with, on a machine that others were using:
   - with the eyes open 6.7 and 7.9
   - in the one frame in which the lids begin 9.8 and 47
   - while it shows 27 and 38
   Report your own, and say what drew them. The one frame in which the lids begin stays under 80 in software.
6. **These pass:** `after-images`, `closed-eyes`, `closed-forms`, `internal-hallucination`, `sound-closed`, `prepare`, `prototype`, `seeing`, `lost-graphics`, `versions`, `save-video`, `opens`, `still-clip`, every test that reads a changed draft (`grep -l NAME-draft tests/*.py web/tests/*.mjs`), and the quick Python tests of `CLAUDE.md`. No hash in `tests/golden/` moves. CI passes on your head commit.
   The planner ran every one named here on the trial, and with them `draft-psilocybin`, `draft-lsd` and `draft-deliriants`, and of the Python `test_prototypes`, `test_profile`, `test_readme` and `test_web_manifest`. All passed. Some ran before the last small changes of the look. The other tests that read a changed draft were not run.

## Not in this order

After-images with the eyes open, where a lamp leaves a dark ghost as the view moves. That is where DMT's own named after-images belong. Lids that glow with the light of the video all through a long spell. A dazzle as the eyes open. Longer spells. The closed sound, which now leads the forms by up to about a second in bright parts. Any further work on flashing.

## Report

The form in `.claude/agents/sn-builder.md`. Add the before and after strips, the table of check 1 with your figures, the flash counts and the milliseconds. Put the pictures under `docs/reports/FX-101/`, each JPEG under 400,000 bytes. Name what still looks wrong to you, and say which of the values you changed and why.
