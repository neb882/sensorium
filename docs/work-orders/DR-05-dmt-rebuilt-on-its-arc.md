# DR-05: the DMT profile rebuilt on its arc

> **Status 2026-12-04:** done. Merged into the session branch at bfcb103 (CI 47268309583 green); report `docs/reports/DR-05.md`. Kept as `docs/drafts/dmt-24.json` for the clip sent to the owner. Left open: colour on near-black scenes, the rising tear of noise, a quiet buzz at the top, and no eyes on a clip dark nearly everywhere.
>
> **2026-12-04:** colour, the recursion fix, flashing and the face brought up to the owner's word of 2026-12-04.
>
> **2026-12-03:** written by the main session (`docs/PLAN.md`, "The bar for each profile"). For a builder, after FX-36, FX-37 and AU-17. The owner said on 2026-12-03 that the DMT profile is still lacking.

**Branch:** `dr-05`, from the branch that holds FX-37 and AU-17, or `ccr-3336c323-o8d9o0` once both are merged.

**Why.** `web/profiles/dmt-draft.json` stacks the warps the psychedelics use. The references' DMT is an arc with
four stages, and the come-up control in the page (`web/README.md`, "The come-up") plays the intensity from 0 to its
setting over time. So the slider is the arc: a visitor who sets 1 with a come-up of 30 seconds should live through
all four stages in order.

## Do

Write `web/profiles/dmt-draft.json` anew (the page's profile is the working draft, HK-02). Every figure is yours to
set; these are the stages it must show, and what `docs/REFERENCES.md` gives for each.

| Intensity | Picture | Sound |
|---|---|---|
| 0 to 0.3 | The scene sharpens harshly. Colour grows vivid and starts to cycle. A fine shimmer every 0.5 to 1 second (video 1, by eye), with no slow swell. Nothing slides: video 1's DMT state moves no patch in its first 15 seconds. | The scene's own sound, brighter. A high whine starts low and rises (from about 1.5 kHz toward 4 kHz, by ear). |
| 0.3 to 0.6 | Surfaces are redrawn (FX-37): edges take coloured lines, veins crawl, eyes form in the shaded gaps and stay, from about 10 to about 40. The forest's outline stays readable. | The scene's sound is drowned by 13 to 19 dB (video 10, measured by the second model). The whine holds near 3.8 to 4.7 kHz. A pulse starts and quickens (AU-17). |
| 0.6 to 0.85 | Geometry (FX-36) grows in from the frame's edges, lit by the scene. | The pulse quickens into a buzz that locks on 118 Hz (video 1, measured by the second model). Crackle. |
| 0.85 to 1 | The geometry takes the whole frame: a tunnel of ribbed arches and rows of glowing dots, the scene's coarse light and colour still under it. | The buzz at its fullest, in a vast bright room. At the very top, a rising tear of noise. |

- Drop what does not serve the arc. dmt-23's haze softens what should be harsh. Its recursion fell from 0.85 at 0.9
  to 0.35 at 1, and the owner saw the draft stronger at 0.9 than at 1 (2026-12-04): the main session held it near its
  peak to the top, and `tests/test_profile.py` now holds every page profile so that no strength parameter comes down
  over the top half of the slider. If the arc needs an effect to give way near the top, say so in the report and the
  main session asks the owner.
- **Much more colour (the owner, 2026-12-04: "there should definitely be more color nonsense going on").** The
  references agree: video 1's DMT state replaces colours and cycles them, and the Symmetric Vision replication runs
  pink, green and cyan lines through its mesh, then fills the frame with iridescent rings. On the same day the main
  session raised the draft's colour as a stopgap: `colour-shifting` turns 0.6 of the loop at 1 with a `march` of up to
  24 degrees a second, a wash of pale patches (`tint`) of 0.6, `colour-enhancement` to 1.8 and the ridges' pastel
  `tint` to 0.7. Take that as the floor, not the aim. Colour is one of the arc's main carriers at every stage: it
  cycles from the first stage, the redrawn surfaces' lines and veins are saturated and many-hued (FX-37), the white-out
  is iridescent, and the geometry is neon on black. Where colour cannot reach what the references show with built
  parameters, say what is missing in the report rather than stop.
- No `scene-mirroring`, its kaleidoscope included. On 2026-12-03 the owner found the fold of the whole scene tacky and
  unlike what is reported, and it was taken out of the page's draft (`tests/test_profile.py` keeps it out of every page
  profile). The symmetry DMT is reported to show belongs to the geometry and to textures (`symmetrical-texture-repetition`).
- **A further reference (2026-12-03).** The owner shared a DMT replication by Symmetric Vision and called its maker
  among the most accurate (`docs/REFERENCES.md`, "A Symmetric Vision DMT replication"). The main session looked at
  a frame a second. Where it and the table above differ, it wins:
  - The come-up is carried by the surfaces: a fine mesh like scales grows over the bark and follows it, with thin
    lines of pink, green and cyan, while the scene stays sharp and readable for about 15 seconds.
  - The light swings between a dark, high-contrast picture and a bright one from second to second. Build it as the
    reference does: flashing is warned of, not capped, since 2026-12-04 (`CLAUDE.md`, "Flashing is warned of, not
    capped").
  - The scene is never mirrored. It leaves by streaking outward from the centre and blooming to white.
  - Symmetry comes only after the scene has gone: the geometry is the same left and right.
  - A middle stage the table lacks: a white field of yellow cells, between the scene and the geometry and again on
    the way back.
  - Its peak is a face with eyes in a golden mandala on black. The owner allowed a face-like form in a line drawing or
    in geometry on 2026-12-04 (`docs/PROGRESS.json`, `decisions_in_force`): it may go into the geometry (FX-36's
    prototype), drawn by the project's own code and nobody's likeness.
- Where FX-35 has merged, let the geometry's glow and the colour's cycling hear the sound (`level`, `onset`).
- Flashing: the references flash, and this profile may (`CLAUDE.md`, "Flashing is warned of, not capped"). Count
  every render and send the count with each clip.

## Checks and what to send

- `sensorium flash` on a 30-second render at intensity 1 with `--rise 25`, on two clips. `sensorium loudness` on
  both.
- TL-04's sheet for each, if TL-04 has merged.
- Stills of each stage in `docs/reports/DR-05/`, and one clip for the owner (an AAC MP4, counted and measured),
  with one line on what to look and listen for at each stage.
