# DR-22: a blink changes a thing, and does not bend a hill

> **Status 2026-12-26:** step 1 is built, its whole run passed, and it is merged into the session branch. Step 2's trial was drawn (`dr-22`), and its outline was not taken: the main session set the warp at half and `drifting` at two thirds (`docs/reports/DR-22.md`).

**Branch:** `dr-22`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own. **Step 1 is built to last,** with its test. **Step 2 is a trial:** a way is tried and drawn, and the main session looks at the pictures and chooses.

## Why

The owner's words on the deliriants (2026-12-24): the hallucinations "look and feel like reality". They are vivid, dreamlike and disorienting, and nothing is exaggerated. So after a blink one thing should be different, and the rest of the view should be as solid as before.

On the hillside, where the page opens, it is not. `docs/work-orders/DR-22/hillside-version-7.jpg` has version 7 at 0.7, second 17, four times: as it is today, without `object-alteration`, without `drifting`, and with neither. Today the tall trunk at the left has a hook in it, and the ridge has swollen. Both are gone without `object-alteration`. It looks like a photograph that has been warped, which is how the other profiles look. Without `drifting` a smaller waver in all the trunks is gone too.

**The cause.** `object-alteration` turns, stretches and moves a square of the picture, and lets the change run out over a ring round it, out to three times its size. `candidatesOf` scores each square by how far it stands apart from what is round it, and `choose` takes one from within 0.9 of the best, **however low the best is**. Measured with the draft's figures (`smallest` 0.24, `largest` 0.3, `whole` 1) on the page's own coarse light, 960 by 540:

| Picture | The best score | The best clear of that one |
|---|---|---|
| `web/scenes/hillside.jpg`, still | 0.044 | 0.038 |
| the opening clip of the hillside, all 240 frames | 0.038 to 0.043 | 0.031 to 0.035 (seconds 0 to 24) |
| the opening clip of the bedroom, all 240 frames | 0.067 to 0.093 | not measured |
| `shop.jpg` | 0.071 | 0.056 |
| `web/scenes/room.jpg`, the bedroom | 0.074 | 0.073 |
| the bedroom upright, 390 by 844 | 0.071 | none |
| a dim room, `room()` of `tools/scenes.py` at 0.12 and 0.4 of its light | 0.080, 0.108 | not measured |
| `web/photo.png`, the moss path | 0.083 | not measured |
| `waiting-room.jpg` | 0.087 | 0.079 |
| `living-room.jpg` | 0.101 | 0.059 |
| `stairs.jpg`, `corridor.jpg` | 0.114, 0.120 | not measured |
| `kitchen.jpg` | 0.128 | 0.080 |
| `street.jpg`, `car-park.jpg` | 0.149, 0.150 | 0.092, not measured |

Nothing on the hillside is a thing by this score. In every other picture something is. At 640 by 360, the size the page opens at, each is within 0.001 of this. Behind the draft's effects that come before it in the list, the hillside's still reads 0.045 to 0.0455, and the bedroom, its clip, the shop and the street 0.068 or more.

## Step 1: a least score, built to last

A parameter of `object-alteration`: a square that scores under it is never taken. Its default leaves the effect as it is today, and the deliriant draft sets it. **Take 0.055.** The hillside's highest is 0.0455 and the lowest best of any room is 0.067, so it leaves about a fifth on each side. Where no square passes, that blink changes nothing.

Measure the table again at your figure before you write it into the draft. If a picture falls on the wrong side, say which, and take the figure that spares the hillside.

Done when:

| Check | How it is held |
|---|---|
| On the opening clip of the hillside no blink changes anything: on each of its 240 frames no square scores at or over the figure, and `freshOf` gives nothing in versions 0 to 31 and spells 0 to 2 on one of them, with the draft's figures at 0.7 | a test, which fails with the parameter at its default |
| In the bedroom and the street every one of those spells still changes at least one thing | the same test |
| With the default, today's places and today's frames | **before you edit,** draw the bedroom and the hillside with `look.mjs` at `--levels 1 --versions 0 --seconds 5,15` and keep the frames. After the edit, with the new parameter left out of the copy of the draft, every frame has the same bytes. No test on record would notice: they compare one clip with another, or read the draft's own figures |
| `object-alteration.test.mjs`, `changed-things.test.mjs`, `moved-and-misread.test.mjs` pass | say which lines you changed and why |
| What was counted is what is drawn | for one version each of the hillside, the bedroom and the street, the frames before and after a blink, with nothing else at work, differ where the count says so and nowhere else |
| The documents | the parameter in `web/README.md` or `docs/EFFECTS.md`, where the others are; the entry's `source` in the draft says what was measured, and that it is guessed |

Tests that ask for a changed thing on the hillside: as far as is known only `changed-things.test.mjs`, in its first, third and fourth tests (the shape, "every blink changes one", the strip at the edge). The bedroom is in the first and third already: the hillside leaves their list. In the fourth the bedroom takes the hillside's place, with a limit of its own from what you measure (a reader counted a deep strip at 24 of 192 blinks, at most 0.037 deep; the hillside's limit was 45). Look for others with `grep -l deliriants web/tests/*.mjs`. Do not take a test out.

**Commit and push step 1 by itself, and read its CI run.** It is merged whatever becomes of step 2.

## Step 2: a trial indoors

In a room the same warp bends what is long and straight and runs through the ring: the frame of the standing mirror, a curtain, the edge of a table (`docs/reports/FX-109.md`, "What is wrong with the pictures"). FX-109 left it there: "A patch that takes the outline of a thing would be needed."

**Try that, behind a parameter that is 0 today.** A picture on the wall hangs crooked, and the wall behind it is not bent at all. A mask from how far each point's colour is from the colours round the square; the thing drawn turned or moved over what lies behind it; what it uncovers filled from the surroundings. It is only for a thing with a plain surface round it. For all others say which is better, today's warp or nothing.

What stands in its way, as far as it is known: the 36 rows of coarse light do not see a thin trunk or a cord (3 to 5 pixels wide at 960), so an outline needs a finer reading. Make it inside `object-alteration`: `apparitions`, `long-shadows` and `peripheral-information-misinterpretation` read `coarseLightOf` too, and it does not change. On a clip the places ride along by `info.moved`, which knows a slide and no zoom, so a mask can drift off its thing and show a double edge.

Then `drifting` in this draft, for its waver in straight things: today's figures, half of them, and 0. Its source says what it is built to. If the picture looks dead without it, say so.

### Draw

With `docs/work-orders/DR-19/look.mjs`, which draws the page's own course frame by frame. Its head says how. Always give `--profile`, `--scenes`, `--versions` and `--levels`: it draws LSD at 1 otherwise.

**A copy of the draft keeps every entry in its place.** Seeds and spreads go by the place in the list, so a copy with only `blinks` and `object-alteration` in it would blink at other seconds and change other things. Set the strengths of the others to `[[0, 0]]`. Name each copy `deliriants-draft.json`, in a folder of its own.

Make the sheets from the saved frames, each at least 480 wide: the tool's own sheet is too small to judge an edge by. Draw at `--width 960`.

1. **Pairs,** `blinks` and `object-alteration` alone at work, `--levels 0.7 --seconds 5,15`: the bedroom, the living room and the street, versions 0, 1, 5 and 7. Second 5 once for each, then second 15 as after step 1 and with the outline. This is the sheet the choice is made from.
2. **The worst on record,** the same way at `--levels 1`: the living room, version 7, seconds 5 and 22; the bedroom, version 0, seconds 5 and 16.
3. **On a moving picture,** the outline on `play:room`, `--levels 0.7`, versions 0 and 1, seconds 13, 15 and 18, close to the thing.
4. **`drifting`,** the whole draft at 0.7 on `play:hillside`, version 7, second 17: today's, half, 0. A still cannot show whether the picture looks dead, so also 6 seconds of each with `--seconds 14 --run 6`, made into a clip in `out/`, watched frame by frame, with what you saw in the report.
5. **Upright,** 390 by 844, the whole draft at 0.7: the bedroom, versions 0 to 5, second 17, after step 1 and with the outline. These frames stay as wide as they are drawn.

Keep each sheet under 400,000 bytes, and at most ten of them, in `docs/reports/DR-22/`.

## What must stay

- A change is seen only after a blink, and holds still until the next. No thing moves while it is looked at.
- What FX-109 settled: no fold, no strip of mirrored picture at the edge deeper than today's, and the paper page on the wall as it is.
- Nothing from horror films, and nothing is drawn that is not in the picture. [The owner's word.]
- The people, the chair, the insects and the closed eyes are not touched.

## Report

`docs/reports/DR-22.md`, at most a page and a half: the scores and the figure chosen; each check of step 1; for the outline, what it looks like at its best and at its worst, and on which picture; the time a blink takes to choose its places, before and after; whether you would take it, and what it would still need; what you would do with `drifting`. An honest "the outline is not better than today" is a result.

After step 2 stop: the main session answers with its choice, and you build that to last, with tests, in the same session.
