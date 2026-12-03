# WB-33: the camera as the input

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`). For Astra (`AGENTS.md`), after WB-31. Touches the flash guard's input: the guard must run on every camera frame drawn.

**Branch:** `astra-wb-33`, from `astra-wb-31` until that is merged.

**Why.** A replication of the room you are sitting in is the most direct way to show what the effects do, and it
needs no file. What the camera sees stays on the device, as every picture does.

## Do

1. **A "Camera" button.**
   - It asks for the camera only (no microphone: speakers would feed back) with `getUserMedia`.
   - It draws the live picture as it draws a video, with the come-up timed from when the camera started.
   - Stop returns to the last input.
2. **The flash guard.** It counts and softens as for a video. The input's own worst window is counted from the
   camera's first 3 seconds before the effects are drawn.
3. **Saving.** Save picture works. Save video is not offered for the camera in this order.
4. If the camera is refused or missing, one line says so and nothing else changes.
5. `web/README.md` and the page's privacy line: the camera's picture never leaves the device.

## Checks

Browser tests with Chromium's fake camera (`--use-fake-device-for-media-stream`):
- the page draws the camera's frames;
- intensity 0 shows them unchanged;
- the guard's count runs;
- Stop releases the camera (its track ends).
