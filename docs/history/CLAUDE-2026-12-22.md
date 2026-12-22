# sensorium

A tool that renders ordinary images and video as replications: recreations of the visual effects reported under
hallucinogens, with selectable profiles for psychedelics, dissociatives and deliriants. The page is the primary
interface: <https://neb882.github.io/sensorium/>. A Python library and command line render the effects that have a
Python version: a picture, a folder of frames or a video file in, and the same out.

What is built:

- **The renderer, the profile format, the effects** listed in `docs/EFFECTS.md` ("What is built"), and the tests.
- **The profiles** that `web/profiles/index.json` lists: working drafts for psilocybin, LSD, DMT, ketamine, and
  deliriants. The first ketamine version left the list in HK-07 and is kept for the tests as
  `tests/profiles/ketamine.json`. Each draft is tuned in place over its whole
  slider (since 2026-12-03, HK-02, `docs/PLAN.md`) and equals no numbered draft. A numbered snapshot goes into
  `docs/drafts/` only when the owner is sent a clip of one. Every figure of the drafts is a guess that nobody has rated.
- **A come-down of its own.** A profile may come down by way of black (`comedown`, WB-40, `docs/PROFILES.md`): the
  picture goes to black, comes back at the profile's own intensity and comes down from there. The DMT draft does, back
  at 0.25 (guessed).
- **A way into the top, and a come-up that slows for it.** A page-only effect `tunnel` bends the scene onto the walls of
  a tunnel that the view flies down, and `geometry`'s `iris` opens the top as a rimmed disc at the far end (FX-48). A
  profile may give a stretch of its slider a share of the come-up (`comeup`, WB-47, `docs/PROFILES.md`). The DMT draft
  does both: the way in and the opening light, 0.52 to 0.78, take half the come-up (guessed); a version takes the tunnel
  in about a third of versions (PF-02, below).
- **Places at the top** (FX-49). `geometry`'s `places` lets the seed choose what each stay at the top shows: the wheel, a
  being or the hall alone, the cells round the centre and each stay's length, each change under a flare or a fall to
  black. The DMT draft uses it from 0.84 of its slider (guessed), so two versions of the page run through different places.
  A stay with no wheel has a look of its own, crisp figures on black (`hall`), and behind closed eyes the place is the
  open view's (FX-50, guessed). A share of the stays may be a chamber seen down its length, coils that dim with depth
  and an eye at the far end (`rooms`, FX-63); the DMT draft's share is 0.35 (guessed).
- **Closed eyes** (FX-47, `docs/PROFILES.md`, "Closed eyes"). A profile's `closed` list is what is drawn behind the
  eyelids, by the page only. It is seen while the profile's own `blinks` hold the view shut and while a visitor presses
  "Close your eyes" (the `E` key). Each of the five drafts has a list and closes its eyes for a few seconds now and
  then from part-way up its slider (guessed, from a second model's descriptions of eyes-closed clips, reply 041). Behind the
  ketamine draft's lids is a dark hall of stone seen down its length (`corridor`, FX-64, a page prototype; guessed,
  from a second model's design, reply 044).
- **The camera, and hearing the room** (WB-33, AU-20, `web/README.md`, "The camera"). The page draws a replication of
  the room a visitor sits in from the device's camera, with no file. A tick box under it asks for the microphone, which
  is heard on the device to move the picture and is never played, kept or sent.
- **Effects that hear the sound** (FX-52, FX-56, `docs/PROFILES.md`, "Hearing the sound"). A parameter's `hears` list
  lets a clip's sound move it: six features of the sound (`level`, `onset`, `low`, `high`, `middle`, `slow`), each of
  which an entry may shape with a `floor`, a `fall` and a `lag`. The Python renders it too. The psilocybin, LSD and DMT
  drafts use it (guessed, from a second model's readings of the references, reply 042).
- **A view that builds at rest** (FX-51, `docs/PROFILES.md`, "A view that builds at rest"). A profile's `settle` lets
  the effects climb while the camera rests and fall back at a blink or a move, with one slow swell shared by picture
  and sound, in the page only. The psilocybin and LSD drafts use it (guessed).
- **Effects that stick to the scene** (FX-55, `web/README.md`, "Effects that stick to the scene"). In the page three
  surface effects (`symmetrical-texture-repetition`, `drifting`, `environmental-patterning`) follow the scene's motion,
  dim on a fast move and come back at rest (guessed). The Python is their reference on a still scene only, and a
  rating side that names one is counted by the page.
- **Things that move in the deliriant draft** (FX-53, FX-54). The `apparitions` prototype's figures stir where they
  stand, a few walk across the room and small things scuttle (`stir`, `cross`, `scuttle`; guessed, from a second
  model's counts in five works, reply 049). The owner asked for figures that walk.
- **Things misread and things moved in the deliriant draft** (FX-61, FX-62). Now and then a dark thing at the edge of
  the view is taken for a head and shoulders or a spider's legs, and it clears when the view brings it to the middle
  (`peripheral-information-misinterpretation`). After a blink a thing in the room is found bent or moved, and nothing
  moves while the eyes are open (`object-alteration`). Both are page prototypes (guessed, from a second model's
  designs, reply 044).
- **Relief on surfaces** (FX-76). In the psilocybin and LSD drafts every surface breaks into rounded ridges that run with
  its grain, coil and creep in its own colours (`surface-relief`, a page prototype; guessed, from a second model's
  descriptions of the references). It took the place of `environmental-patterning` there on 2026-12-22, so both drafts are
  drawn by the page only. `colour-enhancement`'s `spare` keeps skies and walls close to their own colour.
- **A world for each version of the DMT top** (FX-57). The seed chooses one of five worlds of colour for `geometry`'s
  places (`rainbow`, `ember`, `cold`, `neon`, `gold`), where the first stay is and how places change (guessed).
- **More than one wheel** (FX-60). A stay that shows the wheel draws its cells as pods, eyes, petals or tiles, chosen by
  the seed with shares by world (guessed). The wheel that opens the top is always the pods.
- **Versions that differ within bounds** (PF-02, `docs/PROFILES.md`, "Versions: spreads and choices"). A parameter's `spread`
  scales its curve by a factor a version, and a profile's `choices` take one of several options a version, by share, from
  `versionSeed`; version 0 is the profile as written. The page draws them, the Python checks them and draws the first version.
  The DMT draft takes its way into the top by a choice: the tunnel, a light that opens in the flat scene, or the wheel
  blooming through the whole frame (shares guessed). Each of the five drafts scales 8 to 11 of its figures by a spread
  (0.07 to 0.4, guessed), so that one version drifts, patterns or echoes more than another.
- **"What am I seeing"** (WB-45): a fold under the picture that lists the effects changing it now, each with our own
  line and a link to its Effect Index entry where it has one.
- **A save with the original beside it** (WB-46): a tick box in the Save panel puts the original on the left of a saved
  video or picture.
- **Sound**, in scope since 2026-12-01. A video's sound is carried to the output unchanged unless a profile's `sound`
  list changes it. Eleven sound effects are built (`docs/SOUND.md`):
  - `auditory-suppression`;
  - `auditory-distortion`, in four parts: a wavering pitch, a swept comb, echoes and a distant room;
  - `auditory-hallucination`: voices with no words, cut from four public-domain LibriVox readings into grains too
    short for a word. No voice is made in code (the owner's word of 2026-12-04; AU-18 removed the code that made them and the
    parameter `recorded`, which a profile may no longer name);
  - `auditory-misinterpretation`: the clip's own sound shaped into the rhythm and bands of speech with no words, the
    speech cut from the same readings (AU-14, AU-18);
  - `tinnitus`: a low drone or buzz, a whine and crackle;
  - `knocks` and `heartbeat`: sounds added to the room;
  - `auditory-enhancement` (clearer, warmer, wider), `orbit` (circling the head; a mono sound comes out with two
    channels) and `pulse` (a throb in the level), which change the clip's own sound (AU-17);
  - `static`: a band of noise, held or in bursts, whose band can climb along the slider (AU-22, guessed; the deliriant draft's
    bursts and the DMT draft's rush on the way into the top).
- **Sound in the page.** The page plays a profile's `sound` list over a chosen video's sound, under the loudness guard,
  with a tick box that turns it off, and puts it in a saved video (WB-28, `web/README.md`, "Sound"). The page's five
  drafts use all eleven between them; the deliriant draft's misheard speech (`auditory-misinterpretation`) since 2026-12-07, guessed. The page reads the four readings only when a profile's voices or misheard phrases
  can be heard (`amount` above 0 somewhere), and with none it leaves every phrase out.

## Start here

- `docs/PLAN.md`: the plan of 2026-12-03 for perfecting the profiles. What is going wrong, the rules lifted, the bar
  each profile must reach, the queue of orders and how the orchestrator works. It stands over PROGRESS's `next`.
- `docs/PROGRESS.json`: where things stand, what is next, and the questions waiting on the owner. Read it
  first. Update it when an order, a decision or a dead end lands, and keep its `next` to what is next.
- `docs/LOG.md`: what happened, day by day, newest first. It stood in `docs/PROGRESS.json`'s `next` until 2026-12-04.
  Add a dated line there when something lands.
- `BRIEF.md`: the handoff from the planning conversation of 2026-12-01. The goal, prior art, feasibility, a
  proposed design and the open questions.
- `docs/PIPELINE.md`: how work is run, including unattended and multi-agent work. Read it before starting
  agents. It is adapted from the owner's source-VOIP-converter7 and fitbash repositories, and it says which
  files of theirs to read.
- `docs/EFFECTS.md`: what the Effect Index says about each visual effect, which are built, and how to add one.
- `docs/SOUND.md`: what the Effect Index says about each auditory effect. Eleven are built, `auditory-suppression`, `auditory-distortion` (a wavering pitch, a swept comb, echoes and a distant room), voices with no words (`auditory-hallucination`), the clip's own sound heard as wordless speech (`auditory-misinterpretation`), `tinnitus` (a drone, a whine and crackle), `knocks` and `heartbeat`, `auditory-enhancement`, `orbit` and `pulse`, and `static` (a band of noise).
- `docs/SUBSTANCES.md`: what PsychonautWiki says about the first four substances and its named dose ranges, and
  what it and clinical sources say about deliriants as a class, which has one profile, "Deliriants".
- `docs/REFERENCES.md`: the reference videos the owner supplied, what a description of each says is on screen
  and in its sound, and what the orchestrator measured from the files.
- `docs/PROFILES.md`: the shape of a profile file.
- `docs/RATING.md`: how renders are rated, blind, in the rating page (`web/rate.html`), what a sitting saves, and how
  the files handed in are counted (`tools/count_ratings.py`). No rating has been handed in yet.
- `docs/work-orders/` and `docs/reports/`: one file per job and its report.
- `docs/EXCHANGE.md`: how a second model on the owner's computer is asked to watch video and listen, through
  files in the repository. Requests and replies are in `docs/exchange/`.
- `docs/research/`: reading done for the project. Start with `docs/research/neural-models/report.md`.
- `web/`: the page, published at <https://neb882.github.io/sensorium/> by every push to `main`. Its foundation
  is built, it draws the effects `web/README.md` lists, leaves an effect it does not draw yet out of its list and
  marks a profile that needs one, and substance profiles
  live in `web/profiles/`. `web/effects.json` is written by `uv run sensorium effects --json` and by nothing
  else: write it again whenever an effect or a parameter changes, or a test fails. `web/prototypes.json` lists the page's prototypes, effects with no Python effect yet (HK-02, `docs/EFFECTS.md`).
- `sensorium/`: the code. `render.py` is the render loop (with `course`, `course_dark` and `course_heard`, a clip's come-up and come-down), `profile.py` the profile loader, `effects/` one file
  per effect, `warp.py` the read of a picture at shifted points that every pixel-moving effect uses, `synth.py` the test
  pictures, `lattice.py` the whole-number hash and the lattice surfaces that effects draw from, `flash.py` the count of flashing
  (the luminance of blocks, the swings, the figures a clip comes to, and `Counter`, which `render` feeds as it writes), `cli.py` the command line,
  `sound/` the sound effect list (eleven built, one file each in `effects/`: `auditory_suppression.py`, `auditory_distortion.py`, in four parts, `auditory_hallucination.py`, `auditory_misinterpretation.py`, `tinnitus.py`, `knocks.py`, `heartbeat.py`, `auditory_enhancement.py`, `orbit.py`, `pulse.py` and `static.py`), the loudness guard (`guard.py`, with its step for held high tones), a profile's values over a clip's
  sound with `render_sound` (`render.py`) and test sounds made in code (`synth.py`). `io.py` reads a file's sound (`read_sound`) and writes changed sound (`write_video(..., sound_samples=...)`).

## Commands

```sh
uv sync --locked          # install the versions on record in uv.lock
uv run pytest             # every test, side by side on every core (pytest-xdist, `-n auto`); about 42 seconds for the "Tests" step on CI's four cores and about 75 on the shared machine (2026-12-02); needs ffmpeg
uv run pytest -n 0        # the same tests on one core: about 125 to 140 seconds; use it to read a failure's output in order or to debug
uv run sensorium effects  # the effects, their parameters and ranges
uv run sensorium effects --sound   # the sound effects (eleven built); add --json for the list as JSON. They are never in web/effects.json
uv run sensorium loudness out.mkv --against in.mkv   # measure a written file's sound against its input's caps; ends with status 1 if it is louder, 2 if either has no sound
uv run sensorium effects --json --output web/effects.json          # the list the page reads; this command is the only thing that writes the file
uv run sensorium inspect out.mkv --against in.mkv -o sheet.jpg --label "profile and intensity"   # one picture for a reader who cannot play the clip (TL-04): frames of input over output, spectrograms, levels with the input's caps, and the figures of `loudness` and `flash`; not a render, it moves no pixel. A .jpg keeps the frames' colours; a .png over 400,000 bytes cuts them to a few a row and says so, and a near-grey frame then shows flat patches that are not in the clip
uv run sensorium check tests/profiles/example.json                         # does a profile hold its shape; says `page only: NAME` for a prototype (an effect only the page draws)
uv run sensorium flash out.mp4                                            # count the flashing of a clip: a video file, or a folder of frames with --fps; ends with status 1 if a quarter of a window (6 by 6 blocks of 18 by 32, counted by its 9th most-flashing block) flashes more than 3 times in a second, or a quarter of all the blocks do (`render` counts a clip it writes by itself, and prints a warning if the effects made a window flash over that more than the input's worst window, or made a quarter of all the blocks or more do so, a larger share than the input's; the clip is written under its name all the same, FL-07; a folder of frames is written only to a new or empty folder)
uv run sensorium synth scene out/scene.png                                 # a test picture: chart, scene, or the clip disc
uv run sensorium render out/scene.png -p tests/profiles/example.json -i 0.5 -o out/scene-0.5.png
uv run sensorium render in.mp4 -p tests/profiles/ketamine.json -i 0.5 -o out.mp4                    # a video file in and out (.mp4 .mov .mkv .webm); needs ffmpeg on PATH
uv run sensorium render in.mp4 -p tests/profiles/example.json -i 0.5 --no-sound -o out.mp4          # the sound of a video is carried to a video output by default; --no-sound drops it
uv run sensorium render in.mp4 -p tests/profiles/example.json -i 0.5 --rise 10 -o out.mp4            # the intensity climbs from 0 to 0.5 over the first 10 seconds; a clip only
uv run sensorium render in.mp4 -p tests/profiles/example.json -i 0.5 --rise 10 --fall 10 -o out.mp4  # and comes down to 0 over the last 10 seconds; where the two overlap a frame takes the lower; a clip only
SENSORIUM_UPDATE_GOLDEN=example uv run pytest -n 0 tests/test_golden.py   # write one profile's hashes again, on one core; only after looking at the frames
npm ci && npx playwright install chromium    # once: the page's test tool, at the version on record, and its browser
npm test                                     # the page's browser tests, against the Python render; about 26 minutes in one job on CI's runner (2026-12-03), where CI splits them in six shards of two files at a time (`node --test --test-shard=N/6 --test-concurrency=2`, HK-28); needs uv on PATH and `uv sync --locked`
```

What each test file proves is in `docs/TESTS.md`, one row a file. Read the rows of the files an order touches.

`out/` is ignored by git: put inputs and renders there.

## Checks

- On a branch, the tests of what was touched and the quick ones (`tests/test_effects.py`, `test_profile.py`,
  `test_render.py`, `test_golden.py`, `test_web_manifest.py`, `test_readme.py`, `test_rules.py`, `test_progress.py`) pass before a
  commit, and CI runs the whole suite on the push. `main` takes only a commit whose whole suite passed in CI.
  [Since 2026-12-02, `docs/PIPELINE.md`, "Working fast". Before it, the whole suite ran before every commit: with
  four builders on four shared cores each run took 10 to 15 minutes, and CI ran the same tests again.]
- **CI is the inspection.** Every push to a branch runs the `tests` workflow on a clean runner: the whole suite
  and the browser tests, except that a branch whose changes since it left `main` are all documents (paths under
  `docs/` but `docs/images/` and `docs/drafts/`, Markdown files at the top, `LICENSE`, `LICENSE-DOCS.md`) runs only the tests that read documents
  (`.github/workflows/test.yml`). A push to `main` is judged against the push before it. A push to
  `main` runs "Deploy to GitHub Pages", which runs the same tests and publishes the page only if they pass.
  After a push, read the run on the head commit yourself, its conclusion and its head SHA. After a push to
  `main`, open the published page as well: <https://neb882.github.io/sensorium/>. [A local pass says nothing about a fresh
  checkout, and the hashes on record are only known to hold on the machines that have run them.]
- Check a new test by breaking the code it covers, where the test guards loudness, intensity 0 or
  repeatability (the owner's word of 2026-12-02; before it, every new test; flashing left the list on 2026-12-03): the
  break must fail it. Run such checks with
  `PYTHONDONTWRITEBYTECODE=1` set. [Python keeps a compiled copy of each file and trusts it while the file's
  size and its time to the second are unchanged. A break of the same length, restored within the second, left
  the broken copy in use: on 2026-12-01 a full run then showed three failures in code that was right.]
- A commit follows a passing run of those tests in the same command, joined so that a failing run stops it.
- A hash in `tests/golden/` changes only in a commit that says why, after the new frames were looked at.
  [A hash that moves means pixels moved.]
- GitHub Actions versions are looked up, not remembered (`git ls-remote --tags
  https://github.com/actions/<name>`).

## Hard rules

Most rules give their reason in brackets, so a rule can be dropped once its reason no longer holds.

- **Check what is decided before building.** `docs/PROGRESS.json`, `decisions_in_force`, lists what is decided
  and `open_questions` what is not. The hardware and who rates are open. Ask
  instead of assuming.
- **Do not claim accuracy the project cannot back.** Describe output as an approximation until a rating
  method exists. [Every source is a subjective report. There is nothing to measure against.]
- **No dosing or usage content.** Intensity may be tied to named dose ranges in words (threshold, light,
  common, strong, heavy), each with its source. It is never a milligram figure or any other amount, and no
  document says how to take anything. [The tool shows what an effect looks like. It is not a guide to taking
  anything. The owner chose named ranges on 2026-12-01, "as long as they're accurate".]
- **No deliriant is named.** The deliriant profile is "Deliriants". No file and no file name holds the name of a
  deliriant substance, plant or brand (`tests/test_rules.py`, which builds the words from pieces). A source or a
  reference on a single one, or whose address or title holds such a name, is described and credited in words and not
  named or linked: the one exception to "Videos are linked" below. An identifier that holds no name, such as a
  paper's PMC number, stays. The deliriant profile's slider is tied to no named dose range. The other four profiles
  keep their substances' names. [The owner's word of 2026-12-05: naming actual substances seems harmful for this
  class. That it covers every deliriant, and not only the two the profile was named for, is the main session's
  reading. Git's history keeps the names used before that day (HK-11).]
- **Flashing is warned of, not capped.** The owner's word of 2026-12-04, after the main session's advice: an effect may
  flash, pulse and shimmer as the references do, no effect is held to a speed, and no effect is tested for flashing.
  What stands between a viewer and a flashing picture is a warning and a choice:
  - **The page** tells a first-time visitor that it can flash and offers two buttons, the profiles as made or reduced
    flashing (the softening of WB-09 and WB-10). Nothing plays until it is answered. It remembers the answer, which
    a "Flashing" list under Tune changes, and where the device asks for reduced motion "Reduce flashing" has the
    focus and Escape answers it (FL-07 with WB-36; it replaced WB-26's tick box).
  - **The rating page** (`web/rate.html`) offers the same two choices before a sitting, with neither chosen at first.
    It leaves no clip out for flashing, and the saved file says which was chosen (WB-42).
  - **The command line** counts every clip it writes and prints the count, with a warning over the limit. The clip is
    written under the name asked for, with status 0 (FL-07). `--allow-flicker` is accepted and ignored.
  - **A clip sent to a person** goes with its count and, over the limit, a line that says it flashes.
  [Replications are flashing, vivid pictures by nature, and a cap kept the profiles from moving as the references
  do. Photosensitive epilepsy is rare, but a first seizure is often how it is found, so the warning stays. Until
  2026-12-04 the rule was a guard with a cap or an opt-in; a finer count (FL-06) was built and left unmerged.]
  What the count is: a quarter of a window of 6 by 6 blocks of an 18 by 32 grid flashing more than 3 times in a second,
  after [WCAG 2.2's general flash threshold](https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds)
  (FL-05). It has not been checked against an established flash tester, does not look for saturated red, and misses
  patterns finer than a block.
- **Sound gets a loudness guard** (a cap on how loud the output can get) before anyone listens to processed
  sound. [High ringing tones and bursts of loud static can hurt hearing, as flashing can trigger seizures. The
  reference videos' sound has both.] Changed sound is never louder than the loudest moment of the sound before the
  effects: the levelled input where levelling is on (the page's "Level the sound" box, on by default, and
  `render --level`, off by default; AU-16, `docs/SOUND.md`), the input where it is off. [Levelling is a change of
  volume, as the listener's own knob is, so the listener sets the volume for the levelled sound.]
- **Effect names follow the Effect Index** (effectindex.com), so the code, the profiles and the documents
  share one vocabulary. Where the Index has no entry for something the references show (grain, a dark edge
  round the frame, blinks), the effect takes a plain name, is marked `index_entry = False`, and says what it
  is built to. [The owner left this to the orchestrator on 2026-12-01. The deliriant references rest on such
  things.] Its text is not copied here: link to the entry and describe it in our own words.
  [Its content is under CC BY-NC-SA 4.0, and copied text would bring that licence's terms with it.]
- **Renders are repeatable.** The same frames, profile, intensity, seed and frame rate give the same pixels.
  An effect takes random numbers only from the stream the renderer gives it. [The hashes on record depend on
  it.]
- **Intensity 0 is the input unchanged,** for every profile. [It is the one render whose right answer is
  known.] The rule is for the effects. Levelling a clip's sound (AU-16) is a change of volume, not an effect: with it
  off the page and the command line give the input itself at intensity 0, and with the page's box on (the default)
  intensity 0 gives the levelled input, with no effect applied.
- **The page is the primary interface, and the Python renderer is the reference for the effects it has.** An
  effect built in Python has its tests and hashes there, and the page's version is checked against the Python render
  of the same picture. Since 2026-12-03 an effect may land in the page first as a prototype, with page tests only
  (HK-02, `docs/PLAN.md`). A prototype is not owed a Python port: the owner's word of 2026-12-04 ("I'm not too worried
  about the python pipeline"). A profile that names one is drawn only by the page. [The owner chose a page on
  2026-12-01. Graphics cards do not give the same pixels as one another, so only the Python path can be held to exact
  hashes; a page-only effect is held by its page tests instead.]
- **Everything under `web/` runs in a browser from a subfolder:** relative URLs only, no build step, no
  framework, no script or font from another site. What a visitor loads into the page stays on their device.
  [GitHub Pages serves the folder as it is. People will put their own pictures and videos into the page.]
- **Profiles are data, not code.** A substance is a file over shared effect primitives. [A profile can then
  be tuned and reviewed without touching the renderer.]
- **Other artists' replications are never committed** without their permission and credit. They may be linked.
  [They are someone else's work, and a public repository distributes what it holds.]
- **Test inputs and committed frames are synthetic or freely licensed,** with the source and licence noted
  beside them, and show no people. [The repository is public and its history keeps everything.]
- **No personal details:** no names, emails, usernames (the repository's own address aside), computer names or
  home-folder paths. The person the project belongs to is "the owner". [The repository is public and its
  history keeps everything.]
- **`main` is merged locally and pushed,** never with GitHub's merge button or API. [GitHub signs such a merge
  with the owner's account email.]
- **Every fix comes with a test that fails without it.**
- **Nothing here conflicts with GitHub's policies.** The owner asked for this on 2026-12-01, and the
  repository was checked that day against the Acceptable Use Policies, the terms for Pages and Actions and the
  limits on file size, as they read then. No conflict was found. What keeps it so:
  - Nothing unlawful or that promotes it: the tool shows what an effect looks like, and no file says how to
    take anything or how much (the rule above, and `tests/test_rules.py`).
  - No health claim: output is called an approximation that nobody has rated, in the README and on the page
    itself. [Their rule on misinformation weighs clear disclaimers and cited sources.]
  - Nobody else's work: no reference video, frame or sound, and no copied text beyond short marked
    quotations with their source. Videos are linked and their makers credited as the videos credit them.
    The one exception is LibriVox readings, which are public domain and whose readers released them, credited
    in `web/sounds/voices/SOURCES.md`.
  - No private details of anyone, and no secrets.
  - The page is a static showcase of the project. It sells nothing, collects nothing and sends nothing
    anywhere. Actions only test and publish this project.
  - Every file is far below 50 MiB and the repository far below 1 GB. The largest file is
    `docs/reports/GP-01/photo-1920x1080-steps30-inception4e-at-960x540.png`, 1,328,303 bytes, and a file over
    400,000 bytes must be on the list in `tests/large_files.json` (`tests/test_file_sizes.py`).
  Read the policies again before adding anything of a new kind: sound or pictures made by others, pictures of
  people, anything that takes payment, or anything that gathers what visitors do.

Three rules ("No personal details", "`main` is merged locally" and "Every fix comes with a test") are carried over from the owner's other repositories and wait
for the owner's confirmation here (`docs/PROGRESS.json`, `open_questions`).

## Writing the documents

- Plain words. Say what a thing does to the picture. One statement a sentence.
- Every figure and every claim about an effect carries its standing where it first appears: described (in the
  Effect Index or a cited report), matched (a rater tuned it against their own experience), rated (blind
  ratings), guessed, or not built yet.
- Nothing that is not built is promised without "not built yet".
- No em-dash chains and no arrows in prose. Tables for facts with columns, lists for lists, sentences for the
  rest.
- Headings that say what the section is.

## Usage

`.claude/mods/usage-meter/` is a Claude Code mod that shows the plan's 5-hour and weekly usage and gives the
session a tool, `mcp__usage-meter__usage`. It is the owner's, copied unchanged from their fitbash repository.
Its README says how to install it in a new session: a mod is not loaded from the repository.

- Install it at the start of a session, and read the meter before starting agents or any other heavy run.
  Size the work to what is left.
- Never draw on usage credits. [They are the owner's money.]
- Keep the copy here the same as fitbash's: change one, copy it to the other.

## How work is run

`docs/PIPELINE.md` has the process. Its first section, "Working fast", is the owner's word of 2026-12-02 and
stands over the rest: the look first, short orders, effects built end to end with the page, and tests sized to
what a person would see. In short:

- State lives in the repository.
- The main session plans, writes the work orders, reads every diff, looks at every render and merges. It runs on
  Opus 5.6 and asks an adviser (`sn-adviser`, also on Opus) for judgment on hard questions only; no agent runs on Fable
  (the owner's word of 2026-12-22). Builders on a
  smaller model write the code, one order each (`.claude/agents/`).
- The main session builds three things itself: the foundation (the renderer's skeleton, the profile format,
  the test rig and CI), the generative effects until their checks can be written down, and any change smaller
  than its order.
- Nothing that changes pixels merges before the main session has opened the rendered frames and compared them
  with the effect's written description.
- A worker on the owner's computer measures what needs the graphics card.
- No agent's opinion counts as evidence that a replication is plausible.
