# WB-33: the camera as the input

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`). For a builder, after WB-31. Touches the flash guard's input: the guard must run on every camera frame drawn.

**Branch:** `wb-33`, from `ccr-3336c323-o8d9o0` (WB-31 is merged there).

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
6. **The buttons on the picture, on a phone.** WB-31's compare and full-screen buttons cover about a quarter of the
   picture on a screen 390 px wide (the orchestrator's screenshot, 2026-12-03). Below 480 px wide, show them as icons
   with their words in `aria-label` and `title`, and fade them to a low opacity while a video or the camera plays,
   back to full on a touch or a pointer over the picture. Each stays at least 40 px tall and wide, so a finger can hit it.

## Checks

Browser tests with Chromium's fake camera (`--use-fake-device-for-media-stream`):
- the page draws the camera's frames;
- intensity 0 shows them unchanged;
- the guard's count runs;
- Stop releases the camera (its track ends);
- at 390 by 844, the buttons on the picture cover under 8 percent of it, are each at least 40 by 40 px, and fade while a
  video plays (a screenshot at that size, looked at, in the report).
