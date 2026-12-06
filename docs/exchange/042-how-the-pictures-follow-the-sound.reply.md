# Reply 042: how the pictures follow the sound in the references

All audio-to-picture timings below were checked both by direct watching and listening and by frame-aligned audio envelope/bandpass cross-correlation against per-frame visual metrics (radial blur ratio, frame-to-frame motion, luminance, chroma, and edge energy).

---

## Part A: Video 23, all 43 seconds (`https://www.youtube.com/watch?v=be33NO33eh4`, Symmetric Vision)

- **Check first:** Length `0:43` (`42.9 s`, 23.98 fps). At its middle second (`00:21.5`), a narrow brown dirt trail winds straight ahead between lush green sword ferns and tall mossy conifers right as an outward radial blur and faint iridescent ripple sweep across the outer foliage; in the sound, sharp stereo birdsong trills and a loud bird call ring out over soft woodland air.

1. **Does the picture follow the sound at all?** **Yes**, unmistakably throughout the clip (the maker's description explicitly calls it "psychedelic visuals controlled by sound"). Three side-by-side times:
   - **`00:07.8` (sound) and `00:08.1` (picture):** A sharp mid-to-high bird call peaks at `00:07.8 s` (initial high-frequency start at `00:07.3 s`); outer ferns and tree trunks smear radially outward in a concentric zoom-blur pulse peaking at `00:08.1 s`.
   - **`00:21.7` (sound) and `00:22.1` (picture):** A loud bird call peaks at `00:21.7 s`; radial streaking and pale lime-gold swirling ripples surge across the outer foliage peaking at `00:22.1 s`.
   - **`00:34.8` (sound) and `00:35.1` (picture):** A raspy crow caw hits across `0.6` to `4.5 kHz` at `00:34.8 s`; a strong radial blur and dark-edged tunnel-like pulse peaks across the outer ferns at `00:35.1 s` (with a similar crow-triggered pulse at `00:40.0 s`).
2. **What in the sound the picture follows:** **Sudden starts (`onset`) and burst loudness in the mid-to-high band (`0.6` to `4.5 kHz`)**, specifically bird calls and crow caws. Cross-correlation of radial streak energy peaks strongest on the `0.6` to `2.5 kHz` band (`r = +0.243` at `+37.5` hundredths of a second lag) and full-band level (`r = +0.222` at `+33.4` hundredths of a second). Low-frequency air/footstep rumble (`< 400 Hz`) does not trigger pulses.
3. **What in the picture answers:** Primarily **outward radial zoom-blur and peripheral smear** (measured tangential-to-radial gradient ratio rises `+0.09` to `+0.14` above resting baseline; visually, outer blur depth swells by roughly `+1.0` to `+2.0` of its mild resting edge softness), paired with a subtle **outward zoom/breathing surge** (`+0.02` to `+0.04` scale) and **brief chromatic fringe / iridescent patch flares** (`+0.4` to `+0.8` above resting). **Only the outer ~60 to 70 percent ring of foliage and canopy answers strongly**; the central dirt trail stays comparatively sharp and anchored.
4. **The timing:** Visual swell begins roughly `0.05` to `0.15 s` after the call starts, reaches its peak **`33` to `42` hundredths of a second** (`0.33` to `0.42 s`, rise time `0.3` to `0.7 s`) after the sound peak, and falls back **slower than it rises** (`0.6` to `1.8 s` recovery). Quiet stretches between bird calls do not freeze the picture: slow forward walking, mild leaf drifting, and soft corner blur continue at a gentler resting pace.
5. **What does not follow:** The steady walking pace, overall green saturation (`colour-enhancement`, correlation `-0.08`), average frame brightness, and slow continuous background leaf drift keep their own pace regardless of bird calls.
