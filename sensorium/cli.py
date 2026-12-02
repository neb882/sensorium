"""The command line: `sensorium render`, `sensorium effects`, `sensorium check`, `sensorium synth`, `sensorium flash`."""

from __future__ import annotations

import argparse
import itertools
import json
import os
import shutil
import sys
from pathlib import Path

from sensorium import flash, io, synth
from sensorium.effects import all_effects
from sensorium.profile import ProfileError, load_profile
from sensorium.render import FlickerNotAllowed, render

FLICKER_WARNING = (
    "warning: this render may flash. Flashing pictures can trigger seizures in people with photosensitive "
    "epilepsy. Do not show it to anyone who has not been told."
)


def _counted(frames, counter):
    """The frames as they are, each one counted before it is handed on."""
    for frame in frames:
        counter.add(frame)
        yield frame


def _remove(path: Path) -> None:
    if path.is_dir() and not path.is_symlink():
        shutil.rmtree(path)
    elif path.exists() or path.is_symlink():
        path.unlink()


def _lies_in(path: Path, place: Path) -> bool:
    path, place = path.resolve(), place.resolve()
    return path == place or place in path.parents


def _render(args) -> int:
    profile = load_profile(args.profile)
    source, target = Path(args.input), Path(args.output)
    video_in, video_out = io.is_video_path(source), io.is_video_path(target)
    if video_in or video_out:
        io.check_ffmpeg()
    if video_out and source.exists() and source.resolve() == target.resolve():
        raise SystemExit("error: the output would overwrite the input")
    if args.allow_flicker:
        print(FLICKER_WARNING, file=sys.stderr)
    options = dict(seed=args.seed, allow_flicker=args.allow_flicker, rise=args.rise)
    is_clip = video_in or source.is_dir()
    if is_clip:
        # The clip is written beside its name and moved to it once it has been counted. The type stays last, since
        # the writer picks the container by it.
        if video_out:
            work = target.with_name(f"{target.stem}.uncounted{target.suffix}")
            flashing = target.with_name(f"{target.stem}.flashing{target.suffix}")
        else:
            work, flashing = target.with_name(f"{target.name}.uncounted"), target.with_name(f"{target.name}.flashing")
        for kind, place in (("uncounted", work), ("flashing", flashing)):
            if _lies_in(source, place):
                raise ValueError(f"the input {source} is, or lies inside, {place}, the {kind} name of the output {target}; this run removes or replaces it, so give the input another name")
    sound_from, sound_note, sound_count = None, None, None  # the file to take sound from, and what to say about the sound
    if video_in:
        info = io.probe_video(source)
        fps = info.fps if args.fps is None else args.fps
        if info.has_sound:
            changed = args.fps is not None and abs(args.fps - info.fps) > 1e-4 * info.fps
            reason = (
                "--no-sound was given" if args.no_sound
                else "a folder of frames cannot hold sound" if not video_out
                else f"--fps {args.fps:.5g} differs from the file's {info.fps:.5g} frames a second, so the picture's length changes and the sound would no longer fit" if changed
                else None
            )
            if reason:
                sound_note = f"the sound of the input is dropped ({reason})"
            else:
                sound_from, sound_count = source, io.count_video_frames(source)
        names, source_frames = None, io.read_video(source, info)
    elif source.is_dir():
        if args.fps is None:
            raise SystemExit("error: a folder of frames is a clip, and a clip needs --fps")
        paths = io.frame_paths(source)
        if not paths:
            raise SystemExit(f"error: no PNG frames in {source}")
        fps, names, source_frames = args.fps, [p.name for p in paths], io.read_frames(paths)
    else:
        if video_out:
            raise SystemExit("error: a single picture cannot be written as a video; give a folder or a video as the input")
        (frame,) = render([io.read_image(source)], profile, args.intensity, **options)
        io.write_image(target, frame)
        print(f"written to {target}")
        return 0
    _remove(work)  # left by an earlier run
    counted_in, counted_out = flash.Counter(), flash.Counter()
    kept = None  # what became of the sound, if the output is a video
    try:
        # Each frame is counted as it passes: the input's on its way into the render, the output's on its way to the writer.
        frames = _counted(render(_counted(source_frames, counted_in), profile, args.intensity, fps=fps, **options), counted_out)
        if video_out:
            done = io.write_video(work, frames, fps, sound_from, sound_count)
            kept, written, padded = done.sound, done.frames, (done.width, done.height) if done.padded else None
        else:
            work.mkdir(parents=True, exist_ok=True)
            written = 0
            for name, frame in zip(names or (f"{n:04d}.png" for n in itertools.count()), frames):
                io.write_image(work / name, frame)
                written += 1
            padded = None
        out, inp = counted_out.result(fps), counted_in.result(fps)
        # Over, and made worse by the effects: what the input already did is not hidden, and is not added to.
        refused = out.over and out.worst_block > inp.worst_block and not args.allow_flicker
        place = flashing if refused else target
        if refused:
            _remove(flashing)
        if video_out or refused:
            os.replace(work, place)  # a file, or the folder itself, whose new name is free
        else:
            place.mkdir(parents=True, exist_ok=True)
            for moved in sorted(work.iterdir()):
                os.replace(moved, place / moved.name)
            work.rmdir()
    finally:
        _remove(work)
    print(f"{written} frames written to {place}" + (f" ({done.width} by {done.height}, {fps:.5g} frames a second)" if video_out else ""))
    if padded:
        print(f"the picture was padded by one pixel to {padded[0]} by {padded[1]}, because yuv420p needs an even width and height")
    if kept is not None:
        sound_note = (
            f"the sound of the input is carried unchanged ({kept.codec})" if kept.copied
            else f"the sound of the input was encoded again as {kept.codec.capitalize()}, because a {target.suffix.lower()} file cannot hold {kept.source_codec}"
        )
    if sound_note:
        print(sound_note)
    print(
        f"flashing counted in the frames rendered: the most flashes any one block makes in a second is {out.worst_block:.1f}, "
        f"in the second from {out.worst_block_at:.2f} s; the whole frame {out.whole_frame:.1f}; the limit is {flash.LIMIT:g}"
        + (" (over it)" if out.over else "")
    )
    if inp.worst_block > 1:
        print(
            f"the input itself: the most flashes any one block makes in a second is {inp.worst_block:.1f}, in the second from {inp.worst_block_at:.2f} s"
            + (f", which is over the limit; the effects do not raise it, so the clip is written as asked" if out.over and not refused and out.worst_block <= inp.worst_block else "")
        )
    if refused:
        print(
            f"not written to {target}: a block flashes {out.worst_block:.1f} times in the second from {out.worst_block_at:.2f} s, "
            f"over the limit of {flash.LIMIT:g}, and the input's own worst block is {inp.worst_block:.1f}. The clip is kept as {place}. "
            f"--allow-flicker writes it under the name asked for. {FLICKER_WARNING}",
            file=sys.stderr,
        )
        return 3
    return 0


def _effects(args) -> int:
    if args.json:
        # The page reads this list (web/effects.json), so each parameter is defined once, here.
        listing = [
            {
                "name": name,
                "summary": effect.summary,
                "flicker": effect.flicker,
                "built_to": effect.describes(),
                "params": [
                    {"name": p.name, "low": p.low, "high": p.high, "default": p.default, "does": p.does, "strength": p.strength, "steady": p.steady}
                    for p in effect.params
                ],
            }
            for name, effect in sorted(all_effects().items())
        ]
        print(json.dumps(listing, indent=2, ensure_ascii=False))
        return 0
    for name, effect in all_effects().items():
        print(f"{name}{'  [can flash]' if effect.flicker else ''}\n  {effect.summary}\n  built to {effect.describes()}")
        for p in effect.params:
            kind = ("strength" if p.strength else "character") + (", steady" if p.steady else "")
            print(f"  {p.name}: {p.low} to {p.high}, default {p.default} ({kind}). {p.does}")
    return 0


def _check(args) -> int:
    for path in args.profiles:
        profile = load_profile(path)
        print(f"{path}: ok ({profile.drug_class}, {len(profile.effects)} effects)")
    return 0


def _synth(args) -> int:
    target = Path(args.output)
    if args.name in synth.PICTURES:
        io.write_image(target, synth.PICTURES[args.name]())
    else:
        target.mkdir(parents=True, exist_ok=True)
        for index, frame in enumerate(synth.CLIPS[args.name]()):
            io.write_image(target / f"{index:04d}.png", frame)
    print(f"written to {target}")
    return 0


def _flash(args) -> int:
    source = Path(args.path)
    if io.is_video_path(source):
        io.check_ffmpeg()
        if args.fps is not None:
            raise ValueError("a video file has a frame rate of its own, so --fps is not taken for it")
        info = io.probe_video(source)
        fps, frames = info.fps, io.read_video(source, info)
    elif source.is_dir():
        if args.fps is None:
            raise ValueError("a folder of frames is a clip, and a clip needs --fps")
        paths = io.frame_paths(source)
        if not paths:
            raise ValueError(f"no PNG frames in {source}")
        fps, frames = args.fps, io.read_frames(paths)
    else:
        raise ValueError(f"{source} is not a video file or a folder of PNG frames")
    result = flash.measure(frames, fps)
    print(f"{result.frames} frames at {fps:.5g} frames a second ({result.frames / fps:.1f} s)")
    print(f"most flashes any one block makes in a second: {result.worst_block:.1f}, in the second from {result.worst_block_at:.2f} s")
    print(f"largest share of blocks with more than {flash.LIMIT:g} flashes in one second: {100 * result.worst_share:.1f}%, in the second from {result.worst_share_at:.2f} s")
    print(f"most flashes of the whole frame in a second: {result.whole_frame:.1f}")
    print(f"the area rule (a quarter of the blocks or more over {flash.LIMIT:g} flashes a second): {'broken' if result.over_area else 'kept'}")
    if result.over:
        print(f"over the limit: a block flashes more than {flash.LIMIT:g} times in a second ({result.worst_block:.1f} flashes in the second from {result.worst_block_at:.2f} s)")
        return 1
    print(f"within the limit: no block flashes more than {flash.LIMIT:g} times in a second")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="sensorium",
        description="Render a picture or a clip as an approximation of reported hallucinogen visual effects.",
    )
    commands = parser.add_subparsers(dest="command", required=True)

    r = commands.add_parser(
        "render",
        help="apply a profile to a picture, a folder of PNG frames or a video file",
        description=(
            "Apply a profile to a picture, a folder of PNG frames or a video file. A clip (a video or a folder of frames) "
            "is counted for flashing as it is written: the frames going into the render and the frames coming out of it "
            "are each counted, and the worst block's flashes a second are printed. The clip is written beside its name "
            "first (NAME.uncounted.mp4, or NAME.uncounted for a folder). If the output flashes more than 3 times a second "
            "in a block and the effects made the worst block flash more than the input's did, the clip is kept as "
            "NAME.flashing.mp4 (or NAME.flashing) and the command ends with status 3, unless --allow-flicker is given. "
            "What is counted is the frames the render made, not the encoded file, so `sensorium flash FILE` on the "
            "written file can differ a little."
        ),
    )
    r.add_argument("input", help="a picture, a folder of PNG frames, or a video file (.mp4 .mov .mkv .webm)")
    r.add_argument("-o", "--output", required=True, help="the picture to write, the folder for the frames, or a video file to write (.mp4 .mov .mkv .webm; .webm is VP9, the others H.264)")
    r.add_argument("-p", "--profile", required=True, help="a profile file")
    r.add_argument("-i", "--intensity", type=float, required=True, help="0 (unchanged) to 1 (the profile's strongest)")
    r.add_argument("--seed", type=int, default=0, help="the same seed gives the same pixels (default 0)")
    r.add_argument("--fps", type=float, help="frames a second; needed for a folder of frames, and overrides the rate of a video file")
    r.add_argument("--no-sound", action="store_true", help="drop the sound of a video file instead of carrying it to the output")
    r.add_argument("--rise", type=float, default=0.0, metavar="SECONDS", help="climb from intensity 0 to the intensity over this many seconds (a clip only; default 0, no rise)")
    r.add_argument("--allow-flicker", action="store_true", help="render a profile whose effects can flash, and write a clip that the effects made flash over the limit under the name asked for")
    r.set_defaults(run=_render)

    e = commands.add_parser("effects", help="list the effects and their parameters")
    e.add_argument("--json", action="store_true", help="print the list as JSON, as web/effects.json holds it")
    e.set_defaults(run=_effects)

    c = commands.add_parser("check", help="check that profile files hold their shape")
    c.add_argument("profiles", nargs="+")
    c.set_defaults(run=_check)

    s = commands.add_parser("synth", help="write one of the synthetic test pictures or clips")
    s.add_argument("name", choices=[*synth.PICTURES, *synth.CLIPS])
    s.add_argument("output", help="the picture to write, or the folder for a clip's frames")
    s.set_defaults(run=_synth)

    f = commands.add_parser("flash", help="count the flashing in a video file or a folder of PNG frames; ends with status 1 if a block flashes more than 3 times in a second")
    f.add_argument("path", help="a video file (.mp4 .mov .mkv .webm) or a folder of PNG frames")
    f.add_argument("--fps", type=float, help="frames a second; needed for a folder of frames, and not taken for a video file")
    f.set_defaults(run=_flash)

    args = parser.parse_args(argv)
    try:
        return args.run(args)
    except (ProfileError, FlickerNotAllowed, io.FfmpegMissing, ValueError, OSError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
