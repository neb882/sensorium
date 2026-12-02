"""A sheet of what each channel of one layer draws. Not part of the sensorium package, and not run by the test suite.

usage: dream_channels.py NETWORK LAYER OUT.png [--first 0] [--count 64] [--tile 128] [--cols 8] [--noise 0.05]
                         [--steps 30] [--rate 0.02] [--smallest 90] [--scale 1.4] [--seed 0] [--device cuda|cpu]
                         [--repeatable] [--weights-dir DIR]

A layer's response is a stack of maps, one a "channel", and the 2015 method pushes them all at once.
`dream_try.py --channels` pushes some of them. This script is how to find which: it pushes ONE channel at a time,
on the same flat grey picture, and writes the results as a sheet of small square tiles, one a channel, each
labelled with the channel's number. Look at the sheet for the channels that draw eyes, veins or scales, then give
their numbers to `dream_try.py --channels` or `dream_clip.py --channels`.

NETWORK and LAYER are `dream_try.py`'s (its text says where each network's weights come from, and --list-layers
there prints the layers). Channels FIRST to FIRST + COUNT - 1 are drawn (fewer if the layer has fewer; the sheet
says how many the layer has). The tile of a channel does not depend on which other channels are on the sheet: its
grey picture's noise and its shifts are seeded from the seed and the channel's number alone. So the same options give
the same file, and a sheet of channels 64 to 127 holds the tiles that a sheet of 0 to 127 holds for them.

Each tile starts as mid-grey (0.5) with noise (a normal, standard deviation --noise, default 0.05, seeded) and
is dreamed by `dream_try.dream` with that channel alone, at the same sizes rule as `dream_try.py` (--smallest 90 with
a tile of 128 gives two sizes, 91 and 128). Defaults differ from `dream_try.py`'s (30 steps of rate 0.02), since a
flat picture has nothing to build on. The sheet has --cols tiles across, each with a white band below it holding
its number.
"""

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))   # `python -I` does not put this folder on the path

import numpy as np
import torch
from PIL import Image, ImageDraw, ImageFont

import dream_try

BAND = 16   # pixels under each tile for its number


def channel_picture(channel, tile, noise, seed):
    """The picture channel `channel` starts from: grey with seeded noise, floats 0 to 1, 1 by 3 by tile by tile."""
    rng = np.random.default_rng([seed, channel])
    picture = np.clip(0.5 + noise * rng.standard_normal((tile, tile, 3)), 0, 1).astype(np.float32)
    return torch.from_numpy(picture).permute(2, 0, 1)[None]


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("network", choices=sorted(dream_try.NETWORKS))
    p.add_argument("layer")
    p.add_argument("out")
    p.add_argument("--first", type=int, default=0)
    p.add_argument("--count", type=int, default=64)
    p.add_argument("--tile", type=int, default=128, help="side of a tile in pixels (default 128)")
    p.add_argument("--cols", type=int, default=8)
    p.add_argument("--noise", type=float, default=0.05, help="standard deviation of the grey's noise (default 0.05)")
    dream_try.add_dream_options(p)
    p.set_defaults(steps=30, rate=0.02, smallest=90)
    args = p.parse_args()
    if args.layer not in dream_try.list_layers(args.network):
        p.error(f"no layer named {args.layer} in {args.network}: {' '.join(dream_try.list_layers(args.network))}")
    if args.first < 0 or args.count < 1 or args.tile < 32 or args.cols < 1:
        p.error("--first needs 0 or more, --count 1 or more, --tile 32 or more, --cols 1 or more")

    dream_try.set_environment(args)
    device = torch.device(args.device)
    net = dream_try.load_net(device, args.network)
    with torch.no_grad():
        total = net.response(channel_picture(0, args.tile, args.noise, args.seed).to(device), args.layer).shape[1]
    if args.first >= total:
        p.error(f"{args.network} {args.layer} has {total} channels (0 to {total - 1}); --first is {args.first}")
    channels = list(range(args.first, min(args.first + args.count, total)))
    print(f"{args.network} {args.layer}: {total} channels; drawing {channels[0]} to {channels[-1]} on {device}", flush=True)

    rows = -(-len(channels) // args.cols)
    cell = args.tile
    sheet = Image.new("RGB", (args.cols * cell, rows * (cell + BAND)), "white")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=12)
    started = time.perf_counter()
    for index, channel in enumerate(channels):
        shifts = torch.Generator().manual_seed(args.seed * 1_000_003 + channel)
        out = dream_try.dream(net, channel_picture(channel, args.tile, args.noise, args.seed).to(device), args.layer,
                              args.smallest, args.scale, args.steps, args.rate, shifts, [channel])
        pixels = (out[0].permute(1, 2, 0).cpu().numpy() * 255).round().astype(np.uint8)
        x, y = (index % args.cols) * cell, (index // args.cols) * (cell + BAND)
        sheet.paste(Image.fromarray(pixels), (x, y))
        draw.text((x + 3, y + cell + 1), str(channel), fill="black", font=font)
    seconds = time.perf_counter() - started
    sheet.save(args.out)
    print(f"{len(channels)} tiles of {args.tile} by {args.tile} in {seconds:.1f} s "
          f"({seconds / len(channels):.2f} s a tile), written to {args.out}")


if __name__ == "__main__":
    main()
