# The page: versions

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Versions

WB-48. One visit is one version, and any version can be had again by its number, for as long as the profile and its effects stay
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
  never the one in use. This and the opening of a visit are the two places where chance enters the page; a render is still fixed
  by its frames, profile, intensity and version. It is off while nothing is drawn through a profile or an effect.
- **The line** (`#version`, under the profile's words and in their column, before "What am I seeing") is hidden until "Another
  version" has been pressed. Then it says "Version 1234567" (a polite live region) and has "Back to the one before", which
  goes back one version a press, to the one the visit opened on, where the line is hidden again.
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
- Tests: `web/tests/version.test.mjs`.
