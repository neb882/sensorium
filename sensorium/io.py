"""Reading and writing pictures and clips. A clip is a folder of PNG frames or a video file.

Video goes through `ffmpeg` and `ffprobe` run as child processes, with raw frames on a pipe, so a clip is never
held in memory whole and no Python package is needed. Sound that nothing changes is never read into Python:
`write_video` asks the `ffmpeg` that writes the output to take it straight from another file. Sound that
sensorium changes is read whole by `read_sound` and written by `write_video` from samples (`sound_samples`).
"""

from __future__ import annotations

import contextlib
import json
import math
import shutil
import subprocess
import tempfile
import wave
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
    """A video file's first picture stream. `fps` is the rate its frames are read at: the file's average rate
    (`avg_frame_rate`), or `r_frame_rate` where there is no average. `nominal_fps` is `r_frame_rate`, the rate the
    file says it has, or 0 where it gives none. The two differ when the frames are not evenly spaced, as in many
    phone recordings."""
    width: int
    height: int
    fps: float
    has_sound: bool
    nominal_fps: float = 0.0

    @property
    def uneven(self) -> bool:
        """True when the average rate differs from the nominal one by more than a part in a thousand: the frames
        are not evenly spaced. Not seen in `.mkv` and `.webm` files, where ffprobe gives the nominal rate as the
        average whether or not the frames are even."""
        return self.nominal_fps > 0 and abs(self.fps - self.nominal_fps) > 1e-3 * self.nominal_fps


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
    source_codec: str  # the codec of the sound in the file it was taken from, or "samples" for sound sensorium changed
    changed: bool = False  # sensorium changed the sound and wrote it from samples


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


def _first_sound(streams: list[dict]) -> dict | None:
    return next((s for s in streams if s.get("codec_type") == "audio"), None)


def _sound_info(stream: dict) -> SoundInfo:
    return SoundInfo(str(stream.get("codec_name", "unknown")), int(stream.get("sample_rate") or 0), int(stream.get("channels") or 0))


def probe_sounds(path: str | Path) -> list[SoundInfo]:
    """Every sound stream of a file, in order. An empty list if it has none."""
    return [_sound_info(s) for s in _streams(path) if s.get("codec_type") == "audio"]


def probe_sound(path: str | Path) -> SoundInfo | None:
    """The codec, sample rate and channel count of a file's first sound stream, or None if it has none."""
    stream = _first_sound(_streams(path))
    return None if stream is None else _sound_info(stream)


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
    nominal = _fraction(stream.get("r_frame_rate", ""))
    fps = _fraction(stream.get("avg_frame_rate", "")) or nominal
    if fps is None:
        raise ValueError(f"{path}: the frame rate could not be read; give one with --fps")
    width, height = int(stream["width"]), int(stream["height"])
    # ffmpeg turns a clip filmed sideways upright when it decodes, so its frames have the turned size.
    turns = [d["rotation"] for d in stream.get("side_data_list", []) if "rotation" in d]
    if turns and round(abs(float(turns[0])) / 90) % 2 == 1:
        width, height = height, width
    return VideoInfo(width, height, float(fps), any(s.get("codec_type") == "audio" for s in streams), float(nominal or 0))


def _stop(process: subprocess.Popen) -> None:
    if process.poll() is None:
        process.kill()
    process.wait()


def _error_text(log) -> str:
    log.seek(0)
    lines = log.read().decode("utf8", "replace").strip().splitlines()
    return lines[-1] if lines else "no reason given"


def read_video(path: str | Path, info: VideoInfo | None = None) -> Iterator[np.ndarray]:
    """A video file's frames one at a time as uint8 RGB, height by width by 3. Sound is dropped.

    The frames are read at `info.fps`, the file's average rate, through ffmpeg's `fps` filter with its default
    rounding: output frame `k` is the last frame of the file whose time is below `k + 0.5` steps of that rate.
    [Without the filter, ffmpeg gives the frames of a file whose frames are not evenly spaced at `r_frame_rate`,
    repeating frames to fill the gaps: a phone clip of 60 frames over 3.93 seconds came out as 118 frames, twice
    as long as its sound (IO-02).] A file whose frames are evenly spaced gives the same frames, bit for bit, as
    it did without the filter (`tests/test_variable_rate.py`)."""
    info = info or probe_video(path)
    size = info.width * info.height * 3
    rate = Fraction(info.fps).limit_denominator(100000)
    command = [_tool("ffmpeg"), "-v", "error", "-nostdin", "-i", str(path), "-map", "0:v:0",
               "-vf", f"fps={rate.numerator}/{rate.denominator}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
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


@dataclass(frozen=True)
class SoundClip:
    """A file's sound as sensorium holds it: float64, samples by channels, full scale at 1.0 (the form
    `sensorium.sound` works on), and its sample rate in Hz."""
    samples: np.ndarray
    rate: int


def _start(stream: dict | None) -> float:
    """A stream's `start_time` in seconds. A missing one, or one that is not a finite number, counts as 0."""
    try:
        value = float(stream.get("start_time"))
    except (AttributeError, TypeError, ValueError):
        return 0.0
    return value if math.isfinite(value) else 0.0


def read_sound(path: str | Path, stream: int = 0) -> SoundClip | None:
    """A file's first sound stream (or the sound stream numbered `stream`, from 0: `sensorium loudness` measures
    every one), decoded whole, or None if the file has no sound. A missing file is a
    `ValueError`, as for `probe_sound`.

    One `ffmpeg` call decodes the stream, with no `-ar` and no `-ac`, so the rate and the channels are the
    stream's own, and the samples are read from its output without a copy (so the array cannot be written
    into). That array is the timeline: the file's sound is decoded once and never read a second time for the same
    render. [A second read of a compressed file came out 25 milliseconds late (`docs/PIPELINE.md`, lessons).]

    A sound that starts after the picture keeps its place: `round(max(0, sound start - picture start) *
    rate)` samples of silence go in front, with the starts as `ffprobe` gives them (a file with no picture counts
    as a picture start of 0, and a start that is missing or not a number as 0). [A stream muxed 0.5 seconds late
    decodes with its first sound at sample 1, so it would play half a second early. The picture's start is taken
    off because some files start both late.] Not built yet: an encoder's lead-in is not allowed for. Measured
    once, a sound muxed 0.5 seconds late comes out 20 to 22 milliseconds early from AAC and 6 milliseconds early
    from Opus by this rule. Sound past the stream asked for is ignored."""
    streams = _streams(path)
    sounds = [s for s in streams if s.get("codec_type") == "audio"]
    if not sounds:
        return None
    if not 0 <= stream < len(sounds):
        raise ValueError(f"{path} has {len(sounds)} sound streams, so there is no sound stream {stream}")
    number, stream = stream, sounds[stream]
    info = _sound_info(stream)
    if info.sample_rate < 1 or info.channels < 1:
        raise ValueError(f"{path}: the sound's sample rate or channel count could not be read")
    done = subprocess.run(
        [_tool("ffmpeg"), "-v", "error", "-nostdin", "-i", str(path), "-map", f"0:a:{number}", "-f", "f64le", "-c:a", "pcm_f64le", "-"],
        capture_output=True,
    )
    if done.returncode != 0:
        lines = done.stderr.decode("utf8", "replace").strip().splitlines()
        raise ValueError(f"ffmpeg could not read the sound of {path}: {lines[-1] if lines else 'no reason given'}")
    width = 8 * info.channels
    if len(done.stdout) % width:
        raise ValueError(f"ffmpeg gave the sound of {path} as {len(done.stdout)} bytes, which is not a whole number of samples of {info.channels} channels")
    samples = np.frombuffer(done.stdout, dtype="<f8").reshape(-1, info.channels)
    pictures = [s for s in streams if s.get("codec_type") == "video" and s.get("disposition", {}).get("attached_pic") != 1]
    late = round(max(0.0, _start(stream) - _start(pictures[0] if pictures else None)) * info.sample_rate)
    if late:
        samples = np.concatenate([np.zeros((late, info.channels)), samples])
    return SoundClip(samples, info.sample_rate)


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


# Changed sound is always encoded, and by type. The samples become 24-bit whole numbers once, in `_write_wav`.
# Lossy types are written 0.25 dB down (`LOSSY_MARGIN`).
#
#   type    changed sound is written as    ffmpeg options            loses anything
#   .mkv    FLAC, 24 bits                  -c:a flac                 no (measured exact, once)
#   .mp4    AAC                            -c:a aac -b:a 192k        yes
#   .mov    AAC                            -c:a aac -b:a 192k        yes
#   .webm   Opus                           -c:a libopus -b:a 128k    yes, and the rate becomes 48000
SOUND_CHANGED = {  # per type: the codec as ffprobe names it, the ffmpeg options that encode it, and whether it loses anything
    ".mkv": ("flac", ["-c:a", "flac"], False),
    ".mp4": ("aac", ["-c:a", "aac", "-b:a", "192k"], True),
    ".mov": ("aac", ["-c:a", "aac", "-b:a", "192k"], True),
    ".webm": ("opus", ["-c:a", "libopus", "-b:a", "128k"], True),
}
# 0.25 dB down. The guard holds changed sound to the input's own loudest moment with nothing to spare, and AAC and
# Opus do not read back exactly. Measured once (a planning trial of 2026-12-02, 60 sounds at two rates, with one
# and two channels, 180 files, one machine and one ffmpeg): without a margin the loudest 0.4 seconds came back up
# to 0.107 dB over what was written from AAC and 0.038 dB from Opus. With 0.25 dB taken off first, every file came
# back at least 0.164 dB under. Its standing is "measured, once".
LOSSY_MARGIN = 10 ** (-0.25 / 20)
FULL_24 = 8388607.0  # the largest 24-bit whole number; ffmpeg reads one back as the number over 8388608
WAV_CHUNK = 1 << 16  # rows of samples turned into 24-bit numbers at once, so that no second copy of the sound is made


def picture_samples(frame_count: int, fps: float, rate: int) -> int:
    """How many samples of sound fit under `frame_count` pictures at `fps`: the sound is cut at the picture's end."""
    return int(Fraction(frame_count) / Fraction(fps).limit_denominator(100000) * rate)


def _checked_sound(samples, rate) -> np.ndarray:
    if rate is None:
        raise ValueError("sound_samples needs sample_rate")
    if isinstance(rate, bool) or not isinstance(rate, (int, np.integer)) or rate < 1:
        raise ValueError(f"the sample rate is a whole number of hertz from 1 up, not {rate!r}")
    samples = np.asarray(samples)
    if samples.dtype != np.float64 or samples.ndim != 2 or samples.shape[1] < 1:
        raise ValueError(f"sound_samples must be float64, samples by channels, with at least one channel; got {samples.dtype} {samples.shape}")
    for start in range(0, len(samples), WAV_CHUNK):
        if not np.isfinite(samples[start : start + WAV_CHUNK]).all():
            raise ValueError("sound_samples holds a sample that is not a finite number")
    return samples


def _write_wav(path: Path, samples: np.ndarray, rate: int, scale: float) -> None:
    """A 24-bit WAV file of `samples` times `scale`, held to full scale and rounded to whole numbers. This is the
    one place a sound is held to the range."""
    with wave.open(str(path), "wb") as out:
        out.setnchannels(samples.shape[1])
        out.setsampwidth(3)
        out.setframerate(int(rate))
        for start in range(0, len(samples), WAV_CHUNK):
            part = np.rint(np.clip(samples[start : start + WAV_CHUNK] * scale, -1.0, 1.0) * FULL_24).astype("<i4")
            out.writeframes(part.reshape(-1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes())


def sound_plan(source_codec: str, suffix: str) -> tuple[SoundWritten, list[str]]:
    """What happens to a sound stream of `source_codec` written into a file ending in `suffix`, and the ffmpeg
    options for it. Copying is chosen whenever the type can hold the codec."""
    suffix = suffix.lower()
    if source_codec in SOUND_COPIED.get(suffix, SOUND_COPIED[".mp4"]):
        return SoundWritten(True, source_codec, source_codec), ["-c:a", "copy"]
    codec, options = SOUND_ENCODED.get(suffix, SOUND_ENCODED["other"])
    return SoundWritten(False, codec, source_codec), options


def write_video(path: str | Path, frames: Iterable[np.ndarray], fps: float, sound_from: str | Path | None = None,
                frame_count: int | None = None, *, sound_samples: np.ndarray | None = None,
                sample_rate: int | None = None) -> VideoWritten:
    """Write frames as a video file: H.264 in yuv420p, which ordinary players open. A `.webm` file cannot hold
    H.264, so it gets VP9 in the same pixel format. yuv420p needs an even width and height, so an odd one is
    padded by one pixel (the last row or column repeated) and `padded` says so.

    Sound: `sound_from` is a file whose first sound stream goes beside the new picture, and `None` writes no
    sound. The same `ffmpeg` that writes the output reads the sound from that file, so it does not pass through
    Python. The stream is copied without decoding where the output's type can hold its codec (`SOUND_COPIED`
    above) and encoded again where it cannot, and `sound` in the result says which. A `sound_from` with no sound
    writes none. The sound is cut at the end of the picture, to the packet: its length limit is `frame_count`
    frames at `fps`, and `frame_count` is taken from `len(frames)` when `frames` has one and is needed
    otherwise. A sound shorter than the picture is left as it is.

    `sound_samples` is sound that sensorium has changed (float64, samples by channels, full scale at 1.0), with
    `sample_rate` in Hz. It is always encoded, as `SOUND_CHANGED` says by type, and the result's `sound` is
    `SoundWritten(False, codec, "samples", changed=True)`. It is cut to the picture as `sound_from` is, to
    `picture_samples` samples. Lossy types get the samples times `LOSSY_MARGIN`. The samples go to `ffmpeg` as a
    24-bit WAV file in a temporary folder, removed whether or not the write succeeds. Giving both `sound_from`
    and `sound_samples`, samples without a rate, or samples that are not float64 samples by channels, finite,
    and not empty, is a `ValueError` raised before anything is written."""
    path = Path(path)
    if not fps > 0:
        raise ValueError(f"fps must be above 0, not {fps}")
    if sound_samples is not None:
        if sound_from is not None:
            raise ValueError("give sound_from or sound_samples, not both")
        sound_samples = _checked_sound(sound_samples, sample_rate)
        if not len(sound_samples):
            raise ValueError("sound_samples holds no samples")
    rate = Fraction(fps).limit_denominator(100000)
    if path.suffix.lower() == ".webm":
        codec = ["-c:v", "libvpx-vp9", "-crf", "20", "-b:v", "0"]
    else:
        codec = ["-c:v", "libx264", "-crf", "16", "-preset", "medium"]
    sound, sound_input, sound_options = None, [], ["-an"]
    found = None if sound_from is None else probe_sound(sound_from)
    if frame_count is None and (found is not None or sound_samples is not None):
        try:
            frame_count = len(frames)
        except TypeError:
            raise ValueError("frame_count is needed to cut the sound to the picture when frames has no length") from None
    scale = 1.0
    if sound_samples is not None:
        codec_name, options, lossy = SOUND_CHANGED.get(path.suffix.lower(), SOUND_CHANGED[".mp4"])
        scale = LOSSY_MARGIN if lossy else 1.0
        sound = SoundWritten(False, codec_name, "samples", changed=True)
        sound_options = ["-map", "0:v:0", "-map", "1:a:0", *options]
        sound_samples = sound_samples[: picture_samples(frame_count, fps, sample_rate)]
    elif found is not None:
        sound, options = sound_plan(found.codec, path.suffix)
        seconds = float(Fraction(frame_count) / rate)
        sound_input = ["-t", f"{seconds:.6f}", "-i", str(sound_from)]  # -t before -i cuts what is read from that file
        sound_options = ["-map", "0:v:0", "-map", "1:a:0", *options]
    # The samples go to ffmpeg as a file in a folder that is removed whether or not the write succeeds.
    scratch = tempfile.TemporaryDirectory() if sound_samples is not None else contextlib.nullcontext()
    count, shape, process = 0, None, None
    with tempfile.TemporaryFile() as log, scratch as folder:
        try:
            for frame in frames:
                frame = np.asarray(frame)
                if frame.dtype != np.uint8 or frame.ndim != 3 or frame.shape[2] != 3:
                    raise ValueError(f"frame {count}: expected uint8, height by width by 3, got {frame.dtype} {frame.shape}")
                if shape is None:
                    shape = frame.shape[:2]
                    size = f"{shape[1] + shape[1] % 2}x{shape[0] + shape[0] % 2}"
                    if sound_samples is not None:
                        _write_wav(Path(folder) / "sound.wav", sound_samples, sample_rate, scale)
                        sound_input = ["-i", str(Path(folder) / "sound.wav")]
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
