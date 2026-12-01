"""Reading and writing pictures and clips. A clip is a folder of PNG frames or a video file.

Video goes through `ffmpeg` and `ffprobe` run as child processes, with raw frames on a pipe, so a clip is never
held in memory whole and no Python package is needed. Sound is never read into Python: `write_video` asks the
`ffmpeg` that writes the output to take it straight from another file.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path

import numpy as np
from PIL import Image


def read_image(path: str | Path) -> np.ndarray:
    """A picture as uint8 sRGB, height by width by 3. Transparency is dropped; 16-bit pictures become 8-bit."""
    with Image.open(path) as image:
        return np.asarray(image.convert("RGB"), dtype=np.uint8)


def write_image(path: str | Path, frame: np.ndarray) -> None:
    Image.fromarray(frame, "RGB").save(path)


def frame_paths(folder: str | Path) -> list[Path]:
    """A clip's frames: the folder's PNG files in name order."""
    return sorted(Path(folder).glob("*.png"))


def read_frames(paths: Iterable[Path]) -> Iterator[np.ndarray]:
    for path in paths:
        yield read_image(path)


VIDEO_EXTENSIONS = (".mp4", ".mov", ".mkv", ".webm")


def is_video_path(path: str | Path) -> bool:
    """True for a name with a video extension. Whether the file exists is a different question."""
    return Path(path).suffix.lower() in VIDEO_EXTENSIONS


class FfmpegMissing(RuntimeError):
    """`ffmpeg` or `ffprobe` is not on PATH."""


@dataclass(frozen=True)
class VideoInfo:
    width: int
    height: int
    fps: float
    has_sound: bool


@dataclass(frozen=True)
class SoundInfo:
    """The first sound stream of a file."""
    codec: str
    sample_rate: int
    channels: int


@dataclass(frozen=True)
class SoundWritten:
    """What became of the sound in a written video: copied as it was, or encoded again as `codec`."""
    copied: bool
    codec: str  # the codec of the sound in the output
    source_codec: str  # the codec of the sound in the file it was taken from


@dataclass(frozen=True)
class VideoWritten:
    frames: int
    width: int  # as written, after padding
    height: int
    padded: bool  # the picture had an odd width or height and was padded by one pixel, which yuv420p needs
    sound: SoundWritten | None = None  # None when the video has no sound


def _tool(name: str) -> str:
    found = shutil.which(name)
    if found is None:
        raise FfmpegMissing(f"{name} was not found on PATH. Install ffmpeg to read or write video files.")
    return found


def check_ffmpeg() -> None:
    """Raise FfmpegMissing, naming the tool, unless both ffmpeg and ffprobe can be found."""
    _tool("ffmpeg")
    _tool("ffprobe")


def _fraction(text: str) -> Fraction | None:
    try:
        value = Fraction(text)
    except (ValueError, ZeroDivisionError):
        return None
    return value if value > 0 else None


def _streams(path: str | Path) -> list[dict]:
    if not Path(path).is_file():
        raise ValueError(f"no such video file: {path}")
    done = subprocess.run(
        [_tool("ffprobe"), "-v", "error", "-show_streams", "-of", "json", str(path)],
        capture_output=True, text=True,
    )
    if done.returncode != 0:
        raise ValueError(f"ffprobe could not read {path}: {done.stderr.strip() or 'no reason given'}")
    return json.loads(done.stdout).get("streams", [])


def probe_sound(path: str | Path) -> SoundInfo | None:
    """The codec, sample rate and channel count of a file's first sound stream, or None if it has none."""
    for stream in _streams(path):
        if stream.get("codec_type") == "audio":
            return SoundInfo(str(stream.get("codec_name", "unknown")), int(stream.get("sample_rate") or 0),
                             int(stream.get("channels") or 0))
    return None


def count_video_frames(path: str | Path) -> int:
    """How many pictures a video file's first picture stream holds, counted from its packets without decoding
    them (one packet is one picture in the files `ffmpeg` writes). It says how long the picture is, so that the
    sound can be cut to fit."""
    if not Path(path).is_file():
        raise ValueError(f"no such video file: {path}")
    done = subprocess.run(
        [_tool("ffprobe"), "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries",
         "stream=nb_read_packets", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True,
    )
    try:
        return int(done.stdout.strip().rstrip(","))
    except ValueError:
        raise ValueError(f"ffprobe could not count the pictures in {path}: {done.stderr.strip() or 'no reason given'}") from None


def probe_video(path: str | Path) -> VideoInfo:
    """The size and frame rate of a video file's first picture stream, and whether it has sound."""
    streams = _streams(path)
    pictures = [s for s in streams if s.get("codec_type") == "video" and s.get("disposition", {}).get("attached_pic") != 1]
    if not pictures:
        raise ValueError(f"{path} has no video stream")
    stream = pictures[0]
    fps = _fraction(stream.get("avg_frame_rate", "")) or _fraction(stream.get("r_frame_rate", ""))
    if fps is None:
        raise ValueError(f"{path}: the frame rate could not be read; give one with --fps")
    width, height = int(stream["width"]), int(stream["height"])
    # ffmpeg turns a clip filmed sideways upright when it decodes, so its frames have the turned size.
    turns = [d["rotation"] for d in stream.get("side_data_list", []) if "rotation" in d]
    if turns and round(abs(float(turns[0])) / 90) % 2 == 1:
        width, height = height, width
    return VideoInfo(width, height, float(fps), any(s.get("codec_type") == "audio" for s in streams))


def _stop(process: subprocess.Popen) -> None:
    if process.poll() is None:
        process.kill()
    process.wait()


def _error_text(log) -> str:
    log.seek(0)
    lines = log.read().decode("utf8", "replace").strip().splitlines()
    return lines[-1] if lines else "no reason given"


def read_video(path: str | Path, info: VideoInfo | None = None) -> Iterator[np.ndarray]:
    """A video file's frames one at a time as uint8 RGB, height by width by 3. Sound is dropped."""
    info = info or probe_video(path)
    size = info.width * info.height * 3
    command = [_tool("ffmpeg"), "-v", "error", "-nostdin", "-i", str(path), "-map", "0:v:0",
               "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    with tempfile.TemporaryFile() as log:
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=log)
        try:
            while True:
                data = process.stdout.read(size)
                if len(data) < size:
                    break
                yield np.frombuffer(data, dtype=np.uint8).reshape(info.height, info.width, 3)
            if process.wait() != 0 or data:
                raise ValueError(f"ffmpeg could not read all of {path}: {_error_text(log)}")
        finally:
            _stop(process)


# Which sound codecs each output type can hold, so that the sound can be copied as it is. A codec not listed for
# the type is encoded again: as Opus for `.webm` (which holds only Opus and Vorbis), as AAC for the others. The
# lists name what each type's own standard holds and what `ffmpeg` writes without a flag that marks it
# experimental, so a player that opens the type opens the sound. Tried with `ffmpeg` 6.1.1 (tests/test_sound.py
# runs the AAC rows, and CI runs them on 8.0.1).
#
#   type    copied as it is                                                     encoded again as
#   .mp4    aac mp3 ac3 eac3 alac opus flac                                     AAC
#   .mov    aac mp3 ac3 eac3 alac pcm_s16le pcm_s16be pcm_s24le pcm_s24be      AAC
#   .mkv    aac mp3 ac3 eac3 alac opus vorbis flac dts truehd                   AAC
#           pcm_s16le pcm_s16be pcm_s24le pcm_s24be pcm_s32le pcm_f32le
#   .webm   opus vorbis                                                         Opus
SOUND_COPIED = {
    ".mp4": frozenset("aac mp3 ac3 eac3 alac opus flac".split()),
    ".mov": frozenset("aac mp3 ac3 eac3 alac pcm_s16le pcm_s16be pcm_s24le pcm_s24be".split()),
    ".mkv": frozenset("aac mp3 ac3 eac3 alac opus vorbis flac dts truehd pcm_s16le pcm_s16be pcm_s24le pcm_s24be pcm_s32le pcm_f32le".split()),
    ".webm": frozenset("opus vorbis".split()),
}
SOUND_ENCODED = {  # per type: the codec's name as ffprobe says it, and the ffmpeg options that encode it
    ".webm": ("opus", ["-c:a", "libopus", "-b:a", "128k"]),
    "other": ("aac", ["-c:a", "aac", "-b:a", "192k"]),
}


def sound_plan(source_codec: str, suffix: str) -> tuple[SoundWritten, list[str]]:
    """What happens to a sound stream of `source_codec` written into a file ending in `suffix`, and the ffmpeg
    options for it. Copying is chosen whenever the type can hold the codec."""
    suffix = suffix.lower()
    if source_codec in SOUND_COPIED.get(suffix, SOUND_COPIED[".mp4"]):
        return SoundWritten(True, source_codec, source_codec), ["-c:a", "copy"]
    codec, options = SOUND_ENCODED.get(suffix, SOUND_ENCODED["other"])
    return SoundWritten(False, codec, source_codec), options


def write_video(path: str | Path, frames: Iterable[np.ndarray], fps: float, sound_from: str | Path | None = None,
                frame_count: int | None = None) -> VideoWritten:
    """Write frames as a video file: H.264 in yuv420p, which ordinary players open. A `.webm` file cannot hold
    H.264, so it gets VP9 in the same pixel format. yuv420p needs an even width and height, so an odd one is
    padded by one pixel (the last row or column repeated) and `padded` says so.

    Sound: `sound_from` is a file whose first sound stream goes beside the new picture, and `None` writes no
    sound. The same `ffmpeg` that writes the output reads the sound from that file, so it does not pass through
    Python. The stream is copied without decoding where the output's type can hold its codec (`SOUND_COPIED`
    above) and encoded again where it cannot, and `sound` in the result says which. A `sound_from` with no sound
    writes none. The sound is cut at the end of the picture, to the packet: its length limit is `frame_count`
    frames at `fps`, and `frame_count` is taken from `len(frames)` when `frames` has one and is needed
    otherwise. A sound shorter than the picture is left as it is."""
    path = Path(path)
    if not fps > 0:
        raise ValueError(f"fps must be above 0, not {fps}")
    rate = Fraction(fps).limit_denominator(100000)
    if path.suffix.lower() == ".webm":
        codec = ["-c:v", "libvpx-vp9", "-crf", "20", "-b:v", "0"]
    else:
        codec = ["-c:v", "libx264", "-crf", "16", "-preset", "medium"]
    sound, sound_input, sound_options = None, [], ["-an"]
    found = None if sound_from is None else probe_sound(sound_from)
    if found is not None:
        if frame_count is None:
            try:
                frame_count = len(frames)
            except TypeError:
                raise ValueError("frame_count is needed to cut the sound to the picture when frames has no length") from None
        sound, options = sound_plan(found.codec, path.suffix)
        seconds = float(Fraction(frame_count) / rate)
        sound_input = ["-t", f"{seconds:.6f}", "-i", str(sound_from)]  # -t before -i cuts what is read from that file
        sound_options = ["-map", "0:v:0", "-map", "1:a:0", *options]
    count, shape, process = 0, None, None
    with tempfile.TemporaryFile() as log:
        try:
            for frame in frames:
                frame = np.asarray(frame)
                if frame.dtype != np.uint8 or frame.ndim != 3 or frame.shape[2] != 3:
                    raise ValueError(f"frame {count}: expected uint8, height by width by 3, got {frame.dtype} {frame.shape}")
                if shape is None:
                    shape = frame.shape[:2]
                    size = f"{shape[1] + shape[1] % 2}x{shape[0] + shape[0] % 2}"
                    command = [
                        _tool("ffmpeg"), "-v", "error", "-nostdin", "-y",
                        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", size, "-framerate", f"{rate.numerator}/{rate.denominator}",
                        "-i", "-", *sound_input, *sound_options,
                        # A player takes an untagged picture to be BT.709 above a certain size, so say it is.
                        "-vf", "scale=out_color_matrix=bt709:out_range=tv", *codec, "-pix_fmt", "yuv420p",
                        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                        str(path),
                    ]
                    process = subprocess.Popen(command, stdin=subprocess.PIPE, stderr=log)
                elif frame.shape[:2] != shape:
                    raise ValueError(f"frame {count} is {frame.shape[1]} by {frame.shape[0]}; the first was {shape[1]} by {shape[0]}")
                if shape[0] % 2 or shape[1] % 2:
                    frame = np.pad(frame, ((0, shape[0] % 2), (0, shape[1] % 2), (0, 0)), mode="edge")
                try:
                    process.stdin.write(np.ascontiguousarray(frame).data)
                except BrokenPipeError:
                    raise ValueError(f"ffmpeg stopped while writing {path}: {_error_text(log)}") from None
                count += 1
            if process is None:
                raise ValueError("no frames to write")
            process.stdin.close()
            if process.wait() != 0:
                raise ValueError(f"ffmpeg could not write {path}: {_error_text(log)}")
        finally:
            if process is not None:
                try:
                    process.stdin.close()
                except (BrokenPipeError, OSError):
                    pass
                _stop(process)
    return VideoWritten(count, shape[1] + shape[1] % 2, shape[0] + shape[0] % 2, bool(shape[0] % 2 or shape[1] % 2), sound)
