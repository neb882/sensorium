# FX-93: ordinary people, lit by the room they stand in

> **Status 2026-12-24:** read against the code and mended from what the reader measured. Started. Steps 1 to 3 need nothing of FX-91; before step 4, merge the session branch with FX-91 in it, or `fx-91` itself where it is not in yet.

**Branch:** `fx-93`, from `ccr-3336c323-o8d9o0`. **For:** a builder in a cloud session of its own, on Opus 5.6. **Budget:** five hours, the
first of them step 1. Stop and report when the look is reached or the time is out.

## Decides

Every person the deliriant draft draws, eyes open or closed, is a dark shape without a face. `docs/research/people-who-are-not-there.md` says what the evidence is: makers draw that
person most, and reports mostly tell of an ordinary one, in clothes, often somebody known. So the draft gets both. The builder of FX-91 tried ordinary people with
drawn outlines, and over five rounds they went from card to clay. So these are pictures made from three-dimensional people.

## Files

May touch: new `web/lib/people.js`, `web/scenes/people/` and its rows in `web/scenes/SOURCES.md`, new `tools/people_sheets.*` and its line in `tools/README.md`, `web/effects/apparitions.js`,
`web/effects/internal-hallucination.js`, `web/lib/api.js`, `web/lib/save-video.js` and `web/lib/prepare.js` for having the pictures ready and nothing else, `web/profiles/deliriants-draft.json` (`apparitions` and `internal-hallucination` only),
the tests of all of these, a new `web/tests/people-before.mjs`, `web/tests/places.test.mjs` (its list of `web/scenes/`), `docs/EFFECTS.md`, `docs/page/prototypes.md`, `docs/reports/FX-93.md` and its folder.

May not touch: the other drafts, the Python effects, the list's order (an effect's seed comes from its place).

## Do

1. **See whether it works, first.** A trial by hand did (2026-12-24): the figure loads, walks, stands and sits, and reads as somebody in the room, by day and dimmed. The people come from Microsoft's Rocketbox library, <https://github.com/microsoft/Microsoft-Rocketbox>, under the MIT licence: 40 clothed adults with skeletons in
   `Assets/Avatars/Adults`, and movements in `Assets/Animations` (walking, standing, drinking, reading a newspaper, on a telephone, sitting). It is over 3,000 files, so clone it with
   `--depth 1 --filter=blob:none --no-checkout` outside the repository and fetch the few you need. Read its `LICENSE.md` yourself. three.js's FBXLoader and TGALoader, from npm, in Playwright's Chromium do it in seconds, with no Blender. The movement files `m_*` and `f_*` fit the skeletons of the men and the women. The walks are under
   `all_animations_max_motextr_xy`, and their root moves, which must be taken out. Render one man walking past and one woman seen from behind, set them in
   `web/scenes/room.jpg` lit as in step 3, and look at 1280 by 720. If they do not read as people in that room, stop and report with the pictures. If the library cannot be reached, stop and name the host.
2. **The sheets.** Six adults, three men and three women, in plain everyday clothes with no letters or badges. No children, no uniforms, nobody in shorts or party clothes.
   - Each has a walk seen from the side (12 frames of one stride) and a slow stand seen from behind or three quarters turned away (8 frames that loop). Two also have a seated loop. **No face is ever shown from the front.**
   - Colour without light in it, with transparency, and the direction each point faces. 512 pixels high a frame. One file a person and kind, in lossy WebP at a quality of about 0.75 (a PNG is some five times over), each under 400,000 bytes, all of them under 2.5 MB. The seated loop has 8 frames.
   - At this height a near person is drawn 1.3 to 2.1 times over at 1280 by 720, so is a little soft. That is accepted. Where bytes are left, give the stand more height above the thigh, which is all of it that shows with the eyes open.
   - `tools/people_sheets.*` makes them again from the library. What it needs is named in its first lines and is not added to the project's own lists. The licence's text goes in `web/scenes/people/LICENSE.txt` and the source with its address in `SOURCES.md`, and the address nowhere in the page's code (`web/tests/ui.test.mjs` holds that).
   - Fetched only when a profile that draws people is drawn for the visitor, one person at a time. Behind the flash notice `web/lib/prepare.js` draws every draft to make its shaders ready: it tells the effects so, and nothing is fetched then. Until a person is ready, the dark kind stands in.
   - Each effect exports `ready()`. `render`, `saveVideo`, `clip`'s callers and the tests await it before the first frame, for the open list as well as the closed one. FX-91 made this for the closed list alone.
3. **In the light of the place** (`web/lib/people.js`, used by both effects). The person's colours are multiplied by the light of the picture where they stand, taken coarsely from the picture itself, and are lit from the side that is brighter. They are as sharp as the
   picture is and no sharper, and have its grain. Where the feet are in the frame, which is behind closed eyes alone, they cast a soft shadow. One exception, from the main session after the first outside review: in the viewer's own scene, and only there, the feet go below the frame's lower edge as with the eyes open, since nothing is known of where that scene's floor is.
   What read well in the trial, in linear light: colour times 1.7 times (0.6 of the light behind the person, 0.8 of the light to the left on what faces left, the same on the right, 0.5 of the light above on what faces up), each light taken 45 percent in its own colour and 55 percent grey.
   In a dim room they are dim. Near solid at intensity 1, half see-through where `people` begins. That rise is a guess.
4. **Eyes open** (`apparitions`). A new parameter `ordinary`, 0 to 1, default 0, not a strength: the share of near people who are of the new kind. At 0 the effect draws what it draws today, to the byte, but for step 5. The times and places are those the near people have now.
   No ordinary person turns to the viewer. One who walks and would stop and turn (`stops`) stops and stays side-on.
5. **The dark kind.** No eyes that glow and no hood, whose share goes to the others. The hat is on one in ten and never on two in a row, in the order they start within one stream. The small far `walkers`, whose head hangs loose over the trunk, get a neck in the shader they have. They do not use the sheets: they walk up and away and are seen from behind.
6. **Eyes closed** (`internal-hallucination`). The people are the new kind two times in three and the dark kind of `apparitions` otherwise; the clothed outlines of FX-91 go. In the living room one may sit, on a seat you mark in `PLACES`, so that the face is not seen from the front. Nobody sits in the waiting room, whose chairs face the camera.
7. **The draft.** `ordinary` 0.5. Each changed figure guessed, each with its `source`, naming the research note.

## What would be wrong

A paper doll, brighter or sharper than its room. A shop dummy: arms out, a stiff stand. Feet that slide. The same person twice at once. Somebody who stands on a table or in the sky.

## Done when

- With `ordinary` 0 and `walkers` 0, the dark people of builds other than the hood and the hat are the same bytes as before at the times when step 5 changes nothing, against a copy of today's module (`web/tests/people-before.mjs`).
- Over 100 versions: the shares of ordinary, hat and hood are as ordered; no two hats in a row; no glowing eyes; the same person never twice at once.
- The mean level (0 to 255) of an ordinary person's pixels over the mean level of the same pixels with nobody there stays between 0.4 and 1.1: in the room, in the room dimmed to a half, on the hillside, and on the stairs and in the car park behind closed eyes. It fails with step 3's light taken out.
- The same frame, version and second give the same bytes, frames out of order too. With no sheet loaded nothing throws and the dark kind is drawn.
- What these effects promise today still holds in their tests. A new test shows that a first visit on any of the other four drafts fetches nothing under `scenes/people/`, the preparing behind the notice included. It fails with the word to the effects taken out of `prepare.js`.
- Two tests of `web/tests/people.test.mjs` hold what goes (every build drawn, near line 202; the eyes, near line 302). They are rewritten to hold what is ordered, not dropped.
- `node --test` on `apparitions`, `people`, `internal-hallucination`, `draft-deliriants`, `closed-eyes`, `prototype`, `prepare`, `places`, `ui` and `save-video` in `web/tests/`, and the quick Python tests in `CLAUDE.md`, "Checks". CI on the branch's head, read.

## Report

The form in `.claude/agents/sn-builder.md`. Commit under `docs/reports/FX-93/`, each a JPEG under 400,000 bytes: the six people in the room and on the hillside at 1, old and new beside each other; a strip of one walking past;
closed eyes in four places; one frame at full size. Give the bytes fetched, the milliseconds a frame before and after at 640 by 360, and the count of `uv run sensorium flash FOLDER --fps 24` over 20 seconds. Say what still looks wrong to you.
