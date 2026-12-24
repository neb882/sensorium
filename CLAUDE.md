# sensorium

A tool that renders ordinary images and video as replications: recreations of the visual and auditory effects reported
under hallucinogens, with selectable profiles for psychedelics, dissociatives and deliriants. The page is the primary
interface: <https://neb882.github.io/sensorium/>. A Python library and command line render the effects that have a Python
version, and are the reference for them. `README.md` says what is built.

Read this file, then your order. A session with no order reads `docs/PROGRESS.json` next. Open any other document only at
the section a task touches.

## Where things are

| Path | What it holds |
|---|---|
| `docs/PROGRESS.json` | what is next, the decisions in force, the open questions, the dead ends. Only the main session edits it |
| `docs/PLAN.md` | the bar each profile must reach, and what is open |
| `docs/PIPELINE.md` | how work is run: orders, builders, landing, the worker on the owner's computer |
| `docs/LOG.md`, `docs/history/` | what happened; documents that were replaced |
| `docs/EFFECTS.md`, `docs/SOUND.md` | each effect: what the Effect Index says, what is built, how to add one |
| `docs/PROFILES.md`, `docs/SUBSTANCES.md` | the shape of a profile file; what sources say of each substance |
| `docs/REFERENCES.md`, `docs/EXCHANGE.md`, `docs/exchange/` | the reference videos; asking the second model to watch and listen |
| `docs/RATING.md` | how renders are rated blind and counted |
| `docs/work-orders/`, `docs/reports/`, `docs/drafts/`, `docs/research/` | one file an order; what an order measured; drafts as sent to the owner; reading done |
| `sensorium/` | the Python: `render.py` the loop, `profile.py` the loader, `effects/` one file an effect, `sound/` the same for sound with its guard, `flash.py` the count, `io.py` files, `cli.py` the command line |
| `web/` | the page. `effects/` one module an effect, `lib/` the machinery, `profiles/` the drafts, `rate.html` the rating page, `README.md` and `docs/page/` how it works |
| `tests/`, `web/tests/` | the comment at the top of each file says what it proves |
| `tools/` | sweeps, clips from the page, measuring; `tools/README.md` |
| `out/` | ignored by git: put inputs and renders here |

## Commands

```sh
uv sync --locked                       # the versions on record; ffmpeg must be on PATH
uv run pytest tests/test_NAME.py       # one file
uv run pytest                          # every Python test, on every core (minutes); -n 0 for one core, to debug
npm ci && npx playwright install chromium          # once: the page's test tool and its browser
node --test web/tests/NAME.test.mjs    # one browser test file; `npm test` runs them all, which CI does faster

uv run sensorium effects               # the effects, parameters and ranges; --sound for the sound effects, --json for JSON
uv run sensorium effects --json --output web/effects.json                  # after any change to an effect or parameter
uv run sensorium effects --sound --json --output web/sound-effects.json    # the same for sound. Nothing else writes these two files
uv run sensorium check PROFILE.json    # does a profile hold its shape; `page only: NAME` marks an effect only the page draws
uv run sensorium synth scene out/scene.png                 # a test picture: chart, scene, or the clip disc
uv run sensorium render IN -p PROFILE.json -i 0.5 -o OUT   # a picture, a folder of frames or a video; -i is 0 to 1
#   for a clip: --rise 10 and --fall 10 (seconds up from 0 and down to it), --no-sound, --level (level the sound first)
uv run sensorium flash CLIP            # count flashing; --fps for a folder. Status 1 when over the limit
uv run sensorium loudness OUT --against IN     # the sound against its input's caps. Status 1 if louder, 2 if either has no sound
uv run sensorium inspect OUT --against IN -o sheet.jpg     # frames, spectrograms, levels and counts on one sheet. Use .jpg
node tools/sweep.mjs dmt-draft         # a draft over its whole slider: run it after every change to one. --versions for a sheet of versions
node tools/page_clip.mjs --profile P --video IN --intensity 1 --out OUT.mp4   # drawn by the page, as page-only effects need
SENSORIUM_UPDATE_GOLDEN=NAME uv run pytest -n 0 tests/test_golden.py       # write one profile's hashes again, after looking at the frames
```

## Checks

- Before a commit on a branch, the tests of what you touched and the quick ones pass, in one command joined so that a
  failure stops the commit: `tests/test_effects.py`, `test_profile.py`, `test_render.py`, `test_golden.py`,
  `test_web_manifest.py`, `test_readme.py`, `test_rules.py`, `test_progress.py`, `test_cli.py`, `test_make_set.py`,
  `test_prototypes.py`, `test_file_sizes.py`. After a change to a draft, also every test that reads it:
  `grep -l NAME-draft tests/*.py web/tests/*.mjs`.
- **CI is the inspection.** It runs the whole suite on every push, or only the tests that read documents where the same code,
  documents aside, has already passed (`tools/ci_passed.py`): so a deploy of a branch that passed is quick. The rating page's
  tests and counts run at night, and on a push that changes the site, the Python renderer or their own tools, but not on an
  order's own branch (`fx-90`): the branch it is merged into runs them. Read the run on your head commit yourself: its
  conclusion and its head SHA. A failed job is never run again for a pass. [A local pass says
  nothing about a fresh checkout.]
- `main` takes only a commit whose whole suite passed in CI. A push to `main` publishes the page: open it afterwards.
- Every fix comes with a test that fails without it.
- A test that guards loudness, intensity 0 or repeatability is checked by breaking the code it covers. Set
  `PYTHONDONTWRITEBYTECODE=1` for that. [Python can keep using the broken compiled copy after the file is restored.]
- A hash in `tests/golden/` changes only in a commit that says why, after the new frames were looked at. [A hash that moves
  means pixels moved.]
- GitHub Actions versions are looked up, not remembered: `git ls-remote --tags https://github.com/actions/<name>`.

## Hard rules

Most give their reason in brackets, so that a rule can be dropped once its reason no longer holds.

- **Check what is decided before building.** `docs/PROGRESS.json` lists what is decided and what is open. Ask instead of
  assuming.
- **Do not claim accuracy the project cannot back.** Call output an approximation until a rating method exists and has been
  used. [Every source is a subjective report. There is nothing to measure against.] No agent's opinion counts as evidence
  that a replication is plausible.
- **No dosing or usage content.** Intensity may be tied to named dose ranges in words (threshold, light, common, strong,
  heavy), each with its source. It is never a milligram figure or any other amount, and no document says how to take
  anything. [The tool shows what an effect looks like. It is not a guide to taking anything. The owner chose named ranges,
  "as long as they're accurate".]
- **No deliriant is named.** The profile is "Deliriants". No file and no file name holds the name of a deliriant substance,
  plant or brand (`tests/test_rules.py`, which builds the words from pieces). A source or a reference on a single one, or
  whose address or title holds such a name, is described and credited in words, not named or linked: the one exception to
  "linked and credited" below. An identifier that holds no name, such as a paper's PMC number, stays. The deliriant slider is
  tied to no named dose range. The other four profiles keep their substances' names. [The owner's word of 2026-12-05: naming
  actual substances seems harmful for this class. That it covers every deliriant is the main session's reading. Git's history
  keeps the old names.]
- **Flashing is warned of, not capped** (the owner's word of 2026-12-04). An effect may flash, pulse and shimmer as the
  references do. No effect is held to a speed or tested for flashing. What stands between a viewer and a flashing picture is a
  warning and a choice. [Replications are flashing pictures by nature. Photosensitive epilepsy is rare, but a first seizure is
  often how it is found, so the warning stays.]
  - The page tells a first-time visitor that it can flash and offers two buttons, the profiles as made or reduced flashing.
    Nothing plays until it is answered. It remembers the answer, which "Flashing" under Tune changes. Where the device asks
    for reduced motion, "Reduce flashing" has the focus and Escape answers it.
  - The rating page offers the same two before a sitting, with neither chosen at first (reduced flashing is, where the device
    asks for reduced motion). It leaves no clip out for flashing, and the saved file says which was chosen.
  - The command line counts every clip it writes and prints the count, with a warning over the limit. The clip is written
    under the name asked for, with status 0. `--allow-flicker` is accepted and ignored.
  - A clip sent to a person goes with its count and, over the limit, a line that says it flashes.
  - The limit follows WCAG 2.2's general flash threshold: a quarter of a window of 6 by 6 blocks, of an 18 by 32 grid, flashing
    more than 3 times in a second (`sensorium/flash.py`). The count has not been checked against an established flash tester,
    does not look for saturated red, and misses patterns finer than a block.
- **Sound passes the loudness guard before anyone listens to it.** Changed sound is never louder than the loudest moment of
  the sound before the effects: the levelled input where levelling is on (the page's box, on by default; `render --level`, off
  by default), the input where it is off. [High ringing tones and bursts of loud static can hurt hearing. Levelling is a change
  of volume, as the listener's own knob is.]
- **Effect names follow the Effect Index** (effectindex.com), so that code, profiles and documents share one vocabulary. Where
  it has no entry for something the references show, the effect takes a plain name, is marked `index_entry = False`, and says
  what it is built to. The Index's text is never copied: link to the entry and describe it in our own words. [Its content is
  under CC BY-NC-SA 4.0, and copied text would bring those terms with it.]
- **Renders are repeatable.** The same frames, profile, intensity, seed and frame rate give the same pixels. An effect takes
  random numbers only from the stream the renderer gives it. [The hashes on record depend on it.]
- **Intensity 0 is the input unchanged,** for every profile. [It is the one render whose right answer is known.] Levelling is
  not an effect: with it off, intensity 0 gives the input itself; with it on, the levelled input and nothing more.
- **The page is the primary interface, and the Python is the reference for the effects it has.** Those have their tests and
  hashes in Python, and the page's version is checked against the Python render of the same picture. An effect may land in the
  page only, as a prototype (`web/prototypes.json`) held by page tests, and is owed no Python port. A profile that names one is
  drawn only by the page. [The owner's words of 2026-12-01 and 2026-12-04, "I'm not too worried about the python pipeline".
  Graphics cards do not give the same pixels as one another, so only the Python can be held to exact hashes.]
- **Everything under `web/` runs in a browser from a subfolder:** relative URLs only (the page's own address in the tags a
  shared link's card is made from aside), no build step, no framework, no script or font from another site. What a visitor loads into the page stays on their device. [GitHub Pages serves the folder as it is.
  People put their own pictures and videos into the page.]
- **Profiles are data, not code.** A substance is a file over shared effects. [It can then be tuned and reviewed without
  touching the renderer.]
- **Other artists' replications are never committed** without their permission and credit: no video, frame or sound. They are
  linked and credited as they credit themselves. [They are someone else's work, and a public repository distributes what it
  holds.]
- **Test inputs and committed frames are synthetic or freely licensed,** with the source and licence noted beside them, and
  show no people. [The repository is public and its history keeps everything.]
- **No personal details:** no names, emails, usernames (the repository's own address aside), computer names or home-folder
  paths. The person the project belongs to is "the owner". [The same reason.]
- **`main` is merged locally and pushed,** never with GitHub's merge button or API. [GitHub signs such a merge with the owner's
  account email.]
- **Never draw on usage credits.** [They are the owner's money.]
- **Nothing here conflicts with GitHub's policies** (the Acceptable Use Policies, the terms for Pages and Actions, the limits on
  file size; read on 2026-12-01 at the owner's ask, with no conflict found). What keeps it so:
  - Nothing unlawful or that promotes it, and no health claim: the README and the page itself call output an approximation that
    nobody has rated. [Their rule on misinformation weighs clear disclaimers and cited sources.]
  - No copied text beyond short marked quotations with their source. The one sound made by others is the LibriVox readings,
    public domain and released by their readers, credited in `web/sounds/voices/SOURCES.md`.
  - No private details of anyone, and no secrets.
  - The page is a static showcase. It sells nothing, collects nothing and sends nothing anywhere. Actions only test and publish
    this project.
  - Every file is far below 50 MiB and the repository far below 1 GB. A file over 400,000 bytes must be listed in
    `tests/large_files.json`.
  - Read the policies again before adding anything of a new kind: sound or pictures made by others, pictures of people, anything
    that takes payment, or anything that gathers what visitors do.

Three of these ("No personal details", "`main` is merged locally", "Every fix comes with a test") come from the owner's other
repositories and wait for the owner's confirmation here.

## Writing the documents

- Plain words. Say what a thing does to the picture. One statement a sentence.
- Every figure and every claim about an effect carries its standing where it first appears: described (in the Effect Index or a
  cited report), matched (a rater tuned it against their own experience), rated (blind ratings), guessed, or not built yet.
- Nothing that is not built is promised without "not built yet".
- No em-dash chains and no arrows in prose. Tables for facts with columns, lists for lists, sentences for the rest.
- Headings that say what the section is.
