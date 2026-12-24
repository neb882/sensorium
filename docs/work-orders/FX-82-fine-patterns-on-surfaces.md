# FX-82: fine angular patterns drawn on surfaces, for LSD

> **Status 2026-12-24:** built and merged into the session branch. What it measured is in `docs/reports/`.

**Branch:** `fx-82`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** four
hours. Stop and report when the look is reached or the time is out.

## Decides

The owner said on 2026-12-23 that 1.0 on LSD means a heavy level. Today its top is the relief of `surface-relief` over a scene
that is otherwise intact, and psilocybin draws the same coils, so the two look alike. The references describe something else for
LSD (`docs/REFERENCES.md`: the fourth batch's table, videos 18, 19 and 21; "More of Symmetric Vision's replications", the corridor
and the jungle; the polls on LSD against psilocybin): fine, angular, half see-through line work laid on surfaces that keep their
own colour. `geometry` was tried for it on 2026-12-23 and is wrong: it draws a glowing tunnel fixed to the screen, over
everything, and looks like DMT.

## Files

May touch: `web/effects/surface-geometry.js` (new), `web/effects/index.js`, `web/prototypes.json`,
`web/tests/surface-geometry.test.mjs` (new), `web/tests/seeing.test.mjs` (its table of prototypes), `docs/EFFECTS.md`,
`docs/page/prototypes.md`, `README.md` (the count and the list of page-only effects).

May not touch: any profile, `web/effects/surface-relief.js` (another builder has it), the renderer in `web/lib/`. If something in
`surface-relief.js` is needed (its `FIELD`, `BLUR`, `SLOPE`, `TEXTURED`, `GROUND` or `SCENE_GLSL`), copy it, and say so in a comment.

FX-83 adds a prototype at the same time, so both touch `web/prototypes.json`, `web/effects/index.js`, `README.md`, the table in
`web/tests/seeing.test.mjs` and the two documents. Whoever brings the branch up to date second keeps both entries.

## Do

1. Read "A prototype" at the end of `docs/EFFECTS.md`, then `web/effects/surface-relief.js` whole: it is the pattern for how an
   effect on surfaces is worked out on a small copy, keeps to the scene through `info.moved`, spares a sky and names its figures.
2. Build the page effect `surface-geometry`, with the Effect Index's entry <https://effectindex.com/effects/geometry> as its
   `index`. What a person should see:
   - **Thin, crisp, straight-edged lines that interlace** into stars, diamonds, hexagons and small fans, a smaller pattern inside
     the larger. One way that gives this: a tiling of squares, hexagons or twelve-sided shapes, two lines leaving the middle of
     each tile's edge at a contact angle and ending where they meet a neighbour's (Hankin's "polygons in contact"). Changing the
     angle slowly turns stars into crosses and back, with no jump.
   - **Laid on surfaces.** It stands in patches of about 0.2 to 0.5 of the height, each with its own tiling, size and turn, the
     turn following the surface's own grain where it has one. Lines bend a little with the light and shade beneath them, so that
     they sit in the bark or the cloth. No uniform grid over the frame, and no stencil's edge where two patches meet.
   - **Hard surfaces first.** Walls, cloth, stone, bark, paving and floors carry the most. Leaves, moss and grass carry less than
     half as much, because the maker the owner likes best draws curls there for LSD (the jungle path in `docs/REFERENCES.md`), and
     the relief's coils already do that.
   - **Thin colour, own surface.** Lines in pastel pink, green, gold and violet, lit by the light of the surface they are on.
     Between the lines the surface keeps its own colour and light. 25 to 35 percent solid on textured places and under 12 on
     plain ones, as an exchange with a second model read it (`docs/exchange/040-*.reply.md`).
   - **It moves.** Patches draw themselves in line by line, hold, and withdraw, each in its own time, and swell every 4 to 6
     seconds. Never a blink of a whole patch from one frame to the next.
   - **`lift`,** from 0 to 1, for the top of the slider: the lines leave the surfaces and cross the air as well, from the frame's
     edges inward, falling into one large symmetry of 6 to 12 folds about the middle, while the scene is still read through them.
     At 0 a plain sky holds nothing.
   Make a rough first version within the first hour, look at it on the three pictures beside today's draft, and commit that sheet. If
   it cannot be made to sit in the surfaces, stop there and say so: a clear no is a good result.
3. Parameters, names as in `surface-relief` where the meaning is the same: `amount` (strength), `size`, `line` (a line's width),
   `depth` (how many smaller patterns inside), `tint`, `texture`, `ceiling`, `adapt`, `speed` (steady), `lift` (strength). Add or
   leave out as the look needs. Every figure is guessed.
4. Look at it as you go, every sheet: `node tools/compare.mjs OUT.jpg --pictures web/scenes/hillside.jpg,web/scenes/room.jpg,web/photo.png
   --profiles input,web/profiles/lsd-draft.json,out/trial.json --levels 0.5,1`, where `out/trial.json` is the LSD draft with your
   effect after `surface-relief`. Look at a strip of frames in time as well, for a line that boils or a patch that
   blinks, and at a crop at full size.

## What would be wrong

A stencil pasted on. Glowing neon wire. A cage or net over the whole frame. Anything that could be taken for the DMT draft. A
line that boils from frame to frame. The owner has called wire frames "shopping cart looking things" and mirrored whole scenes
"tacky and inaccurate".

## Done when

- `node --test web/tests/surface-geometry.test.mjs` holds: the input exactly at `amount` 0 and `lift` 0; repeatable, and the same
  frame reached at once or after others; it moves; a plain bright sky over textured ground is untouched at `lift` 0; the surface's
  mean hue between lines moves by no more than 3 degrees; it goes with a wall that `info.moved` says moved, turned and zoomed.
- `node --test web/tests/prototype.test.mjs web/tests/seeing.test.mjs` pass, and the quick Python tests in `CLAUDE.md`, "Checks".
- Break the code for the first and the hue check once each, and say which test failed.
- CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-82/`: one sheet (hillside, room, moss; LSD now beside
LSD with the effect, at 0.5 and 1), one of `lift` at 0, 0.5 and 1, and one strip of eight frames over four seconds, each a JPEG
under 400,000 bytes. Give the profile entry you would use at 0, 0.25, 0.5, 0.75 and 1, and the milliseconds a frame of the effect
beside `surface-relief`'s at 640 by 360. Say what each sheet shows, and what still looks wrong to you.
