# FX-41: projections that stay (the deliriant's pages on a wall)

> **Status 2026-12-04:** written by the main session. A page prototype first (HK-02). The owner's word of 2026-12-03:
> the deliriant profile rests mainly on Stas Constantine's replications.

**Branch:** `fx-41`, from `ccr-3336c323-o8d9o0`. **For:** a builder.

**Why.** In reference videos 2 and 4 a wall carries pages that are there from the first frame to the last: lists of
writing, posters, diagrams and line drawings, 0.5 to 0.85 of the height tall and 15 to 65 percent solid, with the wall
showing through, scrolling or changing slowly, and not lit like the room (`docs/REFERENCES.md`, "What a second model
saw and heard in the two deliriant rooms"). Video 4 also has a row of pale wire-frame carts along the floor. Nothing
built draws any of this. Every mark is made by this project's own code: no page, picture or drawing from the videos,
and no real writing.

## Do

A prototype module, `web/effects/projections.js` (a plain name; link the Effect Index's entry for external
hallucination and describe it in our words).

1. **Panels.** One to three flat panels, each a rectangle 0.5 to 0.85 tall, placed by the hash on the largest dim,
   even areas of the frame (low coarse light, low local contrast: a wall). Each is drawn leaning as a wall seen from
   an angle would be: a keystone of up to 0.3 (`lean`), so it does not look like a sticker on the screen.
2. **What a panel holds.** Made in code from the hash, in the page's linear light:
   - **Writing with no words:** rows of made-up marks (short strokes and loops on a baseline, in words of 2 to 9
     marks, with headings in a larger size and lists with bullets). It must not form any real letter or word. Use
     strokes, not a font.
   - **Diagrams:** a circle with chords and dots, a grid, a few boxes joined by lines.
   - **Plates:** a rectangle of slow coloured cloud with a border, like a poster too dim to read.
3. **How it moves.** A panel's content scrolls up at `scroll` (0 to 0.05 of the height a second) or cross-fades to new
   content every 6 to 12 seconds, over at least 1 second.
4. **How it is laid on.** In linear light, mixed in by `solid` (0.15 to 0.65). The panel keeps its own flat light:
   it is not darkened by the room's shadows. Its edge is soft over 0.01.
5. **A line drawing** (`drawing`, 0 to 1): one large faint outline, 0.5 to 0.7 tall, in thin pale strokes on a dim
   area, there the whole time. A face-like form is allowed (the owner's word): an oval, two eye shapes, a nose line
   and a mouth line, drawn loosely, nobody's likeness.
6. **A row of wire frames** (`frames`, 0 to 1): pale thin-lined boxes on wheels along the lower third, 0.12 to 0.18
   tall, 10 to 20 percent solid.
7. **Parameters:** `panels` (how many, 0 to 3), `solid`, `lean`, `scroll`, `drawing`, `frames`.
8. Stills for the orchestrator on the test video's frame and the darkest test picture: panels alone, the drawing
   alone, the frames alone, then all at 0.5 and 1. Put them in `docs/reports/FX-41/`.

Do not put the prototype into `web/profiles/deliriants-draft.json`. DR-07 does that.

## Checks

Page tests with `prototypetools.mjs`: unchanged at 0, repeatable, and one short, small clip under the flash limit. With
every strength at 0 but `panels`, pixels outside the panels are the input's.
