# Outside tools checked at their sources

On 2026-12-02 the second model opened the home page, licence file and model card of each tool the orchestrator
had listed from memory, and wrote what it found (`docs/exchange/009-outside-tools-checked.reply.md`, which
has all 56 rows with the page each fact was read from and the entries it could not find). This file keeps the
rows that bear on a decision and the blockers. Every figure in it is "checked at the source by a second model,
2026-12-02": nobody else has opened these pages, a licence can change, and a licence read from a page is not
legal advice. Where the reply says a fact was not stated or not found, this file says so.

Nothing here is used by the project yet. Two rules decide what could be: neural networks stay out of the core
package for now, and nothing under `web/` loads anything from another site (`CLAUDE.md`). The project has no
licence of its own yet (`docs/PROGRESS.json`, `open_questions`).

## What the licences allow, in short

- **Permissive code (MIT, BSD, Apache-2.0)** can be called, or bundled with its notice, without putting a licence
  on this repository.
- **Copyleft code (GPL-2.0, GPL-3.0)** cannot be linked or bundled into a repository that is not under the same
  licence. Running it as a separate program, as `ffmpeg` is run, avoids the linking.
- **Non-commercial weights (CC-BY-NC-4.0, the Places terms)** are fine for private runs and block commercial
  redistribution, and they would conflict with a standard open licence if the weights were committed.
- **A repository with no licence file** is all rights reserved until its owner picks one.
- **No weights at all** is the cleanest standing: nothing to redistribute, nothing to hash across machines.

## Checking flashing against a published method

The project's own counter is `sensorium/flash.py`. These are the published methods it could be set beside.

| Tool | Code licence | Last commit | Notes and blockers |
|---|---|---|---|
| Electronic Arts IRIS, `github.com/electronicarts/IRIS` | BSD-3-Clause | 2025-01-14 | C++ library for luminance flashes, red flashes and patterns. Runs on a processor. Its README says it does not certify legal compliance. Contributing upstream needs EA's agreement |
| Apple VideoFlashingReduction, `github.com/apple/VideoFlashingReduction` | MIT | 2026-09-11 | Sample code for Apple's own platforms, so only the published algorithm in its README carries over to Python |
| Trace Center PEAT, `trace.umd.edu/peat` | closed freeware | not stated | Legacy Windows program, and its download link gave "not found" on the day. The Trace centre points to an open replacement under way |
| Trace `pse-test-media`, `github.com/traceRERC/pse-test-media` | BSD-3-Clause | 2025 | Generates test clips with hazardous flashes. Such clips must stay out of git and carry a warning |
| `psv`, `github.com/brian-nunez/psv` | MIT | 2026, exact day not found | Go program against WCAG 2.3.1, ITU-R BT.1702 and Ofcom thresholds. Small, and needs `ffmpeg` |

## How things move from frame to frame

| Tool | Code licence | Weights | Smallest weights | Notes and blockers |
|---|---|---|---|---|
| RAFT and `raft_small` in torchvision | BSD-3-Clause | BSD-3-Clause in torchvision | 3.8 MB | Neural, so outside the core package. Runs on a processor, slowly |
| SEA-RAFT, `github.com/princeton-vl/SEA-RAFT` | BSD-3-Clause | licence of the checkpoints not stated | about 35.7 MB (from a mirror) | Newer and faster than RAFT. Its README points to a successor, WAFT |
| OpenCV DIS and Farneback flow, `github.com/opencv/opencv` | Apache-2.0 | none | none | No weights, fast on a processor, and fits the core package. Also runs in a browser through OpenCV.js, which is large |

## How far away things are, from one picture

| Tool | Code licence | Weights | Smallest weights | Notes and blockers |
|---|---|---|---|---|
| Depth Anything V2, `github.com/DepthAnything/Depth-Anything-V2` | Apache-2.0 | Small is Apache-2.0. Base and Large are CC-BY-NC-4.0 | Small 94.6 MB, Base 371.9 MB, Large 1,279.3 MB | Only the small size is free of the non-commercial term |
| Video Depth Anything | Apache-2.0 | Small is Apache-2.0. Base and Large are CC-BY-NC-4.0 | Small 111.0 MB | Steady over a clip. Slow on a processor |
| MiDaS | MIT | Apache-2.0 on Hugging Face | 467.0 MB for the hybrid model | The repository is archived, and Depth Anything V2 small is smaller |
| Marigold | Apache-2.0 | version 1.1 is under Open RAIL++-M, which restricts uses | about 2.5 GB | Too large and slow per frame to consider |

## Cutting a scene into things

| Tool | Code licence | Weights | Smallest weights | Notes and blockers |
|---|---|---|---|---|
| Segment Anything 2, `github.com/facebookresearch/sam2` | Apache-2.0 | Apache-2.0 | 148.8 MB (tiny) | Tracks a mask through video from a prompt. Outside the core package |
| EdgeTAM, `github.com/facebookresearch/EdgeTAM` | Apache-2.0 | Apache-2.0 | 53.5 MB | The smallest video mask tracker found |
| Cutie, `github.com/hkchengrex/Cutie` | MIT | licence not stated | about 180 MB (a report, not the repository's page) | Needs a mask on the first frame |

## Where a viewer looks

| Tool | Code licence | Notes and blockers |
|---|---|---|
| OpenCV saliency, `github.com/opencv/opencv_contrib` | Apache-2.0, no weights | Plain static and motion saliency maps. The only entry here that is a fixed procedure, so it could stand in for the centre of gaze with a repeatable result |
| DeepGaze IIE and III, `github.com/matthias-k/DeepGaze` | no top-level licence file, though `setup.py` says MIT | Checkpoint licence not stated, so redistribution is unclear |
| UNISAL, `github.com/rdroste/unisal` | Apache-2.0 | Archived, and written for PyTorch 1.0 |
| TranSalNet | MIT | Weights on a personal drive with no licence, and still pictures only |

## Models of early and peripheral vision

| Tool | Code licence | Notes and blockers |
|---|---|---|
| `plenoptic`, `github.com/plenoptic-org/plenoptic` | MIT | Active (2026-11-29), no network weights. Image synthesis, metamers, and the Portilla-Simoncelli texture model |
| `pyrtools`, `github.com/LabForComputationalVision/pyrtools` | MIT | Steerable pyramids in NumPy. Check that a Windows build exists on install |
| Texture Tiling Model, `github.com/RosenholtzLab/TTM` | GPL-2.0, and needs MATLAB | Copyleft blocks bundling. The same lab's `StatTexNet` and `COCOPeriph` are MIT |
| Freeman and Simoncelli metamers | MIT | The original is MATLAB. `plenoptic` carries the maintained Python version |

## Measuring how alike two pictures are

| Tool | Code licence | Weights | Notes and blockers |
|---|---|---|---|
| FLIP, `github.com/NVlabs/flip` | BSD-3-Clause | none | Active (2026-10-13). A plain difference measure with an error map. No network |
| LPIPS, `github.com/richzhang/PerceptualSimilarity` | BSD-2-Clause | a tiny calibration layer (about 5.9 KB) beside a backbone from torchvision, 4.7 MB for SqueezeNet or about 233 MB for AlexNet | Learned, so for evaluation outside the renderer |
| DISTS | MIT | about 528 MB backbone | Unmaintained since 2020. Heavier than LPIPS |

## Feature visualisation beyond the 2015 DeepDream code

| Tool | Code licence | Weights | Notes and blockers |
|---|---|---|---|
| Lucent, `github.com/greentfrapp/lucent` | Apache-2.0 | InceptionV1 from the Lucid project, Apache-2.0, about 27 MB | A PyTorch port of Lucid. Outside the core package |
| `torch-dreams`, `github.com/Mayukhdeb/torch-dreams` | MIT | whichever torchvision model is chosen | Outside the core package |
| Places365 networks, `github.com/CSAILVision/places365` | MIT | non-commercial research and teaching only | About 45 MB for ResNet-18. The restriction blocks committing the weights |
| Robust ImageNet classifiers, `github.com/MadryLab/robustness` and `github.com/RobustBench/robustbench` | MIT | each checkpoint has its authors' licence, mostly MIT or Apache-2.0 | About 98 MB for a ResNet-50. Check each checkpoint before using it |

## Collecting people's choices in a static page

The project has no rating method (`CLAUDE.md`, hard rules). These are the candidates for one.

| Tool | Code licence | Notes and blockers |
|---|---|---|
| jsPsych, `github.com/jspsych/jsPsych` | MIT | Runs from a static page with local script files and no CDN, and saves its results as a CSV or JSON file to the participant's own device. The one the reply finds simplest |
| lab.js, `github.com/FelixHenninger/lab.js` | Apache-2.0 for the core library, no single licence file for the whole repository | Static hosting and a download to the participant's own device |
| PsychoJS | MIT | Built around the paid Pavlovia server. Saving on a plain static site needs custom code |

## Sound

| Tool | Licence | Notes and blockers |
|---|---|---|
| `pyloudnorm`, `github.com/csteinmetz1/pyloudnorm` | MIT | Loudness by ITU-R BS.1770-4 in NumPy and SciPy. Small, and would sit beside `sensorium.sound.guard` |
| `ffmpeg` `ebur128` and `loudnorm`, `ffmpeg.org` | LGPL-2.1 or later (GPL-2.0 or later if built with the GPL option) | Already run as a separate program by `sensorium/io.py`, which keeps the linking out of this repository |
| Signalsmith Stretch, `github.com/Signalsmith-Audio/signalsmith-stretch` | MIT | Pitch and time stretching in a C++ header, with a browser demo. Bindings for Python were not checked |
| Rubber Band, `github.com/breakfastquay/rubberband` | GPL-2.0 or later, with a paid commercial licence | Only safe as a separate program. Copyleft blocks linking |
| MIT room impulse responses (Traer and McDermott), `mcdermottlab.mit.edu/Reverb/IR_Survey.html` | the page names no licence; mirrors say CC-BY-4.0 | 271 recorded rooms. The licence inside the downloaded archive must be read before any one file is committed |
| EchoThief, `echothief.com` | custom copyright, non-commercial use of the results allowed | Its terms forbid redistributing the files, so none can be committed |
| OpenAIR (University of York) | per-file Creative Commons, usually CC-BY, historically | Both addresses showed a suspended-account page on the day, so it cannot be relied on |
| SADIE II (University of York) | academic and Creative Commons terms per pack, exact text not found on the index page | Read the licence inside each pack |
| Demucs, `github.com/adefossez/demucs` | MIT, weights MIT | Splits sound into stems, about 84 MB. The Facebook copy is archived, and the fork is active |
| Kokoro, `github.com/hexgrad/kokoro` | Apache-2.0, weights Apache-2.0 | A small speech model, 147 to 312 MB depending on the form. Its phoneme step, `espeak-ng`, is GPL-3.0 if bundled |
| Piper, `github.com/OHF-Voice/piper1-gpl` | GPL-3.0 or later for the active engine | Each voice carries the licence of its training data, some with research-only terms |

The two speech models are listed because the references' added voices (`docs/REFERENCES.md`, "The sound of the
four videos") would need material made here or freely licensed. Neither is a plan.

## Simulations by others, for reference only

All of these may be linked and none copied (`CLAUDE.md`, "Other artists' replications").

| What | Address | Standing |
|---|---|---|
| Visual Snow Initiative simulator | `visualsnowsimulator.com` | Closed source. Adjustable static, afterimages, floaters, starbursts and palinopsia |
| QRI Psychophysics Toolkit, tracer replication tool | `psychophysics.qri.org` | No licence stated. Trail strength, persistence, exponential decay, strobe, replay and colour shift are parameters. The project's `tracers` effect could be read against its parameter names |
| Effect Index replication tutorials | `effectindex.com/replications/tutorials` | Site content is CC BY-NC-SA 4.0, and the tutorials are hosted by their authors and not licensed by the site. One entry points to a host that has shut down |
| Migraine aura simulators | none found | The reply found no open simulator to verify, so the clinical literature stays the reference |

## Tools the orchestrator did not list, found by the second model

| Tool | Licence | Notes and blockers |
|---|---|---|
| `self-organising-systems`, `github.com/google-research/self-organising-systems` | Apache-2.0 | Neural cellular automata: tiny rules (tens of KB) that grow and morph textures, with demos that run in a page. A candidate for creeping surfaces and breathing geometry. Not tried |
| CoTracker3, `github.com/facebookresearch/co-tracker` | CC-BY-NC-4.0 for code and weights | Follows any point through a clip, 97.0 MB. Would keep an overlay on a moving surface, and its licence blocks commercial redistribution |
| `ModellingHallucinations`, `github.com/ksk-S/ModellingHallucinations` | MIT | The code of the 2024 Sussex paper (`docs/research/neural-models/report.md`). Uses standard pretrained backbones, which each need their own licence checked |
| VOneNet, `github.com/dicarlolab/vonenet` | GPL-3.0 | A V1-like front end. Copyleft blocks bundling, so it is an architectural reference only |
| StreamDiffusion, `github.com/cumulo-autumn/StreamDiffusion` | Apache-2.0 | Real-time image-to-image diffusion, on an NVIDIA card only. Inherits the licence of whichever base model is chosen |
| DaltonLens, `github.com/DaltonLens/DaltonLens` | BSD-style | Colour-blindness simulation with calibrated colour transforms, a reference for `colour-suppression` and `colour-shifting` |

## What the second model's reply suggests, and what is not decided

- **Tools with no weights and permissive licences** (OpenCV's flow and saliency, FLIP, `plenoptic`,
  `pyrtools`, `pyloudnorm`, `ffmpeg` as a program) have no standing barrier to use. Whether any is worth
  adding is a separate question, and nothing is ordered.
- **Everything with a network** stays outside the core package under the project's rule, and its weights
  stay out of the repository until a licence is chosen.
- **Open on the owner's side:** the project's own licence, which decides whether a non-commercial weight file
  may ever be committed.
- **Not established:** exact file sizes for several weights (marked "about" above), exact commit dates where
  the GitHub rate limit stopped the reader, and every claim about running in a browser that the tool's own
  pages did not make.
