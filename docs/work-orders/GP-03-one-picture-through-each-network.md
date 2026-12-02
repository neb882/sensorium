# GP-03: one picture through each network, and a dream pushed toward geometry

> **Status 2026-12-02:** read, mended and sent to the worker on the owner's computer.

**Branch:** `gpu-findings`, brought up to `main` first. **For:** the worker on the owner's computer.
**Budget:** one sitting. Downloads of weights into `out/gpu-weights/` (ignored by git): about 450 MB in all is
a guess, and the file of `resnet50-robust` may be larger than its 205 MB.
Nothing downloaded is committed.

## Decides

Which networks, layers and ways of steering are worth carrying on to clips, and whether the method is one
setting of something wider (the owner asked on 2026-12-02). The working idea to test, guessed: a network
shaped by named things draws animals, one shaped by places draws rooms and landscapes, one trained to hold
its answer draws shapes a person can read, and one trained without labels draws texture. If the pictures show
that spread, the choice of network is a control a profile could one day name. If they all look alike, the
first network stays and the others are dropped. The second question: whether a dream can be pushed toward
lattices, cobwebs, tunnels and spirals by a guide picture, which is how geometry might be drawn on footage.

No network enters the `sensorium` package. Nothing here says a picture resembles what a person sees.

## Files

May touch: `out/` (ignored by git), a new `docs/reports/GP-03.md`, and pictures under `docs/reports/GP-03/`
as listed in "Done when". Every committed picture is made from `docs/images/source.png` (its source and
licence are in `docs/images/README.md`) or from the pictures of `tools/make_guides.py`, and from nothing else.

May not touch: everything else. If a script in `tools/` fails, report the failure with its output. Do not
mend it.

## Do

1. Bring the checkout to `origin/main` and `gpu-findings` up to it with a merge. Use the environment under
   `out/gpu-env/` as before. Every run below takes `--weights-dir out/gpu-weights`, `--repeatable` and
   `--device cuda`. `tools/dream_try.py` writes `OUT_PREFIX-LAYER.png`, with `-guided` or
   `-channels-N-N` added and nothing that says which network or guide, so every run gets a prefix of its
   own: `out/gp03/NETWORK` for step 3, `out/gp03/NETWORK-eyes` and `out/gp03/NETWORK-lattices` for step 6,
   and `out/gp03/NETWORK-GUIDE-colour` or `out/gp03/NETWORK-GUIDE-grey` for step 7. The layers of one
   network go in one run (`--layers a,b,c`).
2. **The picture:** `docs/images/source.png` scaled to 640 by 360 with `ffmpeg` (`flags=area`), as
   `out/gp03/photo.png`. It is the picture of GP-01 and GP-02, so their figures can be set beside these.
3. **Each network at three depths.** For each of the five names that `tools/dream_try.py --list-layers
   --network NAME` accepts, print its layers, and dream the picture once at an early, a middle and a late
   layer, with the script's own default steps and rate:

   | Network | Early | Middle | Late |
   |---|---|---|---|
   | `googlenet-imagenet` | `inception3b` | `inception4c` | `inception4e` |
   | `resnet50-imagenet` | `layer2.3` | `layer3.3` | `layer4.1` |
   | `resnet50-places` | `layer2.3` | `layer3.3` | `layer4.1` |
   | `resnet50-robust` | `layer2.3` | `layer3.3` | `layer4.1` |
   | `dinov2-small` | `block3` | `block7` | `block11` |

   `resnet50-robust` is dreamed twice at each layer: at the default rate and at `--rate 0.0025`, with a
   prefix of `out/gp03/resnet50-robust-quarter-rate` for the second. [On the processor at the default rate it
   changed the synthetic scene by 47 levels, where the other four changed it by 13 to 15
   (`docs/reports/TL-02.md`).] Use whichever of the two is nearer the others' change in steps 6 and 7, and
   say which.

   If a layer name is refused, take the nearest the list offers and say which. If a network's weights cannot
   be fetched, say what the script printed and go on with the others. If a dream comes out unchanged or as
   noise, say so and try once more with the rate halved or doubled, and give both.
4. **A second run of one dream of each network,** with `--repeat 2` on the middle layer, to see whether the
   hash repeats on the card.
5. **Channel sheets:** for the middle layer of each network, four sheets of 64 channels:
   `tools/dream_channels.py NETWORK LAYER OUT.png --first F --count 64` with `F` 0, 64, 128 and 192. The
   layers hold 384 to 1024 channels, so the sheets show the first 256 of each and the report says so. Open
   each sheet. List by number up to eight channels a network whose tiles draw one of these plainly: eyes, fur or feathers, scales, veins or branches, bricks or windows, lattices or
   honeycomb, spirals or rings, writing. Say what each draws in a few words. [Channels are found by looking.]
6. **Steering by channel:** for `googlenet-imagenet` and for `resnet50-robust`, dream the picture at the
   middle layer with `--channels` set to two of the sets step 5 found: the channels that draw eyes, fur,
   feathers or scales together, and the channels that draw lattices, honeycomb, spirals or rings together.
   If a set is empty for a network, say so and skip it.
7. **Steering by a guide:** `out/gpu-env/Scripts/python.exe tools/make_guides.py out/gp03/guides --colour`
   and again without `--colour` into `out/gp03/guides-grey`. Dream the picture at the early and the middle
   layer of `googlenet-imagenet` and of `resnet50-robust` with `--guide` set to each of `lattice.png`,
   `cobweb.png`, `tunnel.png` and `spiral.png` in colour, and to `lattice.png` and `spiral.png` in grey.
   That is 24 dreams.
8. **Copies for the second model:** every dream of steps 3, 6 and 7, and all twenty channel sheets, as PNG
   under `out/exchange/renders/gp03/`, with names that say the network, the layer and the steering. Write
   `out/exchange/renders/gp03/INDEX.txt`, one line a file: its name and what it was made with.

## Measure

- For every dream: its seconds and its hash, which the script prints, and the mean difference from the
  input in levels, which it does not: work it out from `out/gp03/photo.png` and the written PNG with a line
  of Python under `out/` (the mean of the absolute difference of the 8-bit values).
- For step 4: whether the two hashes agree.
- The card's memory at its fullest during the largest network: run `nvidia-smi --query-gpu=memory.used
  --format=csv -l 1` beside it and take the largest line.
- The size on disk of each set of weights.

## Done when

- The report has a table of every dream (network, layer, steering, seconds, difference, hash), the lists of
  step 5, and one sentence a dream of steps 6 and 7 that says what changed against the unsteered dream of the
  same network and layer. Describe what is drawn. Do not say whether it resembles what a person sees.
- Committed under `docs/reports/GP-03/`, as JPEG at quality 88, each under 1 MiB, and no more than 14 files:
  - five sheets, one a network: the input and its three dreams, two by two, each tile 640 by 360, with the
    layer's name on each tile;
  - five channel sheets, one a network: of its four, the one that holds the most channels listed in step 5,
    scaled down if it is over the size;
  - two sheets of step 6 and two of step 7 (one a network), tiles labelled.
- `uv run pytest tests/test_rules.py tests/test_progress.py` passes, `git status` shows only the report and
  those pictures, and the commit's author and committer are the fixed ones before the push.

## Report

`docs/reports/GP-03.md`, on `gpu-findings`, with verified and not verified kept apart. End your turn with
one line: the report's commit, or a question. Do not send the orchestrator a message: its session refuses
messages from other sessions, and it reads the branch and your session's last line instead.
