# WB-10: the page softens effects that flash

> **Status 2026-12-02:** written, waiting for WB-09 to be merged into `lane-page`. `sn-reader` reads it before it
> is sent.

**Branch:** `wb-10-flash-damper-in-the-page`, from `lane-page`. **Worktree:** given in the brief. **For:** builder.
**Budget:** one long sitting. No download.

## Decides

Whether the page can keep what it draws under the flash limit while it plays a visitor's video through effects
that nobody has counted together. The plan and the orchestrator's answers are in
`docs/work-orders/WB-08-live-flash-guard-plan.md`: read it whole first. WB-09 built the count.

## Files

May touch: `web/app.js`, `web/index.html`, `web/style.css`, `web/lib/api.js` (`clip`), `web/lib/flash.js`,
new test files and helpers in `web/tests/`, `web/README.md`, `CLAUDE.md` (the table of what the tests prove),
`docs/reports/WB-10.md`.

May not touch: any effect module, `web/lib/gpu.js`, `web/lib/profile.js`, `web/lib/render.js`, anything under
`sensorium/`, `tests/`, `tools/`, `web/profiles/`, `.github/`, `docs/PROGRESS.json`.

## Do

1. **The damper.** While a video plays through a profile or an effect, the page draws at `intensity * d`, with `d`
   from 1 down to 0. When the flashes the effects added in the last second (WB-09) reach 2 in a quarter or more of
   the blocks, `d` falls toward 0 over a quarter of a second; once the count has been under 1 for a second, `d`
   climbs back to 1 over 2 seconds. The fall and the climb are drawn frames like any other and are counted.
2. **Three times in a minute.** If the damper acts three times within 60 seconds of the frames' own time, `d`
   stays at 0 and the page says so in words, with a button "Try the effects again" that lets it climb.
3. **Words.** While `d` is below 1 the page says, beside the picture, that it has softened the effects because they
   were flashing. A visitor's own video that flashes at the limit is drawn as it is, with a warning in words that
   the video itself flashes.
4. **Beside the tick box.** The tick box for effects marked `flicker` stays as it is.
5. **`clip`** takes an option to switch the damper on, so that the tests can drive it with exact frames. Off by
   default, so that `clip` stays the reference path.
6. A profile that does not flash draws exactly as without the guard, bit for bit: `d` is 1 and the pixels are the
   same.

## Done when

- `npm test` passes here and in CI's `browser` job; `uv run pytest` still passes. Each new test is checked by
  breaking the code it covers.
- **It holds the limit:** through `clip` with the damper on, a profile of `brightness-alteration` with a wave of
  period 2 and its swell at period 2, driven to 4 flashes a second without the guard: no one-second window of the
  drawn frames holds 3 or more flashes in a quarter of the blocks, counted by FL-01's function on the frames the
  page drew.
- **It stays down:** a profile that trips it three times in a minute leaves `d` at 0 and shows the button; the
  button lets it climb.
- **It leaves the rest alone:** a profile that does not flash gives the same pixels with the damper on and off. A
  video that flashes by itself, through no effect, is drawn as it is and the page shows the warning.
- **The page's video:** with a recorded clip and the flashing profile loaded from a file, the message appears while
  it plays and goes once the damper is back at 1.
- **No console errors,** and no request leaves the page.
- For the orchestrator's look, the counts of the drawn frames with and without the damper, as a table and as a
  picture of the count over time.

## Report

`docs/reports/WB-10.md`, on the order's branch, in the builder's fixed form and with the full tables.
