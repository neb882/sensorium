"""A try of DeepDream, to learn what it costs on a machine and what it draws. Not part of the sensorium package.

usage: dream_try.py PICTURE OUT_PREFIX [--layers inception3b,inception4c] [--steps 10] [--octaves 4]
                    [--rate 0.01] [--seed 0] [--device cuda|cpu] [--repeat 1]

It needs PyTorch and torchvision, which sensorium itself does not: install them into an environment of their
own (`docs/work-orders/GP-01-the-card-and-a-first-dream.md` says how). The first run downloads the weights of
GoogLeNet trained on ImageNet, about 50 MB, into the user's cache. Nothing it writes belongs in the repository
except what a work order names.

The method is the one published in 2015: the picture is changed, a little at a time, toward whatever makes one
layer of a network trained to name pictures respond more strongly, at several sizes from coarse to fine. A low
layer draws strokes and eyes. A high layer draws animals and buildings.

For each layer it writes OUT_PREFIX-LAYER.png and prints the seconds it took and a hash of the pixels, so that
two runs can be compared.
"""

import argparse
import hashlib
import time

import numpy as np
import torch
import torchvision
from PIL import Image

ORDER = ["conv1", "maxpool1", "conv2", "conv3", "maxpool2", "inception3a", "inception3b", "maxpool3",
         "inception4a", "inception4b", "inception4c", "inception4d", "inception4e"]


def dream(net, base, layer, octaves, scale, steps, rate, seed):
    device = base.device
    mean = torch.tensor([0.485, 0.456, 0.406], device=device).view(1, 3, 1, 1)
    std = torch.tensor([0.229, 0.224, 0.225], device=device).view(1, 3, 1, 1)

    def response(x):
        x = (x - mean) / std
        for name in ORDER:
            x = getattr(net, name)(x)
            if name == layer:
                return x
        raise ValueError(f"no layer named {layer}")

    shifts = torch.Generator().manual_seed(seed)   # on the processor, so the shifts are the same on any device
    height, width = base.shape[2:]
    sizes = [(max(32, round(height / scale**k)), max(32, round(width / scale**k))) for k in range(octaves - 1, -1, -1)]
    detail = torch.zeros(1, 3, *sizes[0], device=device)
    for size in sizes:
        small = torch.nn.functional.interpolate(base, size=size, mode="bilinear", antialias=True, align_corners=False)
        detail = torch.nn.functional.interpolate(detail, size=size, mode="bilinear", align_corners=False)
        x = (small + detail).clone()
        for _ in range(steps):
            dy, dx = (int(v) for v in torch.randint(-16, 17, (2,), generator=shifts))
            moved = torch.roll(x, (dy, dx), (2, 3)).requires_grad_(True)
            (grad,) = torch.autograd.grad(response(moved).pow(2).mean(), moved)
            grad = torch.roll(grad, (-dy, -dx), (2, 3))
            x = (x + rate * grad / (grad.abs().mean() + 1e-8)).clamp(0, 1).detach()
        detail = x - small
    return x


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("picture")
    p.add_argument("out_prefix")
    p.add_argument("--layers", default="inception3b,inception4c")
    p.add_argument("--steps", type=int, default=10)
    p.add_argument("--octaves", type=int, default=4)
    p.add_argument("--scale", type=float, default=1.4)
    p.add_argument("--rate", type=float, default=0.01)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    p.add_argument("--repeat", type=int, default=1, help="run each layer this many times, to see whether the pixels repeat")
    args = p.parse_args()

    device = torch.device(args.device)
    print("torch", torch.__version__, "torchvision", torchvision.__version__, "device", device,
          torch.cuda.get_device_name(0) if device.type == "cuda" else "")
    net = torchvision.models.googlenet(weights="IMAGENET1K_V1").eval().to(device)
    for parameter in net.parameters():
        parameter.requires_grad_(False)
    picture = Image.open(args.picture).convert("RGB")
    base = torch.from_numpy(np.asarray(picture, np.float32) / 255).permute(2, 0, 1)[None].to(device)
    for layer in args.layers.split(","):
        for run in range(args.repeat):
            if device.type == "cuda":
                torch.cuda.synchronize()
            start = time.perf_counter()
            out = dream(net, base, layer, args.octaves, args.scale, args.steps, args.rate, args.seed)
            if device.type == "cuda":
                torch.cuda.synchronize()
            seconds = time.perf_counter() - start
            pixels = (out[0].permute(1, 2, 0).cpu().numpy() * 255).round().astype(np.uint8)
            print(f"{layer} run {run + 1}: {seconds:.2f} s for {picture.size[0]} by {picture.size[1]}, "
                  f"pixels sha256 {hashlib.sha256(pixels.tobytes()).hexdigest()[:16]}")
        Image.fromarray(pixels).save(f"{args.out_prefix}-{layer}.png")


if __name__ == "__main__":
    main()
