# Notes of the deliriant and ketamine lane

A second cloud session, started by the main session at the owner's ask on 2026-12-03. It plans and runs FX-30 to
FX-33 and hands finished pieces to the main session, which merges them. Branch `lane-deliriant-ketamine`, from
`ccr-3336c323-o8d9o0`.

| Order | Branch | Sent | State |
|---|---|---|---|
| FX-30 slow blinks and jolts | `fx-30-blinks-and-jolts` | 2026-12-03 | with a builder |
| FX-31 the dark edge as moving smoke | `fx-31-smoky-edge` | 2026-12-03 | with a builder |
| FX-32 scenery slicing | `fx-32-scenery-slicing` | | written, waits for a free builder |
| FX-33 | | | to choose after the others |

## Decisions of the lane

- Blinks and jolts are two effects, each with a plain name (`index_entry = False`). Neither is marked `flicker`: a
  floor on the time between blinks (at least 1 second, and at least the blink's own length plus half a second) holds
  them under the flash limit, proven by a break.
- A clip's first blink and first jolt are at 0 seconds; a still picture is left as it is.
- The drafts are made by the lane orchestrator after the effects merge, from the newest draft of each class.
- The usage meter was copied into the session's mods folder at the start and loaded at the end of the first turn, after the first two builders had started. First reading, 2026-12-03: 5-hour 16%, weekly 64%.
