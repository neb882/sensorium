"""Makes a set for the rating page (WB-17): make_set.py [--set NAME] [--frames 288] [--out FILE] [--parity FILE] [--name NAME].

    uv run web/tests/make_set.py --set lsd-1           # web/rate/sets/lsd-1.json, its copies and web/rate/sets/lsd-1/parity.png
    uv run web/tests/make_set.py --frames 24 --out web/tests/rate-set-24.json --parity none --name ketamine-1-short

`--set NAME` picks a row of `SETS` (WB-42): the substance shown to the rater, and the profiles of the sides s1, s2 and s5.
Without it the set is the first row, `ketamine-2`.

A set says which clips a sitting shows: two scenes of the photograph (`web/photo.png`, CC0 1.0, `web/README.md`,
"Files"), five sides (a profile of `web/profiles/` or `tests/profiles/`, an effect or more taken out of it, an intensity) and four
comparisons of two sides. It keeps a copy of each profile it shows, exactly as its file's bytes were when the set was
made, in a folder beside the set that has the set's name (`web/rate/sets/ketamine-2/ketamine-draft.json` for
`web/rate/sets/ketamine-2.json`; `web/tests/rate-set-24/...` for `web/tests/rate-set-24.json`), and names each copy with
the sha256 of its bytes (WB-35). The page reads the copies, so a later change to a file of `web/profiles/` does not refuse
the set; a change to a copy does. The work order,
`docs/work-orders/WB-17-the-rating-page.md`, "The set file", gives the shape.

The scenes are 480 by 270, 24 frames a second, frame i at t = i / 24 seconds and u = t / 12, in 64-bit floats, rounded
half to even, as `web/lib/test-clip.js` (`frameAt`) makes them in the page:
- `rise`: `frame_at` of `tools/make_test_clip.py` exactly (the slide up and the 5 percent enlargement);
- `across`: the same arithmetic in the same order, with the centre at `src_w / 2 + (u - 0.5) * SLIDE * view_h0` across
  and `src_h / 2` down, so that the view slides to the right.

For each side and scene it renders the clip as the command line does (`sensorium render FOLDER -p FILE -i INTENSITY
--seed 0 --fps 24`) and keeps the worst block's flashes a second of the output and of the input (`sensorium.flash`), the
figures the page checks its own count against. It also writes the parity frame: the Python's render of `rise` at 6 seconds
through the first side, made as `render_at.py` makes a frame at a second.
"""

import argparse
import contextlib
import hashlib
import importlib.util
import io as textio
import json
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

from sensorium import cli, flash, io
from sensorium.profile import load_profile
from sensorium.render import render

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
WEB = ROOT / "web"
PHOTO = WEB / "photo.png"

WIDTH, HEIGHT, FPS, FRAMES, SECONDS = 480, 270, 24, 288, 12
SLIDE = 0.1  # tools/make_test_clip.py: of the view's height, over u from 0 to 1
ENLARGE = 0.05
SCENES = ("rise", "across")

# The sets (docs/RATING.md, "What is compared first"; WB-42). The ids say nothing of what a side is. Every set has the same
# five sides: s1 the profile's draft as `web/profiles/` has it when the set is made, s2 the oldest version of it that is kept,
# s3 the unaltered clip, s4 the draft at 0.5 (the same profile as s1, on purpose) and s5 another profile's draft, asked about
# this substance.
INTENSITY = 1.0
SEED = 0
SETS = {
    "ketamine-2": {"substance": "ketamine", "s1": "ketamine-draft", "s2": "ketamine", "s5": "psilocybin-draft"},
    "psilocybin-1": {"substance": "psilocybin", "s1": "psilocybin-draft", "s2": "psilocybin-1", "s5": "lsd-draft"},
    "lsd-1": {"substance": "LSD", "s1": "lsd-draft", "s2": "lsd-1", "s5": "psilocybin-draft"},
}
DEFAULT_SET = "ketamine-2"
SUBSTANCE = SETS[DEFAULT_SET]["substance"]


def sides_of(row):
    """The five sides of a set's row."""
    return {
        "s1": {"profile": row["s1"], "without": []},
        "s2": {"profile": row["s2"], "without": []},
        "s3": {"profile": None, "without": []},
        "s4": {"profile": row["s1"], "without": [], "intensity": 0.5},
        "s5": {"profile": row["s5"], "without": []},
    }


SIDES = sides_of(SETS[DEFAULT_SET])
COMPARISONS = [
    {"id": "c1", "a": "s1", "b": "s2"},
    {"id": "c2", "a": "s1", "b": "s3"},
    {"id": "c3", "a": "s1", "b": "s4"},
    {"id": "c4", "a": "s1", "b": "s5"},
]
PARITY = {"file": "parity.png", "scene": "rise", "side": "s1", "seconds": 6}  # "file" becomes "sets/NAME/parity.png" for a named set


def _load(name):
    """A file of tools/ or of this folder, loaded by path: neither is a package."""
    file = ROOT / "tools" / f"{name}.py" if name == "make_test_clip" else HERE / f"{name}.py"
    spec = importlib.util.spec_from_file_location(f"_make_set_{name}", file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def photo():
    """The photograph as 64-bit floats, height by width by 3, read with Pillow."""
    return np.asarray(Image.open(PHOTO).convert("RGB"), dtype=np.float64)


def frame_across(source, width, height, u):
    """`frame_at` of tools/make_test_clip.py with the slide across: the same arithmetic in the same order, the centre moved
    from left of the middle to right of it and held at the middle down."""
    src_h, src_w = source.shape[:2]
    view_h0 = 0.9 * min(src_h, src_w * height / width)
    view_h = view_h0 / (1 + ENLARGE * u)
    view_w = view_h * width / height
    centre_y = src_h / 2
    centre_x = src_w / 2 + (u - 0.5) * SLIDE * view_h0
    ys = centre_y + ((np.arange(height) + 0.5) / height - 0.5) * view_h - 0.5
    xs = centre_x + ((np.arange(width) + 0.5) / width - 0.5) * view_w - 0.5
    ys = np.clip(ys, 0, src_h - 1)
    xs = np.clip(xs, 0, src_w - 1)
    y0 = np.minimum(np.floor(ys).astype(int), src_h - 2)
    x0 = np.minimum(np.floor(xs).astype(int), src_w - 2)
    fy = (ys - y0)[:, None, None]
    fx = (xs - x0)[None, :, None]
    s = source
    top = s[y0][:, x0] * (1 - fx) + s[y0][:, x0 + 1] * fx
    bottom = s[y0 + 1][:, x0] * (1 - fx) + s[y0 + 1][:, x0 + 1] * fx
    return np.clip(np.rint(top * (1 - fy) + bottom * fy), 0, 255).astype(np.uint8)


class Frames:
    """Frames of the two scenes from one read of the photograph."""

    def __init__(self):
        self.source = photo()
        self.rise = _load("make_test_clip").frame_at

    def frame(self, scene, i, width=WIDTH, height=HEIGHT):
        """Frame i of a scene, as uint8 height by width by 3."""
        t = i / FPS
        u = t / SECONDS
        if scene == "rise":
            return self.rise(self.source, width, height, u)
        if scene == "across":
            return frame_across(self.source, width, height, u)
        raise ValueError(f"there is no scene {scene!r}; the scenes are {', '.join(SCENES)}")

    def write(self, folder, scene, count):
        """Frames 0 to count - 1 of a scene as FOLDER/0000.png and on (a folder render sorts by name)."""
        folder = Path(folder)
        folder.mkdir(parents=True, exist_ok=True)
        for i in range(count):
            Image.fromarray(self.frame(scene, i)).save(folder / f"{i:04d}.png")
        return folder


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def profile_path(name):
    """The file of a profile by name: in `web/profiles/`, and else in `tests/profiles/`, where the first ketamine version
    lives since HK-07 (it left the page's list, and a set still shows it), and in `docs/drafts/`, where a numbered draft is kept
    (the oldest version of psilocybin and of LSD, WB-42)."""
    for folder in (WEB / "profiles", ROOT / "tests" / "profiles", ROOT / "docs" / "drafts"):
        if (folder / f"{name}.json").exists():
            return folder / f"{name}.json"
    raise FileNotFoundError(f"no profile named {name} in web/profiles/, tests/profiles/ or docs/drafts/")


def profile_data(side, copies=None):
    """The profile a side draws, as data: the named profile with the effects in `without` taken out, or one with no
    effects for the unaltered clip. With `copies`, a set's folder of copies, it is read from the set's own copy, as the
    page reads it (WB-35); without, from `profile_path`, as when a set is made."""
    if side["profile"] is None:
        return {"format": 1, "name": "unaltered", "class": "test", "about": "No effects: the clip as it is.", "effects": []}
    file = profile_path(side["profile"]) if copies is None else Path(copies) / f"{side['profile']}.json"
    data = json.loads(file.read_text())
    if side["without"]:
        data["effects"] = [use for use in data["effects"] if use["effect"] not in side["without"]]
    return data


def write_profile(folder, side_id, side):
    """The side's profile as a file whose name is the profile's own (the loader asks for that)."""
    data = profile_data(side)
    if side["profile"] is not None and not side["without"]:
        return profile_path(side["profile"])
    place = Path(folder) / side_id
    place.mkdir(parents=True, exist_ok=True)
    file = place / f"{data['name']}.json"
    file.write_text(json.dumps(data))
    return file


def quiet(call, *args):
    """Runs a call with what it prints kept from this script's own output."""
    with contextlib.redirect_stdout(textio.StringIO()):
        return call(*args)


def python_count(inputs, profile_file, intensity, work):
    """The command line's render of a folder of frames, then the worst block's flashes a second of its output and of
    its input, as `sensorium.flash` counts a clip."""
    out = Path(work) / "out"
    status = quiet(cli.main, ["render", str(inputs), "-p", str(profile_file), "-i", repr(float(intensity)),
                              "--seed", str(SEED), "--fps", str(FPS), "-o", str(out)])
    if status:
        raise SystemExit(f"the render of {inputs} through {profile_file} ended with status {status}")
    counted_out = flash.measure(io.read_frames(io.frame_paths(out)), FPS)
    counted_in = flash.measure(io.read_frames(io.frame_paths(inputs)), FPS)
    return {"output": counted_out.worst_block, "input": counted_in.worst_block}, out


def parity_frame(frames, side, intensity, profile_file, seconds):
    """The Python's render of a scene's frame at `seconds`, as render_at.py makes a frame at a second: a clip of two copies
    of the frame at 1 / seconds frames a second, and its second frame."""
    picture = frames.frame(PARITY["scene"], round(seconds * FPS))
    done = list(render([picture, picture], load_profile(profile_file), intensity, seed=SEED, fps=1.0 / seconds))[1]
    return done


def make(count, out_file, parity_file, name, row=None, parity_name=None):
    row = row or SETS[DEFAULT_SET]
    sides = sides_of(row)
    noise_seed = _load("noise_seed")
    frames = Frames()
    used = sorted({side["profile"] for side in sides.values() if side["profile"] is not None})
    made = {
        "format": 1,
        "name": name,
        "substance": row["substance"],
        "intensity": INTENSITY,
        "seed": SEED,
        "frames": count,
        "fps": FPS,
        "size": [WIDTH, HEIGHT],
        "photo": {"file": "photo.png", "sha256": sha256(PHOTO)},
        "profiles": {profile: sha256(profile_path(profile)) for profile in used},  # also each copy's
        "scenes": list(SCENES),
        "sides": sides,
        "seeds": {},
        "python": {scene: {} for scene in SCENES},
        "comparisons": COMPARISONS,
        "parity": {**PARITY, "file": parity_name or PARITY["file"]},
    }
    with tempfile.TemporaryDirectory(prefix="sensorium-set-") as work:
        work = Path(work)
        files = {side_id: write_profile(work / "profiles", side_id, side) for side_id, side in sides.items()}
        for side_id, file in files.items():
            made["seeds"][side_id] = json.loads(noise_seed.run([str(file), str(SEED)]))
        for scene in SCENES:
            inputs = frames.write(work / scene, scene, count)
            for side_id, side in sides.items():
                place = work / f"{scene}-{side_id}"
                place.mkdir()
                figures, _ = python_count(inputs, files[side_id], side.get("intensity", INTENSITY), place)
                made["python"][scene][side_id] = figures
        if parity_file is not None:
            side = sides[PARITY["side"]]
            picture = parity_frame(frames, side, side.get("intensity", INTENSITY), files[PARITY["side"]], PARITY["seconds"])
            Path(parity_file).parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(picture).save(parity_file, optimize=True)
    copies = Path(out_file).with_suffix("")
    copies.mkdir(parents=True, exist_ok=True)
    for old in copies.glob("*.json"):
        if old.stem not in used:
            old.unlink()
    for profile in used:
        (copies / f"{profile}.json").write_bytes(profile_path(profile).read_bytes())
    Path(out_file).parent.mkdir(parents=True, exist_ok=True)
    Path(out_file).write_text(json.dumps(made, indent=2) + "\n")
    return made


def run(argv):
    parser = argparse.ArgumentParser(prog="make_set.py", description=__doc__.split("\n")[0])
    parser.add_argument("--set", default=None, choices=sorted(SETS), help="a row of SETS: the set's name, which also names its files under web/rate/sets/")
    parser.add_argument("--frames", type=int, default=FRAMES, help="frames in each clip (288, 12 seconds, for a sitting)")
    parser.add_argument("--out", default=None, help="the set's file (web/rate/sets/NAME.json for --set NAME)")
    parser.add_argument("--parity", default=None, help="where to write the parity frame (web/rate/sets/NAME/parity.png for --set NAME), or none")
    parser.add_argument("--name", default=None, help="the set's name (the --set name, or ketamine-2)")
    args = parser.parse_args(argv)
    chosen = args.set or DEFAULT_SET
    name = args.name or chosen
    out = args.out or str(WEB / "rate" / "sets" / f"{name}.json")
    parity_default = WEB / "rate" / "sets" / name / "parity.png"
    parity = None if args.parity == "none" else (args.parity or str(parity_default))
    parity_name = f"sets/{name}/parity.png" if args.parity is None else None
    made = make(args.frames, out, parity, name, SETS[chosen], parity_name)
    return f"wrote {out}: {json.dumps(made['python'])}\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
