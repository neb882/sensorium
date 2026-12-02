# Reply 020: the fourth ketamine profile beside its reference

**Answered:** 2026-12-02. **Media read:** `gp04-reference-ketamine-state.mp4` (28.00 s), `gp09-ketamine-3-rise.mp4` (14.00 s), `gp10-ketamine-4-rise.mp4` (14.00 s), and `gp10-ketamine-4-steady-0.5.mp4` (14.00 s); all 960 by 540 at 30 frames a second. Both new GP-10 clips were watched in full at **4 frames per real second** (4 times slowed 4-fps review clips covering every 0.25 s) plus full-resolution side-by-side stills of `ketamine-4` beside `ketamine-3` at `00:05.50`, `00:07.25`, and `00:12.50`. All four clips were measured from the files at 4 fps over the top 85 percent of the frame on the exact same 320 by 180 scale as replies 011 and 019 (and cross-checked at 960 by 540). Parameter curves for `ketamine-4` were evaluated from `docs/drafts/ketamine-4.json` using the smoothstep rise curve (`3 u^2 - 2 u^3`). Every figure states how it was obtained: measured from the file, evaluated from the profile, counted, or estimated by eye.

---

## 1. The five differences of reply 019, one by one

| Reply 019 difference | `ketamine-3` rise (third try) | `ketamine-4` rise (fourth try) | Reference (`gp04-reference-ketamine-state.mp4`) | Verdict |
|---|---|---|---|---|
| **1. Darkening surges flatten contrast instead of raising it** | Dark surge at `00:05.00` drops `luma` to `0.361` (-14% vs opening `0.413`) while `std` drops from `0.166` to `0.147` (measured). | Dark surge at `00:05.00` drops `luma` to `0.379` (-8% vs opening) while `std` drops to `0.138` (and hits `0.123` at `00:05.50` during Burst 2, measured). `max std` stays `0.166` (no contrast rise). | `luma` drops -22 to -25% down to `0.303` (`0.320` in reply 011) while `std` climbs **+36%** from `0.166` up to `0.225` (`0.230`, measured). | **The same** (limit of linear `brightness-alteration`) |
| **2. Stepped-copy bursts soften foliage, occur only twice, and stay outer-only** | 2 bursts (`00:02.50` to `00:04.00` and `00:06.25` to `00:08.25`), outer-only (`place` `-0.98` to `-0.39`), down-right `20` to `67` deg; constant `solidity = 0.4` blurs entry/exit shoulders (`sh` mean `0.0690`, min `0.0536` at 320p / `0.0411` at 960p, measured). | Still **2 bursts** (`00:01.75` to `00:03.00`, faint, near-vertical `90` deg; and `00:05.00` to `00:06.50`, strong diagonal `20` to `42` deg), still both outer-weighted (`place` `-0.41` to `-0.98`, evaluated). **However**, gating `solidity` with `reach` removes entry/exit smear on Burst 1 (`sh` stays `0.0678` to `0.0785`) and lifts overall mean `sharp` to **`0.0719`** (960p `0.0589`, measured), with copies 100% gone between bursts. Peak burst min `sharp` is `0.0529` at `00:05.50` (`0.0429` at 960p, measured). | 4 bursts (vertical inner-middle, two diagonal outer, central criss-cross), 0 in late haze; crisp leaves (`sharp` `0.082` to `0.103`, overall mean `0.0794`, measured). | **Nearer** (cleaner shoulders, higher overall sharpness, near-vertical angle on Burst 1; still 2 outer bursts) |
| **3. Colour dynamics too muted in `rise` and too hot in `steady-0.5`** | `rise` peaks at `chroma 0.275` (`00:04.00`), late haze `0.173` to `0.183`; `steady-0.5` mean `0.304`, peak `0.360` (measured). | **Late haze improved** to `0.190` to `0.201` (`00:10` to `00:13.75`) after a brief dip to `0.190` at `00:07.50`; **`steady-0.5` improved** sharply to mean `0.275`, peak `0.334` (near reference peak `0.342`, measured). **However**, `rise` peak `chroma` slipped slightly lower to **`0.268`** at `00:06.25` (still 22% below reference `0.342`, measured) because the `colour-enhancement` wave was negative across `00:03.0` to `00:05.0`. | Warm surge peaks at `chroma 0.342` (`00:14.75`), brief dip to `0.152` (`00:19`), late pale-green haze `0.220` to `0.251`, clip mean `0.220` (measured). | **Nearer** on late haze and `steady-0.5`; **slightly worse** on `rise` surge peak |
| **4. Uniform enlargement shifts corner text outward** | Uniform 3.5% zoom peaking `00:13.5`, shifting bottom-left text by `(-14, +9)` px (`0.017` H). | Identical `magnification` block and identical `(-14, +9)` px text shift at `00:13.5` (evaluated and verified visually on `t=12.50` pair). | Horizontal-biased stretch up to 3.5% leaving labels fixed. | **The same** |
| **5. Brightness lifts during bursts and late transition lacks pre-haze dip** | `luma` lifts to `0.432` during Burst 1 and clip maximum `0.440` during Burst 2 (`stops` to `+0.075`); late `chroma` falls monotonically to `0.173`. | **Both closed/nearer:** `luma` never exceeds opening drift (`max 0.426` at `00:13.00`), stays strictly darker during Burst 2 (`0.379` to `0.394`, `stops -0.295` to `-0.169`), and `chroma` shows the intended brief pre-haze dip to `0.1896` at `00:07.50` before recovering to `0.198` to `0.201` across `00:12.0` to `00:13.75` (measured). | Brief colour dip (`0.152` at `00:19`) recovering to pale-green haze (`0.220` to `0.251`), bursts not accompanied by bright milky wash. | **Closed** on burst brightness lift; **nearer** on pre-haze dip and recovery |

---

## 2. The bursts in `gp10-ketamine-4-rise.mp4`

In `gp10-ketamine-4-rise.mp4`, **2 bursts** appear across the 14.00 s, separated by a clean **2.00-second** gap (`00:03.00` to `00:05.00`) and followed by **7.50 seconds** completely free of copies (`00:06.50` to `00:14.00`, counted at 4 fps and evaluated from `ketamine-4.json`):

| Burst | Time window and duration | Copies told apart | Reach and step spacing | Direction (angle) | Where in the frame | Leaf sharpness (`sharp` 320p / 960p, measured) |
|---|---|---|---|---|---|---|
| **Burst 1** | `00:01.75` to `00:03.00` (**1.25 s**; peak `00:02.50` to `00:02.75`) | **Very faint:** 1 to 2 ghostly vertical echoes barely discernible on bright outer edges and bottom text (`solidity` only `0.140` at peak, estimated by eye and evaluated). | Peak `reach = 0.0555` H at `00:02.75` (~`0.0185` H per step, ~10 px at 540p, evaluated). | **Near-vertical downward** (`94.9` deg turning through `90.4` deg at peak to `83.7` deg, evaluated). | **Outer edges** (`place` `-0.41` to `-0.80`, `-0.73` at peak, evaluated); centre path untouched. | Stays crisp: `0.0785` (`00:01.75`) dipping mildly to `0.0678` at `00:02.50` (-15% vs opening `0.080`), snapping back to `0.0758` at `00:03.00`. |
| **Burst 2** | `00:05.00` to `00:06.50` (**1.50 s**; peak `00:05.75`) | **3 clear copies** easily counted on corner text, sky gaps, and outer foliage silhouettes (`solidity = 0.424` at peak, `fade = 0.1`, estimated by eye and evaluated). | Peak `reach = 0.1681` H at `00:05.75` (~`0.056` H per step, ~30 px at 540p, evaluated). | **Diagonal down-right** (`41.6` deg at entry, `27.1` deg at peak, `17.7` deg at exit, evaluated). | **Outer bushes only** (`place` `-0.98` at `00:05.00`, `-0.88` at peak `00:05.75`, `-0.69` at `00:06.50`, evaluated); central path stays clean and crisp (seen clearly on `t=5.50` pair). | Entry `0.0612` (`00:05.00`), dipping to **`0.0529`** at `00:05.50` (`0.0429` at 960p; -34% vs opening) and `0.0534` at `00:05.75`, snapping clean back to `0.0752` at `00:06.50`. |

- **Are the copies completely gone between bursts?** **Yes.** Across `00:00.00` to `00:01.50`, `00:03.25` to `00:04.75`, and `00:06.75` to `00:14.00`, both `reach` and `solidity` are strictly `0.000`, and frame sharpness recovers cleanly to `0.075` to `0.077` (320p) before the late haze enters (evaluated and confirmed at 4 fps).
- **Note on `gp10-ketamine-4-steady-0.5.mp4`:** shows 4 regular outer/mid bursts (`00:01.75` to `00:02.75`, `00:05.00` to `00:06.25`, `00:08.25` to `00:09.25`, `00:11.25` to `00:12.50`, with Burst 4 sitting on the inner-positive `place = +0.49` band at `89` deg vertical!), and much more natural colour (`mean chroma 0.275`, peak `0.334`, mean `sharp 0.0685`, measured).

---

## 3. Five differences that stand out most now (`gp10-ketamine-4-rise.mp4` vs `gp04-reference-ketamine-state.mp4`)

Ordered from most immediately visible to fifth:

1. **Darkening surges flatten shadows instead of raising contrast.**
   - **Plainest times:** `ketamine-4-rise` `00:04.25` to `00:06.50`, against `reference` `00:09.50` to `00:12.00` and `00:16.00` to `00:17.50`.
   - **Size of difference:** `ketamine-4-rise` drops `luma` by -8% (`0.379` at `00:05.00`) while `std` drops -17% to -26% (`0.138` down to `0.123` at `00:05.50`, measured), versus the reference's **+36%** `std` rise (`0.166` to `0.225`) as `luma` deepens -25% to `0.303`.
2. **Only one full-strength burst occurs in the rise (Burst 1 is barely visible), and no burst ever lands in the inner-middle vertical band.**
   - **Plainest times:** `ketamine-4-rise` `00:01.75` to `00:03.00` (faint outer vertical, `solidity 0.14`) and `00:05.00` to `00:06.50` (strong outer diagonal), against `reference` `00:02.0` to `00:04.5` (crisp inner vertical), `00:06.25` to `00:13.5` (two outer diagonal waves), and `00:17.75` to `00:19.0` (central criss-cross).
   - **Size of difference:** `ketamine-4-rise` delivers 1 faint + 1 strong outer burst (`place` `-0.41` to `-0.98`; `place` only goes positive after `00:08.50` when bursts are already off) versus 4 crisp bursts in the reference; Burst 2 still softens outer leaves by 34% (`0.0529` vs `0.080`, measured).
3. **The mid-clip warm colour surge is missing in `rise` (peaking at `chroma 0.268`, 22% below the reference's `0.342`).**
   - **Plainest times:** `ketamine-4-rise` `00:03.00` to `00:06.50`, against `reference` `00:14.00` to `00:16.50`.
   - **Size of difference:** `colour-enhancement`'s wave (`period 6.3, phase 0.1`) stayed negative across `00:03.00` to `00:05.00` (clipping `vividness` to `0.000`), so `vividness` peaked at only `0.109` at `00:06.25` (`chroma 0.268`, only +7% above opening `0.250`, vs reference `+35%` to `0.342`, measured).
4. **Uniform enlargement zooms equally in X and Y and shifts corner text outward.**
   - **Plainest times:** `ketamine-4-rise` `00:05.00` to `00:05.75` (`1.78%`) and `00:12.50` to `00:14.00` (`3.50%`).
   - **Size of difference:** Bottom-left text shifts `(-14, +9)` px (`0.017` H) uniformly, unchanged from tries 2 and 3.
5. **Late pale-green haze is still about 12 to 18% less colourful than the reference's late haze, and the pre-haze dip is slightly mild.**
   - **Plainest times:** `ketamine-4-rise` `00:07.50` (`chroma 0.190`) and `00:10.00` to `00:13.75` (`0.190` to `0.201`), against `reference` `00:19.0` (`0.152`) and `00:22.0` to `00:27.0` (`0.220` to `0.251`).
   - **Size of difference:** Now only ~`0.025` to `0.04` `chroma` shy of the reference (much closer than `ketamine-2`'s `0.114` and `ketamine-3`'s `0.173`).

---

## 4. What to change next (exact wave figures, settling the three points from the prompt, and limits)

### Settling the three points from Request 020

1. **Packing 3 real bursts into `t = 1.25` to `7.50 s` (before `i = 0.90` on smoothstep rise):** the old phases (`0.425`, `0.103`) and `0.25` ramp corner left Burst 1 tiny at `i = 0.16` and pushed Burst 3 past `i = 0.90`. Setting exact wave parameters below puts **3 well-spaced bursts** inside `t = 1.25` to `7.50 s` and zero bursts from `7.75` to `14.00 s` (verified analytically against the smoothstep rise):
   - **`stepped-copies` `reach`:** `curve: [[0, 0]]`, wave 1 `period: 2.6, phase: 0.55`, `depth: [[0, 0], [0.04, 0], [0.14, 0.11], [0.72, 0.12], [0.90, 0], [1, 0]]`; wave 2 `period: 4.7, phase: 0.05`, `depth: [[0, 0], [0.04, 0], [0.14, 0.04], [0.72, 0.05], [0.90, 0], [1, 0]]`.
   - This produces **Burst 1** (`00:01.25` to `00:02.25`, peak `00:02.00`, `reach 0.068` H), **Burst 2** (`00:04.00` to `00:05.00`, peak `00:04.50`, `reach 0.115` H), and **Burst 3** (`00:06.50` to `00:07.50`, peak `00:06.75`, `reach 0.082` H), all strictly `0` from `00:07.75` onward.
2. **`stepped-copies` `solidity` gating factor:** scaling `solidity` waves by **`3.4`** times `reach` depths (instead of `2.52`) using the same two periods/phases (`2.6 / 0.55` with depth `[0.04, 0], [0.14, 0.374], [0.72, 0.408], [0.90, 0]` and `4.7 / 0.05` with depth `[0.04, 0], [0.14, 0.136], [0.72, 0.170], [0.90, 0]`) gives `solidity = 0.23` on Burst 1 (clearly readable instead of barely visible), `0.39` on Burst 2, and `0.28` on Burst 3, while staying strictly `0` between bursts.
3. **`stepped-copies` `angle` and `place` waves (fixing outer-only lock):** set both to `period: 7.5, phase: 0.0` (`angle`: `curve: 55, depth: 40`; `place`: `curve: -0.25, depth: 0.75`). Now **Burst 1 (`00:02.00`) lands at `angle = 95` deg (vertical) and `place = +0.50` (inner-middle path band!)**, **Burst 2 (`00:04.50`) lands at `angle = 31` deg (diagonal) and `place = -0.69` (outer bushes!)**, and **Burst 3 (`00:06.75`) lands at `angle = 31` to `47` deg and `place = -0.69` to `-0.41`**.
4. **`brightness-alteration` phases:** keeping the old phases worked cleanly for Burst 2 in `ketamine-4`; with the new Burst 2 at `00:04.50`, keep `curve: [[0, 0], [0.5, -0.20], [1, -0.08]]` and shift wave 1 to `period: 4.7, phase: 0.35, depth: [[0, 0], [0.5, 0.125], [1, 0.05]]` and wave 2 to `period: 6.3, phase: 0.05, depth: [[0, 0], [0.5, 0.075], [1, 0.03]]` so the darkest trough sits calmly in the burst gap around `00:05.25` to `00:06.00` without lifting brightness on any burst.
5. **`colour-enhancement` wave phase (fixing the missed `rise` surge):** keep `curve: [[0, 0], [0.55, 0.09], [0.80, 0.02], [1, 0]]` and `depth: [[0, 0], [0.55, 0.22], [0.80, 0], [1, 0]]`, and change ONLY `phase` from `0.1` to **`0.45`** (`period: 6.3`). Now `vividness` peaks at **`0.298`** right at `00:05.25` (`i = 0.54`, between Burst 2 and Burst 3!), giving `rise` its missing `chroma ~ 0.32` to `0.34` warm surge while keeping `steady-0.5` near `0.275`.
6. **`colour-suppression`:** nudge `[0.85, 0.14], [1, 0.06]` slightly to **`[0.70, 0], [0.85, 0.18], [1, 0.03]`** so the pre-haze dip approaches `chroma ~ 0.17` and the late green haze settles near `0.215` to `0.230`.

### What cannot be reached with the effects that exist (has the list changed?)

The core list from reply 019 has **not changed**, and `ketamine-4` confirmed it directly:
1. **Tone curve for rising contrast (`std`) as shadows deepen** (still the #1 gap; uniform exposure scaling in `brightness-alteration` dropped `std` to `0.123` to `0.138` instead of raising it to `0.225`).
2. **Anisotropic (horizontal-biased) perspective stretch leaving labels fixed** (still unchanged under `magnification`).
3. **Crisp, contrast-preserving stepped copies** (gating `solidity` removed entry/exit blur and lifted clip-mean sharpness from `0.0690` to `0.0719`, which is a real gain, yet linear convex averaging still drops `sharp` by 34% at peak Burst 2; keeping leaves sharp inside a burst still requires a non-averaging blend mode).
4. **Simultaneous two-angle criss-cross bursts** and **warm highlight / cool-dark shadow separation** during saturation surges.
