# Reply 038: the newest DMT, deliriant and ketamine drafts beside the references

All three drafts were rendered at intensity `1.0` with `sensorium render` (640 by 360, 12 frames a second, 16.0 s, stereo 48 kHz sound) on the outdoor-walk clip (`outdoor_walk_sound.mp4`, `-23.50 dB` loudest 0.4 s) for DMT and ketamine and the dim-room clip (`dim_room_sound.mp4`, `-26.87 dB` loudest 0.4 s) for the deliriant. Each render was watched and listened to directly beside the references named in the request.

---

## 1. `docs/drafts/dmt-21.json` (beside video 16 and video 1's DMT state)

- **Check first:** Length `16.0 s` (192 frames). At the 5th second (`00:05`), the picture is mostly pale lilac-grey sky folded into a 16-wedge mandala with a small rotating green rosette in the exact middle and faint diagonal stair-stepped rectangular frame edges spiralling around the outside with cyan/magenta edge fringes; the sound is a steady, quiet 118 Hz harmonic buzz pulsing about 1.5 times a second with light dry crackle pops over a heavily muffled, barely audible outdoor breeze and footsteps.
- **Flash line:** `flashing counted in the frames rendered: the most flashes a quarter of any window makes in a second is 0.5, in the second from 1.08 s; the limit is 3; the most flashes any one block makes in a second is 1.0; the whole frame 0.0`
- **Loudness last line:** `within the caps of the input (0.01 dB allowed for the rounding to 24 bits)` (loudest 0.4 s dropped from `-23.50 dB` to `-40.48 dB`).

### New effects in `dmt-21`

- **`recursion`:** **overdone / misread** as sharp rectangular box-corner steps spiralling across pale sky rather than video 10's deep forest tunnel or video 16's layered canopy geometry; the rectangular frame border of each nested copy stands out as sawtooth steps against the folded sky.
- **`scene-mirroring` kaleidoscope:** **overdone** at `kaleido 0.85` with `angle -90` (straight up): on an outdoor scene where the top wedge is sky, folding the upper wedge around the centre washes 85 percent of the frame into pale lilac sky and shrinks the trees into a tiny green dot, unlike video 16 (where the full sunlit woodland stays recognisable) and video 1's DMT state (where saturated scene texture fills the whole frame).
- **`tinnitus`:** **heard (buzz and crackle); whine not heard at intensity 1.** The 118 Hz harmonic beating buzz and soft crackle are clear and steady, though `whine` drops to `0` by intensity `0.8`, so at fixed intensity `1` the rising whine is absent; the overall output is also 17 dB quieter than the input.
- **`auditory-distortion`:** **heard (faint).** Because `auditory-suppression` turns the scene down by `quieting 0.8` (14 dB) right after `auditory-distortion`, the comb sweep, 30-cent pitch waver and 3.5 s room tail on the footsteps and breeze sit far underneath the 118 Hz buzz and are much less noticeable than in video 1's DMT state.

### Sound harshness

None. No held high tone, no click, no burst, and no sudden loudness jump at any point in the 16 seconds.

### Three differences an eagle-eyed person would notice first

1. **Sky-filled kaleidoscope erases the outdoor scene (`scene-mirroring`).** Sampling `angle -90` (straight up) puts sky across nearly the whole frame at `kaleido 0.85`, leaving only a small green rosette in the centre instead of video 16's rich foliage or video 1's filled geometry. Try `scene-mirroring.angle` at `0` or `90` (sampling horizon/foliage instead of sky) and lower `scene-mirroring.kaleido` at intensity `1` from `0.85` to `0.45` (or `segments` from `16` to `8`).
2. **Hard rectangular sawtooth borders from `recursion`.** The 16 rotated rectangular copies leave stepped box corners spinning around the outer frame rather than a smooth inward tunnel. Change `recursion` in code to feather or radially mask each nested copy's outer edges, and lower `recursion.turn` from `6` to `3` (or `amount` at intensity `1` from `0.35` to `0.2`).
3. **Output level drops 17 dB and the whine is gone at intensity 1 (`tinnitus` / `auditory-suppression`).** At `-40.48 dB` against a `-23.50 dB` input, the whole DMT sound bed feels distant and thin compared with video 1's bold DMT soundscape, and the rising whine vanishes above `0.8`. Try keeping a small tail of `tinnitus.whine` at intensity `1` (`0.2` instead of `0`) and easing `auditory-suppression.quieting` at intensity `1` from `0.8` to `0.55` so the reverberant scene distortion still breathes beneath the 118 Hz buzz.

---

## 2. `docs/drafts/deliriants-30.json` (beside videos 12, 4 and 5)

- **Check first:** Length `16.0 s` (192 frames). At the 5th second (`00:05`), the near-monochrome dim hallway (framed picture on the left wall, pale doorway jamb, dark central doorway, staircase on the right) has just reopened from a full-black eyelid blink at `00:04`, with wavy S-curved door edges, dark smoke encroaching along the top and sides, and a soft dark blob near the lower doorway; on the sound track, a steady slow low-end heartbeat (`heartbeat`) beats underneath muffled room hum and overlapping breathy synthetic murmurs (`auditory-hallucination`).
- **Flash line:** `flashing counted in the frames rendered: the most flashes a quarter of any window makes in a second is 1.0, in the second from 14.92 s; the limit is 3; the most flashes any one block makes in a second is 1.0; the whole frame 0.0`
- **Loudness last line:** `within the caps of the input (0.01 dB allowed for the rounding to 24 bits)` (loudest 0.4 s `-28.38 dB` against `-26.87 dB` input).

### New effects in `deliriants-30`

- **`blinks`:** **overdone** at intensity `1` (`every 4.0`, `shut 0.6`, `close 0.35`): three dark eyelid closures occur in 16 seconds (`00:04`, `00:11`, `00:15`), keeping the screen black or closing for roughly a quarter of the clip, which is more frequent and prolonged than video 5 and absent from videos 4 and 12.
- **`jolts`:** **seen (subtle).** Small sudden frame shifts appear (for example around `00:08` to `00:09`), though they are partly hidden by the heavy continuous wave warping from `drifting`.
- **`dark-edge` smoke:** **seen.** Dark billowing smoke drifts and surges in from the top and both sides while sparing the lower centre (`spare 0.6`), matching video 4's top-and-sides smoke framing, though combined with `brightness-alteration -0.7` it crushes the staircase and upper corners near-black.
- **`knocks`:** **heard.** Short, dry woody knocks and footsteps appear off-centre (around `00:02` to `00:03` and `00:10` to `00:12`), well controlled in level, though drier and closer than video 5's reverberant room knocks.
- **`heartbeat`:** **heard.** A clean, slow double-thump heartbeat (~48 bpm) runs underneath the room tone; it matches video 5's slow pace well, though it beats continuously at a steady level from `00:00` rather than swelling in and out.

### Sound harshness

None. No held high tone, no click, no burst, and neither the knocks nor the voices jump noticeably louder than the rest.

### Three differences an eagle-eyed person would notice first

1. **Straight door jambs and picture frames bend into S-curves (`drifting`).** Raising `drifting.amount` back to `0.02` at `size 0.15` gives the hallway walls a rubbery psychedelic wobble instead of videos 4, 5 and 12's steadier architecture with fine surface jitter. Try lowering `drifting.amount` at intensity `1` from `0.02` to `0.006` and `drifting.size` from `0.15` to `0.08`.
2. **Voices sound synthetic rather than cut-speech murmurs (`auditory-hallucination`).** `deliriants-30` omits `recorded: 1`, so the voices fall back to airy synthetic formant babble rather than the far closer wordless recorded cuts tested in `deliriants-12` (Reply 036). Set `auditory-hallucination.recorded` to `1.0`.
3. **Blinks interrupt the room too often and stay shut too long (`blinks`).** Three ~1.3 s dark closures in 16 seconds break continuity much more than video 5. Try raising `blinks.every` at intensity `1` from `4.0` to `7.5` and shortening `blinks.shut` from `0.6` to `0.35`.

---

## 3. `docs/drafts/ketamine-30.json` (beside video 1's ketamine state)

- **Check first:** Length `16.0 s` (192 frames). At the 5th second (`00:05`), the outdoor dirt lane with stone wall on the left and green trees on the right sits pulled back inside a soft-edged, rounded black oblong window (`visual-disconnection`), with stepped ghost copies and slight horizontal slice offsets along the wall and foliage during a warm contrast surge; on the sound track, the muffled breeze and footsteps are wrapped in a strong, slow-sweeping hollow metallic comb resonance (`auditory-distortion` + `auditory-suppression`).
- **Flash line:** `flashing counted in the frames rendered: the most flashes a quarter of any window makes in a second is 1.0, in the second from 14.58 s; the limit is 3; the most flashes any one block makes in a second is 1.0; the whole frame 0.0`
- **Loudness last line:** `within the caps of the input (0.01 dB allowed for the rounding to 24 bits)` (loudest 0.4 s `-32.68 dB` against `-23.50 dB` input).

### New effects in `ketamine-30`

- **`visual-disconnection`:** **seen.** The scene is unmistakably pulled back into a smaller rounded window with a near-black surround that breathes slowly in and out (widening around `00:06` to `00:09`, receding around `00:13` to `00:15`). Compared with video 1's ketamine state (which opens into a deeper dark tunnel late at peak), the oblong `round 0.6`, `soft 0.08` mask reads a bit like a goggle or pill-shaped TV frame held from frame 0.
- **`scenery-slicing`:** **seen (subtle).** Small horizontal band offsets appear along the stone wall and tree edges (around `00:01`, `00:04`, `00:07`, `00:14`), though inside the shrunk disconnection window and mixed with `stepped-copies` they read much more mildly than crisp sliding strips.
- **`auditory-distortion`:** **heard (comb sweep only; no distant room).** The 7 ms comb (`mix 0.6`, `feedback 0.8`, `rate 0.15`) gives a very clear hollow, tube-like metallic sweep matching video 1's ketamine flanging, though `ketamine-30` leaves AU-06's `room` and `decay` off, so the sound feels drier and closer than video 1's distant-room ketamine audio.

### Sound harshness

None. No held high tone, no click, no burst, and no sudden jump in loudness.

### Three differences an eagle-eyed person would notice first

1. **Distant-room reverb is missing from the sound (`auditory-distortion`).** Video 1's ketamine state pairs the metallic comb with a distant reverberant room tail that reinforces the pulled-back sight, while `ketamine-30` sounds dry inside the comb. Try adding `auditory-distortion.room` at `0.45` (at intensity `1`), `decay` at `3.0` and `damping` at `0.6`.
2. **Disconnection border reads like a tight pill/goggle mask rather than a dark tunnel (`visual-disconnection`).** At `distance 0.35`, `round 0.6` and `soft 0.08`, the rim is relatively crisp and boxy compared with video 1's soft dark tunnel fade. Try softening the rim (`visual-disconnection.soft` from `0.08` to `0.18`), rounding it further (`round` from `0.6` to `0.85`), and easing `distance` at intensity `1` from `0.35` to `0.25`.
3. **Horizontal slices are partly lost behind `stepped-copies` (`scenery-slicing`).** Inside the smaller pulled-back window, `shift 0.05` blends into the three diagonal ghost copies instead of reading as crisp displaced bands. Try raising `scenery-slicing.shift` at intensity `1` from `0.05` to `0.08` and trimming `stepped-copies.solidity` at intensity `1` from `0.3` to `0.18` so the crisp horizontal cuts stand out cleanly.
