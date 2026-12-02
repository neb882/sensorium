"""A try of DeepDream, to learn what it costs on a machine and what it draws. Not part of the sensorium package, and not
run by the test suite.

usage: dream_try.py PICTURE OUT_PREFIX [--network NAME] [--layers inception3b,inception4c] [--channels 12,40,77]
                    [--guide PICTURE] [--steps 10] [--smallest 130] [--rate 0.01] [--seed 0] [--device cuda|cpu]
                    [--repeat 1] [--repeatable] [--weights-dir DIR]
       dream_try.py --list-layers [--network NAME]

It needs PyTorch and torchvision, which sensorium itself does not: install them into an environment of their
own (`docs/work-orders/GP-01-the-card-and-a-first-dream.md` says how). The first run downloads the weights of the
chosen network into the user's cache, or into DIR if --weights-dir is given (they go in DIR/hub/checkpoints).
Nothing it writes belongs in the repository except what a work order names.

The method is the one published in 2015: the picture is changed, a little at a time, toward whatever makes one
layer of a network trained to name pictures respond more strongly, at several sizes from coarse to fine. A low
layer draws strokes and eyes. A high layer draws animals and buildings. Three things can be swapped:

  1. The network, with --network (below). The default is the 2015 method's own, and with no new option the
     pixels are the ones this script has always written.
  2. Which features are pushed, with --channels. A layer's response is a stack of maps, one a "channel". The
     default pushes the mean of the squares of every channel's response. With --channels 12,40,77 it is the mean
     of the squares of those channels only. (Channel numbers start at 0 and are the network's own: look for
     the ones worth pushing with `dream_channels.py`.)
  3. What they are pushed toward, with --guide PICTURE. The layer's response to the guide is worked out once
     (at the guide's own size, as the 2015 notebook does), and the picture is pushed toward the guide's features
     where they are most alike. The arithmetic is under "Guided objective" below. It cannot be combined with
     --channels. Use a guide of modest size: the match is every place in the picture's response against every
     place in the guide's.

Networks. "Weights" says where the file comes from; "licence" is what its makers state on the page named (read
2026-12-02; this script does not decide anyone's terms, and it is for each user to read them again).

  googlenet-imagenet  GoogLeNet, trained on ImageNet. The 2015 method's own. Weights: torchvision's
                      IMAGENET1K_V1 (about 50 MB). Licence: torchvision's code is BSD 3-Clause
                      (https://github.com/pytorch/vision/blob/main/LICENSE); its README says the pre-trained
                      models "may have their own licenses or terms and conditions derived from the dataset used
                      for training" and leaves it to the user to find out
                      (https://github.com/pytorch/vision#pre-trained-model-license). No separate licence for
                      these weights is stated there.
  resnet50-imagenet   ResNet-50 trained on the same pictures. Weights: torchvision's IMAGENET1K_V1 (about 100
                      MB). Licence: as the line above.
  resnet50-places     ResNet-50 trained on the Places365 pictures of rooms, buildings and landscapes, not of
                      things. Weights: the Places365 project's own PyTorch file,
                      http://places2.csail.mit.edu/models_places365/resnet50_places365.pth.tar (about 97 MB; a
                      checkpoint whose state_dict keys start with "module."). Licence: "The pretrained
                      places-CNN models can be used under the Creative Common License (Attribution CC BY).
                      Please give appropriate credit, such as providing a link to our paper or to the Places
                      Project Page" (http://places2.csail.mit.edu), from
                      https://github.com/CSAILVision/places365 (README, "Acknowledgements and License"). Its
                      code is MIT (the LICENSE file there).
  resnet50-robust     ResNet-50 trained to hold its answer when the picture is nudged (L2 nudges up to 3.0 in
                      size, "adversarial training"). Weights: the Madry lab's published resnet50_l2_eps3.ckpt,
                      https://huggingface.co/madrylab/robust-imagenet-models (about 205 MB), from the paper "Do
                      Adversarially Robust ImageNet Models Transfer Better?". The checkpoint holds the model
                      twice, as "module.model." and "module.attacker.model.", with an input normalizer; the
                      plain model's own copy is loaded. Licence: the page's header says "license: mit".
  dinov2-small        DINOv2 ViT-S/14, a vision transformer trained without labels. Weights: Meta's
                      dinov2_vits14_pretrain.pth, https://dl.fbaipublicfiles.com/dinov2/dinov2_vits14/dinov2_vits14_pretrain.pth
                      (about 88 MB). Licence: "DINOv2 code and model weights are released under the Apache
                      License 2.0", https://github.com/facebookresearch/dinov2 (README, "License"). The
                      architecture is written out here (about sixty lines), so that torch.hub, which fetches
                      code from GitHub, is not needed; the file loads with strict key matching, and the
                      outputs were compared with Meta's own code (docs/reports/TL-02.md). Its picture's sides
                      are cut to multiples of 14 inside the network (the part cut is at most 13 pixels at
                      the bottom and the right; the seeded shifts bring the edges in on other steps), its
                      "layers" are blocks (`embed`, `block0` to `block11`, `norm`), and a "channel" is one
                      of the 384 features of a block. The patch tokens (not the class token) are laid back
                      out as a map, one place for each 14 by 14 patch.

Every network takes the picture as ImageNet's mean and spread prepare it (mean 0.485, 0.456, 0.406 and spread
0.229, 0.224, 0.225): torchvision's models, the Places365 project's own script and the Madry checkpoint's
normalizer all say so, and DINOv2's own transform uses the same. The layers of a ResNet are `conv1`, `maxpool` and
each of its 16 blocks by name (`layer1.0` to `layer4.2`); GoogLeNet's are as before.

Guided objective (the 2015 notebook's, "guided" dreaming). Let x be the picture's response at the layer, laid out
as C channels by P places, and y the guide's, C channels by Q places (worked out once). For each place p of the
picture, the place of the guide that agrees with it best is a(p) = the q for which the dot product x[:, p] . y[:, q]
is largest. The sum of the agreements, L = sum over p of x[:, p] . y[:, a(p)], is what is raised, with a(p) held
fixed in each step. So the gradient of L with respect to x[:, p] is y[:, a(p)]: each place is pulled toward the
guide's feature that it already resembles most. (Dot product, not cosine, as in the notebook: a strong feature
matches strongly.) The step is then scaled as for the plain objective.

Sizes: the picture's own height is divided by 1.4 (--scale) as many times as it stays at or above --smallest
(pixels, default 130). Those heights, coarsest first, are the sizes, and the last is the picture's exact size. So
the coarsest size is always between --smallest and 1.4 times it, whatever the picture's size, and a bigger picture
gets more sizes. (Before 2026-12-02 the count was fixed at four, and a full-size frame got a third of the effect a
small frame got. A 640 by 360 picture still gets the same four sizes.)

--repeatable sets PyTorch's deterministic switches (cuDNN deterministic, no benchmarking,
`torch.use_deterministic_algorithms(True)`, `CUBLAS_WORKSPACE_CONFIG=:4096:8`), which the first run on a card
found necessary for the same pixels twice (`docs/reports/GP-01.md`). It costs about a sixth more time on a card.
Only the default network has been run with it on a card. Whether each other network gives the same pixels twice
with it on a card (a transformer's attention, for one, may have no deterministic version) is a worker's check.

For each layer it writes OUT_PREFIX-LAYER.png and prints the seconds it took and a hash of the pixels, so that
two runs can be compared. With --channels or --guide the file is OUT_PREFIX-LAYER-channels-12-40-77.png or
OUT_PREFIX-LAYER-guided.png, so that one prefix can hold every try.

`dream_clip.py` and `dream_channels.py` import from here.
"""

import argparse
import hashlib
import os
import time

import numpy as np
import torch
import torchvision
from PIL import Image

ORDER = ["conv1", "maxpool1", "conv2", "conv3", "maxpool2", "inception3a", "inception3b", "maxpool3",
         "inception4a", "inception4b", "inception4c", "inception4d", "inception4e"]
RESNET_BLOCKS = [f"layer{stage}.{block}" for stage, count in enumerate((3, 4, 6, 3), 1) for block in range(count)]
DINO_BLOCKS = [f"block{k}" for k in range(12)]
DEFAULT_NETWORK = "googlenet-imagenet"
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)
PLACES_URL = "http://places2.csail.mit.edu/models_places365/resnet50_places365.pth.tar"
ROBUST_URL = "https://huggingface.co/madrylab/robust-imagenet-models/resolve/main/resnet50_l2_eps3.ckpt"
DINO_URL = "https://dl.fbaipublicfiles.com/dinov2/dinov2_vits14/dinov2_vits14_pretrain.pth"

# name -> (layers coarse to fine, the layers tried when --layers is not given, the number a picture's sides are cut
# to a multiple of)
NETWORKS = {
    "googlenet-imagenet": (ORDER, "inception3b,inception4c", 1),
    "resnet50-imagenet": (["conv1", "maxpool"] + RESNET_BLOCKS, "layer2.3,layer3.1", 1),
    "resnet50-places": (["conv1", "maxpool"] + RESNET_BLOCKS, "layer2.3,layer3.1", 1),
    "resnet50-robust": (["conv1", "maxpool"] + RESNET_BLOCKS, "layer2.3,layer3.1", 1),
    "dinov2-small": (["embed"] + DINO_BLOCKS + ["norm"], "block3,block7", 14),
}


class Network:
    """A network cut into named layers. `response(x, layer)` takes a picture of floats 0 to 1 (1 by 3 by H by W)
    and returns the layer's response as channels by height by width (1 by C by h by w)."""

    def __init__(self, name, module, steps, multiple, to_map=None):
        self.name, self.module, self.steps, self.multiple, self.to_map = name, module, steps, multiple, to_map
        self.mean = self.std = None

    def response(self, x, layer):
        if layer not in [name for name, _ in self.steps]:
            raise ValueError(f"no layer named {layer} in {self.name} (--list-layers lists them)")
        x = (x - self.mean) / self.std
        if self.multiple > 1:   # a transformer's patches: cut the sides to whole patches (slices, so deterministic)
            x = x[:, :, : x.shape[2] // self.multiple * self.multiple, : x.shape[3] // self.multiple * self.multiple]
        height, width = x.shape[2:]
        for name, step in self.steps:
            x = step(x)
            if name == layer:
                break
        return self.to_map(x, height, width) if self.to_map else x


def list_layers(name):
    return NETWORKS[name][0]


def sizes_for(height, width, smallest, scale):
    """The (height, width) of each size, coarsest first, the last the picture's own."""
    count = 1
    while height / scale**count >= smallest:
        count += 1
    return [(max(32, round(height / scale**k)), max(32, round(width / scale**k))) for k in range(count - 1, -1, -1)]


def parse_channels(text):
    """"12,40,77" -> [12, 40, 77]; None for no list."""
    if text is None:
        return None
    try:
        channels = [int(part) for part in text.split(",")]
    except ValueError:
        raise ValueError(f"--channels is whole numbers with commas, like 12,40,77, not {text!r}") from None
    if min(channels) < 0 or len(set(channels)) != len(channels):
        raise ValueError(f"--channels needs distinct numbers from 0 up, not {text!r}")
    return channels


def objective(response, channels, guide):
    """The number whose rise the picture is pushed toward. `response` is 1 by C by h by w. `channels` is a list of
    channel numbers or None. `guide` is the guide's response as C by Q, or None. See the top of the script for the
    guided arithmetic."""
    if guide is not None:
        x = response[0].reshape(response.shape[1], -1)                                   # C by P
        with torch.no_grad():
            best = (x.T @ guide).argmax(1)                                               # for each place p, a(p)
        return (x * guide[:, best]).sum()                                                # gradient: guide[:, a(p)]
    if channels is not None:
        if max(channels) >= response.shape[1]:
            raise ValueError(f"channel {max(channels)} is not there: this layer has {response.shape[1]} channels "
                             f"(0 to {response.shape[1] - 1})")
        response = response[:, channels]
    return response.pow(2).mean()


def guide_features(net, guide_picture, layer):
    """The guide's response at `layer`, worked out once: C by Q. `guide_picture` is 1 by 3 by H by W, floats 0 to 1."""
    with torch.no_grad():
        response = net.response(guide_picture, layer)
    return response[0].reshape(response.shape[1], -1)


def dream(net, base, layer, smallest, scale, steps, rate, shifts, channels=None, guide=None):
    """Dream the picture `base` (1 by 3 by H by W, floats 0 to 1). `shifts` is the processor's torch.Generator that
    gives the jitter; a caller that dreams many pictures passes the same generator on, so that the run as a whole
    is repeatable. `channels` (a list) and `guide` (from guide_features) steer what is pushed; with neither, every
    channel is pushed as in 2015."""
    if channels is not None and guide is not None:
        raise ValueError("--channels and --guide cannot be used together")
    sizes = sizes_for(base.shape[2], base.shape[3], smallest, scale)
    detail = torch.zeros(1, 3, *sizes[0], device=base.device)
    for size in sizes:
        small = torch.nn.functional.interpolate(base, size=size, mode="bilinear", antialias=True, align_corners=False)
        detail = torch.nn.functional.interpolate(detail, size=size, mode="bilinear", align_corners=False)
        x = (small + detail).clone()
        for _ in range(steps):
            dy, dx = (int(v) for v in torch.randint(-16, 17, (2,), generator=shifts))
            moved = torch.roll(x, (dy, dx), (2, 3)).requires_grad_(True)
            (grad,) = torch.autograd.grad(objective(net.response(moved, layer), channels, guide), moved)
            grad = torch.roll(grad, (-dy, -dx), (2, 3))
            x = (x + rate * grad / (grad.abs().mean() + 1e-8)).clamp(0, 1).detach()
        detail = x - small
    return x


def add_dream_options(p):
    """The options dream_try.py, dream_clip.py and dream_channels.py share."""
    p.add_argument("--steps", type=int, default=10)
    p.add_argument("--smallest", type=int, default=130, help="height in pixels of the coarsest size (default 130)")
    p.add_argument("--scale", type=float, default=1.4, help="each size is this much bigger than the one before")
    p.add_argument("--rate", type=float, default=0.01)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    p.add_argument("--repeatable", action="store_true",
                   help="set PyTorch's deterministic switches (about a sixth slower on a card)")
    p.add_argument("--weights-dir", help="keep the downloaded weights here (sets TORCH_HOME), not in the user's cache")


def add_network_options(p):
    """--network and --list-layers, for the scripts that take a network by option."""
    p.add_argument("--network", default=DEFAULT_NETWORK, choices=sorted(NETWORKS),
                   help=f"which network (default {DEFAULT_NETWORK}); the top of dream_try.py says where each one's weights come from")
    p.add_argument("--list-layers", action="store_true", help="print the network's layer names and stop")


def add_steering_options(p):
    """--channels and --guide: what is pushed, and toward what."""
    p.add_argument("--channels", help="push only these channels of the layer, like 12,40,77 (default: all of them)")
    p.add_argument("--guide", help="a picture: push toward its features where they are most alike (not with --channels)")


def steering(args, parser, net, layer):
    """Check --channels and --guide and work out the guide's features for `layer`. Returns (channels, guide)."""
    try:
        channels = parse_channels(args.channels)
    except ValueError as error:
        parser.error(str(error))
    if channels is not None and args.guide:
        parser.error("--channels and --guide cannot be used together")
    guide = None
    if args.guide:
        guide = guide_features(net, load_tensor(Image.open(args.guide).convert("RGB"), torch.device(args.device)), layer)
    return channels, guide


def steering_label(args):
    """The part of an output file's name that says how it was steered ('' for neither)."""
    if args.guide:
        return "-guided"
    return "-channels-" + args.channels.replace(",", "-") if args.channels else ""


def load_tensor(picture, device):
    """A PIL picture as 1 by 3 by H by W floats 0 to 1."""
    return torch.from_numpy(np.asarray(picture, np.float32) / 255).permute(2, 0, 1)[None].to(device)


def set_environment(args):
    """Apply --repeatable and --weights-dir. Call it before the first use of PyTorch for any work: nothing has run
    on the card yet at this point (the import alone does not start cuBLAS or the weights' download)."""
    if args.weights_dir:
        os.environ["TORCH_HOME"] = args.weights_dir
    if args.repeatable:
        os.environ["CUBLAS_WORKSPACE_CONFIG"] = ":4096:8"
        torch.backends.cudnn.deterministic = True
        torch.backends.cudnn.benchmark = False
        torch.use_deterministic_algorithms(True)


def _checkpoint(url):
    """A checkpoint's dictionary, downloaded once into the weights folder. Only tensors may be in it (no pickled code)."""
    return torch.hub.load_state_dict_from_url(url, map_location="cpu", weights_only=True, progress=False)


def _resnet50(name):
    if name == "resnet50-imagenet":
        return torchvision.models.resnet50(weights="IMAGENET1K_V1")
    net = torchvision.models.resnet50(num_classes=365 if name == "resnet50-places" else 1000)
    if name == "resnet50-places":
        keys, prefix = _checkpoint(PLACES_URL)["state_dict"], "module."
    else:   # the model twice, plus an input normalizer; the plain model's own copy
        keys, prefix = _checkpoint(ROBUST_URL)["model"], "module.model."
    net.load_state_dict({k[len(prefix):]: v for k, v in keys.items() if k.startswith(prefix)})   # strict: every key
    return net


def _resnet_steps(net):
    steps = [("conv1", torch.nn.Sequential(net.conv1, net.bn1, net.relu)), ("maxpool", net.maxpool)]
    for stage in (1, 2, 3, 4):
        steps += [(f"layer{stage}.{k}", block) for k, block in enumerate(getattr(net, f"layer{stage}"))]
    return steps


class _Attention(torch.nn.Module):
    def __init__(self, dim, heads):
        super().__init__()
        self.heads = heads
        self.qkv = torch.nn.Linear(dim, dim * 3)
        self.proj = torch.nn.Linear(dim, dim)

    def forward(self, x):
        b, n, c = x.shape
        q, k, v = self.qkv(x).reshape(b, n, 3, self.heads, c // self.heads).permute(2, 0, 3, 1, 4)
        x = torch.nn.functional.scaled_dot_product_attention(q, k, v)
        return self.proj(x.transpose(1, 2).reshape(b, n, c))


class _Scale(torch.nn.Module):
    def __init__(self, dim):
        super().__init__()
        self.gamma = torch.nn.Parameter(torch.ones(dim))

    def forward(self, x):
        return x * self.gamma


class _Mlp(torch.nn.Module):
    def __init__(self, dim):
        super().__init__()
        self.fc1 = torch.nn.Linear(dim, dim * 4)
        self.fc2 = torch.nn.Linear(dim * 4, dim)

    def forward(self, x):
        return self.fc2(torch.nn.functional.gelu(self.fc1(x)))


class _DinoBlock(torch.nn.Module):
    def __init__(self, dim, heads):
        super().__init__()
        self.norm1, self.attn, self.ls1 = torch.nn.LayerNorm(dim, eps=1e-6), _Attention(dim, heads), _Scale(dim)
        self.norm2, self.mlp, self.ls2 = torch.nn.LayerNorm(dim, eps=1e-6), _Mlp(dim), _Scale(dim)

    def forward(self, x):
        x = x + self.ls1(self.attn(self.norm1(x)))
        return x + self.ls2(self.mlp(self.norm2(x)))


class DinoV2Small(torch.nn.Module):
    """DINOv2 ViT-S/14 written out so that its checkpoint loads without Meta's code (which torch.hub fetches from
    GitHub). The names of its parts are the checkpoint's. Dimension 384, 12 blocks, 6 heads, patch 14, trained at
    518 pixels (37 by 37 patches). For any other size the position table is resized by the cubic read Meta's code
    uses, with its small offset (0.1) in the scale."""

    def __init__(self):
        super().__init__()
        dim = 384
        self.patch_embed = torch.nn.Module()
        self.patch_embed.proj = torch.nn.Conv2d(3, dim, 14, 14)
        self.cls_token = torch.nn.Parameter(torch.zeros(1, 1, dim))
        self.pos_embed = torch.nn.Parameter(torch.zeros(1, 1 + 37 * 37, dim))
        self.mask_token = torch.nn.Parameter(torch.zeros(1, dim))   # in the file; not used here
        self.blocks = torch.nn.ModuleList(_DinoBlock(dim, 6) for _ in range(12))
        self.norm = torch.nn.LayerNorm(dim, eps=1e-6)

    def embed(self, x):
        rows, cols = x.shape[2] // 14, x.shape[3] // 14
        tokens = self.patch_embed.proj(x).flatten(2).transpose(1, 2)
        grid = self.pos_embed[:, 1:].reshape(1, 37, 37, -1).permute(0, 3, 1, 2)
        grid = torch.nn.functional.interpolate(grid, scale_factor=((rows + 0.1) / 37, (cols + 0.1) / 37), mode="bicubic")
        assert grid.shape[2:] == (rows, cols)
        positions = torch.cat([self.pos_embed[:, :1], grid.permute(0, 2, 3, 1).reshape(1, rows * cols, -1)], 1)
        return torch.cat([self.cls_token.expand(x.shape[0], -1, -1), tokens], 1) + positions


def _dino_to_map(tokens, height, width):
    """The patch tokens (the class token is dropped) laid out as 1 by 384 by rows by columns."""
    return tokens[:, 1:].transpose(1, 2).reshape(tokens.shape[0], -1, height // 14, width // 14)


def load_net(device, name=DEFAULT_NETWORK):
    """The named network, with its weights, on `device`, as a Network."""
    if name == "googlenet-imagenet":
        module = torchvision.models.googlenet(weights="IMAGENET1K_V1")
        result = Network(name, module, [(layer, getattr(module, layer)) for layer in ORDER], 1)
    elif name.startswith("resnet50-"):
        module = _resnet50(name)
        result = Network(name, module, _resnet_steps(module), 1)
    elif name == "dinov2-small":
        module = DinoV2Small()
        module.load_state_dict(_checkpoint(DINO_URL))   # strict: every key of the file, and nothing else
        steps = [("embed", module.embed)] + [(f"block{k}", b) for k, b in enumerate(module.blocks)] + [("norm", module.norm)]
        result = Network(name, module, steps, 14, _dino_to_map)   # each step takes the one before's output
    else:
        raise ValueError(f"no network named {name}")
    assert [layer for layer, _ in result.steps] == list_layers(name)
    module.eval().to(device)
    for parameter in module.parameters():
        parameter.requires_grad_(False)
    result.mean = torch.tensor(IMAGENET_MEAN, device=device).view(1, 3, 1, 1)
    result.std = torch.tensor(IMAGENET_STD, device=device).view(1, 3, 1, 1)
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("picture", nargs="?")
    p.add_argument("out_prefix", nargs="?")
    p.add_argument("--layers", help="comma-separated layer names (default: two middle ones of the network)")
    add_network_options(p)
    add_steering_options(p)
    add_dream_options(p)
    p.add_argument("--repeat", type=int, default=1, help="run each layer this many times, to see whether the pixels repeat")
    args = p.parse_args()
    if args.list_layers:
        print(f"{args.network}: " + " ".join(list_layers(args.network)))
        return
    if not args.picture or not args.out_prefix:
        p.error("PICTURE and OUT_PREFIX are needed (unless --list-layers)")

    set_environment(args)
    device = torch.device(args.device)
    print("torch", torch.__version__, "torchvision", torchvision.__version__, "device", device,
          torch.cuda.get_device_name(0) if device.type == "cuda" else "",
          "repeatable" if args.repeatable else "",
          "" if args.network == DEFAULT_NETWORK else f"network {args.network}")
    net = load_net(device, args.network)
    picture = Image.open(args.picture).convert("RGB")
    base = load_tensor(picture, device)
    print("sizes (height, width):", sizes_for(base.shape[2], base.shape[3], args.smallest, args.scale))
    for layer in (args.layers or NETWORKS[args.network][1]).split(","):
        channels, guide = steering(args, p, net, layer)
        for run in range(args.repeat):
            if device.type == "cuda":
                torch.cuda.synchronize()
            start = time.perf_counter()
            shifts = torch.Generator().manual_seed(args.seed)   # on the processor, so the shifts are the same on any device
            out = dream(net, base, layer, args.smallest, args.scale, args.steps, args.rate, shifts, channels, guide)
            if device.type == "cuda":
                torch.cuda.synchronize()
            seconds = time.perf_counter() - start
            pixels = (out[0].permute(1, 2, 0).cpu().numpy() * 255).round().astype(np.uint8)
            print(f"{layer} run {run + 1}: {seconds:.2f} s for {picture.size[0]} by {picture.size[1]}, "
                  f"pixels sha256 {hashlib.sha256(pixels.tobytes()).hexdigest()[:16]}")
        Image.fromarray(pixels).save(f"{args.out_prefix}-{layer}{steering_label(args)}.png")


if __name__ == "__main__":
    main()
