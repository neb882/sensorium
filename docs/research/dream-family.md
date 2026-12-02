# The family of methods DeepDream belongs to

The owner asked on 2026-12-02 whether DeepDream is one of a kind. A second model read the papers and
repositories and wrote the answer in `docs/exchange/010-the-family-deepdream-belongs-to.reply.md`, which has
the full table with the page each fact was read from. This file keeps what a reader needs to choose a method
to try. It adds to `docs/research/neural-models/notes/other_neural_methods.md` and does not repeat it.

## How far to trust this

- **The papers were mostly read as abstracts.** The reply marks each source as read from its page, from its
  arXiv abstract only, or not found. Where it says "abstract only", what a method does to a photograph is its
  reading of an abstract and what such methods are known to do, not something it ran.
- **The scale below is the second model's own.** Nobody has rated any method against any state. Where a
  method lies on the scale is "described by a second model", and the owner's working idea, that methods lie
  on one scale from no picture prior to a strong one (`docs/PROGRESS.json`), is what the scale tests. It is
  not shown.
- **The part marked as opinion is opinion.** No agent's opinion counts as evidence that a replication is
  plausible (`docs/PIPELINE.md`).
- Licences and sizes were read from repositories on 2026-12-02 and can change.

## The scale

A picture prior is how much a method knows about what whole pictures look like. The reply uses five steps.

| Step | Meaning | What it makes |
|---|---|---|
| 1 | No picture prior | Textures, patterns and parts of things laid on the pixels |
| 3 | A moderate prior | Coherent local shapes and texture statistics, held to what a learned model allows |
| 5 | A strong prior | Whole realistic objects and scenes, made or swapped in by a full generative model |

## The family, oldest first

Each row says what the method does to a photograph in plain words, and where the second model puts it. A
"smooth knob" means a number that moves the result from the untouched picture toward the full effect without
a jump. Standing of every row: described by a second model, from the sources named.

| Method | Who and when | What it does to a photograph | Scale | The knob |
|---|---|---|---|---|
| Activation maximisation, class visualisation | Erhan and others 2009; Simonyan, Vedaldi and Zisserman 2013 | Starts from noise as a rule. On a photo it pushes pixels toward ghostly, repeating parts of one chosen class | 1 | Steps and rate, but it never reaches whole objects |
| Feature inversion | Mahendran and Vedaldi 2014 | Rebuilds a photo from a layer's internal numbers. Shallow layers give back nearly the photo, deep ones keep the rough layout and colour and lose fine detail | 1.5 | Layer depth and a smoothness weight |
| DeepDream | Mordvintsev, Olah and Tyka 2015 | Amplifies whatever edges, swirls, eyes and animal fragments the chosen layer faintly finds. With a guide picture it prints the guide's shapes out of the photo's own texture | 1 | Steps and rate, from faint shimmer to heavy redrawing |
| Decorrelated parameterisation, feature visualisation | Olah and others 2017; Mordvintsev and others 2018 | The same climb in a smoother coordinate system. It swaps pixel speckle for flowing, cleaner patterns | 1.5 | Steps or a blend. No whole objects |
| Texture synthesis and style transfer | Gatys, Ecker and Bethge 2015; for video, Ruder, Dosovitskiy and Brox 2016 | Repaints surfaces in the strokes and palette of a chosen style picture and holds the coarse layout | 2 | The weight of style against content |
| Generator-constrained ascent (DGN-AM, PPGN) | Nguyen and others 2016 | Moves the photo through a generator's code toward crisp whole objects the classifier names. Suzuki and others 2024 used this to set a strong prior against none | 4.5 to 5 | Not one clean knob |
| Robust-classifier ascent | Engstrom and others 2019 | Smooth, large, sculptural shapes with no jitter tricks, because the classifier's own gradients are cleaner | 2.5 to 3 | Steps and a bound |
| CLIP-guided latent optimisation (VQGAN-CLIP) | Crowson and others 2022 | Turns surfaces and objects toward a text prompt, from a surface patina to surreal objects | 3 to 4 | Steps and a penalty to keep the starting picture |
| Diffusion guidance (classifier, free, perturbed-attention) | Dhariwal and Nichol 2021; Ho and Salimans 2022; Ahn and others 2024 | Sharpens structure and raises saturation, and pushes ambiguous texture toward realistic objects | 4.5 to 5 | Guidance scale |
| Low-strength image-to-image diffusion (SDEdit and video forms) | Meng and others 2021 | At a low strength (0.1 to 0.3 on a scale of 0 to 1) it retextures surfaces and keeps the layout. At 0.5 to 0.8 it replaces regions with new realistic objects. Strength 0 returns the input pixel for pixel | 3.5 to 5 | Strength, which is smooth |
| Dreaming in video networks | Feichtenhofer and others 2018 and 2020; the optical-flow DeepDream of `graphific` | Patterns that move through time as ripples and drifting texture. With flow, a 2D dream is glued to moving surfaces | 1 to 1.5 | Steps or a blend |
| Steering inside diffusion and transformer layers (h-space, FreeU, Concept Sliders, sparse autoencoders) | Kwon 2022; Si 2023; Gandikota 2023; Surkov 2024; Kim and Ghadiyaram 2025; Joseph 2025 | Turns one chosen attribute, such as texture, lighting or an object concept, up or down while the rest of the scene stays. The nearest modern relative of "amplify an inner feature" | 3.5 to 5 | A scalar, positive or negative, with 0 as the unaltered model |

Where this puts the project's own work: the dreaming scripts on one GoogLeNet-type network (GP-01 to GP-07,
`docs/PROGRESS.json`) are DeepDream and its guided form, at step 1. The gap the reply points to is the middle
of the scale, steps 2.5 to 4, which classifier dreaming cannot reach and which style transfer, robust
classifiers and low-strength diffusion occupy. Whether the references' second and third levels sit there is not
known.

## Models of vision that hallucinate by design, missed by the earlier notes

The earlier notes had four image-making models: Reichert and others (a Boltzmann machine for Charles Bonnet
syndrome), Schartner and Timmermann (a generator for DMT), Suzuki and others 2024 and Bredenberg and others
2026. The second model found three more. Each was read from its abstract and its repository.

| Model | What was changed | What it makes | Code | Compared with people's reports |
|---|---|---|---|---|
| Hallu-GAN and Hallu-GAN+ (Zareh and others 2021, revised 2025) | A generative network standing for the front of the brain's check on whether a seen thing is real, disturbed in the pathway from the eye. The second form uses EEG from one person with Charles Bonnet syndrome | Pictures reconstructed in a non-hallucinating and a hallucinating state | none found | none in the abstract |
| Perturbed and Adversarial Dreaming (Deperrois and others 2022) | Input is cut off inside a cortex-like encoder and generator, and the inner code is perturbed or corrupted | Distorted, chimeric dream-like pictures from small image sets | `github.com/NicoZenith/PAD`, MIT, no weights shipped | none |
| Predify (Choksi and others 2021) | Adds top-down rebuilding loops to ordinary classifiers, so that under noise the expectation overrides weak pixels | Noisy or missing detail filled in by expectation | `github.com/miladmozafari/predify`, GPL-3.0 | none: tested on robustness and illusory contours |

The reply found no other peer-reviewed network vision model that outputs pictures of hallucination and has
public code. Many models of hallucination in psychiatry output a belief or a detection probability and not a
picture.

## Code that runs on video today, and its licence

Every repository and licence was read on 2026-12-02. "Frame to frame" says whether the code holds a clip steady
in some way of its own.

| Method | Repository | Code licence | Weights | Steady over a clip |
|---|---|---|---|---|
| Classic DeepDream and its video form | `github.com/google/deepdream`; `github.com/graphific/DeepDreamVideo` | an Apache-style Google licence; GPL-2.0 for the video form | ImageNet weights, on their terms of access | yes, the video form carries the last frame along optical flow, on an old stack |
| Feature visualisation in PyTorch | `lucent` (Apache-2.0); `torch-dreams` (MIT) | as named | ImageNet terms | no: needs flow added from outside, as in GP-05 and GP-06 |
| Robust-classifier ascent | `github.com/MadryLab/robustness` | MIT | a Hugging Face set of robust ImageNet models, listed as MIT | no video mode |
| PPGN, and the Suzuki 2024 model | `Evolving-AI-Lab/ppgn`; `ksk-S/ModellingHallucinations` | MIT (both) | an old CaffeNet and a Dosovitskiy and Brox generator, on research terms | no: stills only, up to 1,000 steps a picture |
| Fast and video style transfer | `pytorch/examples` (BSD-3-Clause); `manuelruder/artistic-videos` (custom licence, old Lua) | as named | VGG-19 and COCO, on research terms | `artistic-videos` has a flow loss. The fast version flickers a little without one |
| VQGAN-CLIP | `nerdyrodent/VQGAN-CLIP` | a custom licence file | CLIP is MIT, VQGAN checkpoints are MIT or research | community scripts zoom and warp frame to frame and boil on fast movement |
| SDEdit and Diffusers | `ermongroup/SDEdit` (MIT); `huggingface/diffusers` (Apache-2.0) | as named | depends on the base model: SD 1.5 under Open RAIL-M, SDXL under Open RAIL++, Flux.1 Schnell under Apache-2.0, Flux.1 Dev non-commercial | through the wrappers below |
| Video-steady diffusion | `omerbt/TokenFlow` (MIT); `Jeff-LiangF/streamv2v` (custom, check the file); `cumulo-autumn/StreamDiffusion` (Apache-2.0) | as named | standard SD or SD-Turbo weights | yes: TokenFlow carries features along the source's matches, offline and with very little flicker; StreamV2V runs about 20 frames a second on an A100 |
| Steering inside diffusion | `rohitgandikota/sliders`, `ChenyangSi/FreeU`, `KU-CVLAB/Perturbed-Attention-Guidance`, `surkovv/sdxl-unbox`, `kwonminki/Asyrp_official` | MIT for all five | small adapters on top of SD or SDXL | FreeU and PAG plug into `diffusers`. The others are for stills so far |
| Models that hallucinate by design | `colinbredenberg/vdvae` (MIT); `predify` (GPL-3.0); `PAD` (MIT) | as named | small VDVAE checkpoints, ImageNet backbones for Predify | none has a video mode |

Networks stay out of the core package and nothing under `web/` loads a file from another site
(`CLAUDE.md`), so every row is for renders made ahead of time on the owner's card.

## The second model's opinion, marked as such

These are one reader's picks of what to test first on the owner's card. Nobody has tried them. Each rests on
the reading above and on the project's own dream results.

For redrawing a scene in the manner of the psychedelic states:

1. **Guided optimisation on the same network, with Fourier-basis updates and flow carry.** It builds on what
   GP-05 and GP-06 already showed: guided dreams that lock hexagons, cobwebs and spirals to moving surfaces
   with little boiling. The reply suggests greyscale guides, two layers blended, and Fourier preconditioning
   against harsh colour sparks.
2. **Flow-consistent feedforward style transfer** with guides of geometry (honeycombs, mazes, spirals).
   Matching texture statistics carries pure geometry with no accidental animal faces, scales from none to full
   redrawing with the style weight, and is fast once distilled to a small network.
3. **Low-strength SDEdit with TokenFlow or StreamV2V**, with FreeU or perturbed-attention guidance, at strength
   0.10 to 0.35. It tests the middle of the scale, 3 to 4, that classifier dreaming does not reach.

For realistic things added to a scene (the deliriant reference rooms, `docs/REFERENCES.md`):

1. **Masked SDEdit or inpainting with TokenFlow or StreamV2V**, with a mask of the dark parts so that the lit
   middle keeps its pixels. The most practical strong-prior route on a home card.
2. **Concept Sliders or sparse-autoencoder steering** on lightly noised frames, one scalar with 0 as the
   untouched scene.
3. **A hierarchical VAE mixing its prior and posterior, or the Suzuki 2024 coupled model,** as a scientific
   benchmark more than a renderer, since it is the class of model that the clinical patients chose in that
   study (`docs/research/neural-models/report.md`) and has an exact identity at its zero setting. The public
   checkpoints are small or limited to one kind of picture.

## What this changes for sensorium

- **DeepDream is one point on a scale and not a kind of its own.** That is what the owner asked. The scale is
  the second model's, and it fits the owner's working idea without testing it.
- **The project's dream work covers the bottom of the scale.** What is untried is the middle, which is where
  texture-matching and low-strength diffusion would sit. Nothing is ordered.
- **Every method here needs a trained network,** so none can come near the core package. The outside tools
  with no weights are in `docs/research/tools-checked.md`.
- **The sources are abstracts for most of the table,** so a method is checked on the owner's card before any
  claim is made about what it does.
