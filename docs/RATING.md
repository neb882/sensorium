# How renders are rated

The design of the rating page, as the orchestrator settled it on 2026-12-02 from the adviser's recommendation.
The owner decided the same day that a rating page is built beside the tuning, keeps a rater's choices in a file on
the rater's own device, and sends nothing anywhere. The owner answered on 2026-12-03 who rates:
the owner and people the owner picks, both from the first set (`docs/PROGRESS.json`, `decisions_in_force`). Each rater's
choices are saved to a file on their own device, nothing is sent, and the owner gathers the files. The page is built as
`web/rate.html` (WB-17, `docs/page/rating.md`, "The rating page").

## What a sitting is

- **One substance at a time, each with its own count and order.** (WB-41, 2026-12-05. The rule was one substance a
  sitting; the main session records the change in `docs/PROGRESS.json`.) The page offers the sets of
  `web/rate/sets/index.json`, one for each substance, in that order. On the first screen the rater chooses, for each,
  what their answers rest on, or skips it ("Skip: I do not know this one"), because someone may know one substance well
  and another not at all. The sitting then asks about each substance that was not skipped, one after another, each with
  its own count of every clip, its own parity frame and its own seeded order. At every trial the page says which
  substance it asks about, and nothing else about the renders. After a substance's last trial the rater may write a
  comment. Between two substances the page offers to start the next, skip it, or stop and save. The first screen says
  about how long each takes: its trials times the clip's seconds, times 1.5 for choosing, in whole minutes (the 1.5 is
  guessed, not timed).
- **16 trials:** 2 scenes, 4 comparisons, each shown twice with the sides swapped. About 10 minutes (guessed, not
  timed).
- **A trial** shows two silent clips of 12 seconds side by side, stacked on a phone, made live in the page from the
  CC0 photograph (`docs/images/README.md`) under a fixed slow pan, at 24 frames a second and 480 by 270, at one
  intensity. Clips and not stills, because a draft such as `docs/drafts/ketamine-4.json` comes and goes in bursts
  that a still cannot show. Made live and not from files, because no video file is committed
  (`tests/test_rules.py`): a trial is data (scene, pan, profile, intensity, seeds), the same seeds on both sides.
- **It asks** which of the two is closer to what the rater remembers or knows of the substance: left, right, or "I
  see no difference". Then, if they want, how close their choice is, from 1 to 4. A button held down shows the
  unaltered clip. A clip plays once, with "Play again" and no loop.
- **The rater is told,** before the first trial, and at every trial for the substance asked about: that both clips are approximations and
  neither is right; the flash warning, with two choices (see "Flashing"); and that nothing leaves the device. No profile's name, draft
  number, effect name or intensity is shown at any time.
- **Blinding:** sides and order come from a seeded shuffle. A comparison seen twice with the sides swapped and
  answered differently gives no vote.

## What is compared first

Every set has the same five sides and four comparisons, for whichever substance it asks about (WB-42, 2026-12-05; before it
the rule was written for ketamine and then psilocybin).

| Side | What it is |
|---|---|
| `s1` | the profile's draft, as `web/profiles/` has it when the set is made |
| `s2` | the oldest version of the same profile that is kept |
| `s3` | the unaltered clip |
| `s4` | the draft at intensity 0.5 (the same profile as `s1`, on purpose) |
| `s5` | another profile's draft, asked about this one |

| Pair | What the answer changes |
|---|---|
| `s1` against `s2`: the newest draft against the oldest kept version | Whether the tuning since the oldest version is a step toward what raters remember. For ketamine the oldest kept version is `tests/profiles/ketamine.json`, which the drafts left when they dropped tracers and double vision for effects taken from video 1: if it wins, tuning against one video stops. |
| `s1` against `s3`: the draft against the unaltered clip | If the unaltered clip wins or ties, tuning detail does not matter yet and the method is in question. |
| `s1` against `s4`: the draft at intensity 1 against the same draft at 0.5 | The owner chose on 2026-12-03 that the drafts aim bold, with the fainter tuning against the references near 0.5 (`docs/PROGRESS.json`, `decisions_in_force`). If raters choose 0.5, the top of the slider comes down. |
| `s1` against `s5`: the draft against another profile's, asked about this one | If raters cannot tell them apart, work on each class comes before work on each substance. |

The sets made so far (the table is in `web/tests/make_set.py`, `SETS`; every figure of every profile is a guess that nobody has rated):

| Set | Substance shown to the rater | `s1` | `s2` | `s5` |
|---|---|---|---|---|
| `ketamine-2` | ketamine | `ketamine-draft` | `tests/profiles/ketamine.json` | `psilocybin-draft` |
| `psilocybin-1` | psilocybin | `psilocybin-draft` | `docs/drafts/psilocybin-1.json` | `lsd-draft` |
| `lsd-1` | LSD | `lsd-draft` | `docs/drafts/lsd-1.json` | `psilocybin-draft` |
| `dmt-1` | DMT | `dmt-draft` | `docs/drafts/dmt-1.json` | `lsd-draft` |
| `deliriants-1` | deliriants | `deliriants-draft` | `docs/drafts/deliriants-1.json` | `ketamine-draft` |

The last two sets (WB-44) have sides only the page draws. `dmt-draft` names `transformations` and `geometry`, and
`deliriants-draft` names `projections` and `apparitions`: prototypes, which only the page draws (`web/prototypes.json`), so
the Python cannot render `s1` and `s4` of either set. Those two sides are held only to the test browser's own count: the set
holds a `page` figure for each (the count of the clip as the test browser drew it when the set was made) and no `python`
one, and a sitting's count of such a clip is compared with it and never leaves the clip out (see "A set keeps its own
profiles" and "Flashing"). Their `s2`, `s3` and `s5` are drawn by the Python as in the other sets. The parity frame of each
covers `s1` with the prototypes taken out: the Python's render of the profile without them, which the page's render of the
same reduced profile is held to within 2 levels. Every figure of every profile in every set is a guess that nobody has rated.

Intensities in order wait until the named dose ranges are tied to intensities.

## The file a sitting saves

One JSON file, saved by the rater through the browser's own download. It is of `format` 2 (WB-41); `format` 1 held one
substance and no comment. `flashing` was added to format 2 by WB-42, before any file of it reached anyone but the tests, so
the format stays 2; a file of format 1 or 2 without it was made before the choice existed and is read as one with no
answer.

- **For the sitting:** `kind`, `format`, `sitting` (a random string, only to drop a file handed in twice), `label`: a
  name or label the rater types, optional (`null` when left empty), kept in the file on their device and never sent, so
  that the owner can tell the files apart (the orchestrator, 2026-12-03, after the owner's answer on who rates),
  `flashing` (`"as-made"` or `"reduced"`: how the rater chose to have the clips shown, WB-42), `shown_size`, and `sets`: one entry for each set of the list that passed its check, in the list's order. A set that
  failed its check is not in the file.
- **For a rated substance:** `set` and its `set_sha256` (which comparisons, scenes and seeds), `basis`, `order_seed`,
  `parity` (one known frame against the Python's: largest and mean difference), `refused`, `differs` (WB-44: a list, empty
  when there is none, with one `{ scene, side, counted, record }` for each clip only the page draws whose count was not within
  0.5 of the set's own record of it: `counted` is this device's figure and `record` the set's), `trials` and `comment`: the
  rater's own words after that substance, trimmed, or `null` when the box was left empty.
- **For a substance skipped, on the first screen or between two:** `set`, `set_sha256` and `"basis": "skipped"`, and
  nothing else. **For one not reached, because the rater stopped:** the same with `"basis": "not-reached"`.
- **For each trial:** `comparison`, `scene`, `left`, `right`, `answer`, `chosen`, `close`, `ms`, `plays`, `rate`
  (frames drawn against frames due), `damped` (whether the page's flash guard softened it) and `counted` (the worst
  block's flashes a second on each side).
- **Left out:** the time of day, the browser's or graphics card's name, and any free text but the label and the
  comments.
- **One question about the rater for each substance,** `basis`, optional, with "rather not say" chosen until they change
  it: the answer rests on my own memory, on what I have read or watched, or rather not say; or "skip". Nothing about
  how often, how recently or how much, and no usage content of any kind. Before it is answered, the page says that "my
  own memory" in a saved file is a statement about the rater, and that the file is theirs to keep or hand on.
- **A comment** has at most 2,000 characters. The page tells the rater that it is saved in their file and nowhere else,
  and asks for no amounts and nothing that says who they are.

A whole file of format 2, from a sitting that rated the first substance, skipped the second on the first screen and
did not reach the third (the trials are cut to two; a real file holds all of a set's):

```json
{
  "kind": "sensorium-rating",
  "format": 2,
  "sitting": "5d0e2c7a91b4f836",
  "label": "first try",
  "flashing": "as-made",
  "shown_size": [480, 270],
  "sets": [
    {
      "set": "ketamine-2",
      "set_sha256": "0000000000000000000000000000000000000000000000000000000000000000",
      "basis": "memory",
      "order_seed": 1894201133,
      "parity": { "max": 1, "mean": 0.02 },
      "refused": [],
      "differs": [],
      "trials": [
        {
          "comparison": "c2", "scene": "rise", "left": "s3", "right": "s1", "answer": "right", "chosen": "s1",
          "close": 3, "ms": 4210, "plays": 1, "rate": 0.99, "damped": false, "counted": [0.5, 1]
        },
        {
          "comparison": "c1", "scene": "across", "left": "s1", "right": "s2", "answer": "none", "chosen": null,
          "close": null, "ms": 2950, "plays": 2, "rate": 0.98, "damped": false, "counted": [1, 1.5]
        }
      ],
      "comment": "The edges looked too sharp."
    },
    { "set": "second-1", "set_sha256": "1111111111111111111111111111111111111111111111111111111111111111", "basis": "skipped" },
    { "set": "third-1", "set_sha256": "2222222222222222222222222222222222222222222222222222222222222222", "basis": "not-reached" }
  ]
}
```

(The names and figures are made up for the example.)

## Putting files together

Raters hand their files to the owner privately. They go under `out/ratings/`, which git ignores, and are never
committed. `tools/count_ratings.py` (WB-43, `tools/README.md`) reduces each sitting to one vote a comparison and prints
the counts: the rule is at the top of the tool. A comparison's four trials give a vote only when no scene's two
showings disagree and the scenes agree with one another. It prints no label, comment or file name, sets aside a file
handed in twice, and says where a comparison reaches the bar of "What a result lets a document say". Only the counts
are committed, and `basis` is split only where every cell of a row has 5 or more sittings. A test refuses a ratings
file in the repository (`tests/test_rules.py`). No file has been handed in yet, so the tool has run only on files
made for its tests.

- **Format 1** (before WB-41) is read as one rated substance with no comment: its top fields `set` to `refused` and
  `trials` are the entry of a format 2 file's `sets`. A rated substance of a file is one sitting for the counts, so a
  file that rated two substances is two sittings, one for each. Entries that are `skipped` or `not-reached` count as
  none. The tool reads both formats so.
- **A comment** is a rater's own words and may say something about them. A file handed in stays out of the repository,
  comments and all. The main session writes what a comment taught it in its own words, with no amounts and nothing that
  says who wrote it. A comment can point at what to change in a profile; it changes no figure's standing, which only
  the blind counts do.

## What a result lets a document say

- A whole profile's result is a sentence, never a standing word: "In blind forced choice (set S), k of n sittings
  chose it over X; j saw no difference."
- An effect's standing becomes "rated" only when a comparison changed that effect alone, with at least 6 sittings
  from memory by 6 people, and the result is written beside it.
- "Preferred" needs a two-sided sign test under 0.05 across sittings: at least 6 of 6, 8 of 9, 9 of 10 or 10 of 12
  (worked out by the adviser and checked by the orchestrator).
- Never "accurate" or "validated". The owner has watched video 1 and earlier renders, so a sitting by the owner is a
  pilot and is said to be one.

## A set keeps its own profiles

A set rates the profiles as they were when it was made (WB-35). `make_set.py` writes a copy of each profile it shows,
byte for byte, beside the set (`web/rate/sets/NAME/PROFILE.json`), and the set names each copy by its sha256. The page
reads the copies and refuses the set only when a copy or the photograph no longer matches. A profile of `web/profiles/`
can therefore be tuned without the set being made again; to rate it as it is now, make a new set. [Since HK-02 the
page's profiles are tuned in place, and a set that named them by their files failed CI after every tune. A rating is of
the profile as it was rated.]

A set also keeps its own parity frame (WB-42): `web/rate/sets/NAME/parity.png`, the Python's render of `rise` at 6 seconds
through the set's first side, which the set names as `sets/NAME/parity.png`. The page's own render of the same frame is held
to it within 2 levels, so a set measures how far the rater's device draws from the Python for that set's own profile. The
command that makes a set is `uv run web/tests/make_set.py --set NAME`.

**A side only the page draws** (WB-44) is one whose profile, after its `without` list, names an effect of
`web/prototypes.json` or, since FX-55, an effect whose page module says `follows: true` or `dims: true`
(`symmetrical-texture-repetition`, `drifting` and `environmental-patterning`). The rating page rates what the page shows, and
on the moving scenes the page sticks those effects to the scene and dims them on a move, which the Python does not, so the
Python's render is no longer the clip the page draws (`make_set.py`'s `page_drawn`, and `page_figures.mjs`, read the flags). The set holds `page[scene][side]`, `{ output, input }`, for such a clip, in place of
`python[scene][side]`, and every clip of a listed set has exactly one of the two. A set with no such side has no `page`.
Making one takes two steps, because the page must count the clips before the figures can be written:
`uv run web/tests/make_set.py --set NAME` (the set, its copies and its parity frame, with no count of those sides), then
`node web/tests/page_figures.mjs NAME FIGURES.json` (the test browser counts each such side in both scenes), then
`uv run web/tests/make_set.py --set NAME --page FIGURES.json` (adds `page` and changes nothing else).

The seeds of a side have one entry for each effect of the profile as its file has it, in the file's order, whatever is taken
out: the entries of the effects taken out (the page-only effects of a page-only side's Python render, and the side's `without`
list) are `null`, and the page takes out the same places from the seeds as it takes out of the profile. The seeds come from the Python's
render of the profile with those effects taken out, so they are not what a Python render of the whole profile would give
(no such render exists). A `null` at a prototype gives the page's own seed for that place, the same on every run. In a set's
`parity`, `without` may list effects taken out of the side for that frame only: the page-only effects of the set's first
side.

**Made again for FX-55** (2026-12-07): the five sets on record, `ketamine-2`, `psilocybin-1`, `lsd-1`, `dmt-1` and
`deliriants-1`, were made again with the three commands above, since each has a side that names one of the three effects that
stick or dim in the page (in `deliriants-1` its drafts' `drifting`, on sides that were page only already, whose figures were the
page's before the effects stuck). No rating had been handed in. Each set was made again from its own copies of its profiles,
put for the commands where `make_set.py` reads each profile and taken away after, so every set shows the same drafts as before,
byte for byte, and only its figures, seeds and parity frame changed. [A first try took the profiles from `web/profiles/` as they
were that day. The ketamine draft had gained `blinks` and a `closed` list since the sets were made (FX-47): the page draws the
closed picture behind the eyelids where the Python draws black, so its sides in `ketamine-2` and `deliriants-1` were 135 levels
from the Python at frames 0 to 2. That is not a change of FX-55, so the sets kept their copies.] The short test set,
`web/tests/rate-set-24.json`, was not made again.

## Flashing

Flashing is warned of and not capped (`CLAUDE.md`, "Hard rules"; the owner's word of 2026-12-04), and the rating page follows
it from WB-42. The first screen says that the clips move and some can flash more than 3 times a second, and that flashing
pictures can trigger seizures in people with photosensitive epilepsy. (No clip of the first three sets flashes that
much, by the count. Of the five sets, by the count of WB-44, one side flashes over 3 times a second: `s1` of `dmt-1`, the DMT
draft at intensity 1, at 6.5 on the worst block in both scenes, where its input is 0.5 (FX-42 measured the DMT draft at 6.5 on
the test video). No other clip of any set is over 1.5. (Made again for FX-55: `s1` of `dmt-1` is still 6.5 in both scenes,
and no other clip is over 1.) A clip counts for what the test browser drew, and the count is the
project's own first try.) It then offers two choices of one group, neither chosen at first
(where the device asks for reduced motion, "Reduce flashing" is):

- **Show the clips as made.** The clips play with the page's live guard off.
- **Reduce flashing.** The page turns a clip down when it starts to flash. A softened clip is not quite the clip that was made,
  and a trial where the guard softened it is marked `damped` in the file.

The start button is off, with a line that says why, until one is chosen, and the file's `flashing` holds the choice.

Every clip of a set is still drawn off screen before a substance's first trial, through the page's own count
(`web/lib/flash.js`), and the figure is saved with each trial (`counted`). No clip is left out for flashing. A clip is left
out only when its count differs from the Python's, which the set records, by more than one swing (`AGREE`, 0.5): that
means the page and the Python do not draw the clip alike. A clip only the page draws (WB-44) is never left out: the set
records the test browser's own count of it, and when the rater's device counts it more than one swing from that record the
saved file lists the clip in `differs`, and the clip is shown all the same. Whoever makes a set also counts each clip with `sensorium render`
and records the figure in the set. The adviser timed the count of 48 frames at 480 by 270 at 7 to 15 seconds in the test
browser, so a clip takes about a minute to count before a sitting (measured on the cloud machine in software; not timed on a
real device). The page states that its count is the project's own first try, is not checked against an established tester
and does not look for saturated red.

## What waits

Sound (none in a sitting, so no loudness question), a rise,
volunteers (a private way to hand in files and a reading of GitHub's policies come before any), the counting tool's report,
and any reveal of which side was which after a sitting.

## When the design changes

- If `parity` is over 2 levels or `rate` under about 0.9 on the owner's devices: the clips are made by the Python
  ahead of time instead, at the cost of the loss that encoding brings.
- If swapped trials disagree in more than a third of comparisons: shorter pairs that change one effect each.
- If volunteers rate before the owner: the private hand-in and the policy reading come first.

Before the rating page is merged, the orchestrator reads GitHub's Acceptable Use Policies again (`CLAUDE.md`, "Nothing
here conflicts with GitHub's policies"): the page saves what a visitor chooses, on their device.
