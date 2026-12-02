# Geometry: two first tries

Two scratch scripts the orchestrator wrote on 2026-12-02 to see whether geometry can be drawn with plain
image work, kept so that the tries are not lost. Neither is part of the `sensorium` package and neither has
tests. Every figure in them is guessed, and nobody has rated a picture from either. Both read
`docs/images/source.png` (its source and licence are in `docs/images/README.md`) and the synthetic `scene`.

Run either from the repository's root with a folder to write into:
`uv run python docs/research/geometry/cortex_try.py OUT_FOLDER`. `mirrored_cells_try.py` wants the synthetic
scene in that folder first: `uv run sensorium synth scene OUT_FOLDER/scene.png`.

## Cells that mirror the picture's own texture (`mirrored_cells_try.py`)

The frame is cut into scattered cells. In some of them the picture is folded round the cell's centre, so
that the cell shows one wedge of itself and its mirror images. The fold fades out toward the cell's edge,
and a measure of fine texture keeps it off plain areas.

`mirrored-cells-try.jpg`, left to right and top to bottom: the photograph with half of the cells on; larger
cells with eight folds, kept away from the middle of the frame; the synthetic scene with the texture gate,
where the sky, the hills and the sun are left alone and the grass is folded; the scene without the gate,
where the folds smear the sky and the sun's edge.

What it led to: `docs/work-orders/FX-14-symmetrical-texture-repetition.md`, the first effect of the geometry
family, built to the Effect Index's entry of that name.

## Patterns through the map from the eye to the cortex (`cortex_try.py`)

The published account of geometric hallucinations (Ermentrout and Cowan 1979; Bressloff, Cowan and others
2001; `docs/research/neural-models/report.md`, proposal 2) is that regular patterns of activity form on the
visual cortex, and that the way the eye's field is laid out on the cortex turns them into the tunnels, fans,
spirals and cobwebs people report. A point at distance `r` from where the eye looks and at angle `th` lies
on the cortex at about `(log(r + r0), th)`. So stripes along one axis there are rings in the picture,
stripes along the other are spokes, slanted stripes are spirals, and a lattice is a web whose cells grow
outward. The script draws exactly that: one, two or three sets of stripes on the cortex, read back through
the map, as coloured light added to the picture, with a second layer at twice the fineness.

`cortex-try.jpg`, top row on black: rings, a spiral of five arms, rings crossed with spokes. Bottom row: a
lattice of three sets of stripes on black, then two lattices over the photograph, held to its darker parts.

What it shows: the four families come out of one formula with two whole numbers (how many rings from the
centre to the edge, how many repeats round the centre), and cells grow outward as the references' do
(`docs/REFERENCES.md`, "What a second model saw in video 7": features 0.02 to 0.05 across near the centre
and 0.20 to 0.35 near the edge). The dotted rings over the photograph are of the kind that reply describes
at its third level.

What is wrong with it, and what an order would have to settle:

- **It is an overlay.** The pattern is light laid over the picture. The references' second level is made of
  the surface itself (FX-14's way), and their third level redraws surfaces in relief. Where this belongs is
  with eyes closed, at the fourth level, and as the rings fixed to the screen at the third.
- **The centre is the frame's centre.** The map is about where the eye looks. A picture cannot know that.
- **Flashing.** A tunnel flown down moves its rings outward. With rings spaced evenly on the cortex, every
  point of the picture sees the same number of rings pass each second, so the speed alone sets how often a
  block's light swings. Either that rate stays under the limit with a margin, or the pattern's step in
  luminance stays under what counts as a swing, so that it changes hue more than light. The second is what
  the script leans toward (`light`), and neither is measured. One of the references' own tunnels flashes
  over the limit in part of the frame.
- **The lines are soft and the colour is a plain turn of hue.** The references' patterns are crisp, nested
  and many-layered.
- **The slanted layer has small kinks** where its two finenesses meet, in the spiral.

Not built yet: all of it.
