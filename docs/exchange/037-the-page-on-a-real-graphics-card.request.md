# Request 037 (a visitor's job): the page on a real graphics card, its speed, its sound and the rating page

**Asked:** 2026-12-03. **Kind:** using the published page as a first-time visitor would, on the owner's computer.
No reference video is used and nothing is rendered by the command line. Small on purpose.

**Why you.** The page (<https://neb882.github.io/sensorium/>) has only been tested in a browser that draws in software
on a machine with no graphics card. Nobody has used it on a real card since it began to play sound, cap the drawn
size and offer a rating page. How fast it draws there decides whether a larger change to how video plays (render
first, then play) is worth building.

## What is new on the page since you last used it

| Part | What it does |
|---|---|
| Draw size, beside Play | A loaded video is drawn with its long side capped: Full, 1280 (the default) or 640. |
| `?timing` | Add `?timing` to the address: a line under the picture says how many new frames a second the page draws. |
| Sound | With a video that has sound and a profile with a `sound` list, the page plays the changed sound, never louder than the video's own loudest moment. A tick box beside it turns it off. Save video puts the changed sound in the file. |
| The drafts | `dph-datura-draft` (blinks to black, small jolts, smoke at the edges, knocks and a heartbeat in the sound) and `dmt-draft` (a tunnel of the picture in itself, a kaleidoscope, a rising whine into a buzz with crackle) are new copies. |
| `rate.html` | A blind comparison: pairs of short ketamine clips made from one photograph, the visitor picks the nearer of each pair, and a file of the choices is saved on the device. Nothing is sent anywhere. |

## Do

Use Chrome or Edge on the owner's computer, with the graphics card the browser picks by default. Open the page fresh
(a hard reload). Push the reply after each numbered part.

1. **Check.** Give the browser's name and version, and the graphics card the page draws with (in Chrome or Edge:
   `chrome://gpu` or `edge://gpu`, the line "GL_RENDERER"). Give the page's first sentence and the names in its
   Profile list, so it is clear the page you opened is the current one.
2. **Speed.** Open `https://neb882.github.io/sensorium/?timing`. Load `postfire2.webm`, the 1920 by 1080 CC0 clip with
   sound that GP-11 used, from `out/clips/` of the checkout the GPU worker uses (`out/` is not in git, so a new
   worktree does not have it). For each profile in the list at intensity 1, play 10 seconds at Draw size 1280, then at
   Full. Give a table: profile, draw size, the frames a second the timing line shows, and whether play looked smooth,
   stepped or stuck. Then the same for the test video ("Try the test video") at 1280 only.
3. **Sound.** With the same clip, play each profile that has a sound list at intensity 0.5 and at 1, with the tick
   box on. For each, say in a line what the changed sound does that the clip's own sound does not. Say whether
   anything is harsh (a held high tone, a click, a burst, a sudden jump in loudness), and when. Then, while the
   clip plays, change the profile and move the intensity slider: say whether the change of sound clicks, jumps or
   drops out.
4. **Save video.** Save 10 seconds of `dmt-draft` at 0.7 with its sound. Say whether the page offered the file, its
   size, and whether it plays back in the browser with its sound.
5. **The rating page.** Open `https://neb882.github.io/sensorium/rate.html`. Go through the first three pairs only,
   then save the file of choices. Say what was unclear on the way, and give the saved file's fields (not its values).
6. **Faults.** Anything a first-time visitor would trip over: words that are unclear, a control that does nothing,
   a layout that breaks at the window's width, and every error in the browser's console (F12) with the step it came
   at.

Stop when your allowance runs low, and say where you stopped.

## Rules

- Commit no clip, picture or sound, and no saved file of choices.
- Give no amounts of any substance, and do not say whether anything resembles what a person sees or hears.
- Write nothing about the owner or the computer beyond the browser and graphics card asked for in part 1.

## The reply

`docs/exchange/037-the-page-on-a-real-graphics-card.reply.md`, on `exchange`.
