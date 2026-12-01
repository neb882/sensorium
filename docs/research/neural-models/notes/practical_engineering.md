# Practical engineering of neural-network image methods in Python and in a browser (state at 2026-12-01)

How to read these notes. Every figure carries its standing: "measured by the source", "measured here"
(run for these notes on 2026-12-01 on a shared four-core cloud machine, an Intel Xeon at 2.1 GHz, NumPy 2.5.5
with OpenBLAS 0.3.34, while other jobs were loading the machine), or "estimated here" (arithmetic done for these
notes from cited figures). GMAC means 10^9 multiply-adds. All web pages were read on 2026-12-01 unless a date is
given. Nothing here rates how close any output is to a reported experience.

## 1. In the browser: WebGPU, WebGL 2, WebNN, the runtimes, and who can compute a gradient with respect to the input

### Takeaway
WebGL 2 reaches about 97% of users and WebGPU about 83 to 89%, so a page that must work for nearly everyone
still needs a WebGL 2 path in late 2026. Of the runtimes, only TensorFlow.js and a few small autograd libraries
compute gradients in the browser. ONNX Runtime Web, transformers.js, LiteRT.js, MediaPipe and WebNN run forward
only. Backpropagation written by hand in WebGL 2 shaders exists for a one-layer filter bank, and a feed-forward
network of about 1.2 million parameters runs in hand-written WebGL 2 with no library.

### Cited Findings

WebGPU and WebGL 2 reach:
- caniuse puts WebGPU at 88.63% of global usage (86.83% full, 1.8% partial), from StatCounter data for October 2026. Measured by the source. — [caniuse WebGPU](https://caniuse.com/webgpu)
- caniuse puts WebGL 2 at 97.29% of global usage, StatCounter data for October 2026. Measured by the source. — [caniuse WebGL 2](https://caniuse.com/webgl2)
- Web3D Survey counts a device only when WebGPU returns a working adapter. It reports 83.45% overall: Windows 87.95%, macOS 90.4%, Linux 18.62%, Android 75.11%, iOS 88.83%, ChromeOS 92.97%. The page as read gives no date range or sample size. Measured by the source. — [Web3D Survey WebGPU](https://web3dsurvey.com/webgpu)
- Chromium ships WebGPU by default on Windows, macOS and ChromeOS since version 113. On Android it ships since 121 for ARM, Qualcomm and Intel graphics on Android 12 or later, and since 139 for Imagination graphics on Android 16 or later. Samsung Xclipse graphics have no date. On Linux it ships for Intel Gen12 and later since 144 and for NVIDIA under Wayland since 147. Other Linux setups and Windows on ARM64 are behind a flag. — [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Firefox ships WebGPU on Windows since 141 and on Apple-silicon Macs since 145 (macOS 26) and 147 (all macOS versions). Firefox on Linux, on Intel Macs and on Android is Nightly-only or disabled by default. — [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)
- Safari ships WebGPU by default in version 26 on macOS, iOS, iPadOS and visionOS. — [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status); [web.dev, November 2025](https://web.dev/blog/webgpu-supported-major-browsers)
- The sources conflict on Firefox. caniuse lists every Firefox version through 164 as "disabled by default", while the gpuweb wiki and web.dev say Firefox ships it on Windows and Apple-silicon Macs. caniuse appears to mark a browser as disabled when any desktop platform lacks it. — [caniuse WebGPU](https://caniuse.com/webgpu); contradicted by [gpuweb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)

WebNN:
- WebNN began an origin trial in Chrome and Edge 146 (stable in March 2026). Android was excluded. A later Chromium post says the trial was disabled after release-blocking issues, to be re-enabled at a milestone not yet set. It is not on by default anywhere found. — [blink-dev, Intent to Experiment: WebNN](https://groups.google.com/a/chromium.org/g/blink-dev/c/5CWKSChYo98); blink-dev follow-up on disabling (message 15933 of the list's archive at mail-archive.com; the link held the list's address and was taken out); [Chrome 146 beta notes](https://developer.chrome.com/blog/chrome-146-beta)
- Google's own July 2026 post calls WebNN "experimental in Chrome and Edge". — [LiteRT.js announcement, 2026-07-09](https://developers.googleblog.com/en/litertjs-googles-high-performance-web-ai-inference/)

Which runtimes compute gradients:
- TensorFlow.js has automatic differentiation in the browser. A 2022 personal project ran DeepDream in the browser with it: gradient ascent on the image against MobileNetV2 block activations, weights stored as 16-bit floats. Its author measured about 61 ms for one MobileNetV2 forward pass on CPU against about 111 ms for EfficientNet-B0. It states no backend, resolution, step count or frame rate for the dreaming loop. — [Deep Dream with TFJS, June 2022](https://tornikeo.com/projects/deepdream)
- The waking-dream project (first commit 2026-09-06, latest read 2026-11-04) uses TensorFlow.js 4.22 with the WebGPU backend only for its in-browser trainer, because its own WebGL 2 runtime "only ever runs forward". This is direct evidence that TensorFlow.js gradients work on a GPU backend in 2026 browsers. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- TensorFlow.js looks unmaintained. A third-party 2026 guide lists its latest release as 2024, and its WebGPU backend as preview. Google presents LiteRT.js (July 2026) as the evolution from TensorFlow.js for running .tflite models. — [dev.to guide, 2026](https://dev.to/jearick/tensorflowjs-2026-a-practical-guide-to-running-ai-in-the-browser-3l8j); [LiteRT.js announcement](https://developers.googleblog.com/en/litertjs-googles-high-performance-web-ai-inference/)
- LiteRT.js runs .tflite models on CPU (XNNPACK through WebAssembly), GPU (WebGPU) and WebNN. The announcement covers inference only and does not mention training or gradients. — [LiteRT.js announcement](https://developers.googleblog.com/en/litertjs-googles-high-performance-web-ai-inference/)
- ONNX Runtime had "training for web" from early 2024. It trained on CPU through WebAssembly and needed training artifacts prepared offline. — [Microsoft open source blog, 2024-02-06](https://opensource.microsoft.com/blog/2024/02/06/on-device-training-training-a-model-in-browser)
- The ONNX Runtime training packages stop at version 1.19.2 (September 2024) on Maven and PyPI, while the core runtime has reached 1.24.4. No removal notice was found. — [mvnrepository, onnxruntime-training-android](https://mvnrepository.com/artifact/com.microsoft.onnxruntime/onnxruntime-training-android); [PyPI onnxruntime-training](https://pypi.org/project/onnxruntime-training); [newreleases.io, onnxruntime](https://newreleases.io/project/pypi/onnxruntime/release/1.19.2)
- transformers.js runs models through ONNX Runtime, with WebAssembly as the default and WebGPU as an option. Its documentation describes inference pipelines only. — [transformers.js documentation](https://huggingface.co/docs/transformers.js/index)
- jax-js is a JAX-like library in JavaScript with WebGPU, WebGL 2 and WebAssembly backends and a `grad()` function. It reports no dependencies and about 80 KB compressed. Its README calls it early. The README as read does not say outright that reverse-mode gradients run on the GPU backends. — [jax-js README, version 0.1.11](https://cdn.jsdelivr.net/npm/@jax-js/jax@0.1.11/README.md)
- Other small WebGPU autograd libraries exist: webgpu-torch (tensors and autograd on WebGPU, no dependencies), surfgrad, TSTorch, shade. None was tested for these notes. — [webgpu-torch on npm](https://www.npmjs.com/package/webgpu-torch); [TSTorch](https://github.com/r-chong/TSTorch); [shade](https://github.com/bgub/shade)

Hand-written shader inference and backpropagation:
- waking-dream runs a feed-forward network in hand-written WebGL 2. Activations are RGBA16F array textures, four channels a layer. A convolution reads one channel group per texture fetch and writes up to four groups per draw through multiple render targets. Instance normalisation is a two-stage reduction on the GPU with no readback. The previous output stays a texture for the feedback loop. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- The same project has a "shallow" mode that does real gradient ascent in WebGL 2 with no autograd. For one convolution and a ReLU, the gradient of the mean activation with respect to the image is a second convolution of the rectified activations with the flipped, channel-transposed kernel. Its defaults are 16 filters of 5 by 5, three octaves and one step an octave each frame. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- That project checks its shaders the way this project would need to: every GPU operation against a CPU reference, a whole forward pass against a CPU implementation, and the exported model against the output PyTorch gave for a fixed input. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- Browser forward-pass times before WebGPU (TensorFlow.js 4.2.0 and ONNX Runtime Web 1.14.0, Chrome, 50 PCs), measured by the source. WebAssembly with SIMD and four threads: MobileNetV2 89 to 106 ms, ResNet-50 172 to 301 ms, VGG16 1022 to 1334 ms. WebGL on a discrete card: MobileNetV2 20 to 31 ms, ResNet-50 78 to 80 ms, VGG16 146 ms (ONNX Runtime) or 914 ms (TensorFlow.js). WebGL on integrated graphics: MobileNetV2 29 to 33 ms, ResNet-50 183 to 248 ms, VGG16 546 to 1749 ms. Input size is not stated in the part read. — [Anatomizing Deep Learning Inference in Web Browsers, arXiv 2402.05981](https://arxiv.org/html/2402.05981v2)
- The first WebGL run of a model costs 1.6 to 5.8 seconds of warm-up for these three networks (shader compilation). Measured by the source. — [arXiv 2402.05981](https://arxiv.org/html/2402.05981v2)
- The same study found in-browser prediction about 16.9 times slower than native on PC CPUs. Its GPU gap is stated as 30.6 times in the body and 4.9 times in the abstract, which conflict. WebGL inference also cost page smoothness, by up to 62.7%. — [arXiv 2402.05981](https://arxiv.org/html/2402.05981v2)
- LiteRT.js claims up to 3 times the speed of other web runtimes, and 5 to 60 times GPU over CPU, on a 2024 MacBook Pro with an M4 chip for classical vision models. No per-model milliseconds were found. Claimed by the source. — [LiteRT.js announcement](https://developers.googleblog.com/en/litertjs-googles-high-performance-web-ai-inference/)

### Inferences
- The project's rules (no script from another site, no build step) rule out loading any runtime from a CDN, but not vendoring one file into `web/`. jax-js at about 80 KB is small enough to vendor. TensorFlow.js is larger and appears unmaintained. Whether either ships as plain ES modules without a build step was not checked.
- Backpropagation through a small convolutional network can be written by hand in WebGL 2. Each layer's backward pass with respect to its input is one more convolution shader with flipped, transposed weights, a multiply by the stored ReLU mask, and a routing shader for pooling. The forward activations must be kept in float textures. waking-dream proves the one-layer case and the forward machinery. No project was found that does it for a multi-layer network by hand, so the multi-layer case is an inference.
- Rendering to float textures in WebGL 2 needs the `EXT_color_buffer_float` extension (or half-float). This was not re-checked today.
- A gradient can also be shipped as a forward graph. The gradient of a fixed loss with respect to the input is itself a fixed network (the backward pass unrolled), so it could be exported once from Python as an ordinary ONNX or hand-written shader graph and run by a forward-only runtime. No example was found.
- Because the page must match the Python render within 2 levels, the hand-written route (same arithmetic written twice, in NumPy and in GLSL) fits the project's existing method better than a runtime whose operation order is not under the project's control.

### Gaps
- No frame times were found for DeepDream or feature visualisation running in a browser. The 2022 TensorFlow.js project and waking-dream publish none. waking-dream has a button that measures the user's own machine and prints no reference figures.
- No WebGPU timings for convolutional networks were found. The benchmarks found for WebGPU in 2025 and 2026 cover language models.
- MediaPipe was not looked up today. From general knowledge its web tasks are inference only. This is unverified here.
- The ONNX Runtime 1.20 release notes could not be opened (the page returned 404 through the proxy), so the statement that training packages ended at 1.19.2 rests on the package indexes alone.
- Whether WebNN's origin trial was re-enabled before December 2026 was not confirmed.
- The share of phones with WebGPU, as opposed to browsers, is only known from Web3D Survey's 75% for Android and 89% for iOS, with no date range.

## 2. Model size and speed, and what DeepDream costs

### Takeaway
The trunk a dream needs is small: GoogLeNet has 6.6 million parameters, and VGG16 up to its third block has 1.7 million. The cost is the arithmetic: one gradient step on GoogLeNet at 512 by 512 is about 16 GMAC, and a three-octave, ten-step dream is about 18 such steps. That is seconds a frame on a discrete card through WebGL and minutes a frame for 1080p in NumPy, so per-frame dreaming is a stills or offline feature unless it is cut down or distilled.

### Cited Findings
- Parameters (millions) and multiply-adds at the default 224 input (GMAC), from the torchvision table: GoogLeNet 6.6 and 1.5. Inception v3 27.2 and 5.71. VGG16 138.4 and 15.47. VGG19 143.7 and 19.63. ResNet-18 11.7 and 1.81. ResNet-50 25.6 and 4.09. MobileNetV2 3.5 and 0.30. MobileNetV3-Small 2.5 and 0.06. MobileNetV3-Large 5.5 and 0.22. SqueezeNet 1.0 1.2 and 0.82. SqueezeNet 1.1 1.2 and 0.35. EfficientNet-B0 5.3 and 0.39. ShuffleNetV2 x0.5 1.4 and 0.04. ViT-B/16 86.6 and 17.56. Measured by the source. — [torchvision models](https://docs.pytorch.org/vision/main/models.html)
- Native forward times on PCs, measured by the source (ONNX Runtime 1.14 era): CPU MobileNetV2 2.9 ms, ResNet-50 23.4 ms, VGG16 101.8 ms. Discrete GPU 2.8, 5.6 and 8.2 ms. The CPU and GPU models are not named in the part read. — [arXiv 2402.05981](https://arxiv.org/html/2402.05981v2)
- Phones, measured by the source as averages over a set of models, not per model: in-browser WebAssembly prediction averaged 1.2 to 1.6 seconds, WebGL 0.5 to 1.1 seconds, native TFLite on the GPU 62.8 ms. — [arXiv 2402.05981](https://arxiv.org/html/2402.05981v2)
- The Keras example dreams with Inception v3 on four mixed layers, 3 octaves at a scale of 1.4, 20 steps an octave, step size 0.01 on a gradient normalised by its mean absolute value, and a loss cap of 15. After each upscale it adds back the detail the downscale lost. — [Keras Deep Dream example](https://keras.io/examples/generative/deep_dream/)
- waking-dream's teacher dreams on torchvision's GoogLeNet across inception 3a to 5b with 10 steps an octave, 3 octaves at 1.4, jitter of 16 pixels and a step size of 0.02 to 0.12. Building 2000 pairs at 256 pixels is described as "hours". — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- LucidDream uses 12 iterations of tiling and update for a first frame or a scene change and 30 for other frames, on 224 by 224 tiles taken at a random origin so that seams do not line up. It reports no timings. — [LucidDream, arXiv 1911.11960](https://ar5iv.labs.arxiv.org/html/1911.11960)
- The waking-dream README states the structural cost plainly: a frame of classic DeepDream costs "hundreds of passes" and one pass of a small student network replaces them. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- A real-time project keeps the picture moving while each slow dream pass finishes by morphing the last dreamed image along the video's optical flow. Its author calls it heavy on the GPU. — [Realtime-DeepDream](https://github.com/TheJamesH/Realtime-DeepDream)

### Inferences

Weight file sizes, estimated here as parameters times 4 bytes (32-bit floats) or 2 bytes (16-bit):
- GoogLeNet 26 MB or 13 MB. ResNet-18 47 or 23 MB. ResNet-50 102 or 51 MB. MobileNetV2 14 or 7 MB. SqueezeNet 5 or 2.5 MB. EfficientNet-B0 21 or 11 MB.
- VGG's size is in its classifier, which dreaming does not use. Counted here from the architecture: the 13 convolutions of VGG16 hold 14.71 million parameters (59 MB or 29 MB). Up to relu4_3 they hold 7.64 million (31 or 15 MB). Up to relu3_3 they hold 1.74 million (6.9 or 3.5 MB).
- Every candidate except whole ResNet-50 and whole VGG fits under GitHub's 100 MiB file limit. Every useful trunk fits when cut to the layers a dream uses.

Cost of one forward pass, estimated here by scaling the torchvision GMAC figure with the pixel count (256 squared is 1.31 times 224 squared, 512 squared is 5.22 times, 1920 by 1080 is 41.3 times):

| Network | 256 x 256 | 512 x 512 | 1920 x 1080 |
|---|---|---|---|
| GoogLeNet | 2.0 | 7.8 | 62 |
| ResNet-18 | 2.4 | 9.5 | 75 |
| ResNet-50 | 5.3 | 21 | 169 |
| VGG16 | 20 | 81 | 639 |
| VGG19 | 26 | 103 | 811 |
| MobileNetV2 | 0.39 | 1.6 | 12 |
| SqueezeNet 1.1 | 0.46 | 1.8 | 14 |
| EfficientNet-B0 | 0.51 | 2.0 | 16 |

- A backward pass to the input costs about one more forward pass. Measured here on seven VGG layers the backward pass took 0.77 times the forward pass. So one gradient step is about twice the table.
- Throughput, estimated here by dividing the cited GMAC by the cited times: native CPU runtime 150 to 175 GMAC/s (from ResNet-50 at 23.4 ms and VGG16 at 101.8 ms). Browser WebAssembly with threads 12 to 24 GMAC/s. Browser WebGL on a discrete card 50 to 105 GMAC/s. Browser WebGL on integrated graphics 16 to 28 GMAC/s. NumPy on one thread 15 to 33 GMAC/s (measured here, section 6).
- A dream of 3 octaves at scale 1.4 with 10 steps an octave costs 10 x (1 + 1/1.96 + 1/3.84) = 17.7 full-resolution steps. With the Keras example's 20 steps it is 35.

Time for one gradient step on GoogLeNet, estimated here from the two lines above (rough: it assumes throughput per GMAC carries across networks and sizes):

| Where | 256 x 256 | 512 x 512 | 1920 x 1080 |
|---|---|---|---|
| Desktop CPU, native runtime | about 25 ms | about 0.1 s | about 0.8 s |
| NumPy, one thread | 0.1 to 0.3 s | 0.5 to 1 s | 4 to 8 s |
| Browser, WebAssembly | 0.2 to 0.3 s | 0.7 to 1.3 s | 5 to 10 s |
| Browser, WebGL, integrated graphics | 0.15 to 0.25 s | 0.6 to 1 s | 4 to 8 s |
| Browser, WebGL, mid-range discrete card | 40 to 80 ms | 0.15 to 0.3 s | 1.2 to 2.5 s |
| Recent phone, browser | not estimated | not estimated | not estimated |

- A full 17.7-step dream on GoogLeNet is then, estimated here: about 3 to 5 seconds at 512 on a discrete card through WebGL, 10 to 17 seconds on integrated graphics, 9 to 18 seconds in NumPy, and one to two and a half minutes for one 1080p frame in NumPy.

Ways to cut the cost, with what each rests on:
- Dream small and upsample the change. Run the ascent at 256 or 384, take dreamed minus input, upsample that difference and add it to the full-size frame. The Keras example's "add back the lost detail" step is the same idea inside the octave loop. Cost falls with the pixel ratio: 1080p to 384 by 216 is 25 times less.
- Use a cut trunk. Dreaming on inception 4c needs only the layers below it.
- Warm-start from the previous frame's result, warped, and take 1 to 3 steps a frame. waking-dream's shallow mode does one step an octave a frame inside a feedback loop. LucidDream goes the other way and spends more steps on later frames to fill uncovered regions.
- Tile at a random origin each step (LucidDream) to bound memory at 1080p without seams.
- Distil the dream into a feed-forward network (section 3).
- For video in Python, the dream need not run on every frame: dream key frames and carry the difference along optical flow between them (the Realtime-DeepDream trick, turned into an offline schedule).

### Gaps
- No source gave forward and backward times for these networks at 256, 512 and 1080p on named hardware. Every per-resolution time above is an estimate made here.
- No per-model figure for a recent phone was found. The one study found gives averages over model sets on phones of about 2023.
- No figures were found for EfficientNet-lite or small ViTs in a browser. A ViT's cost does not scale linearly with pixels, so the table leaves it out.
- The settings of the original 2015 DeepDream notebook (recalled as 4 octaves at 1.4, 10 steps each, on the Caffe GoogLeNet's inception 4c) were not re-read today.
- How few steps still give a visible effect is not measured anywhere found. The figures above are the defaults people ship, not a threshold.

## 3. Feed-forward approximations of DeepDream

### Takeaway
One public project trains a small feed-forward network to imitate DeepDream and runs it in hand-written WebGL 2: waking-dream (September to November 2026). It publishes its method but no frame rates, ships no distilled dream model, and carries no licence. No paper was found that does this. The student network is not cheap per pixel: it costs about as much as two gradient steps of GoogLeNet, so the saving is roughly ten to twenty times, not hundreds.

### Cited Findings
- waking-dream's student is the fast-style-transfer shape of Johnson et al. 2016: a 9 by 9 convolution, two stride-2 convolutions, residual blocks at a quarter of the resolution, two nearest-neighbour upsamples each followed by a convolution, and a 9 by 9 output convolution with tanh. Padding is replicate and normalisation is instance normalisation, chosen so the PyTorch model and the shaders agree exactly. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- Its shipped models have a width of 24 and 6 blocks, 1,207,892 parameters, and files of 4.84 MB (32-bit floats). One small model has a width of 8 and 3 blocks, 77,188 parameters and 315 KB. All twelve shipped models are of the "style" kind, trained at 256 pixels. None is a distilled dream. — [waking-dream repository, `public/models/index.json`](https://github.com/joyhughes/waking-dream)
- Its distillation path builds pairs with the GoogLeNet teacher (hours for 2000 pairs at 256), then trains for 40 epochs with a pixel loss against the teacher's frame, a perceptual loss on VGG-16 features, and a "warp equivariance" loss: the network applied to a warped input should equal the warp of its output. The README says the perceptual term stops the network averaging the many plausible dreams into a smear. — [waking-dream repository, `train/README.md`](https://github.com/joyhughes/waking-dream)
- Its style path gives a usable model in "well under an hour" on an Apple M3 at the default 8000 iterations, from 300 to 500 content photos. Claimed by the source. — [waking-dream repository, `train/README.md`](https://github.com/joyhughes/waking-dream)
- Live controls come from conditional instance normalisation: a small network on the CPU turns slider values into each layer's scale and shift every frame, so one set of weights covers a range of teacher settings (layer depth, strength, pattern scale). — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- The repository holds no licence file and no licence field. It trains its teacher on torchvision's ImageNet GoogLeNet weights. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- For comparison, the browser style-transfer port of 2018 shrank its two networks by distillation and separable convolutions: the style network from 36.3 MB (Inception v3) to 9.6 MB (MobileNetV2), and the transformer network from 7.9 MB to 2.4 MB. It gives no speed figures. — [arbitrary-image-stylization-tfjs](https://github.com/reiinakano/arbitrary-image-stylization-tfjs)
- Earlier "real-time DeepDream" projects are not feed-forward. They run the iterative method on a CUDA card and hide the delay. — [CamDreams](https://github.com/chipgarner/CamDreams); [Realtime-DeepDream](https://github.com/TheJamesH/Realtime-DeepDream); [DeepDreamVisionQuest](https://github.com/deepdream-community/DeepDreamVisionQuest)
- The search for a paper turned up "dream distillation" and "DeepInversion", which use dreamed images as training data for compressing classifiers. They do not speed up dreaming. — [Dream Distillation, arXiv 1905.07072](https://arxiv.org/pdf/1905.07072); [DeepInversion, CVPR 2020](https://openaccess.thecvf.com/content_CVPR_2020/papers/Yin_Dreaming_to_Distill_Data-Free_Knowledge_Transfer_via_DeepInversion_CVPR_2020_paper.pdf)

### Inferences
- Cost of the student, counted here from the layer list in `train/model.py` for width 24 and 6 blocks: about 100,000 multiply-adds for each input pixel. That is 6.5 GMAC at 256, 26 GMAC at 512 and 207 GMAC at 1080p. One GoogLeNet gradient step at 512 is about 16 GMAC, and a 17.7-step dream about 276 GMAC. So the student is roughly 10 times cheaper than a 10-step dream and 20 times cheaper than a 20-step one.
- Time for one student pass, estimated here with the throughputs of section 2: at 512, about 0.25 to 0.5 s on a discrete card through WebGL and 1 to 1.6 s on integrated graphics, if a general runtime were used. waking-dream's hand-written kernels are claimed to reach video rate at its capture sizes, which suggests either small capture sizes or much better throughput than the 2023 runtimes. No figure is published to settle it.
- The width-8, 3-block student is about 16 times cheaper again, and its 315 KB file is small enough to commit many of.
- Two-thirds of the student's cost for width 24 is the residual stack at quarter resolution. The two 9 by 9 convolutions and the last 3 by 3 at full resolution are the part that grows worst with 1080p.
- For this project a student is a second, separate decision from the teacher. The teacher needs pretrained weights with a licence problem (section 7). The student's weights are a new work trained by the project, but they are trained to imitate a network trained on ImageNet, so the question of whether the student inherits anything is the same open legal question, not a way round it.
- A student's output is fixed arithmetic over fixed weights, so it can be held to the project's "page within 2 levels of Python" test in the same way waking-dream checks its exported model against a PyTorch reference.
- waking-dream cannot be copied into this project: it has no licence, so all rights are reserved. Its README and method can be read and cited.

### Gaps
- No frame rate, resolution or hardware figure exists for a feed-forward dream network in a browser. This would have to be measured.
- No published comparison of a student's output with its teacher's was found (how much of the "semantic" hallucination survives distillation). waking-dream ships no distilled model to look at.
- Whether the original fast-neural-style code had a DeepDream loss option was not confirmed. Its training document does not mention one.
- No pix2pix or other paired image-to-image model trained on dreamed pairs was found in this search. That is not proof none exists.

## 4. Temporal steadiness for video, and flashing

### Takeaway
Dreaming each frame alone flickers, because the ascent settles on different detail from frame to frame. The known cures are to start each frame from the previous result warped along optical flow, to penalise disagreement with it outside occluded regions, or to train a student with a warp-equivariance loss so that no flow is needed at run time. Flow fast enough without a graphics card exists (DIS: tens to hundreds of frames a second on one core). None of this is a photosensitivity guarantee: the project's flash count still has to run on the output.

### Cited Findings
- LucidDream names frame-by-frame flicker as the problem and adds a loss that compares the current frame with the previous output warped by optical flow, applied only where a mask says the flow is valid (not at de-occlusions or motion boundaries). — [LucidDream, arXiv 1911.11960](https://ar5iv.labs.arxiv.org/html/1911.11960)
- It computes flow in both directions with DeepFlow2, adds long-term terms to frames 1, 2, 4, 8, 16 and 32 back, and detects a scene change when temporal consistency with the previous frame falls below 85%. — [LucidDream](https://ar5iv.labs.arxiv.org/html/1911.11960)
- It notes that the consistency loss fights the dreaming objective, and answers by running more iterations on later frames (30 against 12). It gives no numbers on flicker, only pictures, and its weights were set by hand. — [LucidDream](https://ar5iv.labs.arxiv.org/html/1911.11960)
- The video style-transfer method this follows starts each frame from the previous stylised frame warped by the flow between the two input frames. — [Artistic style transfer for videos, arXiv 1604.08610](https://arxiv.org/pdf/1604.08610)
- An older DeepDream video tool blends the previous frame's hallucinated content into the current one, shifted along OpenCV optical flow where motion is high. — [DeepDreamAnimV2](https://github.com/aertist/DeepDreamAnimV2)
- DIS optical flow runs at 10 to 600 Hz on 1024 by 436 images on one CPU core depending on the quality setting: 300 to 600 Hz for the fastest settings, 42 to 46 Hz once reading and preprocessing are counted. Measured by the source in 2016 on a desktop PC. — [Fast Optical Flow using Dense Inverse Search, arXiv 1603.03590](https://arxiv.org/abs/1603.03590)
- waking-dream gets steadiness without flow in two ways. In training, the warp-equivariance loss makes the output move with the input. At run time, the output is fed back: output(t) = net(a x frame(t) + b x warp(output(t-1))), with a slow zoom and rotation as the warp and a fade toward mid grey. It reports that a fade below about 0.97 settles and 1.0 saturates. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- Its style loss needed a total-variation term because the loss "is perfectly happy" with high-frequency noise, which on video is different noise each frame and reads as crawling grain. — [waking-dream repository, `train/README.md`](https://github.com/joyhughes/waking-dream)
- WCAG 2.3.1: content passes if it has no more than three general flashes and no more than three red flashes in any one second, or if the flashing area is small. A general flash is a pair of opposing changes in relative luminance of 10% or more of the maximum, where the darker state is below 0.80. A red flash is a pair of opposing transitions involving saturated red. — [Understanding SC 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)
- The small-area allowance is 25% of any 10-degree field of view, given as about a 341 by 256 pixel block on a 1024 by 768 screen. Fine balanced patterns such as white noise or a checkerboard with squares under 0.1 degree on a side do not count. — [Understanding SC 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)

### Inferences
- Dream flicker is mostly fine texture changing place. By the letter of 2.3.1 very fine balanced texture is exempt, but dreamed features at 512 pixels shown full screen are much larger than 0.1 degree, and a strong dream changes local luminance by more than 10%. If many regions flip together it is a general flash over a large area. So the existing rule holds: count flashes over the whole clip at the final frame rate before anyone watches it. No source measured dream flicker against 2.3.1.
- A feedback loop that can saturate (fade at 1.0) is a way for an effect "not meant to flash" to pulse. A dream effect with feedback needs its gain capped below the settling value and tested.
- For the Python reference, the cheapest steady scheme is: flow between input frames, warp the previous frame's dream difference (dreamed minus input), blend it into the start of the current frame, then take a few steps. Where forward and backward flow disagree, start from the plain input. This is LucidDream's and Ruder's scheme without the extra loss terms.
- Flow would be a new dependency or new code. OpenCV has Farneback and DIS, but the renderer today uses only NumPy and ffmpeg. A coarse-to-fine Lucas-Kanade or Horn-Schunck in NumPy is writable and its float results would face the same repeatability limits as any float code (section 5).
- In the browser, the same flow would have to be a shader, and the page would have to match Python within 2 levels after a warp driven by that flow. Small flow differences move pixels, so this tolerance would be hard to hold on edges. A student trained for warp equivariance avoids flow on both sides and is the easier thing to hold to the tolerance.
- A dream applied as "difference at low resolution, upsampled" also damps flicker, because the fine detail of the frame comes from the input, not from the ascent.

### Gaps
- No runtime figures were found for Farneback beside DIS on the same machine, and none for RAFT-small on a CPU. The torchvision page for RAFT's sizes returned 404 today.
- No example of optical flow computed in WebGL or WebGPU shaders was found in this search, and none in a browser at all. This was not searched deeply.
- No measurement relates dreamed video to flash counts. LucidDream reports no flicker metric.
- The Harding or PEAT tools' own thresholds beyond the WCAG text were not looked up.

## 5. Repeatability

### Takeaway
No float framework promises the same bits across machines. PyTorch says so outright, and math libraries pick different code by processor. Integer arithmetic is exact everywhere, and published work uses integer-quantised networks precisely to get identical output across devices. For this project that points to one design: if a network enters the reference renderer, do its arithmetic in integers (or in integers carried exactly by 64-bit floats) so the hashes on record hold on every machine.

### Cited Findings
- PyTorch's documentation says results are not guaranteed to be reproducible across releases, individual commits or platforms, and that CPU and GPU results may differ even with the same seeds. — [PyTorch reproducibility notes, 2.15](https://docs.pytorch.org/docs/2.15/notes/randomness.html)
- `torch.use_deterministic_algorithms()` picks deterministic implementations where they exist and raises an error where they do not. `cudnn.benchmark` makes cuDNN time several convolution algorithms and keep the fastest, so different runs or hardware can pick different ones. These settings make one machine repeat itself. They do not make two machines agree. — [PyTorch reproducibility notes](https://docs.pytorch.org/docs/2.15/notes/randomness.html)
- Intel lists what changes floating-point results from run to run in its math library: the code path chosen by the processor at run time, the alignment of arrays, the number of threads, threaded algorithms, and floating-point control settings. Its strict mode gives identical bits only for a limited set of functions and costs speed. — [Intel oneMKL, reproducibility conditions](https://www.intel.com/content/www/us/en/docs/onemkl/developer-guide-linux/2025-2/reproducibility-conditions.html); [Intel, conditional numerical reproducibility](https://www.intel.com/content/www/us/en/developer/archive/training/conditional-numerical-reproducibility-cnr.html)
- A PyTorch user reported the same CPU computation giving results that differ in the seventh decimal place between a machine with AVX-512 and one without. One user's report. — [PyTorch forum, 2025](https://discuss.pytorch.org/t/reproducibility-and-floating-point-arithmetics-with-out-avx512/220674)
- The same cause is described for Julia: the fastest order for a reduction differs between machines, and the order changes the rounding. — [Julia discourse](https://discourse.julialang.org/t/operation-yields-different-results-on-other-machine/59442)
- A learned image codec was made to decode identically on different devices by quantising only the decoder to integers. The cost was 0.5% in rate at 16-bit weights and activations and 7.9% at 8-bit weights with 16-bit activations. Measured by the source. — [Quantized decoder in learned image compression, arXiv 2312.11209](https://ar5iv.labs.arxiv.org/html/2312.11209)
- A 2026 lossless point-cloud codec uses 8-bit weights and activations, 32-bit integer accumulation and fixed-point rescaling for the same reason. — [arXiv 2603.25260](https://arxiv.org/pdf/2603.25260)
- A 2026 study of 8-bit inference found integer accumulation exact across kernels, with the remaining differences coming from the floating-point step after it. — [The Integer Alibi, arXiv 2608.13756](https://arxiv.org/pdf/2608.13756)
- Two further 2026 papers address whether 8-bit inference gives the same output across ARM kernels and across embedded accelerators. Only their titles were read. — [arXiv 2607.23227](https://arxiv.org/pdf/2607.23227); [arXiv 2609.16085](https://arxiv.org/pdf/2609.16085)
- How another browser project tests neural output: waking-dream compares each GPU operation with a CPU reference and the whole exported model with PyTorch's output for a fixed input. It notes that 16-bit float activations keep more precision than the 8-bit display shows. — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- This project's own page test allows 2 levels of difference between the browser and the Python render, and holds Python to exact hashes. — [sensorium page](https://neb882.github.io/sensorium/)

Measured here (2026-12-01, one machine, not a cross-machine result):
- The NumPy convolution stack of section 6 gave the same SHA-256 of its float32 output and of its input gradient with OpenBLAS at one thread and at four threads, at 256 and at 512. The OpenBLAS build reports kernel selection at run time ("DYNAMIC_ARCH", Haswell kernels chosen on this machine). — measured here; see [NumPy](https://numpy.org/) for the library
- A 128 by 128 times 128 by 65,536 matrix product took 32 ms in float32 and 54 to 66 ms in float64 through OpenBLAS, and 6.6 s in int32 and 8.1 s in int64. NumPy's integer product does not use the BLAS library, and was about 200 times slower. — measured here

### Inferences
- The thread-count result above does not show that two machines agree. OpenBLAS picks its kernels by processor, so a machine with AVX-512 or an ARM machine runs a different summation order. Last-bit float differences are then likely, and after rounding to 8 bits some pixels would differ by one level. An exact hash would break. The CLAUDE.md note that hashes "are only known to hold on the machines that have run them" applies with more force to BLAS products than to the element-wise NumPy the renderer uses now.
- Three ways to keep exact hashes with a network in the Python path, in order of fit: (a) Integer weights and activations with exact accumulation. (b) The same integers carried in float64 and multiplied through BLAS: every product and partial sum of integers below 2^53 is exact in float64, so the order of summation, the thread count and fused multiply-add cannot change the result. This keeps BLAS speed (measured here at 16 to 20 GMAC/s for float64). (c) Float arithmetic with a fixed, explicit order of operations and no BLAS, which is slow in NumPy.
- Option (b) needs a bound: with 8-bit weights and 8-bit activations a 3 by 3 convolution over 512 channels sums at most 4608 products of at most 127 x 255, about 1.5 x 10^8, far below 2^53. float32 holds integers only to 2^24 (1.7 x 10^7), so float32 is not safe for this.
- Gradient ascent in integers also needs its step rule defined in integers (for example a fixed-point normalisation of the gradient). The division and the square root or mean used to normalise are the places a float would creep back in. This is design work, not a known recipe: no integer-only DeepDream was found.
- A feed-forward student is easier to make exact than an ascent loop: one pass, fixed integer weights, integer rescaling by shifts, a lookup table for tanh.
- In the browser, WebGL 2 has integer textures and 32-bit integers in shaders, and integer arithmetic on a GPU is exact. So an integer network could in principle match Python bit for bit, where a float network can only match within a tolerance. This was not tested and no source was read for it today.
- If floats are kept instead, the practice seen elsewhere is a tolerance test against a reference output, as the page's tests already do. Exact hashes for a float network would have to be limited to "the CI runner's image", which the project's rule already hints at.

### Gaps
- No ONNX Runtime statement on cross-machine or cross-thread determinism was read today.
- No NumPy document on cross-machine reproducibility of its own SIMD loops was found in the search.
- No cross-machine test was run here. Only one machine was available.
- No project was found that tests neural image output with perceptual hashes. The examples found use tolerances against a reference.
- Whether WebGL 2 guarantees 32-bit integers in fragment shaders on all phones was not re-checked.

## 6. A pure-NumPy route

### Takeaway
Yes for stills. A convolutional forward pass and its gradient with respect to the input can be written in NumPy alone, and with the matrix products going through NumPy's BLAS it reached 15 to 33 GMAC/s on one thread here. That is about half a second for a forward and backward pass of seven VGG layers at 256, and several seconds to tens of seconds for a small dream at 512. It is too slow for 1080p video frame by frame.

### Cited Findings
- CNNumpy implements a small convolutional network in NumPy both with nested loops and with im2col. On MNIST the loop version takes about 4 hours an epoch and the im2col version about 6 minutes, against about 1 minute for the same network in PyTorch. Measured by the source. — [CNNumpy](https://github.com/3outeille/CNNumpy); [its write-up](https://hackmd.io/@machine-learning/blog-post-cnnumpy-fast)
- Another NumPy-only CNN write-up shows why loops are hopeless: one epoch of MNIST through one 32-filter layer is put at 28 trillion NumPy operations. — [cnn-numpy](https://github.com/neuron-whisperer/cnn-numpy)

Measured here (2026-12-01, shared four-core cloud Xeon at 2.1 GHz under load from other jobs, NumPy 2.5.5, OpenBLAS 0.3.34, float32, one BLAS thread, best of two runs):
- The network was the first seven convolutions of VGG16 with ReLUs and two max-pools (64, 64, pool, 128, 128, pool, 256, 256, 256), random weights. Each 3 by 3 convolution was nine matrix products, one for each tap, with no im2col copy.
- At 256 by 256 (12.2 GMAC): forward 0.56 s, backward to the input 0.43 s.
- At 512 by 512 (48.8 GMAC): forward 3.25 s, backward 2.53 s. Throughput 15 to 22 GMAC/s across the two sizes.
- With four BLAS threads the same runs were slower (2.6 to 5.2 s forward at 256). The machine's load average was about 10 on 4 cores at the time, so this shows contention, not how four free cores would do.
- A single large float32 matrix product ran at 33 GMAC/s.

### Inferences
- The whole forward and backward code for convolution, ReLU and max-pool was about 40 lines. Inception modules add concatenation and 1 by 1 and 5 by 5 convolutions, which are the same routine. Local response normalisation in the original GoogLeNet would need its own backward pass.
- A still at 512 on seven VGG layers: 5.8 s a gradient step measured, so about 100 s for a 17.7-step dream. On GoogLeNet the estimate is 9 to 18 s (section 2). On a free modern desktop with four threads these should fall by several times. That was not measured.
- Depthwise convolutions (MobileNet, EfficientNet) do not map onto large matrix products, so NumPy would run them far below these throughputs. The classic dense networks (GoogLeNet, VGG, SqueezeNet, ResNet-18) suit NumPy better than the mobile ones.
- The tap-loop form uses little extra memory. An im2col matrix for the second VGG layer at 512 would be about 600 MB in float32.
- The project's test suite takes about a minute today. A golden test that dreams even one small picture adds seconds, which is acceptable. A golden test over video frames is not.
- A NumPy route keeps the dependency list at NumPy and ffmpeg, which the reference renderer's repeatability rests on. PyTorch would only be needed offline, to train or export weights, and need not be a dependency of the renderer.

### Gaps
- No published timing of a NumPy-only forward and backward pass for GoogLeNet or VGG was found. The only such figures are the ones measured here, on a loaded machine.
- No example of DeepDream written in NumPy alone was found in this search. The original 2015 code used Caffe for the network.
- The speed of a free four-core or eight-core desktop was not measured.

## 7. Licences

### Takeaway
No ImageNet-trained weights come with a clear grant to redistribute: torchvision says each model may carry terms from its training data and leaves the judgement to the user. The clearest stated grants found are the Caffe GoogLeNet ("unrestricted use"), the Places365 models (CC BY), OpenCLIP's LAION weights (MIT) and DINOv2 (Apache 2.0), each still trained on images its authors did not own. Since the project's licence is itself an open question, the safest routes are weights that need no data (hand-built filters) or a small network trained by the project on procedural or public-domain images.

### Cited Findings
- torchvision's documentation says its pre-trained models may have their own licences or terms that derive from the training dataset, and that users must decide whether their use is permitted. — [torchvision models](https://docs.pytorch.org/vision/main/models.html)
- Forum threads show no maintainer answer on whether torchvision's BSD licence covers the weights. Users there describe ImageNet as licensed for non-commercial research and suspect the weights follow it. Opinion, not a ruling. — [PyTorch forum, ResNet-50 weights](https://discuss.pytorch.org/t/license-clarification-for-torchvision-resnet50-weights-and-fine-tuned-checkpoints/225542); [PyTorch forum, licence of pretrained weights](https://discuss.pytorch.org/t/license-of-pretrained-weights-for-research/109946)
- torchvision's README has a "Pre-Trained Model License" section, and its SWAG weights are explicitly CC BY-NC 4.0. Seen in a search result's summary of the README, not in the README itself. — [torchvision README, as carried in a fork](https://github.com/jansel/vision)
- The Caffe model zoo's GoogLeNet says the model "is released for unrestricted use". It was trained on ImageNet for 60 epochs and reaches 68.7% top-1. — [BVLC GoogLeNet readme](https://github.com/BVLC/caffe/tree/master/models/bvlc_googlenet)
- The Places365 README says its pretrained models can be used under CC BY, with credit to the paper or project page. It also says the copyright of all the images belongs to their owners, and it states no dataset licence. Models offered include AlexNet, GoogLeNet, VGG16, ResNet-18, ResNet-50 and DenseNet-161. — [Places365](https://github.com/CSAILVision/places365)
- OpenCLIP's ViT-B/32 trained on LAION-2B is marked MIT on its model card. The card says the data is uncurated, may contain disturbing content, and is recommended for research. — [LAION CLIP ViT-B/32 model card](https://huggingface.co/laion/CLIP-ViT-B-32-laion2B-s34B-b79K)
- DINOv2 is described as Apache 2.0 after a licence change. Second-hand, from an issue on the DINOv3 repository. — [DINOv3 issue 31](https://github.com/facebookresearch/dinov3/issues/31)
- DINOv3 has its own licence. It allows use, copying, modification and distribution royalty-free. Redistribution must carry the agreement and show "Built with DINOv3". It forbids military, nuclear, espionage and weapons uses and use by parties under trade controls. It does not mention commercial use. A downstream model card calls it non-commercial, which the licence text does not support. — [DINOv3 licence](https://ai.meta.com/resources/models-and-libraries/dinov3-license)
- Stable Diffusion 1.x is under CreativeML OpenRAIL-M, and 2.x and SDXL under OpenRAIL++-M. Both allow redistribution and hosting, and require the use restrictions to travel with the model and with derivatives. — [CreativeML OpenRAIL-M text](https://huggingface.co/spaces/CompVis/stable-diffusion-license/raw/main/index.html); [guide to its obligations](https://sktelecom.github.io/en/guide/use/obligation/creativeml/)
- FractalDB pretrains ResNet-50 on rendered fractals (1,000 or 10,000 classes of 1,000 images) with no natural images. The code is MIT. The weights sit on a file-sharing folder with no separate licence, and the repository's terms disclaim responsibility for reuse of the images. Its paper argues such pretraining avoids privacy and copyright problems. — [FractalDB pretrained ResNet](https://github.com/hirokatsukataoka16/FractalDB-Pretrained-ResNet-PyTorch); [Pre-training without Natural Images, arXiv 2101.08515](https://arxiv.org/abs/2101.08515)
- Shaders-21k pretrains on images rendered from 21,000 short shader programs and reports closing 38% of the gap between real and procedural pretraining. Its repository page states no licence, and the shader programs come from sites with their own terms. — [Shaders-21k](https://github.com/mbaradad/shaders21k); [Procedural Image Programs for Representation Learning, arXiv 2211.16412](https://arxiv.org/pdf/2211.16412v2)
- Open Images lists its images as CC BY 2.0 and its annotations as CC BY 4.0. Google says it has not verified each image's licence and that users should. — [Open Images README](https://www.github.com/openimages/dataset/blob/main/READMEV2.md); [Google blog, 2016](https://research.google/blog/introducing-the-open-images-dataset/)
- A diffusion model family trained on Creative-Commons images exists (CommonCanvas). Only its licence file's presence was seen, not its terms. — [CommonCanvas-XL-C licence file](https://huggingface.co/common-canvas/CommonCanvas-XL-C/blob/main/LICENSE.md)
- Training cost on ImageNet-sized data (1.28 million images), measured by the source: ResNet-18 for 16 epochs takes 35 minutes on one A100 card and reaches about 67% top-1. 88 epochs take 187 minutes. ResNet-50 for 16 epochs takes 15 minutes on eight A100 cards. — [FFCV ImageNet example](https://github.com/libffcv/ffcv-imagenet)
- GitHub Pages: published sites may be no larger than 1 GB, source repositories are recommended to stay under 1 GB, and bandwidth has a soft limit of 100 GB a month. Pages may not be used to run a commercial service. — [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

### Inferences
- Bandwidth matters more than size. At a soft limit of 100 GB a month, a 13 MB GoogLeNet file is about 7,700 first visits a month, and a 5 MB student about 20,000, before caching. A 315 KB student is about 300,000.
- Every Stable Diffusion model is far beyond the page's size limits and beyond what the project's WebGL path could run, whatever its licence. The OpenRAIL use restrictions would also become terms of this project's distribution.
- CC BY weights (Places365) add an attribution duty that a README line meets. Places is scenes, not objects, so a dream on it would draw buildings and landscapes more than animals and eyes. That follows from the dataset and was not checked against pictures.
- The Caffe GoogLeNet's "unrestricted use" is a statement by the person who trained it, not by ImageNet. It is the same weights family the 2015 DeepDream release used (recalled, not re-read today).
- "Train from scratch on open data" for a network of ResNet-18 size is about 0.6 to 3 A100-hours by the FFCV figures if the dataset is ImageNet-sized, plus the work of assembling the data. A smaller trunk (the 1.7 million parameters of VGG to its third block, or a GoogLeNet cut at 4c) would cost less. No rental price was looked up. The data pipeline is likely the larger cost.
- Procedural data (fractals, shader images, the project's own `synth.py` pictures) has the cleanest standing, because the project generates every image. Whether a network trained only on such images dreams anything a viewer would call a hallucination is unknown. Its features would be textures and shapes of its own training world, not eyes and animals.
- Open Images' "listed as CC BY, not verified" is weaker than it sounds for a project whose rule is that committed inputs are synthetic or freely licensed with the source noted. Training does not commit the images, but the rule's spirit (know the licence of what you use) would call for a public-domain or CC0 subset, for example from Wikimedia Commons, where each file's licence is recorded.
- The licence question for weights is tied to the project's own open licence question. A share-alike or non-commercial term on weights would constrain the choice for the whole repository.

### Gaps
- ImageNet's terms of access could not be read today (the site returned 503 twice). The "non-commercial research and educational use" wording is recalled and reported second-hand above.
- The licence of Keras Applications and TF Hub or Kaggle MobileNet weights was not looked up. They are recalled as Apache 2.0 for the code and model files, unverified here.
- The Stability AI Community Licence (Stable Diffusion 3 and later) was not found in the search.
- No classifier or feature network trained only on openly licensed photographs, with its weights under a permissive licence, was found. The procedural ones above are the nearest.
- No one was found who has dreamed on a FractalDB or Shaders-21k network, so what such a dream looks like is unknown.
- Nothing here is legal advice, and whether weights trained on restricted data inherit the restriction is unsettled in every source read.

## 8. Training-free alternatives: hand-built filter banks

### Takeaway
Optimising an image against a fixed, hand-built filter bank is an established technique in texture synthesis (steerable pyramids since the 1990s, scattering transforms since the 2010s), and gradient ascent on a one-layer Gabor bank is running in a browser in 2026. It needs no weights and no licence, and its backward pass is just another convolution. It gives oriented texture, ridges and cells. It does not give objects.

### Cited Findings
- waking-dream's shallow mode is gradient ascent on mean(relu(W * x)) for a single layer of Gabor, blob or random filters, with octaves, gradient normalisation and feedback, in hand-written WebGL 2 at frame rate with no trained model. Its author states the limit: one layer of oriented filters "hallucinates texture and flow, not eyes and animals". — [waking-dream repository](https://github.com/joyhughes/waking-dream)
- The same code documents two fixes any such ascent needs. A pull back toward the source frame stops every channel running to saturated primaries (after the decay regulariser of Yosinski et al. 2015). Normalising the gradient across red, green and blue together keeps hue, where per-channel normalisation drives colours to the corners of the RGB cube. — [waking-dream repository, `src/model/shallowDream.ts`](https://github.com/joyhughes/waking-dream)
- Heeger and Bergen synthesised textures by starting from noise and alternately forcing the statistics of each steerable-pyramid subband, and of the pixels, to match a reference. It fails on more structured textures. — [NYU texture page](https://www.cns.nyu.edu/~lcv/texture); [survey of exemplar-based texture synthesis, arXiv 1707.07184](https://arxiv.org/pdf/1707.07184)
- Portilla and Simoncelli's model uses hand-designed summary statistics over steerable-pyramid responses, and Gatys et al. describe it as the best parametric texture model before theirs. Gatys et al. replaced those statistics with correlations between CNN feature maps. They note that early visual filters resemble oriented band-pass (Gabor) filters. — [Texture Synthesis Using Convolutional Neural Networks, arXiv 1505.07376](https://arxiv.org/pdf/1505.07376)
- Scattering transforms are used the same way: a 2026 paper synthesises textures by gradient descent on pixels (L-BFGS) to match averaged 2D scattering coefficients computed with Kymatio, with the transform held fixed, following Bruna and Mallat. — [arXiv 2610.04413](https://arxiv.org/pdf/2610.04413)
- A maintained library provides a differentiable steerable pyramid for this kind of image optimisation. Only its tutorial's existence was seen. — [plenoptic, steerable pyramid tutorial](https://plenoptic.readthedocs.io/en/stable/tutorials/models/03_Steerable_Pyramid.html)

### Inferences
- "Amplify what the filters respond to" over a fixed bank has been done in the plain sense (waking-dream's shallow mode). What was not found is the same thing presented as a model of early visual cortex for hallucination imagery, or done over a multi-scale steerable pyramid or a two-layer scattering network.
- For this project the filter-bank route fits every rule at once. The bank is generated from a formula, so there are no weights to license and nothing to download. The forward and backward passes are convolutions, which `warp.py`-style NumPy and a WebGL 2 shader can both do with the same arithmetic. A one-layer bank of 16 filters of 5 by 5 on 3 channels is 1,200 multiply-adds a pixel a pass, about 80 times cheaper than the feed-forward student of section 3.
- A second layer (filters over the rectified responses of the first, as in a scattering transform) is still weight-free and still has a backward pass made of two convolutions and a mask. It would respond to corners, curves and texture boundaries, which is nearer to what the Effect Index describes for low-level geometry than to DeepDream's objects. This is an expectation, not a result.
- The filter bank can be written with small integer coefficients, which makes the exact-hash design of section 5 straightforward.
- Because ascent on a filter bank adds contrast at the bank's own spatial frequency, its output can flicker or pulse under feedback like any other. The colour hold and a gain cap are part of the effect, and the flash count applies.
- A filter-bank effect would take a plain name and `index_entry = False` unless it is built to a named Effect Index entry, by the project's naming rule.

### Gaps
- No write-up was found of what gradient ascent on a steerable pyramid or scattering network looks like on photographs, as opposed to texture synthesis from noise.
- Phase-based and Eulerian video magnification amplify filter-bank responses over time and may be relevant prior art. They were not searched today.
- The plenoptic library's licence, dependencies (it is built on PyTorch, recalled) and speed were not read.
- No frame time is published for waking-dream's shallow mode.
- Nothing found rates any filter-bank output against reports of what people see. No such rating method exists in this project yet.
