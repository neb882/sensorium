"""Dream a clip of frames and try to keep the dream steady from frame to frame. Not part of the sensorium package, and
not run by the test suite.

usage: dream_clip.py FRAMES_IN FRAMES_OUT --layer NAME [--network NAME] [--channels 12,40,77] [--guide PICTURE]
                     [--carry 0.9] [--still 0.1] [--flow-threshold 6]
                     [--no-carry] [--steps 10] [--later-steps N] [--smallest 130] [--rate 0.01] [--seed 0]
                     [--device cuda|cpu] [--repeatable] [--weights-dir DIR]
       dream_clip.py --list-layers [--network NAME]

It needs PyTorch, torchvision AND OpenCV (`opencv-python-headless`), which sensorium itself does not: install
them into an environment of their own (`docs/work-orders/GP-01-the-card-and-a-first-dream.md` says how for
PyTorch). It imports `dream_try.py` from the folder it sits in, so keep the two together. The weights are
downloaded on the first run (about 50 MB for the default network), into DIR if --weights-dir is given.

--network, --channels, --guide and --list-layers are `dream_try.py`'s, and its text says what each does and where each
network's weights come from. They apply to every frame alike: the same channels are pushed in every frame, and the
guide's response is worked out once for the whole clip. The carry works on the pictures, not on the network, so it
is the same for every network. With no new option the output is what this script has always written.

FRAMES_IN is a folder of PNG frames in name order, all of one size. FRAMES_OUT gets one PNG a frame with the same
names. Frame 0 is dreamed as dream_try.py dreams a picture (the same pixels, for the same options). Every other
frame is dreamed on its own with --no-carry, which is the comparison. Without it, the method of the one
published recipe for video is used (the Hallucination Machine's code, read in
`docs/research/neural-models/notes/deepdream_and_human_evidence.md`, "Its frame steadying", steps 1 to 6; the
note's standing for it is "described"). A frame dreamed on its own draws its eyes and scales somewhere else each
time, so a clip made that way boils. With the carry, for frame t with input I[t], last input I[t-1] and last
dreamed frame D[t-1] (all floats 0 to 1):

  1. flow = Farneback optical flow from grey(I[t-1]) to grey(I[t]), OpenCV with pyr_scale 0.5, levels 3,
     winsize 15, iterations 3, poly_n 5, poly_sigma 1.2, flags 0. The greys come from the 8-bit frames. flow[y, x]
     is how far the picture at (x, y) of the last frame moved, in pixels.
  2. hallucination = carry * (D[t-1] - I[t-1]). (The recipe blends the last input and the last dream at
     `carry` and takes the last input away, which is the same thing.)
  3. carried = I[t] + remap(hallucination, from (x - flow_x, y - flow_y) at each point (x, y), linear, zero
     outside the picture). So what the dream added at a spot follows that spot to where it went. The flow was
     worked out on the last frame's grid and is used on this frame's: for a slow movement, the same thing to
     within a pixel.
  4. mask: |flow| at each point, scaled so that this frame's smallest value is 0 and its largest is 255, and
     the mask is where that is above --flow-threshold (default 6, the value the 2021 and 2022 studies used on
     the same 0 to 255 scale).
  5. start = carried inside the mask, and outside it (1 - still) * I[t] + still * D[t-1], not moved.
  6. D[t] = the dream of start (clamped to 0 to 1 first), by the same method as dream_try.py.

Decisions the recipe leaves open, and what is done here:
  - Its code's default for the flow threshold is not recorded in the note: --flow-threshold sets it, default 6.
  - If a frame's flow has no spread at all (largest equals smallest magnitude), the mask is empty, not whole.
  - The mask is not smoothed and the flow is not checked backward, as in the recipe (it has neither).
  - One seeded generator on the processor gives the jitter's shifts for the whole clip, so frame 0 gets the
    shifts dream_try.py gets and each later frame gets the next ones. (Starting the generator again at each
    frame would give every frame the same shifts. That is a different method and is not tried.)
  - The last dream is carried as floats, not as the 8-bit frame written.

--later-steps N is the number of steps for every frame after the first (default: the same as --steps). A frame that
starts from the carried dream does not need dreaming from nothing again, and fewer steps keep the dream from
building up. Frame 0 always takes --steps.

Output: for each frame the seconds, a hash of its pixels and (with the carry) the share of the picture inside the
mask; then, at the end, the boil and change figures of `clip_steadiness.py` (its text says what they are, and it
measures any other pair of frame folders the same way). It needs `clip_steadiness.py` beside it.
"""

import argparse
import hashlib
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))   # `python -I` does not put this folder on the path

import cv2
import numpy as np
import torch
from PIL import Image

import clip_steadiness
import dream_try

FARNEBACK = dict(pyr_scale=0.5, levels=3, winsize=15, iterations=3, poly_n=5, poly_sigma=1.2, flags=0)


def start_picture(previous_in, current_in, previous_dream, carry, still, threshold):
    """Steps 1 to 5. The pictures are float32, height by width by 3, 0 to 1. Returns the start picture and the
    share of the picture inside the mask."""
    grey = lambda picture: cv2.cvtColor(np.rint(picture * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    flow = cv2.calcOpticalFlowFarneback(grey(previous_in), grey(current_in), None, **FARNEBACK)
    height, width = flow.shape[:2]
    grid_x, grid_y = np.meshgrid(np.arange(width, dtype=np.float32), np.arange(height, dtype=np.float32))
    hallucination = carry * (previous_dream - previous_in)
    moved = cv2.remap(hallucination, grid_x - flow[..., 0], grid_y - flow[..., 1], cv2.INTER_LINEAR,
                      borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    carried = current_in + moved
    magnitude = np.hypot(flow[..., 0], flow[..., 1])
    spread = float(magnitude.max() - magnitude.min())
    scaled = (magnitude - magnitude.min()) / spread * 255 if spread > 1e-6 else np.zeros_like(magnitude)
    mask = (scaled > threshold)[..., None]
    start = np.where(mask, carried, (1 - still) * current_in + still * previous_dream)
    return np.clip(start, 0, 1).astype(np.float32), float(mask.mean())


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("frames_in", nargs="?")
    p.add_argument("frames_out", nargs="?")
    p.add_argument("--layer", help="a layer name (--list-layers prints them)")
    p.add_argument("--carry", type=float, default=0.9, help="how much of the last dream moves along with the picture")
    p.add_argument("--still", type=float, default=0.1, help="how much of the last dream is mixed in where nothing moved")
    p.add_argument("--flow-threshold", type=float, default=6, help="mask: scaled movement (0 to 255) above this")
    p.add_argument("--no-carry", action="store_true", help="dream every frame on its own")
    p.add_argument("--later-steps", type=int, help="steps for every frame after the first (default: --steps)")
    dream_try.add_network_options(p)
    dream_try.add_steering_options(p)
    dream_try.add_dream_options(p)
    args = p.parse_args()
    if args.list_layers:
        print(f"{args.network}: " + " ".join(dream_try.list_layers(args.network)))
        return
    if not args.frames_in or not args.frames_out or not args.layer:
        p.error("FRAMES_IN, FRAMES_OUT and --layer are needed (unless --list-layers)")

    names = sorted(path.name for path in Path(args.frames_in).glob("*.png"))
    if not names:
        p.error(f"no PNG frames in {args.frames_in}")
    out_dir = Path(args.frames_out)
    out_dir.mkdir(parents=True, exist_ok=True)

    dream_try.set_environment(args)
    device = torch.device(args.device)
    print("torch", torch.__version__, "opencv", cv2.__version__, "device", device,
          "repeatable" if args.repeatable else "", "no carry" if args.no_carry else f"carry {args.carry} still {args.still}",
          "" if args.network == dream_try.DEFAULT_NETWORK else f"network {args.network}")
    net = dream_try.load_net(device, args.network)
    channels, guide = dream_try.steering(args, p, net, args.layer)
    shifts = torch.Generator().manual_seed(args.seed)

    inputs, outputs, previous_in, previous_dream = [], [], None, None
    for index, name in enumerate(names):
        frame_in = np.asarray(Image.open(Path(args.frames_in) / name).convert("RGB"), np.float32) / 255
        if inputs and frame_in.shape != inputs[0].shape:
            p.error(f"{name} is not the size of the first frame")
        begun = time.perf_counter()   # the seconds include the carry's own work (flow, move, mask)
        share = None
        if index == 0 or args.no_carry:
            start = frame_in
        else:
            start, share = start_picture(previous_in, frame_in, previous_dream, args.carry, args.still,
                                         args.flow_threshold)
        base = torch.from_numpy(start).permute(2, 0, 1)[None].to(device)
        out = dream_try.dream(net, base, args.layer, args.smallest, args.scale,
                              args.steps if index == 0 or args.later_steps is None else args.later_steps,
                              args.rate, shifts, channels, guide)
        dreamed = out[0].permute(1, 2, 0).cpu().numpy()
        seconds = time.perf_counter() - begun
        pixels = (dreamed * 255).round().astype(np.uint8)
        Image.fromarray(pixels).save(out_dir / name)
        print(f"{name}: {seconds:.2f} s, pixels sha256 {hashlib.sha256(pixels.tobytes()).hexdigest()[:16]}"
              + ("" if share is None else f", inside the mask {share:.0%}"), flush=True)
        inputs.append(np.rint(frame_in * 255))
        outputs.append(pixels.astype(np.float32))
        previous_in, previous_dream = frame_in, dreamed

    clip_steadiness.report(inputs, outputs)


if __name__ == "__main__":
    main()
