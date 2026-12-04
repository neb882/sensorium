"""Second try at cortical form constants: crisp cells, woven tunnels, nested layers, and screen-fixed dot rings.

Built to docs/exchange/015-build-geometry-nearer-the-references.request.md. Uses NumPy and Pillow (and
ffmpeg if an MP4 is requested alongside a clip folder). Not part of the core `sensorium` package, but it
imports `sensorium.flash` to count a clip's flashing before it is encoded, so run it with `uv run` from the
repository (`uv run python docs/research/geometry/cortex_try2.py ...`). Every strength and layout figure is
guessed and unrated.

Video (--clip FOLDER --mp4 FILE): the frames written to FOLDER are counted for flashing, at --fps, before
ffmpeg runs, and one line gives the worst block, the whole frame and the limit. A clip over the limit (a block
flashing more than 3 times in a second, or the area rule broken) is encoded all the same, with one warning
line (FL-07). FOLDER must be new or empty, since ffmpeg reads every numbered
frame there up to the first gap and frames left by a longer run would be encoded without being counted; a
FOLDER that holds anything, or a file under its name, ends the script with status 2 before anything is drawn.

Like `cortex_try.py`, every mode maps each pixel `(x, y)` to log-polar visual-cortex coordinates
`(X, Y) = (log(r + r0), theta)` around the frame's centre, then evaluates a periodic pattern on the cortex
and maps it back. What changes here:

- **Conformal cell proportions and analytic anti-aliasing:** default ring counts follow the conformal ratio
  `symmetry * log((0.92 + r0) / r0) / (2 * pi)`, so cortical squares map to round beads and square/hex
  vaults rather than stretched ovals. Signed distances are anti-aliased against the local cortical pixel
  footprint so lines and dots stay sharp from the outer edge into the centre without kinks.
- **Seamless colour per cell and band:** colours are indexed by integer cortical coordinates wrapped cleanly
  to divisors of `symmetry`, so no colour seam ever appears along the angle wrap line.
- **Overlapping weave, sculpted terraces, and tunnel depth:** `woven` draws two counter-spiraling braided
  ribbon families with over/under occlusion shadows and dense double-row diamond tiles; `terraced` draws
  multi-step relief walls around glowing central jewels; `filigree` nests two aligned stained-glass layers;
  all tunnel modes shade darker into the receding centre.
- **Flight and flash safety:** `--seconds T` advances the pattern outward in cortical depth (or renders `T`
  seconds of frames when paired with `--clip FOLDER`). Default flight speed (`0.22` rings/s) and moderate
  luminance steps stay at or below 2.5 flashes per second in every block under `uv run sensorium flash`.
"""

from __future__ import annotations

import argparse
import math
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

from sensorium import flash


def _srgb_to_linear(c: np.ndarray) -> np.ndarray:
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _linear_to_srgb(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * (c ** (1.0 / 2.4)) - 0.055)


def _smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / np.maximum(edge1 - edge0, 1e-9), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _aa_step(edge: float, x: np.ndarray, aa: np.ndarray) -> np.ndarray:
    """Crisp anti-aliased step from 0 (x < edge) to 1 (x > edge) over local width `aa`."""
    w = np.maximum(aa, 1e-4)
    return _smoothstep(-w, w, x - edge)


def conformal_rings(symmetry: int, r0: float) -> float:
    """Ring count from centre to edge that keeps cortical cells square (`du == dv` in image pixels)."""
    span = math.log((0.92 + r0) / r0)
    return symmetry * span / (2.0 * math.pi)


def _cortex_coords(h: int, w: int, rings: float, symmetry: int, t: float, speed: float, r0: float = 0.025):
    """Return cortical coordinates `(u, v)` in cell units, radius `r`, angle `th`, and local AA width."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float64)
    cx, cy = (w - 1) * 0.5, (h - 1) * 0.5
    dx, dy = (xx - cx) / h, (yy - cy) / h
    r = np.hypot(dx, dy)
    th = np.arctan2(dy, dx)  # [-pi, pi]

    span = math.log((0.92 + r0) / r0)
    log_r = np.log(r + r0)
    u = rings * (log_r - math.log(r0)) / span - speed * t
    v = symmetry * (th + math.pi) / (2.0 * math.pi)

    du_px = rings / (span * (r + r0) * h)
    dv_px = symmetry / (2.0 * math.pi * np.maximum(r, 0.004) * h)
    aa = np.maximum(du_px, dv_px) * 1.15
    return u, v, r, th, aa


def _palette_lookup(idx: np.ndarray, table: list[tuple[float, float, float]]) -> np.ndarray:
    arr = np.asarray(table, dtype=np.float64)
    return arr[idx % len(table)]


def _seamless_period(symmetry: int, max_colours: int) -> int:
    """Largest divisor of `symmetry` up to `max_colours`, preventing any hue seam at theta = +-pi."""
    for n in range(min(symmetry, max_colours), 1, -1):
        if symmetry % n == 0:
            return n
    return 1


def render_woven(h: int, w: int, symmetry: int, rings: float, t: float, speed: float, pulse: float) -> np.ndarray:
    """5-fold (or N-fold) spiraling interwoven diamond-tiled tunnel (nearer Video 7, 34:02 to 34:12)."""
    r0 = 0.020
    u, v, r, th, aa = _cortex_coords(h, w, rings, symmetry, t, speed, r0=r0)
    s1 = u + v
    s2 = u - v
    wob1 = 0.075 * np.sin(2.0 * math.pi * s2)
    wob2 = 0.075 * np.sin(2.0 * math.pi * s1)
    p1 = s1 + wob1
    p2 = s2 + wob2

    f1 = p1 - np.floor(p1) - 0.5
    f2 = p2 - np.floor(p2) - 0.5
    i1 = np.floor(p1).astype(np.int64)
    i2 = np.floor(p2).astype(np.int64)

    aa_s = aa * 1.4
    half_w = 0.35
    m1 = 1.0 - _aa_step(half_w, np.abs(f1), aa_s)
    m2 = 1.0 - _aa_step(half_w, np.abs(f2), aa_s)
    cyl1 = np.sqrt(np.clip(1.0 - (f1 / half_w) ** 2, 0.0, 1.0))
    cyl2 = np.sqrt(np.clip(1.0 - (f2 / half_w) ** 2, 0.0, 1.0))

    def strand_color(across: np.ndarray, along: np.ndarray, cyl: np.ndarray) -> np.ndarray:
        # Two staggered rows of small diamond tiles across each golden braided ribbon (4 tiles per crossing).
        a_norm = (across / half_w + 1.0) * 1.15  # ~2.3 tiles across width
        b_norm = along * 4.0
        # Diagonal diamond lattice inside the strand.
        d1 = a_norm + b_norm
        d2 = a_norm - b_norm
        df1 = d1 - np.floor(d1) - 0.5
        df2 = d2 - np.floor(d2) - 0.5
        # Seamless cell ID using parity of tile coords (invariant under integer shifts of `along`).
        tid = (np.floor(d1).astype(np.int64) + np.floor(d2).astype(np.int64)) & 3

        d_edge = np.maximum(np.abs(df1), np.abs(df2))
        d_ctr = np.hypot(df1, df2)
        aa_d = aa_s * 3.8

        in_tile = 1.0 - _aa_step(0.40, d_edge, aa_d)
        in_border = _aa_step(0.28, d_edge, aa_d) * in_tile
        in_core = 1.0 - _aa_step(0.24, d_edge, aa_d)
        in_eye = 1.0 - _aa_step(0.10, d_ctr, aa_d)

        rib_col = np.array([0.94, 0.62, 0.08])
        rim_highlight = np.array([1.00, 0.90, 0.42])
        cell_pal = [
            (0.20, 0.09, 0.30),  # deep indigo-violet
            (0.40, 0.11, 0.10),  # dark crimson-rust
            (0.15, 0.14, 0.34),  # deep royal blue-violet
            (0.46, 0.17, 0.06),  # burnt amber-brown
        ]
        border_col = np.array([0.64, 0.22, 0.04])
        eye_col = np.array([0.99, 0.92, 0.64])

        c_cell = _palette_lookup(tid, cell_pal)
        base = rib_col * (0.50 + 0.62 * cyl[..., None])
        edge_glow = _aa_step(0.25, np.abs(across), aa_s) * (1.0 - _aa_step(half_w, np.abs(across), aa_s))
        base = base * (1.0 - 0.52 * edge_glow[..., None]) + rim_highlight * (0.52 * edge_glow[..., None])

        col = base * (1.0 - in_tile[..., None]) + border_col * (in_border[..., None] * (0.45 + 0.55 * cyl[..., None]))
        col = col * (1.0 - in_core[..., None]) + c_cell * (in_core[..., None] * (0.60 + 0.50 * cyl[..., None]))
        col = col * (1.0 - in_eye[..., None]) + eye_col * in_eye[..., None]
        return col

    c1 = strand_color(f1, s2, cyl1)
    c2 = strand_color(f2, s1, cyl2)

    over1 = ((i1 + i2) & 1) == 0
    shadow_on_2 = 1.0 - 0.68 * (1.0 - _aa_step(half_w + 0.09, np.abs(f1), aa_s))
    shadow_on_1 = 1.0 - 0.68 * (1.0 - _aa_step(half_w + 0.09, np.abs(f2), aa_s))

    bg = np.array([0.11, 0.055, 0.015])[None, None, :] * (0.45 + 0.55 * np.clip(r / 0.5, 0.0, 1.0))[..., None]
    out_a = bg * (1.0 - m2[..., None]) + (c2 * shadow_on_2[..., None]) * m2[..., None]
    out_a = out_a * (1.0 - m1[..., None]) + c1 * m1[..., None]

    out_b = bg * (1.0 - m1[..., None]) + (c1 * shadow_on_1[..., None]) * m1[..., None]
    out_b = out_b * (1.0 - m2[..., None]) + c2 * m2[..., None]

    rgb = np.where(over1[..., None], out_a, out_b)

    # Deeper background weave peeking through the gaps for extra multi-layer tunnel depth.
    u_bg = u * 1.5 + 0.5
    v_bg = v * 1.5
    gap = (1.0 - m1) * (1.0 - m2)
    rib_bg = 0.5 + 0.5 * np.cos(2.0 * math.pi * (u_bg + v_bg)) * np.cos(2.0 * math.pi * (u_bg - v_bg))
    deep_layer = np.array([0.42, 0.24, 0.04]) * (0.25 + 0.75 * (rib_bg ** 2))[..., None]
    rgb = rgb + gap[..., None] * deep_layer * 0.50

    depth = 0.30 + 0.70 * np.clip((r / 0.42) ** 0.55, 0.0, 1.0)
    core_fade = _smoothstep(0.010, 0.045, r)
    breath = 1.0 + pulse * 0.14 * math.sin(2.0 * math.pi * 0.45 * t)
    rgb = rgb * (depth * breath)[..., None] * (0.35 + 0.65 * core_fade[..., None])
    return np.clip(rgb, 0.0, 1.0)


def render_terraced(h: int, w: int, symmetry: int, rings: float, t: float, speed: float, palette: str) -> np.ndarray:
    """6-fold (or N-fold) crisp terraced architectural cells with glowing central jewels (nearer Video 7, 32:00 to 32:12)."""
    r0 = 0.028
    u, v, r, th, aa = _cortex_coords(h, w, rings, symmetry, t, speed, r0=r0)
    iu = np.floor(u).astype(np.int64)
    v_stagger = v + 0.5 * (iu & 1)
    iw = np.floor(v_stagger).astype(np.int64) % symmetry

    fu = u - np.floor(u) - 0.5
    fv = v_stagger - np.floor(v_stagger) - 0.5

    d_box = (np.abs(fu) ** 3.2 + np.abs(fv) ** 3.2) ** (1.0 / 3.2)
    d_rad = np.hypot(fu, fv)
    aa_c = aa * 1.25

    # Crisp thin recessed grooves separating three sculpted stepped walls.
    g1 = 1.0 - _aa_step(0.015, np.abs(d_box - 0.45), aa_c)
    g2 = 1.0 - _aa_step(0.014, np.abs(d_box - 0.35), aa_c)
    g3 = 1.0 - _aa_step(0.013, np.abs(d_box - 0.25), aa_c)
    grooves = np.maximum(g1, np.maximum(g2, g3))

    # Soft directional contact shadow tucked just inside each terrace ledge.
    shade_step = (
        0.09 * np.exp(-((d_box - 0.435) / 0.028) ** 2)
        + 0.09 * np.exp(-((d_box - 0.335) / 0.026) ** 2)
        + 0.08 * np.exp(-((d_box - 0.235) / 0.024) ** 2)
    )
    bevel = np.clip(0.5 - 0.55 * fu - 0.35 * fv, 0.0, 1.0)
    step_lift = (
        0.74
        + 0.07 * (1.0 - _aa_step(0.45, d_box, aa_c))
        + 0.07 * (1.0 - _aa_step(0.35, d_box, aa_c))
        + 0.07 * (1.0 - _aa_step(0.25, d_box, aa_c))
    )
    relief = np.clip(step_lift * (0.88 + 0.16 * bevel) - shade_step, 0.0, 1.0) * (1.0 - 0.36 * grooves)

    orb_rim = 1.0 - _aa_step(0.155, d_rad, aa_c)
    orb_core = 1.0 - _aa_step(0.115, d_rad, aa_c)
    orb_halo = np.exp(-((d_rad / 0.21) ** 2)) * 0.42

    # Fine 2x nested beads tucked along the outer cell corners (aligned harmonic, zero kinks).
    fu2 = (u * 2.0) - np.floor(u * 2.0) - 0.5
    fv2 = (v_stagger * 2.0) - np.floor(v_stagger * 2.0) - 0.5
    sub_bead = (1.0 - _aa_step(0.12, np.hypot(fu2, fv2), aa_c * 2.0)) * _aa_step(0.41, d_box, aa_c)

    if palette == "ivory":
        wall_pal = [
            (0.84, 0.85, 0.86),
            (0.80, 0.81, 0.83),
            (0.87, 0.87, 0.86),
        ]
        orb_col = np.array([1.00, 0.95, 0.26])
        orb_edge_col = np.array([0.92, 0.91, 0.88])
        groove_tint = np.array([0.30, 0.32, 0.36])
    else:
        wall_pal = [
            (0.14, 0.46, 0.58),
            (0.30, 0.22, 0.58),
            (0.14, 0.52, 0.38),
        ]
        orb_col = np.array([1.00, 0.84, 0.26])
        orb_edge_col = np.array([0.66, 0.90, 0.96])
        groove_tint = np.array([0.04, 0.06, 0.10])

    p_n = _seamless_period(symmetry, len(wall_pal))
    cell_id = (iu + iw) % p_n
    wall_col = _palette_lookup(cell_id, wall_pal[:p_n])
    rgb = wall_col * relief[..., None] + groove_tint * (grooves[..., None] * 0.35)

    rgb = rgb * (1.0 - 0.45 * sub_bead[..., None]) + orb_edge_col * (0.55 * sub_bead[..., None])
    rgb = rgb * (1.0 - 0.55 * orb_rim[..., None]) + orb_edge_col * (0.55 * orb_rim[..., None])
    rgb = rgb * (1.0 - orb_core[..., None]) + orb_col * orb_core[..., None]
    rgb = np.clip(rgb + orb_col * (orb_halo[..., None] * (0.24 if palette == "ivory" else 0.38)), 0.0, 1.0)

    # Fine swirling central core (blends smoothly inside r < 0.15).
    swirl_m = 1.0 - _smoothstep(0.055, 0.175, r)
    swirl_phase = symmetry * th + 13.0 * np.log(r + 0.015) - 2.0 * math.pi * speed * t
    swirl_rib = 0.5 + 0.5 * np.cos(swirl_phase)
    swirl_col = (
        np.array([0.78, 0.79, 0.81]) * (0.58 + 0.42 * swirl_rib[..., None])
        + np.array([1.00, 0.90, 0.30]) * ((swirl_rib ** 6)[..., None] * 0.55)
        if palette == "ivory"
        else np.array([0.10, 0.24, 0.34]) * (0.42 + 0.58 * swirl_rib[..., None])
        + np.array([0.96, 0.80, 0.28]) * ((swirl_rib ** 5)[..., None] * 0.65)
    )
    depth = (0.80 + 0.20 * np.clip(r / 0.45, 0.0, 1.0)) if palette == "ivory" else (0.36 + 0.64 * np.clip((r / 0.45) ** 0.5, 0.0, 1.0))
    rgb = rgb * (1.0 - swirl_m[..., None]) + swirl_col * swirl_m[..., None]
    rgb = rgb * depth[..., None]
    return np.clip(rgb, 0.0, 1.0)


def render_filigree(h: int, w: int, symmetry: int, rings: float, t: float, speed: float) -> np.ndarray:
    """8-fold (or N-fold) crisp nested stained-glass lattice with fine geometric outlines on deep dark ground."""
    r0 = 0.025
    u, v, r, th, aa = _cortex_coords(h, w, rings, symmetry, t, speed, r0=r0)
    p1 = u + v
    p2 = u - v
    i1 = np.floor(p1).astype(np.int64)
    i2 = np.floor(p2).astype(np.int64)
    f1 = p1 - np.floor(p1) - 0.5
    f2 = p2 - np.floor(p2) - 0.5

    d_edge = np.minimum(0.5 - np.abs(f1), 0.5 - np.abs(f2))
    d_ctr = np.hypot(f1, f2)
    aa_f = aa * 1.4

    rib_main = 1.0 - _aa_step(0.052, d_edge, aa_f)
    rib_inner = 1.0 - _aa_step(0.020, np.abs(d_edge - 0.14), aa_f)
    node_gem = 1.0 - _aa_step(0.080, d_ctr, aa_f)

    f1b = (p1 * 2.0) - np.floor(p1 * 2.0) - 0.5
    f2b = (p2 * 2.0) - np.floor(p2 * 2.0) - 0.5
    d_sub = np.minimum(0.5 - np.abs(f1b), 0.5 - np.abs(f2b))
    sub_rib = (1.0 - _aa_step(0.042, d_sub, aa_f * 2.0)) * _aa_step(0.08, d_edge, aa_f)

    facet_pal = [
        (0.07, 0.30, 0.44),  # deep cyan-slate
        (0.26, 0.11, 0.40),  # deep violet
        (0.08, 0.35, 0.24),  # deep emerald
        (0.42, 0.14, 0.18),  # deep ruby
    ]
    # Seamless cell ID: (i1 + i2) is invariant across the theta = +-pi wrap (since v jumps by +symmetry).
    # (i1 - i2) jumps by 2*symmetry, so reducing mod a divisor of 2*symmetry guarantees zero seam!
    p_n = _seamless_period(symmetry, len(facet_pal))
    cid = ((i1 + i2) + ((i1 - i2) % p_n)) % p_n
    facet = _palette_lookup(cid, facet_pal[:p_n]) * (0.55 + 0.45 * (1.0 - np.clip(d_ctr * 1.5, 0.0, 1.0)))[..., None]

    gold = np.array([0.96, 0.78, 0.30])
    cyan_line = np.array([0.45, 0.90, 0.92])
    gem_pal = [(1.00, 0.85, 0.35), (0.40, 0.95, 0.85)]
    gem_col = _palette_lookup((i1 + i2) & 1, gem_pal)

    rgb = facet
    rgb = rgb * (1.0 - 0.52 * sub_rib[..., None]) + cyan_line * (0.46 * sub_rib[..., None])
    rgb = rgb * (1.0 - 0.75 * rib_inner[..., None]) + cyan_line * (0.68 * rib_inner[..., None])
    rgb = rgb * (1.0 - rib_main[..., None]) + gold * (0.92 * rib_main[..., None])
    rgb = rgb * (1.0 - node_gem[..., None]) + gem_col * node_gem[..., None]

    depth = 0.22 + 0.78 * np.clip((r / 0.45) ** 0.6, 0.0, 1.0)
    core_fade = _smoothstep(0.012, 0.055, r)
    rgb = rgb * (depth * (0.25 + 0.75 * core_fade))[..., None]
    return np.clip(rgb, 0.0, 1.0)


def render_dots_overlay(
    bg_srgb: np.ndarray,
    symmetry: int,
    rings: float,
    t: float,
    speed: float,
    solidity: float,
    dark_gate: float,
) -> np.ndarray:
    """Screen-fixed concentric rings of crisp pinpoint dot clusters over a scene (nearer Video 7, 27:15 to 27:32)."""
    h, w = bg_srgb.shape[:2]
    r0 = 0.020
    u, v, r, th, aa = _cortex_coords(h, w, rings, symmetry, t, speed, r0=r0)

    iu = np.floor(u).astype(np.int64)
    iw = np.floor(v).astype(np.int64) % symmetry
    fu = u - np.floor(u) - 0.5
    fv = v - np.floor(v) - 0.5

    # Crisp 3x3 cluster of small round pinpoint beads with delicate luminous halo inside each cell.
    in_cluster = (np.abs(fu) < 0.34) & (np.abs(fv) < 0.34)
    su = (fu + 0.34) / 0.68 * 3.0
    sv = (fv + 0.34) / 0.68 * 3.0
    dfu = su - np.floor(su) - 0.5
    dfv = sv - np.floor(sv) - 0.5
    d_dot = np.hypot(dfu, dfv)
    aa_dot = np.maximum(aa * 4.5, 0.05)
    core_dots = np.where(in_cluster, 1.0 - _aa_step(0.145, d_dot, aa_dot), 0.0)
    halo_dots = np.where(in_cluster, np.exp(-((d_dot / 0.28) ** 2)) * 0.38, 0.0)
    dots = np.clip(core_dots + halo_dots, 0.0, 1.0)

    # Crisp thin central vanishing ring (characteristic of Video 7 at 27:22).
    ring_core = 1.0 - _aa_step(0.0045, np.abs(r - 0.026), np.full_like(r, 0.0020))
    dot_mask = np.clip(dots + 0.80 * ring_core, 0.0, 1.0) * _smoothstep(0.017, 0.024, r)

    cluster_pal = [
        (0.24, 0.94, 0.52),  # crisp emerald green
        (0.26, 0.88, 0.90),  # cyan-aqua
        (0.74, 0.98, 0.80),  # pale mint
        (0.74, 0.44, 0.94),  # soft violet-magenta
    ]
    p_n = _seamless_period(symmetry, len(cluster_pal))
    cid = (iu + iw) % p_n
    dot_col = _palette_lookup(cid, cluster_pal[:p_n])
    dot_col = dot_col * (1.0 - ring_core[..., None]) + np.array([0.84, 0.98, 0.92]) * ring_core[..., None]

    bg_lin = _srgb_to_linear(bg_srgb)
    lum = bg_lin @ np.array([0.2126, 0.7152, 0.0722])
    gate = 1.0 - dark_gate * np.clip(lum / 0.45, 0.0, 1.0)
    alpha = np.clip(solidity * gate * dot_mask, 0.0, 0.90)[..., None]

    dot_lin = _srgb_to_linear(dot_col) * 0.76
    out_lin = bg_lin * (1.0 - 0.25 * alpha) + dot_lin * alpha
    return _linear_to_srgb(out_lin)


def render_frame(
    mode: str,
    src: str,
    *,
    height: int = 540,
    symmetry: int | None = None,
    rings: float | None = None,
    t: float = 0.0,
    speed: float = 0.22,
    solidity: float = 0.78,
    dark_gate: float = 0.45,
    palette: str = "ivory",
    pulse: float = 0.0,
) -> np.ndarray:
    """Render one RGB uint8 frame (height by width by 3)."""
    if src == "black":
        w = round(height * 16 / 9)
        bg_srgb = np.full((height, w, 3), 0.02, dtype=np.float64)
    else:
        im = Image.open(src).convert("RGB")
        w = round(im.width * height / im.height)
        im = im.resize((w, height), Image.Resampling.LANCZOS)
        bg_srgb = np.asarray(im, dtype=np.float64) / 255.0

    if mode == "woven":
        sym = 5 if symmetry is None else symmetry
        rg = conformal_rings(sym, 0.020) * 1.45 if rings is None else rings
        out = render_woven(height, w, sym, rg, t, speed, pulse)
    elif mode == "terraced":
        sym = 6 if symmetry is None else symmetry
        rg = conformal_rings(sym, 0.028) if rings is None else rings
        out = render_terraced(height, w, sym, rg, t, speed, palette)
    elif mode == "filigree":
        sym = 8 if symmetry is None else symmetry
        rg = conformal_rings(sym, 0.025) if rings is None else rings
        out = render_filigree(height, w, sym, rg, t, speed)
    elif mode == "dots":
        sym = 12 if symmetry is None else symmetry
        rg = conformal_rings(sym, 0.020) if rings is None else rings
        out = render_dots_overlay(bg_srgb, sym, rg, t, speed, solidity, dark_gate)
    else:
        raise ValueError(f"unknown mode: {mode}")

    if src != "black" and mode != "dots":
        bg_lin = _srgb_to_linear(bg_srgb)
        pat_lin = _srgb_to_linear(out)
        lum = bg_lin @ np.array([0.2126, 0.7152, 0.0722])
        gate = 1.0 - dark_gate * np.clip(lum / 0.35, 0.0, 1.0)
        a = np.clip(solidity * gate, 0.0, 0.85)[..., None]
        out = _linear_to_srgb(bg_lin * (1.0 - 0.45 * a) + pat_lin * a)

    return np.rint(np.clip(out, 0.0, 1.0) * 255.0).astype(np.uint8)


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


def write_sheets(out_dir: Path, source_img: Path, scene_img: Path | None) -> None:
    """Write two 2x2 JPEG comparison sheets (< 1 MiB each) showing Level 4 tunnels and Level 3 overlays."""
    out_dir.mkdir(parents=True, exist_ok=True)
    tiles1 = [
        render_frame("woven", "black", height=432, symmetry=5, t=0.0, speed=0.35),
        render_frame("terraced", "black", height=432, symmetry=6, t=0.0, speed=0.35, palette="ivory"),
        render_frame("terraced", "black", height=432, symmetry=6, t=0.0, speed=0.35, palette="jewel"),
        render_frame("filigree", "black", height=432, symmetry=8, t=0.0, speed=0.35),
    ]
    th, tw = tiles1[0].shape[:2]
    sheet1 = Image.new("RGB", (tw * 2, th * 2))
    for idx, arr in enumerate(tiles1):
        sheet1.paste(Image.fromarray(arr, "RGB"), ((idx % 2) * tw, (idx // 2) * th))
    sheet1.save(out_dir / "cortex-try2-tunnels.jpg", format="JPEG", quality=88, optimize=True)

    sc_path = str(scene_img) if (scene_img is not None and scene_img.is_file()) else str(source_img)
    tiles2 = [
        render_frame("dots", str(source_img), height=432, symmetry=12, solidity=0.82, dark_gate=0.35),
        render_frame("dots", str(source_img), height=432, symmetry=8, solidity=0.80, dark_gate=0.60),
        render_frame("dots", sc_path, height=432, symmetry=12, solidity=0.82, dark_gate=0.35),
        render_frame("filigree", str(source_img), height=432, symmetry=8, solidity=0.52, dark_gate=0.72),
    ]
    th2, tw2 = tiles2[0].shape[:2]
    sheet2 = Image.new("RGB", (tw2 * 2, th2 * 2))
    for idx, arr in enumerate(tiles2):
        im = Image.fromarray(arr, "RGB")
        if im.size != (tw2, th2):
            im = im.resize((tw2, th2), Image.Resampling.LANCZOS)
        sheet2.paste(im, ((idx % 2) * tw2, (idx // 2) * th2))
    sheet2.save(out_dir / "cortex-try2-over-scene.jpg", format="JPEG", quality=88, optimize=True)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Second try at cortical geometry: tunnels, woven braids, and dot rings.")
    p.add_argument("--mode", choices=("woven", "terraced", "filigree", "dots", "sheets"), default="woven")
    p.add_argument("--source", default="black", help="'black' or path to a picture (e.g. docs/images/source.png).")
    p.add_argument("--scene", type=Path, default=None, help="Optional synthetic scene PNG for --mode sheets.")
    p.add_argument("--out", type=Path, default=None, help="Output image path (or folder for --mode sheets).")
    p.add_argument("--clip", type=Path, default=None, help="Write numbered PNG frames for a flight clip into FOLDER.")
    p.add_argument("--mp4", type=Path, default=None, help="Optional MP4 path encoded from --clip via ffmpeg.")
    p.add_argument("--seconds", type=float, default=0.0, help="Frame time T (single frame) or clip length T (with --clip).")
    p.add_argument("--fps", type=int, default=24, help="Frames per second when writing --clip.")
    p.add_argument("--height", type=int, default=540, help="Output frame height in pixels.")
    p.add_argument("--symmetry", type=int, default=None, help="Integer symmetry round centre (e.g. 5, 6, 8, 12).")
    p.add_argument("--rings", type=float, default=None, help="Radial cortical rings from centre to edge (default: conformal).")
    p.add_argument("--speed", type=float, default=0.22, help="Outward flight speed in cortical rings per second.")
    p.add_argument("--solidity", type=float, default=0.78, help="Overlay strength for dots/scene modes (0 to 1).")
    p.add_argument("--dark-gate", type=float, default=0.45, help="How strongly bright areas reduce the overlay (0 to 1).")
    p.add_argument("--palette", choices=("ivory", "jewel"), default="ivory", help="Palette for terraced mode.")
    p.add_argument("--pulse", type=float, default=0.0, help="Optional slow breathing pulse depth in woven mode (0 to 1).")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.mode == "sheets":
        out_dir = args.out or Path("docs/research/geometry")
        src_img = Path(args.source) if args.source != "black" else Path("docs/images/source.png")
        write_sheets(out_dir, src_img, args.scene)
        return 0

    if args.clip is not None:
        if args.mp4 is not None and (why := taken(args.clip)):
            print(f"error: {why}; ffmpeg would encode every numbered frame there, counted or not, so choose another --clip, or empty or move what is there", file=sys.stderr)
            return 2
        duration = args.seconds if args.seconds > 0.0 else 4.0
        n_frames = max(1, int(round(duration * args.fps)))
        args.clip.mkdir(parents=True, exist_ok=True)
        for i in range(n_frames):
            t = i / args.fps
            frame = render_frame(
                args.mode,
                args.source,
                height=args.height,
                symmetry=args.symmetry,
                rings=args.rings,
                t=t,
                speed=args.speed,
                solidity=args.solidity,
                dark_gate=args.dark_gate,
                palette=args.palette,
                pulse=args.pulse,
            )
            Image.fromarray(frame, "RGB").save(args.clip / f"frame_{i:04d}.png")
        if args.mp4 is not None:
            counted = count_flashing(args.clip, [f"frame_{i:04d}.png" for i in range(n_frames)], args.fps)
            if counted.over or counted.over_area:
                print(f"warning: {args.mp4} flashes over the limit; it is written all the same. Flashing pictures can trigger seizures in people with photosensitive epilepsy. Do not show it to anyone who has not been told.", file=sys.stderr)
            ff = shutil.which("ffmpeg")
            if ff is None:
                raise RuntimeError("ffmpeg not found on PATH")
            args.mp4.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(
                [
                    ff, "-v", "error", "-y",
                    "-framerate", str(args.fps),
                    "-i", str(args.clip / "frame_%04d.png"),
                    "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
                    str(args.mp4),
                ],
                check=True,
            )
        return 0

    if args.out is None:
        raise SystemExit("pass --out FILE, --clip FOLDER, or --mode sheets")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    frame = render_frame(
        args.mode,
        args.source,
        height=args.height,
        symmetry=args.symmetry,
        rings=args.rings,
        t=args.seconds,
        speed=args.speed,
        solidity=args.solidity,
        dark_gate=args.dark_gate,
        palette=args.palette,
        pulse=args.pulse,
    )
    Image.fromarray(frame, "RGB").save(args.out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
