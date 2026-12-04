# DR-07: the deliriant profile rebuilt on Stas Constantine's replications

> **Status 2026-12-04:** done. Merged into the session branch from `dr-07` at d5ae85b (`docs/reports/DR-07.md`). Left open: the dark edge is a corner vignette, not his even band; the jolts are a fifth of his tears.

> **2026-12-04:** written by the main session at the owner's word of 2026-12-03 ("rely heavily on stas
> constantine's deliriant replications for the delirium profile"; "stas's vids are the most accurate I've seen for
> delirium"). For a builder, after FX-40 and FX-41.

**Branch:** `dr-07`, from `ccr-3336c323-o8d9o0` once FX-40 and FX-41 are merged there.

**The references.** Videos 2 and 4, and his parts of video 5 (`docs/REFERENCES.md`;
`docs/exchange/002-deliriant-rooms.reply.md`; `docs/exchange/004-deliriant-compilation.reply.md`, section D). Where
they and another maker's video differ, his win. The main session looked at both rooms a frame every 4 to 6 seconds
on 2026-12-04 and agrees with the second model's account.

## Do

Write `web/profiles/dph-datura-draft.json` anew (the page's profile is the working draft, HK-02).

| Part | What his rooms show | What to use |
|---|---|---|
| The room | Very dim, a muted brown or grey-brown, steady. Soft all over, softer toward the edges. | Dimming, loss of colour with a warm brown cast, blur with `place` at the outer part. |
| Grain | None. Three frames in a row show the same wall. | Take `visual-noise` out, or keep it under what can be seen at a glance. This reverses the draft's static. |
| The edge | Video 2: soft and still, 0.12 to 0.20 deep. Video 4: thick smoke, 0.18 to 0.30 deep, at the top and sides, that surges every 10.0 seconds. | `dark-edge` with `smoke`, `surge` and `loop` 10, growing with intensity from video 2's edge to video 4's. |
| Mist | A low mist along the floor. | `visual-haze` with `floor`. |
| Sway | The surfaces sway by 0.005 to 0.015. | `drifting`, small and slow. |
| Tears | Video 2: five times in a minute the whole picture is torn or pinched by 0.25 to over 0.40 for 0.1 to 0.4 seconds and snaps back, one jolt, no flicker. | `jolts`, at about that rate at the top. |
| Things that come and go | Shadow figures, small walking figures, pale spiders, darting insects, in the dark parts. Four or five at the busiest, never none. | FX-40, from intensity 0.3: insects first, then spiders, then figures. |
| Projections | Pages of writing, diagrams and a line drawing on a wall, there the whole time. A row of wire frames along the floor in video 4. | FX-41, from intensity 0.4. |
| Blinks | Not in his rooms. | Keep the draft's blinks only if they do not hide the things. Say which you chose. |

- The slider is the come-up: at 0.2 a dim soft room, at 0.5 the first things at the edge of sight, at 1 a room full of
  them.
- **Sound.** Video 2's is music and tells nothing. Video 4's is distant voices over one another on a loop of about 39
  seconds, then bursts of harsh static near full scale. Keep the draft's voices, the room and the muffling. Add the
  static as short bursts of `tinnitus`'s crackle, under the loudness guard, never as loud as his.
- Count the flashing of every clip and measure the loudness of every clip with sound.

## Checks

The page test of the draft (`web/tests/draft-dph-datura.test.mjs`) passes with the prototypes in it. Stills at 0.2, 0.5
and 1 on the test video and on a dim CC0 room, and one 20-second clip with a come-up, for the main session to look at
beside the references. A numbered snapshot goes into `docs/drafts/` when the owner is sent the clip.
