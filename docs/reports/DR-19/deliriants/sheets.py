"""Pairs of frames side by side, labelled, as JPEG under 400,000 bytes. python sheets.py OUT COLS WIDTH LABEL=FILE ..."""
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, width, *items = sys.argv[1:]
cols, width = int(cols), int(width)
font = ImageFont.load_default(size=18)
cells = []
for it in items:
    label, f = it.split('=', 1)
    im = Image.open(f).convert('RGB')
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    c = Image.new('RGB', (width, im.height + 26), 'white')
    ImageDraw.Draw(c).text((4, 2), label, fill='black', font=font)
    c.paste(im, (0, 26)); cells.append(c)
h = max(c.height for c in cells)
s = Image.new('RGB', (cols * (width + 6) - 6, -(-len(cells) // cols) * (h + 6) - 6), 'white')
for i, c in enumerate(cells): s.paste(c, (i % cols * (width + 6), i // cols * (h + 6)))
for q in range(90, 40, -4):
    s.save(out, quality=q, optimize=True)
    import os
    if os.path.getsize(out) < 390000: break
print(out, s.size, q, os.path.getsize(out))
