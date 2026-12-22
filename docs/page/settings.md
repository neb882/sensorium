# The page: settings and keys

Part of the page's manual, whose front page is [web/README.md](../../web/README.md). Paths that start with `lib/`, `effects/`,
`tests/`, `profiles/` or `sounds/` are as seen from `web/`, except `tests/profiles/` and `tests/test_*.py`, which are at the top
of the repository.

## Keeping your settings

WB-32. With a profile chosen, three buttons sit under the profile list. Nothing they make is sent anywhere.

- **Copy settings** puts the profile in use on the clipboard as JSON, with every picture and sound slider the visitor
  moved written into it. **Save settings** downloads the same text as `NAME-matched.json`. A line beside them says to
  send the settings to whoever tunes the profiles. Where the browser does not let the page copy, the text is shown in a
  box to copy by hand.
- **Copy link** copies the page's address with its state after `#`: the profile's name, the intensity, the come-up, the
  come-down (WB-38), the sound box and each moved slider (`p=ketamine-draft&i=0.63&up=third&down=third&sound=off&e1.zoom=0.3&s0.muffling=0.5`, where
  `e1.zoom` is `zoom` of the picture effect at place 1 and `s0` a sound effect) and, where it is not the first version,
  the version (`v=1234567`, WB-48, "Versions"). The part of an address after `#` is
  never sent to the server. A link can name only a profile from the list: for a profile loaded from a file the button
  says so and copies nothing.

**How a moved slider is written** (`scaledCurve` in `lib/settings.js`). A slider moved in the page holds its value at
every intensity and every time. In the copy, the parameter's curve passes through the set value at the intensity set,
exactly (a point is put there), and keeps its shape elsewhere: it is scaled about its base, which is the default for a
strength parameter and 0 for any other, and each point is held to the parameter's range. A curve at its base at that
intensity cannot be scaled: it keeps its points below the intensity, rises straight from the last of them to the set
value, and its points above are raised by as much. A wave on a moved parameter is taken away, since the slider held it
still. Each entry with a moved parameter gets `standing: "matched"` and a `source` that starts "Set in the page by a rater
at intensity N, DATE" (the date as the visitor's computer gives it), followed by the source it had. The profile's `about`
says it was matched in the page, and its name gains `-matched`, so that the saved file loads through "Load a profile
file" (a profile's name must be its file's). At intensity 0 a moved slider cannot be kept, and the buttons say so.

Loaded back through "Load a profile file" at the same intensity, the copy draws the same frame and makes the same sound,
and no slider is held. Under a come-up the copy gives the set value only at the intensity set, where the held slider gave
it all the way up: a come-up of a copy climbs through the scaled curve.

**A link opened.** The page applies the state after `#` before it draws its first picture, and again when only that part
of the address changes. A state that cannot be read, or that names a profile the list does not have (or one the page
cannot draw yet), a parameter or a place the profile does not have, a value outside its range, an intensity outside 0 to
1, an unknown part or no intensity, changes nothing, and a line on the page says why.

**Tests** (`tests/keep-settings.test.mjs`): `ketamine-draft` at 0.63 with a strength parameter whose curve is scaled, one
the profile leaves at its default and a sound parameter moved; the copy passes `sensorium check`, is the file "Save
settings" downloads, and loaded back gives the same sound sample for sample on a clip and the same frame byte for byte,
with every slider showing what it showed; a link opened in a new page gives the same profile, intensity, come-up, sound
box, held sliders and frame; nine malformed states change nothing. Without the scaling of a moved curve the first test
fails (checked).

## Compare, keys and what the page remembers

WB-31. Tuning by eye and ear needs a quick before and after, and a page that does not forget everything on a reload.

- **Compare with the original.** A button on the picture's bottom left corner, "Hold to compare" (its name for a reader of
  the screen is "Hold to compare with the original"), or the `C` key, while
  held, shows the input picture (the video's frame on show, for a video) as it is, and plays the sound the effects start from, the
  sound the page plays with the profile's sound off: the levelled input while "Level the sound" is ticked and levelling raises
  the sound (`SoundPlayer.start`, the worker's `'input'` track), the clip's own sound when it is not ticked or levelling leaves
  the sound as it is. A change of the levelling box during a hold is heard at once, and the made track waits for the release. On release the effects are drawn again at once and the sound that
  was heard before is heard again. While held, nothing goes through the effects or the flash guard: no frame is fed to the
  guard, so what it has counted and softened is as it was, and the track the sound effects made is kept, not made again
  (`soundState().asked` and `made.serial` do not move). A video that played on while the original was shown is drawn as
  the first frame after a move on release, as a jump is, and the guard's `d`, its stay and its count stay as they were
  (`Guard.jump`). The original needs no guard and no flash box.
  A mouse press, a finger and Space or Enter on the button each hold it, and it lets go on release, on a lost pointer, on
  losing focus and when the window loses focus.
- **Keys.** A "Keys" line in the About panel lists them. None acts while a text box, a list or a text area has focus, with
  Ctrl, Alt or Meta held, or, for Space, on a button, a link or a tick box, which act on it themselves; the arrow keys leave a
  focused slider to its own.

  | Key | What it does |
  |---|---|
  | Space | Play and pause |
  | Left, Right | 5 seconds back or on (a jump, as the position slider makes) |
  | Up, Down | The intensity up or down by 0.05, held to 0 and 1 |
  | C (held) | Compare with the original |
  | E | Close your eyes, and open them again (FX-47, [closed-eyes.md](closed-eyes.md), "Closed eyes") |
  | F | Full screen on and off |
  | M | The changed sound on or off: the same as a click on its tick box (`#sound-on` only, never "Level the sound"), and nothing where the box is not shown |
  | 1 to 9 | The profiles in the list's order, passing over one the page cannot draw yet |

- **What the page remembers.** In this browser's own `localStorage` under `sensorium.settings`, and nowhere else: the
  profile (from the list; a profile from a file is not kept), the intensity, the come-up, the come-down (WB-38), the sound box, the levelling box ("Level the sound") and the size a
  video is drawn at (under the key `drawSize` since WB-51; a `size` kept before Auto is not read), with the mark of the course's version, `course: 2` (WB-39, [course.md](course.md), "The course"). They are written when the visitor changes them by hand, and put back as the page starts. Never
  remembered: the box that lets a flashing effect be drawn (`#flash-ok`), which is
  asked each visit. Every read and write is in `try`, so a private window or blocked storage gives a page that works and
  remembers nothing. A value out of range is passed over without a word. So is a remembered profile name the list does not have (the first ketamine version left the list in HK-07, so a visitor who chose it before has that name): the page opens on the first listed profile, at the remembered intensity, with no message and no error.
  Where a link (`#p=...`, "Keeping your settings") and the remembered settings disagree the link wins, in everything it
  carries; the draw size and the levelling box, which a link does not carry, are put back either way. AU-16 kept the levelling box
  under a key of its own, `sensorium.level-sound`: it is read once for a visitor who has it and whose settings hold no value for it,
  put into `sensorium.settings`, and removed (AU-16's tests read it back through the page, not the key, so removing it breaks none). A link opened is not written to memory: only
  what is chosen by hand is. `#app` carries `data-memory` (`none` or `applied`) for the tests.
- **Full screen.** The "Full screen" button on the picture's bottom right corner (or `F`) puts the stage alone on screen,
  on black, with the picture as large as the screen allows. The buttons sit on the picture and not in a row of their own
  because on a phone at 320 by 568 the held stage, with the guard's words and the test video's note both showing, may leave
  no more than 120 pixels for the controls (`tests/test-clip-phone.test.mjs`). In full screen the bar comes up while the
  pointer moves over the picture or a control has keyboard focus, and goes after about 2.5 seconds. The flash guard's words and the note that the
  video itself flashes stay on the picture. The button is hidden where the browser has no full screen.

**Tests** (`tests/comfort.test.mjs`): `C` held shows the frame that intensity 0 draws, byte for byte, and letting go gives
the effects frame back, for a picture, by key and by mouse on the button; on a video no frame is drawn through the effects
while held (the draw count does not move), the sound heard is the sound the effects start from, sample for sample (the levelled input for a quiet clip with the box ticked, the clip's own sound when it is unticked, also when it is unticked during the hold), and after release the sound
heard is the one heard before with no new ask and no new track; on a flashing video the guard's words and `d` are as they
were after a hold, playing and paused; each key does its action and none does while a field is typed in; a reload restores
what is remembered and not `#flash-ok`, with the answer about flashing kept under its own key (FL-07) and only six keys stored (the levelling box among them); AU-16's own key read once and dropped; a link wins; storage that throws leaves
a working page; full screen and its bar; and the new buttons are at least 40 pixels high and sit on the picture at 360 by 640 and 320 by 568.
Break check (before FL-07): letting `#guard-off` be written to memory failed the reload test.
