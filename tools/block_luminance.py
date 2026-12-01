"""Luminance of every frame on a coarse grid of blocks. Usage: block_luminance.py VIDEO OUT.npy"""
import subprocess, sys
import numpy as np
video, out = sys.argv[1], sys.argv[2]
w, h = 32, 18
p = subprocess.Popen(["ffmpeg", "-v", "quiet", "-nostdin", "-i", video, "-vf", f"scale={w}:{h}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
rows = []
while True:
    b = p.stdout.read(w * h * 3)
    if len(b) < w * h * 3: break
    f = np.frombuffer(b, np.uint8).reshape(h, w, 3).astype(np.float32) / 255
    lin = np.where(f <= 0.04045, f / 12.92, ((f + 0.055) / 1.055) ** 2.4)
    rows.append(lin @ np.array([0.2126, 0.7152, 0.0722], np.float32))
p.wait(); np.save(out, np.array(rows, np.float32)); print(len(rows))
