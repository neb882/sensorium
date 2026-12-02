# Request 009: outside tools and models that might serve the project, checked at their sources

**Asked:** 2026-12-02. **Media:** none. This one is reading the web. If you cannot open web pages, say so and
stop.

**Why.** The owner asked which outside tools, networks and models the project should use. The orchestrator
made the list below from memory, so none of it is checked: a tool may have moved, changed its licence or been
abandoned. For each entry find its own home (repository, paper or documentation page) and report what is
true today. Read `CLAUDE.md` first: the project is public, has no licence chosen yet, keeps networks out of
its core package for now, and its page runs in a browser with nothing loaded from another site.

For each entry give one row:

| Name | What it is, in one sentence | Its home (address you opened) | Licence of the code | Licence of any weights or data, if different | Size of the smallest useful weights | Last release or commit date | Runs on Windows with an NVIDIA card, on a processor alone, in a browser (yes, no, not stated) | Anything that would stop a public, unlicensed-so-far repository from using it |

The list, by what the project would use each for:

1. **Checking flashing against a published method** (the project has its own first-try counter,
   `tools/flash_count.py`): Electronic Arts' IRIS; Apple's published video flashing reduction algorithm and
   code; the Trace Center's Photosensitive Epilepsy Analysis Tool (PEAT); any other free implementation of
   the WCAG 2.3.1 flash and red-flash thresholds.
2. **How things move from frame to frame** (for trails and smear tied to movement, and for carrying a dreamed
   frame along): RAFT and its small variant, SEA-RAFT, UniMatch, and OpenCV's DIS and Farneback methods.
3. **How far away things are, from one picture** (for effects that depend on depth): Depth Anything V2 in its
   sizes, Video Depth Anything, MiDaS, Marigold.
4. **Cutting a scene into things** (for effects on one object, and for placing something added): Segment
   Anything 2, and any smaller model that tracks masks through video.
5. **Where a viewer looks** (the cortical model needs a centre of gaze): DeepGaze IIE and III, UNISAL,
   TranSalNet, and any saliency model with freely usable weights.
6. **Models of early and peripheral vision** (for breathing surfaces, dreaming on hand-built filters, and
   scrambling the edge of view): the `plenoptic` library and `pyrtools` from the Simoncelli lab (steerable
   pyramids, the Portilla-Simoncelli texture model), the texture tiling model of peripheral vision, and
   code for Freeman and Simoncelli's metamers.
7. **Measuring how alike two pictures are** (the project has frames of a reference paired with the same
   unaltered frames): LPIPS, DISTS, FLIP.
8. **Feature visualisation beyond the 2015 DeepDream code:** Lucent, torch-dreams, a network trained on
   Places365 with its weights, and adversarially robust ImageNet classifiers with published weights.
9. **Collecting people's choices between pictures in a static page** (the project has no rating method):
   jsPsych, lab.js, PsychoJS, and whether each can run from a static site with results saved to a file on
   the person's own device.
10. **Sound:** `pyloudnorm` and `ffmpeg`'s `ebur128` and `loudnorm` filters (loudness by the broadcast
    standard); Signalsmith Stretch and Rubber Band (changing pitch and speed); OpenAIR and other libraries of
    room impulse responses with their licences; Demucs and its successors (splitting a recording into parts);
    and open text-to-speech models small enough to run offline, such as Piper and Kokoro, with what their
    voices' licences allow (for whispered or distorted voices made from nothing, so that no recording of a
    real person is needed).
11. **Simulations made by others of related things,** as references only: the Visual Snow Initiative's
    simulator, migraine aura simulators, the Qualia Research Institute's tracer tool and psychophysics
    toolkit, and the Effect Index's own tutorials on making replications.
12. **Anything you find that this list misses** and that is built for, or has been used for, simulating
    altered vision or hearing. Up to ten, each with a sentence on why.

## The reply

`docs/exchange/009-outside-tools-checked.reply.md`, on the branch `exchange`. The table, grouped as above.
Mark each cell as read from the source's own page, or not found. Then a short list of the five entries you
would take first and the reason for each, and a list of entries that turned out to be gone, renamed or
closed. Copy no more than a sentence from any source.
