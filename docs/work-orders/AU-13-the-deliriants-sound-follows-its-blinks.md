# AU-13: the clip's own sound muffles and dips while the view is closed

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`). Not read by `sn-reader`.

**Branch:** `astra-au-13`, from `origin/main`. **For:** Astra (`AGENTS.md`). AU-16 (the sound lane) is changing how
the caps are worked out in `render_sound`: keep your change to that function small.

**Why.** The owner heard the deliriant's own sound play almost unchanged (2026-12-03). Video 1's deliriant state
muffles suddenly in its bursts, and its alcohol state drops 6 to 12 dB while the view is dark (`docs/SOUND.md`,
described by the second model). The deliriant draft closes the view with `blinks` (FX-30), and the sound does not
know.

## Do

1. **Two parameters on `auditory-suppression`, Python and page.** At their defaults (0) the samples are today's.
   - `blinks` (0 to 1): while the view is closed, muffling moves toward full by `blinks` times the closedness.
   - `dip` (0 to 1): while the view is closed, the gain falls by `dip` times the closedness (0.75 is 12 dB).
   - The closedness is the profile's picture `blinks` effect's closedness times its `closed` value, at each
     sample's time, with the same seed the picture's blinks draws (`render_sound` finds the `blinks` use in
     `profile.effects` and its place; the stream is the picture's, `SeedSequence([seed, place, crc32("blinks")])`,
     its first draw `integers(0, 2**31)`). Put that derivation in one function both renders call, so it cannot
     drift. With `rise`, the picture's values follow the rise and so does this.
   - A profile with no `blinks` effect: the parameters do nothing.
   - The page: the sound worker gets the blinks use and the seed the page gave the picture's blinks.
2. **`docs/drafts/dph-datura-16.json`:** dph-datura-15 with `blinks` 0.6 and `dip` 0.6 from intensity 0.3, 0.9 and
   0.75 at 1. Copy it to `web/profiles/dph-datura-draft.json` (HK-02 retires the equality test; if it has not
   merged, keep `PAGE_DRAFTS` true).
3. `docs/SOUND.md`, `web/sound-effects.json` (written by `uv run sensorium effects --sound --json --output
   web/sound-effects.json`), `docs/TESTS.md`.

## Checks

- The sound's closedness at each frame's time equals the picture's `closedness_at` times `closed` (Python).
- The page's track equals the Python's within the sound tests' tolerance, on a clip with a blink in it.
- Intensity 0 leaves the sound unchanged; no `blinks` effect leaves it unchanged; under the caps.
- Break check: shift the sound's blink seed by one and the first test must fail.
- A clip for the owner: dph-datura-16 at 0.6 and 1 over `out/clips/bertram-snowfall.mp4`, counted and measured.
