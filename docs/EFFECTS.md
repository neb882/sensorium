# The effects

What the Effect Index says about each visual effect, which of them sensorium has built, and how to add one.
A statement about an Effect Index entry is "described": it says what the entry says. No effect here is matched or
rated. Nothing says a replication is plausible. That is for the owner or for raters (`docs/PIPELINE.md`, "The look
check"). The longer version this replaced, with build history and measurements, is
`docs/history/EFFECTS-2026-12-22.md`.

## Where this comes from

- The source is the Effect Index, <https://effectindex.com/effects>, read on 2026-12-01. Its list has 48 visual
  entries in five groups.
- A fact-finder read all 48 entries from saved copies of the pages and filled in the tables below. The orchestrator
  checked 11 of the 48 rows against the entry text and found no difference: tracers, double vision, visual acuity
  suppression, frame rate suppression, perspective distortion, visual disconnection, after images, external
  hallucination, visual strobing, peripheral information misinterpretation and visual haze. The other rows are the
  fact-finder's reading alone.
- The sentences in "what a person sees" are this project's own words, not the entries'.
- `sensorium/effects/effect_index.json` holds the 48 slugs, names and groups. A test holds every effect's name to
  that list.

Three things the pages say about themselves matter here.

| The page says | What follows for sensorium |
|---|---|
| Content is under CC BY-NC-SA 4.0 for non-commercial reuse with attribution. | No entry text is copied here. An effect links to its entry and describes it in our own words. Copied text would bring the licence's terms with it (`docs/PROGRESS.json`, `open_questions`). |
| Replication media is credited to its creator, and rights remain with the rightsholder. | Other artists' replications are linked, never committed. |
| The list is legacy content, and a new ontology is coming. | The names may be replaced. `effect_index.json` is dated so that a later read can be compared with it. |

The entries say which substances bring an effect on in words such as "mild", "moderate" and "heavy dosages".
sensorium does not carry those words into a profile. Intensity is a number from 0 to 1 with no dose behind it.

## What is built

Each effect below gives its standing and where it is drawn.

- **Python and page** means a Python effect in `sensorium/effects/` and a page module in `web/effects/`. The Python
  is the reference.
- **Page only** means a prototype, with no Python effect.
- **Standing** is "described" where the look was checked against a written description, and "guessed" where a figure
  was chosen by eye or by a second model. Every range and default is guessed.
- **A moving camera** matters only in the page. There `drifting` and `symmetrical-texture-repetition` stick to the
  scene, and they and `environmental-patterning` dim on a fast move and come back at rest (guessed, FX-55,
  `docs/page/sticking-to-the-scene.md`). The Python is the reference for these three on a still scene only. A rating
  set's side that names one of them is a side only the page draws (`docs/RATING.md`).

### `colour-enhancement`

[Index](https://effectindex.com/effects/colour-enhancement). Built, described. Python and page. Colours move away
from grey, and one near the most vivid the screen shows moves by less. `spare` (guessed) leaves a near-grey wall or
a pale sky as it is. Parameters: `vividness`, `spare`. Missing: the entry's brighter and "seemingly impossible"
colours.

### `colour-shifting`

[Index](https://effectindex.com/effects/colour-shifting). Built, guessed. Python and page. Colours of regions of
the picture turn round the loop of hues, each region its own way, with each pixel's light kept and greys still.
`tint` washes patches of stone, sand or pale wall with a hue of their own, `march` turns every hue steadily, and
`spare` eases that turn on highlights so a pale sky keeps its colour. Parameters: `amount`, `size`, `speed`, `tint`,
`march`, `spare`. Missing: a shift that follows things in the picture, and a choice of which hues take part.

### `colour-suppression`

[Index](https://effectindex.com/effects/colour-suppression). Built, described. Python and page. Colours move toward
the grey of their own luminance, up to black and white, and the picture can be darkened. Parameters: `greyness`,
`darkening`. Missing: nothing the entry describes.

### `brightness-alteration`

[Index](https://effectindex.com/effects/brightness-alteration). Built, described (the warmer or cooler light and
`spare` are guessed). Python and page. The picture brightens or dims, steadily or in slow swells. Above full light the
brightest parts roll off toward white and keep their colour. `spare` takes a brightening off the places that are bright
already, so that a dark room is lifted and a pale sky keeps its clouds. Parameters: `stops`, `swell`, `period`, `warmth`,
`spare`.
Missing: a change of contrast, and bursts at uneven times.

### Contrast (`contrast`)

No Index entry. Built, guessed, to a second model's measure of the first reference video's ketamine state. Python
and page. One curve on each channel spreads the tones apart about a middle tone or draws them together, so more
contrast also means more vivid colours. Parameters: `amount`, `pivot`. Missing: contrast that differs across the
picture, and a curve that follows the picture's own mean.

### `dark-edge`

No Index entry. Built, guessed. Python and page. The picture darkens toward its corners and the middle stays.
`smoke` breaks the edge into moving banks, `surge` grows its reach and back on a loop, and `spare` keeps the bottom
edge's middle clearer. Parameters: `darkness`, `reach`, `smoke`, `drift`, `surge`, `loop`, `spare`. Missing: a
tinted edge.

### `visual-haze`

[Index](https://effectindex.com/effects/visual-haze). Built, described (`patchy`, `rise` and `floor` are guessed).
Python and page. A veil of light or dark grey lies over the picture, weak at first and faster to thicken near the
top. `patchy` breaks it into banks of mist, `rise` moves them up or down, and `floor` keeps the veil low in the
frame. Parameters: `density`, `lightness`, `patchy`, `rise`, `floor`. Missing: haze that is thicker over far things.

### `visual-noise`

No Index entry of this name (the entries name it as the first level of `geometry`). Built, guessed. Python and
page. Fine grain covers the picture, new many times a second, grey or coloured. It does not lift the shadows, and
is fainter near black and white. Parameters: `amount`, `size` (capped at 0.005 of the height), `rate`, `colour`,
`patchy`. Missing: grain that is stronger in dark areas, and grain that swarms.

### `chromatic-aberration`

[Index](https://effectindex.com/effects/chromatic-aberration). Built, described (`clear`'s sizes are guessed).
Python and page. The red and the blue of the picture sit apart from the green, evenly or more toward the corners,
with an optional clear middle. Its lengths are parts of the picture's shorter side, so a picture taken upright is
fringed as the same picture taken wide. Parameters: `spread`, `outward`, `clear`, `angle`. Missing: fringes that follow edges,
and copies in other colours.

### `double-vision`

[Index](https://effectindex.com/effects/double-vision). Built, described. Python and page. The picture shows as two
copies held apart in any direction, equal or one fainter. A profile's waves make them drift together and apart.
Parameters: `separation`, `angle`, `balance`. Missing: sway of the effect's own.

### `visual-acuity-suppression`

[Index](https://effectindex.com/effects/visual-acuity-suppression). Built, described (the stretch and the placing are
guessed). Python and page. The frame is blurred by a Gaussian in linear light, round or stretched along one
direction, over the whole frame, its middle or its outer part. `blur` is a part of the picture's shorter side (FX-110), so that a
picture held upright is blurred as much as the same picture held wide. Parameters: `blur`, `across`, `angle`, `place`.
Missing: a blur that changes direction across the frame, other parts of the frame, and the disc shape of a real
out-of-focus lens.

### `visual-acuity-enhancement`

[Index](https://effectindex.com/effects/visual-acuity-enhancement). Built, guessed. Python and page. Edges and fine
detail are sharpened, so an edge gets a light rim on one side and a dark rim on the other. Parameters: `amount`,
`radius`, `place`. Missing: sharpening that leaves out the picture's noise, and control of the rim.

### `texture-liquidation`

[Index](https://effectindex.com/effects/texture-liquidation). Built, guessed. Python and page. Fine texture is
smoothed into flat patches like daubs of paint with clean edges (a Kuwahara filter). `adapt` keeps a dark scene from
going to plain blur. Parameters: `amount`, `radius`, `sharpness`, `adapt`. Missing: strokes that follow the
picture's edges, brush strokes, glossy highlights and dark outlines.

### `magnification`

[Index](https://effectindex.com/effects/magnification). Built, guessed. Python and page. The picture is enlarged
about its centre, evenly or more sideways than up and down, and the outer part is lost past the frame. The enlarged
picture is softer, since no detail is made up. Parameters: `zoom`, `widen`. Missing: new detail as the view closes
in, a movable centre, and a swell of its own (a profile's wave on `zoom` does that).

### Nystagmus (`nystagmus`)

No Index entry. Built, guessed, to clinical reports of nystagmus under phencyclidine and ketamine. Python and page.
The whole picture slides slowly one way and snaps back, again and again, with a short blur along the slide. The
sources give no size or speed for it, and the travel is a part of the fitted height (the largest 16 by 9 frame
inside the picture) so that it can be capped against flashing. Parameters: `speed`, `rate`, `direction`, `exposure`,
`unevenness`. Missing (not built yet):

- moving things that smear because the eye lags them;
- a gaze that will not hold still;
- a turn about the centre;
- a slow phase that starts fast and slows;
- beats at uneven times.

The figures the sources give are in `docs/research/eye-movements/figures-checked.md`.

### `drifting`

[Index](https://effectindex.com/effects/drifting). Built, guessed. Python and page. Small slow eddies carry the
picture along, more toward its edges by `reach` (the default covers the whole frame), and smear it into short
strokes. `breathe` turns the flow from a swirl toward swelling and pinching in place. The four lengths are parts of
the picture's shorter side, so an upright picture is carried no further than a wide one. Parameters: `amount`,
`smear`, `size`, `speed`, `reach`, `breathe`. Things that swell and melt as wholes are `melting`, in the page only.
Missing: the Index's morphing kind, strokes that follow the picture's edges, and drifting that grows with staring.

### `symmetrical-texture-repetition`

[Index](https://effectindex.com/effects/symmetrical-texture-repetition). Built, guessed. Python and page. Rough
textures are mirrored into rosettes, one in each cell of a loose grid, where the picture is textured and, if asked,
toward its edges. The cells are still on the screen in the Python. Parameters: `solidity`, `cell`, `folds`, `share`,
`scatter`, `spin`, `texture`, `outward`, `alike`. `alike` holds a cell back where the light round a place and the light
round the place it would mirror differ, so that no chip of pale wall or sky sticks to a dark thing. Missing: rosettes held
to a surface in depth, other cell shapes and patterns, and the Index's levels.

### `environmental-patterning`

[Index](https://effectindex.com/effects/environmental-patterning). Built, guessed. Python and page. Fine ridges run
along the level lines of the picture's lightness, so they follow edges and lit mounds, lighter along a ridge with a
faint pastel tint. `texture` keeps them to textured places, `ceiling` keeps a pale sky clear, and `adapt` lets a dark
scene keep them. Parameters: `depth`, `bands`, `radius`, `detail`, `speed`, `tint`, `texture`, `ceiling`, `adapt`.
Missing: other patterns (cells, scales, weaves), and ridges that keep their place when the light changes.

### `stepped-copies`

No Index entry. Built, to a second model's description of the first reference video (sizes by eye, guessed). Python
and page. The picture is followed by one to eight see-through copies of itself, stepped along a line or along rays
from the middle, with the copies weighted to the middle or the outer part and an optional clear middle. Parameters:
`reach`, `copies`, `angle`, `solidity`, `fade`, `place`, `rays`, `clear`. Missing: bursts of its own (a profile's wave
on `reach` does it), copies in any drawn shape, unequal steps and a tint.

### `tracers`

[Index](https://effectindex.com/effects/tracers). Built, described (separate copies and `soft` are guessed). Python
and page. Moving things leave a fading trail of their own colour, as a band or, with `copies`, as separate copies.
A still picture, and anything that does not move, comes back unchanged. Parameters: `opacity`, `persistence`,
`copies`, `gap`, `soft`. Missing: trails in another colour, and the smear of the whole view. What a moving camera
does to it has not been looked at.

### `scene-mirroring`

No Index entry. Built, guessed, to how three replication artists edit their videos. Python and page. One side of
the picture is shown again, mirrored, across an upright line, fading into the scene. A second mode, a kaleidoscope,
repeats one wedge of the frame round a centre. No page profile uses it, since the owner found the fold of the whole
scene unlike what is reported (`tests/test_profile.py`). Parameters: `amount`, `reach`, `centre`, `side`, `four`,
`kaleido`, `segments`, `angle`, `spin`, `kx`, `ky`, `core`. Missing: a leaning fold line, a fold that follows a
thing, and a kaleidoscope that finds what is in the scene.

### `recursion`

[Index](https://effectindex.com/effects/recursion). Built, guessed. Python and page. The scene repeats inside itself
as a tunnel of nested, turned, dimmer copies of the frame flowing inward. `feather` softens the copies' edges so no
rectangle shows. Parameters: `amount`, `copies`, `scale`, `turn`, `fade`, `pull`, `feather`, `x`, `y`. Missing:
repeating parts of the scene rather than the frame, and a hole that moves or follows something.

### `scenery-slicing`

[Index](https://effectindex.com/effects/scenery-slicing). Built, guessed. Python and page. The frame is cut by
parallel lines into slices that slide apart and back, and are cut afresh when whole again. `lag` shows each slice a
moment in the past. Parameters: `shift`, `slices`, `uneven`, `angle`, `cycle`, `lag`. Missing: the entry's spirals and
interlocking shapes, gaps between slices, cuts that follow things, and uneven cycles.

### `perspective-distortion`

[Index](https://effectindex.com/effects/perspective-distortion). Built, guessed. Python and page. The whole frame is
bent by one perspective: stretched about a level line, leaned, or made narrower at top than bottom. A profile's
waves make it breathe. Parameters: `stretch`, `anchor`, `lean`, `keystone`. Missing: the entry's larger, smaller,
nearer and farther for single things in the scene.

### `frame-rate-suppression`

[Index](https://effectindex.com/effects/frame-rate-suppression). Built, guessed. Python and page. Frames are held for
a set time and the ones between dropped, so vision stutters like stop-motion, and no brightness changes. Parameters:
`hold`, `uneven`. Missing: lag behind what is seen, and a freeze other than a long hold.

### `blinks`

No Index entry. Built, guessed, to the slow blinks of reference videos 1 and 5. Python and page. Now and then the
view closes to black and opens again, evenly or with two lids, never less than a second apart. The `closed` list of a
profile says what is seen behind the lids, drawn by the page only (`docs/PROFILES.md`, "Closed eyes"), and the drafts
have one. Parameters: `closed`, `every`, `uneven`, `close`, `shut`, `lids`. Missing: a picture that comes back soft,
doubling that widens after a blink, and curved eyelids.

### `jolts`

No Index entry. Built, guessed. Python and page. Now and then the whole picture is knocked in one direction and
settles back in a damped swing. Parameters: `size`, `every`, `uneven`, `settle`. Missing: many small jitters, a turn or
tilt, a blur along the knock, and a knock that follows a sound or a blink.

### `external-hallucination`

[Index](https://effectindex.com/effects/external-hallucination). Its first level only, built, guessed. Python and
page. Soft dark smudges bloom in bursts, drift and fade. `feather` widens their edges into a smoky halo. Parameters:
`darkness`, `count`, `size`, `every`, `life`, `drift`, `spread`, `feather`. Missing: shapes with a form (faces and
figures need the owner's word), lighter or coloured shapes, shapes at the edge of the eye, and uneven bursts. The
page's `apparitions` draws figures.

### `visual-disconnection`

[Index](https://effectindex.com/effects/visual-disconnection). Built, guessed. Python and page. The whole picture is
drawn back toward the middle of the frame into a window with a grey void round it, as if watched on a far screen,
with optional rounding, soft rim and flattened contrast. It does not move by itself. Parameters: `distance`, `void`,
`soft`, `round`, `dim`. Missing: the felt distance, sight cut off so that open or closed eyes cannot be told, the
void's shapes, and the blur and double vision the entry names (other effects).

## Built in the page only

These are prototypes (`web/prototypes.json`). Each is guessed, and none has a Python effect.

### `geometry`

[Index](https://effectindex.com/effects/geometry). Page only, built, guessed, to the DMT references (videos 1, 10 and
17). Symmetrical geometry fills the frame, drawn about a centre as a tunnel (honeycomb, rings and ribs, spiral or
cobweb) lit by the scene's coarse light, its travel and turn slowed so that no point swings more than 1.5 times a
second. At the top it adds a white field, a wheel of nested pods, a being, a hall, a chamber with depth and, with
`space`, a three-dimensional fractal space the view flies through. The space is one of nine kinds of place (hall, eyes,
cavern, star, flower, rose, portal, passage, plain), dealt from the seed. The flight winds, tips into its bends and gathers
and loses speed, except in the eyes, where it is straight and level (FX-87; guessed). Above a `restyle` of 1.7 the space changes
its colours and its drawing whole (filled, outlined, two colours, panes) with each change of look. Every look has a second and a
third colour beside its own, on whole pods and walls and in the depths, so that no place is of one hue; the colours are those of the version's own world from
the level the space opens at (FX-112; guessed); what is laid of the
scene on the walls keeps its own colours (FX-98; guessed), though in the DMT draft cells have covered the scene by then and a little of its
light is all that is left. Where one place gives way to the next by a flare or a fall to black, the drawing stays in sight, in yellow
and white or as its brightest lines (FX-111; guessed). The gold world takes its look's colours from a `restyle` of 1, whole at 1.7.
A wall that the folds leave wide carries rings within rings with smaller ones in their middles, and so does the haze the
way ends in; they swell and slide, and finer ones come in as the wall nears (FX-103; guessed, rated by nobody). Neither
the scene on a wall nor the light on it is finer than a pixel: the scene is laid soft, and as its mean colour where its copies are small, and the
light on finer folds is their mean; lines and bands can still be finer (FX-113; guessed). With
`beings`, in that share of the stays somebody made of the place's own matter swells out of the depth, opens its eyes,
looks aside and then at the viewer, blinks, turns from one face into another, shuts its eyes and goes back in (FX-102;
guessed, rated by nobody). With `visits` and `places` the seed chooses a
series of places in worlds of colour, and the being, the wheel, the space, the changes of place and `burst` flash,
not held to that limit. Main parameters: `amount`, `takeover`, `form`, `folds`,
`scale`, `inward`, `turn`, `glow`, `hue`, `edge`, `bloom`, `neon`, `wheel`, `face`, `nest`, `morph`, `restyle`,
`fine`, `visits`, `places`, `hall`, `rooms`, `space`, `painted`, `beings`, `iris` (`docs/page/prototypes.md`, the `geometry`
row; a profile's `hears` can make its light follow the sound, `docs/PROFILES.md`, "Hearing the sound": through
`shine` for the wheel, the being, the chamber and the space, through `glow` for the tunnel's lines and dots).
Missing: the entry's levels other than full-frame geometry of fixed families, and geometry that follows the scene's
surfaces.

### `closed-forms`

[Index](https://effectindex.com/effects/geometry). Page only, built, guessed, to a second model's descriptions of
eyes-closed clips (`docs/REFERENCES.md`, "Behind closed eyes"). It is a second effect under the entry for geometry, made
for the `closed` lists of the psilocybin and LSD drafts: flat patterns that fill the view with colour from edge to edge.
`amount` brings in dim mottled clouds, then forms that gather and part, then a whole field of them, then depth, fine
detail and a faster layer in front. `round` is the look: soft petals with eyes, round cells with rings of seeds, tiles with
round openings and vines at 1, crisp feathers, stars and thin straight straps that interlock at 0. The seed picks among six arrangements (a mandala, tiles, arches, which close into rings at 1, a vortex, a fan, a
weave), and one grows out of another every 15 seconds. Missing: forms that follow the scene, and depth beyond flat
layers. The afterimage of the scene that the psilocybin clip opens with is `after-images`, below.

### `after-images`

[Index](https://effectindex.com/effects/after-images). Page only, built, guessed. The entry, read on 2026-12-25, is about things staying in
view once they are gone, and one case it names is the surroundings, which stay for some seconds after the eyes are shut and then
fade. That case is built, and no other. As the lids come down, the view that was on show stays behind them for a moment, in large soft
shapes that blur as they go: the window, the chair, the line of the hill. It is dark where the view was bright and less dark
where it was dark, and its hues are turned. Under it is the dim light that comes through the lids. What the
profile shows behind closed eyes then grows out of it, in the dark parts first and in the window or the sky last. The entry says
nothing of the light or the colours. The turned light is ours, from what anyone sees who shuts their eyes on a bright window. The
plum, dark crimson and indigo, and the way it melts into the forms, are taken from one maker's psilocybin clip as a second model
describes it (`docs/exchange/041`, Part F). `red` is how much of the crimson there is: at 0 the picture is a dim plum grey.
It is for a profile's `closed.effects`, last in the list, and three drafts have it: psilocybin, LSD, and ketamine at half
strength with `red` at 0. The DMT draft and the deliriant draft do not (`docs/reports/FX-101.md`). Parameters: `amount`, `glow`,
`red`, `stays`, `melt`, `parts`. Missing: after-images with the eyes open, where a lamp leaves a dark ghost as the view moves;
lids that glow with the light of a video all through a long spell; and a dazzle as the eyes open.

### `transformations`

[Index](https://effectindex.com/effects/transformations). Page only, built, guessed, to the DMT state of video 1. The
scene's surfaces are redrawn into crawling coloured veins along its edges, a fine net of cells over textured places,
and eyes that grow in its dark gaps, each gap redrawn as an almond eye made of the scene's own pixels, with
sharpening under them. Parameters: `veins`, `eyes`, `sharpen`, `mesh`, `cell`, `width`, `crawl`, `size`, `count`,
`grow`, `hue`. Missing: things morphing into other things, eyes that follow movement or blink.

### `peripheral-information-misinterpretation`

[Index](https://effectindex.com/effects/peripheral-information-misinterpretation). Page only, built, guessed. Now and
then a dark thing near the edge of the view is taken for a head and shoulders or a spider for a few seconds, then
turns back. The scene shows through and the middle of the view is never touched. Parameters: `amount`, `clear`,
`every`, `hold`, `snap`, `legs`, `ground`, `margin`, `thick`, `sharp`. Missing: shapes taken from the thing's own
outline, and a misreading that ends when looked at.

### `projections`

No Index entry (the kind of `external-hallucination` that stays). Page only, built, guessed, to the deliriant rooms of
videos 2 and 4. Up to three flat pages with made-up writing, diagrams or dim plates sit on the walls, moving, turning
and growing with the scene, with a faint line drawing of a head and a row of pale wire carts on the floor. A page or the
drawing whose place is too rough, as a hillside, moss or a curtain is, is not drawn (FX-105, the limit guessed). Smooth ground that is no wall, as a clear
sky, an even road or the back of a chair can be, may still get one. Parameters:
`panels`, `drawing`, `frames`, `solid`, `lean`, `scroll`, `paper`. With `paper`, as the deliriant draft has it, a page is
a solid sheet of paper on a bare piece of wall, lit as the wall is and with its shadow, and says something else after each
blink. Where no wall is bare there is none. It goes at a cut, and on the way down it goes at a blink or thins out (FX-109, guessed). Missing: pages that follow a wall's real angle or a camera
that walks forward, a moving drawing, content that matches the scene, and a way to tell an evenly grey sky from a wall.

### `adrift`

Built to [visual disconnection](https://effectindex.com/effects/visual-disconnection), with a plain name, as `receding` is.
Page only, built, guessed (FX-96); what it holds, a dark without an end, dim clouds and great shapes, is described there and on
PsychonautWiki's page of the same name. The dark closes in from the frame's edges, evenly at first and torn as it closes (FX-110), and then the scene grows smaller and hangs
in it, turning slowly, seen through an uneven round opening that dissolves at its edge. Very large dim clouds drift behind, and
enormous blurred pillars, slabs, rings and stairs pass by, lit on the side that faces the scene and black on the other, with one
more of them near the top. The ketamine draft shows it
in about a third of its versions, in place of the hall, and sets `shapes` to 0, so none of the great shapes is there (DR-24,
guessed). Parameters: `distance`, `drift`, `clouds`, `shapes`, `soft`. Missing: a
drift that turns right round, and shapes seen from more than one side.

### `hanging-lights`

Built to [visual disconnection](https://effectindex.com/effects/visual-disconnection), with a plain name, as `receding` is.
Page only, built, guessed (FX-104), to a second model's description of three replications by one maker
(`docs/exchange/047-what-follows-the-sound-low-levels-and-dissociatives.reply.md`, part D). The scene stays where it is and at
its full size. It is seen two and three times over, and then everything but its lights sinks into black. A light is what stands
out from its own picture. A small one, a bulb, keeps its soft edge and is there three times, with thin wavy lines of its own
colour that drift slowly off it. A large one, a window or a sky, keeps its true edge and faintly lights what is beside it. What
stands before it is seen dark against it and doubled, its second and third picture dissolve before their edges, and it has hardly
any lines. The ketamine draft shows it in about a third of its versions.

Under a large sky that left flat black (DR-21, page only, built, guessed: no source shows this place outdoors). Where one bright light
holds the top of the frame and nearly nothing else is lit, two things are added. With `under` the ground keeps a few small lights of
its own, apart from one another: what stands out from the ground round it, dim, each seen two or three times, with no lines. With
`falls` thin wavy lines in the sky's own light leave the skyline, lean each its own way, sink and are gone after about 0.4 of the
height. With either all of the sky stays, a darker side of it too. A dim wall that reaches the top of the frame is not taken for a sky,
and neither is a dusk that is as dim.

Parameters: `split`, `solid`, `dark`, `lights`, `trails`, `float`, `mute`, `under`, `falls`. Missing: two pictures that drift against each other as two eyes' do, and a blur along the radius.

### `apparitions`

A plain name; it draws things of [external hallucination](https://effectindex.com/effects/external-hallucination).
Page only, built, sizes and times described by a second model, the rest guessed (FX-40). Dark standing figures,
small figures walking away, pale spiders and darting insects come and go in the dark parts of the frame and keep
their places in the room when the camera moves. With `stir`, `cross` and `scuttle` figures move, walk across the
room and spiders run, and `against` stands figures before walls, windows and skylines. With `people` (FX-90) the
standing figures give way to people in clothes, near and cut off by the lower edge of the frame, who come out of haze
over 2 to 4 seconds; with `cross` some walk from one edge of the frame to the other instead, and may stop on the way. None
turns to the viewer. They are pictures of three-dimensional figures set in the light of the room (FX-93): the share
`ordinary` of them everyday men and women, the others the same people in deep shade, nearly black and with no face. Where the
profile's `blinks` shut the view fully, one who stands comes and goes while the lids are shut, if they are near that moment, and
otherwise within a third of a second. `people` says how many of them come and not how solid they are: whoever is there is
whole, and as it moves each comes or goes in 0.3 seconds (FX-105, the owner's word that these look like reality; the seconds are
guessed). Of two over one another the nearer hides the other. One who walks is drawn from 24 pictures a stride and what lies between them. The eyes of all who stand or walk in one version are on about one line, and they stand where
the head is told from what is behind it. That both kinds are seen, and that people are gone on a second look, is described
(`docs/research/people-who-are-not-there.md`); their height on show is described by a second model; how many of each, how they are
lit, their clothes, times and places are guessed. With `things` (FX-99) an ordinary chair that nobody put there stands to one side,
near and cut off by the lower edge, in the light of the room and behind the people. It comes and goes only while the lids are fully shut,
after about a third of the blinks at 1 (guessed), and where the blinks do not shut the view there is none, nor in a frame narrower than it is high (DR-25). That such things are told as
solid, of natural size and simply there is described (`docs/research/things-that-are-not-there.md`).
Parameters: `figures`, `walkers`, `spiders`, `insects`, `people`, `ordinary`, `busy`, `blur`, `dark`, `stir`, `cross`, `scuttle`,
`against`, `things`. Missing: faces, somebody the viewer knows, people who talk or do something, following a camera that walks forward,
people who stand behind the furniture, and a thing whose feet are seen with the eyes open: the page does not know where a floor is.

### `internal-hallucination`

[Index](https://effectindex.com/effects/internal-hallucination). Page only, built, guessed (FX-91), to the owner's word of
2026-12-24: a waking dream, vivid and like real life, dreamlike and disorienting, and not as a horror film is. It is made for
a profile's `closed` list. The whole frame is one lit place with somebody in it who is not there and one thing that is not
right: the place is the other way round, a thing in it is there twice beside itself, one part is far too large, or the light comes from the
other side. The first time the eyes close it is the viewer's own scene. After 2 to 3 seconds it becomes another place:
the view goes past something near, dark and out of focus, and the next place is behind it (DR-25, guessed). That is a door frame, or a tree trunk from the street, the
shop or a scene of the viewer's own that is lit as outdoors. It takes 2 seconds in a blink, so that it is over before the lids open, and 3 where the button shut the eyes. No part
of the frame is of both places, and nobody is seen through. Its side, width and darkness are the version's own. The other places are eight photographs of ordinary
places. A page may hang in one, with marks that only look like writing. Six times in seven the person is an everyday man or woman in the
light of the place, standing, walking or, in the living room, seated (FX-93, DR-29, guessed), and otherwise somebody in deep shade. With `things` (FX-99) that share
of the places that show a floor have an ordinary thing in them that does not belong there, a chair, rubber boots, a potted plant or a rat, one at a
time, on the floor with its shadow and clear of the person (guessed). Parameters: `amount`, `things`. Missing: a thing in the kitchen, the waiting
room, the shop or the viewer's own scene, faces, people who
do something, people behind the furniture, a place that is not one of the eight, and a view that walks.

### `corridor`

No Index entry. Page only, built, guessed, to a second model's description of an eyes-closed dissociative clip. The view
glides through a dark place without an end, among heavy slabs and pillars, some leaning and some hanging, with black
between them. A dim light goes with the view and others wait along the way. Grooves, worn edges and grain show where the
light grazes them, and the stones throw shadows on one another. By version it is a row of slabs, a field of pillars or a
stair going down (FX-89). Parameters: `amount`, `speed`, `scale`, `carve`, `fog`, `roll`, `tint`, `light`. Missing: round
pillars, broken outlines, a slab that shatters into tiles, and a way that turns or branches.

### `insects`

No Index entry. Page only, built, guessed, to what people tell of spiders and insects that are not there
(`docs/research/things-that-are-not-there.md`). A house spider, a ground beetle or a cockroach, a solid body in the picture's
own light with a shadow on the wall, sits on a calm surface for seconds, runs a short way and sits again. It comes as a small
soft dark mark that turns out to have legs, and goes as a mark again, in a run, or behind a blink. Up to an `amount` of 0.5
there is at most one, and up to three at 1. None stands on cluttered ground or where it would not show, and where a
picture has no calm surface nothing is drawn. A sky is left out where it is told from a wall: by being lighter than rough
ground under it, by paling toward the horizon, or by cool grey clouds. In eleven versions each on thirteen pictures with a
sky none stood on twelve of them; a sky of one even grey is taken for a wall. They keep their places as the camera moves. Parameters: `amount`, `size`.
Missing: one that walks round a corner or behind a thing, wings and flight, and the feeling of them on the skin.

### `swarm`

No Index entry. Page only, built, guessed. Small dark insects, up to about four hundred, pour out of dark places, run
over the surfaces in a file and in strays, and are gone, again and again. They keep to the surface as the camera
moves. Parameters: `amount`, `size`, `speed`, `every`, `shine`, `dark`. Missing: insects that follow edges and go
round corners, and the feeling of them on the skin.

### `shards`

No Index entry. Page only, built, guessed, to a second model's description of an eyes-closed clip its maker calls DMT
(`docs/REFERENCES.md`, "Behind closed eyes"). Hard-edged splinters with lit facets stream outward from a dark oval, growing
and speeding up as they come, with the colours parted at their edges and black between them. `fill` takes them from a few
thin splinters to wide cut plates with small patterns on them, which overlap and fill the view round a small bright
opening. By version it is a round stream, a fan from one side, a twisted stream or a stream of 6, 8 or 10 mirrored arms.
Parameters: `amount`, `fill`, `pace`. Missing: shards that tumble, light that moves over them, and an oval that wanders.

### `receding`

Built to [visual disconnection](https://effectindex.com/effects/visual-disconnection), with a plain name. Page only,
built, guessed. The scene draws away to the far end of a long dark hall and is its only light, glowing on the walls
and a wet floor, with rows of columns sliding past toward it. The scene keeps its size up to a `distance` of about 0.11,
while the walls come in from outside the frame, so no edge of it is seen twice; its light on the hall is near grey (DR-16).
The view tilts and drifts slowly, in a way that hangs on the seed, so each version has its own (FX-110). `ribs` 0 is a bare
vault with no columns. With shallow columns or none the floor mirrors only what stands upright. The ketamine draft has three halls of it.
Parameters: `distance`, `walls`, `ribs`, `pace`, `sway`, `round`, `soft`. Missing: walls that turn or branch. Another place is `adrift`.

### `tunnel`

No Index entry. Page only, built, guessed, to reported accounts of a tunnel on the way into a DMT breakthrough. The
scene is bent onto the walls of a round tunnel that the view flies down, turning and darkening toward the far end.
Parameters: `bend`, `speed`, `turn`, `far`, `end`, `x`, `y`. Missing: sources, and walls that follow the scene's depth.

### `surface-relief`

Nearest entry [environmental patterning](https://effectindex.com/effects/environmental-patterning), with a plain name.
Page only, built, guessed. Rounded ridges run with the grain of each surface, wind into whorls where there is none,
travel slowly and are lit as a relief in the scene's colours. `dye` turns whole ridges deep colours that cycle, and
`tint` draws a thin coloured line beside each ridge. `corners` makes the ridges straight runs that keep to six directions and
turn at sharp corners: nests of hexagons and diamonds, of which the one whose sides lie along a surface's grain takes the place, eyes with
straight lids, and one line of cyan, magenta, violet or gold on each crest (described of reference video 19). It sticks to the scene and dims a little on a fast move. `swell`
lets each patch of the scene sink to nearly plain and rise again in its own time, one rise and fall every `breath`
seconds. `gaze` closes some whorls into eyes made of the surface's own ridges and light: two lids, a dark middle with a
paler ring, a small light. They open slowly, look about, now and then blink, and close back into a coil. `skyline`
keeps the ridges, round or straight, clear of a sky: they fade over the last ridge before it, and so off a bare stem that stands before
one, so that the skyline stays one line. A sky here is a plain place at least 1.55 times as light as the ground, or 1.15 times
where it is blue: a pale wall keeps its ridges, and a grey sky over snow or in mist has no fade before it. A plain sky
takes no ridges, in any light, between trees, and over snow or pale ground. Where a wall and a sky cannot be told apart the
place is left clean, since a sky full of coils is seen at once.
A pale wall in a room carries the ridges (DR-26, guessed from one set of pictures). Whether the frame is a room is one sum of
signs, so that a frame which lacks one can still be told (`web/lib/frame.js`). For a sky: the plain part of the top edge is
about the lightest thing in the frame, and it is cool. For a room: what is as light as that edge runs on down into the lower
half, or the light plain places differ in colour along a row, as under a lamp and by a window. A frame with no plain top
edge, or over ground as rough as moss, is no room. In a room the ridges fade from a lightness of 0.84 to 0.92 whatever a
lower `ceiling` says, or from 0.93 to 0.99 where much of the frame is as white as a lamp. They are as strong on a white wall
as on a mid-grey one and stay clear of the outlines of pale things such as a white door. Outdoors they make the surface more vivid.
In a room they do so only as far as the grey of `tint` takes colour away, as for LSD, and where whole ridges are dyed (`dye`, as for
DMT), whose surface has lost its own colour. The guess is made once a frame, for the ridges and the tiles together, from the frame
as it came in. In a video it goes half of its way in half a second, so that a lamp or a rail that crosses the top edge does not take the
pattern of a whole wall away at once (`web/lib/room.js`). A window with a sky in it is told by being cooler than the
wall and light, and not low in the frame. It keeps `ceiling` and takes 0.3 of the pattern (`web/lib/walls.js`). What it gets
wrong: a large window behind a sheer curtain and a wide window with a grey sky take the pattern, blue-grey daylight on a
small part of a warm wall is taken for a window, and an evenly lit room without colour is taken for outdoors and its wall
stays clean. `lead` keeps the straight ridges to patches of their own and
leaves the others to the tiles of `surface-geometry`, which has the same parameter: both read one field of patches
(`web/lib/lead.js`), so that at 1 no place has both. Round ridges do not heed it. No nest of straight
ridges turns with the grain, so that it holds still as the camera moves. `lead` does not fall back with a move, as what `settle` holds does.
Parameters: `amount`, `size`, `whorls`, `corners`, `paint`, `tint`, `dye`, `speed`, `texture`, `ceiling`, `swell`,
`breath`, `gaze`, `skyline`, `adapt`, `lead`. Missing: ridges that follow a surface's depth.

### `surface-geometry`

[Index](https://effectindex.com/effects/geometry), the same entry as `geometry`, drawn another way: `geometry` hangs before
the scene, and this is inlaid in it. Page only, built, guessed. Tiles of stars, diamonds and hexagons lie in patches on the
surfaces of the scene. Each tile is a lighter, darker or slightly more vivid tone of the surface's own colour, and the
surface's texture runs on under it. The groove between two tiles has a lit and a shaded edge; grooves pass over and under
each other. Every figure is whole, and small whole stars stand at a patch's edge where a tile would be cut. Each patch slowly
turns from stars to crosses and swells, and now and then a front crosses it, behind which it has another tiling. A patch
grows out from its middle as `amount` rises, so that the figures that stand are joined at any `amount`, and all stand at 1.
Plain places take less than textured ones, green foliage about as much as stone, and a sky none. In a room pale walls take tiles, and a window
with a sky in it and the outlines of pale things do not, by the one guess that `surface-relief` has too (DR-26). `tint` lays cyan, magenta,
violet and gold in the grooves. `lift` carries one large pattern of 6 to 12 folds in from the frame's edges, over the air
too; its lines change at once where `lead` passes 0.15, and no draft sets it. `lead` keeps the tiles to patches of their own and leaves the others to the straight ridges of `surface-relief`. The tiles then keep a turn of
their own and do not lie along a surface's grain, so that no patch fades and leaves its place bare. From `lead` 0.15 up they run on
to the border of their patch and are cut there, where the next patch's begin, so that no bare strip stands between the two. From there up the lines
are what is seen (DR-27, guessed): the tiles are 1.8 times as wide, every star is pointed, and a line runs on over its crossings, is lit on dark ground and
pressed in on light ground, and evens out the grain it crosses. A figure comes nearer to a front that crosses its patch, and the front cuts its rim. On rough ground such as moss a line takes on most of the colour it crosses. It sticks to
the scene and dims a little on a fast move. Parameters: `amount`, `size`, `line`, `depth`, `tone`, `edge`,
`tint`, `speed`, `texture`, `ceiling`, `adapt`, `lift`, `lead`. Missing: patterns that follow a surface's depth, and a way to tell the
wall of an evenly lit room without colour from a sky.

### `climbing-figures`

No Index entry. Page only, built, guessed, to a second model's description of "That moment when forest start to turn into
DMT hyperspace" by Symmetric Vision (`docs/exchange/047`, part E.1). Columns of stepped figures in saturated colours climb
what stands upright in the scene: trunks, posts, curtains, the sides of a frame. They come first at the foot and climb as
`amount` rises, and more things carry them. Each lies along its thing, bends round it, is cut into it and takes its shading
and its texture. A band of light passes along each thing every 5 to 8 seconds. `spill` lets some come loose, float off beside
their thing and go out. The drawings are this project's own, made by script from the seed; a version uses three or four. It
sticks to the scene. Where nothing stands upright the longest edges carry them, and on a plain picture a few faint columns
stand free. Parameters: `amount`, `size`, `spill`, `speed`. Missing: figures as wide as a trunk wider than 0.12 of the
height, which carries a narrow column down one side; figures over the ground; and the smear of the wood behind them.

### `colour-cells`

No Index entry. Page only, built, guessed, to 49 to 54 seconds of the longer Symmetric Vision DMT replication
(`docs/REFERENCES.md`, "A second, longer Symmetric Vision DMT replication"), as the main session described it from frames.
Small cells of every colour grow over the scene as `cover` rises, each from a point, patch by patch: first over what is busy,
such as leaves, stones and folds, and last over plain walls and the sky. From 0.85 they are all there is, and above it their
light swells. A cell has one saturated colour, a brighter middle and a thin, faint line, paler than the cell, along one side. Its light is
the scene's coarse light, so the scene's large masses can still be read at 1. Cells of three reaches are mixed: the median is
0.010 of the height across, and nine in ten are from 0.0035 to 0.022. Neighbours share a hue in patches of some twenty, one cell in five is of a far hue, and the hues
travel through the scene and go round once in 6 seconds. With `live` the cells swell and shrink by about a fifth of their area, and a few part in two and close
again. It sticks to the scene; as the scene grows by a factor of 1.6, finer cells grow over the ones before. Parameters:
`cover`, `size`, `live`, `speed`. Missing: cells that lie flatter and smaller toward the horizon, since nothing here tells the
lie of the ground cheaply.

### `long-shadows`

No Index entry. Page only, built, guessed, to what viewers of deliriant replications call true to what they saw
(`docs/research/outside-searches/gemini-chat.md`). One dark shadow slowly reaches out from a place, holds, draws back
and rests, then another does, and nothing is brightened. Parameters: `amount`, `reach`, `grow`, `room`, `dark`.
Missing: timing from the works, and shadows that follow what casts them.

### `melting`

[Index](https://effectindex.com/effects/drifting), whose entry `drifting` counts breathing and melting among its kinds.
Page only, built, guessed. Whole things in the picture swell and shrink about their own middles, each in its own time,
and slump downward like warm wax, while the wall, sky or ground behind them stands still. A thing is a place enclosed by
edges whose colour is not that of what lies open beside or above it. Where a thing draws back, the surface beside it
stretches over the gap. It goes with the scene. Parameters: `swell`, `sag`, `size`, `drips`, `speed`. Missing: a true
knowledge of what is a thing (a path between banks of moss is taken for one), things larger than `size`, and morphing.

### `object-alteration`

[Index](https://effectindex.com/effects/object-alteration). Page only, built, guessed. While a blink fully shuts the
view, a few squares of the scene are tilted, stretched or moved, so a thing hangs crooked when the eyes open. Nothing
moves while they are open, and a profile needs full blinks for it to act. The change runs out over a wide ring round the
thing and is held small enough that the picture never folds there (FX-109). Parameters: `amount`, `tilt`, `stretch`,
`shift`, `patches`, `keep`, `least`, `smallest`, `largest`, `whole`, `apart`. `apart` is the least a square must stand apart
from what is round it: where none does, as on an open hillside, the blink changes nothing (DR-22). Missing: a patch that takes the shape of a thing. Until then what stands
round a thing bends with it.

### `twitches`

No Index entry. Page only, built, guessed. Now and then a small patch where the scene's light changes most jumps a
little way for a tenth of a second and comes back. Parameters: `amount`, `every`, `size`, `hold`, `far`. Missing:
timing from the works, and a patch that takes the shape of a thing.

Every other entry is not built yet.

## The brief's first list, checked against the entries

`docs/history/BRIEF-2026-12-01.md`, section 5, listed candidate effects by memory. This is what the entries say.

| The brief's name | Entry | Named first as cause | Also named | Levels the entry defines |
|---|---|---|---|---|
| drifting | `drifting` | psychedelics | to a lesser extent MDMA, cannabis, some dissociatives | 4: peripheral, direct, ubiquitous, all-encompassing; kinds: morphing, breathing, melting, flowing |
| tracers | `tracers` | psychedelics | less commonly MDMA, some dissociatives | 4: mild, distinct, strong, all-encompassing |
| after-images | `after-images` | psychedelics | | none |
| colour enhancement | `colour-enhancement` | psychedelics | to a lesser extent some stimulants and dissociatives | none |
| colour shifting | `colour-shifting` | psychedelics | to a lesser extent stimulants | none |
| symmetrical texture repetition | `symmetrical-texture-repetition` | psychedelics | less commonly MDMA, some dissociatives | none |
| geometry | `geometry` | psychedelics | to a lesser extent cannabis, MDMA, dissociatives | 7, from visual noise to all-encompassing |
| diffraction | `diffraction` | psychedelics | | none |
| pattern recognition enhancement | no entry of that name; nearest `increased-pareidolia` | psychedelics | | none |
| transformations | `transformations` | psychedelics | deliriants | none |
| acuity suppression | `visual-acuity-suppression` | depressants and dissociatives | | none |
| double vision | `double-vision` | depressants and dissociatives | much less consistently many other classes | 3: mild, distinct, strong |
| frame-rate suppression | `frame-rate-suppression` | dissociatives | | none |
| perspective and scaling distortions | `perspective-distortion`; related `depth-perception-distortions`, `magnification` | dissociatives | | 4 named types: larger or smaller, nearer or farther |
| visual disconnection | `visual-disconnection` | dissociatives (near-universal) | | 4 levels of the structures in its void |
| visual noise or static | no entry of its own; level 1 of `geometry` | psychedelics | | |
| external hallucinations | `external-hallucination` | deliriants | less commonly psychedelics, dissociatives | 4: fleeting, vaguely, partially, fully defined |
| autonomous entities | `autonomous-entity` | psychedelics, dissociatives, deliriants | | 3 of presence, 5 of speech |
| shadow people | `shadow-people` | deliriants | | none |
| insects | no entry; insectoids are one kind of `autonomous-entity` | | | |
| object and peripheral misreadings | `peripheral-information-misinterpretation` for the periphery; no entry for misreading a thing in plain view | deliriants | | none |

Two things in the brief's list do not hold against the entries. The brief put acuity suppression and visual noise
under deliriants. The acuity entry names depressants and dissociatives, and the entries name visual noise only under
psychedelics, as the lowest level of geometry.

## Entries the brief did not list, by the class each names first

Candidates for later orders. Nothing here is decided.

| Class | Entries |
|---|---|
| psychedelics | `chromatic-aberration`, `colour-replacement`, `depth-perception-distortions`, `environmental-patterning`, `field-of-view-alteration`, `increased-pareidolia`, `magnification`, `recursion`, `texture-liquidation`, `visual-acuity-enhancement`, `visual-auras`, `visual-processing-acceleration`, `visual-strobing`, and the two "visual exposure" entries |
| dissociatives | `environmental-cubism`, `scenery-slicing` (psychedelics to a lesser extent), `visual-flipping`, `visual-agnosia` (with antipsychotics) |
| deliriants | `object-activation`, `object-alteration` |
| several classes together | `brightness-alteration`, `visual-haze`, `visual-twisting`, `visual-stretching`, `internal-hallucination`, `perspective-hallucination`, `settings-sceneries-and-landscapes`, `unspeakable-horrors` |
| none of the three | `colour-suppression` (the entry names antipsychotics) |

## What a person sees, entry by entry

Every row is described. "Moves" is yes where the entry describes change or movement, no where it says the change is
still, and a dash where it does not say. "Built" says where sensorium draws an effect of this name.

| Entry | Group | What a person sees | Moves | Built |
|---|---|---|---|---|
| `colour-enhancement` | Amplifications | Colours look brighter, more vivid and more distinct. | - | Python and page |
| `increased-pareidolia` | Amplifications | Faces and figures are seen more readily in clouds, objects and patterns. Nothing in the picture changes. | no | not built yet |
| `visual-acuity-enhancement` | Amplifications | Edges and details look sharper, at the highest level across the view. | - | Python and page |
| `visual-processing-acceleration` | Amplifications | Fast things look slowed, as in slow motion. | yes | not built yet |
| `colour-suppression` | Suppressions | Colours look greyer and darker, up to black and white. | - | Python and page |
| `double-vision` | Suppressions | Each object appears twice, as with crossed eyes. | - | Python and page |
| `frame-rate-suppression` | Suppressions | Vision lags and stutters like stop-motion, and can seem to freeze. | yes | Python and page |
| `peripheral-information-misinterpretation` | Suppressions | Something is glimpsed at the edge of vision and turns out not to be there. | - | page only |
| `visual-acuity-suppression` | Suppressions | Vision is partly or wholly blurred, like an out-of-focus lens. | - | Python and page |
| `visual-agnosia` | Suppressions | Things are seen clearly but are hard to recognise. | - | not built yet |
| `colour-shifting` | Distortions | Objects cycle smoothly through a loop of hues. | yes | Python and page |
| `drifting` | Distortions | Textures and shapes warp, melt and flow, more so the longer one stares. | yes | Python and page |
| `symmetrical-texture-repetition` | Distortions | Rough textures mirror into symmetrical patterns, mostly at the edge of vision. | yes | Python and page |
| `tracers` | Distortions | Moving objects leave trails, as in a long exposure. | yes | Python and page |
| `after-images` | Distortions | Moving things leave fading copies, and a bright image stays after its source has gone. | yes | page only, behind closed eyes |
| `brightness-alteration` | Distortions | The scene looks dimmer, or occasionally lighter. | - | Python and page |
| `chromatic-aberration` | Distortions | A coloured object splits into offset copies, usually red, green and blue. | - | Python and page |
| `colour-replacement` | Distortions | The view, or single objects, take on another colour. | no | not built yet |
| `depth-perception-distortions` | Distortions | Near and far layers swap or skew, or the scene flattens. | - | not built yet |
| `diffraction` | Distortions | Rainbow bands appear in the brighter parts of the view. | - | not built yet |
| `environmental-cubism` | Distortions | The scene splits into squares and cubes that drift apart. | yes | not built yet |
| `field-of-view-alteration` | Distortions | The view bends like a fisheye, widens, or narrows to a tunnel. | - | not built yet |
| `object-alteration` | Distortions | Objects warp, stretch and tilt. | yes | page only |
| `perspective-distortion` | Distortions | Things look larger or smaller, nearer or farther than they are. | - | Python and page |
| `recursion` | Distortions | Parts of the scene repeat inside it, like a fractal. | yes | Python and page |
| `scenery-slicing` | Distortions | The view splits into clean slices that drift apart and reset. | yes | Python and page |
| `texture-liquidation` | Distortions | Textures smudge and simplify, like a painting or a cartoon. | yes | Python and page |
| `visual-auras` | Distortions | Glowing coloured halos surround the edges of things. | - | not built yet |
| `visual-flipping` | Distortions | The view suddenly appears upside down, sideways or mirrored for a few seconds. | yes | not built yet |
| `visual-haze` | Distortions | The air looks clouded, as by smoke or fog. | - | Python and page |
| `visual-stretching` | Distortions | The view looks stretched sideways or upward. | - | not built yet |
| `visual-strobing` | Distortions | A fast, bright flashing light appears, like a strobe. | yes | not built yet |
| `visual-twisting` | Distortions | Regions of the view curl and spiral around a centre. | yes | not built yet |
| `environmental-patterning` | Geometric Patterns | Textures shift into geometric patterns made of the same material. | yes | Python and page |
| `geometry` | Geometric Patterns | Fast, colourful, shifting patterns fill the view, from faint noise up to replacing the scene. | yes | page only |
| `visual-exposure-to-inner-mechanics-of-consciousness` | Geometric Patterns | A mass of geometric shapes that feels like a display of how the mind works. | - | not built yet |
| `visual-exposure-to-semantic-concept-network` | Geometric Patterns | A branching web of geometric forms, like a mind map. | yes | not built yet |
| `autonomous-entity` | Hallucinatory States | Beings that seem to act on their own appear, from faint outlines to lifelike figures. | yes | not built yet |
| `external-hallucination` | Hallucinatory States | Things that are not there appear in the real room, from fleeting shapes to realistic figures. | yes | Python and page |
| `internal-hallucination` | Hallucinatory States | Imagery appears behind closed eyes and can build into whole scenes. | yes | page only |
| `visual-disconnection` | Hallucinatory States | Sight feels distant, as if watched on a screen. At high levels a dark void replaces it. | yes | Python and page |
| `magnification` | Hallucinatory States | Distant details look close and enlarged. | yes | Python and page |
| `object-activation` | Hallucinatory States | Objects seem to move, tilt or come alive on their own. | yes | not built yet |
| `perspective-hallucination` | Hallucinatory States | The viewpoint of a hallucination changes, for example to outside the body. | - | not built yet |
| `settings-sceneries-and-landscapes` | Hallucinatory States | The surroundings become another place. | yes | not built yet |
| `shadow-people` | Hallucinatory States | Patches of shadow become dark, faceless figures that move. | yes | not built yet |
| `transformations` | Hallucinatory States | Parts of the scene morph over several seconds into other objects. | yes | page only |
| `unspeakable-horrors` | Hallucinatory States | Prolonged frightening scenes. | - | not built yet |

Some entries describe what a person believes or recognises, not what the picture looks like: `increased-pareidolia`,
`visual-agnosia` and parts of `visual-disconnection`. A picture cannot show a belief
(`docs/history/BRIEF-2026-12-01.md`, section 3).

## Effects that can flash

Flashing is warned of, not capped (`CLAUDE.md`, "Flashing is warned of, not capped"). No effect is tested for
flashing. An effect that can make the picture flash may set `flicker = True`, and none built does. The renderer draws
everything, and the command line counts every clip it writes, writes it under its name and warns over the limit. The
page counts as it draws and softens what it draws. `sensorium check` warns when a parameter of one of these follows
the sound (`hears`). The table's names are held to `FLASH_TABLE` in `sensorium/profile.py` by
`tests/test_document_words.py`.

Flash figures quoted in the orders' reports are old measurements and are no longer tested.

| Entry | Why it can flash | What holds it |
|---|---|---|
| `visual-strobing` | The entry is a fast, bright flashing light. | Not built yet. If built it sets `flicker`. |
| `geometry` | The entry's level 2 has sudden flashes (not built yet). A moving pattern swings each point as its lines pass, and the wheel, the being, the space, changes of place and `burst` change the whole frame. | The page slows travel and turn so a point swings at most 1.5 times a second. A `hall` stay can swing up to about 3 (worked out, not measured). The wheel, the being, the space and the changes are not held. Measured on 2026-12-23 with `sensorium flash`, ten versions of the DMT draft at 1 with the eyes open, 5 seconds each: 1.5 to 4.0 flashes a second in silence and 2.0 to 4.5 under a sound that beats twice a second. After FX-86, on 2026-12-24, ten versions in silence, 8 seconds each: 2.0 to 5.0 (`docs/reports/FX-86.md`). After FX-87, the same way: 4.5 to 6.5 (`docs/reports/FX-87.md`). The limit is 3. |
| `frame-rate-suppression` | The entry compares it to a strobe light. | It holds frames and changes no brightness. A fast clip under long holds jumps further at each change. |
| `transformations` | Veins crawl and follow edges that slide. | Not held. Each eye rises once and falls once. |
| `apparitions` | A dark thing that came in one frame would be a flash. | Figures, walkers and spiders fade in and out. Only small insects come and go in a twentieth of a second. |
| `scenery-slicing` | A block with a strong edge fills with the other side as a slice passes. | The slide follows a raised cosine of at least 2 seconds. |
| `visual-noise` | Coarse grain makes blocks flash. | `size` is capped at 0.005. Small frames, such as 160 by 90, can count over the limit. |
| `drifting` | It moves edges and changes no other brightness. | Nothing needed. |
| `nystagmus` | Sliding stripes swing a block. | `speed` is capped at 0.03 of the fitted height a second, and `rate` at 2. |
| `external-hallucination` | It darkens parts of the picture. | A blob comes in over a fifth of its life and goes over two fifths. |
| `blinks` | A blink is one swing to black and back. | Blinks are never less than a second apart. |
| `jolts` | A knock swings a block with a strong edge. | Jolts are never less than a second apart, nor before the last has settled. |
| `visual-disconnection` | A fast swing of `distance` carries the picture's detail across blocks, and at the other parameters' defaults can pass the limit. | No cap. A profile should swing `distance` slowly. |

## Faults seen by a second model

The second model rendered every effect built by then on the repository's photograph, at three strengths, still and
sliding, and watched the clips. Its reply is `docs/exchange/012-each-built-effect-watched.reply.md`, described by a
second model. The orchestrator did not check the renders, and nobody has rated them. No clip flashed over the limit.

| # | Effect | What was seen | Now |
|---|---|---|---|
| 1 | `symmetrical-texture-repetition` | The grid of cells was fixed to the screen, so rosettes bloomed and folded as the picture slid. | The page sticks the cells to the scene and dims them on a fast move (guessed). The Python is unchanged. |
| 2 | `visual-haze` | A quarter of the range was already heavy fog. | Mended (FX-38b): the veil grows slowly first. |
| 3 | `drifting` | Above half strength thick blobs; eddies fixed on the screen; the default `reach` carries the whole frame. | The page sticks the eddies to the scene. The blobs and the default stay. |
| 4 | `double-vision`, `stepped-copies`, `chromatic-aberration`, `nystagmus` | A folded mirrored strip at the frame's edge at large strengths. | Mended (FX-38a): a read beyond the frame drops out. |
| 5 | `visual-noise` | Grain lifted the shadows and washed out colour. | Mended (FX-38a): grain is laid on in linear light with a mean change of 0. |
| 6 | `visual-acuity-suppression` | A quarter of the range removed all fine texture. | Mended (FX-38b): the blur grows slowly first. The mean light still rises a little at the top. |
| 7 | `brightness-alteration`, `colour-enhancement` | Highlights went flat white, and browns turned loud before moss moved. | Mended (FX-38b): highlights roll off and colour spends at most part of its room. Moss and tan still move unevenly. |
| 8 | `magnification` | A jolt where a 3-second rise ends. | Not reproduced when measured frame by frame (FX-38a). |
| 9 | `tracers`, `nystagmus` | A still shows nothing or almost nothing, and nystagmus builds in pulses. | As built. The summary of `tracers` says a still comes back unchanged. |

## How to add an effect

1. Pick the entry. If the Effect Index has none for what a reference shows, give the effect a plain name, set
   `index_entry = False` and put what it is built to in `built_to`. Otherwise the effect's `name` is the entry's slug,
   and its file is `sensorium/effects/<slug with underscores>.py`. `colour_enhancement.py` is the model.
2. Subclass `Effect`, decorate it with `@register`, and give it a one-sentence `summary` of what it does to the
   picture.
3. Give it parameters. Each says what raising it does to the picture. At least one is a strength parameter: with
   every strength parameter at its default, `apply` returns the frame unchanged.
4. Write anything that moves in seconds (`info.seconds`, `context.fps`), never in frames. A parameter that the effect
   multiplies by time (a period, a rate) is marked `steady=True`: a profile may put no wave on it, and a render that
   rises reads it at the render's own intensity. If such a number changed during a render, the effect would jump,
   and a slow change late in a clip would become a fast one, which could flash.
5. Take random numbers only from `context.rng`. An effect that moves pixels reads the picture with
   `sensorium.warp.sample`: for each pixel of the output, work out where in the input it comes from, starting from
   `sensorium.warp.grid`, and read there. Do the read in linear light (`sensorium/colour.py`) when the mix should be
   of light.
6. Keep earlier frames on the instance if the effect needs them. The renderer makes a new instance for each render.
7. Set `flicker = True` if it can make the picture flash.
8. `tests/test_effects.py` then checks the effect without being told about it. Add a test file of its own for the
   numbers behind its summary, and check each test by breaking the code it covers.
9. Render the test pictures before and after into `docs/reports/<order>/` for the look check.

### A prototype: an effect that lands in the page first (HK-02)

The steps above put the Python first, so an effect costs two implementations before anyone sees it. An effect may
land in the page alone, as a prototype. A prototype is not owed a Python port (the owner's word of 2026-12-04).

1. Write `web/effects/<name>.js` with `export const prototype = true;` and a default export that carries its own
   entry, because `web/effects.json` is written from the Python effects and has none: `{ name, prototype, title,
   summary, flicker, built_to, params: [{ name, low, high, default, does, strength, steady }], create }`. `create` is
   as in `web/README.md`, "Adding an effect". List the module in `web/effects/index.js`, run
   `node tools/first_visit.mjs --modules`, and put its name in `web/prototypes.json` (a test holds the file equal to the modules that export the flag). The name follows the
   Effect Index as an effect's does; the rules for `index_entry` and `built_to` apply to its entry.
2. Its tests are the page's (`web/tests/prototypetools.mjs`, run by `web/tests/prototype.test.mjs` for every name in
   `web/prototypes.json`): unchanged at intensity 0, two renders of the same frame equal, and the picture changed at
   intensity 1. Its flashing is not tested. Nothing is held to the Python, because there is none.
3. A profile may name it. The Python loader checks the entry's shape (standing, source, curves and waves) but cannot
   check the ranges of its parameters, which are the page's; `sensorium check` says `page only: NAME`, and
   `sensorium render` refuses the profile in one line naming the prototype. The tests that render every profile in
   Python skip such a profile and say so.
4. It is ported when the owner keeps its look: build the Python effect with its tests and hashes as the steps above
   say, write `web/effects.json` again, take the flag off the module and the name off `web/prototypes.json`, and add
   the comparison with the Python render to `web/tests/`. Until then every figure of it is guessed.
