# FX-21: a clear middle for colour fringes and stepped copies

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-21-clear-middle`, from `ccr-3336c323-o8d9o0`. **For:** builder. Python and the page together.

**Why.** Three makers keep the middle third of the frame free of colour fringes and put them only toward the
edges (`docs/exchange/032-how-the-new-references-were-made.reply.md`: Part A, gaps 4 and 11; Part B, video 8,
effect 8.1, which measured a clear inner radius of 0.33 of the height; and "Effects that two or more makers built
the same way", item 1). `chromatic-aberration` fringes the whole frame, more toward the edges only through
`outward`. `stepped-copies` has `place`, whose weight falls off from the very centre, so copies reach into the
middle where the references stay crisp.

## Do

1. **`chromatic-aberration`:** a new character parameter `clear`, 0 to 0.6, default 0: the radius of a middle
   part that keeps no fringe, as a part of the frame's fitted height (`span` in `sensorium/effects/nystagmus.py`).
   Inside it the picture is the input, exactly. From `clear` to `clear` plus 0.25 of the fitted height the fringe
   comes in smoothly (a smooth step), and beyond that it is as today. At `clear` 0 the pixels are today's, bit for
   bit.
2. **`stepped-copies`:** the same parameter with the same meaning, applied on top of `place`: inside `clear` no
   copies, the same smooth step outward, and at `clear` 0 today's pixels bit for bit.
3. **The page:** both effects' page versions get `clear`, held to the Python as the others are.
4. **Drafts:** in `docs/drafts/lsd-5.json` and `docs/drafts/psilocybin-5.json`, set `clear` to 0.33 on
   `chromatic-aberration` (and on `stepped-copies` in psilocybin-5), as new files `lsd-6.json` and
   `psilocybin-6.json` with a row each in `docs/drafts/README.md`. If WB-25 has put the fives in
   `web/profiles/`, leave those alone.

## Checks (few)

- At `clear` 0 both effects give today's pixels bit for bit (Python, and the page's floats where its tests
  already hold them).
- With `clear` 0.33 a pixel within 0.3 of the fitted height of the centre is the input's, exactly, and a fringe
  or copy is as strong as today at 0.6 of the fitted height from the centre.
- The page within 2 levels of the Python through one test profile for each effect with `clear` 0.33 on both
  pictures.
- `uv run pytest` and `npm test` pass.

## Look

A clip of the pan (`out/lack/pan.mp4`; make it with the scratch script named in the report of FX-19 if it is
missing, or use any moving clip of your own) through lsd-5 and lsd-6 side by side at intensity 0.8, counted with
`uv run sensorium flash`, at `out/fx21/clear.mp4`. Say its path and its count in the report.

## Report

`docs/reports/FX-21.md`, short.
