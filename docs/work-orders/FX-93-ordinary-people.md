# FX-93: ordinary people, lit by the room they stand in

> **Status 2026-12-24:** written, not read against the code yet and not started. After FX-91 is merged.

**Branch:** `fx-93`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** five hours, the
first of them step 1. Stop and report when the look is reached or the time is out.

## Decides

Every person the deliriant draft draws, eyes open or closed, is a dark shape without a face. `docs/research/people-who-are-not-there.md` says what the evidence is: makers draw that
person most, and reports mostly tell of an ordinary one, in clothes, often somebody known. So the draft gets both. The builder of FX-91 tried ordinary people with
drawn outlines, and over five rounds they went from card to clay. So these are pictures made from three-dimensional people.

## Files

May touch: new `web/lib/people.js`, `web/scenes/people/` and its rows in `web/scenes/SOURCES.md`, new `tools/people_sheets.*` and its line in `tools/README.md`, `web/effects/apparitions.js`,
`web/effects/internal-hallucination.js`, the machinery FX-91 made for having pictures ready, `web/profiles/deliriants-draft.json` (`apparitions` and `internal-hallucination` only), `web/prototypes.json` if a prototype's words change,
their tests, `tests/large_files.json` if it must, `docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/reports/FX-93.md` and its folder.

May not touch: the other drafts, the Python effects, the list's order (an effect's seed comes from its place).

## Do

1. **See whether it works, first.** The people come from Microsoft's Rocketbox library, <https://github.com/microsoft/Microsoft-Rocketbox>, under the MIT licence: 40 clothed adults with skeletons in
   `Assets/Avatars/Adults`, and movements in `Assets/Animations` (walking, standing, drinking, reading a newspaper, on a telephone, sitting). It is over 3,000 files, so clone it with
   `--depth 1 --filter=blob:none --no-checkout` outside the repository and fetch the few you need. Read its `LICENSE.md` yourself. Render one man walking past and one woman seen from behind, set them in
   `web/scenes/room.jpg` lit as in step 3, and look at 1280 by 720. If they do not read as people in that room, stop and report with the pictures. If the library cannot be reached, stop and name the host.
2. **The sheets.** Six adults, three men and three women, in plain everyday clothes with no letters or badges. No children, no uniforms, nobody in shorts or party clothes.
   - Each has a walk seen from the side (12 frames of one stride) and a slow stand seen from behind or three quarters turned away (8 frames that loop). Two also have a seated loop. **No face is ever shown from the front.**
   - Colour without light in it, with transparency, and the direction each point faces. 512 pixels high a frame. One file a person and kind, each under 400,000 bytes, all of them under 2.5 MB.
   - `tools/people_sheets.*` makes them again from the library. What it needs is named in its first lines and is not added to the project's own lists. The licence's text goes in `web/scenes/people/LICENSE.txt` and the source in `SOURCES.md`.
   - Fetched only when a profile that draws people is chosen, one person at a time. Until one is ready, the dark kind stands in. A saved video and a test wait for them, as FX-91's photographs do.
3. **In the light of the place** (`web/lib/people.js`, used by both effects). The person's colours are multiplied by the light of the picture where they stand, taken coarsely from the picture itself, and are lit from the side that is brighter. They are as sharp as the
   picture is and no sharper, have its grain, and cast a soft shadow at the feet. In a dim room they are dim. Near solid at intensity 1, half see-through where `people` begins. That rise is a guess.
4. **Eyes open** (`apparitions`). A new parameter `ordinary`, 0 to 1, default 0, not a strength: the share of near people who are of the new kind. At 0 the effect draws what it draws today, to the byte, but for step 5. The times and places are those the near people have now.
   An ordinary person takes no notice of the viewer in five cases of six.
5. **The dark kind.** No eyes that glow and no hood, whose share goes to the others. The hat is on one in ten and never on two in a row. The small far `walkers`, whose head hangs loose over the trunk, are drawn with the new walk, dark.
6. **Eyes closed** (`internal-hallucination`). The people are the new kind in most places. In the waiting room and the living room one may sit, since there the seat is known.
7. **The draft.** `ordinary` 0.5. Each changed figure guessed, each with its `source`, naming the research note.

## What would be wrong

A paper doll, brighter or sharper than its room. A shop dummy: arms out, a stiff stand. Feet that slide. The same person twice at once. Somebody who stands on a table or in the sky.

## Done when

- With `ordinary` 0, the dark people of builds other than the hood and the hat are the same bytes as before at the times when step 5 changes nothing. Say how that was compared.
- Over 100 versions: the shares of ordinary, hat and hood are as ordered; no two hats in a row; no glowing eyes; the same person never twice at once.
- A person's mean light over the light of the place behind them stays between 0.4 and 1.1 in the room, on the hillside and in two of the dark places behind closed eyes. It fails with step 3's light taken out.
- The same frame, version and second give the same bytes, frames out of order too. With no sheet loaded nothing throws and the dark kind is drawn.
- What these effects promise today still holds in their tests. `web/tests/smoke.*` or its like shows that nothing is fetched for the other four drafts.
- `node --test` on `apparitions`, `people`, `internal-hallucination`, `draft-deliriants`, `closed-eyes`, `prototype`, `prepare` and `cost` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-93/`, each a JPEG under 400,000 bytes: the six people in the room and on the hillside at 1, old and new beside each other; a strip of one walking past;
closed eyes in four places; one frame at full size. Give the bytes fetched, the milliseconds a frame before and after at 640 by 360, and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds. Say what still looks wrong to you.
