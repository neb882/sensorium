# FX-38b: haze and blur spent at a quarter strength, and clipping (faults 2, 6 and 7)

> **Status 2026-12-03:** built on `fx-38b`, for the orchestrator to review. This is the second half of FX-38
> (`docs/work-orders/FX-38-the-oldest-faults-in-the-picture.md`): items 3 and 4. Items 1, 2, 5 and 6 are FX-38a's.

Every figure here is from the builder's own measurements on `web/photo.png` (512 by 288) and the synthetic test
pictures, unless it says otherwise. The bends, the knee and the share were chosen by the builder. They are guessed,
and nobody has rated any of it. The output is an approximation.

## Commits

| Commit | Fault | What it does |
|---|---|---|
| `79e1d8a` | 2 and 6 | `visual-haze`'s `density` and `visual-acuity-suppression`'s `blur` are read through `even_steps`. Profiles are rescaled. |
| `b7ece1a` | 7 | `brightness-alteration` rolls its highlights off and keeps each pixel's colour. |
| the third | 7 | `colour-enhancement` spends at most `vividness / (1 + vividness)` of each colour's room. |
| the last | | This report and `docs/EFFECTS.md`, "Mended by FX-38b". |

Each commit changes the Python and the page together and has a test that fails on the old code.

## Item 3: haze and blur (faults 2 and 6)

### The choice

What is seen was measured on the photograph:

- for haze, the fall of colourfulness (the mean of max minus min of sRGB, as `tools/frame_stats.py` measures it);
- for blur, the mean absolute change from the input (the figure the fault quotes).

A power and an exponential were each fitted, so that a parameter at a quarter, a half and three quarters of its
range gives that share of what the top gives. The exponential fitted better (largest error 3 percent of the top
for haze and 12 for blur, against 6 and 16 for the power), so the reading is

    even_steps(v, top, bend) = top * (exp(bend * v / top) - 1) / (exp(bend) - 1)

with a bend of 3.2 for haze (top 0.9) and 3.5 for blur (top 0.05). It is 0 at 0 and exactly `top` at the top: the
ratio is 1 to the last bit there, so the top of each range renders as before. A test checks this for blur.

| Share of what the top does, on the photograph | a quarter | a half | three quarters |
|---|---|---|---|
| haze, before | 59 % | 78 % | 90 % |
| haze, after | 28 % | 50 % | 73 % |
| blur, before | 69 % | 83 % | 93 % |
| blur, after | 25 % | 59 % | 78 % |

On the synthetic `scene` the fitted bends would be smaller (1.0 for haze and 1.8 for blur). It is flat and has
fewer fine details than a photograph, so the photograph was taken as the guide. That is a judgment, and it is
recorded here so it can be changed.

### The profiles rescaled

Each curve value `v` became `0.9 / 3.2 * log(1 + v / 0.9 * (exp(3.2) - 1))` for density and the same with 0.05 and 3.5
for blur, rounded to 6 places. A point at intensity 0.5 was added where a curve had none. This was done for every
profile in `web/profiles/` and `tests/profiles/` that uses them (`dmt-draft`, `deliriants-draft`, `ketamine-draft`,
`ketamine`, `acuity`, `haze`, `smear`). The first commit also rescaled the numbered drafts the page's profiles copied
(`dmt-23`, `ketamine-31`, `deliriants-15`), as the order asked. HK-02 then dropped the test that held them equal, and
the orchestrator asked for `docs/drafts/` to be left as it is, so the merge of the base branch puts those three back as
they are there. Like every other numbered draft, their haze and blur are now lighter below the tops of their curves.

The change in the render at intensities 0.5 and 1, against the code and profiles before, on the scene, the chart and
the photograph: at most **1 level** for every one of these profiles, which is within the order's 2. At 0.25 the
test profiles move by 18 to 63 levels, because between curve points the effect now comes in more slowly. That is the
point of the change. The substance profiles move by at most 4 levels at 0.25, because their curves have points
close together.

`tools/readme_pictures.py` asks for the same blur and veil as before (blur 0.033773, density 0.74371). With the old
numbers the haze and blur tiles grew sharper, and `docs/images/effects.jpg` passed 400,000 bytes
(`tests/test_readme.py`).

### Tests

- `tests/test_visual_haze.py::test_equal_steps_of_density_take_near_equal_steps_of_colour_from_the_photograph`. Each quarter
  step is within 0.06 of its share. On the old code the quarter is off by 0.34, and the test fails.
- `tests/test_visual_acuity_suppression.py::test_equal_steps_of_blur_make_near_equal_changes_to_the_photograph`
  checks each step within 0.1 of its share, and that the top equals the old effect to the last bit. On the old code
  the quarter is off by 0.44, and the test fails.
- The older tests now write the bend out themselves, from the effect's text and not from the code (`share` and
  `size` in the test files). The blur tests that asked for a size of blur ask for it through `setting`, the bend
  turned round.
- `web/tests/kernel.py` gives the kernel of the parameter `blur`, through `spread`. `web/tests/blur.test.mjs`
  holds the page's kernel to it.

## Item 4: clipping (fault 7)

### brightness-alteration

When the gain `g = 2 ** (stops * level)` is above 1, a pixel whose brightest channel `m` (after the gain) is above
the knee `k = 1 / sqrt(g)` is multiplied by `shoulder(m) / m`, where `shoulder(m) = k + (1 - k) * tanh((m - k) / (1 - k))`.

- Below the knee the light is the plain product, as before.
- Above it the brightest channel climbs smoothly toward 1 and never reaches it.
- All three channels are scaled by one number, so each pixel keeps its colour everywhere.
- The knee is 1 at a gain of 1, so the effect is continuous as `stops` passes 0. It is 0.71 at +1 stop and 0.5 at +2.
- White in the input stays within half a level of white.
- Dimming cannot pass white and is unchanged.

| On the photograph | +1 stop before | +1 after | +2 before | +2 after |
|---|---|---|---|---|
| pixels with any channel at 1 | 5.5 % | 0 | 18.1 % | 0 |
| pixels flat white | 0.2 % | 0 | 1.4 % | 0 |
| mean sRGB value | 0.326 | 0.323 | 0.433 | 0.417 |

What the frames show (`docs/reports/FX-38b/brightness-photo.jpg`): before, at +2, the sunlit moss turns yellow-white
with cut edges. After, it stays green and the path keeps its grain. One consequence for the owner to judge: bright
colours now stay coloured and do not pale toward white as an over-exposed photograph does.

The test is `test_the_highlights_roll_off_smoothly_keep_their_colour_and_white_stays_white`. It checks that the channel
ratios are kept, that no pixel but white reaches white, that white stays white, and that a grey ramp keeps rising. It
fails on the old code at all three stops tried. Two older tests were changed:

- The plain product is now checked only below the knee, and its guard asks for a tenth of the chart below the knee,
  not half. At +2 stops 17 percent of the chart is below it.
- "What would pass white comes out at exactly white" was replaced by the test above.

### colour-enhancement

The current code already limited the move by each colour's room (`room * tanh(vividness / room)`), but that spends all
of the room once the vividness is larger than the room. So a colour with little room went straight to the edge: the tan
litter's blue went to nothing. The smallest change that answers "limit vividness by how much room each colour has
left" is to let a colour spend only a share of it, `vividness / (1 + vividness)`: a third at 0.5, half at 1, two thirds
at 2. The move is `r * tanh(vividness / r)` with `r` that share of the room. A colour with plenty of room still moves
`1 + vividness` times as far, so the parameter's text holds.

| On the photograph, mean Oklab chroma against the input's | vividness 0.5 | 1 | 2 |
|---|---|---|---|
| tan litter, before | 1.47 | 1.74 | 1.95 |
| tan litter, after | 1.27 | 1.45 | 1.64 |
| moss, before | 1.10 | 1.10 | 1.10 |
| moss, after | 1.03 | 1.05 | 1.07 |
| litter's hue turned toward red, before and after | 3.8 and 2.2 degrees | 6.0 and 3.6 | 7.6 and 5.1 |

What is not mended: **the moss still moves far less than the litter.** On the photograph it is already within a tenth
of the most vivid green the screen shows at its lightness, so no move along the line from grey can raise it further.
Making it more vivid would mean changing its lightness or working in another colour space (Oklab, with a search for
the edge of the screen's colours). That would change the effect's design and every test of it, so it was not done.
Before that, the effect was fully spent at a vividness of about 1 for most colours. Now it keeps growing to 2.

Two tests were added: `test_a_colour_spends_at_most_vividness_over_one_plus_vividness_of_its_room` (on both pictures,
at three strengths) and `test_twice_the_vividness_still_moves_a_colour_with_little_room_further`. All seven cases fail
on the old code.

## Hashes moved, and why

The frames were looked at before each file was written again.

| Commit | Profiles | Why |
|---|---|---|
| haze and blur | `acuity`, `haze`, `smear`, `ketamine`, and on the branch before the merge `ketamine-draft`, `dmt-draft`, `deliriants-draft` | At 0.25 the haze and blur are lighter. At 0.5 and 1 they move by at most 1 level, from the rounding of the rescaled curve values. `haze`'s 0.5 and 1 hashes did not move. |
| brightness | `waves`, and before the merge `lsd-draft`, `dmt-draft`, `psilocybin-draft` | They brighten. Their highlights keep detail and colour, by up to 83 levels at a pixel on the photograph, but by at most 1.4 levels on average outside `waves`. |
| colour | `example`, and before the merge `ketamine-draft`, `dmt-draft`, `lsd-draft`, `psilocybin-draft` | Colour is less vivid at every intensity (a mean of 2 to 6 levels on the photograph), and the path stays brown. |

**For the orchestrator:** the page's vivid drafts (lsd, psilocybin, dmt) are visibly less colourful at every intensity
after the third commit (`docs/reports/FX-38b/colour-profiles.jpg`). The order asked for a rescale only for haze and
blur, so their `vividness` curves were left as they were. Retuning them is a choice about the look.

HK-02 removed the hash files of the page's drafts on the base branch. The merge takes that removal, so on the final
head only `acuity`, `haze`, `smear`, `ketamine`, `waves` and `example` have hashes that this branch moved.

## Frames

| File | What it shows |
|---|---|
| `docs/reports/FX-38b/haze-blur-test-profiles.jpg` | `haze`, `acuity`, `smear` on the photograph at 0.25, 0.5, 1, before and after. At 0.25 the veil and blur are lighter. At 0.5 and 1 the pairs are the same. |
| A picture stood here until 2026-12-05; it showed a name the project no longer uses. | `deliriants-draft`, `ketamine-draft`, `dmt-draft`, `ketamine`, the same. No visible change. |
| `docs/reports/FX-38b/brightness-photo.jpg` | The photograph at +1 and +2 stops, before and after. |
| `docs/reports/FX-38b/brightness-page-profiles.jpg` | `lsd-draft`, `dmt-draft`, `psilocybin-draft`, `waves` before and after the roll-off. The change shows mostly at 1. |
| `docs/reports/FX-38b/colour-profiles.jpg` | `example`, `lsd-draft`, `psilocybin-draft`, `dmt-draft` before and after the share. |

## Flashing

The clip was 96 frames at 24 a second of the photograph sliding slowly (384 by 240), rendered at intensity 1 with
`--rise 3`, counted by `sensorium render` as it wrote. The same profiles and clip went through the code as it was at
`2861a4d`. Two profiles were made for the check only and not committed: `bright-top`, +2 stops swelling every 2
seconds, the shortest period; and `colour-top`, vividness 2.

| Profile | Worst window, before and after | Worst block, before and after | Whole frame, before and after |
|---|---|---|---|
| `haze` | 0.5, 0.5 | 1.0, 1.0 | 0.5, 0.5 |
| `acuity` | 0.5, 0.5 | 1.0, 1.0 | 0.0, 0.0 |
| `waves` | 1.0, 1.0 | 1.0, 1.0 | 0.5, 1.0 |
| `bright-top` | 1.0, 1.0 | 1.5, 1.5 | 1.0, 1.0 |
| `colour-top` | 0.5, 0.5 | 1.5, 1.5 | 0.0, 0.0 |

The limit is 3 a second. Nothing went over it. No clip has sound, so there is no loudness to measure.

## The rating sets

Both sets were made again after the merge of the base branch: `uv run web/tests/make_set.py`, and the short set with
`--frames 24 --out web/tests/rate-set-24.json --parity none --name ketamine-1-short`. **The Python's flash figures did
not move:** the `python` field of each set is equal to the one before. Only the sha256 of the profiles changed.
`web/rate/parity.png` was looked at: the ketamine draft's dim, hazed photograph inside the dark edge. Here
`rate-frames`, `rate-count-across`, `rate-count-rise` and `rate-page` gave 9 passes and 2 skipped. The two counts run
only with `SENSORIUM_RATE_COUNT=1`, as CI's `rate-count` job runs them.

## Checks run

Verified:

- Before each commit, the quick tests from `CLAUDE.md` passed, with the test files of what was touched. They were
  joined to the commit.
- Before the first commit the whole suite ran on 4 cores and exited 0.
- Each new test was run on the old code and failed there.
- The page against the Python, through the browser tests:
  - `acuity`, `blur`, `ported` and `patches`: 148 of 148 passed after the haze and blur change.
  - `colour`, `ported`, `waves` and the three `draft-*` tests: 174 of 176 passed after all three changes.
  - The other two are the known differences marked to-do for `dmt-draft` on the chart, at 6 and 4 levels. Those are
    the figures their marks give, so they are not new.
- I scanned the diff and the commit messages for personal details, dosing figures, other people's work and pictures
  of people, and found none.

CI: the first run of the whole branch (47187292791, on `7072715`) failed in two jobs.

- `browser` stopped at "Install ffmpeg": apt could not get the package lock, because another apt process on the
  runner held it. That is the runner, not this change, and it was not run again.
- `rate-count` refused the rating sets, because this branch changes `ketamine.json`, `ketamine-draft.json` and
  `psilocybin-draft.json`, which the sets name by sha256. After merging the base branch, both sets were made again
  (`web/rate/sets/ketamine-1.json` with `web/rate/parity.png`, and `web/tests/rate-set-24.json`). The section "The
  rating sets" below says whether the Python's flash figures moved.

Not verified:

- The CI run on the final head. It is read after the last push and given in the message to the orchestrator.
- The whole browser suite was not run here. CI runs it.
- The drafts in `docs/drafts/` were not rescaled. Their haze and blur are lighter below the tops of their curves.
