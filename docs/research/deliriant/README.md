# Deliriant additions: a first procedural try

A scratch script (`added_things_try.py`) built to `docs/exchange/016-build-things-that-come-and-go.request.md`
to test how far pure arithmetic (NumPy and Pillow, loading no photographs, sprites, or drawings) can carry the
added things seen in the deliriant room references (`vZ3MS5itfmE`, `apeH0Cw2H-4`, and `H0K23848ICw`). Not part
of the core `sensorium` package and not tested as an effect. Every figure is guessed from reference
descriptions and unrated.

## What `added_things_try.py` does

Given an input picture (or folder of PNG frames) and `--seed`, the script:

1. **Computes placement from the picture itself:** blurs the picture's luminance onto a 64 by 36 grid and
   weights each cell by darkness and distance from the lit centre. Standing shadow figures sample from the
   darkest lower-outer corners; pale spiders sample dim off-centre areas; darting specks travel across dim
   areas away from bright highlights.
2. **Draws three kinds by arithmetic alone:**
   - **Tall dark standing shapes (`figure`):** merged smooth Gaussian metaball silhouette (head, neck,
     rounded shoulders, tapered coat, dangling arms) perturbed by slow low-frequency wisps; height 0.30 to
     0.52 of frame height, solidity 0.55 to 0.78, fading in and out over 0.55 to 0.95 s with slow sway.
   - **Pale spider-like forms (`spider`):** small oval abdomen and cephalothorax with eight articulated
     two-segment curved legs drawn via point-to-segment signed distance fields; span 0.125 to 0.175 of frame
     height, pale translucent ghost-white at solidity 0.28 to 0.44, gentle gait twitch and slow crawl, fading
     over 0.75 to 1.0 s.
   - **Small dark darting specks (`speck`):** elongated dark insect specks (0.014 to 0.024 of frame height)
     with a faint motion tail darting along curved quadratic Bezier arcs over 0.32 to 0.48 s at solidity 0.42
     to 0.62, eased smoothly in and out over 30 percent of each life to keep block-level flashing low.
3. **Repeatable:** identical picture, seed, and options yield bit-for-bit identical pixels.

## Committed sheets

Both JPEG sheets (under 1 MiB each) were generated from `docs/images/source.png` and the synthetic `scene`
darkened through `uv run sensorium render` using `brightness-alteration` (`stops: -0.95`), `colour-suppression`
(`greyness: 0.58`, `darkening: 0.15`), and `dark-edge` (`darkness: 0.60`, `reach: 0.65`):

- `added-things-progression.jpg` (411 KB): four moments (`0.9 s`, `2.1 s`, `3.5 s`, `4.8 s`, `--seed 42`)
  showing pale spiders crawling over dim moss and a soft-edged dark standing shape emerging on the dim left
  edge.
- `added-things-kinds.jpg` (345 KB): top-left figures alone, top-right spiders alone, bottom-left spiders and
  darting specks on a second seed, and bottom-right all three kinds over the darkened synthetic `scene`.

## Measured flashing (`uv run sensorium flash CLIP --fps 24`)

- 6-second clip on darkened photograph (`--seed 42`): **0.5 flashes/s** max single block (0.0% over 3/s, 0.0 whole frame).
- 6-second clip on darkened synthetic scene (`--seed 49`): **1.0 flashes/s** max single block (0.0% over 3/s, 0.0 whole frame).
- 4-second stress clip with 90 oversized 3.5x specks at solidity 0.95 on undarkened photograph: **2.0 flashes/s** max single block.

## What is wrong with it

- **Shadow figures read as smooth dark blots rather than posed human silhouettes:** without limbs, head tilt,
  clothing folds, or room-floor perspective contact, a pure metaball silhouette reads as a soft dark smudge on
  busy textured backgrounds (and blends almost invisibly into already-black corners unless dim contrast is
  held carefully).
- **Spiders read as geometric line diagrams rather than organic crawlers:** eight clean two-segment strokes
  capture the pale translucent silhouette of `apeH0Cw2H-4` (`00:46`) surprisingly well, but lack uneven body
  shading, cast contact shadows on the wall, and surface-following 3D foreshortening.
- **No scene-depth or geometry awareness:** placement knows only 2D darkness and edge distance, not where a
  floor, doorway, wall corner, or piece of furniture sits, so figures can float mid-air rather than standing on
  a floor plane.
- **Darting specks are barely visible in still frames** once held small and soft enough to avoid flashing, and
  cannot reproduce detailed crawling insect clusters or billowing border smoke.

Not built yet: any deliriant added-thing effect in the core `sensorium` package.
