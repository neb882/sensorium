# How renders are rated

The design of the rating page, as the orchestrator settled it on 2026-12-02 from the adviser's recommendation.
The owner decided the same day that a rating page is built beside the tuning, keeps a rater's choices in a file on
the rater's own device, and sends nothing anywhere. The owner answered on 2026-12-03 who rates:
the owner and people the owner picks, both from the first set (`docs/PROGRESS.json`, `decisions_in_force`). Each rater's
choices are saved to a file on their own device, nothing is sent, and the owner gathers the files. The page is built as
`web/rate.html` (WB-17, `web/README.md`, "The rating page").

## What a sitting is

- **One substance a sitting.** The page says which substance the sitting asks about, and nothing else about the
  renders.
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
- **The rater is told,** before the first trial: the substance asked about; that both clips are approximations and
  neither is right; the flash warning, with an opt-in; and that nothing leaves the device. No profile's name, draft
  number, effect name or intensity is shown at any time.
- **Blinding:** sides and order come from a seeded shuffle. A comparison seen twice with the sides swapped and
  answered differently gives no vote.

## What is compared first

Ketamine first, then the same four for psilocybin.

| Pair | What the answer changes |
|---|---|
| The newest draft against `tests/profiles/ketamine.json` | The drafts dropped tracers and double vision for effects taken from video 1. If the old profile wins, tuning against one video stops. If the draft wins, it is published. |
| The newest draft against the unaltered clip | If the unaltered clip wins or ties, tuning detail does not matter yet and the method is in question. |
| The newest draft at intensity 1 against the same draft at 0.5 | The owner chose on 2026-12-03 that the drafts aim bold, with the fainter tuning against the references near 0.5 (`docs/PROGRESS.json`, `decisions_in_force`). If raters choose 0.5, the top of the slider comes down. (Until 2026-12-03 this row asked whether `colour-suppression` stays; that question waits.) |
| The ketamine draft against the psilocybin draft, asked about ketamine | If raters cannot tell them apart, work on each class comes before work on each substance. |

Intensities in order wait until the named dose ranges are tied to intensities.

## The file a sitting saves

One JSON file, saved by the rater through the browser's own download.

- **For the sitting:** `kind`, `format`, `set` and its `set_sha256` (which comparisons, scenes and seeds),
  `sitting` (a random string, only to drop a file handed in twice), `order_seed`, `basis`, `parity` (one known
  frame against the Python's: largest and mean difference), `shown_size`, and `label`: a name or label the rater types,
  optional (`null` when left empty), kept in the file on their device and never sent, so that the owner can tell the
  files apart (the orchestrator, 2026-12-03, after the owner's answer on who rates).
- **For each trial:** `comparison`, `scene`, `left`, `right`, `answer`, `chosen`, `close`, `ms`, `plays`, `rate`
  (frames drawn against frames due), `damped` (whether the page's flash guard softened it) and `counted` (the worst
  block's flashes a second on each side).
- **Left out:** the time of day, the browser's or graphics card's name, and any free text but the label.
- **One question about the rater,** `basis`, optional, with "rather not say" chosen until they change it: the
  answer rests on my own memory, on what I have read or watched, or rather not say. Nothing about how often, how
  recently or how much, and no usage content of any kind. Before it is answered, the page says that "my own memory"
  in a saved file is a statement about the rater, and that the file is theirs to keep or hand on.

## Putting files together

Raters hand their files to the owner privately. They go under `out/ratings/`, which git ignores, and are never
committed. A tool reduces each sitting to one vote a comparison and prints the counts. Only the counts are
committed, and `basis` is split only where a cell has 5 or more sittings. A test refuses a ratings file in the
repository. None of this is built yet.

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

## Flashing

No clip reaches the rater before its flashing is counted. Each clip of a set is drawn off screen first, through
the page's own count (`web/lib/flash.js`), and a clip over the limit is refused and the trial left out. The page's
live guard stays on while clips play, and a trial where it softened the picture is marked. Whoever makes a set
also counts each clip with `sensorium render` and records the figure in the set. The adviser timed the count of
48 frames at 480 by 270 at 7 to 15 seconds in the test browser, so a clip takes about a minute to count before a
sitting (measured on the cloud machine in software; not timed on a real device). The page states that its count is
not checked against an established tester and does not look for saturated red.

## What waits

Sound (none in a sitting, so no loudness question), psilocybin's set, a rise, volunteers (a private way to hand in
files and a reading of GitHub's policies come before any), the counting tool's report, and any reveal of which side
was which after a sitting.

## When the design changes

- If `parity` is over 2 levels or `rate` under about 0.9 on the owner's devices: the clips are made by the Python
  ahead of time instead, at the cost of the loss that encoding brings.
- If swapped trials disagree in more than a third of comparisons: shorter pairs that change one effect each.
- If volunteers rate before the owner: the private hand-in and the policy reading come first.

Before the rating page is merged, the orchestrator reads GitHub's Acceptable Use Policies again (`CLAUDE.md`, "Nothing
here conflicts with GitHub's policies"): the page saves what a visitor chooses, on their device.
