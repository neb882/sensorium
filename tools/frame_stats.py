"""Per-frame numbers for a video: brightness, colourfulness, sharpness and change from the frame before.
Usage: frame_stats.py VIDEO OUT.npz [width height]"""
import subprocess, sys
import numpy as np

video, out = sys.argv[1], sys.argv[2]
w, h = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (320, 180)
proc = subprocess.Popen(["ffmpeg", "-v", "error", "-nostdin", "-i", video, "-vf", f"scale={w}:{h}:flags=area",
                         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
rows, prev = [], None
size = w * h * 3
while True:
    buf = proc.stdout.read(size)
    if len(buf) < size:
        break
    f = np.frombuffer(buf, np.uint8).reshape(h, w, 3).astype(np.float32) / 255
    lin = np.where(f <= 0.04045, f / 12.92, ((f + 0.055) / 1.055) ** 2.4)
    y = lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    luma = f.mean(-1)
    sat = (f.max(-1) - f.min(-1)).mean()
    lap = np.abs(4 * luma[1:-1, 1:-1] - luma[:-2, 1:-1] - luma[2:, 1:-1] - luma[1:-1, :-2] - luma[1:-1, 2:]).mean()
    diff = np.abs(f - prev).mean() if prev is not None else 0.0
    rows.append((y.mean(), luma.mean(), sat, lap, diff))
    prev = f
proc.wait()
a = np.array(rows, np.float32)
np.savez(out, y=a[:, 0], luma=a[:, 1], sat=a[:, 2], lap=a[:, 3], diff=a[:, 4])
print(len(a), "frames")
