# DR-28: a line stands once while the camera pans

> **Status 2026-12-27:** live on `main` (8c89b7f), after a review of the code and one of moving pictures.

**Branch:** the session branch.

## Why

A reviewer of DR-27 saw LSD's thin lines stand double while a hand-held clip pans. The cause is older than those lines. On a
fast move the page dims `drifting` by mixing the drifted picture with the picture before it (`dims`, FX-55,
`docs/page/sticking-to-the-scene.md`). `drifting` moves the picture and draws nothing on it. So the mix is of two copies of
one picture some pixels apart, and each edge is seen twice. On the bedroom clip 31 to 63 percent of the drifted copy was left.
The filled tiles hid it. Thin lines do not.

`melting` moves the picture too, and was mixed the same way by a third.

## What

1. An effect's module may say `carries`: the names of the strengths it moves the picture by. While the run is dimmed the
   session multiplies those by the same `keep` before `apply`, and draws no `dim` pass for that effect.
2. `drifting` says `carries: ['amount', 'smear']` and `melting` says `carries: ['swell', 'sag']`. Their `dims` stay as they were.
3. Every other effect that dims is mixed as before. They draw something on the picture, and a mix is right for that.
   `surface-relief` does both: it also pulls the picture by a few pixels. On DMT at 0.9 a faint second copy is left in 5 percent of
   the rows of a thin line, as before. On LSD and psilocybin none was counted. It is left as it is.
4. A still picture, a run's first frame and a scene at rest draw the same bytes as before.

## Checks

- `web/tests/stick.test.mjs`, test 7: dark bars panned under `drifting` stay as dark as they came. It draws the old way too and
  asks that the old way fails. It also asks that an effect that says `carries` names every strength it has.
- The older tests of the three that stick, of `melting` and of `drifting` pass at their old bounds. Four in
  `web/tests/stick-turn.test.mjs` compare the change at frame 20 with the change at frame 0. A mix leaves its shape as it is and
  a shorter carry does not. They now draw `drifting` undimmed, and the longest stroke is asked for as the page draws it too.
- The bedroom clip under the LSD, psilocybin and DMT drafts, looked at frame by frame on a pan.

## Tried before it was built

32 frames of the bedroom clip at 1280 by 720, versions 0 and 3, LSD with the second round of DR-27. The figure is the share of
blocks that change by more than 10 levels from one frame to the next, with the camera's move taken out, on frames of half the
size.

| Draft, version | mixed, as before | carried less | no drifting at all |
|---|---|---|---|
| LSD, 0 | 3.7 % | 6.6 % | 7.5 % |
| LSD, 3 | 3.8 % | 8.7 % | 9.4 % |
| psilocybin, 0 | 1.2 % | 2.2 % | not measured |
| psilocybin, 3 | 1.5 % | 3.1 % | not measured |

The figure rises since the mix blurred the picture. With no drifting at all it is higher still. So what is left is the clip and
the pattern themselves, and not movement that this adds. One patch of wall followed over a dozen frames holds its stars still.
