"""The figures of FX-103 over folders of frames that draw.mjs made: uv run python docs/work-orders/FX-103/figures.py BEFORE [AFTER]

flat    the share of 16 by 9 blocks with no detail in light and dark: at 640 by 360, the lightness (L*) less its own blur of 6
        pixels has an rms under 5 in the block
hues    how many of 12 parts of the colour wheel the frame's colour is spread over, by chroma: 1 is one hue, 12 all of them
chroma  the mean of a pixel's largest colour less its least, 0 to 1
near    how far, in the mean of 16 by 9 blocks in Lab, the frame is from the likest of another version at the same second
moved   with two folders: how far each frame has moved, in Lab, pixel by pixel at 640 by 360
A frame that is under a change of place (a flare, a dark) is left out of the sums by hand: name its versions and second in COVERED.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

FLAT = 5.0
COVERED = {"v02-16", "v07-16", "v11-16", "v14-16", "v21-16"}  # level 0.95 and the page's course


def lab(image):
    a = np.asarray(image, dtype=np.float32) / 255
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    to_xyz = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]], dtype=np.float32)
    x = a @ to_xyz.T / np.array([0.9505, 1, 1.089], dtype=np.float32)
    f = np.where(x > 0.008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def blurred(a, sigma):
    r = int(3 * sigma + 0.5)
    k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2 * sigma * sigma))
    k /= k.sum()
    for axis in (0, 1):
        pad = [(r, r) if i == axis else (0, 0) for i in (0, 1)]
        b = np.pad(a, pad, mode="edge")
        a = sum(w * np.take(b, range(i, i + a.shape[axis]), axis=axis) for i, w in enumerate(k))
    return a


def figures(path):
    image = Image.open(path).convert("RGB")
    full = lab(image.resize((640, 360), Image.BOX))
    fine = full[..., 0] - blurred(full[..., 0], 6.0)
    block = np.sqrt((fine**2).reshape(9, 40, 16, 40).mean((1, 3)))
    a = np.asarray(image.resize((320, 180), Image.BOX), dtype=np.float32) / 255
    high, chroma = a.max(-1), a.max(-1) - a.min(-1)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d = np.maximum(chroma, 1e-6)
    hue = np.where(high == r, ((g - b) / d) % 6, np.where(high == g, (b - r) / d + 2, (r - g) / d + 4))
    part = np.bincount((np.floor(hue * 2).astype(int) % 12).ravel(), weights=chroma.ravel(), minlength=12)
    part = part[part > 0] / part.sum()
    return {
        "name": path.stem,
        "flat": float((block < FLAT).mean()),
        "hues": float(np.exp(-(part * np.log(part)).sum())),
        "chroma": float(chroma.mean()),
        "coarse": full.reshape(9, 40, 16, 40, 3).mean((1, 3)),
        "lab": full,
    }


def apart(a, b):
    return float(np.sqrt(((a - b) ** 2).sum(-1)).mean())


def main(folders):
    sets = []
    for folder in folders:
        frames = [figures(f) for f in sorted(Path(folder).glob("*.jpg")) if f.stem not in COVERED]
        for one in frames:
            second = one["name"].split("-")[1]
            beside = [q for q in frames if q is not one and q["name"].split("-")[1] == second]
            one["near"] = min((apart(one["coarse"], q["coarse"]) for q in beside), default=99.0)
        sets.append(frames)
    for i, one in enumerate(sets[0]):
        lines = [f"flat {s[i]['flat']:.2f} hues {s[i]['hues']:.1f} chroma {s[i]['chroma']:.2f} near {s[i]['near']:.0f}" for s in sets]
        moved = f"  moved {apart(one['lab'], sets[1][i]['lab']):.0f}" if len(sets) > 1 else ""
        print(f"{one['name']}  " + "  |  ".join(lines) + moved)
    for folder, frames in zip(folders, sets):
        each = {k: np.array([f[k] for f in frames]) for k in ("flat", "hues", "chroma", "near")}
        print(
            f"{folder}: {len(frames)} frames. flat {each['flat'].mean():.3f} in the mean, {each['flat'].max():.2f} at most, "
            f"over a quarter in {(each['flat'] > 0.25).sum()}; hues {np.median(each['hues']):.2f} in the median, under 3.5 in "
            f"{(each['hues'] < 3.5).sum()}; chroma {each['chroma'].mean():.3f}; near {np.median(each['near']):.1f} in the median, "
            f"{each['near'].min():.1f} at least"
        )


if __name__ == "__main__":
    main(sys.argv[1:])
