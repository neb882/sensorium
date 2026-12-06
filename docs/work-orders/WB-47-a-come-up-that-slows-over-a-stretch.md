# WB-47: a come-up that slows over a stretch of the slider

> **Status 2026-12-06:** written by the main session from a fact-finder's reading of the course's code, then read by a
> reader the same day: its findings are written in. Not started.
> **2026-12-06:** for a builder. A small job: no report file. Your last message is the record.

**Branch:** `wb-47`, from the commit this order is on.

**Why.** The DMT draft's way into its top (FX-48, a tunnel made of the scene) lies between 0.52 and 0.76 of the slider.
A come-up is one smooth climb, fastest at its middle: at intensity 1 with a 10-second come-up the slider crosses that
stretch in about 1.7 seconds, and with the test video's own pass (a come-up of 3.3 seconds) in about half a second. A
passage that short cannot be read as a passage. A profile needs a way to say "this stretch of my slider takes this
share of the come-up". Guessed: no source gives the length of such a passage here.

## What it does

A profile may hold one more top-level key, `comeup`, beside `comedown`:

```json
"comeup": { "from": 0.52, "to": 0.78, "share": 0.5 }
```

- `from` and `to`: numbers with `0 < from < to <= 1`. `share`: a number above 0 and under 1.
- It changes only the come-up of a course, and only where the intensity set, `I`, is at or above `to`. With no
  `comeup`, no come-up (`rise` 0), or `I` under `to`, every course is what it is today, to the last bit. Test `I >= to`
  before anything is divided by `I` (at `I` 0 the Python would raise).
- Today the come-up's side at `seconds` is `I * s(u)` with `u = min(seconds / rise, 1)` and `s` the smoothstep. With
  `comeup` it is `I * s(g(u))`, where `g` re-times the climb in three straight pieces.

**The arithmetic, which must be the same to the last bit on the page and in the Python.** The course's chain uses
only `+ - * /`, `min` and `max` today, and so must this: JavaScript's `Math.asin` and Python's `math.asin` differ in
the last bit for about 4 in 100 values (the reader measured it), so no `sin`, `asin`, `pow` or `sqrt`.

- `sinv(y)`, the inverse of the smoothstep, by halving: `lo = 0`, `hi = 1`; 60 times, `mid = (lo + hi) / 2`, and if
  `s(mid) < y` then `lo = mid`, else `hi = mid`; the answer is `(lo + hi) / 2`. Write `s` in one fixed order of
  operations in both languages (`x * x * (3 - 2 * x)`), the order the course's own smoothstep uses.
- `ua = sinv(from / I)`. `ub` is exactly 1 where `to == I`, and `sinv(to / I)` otherwise.
- If `ub - ua >= share`, the stretch already takes its share: `g(u)` is `u`. The key never makes a stretch quicker.
- Otherwise `rest = 1 - share`, `Ua = rest * ua / (ua + (1 - ub))` and `Ub = Ua + share`. (`ua` is above 0 because
  `from` is, so the divisor is above 0.)
- `g(u)`, tested in this order: 0 where `u <= 0`; 1 where `u >= 1`; `ua * u / Ua` where `u < Ua`;
  `ua + (ub - ua) * (u - Ua) / share` where `u < Ub`; else `ub + (1 - ub) * (u - Ub) / (1 - Ub)`. The last piece is
  reached only where `Ub < 1`, so nothing is divided by 0 (with `to == I` rounding can make `Ub` exactly 1).
- One helper in each language holds this (`climb(u, I, comeup)` or the like, returning `s(g(u))`), with a second that
  returns the four numbers `ua`, `ub`, `Ua`, `Ub` for the tests. `course_dark` and `course_heard` each work out the
  come-up's side by themselves today, in both languages: all of them call the one helper.

**Who reads it.** Everything that reads the course reads the same re-timed climb, so the picture, the sound and the
blinks stay in step. The profile's `comeup` reaches each the way its `comedown` does today:

- The loaders keep the key: `allowed` and the object `parseProfile` returns (`web/lib/profile.js` about lines 258 and
  281); `known` and `Profile` (`sensorium/profile.py` about lines 463 and 498), as a last field after `closed`, `None`
  by default. The Python's class is `Comeup(start, end, share)` beside `Comedown` (`from` is a word of the language).
- `comeup` is a new last parameter, `null` or `None` by default, of `course`, `courseDark`, `courseHeard` and `comeUp`
  on the page and of `course`, `course_dark`, `course_heard` in the Python, and of the sound's `atPoints` and
  `_at_points` and `viewClosed` and `view_closed`. It goes after `comedown`, never before:
  `tests/test_sound_render.py` passes `comedown` by place.
- The callers: `web/app.js` about lines 199 and 388; `web/lib/save-video.js` about line 661; `web/lib/sound/render.js`
  about lines 193, 237 and 243; **`web/lib/sound/player.js` about line 357, which sends the sound's worker a cut-down
  profile `{ sound, effects, comedown }` and must send `comeup` too**; `sensorium/render.py` about line 181;
  `sensorium/sound/render.py` about lines 43, 57 and 66; `sensorium/effects/blinks.py` about line 163.
- `courseInfo` does not change: the climb still ends at `rise`, so the top of the course is where it was.
- The come-down is untouched: it is the plain fall, or `comedown`'s way by black, and a frame still takes the lower of
  the two sides.
- `sensorium check` prints nothing of `comeup`, as it prints nothing of `comedown`.

**Refusals,** in the same words in both loaders, each naming the place:

- `comeup: must be an object with "from", "to" and "share"` (not an object, or one of the three missing);
- `comeup: unknown key 'NAME'`;
- `comeup.from: must be a number above 0 and under "to"`; where `to` is not a number only "above 0" is tested;
- `comeup.to: must be a number above "from" and at most 1`; where `from` is not a number only "at most 1" and "above 0"
  are tested. With `from` at or above `to`, both lines are given;
- `comeup.share: must be a number above 0 and under 1`.

`true` and `false` are not numbers, as for `comedown`.

No profile under `web/profiles/` gains the key in this order: the main session adds it to the DMT draft after FX-48
merges. Use test profiles made in the tests.

## Checks

1. The page's `courseDark` and `courseHeard` with a `comeup` equal the Python's to the last bit (`assert.equal`), at the
   50 times and in the way `web/tests/come-down.test.mjs` (about line 44) does, with cases added: a `comeup` alone, with
   a `comedown`, with `I` under `to` (equal to the case with no `comeup`), with `to` equal to `I` (and times after the
   climb, where a careless third piece divides by 0), and with a stretch that already takes its share (equal to the
   case with no `comeup`). `web/tests/course_at.py` takes three more arguments after `DIP` (`CFROM CTO CSHARE`, a dash
   for none), and its one caller (`come-down.test.mjs` about line 54) passes them.
2. In Python (`tests/test_render.py`, beside the come-down's tests): `s(sinv(y))` is `y` within 1e-12 at 101 points.
   With `{"from": 0.52, "to": 0.78, "share": 0.5}`, `I` 1 and a rise of 10 seconds, the test finds by its own halving
   over the seconds (not from the helper's four numbers) the time the course reaches 0.52 and the time it reaches 0.78:
   they are 5 seconds apart within 1e-6, and the plain course's two times are under 2 seconds apart. The climb never
   falls from one hundredth of a second to the next, is 0 at 0 and 1 at 10 and after, and with no `comeup` every value
   is `course`'s exactly.
3. A frame of a test profile with a `comeup`, at a time inside its slowed stretch, drawn by the page under a course is
   the Python's render of the same frame with `--rise` (the way `web/tests/come-up.test.mjs` about line 204 compares),
   and differs from the same frame of the profile without the key by more than that test's allowance (as its `noRise`
   comparison shows a course matters, about line 227).
4. The page's sound of a test profile with a `comeup`, at an intensity at or above its `to`, is the Python's
   `render_sound` within the allowance `web/tests/sound-page.test.mjs` (about line 287) uses for `comedown`, and
   differs from the track with no `comeup` by more than 1e-3, as that test's last line does for `comedown`.
5. The refusals, each by its words, in `web/tests/profile.test.mjs` (its table about lines 134 to 137) and in
   `tests/test_render.py` beside the come-down's (about line 354).
6. Intensity 0 under a course with a `comeup` is the input unchanged, on the page and in the Python (a guard of the hard
   rule: break the code once so that this fails, with `PYTHONDONTWRITEBYTECODE=1` set, and say what you broke).
7. Every existing test of the course passes untouched. The hashes in `tests/golden/` do not move.
8. The quick tests of `CLAUDE.md`; CI on your head, the whole run, read by you. A failed job is not run again.

## Files

`web/lib/profile.js`, `web/lib/save-video.js`, `web/lib/sound/render.js`, `web/lib/sound/player.js`, `web/app.js`
(only the lines that hand the profile's keys to the course), `sensorium/render.py`, `sensorium/profile.py`,
`sensorium/sound/render.py`, `sensorium/effects/blinks.py`, `web/tests/come-down.test.mjs` or a new
`web/tests/come-up-stretch.test.mjs`, `web/tests/course_at.py`, `web/tests/profile.test.mjs`,
`web/tests/come-up.test.mjs`, `web/tests/sound-page.test.mjs`, `tests/test_render.py`, `tests/test_sound_render.py` if
the sound needs a test there, `docs/PROFILES.md` (a row in the table of keys about line 39 and a short section after
"The come-down by way of black"), `web/README.md` ("The course"), `docs/TESTS.md`. Do not edit a profile under
`web/profiles/`, `CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.json` or `docs/LOG.md`. Another builder is at work in
`web/effects/`, `web/profiles/dmt-draft.json` and `tests/test_profile.py` (FX-48): keep out of those.
