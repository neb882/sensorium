"""Creeping dark-grooved wormy maze prototype for the late psilocybin reference state.

Built to docs/exchange/025-a-maze-that-creeps-in.request.md using NumPy and Pillow (plus ffmpeg when
--mp4 is given). Not part of the sensorium package, but it imports `sensorium.flash` to count a clip's
flashing before it is encoded, so run it with `uv run` from the repository
(`uv run python docs/research/geometry/maze_try.py ...`).

Video (--clip FOLDER --mp4 FILE): the frames written to FOLDER are counted for flashing, at --fps, before
ffmpeg runs, and one line gives the worst block, the whole frame and the limit. A clip over the limit (a block
flashing more than 3 times in a second, or the area rule broken) is not encoded: the frames stay and the
script ends with status 3. There is no opt-in. FOLDER must be new or empty, since ffmpeg reads every numbered
frame there up to the first gap and frames left by a longer run would be encoded without being counted; a
FOLDER that holds anything, or a file under its name, ends the script with status 2 before anything is drawn.

Method:
  1. Iterated band-pass Turing relaxation (Swift-Hohenberg-like DoG/FFT filter + tanh
     nonlinearity) seeded deterministically and optionally nudged by the image's own
     band-passed luminance so meandering ridges and dark grooves lock softly onto scene
     forms while keeping a uniform repeat wavelength (default 0.024 of frame height,
     inside the reference's 0.018 to 0.032 H).
  2. Ridges redraw the outer band rather than sitting as a flat grey overlay: input
     pixels are displaced along the ridge gradient, darkened in the grooves in linear
     light, and given a slight R/G/B phase shift across each ridge for subtle red-orange,
     emerald, and cyan iridescence.
  3. An organically undulating elliptical front advances inward from the four borders at
     --speed H/s (default 0.10 H/s, inside 0.08 to 0.12 H/s), leaving pixels inside the
     clear central oval strictly untouched.
"""

from __future__ import annotations

import argparse
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from sensorium import flash


def srgb_to_linear(c: np.ndarray) -> np.ndarray:
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.power(c, 1.0 / 2.4) - 0.055)


def smoothstep(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def sample_bilinear_mirror(img: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Bilinear sample of (H, W, C) float array at floating-point (x, y) with mirror edges."""
    h, w = img.shape[:2]
    # Reflect into [0, w-1] and [0, h-1]
    if w > 1:
        p = 2 * (w - 1)
        xr = np.mod(x, p)
        xr = np.where(xr >= w, p - xr, xr)
    else:
        xr = np.zeros_like(x)
    if h > 1:
        p = 2 * (h - 1)
        yr = np.mod(y, p)
        yr = np.where(yr >= h, p - yr, yr)
    else:
        yr = np.zeros_like(y)

    x0 = np.floor(xr).astype(np.int32)
    y0 = np.floor(yr).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (xr - x0)[..., None]
    fy = (yr - y0)[..., None]

    v00 = img[y0, x0]
    v10 = img[y0, x1]
    v01 = img[y1, x0]
    v11 = img[y1, x1]
    return (1.0 - fy) * ((1.0 - fx) * v00 + fx * v10) + fy * ((1.0 - fx) * v01 + fx * v11)


def bandpass_kernel(h: int, w: int, repeat_px: float, bandwidth: float = 0.36) -> np.ndarray:
    """Smooth log-Gaussian radial band-pass transfer function centered at spatial period repeat_px."""
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.rfftfreq(w)[None, :]
    freq = np.hypot(fx, fy)
    f0 = 1.0 / max(repeat_px, 3.0)
    # Suppress DC cleanly and peak smoothly at f0
    ratio = np.maximum(freq, 1e-9) / f0
    log_r = np.log(ratio)
    k = np.exp(-0.5 * (log_r / bandwidth) ** 2)
    k[0, 0] = 0.0
    return k.astype(np.float32)


def build_maze_field(
    h: int,
    w: int,
    repeat_h: float,
    seed: int = 0,
    image_luma: np.ndarray | None = None,
    image_lock: float = 0.35,
    steps: int = 7,
    seconds: float = 0.0,
    drift_speed: float = 0.012,
) -> np.ndarray:
    """Generate a continuous meandering labyrinth field in [-1, 1] at wavelength repeat_h * H.

    Uses iterated band-pass Turing relaxation (u <- tanh(gain * BP(u) + bias)) so ridges
    and dark grooves maintain uniform width and form interlocking corridors and Y-junctions.
    If image_luma is given and image_lock > 0, the picture's own band-passed luminance
    biases the relaxation so ridges grow along real scene contours instead of ignoring them.
    """
    repeat_px = max(4.0, repeat_h * h)
    bp = bandpass_kernel(h, w, repeat_px, bandwidth=0.35)
    # Slow, gentle phase progression for video: blend two deterministic band-pass noise fields
    # with a slow cosine/sine phase rotation in Fourier space (bounded speed, no strobing).
    rng = np.random.default_rng(seed)
    n0 = rng.standard_normal((h, w)).astype(np.float32)
    n1 = rng.standard_normal((h, w)).astype(np.float32)
    phase = 2.0 * math.pi * drift_speed * seconds / max(repeat_h, 0.005)
    # Small smooth rotation in noise space gives organic slow writhing without jumping
    base_noise = math.cos(phase * 0.25) * n0 + math.sin(phase * 0.25) * n1
    u = np.fft.irfft2(np.fft.rfft2(base_noise) * bp, s=(h, w)).astype(np.float32)
    std = float(u.std()) + 1e-6
    u = u / std

    # Optional gentle tangential bias around the frame centre so outer corridors curve like a halo
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = (w - 1) * 0.5, (h - 1) * 0.5
    ang = np.arctan2(yy - cy, xx - cx)
    rad = np.hypot(xx - cx, yy - cy)

    img_bias = np.zeros((h, w), dtype=np.float32)
    if image_luma is not None and image_lock > 0.0:
        # Band-pass the image luminance at the maze scale so ridges align with foliage edges
        l_bp = np.fft.irfft2(np.fft.rfft2(image_luma.astype(np.float32)) * bp, s=(h, w)).astype(np.float32)
        l_std = float(l_bp.std()) + 1e-6
        img_bias = (image_lock * 0.45) * np.clip(l_bp / l_std, -2.0, 2.0)

    # Slight slow radial wave modulation in phase so corridors gently breathe inward without flashing
    if seconds != 0.0 and drift_speed > 0.0:
        # Low-frequency smooth curl warp of the seed field
        low_bp = bandpass_kernel(h, w, max(16.0, 4.5 * repeat_px), bandwidth=0.55)
        wx = np.fft.irfft2(np.fft.rfft2(n1) * low_bp, s=(h, w)).astype(np.float32)
        wy = np.fft.irfft2(np.fft.rfft2(n0) * low_bp, s=(h, w)).astype(np.float32)
        amp = 0.35 * repeat_px * math.sin(phase * 0.35)
        wx = wx / (float(wx.std()) + 1e-6) * amp
        wy = wy / (float(wy.std()) + 1e-6) * amp
        u = sample_bilinear_mirror(u[..., None], xx + wx, yy + wy)[..., 0].astype(np.float32)

    # Iterated Swift-Hohenberg / Turing relaxation: stabilizes into uniform-width labyrinth ridges
    gain = 1.95
    for _ in range(steps):
        filtered = np.fft.irfft2(np.fft.rfft2(u) * bp, s=(h, w)).astype(np.float32)
        f_std = float(filtered.std()) + 1e-6
        u = np.tanh(gain * (filtered / f_std) + img_bias)

    # Smooth large-scale domain warp turns isotropic coral corridors into long sweeping fingerprint ribbons
    # (as seen in the late psilocybin reference crop) without changing the local ridge repeat.
    flow_bp = bandpass_kernel(h, w, max(24.0, 6.5 * repeat_px), bandwidth=0.55)
    phi = np.fft.irfft2(np.fft.rfft2(n0 + 0.5 * n1) * flow_bp, s=(h, w)).astype(np.float32)
    phi_y, phi_x = np.gradient(phi)
    curl_mag = float(np.hypot(phi_x, phi_y).std()) + 1e-6
    swirl_amp = 0.52 * repeat_px
    # Divergence-free curl displacement (phi_y, -phi_x) preserves ridge spacing while bending ridges into arcs
    u = sample_bilinear_mirror(
        u[..., None],
        xx + swirl_amp * (phi_y / curl_mag),
        yy - swirl_amp * (phi_x / curl_mag),
    )[..., 0].astype(np.float32)

    # Normalize robustly to [-1, 1]
    p98 = float(np.percentile(np.abs(u), 98)) + 1e-6
    u = np.clip(u / p98, -1.0, 1.0)
    return u


def front_mask(
    h: int,
    w: int,
    clear_width_h: float,
    clear_height_h: float,
    feather_h: float = 0.14,
    seed: int = 0,
    seconds: float = 0.0,
) -> np.ndarray:
    """Elliptical mask that is strictly 0 inside the clear central oval and 1 in the outer maze band.

    clear_width_h and clear_height_h are the clear central oval's width and height as fractions of H.
    An organic angular wobble breaks up the sterile ellipse edge.
    """
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = (w - 1) * 0.5, (h - 1) * 0.5
    dx = (xx - cx) / float(h)
    dy = (yy - cy) / float(h)
    ang = np.arctan2(dy, dx)

    rng = np.random.default_rng(seed + 917)
    p1, p2, p3 = rng.uniform(0.0, 2.0 * math.pi, size=3)
    wobble = (
        1.0
        + 0.065 * np.sin(5.0 * ang + p1 + 0.35 * seconds)
        + 0.045 * np.sin(9.0 * ang + p2 - 0.25 * seconds)
        + 0.025 * np.sin(14.0 * ang + p3 + 0.15 * seconds)
    )

    rx = max(0.05, 0.5 * clear_width_h) * wobble
    ry = max(0.05, 0.5 * clear_height_h) * wobble
    # Elliptical distance: 1.0 on the inner clear oval boundary
    ell = np.hypot(dx / rx, dy / ry)
    # Convert feather_h into elliptical units relative to mean semi-axis
    mean_r = max(0.10, 0.25 * (clear_width_h + clear_height_h))
    df = max(0.04, feather_h / mean_r)
    return smoothstep((ell - 1.0) / df).astype(np.float32)


def apply_maze(
    frame_u8: np.ndarray,
    *,
    repeat: float = 0.024,
    clear_width: float = 0.65,
    clear_height: float = 0.48,
    feather: float = 0.15,
    groove_darkness: float = 0.64,
    iridescence: float = 0.34,
    warp_strength: float = 0.28,
    image_lock: float = 0.40,
    solidity: float = 1.0,
    seed: int = 0,
    seconds: float = 0.0,
    drift_speed: float = 0.012,
    on_black: bool = False,
) -> np.ndarray:
    """Apply the creeping dark-grooved maze to an (H, W, 3) uint8 sRGB frame."""
    h, w = frame_u8.shape[:2]
    src = frame_u8.astype(np.float32) / 255.0
    lin = srgb_to_linear(src)
    luma = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]

    mask = front_mask(h, w, clear_width, clear_height, feather_h=feather, seed=seed, seconds=seconds) * float(solidity)
    if not np.any(mask > 0.0):
        return frame_u8.copy()

    u = build_maze_field(
        h, w,
        repeat_h=repeat,
        seed=seed,
        image_luma=None if on_black else luma,
        image_lock=0.0 if on_black else image_lock,
        steps=7,
        seconds=seconds,
        drift_speed=drift_speed,
    )

    # Ridge gradient for normal warping and subtle RGB chromatic ridge phase shift
    gy, gx = np.gradient(u)
    gmag = np.hypot(gx, gy) + 1e-4
    nx, ny = gx / gmag, gy / gmag

    repeat_px = max(4.0, repeat * h)
    if on_black:
        # Visualize pure ridge/groove geometry on black with muted forest/iridescent tint
        ridge = smoothstep((u + 0.25) / 0.85)
        # Subtle RGB phase shift along normal
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        d = 0.10 * repeat_px
        ur = sample_bilinear_mirror(u[..., None], xx + d * nx, yy + d * ny)[..., 0]
        ub = sample_bilinear_mirror(u[..., None], xx - d * nx, yy - d * ny)[..., 0]
        rr = smoothstep((ur + 0.15) / 0.75)
        gg = smoothstep((u + 0.15) / 0.75)
        bb = smoothstep((ub + 0.15) / 0.75)
        base = np.stack([0.22 * rr + 0.08 * gg, 0.38 * gg + 0.08 * bb, 0.24 * bb + 0.06 * rr], axis=-1)
        out_lin = base * mask[..., None]
        return np.round(linear_to_srgb(out_lin) * 255.0).astype(np.uint8)

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # 1. Warp scene pixels into the meandering ridge channels so underlying textures/rays redraw into the maze
    w_px = warp_strength * repeat_px * mask
    wx = xx - w_px * nx * (0.6 + 0.4 * u)
    wy = yy - w_px * ny * (0.6 + 0.4 * u)
    warped_lin = sample_bilinear_mirror(lin, wx, wy)

    # 2. Local low-frequency base colour (smooths fine noisy leaves under the maze so ridges read cleanly)
    # Separable box/FFT blur at ~1.5 * repeat_px
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.rfftfreq(w)[None, :]
    sigma_f = 1.0 / (1.8 * repeat_px)
    lp = np.exp(-0.5 * ((fx * fx + fy * fy) / (sigma_f * sigma_f))).astype(np.float32)
    smooth_lin = np.empty_like(warped_lin)
    for c in range(3):
        smooth_lin[..., c] = np.clip(np.fft.irfft2(np.fft.rfft2(warped_lin[..., c]) * lp, s=(h, w)), 0.0, 1.0)
    # Mix warped detail with smoothed local colour so the maze replaces busy fine leaves cleanly
    redraw_lin = 0.55 * warped_lin + 0.45 * smooth_lin

    # 3. Dark grooves and subtle crest relief, with gentle RGB phase offset across each ridge
    d = 0.17 * repeat_px
    ur = sample_bilinear_mirror(u[..., None], xx + d * nx, yy + d * ny)[..., 0]
    ug = u
    ub = sample_bilinear_mirror(u[..., None], xx - d * nx, yy - d * ny)[..., 0]

    def ridge_gain(val: np.ndarray) -> np.ndarray:
        # Deep dark grooves where val < 0, slightly lifted crests where val > 0.3
        # Overall mean gain ~ 0.72 to 0.78 in linear light -> ~ -15% to -20% sRGB luma drop
        t = smoothstep((val + 0.55) / 1.15)
        return (1.0 - groove_darkness) + (groove_darkness + 0.10) * t

    g_center = ridge_gain(ug)
    g_rgb = np.stack([ridge_gain(ur), g_center, ridge_gain(ub)], axis=-1)
    # Blend pure neutral relief with subtle RGB iridescent phase shift
    gain_rgb = (1.0 - iridescence) * g_center[..., None] + iridescence * g_rgb

    # Mild chroma boost on ridge flanks (iridescent green/orange/cyan accents without neon)
    flank = np.clip(np.abs(ur - ub), 0.0, 1.5) * iridescence * 0.28
    irid_tint = np.stack([
        0.045 * np.maximum(ur - ub, 0.0),
        0.025 * np.maximum(ug, 0.0),
        0.045 * np.maximum(ub - ur, 0.0),
    ], axis=-1) * (0.25 + 0.75 * luma[..., None]) * iridescence * 3.0

    # Extra subtle border darkening (matches reference's -19% outer luminance drop)
    maze_lin = np.clip(redraw_lin * gain_rgb * 0.88 + irid_tint * (0.5 + flank[..., None]), 0.0, 1.0)

    # Strictly preserve untouched pixels where mask == 0
    m = mask[..., None]
    out_lin = np.where(m > 0.0, (1.0 - m) * lin + m * maze_lin, lin)
    out_srgb = linear_to_srgb(out_lin)
    out_u8 = np.where(m > 0.0, np.round(out_srgb * 255.0), frame_u8).astype(np.uint8)
    return out_u8


def taken(folder: Path) -> str | None:
    """Why `folder` cannot take a clip's frames for video (a file, or a folder that holds anything), or None."""
    if folder.is_symlink() or folder.exists() and not folder.is_dir():
        return f"{folder} is a file"
    if folder.is_dir() and any(folder.iterdir()):
        return f"{folder} is a folder that already holds files"
    return None


def count_flashing(folder: Path, names: list[str], fps: int) -> flash.FlashCount:
    """The flashing of the frames `names` in `folder`, read back as ffmpeg will read them, at `fps`. One line says
    what it comes to."""
    frames = (np.asarray(Image.open(folder / name).convert("RGB"), dtype=np.uint8) for name in names)
    result = flash.measure(frames, fps)
    print(
        f"flashing counted in the {len(names)} frames to be encoded at {fps} a second: the most flashes any one block "
        f"makes in a second is {result.worst_block:.1f}; the whole frame {result.whole_frame:.1f}; the limit is {flash.LIMIT:g}"
        + (" (over it)" if result.over or result.over_area else "")
    )
    return result


def render_progression_clip(
    source_u8: np.ndarray,
    out_folder: Path,
    *,
    seconds: float = 3.0,
    fps: int = 30,
    start_clear_w: float = 1.45,
    start_clear_h: float = 0.96,
    advance_speed: float = 0.10,
    repeat: float = 0.024,
    seed: int = 0,
    mp4_path: Path | None = None,
) -> tuple[int, flash.FlashCount | None]:
    """Render a clip where the maze creeps inward from all four borders at advance_speed H/s. Returns the number of
    frames and, when `mp4_path` is given, their count of flashing; the video is written only if that count is
    within the limit. `out_folder` should be new or empty when `mp4_path` is given (`taken`)."""
    out_folder.mkdir(parents=True, exist_ok=True)
    n_frames = int(round(seconds * fps))
    for i in range(n_frames):
        t = i / float(fps)
        # Each side creeps inward by advance_speed * t, so total clear width/height shrinks by 2 * advance_speed * t
        cw = max(0.42, start_clear_w - 2.0 * advance_speed * t)
        ch = max(0.32, start_clear_h - 2.0 * advance_speed * t)
        # Smooth entry over first 0.4 s so frame 0 has no sudden pop
        sol = float(smoothstep(np.array(t / 0.4)))
        frame = apply_maze(
            source_u8,
            repeat=repeat,
            clear_width=cw,
            clear_height=ch,
            solidity=sol,
            seed=seed,
            seconds=t,
        )
        Image.fromarray(frame, "RGB").save(out_folder / f"{i:04d}.png")
    if mp4_path is None:
        return n_frames, None
    counted = count_flashing(out_folder, [f"{i:04d}.png" for i in range(n_frames)], fps)
    if counted.over or counted.over_area:
        print(f"not encoded: {mp4_path} is not written, because the clip flashes over the limit; the frames stay in {out_folder}", file=sys.stderr)
        return n_frames, counted
    mp4_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-framerate", str(fps),
        "-i", str(out_folder / "%04d.png"),
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", str(mp4_path),
    ])
    return n_frames, counted


def make_grid(panels: list[np.ndarray], cols: int = 2, pad: int = 8) -> np.ndarray:
    h, w = panels[0].shape[:2]
    rows = (len(panels) + cols - 1) // cols
    canvas = np.full((rows * h + (rows + 1) * pad, cols * w + (cols + 1) * pad, 3), 24, dtype=np.uint8)
    for idx, p in enumerate(panels):
        r, c = divmod(idx, cols)
        y0 = pad + r * (h + pad)
        x0 = pad + c * (w + pad)
        canvas[y0:y0 + h, x0:x0 + w] = p
    return canvas


def build_sheets(source_path: Path, scene_path: Path, out_dir: Path, seed: int = 0) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    src = np.asarray(Image.open(source_path).convert("RGB"), dtype=np.uint8)
    scn = np.asarray(Image.open(scene_path).convert("RGB"), dtype=np.uint8)
    # Match scene size to source (640x360) for clean 2x2 sheets
    if scn.shape[:2] != src.shape[:2]:
        scn = np.asarray(Image.fromarray(scn).resize((src.shape[1], src.shape[0]), Image.Resampling.BICUBIC), dtype=np.uint8)
    blk = np.zeros_like(src)

    # Sheet 1: Progression creeping inward on docs/images/source.png (t = 0.0, 1.0, 2.0, 3.0 s at 0.10 H/s)
    prog_panels = []
    for t in (0.0, 1.0, 2.0, 3.0):
        if t == 0.0:
            prog_panels.append(src)
        else:
            cw = max(0.45, 1.30 - 2.0 * 0.10 * t)
            ch = max(0.35, 0.90 - 2.0 * 0.10 * t)
            prog_panels.append(apply_maze(src, repeat=0.024, clear_width=cw, clear_height=ch, seed=seed, seconds=t))
    sheet1 = make_grid(prog_panels, cols=2)
    p1 = out_dir / "maze-try-progression.jpg"
    Image.fromarray(sheet1, "RGB").save(p1, quality=82, optimize=True)

    # Sheet 2: Structure & comparisons (2x2):
    #   TL: pure maze field on black (shows continuous ridges & dark grooves cleanly)
    #   TR: fine repeat (0.018 H) on docs/images/source.png
    #   BL: coarse repeat (0.032 H) on docs/images/source.png
    #   BR: default repeat (0.024 H) on synthetic scene
    var_panels = [
        apply_maze(blk, repeat=0.024, clear_width=0.65, clear_height=0.48, seed=seed, on_black=True),
        apply_maze(src, repeat=0.018, clear_width=0.68, clear_height=0.50, seed=seed),
        apply_maze(src, repeat=0.032, clear_width=0.68, clear_height=0.50, seed=seed),
        apply_maze(scn, repeat=0.024, clear_width=0.68, clear_height=0.50, seed=seed),
    ]
    sheet2 = make_grid(var_panels, cols=2)
    p2 = out_dir / "maze-try-variants.jpg"
    Image.fromarray(sheet2, "RGB").save(p2, quality=82, optimize=True)
    print(f"wrote {p1} ({p1.stat().st_size // 1024} KB) and {p2} ({p2.stat().st_size // 1024} KB)")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Prototype creeping dark-grooved wormy maze.")
    ap.add_argument("input", nargs="?", help="Input picture or folder of PNG frames (omit when using --sheets)")
    ap.add_argument("output", nargs="?", help="Output picture or folder of PNG frames")
    ap.add_argument("--sheets", action="store_true", help="Write the two JPEG sheets into --out")
    ap.add_argument("--source", type=Path, default=Path("docs/images/source.png"))
    ap.add_argument("--scene", type=Path, help="Path to synthetic scene PNG (for --sheets)")
    ap.add_argument("--out", type=Path, default=Path("docs/research/geometry"))
    ap.add_argument("--clip", type=Path, help="Write a 3-second creeping-inward clip (folder of PNGs) from --source")
    ap.add_argument("--mp4", type=Path, help="Optional MP4 path when using --clip")
    ap.add_argument("--seconds", type=float, default=3.0)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--repeat", type=float, default=0.024, help="Ridge repeat as fraction of frame height (default 0.024)")
    ap.add_argument("--clear-width", type=float, default=0.65, help="Initial or static clear oval width as fraction of H")
    ap.add_argument("--clear-height", type=float, default=0.48, help="Initial or static clear oval height as fraction of H")
    ap.add_argument("--speed", type=float, default=0.10, help="Inward creep speed of the front, in H/s (default 0.10)")
    ap.add_argument("--darkness", type=float, default=0.64, help="Dark groove depth in linear light (0 to 1)")
    ap.add_argument("--iridescence", type=float, default=0.34, help="RGB ridge phase-shift iridescence (0 to 1)")
    ap.add_argument("--warp", type=float, default=0.28, help="Image warp along ridge normals (in repeat units)")
    ap.add_argument("--image-lock", type=float, default=0.40, help="Strength of scene-luminance guidance (0 to 1)")
    ap.add_argument("--seed", type=int, default=0)
    args = ap.parse_args(argv)

    if args.sheets:
        if args.scene is None:
            raise SystemExit("--sheets requires --scene PATH")
        build_sheets(args.source, args.scene, args.out, seed=args.seed)
        return 0

    if args.clip is not None:
        if args.mp4 is not None and (why := taken(args.clip)):
            print(f"error: {why}; ffmpeg would encode every numbered frame there, counted or not, so choose another --clip, or empty or move what is there", file=sys.stderr)
            return 2
        src = np.asarray(Image.open(args.source).convert("RGB"), dtype=np.uint8)
        n, counted = render_progression_clip(
            src, args.clip,
            seconds=args.seconds, fps=args.fps,
            advance_speed=args.speed, repeat=args.repeat,
            seed=args.seed, mp4_path=args.mp4,
        )
        print(f"wrote {n} frames to {args.clip}")
        if counted is not None and (counted.over or counted.over_area):
            return 3
        if counted is not None:
            print(f"wrote {args.mp4}")
        return 0

    if not args.input or not args.output:
        raise SystemExit("give INPUT and OUTPUT, or --sheets, or --clip")

    inp, outp = Path(args.input), Path(args.output)
    if inp.is_dir():
        outp.mkdir(parents=True, exist_ok=True)
        paths = sorted(inp.glob("*.png"))
        for i, p in enumerate(paths):
            t = i / float(args.fps)
            cw = max(0.42, args.clear_width - 2.0 * args.speed * t)
            ch = max(0.32, args.clear_height - 2.0 * args.speed * t)
            arr = np.asarray(Image.open(p).convert("RGB"), dtype=np.uint8)
            res = apply_maze(
                arr, repeat=args.repeat, clear_width=cw, clear_height=ch,
                groove_darkness=args.darkness, iridescence=args.iridescence,
                warp_strength=args.warp, image_lock=args.image_lock,
                seed=args.seed, seconds=t,
            )
            Image.fromarray(res, "RGB").save(outp / p.name)
        print(f"wrote {len(paths)} frames to {outp}")
    else:
        outp.parent.mkdir(parents=True, exist_ok=True)
        arr = np.asarray(Image.open(inp).convert("RGB"), dtype=np.uint8)
        res = apply_maze(
            arr, repeat=args.repeat, clear_width=args.clear_width, clear_height=args.clear_height,
            groove_darkness=args.darkness, iridescence=args.iridescence,
            warp_strength=args.warp, image_lock=args.image_lock,
            seed=args.seed, seconds=0.0,
        )
        Image.fromarray(res, "RGB").save(outp)
        print(f"wrote {outp}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
