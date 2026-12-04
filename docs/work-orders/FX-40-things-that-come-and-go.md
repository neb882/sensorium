# FX-40: things that come and go (the deliriant's shadow figures, spiders and insects)

> **Status 2026-12-04:** written by the main session. A page prototype first (HK-02). On 2026-12-03 the owner said the
> deliriant profile is to rest mainly on Stas Constantine's replications, and allowed drawn figures, insects and a
> face-like form (`docs/PROGRESS.json`, `decisions_in_force`).

**Branch:** `fx-40`, from `ccr-3336c323-o8d9o0`. **For:** a builder.

**Why.** Reference videos 2 and 4, both his, are a dim room with things added to it (`docs/REFERENCES.md`, "What a
second model saw and heard in the two deliriant rooms", and the table in `docs/exchange/002-deliriant-rooms.reply.md`).
The page's deliriant draft draws the room and only shapeless dark smudges (`external-hallucination`, its first level).
This order draws the things. Every shape is drawn by this project's own code. Nothing is traced or copied from the
videos (`CLAUDE.md`, "Other artists' replications").

## Do

A prototype module, `web/effects/apparitions.js` (a plain name, `index_entry` as the Effect Index's entry for external
hallucination allows: link the entry, describe it in our words). Four kinds, each with its own strength from 0 to 1.
The sizes are parts of the frame's height, and all figures are the second model's, by eye.

| Kind | Shape | Size | How solid | How it behaves |
|---|---|---|---|---|
| `figures` | A standing dark silhouette: head, shoulders, a body that tapers to nothing at the floor. No face, no detail, a soft edge of about a tenth of its width. | 0.26 to 0.55 tall | 0.5 to 0.8 | Fades in over 0.5 to 1 second, stands 1 to 10 seconds almost still (a sway of 0.005), fades out as fast. |
| `walkers` | A small dark silhouette of a walking figure. | 0.14 to 0.20 tall | 0.7 to 0.85 | Walks away from the viewer: it shrinks by a third and rises a little over its life, with a two-step bob. |
| `spiders` | A pale body of two ovals and eight thin bent legs. | 0.12 to 0.18 across | 0.25 to 0.45 | Still, or creeping at under 0.02 a second. About five in 90 seconds at full strength. |
| `insects` | A dark speck with a hint of legs. | 0.015 to 0.035 | 0.8 | Darts along a short bent path and is gone in under half a second. One to four at a time. |

1. **Where.** The things keep to the dark parts of the frame, not its lit middle. Take the scene's coarse light (a
   blur of about 0.1 of the height) and place each thing by the hash at one of the darkest places among a bounded set
   of candidates. Figures and walkers stand with their feet in the lower 0.4 of the frame. Spiders sit on dim areas
   near the frame's sides. A thing keeps its place on screen for its life.
2. **When.** A schedule from the hash, as `blinks.js` makes one, so that a clip is repeatable and can be sought. At
   full strength four or five things are on screen at the busiest moments and never none. A still picture shows the
   middle of the first schedule.
3. **How it is laid on.** In linear light. A dark thing takes away its share of the light. A pale spider adds a
   little. A thing takes a share of the grain and softness of the picture under it, so it does not look pasted on:
   blur it by the same amount as the room's softness (`blur`, a parameter).
4. **Parameters:** `figures`, `walkers`, `spiders`, `insects`, `busy` (how many at once, 0 to 1), `blur`, `dark`
   (how dark a place must be, 0 to 1).
5. **Flashing.** Nothing appears or leaves in under 0.4 seconds, but the insects, which are under 0.04 across.
6. Stills for the orchestrator: the test video's frame and a dim CC0 room or the darkest test picture, each kind alone
   at 1, then all four at 0.5 and 1. Put them in `docs/reports/FX-40/`. Drawn silhouettes are not pictures of people
   (`CLAUDE.md`, "Test inputs").

Do not put the prototype into `web/profiles/dph-datura-draft.json`. DR-07 does that.

## Checks

Page tests with `prototypetools.mjs`: unchanged at 0, repeatable, and one short, small clip under the flash limit. The
count on screen never passes what `busy` allows. Every thing's centre lies where the coarse light is below the frame's
median, on the darkest test picture and on the test video's frame.
