# FX-27: smoky rims for the dark shapes, a march that spares the sky, and mist that keeps to the floor

> **Status 2026-12-02:** written under `docs/PIPELINE.md`, "Working fast". Not read by `sn-reader`.

**Branch:** `fx-27-smoke-sky-floor`, from `ccr-3336c323-o8d9o0`. **For:** builder (the larger builder model at high
effort). Python and the page together.

**Why.** Reply 034 (`docs/exchange/034-the-tuned-drafts-with-the-new-code.reply.md`) watched lsd-8, deliriants-5 and
psilocybin-7 with the code of FX-21 to FX-24 and named three changes to built effects that its settings alone cannot
make. The settings it gave are in `docs/drafts/lsd-9.json`, `psilocybin-9.json` and `deliriants-6.json`.

## Do

1. **`external-hallucination`, `feather`** (character, 0 to 1, default 0). Reply 034, section 2, difference 1: the
   blobs read as dark grey splats with clear rims, where video 12's have black cores in wide smoky halos. At 0 a blob
   is drawn as today. Raising it softens the rim into a halo: at 1 the darkness is whole only in a core of about half
   the radius and falls away smoothly to nothing at about 1.6 times the radius, with the bent edge (`BEND`) kept in
   the halo's shape. Raise `size`'s top from 0.15 to 0.2 (reply 034 asks for up to 0.18).
2. **`colour-shifting`, `spare`** (character, 0 to 1, default 0). Reply 034, section 1, difference 1: `march` turns a
   pale blue sky pink within seconds, where video 8 keeps its sky. At 0 nothing changes. At 1 the turn of hue from
   `amount` and from `march` falls away on the highlights as `tint` does (FX-24, `TINT_HIGH_FROM` to
   `TINT_HIGH_NONE`), and between the two it falls away by that share.
3. **`visual-haze`, `floor`** (character, 0 to 1, default 0). Reply 034, section 2, difference 3: video 12's mist lies
   on the floor. At 0 the veil is placed as today. At 1 its share is whole at the bottom edge and falls smoothly to
   none at the middle of the height, and between the two it falls by that share. It works with `patchy` 0 and with
   `patchy` 1 (banks that rise fade as they reach the middle).
4. **The page's versions** of all three, held to the Python within 2 levels through each effect's test profile on
   both pictures at three intensities, as the page's tests of these effects do now.
5. **Two drafts:** `docs/drafts/deliriants-7.json`, deliriants-6 with `feather` 1, `size` 0.18 and `floor` 0.6;
   and `docs/drafts/lsd-10.json`, lsd-9 with `spare` 1 and `march` back to 9.2 degrees a second at 1 (video 14's
   measured rate, reply 032). A row each in `docs/drafts/README.md`.

## Checks (few)

- Each new parameter at its default leaves the hashes on record as they are, and `tests/test_effects.py` finds it.
- `feather` 1: a blob's darkness at 1.4 times its radius is above 0 and at its centre is the same as at `feather` 0.
- `spare` 1: on a flat pale blue of encoded luminance 0.8 the hue does not move with `march` 20 at 5 seconds; on a
  mid green of luminance 0.4 it moves as at `spare` 0.
- `floor` 1: the top row is the input, byte for byte, and the bottom row is veiled as at `floor` 0.
- Flashing: deliriants-7 and lsd-10 at intensity 1 over the photograph pan (`/home/user/sensorium/out/lack/pan.mp4`):
  no block flashes more than the pan's own worst block plus 1.
- CI runs the whole suite; run the tests of what you touched and the quick ones before a commit.

## Look

`/home/user/sensorium/out/fx27/look.mp4`: the pan through deliriants-6 beside deliriants-7, and lsd-9 beside lsd-10,
at intensity 1, two rows, counted with `uv run sensorium flash`. The pan is 8 seconds and deliriants's bursts come
every 12, so render the deliriants row with `every` brought down to 4 in a copy under `out/` (not committed), and say
so. Give the path and count in the report and in your final message.

## Report

`docs/reports/FX-27.md`, short. Rows in `docs/EFFECTS.md`, `web/README.md` and `docs/TESTS.md` as each needs, and
`web/effects.json` written again with `uv run sensorium effects --json --output web/effects.json`.
