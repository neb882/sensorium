# Reply 052: depth for the page, then video 1's trails

**Date:** 2026-12-07.
**Note:** Parts are pushed as they are finished. All model weights, ONNX files, and runtime packages were kept locally in `out/gm-052/` (not committed). The five-scene depth sheet (`docs/exchange/052/depth-trial.jpg`, `103,659` bytes) is pushed on branch `gm-052` (`b2fd077`) and contains only the five scenes from `tools/scenes.py` and their computed depth maps.

---

## Part A: a depth trial

### 1. Three permissive-licence monocular depth models

All three models have permissive open-source licences (Apache 2.0 or MIT, commercial redistribution allowed) verified directly from their repository metadata:

| Model | Address | Code / weights licence | Full-precision size | Smallest precision offered | Native input size |
|---|---|---|---|---|---|
| **Depth Anything V2 Small** (ViT-S/14, `24.8M` params) | PyTorch: <https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf> (`DepthAnything/Depth-Anything-V2`, ViT-S only; Base/Large are CC-BY-NC); ONNX: <https://huggingface.co/onnx-community/depth-anything-v2-small> | Apache-2.0 / Apache-2.0 | `99.17 MB` (`model.safetensors`), `99.06 MB` (`onnx/model.onnx`) | `19.13 MB` (`onnx/model_q4f16.onnx`); also `27.26 MB` (`onnx/model_quantized.onnx` / `int8` / `uint8`) and `49.64 MB` (`onnx/model_fp16.onnx`) | `518x518` (or `294x518` aspect-preserving; accepts any patch-14 multiple such as `252x252` or `518x518`) |
| **Intel DPT-SwinV2-Tiny-256** (MiDaS v3.1) | PyTorch: <https://huggingface.co/Intel/dpt-swinv2-tiny-256> (<https://github.com/isl-org/MiDaS>); ONNX: <https://huggingface.co/julienkay/sentis-MiDaS> (`onnx/dpt_swin2_tiny_256.onnx`) | MIT / MIT | `163.76 MB` (`model.safetensors`), `165.11 MB` (ONNX), `172.16 MB` (`.pt`) | No official pre-quantized file published (`~82 MB` if converted to FP16) | `256x256` (fixed SwinV2 window size) |
| **MiDaS v2.1 Small** (EfficientNet-Lite3 CNN) | <https://github.com/isl-org/MiDaS/releases/tag/v2_1> | MIT / MIT | `85.76 MB` (`midas_v21_small_256.pt`), `66.76 MB` (`model-small.onnx`) | `33.13 MB` OpenVINO FP16 (`openvino_midas_v21_small_256.bin`, v3.1 release); no official quantized ONNX | `256x256` (`128x256` aspect-preserving in `small_transform`) |

### 2. Native PyTorch timings on graphics card and processor

- **Hardware tested:** GPU `NVIDIA GeForce RTX 5070` (`12,227 MiB`, CUDA `13.2`, PyTorch `2.15.0+cu132`), CPU `AMD Ryzen 5 7600 6-Core Processor`.
- **Inputs:** the five fixed scenes from `tools/scenes.py` (`moss`, `forest`, `dusk`, `night`, `room`, `640x360`) and the first `20 s` of `postfire2.webm` (<https://archive.org/details/postfire15years>, CC0 1.0 Public Domain, zero people, drone fly-over). No freely licensed hand-held indoor walk clip without people was on hand locally, so the synthetic `room` scene stood in for indoor geometry.

| Model | Evaluated tensor shape | GPU (`RTX 5070`) ms/frame (end-to-end clip ms/frame) | CPU (`Ryzen 5 7600`) ms/frame |
|---|---|---|---|
| **Depth Anything V2 Small** | `1 x 3 x 294 x 518` | **`9.44 ms`** (`13.42 ms` incl. resize/readback) | `212.25 ms` |
| **Intel DPT-SwinV2-Tiny-256** | `1 x 3 x 256 x 256` | `14.95 ms` (`20.34 ms` incl. resize/readback) | `208.46 ms` |
| **MiDaS v2.1 Small** | `1 x 3 x 128 x 256` | **`7.98 ms`** (`10.77 ms` incl. resize/readback) | **`31.22 ms`** |

### 3. Five-scene depth sheet

Committed on branch `gm-052` at `docs/exchange/052/depth-trial.jpg` (`103,659` bytes, commit `b2fd077`). Row 0 shows the five scenes (`moss`, `forest`, `dusk`, `night`, `room`); Rows 1 to 3 show Depth Anything V2 Small, Intel DPT-SwinV2-Tiny-256, and MiDaS v2.1 Small (each normalized `1st` to `99th` percentile, near light and far dark).

### 4. Where each model is right and where it is wrong

Normalized depth values below run `0.0` (far) to `1.0` (near). Frame-to-frame temporal stability was measured over `149` consecutive `30 fps` pairs (`0.0` to `5.0 s`) of `postfire2.webm` as `mean(|D_t - D_{t-1}|) / (p99 - p01)`, both across the whole frame and on the upper-left steady skyline box (`0..70 px` by `0..120 px`) where the camera barely moves.

| Check | Depth Anything V2 Small | Intel DPT-SwinV2-Tiny-256 | MiDaS v2.1 Small |
|---|---|---|---|
| **Ground ordering (near to far up frame)** | Clean monotonic slope on `moss` (`0.827` bot to `0.241` top), `forest` (`0.746` bot, `0.352` mid), and `postfire2.webm` (`0.745` bot). | Clean monotonic slope on `moss` (`0.840` to `0.190`), `forest` (`0.693` bot, `0.373` mid), and `postfire2.webm` (`0.701` bot). | Monotonic on `moss` (`0.825` to `0.090`) and `forest` (`0.852` bot), but over-smooths slopes into a flat vertical gradient. |
| **Sky far (`forest` & `postfire2.webm`)** | **Right:** `0.004` (`forest`), `0.005` (`drone`), sharp horizon line. | **Right:** `0.001` (`forest`), `0.001` (`drone`), sharp horizon. | **Right:** `0.001` (`forest`), `0.001` (`drone`), slightly wavy horizon. |
| **`dusk` (`0.15x` light) & `night` (`0.04x` light)** | **Right:** virtually unchanged (`corr(forest, dusk) = 0.999`, `corr(moss, night) = 0.998`). | **Right:** virtually unchanged (`corr = 0.998` on both `dusk` and `night`). | Holds on `dusk` (`corr = 0.997`), degrades visibly on `night` (`corr = 0.891`, loses upper-right mound contours). |
| **`room` (synthetic wall, floor, table, window)** | **Right & razor-sharp:** separates near wood floor (`0.823` bottom tapering cleanly to baseboard), table top + all four thin table legs (`0.636`), and flat back wall/window (`0.016` / `0.009`). | **Mostly right:** separates floor (`0.814`), table (`0.550`), and back wall/window (`0.019` / `0.010`), with softer leg edges than V2 Small. | **Wrong:** misses the table almost entirely (`0.226`, blended into floor `0.380`), and falsely marks the bright white window (`0.148`) as nearer than the grey wall (`0.049`). |
| **Foreground trunks, rocks, posts & edges (`forest` & `postfire2.webm`)** | **Right:** picks out every thin vertical bare tree trunk against both sky and slope AND foreground shrubs (`postfire t=0s` bottom-right evergreen) with crisp occlusion edges. | **Partly wrong:** blurs out most thin vertical trunks against the hillside and softens trunk silhouettes against the sky. | **Wrong:** erases nearly every thin tree trunk and foreground branch, leaving only a coarse ground-vs-sky blob. |
| **Temporal stability on `postfire2.webm` (`149` `30 fps` pairs)** | **Steadiest:** whole-frame mean change `0.0041` (`0.41%` of range, `p95 = 0.0068`), steady skyline `0.0010` (`0.10%`). | Good: whole-frame mean `0.0091` (`0.91%`, `p95 = 0.0178`), steady skyline `0.0004` (`0.04%`). | Noisiest (`6.2x` V2 Small): whole-frame mean `0.0255` (`2.55%`, `p95 = 0.0518`), steady skyline `0.0003` (`0.03%`). |

### 5. Running in a browser with nothing from another site

- **Runtime:** `onnxruntime-web@1.31.1` (MIT licence) runs directly from static local files (`http://127.0.0.1`, single-threaded WASM so no `COOP`/`COEP` headers are needed for GitHub Pages). Verified `0` external network requests during the entire browser trial.
- **Runtime file sizes (exact bytes from `onnxruntime-web@1.31.1/dist`):**
  - Minimal WebGPU + WASM runtime (`ort.webgpu.min.mjs` `70.7 KB` + `ort-wasm-simd-threaded.jsep.mjs` `47.3 KB` + `ort-wasm-simd-threaded.jsep.wasm` `29.52 MB`): **`29.64 MB`** (or JSPI variant `ort.jspi.min.mjs` + `ort-wasm-simd-threaded.jspi.mjs` + `.wasm`: **`18.04 MB`**).
  - Minimal WASM-only runtime (`ort.wasm.min.mjs` `53.7 KB` + `ort-wasm-simd-threaded.mjs` `24.7 KB` + `ort-wasm-simd-threaded.wasm` `14.85 MB`): **`14.93 MB`**.
  - WebGL-only script (`ort.webgl.min.mjs`): `473.7 KB` (WebGL backend is deprecated in ORT Web and fails on modern ViT operators; WebGPU is the active GPU backend).
- **Real browser timings** (measured in **Google Chrome `158.0.0.0`**, headless with hardware WebGPU on `NVIDIA Blackwell` / `RTX 5070`, and single-threaded WASM on `AMD Ryzen 5 7600`, including output tensor readback via `getData()`):

| ONNX file & size | Backend | Input size | Session load (ms) | Median frame time (ms) | Effective rate |
|---|---|---|---|---|---|
| `dav2s_fp16.onnx` (`49.64 MB`) | **Chrome WebGPU (`RTX 5070`)** | `252x252` (`~256 px`) | `1,088 ms` | **`10.7 ms`** | `~93 fps` |
| `dav2s_fp16.onnx` (`49.64 MB`) | **Chrome WebGPU (`RTX 5070`)** | `518x518` (`~512 px`) | `421 ms` | **`21.7 ms`** | `~46 fps` |
| `dav2s_q4f16.onnx` (`19.13 MB`) | **Chrome WebGPU (`RTX 5070`)** | `252x252` (`~256 px`) | `922 ms` | **`13.4 ms`** | `~75 fps` |
| `dav2s_q4f16.onnx` (`19.13 MB`) | **Chrome WebGPU (`RTX 5070`)** | `518x518` (`~512 px`) | `303 ms` | **`30.3 ms`** | `~33 fps` |
| `dav2s_q8.onnx` (`27.26 MB`) | Chrome WebGPU (falls back to CPU) | `252x252` / `518x518` | `400 ms` | `561.7 ms` / `1,412.4 ms` | `1.8` / `0.7 fps` |
| `dav2s_q8.onnx` (`27.26 MB`) | Chrome WASM (`Ryzen 5 7600`, 1 thread) | `252x252` / `518x518` | `335 ms` / `367 ms` | `359.2 ms` / `2,311.6 ms` | `2.8` / `0.4 fps` |
| `dav2s_q4f16.onnx` (`19.13 MB`) | Chrome WASM (`Ryzen 5 7600`, 1 thread) | `252x252` | `348 ms` | `696.9 ms` | `1.4 fps` |
| `midas_v21_small.onnx` (`66.76 MB`) | Chrome WebGPU (`RTX 5070`) | `256x256` | `562 ms` | `177.4 ms` | `5.6 fps` |
| `midas_v21_small.onnx` (`66.76 MB`) | Chrome WASM (`Ryzen 5 7600`, 1 thread) | `256x256` | `392 ms` | `290.9 ms` | `3.4 fps` |

**Key browser finding:** Do **not** pick `model_quantized.onnx` (`q8`, `27.3 MB`) for WebGPU: its integer ops fall back to CPU (`562` to `1,412 ms`), `50x` slower than `fp16` (`10.7` to `21.7 ms`) or `q4f16` (`13.4` to `30.3 ms`).

### 6. Proposal (judgment kept apart from measurements)

- **Best model if using depth in the page:** **Depth Anything V2 Small** (Apache-2.0) in **`q4f16` (`19.13 MB`)** or **`fp16` (`49.64 MB`)** at **`252x252` (`10.7` to `13.4 ms` on WebGPU)** for real-time playback (or **`518x518`, `21.7` to `30.3 ms`** for offline "Save video" where crisp thin-trunk occlusion matters). It decisively beats both MiDaS models on thin-trunk separation, synthetic indoor table/leg geometry, dark `night` survival (`0.998`), and temporal stability (`0.41%` delta).
- **Is a depth model worth its weight beside the two cheaper ways?**
  - **Weight cost:** `19.1 MB` (`q4f16`) + `18` to `30 MB` ONNX Runtime Web WASM = **`~37` to `49 MB` download** (opt-in / lazy-loaded on demand, never blocking first page load, and requires WebGPU for real-time speed; on WASM CPU it is `2.8` fps at `252x252`, viable only for still pictures or slow "Save video", not live `30 fps` playback).
  - **What the cheaper ways can and cannot do:**
    - A simple **"lower in the frame is nearer" + bright-sky mask** (`0 MB`, `< 0.5 ms` in WebGL) already gives `70%` of the outdoor ground-plane win (shrinking ground patterns up the frame and keeping sky clean), **but** it fails completely on indoor rooms (cannot see a table, doorway, or side wall) and cannot occlude patterns or apparitions behind foreground tree trunks, boots, or furniture.
    - **Depth from camera motion (optical-flow parallax)** fails whenever the camera is still (most still pictures and locked-off room shots!).
  - **Recommended two-tier design:** Ship a **zero-weight fallback** (vertical ground-depth gradient + bright-sky mask) enabled by default everywhere, and offer **Depth Anything V2 Small (`q4f16` `19.1 MB` at `252x252` live / `518x518` on Save video)** as an opt-in WebGPU enhancement (or automatic when WebGPU is present and the visitor opts in / saves video) where true occlusion behind trunks, tables, and doorframes is needed.

---

## Part B: video 1's trails, doubled copies and later warps

Measured on the local `1080p` `30 fps` copy of Video 1 (<https://youtu.be/vHluVgSyNK8>, Symmetric Vision, `305.39 s`), using frame-by-frame inspection strips and affine-stabilized dense optical flow (`cv2.estimateAffinePartial2D` + Farneback flow) after the first `15 s` of each state. State starts found by cut detection: unaltered opening `15.2` to `30.6 s`, Lysergamides `32.0 s`, Psilocybin `68.2 s`, Mescaline `104.2 s`, Ketamine `140.2 s`, Deliriants `176.4 s`, DMT `212.4 s`, Alcohol `249.8 s`, end `274.4 s`. Sizes and displacements are in parts of frame height (`H`).

### 1. Trails, for each state that has them

Three states show no discrete trailing copies: **Lysergamides** (`32.0` to `68.2 s`, flowing surface liquidation/smear only), **Mescaline** (`104.2` to `138.0 s`, stationary/slow-curling spirals only), and **DMT** (`212.4` to `247.0 s`, in-place texture/colour redrawing only). The four states with visible trails or echo smears:

| State | Active times (s) | Trail duration | Copies shown | Spacing / total reach (`H`) | How they fade |
|---|---|---|---|---|---|
| **Psilocybin** | `87.3` to `96.0` (strongest `88.7` to `95.3`) | Continuous radial fan lasting `~8.7 s`, pulsing in and out on a `~3` to `4 s` cycle until the maze covers it (`96.5 s`) | `4` to `6` discrete stepped radial copies around the outer `~30%` ring (center third clear) | `0.012` to `0.022 H` between consecutive steps; `0.06` to `0.11 H` total reach at corners, with red/green edge fringes | **Oldest / outermost first:** monotonically fainter from the inner sharp edge outward (`~20%` to `30%` dimmer per step) |
| **Ketamine** | Echo bursts `147.3` to `148.7`, `153.8` to `155.0`, `156.5` to `158.5`; sustained double-blur `159.5` to `166.7` | `0.8` to `1.5 s` per pulse (`147` to `159 s`), then held `~7.2 s` (`159.5` to `166.7 s`) before the dark tunnel (`168 s`) | `2` to `3` soft overlapping radial/horizontal copies | `0.015` to `0.04 H` near mid-frame, widening to `0.04` to `0.07 H` horizontally across the left and right tree banks | **Oldest / outermost first** into a soft directional smear during each pulse, then relaxing smoothly together |
| **Deliriants** | Smear bursts `189.5` to `191.5`, `195.0` to `199.5`; foggy blur `200.0` to `203.5` | `1.5` to `4.5 s` per burst | Continuous radial/zoom motion-smear streak rather than crisp discrete copies | `0.03` to `0.07 H` radial streak length across outer borders (strongest at `190.0` to `191.0` and `196.0` to `199.0 s`) | Fades smoothly **all at once** as a hazy blur wash rather than discrete stepped ghosts |
| **Alcohol** | `254.0` to `256.0`, `260.7` to `266.5`, `271.3` to `273.5` (split by blinks `257.5` to `259.5` and `267.0` to `270.5`) | `0.4` to `1.0 s` soft lag behind each heavy roll/sway | `1` to `2` heavily blurred trailing/doubled ghost offsets | `0.03` to `0.08 H` offset during rapid roll/sway (`260.7` to `265.0` and `271.3` to `273.0 s`) | **Oldest first** as continuous soft defocus/motion smear |

### 2. The ketamine state's doubled copies (`140.2` to `173.0 s`)

- **How many:** `2` to `3` soft overlapping copies (the main frame plus `1` to `2` translucent offset ghosts, clearly seen at `148.0`, `154.0` to `154.7`, `156.7` to `158.0`, and `160.0` to `165.3 s`).
- **Offset and direction:** **Not a single uniform translation.** The offset radiates outward from near the frame center (predominantly horizontal across the left and right tree banks): `0.015` to `0.03 H` near the central sunlit sky gap and `0.04` to `0.07 H` toward the left and right edges. As the overlapping shifted/zoomed pine edges encroach on the central sunlit gap, the measured bright sky-slit width narrows from `0.111 H` (unaltered `20.0 s`) and `0.117 H` (`151.0 s`) down to `0.027` to `0.050 H` (`156.5` to `166.0 s`).
- **Steady or moving, and for how long:** **Moving / pulsing, never steady.** It arrives in `0.8` to `1.5 s` swells (`147.3` to `148.7`, `153.8` to `155.0`, `156.5` to `158.5 s`) synchronized with the breathing zoom, then holds as a breathing, blurred double-image for `~7.2 s` (`159.5` to `166.7 s`) while colour drains before fading into the dark tunnel (`168` to `173 s`).
- **Why the earlier method found no steady offset:** Horizontal autocorrelation across the central sky/foliage band (`y = 180..420`, `x = 640..1200`) also returned zero discrete side-peaks (`> 0.25`) at every sampled second from `143` to `166 s`. Because the doubled copies come from a **spatially radial, time-varying zoom-echo blur** rather than a rigid `(dx, dy)` shift, there is no single constant offset across the frame for a global autocorrelation detector to lock onto.

### 3. The warps after the first 15 seconds of each state

Measured with affine camera-shake stabilization (`0.2 s` steps) across each state's `+15 s` window before its blackout/CEV ending, compared directly against the **unaltered opening baseline (`15.5` to `30.0 s`)** where natural leaf wind and hand-held parallax alone yield `mid = 0.0081 H/s`, `edge = 0.0079 H/s`, `p95 = 0.0161 H/s`, `1 s` `p98` displacement `0.025 H` (`mid p90 = 0.014 H`), correlation patch `~0.37 H`, global zoom `0.48 %/s`, and roll `1.46 deg/s`.

| State (measured `+15 s` window) | Patch size (`H`) | Max point displacement (`1 s` `p98` / visual peak) | Speed (`mid` / `edge` / `p95` in `H/s`, plus global zoom/roll) | Does the middle of the frame move too? |
|---|---|---|---|---|
| **Unaltered baseline** (`15.5` to `30.0 s`) | `~0.37 H` (leaf wind / hand-held parallax) | `0.025 H` (`mid p90 = 0.014 H`) | `0.0081` / `0.0079` / `0.0161 H/s`; zoom `0.48 %/s`, roll `1.46 deg/s` | Baseline reference only |
| **Lysergamides** (`47.0` to `58.5 s`) | `~0.22 H` flow (`0.10` to `0.25 H` visual eddies `48` to `58 s`) | `0.027 H` flow (visual swirls up to `0.03` to `0.05 H` at outer edges by `56` to `58 s`) | `0.0076` / `0.0116` (`+47%`) / `0.0233 H/s`; zoom `0.51 %/s` | **Slightly late (`54` to `58 s`):** `mid p90` rises to `0.020 H` (vs `0.014 H` baseline) as mild liquidation reaches the path, while median `mid` speed stays near baseline and strong eddies stay in the outer `30%`. |
| **Psilocybin** (`83.2` to `96.0 s`) | `~0.34 H` (broad radial edge bands) | `0.039 H` flow (visual corner fan `0.06` to `0.11 H` at `89` to `95 s`) | `0.0069` / `0.0127` (`+61%`) / `0.0249 H/s`; breathing zoom `0.91 %/s` | **No:** middle third stays at baseline (`0.0069 H/s`, `mid p90 = 0.015 H`) until the rainbow maze closes in at `96.5` to `97.3 s`. |
| **Mescaline** (`119.2` to `133.5 s`) | `0.12` to `0.22 H` packed spirals visually (`~0.38 H` flow scale) | `0.025 H` per `1 s` (slowly curling spiral arms twist points `0.04` to `0.08 H` over `125` to `133 s`) | `0.0076` / `0.0088` / `0.0174 H/s`; steady zoom `0.86 %/s` | **Yes (`125` to `133 s`):** steady enlargement and packed spirals cover the entire frame including the central grass path (`mid p90 = 0.019 H`) and central sky slit by `131` to `133 s`. |
| **Ketamine** (`155.2` to `166.5 s`) | `~0.44 H` (whole-frame breathing stretch & radial echo) | `0.041 H` (`mid p90 = 0.025 H`) | `0.0116` (`+43%`) / `0.0095` / `0.0223 H/s`; breathing zoom `0.81 %/s` | **Yes (strongest center warp besides Alcohol):** `mid` speed exceeds `edge` speed (`0.0116` vs `0.0095 H/s`) and `mid p90` jumps `+79%` over baseline as the path stretches/flattens and double-echoes through the center (`155` to `166 s`). |
| **Deliriants** (`191.4` to `202.5 s`) | `~0.39 H` (wide radial smear bursts) | `0.047 H` during smear pulses (`190` to `191`, `196` to `199 s`) | `0.0078` / `0.0127` (`+61%`) / `0.0254 H/s`; zoom `0.88 %/s` | **Barely:** `mid` stays at baseline (`0.0078 H/s`, `mid p90 = 0.014 H`); heavy radial smear stays in the outer `35%` until dark fog covers the frame (`200` to `204 s`). |
| **DMT** (`227.4` to `238.5 s`) | `~0.27 H` flow (`0.04` to `0.12 H` redrawing cells visually) | `0.023 H` (nearly zero physical displacement; change is in-place redrawing into veins/eyes `228` to `238 s`) | `0.0086` / `0.0083` / `0.0175 H/s`; zoom `0.45 %/s` | **Redrawing only, minimal warp:** spatial flow stays near baseline, while texture/colour redrawing covers the entire frame including the center (`mid p90 = 0.021 H` at `232` to `238 s`) before snapping to black ribbed arches (`239 s`). |
| **Alcohol** (`260.0` to `273.5 s`, open eyes) | Whole-frame rigid roll/zoom (`~0.25 H` residual smear) | `0.157 H` non-rigid/blur drift (`0.20` to `0.35 H` total screen travel with roll/zoom at `260.7` to `266.0 s`) | `0.0371` / `0.0378` / `0.1774 H/s` (`11x` baseline); zoom `9.29 %/s`, roll `4.60 deg/s` (`15` to `25` deg tilt) | **Yes (whole frame):** `mid` (`0.0371 H/s`, `mid p90 = 0.148 H`) moves identically to the edges as the entire view rolls, zooms, and blurs uniformly. |
