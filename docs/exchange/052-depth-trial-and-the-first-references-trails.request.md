# Request 052 (a trial on the owner's computer, then a video measured): depth for the page, then video 1's trails

**Asked:** 2026-12-07. **Kind:** part A is a trial run on the owner's computer, with its graphics card; part B is a
reference video measured. Push each part as you finish it. The parts are in the order of their worth: if the week's
allowance runs short, stop after the part you are on and say where you stopped.

**Why.** The owner's first pick of 2026-12-06 is that effects stick to the scene, first in motion and then in depth.
Your reply 051 part B found that patterns in the references are 2.5 to 4 times smaller on far ground, lie in the
surface's plane and hide behind nearer things. The page knows nothing of depth. Three ways are open, and the main
session will choose after the weekly reset: a small depth model run in the page; depth from the camera's own motion
(near things move faster); or a guess that lower in the frame is nearer. Only the owner's computer can try the first at
speed, so part A asks for facts about it. Part B is older: the first reference's trails and warps were never measured
(`docs/REFERENCES.md`, "Not measured yet", and `docs/PROGRESS.json`, the reading not done).

## The rules that bind this work

- No amount of any substance, in any unit, and nothing on how anything is taken.
- No file, file name, commit message or clip name holds the name of a deliriant substance, plant or brand.
- No reference frame, clip or sound is committed, and no clip you draw. Describe, measure and link.
- No model file, runtime file or other program made by others is committed. Give its address and licence instead.
- A picture you commit is a JPEG under 400 KB, on your branch `gm-052`, under `docs/exchange/052/`, and shows only the
  five scenes below (made in this repository from freely licensed pictures and code) and the depth worked out from
  them.
- Your judgment is a proposal. Say what you measured apart from what you judge.

## Part A: a depth trial

1. **Find one to three monocular depth models** (one picture in, a depth map out) whose weights may be given away in
   a public repository for any use: Apache 2.0, MIT or alike, and not "non-commercial". For each give its name, its
   address, the licence of its code and of its weights, its file size at full precision and at the smallest precision
   it is offered in, and its input size.
2. **Run each** over the five scenes (`uv run python tools/scenes.py out/gm-052/scenes`: moss, forest, dusk, night and
   a room drawn in code) and over the first 20 seconds of the public-domain drone clip of your reply 051 part C. If you
   have a freely licensed hand-held clip with no people that walks forward indoors, run it too and give its address
   and licence. Give the time a frame takes at the model's own input size on the graphics card and on the processor,
   and name both.
3. **A sheet** of each model: each scene beside its depth map, near light and far dark, one row a model. Commit it as
   above.
4. **Where it is right and where it is wrong.** On each scene and clip, by eye and where you can by measure: is the
   ground's depth ordered near to far up the frame; is the sky far; what happens in the dusk and night scenes; does the
   room drawn in code have a wall, a floor and a table at different depths; are trunks, rocks and posts seen as nearer
   than what is behind them, with a clean edge. On the clips, how steady the depth is from frame to frame: over a
   stretch where the camera barely moves, the mean change of a frame's depth from the frame before, as a part of the
   map's range.
5. **Whether it can run in a browser with nothing from another site.** Is there a file of the model that ONNX Runtime
   Web (or another runtime that can be served from the repository's own files) can read? How large are the runtime's
   files? If you can try it in a browser on the owner's computer, say which browser, whether it used the graphics card
   (WebGPU or WebGL) or the processor, and the time a frame took at 256 and at 512 pixels. Commit nothing of it.
6. **Your proposal,** kept apart: which model, at which size, and whether depth from a model is worth its weight
   beside the two cheaper ways above.

## Part B: video 1's trails, doubled copies and later warps

Video 1 of `docs/REFERENCES.md` (<https://youtu.be/vHluVgSyNK8>, Symmetric Vision): one locked-off shot of a woodland
path, shown unaltered and then as seven labelled states in turn. Its warps were measured only over the first 15
seconds of each state ("How the footage is moved"), and its trails and doubled copies hardly at all. In the same units
(parts of the frame's height, seconds):

1. **Trails,** for each state that has them: how long a trail lasts, how many copies it shows, how far apart they are,
   and how they fade (all at once, or the oldest first).
2. **The ketamine state's doubled copies:** how many, their offset and its direction, whether the offset is steady or
   moves, and for how long they are seen. The earlier method found no steady offset; say what you see.
3. **The warps after the first 15 seconds** of each state: the size of a moving patch, how far a point moves at most,
   how fast it moves, and whether the middle of the frame moves too.

Give each figure its time in the video, so that a frame can be found again.
