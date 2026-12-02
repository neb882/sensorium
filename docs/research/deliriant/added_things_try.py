"""First try at procedural deliriant additions: dark standing figures, pale spiders, and darting specks.

Built to docs/exchange/016-build-things-that-come-and-go.request.md. Uses only NumPy and Pillow.
No external photograph, sprite, or drawing is loaded: every shape is drawn from arithmetic alone.
Not part of the core `sensorium` package; every figure is guessed from reference descriptions and unrated.

How it works:

1. **Placement from the picture itself.** The input picture is converted to smoothed luminance on a coarse
   grid and combined with an edge/corner bias away from the lit middle. Dark standing figures pick anchors
   from the darkest lower-outer corners; pale spiders pick dim off-centre areas; darting specks travel across
   dim zones away from bright highlights.
2. **Three procedural kinds, driven by `--seed`:**
   - **Tall dark standing shape (`figure`):** smooth merged Gaussian/metaball silhouette of head, neck,
     rounded shoulders, and tapered coat with subtle wispy harmonic edges, height 0.26 to 0.55 of frame
     height, solidity 0.50 to 0.80, slow sway, fading in and out over 0.5 to 1.0 s.
   - **Pale spider-like thing (`spider`):** small oval body with eight articulated two-segment curved thin
     legs drawn via exact point-to-segment signed distance fields, span 0.12 to 0.18 of frame height, pale
     translucent ghost-white at solidity 0.25 to 0.45, gentle leg twitch and slow crawl, fading over 0.7 to
     1.0 s.
   - **Small dark darting specks (`speck`):** tiny elongated dark bodies (0.014 to 0.024 of frame height)
     with faint leg ticks that dart along curved arcs over 0.30 to 0.48 s at solidity 0.45 to 0.65 with
     smooth fade-in and fade-out ramps to prevent block-level flashing.
3. **Determinism.** The same picture, seed, and options always produce bit-for-bit identical pixels.
"""

from __future__ import annotations

import argparse
import math
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def _smoothstep(e0: np.ndarray | float, e1: np.ndarray | float, x: np.ndarray | float):
    t = np.clip((x - e0) / np.maximum(e1 - e0, 1e-9), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _envelope(t: float, t_start: float, fade_in: float, hold: float, fade_out: float) -> float:
    """Smooth 0..1 life envelope: rise over fade_in, stay for hold, fall over fade_out."""
    dt = t - t_start
    total = fade_in + hold + fade_out
    if dt <= 0.0 or dt >= total:
        return 0.0
    if dt < fade_in:
        u = dt / max(fade_in, 1e-6)
        return u * u * (3.0 - 2.0 * u)
    if dt > fade_in + hold:
        u = (total - dt) / max(fade_out, 1e-6)
        return u * u * (3.0 - 2.0 * u)
    return 1.0


def _dark_maps(rgb_u8: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Compute coarse (36 by 64) placement weights for figures, spiders, and specks from the picture itself."""
    im = Image.fromarray(rgb_u8, "RGB").convert("L").resize((64, 36), Image.Resampling.BILINEAR)
    im = im.filter(ImageFilter.GaussianBlur(radius=2.0))
    lum = np.asarray(im, dtype=np.float64) / 255.0

    yy, xx = np.mgrid[0:36, 0:64].astype(np.float64)
    nx = (xx + 0.5) / 64.0
    ny = (yy + 0.5) / 36.0

    # Distance from lit middle of the frame.
    d_mid = np.hypot((nx - 0.5) * 1.15, ny - 0.44)
    darkness = np.clip(1.0 - lum, 0.02, 1.0)

    # Figures: darkest lower-left and lower-right outer bands (away from the lit centre).
    outer_x = _smoothstep(0.18, 0.58, np.abs(nx - 0.5) * 2.0)
    lower_y = _smoothstep(0.46, 0.84, ny) * (1.0 - _smoothstep(0.92, 0.99, ny))
    w_fig = (darkness ** 2.6) * outer_x * lower_y

    # Spiders: dim surfaces away from exact lit centre and not clipped off extreme edges.
    in_bounds = (
        _smoothstep(0.06, 0.14, nx)
        * (1.0 - _smoothstep(0.86, 0.94, nx))
        * _smoothstep(0.10, 0.20, ny)
        * (1.0 - _smoothstep(0.82, 0.92, ny))
    )
    w_spi = (darkness ** 1.9) * _smoothstep(0.14, 0.44, d_mid) * in_bounds

    # Specks: dim areas away from brightest centre.
    w_spk = (darkness ** 1.5) * _smoothstep(0.10, 0.36, d_mid) * in_bounds

    for w in (w_fig, w_spi, w_spk):
        if float(w.sum()) <= 1e-9:
            w[:] = 1.0
    return w_fig, w_spi, w_spk


def _sample_point(rng: np.random.Generator, weight_map: np.ndarray, avoid: list[tuple[float, float]], min_dist: float) -> tuple[float, float]:
    """Sample a normalized (nx, ny) point from `weight_map`, respecting `min_dist` from prior points."""
    gh, gw = weight_map.shape
    probs = weight_map.ravel()
    probs = probs / probs.sum()
    best = (0.2, 0.7)
    for _ in range(40):
        idx = int(rng.choice(len(probs), p=probs))
        gy, gx = divmod(idx, gw)
        nx = (gx + rng.uniform(0.15, 0.85)) / gw
        ny = (gy + rng.uniform(0.15, 0.85)) / gh
        best = (nx, ny)
        if all(math.hypot(nx - ax, ny - ay) >= min_dist for ax, ay in avoid):
            return best
    return best


@dataclass(frozen=True)
class ShadowFigure:
    nx: float
    ny: float  # base (feet/bottom) normalized y
    height_frac: float  # 0.26 to 0.55 of frame height
    solidity: float  # 0.50 to 0.80
    lean: float  # slight posture tilt
    width_scale: float
    wisp_phase: float
    t_start: float
    fade_in: float
    hold: float
    fade_out: float


@dataclass(frozen=True)
class PaleSpider:
    nx: float
    ny: float
    span_frac: float  # 0.12 to 0.18 of frame height
    solidity: float  # 0.25 to 0.45
    angle: float  # heading in radians
    crawl_vx: float  # slow drift in frac/s
    crawl_vy: float
    leg_jitter: tuple[float, ...]
    twitch_phase: float
    t_start: float
    fade_in: float
    hold: float
    fade_out: float


@dataclass(frozen=True)
class DartingSpeck:
    x0: float
    y0: float
    cx: float  # quadratic Bezier control point
    cy: float
    x1: float
    y1: float
    size_frac: float  # 0.014 to 0.024 of frame height
    solidity: float  # 0.45 to 0.65
    t_start: float
    duration: float  # 0.30 to 0.48 s
    fade_frac: float  # smooth ease-in/out share of life


def build_schedule(
    rgb_u8: np.ndarray,
    seed: int,
    duration: float,
    *,
    n_figures: int = 3,
    n_spiders: int = 3,
    n_specks: int = 12,
    speck_solidity_cap: float = 0.62,
    speck_size_scale: float = 1.0,
) -> tuple[list[ShadowFigure], list[PaleSpider], list[DartingSpeck]]:
    """Deterministically plan all figures, spiders, and darting specks from the image and seed."""
    rng = np.random.default_rng(seed)
    w_fig, w_spi, w_spk = _dark_maps(rgb_u8)

    figures: list[ShadowFigure] = []
    fig_pts: list[tuple[float, float]] = []
    for k in range(n_figures):
        nx, ny = _sample_point(rng, w_fig, fig_pts, min_dist=0.22)
        fig_pts.append((nx, ny))
        # Stagger arrival times across the clip so 1 to 2 figures overlap during the busiest middle.
        t_start = max(0.0, (k / max(1, n_figures)) * max(0.5, duration - 2.8) + rng.uniform(-0.2, 0.3))
        if k == 0:
            t_start = 0.2
        figures.append(
            ShadowFigure(
                nx=nx,
                ny=ny,
                height_frac=float(rng.uniform(0.30, 0.52)),
                solidity=float(rng.uniform(0.55, 0.78)),
                lean=float(rng.uniform(-0.08, 0.08)),
                width_scale=float(rng.uniform(0.88, 1.15)),
                wisp_phase=float(rng.uniform(0.0, 2.0 * math.pi)),
                t_start=t_start,
                fade_in=float(rng.uniform(0.55, 0.95)),
                hold=float(rng.uniform(1.8, 3.2)),
                fade_out=float(rng.uniform(0.55, 0.95)),
            )
        )

    spiders: list[PaleSpider] = []
    spi_pts: list[tuple[float, float]] = []
    for k in range(n_spiders):
        nx, ny = _sample_point(rng, w_spi, spi_pts, min_dist=0.20)
        spi_pts.append((nx, ny))
        t_start = max(0.0, (k / max(1, n_spiders)) * max(0.5, duration - 2.6) + rng.uniform(0.0, 0.5))
        if k == 0:
            t_start = 0.4
        heading = float(rng.uniform(-math.pi, math.pi))
        crawl_speed = float(rng.uniform(0.008, 0.022))
        spiders.append(
            PaleSpider(
                nx=nx,
                ny=ny,
                span_frac=float(rng.uniform(0.125, 0.175)),
                solidity=float(rng.uniform(0.28, 0.44)),
                angle=heading,
                crawl_vx=math.cos(heading) * crawl_speed,
                crawl_vy=math.sin(heading) * crawl_speed,
                leg_jitter=tuple(float(rng.uniform(-0.18, 0.18)) for _ in range(16)),
                twitch_phase=float(rng.uniform(0.0, 2.0 * math.pi)),
                t_start=t_start,
                fade_in=float(rng.uniform(0.75, 1.0)),
                hold=float(rng.uniform(2.0, 3.8)),
                fade_out=float(rng.uniform(0.75, 1.0)),
            )
        )

    specks: list[DartingSpeck] = []
    for k in range(n_specks):
        x0, y0 = _sample_point(rng, w_spk, [], min_dist=0.0)
        dart_ang = float(rng.uniform(0.0, 2.0 * math.pi))
        dart_len = float(rng.uniform(0.08, 0.16))
        x1 = float(np.clip(x0 + math.cos(dart_ang) * dart_len, 0.05, 0.95))
        y1 = float(np.clip(y0 + math.sin(dart_ang) * dart_len * 1.4, 0.08, 0.92))
        # Slight curve perpendicular to the dart vector.
        perp = dart_ang + math.pi * 0.5
        bend = float(rng.uniform(-0.04, 0.04))
        cx = 0.5 * (x0 + x1) + math.cos(perp) * bend
        cy = 0.5 * (y0 + y1) + math.sin(perp) * bend
        t_start = float(rng.uniform(0.15, max(0.6, duration - 0.55)))
        specks.append(
            DartingSpeck(
                x0=x0,
                y0=y0,
                cx=cx,
                cy=cy,
                x1=x1,
                y1=y1,
                size_frac=float(rng.uniform(0.014, 0.024)) * speck_size_scale,
                solidity=float(rng.uniform(0.42, speck_solidity_cap)),
                t_start=t_start,
                duration=float(rng.uniform(0.32, 0.48)),
                fade_frac=0.30,
            )
        )
    return figures, spiders, specks


def _draw_shadow_figure(canvas: np.ndarray, fig: ShadowFigure, t: float) -> None:
    """Blend a soft-edged smoky dark standing silhouette onto `canvas` (float64 sRGB 0..1) in place."""
    env = _envelope(t, fig.t_start, fig.fade_in, fig.hold, fig.fade_out)
    if env <= 1e-4:
        return
    h, w = canvas.shape[:2]
    fh = fig.height_frac * h
    sway = 0.005 * h * math.sin(1.4 * t + fig.wisp_phase)
    cx = fig.nx * w + sway
    by = fig.ny * h  # bottom of silhouette
    ty = by - fh     # top of head

    pad = int(math.ceil(fh * 0.45))
    x0 = max(0, int(math.floor(cx - pad)))
    x1 = min(w, int(math.ceil(cx + pad)))
    y0 = max(0, int(math.floor(ty - fh * 0.14)))
    y1 = min(h, int(math.ceil(by + fh * 0.10)))
    if x1 <= x0 or y1 <= y0:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
    # Normalized body coordinates: v in [0 (top of head), 1 (feet)], u centered at 0.
    v = (yy - ty) / max(fh, 1.0)
    u = ((xx - cx) / max(fh, 1.0) - fig.lean * (0.5 - v)) / fig.width_scale

    # Smooth merged metaball density: oval head, neck, rounded shoulders, upper torso, soft coat/lower body.
    head = np.exp(-((u / 0.088) ** 2 + ((v - 0.10) / 0.095) ** 2)) * 1.15
    neck = np.exp(-((u / 0.052) ** 2 + ((v - 0.19) / 0.045) ** 2)) * 0.90
    shoulders = np.exp(-((u / 0.205) ** 2 + ((v - 0.28) / 0.085) ** 2)) * 1.10
    torso = np.exp(-((u / 0.165) ** 2 + ((v - 0.48) / 0.22) ** 2)) * 1.10
    lower = np.exp(-((u / 0.185) ** 2 + ((v - 0.78) / 0.24) ** 2)) * 0.95
    # Slight dangling arms along flanks.
    arm_l = np.exp(-(((u + 0.17) / 0.055) ** 2 + ((v - 0.44) / 0.17) ** 2)) * 0.72
    arm_r = np.exp(-(((u - 0.17) / 0.055) ** 2 + ((v - 0.44) / 0.17) ** 2)) * 0.72

    field = head + neck + shoulders + torso + lower + arm_l + arm_r
    # Gentle wispy smoke modulation along the silhouette edge (pure trig, deterministic).
    wisp = (
        0.07 * np.sin(11.0 * v + 6.0 * u + fig.wisp_phase + 0.8 * t)
        + 0.05 * np.cos(17.0 * u - 9.0 * v - 0.6 * t)
    )
    # Wide soft feathered boundary + gradual fade near the bottom edge so figure dissolves into floor shadows.
    mask = _smoothstep(0.32, 0.92, field + wisp) * (1.0 - 0.35 * _smoothstep(0.84, 1.06, v))
    alpha = np.clip(mask * fig.solidity * env, 0.0, 0.88)[..., None]

    shadow_tint = np.array([0.016, 0.013, 0.011])[None, None, :]
    patch = canvas[y0:y1, x0:x1]
    canvas[y0:y1, x0:x1] = patch * (1.0 - alpha) + shadow_tint * alpha


def _seg_dist(px: np.ndarray, py: np.ndarray, ax: float, ay: float, bx: float, by: float) -> tuple[np.ndarray, np.ndarray]:
    """Distance from pixel grid `(px, py)` to segment `(a, b)`, and normalized parameter `s` in `[0, 1]`."""
    vx, vy = bx - ax, by - ay
    denom = vx * vx + vy * vy + 1e-12
    s = np.clip(((px - ax) * vx + (py - ay) * vy) / denom, 0.0, 1.0)
    dx = px - (ax + s * vx)
    dy = py - (ay + s * vy)
    return np.hypot(dx, dy), s


def _draw_pale_spider(canvas: np.ndarray, spi: PaleSpider, t: float) -> None:
    """Blend a pale translucent procedural spider (small body + 8 bent thin legs) onto `canvas` in place."""
    env = _envelope(t, spi.t_start, spi.fade_in, spi.hold, spi.fade_out)
    if env <= 1e-4:
        return
    h, w = canvas.shape[:2]
    dt = max(0.0, t - spi.t_start)
    span = spi.span_frac * h
    cx = (spi.nx + spi.crawl_vx * dt) * w
    cy = (spi.ny + spi.crawl_vy * dt) * h

    rad = int(math.ceil(span * 0.72))
    x0 = max(0, int(math.floor(cx - rad)))
    x1 = min(w, int(math.ceil(cx + rad)))
    y0 = max(0, int(math.floor(cy - rad)))
    y1 = min(h, int(math.ceil(cy + rad)))
    if x1 <= x0 or y1 <= y0:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
    # Local rotated coordinates normalized by `span`, x along body heading, y sideways.
    ca, sa = math.cos(-spi.angle), math.sin(-spi.angle)
    dx, dy = (xx - cx) / max(span, 1.0), (yy - cy) / max(span, 1.0)
    lx = dx * ca - dy * sa
    ly = dx * sa + dy * ca

    px_unit = 1.0 / max(span, 1.0)
    aa = max(px_unit * 1.4, 0.012)

    # Small oval abdomen + smaller cephalothorax, slightly translucent inside with brighter rim.
    d_abd = np.hypot((lx + 0.075) / 0.095, ly / 0.068)
    d_ceph = np.hypot((lx - 0.045) / 0.055, ly / 0.046)
    d_body = np.minimum(d_abd, d_ceph)
    body_fill = (1.0 - _smoothstep(0.95 - aa * 4, 1.05 + aa * 4, d_body)) * 0.55
    body_rim = np.exp(-((d_body - 0.92) / max(0.18, aa * 5)) ** 2) * 0.85
    mask = np.clip(body_fill + body_rim, 0.0, 1.0)

    # 8 articulated two-segment curved legs (4 on left side, 4 on right side), fanned evenly round the body.
    base_angles = (-0.98, -0.32, 0.34, 1.00)
    leg_lengths = (0.50, 0.45, 0.45, 0.52)
    for side in (-1.0, 1.0):
        for idx, (ba, ll) in enumerate(zip(base_angles, leg_lengths)):
            j_idx = (0 if side < 0 else 8) + idx * 2
            jit_a = spi.leg_jitter[j_idx] * 0.75
            jit_b = spi.leg_jitter[j_idx + 1] * 0.75
            twitch = 0.055 * math.sin(4.2 * t + spi.twitch_phase + idx * 1.7 + side)
            ax = 0.035 - idx * 0.024
            ay = side * 0.034
            ang1 = side * (math.pi * 0.5) - side * ba * 0.65 + jit_a + twitch
            kx = ax + math.cos(ang1) * (ll * 0.52)
            ky = ay + math.sin(ang1) * (ll * 0.52)
            ang2 = ang1 - side * (0.34 + jit_b * 0.45) + twitch * 0.7
            tx = kx + math.cos(ang2) * (ll * 0.56)
            ty = ky + math.sin(ang2) * (ll * 0.56)

            d1, s1 = _seg_dist(lx, ly, ax, ay, kx, ky)
            d2, s2 = _seg_dist(lx, ly, kx, ky, tx, ty)
            w1 = (0.012 - 0.003 * s1) + aa * 0.65
            w2 = (0.009 - 0.004 * s2) + aa * 0.55
            leg1 = 1.0 - _smoothstep(w1 * 0.45, w1 * 1.45, d1)
            leg2 = 1.0 - _smoothstep(w2 * 0.45, w2 * 1.45, d2)
            mask = np.maximum(mask, np.maximum(leg1, leg2) * 0.92)

    alpha = np.clip(mask * spi.solidity * env, 0.0, 0.60)[..., None]
    pale_col = np.array([0.85, 0.82, 0.77])[None, None, :]
    patch = canvas[y0:y1, x0:x1]
    # Translucent screen-like ghostly pale blend.
    canvas[y0:y1, x0:x1] = patch * (1.0 - 0.55 * alpha) + pale_col * alpha


def _draw_darting_speck(canvas: np.ndarray, spk: DartingSpeck, t: float) -> None:
    """Blend a tiny dark darting speck along a curved Bezier path onto `canvas` in place."""
    u = (t - spk.t_start) / max(spk.duration, 1e-6)
    if u <= 0.0 or u >= 1.0:
        return
    # Smooth ease-in/out opacity envelope so specks never pop abruptly on a single frame.
    f = spk.fade_frac
    if u < f:
        env = float(_smoothstep(0.0, f, u))
    elif u > 1.0 - f:
        env = float(_smoothstep(0.0, f, 1.0 - u))
    else:
        env = 1.0

    # Slightly ease spatial speed along the dart arc.
    s = u * u * (3.0 - 2.0 * u)
    inv = 1.0 - s
    nx = inv * inv * spk.x0 + 2.0 * inv * s * spk.cx + s * s * spk.x1
    ny = inv * inv * spk.y0 + 2.0 * inv * s * spk.cy + s * s * spk.y1
    # Instantaneous tangent for heading orientation.
    vx = 2.0 * inv * (spk.cx - spk.x0) + 2.0 * s * (spk.x1 - spk.cx)
    vy = 2.0 * inv * (spk.cy - spk.y0) + 2.0 * s * (spk.y1 - spk.cy)
    ang = math.atan2(vy, vx)

    h, w = canvas.shape[:2]
    sz = spk.size_frac * h
    cx, cy = nx * w, ny * h
    rad = int(math.ceil(sz * 1.4)) + 2
    x0 = max(0, int(math.floor(cx - rad)))
    x1 = min(w, int(math.ceil(cx + rad)))
    y0 = max(0, int(math.floor(cy - rad)))
    y1 = min(h, int(math.ceil(cy + rad)))
    if x1 <= x0 or y1 <= y0:
        return

    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
    ca, sa = math.cos(-ang), math.sin(-ang)
    dx, dy = (xx - cx) / max(sz, 1.0), (yy - cy) / max(sz, 1.0)
    lx = dx * ca - dy * sa
    ly = dx * sa + dy * ca

    # Elongated tiny dark insect body + subtle motion tail behind it + faint side leg blur.
    body = np.exp(-((lx / 0.55) ** 2 + (ly / 0.24) ** 2))
    tail = np.exp(-(((lx + 0.55) / 0.65) ** 2 + (ly / 0.16) ** 2)) * 0.45
    legs = np.exp(-((lx / 0.35) ** 2 + (ly / 0.52) ** 2)) * 0.28
    mask = np.clip(body + tail + legs, 0.0, 1.0)

    alpha = np.clip(mask * spk.solidity * env, 0.0, 0.72)[..., None]
    dark_col = np.array([0.02, 0.018, 0.016])[None, None, :]
    patch = canvas[y0:y1, x0:x1]
    canvas[y0:y1, x0:x1] = patch * (1.0 - alpha) + dark_col * alpha


def render_on_frame(
    rgb_u8: np.ndarray,
    figures: list[ShadowFigure],
    spiders: list[PaleSpider],
    specks: list[DartingSpeck],
    t: float,
) -> np.ndarray:
    """Render all active things at time `t` onto `rgb_u8` and return a new uint8 RGB array."""
    canvas = rgb_u8.astype(np.float64) / 255.0
    for fig in figures:
        _draw_shadow_figure(canvas, fig, t)
    for spi in spiders:
        _draw_pale_spider(canvas, spi, t)
    for spk in specks:
        _draw_darting_speck(canvas, spk, t)
    return np.rint(np.clip(canvas, 0.0, 1.0) * 255.0).astype(np.uint8)


def write_sheets(dim_photo: Path, dim_scene: Path | None, out_dir: Path, seed: int) -> None:
    """Write two 2x2 JPEG sheets (< 1 MiB each): time progression on dimmed photo, and kinds/seeds on scene."""
    out_dir.mkdir(parents=True, exist_ok=True)
    im_p = Image.open(dim_photo).convert("RGB")
    h_t = 432
    w_t = round(im_p.width * h_t / im_p.height)
    base_p = np.asarray(im_p.resize((w_t, h_t), Image.Resampling.LANCZOS), dtype=np.uint8)

    figs, spis, spks = build_schedule(base_p, seed=seed, duration=6.0, n_figures=3, n_spiders=3, n_specks=14)
    # Sheet 1: 4 moments across a 6-second life (0.9s, 2.1s, 3.5s, 4.8s) on the dimmed photograph.
    times = (0.9, 2.1, 3.5, 4.8)
    sheet1 = Image.new("RGB", (w_t * 2, h_t * 2))
    for i, tt in enumerate(times):
        fr = render_on_frame(base_p, figs, spis, spks, tt)
        sheet1.paste(Image.fromarray(fr, "RGB"), ((i % 2) * w_t, (i // 2) * h_t))
    sheet1.save(out_dir / "added-things-progression.jpg", format="JPEG", quality=88, optimize=True)

    # Sheet 2: isolated kinds + darkened synthetic scene (top-left figures only, top-right spiders only,
    # bottom-left specks + spiders on different seed, bottom-right all three on dimmed synthetic scene).
    sc_path = dim_scene if (dim_scene is not None and dim_scene.is_file()) else dim_photo
    im_s = Image.open(sc_path).convert("RGB").resize((w_t, h_t), Image.Resampling.LANCZOS)
    base_s = np.asarray(im_s, dtype=np.uint8)

    figs2, spis2, spks2 = build_schedule(base_p, seed=seed + 19, duration=6.0, n_figures=2, n_spiders=4, n_specks=16)
    figs_s, spis_s, spks_s = build_schedule(base_s, seed=seed + 7, duration=6.0, n_figures=3, n_spiders=3, n_specks=14)

    tiles2 = [
        render_on_frame(base_p, figs, [], [], 2.1),
        render_on_frame(base_p, [], spis, [], 2.1),
        render_on_frame(base_p, [], spis2, spks2, 2.4),
        render_on_frame(base_s, figs_s, spis_s, spks_s, 2.2),
    ]
    sheet2 = Image.new("RGB", (w_t * 2, h_t * 2))
    for i, fr in enumerate(tiles2):
        sheet2.paste(Image.fromarray(fr, "RGB"), ((i % 2) * w_t, (i // 2) * h_t))
    sheet2.save(out_dir / "added-things-kinds.jpg", format="JPEG", quality=88, optimize=True)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Add procedural dim-room figures, pale spiders, and darting specks.")
    p.add_argument("input", type=Path, help="Input image file, or folder of PNG frames.")
    p.add_argument("-o", "--output", type=Path, required=True, help="Output image file or folder.")
    p.add_argument("--seed", type=int, default=42, help="Seed for deterministic placement and timing.")
    p.add_argument("--time", type=float, default=2.2, help="Time in seconds when rendering a single still frame.")
    p.add_argument("--clip-seconds", type=float, default=0.0, help="If > 0 on a single picture, write a folder of frames.")
    p.add_argument("--fps", type=int, default=24, help="Frames per second for folder input or --clip-seconds.")
    p.add_argument("--figures", type=int, default=3, help="Number of standing shadow figures over the clip.")
    p.add_argument("--spiders", type=int, default=3, help="Number of pale translucent spiders over the clip.")
    p.add_argument("--specks", type=int, default=14, help="Number of dark darting specks over the clip.")
    p.add_argument("--speck-solidity-cap", type=float, default=0.62, help="Upper bound on speck solidity.")
    p.add_argument("--speck-size-scale", type=float, default=1.0, help="Multiplier on speck size (1.0 is default safe).")
    p.add_argument("--sheets-scene", type=Path, default=None, help="If set, write both JPEG sheets into --output folder.")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.sheets_scene is not None:
        write_sheets(args.input, args.sheets_scene, args.output, args.seed)
        return 0

    if args.input.is_dir():
        paths = sorted(args.input.glob("*.png"))
        if not paths:
            raise SystemExit(f"no PNG frames in {args.input}")
        first = np.asarray(Image.open(paths[0]).convert("RGB"), dtype=np.uint8)
        dur = len(paths) / max(1, args.fps)
        figs, spis, spks = build_schedule(
            first,
            args.seed,
            dur,
            n_figures=args.figures,
            n_spiders=args.spiders,
            n_specks=args.specks,
            speck_solidity_cap=args.speck_solidity_cap,
            speck_size_scale=args.speck_size_scale,
        )
        args.output.mkdir(parents=True, exist_ok=True)
        for i, p in enumerate(paths):
            fr = np.asarray(Image.open(p).convert("RGB"), dtype=np.uint8)
            out = render_on_frame(fr, figs, spis, spks, i / args.fps)
            Image.fromarray(out, "RGB").save(args.output / p.name)
        return 0

    base = np.asarray(Image.open(args.input).convert("RGB"), dtype=np.uint8)
    if args.clip_seconds > 0.0:
        n_frames = max(1, int(round(args.clip_seconds * args.fps)))
        figs, spis, spks = build_schedule(
            base,
            args.seed,
            args.clip_seconds,
            n_figures=args.figures,
            n_spiders=args.spiders,
            n_specks=args.specks,
            speck_solidity_cap=args.speck_solidity_cap,
            speck_size_scale=args.speck_size_scale,
        )
        args.output.mkdir(parents=True, exist_ok=True)
        for i in range(n_frames):
            out = render_on_frame(base, figs, spis, spks, i / args.fps)
            Image.fromarray(out, "RGB").save(args.output / f"frame_{i:04d}.png")
        return 0

    dur = max(6.0, args.time + 2.0)
    figs, spis, spks = build_schedule(
        base,
        args.seed,
        dur,
        n_figures=args.figures,
        n_spiders=args.spiders,
        n_specks=args.specks,
        speck_solidity_cap=args.speck_solidity_cap,
        speck_size_scale=args.speck_size_scale,
    )
    out = render_on_frame(base, figs, spis, spks, args.time)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(out, "RGB").save(args.output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
