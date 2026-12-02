"""Chain of plain sound steps for matching the first reference video's ketamine sound by ear.

Built to docs/exchange/014-build-the-ketamine-sound-by-ear.request.md. Uses only NumPy, ffmpeg, and the
project's loudness guard (`sensorium.sound.guard.guard`). Every step can be switched off by passing 0 for its
strength parameter. Running the script twice with the same options writes the exact same output file.

What each step does to the sound, in plain words, and its arithmetic (sample rate `r`, sample index `n`):

1. **Stereo narrowing (`--narrow`, 0 to 1; 0 switches it off).** Pulls left and right toward the centre so the
   sound sits closer to the middle of the head before entering the room. For each stereo frame `(L, R)`:
       M = 0.5 * (L + R)
       S = 0.5 * (L - R)
       L_out = M + (1 - narrow) * S
       R_out = M - (1 - narrow) * S
   Mono inputs are left unchanged.

2. **Hollow tube ring (`--comb-ms`, `--comb-feedback`, `--comb-mix`, `--comb-sweep-hz`, `--comb-sweep-ms`;
   `--comb-mix 0` switches it off).** Feeds the sound back into itself after a few milliseconds, creating
   evenly spaced peaks and notches in frequency that give a hollow, tube-like ring. With delay in samples
   `d[n] = (comb_ms + comb_sweep_ms * sin(2 * pi * comb_sweep_hz * n / r)) * r / 1000` (held >= 1 sample) and
   feedback `g = comb_feedback` (in `[0, 0.92]`):
       c[n] = x[n] + g * c[n - d[n]]        (linearly interpolated between whole samples)
       y[n] = (1 - mix) * x[n] + mix * sqrt(1 - g^2) * c[n]
   The factor `sqrt(1 - g^2)` normalises the comb's broadband RMS energy before mixing.

3. **Distant room reverb (`--reverb-decay`, `--reverb-mix`, `--reverb-damp-hz`; `--reverb-mix 0` switches it
   off).** Washes the sound into a smooth, distant cavernous space so brief chirps trail away slowly without
   distinct slap echoes. Each channel runs through four parallel damped feedback combs (base delays 29.7,
   37.1, 41.1, and 43.7 ms, with channel `k` offset by `k * 0.55 ms` so left and right stay decorrelated)
   summed into two series Schroeder allpass diffusers (5.0 ms and 1.7 ms, gain `a = 0.7`):
       For each damped comb of delay `D` samples, feedback `g = 10 ** (-3 * D / (r * decay))`, and one-pole
       damping coefficient `d = exp(-2 * pi * damp_hz / r)`:
           H_comb(z) = 1 / (1 - g * ((1 - d) / (1 - d * z^-1)) * z^-D)
       For each allpass diffuser of delay `D_a` samples:
           H_ap(z)   = (-a + z^-D_a) / (1 - a * z^-D_a)
       The four parallel combs are scaled by `0.5 * sqrt(1 - mean_g^2)` (unity RMS energy for four
       uncorrelated paths) before mixing:
           y[n] = (1 - mix) * x[n] + mix * wet[n]
   Because the damped combs and allpass filters are linear and time-invariant, their exact causal impulse
   responses are applied in the frequency domain with zero-padding longer than `decay + 1.0` seconds.

4. **High-frequency roll-off (`--cutoff-hz`, `--filter-order` 1 or 2; `--cutoff-hz 0` switches it off).**
   Takes out high notes so sharp chirps sound dull, rounded, and heard from behind a barrier.
   - Order 1 (one-pole RC low-pass, 6 dB per octave), with `alpha = exp(-2 * pi * cutoff_hz / r)`:
         y[n] = (1 - alpha) * x[n] + alpha * y[n - 1]
         H_1(z) = (1 - alpha) / (1 - alpha * z^-1)
   - Order 2 (second-order Butterworth biquad, 12 dB per octave), bilinear transform with
     `K = tan(pi * cutoff_hz / r)` and `norm = 1 / (1 + sqrt(2) * K + K^2)`:
         b0 = K^2 * norm,  b1 = 2 * b0,  b2 = b0
         a1 = 2 * (K^2 - 1) * norm,  a2 = (1 - sqrt(2) * K + K^2) * norm
         H_2(z) = (b0 + b1 * z^-1 + b2 * z^-2) / (1 + a1 * z^-1 + a2 * z^-2)
   Evaluated with exact causal zero-padded FFT convolution to machine precision.

5. **Level drop (`--drop-db`; `0` switches it off).** Turns the whole sound down cleanly:
       y[n] = x[n] * 10 ** (-drop_db / 20)

Before writing, the result always passes through `sensorium.sound.guard.guard(result, rate, reference=input)`,
and the script prints what the guard did.
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

# Allow running directly as `python tools/sound_try.py` from the repo root.
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sensorium.sound.guard import guard


def _tool(name: str) -> str:
    found = shutil.which(name)
    if found is None:
        raise RuntimeError(f"{name} was not found on PATH.")
    return found


def read_audio(path: Path) -> tuple[np.ndarray, int]:
    """Decode any sound or video file's first audio stream to float64 (samples, channels) and sample rate."""
    if not path.is_file():
        raise FileNotFoundError(f"no such input file: {path}")
    probe = subprocess.run(
        [
            _tool("ffprobe"),
            "-v",
            "error",
            "-select_streams",
            "a:0",
            "-show_entries",
            "stream=sample_rate,channels",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    streams = json.loads(probe.stdout).get("streams", [])
    if not streams:
        raise ValueError(f"no audio stream found in {path}")
    rate = int(streams[0]["sample_rate"])
    channels = int(streams[0]["channels"])
    proc = subprocess.run(
        [
            _tool("ffmpeg"),
            "-v",
            "error",
            "-nostdin",
            "-i",
            str(path),
            "-map",
            "0:a:0",
            "-vn",
            "-f",
            "f64le",
            "-acodec",
            "pcm_f64le",
            "-ar",
            str(rate),
            "-ac",
            str(channels),
            "-",
        ],
        capture_output=True,
        check=True,
    )
    raw = proc.stdout
    frame_bytes = channels * 8
    count = len(raw) // frame_bytes
    samples = np.frombuffer(raw[: count * frame_bytes], dtype="<f8").reshape(count, channels).copy()
    return samples, rate


def write_audio(path: Path, samples: np.ndarray, rate: int) -> None:
    """Write float64 samples (samples, channels) to WAV directly, or to another audio format via ffmpeg."""
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = np.rint(np.clip(samples, -1.0, 1.0) * 32767.0).astype("<i2")
    if path.suffix.lower() == ".wav":
        with wave.open(str(path), "wb") as wav:
            wav.setnchannels(samples.shape[1])
            wav.setsampwidth(2)
            wav.setframerate(rate)
            wav.writeframes(pcm.tobytes())
        return
    with tempfile.TemporaryDirectory() as tmp:
        tmp_wav = Path(tmp) / "out.wav"
        with wave.open(str(tmp_wav), "wb") as wav:
            wav.setnchannels(samples.shape[1])
            wav.setsampwidth(2)
            wav.setframerate(rate)
            wav.writeframes(pcm.tobytes())
        subprocess.run(
            [_tool("ffmpeg"), "-v", "error", "-nostdin", "-y", "-i", str(tmp_wav), str(path)],
            check=True,
        )


def _next_pow2(n: int) -> int:
    return 1 << (max(1, n - 1).bit_length())


def step_narrow(samples: np.ndarray, narrow: float) -> np.ndarray:
    """Step 1: Mid/Side stereo narrowing toward the centre (`0` = untouched, `1` = mono)."""
    if narrow <= 0.0 or samples.shape[1] != 2:
        return samples.copy()
    narrow = min(1.0, float(narrow))
    mid = 0.5 * (samples[:, 0] + samples[:, 1])
    side = 0.5 * (samples[:, 0] - samples[:, 1])
    keep = 1.0 - narrow
    out = np.empty_like(samples)
    out[:, 0] = mid + keep * side
    out[:, 1] = mid - keep * side
    return out


def step_comb(
    samples: np.ndarray,
    rate: int,
    delay_ms: float,
    feedback: float,
    mix: float,
    sweep_hz: float = 0.0,
    sweep_ms: float = 0.0,
) -> np.ndarray:
    """Step 2: Short feedback comb filter with optional slow sine delay sweep."""
    if mix <= 0.0 or delay_ms <= 0.0:
        return samples.copy()
    mix = min(1.0, float(mix))
    g = max(0.0, min(0.92, float(feedback)))
    n, channels = samples.shape
    base_d = delay_ms * rate / 1000.0
    mod_d = max(0.0, float(sweep_ms)) * rate / 1000.0
    if mod_d >= base_d - 1.0:
        mod_d = max(0.0, base_d - 1.5)
    t = np.arange(n, dtype=np.float64) / rate
    if sweep_hz > 0.0 and mod_d > 0.0:
        delays = base_d + mod_d * np.sin(2.0 * math.pi * sweep_hz * t)
    else:
        delays = np.full(n, base_d, dtype=np.float64)
    delays = np.maximum(1.0, delays)
    min_step = max(1, int(math.floor(float(delays.min()))))

    buf = np.zeros_like(samples)
    for start in range(0, n, min_step):
        stop = min(n, start + min_step)
        idx = np.arange(start, stop, dtype=np.float64) - delays[start:stop]
        valid = idx >= 0.0
        delayed = np.zeros((stop - start, channels), dtype=np.float64)
        if np.any(valid):
            v_idx = idx[valid]
            i0 = np.floor(v_idx).astype(np.int64)
            frac = (v_idx - i0)[:, None]
            i1 = np.minimum(i0 + 1, n - 1)
            delayed[valid] = (1.0 - frac) * buf[i0] + frac * buf[i1]
        buf[start:stop] = samples[start:stop] + g * delayed

    # Normalize broadband RMS energy so comb output stays level-matched before mixing.
    wet = math.sqrt(max(1e-6, 1.0 - g * g)) * buf
    return (1.0 - mix) * samples + mix * wet


def step_reverb(
    samples: np.ndarray,
    rate: int,
    decay_s: float,
    mix: float,
    damp_hz: float,
) -> np.ndarray:
    """Step 3: Schroeder/Moorer stereo damped-comb + series-allpass distant room reverb."""
    if mix <= 0.0 or decay_s <= 0.0:
        return samples.copy()
    mix = min(1.0, float(mix))
    decay_s = max(0.05, float(decay_s))
    n, channels = samples.shape
    pad = int(math.ceil((decay_s + 1.0) * rate))
    n_fft = _next_pow2(n + pad)
    omega = 2.0 * math.pi * np.fft.rfftfreq(n_fft, d=1.0)
    z_inv = np.exp(-1j * omega)

    # Low-pass damping filter inside each comb's feedback path.
    if damp_hz > 0.0 and damp_hz < 0.49 * rate:
        d_coef = math.exp(-2.0 * math.pi * damp_hz / rate)
        lp_damp = (1.0 - d_coef) / (1.0 - d_coef * z_inv)
    else:
        lp_damp = np.ones_like(z_inv)

    comb_ms = (29.7, 37.1, 41.1, 43.7)
    allpass_ms = (5.0, 1.7)
    ap_g = 0.7

    wet = np.empty_like(samples)
    for ch in range(channels):
        X = np.fft.rfft(samples[:, ch], n=n_fft)
        H_combs = np.zeros_like(z_inv)
        gains = []
        for base_ms in comb_ms:
            d_samp = max(1, int(round((base_ms + ch * 0.55) * rate / 1000.0)))
            g = min(0.985, 10.0 ** (-3.0 * d_samp / (rate * decay_s)))
            gains.append(g)
            H_combs += 1.0 / (1.0 - g * lp_damp * np.exp(-1j * omega * d_samp))
        H_combs *= 0.5

        H_ap = np.ones_like(z_inv)
        for ap_base in allpass_ms:
            d_ap = max(1, int(round((ap_base + ch * 0.23) * rate / 1000.0)))
            z_d = np.exp(-1j * omega * d_ap)
            H_ap *= (-ap_g + z_d) / (1.0 - ap_g * z_d)

        # Energy-matched scaling so mix controls dry/wet distance smoothly.
        mean_g = sum(gains) / len(gains)
        norm = math.sqrt(max(1e-6, 1.0 - mean_g * mean_g))
        Y = X * H_combs * H_ap * norm
        wet[:, ch] = np.fft.irfft(Y, n=n_fft)[:n]

    return (1.0 - mix) * samples + mix * wet


def step_lowpass(samples: np.ndarray, rate: int, cutoff_hz: float, order: int = 1) -> np.ndarray:
    """Step 4: Causal 1-pole RC (order 1) or 2-pole Butterworth biquad (order 2) low-pass roll-off."""
    if cutoff_hz <= 0.0 or cutoff_hz >= 0.49 * rate:
        return samples.copy()
    n, channels = samples.shape
    pad = max(int(rate * 0.5), int(math.ceil(6.0 * rate / max(cutoff_hz, 20.0))))
    n_fft = _next_pow2(n + pad)
    omega = 2.0 * math.pi * np.fft.rfftfreq(n_fft, d=1.0)
    z_inv = np.exp(-1j * omega)

    if order == 1:
        alpha = math.exp(-2.0 * math.pi * cutoff_hz / rate)
        H = (1.0 - alpha) / (1.0 - alpha * z_inv)
    elif order == 2:
        k = math.tan(math.pi * cutoff_hz / rate)
        norm = 1.0 / (1.0 + math.sqrt(2.0) * k + k * k)
        b0 = k * k * norm
        b1 = 2.0 * b0
        b2 = b0
        a1 = 2.0 * (k * k - 1.0) * norm
        a2 = (1.0 - math.sqrt(2.0) * k + k * k) * norm
        z_inv2 = z_inv * z_inv
        H = (b0 + b1 * z_inv + b2 * z_inv2) / (1.0 + a1 * z_inv + a2 * z_inv2)
    else:
        raise ValueError(f"filter order must be 1 or 2, not {order}")

    out = np.empty_like(samples)
    for ch in range(channels):
        X = np.fft.rfft(samples[:, ch], n=n_fft)
        out[:, ch] = np.fft.irfft(X * H, n=n_fft)[:n]
    return out


def step_drop(samples: np.ndarray, drop_db: float) -> np.ndarray:
    """Step 5: Uniform level drop in decibels."""
    if drop_db == 0.0:
        return samples.copy()
    gain = 10.0 ** (-float(drop_db) / 20.0)
    return samples * gain


def process(
    samples: np.ndarray,
    rate: int,
    *,
    drop_db: float,
    cutoff_hz: float,
    filter_order: int,
    narrow: float,
    comb_ms: float,
    comb_feedback: float,
    comb_mix: float,
    comb_sweep_hz: float,
    comb_sweep_ms: float,
    reverb_decay: float,
    reverb_mix: float,
    reverb_damp_hz: float,
) -> np.ndarray:
    """Run the full chain in order: narrow, comb, reverb, low-pass roll-off, level drop."""
    x = step_narrow(samples, narrow)
    x = step_comb(x, rate, comb_ms, comb_feedback, comb_mix, comb_sweep_hz, comb_sweep_ms)
    x = step_reverb(x, rate, reverb_decay, reverb_mix, reverb_damp_hz)
    x = step_lowpass(x, rate, cutoff_hz, filter_order)
    x = step_drop(x, drop_db)
    return x


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Apply a chain of plain sound steps and guard loudness.")
    p.add_argument("input", type=Path, help="Input sound or video file.")
    p.add_argument("-o", "--output", type=Path, required=True, help="Output sound file (e.g. .wav).")
    p.add_argument("--drop-db", type=float, default=3.6, help="Level drop in dB (0 switches off).")
    p.add_argument("--cutoff-hz", type=float, default=4600.0, help="Low-pass corner in Hz (0 switches off).")
    p.add_argument("--filter-order", type=int, choices=(1, 2), default=1, help="Low-pass order: 1 (RC) or 2 (Butterworth).")
    p.add_argument("--narrow", type=float, default=0.30, help="Stereo narrowing 0 to 1 (0 switches off).")
    p.add_argument("--comb-ms", type=float, default=5.5, help="Hollow comb base delay in ms.")
    p.add_argument("--comb-feedback", type=float, default=0.58, help="Hollow comb feedback 0 to 0.92.")
    p.add_argument("--comb-mix", type=float, default=0.40, help="Hollow comb wet mix 0 to 1 (0 switches off).")
    p.add_argument("--comb-sweep-hz", type=float, default=0.16, help="Hollow comb sweep rate in Hz (0 for fixed).")
    p.add_argument("--comb-sweep-ms", type=float, default=1.2, help="Hollow comb sweep depth in ms (0 for fixed).")
    p.add_argument("--reverb-decay", type=float, default=2.0, help="Distant room reverb RT60 decay in seconds.")
    p.add_argument("--reverb-mix", type=float, default=0.56, help="Distant room reverb wet mix 0 to 1 (0 switches off).")
    p.add_argument("--reverb-damp-hz", type=float, default=6200.0, help="Reverb feedback damping corner in Hz.")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    inp, rate = read_audio(args.input)
    result = process(
        inp,
        rate,
        drop_db=args.drop_db,
        cutoff_hz=args.cutoff_hz,
        filter_order=args.filter_order,
        narrow=args.narrow,
        comb_ms=args.comb_ms,
        comb_feedback=args.comb_feedback,
        comb_mix=args.comb_mix,
        comb_sweep_hz=args.comb_sweep_hz,
        comb_sweep_ms=args.comb_sweep_ms,
        reverb_decay=args.reverb_decay,
        reverb_mix=args.reverb_mix,
        reverb_damp_hz=args.reverb_damp_hz,
    )
    guarded = guard(result, rate, reference=inp)
    print(
        "guard:",
        f"not_finite={guarded.not_finite}",
        f"cap={guarded.cap:.6f}",
        f"channel_cap={guarded.channel_cap:.6f}",
        f"ceiling={guarded.ceiling:.6f}",
        f"level_gain={guarded.level_gain:.6f}",
        f"peak_gain={guarded.peak_gain:.6f}",
    )
    write_audio(args.output, guarded.samples, rate)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
