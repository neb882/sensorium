# The auditory effects

What the Effect Index says about each auditory effect, what sensorium has built, and how it sits beside the sound of
the reference videos. A statement about an entry is "described": it says what the entry says. None of it says a
replication is plausible. Eleven sound effects are built, each in Python (`sensorium/sound/effects/`) and in the page
(`web/lib/sound/`). Every figure of them is guessed. The owner has heard the recorded voices. Nobody has listened to
the others, and nobody has rated any. The longer version this replaced is `docs/history/SOUND-2026-12-22.md`.

## Where this comes from

- The source is the Effect Index, <https://effectindex.com/effects>, read on 2026-12-01. Its Auditory group has six
  entries, the same six `docs/REFERENCES.md` names.
- Each entry was read from a saved copy of its page. The orchestrator checked the first rows of the table below
  against those pages. The sentences are this project's own words. Each entry's content is under CC BY-NC-SA 4.0, so
  none is copied.
- The entries tie each effect to a strength of dose in words, which sensorium does not carry into a profile
  (`CLAUDE.md`, "No dosing or usage content").
- Two entries outside the group touch sound, `increased-music-appreciation` and `synaesthesia`. Neither is treated
  here.

## The six entries

"Classes named first" is the class the entry gives as the most common cause. A dash means the entry does not say.

| Entry | What a person hears | Classes named first | Also named | Levels | How it can be built |
|---|---|---|---|---|---|
| [`auditory-distortion`](https://effectindex.com/effects/auditory-distortion) | Real sounds come altered: echoes and murmurs trail, speed and pitch waver. | psychedelics | less commonly dissociatives | 3: mild, distinct, all-encompassing | Plain signal work. |
| [`auditory-hallucination`](https://effectindex.com/effects/auditory-hallucination) | Sounds nothing made: voices, music, tones, pops, scraping. | psychedelics, deliriants and dissociatives together | less commonly stimulant psychosis, cannabinoids, lack of sleep | 2 kinds, internal and external, 3 levels each | Sound that is made up. |
| [`auditory-enhancement`](https://effectindex.com/effects/auditory-enhancement) | Sounds seem clearer and more detailed, their layers and directions easier to tell apart. Music most. | psychedelics | less commonly stimulants, cannabinoids, dissociatives | none | Partly plain signal work (guessed). Much of it is attention. |
| [`auditory-misinterpretation`](https://effectindex.com/effects/auditory-misinterpretation) | A real sound is taken for a different one for a moment. | deliriants | psychedelics, dissociatives, heavy cannabis | none | A mistake of recognition, so only an approximation. |
| [`auditory-suppression`](https://effectindex.com/effects/auditory-suppression) | Sounds seem farther, quieter and muffled. | dissociatives | less commonly depressants and antipsychotics; alcohol is named | none | Plain signal work. |
| [`tinnitus`](https://effectindex.com/effects/tinnitus) | A ringing, humming, buzzing, hissing, roaring or clicking with no source. | no class; names single substances, two psychedelics and one dissociative | lack of sleep, stimulant come-down, one sedative withdrawal | none | A tone or hiss made in code. |

The pages of distortion, hallucination, enhancement and suppression link many substances and hold one to three sound
examples by others, which may be linked and described and never committed. None has been measured. The other two pages
have neither.

Three things the entries say that matter for building:

- **Distortion starts over.** The entry says distortion falls back to nothing when a sound stops or changes, and then
  builds again. `auditory-distortion` can follow that (below).
- **Hallucinated sounds are often expected ones,** such as a knock at the door while waiting for a visitor.
- **One sound example under `auditory-hallucination` is a high tone,** given as heard at the start of a strong DMT
  experience. So the rising whine of the first reference video's DMT state has two entries that could name it.

## Plain signal work, or sound that has to be made up

| Kind | What it does | What it needs |
|---|---|---|
| Changes the clip's own sound | `auditory-suppression`, `auditory-distortion`, `auditory-enhancement`, `orbit`, `pulse`, and `auditory-misinterpretation` | Filters, delays and gains. Distortion can add level, so it leans on the loudness guard. |
| Adds sound made in code | `tinnitus`, `static`, `knocks`, `heartbeat` | A tone or noise source with a seed. A held high tone is what the loudness rule warns of, so the guard has a step for it. |
| Adds sound from material | the voices of `auditory-hallucination`, whose band levels `auditory-misinterpretation` also uses | Freely licensed recordings, noted beside each (`web/sounds/voices/SOURCES.md`). Music is not planned. |

## What is built

Each of the eleven is built in Python and in the page. All figures are guessed. `uv run sensorium effects --sound`
lists every parameter with its range and default. A parameter of a sound entry can also follow the places at the top
of `geometry`, in the page only (AU-23, `docs/PROFILES.md`, "A sound that follows the places at the top").

### Levelling, and what the loudness guard holds to

The guard (`sensorium/sound/guard.py`, `web/lib/sound/guard.js`) runs after every sound effect, and nothing in a
profile switches it off. Changed sound is never louder than the input's own loudest moment: its level over 0.4 seconds
(all channels and the loudest single one) and its largest sample. A quiet input is allowed a floor of -30 dB of full
scale in level and -20 dB in a sample. A last step holds changed sound's high band, above 1250 Hz, so a held tone
cannot run louder than the input's highs, or than a guessed floor when the input has few. It does not tell a tone from
noise, and it knows nothing of the listener's volume.

Levelling is a change of volume, like turning the listener's knob, and not an effect. One gain serves the whole clip:
toward -23 dB of full scale, no higher than puts the largest sample at -1 dB, at most +24 dB, never down. Blocks
below -70 dB do not count. The guard's caps are then those of the levelled sound.

- The command line levels only with `render --level`, off by default, so intensity 0 is the input. `sensorium
  loudness --level` measures against the levelled input.
- The page's "Level the sound" box is on by default and remembered. Ticked, intensity 0 gives the levelled input, and
  Save video levels its own cut the same way.

### `auditory-suppression`

[Index](https://effectindex.com/effects/auditory-suppression). Guessed. Sounds are muffled and quietened, taking the
high notes out. In a profile with `blinks`, the sound can muffle and dip while the view is closed, to the picture's
own blinks. Parameters: `muffling`, `quieting`, `cutoff`, `blinks`, `dip`.

What `cutoff` is: the muffled copy is two one-pole averaging steps in a row. It is 6 dB down at `cutoff`, 3 dB down at
about 0.64 times `cutoff`, and falls 12 dB for each doubling of frequency above. A measurement of "half the energy
lost above" a frequency is the 3 dB point, so a profile sets `cutoff` to that frequency divided by 0.64.

Missing: a steeper cut. The hollow sound, distance and longer tail of the ketamine state belong to
`auditory-distortion`.

### `auditory-distortion`, in four parts

[Index](https://effectindex.com/effects/auditory-distortion). Guessed. Four parts with their own strengths run in a
fixed order, waver, comb, echo, room, each on the last's result. A part at strength 0 changes nothing. No part takes
random numbers. At `keep` 0 no sample of the output is louder than the input's largest (tested before the guard), and
on broad sound the comb, echo and room cost level. Main parameters:

- **Waver,** `waver` and `pace`: the sound is read through a slowly swinging delay, so pitch rises and falls. Built to
  pitch wavering in the psilocybin state of video 1.
- **Comb,** `mix`, `feedback`, `delay`, `sweep`, `rate`: a short swept delay slides a ring of evenly spaced notes
  over the sound. Built to the comb four makers put on scenes' own sound (reply 032, item 2 of its shared list) and
  to video 1's.
- **Echo,** `echo`, `gap`, `repeats`: copies trail after sounds, each quieter.
- **Room,** `room`, `decay`, `damping`: a long, dull tail as from across a hall, made of eight feedback combs.

#### The distortion starts over: one envelope for the four parts

With `follow` above 0, the comb, echo and room fall back when the input's sound jumps or stops (wholly at `follow` 1),
and then build again over `build` seconds; `jump` sets what counts as a change. The waver does not follow it. The page's psilocybin and
LSD drafts use it. At small `jump` steady noise counts as a change now and then, and on clicks the distortion stays near
nothing.

`keep` scales the comb's, echo's and room's copies so they hold the sound's level on broad noise, leaving the guard to
hold the peaks. On white noise at their tops, without it the comb takes about 16 dB, the echo 10 and the room up to
28; with it, within 0.3 dB (measured). On sound of a few notes the level moves more. Both rooms of the page's deliriant
draft have `keep` 1 since AU-24: without it the first took the muffled scene down by 7.2 dB at 1 on the test video's room
(measured). Nobody has listened to it.

### `auditory-hallucination`, one part: voices with no words

[Index](https://effectindex.com/effects/auditory-hallucination). Built, guessed. Whispers and murmurs of several
voices are added over the clip's sound. They are built to the voices of the deliriant references (videos 1, 4, 5 and
12, described by a second model) and to the owner's request for incoherent talk. Parameters: `amount`, `voices`,
`whisper`, `talk`, `near`, `spread`, `vary`, `deep`.

- Every phrase is cut from four LibriVox readings, public domain and credited in `web/sounds/voices/SOURCES.md`. No
  voice is made in code, and there is no text-to-speech or word list.
- A phrase is a run of grains of 60 to 150 ms drawn at random, many played backwards, moved in pitch, so no word
  should survive. Nobody has checked by ear that none does.
- A whisper keeps the grains' spectral shape and loses their pitch. `near` puts voices close or behind a wall, `vary`
  moves it phrase to phrase, and `deep` lets a deep murmur go lower.
- At `amount` 1 the voices are about as loud as the clip's own level over the 3 seconds before, read from the input
  before the sound effects. Effects listed after them still change them, so the deliriant draft puts a room after.
- The page reads the recordings when a profile can play a voice. If it cannot, every phrase is left out and the sound
  line says so.

Missing: music, pops and tones, the entry's other parts. Knocks and steps are `knocks`.

### `tinnitus`, three parts: a drone or buzz, a wavering whine and a crackle

[Index](https://effectindex.com/effects/tinnitus). Guessed. Sound made in code is added to the clip's own.

- **Drone,** `drone`, `hum`, `edge`, `beat`: a low bed (`edge` 0) or a buzz of harmonics (`edge` 1). Built to the low
  beds of the table below and to the DMT reference's buzz locked on 118 Hz (measured by a second model). `hum` runs from 40
  to 700 Hz: a hum over about 200 Hz is one a phone's speaker plays. One that moves glides, with no click (tested).
- **Whine,** `whine`, `pitch`, `wobble`, `trill`: a wavering sine, climbing by a profile's curve. Built to DMT's onset
  whine (`docs/research/sound/report.md`) and the reference's whine near 3.8 to 4.7 kHz (measured by a second model).
- **Crackle,** `crackle`, `rate`: short clicks of noise at random times. Built to the entry's clicking and DMT reports
  of crackling.

At its top each part is 20 dB under the clip's level over the 3 seconds before, read from the input before the sound
effects, so the buzz stays where it was when `auditory-suppression` turns the scene down. Each strength moves at most
1 a second. The whine and crackle are held 6 dB under the guard's tone cap, and the drone rests on the loudness guard.
Over a scene with sharp peaks the guard turns sound down (by up to 1.7 dB in one measured case). Missing: hissing, a tone in one ear and the deliriant
reference's ringing bursts.

### `knocks`: knocks and steps that nobody makes

No Index entry, so it is marked `index_entry = False`. Guessed. Now and then a short run of knocks or footsteps sounds
somewhere in the room, at least 4 seconds apart. Built to the Index's own example of `auditory-hallucination`, a knock
at the door when a visitor is due, and to the sudden knocks of video 5 (described). Made by modal synthesis, with no
recording. Parameters: `amount` (by the largest sample, up to half of the clip's recent peak, read from the input before the
sound effects), `every`, `steps`, `near`. Loud events can make the guard turn the sound down 2 to 3 dB around them (measured).

### `heartbeat`: a slow heartbeat

No Index entry. Guessed. Two low thumps, lub and dub, repeat. Built to the slow heartbeat of video 5 (described). Made by
modal synthesis under a low-pass at 150 Hz, the same in both ears. Each thump has a short, dull knock between 300 and 370 Hz
above it, over within 60 ms, so that a small speaker plays something: what a beat has above 250 Hz is 14 to 20 dB under
the whole beat (measured over 40 hearts). Parameters: `amount` (by the largest sample, as `knocks`), `rate` (beats a minute).

### `auditory-misinterpretation`: the clip's own sound heard as voices

[Index](https://effectindex.com/effects/auditory-misinterpretation). Guessed. Now and then, for 1 to 3 seconds, the
clip's sound above 150 Hz takes on the band levels of a phrase of the voices, so wind or hum takes speech's rhythm and
vowels. The voices are not heard themselves, silence stays silent, and it never adds level above 150 Hz. It is an
approximation of a mistake of recognition, which no sound can carry. Parameters: `amount`, `every`, `length`, `bands`.

### `auditory-enhancement`, `orbit` and `pulse`: the clip's own sound clearer, circling and throbbing

`auditory-enhancement` is the [Index entry](https://effectindex.com/effects/auditory-enhancement); `orbit` and `pulse`
have no entry, so they are marked `index_entry = False`. All guessed. Drafts use them: psilocybin (enhancement,
`pulse`), LSD (all three), DMT (all three) and ketamine (`pulse`).

- **`auditory-enhancement` (AU-17):** lifts the presence band near 4 kHz, warms the low end and widens a stereo
  image. No frequency comes out quieter. Parameters: `amount`, `bright`, `warm`, `wide`.
- **`orbit` (AU-17):** the middle of the sound moves round the head, ear to ear and back, with the far ear a little
  late. A mono clip comes out in two channels. Parameters: `orbit`, `turns`.
- **`pulse` (AU-17):** the level swells and falls `pace` times a second, and `wah` closes a low-pass in the troughs.
  It is never louder than the input. Built to the swell every 2.2 to 2.6 seconds in the first reference video's
  lysergamide and ketamine states (described by a second model) and a quickening pulse for DMT. Parameters: `pulse`,
  `pace`, `wah`. A fast pulse is rough and not a pitched buzz; `tinnitus`'s drone makes that.

The guard takes back much of the lift of enhancement and `orbit`, and on steady broad sound they change the balance
more than the level. On steady noise the lift can even come out quieter. Missing: the attention that much of the
enhancement entry describes, which a file cannot carry.

### `static`: a band of noise, held or in bursts

No Index entry, so it takes a plain name, marked `index_entry = False`. Guessed. Noise between `low` and `high` is
added, held at `every` 0 or in bursts of `hold` seconds about every `every` seconds; `grit` makes it rough like a
badly tuned radio and `width` makes the ears differ. Built to video 4's bursts of static, described and measured, to
their shape and never their level, and to the rising wind-like rush into DMT's top (described by a second model). The
DMT draft uses a rush; the deliriant draft's bursts are at 0 (DR-18). Parameters: `amount`, `low`, `high`, `every`, `hold`, `grit`,
`width`.

At `amount` 1 it is 6 dB under the clip's level over the 3 seconds before, read from the input. The band's gain is
taken from a closed form that is never under the digital filter's and over it by at most 0.26 to 1.42 dB by sample
rate, so the noise is never louder than stated (held by `tests/test_static.py`). The guard takes back part of it,
most on quiet or smooth sound, so drafts use at most 0.5, but for the DMT draft, whose tear of noise reaches 0.7 between 0.62 and 0.7
on the slider, in a band under 1600 Hz (AU-29). A first version reached 1 at 0.76, and the guard took 3.3 to 3.6 dB off a song at
0.75; with the band up to 3000 Hz it was about 5 dB. As it is now the guard takes nothing off the test's two songs at 0.7, 0.75 and 0.8.

### The top of the DMT draft

Set by AU-29 in `web/profiles/dmt-draft.json`. Every value is guessed. The owner heard the listening file on 2026-12-25 and
prefers the new top. Before it the made sounds stood 14 to 15 dB under the scene at 0.95. They now stand 2.4 to 5.4 dB over what is left
of it (measured on the page's three scenes in three versions, `docs/reports/AU-29.md`).

| What | What it is built to | How |
|---|---|---|
| the buzz and its comb | the buzz on 118 Hz in video 1 (measured by a second model) | `tinnitus`'s drone with all its overtones, then a still comb of `auditory-distortion`, 8.4746 ms long, which is one round of 118 Hz. A tone on the comb's note stands out by about 13 dB, and what is left of the scene rings on it |
| the noise | the rising tear of noise on the way into the top (described) | `static`, from 0.4 on the slider, 0.7 from 0.62 to 0.7 and 0.5 at 0.76, its band climbing to 600 to 1600 Hz at 0.78. At the top it is heard only as one place gives way to another by a flare or a dissolve, at 0.675 at most |
| the pulsing | a pulsing that quickens into the buzz (described) | a `pulse` after the made sounds, from 2 to 28 a second between 0.25 and 0.72 on the slider, gone by 0.76. The older `pulse` stands before them and moves the scene alone |
| the throb | booming throbs every 1.5 to 2 seconds, 7 to 8 dB (described by a second model, reply 043) | a last `pulse`, once in 2 seconds, with the drone's two strings beating in step |

The scene gives way under them (`quieting` 0.42 at 0.76 and 0.6 from 0.88), and so does a song: within a beat the test's song moves its level
by 11.6 dB, by 2.7 at DMT's 0.75 and by 2.3 at 0.95. On a video with no sound the draft at 0.95 is now loud enough to meet the guard's cap for
a quiet input (-30 dB of full scale), so the guard turns the crest of every throb down, by about 0.5 dB once in 2 seconds.

### The sound of closed eyes

The page only (AU-28, `closed.sound`, `docs/PROFILES.md`, "Closed eyes"). While the picture's blinks or the visitor's button hold the
eyes shut, a second list is heard over what the first gives, under the same guard. It is built from effects above and adds none.
Two references show closed eyes with sound, and a second model's description of them does not agree
(`docs/exchange/048-other-makers-beside-the-drafts.reply.md`, part B.2): in one the sound turns to a deep, echoing, low wash and comes
back over about 2 seconds, and in the other it goes on as it was. The drafts take the first. Every figure is guessed, and nobody has
listened to any of it.

| Draft | What its closed eyes are built to sound like |
|---|---|
| psilocybin | warm and soft, breathing, in a wide room |
| LSD | the scene turning round the head, with a slow metallic sweep |
| DMT | the scene nearly gone in a vast hall, with a low rush under it |
| ketamine | far off, at the end of a great dark space, with a low rush |
| deliriants | the world outside dulled as through a wall, and two people talking in the room, as people do |

The list is worked on the open sound with everything under 30 Hz taken off (AU-29; guessed, 45 Hz gave the same figures): a
high-pass of four poles, which starts as if the first sample had always been there, so that it makes no thump. The closed rooms and
combs lift what lies that low by up to 39 dB (measured). Nobody can hear it, but the guard counts it, and turned everything else
down: with the DMT draft a song with a bass drum fell by up to 7.5 dB over 100 Hz as the eyes shut, and is now 2.6 dB over the open
sound there (`docs/reports/AU-29.md`). With the eyes open nothing is taken off.

Measured on the page's three scenes, it is 3.2 to 14.4 dB from the open sound (a mean over thirds of an octave and tenths of a second)
and within 3.2 dB of its level (`docs/reports/AU-28.md`).

### The made sounds for the room, in headphones

The page only (`web/lib/sound/stream.js`, AU-21, `docs/page/camera.md`, "The camera"). In camera mode, a box plays in
headphones the made sounds of a profile (`knocks`, `heartbeat`, `tinnitus`, `static` and the voices), at levels that
follow the room as the microphone hears it, from the past only, about 0.4 seconds after. A guard of its own caps the
stream (guessed). The six effects that change a clip's own sound are left out, and the room's sound is not played
(not built yet). In a quiet room the sounds sit near -37 dB of full scale (measured in a node test). Sound that leaks
into the microphone raises them up to the cap. Nobody has listened to it.

## Beside the sound of the reference videos

How far to trust this:

- A second model measured the sound of the reference videos, and the orchestrator checked only the levels and the
  swell of reply 001. The figures are in `docs/REFERENCES.md`, "The reference sound, measured by a second model", and
  `docs/exchange/006-sound-measured.reply.md`.
- Every description of a reference's sound below is "described", by a model listening by ear
  (`docs/references/audio-descriptions-2026-12-01.txt` and the batch-2 files). The table was not checked against the
  files.
- Which entry a described sound belongs to is "guessed". The descriptions do not use the Index's names.

| Reference | Its sound, as described | Nearest entry (guessed) |
|---|---|---|
| Video 1, lysergamides | A slow sweeping hollow comb, short metallic echoes on each chirp, a soft hum under the final pattern. | `auditory-distortion`; the hum is added sound. |
| Video 1, psilocybin | Pitch that wavers gently, a long reverb, soft echoes, then a warm low drone. | `auditory-distortion`; the drone is added. |
| Video 1, mescaline | A sweeping comb and ringing echo tails, ending in a bright shimmer. | `auditory-distortion`; the shimmer may be `auditory-enhancement`. |
| Video 1, ketamine | Strong metallic, tube-like hollowness, growing muffling and a distant-room reverb, then a deep hollow rumble. | `auditory-suppression` and `auditory-distortion`; the rumble is added. |
| Video 1, deliriants and the like | A high ringing tone with sudden muffling in the bursts, then garbled chattering, giggling and deep mumbling. | `tinnitus`, `auditory-suppression`, `auditory-hallucination`. |
| Video 1, DMT | A rising high whine that overtakes the birdsong and becomes a buzz. | `tinnitus`, or the tones of `auditory-hallucination`. |
| Video 1, alcohol | Heavy muffling that swells and fades with blur and blinks. | `auditory-suppression`, whose entry names alcohol (outside sensorium's three classes). |
| Video 4 | Distant overlapping voices, deep growls, bursts of harsh static, looped. | `auditory-hallucination`; no entry names the static. |
| Video 5 | A low drone with muffled whispers, sudden knocks and a slow heartbeat. | `auditory-hallucination`. |
| Videos 2, 6 and 7 | Composed music or narration; nothing is done to the sound. | none |
| Video 3 | Silent. | none |

### Figures the description gives for video 1

All estimates by ear. A figure taken into a profile is "guessed", with `docs/REFERENCES.md` as its source.

| What | Estimate |
|---|---|
| Comb in the psychedelic states | a delay of 1 to 8 ms, swept 0.2 to 0.5 times a second, 40 to 65 percent fed back, 30 to 50 percent mixed in |
| Comb in the ketamine state | a delay of 2 to 12 ms, swept 0.1 to 0.25 times a second, 65 to 85 percent fed back, 50 to 70 percent mixed in |
| Muffling in the ketamine state | high notes cut from about 1.5 to 3 kHz up |
| Muffling in the alcohol state | a cut between about 600 Hz and 3 to 5 kHz, the level 6 to 12 dB lower in blinks |
| Pitch in the psilocybin state | 15 to 40 cents either way, 0.3 to 0.8 times a second |
| Echoes and reverb in the psilocybin state | echoes 150 to 350 ms apart, 35 to 50 percent fed back, a reverb of 2 to 4 seconds |
| Ringing in the deliriant state | a narrow tone at 4 to 8 kHz |
| Whine in the DMT state | rises from about 1.5 kHz to above 4 kHz, wavering 4 to 10 times a second |

## Not done

- This project has not measured the sound of any reference video itself. The second model's measurements are the
  only ones, checked in part.
- The Effect Index's sound examples have not been listened to or measured, and its citations were not followed.
- Music and other sounds of `auditory-hallucination` beyond voices, knocks and steps are not built yet.
