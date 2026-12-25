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
  come-down (WB-38), the sound box, the version where it is not the first (`v=1234567`, WB-48, "Versions") and each moved
  slider. One reads `p=ketamine-draft&i=0.63&up=third&down=third&sound=off&e.magnification.zoom=0.3&s.tinnitus.drone=0.5`. The
  part of an address after `#` is never sent to the server. A link can name only a profile from the list: for a profile loaded
  from a file the button says so and copies nothing.

**How a link names a moved slider** (`writeLink` in `lib/settings.js`). By its effect: `e.magnification.zoom` is `zoom` of the
picture effect `magnification`, and `s.` stands before the name of a sound effect. Where a list holds an effect twice, the second
is `e.magnification~2.zoom`, and so on. In the address the `~` is written `%7E`, and the page reads both. A link holds only
letters, digits and the marks `.`, `-`, `=`, `&` and `%`, and ends in a letter or a digit, so that a program that looks for links
in a message takes the whole of it. A link of before gave the effect's place in the list instead (`e1.zoom`). Once the draft's
list had changed, such a link moved another effect's slider, or was refused whole.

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
of the address changes.

- **A slider that no longer fits the profile** is left out: its effect or its parameter is gone, or its value is outside the
  range. Everything else in the link is applied, and a line on the page says which sliders were left out. Where the profile holds
  an effect twice, the line gives the number of the slider's row under Tune: "(1 of 2)".
- **A link from before links named the effect** cannot say which effect a slider was of. None of its sliders is moved. Everything
  else in it is applied, and a line on the page says so.
- **A link that is broken in another way** changes nothing, and a line on the page says why: it cannot be read, it has no profile
  or no intensity, it names a profile the list does not have or one the page cannot draw yet, its intensity is outside 0 to 1, a
  slider's value is not a number, its come-up, come-down, sound box or version is none the page knows, or it has a part the page
  does not know.

**What a link cannot promise.** A link holds the profile's name and not its figures. The drafts and the effects still change.

- The same link can show another picture and make another sound after a draft has changed. A slider that was not moved takes the
  draft's new figures.
- The same version number can show another version. What a number gives depends on the draft's spreads and choices, and on each
  effect's place in the list.
- Where a list holds an effect twice, the link only counts them. If the first is taken out of the draft, its slider moves the one
  that is left, and the second's slider is left out.
- An effect or a parameter that was renamed counts as gone.
- A copy of the page from before links named the effect refuses a new link with moved sliders, as it does any part it does not
  know.

Settings that were copied or saved hold the profile's own figures, so a later change to the draft does not reach them.

**Tests** (`tests/keep-settings.test.mjs`): `ketamine-draft` at 0.63 with a strength parameter whose curve is scaled, one
the profile leaves at its default and a sound parameter moved; the copy passes `sensorium check`, is the file "Save
settings" downloads, and loaded back gives the same sound sample for sample on a clip and the same frame byte for byte,
with every slider showing what it showed; a link opened in a new page gives the same profile, intensity, come-up, sound
box, held sliders and frame; every slider of every effect, with each effect three times in its list, is written into a link and
read back; a value at either end of a slider's range fits, and one a step past it does not; a link copied before the draft's two
lists are changed moves the same effects' sliders after; a link with six sliders that do not fit is applied without them and
says which, with the row's number where the draft holds an effect twice; four links of the form of before are applied with no
slider moved; eleven malformed states change nothing. Without the scaling of a moved curve the first test fails (checked).

## Where the slider stands

WB-69. Choosing a substance puts the intensity slider at the profile's `opens` ([PROFILES.md](../PROFILES.md), "Where the slider
opens"), or at 0.5 where it has none, on the first visit and on any later one.

- **Until the visitor sets the slider by hand.** A move of the slider, the Up and Down keys and a link that was used each count.
  From then on the slider is the visitor's, and another substance leaves it where it is.
- **A profile loaded from a file** is chosen like any other. "Save settings" writes the file's `opens` as the draft has it, not the
  intensity the slider stands at.
- **The slider moves before the profile is taken**, in the same step, so no frame of the new substance is drawn at the old level.
- **What is remembered** says whether the intensity was set by hand (`byHand`, below). A hand is put back on the next visit.
  Without one the remembered substance stands at its own level.
- **Two tabs.** A hand is written once, when it is made or, for a link, at the visitor's next change of a setting. Any other
  write leaves an intensity that the memory holds as set by hand where it is. So a tab with no hand does not undo another tab's,
  and between two hands the last wins.

**Tests** (`tests/opens.test.mjs`): the five drafts on a fresh page; a hand, an arrow key and a link before the next substance;
the next visit with a hand and with none; memories from before the mark; two tabs; a file with `opens` and four refused ones; and a
playing video, where every frame of the new substance is at the new level. With the check for a hand taken out of `loadProfile` six
tests fail, with the slider moved 150 ms late nine, and with the other tab's hand overwritten one (checked).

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
  profile (from the list; a profile from a file is not kept), the intensity and whether it was set by hand (`byHand`, WB-69), the come-up, the come-down (WB-38), the sound box, the levelling box ("Level the sound") and the size a
  video is drawn at (under the key `drawSize` since WB-51; a `size` kept before Auto is not read), with the mark of the course's version, `course: 2` (WB-39, [course.md](course.md), "The course"). They are written when the visitor changes one of them, and put back as the page starts, the intensity only where it was set by
  hand. A memory from before `byHand` counts as set by hand unless its intensity is exactly 0.5, missing or outside 0 to 1. Never
  remembered: the box that lets a flashing effect be drawn (`#flash-ok`), which is
  asked each visit. Every read and write is in `try`, so a private window or blocked storage gives a page that works and
  remembers nothing. A value out of range is passed over without a word. So is a remembered profile name the list does not have (the first ketamine version left the list in HK-07, so a visitor who chose it before has that name): the page opens on the first listed profile, at an intensity that was set by hand or at the profile's own, with no message and no error.
  Where a link (`#p=...`, "Keeping your settings") and the remembered settings disagree the link wins, in everything it
  carries; the draw size and the levelling box, which a link does not carry, are put back either way. AU-16 kept the levelling box
  under a key of its own, `sensorium.level-sound`: it is read once for a visitor who has it and whose settings hold no value for it,
  put into `sensorium.settings`, alone where nothing else is kept, so that such a visitor still opens on the first profile (WB-71), and removed (AU-16's tests read it back through the page, not the key, so removing it breaks none). A link opened is not written to memory: only
  what is chosen by hand is. Nor is the first profile, which the page chooses on a visit with nothing remembered, the first or a later one (WB-71). `#app` carries `data-memory` (`none` or `applied`) for the tests.
- **Full screen.** The "Full screen" button on the picture's bottom right corner, on every device, or `F` (WB-71). The page lays its
  own `#app` over the whole window (`data-full`, `style.css`), and asks for the browser's full screen besides where there is one. An
  iPhone's browser has none but for a video (read, not tried on one). Where there is none, or it is refused, the window is filled all the same and
  nothing is said.
  - **What is on it.** The picture as large as the window allows, on black, with the substances along the top and the intensity and
    the bar along the bottom. They go after 2.5 seconds without a touch, playing or paused, and stay while one of them has the
    keyboard's focus or a finger is on a slider. While they are gone they take no press: the first tap only brings them back
    (`data-active` while they are seen, `data-live` while they take presses). A press by mouse or finger leaves no focus on a control, or the
    next key would show it as the keyboard's and the controls would stay. The flash guard's words, the note that the video itself
    flashes and the one about lost graphics stay, under the substances, and the page's message stands over the intensity.
  - **A quarter turn.** On a touch screen held upright a picture wider than it is high is turned a quarter to the right with everything
    on it (`data-turned`), so that it fills a phone whose rotation is locked: 693 by 390 on a screen of 390 by 844, where it was 390 by
    219. A tall picture is not turned, and the turn goes when the phone is held sideways. A finger does not move a browser's own slider
    once it is turned, so the page moves the intensity and the position from the finger's place (`slideTurned`).
  - **Pinching.** The view opens at the scale the page was pinched to. In it two fingers pinch, and one moves what is pinched in
    (`touch-action: manipulation`), so that its controls can be reached. On the two sliders a finger only moves the slider.
  - **Ways out.** The button, `F`, Escape, the browser's own way out and, where the browser has no full screen or refused it, going back:
    going in adds a step to the history. The page is then scrolled where it was. A page loaded again in the view opens
    without it and takes the step back. The step is added before the view changes.
    [With the view changed first the browser kept the place as 0, and leaving put the visitor at the top.]
  - **The screen stays lit** while a video, a scene, a moving photo or the camera plays in it, where the browser can
    (`navigator.wakeLock`, `keepLit`). The lock is let go on a pause, in a hidden tab and on leaving. A refusal is passed over.
  - **Not tried:** a real phone, Safari or Firefox. The tests use Chromium's emulation of a touch screen and a stand-in for the lock.
  - The buttons sit on the picture and not in a row of their own because on a phone at 320 by 568 the held stage, with the guard's
    words and the test video's note both showing, may leave no more than 120 pixels for the controls (`tests/test-clip-phone.test.mjs`).

**Tests of the full view** (`tests/fill-screen.test.mjs`): its size on two phones, with and without the browser's full screen; a tall
photo; both sliders under a finger; the notes and the message seen; a press on a substance, and one with the controls gone; each way
out with the page where it was; and the lock.

**Tests** (`tests/comfort.test.mjs`): `C` held shows the frame that intensity 0 draws, byte for byte, and letting go gives
the effects frame back, for a picture, by key and by mouse on the button; on a video no frame is drawn through the effects
while held (the draw count does not move), the sound heard is the sound the effects start from, sample for sample (the levelled input for a quiet clip with the box ticked, the clip's own sound when it is unticked, also when it is unticked during the hold), and after release the sound
heard is the one heard before with no new ask and no new track; on a flashing video the guard's words and `d` are as they
were after a hold, playing and paused; each key does its action and none does while a field is typed in; a reload restores
what is remembered and not `#flash-ok`, with the answer about flashing kept under its own key (FL-07) and only nine keys stored (the levelling box and `byHand` among them); AU-16's own key read once and dropped; a link wins; a link that is refused says so, and what was remembered is then put back with no line of its own, not even one soon taken away; storage that throws leaves
a working page; full screen and its bar; and the new buttons are at least 40 pixels high and sit on the picture at 360 by 640 and 320 by 568.
Break check (before FL-07): letting `#guard-off` be written to memory failed the reload test.
