# The page: the layout

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## What am I seeing

A fold under the picture, inside the block that holds the profile's description (WB-45). On a wide page it has a row of its own under the profile's words and the caution: in one row with them it was squeezed to a column one word wide (mended 2026-12-06). Its line says how many effects are changing the picture now, or "nothing is changed". Opened, it lists them in the profile's order: each effect's title, its own one-sentence summary and, where the Effect Index has an entry under that name, a link "Effect Index entry" that opens in a new tab. The link is only a link: the page loads nothing from that site. An effect is in play unless `isOff` says so (`lib/profile.js`), the rule the renderer skips an effect by, read on the values of the frame on show. With no profile, a chosen effect is listed once a slider of it is moved. The list changes only when the set in play changes, so an open list does not flicker while a video plays. The address is the `index` field of `effects.json` (null for a plain name) or of a prototype's module. Nothing here is rated.

## The layout

WB-36, to the mock the owner kept on 2026-12-04 (`docs/work-orders/WB-36/mock.html`). The page is dark, as in a cinema,
whatever the device's setting, and the picture is the page.

- **The top.** The name with one line under it that says what the page is (`#tagline`, WB-49: "What hallucinogens are reported to look and sound like, drawn over any picture or video."; one line from 800 wide, two or three on a phone), and "About" (`#about-open`), which opens the About panel (`#about-panel`): what the output is, that it
  gives no information on taking anything, the sources, and the keys (`#notice`, `#sources`, `#keys`).
- **The picture.** On a phone it is as wide as the screen and held at the top while the rest scrolls under it, at most 45
  percent of the screen's height. On a desktop (900 pixels wide or more) it fills the width beside the strip of
  substances, in a page up to 1560 pixels wide, with rounded corners, and is not held. On a screen that is wide and low, a large phone held
  sideways, it is at most three quarters of the screen's height, so that the bar on it is in view. A bar on the picture holds Play or Pause (`#play`, an icon whose words are for a reader of the
  screen), the position (`#position`), the time (`#time`, not on a phone under 480 pixels), compare (`#compare`), the changed
  sound on or off (`#sound-toggle`, as the `M` key does, shown where the box under Tune is) and full screen (`#full-screen`).
  Each is at least 40 pixels a side. While a video or the camera plays the bar fades, and comes back on a touch, a pointer over
  the picture, or keyboard focus in it (WB-33's rule). The guard's words, the note that a video itself flashes, the timing line
  and the test video's source are under the picture.
- **Two controls, always in view.** The substance as a strip of small pictures (`#substances`, WB-59): one for each draft of
  `profiles/index.json`, a profile loaded from a file, which has no picture, and "None". Each picture is the draft's own look
  over the hillside the page opens on (`profiles/previews/`, written by `tools/page_previews.mjs`). The strip is a column beside the
  picture on a desktop, and three across on a phone and under the picture while Tune is open, or there in one row of six where
  the window is about 1040 pixels wide or more. No name is broken or cut, in a wide font and with the text twice as large: where
  three do not fit side by side there are two across or one, and a button grows with its text. A press chooses the entry of the profile list
  (`#profile-list`), which stays the page's record of what is chosen, for the keys, a link and a file; the list itself is
  under Tune and holds the profiles that have no button (none today). The intensity is one wide slider. No profile gives
  named ranges yet, so none are marked along it (`#intensity-steps` stays hidden: not built yet).
- **"Use your own"** (`#own-open`) opens a panel (`#own`): a picture or a video from the device, the camera, and under them the
  page's three scenes as small pictures (WB-60, [test-video.md](test-video.md)). A file dropped on the page is taken as before.
- **The line under them**: the profile's name and the first sentence of what it says of itself, with the rest behind "More"
  (WB-58), and one line: an approximation that nobody has rated, nothing leaves the device, and a link to About.
- **"Save"** (`#save-open`), in the main row between "Use your own" and "Tune" (the owner's word of 2026-12-04: saving was
  hard to find under Tune's fourth part). It opens a panel under the row (`#saving`), as "Use your own" opens its own: "Save
  picture", "Save video" while a video or the test video is loaded, a size and a file choice, and a save's progress. Closing
  the panel stops nothing: while a save is under way the button reads "Saving", and the panel opens again when the save
  ends. Whether it is open is kept in the tab's `sessionStorage`, as Tune's is.
  - **Size** (`#save-size`): "Full size", and 1920, 1440, 1080, 720, 480 and 360 pixels high where that is below the height of the picture
    or the video on show; the list is not shown where none is. A video's frames are made smaller by the browser's own scaling
    as they are read and the effects are drawn at that size, as "Drawn at" does for the screen, and so is a picture the
    visitor chose. The sample picture is drawn at its own size and the file made smaller. The list opens on "Full size" where the
    picture or video has at most 3.2 million pixels, and otherwise on the tallest height whose picture has (`openingHeight`,
    `lib/save-video.js`, WB-66; the figure is guessed): 1080 for a video of 3840 by 2160, 1440 for a photo of 4032 by 3024. A line
    (`#save-large-note`) says that a smaller size is chosen and that full size takes a lot of memory. A size the visitor chose is
    kept while it is offered, and is taken again for the next picture that has it. With the original beside it, a size left out
    that the visitor chose gives way to the largest that fits.
  - **With the original beside it** (`#save-beside`, WB-46): off at first and not remembered. Ticked, a saved video and a saved
    picture are twice as wide, the original on the left and the changed picture on the right, each at the chosen size, with
    nothing between them. For a video `saveVideo` takes the option `beside`: each frame's input bytes and changed bytes are put
    in one buffer twice as wide before they go to `toI420` (`placeBeside`), and the encoder, the WebM writer and the words
    "cannot encode a video of W by H" take the doubled width. The flash count is of the changed frame alone, as without the box,
    and `onFrame` still gets the changed frame alone. Where a half's width is odd (only a size the panel does not offer) one
    column at the seam mixes the two pictures' chroma. `fitsBeside(width, height, limit)` (`BESIDE_LIMIT`: 8,912,896 pixels and 8192
    across, AV1 level 5.1) keeps the panel from offering a size no encoder takes: with a video loaded and the box ticked it leaves
    out every size whose doubled picture does not fit, chooses the largest that fits where the chosen one is left out and says
    so in `#save-beside-note`; where none fits the box is unticked and disabled. The real gate stays `isConfigSupported`. A test
    replaces the limit with `setBesideLimit`. For a picture, `encodePicture(image, { beside })` scales each half alone and sets them
    side by side; the original is `state.shownFrom`, the frame the picture on show was drawn from, kept in the same step as the
    picture, so a later frame is never beside an earlier one. The original's alpha is dropped, as the page drops a loaded picture's.
  - **The note under them** (`#save-choices-note`): what "Smaller file" does, and, in an element of its own (`#save-size-sentence`), that a smaller size is quicker to save, shown only where a size is offered (WB-49).
  - **File** (`#save-file`): "Best quality" (a PNG; a video at the quantizers of WB-37) or "Smaller file" (a JPEG at quality
    0.9; a video with its quantizer 18 higher, or VP8 at 0.4 of its bit rate). Guessed: nobody has compared the files by eye.
- **"Tune"** (`#tune-open`), closed at first, holds the rest in four parts, with a row of their names that brings each into
  view and marks it (`aria-current`); since WB-38 a scroll by the visitor moves the mark to the part in view (the last part whose
  top has passed a line a little under the top of what is on screen, or the last part on screen where the page is at its end),
  and the scroll a press makes keeps the name pressed marked: Effects (the profile list, the effect list with no profile, the flash box, each effect's row, "Reset", "Load a
  profile file"), Sound (the levelling box, the profile's sound box, each sound effect's row), Playback ("Flashing", the
  come-up and the come-down, the size a video is drawn at) and Share (copy and save the settings, a link). An effect's row shows its name and a bar of its first strength parameter; opened, it shows what the effect does, a
  fold with where the profile's figures come from, and its sliders. What a slider does is said to a reader of the screen with
  it and shown as its title. The first row is open until the visitor opens one, and a row the visitor opened stays open when
  the profile changes, by its place in its list and its effect. Where a list holds an effect more than once (the deliriant draft's
  `auditory-distortion`) the rows' headings end ", 1 of 2" and ", 2 of 2" (WB-49). On a desktop Tune is a column beside the picture; on a phone it is under the controls. Whether it is open
  is kept in the tab's `sessionStorage` (`sensorium.tune`), so that it stays open over a reload of the tab and nowhere else;
  `#app` carries `data-tune`.
- **One look.** The system's font, one accent colour (`--accent`), the spacing steps `--s1` to `--s6`, and motion only where a
  panel opens or a row turns, none where the device asks for reduced motion. Every button, slider, list and tick box is at
  least 40 pixels high (`--hit`). The page loads no picture and no font from another site.
- **The first visit** (WB-36, step 4). A visitor with no answer to the flash notice kept opens on the test video with the first
  profile of the list that the page can draw, where that profile opens (settings.md, "Where the slider stands"), paused behind
  the notice; it plays once the notice is answered. A link,
  or a profile remembered, wins over the first profile. Nothing chosen for the visitor is written to memory.
- **Effects are made ready while the notice is read** (WB-61, `lib/prepare.js`). A browser compiles an effect's programs the
  first time it is drawn, and the page answers nothing meanwhile. So behind the notice each effect of the opening profile, and
  then of the other drafts, is drawn once at 96 by 54 and out of sight, one a turn, until the notice is answered. A substance
  pressed meanwhile is the next, and no draft is taken twice. A later visit does the same for its remembered profile for at
  most 1.5 seconds before the video plays. A picture, a video, the camera or a save started meanwhile ends it, and the video a
  save has paused stays paused. Nothing drawn this way is
  shown, counted or kept, and a render after it has the same bytes. Measured in the tests' browser held to one core, with the
  notice read for 3 seconds: the 14 seconds after the answer had 12 frames and a longest stop of 2.6 seconds, against 5 frames
  and 4.8 seconds before. Not measured on a graphics card. `data-prepared` on the canvas counts the effects made ready, for
  `tests/prepare.test.mjs`.
- **A look is made ready before it is shown** (PF-04, `madeReady` and `changeTo` in `app.js`). A press of another substance moves the marker
  at once. The look before it plays on, with its own name, sliders, sound and "What am I seeing". Meanwhile each effect of the new look is
  drawn once out of sight, and then the picture and the panel change in one step. The page waits 3 seconds from the press at most (guessed),
  and then changes whether or not all is ready. The number keys, the list, a link and "Another version" do the same. These change at once: "None", a
  profile from the visitor's own file, a press while a video is being saved, and a picture that has not been played.
  - **Another press meanwhile.** The last press is the one that comes. A press of the look still on show gives the coming one up. A substance pressed after "Another version" comes at that version.
  - **A save started meanwhile** is of the look the panel names. It gives the coming look up, and the marker goes back. [A change after it would take the file away.]
  - **Programs beside one another** (`gpu.js`, `start`, `together` and `compiling`). Where the browser has `KHR_parallel_shader_compile`, every program of the look is begun first,
    and the page asks later whether each is done, without waiting. A program that failed gives the same words as before. Without the extension nothing differs.
- **The other substances are made ready while nothing is happening** (PF-04, `prepareQuietly`). Once a video has played for 5 seconds, one
  effect at a time is made ready between frames, a quarter of a second apart or more: the page rests ten times as long as the effect took. It
  does so only where the last 24 frames took under 16 milliseconds each on average to draw (guessed). It stops for a save, the camera, a hidden tab, a pause and a look on its
  way. Auto ("Drawn at") does not count the time as the play falling behind. `window.sensorium.preparing` holds the times, for `tests/look-change.test.mjs`. What
  it costs is in `docs/reports/PF-04.md`.
- **Every visit opens on the test video** (WB-39, at the owner's word of 2026-12-04), of the burnt hillside (WB-62, at the
  owner's word of 2026-12-22; the moss path before). A later visit opens on it too, with what
  was remembered or linked put back first, and plays it at once, since the answer to the flash notice was kept. Where the
  device asks for reduced motion the video waits on its first frame, drawn through the effects, for a press of Play, on a first
  visit as on a later one. The sample picture is shown only where the test video cannot be made. A picture, a video, a scene or
  the camera chosen before either has come stays, or takes its place once it is ready. A choice that comes to nothing (a file
  that cannot be read, a camera refused) leaves the visit to open as it would have, beside the line that says why
  (`loadOpening`). A browser holds sound back
  until a press: every press anywhere on the page (a pointer down or up, a touch's end, a click, a key) asks for the sound from
  inside the press, until it runs (`startSoundOnPress`), so the first tap starts it and not only a press of Play.
  `soundState().context` gives the browser's state of the sound for the tests. Until WB-39 a later visit opened on the still
  sample picture.
- **The tests' still picture.** A tab whose `sessionStorage` holds `sensorium.start` = `still` opens on the sample picture, as
  every later visit did before WB-39. `openPage` and `extratools.mjs`'s opener set it unless given `start: null`, so that the
  tests written for the still picture see it; the key survives their reloads and their own visits in the same tab. The tests of
  the opening (`tests/opening.test.mjs`) and of a first visit pass `start: null`. A visitor's page never sets it. [The order
  preferred an address part such as `?still`. About a dozen tests visit the page again with their own address, which would
  drop it; a tab's key does not, as Tune's does not.]
