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
