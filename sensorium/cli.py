"""The command line: `sensorium render`, `sensorium effects`, `sensorium check`, `sensorium synth`, `sensorium flash`,
`sensorium loudness`."""

from __future__ import annotations

import argparse
import itertools
import json
import math
import os
import shutil
import sys
from pathlib import Path

import numpy as np

from sensorium import flash, io, sheet, synth
from sensorium.effects import all_effects
from sensorium.profile import ProfileError, hearing_warnings, load_profile, versions_of
from sensorium.render import refuse_prototypes, render
from sensorium.sound import all_sound_effects
from sensorium.sound.guard import TONE_CORNER, caps, channel_levels, level, tone_levels, window_levels
from sensorium.sound.features import hearing
from sensorium.sound.render import changes_sound, render_sound

# The longest picture whose sound sensorium changes, in seconds. The sound is held in memory whole, and a render
# should stay under 2 GB. Measured once (a planning trial of 2026-12-02): one copy of 360 seconds of two-channel
# sound at 48000 is 264 MB, and a plain version of this path held 1151 MB at its most, 4.4 copies. Working the sound
# in pieces would lift the limit and is not built yet: the guard looks 0.4 seconds ahead and takes its caps from
# the whole input.
MAX_SOUND_SECONDS = 360

FLICKER_WARNING = (
    "Flashing pictures can trigger seizures in people with photosensitive epilepsy. "
    "Do not show it to anyone who has not been told."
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


def _refuse_taken_folder(target: Path) -> None:
    """Refuses a folder of frames to be written where something is already: a file, or a folder that holds
    anything. Frames are never merged into a folder that holds others, since the folder would then hold frames
    that were not counted with the clip. An empty folder is taken. Nothing is read or changed."""
    if target.is_symlink() or target.exists() and not target.is_dir():
        what = "is a file"
    elif target.is_dir() and any(target.iterdir()):
        what = "is a folder that already holds files"
    else:
        return
    raise ValueError(
        f"the output {target} {what}; frames are not written into a folder with something in it, nor over a file, "
        "so choose another name for the output, or empty or move what is there"
    )


def _changed_sound(args, profile, source: Path, fps: float, count: int, clip=None):
    """The sound of the video `source` with the profile's `sound` list applied and held to the loudness guard, as
    `(Guarded, rate, gain)`, or None where the sound is to be carried packet for packet. `count` is the picture's
    frames, and `gain` the gain of `--level` (1 without it).

    Nothing is decoded unless the profile changes sound at this intensity or `--level` is given. A sound of more than
    two channels, or a picture of more than `MAX_SOUND_SECONDS`, is refused (status 2) before anything is decoded.
    With `--level` the sound is cut to the picture, levelled (`sensorium/sound/guard.py`, `level`), and `render_sound`
    works its caps out from the levelled sound; the result is written as changed sound even where nothing else changed
    it (AU-16). Without it `render_sound` has the last word on whether the sound changed: a sound shorter than its
    picture can be unchanged where `changes_sound`, asked with the picture's length, said otherwise."""
    if not args.level and not changes_sound(profile, args.intensity, count / fps, args.rise, args.fall):
        return None
    if io.probe_sound(source).channels > 2:
        raise ValueError("changing sound with more than two channels is not built yet; give --no-sound to render without sound")
    if count / fps > MAX_SOUND_SECONDS:
        raise ValueError(f"changing the sound of a clip longer than {MAX_SOUND_SECONDS} seconds is not built yet; give --no-sound to render without sound")
    clip = clip if clip is not None else io.read_sound(source)
    cut = clip.samples[: io.picture_samples(count, fps, clip.rate)]
    if not len(cut):
        return None
    gain = 1.0
    if args.level:
        cut, gain = level(cut, clip.rate)
    result = render_sound(cut, clip.rate, profile, args.intensity, seed=args.seed, rise=args.rise, fall=args.fall)
    changed = result.samples is not cut
    return (result, clip.rate, gain, changed) if changed or args.level else None


# Said wherever a lossy file is named, so that "0.25 dB down" is not read as covering the largest sample. Measured once:
# the largest decoded sample came back up to about 8 dB over the input's largest, and not over full scale.
LOSSY_NOTE = (
    "In this type of file the level over 0.4 seconds is held to the input's, and the largest single sample is not "
    "(it can read back louder than the input's largest sample, though not over full scale). A .mkv file holds both."
)


def _changed_sound_lines(profile, written: io.SoundWritten, result, gain: float = 1.0, levelled: bool = False, changed: bool = True) -> str:
    """What is said about sound that the profile changed, or that `--level` levelled. `result` is what `render_sound`
    gave, `gain` the gain of `--level`, and `changed` whether the profile's effects changed the sound."""
    names = ", ".join(use.effect.name for use in profile.sound)
    raised = f"raised by {20 * math.log10(gain):.1f} dB" if gain > 1.0 else "not raised, as it is loud enough already"
    level_words = f"the sound of the input was levelled ({raised}; the caps of the loudness guard are the levelled sound's)\n" if levelled else ""
    line = level_words + (
        f"the sound of the input was changed by the profile ({names}) and encoded as {written.codec}" if changed
        else f"the levelled sound was encoded as {written.codec}"
    )
    if written.codec != "flac":
        line += f", 0.25 dB down because {written.codec} does not read back exactly as written. {LOSSY_NOTE}"
    gain = min(result.level_gain, result.peak_gain, result.tone_gain)
    if gain < 1.0 and result.tone_gain < min(result.level_gain, result.peak_gain):
        line += (f"\nthe loudness guard turned the sound down to hold its high band (over {TONE_CORNER:.0f} Hz, where a held "
                 f"high tone is) to the input's, by up to {-20 * math.log10(gain):.1f} dB")
    elif gain < 1.0:
        line += f"\nthe loudness guard turned the sound down, by up to {-20 * math.log10(gain):.1f} dB"
    return line


def _uneven_line(info: io.VideoInfo) -> str:
    """What is said of a video file whose frames are not evenly spaced. It names no sound, so that a line about
    sound is printed only where there is one."""
    return (
        f"the frames of the input are not evenly spaced (the file says {info.nominal_fps:.5g} frames a second); "
        f"they were read at its average rate, {info.fps:.5g} frames a second"
    )


def _render(args) -> int:
    profile = load_profile(args.profile)
    refuse_prototypes(profile)  # before any file is read or written
    source, target = Path(args.input), Path(args.output)
    video_in, video_out = io.is_video_path(source), io.is_video_path(target)
    if video_in or video_out:
        io.check_ffmpeg()
    if video_out and source.exists() and source.resolve() == target.resolve():
        raise SystemExit("error: the output would overwrite the input")
    if args.level and (args.no_sound or not (video_in and video_out)):
        raise ValueError(
            "--level levels a video's sound, so it needs a video file as the input and as the output, and not --no-sound"
            + (" (--no-sound was given)" if args.no_sound else " (a folder of frames or a picture holds no sound)")
        )
    if args.allow_flicker:
        print("--allow-flicker is no longer needed: a clip over the limit is written under the name asked for, with a warning. It is ignored.", file=sys.stderr)
    options = dict(seed=args.seed, rise=args.rise, fall=args.fall)
    is_clip = video_in or source.is_dir()
    if is_clip:
        # The clip is written beside its name and moved to it once it has been counted. The type stays last, since
        # the writer picks the container by it.
        if video_out:
            work = target.with_name(f"{target.stem}.uncounted{target.suffix}")
        else:
            work = target.with_name(f"{target.name}.uncounted")
        if _lies_in(source, work):
            raise ValueError(f"the input {source} is, or lies inside, {work}, the uncounted name of the output {target}; this run removes or replaces it, so give the input another name")
        if not video_out:
            _refuse_taken_folder(target)
    sound_from, sound_note, sound_count = None, None, None  # the file to take sound from, and what to say about the sound
    heard_clip = None  # the input's sound, read for a profile that hears it (FX-35)
    if video_in:
        info = io.probe_video(source)
        if info.uneven:
            print(_uneven_line(info))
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
        if args.fall > 0:  # a fall is counted back from the clip's end (WB-38)
            options["length"] = (sound_count if sound_count is not None else io.count_video_frames(source)) / fps
        if profile.hears and info.has_sound:
            # The sound is read once (FX-35): for the features, and again for the sound effects below.
            heard_clip = io.read_sound(source)
            heard = heard_clip.samples[: io.picture_samples(io.count_video_frames(source), fps, heard_clip.rate)]
            if args.level and len(heard):
                heard, _ = level(heard, heard_clip.rate)
            options["hearing"] = hearing(heard, heard_clip.rate)
    elif source.is_dir():
        if args.fps is None:
            raise SystemExit("error: a folder of frames is a clip, and a clip needs --fps")
        paths = io.frame_paths(source)
        if not paths:
            raise SystemExit(f"error: no PNG frames in {source}")
        fps, names, source_frames = args.fps, [p.name for p in paths], io.read_frames(paths)
        if args.fall > 0:
            options["length"] = len(paths) / fps
    else:
        if video_out:
            raise SystemExit("error: a single picture cannot be written as a video; give a folder or a video as the input")
        (frame,) = render([io.read_image(source)], profile, args.intensity, **options)
        target.parent.mkdir(parents=True, exist_ok=True)
        io.write_image(target, frame)
        print(f"written to {target}")
        return 0
    _remove(work)  # left by an earlier run
    counted_in, counted_out = flash.Counter(), flash.Counter()
    kept, changed_sound = None, None  # what became of the sound, if the output is a video; and the sound the profile changed
    try:
        # Each frame is counted as it passes: the input's on its way into the render, the output's on its way to the writer.
        frames = _counted(render(_counted(source_frames, counted_in), profile, args.intensity, fps=fps, **options), counted_out)
        changed_sound = _changed_sound(args, profile, sound_from, fps, sound_count, heard_clip) if sound_from else None
        if changed_sound is not None:  # the sound the profile changed, as the guard left it
            sound_from = None
        if video_out:
            work.parent.mkdir(parents=True, exist_ok=True)
            if changed_sound is None:
                done = io.write_video(work, frames, fps, sound_from, sound_count)
            else:
                done = io.write_video(work, frames, fps, None, sound_count, sound_samples=changed_sound[0].samples, sample_rate=changed_sound[1])
            kept, written, padded = done.sound, done.frames, (done.width, done.height) if done.padded else None
        else:
            work.mkdir(parents=True, exist_ok=True)
            written = 0
            for name, frame in zip(names or (f"{n:04d}.png" for n in itertools.count()), frames):
                io.write_image(work / name, frame)
                written += 1
            padded = None
        out, inp = counted_out.result(fps), counted_in.result(fps)
        # Over, and made worse by the effects: what the input already did is not hidden, and is not added to. Either
        # rule warns: the worst window raised over the limit and above the input's worst window, or a larger share of
        # all the blocks than the input's over the limit for a quarter of the blocks or more (the share rule). The
        # clip is written under the name asked for either way.
        window_raised = out.over and out.worst_area > inp.worst_area
        share_raised = out.over_area and out.worst_share > inp.worst_share
        warned = window_raised or share_raised
        place = target
        if video_out:
            os.replace(work, place)  # a file, whose name is free to replace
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
    if kept is not None and kept.changed:
        print(_changed_sound_lines(profile, kept, changed_sound[0], changed_sound[2], args.level, changed_sound[3]))
        if changed_sound[0].not_finite:
            print(f"warning: {changed_sound[0].not_finite} samples of the changed sound were not numbers and were written as silence", file=sys.stderr)
    elif kept is not None:
        sound_note = (
            f"the sound of the input is carried unchanged ({kept.codec})" if kept.copied
            else f"the sound of the input was encoded again as {kept.codec.capitalize()}, because a {target.suffix.lower()} file cannot hold {kept.source_codec}"
        )
    if sound_note:
        print(sound_note)
    print(
        f"flashing counted in the frames rendered: the most flashes a quarter of any window makes in a second is {out.worst_area:.1f}, "
        f"in the second from {out.worst_area_at:.2f} s; the limit is {flash.LIMIT:g}" + (" (over it)" if out.over else "")
        + f"; the most flashes any one block makes in a second is {out.worst_block:.1f}; the whole frame {out.whole_frame:.1f}"
    )
    if inp.worst_area > 1:
        print(
            f"the input itself: the most flashes a quarter of any window makes in a second is {inp.worst_area:.1f}, in the second from {inp.worst_area_at:.2f} s"
            + (f", which is over the limit; the effects do not raise it, so there is no warning" if out.over and not warned and out.worst_area <= inp.worst_area else "")
        )
    if warned:
        share = (
            f"{100 * out.worst_share:.1f}% of the blocks flash more than {flash.LIMIT:g} times in the second from {out.worst_share_at:.2f} s, "
            f"which breaks the share rule (a quarter of all the blocks or more), and the input's own share is {100 * inp.worst_share:.1f}%."
        )
        if window_raised:
            reason = (
                f"a quarter of a window of the frame flashes {out.worst_area:.1f} times in the second from {out.worst_area_at:.2f} s, "
                f"over the limit of {flash.LIMIT:g}, and the input's own worst window is {inp.worst_area:.1f}."
                + (f" The share rule is broken as well: {share}" if share_raised else "")
            )
        else:
            reason = share
        print(f"warning: {place} flashes. {reason} {FLICKER_WARNING}", file=sys.stderr)
    return 0


def _params(effect) -> list[dict]:
    return [
        {"name": p.name, "low": p.low, "high": p.high, "default": p.default, "does": p.does, "strength": p.strength, "steady": p.steady}
        for p in effect.params
    ]


def _emit_text(text: str, output: str | None) -> None:
    if output is not None:
        target = Path(output)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(text.encode("utf-8"))
    else:
        print(text, end="")


def _format_params(effect) -> list[str]:
    lines = []
    for p in effect.params:
        kind = ("strength" if p.strength else "character") + (", steady" if p.steady else "")
        lines.append(f"  {p.name}: {p.low} to {p.high}, default {p.default} ({kind}). {p.does}")
    return lines


def _sound_effects(args) -> int:
    """The sound effects, listed as the picture effects are, with no `flicker` mark. They have a list of their own,
    and `web/effects.json` (`sensorium effects --json`) never holds them: the page has no sound yet."""
    listing = all_sound_effects()
    if args.json:
        text = json.dumps(
            [
                {"name": name, "title": effect.title, "summary": effect.summary, "built_to": effect.describes(), "params": _params(effect)}
                for name, effect in listing.items()
            ],
            indent=2, ensure_ascii=False,
        ) + "\n"
        _emit_text(text, args.output)
        return 0
    lines = []
    if not listing:
        lines.append("no sound effects are built yet")
    for name, effect in listing.items():
        lines.append(f"{name}\n  {effect.summary}\n  built to {effect.describes()}")
        lines.extend(_format_params(effect))
    _emit_text("\n".join(lines) + "\n", args.output)
    return 0


def _effects(args) -> int:
    if args.sound:
        return _sound_effects(args)
    if args.json:
        # The page reads this list (web/effects.json), so each parameter is defined once, here.
        listing = [
            {
                "name": name,
                "title": effect.title,
                "summary": effect.summary,
                "flicker": effect.flicker,
                "built_to": effect.describes(),
                "index": f"https://effectindex.com/effects/{name}" if effect.index_entry else None,
                "params": _params(effect),
            }
            for name, effect in sorted(all_effects().items())
        ]
        text = json.dumps(listing, indent=2, ensure_ascii=False) + "\n"
        _emit_text(text, args.output)
        return 0
    lines = []
    for name, effect in all_effects().items():
        lines.append(f"{name}{'  [can flash]' if effect.flicker else ''}\n  {effect.summary}\n  built to {effect.describes()}")
        lines.extend(_format_params(effect))
    _emit_text("\n".join(lines) + "\n", args.output)
    return 0


def _check(args) -> int:
    for path in args.profiles:
        profile = load_profile(path)
        sound = f", {len(profile.sound)} sound effects" if profile.sound else ""
        # What only the page draws: its prototypes, what is seen behind the eyelids (FX-47) with the closed list's prototypes,
        # a view that builds at rest (FX-51, `settle`) and sound that follows the places at the top (AU-23, `places`).
        only = list(dict.fromkeys(profile.prototypes))
        if profile.closed is not None:
            only += ["closed eyes", *(name for name in dict.fromkeys(profile.closed.prototypes) if name not in only)]
        if profile.settle is not None:
            only.append("settle")
        # AU-23: a sound parameter that follows the places at the top, which only the page's geometry draws.
        if any(use.places for use in profile.sound):
            only.append("places")
        page_only = f", page only: {', '.join(only)}" if only else ""
        print(f"{path}: ok ({profile.drug_class}, {len(profile.effects)} effects{sound}{page_only})")
        # PF-02: a profile with choices or spreads has other versions, which only the page draws.
        choices, spreads = versions_of(json.loads(Path(path).read_text(encoding="utf8")))
        if choices or spreads:
            print(f"versions: {choices} choices, {spreads} spreads (the Python draws the first version)")
        for line in hearing_warnings(profile):
            print(f"warning: {line}", file=sys.stderr)
    return 0


def _synth(args) -> int:
    target = Path(args.output)
    if args.name in synth.PICTURES:
        target.parent.mkdir(parents=True, exist_ok=True)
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
        if info.uneven:
            print(_uneven_line(info))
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
    high, wide = flash.AREA_WINDOW
    print(f"{result.frames} frames at {fps:.5g} frames a second ({result.frames / fps:.1f} s)")
    print(
        f"most flashes a quarter of any window makes in a second (a window is {high} by {wide} blocks of the {flash.GRID[0]} by {flash.GRID[1]}; "
        f"its flashes are those of its {flash.AREA_RANK}th most-flashing block): {result.worst_area:.1f}, in the second from {result.worst_area_at:.2f} s"
    )
    print(f"most flashes any one block makes in a second: {result.worst_block:.1f}, in the second from {result.worst_block_at:.2f} s")
    print(f"largest share of blocks with more than {flash.LIMIT:g} flashes in one second: {100 * result.worst_share:.1f}%, in the second from {result.worst_share_at:.2f} s")
    print(f"most flashes of the whole frame in a second: {result.whole_frame:.1f}")
    print(f"the share rule (a quarter of all the blocks or more over {flash.LIMIT:g} flashes a second): {'broken' if result.over_area else 'kept'}")
    if result.over:
        print(f"over the limit: a quarter of a window flashes more than {flash.LIMIT:g} times in a second ({result.worst_area:.1f} flashes in the second from {result.worst_area_at:.2f} s)")
        return 1
    if result.over_area:
        print(f"over the limit: {100 * result.worst_share:.1f}% of the blocks flash more than {flash.LIMIT:g} times in the second from {result.worst_share_at:.2f} s, which breaks the share rule")
        return 1
    print(f"within the limit: no quarter of a window flashes more than {flash.LIMIT:g} times in a second, and the share rule is kept")
    return 0


def _db(level: float) -> str:
    return f"{20 * math.log10(level):.2f} dB" if level > 0 else "-inf dB"


def _largest(values: np.ndarray) -> float:
    return float(values.max()) if values.size else 0.0


def _measure(label: str, path: str, sound: io.SoundClip) -> tuple[float, float, float, float, float]:
    """Prints a file's sound as the guard measures it, and returns its loudest window, loudest single channel,
    largest sample, and the loudest 0.4-second and 8-second level of its high band, one channel."""
    samples, rate = sound.samples, sound.rate
    window, single = _largest(window_levels(samples, rate)), _largest(channel_levels(samples, rate))
    peak = _largest(np.abs(samples))
    band, held = tone_levels(samples, rate)
    print(f"{label} {path}: {rate} Hz, {samples.shape[1]} channels, {len(samples) / rate:.3f} s")
    print(f"  largest sample {peak:.6f} ({_db(peak)})")
    print(f"  loudest window of 0.4 s, all channels together: {window:.6f} ({_db(window)})")
    print(f"  loudest window of 0.4 s, one channel: {single:.6f} ({_db(single)})")
    print(f"  high band over {TONE_CORNER:.0f} Hz, one channel: loudest 0.4 s {band:.6f} ({_db(band)}), loudest 8 s {held:.6f} ({_db(held)})")
    return window, single, peak, band, held


# What the 24-bit rounding of a written file can add to a level, and nothing else: 0.01 dB.
ROUNDING = 10 ** (0.01 / 20)


def _loudness(args) -> int:
    io.check_ffmpeg()
    found = {}
    for label, path in (("file", args.file), ("input", args.against)):
        found[label] = io.probe_sounds(path)
        if not found[label]:
            raise ValueError(f"{path} has no sound to measure")
    # Every sound stream of the file is measured, and the input's first (the one `sensorium render` changes). A stream of
    # more than two channels is refused, as `render` refuses it.
    for label, path in (("file", args.file), ("input", args.against)):
        for number, info in enumerate(found[label][: None if label == "file" else 1]):
            if info.channels > 2:
                raise ValueError(f"measuring sound with more than two channels is not built yet ({path}, sound stream {number} has {info.channels})")
    original = io.read_sound(args.against)
    files = [io.read_sound(args.file, number) for number in range(len(found["file"]))]
    # The input is cut to the length of the file's picture, as `sensorium render` cuts it before it takes the caps, at the
    # input's own rate. A file with no picture is cut to the length of its own first sound stream.
    try:
        length = io.picture_samples(io.count_video_frames(args.file), io.probe_video(args.file).fps, original.rate)
    except ValueError:
        length = int(len(files[0].samples) / files[0].rate * original.rate)
    cut = io.SoundClip(original.samples[:length], original.rate)
    if args.level:
        levelled, gain = level(cut.samples, cut.rate)
        cut = io.SoundClip(levelled, cut.rate)
        print(f"the input is levelled as `sensorium render --level` levels it: raised by {20 * math.log10(gain):.2f} dB")
    limits = caps(cut.samples, cut.rate)
    _measure("input, levelled" if args.level else "input", args.against, cut)
    print(f"the caps of the input: level {limits.cap:.6f} ({_db(limits.cap)}), one channel {limits.channel_cap:.6f} ({_db(limits.channel_cap)}), "
          f"largest sample {limits.ceiling:.6f} ({_db(limits.ceiling)}), high band over 0.4 s {limits.tone_cap:.6f} ({_db(limits.tone_cap)}), "
          f"high band over 8 s {limits.held_cap:.6f} ({_db(limits.held_cap)})")
    over = []
    for number, written in enumerate(files):
        window, single, peak, band, held = _measure(f"file (sound stream {number})" if len(files) > 1 else "file", args.file, written)
        where = f"sound stream {number}: " if len(files) > 1 else ""
        if peak <= limits.ceiling:
            print(f"{where}the largest sample of the file is within the ceiling")
        else:
            print(f"{where}the largest sample of the file is {_db(peak / limits.ceiling)[:-3]} dB over the ceiling; this does not fail the check, "
                  "since a lossy file can decode above the samples it was made from")
        if window > limits.cap * ROUNDING:
            over.append(f"{where}the loudest window of the file is {_db(window / limits.cap)[:-3]} dB over the cap")
        if single > limits.channel_cap * ROUNDING:
            over.append(f"{where}the loudest single channel of the file is {_db(single / limits.channel_cap)[:-3]} dB over the channel cap")
        if band > limits.tone_cap * ROUNDING:
            over.append(f"{where}the loudest 0.4 s of the file's high band is {_db(band / limits.tone_cap)[:-3]} dB over the tone cap")
        if held > limits.held_cap * ROUNDING:
            over.append(f"{where}the loudest 8 s of the file's high band is {_db(held / limits.held_cap)[:-3]} dB over the held cap")
    for line in over:
        print(line)
    if over:
        return 1
    print("within the caps of the input (0.01 dB allowed for the rounding to 24 bits)")
    return 0


def _inspect(args) -> int:
    at = None
    if args.at is not None:
        try:
            at = [float(part) for part in args.at.split(",") if part.strip()]
        except ValueError:
            raise ValueError(f"--at takes times in seconds separated by commas, like 2,6,10; got {args.at!r}") from None
        if len(at) > 8 or any(t < 0 for t in at):
            raise ValueError("--at takes at least one and at most eight times, none under 0")
    facts = sheet.analyse(args.path, args.against, at, args.fps)
    picture, size, colours = sheet.write(facts, args.label or "", args.output)
    for line in sheet.lines(facts):
        print(line)
    if colours:
        print(f"{sheet.reduced_line(colours)} For the frames in full colour, give -o a name ending in .jpg.")
    print(f"written to {args.output} ({picture.width} by {picture.height}, {size} bytes)")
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
            "are each counted, and the worst window's flashes a second are printed. A window is 6 by 6 blocks of an 18 by 32 grid, "
            "at every position, and its flashes are those of its 9th most-flashing block: at least a quarter of it flashes that "
            "often (the area of WCAG 2.2's general flash threshold, for a frame that fills the screen). The clip is written beside its name "
            "first (NAME.uncounted.mp4, or NAME.uncounted for a folder) and moved to its name when counted. If a window of the output flashes more than 3 times a second "
            "and the effects made the worst window flash more than the input's did, or a quarter of all the blocks or "
            "more flash more than 3 times in a second (the share rule) and that share is larger than the input's, the command prints "
            "one warning line with the count; the clip is written under the name asked for all the same, and the command ends with status 0. "
            "A folder of frames is not written into a folder that holds anything, nor over a file: the command ends with "
            "status 2 before it reads anything. "
            "What is counted is the frames the render made, not the encoded file, so `sensorium flash FILE` on the "
            "written file can differ a little. A video's sound is carried to a video output unchanged, unless the profile's "
            "`sound` list changes it at this intensity (eleven sound effects are built, `auditory-suppression`, `auditory-distortion`, `auditory-hallucination`, `tinnitus`, `knocks`, `heartbeat`, `auditory-misinterpretation`, `auditory-enhancement`, `orbit`, `pulse` and `static`; `orbit` and `static` make a mono sound two-channel; the page's five drafts under `web/profiles/` use some of them). Changed sound "
            "goes through the loudness guard, which no option switches off, and is written as FLAC in .mkv, AAC in .mp4 and .mov, "
            "and Opus in .webm. " + LOSSY_NOTE + " Measure a written file with `sensorium loudness FILE --against INPUT`. "
            "With --level the sound is levelled first (one gain for the clip, never down) and the guard's caps are the levelled "
            "sound's; it is then written as changed sound at any intensity. "
            "Changed sound is not built yet for more than two channels, a clip longer than 360 seconds, a changed --fps or a folder of frames."
        ),
    )
    r.add_argument("input", help="a picture, a folder of PNG frames, or a video file (.mp4 .mov .mkv .webm)")
    r.add_argument("-o", "--output", required=True, help="the picture to write, the folder for the frames, or a video file to write (.mp4 .mov .mkv .webm; .webm is VP9, the others H.264)")
    r.add_argument("-p", "--profile", required=True, help="a profile file")
    r.add_argument("-i", "--intensity", type=float, required=True, help="0 (unchanged) to 1 (the profile's strongest)")
    r.add_argument("--seed", type=int, default=0, help="the same seed gives the same pixels (default 0)")
    r.add_argument("--fps", type=float, help="frames a second; needed for a folder of frames, and overrides the rate of a video file")
    r.add_argument("--no-sound", action="store_true", help="drop the sound of a video file instead of carrying it to the output")
    r.add_argument("--level", action="store_true", help="level the video's sound before the effects: one gain for the whole clip that brings it to -23 dB of full scale, its largest sample to at most -1 dB, by at most +24 dB, and never down; the loudness guard's caps are then the levelled sound's. Off by default, so that intensity 0 is the input (AU-16)")
    r.add_argument("--rise", type=float, default=0.0, metavar="SECONDS", help="climb from intensity 0 to the intensity over this many seconds (a clip only; default 0, no rise)")
    r.add_argument("--fall", type=float, default=0.0, metavar="SECONDS", help="come down from the intensity to 0 over the clip's last this many seconds, by the curve of --rise run backwards; where a rise and a fall overlap a frame takes the lower (a clip only; default 0, no fall)")
    r.add_argument("--allow-flicker", action="store_true", help="no longer needed, and ignored: a clip is written under the name asked for, with a warning over the limit")
    r.set_defaults(run=_render)

    e = commands.add_parser("effects", help="list the effects and their parameters")
    e.add_argument("--json", action="store_true", help="print the list as JSON, as web/effects.json holds it")
    e.add_argument("--sound", action="store_true", help="list the sound effects instead (eleven are built, auditory-distortion, auditory-enhancement, auditory-hallucination, auditory-misinterpretation, auditory-suppression, heartbeat, knocks, orbit, pulse, static and tinnitus); with --json, as a list of name, summary, built_to and params. They are never in web/effects.json")
    e.add_argument("-o", "--output", metavar="FILE", help="write the output to FILE in UTF-8 with LF line endings instead of printing it")
    e.set_defaults(run=_effects)

    c = commands.add_parser("check", help="check that profile files hold their shape")
    c.add_argument("profiles", nargs="+")
    c.set_defaults(run=_check)

    s = commands.add_parser("synth", help="write one of the synthetic test pictures or clips")
    s.add_argument("name", choices=[*synth.PICTURES, *synth.CLIPS])
    s.add_argument("output", help="the picture to write, or the folder for a clip's frames")
    s.set_defaults(run=_synth)

    f = commands.add_parser("flash", help="count the flashing in a video file or a folder of PNG frames; ends with status 1 if a quarter of any window of 6 by 6 blocks (of 18 by 32) flashes more than 3 times in a second, or a quarter of all the blocks do")
    f.add_argument("path", help="a video file (.mp4 .mov .mkv .webm) or a folder of PNG frames")
    f.add_argument("--fps", type=float, help="frames a second; needed for a folder of frames, and not taken for a video file")
    f.set_defaults(run=_flash)

    ins = commands.add_parser(
        "inspect",
        help="write one PNG sheet that shows a render beside its input: frames, spectrograms, levels and the flash count",
        description=(
            "Write a sheet for a reader who cannot play the clip. PATH is the render (a video file, or a folder of PNG frames with --fps) and --against "
            "the input it was made from. Top to bottom: frames of the input over the same moments of the output (at 320 pixels wide, six evenly "
            "spaced or those of --at), the spectrograms of their sound (log frequency, 46 ms windows, one scale from -90 to -10 dB), the level of both "
            "sounds in 0.4 s windows with the input's caps, and one line of figures for each clip. The figures are those of `sensorium loudness` and "
            "`sensorium flash`. A clip with no sound gets the frames and the flash line only. Nothing is played or changed."
        ),
    )
    ins.add_argument("path", help="the render: a video file or a folder of PNG frames")
    ins.add_argument("--against", required=True, help="the input it was made from: a video file or a folder of PNG frames")
    ins.add_argument("-o", "--output", required=True, help="the PNG to write")
    ins.add_argument("--at", help="times in seconds to show, separated by commas (at most eight); default six evenly spaced")
    ins.add_argument("--fps", type=float, help="frames a second; needed for folders of frames")
    ins.add_argument("--label", help="words for the sheet's title, such as the profile and intensity the render was made with")
    ins.set_defaults(run=_inspect)

    ld = commands.add_parser(
        "loudness",
        help="measure the sound of a written video against the video it was made from; ends with status 1 if it is louder than the guard allows",
        description=(
            "Measure the sound of FILE as the loudness guard measures it, against the caps worked out from the sound of INPUT "
            "(cut to the length of FILE's picture): no 0.4 seconds of all channels together louder than the loudest of the input, "
            "none of one channel louder than the input's loudest channel, and no 0.4 seconds or 8 seconds of the high band over "
            "1250 Hz, one channel, over the input's tone cap or held cap (`sensorium/sound/guard.py`, \"The tone step\"), "
            "with 0.01 dB allowed for the rounding to 24 bits. "
            "The largest sample is reported and does not fail the check. Nothing is played."
        ),
    )
    ld.add_argument("file", help="the written video file (.mp4 .mov .mkv .webm)")
    ld.add_argument("--against", required=True, metavar="INPUT", help="the video file FILE was made from")
    ld.add_argument("--level", action="store_true", help="measure against the caps of the levelled input, for a file `sensorium render --level` wrote")
    ld.set_defaults(run=_loudness)

    args = parser.parse_args(argv)
    try:
        return args.run(args)
    except (ProfileError, io.FfmpegMissing, ValueError, OSError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
