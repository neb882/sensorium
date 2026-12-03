# FX-36: full-frame geometry that keeps the scene's light (DMT's top)

> **Status 2026-12-03:** written by the main session (`docs/PLAN.md`, items 5, "The flash question the geometry waited on, answered"). A page prototype first (HK-02). Touches flashing: its flash rule holds exactly as written.

**Branch:** `astra-fx-36`, from `astra-hk-02` until that is merged, then from `origin/main`. **For:** Astra (`AGENTS.md`).

**Why.** At the top of the DMT references the scene goes over into full-frame symmetrical geometry: ribbed arches,
rows of glowing dots, a tunnel, in cycling colour (video 1's DMT state; videos 10 and 17; `docs/REFERENCES.md`).
The DMT state keeps the picture's coarse light and colour, and replaces its fine texture. Nothing built does this.
Read the Effect Index's `geometry` entry for the name and its levels, and link it.

## Do

1. **A page prototype `geometry`, in GLSL.**
   - Drawn in log-polar coordinates about a centre, so that it reads as a tunnel going in: `u = log(r)`,
     `v = angle * folds / (2 * pi)`.
   - Four families that blend into each other by `form` (0 to 3), the four that the cortex maps give: a lattice
     (honeycomb), a tunnel (rings and ribs), a spiral, and a cobweb.
   - Glowing dots where the lattice's lines cross. Iridescent colour from a hue that turns over time.
   - Lit by the scene: the geometry's brightness and colour are multiplied by the scene's light blurred over about
     a twentieth of the height, so the forest's light and dark masses stay readable through it.
2. **Parameters:**
   - `amount`: the blend over the scene.
   - `takeover` (0 to 1): how much of the scene's fine texture is replaced, with its coarse light kept.
   - `form`, `folds` (4 to 16), `scale`.
   - `inward`: the tunnel's travel, in periods a second.
   - `turn`: degrees a second.
   - `glow`, `hue` (the colour's turns a second).
   - `edge` (0 to 1): 1 grows the geometry in from the frame's edges only, 0 fills the frame.
   - `x`, `y`: the centre.
3. **The flash rule** (`docs/PLAN.md`): no part whose light contrast is above 0.1 swings any point more than 2 times a
   second. A pattern of period P pixels moving at v pixels a second swings each point v / P times a second, for
   the travel, the turn and the hue's effect on light alike. Hold this by clamping each speed against its pattern's
   period in the shader, not by the profile's choice.
4. **A test profile and a clip for the orchestrator:** `web/profiles/` gains no draft; the orchestrator writes DR-05.
   Render the test clip and the CC0 drone clips (`out/showcase/`, on the owner's computer, or `out/clips/` here) at
   `takeover` 0.5 and 1 in the page and send stills of each family.

## Checks

- Page tests: intensity 0 unchanged; two renders of one frame equal; the flash count of the test clip at intensity
  1 under the limit.
- The share of pixels whose light crosses its own mean more than 6 times in any second, over 5 seconds at
  intensity 1 with every speed at its top, is 0.
- Break check: remove the clamp, set `inward` to its top, and the last test must fail.
