# The plan for the profiles

The bar each profile must reach, and what is open. `docs/PROGRESS.json` says what is next. The plan of 2026-12-03 that this
file replaces, with the numbered items that code and documents cite and a row for each order to HK-30, is
`docs/history/PLAN-2026-12-22.md`.

## The bar for each profile

What a profile must do before the owner is asked whether it is right. Picture and sound are planned together. Every item is
guessed until the owner or a rater matches it, except where a source is named.

| Profile | Picture: the signature | Sound: the signature |
|---|---|---|
| psilocybin | Breathing, flowing surfaces; warm vivid colour in each colour's own hue; trails; mirrored rosettes in textures. Breathing that swells on the sound. At 1 the level is a heavy one (the owner's word of 2026-12-23): things swell, sag and drip, coils move over every surface, and eyes open in them and look about. | Warmer and clearer at the low end; a pitch that wavers; soft echoes and a long room; a warm drone; a slow swell locked to the picture's breathing. |
| LSD | Crisp, sharpened; patterning on surfaces; colour made stronger in its own hue; drifting. At 1 the level is a heavy one (the owner's word of 2026-12-23): stars and hexagons lie on the surfaces like inlaid tiles. The patterning and the drifting swell slowly with the sound, over ten seconds. No light answers a sudden sound: in neither LSD reference did it (`docs/REFERENCES.md`, "How the references' pictures follow their sound"). | Bright and wide; sounds that move round the head; short metallic echoes that start over on each sound; a sweeping comb; a hum. |
| DMT | An arc: shimmer and harsh sharpening; surfaces redrawn into crawling veins and eyes; geometry growing from the edges; at the top, full-frame geometry, pulsing on the sound, and a winding flight through places of it. | The scene drowned under a rising whine; a pulsing that quickens into a buzz on 118 Hz (video 1, measured by the second model); a rising tear of noise at the top, then a vast bright room. |
| ketamine | Grey, soft, hazy, slowed; trails; disconnection; slow swings (`docs/reports/PR-01.md`, "A second look"). | Muffled and distant, a tube-like comb, a room, about 4 dB under the clip at the top and not 13 to 18; a slow pulsing; at the top the scene falls away under a deep drone. |
| Deliriants | A waking dream: a vivid, believable room with bad sight, ordinary people who are not there, things that change unnoticed, blinks. Behind closed eyes the same dream goes on, from the viewer's own room into other ordinary places. No moving grain: neither room in the references has any (`docs/REFERENCES.md`). | The clip's own sound muffled and ducked with each blink; wind and hum heard as whispering; voices, knocks, a heartbeat, static, in one dark room. |

How a profile is judged against it:

- Look at the whole slider (`node tools/sweep.mjs dmt-draft`), and at sheets of two clips with sound at 0.25, 0.5 and 1
  (`uv run sensorium inspect`). A profile that is 10 dB quieter than its reference, or unchanged at 0.5, does not ship.
- When the owner reports a fault in one profile, measure it in all five first and look for the cause they share.
- Propose the full fix with its trade-offs, not the smallest safe step. [The owner has asked for bold twice.]
- Send the owner a clip when a profile changes what a person would notice, with one line on what to look and listen for.
  Settings the owner pastes back from the page become the profile, marked "matched".

## Open: not built yet

| What | Standing |
|---|---|
| The room's own sound changed and played back in headphones, with the camera (AU-21b) | No order written. The page's added sounds play there today (AU-21) |
| What stays of the scene as the eyes shut (FX-101): the deliriants and DMT are without it, and with the eyes open no afterimage is drawn | Built for psilocybin, LSD and ketamine, 2026-12-25. For the deliriants it needs a colour that is not red on a dark scene |
| An offline page | It was to wait for depth, which is no longer planned. A kept page must not serve an old version after a fix |
| Named dose ranges marked along the slider | Waits on sources that say what each range brings |
| A headset view | Not planned. A warping world that moves with the head invites sickness, and nothing here can test it |

## Open: faults and limits

Noted when they were found and not all seen again since.

| Where | What |
|---|---|
| Psilocybin draft | On the moss path its mirrored rosettes cannot be made out at 1: the ridges cover them (FX-106). A grey sky less than about 1.55 times as light as the ground, as over snow or in mist, gets no clean edge |
| Deliriant draft's people | In the page's own room, which is photographed from above, heads stand level with the top of the armchair, so somebody near reads as a little short (seen on 2026-12-24). On the hillside they do not |
| Deliriant draft | The rim round a dark thing reads as a glowing outline over a dark scene (DR-11). It was not seen in the room clip of 2026-12-22. It waits on the owner's eye |
| The sound of a short clip that loops | Its end against its start is not guarded together: with loud stand-ins up to 1.14 of the level cap and 1.45 of the tone's, for less than half a second at the join (AU-28's review). Older than AU-28 |
| Things put on a wall | They drift a few percent of the frame's width on a hand-held clip. At a cut they keep their place on the screen |
| `tracers` | Nothing is drawn between two frames, so a fast object leaves separate copies and not a streak |
| `dark-edge` | Measured from pixel coordinates, so two picture sizes differ by up to 4.5 levels at its steepest (FX-07) |
| `chromatic-aberration` | Over fine foliage a spread of 0.01 and up gives false-colour speckle |
| `visual-acuity-suppression` | Slow in Python on a 1920 by 1080 frame (FX-01) |
| Python video | A file damaged part-way is rendered to its end without a word (IO-01). An `.mkv` with AAC sound reads back with its first picture repeated (AU-01) |
| The page | It needs a card that draws into 32-bit float textures: 99.9 percent of the Android browsers and all of the iPhones that a public survey has tried can (<https://web3dsurvey.com/webgl2/extensions/EXT_color_buffer_float>, read 2026-12-23). Transparent pictures lose their colour where fully clear. With "Reduce flashing" on, the guard takes away the flight at DMT's top. A browser that saves no AV1 still saves dim walls patchy. A graphics context that is lost and given back has been tried only by a test's own call, on no phone |
| "Drawn at" Auto | A video whose loop is shorter than about three of the page's draws is never judged (WB-51) |
| Saving | A frame that the next follows by 2 ms can be left out where the save has to play the file (HK-15; a recording of the camera is decoded since WB-77) |
| The guard's page test | It fails on a runner that draws under about 5 frames a second (HK-08) |
| The camera | "Flip camera" has not been tried on a phone (WB-54) |
| The rating sets | Three moments of each clip were looked at in both scenes (2026-12-27). A script played LSD's through on the published page that day. No person has watched them play |
| The usage meter's copy here | It answers an empty reply with its last stored reading, as if it were current. The copy in the owner's kit is mended |

## Open: reading and measuring

- The second batch of reference videos by scene, and the first reference's trails and warps (`docs/REFERENCES.md`, "Not
  measured yet").
- The Effect Index's own gallery of replications, entry by entry. It is other artists' work: linked, never committed.
- Erowid and Reddit, which refuse automated reads from a cloud session.
- A public link for each Symmetric Vision replication the owner shared.
