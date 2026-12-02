# TL-02: dreaming on other networks, and steering what is drawn

> **Status 2026-12-02:** sent to a builder.

**Branch:** `tl-02-dreaming-on-other-networks`, from `main`. **Worktree:** given in the brief. **For:**
builder. **Budget:** one sitting. Downloads of weights into a scratch folder, about 450 MB in all, named
below. Nothing downloaded is committed.

## Decides

Whether the 2015 method is one of a kind for this project, or one setting of something wider. The owner asked
(2026-12-02). The method changes a picture toward whatever one layer of one network responds to. Three things
can be swapped: the network, which of its features are pushed, and what they are pushed toward. The research
names each as a candidate and has no pictures of any (`docs/research/neural-models/report.md`, proposals 7
and 10). This order makes the scripts able to do all three. The worker on the owner's card then makes the
pictures (a later order, GP-03). No network enters the `sensorium` package.

## Files

May touch: `tools/dream_try.py`, `tools/dream_clip.py`, a new `tools/dream_channels.py`, `tools/README.md`,
`docs/reports/TL-02.md` and `docs/reports/TL-02/`.

May not touch: anything under `sensorium/`, `tests/`, `web/`, `pyproject.toml`, `uv.lock`,
`docs/PROGRESS.json`.

## Do

1. **A choice of network,** `--network`, in `dream_try.py` and `dream_clip.py`. Each has its own list of
   layer names, printed by `--list-layers`. The default stays as it is, and its hashes must not move.

   | Name | What it is | Weights | Why it is here |
   |---|---|---|---|
   | `googlenet-imagenet` | The network used so far | torchvision's, about 50 MB | The 2015 method's own |
   | `resnet50-imagenet` | A deeper network trained on the same pictures | torchvision's, about 100 MB | The plain comparison for the next two |
   | `resnet50-places` | The same shape trained on pictures of places, not things | The Places365 project's own file for PyTorch, about 97 MB | It should draw rooms, buildings and landscapes where the first draws animals, and its makers publish the weights under CC BY |
   | `resnet50-robust` | The same shape trained to hold its answer when the picture is nudged | The Madry lab's published `resnet50_l2_eps3`, about 205 MB | Such networks are reported to change pictures in ways people can read |
   | `dinov2-small` | A network trained without labels | Meta's `dinov2_vits14`, about 88 MB | No list of named things shaped it |

   Say at the top of the script where each file comes from and what licence its makers state, as read from
   their own page. If a file cannot be fetched from this machine, build the loader from its documentation,
   say so, and leave the run to the worker. Each network's own way of preparing a picture (mean, spread, any
   size it needs) is its makers', not the first network's.
2. **Steering by channel,** `--channels 12,40,77`: only those channels of the layer are pushed (the mean of
   their squared responses), where today every channel is. With no list the behaviour, and the hash, are as
   now.
3. **Steering by a second picture,** `--guide PICTURE`: the layer's response to the guide is worked out once,
   and the picture is pushed toward the guide's features where they are most alike, as the 2015 notebook's
   "guided" objective does (each place in the picture's response is matched to the guide's place that agrees
   with it best, and the sum of those agreements is raised). Write the arithmetic in the script's text.
4. **`tools/dream_channels.py NETWORK LAYER OUT.png [--first 0 --count 64]`:** a sheet of small tiles, one a
   channel, each made by pushing that one channel on the same flat grey picture with a little seeded noise,
   labelled with the channel's number. [It is how channels that draw eyes, veins or scales are found: by
   looking.] Repeatable: the same options give the same file.
5. Keep `--repeatable`, `--weights-dir`, `--smallest`, the seeded shifts and the printed hashes working for
   every network.

## Measure

On the processor here, on the synthetic `scene` at 320 by 180 (`--smallest 90` so that it has two sizes), 10
steps, one middle layer of each network that could be loaded:

- Seconds a frame.
- The mean difference between the output and the input, in levels.
- Whether two runs give the same hash.

And one channel sheet of 16 channels for one layer of the default network, with its time.

## Done when

- `dream_try.py` with no new option prints the same hash as on `main` for a 640 by 360 picture (give both
  lines), and `dream_clip.py` likewise for a four-frame clip.
- Each network that could be fetched runs with `--list-layers` and dreams the test picture. For any that
  could not, the report says what was tried and what the worker must check.
- `--channels` with one channel gives a different picture from another channel, and the same picture twice.
- `--guide` gives a different picture from no guide, and the same picture twice.
- `uv run pytest` still passes (nothing in the suite changes).
- For the orchestrator's look, save under `docs/reports/TL-02/`, all from the synthetic `scene`: one strip
  with the input and one dream from each network that ran, labelled; and the channel sheet.

## Report

`docs/reports/TL-02.md`, on the order's branch: the commands and their output, the table of measurements,
where each set of weights came from and its stated licence, what could not be fetched, the pictures by path
with what each shows, and the CI run's result and head commit for both jobs. Do not say whether any picture
resembles what a person sees.
