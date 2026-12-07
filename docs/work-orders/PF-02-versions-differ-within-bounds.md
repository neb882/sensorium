# PF-02: a profile's versions differ within bounds: spreads and choices

> **Status 2026-12-07:** written by the main session, then read by a reader the same day: its findings are written in. Not started.
> **2026-12-07:** for a builder. The machinery only: no draft in `web/profiles/` changes. A report file with the sheet
> the checks ask for.

**Branch:** `pf-02`, from the commit this order is on.

**Why.** Step 2 of "Versions by seed" (`docs/PROGRESS.json`, `decisions_in_force`; step 1 was WB-48). Today another
version of the page gives every effect another seed: the same picture with its chances rolled again. The owner asked
for versions that differ as experiences do, and the main session's answer, which the owner agreed to, was that such
variation has to be designed and held within bounds. Two things a profile cannot say today:

1. "This figure may be a little more or less from one version to the next" (a spread).
2. "This passage happens in one of several ways" (a choice). The first use is the way into the top of the DMT draft:
   written reports have a tunnel in about a tenth of accounts (`docs/REFERENCES.md`, "What written sources say of the
   way into the top of DMT"), and the draft has a tunnel every time.

Every figure a draft later puts in these keys will be a guess. This order builds the keys and changes no draft.

## What it does

### A spread on a parameter

A parameter written as an object (today its keys are `curve`, `waves` and `hears`: `web/lib/profile.js` about line
169, `sensorium/profile.py` about line 491) may hold one more key:

```json
"amount": { "curve": [[0, 0], [1, 0.6]], "spread": 0.25 }
```

- `spread`: a number above 0 and at most 0.5. Refused otherwise with
  `<where>.spread: must be a number above 0 and at most 0.5` (in the style of `comedown.dip`'s message).
- In a version other than the first, every value of the parameter's curve is multiplied by one factor
  `1 + spread * u`, with `u` from -1 up to 1 chosen once for that version, that entry and that parameter. The result
  is held to the parameter's range. Only the curve is scaled: `hears` and `waves` are left as written.
- A curve that is 0 at intensity 0 is still 0 there, so intensity 0 stays the input unchanged.
- It may be written in the picture's `effects`, in the `sound` list and in `closed.effects`.

### Choices

A profile may hold one more top-level key, `choices`:

```json
"choices": [
  {
    "name": "way in",
    "options": [
      { "name": "tunnel", "share": 0.4 },
      { "name": "cells close over", "share": 0.6,
        "set": [
          { "effect": "tunnel", "param": "bend", "value": [[0, 0]] },
          { "list": "sound", "effect": "pulse", "param": "pulse", "value": { "curve": [[0, 0], [1, 0.3]] } }
        ] }
    ]
  }
]
```

- `choices`: a list of 1 to 8 choices, each with a `name` (a string that is not empty, unique in the profile) and
  `options` (a list of 2 to 8).
- An option has a `name` (a string that is not empty, unique in its choice), a `share` (a number above 0), and an
  optional `set` (a list). The shares of a choice sum to 1 (within 1e-6). **The first option has no `set`:** it is
  the profile as written.
- A `set` entry has the keys `list` (optional: `"effects"`, the default, `"sound"` or `"closed"`, the last only in a
  profile that has `closed`), `effect` (an entry of that list, the first of that name), `param` (a parameter of that
  effect) and `value`: anything that parameter may be written as in a profile (a curve, or an object with `curve`
  and whatever else a parameter may hold there, `spread` included). It replaces that parameter's whole value. No
  other key. An option cannot add, remove or move an entry of a list. [Each effect's seed depends on its place in
  the list.] Two entries of one `set` may not name the same list, effect and parameter, and two choices may not set
  the same one either.
- Each version takes one option of each choice, by its share.
- **Each option is checked as a profile is:** the profile with that option's `set` applied goes through the same
  checks as a written profile, and a fault found there is reported with `choices[k].options[j]: ` before the usual
  words. So a `set` value is held to everything a written value is held to.
- The order of the stages along the slider is fixed under any seed (the decision). The code does not check that a
  `set` keeps it: the main session holds to it when it writes a draft's choices.

### The first version

Version 0 takes the first option of every choice and the factor 1 for every spread, by an explicit test
(`versionSeed(0, ...)` is a hash, not 0). So version 0 of any profile is the profile as written, and every pixel and
sample the page gives today for a profile without these keys is what it gives after this order. [The tests, the
rating sets and the clips the owner has seen are the first version.]

### Where the chance comes from

From `versionSeed` (`web/lib/seed.js`) and from nothing else, so a version is had again by its number. Calling it
with new names disturbs no effect's seed (it is pure, and an effect's name holds no space).

- A choice: `versionSeed(version, k, 'choice ' + name)` with `k` the choice's place in the list, divided by `2**31`
  (0 up to but not 1) and walked along the options' shares in order. The last option takes what is left, so a sum of
  shares a hair under 1 cannot leave a version with no option.
- A spread: `versionSeed(version, i, 'spread ' + list + ' ' + effect + ' ' + param)` with `i` the entry's place in
  its list, and `u = 2 * seed / 2**31 - 1`.

Choices are settled first, then spreads, so an option's value may carry its own spread.

### How the page uses it

- `parseProfile` accepts and checks `choices` and `spread`, and a parsed profile draws as the first version. So the
  rating page and every caller of today keep working unchanged.
- `versionedWith(data, version)` in `web/lib/profile.js` runs on raw profile data and returns
  `{ profile, taken: [{ choice, option }], factors: [{ list, place, effect, param, factor }] }`: `profile` is raw data
  with no `choices` and no `spread` left in it, an ordinary profile. `versioned(data, version)` is its `.profile`.
  A spread needs the parameter's range, so it takes what `parseProfile` takes to know one.
- `window.sensorium.render`, `clip` and `values` (`web/lib/api.js`) take `version` in their options, run `versioned`
  on the data before they parse, and treat the parsed profile as already versioned. `values` gains the option.
- `web/app.js` keeps `state.raw`. `setVersion` and `readAndApply` set `state.profile` to the parse of
  `versioned(state.raw, version)` without clearing the sliders a visitor has moved (so not through `adopt`, which
  clears them). Everything that reads `state.profile` or `current()` then has the versioned profile: the picture,
  closed eyes, the sound (`soundSettings`, and `usesRecorded` in `web/lib/sound/voices.js`, so a choice that turns
  voices on loads the readings), the save, the course, "What am I seeing". Name in the report every place you found.
- `tools/page_clip.mjs` has `--version` and parses the raw data unversioned (about line 247): it calls `versioned`
  before `parseProfile`.
- **A slider a visitor has moved** holds its parameter at the slider's value in every version: neither a spread nor
  a `set` touches it.
- **"Keep settings"** (`matchedProfile`, `web/lib/settings.js`) keeps the version on show: it starts from
  `versioned(state.raw, version)`, so the kept file has no `choices` and no `spread` and draws the same in every
  version.
- **The version line.** A profile with `choices` shows one plain line in the fold "What am I seeing", in an element
  with the id `seeing-version`: `This version: way in: tunnel; NAME: OPTION`, at every version, the first included.
  A profile without `choices` shows nothing there. `showSeeing` returns early while its key is unchanged
  (`web/app.js` about line 276): the line must change with the version all the same.

### The Python

The Python has no versions. `sensorium/profile.py` accepts `spread` and `choices`, refuses what the page refuses in
the same words, and draws the profile as written (the first version). For a `set` it needs the raw lists, since
`Profile.effects` drops prototypes. Where the effect is a prototype (the page-only effects, whose parameters the
Python does not know) the Python checks the shape and the names of the list and the effect only, as for any profile
today; the parity tests use built effects (`visual-noise`'s `amount`, `blinks`).

`sensorium check` says one line more, after its `ok (...)` line, only for a profile that holds at least one:
`versions: N choices, M spreads (the Python draws the first version)`. A spread is counted wherever it is written:
in `effects`, `sound`, `closed.effects` and the `value` of a `set`.

### A sheet of versions

`tools/sweep.mjs` gains `--versions LIST` (`0,1,2`, `0-11`, or both mixed, as `0,3-5`), which needs
`--intensity N` and ignores `--steps`: one sheet a profile, written as `<name>-versions.jpg` (so the slider's sheet
is not overwritten), one picture a version at that intensity, each with a line under it that gives its version and
the options it took (from `versionedWith`, loaded in the page as `tools/page_clip.mjs` loads the library). The
figures-and-marks rows and `sweep.json` are for the slider and are left out of this mode.

## Checks

Page tests in a new file `web/tests/versions.test.mjs`, and Python tests in `tests/test_profile.py`. **Write the test
profiles inline in the test files** (as `web/tests/version.test.mjs` does, and `tests/test_profile.py` with
`parse_profile` of a dict): add no file to `tests/profiles/`, where five existing tests read every file. No draft in
`web/profiles/` changes, and `web/profiles/index.json` is untouched.

1. **The first version is the profile as written.** For a test profile with two choices and three spreads,
   `versioned(data, 0)` equals the profile with the keys taken out, and the page's pixels for it at version 0 equal
   the pixels of that plain profile. At least one spread is on a parameter that changes pixels. Break check (this
   guards repeatability): make version 0 take a factor other than 1, and the test must fail.
2. **The five drafts are untouched:** the existing tests pass unchanged, no hash in `tests/golden/` moves, and
   `web/effects.json` is unchanged.
3. **A version is had again:** the same version twice gives the same `taken`, the same `factors` and the same
   pixels; two versions differ in at least one of them.
4. **Bounds:** over versions 1 to 400, every factor in `factors` lies in `1 - spread` to `1 + spread`, at least a
   third lie on each side of 1, and with a curve that reaches its parameter's top every scaled value still lies in
   the parameter's range.
5. **Shares:** over versions 1 to 2000, each option of a three-option choice with shares 0.5, 0.3 and 0.2 is taken
   within 0.04 of its share (the reader's run gave 0.518, 0.2715 and 0.2105 for one name), and a second choice in
   the profile is independent of it: each pair of options is taken together at least once.
6. **Intensity 0 is the input unchanged** for versions 1 to 5 of a test profile with a spread on a strength
   parameter, on the page. Break check: scale by adding (`v + spread * u`) in place of multiplying, and the test must
   fail for at least one of the five.
7. **The page and the Python refuse the same things in the same words.** A list of refusals in the shape of
   `REFUSALS` in `web/tests/profile.test.mjs`, each held on the page by the message and in the Python by the same
   message in `sensorium check`'s stderr (status 2):
   - a `spread` of 0, of a negative number, of 0.6, of a string, of `true`; an object with `spread` and no `curve`;
   - `choices` not a list, empty, or of more than 8; a choice with one option or more than 8; a name that is not a
     string, is empty or is repeated; a share that is not a number, or is 0 or below; shares that do not sum to 1;
   - a first option with a `set`; a `set` that is not a list; a `set` entry with an unknown key, an unknown `list`,
     `"closed"` in a profile with no `closed`, an effect not in the list, a parameter the effect does not have, a
     value out of the parameter's range (reported with the `choices[k].options[j]: ` prefix), the same parameter
     twice in one `set`, and the same parameter set by two choices.
8. **The sound and closed eyes follow:** a spread on a `sound` entry and a `set` on a `closed` entry change what the
   page plays and draws behind the eyelids in another version, and not in version 0.
9. **The page:** opened with `v=N`, the line `#seeing-version` names version N's options and the canvas equals
   `render` with that version; at no `v` the line names the first options; "Another version" changes the line; a
   moved slider keeps its value through a change of version; a saved picture at version N equals the canvas; and a
   file kept by "Keep settings" at version N has no `choices` and draws the same pixels at version 0 as the page
   showed at N.
10. **The look.** With a test profile whose choice sets something plain to see (for example `tunnel`'s `bend` on or
    off) and a wide spread on a plain figure, run `tools/sweep.mjs --versions 0-11 --intensity 0.7` and commit the
    sheet as `docs/reports/PF-02/versions.jpg` (under 400,000 bytes). Open it and say in the report what differs
    from picture to picture.

Documents: `docs/PROFILES.md` gains a section "Versions: spreads and choices" (the keys, their bounds, what the first
version is, where the chance comes from, what a moved slider and "Keep settings" do; standing: built, no draft uses
it yet); `docs/TESTS.md` a row for the new test file; `CLAUDE.md`'s list of what is built one bullet; `web/README.md`
a line where it describes "Another version". `docs/PROGRESS.json`, `docs/PLAN.md` and `docs/LOG.md` are the main
session's: leave them. Run the quick tests and the page test files this touches before the commit; CI runs the rest.

## Not in this order

- No draft gets a spread or a choice. The main session writes those after this lands, the DMT draft's ways in first,
  and looks at a sheet of versions of each before anything goes to `main`.
- A spread that adds instead of multiplying (for an angle or a place): not built yet.
- Whether a visit starts on a fresh version: the owner's decision, step 3.
