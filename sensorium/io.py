"""Reading and writing pictures and clips. A clip is a folder of PNG frames or a video file.

Video goes through `ffmpeg` and `ffprobe` run as child processes, with raw frames on a pipe, so a clip is never
held in memory whole and no Python package is needed. Sound is dropped.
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
class VideoWritten:
    frames: int
    width: int  # as written, after padding
    height: int
    padded: bool  # the picture had an odd width or height and was padded by one pixel, which yuv420p needs


def _tool(name: str) -> str:
    found = shutil.which(name)
    if found is None:
        raise FfmpegMissing(f"{name} was not found on PATH. Video files need ffmpeg (which brings ffprobe) installed.")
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


def probe_video(path: str | Path) -> VideoInfo:
    """The size and frame rate of a video file's first picture stream, and whether it has sound."""
    if not Path(path).is_file():
        raise ValueError(f"no such video file: {path}")
    done = subprocess.run(
        [_tool("ffprobe"), "-v", "error", "-show_streams", "-of", "json", str(path)],
        capture_output=True, text=True,
    )
    if done.returncode != 0:
        raise ValueError(f"ffprobe could not read {path}: {done.stderr.strip() or 'no reason given'}")
    streams = json.loads(done.stdout).get("streams", [])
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


def write_video(path: str | Path, frames: Iterable[np.ndarray], fps: float) -> VideoWritten:
    """Write frames as a video file: H.264 in yuv420p, which ordinary players open. A `.webm` file cannot hold
    H.264, so it gets VP9 in the same pixel format. yuv420p needs an even width and height, so an odd one is
    padded by one pixel (the last row or column repeated) and `padded` says so. No sound is written."""
    path = Path(path)
    if not fps > 0:
        raise ValueError(f"fps must be above 0, not {fps}")
    rate = Fraction(fps).limit_denominator(100000)
    if path.suffix.lower() == ".webm":
        codec = ["-c:v", "libvpx-vp9", "-crf", "20", "-b:v", "0"]
    else:
        codec = ["-c:v", "libx264", "-crf", "16", "-preset", "medium"]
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
                        "-i", "-", "-an",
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
    return VideoWritten(count, shape[1] + shape[1] % 2, shape[0] + shape[0] % 2, bool(shape[0] % 2 or shape[1] % 2))
