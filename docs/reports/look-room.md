# Look: the deliriant draft on an indoor clip

Made by a worker for the main session. It changes no code, profile or test. Nothing here says whether the output is plausible or good. Every figure of the profile is a guess that nobody has rated.

## The clip

- Page: <https://archive.org/details/nps-video-eise-red-guest-room>
- File: `eise-11RedRoomandPaintings_1280x720.mp4`, 15,513,791 bytes, 1280 by 720, 59.8 seconds.
- Licence: Public Domain Mark. Rights line: "No U.S. copyright. Federal NPS staff work (17 U.S.C. sec. 105)".
- Credit: NPS Video (National Park Service, Eisenhower National Historic Site).
- A hand-held walk from a hallway into a lit bedroom, with a 4-second title card first. The clip is kept in `out/` and not committed. The strips and crops are the only pictures committed; they hold frames of the clip (public domain, credited above) and of the drawn output.

## Commands run

```sh
ffmpeg -ss 5 -t 22 -i out/clips/room.mp4 -vf "eq=gamma=0.45:saturation=0.75" -c:v libx264 -crf 12 -c:a copy out/clips/room-dim.mp4
ffmpeg -ss 5 -t 22 -i out/clips/room.mp4 -c:v libx264 -crf 12 -c:a copy out/clips/room-lit.mp4
node tools/page_clip.mjs --profile web/profiles/deliriants-draft.json --video out/clips/room-dim.mp4 --intensity 1 --seconds 20 --rise 14 --height 540 --keep-webm --out out/room/deliriant-dim.mp4
node tools/page_clip.mjs --profile web/profiles/deliriants-draft.json --video out/clips/room-lit.mp4 --intensity 1 --seconds 20 --rise 14 --height 540 --keep-webm --out out/room/deliriant-lit.mp4
```

The strips are made by a short script (`out/strip.py`, not committed): ffmpeg takes one frame at each of 1, 3, 5 ... 19 seconds of the input (scaled to 384 by 216) and of the output, and PIL lays them out in two rows of five, input over output, each cell labelled with its time and the intensity (time / 14, at most 1). The four large crops are the output at 6, 10, 14 and 18 seconds, scaled to 960 by 540.

The dimmed copy at gamma 0.45 was kept (gamma 0.6 was not needed). In plain words it is dark but readable: walls are dark grey-green, the striped curtain is dark with its white stripes still bright, a window shows as a bright patch, and picture frames and the door edge can all be made out.

The 22-second cut still shows the title card (white text on black) at 1 s of the strip, although the card was said to last 4 seconds from the start of the file. The strips cover the first 20 seconds of the cut.

## What page_clip printed

| | dim | lit |
|---|---|---|
| page's flash count | worst window 1.50 a second (input 3.00), share 0.000 (input 0.000), over the rule: no | worst window 1.50 a second (input 2.50), share 0.000 (input 0.000), over the rule: no |
| `sensorium flash` | 1.5 in the second from 4.17 s; one block at most 2.0 in the second from 16.88 s; share 0.0%; whole frame 0.0; within the limit | 1.5 in the second from 5.64 s; one block at most 2.0 in the second from 16.22 s; share 0.0%; whole frame 0.5; within the limit |
| loudness against the input (status 0, with and without `--level`) | largest sample 0.778 (-2.18 dB); level 0.127 (-17.91 dB) against cap 0.209; one channel 0.180 (-14.90 dB) against cap 0.296; high band 0.4 s 0.050 against cap 0.117; 8 s 0.019 against cap 0.042; within the caps | the same figures |

The two clips have the same sound, so their loudness figures are the same. Both outputs are 48000 Hz, 2 channels, 20.011 s. The input is 20.000 s, largest sample 1.046 (0.39 dB), level 0.209 (-13.59 dB).

## What the strips show

Pictures: `look-room/deliriant-dim.jpg`, `look-room/deliriant-lit.jpg`, and for the dimmed clip `look-room/deliriant-dim-6.jpg`, `-10.jpg`, `-14.jpg`, `-18.jpg`. I looked at each of them with the image reader at the sizes made, and the crops at full size. I did not play either clip and did not listen to the sound; the figures above are all I know of it.

### Dimmed clip (`deliriant-dim.jpg`)

- 1 s (intensity 0.07): the title card. Output and input look the same.
- 3 s (0.21): hallway with doors. Output looks near the input, a little darker over the door panels.
- 5 s (0.36): the framed picture on the wall. Output is darker than the input over most of the wall, and the picture is dimmer. The frame, door edge and picture hold their positions.
- 7 s (0.50): wall, door edge and striped curtain. The output wall is a smoother dark brown-grey than the input, and the bright door edge is bent slightly. The curtain stripes are very dark.
- 9 s (0.64): striped curtain. The stripes in the output are wavy where the input's are straight, the bright window edge is bent, and dark soft patches lie over the upper left.
- 11 s (0.79) and 13 s (0.93): the window and the small framed picture. The output is much darker than the input and the window is a bright patch whose shape is bent; the picture frame is warped. Faint figure-shaped dark marks appear in the upper left and in the middle of the 13 s frame (see "Person-shaped marks" below).
- 15, 17 and 19 s (1.00): framed winter pictures. The frames' edges are wavy and doubled; the picture inside is lower in contrast with dark soft patches over the wall and a faint dark upright figure inside the picture area at 15 s and above the lower frame at 17 s. At 19 s the lower frame has stacked wavy bright edges.
- The crops show the same at full size: at 6 s a dark wall with a dim picture, no visible change but darker; at 10 s wavy curtain stripes, a small spider-shaped mark at the upper right and a faint upright figure at the centre right; at 14 s a wavy frame with a faint figure inside the picture and a spider-shaped mark above it; at 18 s dark soft blotches, a faint upright figure in the middle, and wavy stacked frame edges.

### Lit clip (`deliriant-lit.jpg`)

- 1 s: title card, unchanged.
- 3 s (0.21): hallway. Output is the same as the input to the eye.
- 5 s (0.36): the picture with roses. The output is greyer and less saturated, the wall has a soft dark patch at the left, and the picture is dimmer.
- 7 s (0.50): large dark soft patch over the upper left and centre; curtain stripes are dark grey and slightly wavy.
- 9 s (0.64): wavy curtain stripes, dark patches in the upper left, brown-grey tint; a faint dark upright figure at the right edge.
- 11 s (0.79) and 13 s (0.93): the window and picture. The window area is bent, a pale rectangle sits at the right of the picture, and a faint upright figure stands near it. The whole frame has a brown-grey tint with the input's colours mostly gone.
- 15, 17 and 19 s (1.00): framed winter pictures. The edges are wavy and doubled. Faint upright dark figures sit inside the picture at 15 s and 17 s and at the left at 17 s; large dark blotches lie at the left and right. At 19 s the lower frame has stacked wavy bright edges and the figure is seen above it.
- Unchanged from the input: the title card at 1 s, and to the eye the hallway at 3 s.
- Between frames the figure-shaped marks and blotches are in different places, so they move or change from one frame to the next of the strip; I cannot say how they move between the two seconds of a step.

### Person-shaped marks

The strips show faint dark upright silhouettes with a head and shoulders, in both outputs from about 9 s. They are drawn by an effect of the profile (they are not in the input), are not a photograph of a person, and have no face or hand. The input frames show no person and the mirror, if any, did not appear in the frames I looked at. The rule "committed frames show no people" is about test inputs; whether a silhouette the effect draws counts is for the main session to say. I kept the frames and did not leave any out, and I mention it so the main session can remove `deliriant-lit.jpg`, `deliriant-dim.jpg` and the crops at 10, 14 and 18 seconds if it decides it does.

## Not looked at

- The sound, and the clips in motion.
- Any frame other than the ten of each strip and the four crops.
- The lit clip at full size.
