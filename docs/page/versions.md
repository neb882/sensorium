# The page: versions

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Versions

WB-48. A visit opens on a version of its own, each new picture put in brings another until the visitor chooses one ("A new picture"
below, WB-75), and any version can be had again by its number, for as long as the profile and its effects stay
as they are ([settings.md](settings.md), "What a link cannot promise"). A visit draws its number as the page starts (WB-65,
2026-12-23, the owner's word), from 0 to 2147483647, so two visits hardly ever show the same thing. Version 0 is the profile as
it is written: every test, hash and clip on record is of it, and the tests make a visit open on it (`openAtVersion` of
`tests/support.mjs`).
Every effect that draws chance (grain, cells, patches, blinks, the visits at the top of the DMT draft, knocks, tinnitus's
crackle, voices) takes its seed from `versionSeed(version, place, name)` of `lib/seed.js`, which is `defaultSeed` for version
0 and a mix of the number with it for any other, so that two versions give an effect unrelated seeds and one version gives two
effects unrelated seeds. What varies is where and when things fall, and, in a profile that has them, its spreads and choices
(PF-02, `docs/PROFILES.md`, "Versions: spreads and choices"): a figure scaled within a bound and a passage taken one of several
ways, which a change of version takes again from the profile as read, leaving the sliders a visitor moved where they are. Every
draft has spreads, the DMT draft has a choice, its way into the top (2026-12-07, guessed), and the ketamine
draft has two, the place it ends in (2026-12-24, guessed) and which of three halls that place is where it is a hall (2026-12-26,
guessed; `docs/PROFILES.md` lists them).

- **"Another version"** (`#another`, the `V` key) picks a number from 1 to 2147483647 with `crypto.getRandomValues`, never 0 and
  never the one in use. Chance enters the page in three places: here, at the opening of a visit, and where a new picture is dealt its
  version. A render is still fixed by its frames, profile, intensity and version. The button is off while nothing is drawn through a
  profile or an effect.
- **A new picture** (WB-75, `dealVersion`) is dealt a version nobody chose, by the same draw as "Another version", so that two photos do
  not give one film. [Where a draft's picture is gone, what is seen depends on the version alone.] It is dealt as a picture or video of the
  visitor's opens, by a file or a drop, the same file again too; as a scene of the page other than the one on show comes on; and as the
  camera comes on.
  - A version that was chosen stays: by "Another version", by "Back to the one before", or by a link that was applied, one with no `v`
    too. A save, "Copy link" and what the page remembers of the last visit choose none. Version 0 is never dealt away.
  - Nothing else deals one: not the scene on show pressed again, a substance, the intensity, a size, a settings file, a file that fails
    to open, lost graphics, a flip of the camera, or the picture put back as the camera goes, which comes back in the version in use. A recording
    of the camera (WB-76) opens in the version in use too.
  - The number and the profile's choices and spreads are changed before the new picture is on show: its first frame is in the new version,
    and its sound is made once, for that version. The line stays hidden, since nothing was pressed, and the version left is not one
    "Back to the one before" goes to.
- **The line** (`#version`, under the profile's words and in their column, before "What am I seeing") is hidden until "Another
  version" has been pressed. Then it says "Version 1234567" (a polite live region) and has "Back to the one before", which
  goes back one version a press, to the one that was in use at the first of the presses, where the line is hidden again.
- **A change of version** sets the number, drops a saved video of the old version, gives up the session (a video's guard takes a
  step of 0, as a move does), draws again and makes the sound again. The sound follows the picture's blinks under the same
  version, so it still dips when the picture's eyes shut. The camera needs nothing more.
- **The link** carries `v` where it is not 0, and reads it only where it is digits alone from 0 to 2147483647. A link that is used
  puts its version in place of the visit's, and one with no `v` is version 0. A link that is refused leaves the visit its own.
  The page's memory does not keep the version: the profile and the intensity come back, in a version of the new visit's own. A
  copy of the page from before WB-48 ignores a whole link that holds `v`, as it does any part it does not know.
- **Saved files** are `sensorium-v1234567.png`, `.jpg`, `.mp4` and `.webm`, and plain `sensorium.png` and so on at version 0, so
  that a file says how to get its picture again. A picture is named for the version its pixels were drawn with; a video for the
  version at the press of Save.
- **For code**: `Session`, `renderer.render`, `api.render` and `clip` (option `version`), `renderSound` (option `version`), `saveVideo`
  (`version`, also given to its sound), `tools/page_clip.mjs` (`--version N`). The rating page is not touched: its sets keep their
  own seeds.
- **For the tests** `#app` has the version in use (`data-version`) and the canvas the version of its last draw (`data-drawn-version`,
  beside `data-draws`).
- Tests: `web/tests/version.test.mjs`, and `web/tests/new-picture.test.mjs` for a new picture.
