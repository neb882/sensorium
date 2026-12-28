# How renders are rated

The design of the rating page, as the orchestrator settled it on 2026-12-02 from the adviser's recommendation.
The owner decided the same day that a rating page is built beside the tuning, keeps a rater's choices in a file on
the rater's own device, and sends nothing anywhere. The owner answered on 2026-12-03 who rates:
the owner and people the owner picks, both from the first set (`docs/PROGRESS.json`, `decisions_in_force`). Each rater's
choices are saved to a file on their own device, nothing is sent, and the owner gathers the files. The page is built as
`web/rate.html` (WB-17, `docs/page/rating.md`, "The rating page").

## What a sitting is

Since WB-74 (2026-12-26) the page asks for a pick among the five drafts. For each substance the rater knows:

1. **Five clips, one at a time: the five drafts.** "Which of the five is closest to what you remember or know of LSD?" The
   answer is one of them, or "None of them".
2. **The clip they chose, at 0.5, 0.75 and 1.** "The clip you chose, at three strengths. Which is closest?" The answer is one of
   them, or "I cannot tell". It is about the clip chosen, whichever it was: the substance's own draft would show the rater which
   clip was the answer.

- **Why a pick and not pairs.** Two to six people will rate. A pair says something only when all of six votes agree, and a vote
  takes four answers that agree. A pick among five is right by luck one time in five, so a few picks say something.
- **A clip** is 7 seconds of one of the main page's own scenes, `hillside` or `room`, sliding as it slides there, silent, 640 by
  360. It is shown up to 640 across. Each draft stands at the level its slider opens at, with `blinks` taken out, since a blink
  shuts the lids for 2 seconds or more of the 7. The effects are told that the eyes stay open (DR-30), so that somebody who comes is there within 0.3
  seconds, as on the main page before open eyes, and does not fade in.
- **A clip is one level held,** and not the main page's course: no climb, no way down, no closed eyes. What a draft times from
  the top is timed from the clip's start.
- **By lot, from the order seed:** the scene, which the five share, the order of the clips, a version for each, and the order of
  the strengths. No clip is shown a second time with sides swapped: a habit of place is right one time in five, which is luck.
- **A clip plays by the clock.** A slow device passes frames over, and the file says how many were drawn (`rate`).
- **No answer opens before every clip has ended once.** A clip stopped by another letter, by a hidden page or by lost graphics
  has not ended.
- **Every substance starts as "Skip".** A pick by someone who does not know is noise.
- **A clip that lacks a picture is not shown.** Where the pictures a clip draws did not come, the page says so and asks for them again at
  a press. The main page draws something plainer in their place, which here would be another clip.
- **A rater may withdraw.** "I do not know this one well enough" is on from the start of the first question. It ends the substance, and
  the file says `withdrawn` and holds none of its answers. At the second question "Cannot tell" is the answer for it.
- **A device too slow for its answers to count is told so,** on the comment screen, where a clip of the first question had under
  half its frames. The words name no clip.
- **No letter is slower than another for want of a file.** Before the first question of a substance each clip has waited for its
  pictures and drawn one frame out of sight. Nothing is held after that: the pictures of one draft take 164 MiB unpacked.
- **A sitting is done in one go.** The page keeps nothing. It asks before it is left, from the first clip that has ended until all is saved, where the browser
  lets it. Between two substances "Save so far" saves what there is.
- **The rater is told** that every clip is only an approximation, and to choose the nearest even if it is not very near, on the first
  screen and, where the window has room for it, at every question; the
  flash warning, with two choices; and that nothing leaves the device. No profile, effect, scene or level is named.
- **The time:** about 2 minutes a substance, which is each clip played twice (guessed, not timed).

Between two substances the page offers to start the next, skip it, stop, or save so far, and after each the rater may write a
comment. That is the same for both kinds of set.

### What a sitting of pairs is

The sets of pairs are off the list since WB-74. Their files, code and tests stay: a pair with one effect in and out is still the
way an effect is rated. This is how such a set is asked about.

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

## What is compared

The five sets on the list are `ketamine-3`, `psilocybin-2`, `lsd-2`, `dmt-2` and `deliriants-2` (WB-74). Each asks about one
substance, with its own draft as `s1` and the other four as `s2` to `s5`. What became of the four pairs asked before:

| Pair | Now |
|---|---|
| draft against oldest version | dropped: it asked whether tuning against one video was a step forward, and the drafts draw on several now |
| draft against the unaltered clip | "None of them" |
| draft at 1 against 0.5 | the second question, which keeps its reason: if raters choose 0.5, the top of the slider comes down |
| draft against another profile's | the first question, against all four others |

### The sets of pairs

Every set of pairs has the same five sides and four comparisons, for whichever substance it asks about (WB-42, 2026-12-05; before it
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

The sets of pairs made so far (the table is in `web/tests/make_set.py`, `SETS`; every figure of every profile is a guess that nobody has rated):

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

One JSON file, saved by the rater through the browser's own download. It is of `format` 3 (WB-74). The rest of this section
describes format 2, and format 3 is the same but for this:

- **At its top** it has `seen_page` (`"yes"`, `"no"` or `null`: whether the rater had used the main page before) and `code`:
  `files`, how many of the page's own scripts and lists were read, and one `sha256` over them. [A set freezes the drafts and
  not the effects' code. Without this, files drawn by different code look alike.] `code` is `null` where it could not be read.
- **A rated set of drafts** has `picks` in place of `trials`, `refused` and `differs`. A pick holds `question` (`"which"` or
  `"strength"`), `place`, `clips` in the order shown, `answer` (a letter from A, or `"none"`) and `ms`, from the end of the last
  clip to the answer. A second question the rater never answered is not in the file.
- **A substance the rater withdrew from** has `"basis": "withdrawn"` and nothing else but its set, as a skipped one has.
- **"Save so far" and the last save** write the same `sitting`. Where both are handed in the fuller one is counted.
- **A clip** of a pick holds `side`, `version`, `intensity`, `plays`, `rate` (the share of its frames that were drawn, the least
  of its plays), `damped` and `counted` (the worst block's flashes a second, the most of its plays). `counted` from a clip whose
  frames were passed over is too low.

```json
{
  "question": "strength", "place": "room", "answer": "B", "ms": 2310,
  "clips": [
    { "side": "s3", "version": 1190482211, "intensity": 1, "plays": 1, "rate": 0.98, "damped": false, "counted": 1 },
    { "side": "s3", "version": 1190482211, "intensity": 0.5, "plays": 2, "rate": 0.97, "damped": false, "counted": 0.5 },
    { "side": "s3", "version": 1190482211, "intensity": 0.75, "plays": 1, "rate": 0.98, "damped": false, "counted": 0.5 }
  ]
}
```

(The figures are made up for the example.)

Format 2 came with WB-41; `format` 1 held one substance and no comment. `flashing` was added to format 2 by WB-42, before any file of it reached anyone but the tests, so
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
- **One question about the rater for each substance,** `basis`, optional, with "Skip" chosen until they change
  it (WB-74; "rather not say" before): the answer rests on my own memory, on what I have read or watched, or rather not say; or "skip". Nothing about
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
are committed, and only those that `--json` writes. `basis` is split only where two bases or more were given, each in 5 files or more. A test refuses a ratings
file in the repository (`tests/test_rules.py`). No file has been handed in yet, so the tool has run only on files
made for its tests.

- **Format 1** (before WB-41) is read as one rated substance with no comment: its top fields `set` to `refused` and
  `trials` are the entry of a format 2 file's `sets`. A rated substance of a file is one sitting for the counts, so a
  file that rated two substances is two sittings, one for each. Entries that are `skipped` or `not-reached` count as
  none. The tool reads every format so.
- **Format 3** (WB-74) is read for its picks. For each set the tool prints how often its own draft was picked, each other, and
  none, and the strengths, only where the clip chosen was its own draft. A file whose pick does not fit its set is set aside.
- **A question in which any clip was drawn at under half its frames** (guessed) is counted apart and enters no bar: nobody can
  judge a slide show against a smooth clip.
- **All substances together,** by substance and not by set, once for raters new to the main page and once for the others. [Someone
  who has used the page may know a draft by sight.] The tool says where the sittings of a substance hold different sets or were
  drawn by different `code`.
- **A sitting whose parity frame is over 0.5 of a level from the Python's on average** is counted apart as well, or one whose file does
  not say. [The device draws the drafts otherwise. The five sets give under 0.005 in software; no graphics card was tried, so the
  limit is looked at again if the owner's own trial passes it.] It sees only the draft's effects that the Python draws, in one frame:
  of 41 effects left out one at a time, 11 did not show, trails and haze among them.
- **A softened clip stays in the bars,** since a visitor may see it so. The tool prints how many files and first questions had one.
- **The verdict is for every rated sitting, whatever its `basis`.** A second line gives it for "my own memory" alone, and only
  that one may be described as raters who remember. It is for the owner's eyes: unless two bases or more were given for each
  substance of the group, each in 5 files or more, the line says it is not to be committed, and `--json` leaves it out. [Five files, all
  from memory, would say of each of the five what they remember.] It gives no figures for a substance that falls short. No split of a set by `basis` is given where that of a part of the same files is withheld, since the rest could be
  had by subtraction. Files are counted there and not rated substances, since one person's five substances are one person's.
- **What may be committed is what `--json` writes,** and nothing else that is printed. A rated entry goes into it only where its first
  question counts and 5 files or more of the same group had such an entry of the same set. A count is committed again only where every
  set and group in it, and each `basis` of each where a split or the line for memory is given, has gained five files or none (files with
  one label as one), since two counts one file apart give that file away.
- **Files with one label count as one** towards those 5, and towards the 3 that a word needs.
- **A line that names files by their place says that it is not to be committed.** Two files with the same label are named so, without
  the label: they may be one person's.
- **A comment** is a rater's own words and may say something about them. A file handed in stays out of the repository,
  comments and all. The main session writes what a comment taught it in its own words, with no amounts and nothing that
  says who wrote it. A comment can point at what to change in a profile; it changes no figure's standing, which only
  the blind counts do.

## What a result lets a document say

### Of picks

The bars were fixed on 2026-12-26, before any file was handed in. They are for all substances together. Chance is 1 in 4, or the
largest share of the questions that one substance holds, whichever is greater. [1 in 4: a rater may pass over a clip they gave to
another substance. The share: someone who picks the same striking clip whatever is asked is right that often.]

- **Told apart:** so many right that chance gives as many less than 5 times in 100.
- **Not told apart:** fewer than that, and so few that someone right 6 times in 10 gives as few less than 5 times in 100.
- **Inconclusive:** anything between.
- **Under 3 files no word is given,** only "too few files for a word": one person's picks are not a verdict.

| Questions | Told apart from | Not told apart at | Someone right 6 times in 10 reaches it |
|---|---|---|---|
| 3 substances, 3 files | 6 of 9 | 2 or fewer | 0.48 |
| 3 substances, 5 files | 9 of 15 | 5 or fewer | 0.61 |
| 5 substances, 3 files | 8 of 15 | 5 or fewer | 0.79 |
| 5 substances, 5 files | 11 of 25 | 10 or fewer | 0.97 |
| 2 substances, 3 files | 6 of 6 | 1 or fewer | 0.05 |
| 1 substance | never told apart | | |

"Not told apart" means fewer right than someone right 6 times in 10 would get, and not that the picks were luck: at 10 of 25 it is said
at twice what luck gives.

**What the bar takes for granted.** It takes each pick as independent of the others, and they are not. Raters who share one idea of
what a name looks like can pass together about 1 time in 10, and not 1 in 20 (worked out in the review of WB-74). The last column says
how often a good draft misses the bar: with 3 files on 3 substances, half the time.

**When it is read.** Once, when the raters agreed on beforehand have handed in their files. [A count read after each file will pass
some day by luck.]

**How it is quoted.** Always with its number of files and its figures by substance. The owner's own sitting is a pilot: it goes in a
folder of its own and is counted apart.

**"None of them".** Where most of the misses are nones, the word is "not told apart: most said that none is close". That puts the
drafts or the method in question, and says nothing of the differences between the drafts.

**What it allows.** "Told apart" says that raters pick a substance's own draft more often than luck. It does not say that a draft
is accurate, and no effect's `standing` changes. The five are shown at different levels, and DMT's and ketamine's are the most
striking. So a rater may tell them apart by strength, or by what is commonly said of a substance: a result is not about any one
effect, and one for DMT or ketamine alone says least.

### Of pairs

- A whole profile's result is a sentence, never a standing word: "In blind forced choice (set S), k of n sittings
  chose it over X; j saw no difference."
- An effect's standing becomes "rated" only when a comparison changed that effect alone, with at least 6 sittings
  from memory by 6 people, and the result is written beside it.
- "Preferred" needs a two-sided sign test under 0.05 across sittings: at least 6 of 6, 8 of 9, 9 of 10 or 10 of 12
  (worked out by the adviser and checked by the orchestrator).
- Never "accurate" or "validated". The owner has watched video 1 and earlier renders, so a sitting by the owner is a
  pilot and is said to be one.

## A set keeps its own profiles

**The five sets of drafts share one folder,** `web/rate/sets/drafts-1/`: a copy of each draft, byte for byte, and its parity
frame. `uv run web/tests/make_set.py --drafts` makes all five from the drafts as they are. Each names its folder in `copies`, and
holds the sha256 of each copy and of each scene's photograph (`places`). They hold no count, since the page alone draws them. The
parity frame is 480 by 270, and not the clips' 640 by 360, to stay under the limit on a file's size. **Once a set has been handed
to a rater, sets made again take new names and a new folder.** [A file names its set by name and sha256, and the tool counts a
pick only with the set's own file on hand.] The command stops where a set of that name is there with other bytes, unless `--again` is
given. `--drafts --check` names the drafts that have changed since. A file whose set is no longer on hand is counted by taking that
set's file from git, as it was then, and giving its folder with `--sets`. `web/rate/sets/` is read as well, so files from before and
after a remake are counted together. `.gitattributes` keeps a checkout from changing the line
ends of a set, and with them its sha256.

The rest of this section is about the sets of pairs, but for the parity frame, which both kinds have.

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

For the sets of drafts (WB-74) nothing is counted before a sitting: a clip is counted while it plays, and the figure is saved
with it. There is no `refused` and no `differs`, and no clip is left out. The two choices below are the same. What is said below
of a count before the first trial is true of the pairs.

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

- If many questions of picks are counted apart as slow: the clips are too heavy for raters' phones, and are drawn smaller. The
  Python cannot draw these drafts ahead of time.
- For the pairs, if `parity` is over 2 levels or `rate` under about 0.9 on the owner's devices: the clips are made by the Python
  ahead of time instead, at the cost of the loss that encoding brings.
- If swapped trials disagree in more than a third of comparisons: shorter pairs that change one effect each.
- If volunteers rate before the owner: the private hand-in and the policy reading come first.

Before the rating page is merged, the orchestrator reads GitHub's Acceptable Use Policies again (`CLAUDE.md`, "Nothing
here conflicts with GitHub's policies"): the page saves what a visitor chooses, on their device.
