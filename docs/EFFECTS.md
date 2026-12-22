# The effects

What the Effect Index says about each visual effect, which of them sensorium has built, and how to add one.
Every statement about an effect here is "described": it says what the Effect Index's entry says. None of it
says a replication is plausible. That is for the owner or for raters (`docs/PIPELINE.md`, "The look check").

## Where this comes from

- The source is the Effect Index, <https://effectindex.com/effects>, read on 2026-12-01.
- Its list has 48 visual entries in five groups. `docs/history/BRIEF-2026-12-01.md` said "about 52", which was a guess.
- A fact-finder read all 48 entries from saved copies of the pages and filled in the tables below. The
  orchestrator checked 11 of the 48 rows against the entry text and found no difference: tracers, double vision,
  visual acuity suppression, frame rate suppression, perspective distortion, visual disconnection, after images,
  external hallucination, visual strobing, peripheral information misinterpretation and visual haze. The other
  rows are the fact-finder's reading alone.
- The sentences in "what a person sees" are this project's own words, not the entries'.
- `sensorium/effects/effect_index.json` holds the 48 slugs, names and groups. A test holds every effect's name
  to that list.

Three things the pages say about themselves matter here.

| The page says | What follows for sensorium |
|---|---|
| "Content is licensed under CC BY-NC-SA 4.0 for non-commercial reuse with attribution." (on every entry) | Entry text is not copied into this repository. An effect links to its entry and describes it in our own words. If text were ever copied, that licence's terms would come with it. The owner's choice of licence should take this into account (`docs/PROGRESS.json`, `open_questions`). |
| "Replication media is credited to its creator; rights remain with the rightsholder." (on 39 entries) | It agrees with the hard rule: other artists' replications are linked, never committed. |
| "Legacy content. A statistically backed ontology from Mindstate Design Labs is coming soon." (on the list) | The names sensorium follows may be replaced. The list in `effect_index.json` is dated so that a later read can be compared with it. |

The entries say which substances bring an effect on in words such as "mild", "moderate" and "heavy dosages".
sensorium does not carry those words into a profile. Intensity is a number from 0 to 1 with no dose behind it.

## What is built

The Python renderer is the reference for every effect it has (`CLAUDE.md`, "Hard rules"). For `symmetrical-texture-repetition`,
`drifting` and `environmental-patterning` it is the reference on a still scene only: on a moving one the page sticks the first
two to the scene and dims all three (FX-55), which the Python does not, and that is page only, held by
`web/tests/stick.test.mjs`. A rating set's side that names one of them is a side only the page draws (`docs/RATING.md`).

| Effect | State | What is built | What is not built yet |
|---|---|---|---|
| `colour-enhancement` | built, look-checked as "described" (`docs/reports/FN-01.md`) | Colours move away from grey. `spare` (FX-76) leaves a colour close to grey as it is, so that a pale sky or a wall keeps its own colour while strong colours move as before. | The entry's "brighter", and its "surreal or seemingly impossible" colours at higher levels. |
| `colour-shifting` | built by the orchestrator on 2026-12-02 and looked at on the test pictures, the photograph and a pan (guessed, nobody has rated it); the page draws it (WB-25) | The colours of regions of the picture are turned round the loop of hues, each region its own way and slowly over time, with the light of every pixel kept. Greys do not move by that turn; `tint` washes patches of what has little colour (stone, sand, pale walls) with a hue of their own, whole up to an encoded luminance of 0.6 and none from 0.85, so pale sky and white keep their colour (FX-24, the ends guessed). `march` turns every hue round the loop together, steadily, 0 to 30 degrees a second (FX-24; the second model measured about 9.2 a second in reference video 14, reply 033). It is steady, so a rise or a fall holds its rate, and its turn is weighted by its share of the intensity set (2026-12-04), so that a come-down ends on the picture. `spare` (FX-27) lets the turn from `amount` and `march` fall away on the highlights by the tint's smooth step with its own ends, whole to an encoded luminance of 0.5 and none from 0.8, so a pale sky (near 0.75 to 0.8) keeps its colour and a deeper blue (near 0.6) most of it (reply 034, section 1; the ends are the orchestrator's choice of 2026-12-03, guessed). | A shift that follows the things in the picture and not regions of the screen, and a choice of which hues take part. |
| `environmental-patterning` | built by the orchestrator on 2026-12-02 and looked at on the test pictures, the photograph and a pan (guessed, nobody has rated it); the page draws it (WB-25) | Fine ridges run along the level lines of the picture's own smoothed lightness, so they ring each lit mound, follow each edge and move with the things in the frame. The picture is lighter along a ridge and darker between, with a faint pastel colour on the light side. Dark gaps and flat surfaces keep none. The ridges can creep. In the page they dim on a fast move and come back at rest (FX-55, guessed, `docs/page/sticking-to-the-scene.md`). `texture` keeps them to places with fine texture of their own, so a smooth sky or a soft gradient keeps none, and `ceiling` fades them out over the 0.1 of lightness above it, so the brightest parts keep none (FX-24; the texture's step ends are measured on the photograph and the test scene, `docs/reports/FX-24.md`). `adapt` (FX-70, guessed) lets a dark scene keep its ridges: the lightness the ridges are drawn from is multiplied by a gain from the frame's mean lightness (`sensorium/adapt.py`: 1 for a frame whose mean is 0.40 or more, up to 4 for a black one), so the spacing and every cut see a dark frame as a lit one, while the light the ridges change is not multiplied and the picture stays as dark. At 0 nothing changes. | Patterns of other kinds (cells, scales, weaves), and ridges that keep their place on a surface when the light on it changes. |
| `scene-mirroring` (not in the Index) | built by the orchestrator on 2026-12-02, with the page's version, and looked at on the test pictures and the photograph (guessed, nobody has rated it); the kaleidoscope added by FX-29 (`docs/reports/FX-29.md`), with the page's version, guessed, nobody has rated it. No page profile uses it since 2026-12-03: the owner found the fold of the whole scene tacky and unlike what is reported, and it was taken out of the DMT draft (`tests/test_profile.py`). It was built to how three replication artists edit their videos, not to a written report | One side of the picture is shown again, mirrored, on the other side of an upright line (`centre`, `side`), mixed in linear light. The mirror is whole near the line and fades to nothing `reach` away, so it melts into the real scene. `four` adds a second fold, the top shown again below the middle. Built to the soft folds in reference videos 10, 11 and 17 (`docs/exchange/032-how-the-new-references-were-made.reply.md`). The kaleidoscope, a second mode with its own strength (`kaleido`, mixed in linear light after the fold and reading its result): the frame is cut into `segments` equal wedges (4 to 16, read as the nearest even number) about a centre point (`kx`, `ky`), the wedge `angle` points into is kept and every other shows it again, mirrored on each wedge line, so a straight edge across the kept wedge becomes a polygon of that many sides and the picture is the same turned by 720 / `segments` degrees. The far parts read the frame as a mirror on its edge shows it. `spin` turns the pattern at up to 30 degrees a second while it reads the same wedge; `core` fades it out near the centre. Built to the many-way folds of videos 10 and 11 (reply 032, Part B, effects 10.3 and 11.3). | A fold line that leans, a fold that follows a thing in the picture, and a kaleidoscope that knows what is in the scene (video 11 centres its octagon on the canyon's opening; here the centre is where the profile puts it). A kaleidoscope that cross-fades in by itself: a profile raises `kaleido`. |
| `external-hallucination` | built, its first level only (`docs/reports/FX-22.md`), with the page's version; guessed, nobody has rated it | Soft dark smudges bloom in bursts, drift each its own way and fade: `count` blobs a burst, `size` of the fitted height across (each 0.6 to 1.4 times it), a burst every `every` seconds lasting `life`, coming in over the first fifth of it and going over the last two fifths, `drift` of the fitted height a second, starting up to `spread` from a centre anywhere in the frame. The middle of a blob loses `darkness` of its light, in linear light; its edge is soft over half its radius and its outline is bent by the lattice. `feather` (FX-27) widens the soft edge into a smoky halo: at 1 the blob fades from half its bent radius to nothing at 1.6 times it, for the smoky halos reply 034 saw in video 12 (section 2; guessed). `size` reaches 0.2. Nothing is remembered from frame to frame, and a still picture is the middle of the first burst. Built to the dark orbs of reference video 12 and the videos like it (`docs/exchange/032-how-the-new-references-were-made.reply.md`, Part B, effect 12.3). | Everything above the entry's first level: shapes with a form, figures, faces and anything recognisable, which are not built without the owner's word. Also shapes lighter than the scene or in a colour, shapes that keep to the edge of the eye or to dark corners, and a burst that comes at uneven times. A clip opens in the middle of the first burst. |
| `visual-acuity-suppression` | built, look-checked as "described" (`docs/reports/FX-01.md`); stretched and placed by FX-17 (`docs/reports/FX-17.md`), guessed, nobody has rated it | The frame is blurred by a Gaussian in linear light, round or stretched along one direction (`across`, `angle`), over the whole frame, its middle or its outer part (`place`). See "Visual acuity suppression" below. | A blur that changes direction across the frame (along rays, say), a part of the frame other than the middle or the outer part, and the page's version of the three new parameters (the page shows their sliders and they do nothing yet). The blur has a Gaussian's shape, not the disc shape of a real out-of-focus lens. |
| `tracers` | built, look-checked as "described" (`docs/reports/FX-02.md`); separate copies added by FX-20 (`docs/reports/FX-20.md`), guessed, nobody has rated them | Things that move leave a fading trail of their own colour, whether brighter or darker than what is behind them. With `copies` at 1 to 6 the trail is that many separate copies of the moving thing and not a band: a frame is kept every `gap` seconds, and each copy fades to nothing `copies` gaps after it was kept. The page draws both. `soft` (FX-39, `docs/reports/FX-39.md`) makes the choice between the trail and the frame smooth: the trail shows whole wherever the old hard threshold showed it, and fades out over a band where the frame stands a little further out, so that a change of one level no longer switches a pixel. At 0 it is the old threshold, bit for bit. Its default, 0.5, is guessed and chosen by measurement. | Trails in a colour of their own. The fourth level's smear of the whole view. A moving camera makes everything trail, which was not looked at. |
| `colour-suppression` | built, look-checked as "described" (`docs/reports/FX-04.md`) | Colours move toward the grey of their own luminance, up to black and white, and the picture can be darkened. | Nothing the entry describes is missing. |
| `double-vision` | built, look-checked as "described" (`docs/reports/FX-03.md`) | The picture is shown as two copies held apart in any direction, equal or one fainter. A profile's waves on `separation` and on `angle` already make the copies wander apart and together and tilt (`tests/test_double_vision_wander.py`, `docs/PROFILES.md`, "Waves"); the Python renderer and the page both read waves (WB-06). | Copies that sway or wander by the effect's own motion, with no profile wave. |
| `visual-haze` | built, look-checked as "described" (`docs/reports/FX-05.md`); `patchy` and `rise` added in FX-23 (`docs/reports/FX-23.md`), guessed, and nobody has rated them | A veil of light or dark grey over the picture. At `patchy` 0 it is even. At `patchy` 1 each pixel's share is `density` times a smooth cloud from 0 to 1 (two lattice surfaces added, the larger half the fitted height across), so the picture shows clearly between banks of mist. The banks move up the frame at `rise` fitted heights a second (down if below 0) and slide to a new pattern each fitted height they travel. `floor` (FX-27) keeps the veil to the bottom of the frame: at 1 its share is whole on the bottom row and falls by a smooth step to none at the middle of the height, for the floor mist reply 034 saw in video 12 (section 2; guessed). | Haze that is thicker over far things. |
| `chromatic-aberration` | built, look-checked as "described" (`docs/reports/FX-06.md`) | The red and the blue of the picture sit apart from the green, evenly or more toward the corners, with an optional clear middle that keeps no fringe (`clear`, FX-21; sizes guessed). | Fringes that follow the edges of things, and copies in other colours than red, green and blue. |
| `dark-edge` (not in the Index) | built, looked at against the references' description (`docs/reports/FX-07.md`); the edge as moving smoke added by FX-31 (`docs/reports/FX-31.md`), guessed, nobody has rated it | The picture darkens toward its corners, and the middle stays as it was. `smoke` (FX-31) breaks the edge into banks: at 1 the start of the darkening moves in and out by up to a quarter of the way to the centre by visual haze's cloud (hills 0.3 of the fitted height across, moving up at `drift`), and the band is half as dark where the cloud is none. `surge` grows the reach by up to half of itself and back on a raised cosine once every `loop` seconds (video 4's smoke surges every 10.0 seconds, `docs/REFERENCES.md`). `spare` spares the bottom edge's middle so the darkening keeps to the top and the sides. The figures are guessed. The page draws all of it. | A tinted edge. An edge that closes from top and bottom like eyelids is `blinks` with `lids` (FX-30), which closes over the whole frame and opens again. |
| `visual-noise` (not in the Index) | built, looked at against the references' description (`docs/reports/FX-08.md`); the grain changed in FL-03 (`docs/reports/FL-03.md`) and nobody has rated it | Fine grain over the whole picture, new many times a second, grey or coloured. Each grain is its own draw less the mean of the 3 by 3 grains round it, so neighbouring grains lean apart and no clumps form. The grain's width is a part of the fitted height. Since FX-38 the grain is laid on in linear light with a mean change of 0 at every level: its spread is `amount` turned into linear light at the pixel's level, held so that a pixel keeps a fifth of its light and of its room to white, so the grain no longer lifts the shadows and is fainter near black and near white (FX-38a). `patchy` (FX-23, guessed) multiplies the grain's spread at each pixel by a cloud that drifts a tenth of the fitted height a second, so the static lies in patches about 0.3 of the fitted height across with clear picture between them. | Grain that is stronger in dark areas, and grain that swarms. |
| `brightness-alteration` | built, look-checked as "described" (`docs/reports/FX-09.md`) | The picture brightens or dims, steadily or in slow swells no shorter than two seconds. Its light can be warmer or cooler (`warmth`, DR-08, 2026-12-04; the sizes of the shift are guessed). | A change of contrast, and bursts that come at uneven times. |
| `drifting` | built, guessed (`docs/reports/FX-11.md`, `docs/reports/FX-19.md`); nobody has rated it | The flowing kind: small slow eddies carry the picture along, strongest at the frame's edges, and smear it into short strokes. `breathe` (FX-19, a first guess at the breathing kind) turns the flow by up to a quarter turn: at 0 the picture swirls, at 1 it swells and pinches in place, at 0.5 it does both equally. With `breathe` above 0 a pan of the photograph flashed more in its worst block than the pan itself, under the limit (`docs/reports/FX-19.md`). In the page the eddies stick to the scene when the camera moves, and dim on a fast move and come back at rest (FX-55, guessed, `docs/page/sticking-to-the-scene.md`); the Python's sit still on the screen. | The morphing and melting kinds, breathing that swells and shrinks whole objects, strokes that follow the picture's own edges, and drifting that grows the longer one stares. |
| `magnification` | built, guessed (`docs/reports/FX-10.md`, `docs/reports/FX-16.md`); nobody has rated it | The picture is enlarged about its centre, so that things look closer and the outer part is lost past the frame's edges, evenly or more sideways than up and down (`widen`). | Detail made up as the view closes in (the enlarged picture is softer, not sharper), moving the centre of the enlargement, and an enlargement that swells and settles by itself (a profile's wave on `zoom` is the only change over time). |
| `nystagmus` (not in the Index) | built, guessed (`docs/reports/FX-12.md`); nobody has rated it | The whole picture slides slowly one way and snaps back, again and again, with a short blur along the slide. | See "Nystagmus" below: eye lag behind moving things, a gaze that will not hold still, a turn about the centre, a slow phase that starts fast and slows, and beats at uneven times. |
| `stepped-copies` (not in the Index) | built, described by a second model, sizes by eye (`docs/reports/FX-13.md`); nobody has rated it | The picture is followed by one to eight see-through copies of itself, stepped one behind another along a line or along rays from the middle of the frame (`rays`), with a set share of the light, a fade from one copy to the next, and a weight that keeps them to the middle or to the outer part of the frame, and an optional clear middle that keeps no copies, on top of that weight (`clear`, FX-21; size guessed). | Bursts of its own (a profile's wave on `reach`, cut off at the bottom of the range, is the only way it comes and goes), copies in a shape that can be drawn anywhere, unequal steps and a tint. |
| `symmetrical-texture-repetition` | built, described by a second model, sizes by eye (`docs/reports/FX-14.md`); nobody has rated it | Rough textures in the picture are mirrored into rosettes, one round each centre of a loose grid of cells, in the places where the picture is textured and, if asked, toward its edges. The cells sit still on the screen in the Python. In the page they stick to the scene when the camera moves, and the rosettes dim on a fast move and come back at rest (FX-55, guessed, `docs/page/sticking-to-the-scene.md`). | Rosettes held to a surface in depth, cells of other sizes and shapes, rosettes of a pattern other than a mirrored wedge, the Index's levels. The page draws this effect (WB-12). A profile's wave on `solidity` is the only way it comes and goes. |
| `contrast` (not in the Index) | built, described by a second model, strength guessed (`docs/reports/FX-16.md`); nobody has rated it | The tones of the picture are spread further apart about a middle tone (`pivot`), or drawn closer together, by one curve on each channel, so that raising the contrast also makes colours more vivid. | Contrast that differs across the picture, a curve that follows the picture's own mean, and the page's version. A profile's wave on `amount` is the only way it changes over time. |
| `visual-acuity-enhancement` | built, guessed (`docs/reports/FX-18.md`); nobody has rated it | Edges and fine detail are made sharper: in linear light, the picture less a Gaussian blur of itself (`radius` times the height) is added to it again `amount` times, and the sum is cut to 0 to 1. An edge gets a light rim on its light side and a dark rim on its dark side. Over the whole frame, its middle or its outer part (`place`). Counted with `sensorium.flash` at `amount` 2 on a pan of the photograph and on the disc clip, at `radius` 0.003 and 0.01, the worst block made 1 flash a second, as the input's did. | Sharpening that leaves out the picture's own noise (grain is sharpened with the rest), any control of the halo, and the page's version. A profile's wave on `amount` is the only way it changes over time. |
| `texture-liquidation` | built, guessed (`docs/reports/FX-25.md`), with the page's version; nobody has rated it | Fine texture is smoothed into soft, flat patches like daubs of paint, and the edges between patches stay clean: a generalised Kuwahara filter in linear light (Papari, Petkov and Campisi, 2007). Round each pixel, eight sectors of a disc `radius` of the fitted height across its half are read at 64 points and the pixel itself; each sector's mean counts by its spread to the power `-sharpness`, so the smooth sectors on the pixel's own side of an edge win. `amount` mixes it into the picture. `adapt` (FX-70, guessed) keeps a dark scene from going to a plain blur: the spread under which a sector counts as flat is divided by the cube of a gain from the frame's mean lightness (`sensorium/adapt.py`, 1 for a lit frame), so a dark frame's sectors are told apart as a lit frame's are. At 0 nothing changes. Built to the entry and to the oil-paint smoothing reply 033 saw in reference videos 13 and 16. | Sectors that follow the direction of the picture's own edges (the anisotropic filter), brush strokes, glossy highlights and a cartoon's dark outlines. A profile's wave on `amount` is the only way it changes over time. |
| `perspective-distortion` | built, guessed (`docs/reports/FX-26.md`), with the page's version; nobody has rated it | The whole frame is bent by one perspective: stretched up and down about a level line (`stretch`, `anchor`), its top moved sideways against its bottom (`lean`) and its top made narrower or wider than its bottom (`keystone`), read in linear light with mirrored edges. It does not move by itself: a profile's waves make it breathe. The ranges are set round one maker's ketamine room as reply 032 measured it (a downward stretch of 12.4 percent about a line a quarter of the way down, a sway of 0.017 of the width). | The entry's four kinds (larger or smaller, nearer or farther) as things in the scene and not the frame as a whole: nothing knows where a wall or an object is. |
| `frame-rate-suppression` | built, guessed (`docs/reports/FX-26.md`), with the page's version; nobody has rated it | Vision stutters like stop-motion: each frame shown is held for `hold` seconds and the frames in between are dropped, each hold up to `uneven` of itself longer or shorter. Every output frame is an input frame; it changes no brightness. | Lag behind what is seen, and a freeze other than a long hold. Frames are dropped, none blended. |
| `recursion` | built, guessed (`docs/reports/FX-28.md`), with the page's version; nobody has rated it | The scene repeats inside itself as a tunnel: nested copies of the frame, each `scale` the size of the one outside it, turned `turn` degrees and `fade` as bright, about a centre point (`x`, `y`), the smaller on top, so the frame edges of the copies show as stepped rings. Up to 24 copies (`copies`; a fractional value lays the deepest by its part). The copies flow inward `pull` steps a second and loop without a jump: the deepest fades out as it shrinks. `feather` (FX-34, default 0) fades each copy to nothing over that part of the way from its edge to the centre point, with corners rounded as far, so no copy's rectangle shows; feathered, the outermost copy fades in as it enters, so the tunnel still loops, and the frame's own border stands still. Mixed in by `amount`, in linear light. Each ring shows the outer band of the frame again, and the middle of the scene shows only in the deepest copy. Built to the entry and to reference video 10's spiralling tunnel (reply 032, effect 10.2: 12 to 20 copies, 0.92 to 0.95 a step, turned 5 to 8 degrees, 0.85 to 0.92 as bright, estimated by eye). | Recursion of parts of the scene inside themselves (a thing seen again inside itself) rather than the whole frame, a hole that moves or follows something in the picture, and a tunnel that swallows all the light as video 10's does (its scene falls to 0.038 of its light, measured): here the darkness at the centre is the deepest copy's, `fade ** (copies - 1)`. |
| `scenery-slicing` | built, guessed (`docs/reports/FX-32.md`), with the page's version; nobody has rated it | The frame is cut by parallel straight lines (`angle`, 0 level) into `slices` slices, each cut moved from even spacing by up to `uneven` of half a slice. Each slice slides along the cuts by its own share, from -1 to 1, of `shift` of the fitted height, over a raised cosine of `cycle` seconds: the slices drift apart and come back together, and only when they are whole again are they cut in other places with new slides. A clip opens at the height of a cycle, and a still picture is that height. `lag` shows each slice a moment in the past, up to that many seconds at the height of a cycle, each its own share. The cuts are crisp, antialiased over one pixel, and the read is in linear light with mirrored edges. Built to the entry and to the 6 to 10 level strips sliding 0.03 to 0.06 of the height apart that reply 032 saw in video 13. | The entry's spirals and interlocking shapes, slices that leave a gap or go dark between them, cuts that follow things in the picture, and a cycle that comes at uneven times. |
| `blinks` (not in the Index) | built, guessed (`docs/reports/FX-30.md`), with the page's version; nobody has rated it | Now and then the view closes to black and opens again: it closes over `close` seconds along a smooth step, stays closed `shut` seconds and opens over `close`, darkening in linear light by `closed` (black at 1). At `lids` 0 the whole frame darkens evenly; at 1 two lids close from the top and the bottom edges toward the middle row with a soft rim of 0.05 of the height. Blinks come every `every` seconds on average, each gap up to `uneven` of it longer or shorter by the lattice's hash, and never less than 1 second apart nor closer than the blink itself and half a second open (the floor). A clip opens from closed, the first blink's opening half; a still picture is open. Built to the slow blinks of reference videos 1 and 5 (`docs/REFERENCES.md`: a lid closes in under half a second, stays shut and opens, 2 to 5.5 seconds apart) and reply 032, Part A, gap 10. | A picture that comes back soft after a blink and takes a second to clear, doubling that widens after a blink, and lids that curve like real eyelids. What is seen behind the lids is a profile's `closed` list (FX-47, `docs/PROFILES.md`, "Closed eyes"), drawn by the page only, which comes up out of a blink's black; `shut` runs to 12 seconds (FX-47) for longer spells; no draft has a list yet. |
| `jolts` (not in the Index) | built, guessed (`docs/reports/FX-30.md`), with the page's version; nobody has rated it | Now and then the whole picture is knocked `size` of its fitted height in a direction from the lattice's hash, all at once, and settles back over `settle` seconds in a damped swing: it crosses its place once, overshoots by about a sixth of the knock, and is back at `settle`. Read in linear light with mirrored edges. Jolts are laid as blinks are (`every`, `uneven`), never less than 1 second apart nor before the last has settled and half a second more has passed. A clip's first jolt is at 0 seconds; a still picture stands in its place. Built to the subtle jittery shifts reply 032 lists (Part A, gap 10). | A jitter of many small shifts, a turn or a tilt of the picture, a blur along the knock, and a knock that follows a sound or a blink. |
| `visual-disconnection` | built, guessed (`docs/reports/FX-33.md`), with the page's version; nobody has rated it | The whole picture is drawn back toward the middle of the frame, `1 - 0.6 * distance` of its size, as if seen on a screen further off, and a void of the grey `void` fills what it leaves. The window can be rounded from the frame's rectangle to the ellipse inscribed in it (`round`), its rim fades into the void over `soft` of the fitted height, and the far picture loses `dim` times `distance` of its contrast toward its mean grey. Below `distance` 0.25 the roundness is scaled down along a smooth step from none at 0 (`GROW`), so the window's shape grows out of the whole frame and does not turn the corners to the void at once. Below `distance` 0.1 the rim is scaled down in step with the distance (`RIM`, FX-46), so it grows with the void's border and the frame's edge is a soft dark rim from its first appearance, not a hard line. The corners are never less round than the rim is wide (`least_round`, FX-46 round 2): `inside` breaks along lines that lie that far in, so the fade shows no seam at the corners. With `round` 0 a rim's inner edge is a rectangle with square corners and its outer edge has corners rounded by the rim's own width. The read is an area average in linear light, so the shrink does not alias. It does not move by itself: a profile's waves make it breathe. Built to the entry's sight seen as on a far screen and to the dark tunnel at the ketamine end of reference video 1. | The felt distance itself, sight cut off so that one cannot tell whether the eyes are open, the void's shapes and structures, and the blur and double vision the entry names (other effects). |
| `geometry` | a page prototype (FX-36, `docs/reports/FX-36.md`), guessed, nobody has rated it; no Python effect yet | Full-frame symmetrical geometry ([Effect Index entry](https://effectindex.com/effects/geometry)) drawn about a centre (`x`, `y`) in log-polar coordinates, so it reads as a tunnel going in: a honeycomb, a tunnel of rings and ribs, a spiral or a cobweb, blended by `form`, `folds` cells round the centre, glowing dots where the lines cross, in a hue that turns `hue` times a second. The lines take the scene's light blurred over about a twentieth of the height; `takeover` replaces the scene's fine texture with that coarse light and darkens the gaps, so the scene's light and dark masses stay readable at 1. `edge` keeps the middle clear and grows it in from the frame's edges. The travel (`inward`) and the turn are slowed together in the module so that no point swings more than 1.5 times a second. Built to the full-frame geometry at the top of the DMT references (video 1's DMT state, videos 10 and 17). DR-05 added a white field of yellow cells (`bloom`) and pure turning hues on black (`neon`). FX-42 added a wheel of nested patterned pods (`wheel`) and a being drawn in place of DR-05's golden mandala (`face`): the same left and right, made of parts within parts `nest` levels deep, never still (`morph`), with an eye or a pair under an arch, square spirals at its sides and diamonds behind. Both change their colours and drawing whole `restyle` times a second. Built to the second Symmetric Vision DMT replication, 58 to 158 seconds (`docs/REFERENCES.md`, described). Not held to the travel's 1.5 swings a second; they flash. FX-43 added a flat honeycomb (`fine`, `cell`): cells one size on the screen and fixed to it, as reference 4 shows at level 4 (`docs/REFERENCES.md`, described), each drawn whole or not as `amount` passes its own threshold, first where the scene has fine detail (`rooted`), with a ragged rounded front about the frame's centre in place of a rectangle, with the white field filling cell by cell (`piecemeal`); the gain on the fine detail (18) is guessed, fitted to one clip. FX-44 added turns at the top: the hold is cut into stays of about `visits` seconds, the wheel alone and the being over it by turns, the wheel first, and the whole frame flares yellow and white as the being arrives (`burst`), built to the second Symmetric Vision replication's second at about 94 (described). The taking of turns is not in that reference, which goes from the wheel to the being once; it is how a hold longer than the reference's shows both. Every figure guessed. FX-48 added an opening (`iris`, 1 by default, where nothing changes): below 1 the wheel, the being and the flare are seen only inside a disc about the centre, `iris` times the distance to the farthest corner across, with a rim of white-gold light at its edge in proportion to `wheel`; at 0 none of the three shows. A small `iris` is a light at the end of the tunnel (`tunnel`), and a growing one is the end opening over the viewer. Guessed. FX-49 added places at the top (`places`, 0 by default, where nothing changes; steady): with `visits` above 0 the seed chooses what each stay after the first shows. Who is there: the wheel alone, the being over it, the hall alone (the wheel taken away, so the geometry going in fills the frame) or the being over the hall, never the same twice in a row at 1, and no being after a being. In a hall stay, the family (a whole `form`) and the signs of `inward` and `turn`. The cells round the centre: `folds` times 0.75, 1, 1.25 or 1.5, to the nearest even number from 4 to 16. With a hold of known length, each stay's share of it, drawn from 0.7 to 1.4 and scaled so the hold keeps its length. The first stay is the wheel alone with the profile's own values. Each change is covered by a yellow-white flare or a fall to black, chosen by the seed: the whole frame is mixed toward one flat colour, whole from 0.4 to 0.6 of the change (min(1.2 seconds, a third of the stay)), and the place switches at its middle. Below 1 a stay keeps today's turn, and a factor of 1, with a chance of one less `places`. While `places` is above 0 the old flare (`burst`) is off. The being covers the whole frame at `face` 1, so the being over the hall then looks the same as the being over the wheel. Built to the written reports of many places at the top and the second replication's wheel, hall, beings and cuts between them (`docs/REFERENCES.md`, described); every choice and chance is guessed. FX-50: the places are drawn from the frame's `placeSeed` where it carries one, and the page gives one to the closed list's geometry (the open list's geometry's seed), so that behind the eyelids, with the same `places` and `visits`, the closed view is at the open view's place in its own colours; the DMT draft's closed list does so. FX-50 also added a hall stay's own look (`hall`, 0 by default, where nothing changes; steady): in a stay whose wheel is taken away (the hall alone, or the being over it, with `places` above 0), the hall's lattice is drawn in thin lines with a bright core and a narrow glow on black, with no blur of the scene and no white-out; each cell holds a smaller figure of its own (a hexagon turned a twelfth of a turn in the honeycomb, a diamond in the tunnel, rows of beads between the spiral's arms, a finer sagging thread and dew in the cobweb), filled in one drawing and outlined in the others; the lines dim toward the far end and fade to black where a cell is smaller than a few pixels, with a soft light there; and the colours and the three drawings are `restyle`'s looks, so a hall stay changes whole when the wheel would. It still travels and turns by the stay's own `inward` and `turn`. Built to the main session's look at FX-49's clips, where the hall was plainly simpler than the wheel (`docs/LOG.md`, 2026-12-06); every figure guessed. The DMT draft has `hall` 1 in both lists. FX-57: each version's top is a world of its own, one of five drawn from the place seed (gold, ember, neon, cold, rainbow), with its own looks, pace of stays and kinds of change; at `places` 1 the first stay is drawn too; a hall has at least 12 folds; a change may be a dissolve between the two places drawn whole; and with `places` the being shows the wheel or the hall behind it through its dark ground (`docs/page/prototypes.md`, the `geometry` row). Built to the second model's watching of versions 0 to 5 (reply 045, part C), which read as one visit shuffled; every figure guessed. FX-60: each stay with the wheel draws the form of its cells from the place seed by its world's shares: the pods, round eyes like a peacock feather's, pointed petals that overlap as a lotus's do, or straight-edged tiles like cut glass (`docs/page/prototypes.md`, the `geometry` row). Built to the rings like the eyes of peacock feathers and the fields of cells in the Symmetric Vision DMT replication (`docs/REFERENCES.md`, described); every figure guessed. FX-63 added a room with depth at the top (`rooms`, 0 by default, where nothing changes; steady): with `places` and `visits` above 0, that share of the stays after the first is a chamber, never two in a row, a room seen from inside down its length. Its walls are a vault of round tubes wound as a helix that go away from the viewer, lit along their crests and dark in the grooves, patterned with diamonds and eyes in the looks' colours, lit near the frame's edge and falling to a dim far wall, where the ridges and figures also lose their contrast (FX-66, FX-68); under them is a flat floor with the same pattern in tiles (FX-68); the view always goes forward down the room (FX-68); at the far end is an eye with turning ribs, a white rim and a black pupil; half of the chambers have a row of braided columns down each side, standing on the floor, that come nearer with the walls' travel, pass out at the frame's sides and come in at the far end (FX-66, FX-68; FX-63 had two flat pillars) (`docs/page/prototypes.md`, the `geometry` row). Built to the second model's reading of a DMT reference place by place (reply 047, part E.2), a proposal and not evidence; built, guessed, nobody has rated it. `space` (FX-77) draws each stay as a space in three dimensions in place of the flat figures: a fractal of nested, folded surfaces that the view flies through, a different one for each kind of place and each stay, in the colours of the version's world, its edges lit. `painted` lays the scene's own light on its surfaces. The DMT draft's top is drawn this way since 2026-12-22; `space` 0 draws the flat places as before. Built, guessed, nobody has rated it. | The entry's levels other than full-frame geometry of fixed families (level 2's flashes and clouds of colour, geometry that forms things), geometry that follows the surfaces of the scene, pulsing on the sound (FX-35), and the Python effect. |
| `transformations` | a page prototype (FX-37, `docs/reports/FX-37.md`), guessed, nobody has rated it; no Python effect yet | The scene's surfaces are redrawn ([Effect Index entry](https://effectindex.com/effects/transformations)) into crawling coloured veins, a fine mesh and eyes, each made from the scene itself. Veins: the crests of the scene's edge contrast (its light blurred over 0.004 of the height, at least 1.5 pixels), drawn `width` wide with dark gaps between them, in a palette that turns `hue` times a second at a held luminance; their light is a noise carried along each edge by line-integral convolution under a ripple that moves along it at `crawl` parts of the height a second; the layer follows the scene over 0.12 seconds. Mesh (`mesh`, `cell`): cell walls on the zero crossings of a band-pass of the scene's light at about a cell (or half a cell where the texture is plainly finer), kept where that band is strong and the ground is not brighter than what is round it, so the net sits on the shaded texture, leaves paths and sunlit gaps bare, and moves with the picture; thin pink, green and cyan walls, the scene sharp under them. Eyes: on a lattice of at most `count` cells, each cell takes the darkest gap of the scene's light at one of three scales round `size` and keeps an eye there, its size, tilt and length the gap's own (its second moments). The eye is the gap redrawn: its dark core darker as the pupil, the scene's texture raised and pushed toward the palette (at most 0.55) as the iris ring, its rim lightened and tinted as the lids. An eye waits up to twice `grow` seconds, grows over `grow`, holds its place, and fades over 1 second when its gap leaves. `sharpen` sharpens the scene under them. Built to video 1's DMT state and the come-up of the Symmetric Vision DMT replication (`docs/REFERENCES.md`). | Eyes and veins that form other things the entry names (objects morphing into other objects), eyes that follow the scene's movement, blinking eyes, and the Python effect. |
| `peripheral-information-misinterpretation` ([Index](https://effectindex.com/effects/peripheral-information-misinterpretation)) | a page prototype (FX-61), built, guessed, nobody has rated it; no Python effect yet | Now and then, about every `every` seconds (9, made up to half of itself longer or shorter), a dark thing at the edge of the view is taken for something else: a head and shoulders behind it (a head 0.35 of the thing across, 0.3 of it above its top), or, a share `legs` (0.4) of the time, 4 to 8 legs reaching 0.6 to 1.2 of its size from it, each bent once. The thing is the window of the scene's coarse light that is darkest against the ring round it, outside a clear ellipse round the middle (`clear`, 0.5 of the width and of the height); the largest of the near-darkest is taken. The shape darkens the scene under it by up to `amount` times 0.9 in linear light, so the thing still shows through; it comes over a second, holds `hold` seconds (1.8) while the head shifts or a leg twitches by at most 0.01 of the height, and goes over `snap` (0.2). It moves with the scene; one carried into the ellipse goes at once. Nothing on or inside the ellipse is ever touched. Built to the Index's entry: things at the edge of sight taken for something else until looked at. Every figure is guessed. | Shapes taken from the thing's own outline, misreadings that a look at them ends (a camera turning to them), and the Python effect. |
| `projections` (not in the Index) | a page prototype (FX-41, `docs/reports/FX-41.md`), guessed, nobody has rated it; no Python effect yet | Things that stay in the room, the kind of [external hallucination](https://effectindex.com/effects/external-hallucination) that does not come and go: up to three flat pages on the walls (`panels`), placed on the first frame on the dimmest, most even rectangles and kept there, moving with the scene when the camera moves (by one shift of the whole picture a frame, `web/lib/follow.js`, FX-45; one carried off the frame is placed again and comes in over a second), one to a surface and none over another (one with no such place is not drawn, but in a scene with no wall at all a page goes on the cheapest free place, DR-11), leaning with a side wall (`lean`, none at the middle across), holding made-up writing with no letters, diagrams or dim plates of cloud, scrolling up (`scroll`) or cross-fading to new content every 6 to 12 seconds; mixed over the scene in linear light by `solid` in their own flat light (never under 0.05 in linear light, guessed, DR-11), with the wall's fine grain, less of it over busy ground (DR-11, guessed). A faint line drawing of a head (`drawing`) and a row of pale wire carts 0.22 to 0.28 of the height tall along the floor (`frames`). Built to the deliriant rooms of reference videos 2 and 4 (`docs/REFERENCES.md`). | Pages that follow the wall's real angle, following a camera that walks forward or turns (one shift of the whole picture cannot), a drawing that moves, content that matches a scene, and the Python effect. |
| `apparitions` (a plain name; the things of [external hallucination](https://effectindex.com/effects/external-hallucination)) | a page prototype (FX-40, `docs/reports/FX-40.md`); sizes, solidity and times described by a second model by eye (`docs/exchange/002-deliriant-rooms.reply.md`), the rest guessed; nobody has rated it; no Python effect yet | Things drawn in code that come and go in the dark parts of the frame: standing dark figures 0.26 to 0.55 of the height with no face and a body that fades out at the floor, small dark figures 0.14 to 0.20 tall walking away, pale spiders 0.12 to 0.18 across near the sides, still or creeping, and dark specks with legs 0.015 to 0.035 long that dart across. FX-54 (from the second model's readings (replies 049 and 050), guessed for the page): a standing figure is held 1 to 4.5 seconds (was 1 to 10); a walker is held 2.2 to 4 seconds and walks away diagonally, its feet moving 0.20 to 0.32 of the height along a line 35 to 55 degrees above the horizontal toward the nearer side of the frame, as it shrinks by 0.2 to 0.25 (it had shrunk by a third and risen 0.05); spiders come 6 to 18 seconds apart (was 12 to 35); an insect is seen 0.5 to 1.7 seconds (was under half a second). A hashed schedule holds the count on screen to `busy` (1 to 5), laid from every stream whatever is on since FX-54, so that a kind that turns on brings no thing in mid-life and changes no other kind's things (a kind at 0 holds places under the cap, so a kind on alone at `busy` under 1 shows fewer things); each thing is placed where the scene's coarse light (blurred over about a tenth of the height) is under a quantile set by `dark`, and keeps its place in the scene: when the camera moves it moves with the scene by one shift of the whole picture a frame (`web/lib/follow.js`, FX-45), and one carried well off the frame is not drawn until the camera brings it back. A dark thing on dark ground has a faint pale rim just outside its body, so that it is seen there (DR-11, guessed). Things that move (FX-53, each 0 by default and kept by a thing from the frame its place is found; the figures below are from the second model's measurements of five works (reply 049) and, where FX-54 changed them, from the second model's readings (replies 049 and 050), guessed for the page; the shapes guessed): with `stir`, a standing figure now and then glides aside 0.10 to 0.30 of its height over 1.0 to 2.5 seconds and stays there (0.6 of the movements), leans 0.06 to 0.12 of its height at the head (0.3) or swings an arm out (0.1), in beats of 1.5 to 3 seconds (FX-54 took out the head turn, which read as a pebble sliding off the neck, and shortened the beats from 2 to 4 seconds); with `cross`, a share of the figures walk across the room instead, dark figures seen from the side at 0.40 to 0.60 of their height a second and 1.5 to 1.9 steps a second, their legs swinging by the angle at which a planted foot keeps still (13 to 25 degrees each way) and, since FX-54, their arms by 1.1 times it against the legs (14 to 28 degrees, was 0.6 times), their legs' edges sharper below the hip; with `scuttle`, a share of the spiders keep still for 0.2 to 1.2 seconds and then run 0.3 to 0.9 seconds at 0.15 to 0.6 of the height a second, coming to speed and stopping over 0.08 seconds, turning up to 135 degrees at each run, since FX-54 over 0.25 seconds with the run following the turn, never running out of the frame, and leaving 3 to 6 seconds after they are found, pale by the light where they are drawn in each frame (since FX-54; by the light where they were found before, so that one that ran onto lit ground vanished), and the same share of the insects stop once on their way, at 0.35 to 0.65 of it, for 0.1 to 0.3 seconds (FX-54). Built to the things that come and go in reference videos 2 and 4. FX-79: `against` is the share of standing figures that stand where they show, their feet on darker ground and their upper half before a wall, a window, a gap in the trees or a skyline, smaller the higher their feet are; at 0 all look for a dark place, as before. | Faces and the projections that stay (FX-41), following a camera that walks forward or turns (one shift of the whole picture cannot), things lit by the room, and the Python effect. |
| `corridor` (not in the Index) | a page prototype (FX-64), guessed, nobody has rated it; no Python effect yet | A dark hall of heavy stone that the view glides down (`speed`), laid over the picture by `amount`: slabs of differing heights and depths standing out from the walls, some with a recessed doorway, and fluted pillars, their faces toward the middle carved with shallow panels (`carve`), lit softly from the far end so that a face toward the view is black, and lost in a murky grey fog in the distance (`fog`). The hall's size (`scale`), a slow sway (`roll`), a lean toward teal (`tint`) and the light (`light`). Built to a second model's description of an eyes-closed clip its maker calls dissociative and of reference video 3 (`docs/exchange/041-what-is-behind-closed-eyes.reply.md`, part D; `docs/REFERENCES.md`): towering dark slabs, stone reliefs and corridors glided through, with fog in the middle; designed in reply 044, part D, design 3. These are a second model's words, not evidence. | Shadows, a light that moves, reliefs of figures, a hall that turns or branches, and the Python effect. |
| `swarm` (not in the Index) | a page prototype (FX-79), guessed, nobody has rated it; no Python effect yet | Small dark insects, up to about four hundred at the thick of it (`amount`), pour out of a dark place, run over the surfaces and are gone, again and again from somewhere else: three nests, each pouring `every` 14 seconds or so by its own measure. Half of a pour runs in a file along one winding trail, the rest stray and stop and start. None walks into a sky. Each is a body with six stepping legs and two feelers, `size` 0.02 of the height, as light as the place it is on, with a shadow under it and a sheen on its back (`shine`). They keep to the surface as the camera moves. Built to the insects the sources name first for the deliriant class (`docs/SUBSTANCES.md`) and to the swarming dark specks of three reference works (`docs/REFERENCES.md`). | Following edges and going round corners; the feeling of them on the skin; the Python effect. |
| `receding` (built to [visual disconnection](https://effectindex.com/effects/visual-disconnection)) | a page prototype (FX-78), guessed, nobody has rated it; no Python effect yet | The scene draws away to the far end of a long dark hall and is its only light (`distance`: at 1 it is 0.22 of its size). Walls, vault and the air near the scene take a dulled likeness of the part of the scene nearest to them, so a lamp that moves in the scene moves in the hall (`walls`). The floor is a rough wet mirror. Rows of columns stand out from the walls (`ribs`) and slide from the viewer toward the scene (`pace`), as if the viewer sank backward. The view tilts slowly (`sway`). In a dark scene the hall is lit by up to 2.4 times its share. It took the place of `visual-disconnection`, a flat dark window, in the ketamine draft on 2026-12-22. | The Python effect; other places than a hall. |
| `tunnel` (not in the Index) | a page prototype (FX-48, `docs/reports/FX-48.md`), guessed, nobody has rated it; no Python effect yet | The scene bent onto the walls of a round tunnel that the view flies down (`bend`): at a low bend its outer parts stream outward along lines from the centre and its middle draws away; at 1 the whole frame is walls made of a ring of the scene, repeating along the depth with no line between copies and no seam round the centre, turning (`turn`) and darkening toward a far end `end` of the height across (`far`). The flight runs at `speed` lengths of wall a second. Built to reported accounts of going through a tunnel on the way into a DMT breakthrough, by the owner's word of 2026-12-06; sources asked for in exchange request 043. | Sources, walls that follow the scene's own depth, and the Python effect. |
| `surface-relief` (not in the Index; nearest [environmental patterning](https://effectindex.com/effects/environmental-patterning)) | a page prototype (FX-76), guessed, nobody has rated it; no Python effect yet | Rounded ridges run with the grain of each surface, wind into coils where a surface has none, travel slowly outward and are lit as a relief in the scene's own colours (`amount`, `size`, `whorls`, `speed`). It stands on textured ground and, by `texture`, on plain walls, and leaves alone a plain place much lighter than the ground, a sky. `tint` adds a thin line of colour along each side of a ridge. `dye` colours whole ridges in deep colours that change slowly, the scene's light kept (the DMT draft's way up, FX-77). It sticks to the scene and dims on a fast move. It took the place of `environmental-patterning` in the psilocybin and LSD drafts on 2026-12-22. |
| `long-shadows` (not in the Index) | a page prototype (FX-52, `docs/reports/FX-52.md`), guessed, nobody has rated it; no Python effect yet | The dark of one shadow slowly reaches out in one direction, and then draws back: over `grow` seconds (14) its length grows to `amount * reach` of the height (0.18), it holds 4 seconds, draws back over 3 and rests 5, and the next cycle takes another place and another direction (straight down, 30 degrees either side of down, straight left or straight right, by the seed). The place is the darkest of 16 hashed candidates whose coarse light is under the grid's 30th percentile, read on the first frame drawn in the cycle and kept (it moves with the scene as the places of `apparitions` do); the shadow is taken from a soft disc of `room` (0.3) of the height round it. A pixel counts as shadow where it is dark (under `dark`, 0.12, in linear light) and darker than the picture round it (a blur of 0.02 of the height), and each pixel looks back along the direction over the length, 24 reads, and takes the darkest the shadow gives, fading to nothing at the far end of the length. It never brightens a pixel. Built to what viewers of deliriant replications single out as true to what they saw ("the fan's shadow becoming long", `docs/research/outside-searches/gemini-chat.md`, described by a model and by their viewers; nobody here has watched them); every figure is guessed. | Timing from the works themselves (exchange request 048, part C), shadows that follow what casts them, and the Python effect. |
| `object-alteration` ([object alteration](https://effectindex.com/effects/object-alteration)) | a page prototype (FX-62, `docs/reports/FX-62/`), guessed, nobody has rated it; no Python effect yet | Things in the scene change while the eyes are shut: after a blink a thing hangs crooked, is stretched or squeezed, or has moved a little, and while the eyes are open nothing moves. A change is made only while the profile's own `blinks` hold the view fully shut, once a blink, so a profile with no blinks, or blinks that do not shut the view fully, changes nothing. At each blink the module reads the scene's coarse light once and chooses up to `patches` (2) squares of 0.08 to 0.22 of the height where the light is uneven for its brightness, apart from each other; a patch of the blink before stays with share `keep` (0.5). Each new patch is turned by up to `tilt` (6) degrees, stretched or squeezed by up to `stretch` (0.08) across or down and moved by up to `shift` (0.03) of the height, each times `amount` and a draw from a third to all of it. It is a warp of the scene's own pixels, whole within a half-side of the middle and fading to nothing at 1.6 half-sides, so a straight line that crosses the fade bends. The patches move with the scene. A still picture is left as it is. Built to the Effect Index's entry and to design 2B of reply 044 (a picture that hangs crooked after a blink), with no slow creep while the eyes are open; every figure is guessed. | A patch that takes the shape of a thing, and the Python effect. |
| `twitches` (not in the Index) | a page prototype (FX-52, `docs/reports/FX-52.md`), guessed, nobody has rated it; no Python effect yet | Now and then a small part of the picture jumps and comes back. A schedule (`blinks.js`, the effect's own seed) puts an event about every `every` seconds (5, made up to 0.6 of itself longer or shorter, never under 1 second, the first at half of it). At each event the module reads the scene's coarse light once, takes 16 hashed places and keeps the one where the light changes most between neighbouring cells, and for `hold` seconds (0.1) a patch `size` (0.12) of the height across, with a soft edge, shows the picture read from a point `amount * far` (0.012) of the height away in a direction the seed chooses, and then from its own place again, with no easing. The patch keeps its place for the event and moves with the scene. A still picture is left as it is. Built to the small sudden twitches of ordinary things that viewers of deliriant replications single out (`docs/research/outside-searches/gemini-chat.md`; described by a model, not watched by anyone here); every figure is guessed. | Timing from the works themselves (exchange request 048, part C), a patch that takes the shape of a thing, and the Python effect. |

Every other entry is not built yet.

## The brief's first list, checked against the entries

`docs/history/BRIEF-2026-12-01.md`, section 5, listed candidate effects by memory. This is what the entries say.

| The brief's name | Entry | The entry names as the most common cause | Also named | Levels the entry defines |
|---|---|---|---|---|
| drifting | `drifting` | psychedelics | to a lesser extent MDMA, cannabis, some dissociatives | 4: peripheral, direct, ubiquitous, all-encompassing. Sub-types: morphing, breathing, melting, flowing. |
| tracers | `tracers` | psychedelics | less commonly MDMA, some dissociatives | 4: mild, distinct, strong, all-encompassing |
| after-images | `after-images` | psychedelics | | none |
| colour enhancement | `colour-enhancement` | psychedelics | to a lesser extent some stimulants and dissociatives | none |
| colour shifting | `colour-shifting` | psychedelics | to a lesser extent stimulants | none |
| symmetrical texture repetition | `symmetrical-texture-repetition` | psychedelics | less commonly MDMA, some dissociatives | none |
| geometry | `geometry` | psychedelics | to a lesser extent cannabis, MDMA, dissociatives | 7, from visual noise to all-encompassing |
| diffraction | `diffraction` | psychedelics | | none |
| pattern recognition enhancement | no entry of that name. The nearest is `increased-pareidolia`. | psychedelics | | none |
| transformations | `transformations` (a page prototype, FX-37) | psychedelics | deliriants | none |
| acuity suppression | `visual-acuity-suppression` | depressants and dissociatives | | none |
| double vision | `double-vision` | depressants and dissociatives | much less consistently many other classes | 3: mild, distinct, strong |
| frame-rate suppression | `frame-rate-suppression` | dissociatives | | none |
| perspective and scaling distortions | `perspective-distortion`. Related: `depth-perception-distortions`, `magnification`. | dissociatives | | 4 named types, by larger or smaller and nearer or farther |
| visual disconnection | `visual-disconnection` | dissociatives ("near-universal") | | 4 levels of the structures seen in its "void" |
| visual noise or static | no entry of its own. It is level 1 of `geometry`. | psychedelics | | |
| external hallucinations | `external-hallucination` | deliriants | less commonly psychedelics, dissociatives | 4: fleeting, vaguely, partially, fully defined |
| autonomous entities | `autonomous-entity` | psychedelics, dissociatives, deliriants | | 3 of presence, 5 of speech |
| shadow people | `shadow-people` | deliriants | | none |
| insects | no entry. "Insectoids" are one kind of `autonomous-entity`. | | | |
| object and peripheral misreadings | `peripheral-information-misinterpretation` for the periphery. No entry for misreading an object in plain view. | deliriants | | none |

Two things in the brief's list do not hold against the entries.

- The brief put acuity suppression under deliriants. The entry names depressants and dissociatives and does not
  name deliriants.
- The brief put visual noise under deliriants. The entries name it only as the lowest level of geometry, under
  psychedelics.

## Entries the brief did not list, by the class each names first

These are candidates for later orders. Nothing here is decided.

| Class | Entries |
|---|---|
| psychedelics | `chromatic-aberration`, `colour-replacement`, `depth-perception-distortions`, `environmental-patterning`, `field-of-view-alteration`, `increased-pareidolia`, `magnification`, `recursion`, `texture-liquidation`, `visual-acuity-enhancement`, `visual-auras`, `visual-processing-acceleration`, `visual-strobing`, and the two "visual exposure" entries |
| dissociatives | `environmental-cubism`, `scenery-slicing` (psychedelics to a lesser extent), `visual-flipping`, `visual-agnosia` (with antipsychotics) |
| deliriants | `object-activation`, `object-alteration` |
| several classes together | `brightness-alteration`, `visual-haze`, `visual-twisting`, `visual-stretching`, `internal-hallucination`, `perspective-hallucination`, `settings-sceneries-and-landscapes`, `unspeakable-horrors` |
| none of the three | `colour-suppression` (the entry names antipsychotics) |

## What a person sees, entry by entry

> **Flash figures (HK-03, 2026-12-04).** The tests that counted an effect's flashing were deleted by HK-03 (the owner lifted the flash cap: `CLAUDE.md`, "Flashing is warned of, not capped"). A flash figure quoted here or in a report was measured on 2026-12-03 or before and is no longer tested. The counter's own tests, the command line's count and the page's guard stand.

"Moves" is yes where the entry describes change, motion or dependence on movement, and no where it says the
change is still. A dash means the entry does not say.

| Entry | Group | What a person sees | Moves |
|---|---|---|---|
| `colour-enhancement` | Amplifications | Colours look brighter, more vivid and more distinct. | - |
| `increased-pareidolia` | Amplifications | Faces and figures are seen more readily in clouds, objects and patterns. Nothing in the picture changes. | no |
| `visual-acuity-enhancement` | Amplifications | Edges and details look sharper, at the highest level across the whole view. | - |
| `visual-processing-acceleration` | Amplifications | Fast things look slowed, as in slow motion. | yes |
| `colour-suppression` | Suppressions | Colours look greyer and darker, up to black and white. | - |
| `double-vision` | Suppressions | Each object appears twice, as with crossed eyes. | - |
| `frame-rate-suppression` | Suppressions | Vision lags and stutters like stop-motion, and can seem to freeze. | yes |
| `peripheral-information-misinterpretation` | Suppressions | Something is glimpsed at the edge of vision and turns out not to be there. | - |
| `visual-acuity-suppression` | Suppressions | Vision is partly or wholly blurred, like an out-of-focus lens. | - |
| `visual-agnosia` | Suppressions | Things are seen clearly but are hard to recognise. | - |
| `colour-shifting` | Distortions | Objects cycle smoothly through a loop of hues. | yes |
| `drifting` | Distortions | Textures and shapes warp, melt and flow, more so the longer one stares. | yes |
| `symmetrical-texture-repetition` | Distortions | Rough textures mirror into symmetrical patterns, mostly at the edge of vision. | yes |
| `tracers` | Distortions | Moving objects leave trails, as in a long exposure. | yes |
| `after-images` | Distortions | Moving things leave fading copies, and a bright image stays after its source has gone. | yes |
| `brightness-alteration` | Distortions | The scene looks dimmer, or occasionally lighter. | - |
| `chromatic-aberration` | Distortions | A coloured object splits into offset copies, usually red, green and blue. | - |
| `colour-replacement` | Distortions | The view, or single objects, take on another colour. | no |
| `depth-perception-distortions` | Distortions | Near and far layers swap or skew, or the scene flattens. | - |
| `diffraction` | Distortions | Rainbow bands appear in the brighter parts of the view. | - |
| `environmental-cubism` | Distortions | The scene splits into squares and cubes that drift apart. | yes |
| `field-of-view-alteration` | Distortions | The view bends like a fisheye, widens, or narrows to a tunnel. | - |
| `object-alteration` | Distortions | Objects warp, stretch and tilt. | yes |
| `perspective-distortion` | Distortions | Things look larger or smaller, nearer or farther than they are. | - |
| `recursion` | Distortions | Parts of the scene repeat inside it, like a fractal. | yes |
| `scenery-slicing` | Distortions | The view splits into clean slices that drift apart and reset. | yes |
| `texture-liquidation` | Distortions | Textures smudge and simplify, like a painting or a cartoon. | yes |
| `visual-auras` | Distortions | Glowing coloured halos surround the edges of things. | - |
| `visual-flipping` | Distortions | The view suddenly appears upside down, sideways or mirrored for a few seconds. | yes |
| `visual-haze` | Distortions | The air looks clouded, as by smoke or fog. | - |
| `visual-stretching` | Distortions | The view looks stretched sideways or upward. | - |
| `visual-strobing` | Distortions | A fast, bright flashing light appears, like a strobe. | yes |
| `visual-twisting` | Distortions | Regions of the view curl and spiral around a centre. | yes |
| `environmental-patterning` | Geometric Patterns | Textures shift into geometric patterns made of the same material. | yes |
| `geometry` | Geometric Patterns | Fast, colourful, shifting patterns fill the view, from faint noise up to replacing the scene. | yes |
| `visual-exposure-to-inner-mechanics-of-consciousness` | Geometric Patterns | A mass of geometric shapes that feels like a display of how the mind works. | - |
| `visual-exposure-to-semantic-concept-network` | Geometric Patterns | A branching web of geometric forms, like a mind map. | yes |
| `autonomous-entity` | Hallucinatory States | Beings that seem to act on their own appear, from faint outlines to lifelike figures. | yes |
| `external-hallucination` | Hallucinatory States | Things that are not there appear in the real room, from fleeting shapes to realistic figures. | yes |
| `internal-hallucination` | Hallucinatory States | Imagery appears behind closed eyes and can build into whole scenes. | yes |
| `visual-disconnection` | Hallucinatory States | Sight feels distant, as if watched on a screen. At high levels a dark void replaces it. | yes |
| `magnification` | Hallucinatory States | Distant details look close and enlarged. | yes |
| `object-activation` | Hallucinatory States | Objects seem to move, tilt or come alive on their own. | yes |
| `perspective-hallucination` | Hallucinatory States | The viewpoint of a hallucination changes, for example to outside the body. | - |
| `settings-sceneries-and-landscapes` | Hallucinatory States | The surroundings become another place. | yes |
| `shadow-people` | Hallucinatory States | Patches of shadow become dark, faceless figures that move. | yes |
| `transformations` | Hallucinatory States | Parts of the scene morph over several seconds into other objects. | yes |
| `unspeakable-horrors` | Hallucinatory States | Prolonged frightening scenes. | - |

Some entries describe what a person believes or recognises, not what the picture looks like:
`increased-pareidolia`, `visual-agnosia` and parts of `visual-disconnection`. A picture cannot show a belief
(`docs/history/BRIEF-2026-12-01.md`, section 3).

## Effects that can flash

> **Flash figures (HK-03, 2026-12-04).** The tests that counted an effect's flashing were deleted by HK-03 (the owner lifted the flash cap: `CLAUDE.md`, "Flashing is warned of, not capped"). A flash figure quoted here or in a report was measured on 2026-12-03 or before and is no longer tested. The counter's own tests, the command line's count and the page's guard stand.

An effect that can make the picture flash sets `flicker = True`. The renderer draws it all the same (since FL-07 nothing is refused for flashing), and the command line counts every clip it
writes and prints a warning over the limit (`CLAUDE.md`, the flash rule).

| Entry | What the entry says | For sensorium |
|---|---|---|
| `visual-strobing` | "a fast-paced and bright flashing light" | Must set `flicker = True`. Not built yet. |
| `geometry`, level 2 | "sudden flashes and clouds of colour" | Must set `flicker = True` if that level is built. Not built yet. |
| `frame-rate-suppression` (built) | compares the effect to a strobe light | It holds frames and does not change brightness, and does not set `flicker`. Each output frame is an input frame, so a block's luminance can only jump where the picture moved while a frame was held. At `hold` 0.5 and `uneven` 1, 96 frames of the photograph pan keep their worst block at 1 flash a second, the pan's own (`tests/test_frame_rate_suppression.py`, FX-26). A clip that moves fast under long holds jumps further at each change, and `render` counts every clip it writes. |
| `geometry` (page prototype) | Its moving patterns are the order's flash question (`docs/PLAN.md`) | A pattern that moves swings each point once for each bright line or dot that passes. The module counts those per cell of travel and of turn for each family (`FEATURES` in `web/effects/geometry.js`) and slows the travel and the turn by one factor so that their sum is at most 1.5 a second; the hue changes colour at a held luminance. On the test video at intensity 1 with every speed at its top, no pixel's light crosses its mean more than 6 times in a second and the worst block makes 2.5 flashes a second at most; with the hold taken out, 96 to 99 percent of pixels did, and the worst block 8.5 (`web/tests/geometry.test.mjs`). FX-44's turns change the whole frame from the wheel to the being or back once a stay (about 14 seconds in the DMT draft), each change over 1.2 seconds, and its flare (`burst`) is one rise and fall of the whole frame's light once in two stays; they are counted in `docs/reports/FX-44.md`, not held. With FX-49's `places` above 0 (the DMT draft from 0.84) the old flare is off and every change of place is covered instead: the whole frame goes to a flat yellow-white or to black and back once a stay (about 8.5 to 21 seconds), the cover taking up to 1.2 seconds, one rise and one fall of the whole frame's light. The page's count of a clip of the draft is in the FX-49 record, not held. FX-50's `hall` adds bright features that `FEATURES` does not count (each cell's small figure: about two more lines or beads per unit of travel and of turn), so in a hall stay at `hall` 1 a point can swing more than the 1.5 a second the travel and turn are slowed to: up to about 3 times a second, since the figures about double the counts (worked out from the drawing, not measured); its whole changes of look come `restyle` times a second, as the wheel's do. These are not held: flashing is warned of, not capped (`CLAUDE.md`). It does not set `flicker`. |
| `transformations` (page prototype) | Nothing in the entry flashes. The veins crawl and follow edges that slide | Not held to any speed (CLAUDE.md, "Flashing is warned of, not capped", the owner's word of 2026-12-04). The crawl swings a point once per ripple of 0.05 of the height that passes; an eye's light rises once over `grow` and falls once over 1 s. The page's flash counter found a worst block of 1.5 flashes a second on the test video at intensity 1 with the defaults (`web/tests/prototype.test.mjs`). It does not set `flicker`. |
| `apparitions` (page prototype) | Things that appear and leave; nothing in the entry flashes | A dark thing that came in one frame would be a flash. A figure, walker or spider fades in and out over 0.5 to 2 seconds; only an insect, under 0.04 of the height, comes and goes in 0.05 seconds. On the test video at intensity 1 the worst block made 1.5 flashes a second (`web/tests/prototype.test.mjs`). It does not set `flicker`. |
| `scenery-slicing` (built) | Slices drift apart and reset; nothing in the entry flashes | It moves parts of the picture and brightens or darkens nothing, but a block that holds a strong edge fills with the other side as a slice slides past and empties as it comes back. The slide follows a raised cosine and is cut afresh only where it is 0, and `cycle` is at least 2 seconds, so each point swings out and back at most once in 2 seconds. At the top of every range with `cycle` 2 (`shift` 0.1, `slices` 20, `uneven` 1, `lag` 0.5), level and upright, the 12 seconds of the photograph pan made 1.5 flashes a second in their worst block (the pan's own 1.0; `tests/test_scenery_slicing.py`, FX-32). The count cannot tell a slide that snaps back from one that glides: a snap at each cycle's middle counted the same 1.5, so `tests/test_scenery_slicing.py` measures the slide frame by frame. It does not set `flicker`. FX-42's wheel and being are not held: they change their whole look up to 4 times a second and flash (`docs/reports/FX-42.md` gives the page's count). |
| `visual-noise` (built) | level 1 of geometry: "visual noise" | Coarse grain flashed: at a grain of 0.02 of the height and the strongest amount, nearly every block of the picture flashed about seven times a second, so the grain's size is capped at 0.005. Grain whose cells were drawn each on its own still flashed under the cap: clumps of cells that leaned the same way moved a block's light, and a flat grey of 640 by 360 at the top of the ranges made 3.5 to 5.5 flashes a second at 24 frames a second. Since FL-03 each cell is its own draw less the mean of the 3 by 3 cells round it, and the cell is a part of the fitted height. Measured, not proved: at `amount` 0.3, `size` 0.005 and `rate` the frame rate, on flat greys 0.1, 0.5, 0.8 and 0.95, frames of 320 by 180, 535 by 301 and 180 by 320, seeds 0 to 7, grey and coloured grain, 24 and 60 frames a second, the worst block made at most 2.0 flashes a second; `docs/images/source.png` at 640 by 360 made 0.0. These figures are for the grain before FX-38, which was larger; the tests that count them pass with the grain of FX-38. Frames under 320 by 180 hold too few cells in a block. At the same settings (greys 0.1, 0.5 and 0.8, seeds 0 to 7, grey and coloured grain) the worst block made, at 24 and 60 frames a second: 64 by 36, 10.5 and 22.5; 160 by 90, 6.0 and 9.5; 213 by 120, 2.0 and 2.5; 267 by 150, 1.0 and 1.0. `sensorium render` warns of a clip over the limit (it writes it under its name and ends with status 0), so 64 by 36 and 160 by 90 are warned of at these settings. 213 by 120 is under the limit and over FL-03's line of 2. It does not set `flicker`. |
| `drifting` (built) | "Textures and shapes warp, melt and flow": it moves the picture and does not brighten or darken it | It carries and smears the picture and changes no brightness except where an edge moves. 6 seconds of the `scene` through the test profile at intensity 1 and `speed` 1, counted with `sensorium.flash`: the worst block flashed 0.5 times a second and the whole frame never. It does not set `flicker`. |
| `nystagmus` (built) | No entry: the effect is built to clinical reports of nystagmus. It slides the picture and brightens or darkens nothing by itself | The count cannot tell a slide from a flash: a block fills with the other side of an edge as the picture slides and empties at the snap, and fine stripes sliding across a block's border swing it. The grid is 32 by 18 blocks whatever the frame's shape, so the travel is a part of the frame's fitted height (the height of the largest 16 by 9 frame that fits inside the picture) and `speed` is capped at 0.03. Counted with `sensorium.flash` on frames of 16 by 9, 4 by 3, 1 by 1, 4 by 5, 9 by 16, 9 by 21 and 21 by 9, sideways and down, stripes 1 to 10, 12, 15 and 20 pixels where a block is 20, every `rate` and with and without `unevenness`, seven frame rates: the most any block made was 2.5 flashes a second, against a limit of more than 3. A speed of 0.04 gives 3.0 and one of 0.05 gives 4.0. With the travel measured against the height, as first built, a frame of 9 by 16 gave 6.5 and one of 9 by 21 gave 8.5 (counted the older way). Stripes 3 pixels wide swing a block by exactly 0.1, the count's own threshold, so a count there can turn on the last bit of a number. It does not set `flicker`. Nobody has measured what sliding stripes do to a person who is sensitive to patterns. |
| `external-hallucination` (built) | Fleeting shapes; nothing in the entry flashes | It darkens parts of the picture, and a blob that came and went in one frame would be a flash. A blob comes in over a fifth of its life and goes over two fifths, on a ramp whose steepest part is 1.11 times a straight line's: at the defaults and 24 frames a second its middle darkens by at most 0.093 of `darkness` between two frames. At the top of every range (`darkness` 0.85, `count` 8, `size` 0.15, `every` 2, `life` 1, `drift` 0.3), 10 seconds at 24 frames a second, counted with `sensorium.flash`: a flat grey of 0.8 made 2.0 flashes a second in its worst block and a slow pan of the photograph 1.5 (the pan itself 1.0), with seed 0. At the new top of FX-27 (`size` 0.2, `feather` 1) the same clips made 2.0 and 1.5. Over seeds 0 to 7 the grey made 2.0 at 24 and 30 frames a second and the pan 1.5 to 2.5. With the fade-in removed (a blob whole in its first frame) the grey made 3.0. It does not set `flicker`. |
| `blinks` (built) | No entry: built to the slow blinks of reference videos 1 and 5 | A blink at `closed` 1 is one swing to black and back over the whole frame, which the count sees as one flash. The gap from one blink's start to the next is never under 1 second (`MIN_GAP`) nor under `2 * close + shut + 0.5`, whatever the other values (`floor_gap`). Counted with `sensorium.flash` over the photograph pan (forward and back, 24 or 48 seconds at 24 frames a second), at the top of every range and at the least `every` with `uneven` 1 (with `close` and `shut` at the bottom or at their defaults, with and without lids): the worst block made 1.0 to 1.5 flashes a second, the pan itself 1.0 (`tests/test_blinks.py`). With the floor taken out and `every` let down to 0.2 the same clips made 6.0 to 6.5, and the test fails. It does not set `flicker`. |
| `jolts` (built) | No entry: built to the jittery shifts reply 032 lists | A jolt moves the picture and brightens or darkens nothing, but a block that holds a strong edge fills with the other side of it at the knock and empties as it settles. The gap from one jolt's start to the next is never under 1 second nor under `settle + 0.5` (`floor_gap`). Counted over the same pan at the top of every range and at the least `every` with `uneven` 1 (`settle` at its bottom, default and top): the worst block made 1.5 to 2.0 flashes a second, the pan itself 1.0, so the least gap at the default `settle` sits on the test's line of the pan's own plus 1 (`tests/test_jolts.py`). A sweep of `settle` from 0.1 to 1.5 in tenths at the least `every` gave 1.5 or 2.0, never more. With the floor taken out the clips made 4.5 to 6.0. It does not set `flicker`. |
| `visual-disconnection` (built) | Sight distant, then a dark void; nothing in the entry flashes | It moves and dims the picture as a whole and sets no `flicker`, but a swing of `distance` carries the whole picture's detail across the blocks. Counted over the 288 frames of the photograph pan (whose own worst block is 1.0 flashes a second) with `distance` swung from 0 to 1 and back every 2 seconds: at the top of every other range (`void` 0.5, `soft` 0.2, `round` 1, `dim` 1) the worst block made 2.0, on the test's line of the pan's own plus 1 (`tests/test_visual_disconnection.py`). Not held by a test: with `round` 0 it made 3.0, with `round` 0.5 3.0, and at the defaults of the other parameters 3.5, over the limit of 3. So a full swing of `distance` faster than about every 3 to 4 seconds can pass the limit: at the defaults a full swing every 3 seconds made 2.0 and every 4 seconds 2.0, and a swing from 0 to 0.5 every 2 seconds 2.0 (`docs/reports/FX-33.md`). There is no cap: the renderer's count is the guard, and a profile should swing `distance` slowly. |

A measurement of flashing in a finished render, whatever effects made it, is built (FL-01, FL-02):
`sensorium flash` counts any clip, and `sensorium render` counts every clip it writes and warns of one that its
effects made flash over the limit, writing it under its name all the same (FL-07). It reports flashing that an effect causes by accident.
The page counts as it draws and softens what it draws (WB-09, WB-10).

## Drifting, the flowing kind

Built to the Effect Index's entry, [drifting](https://effectindex.com/effects/drifting), which names four kinds of
it (morphing, breathing, melting and flowing), and to the first reference video's lysergamide state, measured on
its first 15 seconds (`docs/REFERENCES.md`, "How the footage is moved"). Only the flowing kind is built. Standing
of the method and of every figure below: guessed, by the orchestrator's eye against that one reference. Nobody has
rated it.

What the reference showed (described, measured on the first 15 seconds): small slow eddies that come in from the
frame's edges. Patches move by 0.008 of the height at the middle of the range and 0.025 at most. Neighbours move
alike up to about 0.05 apart. A patch keeps its direction for seconds. The picture is smeared into short strokes
along the eddies; the strokes were not measured.

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `amount` (strength) | 0 to 0.08 | 0 | About how far the picture is carried where the flow is strongest, as a part of the height. The largest carry anywhere in a frame runs from about 1.2 to 1.6 times it, from seed to seed (measured). |
| `smear` (strength) | 0 to 0.08 | 0 | How long the strokes are where the flow is strongest, as a part of the height. |
| `size` | 0.03 to 0.5 | 0.1 | How large the larger eddies are, as a part of the height. |
| `speed` (steady) | 0 to 1 | 0.2 | How many times a second the eddies are replaced by new ones. 0 holds them still. |
| `reach` | 0.05 to 1 | 1 | How far in from the frame's edges the flow goes, as a part of the height. 1 is the whole frame. |

Every range and default is guessed.

How it works.

- The flow is the quarter turn of the slope of a smooth random surface, so it goes round and round and has no
  spread. What that means: areas are kept to first order, so at a small step nothing is squeezed or stretched.
  Where it stops: a carry of several pixels is not a small step. Measured on 640 by 360 with a carry of 0.02 of
  the height, the light of a one-pixel dot after the carry ranged from 0.57 to 1.99 times its own, over 135 dots
  at each of four seeds. The surface is made on a lattice from whole-number hashes (`sensorium/lattice.py`), so
  that a shader can make the same one. Two sizes are added: the larger with cells of `size` of the height, the
  smaller 0.45 of that and half as strong.
- The eddies are replaced `speed` times a second. Each new set is mixed in with the weight `f*f*(3 - 2*f)`, so the
  flow changes without a jump, and it stands almost still while a set is being replaced. Two unrelated fields
  mixed with the weights `1 - m` and `m` are shorter than either by `sqrt((1 - m)**2 + m**2)`, which is 0.707 at the
  middle, so each size's mix is divided by that. Measured at `speed` 1 on 20 seeds: the 99th percentile of the
  flow's length is within 1.5 percent of its value at a whole step a quarter of the way through a mix, and 4.9
  percent above it at the middle of the larger eddies' mix at size 0.03 and 5.4 percent above at size 0.1. Without
  the division it was 0.78 of it at the middle.
- The flow is divided by a constant, 1.58, so that its length is 1 at its 99th percentile. It was measured on frames
  of 1920 by 1080 at 0 seconds. The seeds differ: on 30 seeds the standard deviation of that percentile is 0.009
  at size 0.03 and 0.034 at size 0.1, with single seeds from 0.941 to 1.074 at size 0.1, since a frame holds only
  about 180 cells of the larger eddy. The largest length anywhere in a 640 by 360 frame at size 0.1 runs from about
  1.2 to 1.6 from seed to seed (40 seeds), so `amount` is about how far the picture is carried and not the most.
- The picture is carried by `amount` of the height times the edge weight times the flow, and smeared over a
  stroke of `smear` of the height each way, as the mean of an odd number of reads. It is read in linear light with
  the mirrored edge, so a bright line at the frame's edge stays a line.
- The edge weight is 1 at the frame's edge and falls to 0 at `reach` of the height in from the nearest edge. No
  pixel is further than half the height from an edge, so from a `reach` of 0.5 up the weight is its weight at 0.5
  plus the share `(reach - 0.5) / 0.5` of what is missing from 1. A `reach` of 1 is the whole frame, flowing at
  full strength.
- Pixels that the edge weight leaves at 0 keep their value exactly.

Measured on 2026-12-01 (`docs/reports/FX-11.md` has the commands):

| What | Figure |
|---|---|
| The `scene` at 640 by 360, `amount` 0.012, `size` 0.1, `reach` 0.35, `smear` 0, six seeds: the part of the frame carried further than 0.002 of the height | 0.36 to 0.42 |
| Of those pixels, the middle carry and the largest, as parts of the height | 0.0038 to 0.0041 and 0.013 to 0.016 |
| One frame of 1920 by 1080 at `amount` 0.012, on a shared four-core cloud machine | 1.4 seconds with `smear` 0, 60 seconds with `smear` 0.03 (89 reads of the frame) |
| 6 seconds of the `scene` at 24 frames a second through `tests/profiles/drifting.json` at intensity 1 with `speed` 1 | the worst block 0.5 flashes a second, the whole frame none |

Not built yet: the other three kinds, strokes that follow the picture's own edges (the strokes here follow the
flow alone), and drifting that grows the longer one stares. The strength of the strokes in the reference was not
measured, so `smear` has no figure behind it. A second model also watched it at its defaults and found it melts the
picture into blobs above half strength and flows evenly at the default `reach` of 1, against the effect's one-line
summary ("Faults seen by a second model", faults 3 and 4).

## Magnification

Built to the Effect Index's entry, [magnification](https://effectindex.com/effects/magnification): distant details
look closer and enlarged. It is also built to the first reference video, where the mescaline state is enlarged
steadily and the ketamine state swells slowly (`docs/REFERENCES.md`, "How the footage is moved", measured: 9
percent in 14 seconds, and a swell of up to 3.5 percent). Standing of the range and of the default: guessed.
Nobody has rated it.

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `zoom` (strength) | 0 to 0.5 | 0 | How much larger everything is made, as a part of its size. 0.1 makes it 10 percent larger and loses the outer part of the picture past the frame's edges. |
| `widen` | 0.5 to 2 | 1 | How much more the picture is enlarged sideways than up and down: sideways it is made `1 + zoom * widen` times its size, up and down `1 + zoom`. At 1 the enlargement is even, and every pixel is what it was before `widen` was added (FX-16), at every `zoom`. |

How it works.

- The pixel at `(x, y)` of the output reads the picture at `cx + (x - cx) / (1 + zoom * widen)` across and
  `cy + (y - cy) / (1 + zoom)` up and down, where `(cx, cy)` is the frame's centre, `((width - 1) / 2, (height - 1) / 2)`. The read is in linear light with `sensorium.warp.sample`,
  so the mix of pixels is a mix of light. An enlargement never reads outside the frame.
- Changing to linear light and back, and mixing, are each off by a rounding in the last bit or two, so, without
  more, 266 of 500 flat frames tried came back off by up to 3.3e-16. The result is therefore held between the
  pixels it was read from, which a mix of them cannot leave. A flat frame stays flat to the last bit, and a read that
  lands on a pixel gives that pixel back.
- The size is a part of the height, so the same picture at two sizes is enlarged to the same shape. A test holds
  the edges of a disc at 320 by 180 and at 640 by 360 to within one pixel of the smaller frame.

Why `widen` (FX-16). In the first reference video both states that are enlarged are enlarged more sideways than up
and down (`docs/REFERENCES.md`, "How the footage is moved", measured from the files): the ketamine state by 3.5
percent sideways against 2.6 percent up and down at 8 seconds, a `widen` of about 1.35, and the deliriant state by
5.6 against 3.7 percent at 14 seconds, about 1.5. These are one video's figures. The range of `widen` is guessed.

What it leaves out. The entry also speaks of detail that is made up as the view closes in. This effect makes up
nothing, so an enlarged picture is softer. The centre of the enlargement cannot be moved yet (not built yet), and
there is no swell or drift of its own: a profile can put a slow wave on `zoom`, and that is the only change over
time. A second model saw a jolt at the end of a 3-second rise that nobody has explained ("Faults seen by a second
model", fault 8).

Measured on 2026-12-01 on a shared four-core cloud machine (`docs/reports/FX-10.md` has the commands):

| What | Figure |
|---|---|
| One frame of 1920 by 1080 at `zoom` 0.1 | 1.03 seconds (best of five; the others 1.05 to 1.35) |
| Sharpness of the `scene` (256 by 192) at `zoom` 0.03, 0.1 and 0.3, as the mean absolute Laplacian of the grey of `tools/frame_stats.py`, as a part of the unchanged picture's | 0.55, 0.50 and 0.36 |
| The same for the `chart` | 0.75, 0.76 and 0.50 |

## Nystagmus

Built to the nystagmus that clinical sources record under phencyclidine and ketamine: the eye drifts slowly one way
and jumps back, and the picture seen through it slides slowly and snaps back. The Effect Index has no entry for it
(none of its 48 visual entries names a sliding or jerking view, and its `drifting` is a warping of textures, which
is another thing), so the name is the word every source uses and the effect is marked `index_entry = False`.
Standing of every figure below: guessed. Nobody has rated it.

What the sources give and what they do not (`docs/research/eye-movements/figures-checked.md` holds the full table).

| Statement | Standing |
|---|---|
| In 184 emergency cases of phencyclidine intoxication, nystagmus was seen sideways in 64.1 percent and up and down in 48.9 percent ([Dominici and others 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4547967/)) | confirmed from the paper |
| In 10 healthy men a sub-anaesthetic ketamine infusion brought "lateral gaze nystagmus" ([Radant and others 1998](https://pubmed.ncbi.nlm.nih.gov/9778665/)) | read from an abstract only |
| It came late in that infusion, at its higher steps, and not at a brief low exposure ([Weiler and others 2000](https://www.nature.com/articles/1395564)) | confirmed from the papers |
| Healthy eyes held far to one side drift 0.5 to 1 degree at one beat a second ([Abel and others 1978](https://pubmed.ncbi.nlm.nih.gov/659075/)) | borrowed from another cause, read from an abstract only |
| How large or how fast the nystagmus of either drug is, in people | no source gives it |

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `speed` (strength) | 0 to 0.03 | 0 | How fast the picture slides in its slow travel, as a part of the picture's fitted height a second: the height of the largest 16 by 9 frame that fits inside it, which is its own height if it is 16 by 9 or wider. One beat's travel is `speed / rate`. At the top of the range the slide is 0.9 degrees a second for a 16 by 9 picture that looks 30 degrees tall (`PICTURE_HEIGHT_DEGREES`, guessed). |
| `rate` (steady) | 0.5 to 2 | 1 | How many beats there are each second. |
| `direction` | -180 to 180 | 0 | The way the picture slides, in degrees. At 0 it slides right and snaps back left. At 90 it slides down. |
| `exposure` | 0 to 0.2 | 0.05 | The seconds of the slide gathered into one frame. The blur along the slide is `speed * exposure` of the fitted height long. |
| `unevenness` | 0 to 0.5 | 0 | Some beats travel less far: at 0.5 a beat travels from half to all of `speed / rate`. |

Every range and default is guessed. `speed` and `rate` are capped by the flash count, and by no source.

What the travel is a part of, and why. The count of flashes divides every frame into 32 by 18 blocks, whatever its
shape. On a tall frame a block is narrow, so a slide measured against the height crossed the blocks' upright borders
too fast: at the first cap of 0.03 a frame of 9 by 16 counted 6.5 flashes a second in a block and one of 9 by 21
counted 8.5, over the limit of 3 (counted the older way). Measured against the shorter side, a frame that is square
or taller still counted 4.5, and a cap of 0.0225 left 3.0 on them, with no margin. So the travel and the blur are
parts of the frame's fitted height (`span` in the effect's file): the height of the largest 16 by 9 frame that fits
inside the picture, `min(height, 9 * width / 16)`. For a frame of 16 by 9 or wider that is its height, and nothing
changes. Why that length: the blocks a second of a slide measured so can never pass those of a 16 by 9 frame, along
either side. Standing: measured on stripes, for seven shapes; guessed as a figure for what a person sees.

How it works.

- A beat is one slow slide and one snap. At a moment, `beat(seconds, rate)` gives the beat's number and how far
  through the slide the moment is, and `place` is where the picture stands along the direction, in parts of the
  fitted height: a straight line through the beat, back at its start at the next beat. The snap takes no time, so no
  frame shows the picture part of the way back, at any frame rate, and nothing is blurred along the snap
  (vision is damped while the eye jumps: recalled, not checked, guessed).
- The picture is read in linear light at the places the slide carries it through during `exposure` seconds, a
  read every pixel at most, and the reads are averaged. Where a read lies beyond the frame it drops out (`inside` in
  `sensorium/warp.py`, FX-38) and the pixel's own light makes it up, so the strip that slides in at the trailing edge
  is the picture unmoved. Until FX-38 it was the picture mirrored on its edge.
- The arithmetic is additions, multiplications, one `floor`, one `ceil` and the hash of `sensorium/lattice.py`, so
  that a shader can make the same numbers. The page draws this effect (WB-13).

What it leaves out (not built yet).

| Part | Why |
|---|---|
| Moving things smear because the eye lags them | It needs the motion of each part of the picture from frame to frame, and which thing the eye follows. |
| A gaze that will not hold still | The 1998 abstract says fixation worsened and gives no figure. |
| Nystagmus that turns the picture about its centre | 3 of the 184 cases. `direction` covers sideways, up and down, and slanted. |
| A slow phase that starts fast and slows | The slide here has one speed through each beat. |
| Beats that come at uneven times | Two snaps could then come closer than `MAX_RATE` allows, and the flash count rests on that cap. Beats may differ in length of travel (`unevenness`). |

Two limits. The nystagmus recorded under ketamine comes on sideways gaze, and the effect cannot say how often an eye
drifts while it looks straight ahead. A drift under 2 degrees a second costs healthy eyes no sharpness (borrowed,
abstracts only), so at this effect's speeds the blur is meant to be very short. A second model saw almost nothing on
a still frame and pulses that restart at each whole beat in a rise ("Faults seen by a second model", fault 9).

Measured on 2026-12-02 on a shared four-core cloud machine (`docs/reports/FX-12.md` has the commands and every
table):

| What | Figure |
|---|---|
| One frame of 1920 by 1080 at `speed` 0.03 with `exposure` 0, 0.05 and 0.2 | 0.67, 1.64 and 4.84 seconds (best of five) |
| Most flashes a second in any block at `speed` 0.03, over seven frame shapes, sideways and down, with `sensorium.flash` | 2.5 or less on every shape |
| The same on a frame of 16 by 9 at `speed` 0.04 and 0.05 | 3.0 and 4.0 (2.5 at 0.03) |
| 6 seconds of the `scene` at 640 by 360 through the test profile at intensity 1, with `sensorium.flash` | SCENE |
## Stepped copies

The Effect Index has no entry for copies of a still thing laid out in steps. Its
[double-vision](https://effectindex.com/effects/double-vision) is two views as from crossed eyes, and its
[tracers](https://effectindex.com/effects/tracers) and [after-images](https://effectindex.com/effects/after-images)
follow movement and time. So the effect takes a plain name, `stepped-copies`, and is marked `index_entry = False`.
It is built to `docs/REFERENCES.md`, "What a second model saw and heard in video 1". Standing of what that
says: described by a second model, with the sizes by eye and the times counted. In the first video's ketamine state
there is no steady doubled picture. There are short bursts in which part of the picture is followed by three to
five see-through copies of itself, stepped one behind another along a line, 30 to 50 percent solid, reaching 0.04 to
0.16 of the frame's height. Each burst swells out and clears back to one sharp picture in 1 to 3.5 seconds. One
burst runs up and down in the middle of the frame and two run slantwise over the outer parts. The copies did not
follow anything that moved, so they are not trails. Standing of every range, default and strength below: guessed.
Nobody has rated it.

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `reach` (strength) | 0 to 0.2 | 0 | How far the last copy lies from the picture, as a part of the height. |
| `copies` | 1 to 8 | 4 | How many copies follow the picture, read as the nearest whole number (3.5 reads as 4). The range was 1 to 6 until FX-15. |
| `angle` | -180 to 180 | 0 | The way the copies step off, in degrees. 0 is to the right and 90 is straight down, as in `double-vision`. |
| `solidity` | 0 to 0.8 | 0.4 | The share of the light the copies carry together. The picture itself keeps the rest. |
| `fade` | 0 to 1 | 0.5 | How much fainter each copy is than the one before it. At 0 all copies are equal. At 1 only the first is seen. |
| `place` | -1 to 1 | 0 | Where in the frame the copies show. 0 is everywhere, 1 is the middle only, -1 is the outer part only. |
| `rays` | 0 to 1 | 0 | How far the copies step along rays from the middle of the frame in place of one line. At 0 every copy steps along `angle`. At 1 every copy steps straight away from the middle of the frame, and `angle` is added to that direction as a turn. |

`rays` was added by FX-15 to let the psilocybin state of the first reference be tried: its outer part is described by
a second model as rays pointing straight away from the frame's centre, each made of 5 to 8 stepped copies 0.012 to
0.025 of the height apart and 25 to 45 percent solid (`docs/REFERENCES.md`, "What a second model saw in the other
states of video 1"; described by a second model, sizes by eye). No profile uses it yet, and its strengths are guesses.

How it works, in linear light, with `n` the whole number of copies and `h` the frame's height.

- Copy `k` (1 to `n`) is the picture moved by `k / n * reach * h` along the angle, so each of its pixels reads the
  picture at the point that far back from it, with `sensorium.warp.sample`. A copy whose read lies beyond the frame
  drops out there (`inside` in `sensorium/warp.py`, FX-38), as in `double-vision`, and the light it would have carried
  stays with the picture. Until FX-38 the read was mirrored at the edge, which drew a folded strip at large reaches.
- With `rays` above 0 the way a copy is moved is worked out at each pixel by `directions(height, width, angle,
  rays)`: `a` is `(cos(angle), sin(angle))`, the same at every pixel, and `o` is the unit vector from the frame's
  centre `((width - 1) / 2, (height - 1) / 2)` to the pixel, turned by `angle` (with y running down, an angle of 90
  turns "to the right" into "straight down"). At the centre itself `o` is `a`. The direction is `(1 - rays) * a +
  rays * o` made a unit vector, and `a` where that is shorter than 1e-9. Copy `k` of a pixel reads the picture at
  that pixel minus `k / n * reach * h` times the direction. `apply` takes the first path, the old one, when `rays`
  is exactly 0, and a test holds its pixels to a copy of the old arithmetic. At `rays` 1 and `angle` 0 a dot at
  distance `q` from the centre shows again at `q + k / n * reach * h` further out along its own ray. A copy read
  along rays is stretched sideways as it moves out, since the rays spread, so the same dot's copy is wider the
  further out it lies. At `rays` 0.5 and `angle` 180 the two directions cancel only at the pixels straight left of the
  centre, and there the direction is `a`.
- Copy `k` has the weight `(1 - fade) ** (k - 1)`. The weights are scaled to add up to the share `s` below.
- The mix at a pixel is `(1 - s) * picture + sum of weight[k] * copy[k]`, where `s` is `solidity` times the place
  weight at that pixel. The weights add up to `s` at that pixel, so a pixel with a smaller place weight has fainter
  copies and a stronger picture, and the light is kept.
- The place weight uses `m`, which is 1 at the frame's centre and 0 on every edge, the lesser of
  `1 - abs(2 * x / (width - 1) - 1)` and the same for `y`, and its smooth step `u = m * m * (3 - 2 * m)`. For `place`
  from 0 to 1 the weight is `1 - place * (1 - u)`: 1 at the centre, falling to `1 - place` at the edges. For
  `place` from -1 to 0 it is `1 + place * u`: 1 at the edges, falling to `1 + place` at the centre.
- A pixel whose place weight is 0 keeps the input's own numbers exactly, and with `reach` 0 the frame comes back
  as the same object.
- The size is a part of the height, so the same picture at two sizes gets copies in the same places. A test holds
  the edges of a disc's copies at 320 by 180 and at 640 by 360 to within one pixel of the smaller frame.

What it leaves out. The bursts that come and go are not built into the effect: a profile's wave on `reach`, cut off at
the bottom of the parameter's range (`docs/PROFILES.md`, "Waves"), makes the copies swell out and clear back, and
that is the only way it changes over time. The places the reference's bursts held (the middle, and slantwise over
the outer parts) are a weight from the centre to the edges and a direction or rays, not shapes that can be drawn
anywhere (not built yet). Steps of unequal length, and a tint on the copies, are not built yet. No profile uses the effect
yet. A second model saw a strip folded back along the left edge at the top of the range ("Faults seen by a second
model", fault 4).

Measured on 2026-12-02 on a shared four-core cloud machine (`docs/reports/FX-13.md` has the commands):

| What | Figure |
|---|---|
| One frame of 1920 by 1080 at `reach` 0.1 with 4 copies (a noise picture, angle 0, five runs) | 2.2 to 2.5 seconds |
| One frame at `reach` 0.1 with 6 copies, a noise picture, median of five runs, measured again on 2026-12-02 for FX-15 (`docs/reports/FX-15.md`): 640 by 360 at `rays` 0 and at `rays` 1 | 0.30 and 0.30 seconds |
| The same at 1920 by 1080 at `rays` 0 and at `rays` 1 | 3.2 and 3.3 seconds |
| 6 seconds of the `scene` at 640 by 360 and 24 frames a second through a profile with one wave of period 2 on `reach` (curve flat at 0, depth 0.2), counted with `sensorium.flash` | the whole frame none; the most any block makes in one second 1.0; each block's count over the whole clip, as a share of the seconds, at most 0.5 a second |

The effect does not set `flicker`: one wave on `reach` is at most one rise and one fall in 2 seconds. A profile that
puts a wave on `reach` together with waves on other parameters, or `reach` and `solidity` both swelling, was not
measured.

## Symmetrical texture repetition

The effect is named after the Effect Index's entry,
[symmetrical-texture-repetition](https://effectindex.com/effects/symmetrical-texture-repetition): rough textures
mirror into symmetrical patterns, mostly at the edge of vision. It is built to that entry and to `docs/REFERENCES.md`,
"What video 7 shows, level by level" and "What a second model saw in video 7": rosettes and medallions made of the
moss, cloth or gravel themselves, on textured things and absent from plain ones, 25 to 60 percent solid at their second
level, coming and going over seconds. Standing of what those say: described by a second model, with the sizes by eye.
Standing of every constant and range below: guessed. Nobody has rated it.

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `solidity` (strength) | 0 to 1 | 0 | At the middle of a cell, the part of the picture that its mirrored self replaces. |
| `cell` | 0.04 to 0.6 | 0.15 | The distance between the centres of neighbouring cells, as a part of the height. |
| `folds` | 2 to 16 | 6 | How many times a cell repeats round its centre; each repeat is a wedge and its mirror image. Read as the nearest whole number. |
| `share` | 0 to 1 | 0.5 | The part of the cells that mirror. The others leave the picture alone. |
| `scatter` | 0 to 0.4 | 0.4 | How far the centres are moved off a regular grid, in cell distances: each coordinate by up to half of this. |
| `spin` | 0 to 1 | 1 | How far each cell's mirror line is turned by chance. At 0 every cell's first mirror line points right. |
| `texture` | 0 to 1 | 1 | How far the effect keeps to the textured parts of the picture. At 0 it is everywhere. At 1 a plain part is left alone. |
| `outward` | 0 to 1 | 0 | How far the effect keeps away from the middle of the frame. At 1 there is none at the centre and all of it at the edges. |

How it works, in linear light, with `h` and `w` the frame's height and width in pixels, `n` the whole number of
folds and `S = sqrt(3) / 2`. Each piece is a function in `sensorium/effects/symmetrical_texture_repetition.py`.

1. Cell coordinates: `u = (x - (w - 1) / 2) / (cell * h)` and `v` likewise, so the cell's size is a part of the height.
2. `centres`: the grid is triangular. The centre named `(i, j)` lies at `(i + 0.5 * (j mod 2) + scatter * H(i, j, 1),
   j * S + scatter * H(i, j, 2))`, where `H` is `sensorium.lattice.height` with the effect's seed (the one whole
   number it takes from its stream when it is made). A point's nearest centre is looked for among nine, and the
   distances to the nearest, `d1`, and to the second nearest, `d2`, are kept.
3. A cell is on when `H(i, j, 3) + 0.5 < share`. Its mirror line is turned by `spin * (H(i, j, 4) + 0.5) * 2 * pi`.
4. `fold`: the angle of the point round its centre is mirrored into the first half wedge of `2 * pi / n`, keeping
   its distance from the centre.
5. Each pixel reads the picture at the folded point, with `sensorium.warp.sample` and the mirrored edge, so a bright
   line at the frame's edge stays a line.
6. `cell_weight`: `on * smoothstep((d2 - d1) / 0.35)`, and 0 where `d2 - d1` is under 1e-6, so the weight is 0
   on the line between two cells and no seam shows.
7. `texture_gate`: with `g = log(L + 0.02)` of the relative luminance, the measure of texture is
   `T = box(abs(g - box(g, kf)), kc)`, the mean over a wider square of how far the light is from its mean over a
   small one (`kf` and `kc` are 0.004 and 0.03 of the height in pixels, at least 1). The gate is
   `smoothstep((T - 0.03) / 0.07)`, and the weight from it is `1 - texture * (1 - gate)`.
8. The outward weight is `1 - outward * q`, with `q` the stepped copies' place weight at 1: 1 at the centre, 0 on
   every edge.
9. `mix = solidity * cell weight * texture weight * outward weight`, and the result is `(1 - mix) * picture +
   mix * mirrored`. Where `mix` is 0 the pixel is the input's own value, not its round trip through linear light.

What it leaves out. Nothing here depends on time, so the cells sit still on the screen: a rosette is not held to a
surface while the camera moves (not built yet). Coming and going is a profile's wave on `solidity`
(`docs/PROFILES.md`, "Waves"). The cells are all one size and one shape, and each is a mirrored wedge and nothing
else (other patterns are not built yet). The Index's levels are not built as such. The effect does not set `flicker`.
The page draws it (WB-12). A second model watched it on a picture sliding slowly and found the
rosettes bloom, fold inside out and flash as foliage crosses the fixed centres ("Faults seen by a second model",
fault 1, the worst it listed).

Measured on 2026-12-02 on a shared four-core cloud machine (`docs/reports/FX-14.md` has the commands):

| What | Figure |
|---|---|
| One frame at the defaults with `solidity` 0.9, five runs, best to worst | 640 by 360: 0.14 to 0.17 seconds. 1920 by 1080: 1.69 to 1.76 seconds. |
| The part of the pixels in rows 0 to 140 of `synth.scene(640, 360)` (sky and sun) that change at `solidity` 0.9, over six seeds | At `texture` 1: 0.14 to 1.6 percent (the sun's edge is textured by this measure). At `texture` 0: 30 to 54 percent. |
| The same blobs picture at 640 by 360 and at 320 by 180, the larger result shrunk by two by two means against the smaller result, at `solidity` 1 and `texture` 0 | 0.054 levels of 255 on average. |
| 4 seconds of the `scene` sliding sideways at 24 frames a second through `tests/profiles/symmetry.json` at intensity 1, counted with `uv run sensorium flash` | the whole frame none; the most any block makes in one second 1.5 (the input clip alone: 1.0); within the limit. |

## Contrast

The tones of the picture are spread further apart about a middle tone, or drawn closer together. The Effect Index
has no entry about contrast (checked 2026-12-02: none of its visual entries is about it, and the brightness
alteration entry does not mention it), so the effect takes a plain name and is marked `index_entry = False`.

It is built to the first reference video's ketamine state, as the second model measured it from the files: the
picture darkens while its contrast rises, the spread of luminance going up by about 36 percent while the mean falls
by 22 to 25 percent (`docs/exchange/019-ketamine-3-beside-its-reference.reply.md`, section 3, item 1, and section 4,
item 1; `docs/exchange/020-ketamine-4-beside-its-reference.reply.md`, row 1 and section 4, item 1). Standing:
described by a second model, seen in video 1 only. `brightness-alteration` multiplies the light, which lowers the
spread as it darkens, so it cannot do this alone. Nobody has rated it.

| Parameter | Range | Default | What it does |
|---|---|---|---|
| `amount` (strength) | -1 to 1 | 0 | The slope of the curve at `pivot` is `2 ** amount`: at 1 the tones next to `pivot` are spread twice as far apart, at -1 half as far. |
| `pivot` | 0.2 to 0.8 | 0.5 | The sRGB-encoded value that the curve leaves where it is. |

How it works.

- Each channel's sRGB-encoded value `v`, 0 to 1, goes through one curve, `curve(v, amount, pivot)` in
  `sensorium/effects/contrast.py`. It works on the encoded values and not in linear light, because contrast is
  judged on lightness as it is seen.
- With `k = 2 ** amount - 1` and `bias(t) = t / (k * (1 - t) + 1)`, a value at or below `pivot` becomes
  `pivot * bias(v / pivot)`, and one above it `1 - (1 - pivot) * bias((1 - v) / (1 - pivot))`. The curve keeps 0,
  1 and `pivot` where they are, rises everywhere, stays in 0 to 1, and has the slope `2 ** amount` at `pivot` from
  both sides.
- Because the curve acts on each channel, raising the contrast also makes colours more vivid, and lowering it makes
  them greyer.
- At `amount` 0 the effect returns the very picture it was handed. It has no time of its own, so `flicker` is
  False: a profile's wave on `amount` is the only way it changes, and the render's own count of flashing holds that.

What it reaches on its own, measured on `docs/images/source.png` on 2026-12-02 (the spread is the standard
deviation, and the mean the mean, of the luminance of the sRGB-encoded values, weights 0.2126, 0.7152 and 0.0722;
`docs/reports/FX-16.md` has the whole table):

| `pivot` | `amount` | Spread | Mean |
|---|---|---|---|
| any | 0 | 0.194 | 0.290 |
| 0.5 | 1 | 0.225 (+16 percent) | 0.251 (-13 percent) |
| 0.45 | 1 | 0.231 (+19 percent) | 0.262 (-10 percent) |
| 0.5 | -1 | 0.162 (-16 percent) | 0.332 (+15 percent) |
| 0.8 | 1 | 0.182 (-6 percent) | 0.206 (-29 percent) |

So at the top of its range it raises the spread by 16 to 19 percent; the reference's 36 percent needs the darkening
of `brightness-alteration` beside it, in a profile, and no profile does that yet. With a high `pivot` most of this
photograph lies below it, so a rise of `amount` darkens it more than it spreads it.

Not built yet: contrast that differs across the picture (in the shadows only, or near edges), a curve that follows
the picture's own mean, and the page's version (the page says it does not have the effect yet).

## Visual acuity suppression

The effect is named after the Effect Index's entry,
[visual-acuity-suppression](https://effectindex.com/effects/visual-acuity-suppression): vision is blurred, as
through an out-of-focus lens, over the whole view or only parts of it. Standing of what the entry says: described.
The round blur over the whole frame was built by FX-01. FX-17 added three parameters, so that the blur can run along
one direction and cover only part of the frame. Standing of every range and default below: guessed. Nobody has
rated it.

| Parameter | Range | Default | What it does | Built to |
|---|---|---|---|---|
| `blur` (strength) | 0 to 0.05 | 0 | How much the picture is blurred. At 0.05 the standard deviation of the Gaussian along its long axis is 0.05 of the height. Below it the standard deviation is `spread(blur)`, which grows slowly at first and faster near the top (FX-38, below). | The entry (described). The bend is guessed. |
| `across` | 0 to 1 | 1 | The blur across `angle` as a part of the blur along it. At 1 the blur is round, as before FX-17. At 0 each point is smeared into a line along `angle`. | The first reference video's deliriant state, as the second model measured it from the file (`docs/exchange/026-a-first-deliriant-draft.reply.md`, sections 1 and 4): in each burst the picture smears straight up and down while thin sideways detail stays sharp, and the ratio of vertical to horizontal sharpness falls from 1.13 to 0.47. Seen in video 1 only. |
| `angle` | 0 to 180 | 90 | The direction of the blur's long axis, in degrees, with x running right and y running down, as `stepped-copies`' `angle`. 90 is up and down. 0 and 180 are the same direction. It changes nothing while `across` is 1. | The same (seen in video 1 only). |
| `place` | -1 to 1 | 0 | Where in the frame the blur shows. 0 is everywhere, 1 is the middle only and -1 is the outer part only. | The entry's "only parts of it" (described), with the frame's middle and its outer part as the only places. In the same video's sink the edges smear while the middle stays sharper until about 03:19 (reply 026, section 1; seen in video 1 only). |

How it works, in linear light, with `h` the frame's height.

- The standard deviation along `angle` is `spread(blur) * h` pixels, and across it `across` times that. Since FX-38,
  `spread(blur) = 0.05 * (exp(3.5 * blur / 0.05) - 1) / (exp(3.5) - 1)`, so that equal steps of `blur` make
  near-equal changes to the photograph (fault 6 of "Faults seen by a second model"). Before, it was `blur` itself. The weights of each
  pass are `gaussian_kernel` of its standard deviation, cut off at 4 standard deviations.
- At `blur` 0 the effect returns the very array it was handed.
- At `across` 1 and `place` 0 the effect takes the path it had before FX-17: one pass down and one across, with the
  border pixels repeated outward. A test holds its pixels to a copy of the old code, to the last bit, so every
  profile that uses the effect keeps its hashes.
- At an angle of exactly 0, 90 or 180 degrees the blur is the same two passes, each with its own standard deviation.
  At 90 the long one runs down, at 0 and 180 sideways.
- At any other angle it is two line passes, `blur_line(linear, weights, angle)`: the sum over `k` from `-r` to `r`
  of `w[|k|]` times the picture moved by `k` pixels along (cos, sin) of the angle, then the same at the angle plus
  90 degrees with the standard deviation across. A move by a part of a pixel is the mix of the four pixels around
  the moved point, by how close each is, as `sensorium.warp.sample` reads. The move is the same for every pixel, so
  it is four shifted slices of a picture padded by `r + 1` copies of its edge pixels. The sums are added in a fixed
  order with no library routine, so every machine gives the same pixels. At `across` 0 the pass across is skipped.
- The line passes spread a dot a little across the line, by under half a pixel at 45 degrees, because a move by a
  part of a pixel mixes four pixels. At 0 and 90 degrees they give the passes down and across to within 1e-9.
- `place` mixes the blurred picture with the input by the weight of `stepped-copies`, `place_weight` (see "Stepped
  copies"): `out = input + w * (blurred - input)`, in linear light. Where `w` is 0 the input's own numbers come back.
- The effect does not set `flicker`. A profile's wave on `angle` turns the blur. At `blur` 0.02 and `across` 0.15,
  with `angle` swinging over its whole range every 2 seconds, two seconds of the scene picture made no flash in any
  block. At `blur` 0.03 the worst block made 0.5 flashes a second, and at 0.05 it made 1.5: a turning blur can make
  a picture flash, and the render's own count holds that.

Measured on 2026-12-02 on a shared cloud machine (`docs/reports/FX-17.md` has the figures and the sheet):

| What | Figure |
|---|---|
| One frame of `synth.scene(960, 540)` at `blur` 0.02, five runs: `across` 1 (the path as before FX-17), and `across` 0.2 at `angle` 60 (the line passes) | `across` 1: 0.31 to 0.44 seconds (median of nine 0.41; the code before FX-17, taken in turn with it, 0.29 to 0.42, median 0.39; the same code path, so the gap is the machine's load). `across` 0.2 at `angle` 60: 1.96 to 2.51 seconds, about six times slower. |
| The ratio of vertical to horizontal sharpness of `docs/images/source.png` at `blur` 0.015 (luminance of the encoded values, reduced to 320 by 180, mean absolute step up and down over sideways; near reply 026's measure, not it to the letter) | The photograph 1.09. Round 1.75. `across` 0.15 at `angle` 90: 0.69. At 45: 1.31. Round at `place` -1: 1.22. `across` 0.15 at 90 and `place` -0.8: 0.84. The reference's bursts: 0.47 to 0.58. |

Not built yet: a blur that changes direction across the frame (along rays from the middle, say), a part of the frame
other than the middle or the outer part, the disc shape of a real out-of-focus lens, and the page's version of
`across`, `angle` and `place` (the page draws them since WB-24).

## Faults seen by a second model (2026-12-02)

On 2026-12-02 the second model rendered every built visual effect on the repository's photograph (960 by 540)
at intensities 0.25, 0.5 and 1, and on a 5-second slow slide at 24 frames a second, steady and with a rise of
3 seconds, then watched all 30 clips at 4 frames a second. Its reply is
`docs/exchange/012-each-built-effect-watched.reply.md`, with each effect's still frames described and every
figure's source. Each effect had one strength parameter curved from its default to the top of its range, and
every character parameter at its default, so these are the effects at their built defaults and not through any
profile.

Standing: figures marked measured are from the files by the second model (the mean absolute difference from
the unaltered picture on a scale of 0 to 1, the picture's mean luminance and its mean colourfulness, and the
flash counts). What is seen is "described by a second model", by eye. The orchestrator has opened none of the
renders and has not run the checks again, and nobody has rated any of this. The model's reading of whether an
effect agrees with its own text is its reading of the one-line summary that `uv run sensorium effects` prints
and of the parameter texts.

**Flashing: none.** All 30 clips pass `uv run sensorium flash` with no block over 3 flashes a second. The
worst block in any clip makes 1.5 a second (`magnification` with the rise, `nystagmus` steady and with the
rise), and the whole frame at most 0.5 (`brightness-alteration` and `visual-haze` with the rise). Measured.

### The faults, worst first

The model ranked them by how much they change what a watcher sees. The last column says what this project's
documents already said before the reply, where they said anything.

| # | Effect and strength | What is seen | Figure | What the documents already said |
|---|---|---|---|---|
| 1 | `symmetrical-texture-repetition`, strength 0.5 to 1, whole frame, all 5 seconds | The grid of cells is fixed to the screen. As the picture slides, bright and dark foliage crosses the fixed centres, and star-shaped rosettes bloom, fold inside out and pop in and out. Most plain in the upper left at 0.25 to 1.0 s and in the upper middle and right at 2.0 to 4.5 s | By eye at 4 frames a second. At strength 1 the rosettes are 0.12 to 0.16 of the height across. Mean difference from the source 0.033 on a still | The section "Symmetrical texture repetition" below says the cells sit still on the screen and a rosette is not held to a surface (not built yet). The one-line summary does not say so |
| 2 | `visual-haze`, strength 0.25 to 1, whole frame | Already a heavy milky fog at a quarter strength, and at full strength a flat grey with no scene. In the rise the fog rushes in during the first second and has taken nearly all detail by 2 s | Measured. At 0.25 (density 0.225) the mean colourfulness falls from 0.222 to 0.095, which is 57 percent, and the mean luminance rises from 0.289 to 0.450, which is 56 percent. At 1 (density 0.9) colourfulness is 0.009 and the mean luminance 0.675. The reply's reason: dark pixels near 0.05 in linear light are mixed with a veil of sRGB 0.7, which is near 0.45 in linear light | `visual-haze`'s `density` text says the share of every pixel that is veil, in linear light, and `lightness` 0.7 is its default. |
| 3 | `drifting`, strength 0.5 to 1, whole frame and all four borders | Above 0.5 the moss is lost in thick melted oil-paint blobs with pulled edges. The eddies stay fixed on the screen while the picture slides through them. The default `reach` of 1 carries the whole frame evenly | By eye. At 0.5 the amount and smear are 0.04 each (mean difference 0.067), at 1 they are 0.08 each (0.081). One render of 120 frames at strength 1 took about 7.5 minutes on a processor | The section "Drifting, the flowing kind" says that a `reach` of 1 is the whole frame at full strength and that smear 0.03 takes 60 seconds a frame at 1920 by 1080. The one-line summary says "more toward its edges", which the default does not do |
| 4 | Mirrored edge bands: `double-vision` 0.5 to 1 (left and right edges, 0.075 of the height each at 1); `stepped-copies` 0.5 to 1 (left edge, 0.10 to 0.20 of the height); `chromatic-aberration` 0.5 to 1 (all four borders); `nystagmus` at 1 (left edge, 0.03 of the height, before each snap) | Where a copy or a shift reads beyond the frame, the picture is mirrored back, so a folded strip shows along the border | By eye. `double-vision` at 1 is a split of 81 pixels. Mean differences at 0.5 and 1: `double-vision` 0.089 and 0.105, `stepped-copies` 0.039 and 0.046, `chromatic-aberration` 0.051 and 0.060 | All four read past the frame's edge by mirroring it, on purpose, so that a bright line at the edge stays a line (`edge="mirror"` in each effect's code; the sections of `drifting`, `nystagmus`, `stepped-copies` and `symmetrical-texture-repetition` say so). The reply's point is that the fold shows as a strip at large strengths. Mended in FX-38a: a read beyond the frame now drops out (`inside` in `sensorium/warp.py`) |
| 5 | `visual-noise`, strength 0.5 to 1, dark parts of the frame | Grain of equal size up and down is cut off at black but adds freely above it, so the shadows are lifted and the colour is washed out | Measured at strength 1 (amount 0.3): mean luminance up from 0.289 to 0.327, which is 13 percent, and mean colourfulness down from 0.222 to 0.169, which is 24 percent (measured with the grain before FL-03) | Not said. The effect's text gives the grain's spread in sRGB units and does not mention the cut-off. Mended in FX-38a: the grain is laid on in linear light with a mean change of 0 at every level |
| 6 | `visual-acuity-suppression`, strength 0.25 to 1, whole frame | A quarter of the range already removes all fine texture, and the top of the range leaves a smudge. The mean luminance rises at full strength | Measured. Blur 0.0125 of the height at a quarter strength (mean difference 0.066), 0.05 at full (0.101). Mean luminance 0.289 rises to 0.333 at full, which is 15 percent | The blur is in linear light, as its text says. The rise in the mean is not said |
| 7 | `brightness-alteration` at 1 (sunlit path and sky, from 2.0 s) and `colour-enhancement` at 0.5 to 1 (the brown leaf path, from 1.5 s) | At +2 stops the highlights go to flat white with harsh yellow-green clipped edges. At a vividness of 2 the tan leaf litter turns a loud rust-orange and the deep green moss moves much less | Measured: at +2 stops the mean difference is 0.202 and the colourfulness 0.359. At vividness 2 the colourfulness is 0.331 | `brightness-alteration` says it clips above white. Not said for the uneven shift of `colour-enhancement` |
| 8 | `magnification` with `--rise 3`, whole frame at 3.0 s | A brisk push-in stops with a jolt where the rise ends | By eye at 4 frames a second, with a zoom running to +50 percent over 3 seconds. Not measured | `docs/PROFILES.md`, "The rise", says the intensity follows `x * x * (3 - 2 * x)`, which has a rate of 0 at both ends, so no jolt is expected. Not reproduced in FX-38a: measured frame by frame from a render with `--rise 3`, the enlargement follows the formula within 0.00024 and its speed falls evenly to 0 at 3 s (`docs/reports/FX-38a.md`) |
| 9 | `tracers` on a still, and `nystagmus` on a still and with a rise | `tracers` changes nothing on a still, and on a slow uniform slide only softens it a little. `nystagmus` shows almost nothing on a still, because the displacement is 0 at the start of each beat, and with a rise it comes in growing pulses that fall back to 0 at each whole beat and not as a steady build | Measured. `tracers` mean difference 0.0000 on every still and 0.035 at full strength on the slide, a trail of about 0.01 of the height. `nystagmus` 0.0009, 0.0022 and 0.0048 at the three strengths on a still. In the rise the beats restart at 1.0, 2.0 and 3.0 s | The one-line text of `tracers` does not say it changes nothing on a still. FX-39 (2026-12-03) found it as built: nothing moves on a still, so there is no trail. The one-line text now says so (`tests/test_tracers.py`). The section "Nystagmus" says it is a motion effect and a beat is a slide that snaps back |

### How each effect rises over 3 seconds

The same clips with `--rise 3`, from nothing to full strength. "First seen" is when the effect became plain by
eye in the clips watched at 4 frames a second. The mean difference from the source is measured, and the plain
encoding difference of the video itself is about 0.012.

| Effect | First seen | How it rises |
|---|---|---|
| `brightness-alteration` | 0.5 to 0.75 s (0.015 at 0.5 s, 0.042 at 1 s) | Smooth. Highlights blow out from about 2.25 s |
| `chromatic-aberration` | 0.5 s (0.018), clear by 1 s (0.034) | Smooth, at the corners first |
| `colour-enhancement` | 0.5 to 0.75 s (0.017, then 0.026 at 1 s) | Smooth, warming the brown path |
| `colour-suppression` | 0.5 s (0.020), clear by 1 s (0.043) | Smooth, to dark greyscale at 3 s |
| `dark-edge` | 0.75 to 1 s (0.017 at 1 s) | Smooth and slow. Black corners by 2 to 3 s |
| `double-vision` | 0.25 s (0.018), a clear split at 0.5 s (0.045) | Smooth. The copies glide apart in opposite directions at about 0.05 of the height a second |
| `drifting` | 0.25 to 0.5 s (0.016 to 0.028) | Smooth. Thick liquid blobs past 1.5 s (0.058) |
| `magnification` | 0.25 s (0.052) | Smooth and fast, then the stop at 3 s (fault 8) |
| `nystagmus` | 0.75 to 1 s | Growing pulses, restarting to 0 at 1, 2 and 3 s. Plain on the second beat at 1.5 s (0.063) |
| `stepped-copies` | 0.5 s (0.023), clear by 1 s (0.031) | Smooth. Faint rightward ghosts first |
| `symmetrical-texture-repetition` | 1 to 1.25 s (0.017 at 1 s) | Smooth and slow. Flower stamps by 2 to 3 s |
| `tracers` | 1 to 1.25 s (0.016 at 1 s, 0.029 at 2 s) | Smooth and very faint, after the trail's buffer fills |
| `visual-acuity-suppression` | 0.25 to 0.5 s (0.031 at 0.5 s) | Smooth, but most of the blur is in the first second (0.056 at 1 s) |
| `visual-haze` | 0.25 s (0.036) | A rush, not an even rise: 0.204 at 0.75 to 1 s and 0.450 at 2.25 to 3 s |
| `visual-noise` | 0.5 s (0.020) | Smooth. Heavy static by 1.5 s (0.104) (measured with the grain before FL-03) |

### What this changes

- **Nothing has been changed because of it yet.** The one-line summaries live in the code and the tests pin
  them, so changing them is a change to the effects and needs an order. The reply proposes two, and they are
  quoted here as proposals only:
  - `symmetrical-texture-repetition`: rough textures are mirrored into rosettes round fixed points on the
    screen, so that textured surfaces that move across the frame swim and fold through the cells.
  - `drifting`: slow eddies, fixed to the screen, carry and smear the picture along curved strokes, evenly
    across the frame by default or only at its edges when `reach` is lowered.
- **Fault 1 matters most for the project's use.** A profile that sets the rosettes on moving footage will show
  it. The reference's own rosettes stay on surfaces at levels 1 and 2 (`docs/REFERENCES.md`, "What a second
  model saw in video 7"), and holding a pattern to a surface needs the picture's movement between frames,
  which is not built yet.
- **Faults 2, 5 and 6 are about strength ranges and what a mix is done in,** and they are the three where the
  strength curve a profile writes will meet them. A quarter of the range of `visual-haze` and of
  `visual-acuity-suppression` is already heavy. No profile has been tuned against this yet, and every strength in
  a profile is guessed in any case.
- **Fault 8 is not explained.** The rise eases in and out by its formula (`docs/PROFILES.md`, "The rise"), so
  the brake the second model saw at 3 seconds is either an effect of how the enlargement grows with its
  parameter, of the video's encoding, or of the eye at 4 frames a second. It would need a measure of the
  zoom's size frame by frame to settle. Nobody has made one.
- **Nothing in these 30 clips flashes over the limit,** which agrees with the tests named in `CLAUDE.md`. The
  clips are one picture sliding slowly and one seed, so they say little about other footage.

### Mended by FX-38b (2026-12-03)

Standing of every figure here: measured by the builder on `web/photo.png`, with the curves' bends and the knee
guessed. Nobody has rated any of it. `docs/reports/FX-38b.md` has the commands and the frames.

| Fault | What changed | On the photograph |
|---|---|---|
| 2, `visual-haze` | The veil's share is `0.9 * (exp(3.2 * density / 0.9) - 1) / (exp(3.2) - 1)`, not `density` itself. The top is where it was. | A quarter, a half and three quarters of the range take 28, 50 and 73 percent of the colourfulness the top takes (59, 78 and 90 before). |
| 6, `visual-acuity-suppression` | The standard deviation is `0.05 * (exp(3.5 * blur / 0.05) - 1) / (exp(3.5) - 1)` of the height, not `blur` itself. The top is where it was. | A quarter, a half and three quarters make 25, 59 and 78 percent of the mean change the top makes (69, 83 and 93 before). |
| 7, `brightness-alteration` | Above a gain of 1, a pixel whose brightest channel passes the knee `1 / sqrt(gain)` is scaled down so that channel climbs smoothly toward 1, all three channels by one number. | At +2 stops no pixel has a channel at 1 (18 percent did), and each keeps its colour. |
| 7, `colour-enhancement` | A colour spends at most `vividness / (1 + vividness)` of its room before a channel reaches 0 or 1, not all of it. | At vividness 2 the tan litter's chroma rises 1.64 times (1.95 before) and the moss's 1.07 (1.10). The moss has almost no room at its lightness, so the two still move unevenly. |

Every profile in `web/profiles/` and `tests/profiles/` that uses haze or blur had its curve rescaled so that its look
at intensities 0.5 and 1 moved by at most 1 level on the scene, the chart and the photograph. The drafts in
`docs/drafts/` were not rescaled, and their haze and blur are now lighter below the top of their curves. No profile was rescaled for fault 7: every profile that brightens or uses
`colour-enhancement` now has softer highlights or less vivid colour.

## How to add an effect

1. Pick the entry. If the Effect Index has none for what a reference shows, give the effect a plain name, set
   `index_entry = False` and put what it is built to in `built_to`. Otherwise the effect's `name` is the
   entry's slug, and its file is `sensorium/effects/<slug with
   underscores>.py`. `colour_enhancement.py` is the model.
2. Subclass `Effect`, decorate it with `@register`, and give it a one-sentence `summary` of what it does to the
   picture.
3. Give it parameters. Each says what raising it does to the picture. At least one is a strength parameter:
   with every strength parameter at its default, `apply` returns the frame unchanged.
4. Write anything that moves in seconds (`info.seconds`, `context.fps`), never in frames. A parameter that the
   effect multiplies by time (a period, a rate) is marked `steady=True`: a profile may put no wave on it, and a
   render that rises reads it at the render's own intensity. If such a number changed during a render, the
   effect would jump, and a slow change late in a clip would become a fast one, which could flash.
5. Take random numbers only from `context.rng`.
   An effect that moves pixels reads the picture with `sensorium.warp.sample`: for each pixel of the output,
   work out where in the input it comes from, starting from `sensorium.warp.grid`, and read there. Do the
   read in linear light (`sensorium/colour.py`) when the mix should be of light.
6. Keep earlier frames on the instance if the effect needs them. The renderer makes a new instance for each
   render.
7. Set `flicker = True` if it can make the picture flash.
8. `tests/test_effects.py` then checks the effect without being told about it. Add a test file of its own for
   the numbers behind its summary, and check each test by breaking the code it covers.
9. Render the test pictures before and after into `docs/reports/<order>/` for the look check.

### A prototype: an effect that lands in the page first (HK-02, 2026-12-03)

The steps above put the Python first, so an effect costs two implementations before anyone sees it. An effect may
land in the page alone, as a prototype. A prototype is not owed a Python port (the owner's word of 2026-12-04).

1. Write `web/effects/<name>.js` with `export const prototype = true;` and a default export that carries its own entry,
   because `web/effects.json` is written from the Python effects and has none: `{ name, prototype, title, summary,
   flicker, built_to, params: [{ name, low, high, default, does, strength, steady }], create }`. `create` is as in
   `web/README.md`, "Adding an effect". List the module in `web/effects/index.js` and its name in `web/prototypes.json`
   (a test holds the file equal to the modules that export the flag). The name follows the Effect Index as an effect's
   does; the rules for `index_entry` and `built_to` apply to its entry.
2. Its tests are the page's (`web/tests/prototypetools.mjs`, run by `web/tests/prototype.test.mjs` for every name in
   `web/prototypes.json`): unchanged at intensity 0, two renders of the same frame equal, and its flash counted on the
   test video at intensity 1 under the limit. Nothing is held to the Python, because there is none.
3. A profile may name it. The Python loader checks the entry's shape (standing, source, curves and waves) but cannot
   check the ranges of its parameters, which are the page's; `sensorium check` says `page only: NAME`, and
   `sensorium render` refuses the profile in one line naming the prototype. The tests that render every profile in
   Python skip such a profile and say so.
4. It is ported when the owner keeps its look: build the Python effect with its tests and hashes as the steps above
   say, write `web/effects.json` again, take the flag off the module and the name off `web/prototypes.json`, and add the
   comparison with the Python render to `web/tests/`. Until then every figure of it is guessed.
