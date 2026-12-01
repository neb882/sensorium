# WB-02: video in the page, the phone layout and the look

> **Status 2026-12-01:** a stub, not ready to send. The orchestrator completes it once WB-01 is merged, since
> it builds on what WB-01 makes.

**Branch:** `wb-02-page-video-and-phone`, from `main`. **For:** builder.

## Decides

Whether the page plays a video through the render, and whether it can be used on a phone.

## What it will hold

Split from the first draft of WB-01 on 2026-12-01:

- Load a video from the device, by choosing or by dropping it on the page. Play, pause and a position slider.
  The video plays through the render.
- Test clips are made at test time with `ffmpeg` as VP9 in WebM, because the test browser cannot play H.264.
  The test asks only that the picture changes from frame to frame: a video's frames reach the page through the
  browser's own colour handling, so they are not compared with the reference pixel for pixel.
- One column at 360 by 640 with no sideways scroll, and every button, slider, list and tick box at least 40
  pixels high, measured as its box on the page.
- Light and dark by the device's setting, with a quiet look in which the picture is the subject.
- Screenshots for the orchestrator's look, at two sizes, in light and in dark.
- CI's `browser` job gains `ffmpeg` for the test clip.
