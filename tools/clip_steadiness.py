"""How much a dreamed clip boils and how much it still dreams. Not part of the sensorium package, and not run by the
test suite. It needs only NumPy and Pillow.

usage: clip_steadiness.py FRAMES_IN FRAMES_OUT

FRAMES_IN and FRAMES_OUT are folders of PNG frames of one size, matched by name (every name in FRAMES_IN must be in
FRAMES_OUT). It works for any clip pair, however the output was made. Figures are mean absolute differences in
levels (0 to 255), averaged over every pixel and colour:

  boil   = mean over pairs of frames one after the other of (difference between the two output frames) less
           (difference between the two input frames). A steady dream has a small figure.
  change = mean over frames of the difference between the output frame and its input. A dream that had faded
           to nothing would be steady and useless: this says it still dreams. The script also gives it for
           each third of the clip (frames 0 to 7, 8 to 15, 16 to 23 for a clip of 24), to see whether it is still
           rising at the end or has levelled.

`steadiness(inputs, outputs)` does the arithmetic on lists of arrays; `dream_clip.py` calls it.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image


def load_folder(folder, names=None):
    folder = Path(folder)
    names = names or sorted(path.name for path in folder.glob("*.png"))
    return names, [np.asarray(Image.open(folder / name).convert("RGB"), np.float32) for name in names]


def steadiness(inputs, outputs):
    """Returns (boil, change, change in each third of the clip). `inputs` and `outputs` are lists of arrays of
    8-bit levels, the same length. boil is None for a clip of one frame."""
    assert len(inputs) == len(outputs) and inputs
    boil = None
    if len(inputs) > 1:
        boil = float(np.mean([np.abs(outputs[i] - outputs[i - 1]).mean() - np.abs(inputs[i] - inputs[i - 1]).mean()
                              for i in range(1, len(inputs))]))
    per_frame = [float(np.abs(o - i).mean()) for o, i in zip(outputs, inputs)]
    cuts = np.linspace(0, len(per_frame), 4).round().astype(int)
    thirds = [float(np.mean(per_frame[a:b])) for a, b in zip(cuts[:-1], cuts[1:]) if b > a]
    return boil, float(np.mean(per_frame)), thirds


def report(inputs, outputs):
    boil, change, thirds = steadiness(inputs, outputs)
    if boil is not None:
        print(f"boil   (output pairs less input pairs, mean absolute difference, levels): {boil:.3f}")
    print(f"change (output against its input, levels): {change:.3f}")
    print("change by third of the clip: " + ", ".join(f"{v:.3f}" for v in thirds))


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__.split("\n")[0] + "\n" + __doc__.split("\n")[2])
    names, inputs = load_folder(sys.argv[1])
    if not names:
        sys.exit(f"no PNG frames in {sys.argv[1]}")
    missing = [n for n in names if not (Path(sys.argv[2]) / n).exists()]
    if missing:
        sys.exit(f"{sys.argv[2]} has no frame named {missing[0]}")
    _, outputs = load_folder(sys.argv[2], names)
    if any(i.shape != o.shape for i, o in zip(inputs, outputs)):
        sys.exit("an output frame is not the size of its input")
    report(inputs, outputs)


if __name__ == "__main__":
    main()
