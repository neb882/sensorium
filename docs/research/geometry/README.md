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

## The map from the eye to the cortex, with its constants

Added 2026-12-02 from a second model's reading of two papers: Bressloff, Cowan, Golubitsky, Thomas and Wiener
2001 (*Phil. Trans. R. Soc. B* 356, 299 to 330) and the same authors' 2002 paper (*Neural Computation* 14, 473
to 491), both opened in full as author-hosted files (`docs/exchange/007-check-the-research-figures.reply.md`,
part 4). Every figure below is checked at the source unless it says worked out. `cortex_try.py` uses a plain
`log(r + r0)` and none of these constants. Nothing is built from them yet.

### The map

A point at distance `r` from where the eye looks (in degrees) and angle `th` lies on the cortex at `(x, y)`
millimetres. The papers start from a falling density of retinal cells and a flat sheet of cortical cells of
even density, which gives:

| Case | `x` | `y` | Standing |
|---|---|---|---|
| Whole map | `(alpha / eps) * ln(1 + (eps / w0) * r)` | `beta * r * th / (w0 + eps * r)` | checked at the source (2001, Section 1(b), p. 302) |
| Near the fovea (`eps * r` small against `w0`) | `alpha * r / w0` | `beta * r * th / w0` | checked at the source (same page): a scaled copy of the field |
| Far from the fovea | `(alpha / eps) * ln((eps / w0) * r)` | `beta * th / eps` | checked at the source (2002, equation 1.1, p. 476): the complex logarithm |

For an edge of orientation `phi_R` in the picture at angle `th`, the orientation on the cortex is
`phi = phi_R - th` (2001, equation 42; 2002, p. 476). So a radial edge has the same label everywhere on its
ray, and a circular edge a label that turns with the angle.

| Constant | Value | Standing |
|---|---|---|
| `w0` | 0.087 | checked at the source, fitted by the papers to published counts of retinal cells (2001 p. 302; 2002 p. 476) |
| `eps` | 0.051 | the same |
| `w0 / eps` | 1.7 degrees of visual angle | checked at the source (2002 p. 476) |
| Magnification at the fovea | 11.5 mm of cortex a degree | checked at the source (2002 p. 476) |
| Magnification at 1.7 degrees | 5.75 mm a degree | checked at the source (2002 p. 476) |
| `alpha` | 1 mm, if `w0` is in degrees and `eps` has no unit; so `alpha / eps` is about 19.6 mm | worked out by the second model from the two magnifications; the papers print no separate value |
| `beta / eps` | about 15.3 mm a radian (96 mm round the whole turn) | worked out by the second model from the cortical sizes below |
| Cortex used for the drawings | 72 mm along `x` and 48 mm along `y` for each half of the field, 96 mm round the whole turn | checked at the source (2001 Section 5(b), p. 317; the prose there has one slip in the 72) |

Magnification at distance `r` is `1 / (0.087 + 0.051 r)` mm a degree.

### Spacing of the pattern

| What | Value | Standing |
|---|---|---|
| Width of a hypercolumn in human V1 | about 1.33 to 2 mm | checked at the source (2001 abstract; Section 1(d)) |
| Wavelength of the pattern on the cortex | 2.4 to 3.2 mm, about twice a hypercolumn | checked at the source (2001 Sections 5(b) and 7; 2002 p. 476). Their calculations use 2.66 mm or 2.67 mm (2001 p. 311; 2002 p. 486); the 2001 sum 2 pi times 0.4 mm is 2.51, so the printed figure is their text's own |
| Repeats of the pattern round the whole turn | 30 to 40 (2001), or 30 to 36 stripes and 60 to 72 contours (2002), as commonly reported | described by the papers, from reports, so the weakest figure here |
| Angle one repeat spans round the centre | 9 to 12 degrees, the same at every distance | worked out by the second model from 96 mm and the wavelength |
| Size of one element in the picture | about wavelength times `(0.087 + 0.051 r)` degrees: 0.21 to 0.28 at the centre, 0.42 to 0.56 at 1.7, 0.82 to 1.09 at 5, 1.43 to 1.91 at 10 degrees | worked out by the second model from the two lines above; neither paper tabulates it |

The papers draw fewer cycles than they report, so that a page can show them: 16 spokes for the even-square web
and about 26 rays for the funnel (2001, Figures 29 to 36; 2002, Figure 6).

### The spirals

A pattern on the cortex that is periodic in `y` must close round the whole turn. The 2001 paper (Section 5(b),
equations 43 to 45) writes the condition for a doubly periodic pattern with two lattice vectors: whole
numbers `m1` and `m2` say how many repeats of each lattice direction fit round the 96 mm, and the angle of the
lattice on the cortex is what turns rays into spirals of a given slant. So the number of arms of a spiral is a
whole number, and the slant sets how fast the arms wind in. This is the "two whole numbers" that
`cortex_try.py` draws with.

### What this changes for the try

- The pattern's elements would grow as `0.087 + 0.051 r` in degrees, not as `r + r0`. Near the centre they
  would stop shrinking at 0.21 to 0.28 degrees.
- The number of repeats round the centre would be about 30 to 40 for a reported pattern. Whether the references
  show that many has not been counted.
- The map is about where the eye looks. A picture cannot know that, so the frame's centre stands in for it, as
  the try already says.
- Converting degrees to pixels needs a field of view for the frame, which nothing in this project fixes.
  Not built yet.

## Third geometry try: creeping dark-grooved maze (`maze_try.py`)

Built to `docs/exchange/025-a-maze-that-creeps-in.request.md` using only NumPy and Pillow (plus optional `ffmpeg`
when `--mp4` is given). Targets the late psilocybin state of video 1 (`00:26` to `00:29` of
`gp08-reference-psilocybin-state.mp4`), where a continuous dark-grooved wormy maze creeps inward from all four
borders and redraws the outer rays while leaving the middle clear.

- **How the grooves are made:** iterated band-pass Turing relaxation (`u <- tanh(1.95 * BP(u) + img_bias)` over
  7 steps with a smooth log-Gaussian radial band-pass filter centred at `--repeat * H`, default `0.024 H`),
  followed by a gentle divergence-free curl domain warp (`0.52 * repeat_px`) that bends isotropic corridors into
  flowing fingerprint-like arcs.
- **How it interacts with the picture:** hybrid (partly on the picture's forms, partly over them). Band-passed
  input luminance (`--image-lock 0.40`) nudges ridge orientation toward foliage and scene edges; input pixels in
  the outer band are warped along the ridge gradient (`--warp 0.28`), blended with a local low-pass base so the
  maze redraws fine clutter, darkened in the grooves in linear light (`--darkness 0.64`), and given a subtle
  R/G/B phase shift across each ridge (`--iridescence 0.34`). Pixels inside the organically wobbling clear
  central oval keep their exact input values (`max diff = 0`).
- **Advancing front:** the clear central oval shrinks inward from all four sides at `--speed` H/s (default
  `0.10 H/s`, inside the reference's `0.08` to `0.12 H/s`).

Run `uv run python docs/research/geometry/maze_try.py --sheets --source docs/images/source.png --scene OUT/scene.png --out docs/research/geometry`
to write both JPEG sheets (each under 400 KB):

- `maze-try-progression.jpg` (312 KB), left to right and top to bottom on `docs/images/source.png`: unaltered
  frame (`t = 0`), then `t = 1.0`, `2.0`, and `3.0` seconds advancing inward at `0.10 H/s`.
- `maze-try-variants.jpg` (329 KB), left to right and top to bottom: pure ridge/groove field on black, fine
  repeat (`0.018 H`) on `docs/images/source.png`, coarse repeat (`0.032 H`) on `docs/images/source.png`, and
  default repeat (`0.024 H`) on the synthetic `scene`.

**Flashing measured on 3-second 30-fps creeping clips (`uv run sensorium flash FOLDER --fps 30`):** both
`docs/images/source.png` and synthetic `scene` clips measured `0.5` flashes/s in the worst block (`0.0` whole
frame, `0.0%` of blocks over 3/s, within the limit). Not built yet as an effect of the package.
