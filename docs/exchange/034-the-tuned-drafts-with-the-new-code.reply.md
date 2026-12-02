# Reply 034: the tuned drafts with the new code changes

**Answered:** 2026-12-02 (pushed after each draft). **Clips used:** the same two original 8-second 640 by 360 moving clips at 15 frames a second from reply 033 (`outdoor_walk.mp4` for `lsd-8` and `psilocybin-7`, input worst block `1.5` flashes a second from `0.00 s`, whole frame `0.0`; `dim_room.mp4` for `dph-datura-5`, input worst block `<= 1.0` flash a second, whole frame `0.0`), rendered at intensity `1.0` with `--seed 0`. No tuned copies were made. Nothing here says whether any render or reference resembles what a person sees, and no substance amounts are given.

---

## 1. `lsd-8.json` beside videos 8 (Phosform) and 14 (DonnyDynamic)

### Flash count (`outdoor_walk.mp4`, intensity 1.0, seed 0)
- Worst block: `1.5` flashes a second (from `0.00 s`); whole frame: `0.0` (input `1.5`, limit `3`).

### Did the new code changes do what reply 033 asked?
- **`environmental-patterning` `texture` (`1.0`) and `ceiling` (`0.8`) (FX-24):** Yes; the empty sky, pale clouds, and treeline silhouette are completely free of the neon contour halos that appeared in `lsd-5`.
- **`colour-shifting` `tint` highlight roll-off (FX-24):** Yes; the round pink and yellow polka-dot orbs in the bright sky are completely gone at `00:00`.
- **`colour-shifting` `march` (`9.2 deg/s`) (FX-24):** Yes, it smoothly rotates hues across the whole frame at video 14's measured rate, though on a blue-sky shot it rotates the pale blue sky into pink within `4..7 s`.
- **`chromatic-aberration` `clear` (`0.33`) (FX-21):** Yes; the central footpath and middle stone wall stay crisp with zero colour fringing while bold outer fringes appear cleanly toward the edges.

### Three differences an eagle-eyed person sees first (most visible first)

1. **The pale blue sky turns bright cotton-candy pink by `00:04..00:07` as `colour-shifting` `march` (`9.2 deg/s`) rotates sky blue alongside the grass.**
   - *Kind:* **Change to a built effect** (`colour-shifting`: optional highlight roll-off on `march`, just like `tint` has, so bright blue sky can stay neutral when desired) plus **setting** (`march` set to `0` for video 8's selective ground-only look, or slowed to `3..5 deg/s` so an 8-second clip does not push sky all the way into pink).
   - *Why it stands out:* Video 8 keeps its blue-white sky untouched throughout (`01:17` sky stays natural blue-white), and video 14's sky only avoids turning pink because video 14's overcast sky is clipped to pure white (`zero` saturation). On a normal blue-sky outdoor walk, `march 9.2` shifts the entire upper half of the frame magenta-pink while grass turns mint-cyan.

2. **The stone wall's `environmental-patterning` ridges (`depth 0.22`) are now too faint to read beside video 8's crisp embossed stone contours (`00:32..00:51`).**
   - *Kind:* **Settings** (`environmental-patterning`: raise `depth` from `0.22` back up to `0.38..0.45`, lower `bands` from `16` to `12..14`, raise `radius` slightly to `0.008`, and `tint` to `0.35`).
   - *Why it stands out:* `depth 0.22` was pulled down in reply 033 solely to suppress sky halos before FX-24 existed. Now that `texture 1.0` and `ceiling 0.8` cleanly protect the sky, `depth` can safely return near video 8's prominence so the wavy ridges actually show on the weathered stones.

3. **Outer chromatic fringes look slightly harsh and diagonal across the foreground stones (`spread 0.02`, `outward 0.8`), and `lsd-8` still lacks video 14's broad horizontal wave drift and discrete stepped trail copies.**
   - *Kind:* **Settings** (`chromatic-aberration`: lower `outward` from `0.8` to `0.35..0.50` with `angle 0.0` and `spread 0.015..0.018` to match video 8's horizontal-dominant shift; turn on built `tracers` `copies 3` from FX-20 and `drifting` `breathe 0.4..0.6` from FX-19) plus **change to a built effect** (a broad horizontal `Wave Warp` mode in `drifting` for video 14's undulating horizon).
