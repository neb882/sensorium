# Lane notes: sound and DMT

The lane `lane-sound-dmt` was started on 2026-12-03 by the main session, at the owner's ask, for AU-06, AU-07, FX-28
and FX-29. It branches from `ccr-3336c323-o8d9o0` and hands finished pieces to the main session to merge.

## Log

| When | What |
|---|---|
| 2026-12-03 | Lane branch made from `ccr-3336c323-o8d9o0` at `4462cfa`. Orders AU-06 and FX-28 written. Weekly usage 64% when the two builders started. The main session moved the line for starting builders to 80% weekly. |
| 2026-12-03 | AU-06 sent to a builder on `au-06-distortion-parts`, FX-28 on `fx-28-recursion`. The held-tone guard's rule (AU-07) put to the adviser before its order is written. |

## Choices made in the lane

- AU-06 adds three parts to the one effect `auditory-distortion` (one Effect Index entry, one name), in a fixed order:
  waver, comb, echo, room. Every part is a mix of past input samples with weights none below 0 adding to at most 1,
  so none can make a sample larger than the input's largest. The room has no all-pass stage for that reason.
- AU-06's drafts are made by the lane at merge, from the newest drafts then (DR-03 is numbering drafts in parallel).
- FX-28's `recursion` is stateless (a function of the frame and its seconds), so the page draws it in one pass; the
  tunnel flows inward by a phase that loops once a copy.

## The held-tone guard's rule (the adviser, 2026-12-03)

Asked whether a bank of third-octave bands with caps taken at the same moment would hold high tones safely. The
recommendation, measured on scratch runs at 48000 (with SciPy, outside the repository), and taken into AU-07:

- One high band, not a bank: a bank under-reads a tone between bands by 3.0 to 3.6 dB, and nine tones each at its
  band's cap total 9.5 dB over one cap.
- Caps from the input's loudest band level, not its level at the same moment: a 40-cent waver on chirps made the
  same-moment rule turn the output down by up to 5.76 dB in 92% of blocks; the recommended rule's gain was 1.0 there
  and on the 32 golden sound renders.
- A reference weighted above 500 Hz, so that a loud low rumble does not license a loud high tone (the draft rule let
  a 6 kHz tone through at -19.1 dBFS over an 80 Hz rumble; the recommended one at -29.4).
- 12 dB under that reference, flat over frequency (A-weighting is within 1.2 dB from 1 to 8 kHz). Guessed. A tone at
  that cap adds 0.27 dB to the loudest 8 seconds' weighted energy. Boldness comes from ducking the scene, as video 10
  does by 13 to 19 dB.
- An 8-second cap in place of a time limit: a tone at the reference minus 12 dB may hold for ever, so video 10's
  60-second carrier can be built.
- A whole-output gain on the level step's line, then a constant trim, since the filter's memory means a moving gain
  does not lower the band exactly (2.6e-7 dB over after the gain line alone).
- Cost: a plain-Python biquad takes about 0.43 s a million samples, 7 to 10 s a minute of stereo. SciPy is not a
  dependency.
