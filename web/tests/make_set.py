"""Makes a set for the rating page (WB-17): make_set.py [--set NAME] [--frames 288] [--out FILE] [--parity FILE] [--name NAME].

    uv run web/tests/make_set.py --set lsd-1           # web/rate/sets/lsd-1.json, its copies and web/rate/sets/lsd-1/parity.png
    uv run web/tests/make_set.py --frames 24 --out web/tests/rate-set-24.json --parity none --name ketamine-1-short
    uv run web/tests/make_set.py --drafts              # the five sets a sitting asks about now (WB-74), and the folder they share

`--drafts` makes the sets of `DRAFT_SETS`, of `format` 2: five clips, one for each draft, of which a rater picks one. The page
alone draws them, so they hold no count, and one command makes them all. It stops where a set of that name is there with other
bytes, unless `--again` is given. Once a rater has a set, drafts that have moved get sets of new names and a new folder
(`docs/RATING.md`). `--drafts --check` names the drafts that have changed since the sets were made. The rest of this text
is about the sets of pairs, of `format` 1.

A side whose profile names an effect of `web/prototypes.json` is **page only** (WB-44): the Python cannot render it. Since
FX-55 so is a side whose profile names an effect whose page module says `follows: true` or `dims: true`
(`symmetrical-texture-repetition`, `drifting`, `environmental-patterning`): on a moving scene the page sticks it to the scene
or dims it, and the Python draws it on the screen, so the rating page's clip is the page's own. For such a side the set
holds no `python` figure. The set is made in two steps, the second after the page has counted those
sides (`web/tests/page_figures.mjs`):

    uv run web/tests/make_set.py --set dmt-1                    # step 1: the set, its copies and its parity frame
    node web/tests/page_figures.mjs dmt-1 out/dmt-1-page.json   # the page counts each page-only side in both scenes
    uv run web/tests/make_set.py --set dmt-1 --page out/dmt-1-page.json   # step 2: adds `page` to the set's file, nothing else

`seeds[side]` has one entry for each effect of the side's profile as its file has it, in its order: the seeds come from
the Python's render of the profile with the prototypes and the side's `without` taken out, and `null` is put back at each
place taken out. The parity frame of such a set is the Python's render of the first side with those effects out, and
`parity.without` names them.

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
import re
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

from sensorium import cli, flash, io
from sensorium.profile import OPENS, load_profile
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
    "dmt-1": {"substance": "DMT", "s1": "dmt-draft", "s2": "dmt-1", "s5": "lsd-draft"},
    "deliriants-1": {"substance": "deliriants", "s1": "deliriants-draft", "s2": "deliriants-1", "s5": "ketamine-draft"},
}
DEFAULT_SET = "ketamine-2"

# The sets of the drafts together (format 2, WB-74): each asks about one substance, shows all five drafts, its own first, and
# keeps no copy of its own: the sets of one making share the folder of copies DRAFTS_FOLDER.
DRAFTS_FOLDER = "drafts-1"
DRAFT_SETS = {
    "ketamine-3": ("ketamine", "ketamine-draft"),
    "psilocybin-2": ("psilocybin", "psilocybin-draft"),
    "lsd-2": ("LSD", "lsd-draft"),
    "dmt-2": ("DMT", "dmt-draft"),
    "deliriants-2": ("deliriants", "deliriants-draft"),
}
PLACES = {"hillside": WEB / "scenes" / "hillside.jpg", "room": WEB / "scenes" / "room.jpg"}  # of PLACES in web/lib/test-clip.js
DRAFT_FRAMES = 168  # 7 seconds
DRAFT_SIZE = (640, 360)  # as the main page draws its scenes: fine lines soften when a smaller picture is enlarged.
# The parity frame, which nobody is shown, stays 480 by 270: at the clips' size three of the five are over 400,000 bytes.
DRAFT_LEVELS = [0.5, 0.75, 1.0]  # the second question's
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
        data = take_out(data, side["without"])
    return data


def take_out(data, out):
    """A profile with the effects named in `out` taken out of its `effects` list, and with them each entry of a choice's
    option that sets one of them (PF-02): such an entry would name an effect the profile no longer has, and the profile
    would not load. An option left with nothing to set loses its `set`. The first version, which the Python draws, takes
    no option's set, so it is unchanged. The page's `takeOut` (web/lib/sitting.js) does the same."""
    data = {**data, "effects": [use for use in data["effects"] if use["effect"] not in out]}
    if not isinstance(data.get("choices"), list):
        return data

    def gone(entry):
        return isinstance(entry, dict) and entry.get("list", "effects") == "effects" and entry.get("effect") in out

    def option_less(option):
        if not isinstance(option, dict) or not isinstance(option.get("set"), list) or not any(gone(e) for e in option["set"]):
            return option
        kept = [entry for entry in option["set"] if not gone(entry)]
        rest = {key: value for key, value in option.items() if key != "set"}
        return {**rest, "set": kept} if kept else rest

    data["choices"] = [
        {**choice, "options": [option_less(option) for option in choice["options"]]}
        if isinstance(choice, dict) and isinstance(choice.get("options"), list) else choice
        for choice in data["choices"]
    ]
    return data


def prototypes():
    """The names of the page's prototypes (`web/prototypes.json`): effects only the page draws."""
    return json.loads((WEB / "prototypes.json").read_text())


def page_drawn():
    """The effects a side of the rating page is page only for: the prototypes (WB-44) and, since FX-55, each effect whose
    page module (`web/effects/*.js`) says `follows: true` or `dims: true` in its default export, read from the module's text.
    The page sticks those to the scene or dims them on a moving scene, and the Python does neither."""
    names = set(prototypes())
    for file in sorted((WEB / "effects").glob("*.js")):
        text = file.read_text(encoding="utf8")
        exported = text.split("export default {", 1)
        if len(exported) < 2:
            continue
        body = exported[1]
        name = re.search(r"^  name: '([a-z0-9-]+)',", body, re.M)
        if name and re.search(r"^  (follows|dims): true,", body, re.M):
            names.add(name.group(1))
    return names


def page_only_names(data, without=()):
    """The effects only the page draws (`page_drawn`) that a profile (as data) names after `without` is taken out, in the
    profile's order."""
    drawn = page_drawn()
    return [use["effect"] for use in data["effects"] if use["effect"] in drawn and use["effect"] not in without]


def taken_out(side, data):
    """The effects of the whole profile that the Python's render leaves out: the side's `without` and those only the page
    draws (`page_drawn`)."""
    return [*side["without"], *page_only_names(data, side["without"])]


def write_profile(folder, side_id, side):
    """The side's profile as a file whose name is the profile's own (the loader asks for that): the profile less the effects
    taken out, written to the work folder, or the profile's own file when nothing is taken out."""
    whole = json.loads(profile_path(side["profile"]).read_text()) if side["profile"] is not None else None
    data = profile_data({**side, "without": taken_out(side, whole)} if whole else side)
    if side["profile"] is not None and not side["without"] and not page_only_names(whole):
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


def seeds_of(noise_seed, file, side, whole):
    """The side's seeds, one entry for each effect of its whole profile: those of the reduced profile in `file` (the
    effects taken out are not in it), with `null` put back at each place taken out."""
    reduced = iter(json.loads(noise_seed.run([str(file), str(SEED)])))
    taken = taken_out(side, whole)
    seeds = [None if use["effect"] in taken else next(reduced) for use in whole["effects"]]
    if next(reduced, "end") != "end":
        raise SystemExit(f"the seeds of {file} are longer than its profile")
    return seeds


def write_set(out_file, made):
    """The one writer of a set's file, for the first step and for `--page`."""
    Path(out_file).parent.mkdir(parents=True, exist_ok=True)
    Path(out_file).write_text(json.dumps(made, indent=2) + "\n")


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
        wholes = {side_id: (json.loads(profile_path(side["profile"]).read_text()) if side["profile"] is not None else {"effects": []})
                  for side_id, side in sides.items()}
        for side_id, file in files.items():
            made["seeds"][side_id] = seeds_of(noise_seed, file, sides[side_id], wholes[side_id])
        only = {side_id for side_id, whole in wholes.items() if page_only_names(whole, sides[side_id]["without"])}
        for scene in SCENES:
            inputs = frames.write(work / scene, scene, count)
            for side_id, side in sides.items():
                if side_id in only:
                    continue  # only the page draws it: `--page` adds its figures
                place = work / f"{scene}-{side_id}"
                place.mkdir()
                figures, _ = python_count(inputs, files[side_id], side.get("intensity", INTENSITY), place)
                made["python"][scene][side_id] = figures
        if parity_file is not None:
            side = sides[PARITY["side"]]
            out_of_it = page_only_names(wholes[PARITY["side"]], side["without"])
            if out_of_it:
                made["parity"]["without"] = out_of_it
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
    write_set(out_file, made)
    return made


def make_drafts(folder, again=False):
    """Makes every set of drafts and their folder (`_drafts_into`) aside, and puts them in `folder`. Where a set or a file of its folder
    is there with other bytes it stops and writes nothing, unless `again`: a file handed in names its set by the sha256 of its bytes."""
    folder = Path(folder)
    with tempfile.TemporaryDirectory(prefix="sensorium-drafts-") as work:
        _drafts_into(work)
        files = {path.relative_to(work): path.read_bytes() for path in sorted(Path(work).rglob("*")) if path.is_file()}
    other = [str(name) for name, held in files.items() if (folder / name).exists() and (folder / name).read_bytes() != held]
    if other and not again:
        raise SystemExit(f"{', '.join(other)}: there already, with other bytes, so nothing was written. If no rater has these sets yet, give --again. "
                         f"Once a set was handed out, raise the names of DRAFT_SETS and DRAFTS_FOLDER ({DRAFTS_FOLDER}) in place of that, and list the new names in index.json")
    for name, held in files.items():
        (folder / name).parent.mkdir(parents=True, exist_ok=True)
        (folder / name).write_bytes(held)
    return f"wrote {', '.join(DRAFT_SETS)} and {folder / DRAFTS_FOLDER}\n"


def check_drafts(folder):
    """Which drafts of `web/profiles/` are no longer the ones the sets of drafts show."""
    changed = [draft for _, draft in DRAFT_SETS.values()
               if not (copy := Path(folder) / DRAFTS_FOLDER / f"{draft}.json").exists() or copy.read_bytes() != profile_path(draft).read_bytes()]
    return f"changed since the sets were made: {', '.join(changed)}\n" if changed else "the sets show the drafts as they are now\n"


def _drafts_into(folder):
    """Every set of DRAFT_SETS and the folder of copies they share, from the drafts as `web/profiles/` has them now. Each side is
    a draft with its eyes kept open (`blinks` taken out) at the level the page's slider opens it at."""
    folder = Path(folder)
    noise_seed = _load("noise_seed")
    frames = Frames()
    drafts = [draft for _, draft in DRAFT_SETS.values()]
    copies = folder / DRAFTS_FOLDER
    copies.mkdir(parents=True, exist_ok=True)
    data = {draft: json.loads(profile_path(draft).read_text()) for draft in drafts}
    for draft in drafts:
        (copies / f"{draft}.json").write_bytes(profile_path(draft).read_bytes())
    for name, (substance, own) in DRAFT_SETS.items():
        sides = {
            f"s{k}": {"profile": draft, "without": ["blinks"], "intensity": data[draft].get("opens", OPENS)}
            for k, draft in enumerate([own, *(d for d in drafts if d != own)], 1)
        }
        side = sides["s1"]
        with tempfile.TemporaryDirectory(prefix="sensorium-set-") as work:
            file = write_profile(work, "s1", side)
            seeds = seeds_of(noise_seed, file, side, data[own])
            picture = parity_frame(frames, side, side["intensity"], file, PARITY["seconds"])
        Image.fromarray(picture).save(copies / f"{own}.png", optimize=True)
        write_set(folder / f"{name}.json", {
            "format": 2,
            "name": name,
            "substance": substance,
            "copies": DRAFTS_FOLDER,
            "seed": SEED,
            "frames": DRAFT_FRAMES,
            "fps": FPS,
            "size": list(DRAFT_SIZE),
            "places": {place: sha256(file) for place, file in PLACES.items()},
            "photo": {"file": "photo.png", "sha256": sha256(PHOTO)},
            "profiles": {draft: sha256(profile_path(draft)) for draft in sorted(drafts)},
            "sides": sides,
            "levels": DRAFT_LEVELS,
            "seeds": {"s1": seeds},
            "parity": {**PARITY, "file": f"sets/{DRAFTS_FOLDER}/{own}.png", "size": [WIDTH, HEIGHT], "without": page_only_names(data[own], side["without"])},
        })


def add_page(set_file, figures_file):
    """Step 2 of a set with a page-only side: adds `page` to the set's file from the figures the page counted
    (`page_figures.mjs`), `{scene: {side: {output, input}}}`, and changes nothing else. Runs no render. Refuses figures that
    do not cover exactly the page-only sides of both scenes."""
    made = json.loads(Path(set_file).read_text())
    figures = json.loads(Path(figures_file).read_text())
    copies = Path(set_file).with_suffix("")
    only = []
    for side_id, side in made["sides"].items():
        if side["profile"] is None:
            continue
        whole = json.loads((copies / f"{side['profile']}.json").read_text())
        if page_only_names(whole, side.get("without", [])):
            only.append(side_id)
    if not only:
        raise SystemExit("the set has no side only the page draws, so it takes no page figures")
    for scene in made["scenes"]:
        for side_id in made["sides"]:
            has_python = side_id in made["python"].get(scene, {})
            if has_python == (side_id in only):
                raise SystemExit(f"{scene} {side_id}: the set holds {'a' if has_python else 'no'} Python figure for a side the Python {'does not draw' if has_python else 'draws'}")
    if set(figures) != set(made["scenes"]) or any(set(figures[scene]) != set(only) for scene in made["scenes"]):
        raise SystemExit(f"the figures must cover exactly the sides {', '.join(only)} in the scenes {', '.join(made['scenes'])}")
    page = {}
    for scene in made["scenes"]:
        page[scene] = {}
        for side_id in only:
            figure = figures[scene][side_id]
            if set(figure) != {"output", "input"} or not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in figure.values()):
                raise SystemExit(f"{scene} {side_id}: a figure is an output and an input, both numbers")
            page[scene][side_id] = {"output": float(figure["output"]), "input": float(figure["input"])}
    made["page"] = page
    write_set(set_file, made)
    return made


def run(argv):
    parser = argparse.ArgumentParser(prog="make_set.py", description=__doc__.split("\n")[0])
    parser.add_argument("--drafts", action="store_true", help="make every set of the drafts together (DRAFT_SETS, format 2) from the drafts as they are now")
    parser.add_argument("--again", action="store_true", help="with --drafts: write over sets of the same names that hold other bytes. Only where no rater has them")
    parser.add_argument("--check", action="store_true", help="with --drafts: write nothing, and name the drafts that have changed since the sets were made")
    parser.add_argument("--set", default=None, choices=sorted(SETS), help="a row of SETS: the set's name, which also names its files under web/rate/sets/")
    parser.add_argument("--frames", type=int, default=FRAMES, help="frames in each clip (288, 12 seconds, for a sitting)")
    parser.add_argument("--out", default=None, help="the set's file (web/rate/sets/NAME.json for --set NAME)")
    parser.add_argument("--parity", default=None, help="where to write the parity frame (web/rate/sets/NAME/parity.png for --set NAME), or none")
    parser.add_argument("--page", default=None, help="step 2 of a set with a page-only side: the figures file of page_figures.mjs; adds `page` to the set's file and writes nothing else")
    parser.add_argument("--name", default=None, help="the set's name (the --set name, or ketamine-2)")
    args = parser.parse_args(argv)
    if (args.again or args.check) and not args.drafts:
        parser.error("--again and --check go with --drafts")
    if args.drafts:
        folder = args.out or WEB / "rate" / "sets"
        return check_drafts(folder) if args.check else make_drafts(folder, args.again)
    chosen = args.set or DEFAULT_SET
    name = args.name or chosen
    out = args.out or str(WEB / "rate" / "sets" / f"{name}.json")
    if args.page is not None:
        add_page(out, args.page)
        return f"wrote {out}: page figures added\n"
    parity_default = WEB / "rate" / "sets" / name / "parity.png"
    parity = None if args.parity == "none" else (args.parity or str(parity_default))
    parity_name = f"sets/{name}/parity.png" if args.parity is None else None
    made = make(args.frames, out, parity, name, SETS[chosen], parity_name)
    return f"wrote {out}: {json.dumps(made['python'])}\n"


if __name__ == "__main__":
    sys.stdout.write(run(sys.argv[1:]))
