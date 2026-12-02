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

## Second cortical try: crisp cells, woven tunnels, and dot rings (`cortex_try2.py`)

Built to `docs/exchange/015-build-geometry-nearer-the-references.request.md` using only NumPy and Pillow (plus
optional `ffmpeg` for MP4 output). Keeps the log-polar map `(log(r + r0), theta)` from `cortex_try.py` and
replaces the soft sine-and-rainbow overlay with:

- **Conformal proportions and analytic anti-aliasing:** default ring counts follow `symmetry * log((0.92 + r0) / r0) / (2 * pi)`,
  so cortical squares map to round beads and square vaults instead of stretched ovals, and edges are smoothed
  against the local cortical pixel footprint so lines stay sharp into the centre with no kinks.
- **Discrete per-cell and per-band colour:** colours are indexed by integer cortical cell coordinates wrapped to
  divisors of `symmetry`, avoiding hue seams at the angle wrap line.
- **Four modes (`--mode`):** `woven` (5-fold spiraling interwoven golden ribbons with over/under shadows and
  double-row diamond tiles), `terraced` (6-fold multi-stepped architectural cells around glowing central orbs in
  `ivory` or `jewel` palettes), `filigree` (8-fold nested stained-glass lattice with aligned 2x inner ribs), and
  `dots` (12-fold or 8-fold screen-fixed rings of crisp 3x3 pinpoint bead clusters round a central vanishing ring).
- **Flight (`--seconds T`, `--clip FOLDER`):** advances cortical depth outward at `--speed` rings per second.

Run `uv run python docs/research/geometry/cortex_try2.py --mode sheets --source docs/images/source.png --scene OUT/scene.png --out docs/research/geometry`
to write both JPEG sheets (each under 1 MiB):

- `cortex-try2-tunnels.jpg`, left to right and top to bottom (all on black): 5-fold `woven` tunnel, 6-fold
  `terraced` ivory tunnel, 6-fold `terraced` jewel tunnel, and 8-fold `filigree` lattice.
- `cortex-try2-over-scene.jpg`, left to right and top to bottom: 12-fold `dots` over `docs/images/source.png`,
  8-fold `dots` with stronger dark gate over `docs/images/source.png`, 12-fold `dots` over the synthetic `scene`,
  and 8-fold `filigree` softly overlaid on `docs/images/source.png`.

**Flashing measured on 3-second 24-fps flight clips (`uv run sensorium flash`):** at `speed = 1.8` rings/s,
`woven` reached 7.0 flashes/s (28.0% of blocks over 3/s, breaking the area rule); at `speed = 0.35` with
`pulse = 0.5`, `woven` reached 3.5 flashes/s and `terraced` reached 3.0 flashes/s. Holding flight speed back to
`0.22` rings/s with `pulse = 0.0`, lifting the dark void in `woven`, and moderating groove darkness in `terraced`
kept every block at or below 2.5 flashes/s (`woven` 2.5, `filigree` 2.0, `terraced` 1.5, `dots` 1.0; whole-frame
0.0 and 0.0% of blocks over 3/s in all four).

What still separates this from the Level 4 references: true 3D curved-tube perspective and ray-marched
self-occlusion (a flat log-polar plane cannot show tubes bending away in 3D space), organic non-periodic
micro-detail inside cells, and surface-locked 3D relief for Level 3 eyes-open scenes.

Not built yet: all of it.
