# FX-60: the wheel at the top of DMT takes more than one form

> **Status 2026-12-07:** Ready. Written by the main session from its review of FX-57's frames and read by `sn-reader`,
> whose findings are written in. Branch `fx-60`, from the session branch (the main session names the commit when it
> starts the builder). For a builder on the page. Page tests. One round and a look: the sheets below are the main
> check. A report file is not needed: the last message is the record.

## Why

The owner asked for more variation at the top of DMT (2026-12-06). FX-49 gave the top places (the wheel, the hall, the
being) and FX-57 gave each version a world of colour, a pace and its own changes. In the frames of FX-57 every wheel
is still the same wheel: rings of almond pods with three smaller pods inside each (`wheelPaint`,
`web/effects/geometry.js`). Two versions differ in colour and pace and not in what is drawn. The references show more
than pods: rings like the eyes of peacock feathers, and fields of cells (`docs/REFERENCES.md`, "A Symmetric Vision DMT
replication", 29 to 41 seconds). Every figure below is guessed.

## What to build

1. **Three more forms for the wheel's cells,** each drawn in the same cell the pod is drawn in (`lp`, `across`, the
   rings and their turning, the nesting loop, the star) and returned as the same `Paint`, so the looks, the worlds,
   the flow, the swell and the being over the wheel work on them unchanged:
   - `eyes`: a round eye in each cell. A dark pupil, an iris band with fine lines running out from the pupil, and
     two or three thin bright rings round it. Nested: a smaller eye inside the pupil, and so on.
   - `petals`: a pointed petal, wide at the outer end of the cell and coming to a point at the inner end, each ring
     half a cell round from the next so the petals overlap like a lotus seen from above. A line down the middle of
     each. Nested: a smaller petal inside each.
   - `tiles`: straight edges only. A lozenge in each cell with a smaller lozenge inside it turned a quarter, and
     triangles filling the corners between lozenges, like cut glass.
   The pods of today stay as the fourth form, `pods`, drawn by today's code unchanged.
2. **Who chooses.** Each stay that shows the wheel draws its form from the place seed, as it draws its folds: so one
   run passes through more than one form, and two versions differ. Each world has its shares of the four forms, in
   `WORLDS` (start from: rainbow a quarter each; ember petals 0.5, pods 0.3, eyes 0.2; neon tiles 0.5, eyes 0.3,
   pods 0.2; cold eyes 0.5, tiles 0.3, petals 0.2; gold petals 0.4, pods 0.4, eyes 0.2). How it is wired:
   - **The name.** A place already has a `form` (the hall's family, the uniform `uForm`). The wheel's form is
     `wheelForm` on the place and `uWheelForm` in the shader, 0 for `pods`.
   - **The draw.** In `drawnPlace`, for a stay with a wheel (`who` below 2: the wheel, and the being over the wheel,
     whose ground shows the wheel through), from `at(n, 10)`, which is stream `PLACE_STREAM + 10` (4410). Not
     `+ 9`: that is the world's stream. The streams are counter hashes, so a new one moves no draw of today.
   - **Stay 0 and the wheel before the hold are always `pods`,** so the wheel that opens the top is the one the tunnel
     led to and no change is owed there. A stay that `places` below 1 leaves undrawn (the plain turn of wheel and
     hall) is `pods` too. So between 0 and 1 of `places` the forms arrive with the drawn stays, as the other draws do.
   - **Changes.** Add `wheelForm` to `samePlace`, so two neighbouring stays that differ only in form count as a
     change and get the world's cover (flare, black or dissolve). At `places` 1 a wheel never follows a wheel: the
     neighbours that differ in form are a wheel and a being over the wheel.
   - **The shader.** `ofPlace` builds each place's uniforms and a dissolve calls it once a side: add
     `uWheelForm: place?.wheelForm ?? 0` there, and `wheelPaint` reads it.
   - **Closed eyes** use the same seed and `placesOf`, so they get the forms with no more work. That is wanted.
3. **What does not change.** With `places` 0 the module draws today's pixels, bit for bit: the form is `pods`. Below
   the draft's `places` (0.84 of the slider) nothing changes. The hall (`who` 2) and the being over the hall (`who` 3)
   are not touched, and `beingPaint` is not touched. Intensity 0 is the input unchanged. The same seed gives the same
   pixels.

## The look, which is the main check

Make one sheet for each new form: the DMT draft at intensity 1 over `web/sample.png`, three worlds across, two
moments down, by a short script that draws frames from the module with the form forced. Each under
400,000 bytes, in `docs/reports/FX-60/`. Open each and look before reporting. A form passes the look when:

- it reads as its name at a glance, at the wheel's outer rings and again two rings in;
- its nested level is there and does not turn to noise at the centre (the pods fade their small levels with `shown`:
  do the same);
- it is as bright and as lined as the pods beside it, so a change of form is not a change of level.

If a form does not pass after two tries, leave it out and say so: three good forms are better than four.

## Tests, sized to what a person would see

1. With `places` 0, and in the DMT draft at 0.8, the pixels are today's: the tests that compare with
   `geometry-places-before.mjs` (held by its sha256) pass with no change to them or to that file. Tests at `places` 1
   that compare frames by thresholds may move, since a form that is not `pods` changes a frame's mean colour
   (`geometry-worlds.test.mjs`, the dissolve and the two hue tests, of which cold against ember by red over blue is
   the likeliest; `geometry.test.mjs`, the places tests). Where one fails, pick seeds or stays for it whose form is
   `pods`, or give it the form, and say which in the last message. Do not loosen a threshold.
2. Over seeds 1 to 200 each world's wheel stays follow its shares of the forms within 0.08, and every form is drawn in
   at least two worlds.
3. For each form, a frame of a wheel stay differs from the same stay drawn as `pods` by more than 10 levels on
   average, and two frames of the same seed are the same.

The main session counts the flashing itself on its own clips when it looks (`tools/page_clip.mjs`, versions 0 to 4,
before and after): no test of it here.

## Rules

- Page only: `geometry` is a prototype. No Python, no change to `web/effects.json` unless a parameter is added, and
  none should be.
- Update `web/README.md` (the geometry section), the row of `docs/TESTS.md` and `docs/EFFECTS.md` where it lists
  what `geometry` draws.
- Stop and say so in the last message on anything this order does not settle.
