"""The Python's frames of the rating page's clips (WB-17), for the tests that hold the page to them.

    rate_frames.py frames SCENE FOLDER I...               the scene's frames I as FOLDER/IIII.png
    rate_frames.py render SET SCENE SIDE FOLDER I...      the side's clip of the scene, rendered as the set says (its
                                                          profile less `without`, its intensity, the set's seed, 24 frames
                                                          a second), its frames I as FOLDER/IIII.png

The frames are `make_set.py`'s. A side whose profile has no effect that keeps earlier frames is rendered one frame at a
time, as `render_at.py` renders a picture at a second (two copies at 1 / t frames a second, the second one kept; frame 0
alone), since such an effect's frame depends only on the picture and its second; any other is rendered from frame 0 on,
in order, up to the last frame asked for. The frames show only the photograph, which is CC0 1.0 (`web/README.md`, "Files").
"""

import importlib.util
import json
import sys
import tempfile
from pathlib import Path

from PIL import Image

from sensorium.profile import load_profile
from sensorium.render import render

HERE = Path(__file__).resolve().parent
MEMORY = {"tracers", "frame-rate-suppression"}  # the effects whose frame depends on the frames before it


def _make_set():
    spec = importlib.util.spec_from_file_location("_rate_frames_make_set", HERE / "make_set.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def run(argv):
    make_set = _make_set()
    frames = make_set.Frames()
    if argv[0] == "frames":
        scene, folder, wanted = argv[1], Path(argv[2]), [int(i) for i in argv[3:]]
        folder.mkdir(parents=True, exist_ok=True)
        for i in wanted:
            Image.fromarray(frames.frame(scene, i)).save(folder / f"{i:04d}.png")
        return ""
    if argv[0] != "render":
        raise ValueError("rate_frames.py takes frames or render")
    the_set = json.loads(Path(argv[1]).read_text())
    scene, side_id, folder, wanted = argv[2], argv[3], Path(argv[4]), sorted(int(i) for i in argv[5:])
    folder.mkdir(parents=True, exist_ok=True)
    side = the_set["sides"][side_id]
    intensity = side.get("intensity", the_set["intensity"])
    fps, seed = the_set["fps"], the_set["seed"]
    # The set's own copy of the profile, as the page draws it: the file in web/profiles/ may have changed since the set
    # was made (on 2026-12-04 the psilocybin draft took a warm tint, and this side drew it while the page drew the copy).
    data = make_set.profile_data(side, copies=Path(argv[1]).with_suffix(""))
    with tempfile.TemporaryDirectory(prefix="sensorium-rate-") as work:
        file = Path(work) / f"{data['name']}.json"
        file.write_text(json.dumps(data))
        profile = load_profile(file)
    if any(use["effect"] in MEMORY for use in data["effects"]):
        clip = (frames.frame(scene, i) for i in range(wanted[-1] + 1))
        for i, done in enumerate(render(clip, profile, intensity, seed=seed, fps=fps)):
            if i in wanted:
                Image.fromarray(done).save(folder / f"{i:04d}.png")
    else:
        for i in wanted:
            picture = frames.frame(scene, i)
            if i == 0:
                done = next(iter(render([picture], profile, intensity, seed=seed)))
            else:
                done = list(render([picture, picture], profile, intensity, seed=seed, fps=fps / i))[1]
            Image.fromarray(done).save(folder / f"{i:04d}.png")
    return ""


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
