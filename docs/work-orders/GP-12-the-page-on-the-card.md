# GP-12: the published page on the owner's graphics card, measured

> **Status 2026-12-03:** written under `docs/PIPELINE.md`, "Working fast". For the GPU worker on the owner's computer.

**Branch:** `gpu-reports`, from `main` (merge `origin/main` into it first).

**Why.** Request 037 (`docs/exchange/037-the-page-on-a-real-graphics-card.request.md`) asked the second model to use
the page on a real graphics card, and it cannot finish it. Its measurable parts decide whether to build WB-29 part 2
(render first, then play). Nobody needs to watch or listen for these.

## Do

Drive Chrome or Edge with the computer's graphics card by Playwright (headed if headless falls back to drawing in
software; check `chrome://gpu`'s GL_RENDERER line, or `WEBGL_debug_renderer_info` in the page, and give it).

1. **Speed.** `https://neb882.github.io/sensorium/?timing`, `postfire2.webm` from `out/clips/` (GP-11's clip). For each
   profile in the list at intensity 1, play 10 seconds at Draw size 1280, then at Full, and read the timing line at the
   end (its frames a second and the milliseconds of each part). A table: profile, draw size, frames a second, the
   parts' milliseconds. Then the test video ("Try the test video") at 1280.
2. **Save video.** Save 10 seconds of `dmt-draft` at 0.7 with its sound: whether the file is offered, its size, the time
   the save took, and whether `sensorium flash` and `sensorium loudness FILE --against postfire2.webm` pass on it.
3. **The rating page.** `rate.html`: go through the first three pairs by clicking either choice, save the file of
   choices, and give its fields (not its values) and anything that did not respond.
4. **Faults.** Every console error and failed request on the way, with the step.

## Rules

Commit no clip, picture of a clip, sound or file of choices. Name nothing about the computer but the browser and the
graphics card. Report in `docs/reports/GP-12.md` on `gpu-reports`, push, and tell the main session.
